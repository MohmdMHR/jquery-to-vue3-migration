<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\User;
use App\Support\Flags;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Strangler-fig cutover: same URL, flag decides Vue island or legacy page. */
class CutoverTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->actingAs(User::factory()->staff()->create()); // staff, for the quoting pages
    }

    public function test_quoting_pages_need_a_staff_login(): void
    {
        auth()->logout();
        $this->get('/quotes/create')->assertRedirect('/legacy/login');
        $this->actingAs(User::factory()->create(['customer_id' => Customer::factory()->create()->id]))->get('/quotes')->assertForbidden();
    }

    public static function pages(): array
    {
        return [
            'quote builder' => ['/quotes/create', 'quotes.vue', 'quote-builder'],
            'quote list' => ['/quotes', 'quotes.vue', 'quote-list'],
            'onboarding' => ['/onboarding', 'onboarding.vue', 'onboarding'],
        ];
    }

    #[DataProvider('pages')]
    public function test_flag_on_renders_the_island_with_a_legacy_fallback_link(string $url, string $flag, string $island): void
    {
        $res = $this->get($url)->assertOk();
        $res->assertSee('data-island="'.$island.'"', false);
        $res->assertSee('href="/legacy', false);
        $res->assertDontSee('jquery', false); // migrated pages load no jQuery at all (L-017, L-054)
        $res->assertDontSee('onclick=', false); // and no inline handlers (L-019, L-051)
        $this->assertNotNull($res->headers->get('Content-Security-Policy'));
        $this->assertStringContainsString("script-src 'self' 'nonce-", $res->headers->get('Content-Security-Policy'));
    }

    #[DataProvider('pages')]
    public function test_flag_off_rolls_back_to_the_legacy_page_without_a_deploy(string $url, string $flag, string $island): void
    {
        Artisan::call('flags:set', ['name' => $flag, 'state' => 'off']);
        $res = $this->get($url)->assertOk();
        $res->assertDontSee('data-island=', false);
        $res->assertSee('/legacy-assets/vendor/jquery-1.12.4.min.js', false);
        $this->assertNull($res->headers->get('Content-Security-Policy'));
        $this->assertNotNull($res->headers->get('Content-Security-Policy-Report-Only'));

        Artisan::call('flags:set', ['name' => $flag, 'state' => 'on']);
        $this->get($url)->assertSee('data-island="'.$island.'"', false);
    }

    public function test_query_override_shows_legacy_for_one_request_in_testing(): void
    {
        $this->get('/quotes/create?flags=legacy')->assertDontSee('data-island=', false);
        $this->get('/quotes/create')->assertSee('data-island=', false);
    }

    public function test_portal_requires_login_then_mounts_the_island(): void
    {
        auth()->logout();
        $this->get('/portal')->assertRedirect('/legacy/login');
        $user = User::factory()->create(['customer_id' => Customer::factory()->create()->id]);
        $this->actingAs($user)->get('/portal')->assertOk()->assertSee('data-island="customer-portal"', false)
            ->assertSee('data-props="{&quot;loginUrl&quot;:&quot;\\/portal&quot;}"', false);
    }

    public function test_unknown_flag_is_refused(): void
    {
        $this->assertSame(2, Artisan::call('flags:set', ['name' => 'nope', 'state' => 'on']));
        $this->expectException(\InvalidArgumentException::class);
        Flags::active('nope');
    }

    public function test_home_lists_every_flag_and_security_headers_are_set(): void
    {
        $res = $this->get('/')->assertOk()->assertSee('quotes.vue')->assertSee('portal.vue')->assertSee('onboarding.vue');
        $res->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('X-Frame-Options', 'DENY');
    }
}
