<?php

namespace Tests\Feature\Hardening;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Round 16, security/setups. Verifies the round-15 fixes (e220202).
 */
class Round16SecurityTest extends TestCase
{
    use RefreshDatabase;

    // R16-sec-01: R15-sec-04 made a non-string password a failed login, but a non-string EMAIL is flashed back with
    // ->withInput() and the login form renders it with {{ old('email') }}: htmlspecialchars(array) -> 500 on the page
    // the user is sent back to.
    public function test_r16_sec_01_an_array_email_on_the_login_form_does_not_break_the_login_page(): void
    {
        $this->from('/legacy/login')->post('/legacy/login', ['email' => ['x'], 'password' => 'x'])->assertRedirect('/legacy/login');

        $this->get('/legacy/login')->assertOk();
    }

    // R16-sec-02: R15-sec-03 hid the demo password on the login page in production, but the home page ("/", the first
    // page anyone opens) still prints both demo logins and the password on every host, production included.
    public function test_r16_sec_02_the_home_page_does_not_print_demo_credentials_in_production(): void
    {
        $this->app['env'] = 'production';
        config(['features.demo_logins' => false]);

        $this->get('/')->assertOk()->assertDontSee('staff@example.test')->assertDontSee('<code>password</code>', false);
    }
}
