<?php

namespace Tests\Feature\Api;

use App\Models\Customer;
use App\Models\OnboardingApplication;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PortalAndOnboardingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_portal_requires_authentication(): void
    {
        $this->getJson('/api/v1/portal/profile')->assertUnauthorized();
        $this->putJson('/api/v1/portal/profile', [])->assertUnauthorized();
        $this->getJson('/api/v1/portal/quotes')->assertUnauthorized();
        $this->getJson('/api/v1/portal/notifications')->assertUnauthorized();
    }

    public function test_a_user_only_sees_and_edits_their_own_customer(): void
    {
        [$mine, $other] = Customer::factory()->count(2)->create();
        Quote::factory()->count(3)->create(['customer_id' => $mine->id]);
        Quote::factory()->count(2)->create(['customer_id' => $other->id]);
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));

        $this->getJson('/api/v1/portal/profile')->assertOk()->assertJsonPath('data.id', $mine->id);
        $this->getJson('/api/v1/portal/quotes')->assertOk()->assertJsonCount(3, 'data');

        $this->putJson('/api/v1/portal/profile', ['id' => $other->id, 'name' => 'Changed', 'email' => 'changed@example.test', 'phone' => '06 12 34 56 78'])
            ->assertOk()->assertJsonPath('data.id', $mine->id)->assertJsonPath('data.phone', '+212612345678');
        $this->assertNotSame('Changed', $other->fresh()->name);
    }

    public function test_notifications_are_data_for_my_quotes_only_never_html(): void
    {
        [$mine, $other] = Customer::factory()->count(2)->create(['company' => '<script>alert(1)</script>']);
        Quote::factory()->count(7)->create(['customer_id' => $mine->id]);
        Quote::factory()->count(2)->create(['customer_id' => $other->id]);
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));

        $res = $this->getJson('/api/v1/portal/notifications')->assertOk()->assertJsonCount(5, 'data');
        $this->assertStringNotContainsString('<', $res->getContent());
        $this->assertEqualsCanonicalizing(['id', 'quote_reference', 'status', 'updated_at'], array_keys($res->json('data.0')));
        $refs = Quote::where('customer_id', $mine->id)->pluck('reference')->all();
        foreach ($res->json('data') as $n) {
            $this->assertContains($n['quote_reference'], $refs);
        }
    }

    public function test_a_user_without_a_customer_cannot_update(): void
    {
        Sanctum::actingAs(User::factory()->create(['customer_id' => null]));
        $this->putJson('/api/v1/portal/profile', ['name' => 'X Y', 'email' => 'x@example.test', 'phone' => '0612345678'])->assertForbidden();
    }

    public function test_email_must_stay_unique_across_customers(): void
    {
        [$mine, $other] = Customer::factory()->count(2)->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));
        $this->putJson('/api/v1/portal/profile', ['name' => 'Mine', 'email' => $other->email, 'phone' => '0612345678'])
            ->assertStatus(422)->assertJsonValidationErrors('email');
        $this->putJson('/api/v1/portal/profile', ['name' => 'Mine', 'email' => strtoupper($other->email), 'phone' => '0612345678'])
            ->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_onboarding_is_idempotent_and_stores_normalised_values(): void
    {
        $key = (string) Str::uuid();
        $body = ['companyName' => ' Atlas Demo SARL ', 'ice' => '001 234 567 000 089', 'legalForm' => 'SARL', 'contactName' => 'Karim Idrissi',
            'email' => 'karim@example.test', 'phone' => '06 61 23 45 67', 'plan' => 'business', 'acceptedTerms' => true];

        $a = $this->postJson('/api/v1/onboarding/applications', $body, ['Idempotency-Key' => $key])->assertCreated();
        $b = $this->postJson('/api/v1/onboarding/applications', $body, ['Idempotency-Key' => $key])->assertOk();
        $this->assertSame($a->json('data.reference'), $b->json('data.reference'));
        $this->assertSame(1, OnboardingApplication::count());

        $app = OnboardingApplication::first();
        $this->assertSame('001234567000089', $app->ice);
        $this->assertSame('+212661234567', $app->phone);
        $this->assertSame('Atlas Demo SARL', $app->company_name);
    }

    public function test_onboarding_accepted_terms_must_be_a_real_boolean(): void
    {
        $body = ['companyName' => 'Atlas', 'ice' => '001234567000089', 'legalForm' => 'SARL', 'contactName' => 'Karim Idrissi',
            'email' => 'karim@example.test', 'phone' => '0661234567', 'plan' => 'business', 'acceptedTerms' => 'yes'];
        $this->postJson('/api/v1/onboarding/applications', $body, ['Idempotency-Key' => (string) Str::uuid()])
            ->assertStatus(422)->assertJsonValidationErrors('acceptedTerms');
    }

    public function test_onboarding_is_rate_limited(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/onboarding/applications', [], ['Idempotency-Key' => (string) Str::uuid()])->assertStatus(422);
        }
        $this->postJson('/api/v1/onboarding/applications', [], ['Idempotency-Key' => (string) Str::uuid()])->assertStatus(429);
    }
}
