<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Hardening round 2: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round2Test extends TestCase
{
    use RefreshDatabase;

    private function key(): array
    {
        return ['Idempotency-Key' => (string) Str::uuid()];
    }

    /**
     * R2-P1 Deleting a customer turns its portal users into staff: users.customer_id is nullOnDelete
     * and the `staff` gate is "customer_id === null", so the former customer reads every customer and quote.
     */
    public function test_r2_p1_deleting_a_customer_does_not_promote_its_portal_users_to_staff(): void
    {
        $customer = Customer::factory()->create();
        Customer::factory()->count(3)->create();
        $portalUser = User::factory()->create(['customer_id' => $customer->id]);

        Sanctum::actingAs($portalUser);
        $this->getJson('/api/v1/customers')->assertForbidden(); // before: a portal user, correctly refused

        $customer->delete(); // e.g. a GDPR erasure request, or the account is closed
        // fix 1: the portal login goes with its customer (cascade)
        $this->assertNull($portalUser->fresh());
        // fix 2: even a user left without a customer is not staff unless explicitly flagged
        $portalUser->customer_id = null;
        Sanctum::actingAs($portalUser);

        $this->getJson('/api/v1/customers')->assertForbidden();
        $this->getJson('/api/v1/quotes')->assertForbidden();
    }

    /**
     * R2-P2 A phone typed or pasted with no-break spaces (U+00A0, or U+202F as fr-FR/fr-MA formatting inserts)
     * passes the Zod schema (JS \s is Unicode-aware) but the server's /[\s.\-()]/ (no /u) keeps them: 422.
     * Same for the ICE. Breaks the "client and server rules are mirrored" contract (L-028).
     */
    public function test_r2_p2_phone_and_ice_with_no_break_spaces_are_accepted_like_the_client_does(): void
    {
        $customer = Customer::factory()->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $customer->id]));

        $this->putJson('/api/v1/portal/profile', [
            'name' => 'Salma Bennani',
            'email' => 'salma.nbsp@example.test',
            'phone' => "06\u{00A0}12\u{00A0}34\u{00A0}56\u{00A0}78",
        ])->assertOk()->assertJsonPath('data.phone', '+212612345678');

        $this->postJson('/api/v1/onboarding/applications', [
            'companyName' => 'Atlas Demo SARL',
            'ice' => "001\u{202F}234\u{202F}567\u{202F}000\u{202F}089",
            'legalForm' => 'SARL',
            'contactName' => 'Karim Idrissi',
            'email' => 'karim@example.test',
            'phone' => "06\u{202F}61\u{202F}23\u{202F}45\u{202F}67",
            'plan' => 'business',
            'acceptedTerms' => true,
        ], $this->key())->assertCreated();
    }

    /**
     * R2-P3 Email uniqueness is checked case-sensitively against rows the legacy profile page stored in mixed case.
     * SQLite: two customers end up with the same address. MySQL (case-insensitive unique index): 500 instead of 422.
     */
    public function test_r2_p3_email_taken_in_another_case_by_a_legacy_row_is_refused_with_422(): void
    {
        Customer::factory()->create(['email' => 'Taken.Person@Example.test']); // written as typed by legacy ajaxUpdateProfile (L-029)
        $mine = Customer::factory()->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));

        $this->putJson('/api/v1/portal/profile', [
            'name' => 'Someone Else',
            'email' => 'taken.person@example.test',
            'phone' => '0612345678',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    /**
     * R2-P4 GET /products still lists products the quote API refuses (incomplete R1-04 fix: VAT is filtered, price is not).
     * The legacy quick-create stores any price; staff pick it in the Vue builder and can never save.
     */
    public function test_r2_p4_every_product_listed_by_the_catalogue_can_be_quoted(): void
    {
        Sanctum::actingAs(User::factory()->staff()->create());
        $customer = Customer::factory()->create();
        // legacy quick-create from the old quote screen: 2 000 000,00 MAD, above the 1 000 000,00 MAD domain limit
        $this->post('/legacy/ajax/products', ['name' => 'Industrial line', 'price' => '2000000', 'vat_rate_bps' => 2000]);
        $product = Product::where('name', 'Industrial line')->firstOrFail();

        $listed = collect($this->getJson('/api/v1/products')->assertOk()->json('data'))->pluck('id');
        if ($listed->contains($product->id)) {
            $this->postJson('/api/v1/quotes', [
                'customer_id' => $customer->id,
                'discount_bps' => 0,
                'lines' => [['product_id' => $product->id, 'quantity' => 1, 'discount_bps' => 0]],
            ], $this->key())->assertCreated();
        } else {
            $this->assertFalse($listed->contains($product->id));
        }
    }

    /**
     * R2-P5 OpenAPI says Customer.company and CustomerSummary.company are non-null strings (and Customer.phone a string),
     * but the column is nullable and the legacy profile page writes '' -> null (ConvertEmptyStringsToNull).
     * The generated TS type promises a string; the API sends null.
     */
    public function test_r2_p5_profile_and_customer_summary_match_the_openapi_types_after_a_legacy_profile_save(): void
    {
        $customer = Customer::factory()->create(['name' => 'Salma Bennani']);
        $portalUser = User::factory()->create(['customer_id' => $customer->id]);

        // legacy portal page, company field left empty
        $this->actingAs($portalUser)->post('/legacy/ajax/portal/profile', [
            'name' => 'Salma Bennani', 'company' => '', 'email' => 'salma@example.test', 'phone' => '+212612345678', 'city' => '',
        ])->assertOk();

        Sanctum::actingAs($portalUser);
        $profile = $this->getJson('/api/v1/portal/profile')->assertOk()->json('data');
        $this->assertIsString($profile['company'], 'Customer.company is `type: string` (required, not nullable) in contracts/openapi.yaml');

        Sanctum::actingAs(User::factory()->staff()->create());
        $summary = $this->getJson('/api/v1/customers?search=Salma')->assertOk()->json('data.0');
        $this->assertIsString($summary['company'], 'CustomerSummary.company is `type: string` in contracts/openapi.yaml');
    }

    /**
     * R2-P6 (static) QuoteCalculator::allocate uses bcmath (R1-01 fix), but the Docker app image never installs it:
     * php:8.4-fpm-alpine ships without bcmath, so in Docker every POST /quotes is a 500 (undefined function bcmul).
     * composer.json does not declare ext-bcmath either, so nothing catches it at build time.
     */
    public function test_r2_p6_docker_app_image_installs_every_php_extension_the_domain_uses(): void
    {
        $calculator = file_get_contents(app_path('Domain/Quoting/QuoteCalculator.php'));
        $this->assertStringContainsString('bcmul(', $calculator);

        $dockerfile = file_get_contents(base_path('../docker/Dockerfile'));
        $composer = json_decode(file_get_contents(base_path('composer.json')), true);
        preg_match_all('/docker-php-ext-install\s+([^\n&\\\\]+)/', $dockerfile, $m);
        $installed = preg_split('/\s+/', trim(implode(' ', $m[1])));

        $this->assertContains('bcmath', $installed, 'docker/Dockerfile app target does not install bcmath');
        $this->assertArrayHasKey('ext-bcmath', $composer['require'] ?? [], 'composer.json does not require ext-bcmath');
    }
}
