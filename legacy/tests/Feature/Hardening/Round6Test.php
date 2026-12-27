<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Hardening round 6: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round6Test extends TestCase
{
    use RefreshDatabase;

    /**
     * R6-08 R1-06 made the reference sequence continue past Q-YYYY-9999 (ordered by length, then value),
     * but GET /api/v1/quotes?sort=reference still sorts the column as a string: "Q-2026-9999" > "Q-2026-10000".
     * From the 10 000th quote of a year, "Reference, descending" puts Q-2026-9999 above every newer quote,
     * and ascending puts Q-2026-10000 between Q-2026-1000 and Q-2026-1001.
     */
    public function test_r6_08_quote_list_sorts_references_past_9999_in_number_order(): void
    {
        $staff = User::factory()->staff()->create();
        $customer = Customer::factory()->create();
        foreach (['Q-2026-1000', 'Q-2026-1001', 'Q-2026-9999', 'Q-2026-10000'] as $reference) {
            Quote::factory()->create(['reference' => $reference, 'customer_id' => $customer->id]);
        }

        $desc = $this->actingAs($staff)->getJson('/api/v1/quotes?sort=reference&dir=desc')->assertOk()->json('data.*.reference');
        $this->assertSame(['Q-2026-10000', 'Q-2026-9999', 'Q-2026-1001', 'Q-2026-1000'], $desc);

        $asc = $this->actingAs($staff)->getJson('/api/v1/quotes?sort=reference&dir=asc')->assertOk()->json('data.*.reference');
        $this->assertSame(['Q-2026-1000', 'Q-2026-1001', 'Q-2026-9999', 'Q-2026-10000'], $asc);
    }
}
