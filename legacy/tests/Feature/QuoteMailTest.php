<?php

namespace Tests\Feature;

use App\Mail\QuoteMail;
use App\Models\Customer;
use App\Models\Quote;
use App\Support\Money;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuoteMailTest extends TestCase
{
    use RefreshDatabase;

    public function test_renders_the_maizzle_template_with_escaped_data(): void
    {
        $customer = Customer::factory()->create(['name' => '<script>alert(1)</script>']);
        $quote = Quote::factory()->create(['customer_id' => $customer->id, 'total_minor' => 123450]);
        $quote->lines()->create(['description' => '<img src=x onerror=alert(1)>', 'quantity' => 2, 'unit_price_minor' => 100, 'discount_bps' => 0, 'vat_rate_bps' => 2000, 'line_total_minor' => 200]);

        $html = (new QuoteMail($quote))->render();

        $this->assertStringContainsString($quote->reference, $html);
        $this->assertStringContainsString(e(Money::format(123450)), $html);
        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertStringNotContainsString('<img src=x', $html);
        $this->assertStringContainsString('&lt;img src=x onerror=alert(1)&gt;', $html);
        $this->assertStringContainsString('role="article"', $html);
    }

    public function test_money_format_matches_the_frontend(): void
    {
        $this->assertSame('1.234,50 MAD', Money::format(123450));
        $this->assertSame('0,05 MAD', Money::format(5));
        $this->assertSame('-1,99 MAD', Money::format(-199));
    }
}
