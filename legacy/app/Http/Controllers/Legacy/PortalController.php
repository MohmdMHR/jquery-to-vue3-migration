<?php

namespace App\Http\Controllers\Legacy;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Quote;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

/**
 * Customer portal. Login is a separate form from the back office one.
 */
class PortalController extends Controller
{
    public function showLogin()
    {
        return view('legacy.portal.login');
    }

    public function login(Request $request)
    {
        // a string or nothing: password[]=x must be a failed login, not a 500 (R15-sec-04); L-039 itself stays open
        // users:create stores emails in lower case; compare the same way on every database (R15-setup-01)
        $email = is_string($request->input('email')) ? mb_strtolower(trim($request->input('email'))) : '';
        $password = is_string($request->input('password')) ? $request->input('password') : '';
        $user = User::where('email', $email)->first();
        if (! $user) {
            // L-039: tells an attacker which emails have an account, and nothing slows down guessing
            return back()->with('error', 'Aucun compte avec cet email')->withInput(['email' => $email]); // only the normalised string goes back to the form (R16-sec-01)
        }
        if (! Hash::check($password, $user->password)) {
            return back()->with('error', 'Mot de passe incorrect')->withInput(['email' => $email]); // only the normalised string goes back to the form (R16-sec-01)
        }
        Auth::login($user);
        $request->session()->regenerate();

        // cutover infrastructure (not a fix of a planted issue): return to the page that asked for login
        return redirect()->intended($user->customer_id ? '/portal' : '/quotes/create'); // /portal is the cutover URL: Vue or legacy by flag
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();

        return redirect('/legacy/login');
    }

    public function index()
    {
        if (! Auth::check()) { // L-027: copy-pasted in every action instead of middleware
            return redirect('/legacy/login');
        }
        $customer = Customer::find(Auth::user()->customer_id);
        $quotes = Quote::where('customer_id', $customer->id)->orderBy('id', 'desc')->get();

        return view('legacy.portal.index', ['customer' => $customer, 'quotes' => $quotes]);
    }

    // POST /legacy/ajax/portal/profile
    public function ajaxUpdateProfile(Request $request)
    {
        if (! Auth::check()) { // L-027
            return response()->json(['ok' => false, 'msg' => 'Session expirée']);
        }
        $customer = Customer::find(Auth::user()->customer_id);

        // L-028: server rule is "+212 then 9 digits", the page accepts 06/07 numbers and spaces
        if (! preg_match('/^\+212[5-7][0-9]{8}$/', (string) $request->get('phone'))) {
            return response()->json(['ok' => false, 'msg' => 'Téléphone invalide']);
        }
        // L-029: email only checked for presence, no format, no uniqueness (duplicate -> SQL error 500)
        if (! $request->get('email')) {
            return response()->json(['ok' => false, 'msg' => 'Email obligatoire']);
        }

        $customer->name = $request->get('name');
        $customer->company = $request->get('company');
        $customer->email = $request->get('email');
        $customer->phone = $request->get('phone');
        $customer->city = $request->get('city');
        $customer->save();

        return response()->json(['ok' => true, 'msg' => 'Profil mis à jour']);
    }

    // GET /legacy/ajax/portal/notifications
    public function ajaxNotifications()
    {
        if (! Auth::check()) { // L-027
            return response()->json([]);
        }
        $customer = Customer::find(Auth::user()->customer_id);
        $out = [];
        foreach (Quote::where('customer_id', $customer->id)->orderBy('id', 'desc')->take(5)->get() as $q) {
            // HTML built on the server and injected with .html() on the page (L-036)
            $out[] = [
                'html' => '<b>'.$q->reference.'</b> pour '.$customer->company.' : '.$q->status,
                'date' => $q->updated_at ? $q->updated_at->format('d/m/Y') : '',
            ];
        }

        return response()->json($out);
    }
}
