<?php

namespace App\Http\Resources;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Customer */
class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'company' => $this->company ?? '', // contract: string (legacy saves can store null, R2-P5)
            'email' => $this->email,
            'phone' => $this->phone ?? '',
            'city' => $this->city,
        ];
    }
}
