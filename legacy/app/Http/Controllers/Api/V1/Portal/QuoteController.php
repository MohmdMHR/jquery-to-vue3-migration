<?php

namespace App\Http\Controllers\Api\V1\Portal;

use App\Http\Controllers\Api\V1\CustomerController;
use App\Http\Controllers\Controller;
use App\Http\Resources\QuoteSummaryResource;
use App\Models\Quote;
use Illuminate\Http\Request;

class QuoteController extends Controller
{
    /** Paged, so no quote silently disappears (R1-20). */
    public function index(Request $request)
    {
        $request->validate(['page' => ['nullable', 'integer', 'min:1', 'max:100000']]);
        $quotes = Quote::with('customer:id,name')
            ->where('customer_id', $request->user()->customer_id)
            ->latest()->latest('id')
            ->paginate(50);

        return response()->json([
            'data' => QuoteSummaryResource::collection($quotes->items())->resolve(),
            'meta' => CustomerController::meta($quotes),
        ]);
    }
}
