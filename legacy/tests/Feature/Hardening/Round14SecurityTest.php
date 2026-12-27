<?php

namespace Tests\Feature\Hardening;

use App\Http\Requests\Api\StoreApplicationRequest;
use App\Models\Customer;
use App\Models\OnboardingApplication;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Round 14, security/auth. The cutover URLs (/quotes, /portal) and the v1 API are gated (R1-09, R1-10, R3-05),
 * but the legacy routes that serve the SAME tables stay mounted, anonymous, in every environment (Docker runs
 * them in production, and each island's fallback link points at them). The gates are therefore bypassable.
 */
class Round14SecurityTest extends TestCase
{
    use RefreshDatabase;

    // R14-sec-01
    public function test_r14_sec_01_a_guest_cannot_list_every_quote_with_customer_names_through_the_legacy_ajax_route(): void
    {
        $customer = Customer::factory()->create(['name' => 'Secret Customer', 'company' => 'Secret Co']);
        Quote::factory()->create(['customer_id' => $customer->id]);

        // the v1 equivalent is staff only ...
        $this->getJson('/api/v1/quotes')->assertUnauthorized();
        // ... and so is the page
        $this->get('/quotes')->assertRedirect('/legacy/login');

        // but the legacy JSON the old page used answers anyone
        $res = $this->getJson('/legacy/ajax/quotes');
        $this->assertNotContains($res->status(), [200], 'guest read every quote: '.$res->getContent());
    }

    // R14-sec-01 (same hole, portal user): a customer reads every other customer's quotes and totals
    public function test_r14_sec_01_a_portal_user_cannot_read_other_customers_quotes_through_the_legacy_routes(): void
    {
        $mine = Customer::factory()->create();
        $other = Customer::factory()->create(['name' => 'Other Customer Name']);
        Quote::factory()->create(['customer_id' => $other->id]);
        $user = User::factory()->create(['customer_id' => $mine->id]);

        $this->actingAs($user)->getJson('/api/v1/quotes')->assertForbidden();
        $this->actingAs($user)->get('/legacy/quotes')->assertDontSee('Other Customer Name');
    }

    // R14-sec-02
    public function test_r14_sec_02_an_application_sent_through_the_new_onboarding_api_is_not_readable_by_id_by_a_guest(): void
    {
        $body = ['companyName' => 'Private Applicant SARL', 'ice' => '001234567000089', 'legalForm' => 'SARL', 'contactName' => 'Private Person',
            'email' => 'private@example.test', 'phone' => '0661234567', 'plan' => 'business', 'acceptedTerms' => true];
        $this->postJson('/api/v1/onboarding/applications', $body, ['Idempotency-Key' => (string) Str::uuid()])->assertCreated();
        $id = OnboardingApplication::query()->value('id'); // the public reference is ONB-<id>: the id is known/guessable

        $res = $this->getJson("/legacy/ajax/onboarding/confirmation/{$id}");
        $this->assertStringNotContainsString('Private Person', (string) $res->getContent(), 'guest read the applicant by sequential id');
    }

    // R14-sec-02 (enumeration): whether an email applied is answered to anyone
    // The legacy submit is chained through check-company/check-email, so the lookups stay open for guests
    // (catalogued as L-058, the "before"). Contained: rate limited like the API; the new flow has no lookup at all.
    public function test_r14_sec_02_the_legacy_who_applied_lookup_is_rate_limited_and_the_new_flow_has_none(): void
    {
        OnboardingApplication::factory()->create(['email' => 'applied@example.test']);

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/legacy/ajax/onboarding/check-email', ['email' => "probe{$i}@example.test"])->assertOk();
        }
        $this->postJson('/legacy/ajax/onboarding/check-email', ['email' => 'applied@example.test'])->assertStatus(429);

        $lookups = collect(Route::getRoutes()->getRoutes())
            ->map(fn ($r) => $r->uri())->filter(fn ($u) => str_starts_with($u, 'api/') && preg_match('/check|exists|lookup/', $u));
        $this->assertSame([], $lookups->values()->all(), 'the API must not offer a who-applied lookup');
        // and the new flow's rules have no uniqueness check that would answer "already applied"
        $this->assertStringNotContainsString('unique', json_encode((new StoreApplicationRequest)->rules()));
    }

    // R14-sec-03
    public function test_r14_sec_03_a_guest_cannot_create_a_quote_with_client_totals_through_the_legacy_route(): void
    {
        $customer = Customer::factory()->create();
        $this->postJson('/api/v1/quotes', [])->assertUnauthorized();

        $this->postJson('/legacy/ajax/quotes', ['customer_id' => $customer->id, 'total' => '0.01', 'subtotal' => '0.01']);
        $this->assertSame(0, Quote::count(), 'a guest wrote a quote with a client-chosen total');
    }

    // R14-sec-04
    public function test_r14_sec_04_a_staff_user_opening_the_legacy_portal_gets_403_not_a_500(): void
    {
        $staff = User::factory()->staff()->create();

        $this->actingAs($staff)->get('/legacy/portal')->assertForbidden();
    }

    // R14-sec-05: `page` is validated as integer with no upper bound; (page-1)*per_page overflows to a float and
    // PHP 8.5+ (allowed by the documented "PHP 8.4+" and composer ^8.4.1) warns on the int cast -> ErrorException -> 500
    public function test_r14_sec_05_a_huge_page_number_is_a_422_not_a_500_on_every_paged_route(): void
    {
        $customer = Customer::factory()->create();
        Quote::factory()->create(['customer_id' => $customer->id]); // the paginator skips the page query when there are no rows
        $staff = User::factory()->staff()->create();
        $portal = User::factory()->create(['customer_id' => $customer->id]);
        $huge = '922337203685477580';

        $this->actingAs($staff)->getJson("/api/v1/quotes?page={$huge}")->assertStatus(422);
        $this->actingAs($staff)->getJson("/api/v1/customers?page={$huge}")->assertStatus(422);
        $this->actingAs($portal)->getJson("/api/v1/portal/quotes?page={$huge}")->assertStatus(422);
    }
}
