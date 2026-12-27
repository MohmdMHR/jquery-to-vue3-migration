<?php

namespace Database\Factories;

use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    protected $model = Product::class;

    public function definition(): array
    {
        return [
            'sku' => strtoupper($this->faker->unique()->bothify('SKU-####-??')),
            'name' => ucfirst($this->faker->words(3, true)),
            'unit_price_minor' => $this->faker->numberBetween(500, 2_500_000),
            'vat_rate_bps' => $this->faker->randomElement([0, 700, 1000, 1400, 2000]),
        ];
    }
}
