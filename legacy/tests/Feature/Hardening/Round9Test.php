<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Hardening round 9: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round9Test extends TestCase
{
    use RefreshDatabase;

    private function key(): array
    {
        return ['Idempotency-Key' => (string) Str::uuid()];
    }

    /**
     * R9-01 Two staff members saving quotes at the same moment both read the same next reference; the loser
     * hits the unique index on `reference`. persist() is meant to retry that collision, but it gives up whenever
     * the exception message contains "idempotency_key", and Laravel's QueryException message always carries
     * the INSERT statement, whose column list names `idempotency_key`. So the retry never runs: 500.
     * Targets MySQL (the documented stacks) and fails on SQLite too.
     */
    public function test_r9_01_concurrent_quote_reference_collision_is_retried_not_500(): void
    {
        Sanctum::actingAs(User::factory()->staff()->create());
        $customer = Customer::factory()->create();
        $rival = Customer::factory()->create();
        $p = Product::factory()->create(['unit_price_minor' => 1000, 'vat_rate_bps' => 2000]);

        // a concurrent request takes the same next reference between nextReference() and our INSERT
        $fired = false;
        Quote::creating(function (Quote $q) use (&$fired, $rival) {
            if ($fired) {
                return;
            }
            $fired = true;
            DB::table('quotes')->insert([
                'reference' => $q->reference, 'customer_id' => $rival->id, 'status' => 'draft',
                'idempotency_key' => (string) Str::uuid(), 'created_at' => now(), 'updated_at' => now(),
            ]);
        });

        $res = $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id,
            'discount_bps' => 0,
            'lines' => [['product_id' => $p->id, 'quantity' => 1, 'discount_bps' => 0]],
        ], $this->key());

        $this->assertSame(201, $res->status(), 'a reference collision must be retried (comment in persist()), got: '.substr((string) $res->getContent(), 0, 300));
    }
}
