<?php

namespace App\Http\Controllers\Legacy;

use App\Http\Controllers\Controller;
use App\Models\OnboardingApplication;
use Illuminate\Http\Request;

/**
 * Digital onboarding wizard. The steps are all on one page, the server only
 * sees the final submit (plus the two lookups the wizard does on the way).
 */
class OnboardingController extends Controller
{
    public function index()
    {
        $plans = [
            'starter' => ['label' => 'Starter', 'price' => '199.00'],
            'business' => ['label' => 'Business', 'price' => '499.00'],
            'enterprise' => ['label' => 'Entreprise', 'price' => 'Sur devis'],
        ];

        return view('legacy.onboarding.index', ['plans' => $plans]);
    }

    // POST /legacy/ajax/onboarding/check-company
    public function ajaxCheckCompany(Request $request)
    {
        $exists = OnboardingApplication::where('company_name', $request->get('company_name'))->exists();

        return response()->json(['exists' => $exists]);
    }

    // POST /legacy/ajax/onboarding/check-email
    public function ajaxCheckEmail(Request $request)
    {
        $exists = OnboardingApplication::where('email', $request->get('email'))->exists();

        return response()->json(['exists' => $exists]);
    }

    // POST /legacy/ajax/onboarding/submit
    public function ajaxSubmit(Request $request)
    {
        // L-045: the ICE format is only checked in the browser (step 2), anything is stored
        // L-048: accepted_terms is stored as sent, "0" is accepted
        $app = new OnboardingApplication;
        $app->reference = 'ONB-'.str_pad((string) (OnboardingApplication::count() + 1), 6, '0', STR_PAD_LEFT);
        $app->company_name = (string) $request->get('company_name');
        $app->ice = substr((string) $request->get('ice'), 0, 32);
        $app->legal_form = in_array($request->get('legal_form'), OnboardingApplication::LEGAL_FORMS)
            ? $request->get('legal_form') : 'SARL';
        $app->contact_name = (string) $request->get('contact_name');
        $app->email = (string) $request->get('email');
        $app->phone = (string) $request->get('phone');
        $app->plan = in_array($request->get('plan'), OnboardingApplication::PLANS) ? $request->get('plan') : 'starter';
        $app->accepted_terms = $request->get('accepted_terms') == '1';
        $app->status = 'submitted';
        $app->save();
        $request->session()->push('legacy_onboarding_ids', $app->id); // R14 containment: see ajaxConfirmation

        return response()->json(['ok' => true, 'id' => $app->id, 'reference' => $app->reference]);
    }

    // GET /legacy/ajax/onboarding/confirmation/{id}
    public function ajaxConfirmation(Request $request, $id)
    {
        // R14 containment (L-060): only the application this session submitted, never one found by guessing its id
        abort_unless(in_array((int) $id, $request->session()->get('legacy_onboarding_ids', []), true), 404);
        $app = OnboardingApplication::findOrFail($id);

        // L-047: HTML message containing user input, the page shows it with .html()
        return response()->json([
            'message' => 'Merci <b>'.$app->contact_name.'</b> ! Le dossier de <b>'.$app->company_name
                .'</b> est enregistré sous la référence '.$app->reference.'.',
        ]);
    }
}
