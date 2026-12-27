<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use PDOException;
use Tests\TestCase;

/** Hardening round 17: money, data and database (verifies the round-16 save retry). No outer test transaction: persist() runs at level 1 as in production. */
class Round17DataTest extends TestCase
{
    use DatabaseMigrations;

    private function failOnce(string $pattern, string $sqlState, string $message): void
    {
        $thrown = false;
        $text = 'SQLSTATE['.$sqlState.']: '.$message;
        DB::listen(function (QueryExecuted $q) use (&$thrown, $pattern, $sqlState, $text) {
            if ($thrown || ! preg_match($pattern, $q->sql) || $q->connection->transactionLevel() === 0) {
                return;
            }
            $thrown = true;
            $pdo = new class($text) extends PDOException {};
            (fn () => $this->code = $sqlState)->call($pdo);
            throw new QueryException($q->connectionName, $q->sql, $q->bindings, $pdo);
        });
    }

    private function save(): TestResponse
    {
        Sanctum::actingAs(User::factory()->staff()->create());
        $customer = Customer::factory()->create();
        $p = Product::factory()->create(['unit_price_minor' => 1000, 'vat_rate_bps' => 2000]);

        return $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id, 'discount_bps' => 0,
            'lines' => [['product_id' => $p->id, 'quantity' => 2, 'discount_bps' => 0]],
        ], ['Idempotency-Key' => (string) Str::uuid()]);
    }

    /**
     * R17-data-01: R16-data-01 retries only SQLSTATE 40001 (MySQL/Postgres deadlock). On SQLite, the default
     * database (.env.example, php artisan serve, e2e), the same lock conflict is SQLSTATE HY000 "5 database is
     * locked": the save transaction reads the counter (SHARED lock) and then updates it, and SQLite refuses the
     * upgrade at once when another save holds the write lock (no busy wait inside a deferred transaction).
     * Reproduced live: php -S with 10 workers on a file SQLite database, 30 parallel POST /api/v1/quotes
     * -> 27 x 201, 3 x 500 "database is locked" at Quote.php:89 (update quote_counters); 20 same-key posts -> 2 x 500.
     * Laravel's own ConcurrencyErrorDetector classifies this message as a concurrency error; persist() does not.
     */
    public function test_r17_data_01_a_sqlite_lock_conflict_in_the_save_transaction_is_retried_like_a_deadlock(): void
    {
        // R17-data-01
        $this->failOnce('/^update .quote_counters./i', 'HY000', 'General error: 5 database is locked');

        $res = $this->save();

        $res->assertStatus(201);
        $this->assertSame(1, Quote::count());
    }
}
