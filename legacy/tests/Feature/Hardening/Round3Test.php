<?php

namespace Tests\Feature\Hardening;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Hardening round 3: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round3Test extends TestCase
{
    use RefreshDatabase;

    /**
     * R3-04 docker-compose.yml runs `php artisan migrate --force --seed` in the one-shot `migrate`
     * service on EVERY `docker compose up`. The seeder uses plain create() with fixed emails/SKUs,
     * so the second `up` (data volume kept) fails on a unique index, the migrate job exits non-zero
     * and `app` (depends_on: service_completed_successfully) never starts: the documented stack is dead
     * after its first restart.
     */
    public function test_r3_04_the_compose_migrate_command_can_run_twice(): void
    {
        $this->assertSame(0, Artisan::call('migrate', ['--force' => true, '--seed' => true]));
        // second `docker compose up` with the same mysql-data volume
        $this->assertSame(0, Artisan::call('migrate', ['--force' => true, '--seed' => true]));
        $this->assertSame(1, User::where('email', 'staff@example.test')->count());
    }

    /**
     * R3-05 A staff user (no customer) can open /portal and the portal API answers 404, which the island
     * shows as "This item no longer exists." PUT on the same resource answers 403 (UpdateProfileRequest),
     * so the same endpoint gives two different answers to the same user. Not in the OpenAPI either.
     */
    public function test_r3_05_portal_profile_refuses_a_staff_user_consistently(): void
    {
        $staff = User::factory()->staff()->create();
        Sanctum::actingAs($staff);

        $this->putJson('/api/v1/portal/profile', ['name' => 'X Y', 'email' => 'x@example.test', 'phone' => '0612345678'])->assertForbidden();
        $this->getJson('/api/v1/portal/profile')->assertForbidden();
    }
}
