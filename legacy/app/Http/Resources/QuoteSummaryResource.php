<?php

namespace App\Http\Resources;

use App\Models\Quote;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Quote */
class QuoteSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'customer_name' => $this->customer?->name ?? '',
            'status' => $this->status,
            'total_minor' => (int) $this->total_minor,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
