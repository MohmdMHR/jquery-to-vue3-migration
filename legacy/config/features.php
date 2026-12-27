<?php

/*
| Strangler-fig cutover flags. Each migrated page renders its Vue island when
| the flag is on and the untouched legacy markup when it is off.
| Defaults come from .env; the live value is stored by Laravel Pennant so a
| rollback is one command, no deploy:  php artisan flags:set quotes.vue off
*/
return [
    'flags' => [
        'quotes.vue' => filter_var(env('FEATURE_QUOTES_VUE', true), FILTER_VALIDATE_BOOL),
        'portal.vue' => filter_var(env('FEATURE_PORTAL_VUE', true), FILTER_VALIDATE_BOOL),
        'onboarding.vue' => filter_var(env('FEATURE_ONBOARDING_VUE', true), FILTER_VALIDATE_BOOL),
    ],
    // seed the published demo logins in production (private demos only, R4-06); read through config so `optimize` keeps it
    'demo_logins' => filter_var(env('DEMO_LOGINS', false), FILTER_VALIDATE_BOOL),
    // ?flags=legacy forces the legacy view for one request (local and testing only), used for side-by-side demos and E2E
    'allow_query_override' => in_array(env('APP_ENV'), ['local', 'testing'], true),
];
