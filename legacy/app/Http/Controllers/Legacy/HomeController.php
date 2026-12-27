<?php

namespace App\Http\Controllers\Legacy;

use App\Http\Controllers\Controller;
use App\Models\OnboardingApplication;
use App\Models\Quote;

class HomeController extends Controller
{
    public function index()
    {
        return view('legacy.home', [
            'quoteCount' => Quote::count(),
            'onboardingCount' => OnboardingApplication::count(),
        ]);
    }
}
