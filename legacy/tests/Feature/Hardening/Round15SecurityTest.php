<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Round 15, security/auth. Verifies the round-14 containment of the legacy routes and attacks again.
 */
class Round15SecurityTest extends TestCase
{
    use RefreshDatabase;

    // R15-sec-01: after the round-14 containment the legacy staff pages are still reachable by staff (fallback link,
    // and the whole quoting tool after `flags:set quotes.vue off`). Their JS injects customer names with .html()
    // (quotes/index.blade.php sortQuotes, autocomplete-lite). A portal customer (external party) sets their own name to
    // markup through the NEW profile API (personNameRules allow < >), and the staff-only legacy JSON hands it back raw:
    // customer -> staff stored XSS across the role boundary the round-14 gates were meant to enforce.
    public function test_r15_sec_01_a_customer_cannot_plant_markup_that_the_staff_legacy_quote_list_injects(): void
    {
        $customer = Customer::factory()->create();
        Quote::factory()->create(['customer_id' => $customer->id]);
        $portal = User::factory()->create(['customer_id' => $customer->id]);
        $staff = User::factory()->staff()->create();
        $payload = '<img src=x onerror=alert(document.cookie)>';

        $this->actingAs($portal)->putJson('/api/v1/portal/profile', [
            'name' => $payload, 'email' => 'me@example.test', 'phone' => '0661234567', 'city' => '',
        ])->assertOk();

        $this->app['auth']->forgetGuards();
        $res = $this->actingAs($staff)->getJson('/legacy/ajax/quotes?sort=reference')->assertOk();
        // the page concatenates r.customer into HTML and calls $('#quotes tbody').html(html)
        $this->assertStringNotContainsString('<img', (string) $res->json('0.customer'), 'customer-controlled markup reaches a staff .html() sink');
        $res = $this->actingAs($staff)->getJson('/legacy/ajax/customers?q=img')->assertOk();
        $this->assertStringNotContainsString('<img', (string) $res->json('0.label'), 'customer-controlled markup reaches the staff autocomplete .html() sink');
    }

    // R15-sec-02: the legacy "who applied" lookups were contained with `throttle:onboarding`, the SAME named limiter
    // (same key: the IP) as the new API's POST /api/v1/onboarding/applications. Ten legacy probes (or two and a half
    // legacy wizard runs, 4 requests each) from an office/NAT IP lock every applicant on that IP out of the NEW flow.
    public function test_r15_sec_02_legacy_lookups_do_not_spend_the_new_onboarding_api_rate_limit(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/legacy/ajax/onboarding/check-email', ['email' => "probe{$i}@example.test"])->assertOk();
        }

        $body = ['companyName' => 'Innocent Applicant SARL', 'ice' => '001234567000089', 'legalForm' => 'SARL', 'contactName' => 'Innocent Person',
            'email' => 'innocent@example.test', 'phone' => '0661234567', 'plan' => 'business', 'acceptedTerms' => true];
        $this->postJson('/api/v1/onboarding/applications', $body, ['Idempotency-Key' => (string) Str::uuid()])->assertCreated();
    }

    // R15-sec-03: the only sign-in form (staff use it too) prints the demo credentials on every host, production
    // included, where R4-06 made sure those accounts do not exist: it advertises a password to try on a public login
    // with no throttle (L-039), and on a DEMO_LOGINS host it publishes a working one.
    public function test_r15_sec_03_the_login_page_does_not_print_demo_credentials_in_production(): void
    {
        $this->app['env'] = 'production';
        config(['features.demo_logins' => false]);

        $this->get('/legacy/login')->assertOk()->assertDontSee('portal@example.test')->assertDontSee('/ password', false);
    }

    // R15-sec-05: since R14-setup-03 the demo logins are (re)seeded on every `migrate --seed` (every docker compose up)
    // when DEMO_LOGINS=true, but switching it back to false never takes them away: a stack first tried as a "private
    // demo" (README: "DEMO_LOGINS=true in Docker") and then exposed with DEMO_LOGINS=false keeps staff@example.test /
    // "password" working in production, which is exactly what R4-06 and .env.docker.example promise cannot happen.
    public function test_r15_sec_05_turning_demo_logins_off_again_removes_the_published_password_logins(): void
    {
        $this->app['env'] = 'production';
        config(['features.demo_logins' => true]);
        $this->artisan('db:seed', ['--force' => true])->assertSuccessful();
        $this->assertTrue(User::where('email', 'staff@example.test')->exists());

        config(['features.demo_logins' => false]);
        $this->artisan('db:seed', ['--force' => true])->assertSuccessful(); // the next `docker compose up` (migrate --seed) with DEMO_LOGINS=false

        $staff = User::where('email', 'staff@example.test')->first();
        $this->assertFalse($staff !== null && Hash::check('password', $staff->password),
            'the published staff login still works in production after DEMO_LOGINS was set back to false');
    }

    // R15-sec-04: a non-string password on the login form is a 500 (TypeError in password_verify), not a failed login
    public function test_r15_sec_04_an_array_password_on_the_login_form_is_not_a_500(): void
    {
        User::factory()->create(['email' => 'someone@example.test', 'customer_id' => Customer::factory()->create()->id]);

        $res = $this->post('/legacy/login', ['_token' => csrf_token(), 'email' => 'someone@example.test', 'password' => ['x']]);
        $this->assertNotSame(500, $res->status());
    }
}
