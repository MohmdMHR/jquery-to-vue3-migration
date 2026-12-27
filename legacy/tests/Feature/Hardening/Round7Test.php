<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Quote;
use App\Models\User;
use App\Support\Flags;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Hardening round 7: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round7Test extends TestCase
{
    use RefreshDatabase;

    /**
     * R7-04 The R6-08 fix sorts references by LENGTH first, then as strings. That is only right inside one year:
     * once a year passes Q-YYYY-9999 (the premise of R6-08), "Reference, newest first" lists Q-2026-10000 above
     * every quote of the following year, because "Q-2026-10000" is longer than "Q-2027-0001".
     */
    public function test_r7_04_reference_sort_puts_a_long_reference_from_last_year_above_the_new_year(): void
    {
        $staff = User::factory()->staff()->create();
        $customer = Customer::factory()->create();
        foreach (['Q-2026-9999', 'Q-2026-10000', 'Q-2027-0001', 'Q-2027-0002'] as $reference) {
            Quote::factory()->create(['reference' => $reference, 'customer_id' => $customer->id]);
        }

        $desc = $this->actingAs($staff)->getJson('/api/v1/quotes?sort=reference&dir=desc')->assertOk()->json('data.*.reference');
        $this->assertSame(['Q-2027-0002', 'Q-2027-0001', 'Q-2026-10000', 'Q-2026-9999'], $desc);
    }

    /**
     * R7-08 With portal.vue on, the migrated portal's "Your session has expired. Sign in" link is the loginUrl
     * prop CutoverController passes ('/legacy/login'). Opened directly it stores no intended URL, so after
     * signing in the customer lands on /legacy/portal: the jQuery page the flag retired (planted L-028 phone
     * rule, L-029 email 500...), not /portal. Staff get the cutover URL (/quotes/create) by default; customers do not.
     */
    public function test_r7_08_sign_in_again_from_the_vue_portal_lands_on_the_legacy_portal(): void
    {
        $customer = Customer::factory()->create();
        $user = User::factory()->create(['email' => 'r7-portal@example.test', 'password' => 'password', 'customer_id' => $customer->id]);
        $this->assertTrue(Flags::active('portal.vue'));

        $html = $this->actingAs($user)->get('/portal')->assertOk()->getContent();
        $this->assertSame(1, preg_match('/data-island="customer-portal" data-props="([^"]*)"/', $html, $m));
        $loginUrl = json_decode(html_entity_decode($m[1]), true)['loginUrl'];

        // the session expires; the user follows the island's link and signs in again
        auth()->logout();
        $this->flushSession();
        // the link leads to sign-in (and remembers where to come back to)
        $this->get($loginUrl)->assertRedirect('/legacy/login');
        $this->post('/legacy/login', ['email' => 'r7-portal@example.test', 'password' => 'password'])
            ->assertRedirect('/portal');
    }
}
