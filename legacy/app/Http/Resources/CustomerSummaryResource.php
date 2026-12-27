<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** What the quote builder needs to pick a customer, and nothing more (R1-09: no email or phone). */
class CustomerSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'name' => $this->name, 'company' => $this->company ?? ''];
    }
}
