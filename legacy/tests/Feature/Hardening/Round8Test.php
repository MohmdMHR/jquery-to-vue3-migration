<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Hardening round 8: each test proves a defect in the new code. They fail on purpose until fixed.
 *
 * The suite runs on SQLite only, but Docker (mysql:8.4), the LAMP and the WAMP guides all run MySQL.
 * No MySQL server is available to the tests, so these tests route the real requests through Laravel's
 * MySQL connection and grammar (its PDO pointed at the migrated SQLite database) and check the exact
 * SQL and values MySQL would receive against MySQL's own rules.
 */
class Round8Test extends TestCase
{
    use RefreshDatabase;

    private string $originalConnection = 'sqlite';

    protected function setUp(): void
    {
        parent::setUp();
        $this->originalConnection = config('database.default');
    }

    protected function tearDown(): void
    {
        // back to the connection the run started with, so RefreshDatabase rolls back the right transaction
        config(['database.default' => $this->originalConnection]);
        parent::tearDown();
    }

    /** Send every query through the `mysql` connection (MySQL grammar), executed on the test SQLite PDO; returns the SQL log. */
    private function throughMysqlGrammar(): \ArrayObject
    {
        $pdo = DB::connection()->getPdo();
        config(['database.default' => 'mysql']);
        DB::purge('mysql');
        DB::connection('mysql')->setPdo($pdo)->setReadPdo($pdo);
        $log = new \ArrayObject;
        DB::listen(function ($q) use ($log) {
            if ($q->connectionName === 'mysql') {
                $log->append(['sql' => $q->sql, 'bindings' => $q->bindings]);
            }
        });

        return $log;
    }

    /**
     * MySQL lexical rule (default sql_mode; Laravel's `strict` modes do not add NO_BACKSLASH_ESCAPES):
     * inside a '...' or "..." literal a backslash escapes the next character. Returns true when a literal is left open.
     */
    private static function leavesMysqlLiteralOpen(string $sql): bool
    {
        $quote = null;
        for ($i = 0, $n = strlen($sql); $i < $n; $i++) {
            $c = $sql[$i];
            if ($quote === null) {
                if ($c === "'" || $c === '"' || $c === '`') {
                    $quote = $c;
                }

                continue;
            }
            if ($quote !== '`' && $c === '\\') {
                $i++; // escaped character

                continue;
            }
            if ($c === $quote) {
                if (($sql[$i + 1] ?? '') === $quote) {
                    $i++; // doubled quote

                    continue;
                }
                $quote = null;
            }
        }

        return $quote !== null;
    }

    /**
     * R8-01 The search fix (round 1 leads: "portable LIKE … ESCAPE for SQLite") writes `ESCAPE '\'`. In MySQL a
     * backslash inside a literal escapes the closing quote, so the statement is a syntax error (1064) and the
     * request is a 500. On the documented MySQL stacks (Docker, LAMP, WAMP) the quote builder's customer search
     * (the only way to pick a customer, so no quote can be saved) and the quote list search both fail.
     */
    public function test_r8_01_customer_and_quote_search_send_mysql_an_unterminated_string_literal(): void
    {
        if (config('database.default') === 'mysql') {
            $this->markTestSkipped('This test simulates MySQL on SQLite; the real MySQL run (CI backend-mysql job) covers it directly.');
        }
        $staff = User::factory()->staff()->create();
        Customer::factory()->create(['name' => 'Salma Bennani']);
        $log = $this->throughMysqlGrammar();

        $this->actingAs($staff)->getJson('/api/v1/customers?search=Salma')->assertOk();
        $this->actingAs($staff)->getJson('/api/v1/quotes?search=Q-2026')->assertOk();

        $likes = array_values(array_filter(array_column($log->getArrayCopy(), 'sql'), fn ($s) => str_contains($s, ' LIKE ')));
        $this->assertNotEmpty($likes, 'control: the searches ran through the MySQL connection');
        $broken = array_values(array_filter($likes, fn ($s) => self::leavesMysqlLiteralOpen($s)));
        $this->assertSame([], $broken, 'SQL that MySQL cannot parse (string literal never closed)');
    }

    /**
     * R8-02 The onboarding API (R1-07 fix) first inserts the application with a temporary reference
     * 'TMP-'.uuid (40 characters) into `onboarding_applications.reference`, declared `string('reference', 20)`.
     * SQLite ignores VARCHAR lengths; MySQL in Laravel's strict mode refuses the row ("Data too long",
     * SQLSTATE 22001), so on Docker/LAMP/WAMP every onboarding submission is a 500 and no application is stored.
     */
    public function test_r8_02_onboarding_inserts_a_reference_longer_than_its_mysql_column(): void
    {
        if (config('database.default') === 'mysql') {
            $this->markTestSkipped('This test simulates MySQL on SQLite; the real MySQL run (CI backend-mysql job) covers it directly.');
        }
        // the column as MySQL creates it, compiled from the real migration by Laravel's MySQL grammar
        $this->throughMysqlGrammar();
        $ddl = DB::connection('mysql')->pretend(function () {
            Schema::swap(DB::connection('mysql')->getSchemaBuilder()); // the migration uses the Schema facade
            (require database_path('migrations/2026_12_27_120003_create_onboarding_applications_table.php'))->up();
        });
        $create = collect($ddl)->pluck('query')->first(fn ($q) => str_starts_with($q, 'create table `onboarding_applications`'));
        $this->assertNotNull($create, 'control: the migration compiled with the MySQL grammar');
        $this->assertSame(1, preg_match('/`reference` varchar\((\d+)\)/', $create, $m));
        $width = (int) $m[1];

        $log = $this->throughMysqlGrammar();
        // the shared PDO is already inside the RefreshDatabase transaction: let the mysql connection nest with savepoints
        (fn () => $this->transactions = 1)->call(DB::connection('mysql'));
        $this->withHeader('Idempotency-Key', (string) Str::uuid())->postJson('/api/v1/onboarding/applications', [
            'companyName' => 'Atlas Demo SARL', 'ice' => '001234567000089', 'legalForm' => 'SARL',
            'contactName' => 'Karim Idrissi', 'email' => 'karim@example.test', 'phone' => '0612345678',
            'plan' => 'business', 'acceptedTerms' => true,
        ]); // status not asserted: only the INSERT matters here (the follow-up UPDATE uses MySQL syntax the SQLite PDO cannot run)

        $insert = collect($log->getArrayCopy())->first(fn ($q) => str_starts_with($q['sql'], 'insert into `onboarding_applications`'));
        $this->assertNotNull($insert, 'control: the insert ran through the MySQL connection');
        $columns = array_map(fn ($c) => trim($c, '` '), explode(',', Str::between($insert['sql'], '(', ')')));
        $reference = $insert['bindings'][array_search('reference', $columns, true)];
        $this->assertLessThanOrEqual($width, mb_strlen($reference), "inserted reference '$reference' does not fit varchar($width)");
    }
}
