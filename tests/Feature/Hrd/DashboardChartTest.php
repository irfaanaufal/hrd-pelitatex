<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Employee;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardChartTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    public function test_admin_dashboard_returns_seven_working_days_of_chart_data(): void
    {
        $this->travelTo('2026-06-15 09:00:00');

        $admin = User::factory()->create();
        $admin->assignRole(Role::HRD);

        $branchA = Branch::factory()->create(['name' => 'Toko A']);
        $branchB = Branch::factory()->create(['name' => 'Toko B']);

        foreach (AttendanceStatus::cases() as $status) {
            $employee = Employee::factory()->create(['branch_id' => $branchA->id]);

            Attendance::factory()->create([
                'employee_id' => $employee->id,
                'work_date' => '2026-06-15',
                'status' => $status,
            ]);
        }

        Attendance::factory()->create([
            'employee_id' => Employee::factory()->create(['branch_id' => $branchB->id])->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Present,
        ]);

        Attendance::factory()->count(2)->create([
            'employee_id' => fn () => Employee::factory()->create(['branch_id' => $branchA->id])->id,
            'work_date' => '2026-06-13',
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => Employee::factory()->create(['branch_id' => $branchB->id])->id,
            'work_date' => '2026-06-14',
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => Employee::factory()->create(['branch_id' => $branchA->id])->id,
            'work_date' => '2026-06-07',
            'status' => AttendanceStatus::Present,
        ]);

        $keyA = 'branch_'.$branchA->id;
        $keyB = 'branch_'.$branchB->id;

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('isAdmin', true)
                ->has('trendBranches', 2)
                ->where('trendBranches.0.key', $keyA)
                ->where('trendBranches.1.key', $keyB)
                ->has('attendanceTrend', 7)
                ->where('attendanceTrend.0.date', '2026-06-08')
                ->where('attendanceTrend.4.date', '2026-06-12')
                ->where('attendanceTrend.5.date', '2026-06-13')
                ->where('attendanceTrend.5.label', 'Sab')
                ->where('attendanceTrend.6.date', '2026-06-15')
                ->where("attendanceTrend.0.{$keyA}", 0)
                ->where("attendanceTrend.5.{$keyA}", 2)
                ->where("attendanceTrend.5.{$keyB}", 0)
                ->where("attendanceTrend.6.{$keyA}", 3)
                ->where("attendanceTrend.6.{$keyB}", 1)
                ->where('todayComposition.present', 2)
                ->where('todayComposition.late', 1)
                ->where('todayComposition.wfh', 1)
                ->where('todayComposition.absent', 1)
                ->where('todayComposition.leave', 1)
                ->where('todayComposition.sick', 1)
                ->where('todayComposition.holiday', 1));
    }

    public function test_personal_dashboard_receives_empty_chart_data(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('isAdmin', false)
                ->has('attendanceTrend', 0)
                ->has('trendBranches', 0)
                ->where('todayComposition', null));
    }

    public function test_admin_dashboard_returns_kpi_stats_and_branch_counts(): void
    {
        $this->travelTo('2026-06-15 09:00:00');

        $admin = User::factory()->create();
        $admin->assignRole(Role::HRD);

        $branch = Branch::factory()->create(['name' => 'Toko Utama']);

        $presentEmployee = Employee::factory()->create(['branch_id' => $branch->id]);
        $lateEmployee = Employee::factory()->create(['branch_id' => $branch->id]);
        Employee::factory()->create(['branch_id' => $branch->id]);
        $onLeaveEmployee = Employee::factory()->create(['branch_id' => $branch->id]);
        Employee::factory()->create(['branch_id' => $branch->id, 'status' => EmployeeStatus::Inactive]);

        Attendance::factory()->create([
            'employee_id' => $presentEmployee->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Present,
            'check_in' => '07:50:00',
        ]);

        Attendance::factory()->create([
            'employee_id' => $lateEmployee->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Late,
            'check_in' => '08:25:00',
        ]);

        Attendance::factory()->create([
            'employee_id' => $onLeaveEmployee->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Leave,
            'notes' => 'Izin keperluan keluarga',
        ]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('stats.employees_total', 4)
                ->where('stats.present_today', 2)
                ->where('stats.attendance_rate', 50)
                ->where('stats.unrecorded_today', 1)
                ->where('stats.leave_today', 1)
                ->where('stats.sick_today', 0)
                ->where('stats.absent_today', 0)
                ->where('stats.unpresent_today', 1)
                ->where('stats.branches_total', 1)
                ->has('todayAbsences', 1)
                ->where('branchCounts.0.employees_count', 4));
    }

    public function test_admin_dashboard_filters_by_single_month(): void
    {
        $this->travelTo('2026-06-15 09:00:00');

        $admin = User::factory()->create();
        $admin->assignRole(Role::HRD);

        $branch = Branch::factory()->create(['name' => 'Toko A']);
        $employeeA = Employee::factory()->create(['branch_id' => $branch->id]);
        $employeeB = Employee::factory()->create(['branch_id' => $branch->id]);

        // Inside May 2026
        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-05-04',
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employeeB->id,
            'work_date' => '2026-05-04',
            'status' => AttendanceStatus::Late,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-05-11',
            'status' => AttendanceStatus::Sick,
            'notes' => 'Flu berat',
        ]);

        // Outside May 2026 (June should be excluded)
        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Present,
        ]);

        $branchKey = 'branch_'.$branch->id;

        $this->actingAs($admin)
            ->get(route('dashboard', ['period' => '1m', 'month' => '2026-05']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('periodFilter.period', '1m')
                ->where('periodFilter.month', '2026-05')
                ->where('periodFilter.label', 'Mei 2026')
                ->where('periodFilter.start_date', '2026-05-01')
                ->where('periodFilter.end_date', '2026-05-31')
                ->where('stats.present_today', 2)
                ->where('stats.unpresent_today', 1)
                ->where('stats.work_records_total', 3)
                ->where('stats.attendance_rate', 67)
                ->where('todayComposition.present', 1)
                ->where('todayComposition.late', 1)
                ->where('todayComposition.sick', 1)
                ->has('todayAbsences', 1)
                ->where('attendanceTrend.2.date', '2026-05-04')
                ->where("attendanceTrend.2.{$branchKey}", 2));
    }

    public function test_admin_dashboard_filters_by_three_months(): void
    {
        $this->travelTo('2026-06-15 09:00:00');

        $admin = User::factory()->create();
        $admin->assignRole(Role::HRD);

        $branch = Branch::factory()->create(['name' => 'Toko A']);
        $employee = Employee::factory()->create(['branch_id' => $branch->id]);

        // Inside Apr - Jun 2026
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-04-06',
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-05-12',
            'status' => AttendanceStatus::Wfh,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-06-10',
            'status' => AttendanceStatus::Leave,
            'notes' => 'Cuti keluarga',
        ]);

        // Outside Apr - Jun 2026 (March should be excluded)
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-03-25',
            'status' => AttendanceStatus::Present,
        ]);

        $this->actingAs($admin)
            ->get(route('dashboard', ['period' => '3m', 'month' => '2026-06']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('periodFilter.period', '3m')
                ->where('periodFilter.month', '2026-06')
                ->where('periodFilter.label', 'Apr – Jun 2026')
                ->where('periodFilter.start_date', '2026-04-01')
                ->where('periodFilter.end_date', '2026-06-30')
                ->where('stats.present_today', 2)
                ->where('stats.unpresent_today', 1)
                ->where('stats.work_records_total', 3)
                ->where('stats.attendance_rate', 67)
                ->where('todayComposition.present', 1)
                ->where('todayComposition.wfh', 1)
                ->where('todayComposition.leave', 1)
                ->has('todayAbsences', 1)
                ->where('attendanceTrend.0.date', '2026-04-01'));
    }
}
