<?php

namespace Tests\Feature\Api;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class QuoteApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs(User::factory()->staff()->create()); // staff
    }

    private function payload(array $override = []): array
    {
        $customer = Customer::factory()->create();
        $a = Product::factory()->create(['unit_price_minor' => 5000, 'vat_rate_bps' => 2000]);
        $b = Product::factory()->create(['unit_price_minor' => 3000, 'vat_rate_bps' => 700]);

        return array_merge([
            'customer_id' => $customer->id,
            'discount_bps' => 0,
            'lines' => [
                ['product_id' => $a->id, 'quantity' => 2, 'discount_bps' => 0],
                ['product_id' => $b->id, 'quantity' => 1, 'discount_bps' => 0],
            ],
        ], $override);
    }

    public function test_creates_a_quote_with_server_computed_totals(): void
    {
        $res = $this->postJson('/api/v1/quotes', $this->payload(), ['Idempotency-Key' => (string) Str::uuid()]);

        $res->assertCreated()
            ->assertJsonPath('data.subtotal_minor', 13000)
            ->assertJsonPath('data.vat_minor', 2210)
            ->assertJsonPath('data.total_minor', 15210)
            ->assertJsonCount(2, 'data.lines');
        $this->assertMatchesRegularExpression('/^Q-\d{4}-\d{4}$/', $res->json('data.reference'));
    }

    public function test_ignores_any_totals_or_prices_sent_by_the_client(): void
    {
        $p = $this->payload();
        $p['total_minor'] = 1;
        $p['lines'][0]['unit_price_minor'] = 1;
        $res = $this->postJson('/api/v1/quotes', $p, ['Idempotency-Key' => (string) Str::uuid()]);
        // unknown keys inside a line are refused outright; unknown top-level keys are dropped
        $res->assertStatus(422)->assertJsonValidationErrors(['lines.0']);

        unset($p['lines'][0]['unit_price_minor']);
        $this->postJson('/api/v1/quotes', $p, ['Idempotency-Key' => (string) Str::uuid()])
            ->assertCreated()->assertJsonPath('data.total_minor', 15210);
    }

    public function test_same_idempotency_key_replays_instead_of_duplicating(): void
    {
        $key = (string) Str::uuid();
        $p = $this->payload();
        $first = $this->postJson('/api/v1/quotes', $p, ['Idempotency-Key' => $key])->assertCreated();
        $second = $this->postJson('/api/v1/quotes', $p, ['Idempotency-Key' => $key])->assertOk();

        $this->assertSame($first->json('data.id'), $second->json('data.id'));
        $this->assertSame(1, Quote::count());
    }

    public function test_reusing_a_key_for_a_different_body_is_a_conflict(): void
    {
        $key = (string) Str::uuid();
        $p = $this->payload();
        $this->postJson('/api/v1/quotes', $p, ['Idempotency-Key' => $key])->assertCreated();
        $p['discount_bps'] = 500;
        $this->postJson('/api/v1/quotes', $p, ['Idempotency-Key' => $key])->assertStatus(409);
    }

    public function test_requires_an_idempotency_key(): void
    {
        $this->postJson('/api/v1/quotes', $this->payload())->assertStatus(422)->assertJsonValidationErrors('idempotency_key');
        $this->postJson('/api/v1/quotes', $this->payload(), ['Idempotency-Key' => 'not-a-uuid'])->assertStatus(422);
    }

    public function test_rejects_hostile_and_out_of_range_input(): void
    {
        $key = fn () => ['Idempotency-Key' => (string) Str::uuid()];
        $p = $this->payload();

        foreach ([
            ['lines.0.quantity', -1], ['lines.0.quantity', 0], ['lines.0.quantity', 10000], ['lines.0.quantity', '2'], ['lines.0.quantity', 1.5],
            ['lines.0.discount_bps', 10001], ['discount_bps', -5], ['customer_id', 999999], ['lines.0.product_id', 999999],
        ] as [$path, $value]) {
            $bad = $p;
            data_set($bad, $path, $value);
            $this->postJson('/api/v1/quotes', $bad, $key())->assertStatus(422)->assertJsonValidationErrors([$path]);
        }

        $this->postJson('/api/v1/quotes', [...$p, 'lines' => []], $key())->assertStatus(422);
        $this->postJson('/api/v1/quotes', [...$p, 'lines' => array_fill(0, 201, $p['lines'][0])], $key())->assertStatus(422);
        $this->assertSame(0, Quote::count());
    }

    public function test_list_is_paginated_searchable_sortable_and_has_no_n_plus_1(): void
    {
        Quote::factory()->count(45)->create();
        \DB::enableQueryLog();
        $res = $this->getJson('/api/v1/quotes?sort=total_minor&dir=asc&page=2')->assertOk();
        $this->assertLessThanOrEqual(4, count(\DB::getQueryLog()), 'eager loading keeps the query count flat');
        $res->assertJsonPath('meta.current_page', 2)->assertJsonPath('meta.total', 45)->assertJsonCount(20, 'data');
        $totals = array_column($res->json('data'), 'total_minor');
        $sorted = $totals;
        sort($sorted);
        $this->assertSame($sorted, $totals);

        $this->getJson('/api/v1/quotes?sort=password')->assertStatus(422);
        $this->getJson('/api/v1/quotes?search='.urlencode("%' OR 1=1 --"))->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_list_filters_by_status_across_all_pages_and_refuses_unknown_values(): void
    {
        Quote::factory()->count(25)->create(['status' => 'sent']);
        Quote::factory()->count(5)->create(['status' => 'draft']);

        $res = $this->getJson('/api/v1/quotes?status=sent')->assertOk();
        $res->assertJsonPath('meta.total', 25);
        $this->assertSame(['sent'], array_values(array_unique(array_column($res->json('data'), 'status'))));
        $this->getJson('/api/v1/quotes?status=sent&page=2')->assertOk()->assertJsonCount(5, 'data');
        $this->getJson('/api/v1/quotes?status=pending')->assertStatus(422)->assertJsonValidationErrors('status');
    }

    public function test_customer_search_treats_wildcards_literally(): void
    {
        Customer::factory()->create(['name' => 'Salma Bennani']);
        $this->getJson('/api/v1/customers?search=%25')->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/v1/customers?search=salma')->assertOk()->assertJsonPath('meta.total', 1);
    }

    public function test_hostile_product_names_come_back_as_plain_json_text(): void
    {
        Product::factory()->create(['name' => '<img src=x onerror=alert(1)>']);
        $this->getJson('/api/v1/products')->assertOk()->assertJsonFragment(['name' => '<img src=x onerror=alert(1)>']);
    }
}
