<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CreateUserCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_creates_a_staff_login(): void
    {
        $this->artisan('users:create', ['email' => 'Boss@Example.test', '--staff' => true])
            ->expectsQuestion('Password (at least 12 characters)', 'a-long-password')->assertSuccessful();
        $user = User::where('email', 'boss@example.test')->firstOrFail();
        $this->assertTrue($user->is_staff);
        $this->assertTrue($user->can('staff'));
    }

    public function test_creates_a_portal_login_for_an_existing_customer(): void
    {
        $customer = Customer::factory()->create();
        $this->artisan('users:create', ['email' => 'c@example.test', '--customer' => $customer->id])
            ->expectsQuestion('Password (at least 12 characters)', 'a-long-password')->assertSuccessful();
        $this->assertTrue(User::where('email', 'c@example.test')->firstOrFail()->can('customer'));
    }

    public function test_refuses_ambiguous_or_weak_input(): void
    {
        $this->artisan('users:create', ['email' => 'x@example.test'])->assertFailed();
        $this->artisan('users:create', ['email' => 'x@example.test', '--staff' => true, '--customer' => 1])->assertFailed();
        $this->artisan('users:create', ['email' => 'x@example.test', '--staff' => true])
            ->expectsQuestion('Password (at least 12 characters)', 'short')->assertFailed();
        $this->assertSame(0, User::count());
    }
}
