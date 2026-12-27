<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Quote;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Hardening round 15: money, data and database. */
class Round15DataTest extends TestCase
{
    use RefreshDatabase;

    /**
     * R15-data-01: since R14-setup-03 the demo logins are seeded on every `db:seed` / `migrate --seed`, also on a
     * database the seeder did not fill (seed() is skipped when customers exist). The portal login with the published
     * password `password` is then attached to `Customer::orderBy('id')->value('id')`: whatever customer has the lowest
     * id, not a fictional demo one. Before R14 the logins were only created together with the fictional data.
     */
    public function test_r15_data_01_the_published_portal_login_is_never_attached_to_a_customer_the_seeder_did_not_create(): void
    {
        // R15-data-01
        // a database that already holds customers the seeder did not create (imported, or created through the app)
        $existing = Customer::factory()->create(['name' => 'Existing Customer', 'email' => 'contact@existing-company.test']);

        (new DatabaseSeeder)->run(); // APP_ENV=testing: not production, so demo logins are seeded

        // fixed by skipping the portal login when the seeded demo customer is not there
        $portal = User::where('email', 'portal@example.test')->first();
        $this->assertTrue($portal === null || $portal->customer_id !== $existing->id, 'portal@example.test / password opens the portal of a customer the seeder did not create');
        $this->assertNull($portal);
    }

    // R15-data-02: references come from a per-year counter row locked in the save transaction; a number
    // written outside the counter (the legacy page's COUNT()+1, L-025) is still never reused
    public function test_r15_data_02_the_counter_skips_numbers_taken_outside_it(): void
    {
        $year = Quote::businessYear();
        Quote::ensureCounter($year);
        Quote::factory()->create(['reference' => sprintf('Q-%d-0500', $year)]);

        $first = DB::transaction(fn () => Quote::nextReference($year));
        $second = DB::transaction(fn () => Quote::nextReference($year));

        $this->assertSame(sprintf('Q-%d-0501', $year), $first);
        $this->assertSame(sprintf('Q-%d-0502', $year), $second);
        $this->assertSame(502, (int) DB::table('quote_counters')->where('year', $year)->value('last'));
    }
}
