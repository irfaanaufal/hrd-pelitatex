<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmploymentType;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Employee;
use App\Models\ProbationPayroll;
use App\Models\ProbationPayrollItem;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProbationPayrollTest extends TestCase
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

    public function test_probation_payroll_respects_level_and_page_permissions(): void
    {
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);
        $staff = User::factory()->create();

        // Staff (level 4) is always forbidden
        $this->actingAs($staff)->get(route('payroll.probation.index'))->assertForbidden();
        $this->actingAs($staff)->post(route('payroll.probation.pay'), ['month' => '2026-12'])->assertForbidden();
        $this->actingAs($staff)->get(route('payroll.probation.export.excel', ['month' => '2026-12']))->assertForbidden();
        $this->actingAs($staff)->get(route('payroll.probation.export.pdf', ['month' => '2026-12']))->assertForbidden();

        // Default level <= 3 users without custom permissions can access Gaji Probation
        foreach ([$owner, $hrd, $it] as $user) {
            $this->actingAs($user)
                ->get(route('payroll.probation.index', ['month' => '2026-12']))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('payroll/probation')
                    ->where('period.month_start', '2026-12-01')
                    ->where('period.month_end', '2026-12-31')
                    ->where('period.filter_value', '2026-12')
                    ->where('period.status', 'unpaid'));
        }

        // Custom-permission user with view-only cannot pay, edit rates, or export
        $viewOnlyHrd = $this->userWithRole(Role::HRD);
        $viewOnlyHrd->forceFill(['has_custom_permissions' => true])->save();
        $viewOnlyHrd->syncPermissions(['payroll.probation.view']);

        $this->actingAs($viewOnlyHrd)->get(route('payroll.probation.index'))->assertOk();
        $this->actingAs($viewOnlyHrd)->post(route('payroll.probation.pay'), ['month' => '2026-12'])->assertForbidden();
        $this->actingAs($viewOnlyHrd)->get(route('payroll.probation.export.excel', ['month' => '2026-12']))->assertForbidden();
        $this->actingAs($viewOnlyHrd)->get(route('payroll.probation.export.pdf', ['month' => '2026-12']))->assertForbidden();
    }

    public function test_monthly_probation_payroll_calculates_calendar_month_work_days(): void
    {
        $it = $this->userWithRole(Role::IT);
        $branch = Branch::factory()->create(['name' => 'Pelita Pusat']);

        $probation = Employee::factory()->create([
            'branch_id' => $branch->id,
            'employment_type' => EmploymentType::Probation,
            'basic_salary' => 110000,
        ]);

        // Crew and Permanent should never be included in Probation payroll
        $crew = Employee::factory()->create([
            'branch_id' => $branch->id,
            'employment_type' => EmploymentType::Crew,
            'basic_salary' => 90000,
        ]);
        $permanent = Employee::factory()->create([
            'branch_id' => $branch->id,
            'employment_type' => EmploymentType::Permanent,
            'basic_salary' => 5000000,
        ]);

        // Inside December 2026: 3 paid days (Present, Late, WFH), 3 unpaid (Leave, Sick, Absent)
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-01', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-10', 'status' => AttendanceStatus::Late]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-31', 'status' => AttendanceStatus::Wfh]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-15', 'status' => AttendanceStatus::Leave]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-16', 'status' => AttendanceStatus::Sick]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-17', 'status' => AttendanceStatus::Absent]);

        // Outside December 2026 should not count
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-11-30', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2027-01-01', 'status' => AttendanceStatus::Present]);

        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-05', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $permanent->id, 'work_date' => '2026-12-05', 'status' => AttendanceStatus::Present]);

        $this->actingAs($it)
            ->get(route('payroll.probation.index', ['month' => '2026-12']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('payroll/probation')
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $probation->id)
                ->where('items.data.0.work_days', 3)
                ->where('items.data.0.present_days', 1)
                ->where('items.data.0.late_days', 1)
                ->where('items.data.0.wfh_days', 1)
                ->where('items.data.0.leave_days', 1)
                ->where('items.data.0.sick_days', 1)
                ->where('items.data.0.absent_days', 1)
                ->where('items.data.0.daily_rate', 110000)
                ->where('items.data.0.gross_pay', 330000)
                ->where('summary.probation_total', 1)
                ->where('summary.work_days_total', 3)
                ->where('summary.gross_pay_total', 330000));
    }

    public function test_mark_paid_reopen_exports_and_live_slip_pdf(): void
    {
        $it = $this->userWithRole(Role::IT);
        $probation = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'basic_salary' => 100000,
        ]);

        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-03', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $probation->id, 'work_date' => '2026-12-04', 'status' => AttendanceStatus::Present]);

        // Live slip PDF works even while period is Belum Dibayar
        $this->actingAs($it)
            ->get(route('payroll.probation.slip', ['employee' => $probation, 'month' => '2026-12']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        // Mark Paid directly
        $this->actingAs($it)
            ->post(route('payroll.probation.pay'), ['month' => '2026-12'])
            ->assertRedirect();

        $payroll = ProbationPayroll::query()->firstOrFail();
        $item = ProbationPayrollItem::query()->where('probation_payroll_id', $payroll->id)->firstOrFail();

        $this->assertSame(ProbationPayroll::STATUS_PAID, $payroll->status);
        $this->assertSame(2, $item->work_days);
        $this->assertSame('200000.00', $item->gross_pay);

        // Rate change after paid does not alter paid snapshot
        $probation->update(['basic_salary' => 150000]);
        $this->assertSame('200000.00', $item->fresh()?->gross_pay);

        // Exports & slip preview inline
        $this->actingAs($it)
            ->get(route('payroll.probation.export.excel', ['month' => '2026-12', 'preview' => 1]))
            ->assertOk()
            ->assertSee('REKAP PAYROLL PROBATION BULANAN', false)
            ->assertSee($probation->employee_number);

        $this->actingAs($it)
            ->get(route('payroll.probation.export.excel', ['month' => '2026-12']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $pdfResponse = $this->actingAs($it)
            ->get(route('payroll.probation.export.pdf', ['month' => '2026-12']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('inline;', (string) $pdfResponse->headers->get('Content-Disposition'));

        // Reopen month back to live Belum Dibayar
        $this->actingAs($it)
            ->delete(route('payroll.probation.destroy', $payroll))
            ->assertRedirect();

        $this->assertDatabaseMissing('probation_payrolls', ['id' => $payroll->id]);
        $this->assertDatabaseCount('probation_payroll_items', 0);

        $this->actingAs($it)
            ->get(route('payroll.probation.index', ['month' => '2026-12']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('period.id', null)
                ->where('period.status', 'unpaid')
                ->where('items.data.0.gross_pay', 300000));
    }

    public function test_rates_and_partial_employee_payment_work_for_probation(): void
    {
        $it = $this->userWithRole(Role::IT);
        $probA = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'name' => 'Prob A',
            'basic_salary' => 0,
        ]);
        $probB = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'name' => 'Prob B',
            'basic_salary' => 90000,
        ]);
        $crew = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'basic_salary' => 80000,
        ]);

        Attendance::factory()->create(['employee_id' => $probA->id, 'work_date' => '2026-12-08', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $probB->id, 'work_date' => '2026-12-08', 'status' => AttendanceStatus::Present]);

        // Non-Probation employee cannot be updated via Probation rate route
        $this->actingAs($it)
            ->patch(route('payroll.probation.rates.update', $crew), ['daily_rate' => 100000])
            ->assertForbidden();

        // Bulk rate update sets rate for Prob A
        $this->actingAs($it)
            ->post(route('payroll.probation.rates.bulk'), [
                'month' => '2026-12',
                'rates' => [
                    ['employee_id' => $probA->id, 'daily_rate' => 125000],
                ],
            ])
            ->assertRedirect();

        $this->assertSame('125000.00', $probA->fresh()?->basic_salary);

        // Partial payment for Prob B only
        $this->actingAs($it)
            ->post(route('payroll.probation.pay'), [
                'month' => '2026-12',
                'employee_ids' => [$probB->id],
            ])
            ->assertRedirect();

        $payroll = ProbationPayroll::query()->firstOrFail();
        $this->assertSame(ProbationPayroll::STATUS_PARTIAL, $payroll->status);

        // Cancel Prob B payment -> removes empty header
        $this->actingAs($it)
            ->delete(route('payroll.probation.employees.cancel', ['employee' => $probB, 'month' => '2026-12']))
            ->assertRedirect();

        $this->assertDatabaseMissing('probation_payrolls', ['id' => $payroll->id]);
    }
}
