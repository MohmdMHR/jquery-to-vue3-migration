<?php

namespace Tests\Feature\Api;

use App\Models\Customer;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** The quoting API is a staff tool (hardening R1-09, R1-10). */
class StaffApiAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_anonymous_users_get_401_everywhere_on_the_quoting_api(): void
    {
        $quote = Quote::factory()->create();
        foreach (['/api/v1/quotes', "/api/v1/quotes/{$quote->id}", '/api/v1/customers', '/api/v1/products'] as $url) {
            $this->getJson($url)->assertUnauthorized();
        }
        $this->postJson('/api/v1/quotes', [])->assertUnauthorized();
    }

    public function test_portal_users_get_403_on_the_quoting_api(): void
    {
        Sanctum::actingAs(User::factory()->create(['customer_id' => Customer::factory()->create()->id]));
        $this->getJson('/api/v1/quotes')->assertForbidden();
        $this->getJson('/api/v1/customers')->assertForbidden();
    }
}
