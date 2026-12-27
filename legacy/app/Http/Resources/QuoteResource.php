<?php

namespace App\Http\Resources;

use App\Models\Quote;
use Illuminate\Http\Request;

/** @mixin Quote */
class QuoteResource extends QuoteSummaryResource
{
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'customer_id' => $this->customer_id,
            'discount_bps' => (int) $this->discount_bps,
            'subtotal_minor' => (int) $this->subtotal_minor,
            'discount_minor' => (int) $this->discount_minor,
            'vat_minor' => (int) $this->vat_minor,
            'lines' => $this->lines->map(fn ($l) => [
                'product_id' => $l->product_id,
                'description' => $l->description,
                'quantity' => (int) $l->quantity,
                'unit_price_minor' => (int) $l->unit_price_minor,
                'discount_bps' => (int) $l->discount_bps,
                'vat_rate_bps' => (int) $l->vat_rate_bps,
                'line_total_minor' => (int) $l->line_total_minor,
            ])->values(),
        ];
    }
}
