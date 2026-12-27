<?php

namespace Tests\Feature\Hardening;

use Illuminate\Support\Facades\File;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/** Hardening round 12: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round12Test extends TestCase
{
    /**
     * R12-02 Docker (docs/local-setup.md Option A) from a working copy that has ever booted Laravel
     * (Option B, `php artisan test`, `composer install`): bootstrap/cache/packages.php and services.php
     * exist there and list require-dev providers (Pail, Collision). .dockerignore does not exclude
     * legacy/bootstrap/cache, the vendor stage copies legacy/ and installs --no-dev with --no-scripts
     * (so package:discover never rewrites the manifest), and the `migrate` service has no tmpfs over
     * bootstrap/cache (only `app` does). `php artisan migrate --force --seed` then dies with
     * Class "Laravel\Pail\PailServiceProvider" not found, and `app` (depends_on migrate completed) never starts.
     *
     * The test rebuilds what the image's /var/www/html gets: legacy/ minus what .dockerignore drops,
     * vendor with require-dev removed (as `composer install --no-dev` leaves it), the Dockerfile's
     * `composer dump-autoload --optimize --no-dev --no-scripts`, then runs the migrate service's command.
     */
    public function test_r12_02_docker_migrate_service_dies_on_the_dev_checkouts_package_manifest(): void
    {
        $root = dirname(base_path());
        $manifest = base_path('bootstrap/cache/packages.php');
        $this->assertFileExists($manifest, 'precondition: a working copy that booted Laravel has a package manifest');
        $this->assertStringContainsString('PailServiceProvider', File::get($manifest), 'precondition: it lists a require-dev provider');

        $ignore = File::get($root.'/.dockerignore');
        $dockerfile = File::get($root.'/docker/Dockerfile');
        $compose = File::get($root.'/docker-compose.yml');
        $this->assertMatchesRegularExpression('/COPY legacy\/ \.\//', $dockerfile, 'precondition: the vendor stage copies legacy/');
        $this->assertMatchesRegularExpression('/composer install --no-dev --no-scripts/', $dockerfile, 'precondition: no package:discover in the image');
        $this->assertMatchesRegularExpression('/migrate:\n(?:(?!\n  [a-z]).)*command: \["php", "artisan", "migrate", "--force", "--seed"\]/s', $compose, 'precondition: migrate runs from the image');

        $tmp = sys_get_temp_dir().'/r12-02-'.bin2hex(random_bytes(4));
        try {
            $copy = new Process(['rsync', '-a', '--exclude', 'node_modules', '--exclude', '.env', '--exclude', 'database/*.sqlite', '--exclude', 'storage/logs/*', '--exclude', 'storage/framework/**/*', '--exclude', 'public/build', '--exclude', 'public/hot', base_path().'/', $tmp.'/']);
            $copy->setTimeout(300)->mustRun();
            // what --no-dev leaves: no require-dev packages on disk or in the installed manifest
            $installedPath = $tmp.'/vendor/composer/installed.json';
            $installed = json_decode(File::get($installedPath), true, 512, JSON_THROW_ON_ERROR);
            $dev = $installed['dev-package-names'] ?? [];
            $installed['packages'] = array_values(array_filter($installed['packages'], fn ($p) => ! in_array($p['name'], $dev, true)));
            $installed['dev'] = false;
            $installed['dev-package-names'] = [];
            File::put($installedPath, json_encode($installed, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES));
            foreach ($dev as $name) {
                File::deleteDirectory($tmp.'/vendor/'.$name);
            }
            (new Process(['composer', 'dump-autoload', '--optimize', '--no-dev', '--no-scripts', '--ignore-platform-req=ext-bcmath'], $tmp))->setTimeout(300)->mustRun();
            // the Dockerfile's app stage removes only .env and public/hot
            if (preg_match('/rm -[a-z]*f[^&;\n]*bootstrap\/cache/', $dockerfile) || preg_match('/^\/?legacy\/bootstrap\/cache/m', $ignore)) {
                File::delete([$tmp.'/bootstrap/cache/packages.php', $tmp.'/bootstrap/cache/services.php']);
            }

            $migrate = new Process(['php', 'artisan', 'migrate', '--force', '--seed'], $tmp, [
                'APP_ENV' => 'production', 'APP_DEBUG' => 'false', 'APP_KEY' => 'base64:'.base64_encode(random_bytes(32)),
                'DB_CONNECTION' => 'sqlite', 'DB_DATABASE' => ':memory:', 'DEMO_LOGINS' => 'false',
            ]);
            $migrate->setTimeout(120)->run();

            $this->assertSame(0, $migrate->getExitCode(), "docker compose's migrate command in the built image:\n".trim($migrate->getErrorOutput()."\n".$migrate->getOutput()));
        } finally {
            File::deleteDirectory($tmp);
        }
    }
}
