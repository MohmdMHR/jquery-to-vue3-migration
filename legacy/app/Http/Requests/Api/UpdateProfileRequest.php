<?php

namespace App\Http\Requests\Api;

use App\Http\Requests\Api\Concerns\SharedRules;
use App\Models\Customer;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class UpdateProfileRequest extends FormRequest
{
    use SharedRules;

    public function authorize(): bool
    {
        return $this->user()?->customer_id !== null;
    }

    protected function prepareForValidation(): void
    {
        $this->trimAndNormalise(['name', 'email', 'city'], ['phone']);
    }

    public function rules(): array
    {
        return [
            'name' => $this->personNameRules(),
            'email' => [...$this->emailRules(), function (string $attribute, mixed $value, Closure $fail) {
                // case-insensitive, also against mixed-case rows written by legacy screens (R2-P3)
                $taken = Customer::whereRaw('LOWER(email) = ?', [mb_strtolower((string) $value)])
                    ->where('id', '!=', $this->user()?->customer_id)->exists();
                if ($taken) {
                    $fail('The email has already been taken.');
                }
            }],
            'phone' => $this->phoneRules(),
            'city' => ['nullable', 'string', 'max:80'],
        ];
    }
}
