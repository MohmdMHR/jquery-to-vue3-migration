<?php

namespace Tests\Feature\Hardening;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Hardening round 14: the newest extras (i18n). */
class Round14ExtrasTest extends TestCase
{
    use RefreshDatabase;

    // R14-extras-07: server-side field errors use the shared English texts the fr/ar dictionaries translate,
    // not Laravel's defaults ("The email field must be a valid email address."), which stayed English
    public function test_r14_extras_07_onboarding_errors_use_the_translatable_shared_texts(): void
    {
        $this->postJson('/api/v1/onboarding/applications', [
            'companyName' => 'A', 'ice' => '123', 'legalForm' => 'XX', 'contactName' => '',
            'email' => 'not-an-email', 'phone' => '123', 'plan' => 'gold', 'acceptedTerms' => false,
        ], ['Idempotency-Key' => '7f1d2c1e-0000-4000-8000-000000000001'])
            ->assertStatus(422)
            ->assertJsonPath('errors.companyName.0', 'At least 2 characters')
            ->assertJsonPath('errors.ice.0', 'The ICE has exactly 15 digits')
            ->assertJsonPath('errors.legalForm.0', 'Choose a legal form')
            ->assertJsonPath('errors.contactName.0', 'Required')
            ->assertJsonPath('errors.email.0', 'Enter a valid email address')
            ->assertJsonPath('errors.phone.0', 'Enter a Moroccan number, e.g. 06 12 34 56 78 or +212 6 12 34 56 78')
            ->assertJsonPath('errors.plan.0', 'Choose a plan')
            ->assertJsonPath('errors.acceptedTerms.0', 'You must accept the terms to continue');
    }
}
