<?php

namespace Database\Factories;

use App\Models\Customer;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Customer> */
class CustomerFactory extends Factory
{
    protected $model = Customer::class;

    public function definition(): array
    {
        $cities = ['Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Fès', 'Agadir', 'Kénitra', 'Oujda'];

        return [
            'name' => $this->faker->name(),
            'company' => $this->faker->company(),
            'email' => $this->faker->unique()->userName().'@example.test',
            // Fake Moroccan mobile numbers: +212 6 then 8 digits.
            'phone' => '+2126'.$this->faker->numerify('########'),
            'city' => $this->faker->randomElement($cities),
        ];
    }
}
