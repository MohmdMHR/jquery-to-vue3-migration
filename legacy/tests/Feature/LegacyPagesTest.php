<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Smoke test only: the legacy pages must keep rendering while the strangler fig
 * replaces them. The planted bugs are intentionally NOT tested here.
 */
class LegacyPagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_legacy_pages_render(): void
    {
        foreach (['/legacy', '/legacy/onboarding', '/legacy/login'] as $url) {
            $this->get($url)->assertOk();
        }
        // quoting pages are staff only since round 14 (L-059), like /quotes
        $staffOnly = ['/legacy/quotes', '/legacy/quotes/create'];
        foreach ($staffOnly as $url) {
            $this->get($url)->assertRedirect('/legacy/login');
        }
        $this->actingAs(User::where('email', 'staff@example.test')->firstOrFail());
        foreach ($staffOnly as $url) {
            $this->get($url)->assertOk();
        }
    }

    public function test_portal_redirects_guests_and_renders_for_the_demo_user(): void
    {
        $this->get('/legacy/portal')->assertRedirect('/legacy/login');

        $user = User::where('email', 'portal@example.test')->firstOrFail();
        $this->actingAs($user)->get('/legacy/portal')->assertOk()->assertSee('Mon profil');
    }

    public function test_legacy_ajax_endpoints_answer(): void
    {
        $this->getJson('/legacy/ajax/customers?q=a')->assertUnauthorized();
        $this->actingAs(User::where('email', 'staff@example.test')->firstOrFail());
        $this->getJson('/legacy/ajax/customers?q=a')->assertOk();
        // by a real id: MySQL keeps auto-increment counters across RefreshDatabase rollbacks, so id 1 may not exist
        $productId = Product::query()->value('id');
        $this->getJson("/legacy/ajax/product-price/{$productId}")->assertOk()->assertJsonStructure(['price', 'vat']);
        $this->getJson('/legacy/ajax/quotes?sort=reference&dir=asc')->assertOk()->assertJsonCount(120);
    }
}
