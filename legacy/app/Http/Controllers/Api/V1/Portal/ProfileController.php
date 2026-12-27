<?php

namespace App\Http\Controllers\Api\V1\Portal;

use App\Domain\Shared\Phone;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\UpdateProfileRequest;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        return new CustomerResource($this->customer($request));
    }

    public function update(UpdateProfileRequest $request)
    {
        $customer = $this->customer($request);
        $data = $request->validated();
        try {
            $customer->update([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => Phone::toE164($data['phone']),
                'city' => ($data['city'] ?? '') === '' ? null : $data['city'],
            ]);
        } catch (UniqueConstraintViolationException) {
            // taken by another customer between validation and this write: the documented 422, not a 500 (R14-data-02)
            throw ValidationException::withMessages(['email' => 'The email has already been taken.']);
        }

        return new CustomerResource($customer);
    }

    private function customer(Request $request): Customer
    {
        // a user only ever sees their own customer record (no id in the URL to tamper with)
        return Customer::findOrFail($request->user()->customer_id);
    }
}
