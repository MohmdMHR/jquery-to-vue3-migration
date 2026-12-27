<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Round14DataTest extends TestCase
{
    use RefreshDatabase;

    /**
     * R14-data-01: the reference retry in QuoteController::persist() stops after 3 attempts. With k staff saving at
     * the same moment, each round lets one save win, so saves k-3.. lose every round and get a 500 (SQLSTATE 23000
     * on quotes_reference_unique). Reproduced on MySQL 8.4 with 5 parallel POST /quotes (different keys): 1-3 of 5
     * return 500, every run. Here three competing saves commit the same reference just before ours.
     */
    public function test_r14_data_01_a_save_that_loses_the_reference_race_three_times_still_saves(): void
    {
        // R14-data-01
        $staff = User::factory()->create();
        $staff->forceFill(['is_staff' => true])->save();
        Sanctum::actingAs($staff);
        $customer = Customer::factory()->create();
        $product = Product::create(['sku' => 'R14-1', 'name' => 'Cable', 'unit_price_minor' => 1000, 'vat_rate_bps' => 2000]);

        $competitors = 0;
        Quote::creating(function (Quote $q) use (&$competitors, $customer) {
            if ($competitors < 3) {
                $competitors++;
                // a concurrent save commits this number between our nextReference() and our insert
                DB::table('quotes')->insert(['reference' => $q->reference, 'customer_id' => $customer->id, 'status' => 'draft',
                    'created_at' => now(), 'updated_at' => now()]);
            }
        });

        $res = $this->postJson('/api/v1/quotes', [
            'customer_id' => $customer->id, 'discount_bps' => 0,
            'lines' => [['product_id' => $product->id, 'quantity' => 1, 'discount_bps' => 0]],
        ], ['Idempotency-Key' => (string) Str::uuid()]);

        $res->assertStatus(201);
    }

    /**
     * R14-data-02: the profile email uniqueness is a read-then-write check. If another customer takes the same
     * email between the validation query and the UPDATE (two portal users, or a legacy screen), the unique index
     * fires and the user gets a 500 instead of "The email has already been taken." (422).
     */
    public function test_r14_data_02_email_taken_between_validation_and_update_is_a_422_not_a_500(): void
    {
        // R14-data-02
        $mine = Customer::factory()->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));

        Customer::updating(function (Customer $c) {
            if ($c->isDirty('email') && ! Customer::where('email', $c->email)->exists()) {
                // the other request commits first
                Customer::factory()->create(['email' => $c->email]);
            }
        });

        $res = $this->putJson('/api/v1/portal/profile', [
            'name' => 'Salma Bennani', 'email' => 'shared@example.test', 'phone' => '0612345678', 'city' => '',
        ]);

        $res->assertStatus(422)->assertJsonValidationErrors('email');
    }

    /**
     * R14-data-03: Zod accepts an email whose second or later domain label is exactly 63 characters (RFC 1035
     * maximum; the client refine checks 1-63), but egulias/email-validator 4.0.5 (email:rfc) refuses any non-first
     * label of 63 ("longer than 63 characters"): the user passes every client check and gets a 422 at the end.
     * The shared fixture only has a first-label case.
     */
    public function test_r14_data_03_client_and_server_agree_on_a_63_character_second_label_both_refuse(): void
    {
        // R14-data-03
        $mine = Customer::factory()->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));
        // fixed on the client (Zod now refuses it too); the shared fixture case runs on both sides
        $email = 'a@mail.'.str_repeat('b', 63).'.ma';

        $this->putJson('/api/v1/portal/profile', [
            'name' => 'Salma Bennani', 'email' => $email, 'phone' => '0612345678', 'city' => '',
        ])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    /**
     * R14-data-04: Laravel's TrimStrings middleware (Str::trim) strips ~50 invisible characters at the ends
     * (U+200B, U+200D, U+00AD, U+2060, U+3164, U+2800, U+180E, U+0085...), JS String.prototype.trim() in the Zod
     * schemas strips none of them. "A\u200B" is a 2-character name for the client and a 1-character name for the
     * server; "\u3164\u3164" (Hangul filler) passes Zod and is "required" on the server.
     */
    public function test_r14_data_04_client_and_server_agree_on_names_with_invisible_padding_both_refuse(): void
    {
        // R14-data-04
        $mine = Customer::factory()->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $mine->id]));

        // fixed on the client (serverTrim, same set as Str::trim); the shared fixture cases run on both sides
        foreach (["A\u{200B}", "\u{3164}\u{3164}", "A\u{00AD}"] as $name) {
            $res = $this->putJson('/api/v1/portal/profile', [
                'name' => $name, 'email' => 'salma@example.test', 'phone' => '0612345678', 'city' => '',
            ]);
            $this->assertSame(422, $res->status(), json_encode($name).' → '.$res->getContent());
        }
    }
}
