<?php

namespace Database\Factories;

use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Employee>
 */
class EmployeeFactory extends Factory
{
    public function definition(): array
    {
        $joinDate = fake()->dateTimeBetween('-5 years', 'now');

        return [
            'user_id' => null,
            'employee_number' => 'P'.$joinDate->format('ym').fake()->unique()->numerify('###'),
            'name' => fake('id_ID')->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake('id_ID')->phoneNumber(),
            'gender' => fake()->randomElement([Gender::Male, Gender::Female]),
            'marital_status' => fake()->randomElement([
                MaritalStatus::Single,
                MaritalStatus::Married,
            ]),
            'birth_date' => fake()->dateTimeBetween('-45 years', '-18 years')->format('Y-m-d'),
            'address' => fake('id_ID')->address(),
            'join_date' => $joinDate->format('Y-m-d'),
            'branch_id' => Branch::factory(),
            'department_id' => fn (array $attributes): int => Department::factory()->create([
                'branch_id' => $attributes['branch_id'],
            ])->id,
            'position_id' => fn (array $attributes): int => Position::factory()->create([
                'department_id' => $attributes['department_id'],
            ])->id,
            'employment_type' => fake()->randomElement(EmploymentType::cases()),
            'status' => EmployeeStatus::Active,
            'basic_salary' => fake()->numberBetween(3_000_000, 15_000_000),
            'photo_path' => null,
        ];
    }
}
