<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\LeaveStatus;
use App\Enums\MaritalStatus;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Position;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ModelsTest extends TestCase
{
    use RefreshDatabase;

    public function test_employee_relations_and_status_cast(): void
    {
        $branch = Branch::factory()->create();
        $department = Department::factory()->create();
        $position = Position::factory()->create(['department_id' => $department->id]);
        $employee = Employee::factory()->create([
            'branch_id' => $branch->id,
            'department_id' => $department->id,
            'position_id' => $position->id,
            'marital_status' => MaritalStatus::Married,
        ]);

        $this->assertTrue($employee->branch->is($branch));
        $this->assertTrue($employee->department->is($department));
        $this->assertTrue($employee->position->is($position));
        $this->assertSame(MaritalStatus::Married, $employee->marital_status);
        $this->assertSame(EmployeeStatus::Active, $employee->status);
    }

    public function test_department_manager_relation(): void
    {
        $employee = Employee::factory()->create();
        $department = Department::factory()->create(['manager_id' => $employee->id]);

        $this->assertTrue($department->manager->is($employee));
    }

    public function test_attendance_relations_and_date_cast(): void
    {
        $employee = Employee::factory()->create();
        $attendance = Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-01-15',
            'status' => AttendanceStatus::Late,
        ]);

        $this->assertTrue($attendance->employee->is($employee));
        $this->assertSame('2026-01-15', $attendance->work_date->toDateString());
        $this->assertSame('2026-01-15', $attendance->toArray()['work_date']);
        $this->assertSame(AttendanceStatus::Late, $attendance->status);
    }

    public function test_date_casts_serialize_without_timezone_shift(): void
    {
        $employee = Employee::factory()->create(['join_date' => '2026-12-16']);
        $leaveRequest = LeaveRequest::factory()->create([
            'employee_id' => $employee->id,
            'start_date' => '2026-12-16',
            'end_date' => '2026-12-18',
        ]);

        $this->assertSame('2026-12-16', $employee->toArray()['join_date']);
        $this->assertSame('2026-12-16', $leaveRequest->toArray()['start_date']);
        $this->assertSame('2026-12-18', $leaveRequest->toArray()['end_date']);
    }

    public function test_leave_request_relations_and_status_cast(): void
    {
        $employee = Employee::factory()->create();
        $leaveType = LeaveType::factory()->create();
        $leaveRequest = LeaveRequest::factory()->create([
            'employee_id' => $employee->id,
            'leave_type_id' => $leaveType->id,
            'status' => LeaveStatus::Approved,
        ]);

        $this->assertTrue($leaveRequest->employee->is($employee));
        $this->assertTrue($leaveRequest->leaveType->is($leaveType));
        $this->assertSame(LeaveStatus::Approved, $leaveRequest->status);
    }

    public function test_next_employee_number_increments_from_latest(): void
    {
        Employee::factory()->create(['employee_number' => 'P2601009']);

        $this->assertSame('P2602010', Employee::nextEmployeeNumber('2026-02-10'));
    }
}
