<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Round13Test extends TestCase
{
    use RefreshDatabase;

    /**
     * R13-04 (MySQL, the documented production database): `users:create x --customer=1abc` (a typo) passes the
     * "customer exists" check, because MySQL casts '1abc' to 1 when comparing with the integer key, then crashes
     * with SQLSTATE 1265 "Data truncated for column customer_id" instead of the command's own clean error.
     * On SQLite the same input is refused cleanly ("No customer with id 1abc").
     */
    public function test_r13_04_users_create_with_a_non_numeric_customer_id_fails_cleanly_instead_of_a_sql_error(): void
    {
        // fix: refused before the password prompt on every database (ctype_digit), so this now runs on SQLite too
        $customer = Customer::factory()->create();
        $this->artisan('users:create', ['email' => 'typo@example.test', '--customer' => $customer->id.'abc'])
            ->expectsOutputToContain('numeric customer id')
            ->assertFailed();
        $this->assertSame(0, User::count());
    }
}
