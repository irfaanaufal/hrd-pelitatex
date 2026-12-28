<?php

namespace Database\Factories;

use App\Enums\AttendanceStatus;
use App\Models\Attendance;
use App\Models\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Attendance>
 */
class AttendanceFactory extends Factory
{
    public function definition(): array
    {
        return [
            'employee_id' => Employee::factory(),
            'work_date' => fake()->dateTimeBetween('-1 month', 'now')->format('Y-m-d'),
            'check_in' => '08:45:00',
            'check_out' => '16:45:00',
            'status' => fake()->randomElement(AttendanceStatus::cases()),
            'late_seconds' => 0,
            'early_leaving_seconds' => 0,
            'overtime_seconds' => 0,
            'notes' => null,
        ];
    }
}
