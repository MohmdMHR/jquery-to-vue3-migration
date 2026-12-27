<?php

namespace App\Http\Controllers\Cutover;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Legacy;
use App\Support\Flags;
use Illuminate\Http\Request;

/**
 * Strangler-fig switch. One URL per page; the flag decides whether it renders
 * the Vue island or the untouched legacy page. Rollback = flags:set <flag> off.
 */
class CutoverController extends Controller
{
    public function quotesCreate(Request $request)
    {
        if ($redirect = $this->requireStaff($request)) {
            return $redirect;
        }

        return Flags::active('quotes.vue') ? $this->island($request, 'app.quotes-create') : app(Legacy\QuoteController::class)->create();
    }

    public function quotesIndex(Request $request)
    {
        if ($redirect = $this->requireStaff($request)) {
            return $redirect;
        }

        return Flags::active('quotes.vue') ? $this->island($request, 'app.quotes-index') : app(Legacy\QuoteController::class)->index();
    }

    public function portal(Request $request)
    {
        if (! $request->user()) {
            return redirect()->guest('/legacy/login');
        }
        abort_unless($request->user()->can('customer'), 403); // staff have no portal (R3-05)

        return Flags::active('portal.vue')
            ? $this->island($request, 'app.portal', ['loginUrl' => '/portal']) // guests sign in and come back here, not to the retired legacy portal (R7-08)
            : app(Legacy\PortalController::class)->index();
    }

    public function onboarding(Request $request)
    {
        return Flags::active('onboarding.vue') ? $this->island($request, 'app.onboarding') : app(Legacy\OnboardingController::class)->index();
    }

    /** The quoting tool is for staff; send others to sign in (and back here afterwards). */
    private function requireStaff(Request $request)
    {
        if (! $request->user()) {
            return redirect()->guest('/legacy/login');
        }
        abort_unless($request->user()->can('staff'), 403);

        return null;
    }

    private function island(Request $request, string $view, array $props = [])
    {
        $request->attributes->set('strict_csp', true); // new pages get the enforced CSP (SecurityHeaders)

        return view($view, ['props' => (object) $props]);
    }
}
