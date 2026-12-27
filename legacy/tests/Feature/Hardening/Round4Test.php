<?php

namespace Tests\Feature\Hardening;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

/** Hardening round 4: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round4Test extends TestCase
{
    use RefreshDatabase;

    /**
     * R4-06 docs/local-setup.md calls the seeded logins "local only", but the seeder has no
     * environment check. The Docker stack runs APP_ENV=production (.env.docker.example) and its
     * migrate job runs `migrate --force --seed` on every start; docs/deploy.md says to run it
     * "on any Docker host". Result: a public staff login staff@example.test / password, i.e. the
     * whole quoting API (every customer, every quote) for anyone who has read the README.
     */
    public function test_r4_06_production_seed_never_creates_the_documented_demo_logins(): void
    {
        $this->app->detectEnvironment(fn () => 'production');
        $this->assertTrue($this->app->environment('production'));

        // exactly what the compose `migrate` service runs
        $this->assertSame(0, Artisan::call('migrate', ['--force' => true, '--seed' => true]));

        $this->assertFalse(Auth::validate(['email' => 'staff@example.test', 'password' => 'password']), 'documented staff password works in production');
        $this->assertFalse(Auth::validate(['email' => 'portal@example.test', 'password' => 'password']), 'documented portal password works in production');
    }
}
