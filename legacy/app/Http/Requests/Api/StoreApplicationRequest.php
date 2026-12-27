<?php

namespace App\Http\Requests\Api;

use App\Http\Requests\Api\Concerns\SharedRules;
use Illuminate\Foundation\Http\FormRequest;

/** Server mirror of app/src/contexts/onboarding/domain/schemas.ts (legacy L-045 validated the ICE only in JS). */
class StoreApplicationRequest extends FormRequest
{
    use SharedRules;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->trimAndNormalise(['companyName', 'contactName', 'email'], ['phone']);
        if (is_string($this->input('ice'))) {
            $this->merge(['ice' => preg_replace('/[\s\p{Z}\x{FEFF}]/u', '', $this->input('ice'))]);
        }
    }

    public function rules(): array
    {
        return [
            'companyName' => ['required', 'string', 'min:2', 'max:120'],
            'ice' => ['required', 'string', 'regex:/^\d{15}$/'],
            'legalForm' => ['required', 'in:SARL,SA,SAS,AE'],
            'contactName' => $this->personNameRules(),
            'email' => $this->emailRules(),
            'phone' => $this->phoneRules(),
            'plan' => ['required', 'in:starter,business,enterprise'],
            'acceptedTerms' => ['required', 'accepted', 'boolean:strict'],
        ];
    }

    /**
     * The same English texts as the shared client rules, so the French and Arabic screens can
     * translate a server-side error too instead of showing Laravel's default (R14-extras-07).
     */
    public function messages(): array
    {
        return [
            '*.required' => 'Required',
            'companyName.min' => 'At least 2 characters',
            'companyName.max' => 'At most 120 characters',
            'contactName.min' => 'At least 2 characters',
            'contactName.max' => 'At most 100 characters',
            'contactName.not_regex' => 'Contains invalid characters',
            'ice.regex' => 'The ICE has exactly 15 digits',
            'legalForm.in' => 'Choose a legal form',
            'email.email' => 'Enter a valid email address',
            'email.max' => 'At most 254 characters',
            'phone.regex' => 'Enter a Moroccan number, e.g. 06 12 34 56 78 or +212 6 12 34 56 78',
            'plan.in' => 'Choose a plan',
            'acceptedTerms.accepted' => 'You must accept the terms to continue',
            'acceptedTerms.boolean' => 'You must accept the terms to continue',
        ];
    }
}
