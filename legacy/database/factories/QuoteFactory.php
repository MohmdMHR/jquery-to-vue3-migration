<?php

namespace Database\Factories;

use App\Models\Customer;
use App\Models\Quote;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Quote> */
class QuoteFactory extends Factory
{
    protected $model = Quote::class;

    public function definition(): array
    {
        return [
            'reference' => 'Q-2026-'.$this->faker->unique()->numerify('9###'),
            'customer_id' => Customer::factory(),
            'status' => $this->faker->randomElement(Quote::STATUSES),
            'discount_bps' => 0,
            'subtotal_minor' => 0,
            'discount_minor' => 0,
            'vat_minor' => 0,
            'total_minor' => 0,
        ];
    }
}
