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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AttendanceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    public function test_staff_can_check_in_on_time(): void
    {
        $this->travelTo('2026-06-10 09:00:59');

        $staff = User::factory()->create();
        $branch = Branch::factory()->create(['check_in_time' => '08:00:00']);
        $employee = Employee::factory()->create([
            'user_id' => $staff->id,
            'branch_id' => $branch->id,
        ]);

        $this->actingAs($staff)
            ->post(route('attendances.check-in'))
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'employee_id' => $employee->id,
            'work_date' => '2026-06-10',
            'check_in' => '09:00:59',
            'status' => AttendanceStatus::Present->value,
            'late_seconds' => 0,
        ]);
    }

    public function test_staff_check_in_at_09_01_00_is_marked_late_under_global_rules(): void
    {
        $this->travelTo('2026-06-10 09:01:00');

        $staff = User::factory()->create();
        $branch = Branch::factory()->create([
            'check_in_time' => '10:00:00',
            'check_out_time' => '18:00:00',
        ]);
        $employee = Employee::factory()->create([
            'user_id' => $staff->id,
            'branch_id' => $branch->id,
        ]);

        $this->actingAs($staff)->post(route('attendances.check-in'));

        $attendance = Attendance::query()->where('employee_id', $employee->id)->firstOrFail();

        $this->assertSame(AttendanceStatus::Late, $attendance->status);
        $this->assertSame(1, $attendance->late_seconds);
    }

    public function test_staff_check_out_evaluates_early_leaving_and_overtime(): void
    {
        $staff = User::factory()->create();
        $employee = Employee::factory()->create(['user_id' => $staff->id]);

        $this->travelTo('2026-06-10 08:50:00');
        $this->actingAs($staff)->post(route('attendances.check-in'));
        $this->travelTo('2026-06-10 16:44:59');
        $this->actingAs($staff)->post(route('attendances.check-out'))->assertRedirect();

        $early = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-06-10')->firstOrFail();
        $this->assertSame(1, $early->early_leaving_seconds);
        $this->assertSame(0, $early->overtime_seconds);

        $this->travelTo('2026-06-11 08:50:00');
        $this->actingAs($staff)->post(route('attendances.check-in'));
        $this->travelTo('2026-06-11 16:45:00');
        $this->actingAs($staff)->post(route('attendances.check-out'))->assertRedirect();

        $onTime = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-06-11')->firstOrFail();
        $this->assertSame(0, $onTime->early_leaving_seconds);
        $this->assertSame(0, $onTime->overtime_seconds);

        $this->travelTo('2026-06-12 08:50:00');
        $this->actingAs($staff)->post(route('attendances.check-in'));
        $this->travelTo('2026-06-12 17:30:00');
        $this->actingAs($staff)->post(route('attendances.check-out'))->assertRedirect();

        $overtime = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-06-12')->firstOrFail();
        $this->assertSame(0, $overtime->early_leaving_seconds);
        $this->assertSame(1800, $overtime->overtime_seconds);
    }

    public function test_staff_cannot_check_in_twice(): void
    {
        $this->travelTo('2026-06-10 07:30:00');

        $staff = User::factory()->create();
        Employee::factory()->create(['user_id' => $staff->id]);

        $this->actingAs($staff)->post(route('attendances.check-in'));

        $this->actingAs($staff)
            ->post(route('attendances.check-in'))
            ->assertInertiaFlash('toast.type', 'error');

        $this->assertDatabaseCount('attendances', 1);
    }

    public function test_staff_can_check_out_after_check_in(): void
    {
        $this->travelTo('2026-06-10 07:30:00');

        $staff = User::factory()->create();
        $employee = Employee::factory()->create(['user_id' => $staff->id]);

        $this->actingAs($staff)->post(route('attendances.check-in'));

        $this->travelTo('2026-06-10 17:05:00');
        $this->actingAs($staff)
            ->post(route('attendances.check-out'))
            ->assertRedirect();

        $attendance = Attendance::query()->where('employee_id', $employee->id)->firstOrFail();

        $this->assertSame('17:05:00', $attendance->check_out);
    }

    public function test_staff_only_sees_own_attendances(): void
    {
        $staff = User::factory()->create();
        $employee = Employee::factory()->create(['user_id' => $staff->id]);

        Attendance::factory()->create(['employee_id' => $employee->id, 'work_date' => now()]);
        Attendance::factory()->create(['work_date' => now()]);

        $this->actingAs($staff)
            ->get(route('attendances.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('attendances/index')
                ->has('attendances.data', 1));
    }

    public function test_hrd_can_store_attendance_with_normalized_time(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-01',
                'check_in' => '09:00:59',
                'check_out' => '16:45:00',
                'status' => 'auto',
            ])
            ->assertRedirect(route('attendances.index'));

        $this->assertDatabaseHas('attendances', [
            'employee_id' => $employee->id,
            'check_in' => '09:00:59',
            'check_out' => '16:45:00',
            'status' => AttendanceStatus::Present->value,
            'late_seconds' => 0,
            'early_leaving_seconds' => 0,
            'overtime_seconds' => 0,
        ]);
    }

    public function test_hrd_attendance_auto_evaluates_late_early_leaving_and_overtime(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-01',
                'check_in' => '09:01:00',
                'check_out' => '16:30:00',
                'status' => 'auto',
            ])
            ->assertRedirect(route('attendances.index'));

        $attendance = Attendance::query()->where('employee_id', $employee->id)->firstOrFail();

        $this->assertSame(AttendanceStatus::Late, $attendance->status);
        $this->assertSame(1, $attendance->late_seconds);
        $this->assertSame(900, $attendance->early_leaving_seconds);
        $this->assertSame(0, $attendance->overtime_seconds);

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-02',
                'check_in' => '08:55',
                'check_out' => '17:30',
                'status' => 'auto',
            ])
            ->assertRedirect(route('attendances.index'));

        $overtimeAttendance = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-06-02')->firstOrFail();

        $this->assertSame(AttendanceStatus::Present, $overtimeAttendance->status);
        $this->assertSame(0, $overtimeAttendance->late_seconds);
        $this->assertSame(0, $overtimeAttendance->early_leaving_seconds);
        $this->assertSame(1800, $overtimeAttendance->overtime_seconds);

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-03',
                'status' => AttendanceStatus::Sick->value,
            ])
            ->assertRedirect(route('attendances.index'));

        $sickAttendance = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-06-03')->firstOrFail();

        $this->assertSame(AttendanceStatus::Sick, $sickAttendance->status);
        $this->assertNull($sickAttendance->check_in);
    }

    public function test_hrd_attendance_index_serializes_work_date_as_ymd_and_update_preserves_filter(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();
        $attendance = Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-06-01',
            'check_in' => '08:00:00',
            'status' => AttendanceStatus::Present,
        ]);

        $filteredUrl = route('attendances.index', ['date' => '2026-06-01']);

        $this->actingAs($hrd)
            ->get($filteredUrl)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('attendances/index')
                ->where('attendances.data.0.work_date', '2026-06-01'));

        $this->actingAs($hrd)
            ->from($filteredUrl)
            ->put(route('attendances.update', $attendance), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-01',
                'check_in' => '09:05',
                'check_out' => '17:05',
                'status' => 'auto',
                'notes' => 'Terlambat 5 menit',
            ])
            ->assertRedirect($filteredUrl);

        $attendance->refresh();

        $this->assertSame('2026-06-01', $attendance->work_date->toDateString());
        $this->assertSame('09:05:00', $attendance->check_in);
        $this->assertSame(AttendanceStatus::Late, $attendance->status);
        $this->assertSame(241, $attendance->late_seconds);

        $this->actingAs($hrd)
            ->from($filteredUrl)
            ->put(route('attendances.update', $attendance), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-02',
                'check_in' => '08:55',
                'check_out' => '17:00',
                'status' => 'auto',
            ])
            ->assertRedirect(route('attendances.index', ['date' => '2026-06-02']));
    }

    public function test_attendance_is_unique_per_employee_and_date(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-06-01',
        ]);

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-01',
                'check_in' => '09:00',
                'status' => 'auto',
            ])
            ->assertSessionHasErrors('work_date');
    }

    public function test_staff_cannot_manage_attendance_records(): void
    {
        $staff = User::factory()->create();
        $employee = Employee::factory()->create();
        $attendance = Attendance::factory()->create(['employee_id' => $employee->id]);

        $this->actingAs($staff)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-02',
                'status' => AttendanceStatus::Present->value,
            ])
            ->assertForbidden();

        $this->actingAs($staff)
            ->delete(route('attendances.destroy', $attendance))
            ->assertForbidden();

        $this->actingAs($staff)
            ->put(route('attendances.rules.update'), [
                'start_time' => '08:00',
                'end_time' => '17:00',
                'late_grace_seconds' => 0,
                'overtime_start_time' => '17:00',
                'overtime_min_minutes' => 30,
            ])
            ->assertForbidden();
    }

    public function test_hrd_can_update_global_rules_and_apply_to_subsequent_manual_and_zk_records(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create([
            'employee_number' => 'P2612099',
        ]);

        // Historical attendance recorded before changing rules should remain untouched
        $historical = Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-06-01',
            'check_in' => '08:30:00',
            'check_out' => '16:45:00',
            'status' => AttendanceStatus::Present,
            'late_seconds' => 0,
            'early_leaving_seconds' => 0,
        ]);

        $this->actingAs($hrd)
            ->from(route('attendances.index'))
            ->put(route('attendances.rules.update'), [
                'start_time' => '08:00',
                'end_time' => '17:00',
                'late_grace_seconds' => 59,
                'overtime_start_time' => '17:15',
                'overtime_min_minutes' => 30,
            ])
            ->assertRedirect(route('attendances.index'));

        $this->assertDatabaseHas('attendance_settings', [
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
            'late_grace_seconds' => 59,
            'overtime_start_time' => '17:15:00',
            'overtime_min_minutes' => 30,
            'updated_by' => $hrd->id,
        ]);

        $this->actingAs($hrd)
            ->get(route('attendances.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rules.start_time', '08:00:00')
                ->where('rules.end_time', '17:00:00')
                ->where('rules.late_grace_seconds', 59)
                ->where('rules.overtime_start_time', '17:15:00')
                ->where('rules.overtime_min_minutes', 30));

        // Subsequent manual attendance immediately uses the new rules (08:05 is late vs 08:00:59)
        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-05',
                'check_in' => '08:05',
                'check_out' => '17:50',
                'status' => 'auto',
            ])
            ->assertRedirect();

        $manualAfter = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', '2026-06-05')
            ->firstOrFail();

        $this->assertSame(AttendanceStatus::Late, $manualAfter->status);
        $this->assertSame(241, $manualAfter->late_seconds);
        $this->assertSame(0, $manualAfter->early_leaving_seconds);
        $this->assertSame(2100, $manualAfter->overtime_seconds);

        // Subsequent ZKTeco SF300 push immediately uses the new rules
        $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-RULES&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            implode("\n", [
                "P2612099\t2026-06-06 08:00:59\t0\t15\t0",
                "P2612099\t2026-06-06 16:50:00\t1\t15\t0",
            ]),
        )->assertOk()->assertSee('OK:2');

        $zkAfter = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', '2026-06-06')
            ->firstOrFail();

        $this->assertSame(AttendanceStatus::Present, $zkAfter->status);
        $this->assertSame(0, $zkAfter->late_seconds);
        $this->assertSame(600, $zkAfter->early_leaving_seconds);

        // Historical record remains untouched
        $historical->refresh();
        $this->assertSame(AttendanceStatus::Present, $historical->status);
        $this->assertSame(0, $historical->late_seconds);
    }

    public function test_hrd_can_record_multi_day_leave_or_sick_and_rejects_overlap_or_invalid_range(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-07-01',
                'end_date' => '2026-07-03',
                'status' => AttendanceStatus::Sick->value,
                'notes' => 'Sakit demam',
            ])
            ->assertRedirect(route('attendances.index'));

        $this->assertSame(3, Attendance::query()->where('employee_id', $employee->id)->where('status', AttendanceStatus::Sick)->count());

        // Overlapping range must fail on work_date
        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-07-02',
                'end_date' => '2026-07-04',
                'status' => AttendanceStatus::Leave->value,
            ])
            ->assertSessionHasErrors('work_date');

        // end_date earlier than work_date must fail on end_date
        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-07-10',
                'end_date' => '2026-07-09',
                'status' => AttendanceStatus::Leave->value,
            ])
            ->assertSessionHasErrors('end_date');

        $this->assertSame('Izin', AttendanceStatus::Leave->label());
        $this->assertSame('Alpha', AttendanceStatus::Absent->label());
    }

    public function test_hrd_can_view_monthly_attendance_matrix_and_staff_is_forbidden(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $staff = User::factory()->create();

        $branchA = Branch::factory()->create(['name' => 'Toko A']);
        $branchB = Branch::factory()->create(['name' => 'Toko B']);

        $employeeA = Employee::factory()->create([
            'branch_id' => $branchA->id,
            'name' => 'Ani Wijaya',
            'employee_number' => 'P2612001',
        ]);
        Employee::factory()->create([
            'branch_id' => $branchB->id,
            'name' => 'Budi Toko B',
            'employee_number' => 'P2612002',
        ]);

        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-12-01',
            'check_in' => '09:05:00',
            'check_out' => '16:30:00',
            'status' => AttendanceStatus::Late,
            'late_seconds' => 241,
            'early_leaving_seconds' => 900,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-12-02',
            'check_in' => null,
            'check_out' => null,
            'status' => AttendanceStatus::Sick,
            'notes' => 'Istirahat di rumah',
        ]);

        $this->actingAs($staff)
            ->get(route('attendances.monthly'))
            ->assertForbidden();

        $this->actingAs($hrd)
            ->get(route('attendances.monthly', ['month' => '2026-12']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('attendances/monthly')
                ->where('monthLabel', 'Desember 2026')
                ->has('days', 31)
                ->where('employees.per_page', 10)
                ->has('employees.data', 2)
                ->where('employees.data.0.name', 'Ani Wijaya')
                ->where('employees.data.0.days.2026-12-01.check_in', '09:05:00')
                ->where('employees.data.0.days.2026-12-01.check_out', '16:30:00')
                ->where('employees.data.0.days.2026-12-01.late_seconds', 241)
                ->where('employees.data.0.days.2026-12-01.early_leaving_seconds', 900)
                ->where('employees.data.0.days.2026-12-02.status', AttendanceStatus::Sick->value));

        $this->actingAs($hrd)
            ->get(route('attendances.monthly', [
                'month' => '2026-12',
                'branch_id' => $branchB->id,
                'search' => 'Budi',
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('employees.data', 1)
                ->where('employees.data.0.name', 'Budi Toko B'));
    }

    public function test_hrd_can_export_monthly_attendance_as_excel_and_pdf(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $staff = User::factory()->create();
        $branch = Branch::factory()->create(['name' => 'Toko Export']);

        $employee = Employee::factory()->create([
            'branch_id' => $branch->id,
            'name' => 'Dewi Lestari',
        ]);

        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-12-01',
            'check_in' => '09:00:00',
            'check_out' => '16:45:00',
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-12-02',
            'status' => AttendanceStatus::Leave,
        ]);

        $this->actingAs($staff)
            ->get(route('attendances.monthly.export.excel', ['month' => '2026-12']))
            ->assertForbidden();

        $this->actingAs($staff)
            ->get(route('attendances.monthly.export.pdf', ['month' => '2026-12']))
            ->assertForbidden();

        $excelResponse = $this->actingAs($hrd)
            ->get(route('attendances.monthly.export.excel', [
                'month' => '2026-12',
                'branch_id' => $branch->id,
            ]));

        $excelResponse->assertOk()
            ->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->assertStringContainsString(
            'absensi-bulanan-2026-12.xlsx',
            (string) $excelResponse->headers->get('Content-Disposition'),
        );
        $this->assertStringStartsWith('PK', $excelResponse->getContent());

        $pdfResponse = $this->actingAs($hrd)
            ->get(route('attendances.monthly.export.pdf', [
                'month' => '2026-12',
                'branch_id' => $branch->id,
            ]));

        $pdfResponse->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString(
            'absensi-bulanan-2026-12.pdf',
            (string) $pdfResponse->headers->get('Content-Disposition'),
        );
        $this->assertStringStartsWith('%PDF-', $pdfResponse->getContent());

        // Sundays without recorded attendance render "Libur" in PDF view
        $reportService = app(\App\Services\MonthlyAttendanceReportService::class);
        $report = $reportService->build(
            \Illuminate\Http\Request::create('/attendances/monthly', 'GET', ['month' => '2026-12', 'branch_id' => $branch->id]),
            false,
        );
        $renderedHtml = view('exports.monthly-attendance-pdf', $report)->render();
        $this->assertSame(4, substr_count($renderedHtml, '<span class="badge badge-holiday">Libur</span>'));
    }

    public function test_hrd_can_filter_and_export_multi_month_attendance_period(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branchA = Branch::factory()->create(['name' => 'Toko Utama']);
        $branchB = Branch::factory()->create(['name' => 'Toko Lain']);

        $employeeA = Employee::factory()->create([
            'branch_id' => $branchA->id,
            'name' => 'Sari Bulan',
        ]);
        Employee::factory()->create([
            'branch_id' => $branchB->id,
            'name' => 'Rudi Luar',
        ]);

        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-10-05',
            'check_in' => '08:55:00',
            'check_out' => '17:00:00',
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employeeA->id,
            'work_date' => '2026-11-10',
            'check_in' => '09:15:00',
            'check_out' => '17:00:00',
            'status' => AttendanceStatus::Late,
            'late_seconds' => 900,
        ]);

        $this->actingAs($hrd)
            ->get(route('attendances.monthly', [
                'start_month' => '2026-10',
                'end_month' => '2026-12',
                'branch_id' => $branchA->id,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('periodLabel', 'Oktober – Desember 2026')
                ->where('monthLabel', 'Oktober 2026')
                ->where('filters.start_month', '2026-10')
                ->where('filters.end_month', '2026-12')
                ->where('filters.month', '2026-10')
                ->has('periodMonths', 3)
                ->has('employees.data', 1)
                ->where('employees.data.0.name', 'Sari Bulan')
                ->where('employees.data.0.days.2026-10-05.check_in', '08:55:00'));

        // Switch viewed month tab within range + verify auto-swap if start > end
        $this->actingAs($hrd)
            ->get(route('attendances.monthly', [
                'start_month' => '2026-12',
                'end_month' => '2026-10',
                'month' => '2026-11',
                'branch_id' => $branchA->id,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('monthLabel', 'November 2026')
                ->where('filters.start_month', '2026-10')
                ->where('filters.end_month', '2026-12')
                ->where('filters.month', '2026-11')
                ->has('days', 30)
                ->where('employees.data.0.days.2026-11-10.check_in', '09:15:00'));

        $excelResponse = $this->actingAs($hrd)
            ->get(route('attendances.monthly.export.excel', [
                'start_month' => '2026-10',
                'end_month' => '2026-12',
                'branch_id' => $branchA->id,
            ]));

        $excelResponse->assertOk();
        $this->assertStringContainsString(
            'absensi-bulanan-2026-10-sd-2026-12.xlsx',
            (string) $excelResponse->headers->get('Content-Disposition'),
        );

        $zipBinary = $excelResponse->getContent();
        $zipEntries = [];
        $offset = 0;
        while (substr($zipBinary, $offset, 4) === "PK\x03\x04") {
            $meta = unpack('vver/vflag/vmethod/vdostime_lo/vdostime_hi/Vcrc/Vcsize/Vusize/vnamelen/vextralen', substr($zipBinary, $offset + 4, 26));
            $name = substr($zipBinary, $offset + 30, $meta['namelen']);
            $payloadOffset = $offset + 30 + $meta['namelen'] + $meta['extralen'];
            $payload = substr($zipBinary, $payloadOffset, $meta['csize']);
            $zipEntries[$name] = $meta['method'] === 8 ? (string) gzinflate($payload) : $payload;
            $offset = $payloadOffset + $meta['csize'];
        }

        $workbookXml = $zipEntries['xl/workbook.xml'] ?? '';
        $sharedStringsXml = $zipEntries['xl/sharedStrings.xml'] ?? '';

        $this->assertStringContainsString('Okt 2026', $workbookXml);
        $this->assertStringContainsString('Nov 2026', $workbookXml);
        $this->assertStringContainsString('Des 2026', $workbookXml);
        $this->assertStringContainsString('Sari Bulan', $sharedStringsXml);
        $this->assertStringNotContainsString('Rudi Luar', $sharedStringsXml);
        foreach (['Hadir', 'Telat', 'Izin', 'Sakit', 'Alpha'] as $summaryHeader) {
            $this->assertStringContainsString($summaryHeader, $sharedStringsXml);
        }

        $pdfResponse = $this->actingAs($hrd)
            ->get(route('attendances.monthly.export.pdf', [
                'start_month' => '2026-10',
                'end_month' => '2026-12',
                'branch_id' => $branchA->id,
            ]));

        $pdfResponse->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString(
            'absensi-bulanan-2026-10-sd-2026-12.pdf',
            (string) $pdfResponse->headers->get('Content-Disposition'),
        );

        $reportService = app(\App\Services\MonthlyAttendanceReportService::class);
        $exportReport = $reportService->buildForExport(
            \Illuminate\Http\Request::create('/attendances/monthly', 'GET', [
                'start_month' => '2026-10',
                'end_month' => '2026-12',
                'branch_id' => $branchA->id,
            ]),
        );
        $pdfHtml = view('exports.monthly-attendance-pdf', $exportReport)->render();
        $this->assertStringContainsString('color: #ca8a04;', $pdfHtml);
        $this->assertStringContainsString('warna kuning = Terlambat / Pulang Cepat', $pdfHtml);
        $this->assertStringContainsString('Oktober 2026', $pdfHtml);
        $this->assertStringContainsString('November 2026', $pdfHtml);
        $this->assertStringContainsString('Desember 2026', $pdfHtml);
        $this->assertStringContainsString('Sari Bulan', $pdfHtml);
        $this->assertStringNotContainsString('Rudi Luar', $pdfHtml);
        foreach (['Hadir', 'Telat', 'Izin', 'Sakit', 'Alpha'] as $summaryHeader) {
            $this->assertStringContainsString($summaryHeader, $pdfHtml);
        }
        $this->assertSame(
            ['present' => 1, 'late' => 1, 'leave' => 0, 'sick' => 0, 'absent' => 0],
            \App\Services\MonthlyAttendanceReportService::summarizeMonth(
                (array) $exportReport['employees']->first()['days'],
                $exportReport['sections'][1]['days'],
            ),
        );
    }

    public function test_hrd_can_upload_and_replace_supporting_attachment_on_attendance(): void
    {
        Storage::fake('local');

        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();
        $photo = UploadedFile::fake()->create('surat-sakit.jpg', 200, 'image/jpeg');

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-12-16',
                'end_date' => '2026-12-17',
                'status' => AttendanceStatus::Sick->value,
                'notes' => 'Surat dokter',
                'attachment' => $photo,
            ])
            ->assertRedirect(route('attendances.index'));

        $day1 = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-12-16')->firstOrFail();
        $day2 = Attendance::query()->where('employee_id', $employee->id)->whereDate('work_date', '2026-12-17')->firstOrFail();

        $this->assertNotNull($day1->attachment_path);
        $this->assertSame($day1->attachment_path, $day2->attachment_path);
        $this->assertStringContainsString('/attendances/'.$day1->id.'/attachment/', (string) $day1->attachment_url);
        Storage::disk('local')->assertExists($day1->attachment_path);

        // Replacing attachment on day1 preserves file if day2 still references it
        $newPhoto = UploadedFile::fake()->create('surat-baru.png', 150, 'image/png');
        $this->actingAs($hrd)
            ->post(route('attendances.update', $day1), [
                '_method' => 'put',
                'employee_id' => $employee->id,
                'work_date' => '2026-12-16',
                'status' => AttendanceStatus::Sick->value,
                'notes' => 'Surat dokter baru',
                'attachment' => $newPhoto,
            ])
            ->assertRedirect();

        $day1->refresh();
        $this->assertNotSame($day2->attachment_path, $day1->attachment_path);
        Storage::disk('local')->assertExists($day1->attachment_path);
        Storage::disk('local')->assertExists($day2->attachment_path);

        // Deleting day2 cleans up old shared file
        $oldPath = $day2->attachment_path;
        $this->actingAs($hrd)->delete(route('attendances.destroy', $day2))->assertRedirect();
        Storage::disk('local')->assertMissing($oldPath);

        // Invalid extension fails validation
        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-12-20',
                'status' => AttendanceStatus::Leave->value,
                'attachment' => UploadedFile::fake()->create('virus.exe', 10),
            ])
            ->assertSessionHasErrors('attachment');
    }

    public function test_hrd_can_bulk_store_attendance_for_branch_and_skips_existing_records(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branchA = Branch::factory()->create();
        $branchB = Branch::factory()->create();

        $empA1 = Employee::factory()->create(['branch_id' => $branchA->id, 'status' => EmployeeStatus::Active]);
        $empA2 = Employee::factory()->create(['branch_id' => $branchA->id, 'status' => EmployeeStatus::Active]);
        $empAInactive = Employee::factory()->create(['branch_id' => $branchA->id, 'status' => EmployeeStatus::Inactive]);
        $empB1 = Employee::factory()->create(['branch_id' => $branchB->id, 'status' => EmployeeStatus::Active]);

        Attendance::query()->create([
            'employee_id' => $empA1->id,
            'work_date' => '2026-12-25',
            'check_in' => '08:50:00',
            'check_out' => '16:50:00',
            'status' => AttendanceStatus::Present,
            'notes' => 'Masuk lembur hari libur',
        ]);

        $this->actingAs($hrd)
            ->post(route('attendances.bulk'), [
                'target_type' => 'branch',
                'branch_id' => $branchA->id,
                'department_id' => '',
                'employee_ids' => [],
                'work_date' => '2026-12-25',
                'end_date' => '2026-12-26',
                'status' => AttendanceStatus::Holiday->value,
                'check_in' => '',
                'check_out' => '',
                'notes' => 'Libur Toko A',
            ])
            ->assertRedirect(route('attendances.index', ['date' => '2026-12-25']));

        // Existing attendance for empA1 on 2026-12-25 must NOT be overwritten
        $existingDay1 = Attendance::query()
            ->where('employee_id', $empA1->id)
            ->whereDate('work_date', '2026-12-25')
            ->firstOrFail();
        $this->assertSame(AttendanceStatus::Present, $existingDay1->status);
        $this->assertSame('Masuk lembur hari libur', $existingDay1->notes);

        // Missing days for active Branch A employees were created
        $this->assertDatabaseHas('attendances', [
            'employee_id' => $empA1->id,
            'status' => AttendanceStatus::Holiday->value,
            'notes' => 'Libur Toko A',
        ]);
        $this->assertSame(2, Attendance::query()->where('employee_id', $empA2->id)->where('status', AttendanceStatus::Holiday)->count());

        // Inactive Branch A employee & other branch employee remain untouched
        $this->assertDatabaseCount('attendances', 4);
        $this->assertDatabaseMissing('attendances', ['employee_id' => $empAInactive->id]);
        $this->assertDatabaseMissing('attendances', ['employee_id' => $empB1->id]);
    }

    public function test_hrd_can_bulk_store_attendance_for_selected_employees_with_auto_status(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $emp1 = Employee::factory()->create(['status' => EmployeeStatus::Active]);
        $emp2 = Employee::factory()->create(['status' => EmployeeStatus::Active]);
        $emp3 = Employee::factory()->create(['status' => EmployeeStatus::Active]);
        $targetDate = now()->addDay()->toDateString();

        $this->actingAs($hrd)
            ->post(route('attendances.bulk'), [
                'target_type' => 'employees',
                'employee_ids' => [$emp1->id, $emp2->id],
                'work_date' => $targetDate,
                'status' => 'auto',
                'check_in' => '09:05',
                'check_out' => '16:45',
                'notes' => 'Mesin fingerprint offline',
            ])
            ->assertRedirect(route('attendances.index', ['date' => $targetDate]));

        foreach ([$emp1, $emp2] as $target) {
            $record = Attendance::query()->where('employee_id', $target->id)->firstOrFail();
            $this->assertSame(AttendanceStatus::Late, $record->status);
            $this->assertGreaterThan(0, $record->late_seconds);
            $this->assertSame('Mesin fingerprint offline', $record->notes);
        }

        $this->assertDatabaseMissing('attendances', ['employee_id' => $emp3->id]);
    }

    public function test_hrd_can_bulk_store_cross_year_holiday_with_full_form_payload(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $emp = Employee::factory()->create(['status' => EmployeeStatus::Active]);

        $this->actingAs($hrd)
            ->post(route('attendances.bulk'), [
                'target_type' => 'all',
                'branch_id' => '',
                'department_id' => '',
                'employee_ids' => [],
                'work_date' => '2026-12-28',
                'end_date' => '2027-01-03',
                'status' => AttendanceStatus::Holiday->value,
                'check_in' => '',
                'check_out' => '',
                'notes' => 'Libur Natal & Tahun Baru',
            ])
            ->assertRedirect(route('attendances.index', ['date' => '2026-12-28']));

        $this->assertSame(
            7,
            Attendance::query()
                ->where('employee_id', $emp->id)
                ->where('status', AttendanceStatus::Holiday)
                ->count(),
        );
    }

    public function test_bulk_store_returns_validation_error_when_all_records_already_exist(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $emp = Employee::factory()->create(['status' => EmployeeStatus::Active]);

        Attendance::query()->create([
            'employee_id' => $emp->id,
            'work_date' => '2026-12-16',
            'check_in' => '08:55:00',
            'status' => AttendanceStatus::Present,
        ]);

        $this->actingAs($hrd)
            ->post(route('attendances.bulk'), [
                'target_type' => 'all',
                'work_date' => '2026-12-16',
                'status' => AttendanceStatus::Holiday->value,
            ])
            ->assertSessionHasErrors('work_date');

        $this->assertSame(
            AttendanceStatus::Present,
            Attendance::query()->where('employee_id', $emp->id)->firstOrFail()->status,
        );
    }

    public function test_non_admin_cannot_bulk_store_attendance(): void
    {
        $staff = User::factory()->create();
        $emp = Employee::factory()->create(['status' => EmployeeStatus::Active]);

        $this->actingAs($staff)
            ->post(route('attendances.bulk'), [
                'target_type' => 'employees',
                'employee_ids' => [$emp->id],
                'work_date' => '2026-12-18',
                'status' => AttendanceStatus::Holiday->value,
            ])
            ->assertForbidden();
    }

    public function test_attendances_index_paginates_ten_records_per_page(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employees = Employee::factory()->count(12)->create();

        foreach ($employees as $employee) {
            Attendance::factory()->create([
                'employee_id' => $employee->id,
                'work_date' => '2026-12-17',
            ]);
        }

        $this->actingAs($hrd)
            ->get(route('attendances.index', ['date' => '2026-12-17']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('attendances.per_page', 10)
                ->where('attendances.total', 12)
                ->has('attendances.data', 10));
    }

    public function test_active_employees_without_check_in_or_out_are_marked_alpha_after_cutoff_time(): void
    {
        $hrd = $this->userWithRole(Role::HRD);

        $unrecorded = Employee::factory()->create(['name' => 'Andi Alpha']);
        $checkedInOnly = Employee::factory()->create(['name' => 'Budi Masuk Saja']);
        $onSickLeave = Employee::factory()->create(['name' => 'Cici Sakit']);
        $inactive = Employee::factory()->create([
            'name' => 'Dedi Nonaktif',
            'status' => EmployeeStatus::Inactive,
        ]);

        Attendance::factory()->create([
            'employee_id' => $checkedInOnly->id,
            'work_date' => '2026-12-18',
            'check_in' => '08:55:00',
            'check_out' => null,
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $onSickLeave->id,
            'work_date' => '2026-12-18',
            'check_in' => null,
            'check_out' => null,
            'status' => AttendanceStatus::Sick,
        ]);

        try {
            // Friday before 17:15 cutoff -> should NOT mark Alpha yet
            Carbon::setTestNow('2026-12-18 17:14:00');
            $this->actingAs($hrd)->get(route('attendances.index'))->assertOk();
            $this->assertDatabaseMissing('attendances', [
                'employee_id' => $unrecorded->id,
                'work_date' => '2026-12-18 00:00:00',
            ]);

            // Friday after 17:15 cutoff -> unrecorded active employee automatically marked Alpha
            Carbon::setTestNow('2026-12-18 17:16:00');
            $this->actingAs($hrd)->get(route('attendances.index'))->assertOk();

            $marked = Attendance::query()
                ->where('employee_id', $unrecorded->id)
                ->whereDate('work_date', '2026-12-18')
                ->first();

            $this->assertNotNull($marked);
            $this->assertSame(AttendanceStatus::Absent, $marked->status);
            $this->assertNull($marked->check_in);
            $this->assertNull($marked->check_out);

            // Employees with check-in, non-work status, or inactive status remain untouched
            $this->assertSame(
                AttendanceStatus::Present,
                Attendance::query()->where('employee_id', $checkedInOnly->id)->whereDate('work_date', '2026-12-18')->firstOrFail()->status,
            );
            $this->assertSame(
                AttendanceStatus::Sick,
                Attendance::query()->where('employee_id', $onSickLeave->id)->whereDate('work_date', '2026-12-18')->firstOrFail()->status,
            );
            $this->assertDatabaseMissing('attendances', [
                'employee_id' => $inactive->id,
                'work_date' => '2026-12-18 00:00:00',
            ]);

            // Sunday -> never marks Alpha automatically
            Carbon::setTestNow('2026-12-20 18:00:00');
            $this->actingAs($hrd)->get(route('attendances.index'))->assertOk();
            $this->assertDatabaseMissing('attendances', [
                'employee_id' => $unrecorded->id,
                'work_date' => '2026-12-20 00:00:00',
            ]);

            // Update auto_alpha_time in rules and verify CLI command
            Carbon::setTestNow('2026-12-19 17:45:00');
            $this->actingAs($hrd)
                ->put(route('attendances.rules.update'), [
                    'start_time' => '09:00',
                    'end_time' => '16:45',
                    'late_grace_seconds' => 59,
                    'overtime_start_time' => '17:00',
                    'overtime_min_minutes' => 30,
                    'auto_alpha_time' => '18:00',
                ])
                ->assertRedirect();

            $this->artisan('attendance:mark-alpha')->assertSuccessful();
            $this->assertDatabaseMissing('attendances', [
                'employee_id' => $unrecorded->id,
                'work_date' => '2026-12-19 00:00:00',
            ]);

            Carbon::setTestNow('2026-12-19 18:05:00');
            $this->artisan('attendance:mark-alpha')->assertSuccessful();
            $this->assertSame(
                AttendanceStatus::Absent,
                Attendance::query()->where('employee_id', $unrecorded->id)->whereDate('work_date', '2026-12-19')->firstOrFail()->status,
            );
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_hrd_can_navigate_to_previous_date_and_update_alpha_to_sick(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create(['name' => 'Irfan Hakim']);

        $yesterdayAlpha = Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-12-18',
            'status' => AttendanceStatus::Absent,
            'check_in' => null,
            'check_out' => null,
        ]);

        try {
            Carbon::setTestNow('2026-12-19 10:00:00');
            $previousDateUrl = route('attendances.index', ['date' => '2026-12-18']);

            $this->actingAs($hrd)
                ->get($previousDateUrl)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('filters.date', '2026-12-18')
                    ->where('stats.absent', 1)
                    ->where('stats.sick', 0)
                    ->has('attendances.data', 1));

            $this->actingAs($hrd)
                ->from($previousDateUrl)
                ->put(route('attendances.update', $yesterdayAlpha), [
                    'employee_id' => $employee->id,
                    'work_date' => '2026-12-18',
                    'status' => AttendanceStatus::Sick->value,
                    'notes' => 'Surat dokter menyusul tanggal 19',
                ])
                ->assertRedirect($previousDateUrl);

            $this->actingAs($hrd)
                ->get($previousDateUrl)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('filters.date', '2026-12-18')
                    ->where('stats.absent', 0)
                    ->where('stats.sick', 1)
                    ->where('attendances.data.0.status', AttendanceStatus::Sick->value));
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_hrd_can_record_bulk_and_export_wfh_attendance_and_auto_alpha_skips_wfh(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $empA = Employee::factory()->create(['name' => 'Rina WFH']);
        $empB = Employee::factory()->create(['name' => 'Dina WFH']);
        $empC = Employee::factory()->create(['name' => 'Eko Alpha']);

        try {
            Carbon::setTestNow('2026-12-18 10:00:00');

            // Record single WFH without check_in or check_out
            $this->actingAs($hrd)
                ->post(route('attendances.store'), [
                    'employee_id' => $empA->id,
                    'work_date' => '2026-12-18',
                    'status' => AttendanceStatus::Wfh->value,
                    'notes' => 'Kerja dari rumah',
                ])
                ->assertRedirect();

            // Record bulk WFH for selected employee
            $this->actingAs($hrd)
                ->post(route('attendances.bulk'), [
                    'target_type' => 'employees',
                    'employee_ids' => [$empB->id],
                    'work_date' => '2026-12-18',
                    'status' => AttendanceStatus::Wfh->value,
                    'notes' => 'Shift remote',
                ])
                ->assertRedirect();

            // After 17:15, only unrecorded empC turns Alpha; WFH records stay intact
            Carbon::setTestNow('2026-12-18 17:20:00');

            $this->actingAs($hrd)
                ->get(route('attendances.index'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('stats.wfh', 2)
                    ->where('stats.absent', 1));

            $this->assertSame(
                AttendanceStatus::Wfh,
                Attendance::query()->where('employee_id', $empA->id)->whereDate('work_date', '2026-12-18')->firstOrFail()->status,
            );
            $this->assertSame(
                AttendanceStatus::Wfh,
                Attendance::query()->where('employee_id', $empB->id)->whereDate('work_date', '2026-12-18')->firstOrFail()->status,
            );
            $this->assertSame(
                AttendanceStatus::Absent,
                Attendance::query()->where('employee_id', $empC->id)->whereDate('work_date', '2026-12-18')->firstOrFail()->status,
            );

            // Dashboard includes WFH in present_today and attendance_rate
            $this->actingAs($hrd)
                ->get(route('dashboard'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('stats.wfh_today', 2)
                    ->where('stats.present_today', 2)
                    ->where('stats.absent_today', 1)
                    ->where('stats.attendance_rate', 67));

            // Monthly report + PDF include WFH badge and summary count
            $reportService = app(\App\Services\MonthlyAttendanceReportService::class);
            $exportReport = $reportService->buildForExport(
                \Illuminate\Http\Request::create('/attendances/monthly', 'GET', ['month' => '2026-12']),
            );
            $pdfHtml = view('exports.monthly-attendance-pdf', $exportReport)->render();
            $this->assertStringContainsString('<span class="badge badge-wfh">WFH</span>', $pdfHtml);
            $this->assertStringNotContainsString('sum-wfh', $pdfHtml);

            $rinaRow = $exportReport['employees']->firstWhere('id', $empA->id);
            $this->assertSame(
                ['present' => 1, 'late' => 0, 'leave' => 0, 'sick' => 0, 'absent' => 0],
                \App\Services\MonthlyAttendanceReportService::summarizeMonth(
                    (array) $rinaRow['days'],
                    $exportReport['sections'][0]['days'],
                ),
            );
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_daily_attendance_lists_newly_created_record_first_on_same_date(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $empA = Employee::factory()->create(['name' => 'Andi']);
        $empB = Employee::factory()->create(['name' => 'Budi']);

        $older = Attendance::factory()->create([
            'employee_id' => $empB->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Present,
        ]);
        $newer = Attendance::factory()->create([
            'employee_id' => $empA->id,
            'work_date' => '2026-06-15',
            'status' => AttendanceStatus::Present,
        ]);

        $this->actingAs($hrd)
            ->get(route('attendances.index', ['date' => '2026-06-15']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('attendances.data.0.id', $newer->id)
                ->where('attendances.data.1.id', $older->id));
    }
}
