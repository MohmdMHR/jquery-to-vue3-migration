<?php

namespace App\Http\Controllers\Api\V1\Portal;

use App\Http\Controllers\Controller;
use App\Models\Quote;
use Illuminate\Http\Request;

/** Replaces legacy ajaxNotifications, which returned server-built HTML (L-036). Data only; the UI renders text. */
class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $quotes = Quote::where('customer_id', $request->user()->customer_id)
            ->latest('updated_at')->latest('id')->limit(5)
            ->get(['id', 'reference', 'status', 'updated_at']);

        return response()->json(['data' => $quotes->map(fn (Quote $q) => [
            'id' => $q->id,
            'quote_reference' => $q->reference,
            'status' => strtolower((string) $q->status),
            'updated_at' => $q->updated_at?->toIso8601String(),
        ])->values()]);
    }
}
