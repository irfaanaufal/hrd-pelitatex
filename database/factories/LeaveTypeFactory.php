<?php

namespace Database\Factories;

use App\Models\LeaveType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<LeaveType>
 */
class LeaveTypeFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake('id_ID')->unique()->words(2, true),
            'max_days_per_year' => fake()->numberBetween(1, 30),
            'is_paid' => fake()->boolean(80),
            'requires_attachment' => fake()->boolean(30),
        ];
    }
}
