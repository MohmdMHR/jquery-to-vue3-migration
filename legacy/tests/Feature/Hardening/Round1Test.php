<?php

namespace Tests\Feature\Hardening;

use App\Domain\Quoting\QuoteCalculator;
use App\Mail\QuoteMail;
use App\Models\Customer;
use App\Models\OnboardingApplication;
use App\Models\Product;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Hardening round 1: each test proves a defect in the new API. They fail on purpose until fixed. */
class Round1Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        if (! in_array($this->name(), ['test_r1_10_quote_detail_is_not_readable_by_anonymous_users', 'test_r1_20_portal_lists_all_of_my_quotes_or_pages_them', 'test_r1_07_onboarding_reference_race_does_not_lose_the_application'], true)) {
            Sanctum::actingAs(User::factory()->staff()->create());
        }
    }

    private function key(): array
    {
        return ['Idempotency-Key' => (string) Str::uuid()];
    }

    /** R1-01 QuoteCalculator::allocate overflows int64 for in-range quotes (TypeError instead of totals). */
    public function test_r1_01_quote_discount_allocation_does_not_overflow_for_in_range_values(): void
    {
        // 100 x 1 000 000,00 MAD (both inside CONTRIBUTING limits) with a 10% quote discount
        $lines = [
            ['quantity' => 100, 'unitPriceMinor' => 100_000_000, 'discountBps' => 0, 'vatRateBps' => 2000],
            ['quantity' => 1, 'unitPriceMinor' => 1, 'discountBps' => 0, 'vatRateBps' => 2000],
        ];
        $t = QuoteCalculator::compute($lines, 1000);

        $this->assertSame(10_000_000_001, $t['subtotal']);
        $this->assertSame(1_000_000_000, $t['quoteDiscount']);
        $this->assertSame($t['quoteDiscount'], array_sum(array_column($t['lines'], 'quoteDiscountShare')));
    }

    /** R1-02 Same overflow through the API: a valid quote request returns 500 (client shows totals, server crashes). */
    public function test_r1_02_api_creates_large_but_valid_quote_with_quote_discount(): void
    {
        $customer = Customer::factory()->create();
        $p = Product::factory()->create(['unit_price_minor' => 100_000_000, 'vat_rate_bps' => 2000]);

        $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id,
            'discount_bps' => 1000,
            'lines' => [['product_id' => $p->id, 'quantity' => 100, 'discount_bps' => 0]],
        ], $this->key())->assertCreated()->assertJsonPath('data.discount_minor', 1_000_000_000);
    }

    /** R1-03 `lines` sent as a JSON object passes validation and crashes the calculator (500 instead of 422). */
    public function test_r1_03_lines_as_json_object_is_a_422_not_a_500(): void
    {
        $customer = Customer::factory()->create();
        $p = Product::factory()->create(['unit_price_minor' => 1000, 'vat_rate_bps' => 2000]);

        $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id,
            'discount_bps' => 0,
            'lines' => ['a' => ['product_id' => $p->id, 'quantity' => 1, 'discount_bps' => 0]],
        ], $this->key())->assertStatus(422);
    }

    /** R1-04 A catalogue product written by the legacy screen (unsupported VAT rate) makes POST /quotes return 500. */
    public function test_r1_04_product_with_unsupported_vat_rate_is_refused_with_422(): void
    {
        $customer = Customer::factory()->create();
        // legacy /legacy/ajax/products stores any vat_rate_bps the browser sends (L-015)
        $p = Product::factory()->create(['unit_price_minor' => 1000, 'vat_rate_bps' => 1900]);

        $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id,
            'discount_bps' => 0,
            'lines' => [['product_id' => $p->id, 'quantity' => 1, 'discount_bps' => 0]],
        ], $this->key())->assertStatus(422);
    }

    /** R1-05 GET /customers?search[]=x crashes with "Array to string conversion" (500 instead of 422 or 200). */
    public function test_r1_05_customer_search_as_array_is_not_a_server_error(): void
    {
        Customer::factory()->count(2)->create();
        $status = $this->getJson('/api/v1/customers?search[]=x')->status();
        $this->assertContains($status, [200, 422]);
    }

    /** R1-06 Quote references sort as strings: after Q-YYYY-9999 every new quote collides and POST /quotes returns 500. */
    public function test_r1_06_quote_reference_sequence_survives_ten_thousand(): void
    {
        $customer = Customer::factory()->create();
        $year = now()->format('Y');
        Quote::factory()->create(['customer_id' => $customer->id, 'reference' => "Q-$year-9999"]);
        Quote::factory()->create(['customer_id' => $customer->id, 'reference' => "Q-$year-10000"]);
        $p = Product::factory()->create(['unit_price_minor' => 1000, 'vat_rate_bps' => 2000]);

        $res = $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id,
            'discount_bps' => 0,
            'lines' => [['product_id' => $p->id, 'quantity' => 1, 'discount_bps' => 0]],
        ], $this->key());

        $res->assertCreated()->assertJsonPath('data.reference', "Q-$year-10001");
    }

    /** R1-07 Two different onboarding applications racing for the same ONB reference: the loser gets 404 and its data is lost. */
    public function test_r1_07_onboarding_reference_race_does_not_lose_the_application(): void
    {
        // simulate a concurrent request that inserts the same next reference between max(id) and our insert
        $fired = false;
        OnboardingApplication::creating(function (OnboardingApplication $app) use (&$fired) {
            if ($fired) {
                return;
            }
            $fired = true;
            DB::table('onboarding_applications')->insert([
                'reference' => $app->reference, 'company_name' => 'Other SARL', 'ice' => '000000000000001',
                'legal_form' => 'SARL', 'contact_name' => 'Other Person', 'email' => 'other@example.test',
                'phone' => '+212612345679', 'plan' => 'starter', 'accepted_terms' => true, 'status' => 'received',
                'idempotency_key' => (string) Str::uuid(), 'created_at' => now(), 'updated_at' => now(),
            ]);
        });

        $res = $this->postJson('/api/v1/onboarding/applications', [
            'companyName' => 'Atlas Digital', 'ice' => '001234567000089', 'legalForm' => 'SARL',
            'contactName' => 'Salma Idrissi', 'email' => 'salma@example.test', 'phone' => '0612345678',
            'plan' => 'business', 'acceptedTerms' => true,
        ], $this->key());

        $res->assertCreated();
        // the simulated rival row is inserted inside our transaction, so the retry rolls it back; a real rival
        // commits on its own. What matters: our application is saved with a real reference, not lost behind a 404.
        $mine = OnboardingApplication::where('company_name', 'Atlas Digital')->first();
        $this->assertNotNull($mine);
        $this->assertSame($res->json('data.reference'), $mine->reference);
        $this->assertMatchesRegularExpression('/^ONB-\d{6}$/', $mine->reference);
    }

    /** R1-08 line_total_minor means "after quote discount" for API quotes but "after line discount" for seeded ones; the email lines no longer add up to the Subtotal it prints. */
    public function test_r1_08_email_line_amounts_add_up_to_the_subtotal(): void
    {
        $customer = Customer::factory()->create();
        $a = Product::factory()->create(['unit_price_minor' => 10_000, 'vat_rate_bps' => 2000]);
        $b = Product::factory()->create(['unit_price_minor' => 5_000, 'vat_rate_bps' => 2000]);

        $id = $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id,
            'discount_bps' => 1000,
            'lines' => [
                ['product_id' => $a->id, 'quantity' => 1, 'discount_bps' => 0],
                ['product_id' => $b->id, 'quantity' => 1, 'discount_bps' => 0],
            ],
        ], $this->key())->assertCreated()->json('data.id');

        $quote = Quote::with('lines')->findOrFail($id);
        $this->assertSame($quote->subtotal_minor, (int) $quote->lines->sum('line_total_minor'),
            'email shows each line_total_minor then "Subtotal" and "Discount": lines must sum to the subtotal or the discount is shown twice');
        $html = (new QuoteMail($quote))->render();
        $this->assertStringContainsString('100,00 MAD', $html);
    }

    /** R1-09 Unauthenticated GET /customers leaks every customer's email and phone (the quote builder only needs id, name, company). */
    public function test_r1_09_public_customer_search_does_not_expose_contact_details(): void
    {
        Customer::factory()->create(['email' => 'victim@example.test', 'phone' => '+212612345678']);
        // fix moved this endpoint behind staff auth (R1-10); even staff search must not carry contact details
        Sanctum::actingAs(User::factory()->staff()->create());
        $body = $this->getJson('/api/v1/customers')->assertOk()->getContent();
        $this->assertStringNotContainsString('victim@example.test', $body);
        $this->assertStringNotContainsString('+212612345678', $body);
    }

    /** R1-10 Unauthenticated GET /quotes/{id} returns any customer's quote by sequential id (portal scoping bypassed). */
    public function test_r1_10_quote_detail_is_not_readable_by_anonymous_users(): void
    {
        $quote = Quote::factory()->create(['customer_id' => Customer::factory()->create()->id]);
        $this->assertContains($this->getJson("/api/v1/quotes/{$quote->id}")->status(), [401, 403, 404]);
    }

    /** R1-20 GET /portal/quotes silently cuts at 100 quotes, with no paging or meta: older quotes vanish from the portal. */
    public function test_r1_20_portal_lists_all_of_my_quotes_or_pages_them(): void
    {
        $mine = Customer::factory()->create();
        Quote::factory()->count(101)->create(['customer_id' => $mine->id]);
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));

        $res = $this->getJson('/api/v1/portal/quotes')->assertOk();
        $this->assertTrue(count($res->json('data')) === 101 || $res->json('meta.total') === 101,
            'contract: "The signed-in customer\'s quotes"; 1 of 101 quotes is dropped without any signal');
    }
}
