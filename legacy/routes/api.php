<?php

use App\Http\Controllers\Api\V1;
use Illuminate\Support\Facades\Route;

/*
| New, typed API (contracts/openapi.yaml). Legacy jQuery endpoints live in
| routes/web.php under /legacy/ajax and are retired page by page.
*/
Route::prefix('v1')->name('api.v1.')->middleware('throttle:api')->group(function () {
    // sales quoting tool: staff only (R1-09, R1-10). Portal users have their own scoped endpoints.
    Route::middleware(['auth:sanctum', 'can:staff'])->group(function () {
        Route::get('customers', [V1\CustomerController::class, 'index'])->name('customers.index');
        Route::get('products', [V1\ProductController::class, 'index'])->name('products.index');
        Route::get('quotes', [V1\QuoteController::class, 'index'])->name('quotes.index');
        Route::post('quotes', [V1\QuoteController::class, 'store'])->name('quotes.store');
        Route::get('quotes/{quote}', [V1\QuoteController::class, 'show'])->whereNumber('quote')->name('quotes.show');
    });

    Route::post('onboarding/applications', [V1\OnboardingApplicationController::class, 'store'])
        ->middleware('throttle:onboarding')
        ->name('onboarding.store');

    Route::middleware(['auth:sanctum', 'can:customer'])->prefix('portal')->name('portal.')->group(function () {
        Route::get('profile', [V1\Portal\ProfileController::class, 'show'])->name('profile.show');
        Route::put('profile', [V1\Portal\ProfileController::class, 'update'])->name('profile.update');
        Route::get('quotes', [V1\Portal\QuoteController::class, 'index'])->name('quotes.index');
        Route::get('notifications', [V1\Portal\NotificationController::class, 'index'])->name('notifications.index');
    });
});
