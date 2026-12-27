<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Hardening round 16: money, data and database (verifies the round-15 per-year counter). */
class Round16DataTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /**
     * R16-data-01: persist() creates the counter row for Quote::businessYear() outside the transaction, then
     * nextReference() inside the transaction computes businessYear() again. A save that straddles midnight on
     * 31 December (business time) finds no row for the new year and takes the fallback: ensureCounter() (INSERT
     * IGNORE) inside the save transaction, right after a SELECT ... FOR UPDATE on the missing row. That is the
     * gap-lock deadlock the code's own comment says it avoids. On MySQL 8.4, 30 parallel
     * DB::transaction(fn () => Quote::nextReference(2042)) on a fresh year gave 27 x SQLSTATE 40001 (1213 Deadlock);
     * persist() only retries UniqueConstraintViolationException, so each one is a 500 on POST /api/v1/quotes.
     */
    public function test_r16_data_01_a_save_that_straddles_new_year_never_inserts_the_counter_inside_the_save_transaction(): void
    {
        // R16-data-01
        Sanctum::actingAs(User::factory()->staff()->create());
        $customer = Customer::factory()->create();
        $p = Product::factory()->create(['unit_price_minor' => 1000, 'vat_rate_bps' => 2000]);

        Carbon::setTestNow(Carbon::parse('2026-12-31 23:59:59.900', Quote::BUSINESS_TIMEZONE));
        $baseLevel = DB::transactionLevel();
        $insideTransaction = [];
        DB::listen(function (QueryExecuted $q) use ($baseLevel, &$insideTransaction) {
            if (! preg_match('/insert .*quote_counters/i', $q->sql)) {
                return;
            }
            if ($q->connection->transactionLevel() > $baseLevel) {
                $insideTransaction[] = $q->sql;
            } else {
                // the clock passes midnight between ensureCounter() and the save transaction
                Carbon::setTestNow(Carbon::parse('2027-01-01 00:00:00.010', Quote::BUSINESS_TIMEZONE));
            }
        });

        $res = $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id, 'discount_bps' => 0,
            'lines' => [['product_id' => $p->id, 'quantity' => 1, 'discount_bps' => 0]],
        ], ['Idempotency-Key' => (string) Str::uuid()]);

        $res->assertStatus(201);
        $this->assertSame([], $insideTransaction, 'the counter row was inserted inside the save transaction (gap-lock deadlock on MySQL)');
    }
}
