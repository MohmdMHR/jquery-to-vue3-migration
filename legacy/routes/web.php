<?php

use App\Http\Controllers\Cutover\CutoverController;
use App\Http\Controllers\Legacy\HomeController;
use App\Http\Controllers\Legacy\OnboardingController;
use App\Http\Controllers\Legacy\PortalController;
use App\Http\Controllers\Legacy\QuoteController;
use App\Support\Flags;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => view('home', ['flags' => Flags::all()]));

/*
| Strangler fig: the URLs the business uses. Each one renders the Vue island
| or the legacy page depending on its flag (config/features.php).
*/
Route::get('/quotes', [CutoverController::class, 'quotesIndex']);
Route::get('/quotes/create', [CutoverController::class, 'quotesCreate']);
Route::get('/portal', [CutoverController::class, 'portal']);
Route::get('/onboarding', [CutoverController::class, 'onboarding']);

/*
|--------------------------------------------------------------------------
| Legacy (jQuery + Blade) - planted problems, see legacy/ISSUES.md
|--------------------------------------------------------------------------
| These routes are the "before" state. They are kept running while the Vue
| islands replace them page by page (strangler fig). Do not fix them in place.
*/
Route::prefix('legacy')->group(function () {
    /*
    | Containment (hardening round 14, L-058..L-060): the legacy code stays as it was,
    | but its routes get the same access rules as the new pages. Rollback still works
    | because a page whose flag is off renders this legacy code behind the same gates.
    */
    Route::get('/', [HomeController::class, 'index']);

    // Customer portal login (L-039 stays open on purpose: next in the plan)
    Route::get('/login', [PortalController::class, 'showLogin']);
    Route::post('/login', [PortalController::class, 'login']); // L-039: no throttle
    Route::post('/logout', [PortalController::class, 'logout']);

    // Sales quoting tool: staff only, like /quotes and /api/v1/quotes
    Route::middleware(['auth', 'can:staff'])->group(function () {
        Route::get('/quotes', [QuoteController::class, 'index']);
        Route::get('/quotes/create', [QuoteController::class, 'create']);
        Route::get('/ajax/customers', [QuoteController::class, 'ajaxCustomers']);
        Route::get('/ajax/product-price/{id}', [QuoteController::class, 'ajaxProductPrice']);
        Route::post('/ajax/products', [QuoteController::class, 'ajaxStoreProduct']);
        Route::get('/ajax/quotes', [QuoteController::class, 'ajaxList']);
        Route::post('/ajax/quotes', [QuoteController::class, 'ajaxStore']);
    });

    // Customer portal: customers only, like /portal and /api/v1/portal
    Route::middleware(['auth', 'can:customer'])->group(function () {
        Route::get('/portal', [PortalController::class, 'index']);
        Route::post('/ajax/portal/profile', [PortalController::class, 'ajaxUpdateProfile']);
        Route::get('/ajax/portal/notifications', [PortalController::class, 'ajaxNotifications']);
    });

    // Digital onboarding: applicants are guests, so the form stays open, rate limited.
    // The confirmation only answers for the application this session submitted.
    Route::get('/onboarding', [OnboardingController::class, 'index']);
    Route::middleware('throttle:legacy-onboarding')->group(function () {
        Route::post('/ajax/onboarding/check-company', [OnboardingController::class, 'ajaxCheckCompany']);
        Route::post('/ajax/onboarding/check-email', [OnboardingController::class, 'ajaxCheckEmail']);
        Route::post('/ajax/onboarding/submit', [OnboardingController::class, 'ajaxSubmit']);
        Route::get('/ajax/onboarding/confirmation/{id}', [OnboardingController::class, 'ajaxConfirmation']);
    });
});
