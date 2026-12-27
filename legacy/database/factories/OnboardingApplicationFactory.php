<?php

namespace Database\Factories;

use App\Models\OnboardingApplication;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<OnboardingApplication> */
class OnboardingApplicationFactory extends Factory
{
    protected $model = OnboardingApplication::class;

    public function definition(): array
    {
        return [
            'reference' => 'ONB-'.$this->faker->unique()->numerify('9#####'),
            'company_name' => $this->faker->company(),
            'ice' => $this->faker->numerify('###############'),
            'legal_form' => $this->faker->randomElement(OnboardingApplication::LEGAL_FORMS),
            'contact_name' => $this->faker->name(),
            'email' => $this->faker->unique()->userName().'@example.test',
            'phone' => '+2126'.$this->faker->numerify('########'),
            'plan' => $this->faker->randomElement(OnboardingApplication::PLANS),
            'accepted_terms' => true,
            'status' => 'submitted',
        ];
    }
}
