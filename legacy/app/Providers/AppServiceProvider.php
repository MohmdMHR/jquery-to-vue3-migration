<?php

namespace App\Providers;

use App\Models\User;
use App\Support\Flags;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Flags::define();

        // staff is an explicit flag, never inferred from "no customer" (R2-P1)
        Gate::define('customer', fn (User $user) => $user->customer_id !== null && $user->is_staff !== true); // R3-05
        Gate::define('staff', fn (User $user) => $user->is_staff === true && $user->customer_id === null);

        // @flag('quotes.vue') ... @else ... @endflag  in Blade
        Blade::if('flag', fn (string $name) => Flags::active($name));

        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('onboarding', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        // the legacy wizard's lookups get their own budget: probing them must not lock the new flow out (R15-sec-02)
        RateLimiter::for('legacy-onboarding', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
    }
}
