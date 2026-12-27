<?php

namespace Tests\Feature\Hardening;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** Hardening round 15: documented setups. */
class Round15SetupTest extends TestCase
{
    use RefreshDatabase;

    // R15-setup-01: users:create saves the email in lower case; signing in with the address as typed must work on SQLite too
    public function test_r15_setup_01_sign_in_ignores_email_case(): void
    {
        $user = User::factory()->staff()->create(['email' => 'new.staff@example.test', 'password' => Hash::make('longpassword123')]);

        $this->post('/legacy/login', ['email' => ' New.Staff@Example.test ', 'password' => 'longpassword123'])->assertRedirect('/quotes/create');
        $this->assertAuthenticatedAs($user);
    }

    // R15-setup-02: the compose error names the file the docs use
    public function test_r15_setup_02_the_compose_password_error_points_at_env_docker(): void
    {
        $compose = file_get_contents(base_path('../docker-compose.yml'));
        $this->assertStringNotContainsString('set DB_PASSWORD in .env}', $compose);
        $this->assertStringContainsString('--env-file .env.docker', $compose);
    }
}
