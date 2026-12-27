<?php

namespace Tests\Feature\Hardening;

use App\Models\Quote;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Hardening round 5: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round5Test extends TestCase
{
    use RefreshDatabase;

    /**
     * R5-04 The seeder sets created_at AND updated_at on every quote (spread over 2026), then calls
     * $quote->update($totals), which stamps updated_at = now. So the portal's "Recent activity"
     * (ordered by updated_at) says that quotes from October "changed" on the day the database was
     * seeded, and its order is by seeding second, not by real activity.
     */
    public function test_r5_04_seeded_quotes_keep_their_intended_updated_at(): void
    {
        Carbon::setTestNow('2026-12-27 12:00:00');
        $this->seed(DatabaseSeeder::class);
        Carbon::setTestNow();

        $this->assertSame(120, Quote::count());
        $restamped = Quote::whereColumn('updated_at', '!=', 'created_at')->pluck('reference')->all();
        $this->assertSame([], $restamped, count($restamped).' seeded quotes show the seeding time as their last activity');

        // what the customer sees: "Recent activity" dates
        $portal = User::where('email', 'portal@example.test')->firstOrFail();
        $dates = collect($this->actingAs($portal)->getJson('/api/v1/portal/notifications')->assertOk()->json('data'))->pluck('updated_at');
        $this->assertNotContains('2026-12-27T12:00:00+00:00', $dates->all(), 'notifications claim activity on the seeding day');
    }

    /**
     * R5-05 Validation mirror (CONTRIBUTING: rules mirrored in Zod and Form Requests). The client strips
     * every JS \s from the ICE and phone, which includes U+FEFF (zero-width no-break space, common in
     * text pasted from Windows apps); the server strips only [\s\p{Z}], and U+FEFF is not in \p{Z}.
     * Client: valid, goes to the review screen. Server: 422 on the last step (R2-P2 fix incomplete).
     */
    public function test_r5_05_ice_and_phone_with_a_zero_width_no_break_space_pass_the_server_like_the_client(): void
    {
        $bom = "\u{FEFF}";
        $response = $this->withHeader('Idempotency-Key', (string) Str::uuid())->postJson('/api/v1/onboarding/applications', [
            'companyName' => 'Atlas Demo SARL',
            'ice' => '001 234 567'.$bom.'000 089', // inside the value: TrimStrings only removes it at the ends
            'legalForm' => 'SARL',
            'contactName' => 'Karim Idrissi',
            'email' => 'karim@example.test',
            'phone' => '06 61'.$bom.'23 45 67',
            'plan' => 'business',
            'acceptedTerms' => true,
        ]);

        $response->assertCreated();
    }
}
