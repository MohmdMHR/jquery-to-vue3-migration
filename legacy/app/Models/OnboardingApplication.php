<?php

namespace App\Models;

use Database\Factories\OnboardingApplicationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class OnboardingApplication extends Model
{
    /** @use HasFactory<OnboardingApplicationFactory> */
    use HasFactory;

    public const LEGAL_FORMS = ['SARL', 'SA', 'SAS', 'AE'];

    public const PLANS = ['starter', 'business', 'enterprise'];

    protected $fillable = [
        'reference', 'company_name', 'ice', 'legal_form', 'contact_name',
        'email', 'phone', 'plan', 'accepted_terms', 'status',
    ];

    protected function casts(): array
    {
        return [
            'accepted_terms' => 'boolean',
        ];
    }

    /** Next reference, e.g. ONB-000042. */
    public static function nextReference(): string
    {
        $last = static::query()->max('id') ?? 0;

        return 'ONB-'.str_pad((string) ($last + 1), 6, '0', STR_PAD_LEFT);
    }
}
