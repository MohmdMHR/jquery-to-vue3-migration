<?php

namespace Tests\Feature\Hardening;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Hardening round 14: documented setups. */
class Round14SetupTest extends TestCase
{
    use RefreshDatabase;

    // R14-setup-03: the stack first started with DEMO_LOGINS=false (seeded data, no logins); turning it on
    // later and restarting must add the logins, not skip them because customers already exist
    public function test_r14_setup_03_turning_demo_logins_on_after_the_first_seed_adds_them(): void
    {
        $this->app->detectEnvironment(fn () => 'production');
        config(['features.demo_logins' => false]);
        (new DatabaseSeeder)->run();
        $this->assertSame(0, User::count());

        config(['features.demo_logins' => true]);
        (new DatabaseSeeder)->run();
        $this->assertTrue(User::where('email', 'staff@example.test')->firstOrFail()->is_staff);
        $this->assertNotNull(User::where('email', 'portal@example.test')->firstOrFail()->customer_id);

        // and running it again changes nothing
        (new DatabaseSeeder)->run();
        $this->assertSame(2, User::count());
    }

    // R14-setup-05: a plain request to the API (no Accept: application/json) is a JSON 401, not a 500
    public function test_r14_setup_05_an_unauthenticated_plain_api_request_is_a_json_401(): void
    {
        $this->get('/api/v1/products')->assertStatus(401)->assertJson(['message' => 'Unauthenticated.']);
        $this->get('/legacy/quotes')->assertRedirect('/legacy/login');
    }
}
