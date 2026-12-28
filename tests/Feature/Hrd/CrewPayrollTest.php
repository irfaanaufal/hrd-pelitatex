<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\CrewPayroll;
use App\Models\CrewPayrollItem;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CrewPayrollTest extends TestCase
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

    public function test_crew_payroll_respects_level_and_page_permissions(): void
    {
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);
        $staff = User::factory()->create();

        // Staff (level 4) is always forbidden
        $this->actingAs($staff)->get(route('payroll.crew.index'))->assertForbidden();
        $this->actingAs($staff)->post(route('payroll.crew.pay'), ['week' => '2026-12-14'])->assertForbidden();
        $this->actingAs($staff)->get(route('payroll.crew.export.excel', ['week' => '2026-12-14']))->assertForbidden();
        $this->actingAs($staff)->get(route('payroll.crew.export.pdf', ['week' => '2026-12-14']))->assertForbidden();

        // Default level <= 3 users without custom permissions can access Gaji Crew
        foreach ([$owner, $hrd, $it] as $user) {
            $this->actingAs($user)
                ->get(route('payroll.crew.index', ['week' => '2026-12-16']))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('payroll/crew')
                    ->where('period.week_start', '2026-12-14')
                    ->where('period.week_end', '2026-12-19')
                    ->where('period.status', 'unpaid'));
        }

        // Custom-permission user with view-only cannot pay or export
        $viewOnlyHrd = $this->userWithRole(Role::HRD);
        $viewOnlyHrd->forceFill(['has_custom_permissions' => true])->save();
        $viewOnlyHrd->syncPermissions(['payroll.crew.view']);

        $this->actingAs($viewOnlyHrd)->get(route('payroll.crew.index'))->assertOk();
        $this->actingAs($viewOnlyHrd)->post(route('payroll.crew.pay'), ['week' => '2026-12-14'])->assertForbidden();
        $this->actingAs($viewOnlyHrd)->get(route('payroll.crew.export.excel', ['week' => '2026-12-14']))->assertForbidden();
        $this->actingAs($viewOnlyHrd)->get(route('payroll.crew.export.pdf', ['week' => '2026-12-14']))->assertForbidden();
    }

    public function test_weekly_crew_payroll_calculates_monday_to_saturday_work_days_only(): void
    {
        $it = $this->userWithRole(Role::IT);
        $branch = Branch::factory()->create(['name' => 'Pelita Abadi']);

        $crew = Employee::factory()->create([
            'branch_id' => $branch->id,
            'employment_type' => EmploymentType::Crew,
            'basic_salary' => 120000,
        ]);

        // Permanent employee should never be included in Crew payroll
        $permanent = Employee::factory()->create([
            'branch_id' => $branch->id,
            'employment_type' => EmploymentType::Permanent,
            'basic_salary' => 5000000,
        ]);

        // Mon-Sat: 3 paid (Present, Late, WFH), 3 unpaid (Leave, Sick, Absent)
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-14', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-15', 'status' => AttendanceStatus::Late]);
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-16', 'status' => AttendanceStatus::Wfh]);
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-17', 'status' => AttendanceStatus::Leave]);
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-18', 'status' => AttendanceStatus::Sick]);
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-19', 'status' => AttendanceStatus::Absent]);
        // Sunday outside Monday-Saturday window should not count
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-20', 'status' => AttendanceStatus::Present]);

        Attendance::factory()->create(['employee_id' => $permanent->id, 'work_date' => '2026-12-14', 'status' => AttendanceStatus::Present]);

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-15']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('payroll/crew')
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $crew->id)
                ->where('items.data.0.work_days', 3)
                ->where('items.data.0.present_days', 1)
                ->where('items.data.0.late_days', 1)
                ->where('items.data.0.wfh_days', 1)
                ->where('items.data.0.leave_days', 1)
                ->where('items.data.0.sick_days', 1)
                ->where('items.data.0.absent_days', 1)
                ->where('items.data.0.daily_rate', 120000)
                ->where('items.data.0.gross_pay', 360000)
                ->where('summary.crew_total', 1)
                ->where('summary.work_days_total', 3)
                ->where('summary.gross_pay_total', 360000));
    }

    public function test_mark_paid_reopen_exports_and_live_slip_pdf(): void
    {
        $it = $this->userWithRole(Role::IT);
        $crew = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'basic_salary' => 100000,
        ]);

        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-14', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $crew->id, 'work_date' => '2026-12-15', 'status' => AttendanceStatus::Present]);

        // Live slip PDF works even while period is Belum Dibayar
        $this->actingAs($it)
            ->get(route('payroll.crew.slip', ['employee' => $crew, 'week' => '2026-12-14']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        // Mark Paid directly in 1 click from live week
        $this->actingAs($it)
            ->post(route('payroll.crew.pay'), ['week' => '2026-12-14'])
            ->assertRedirect();

        $payroll = CrewPayroll::query()->firstOrFail();
        $item = CrewPayrollItem::query()->where('crew_payroll_id', $payroll->id)->firstOrFail();

        $this->assertSame(CrewPayroll::STATUS_PAID, $payroll->status);
        $this->assertSame(2, $item->work_days);
        $this->assertSame('200000.00', $item->gross_pay);

        // Increasing employee rate afterwards does not change paid snapshot
        $crew->update(['basic_salary' => 150000]);
        $this->assertSame('200000.00', $item->fresh()?->gross_pay);

        // Exports & slip PDF preview inline in browser without forced download
        $this->actingAs($it)
            ->get(route('payroll.crew.export.excel', ['week' => '2026-12-14', 'preview' => 1]))
            ->assertOk()
            ->assertSee('Download Excel (.xlsx)', false)
            ->assertSee($crew->employee_number);

        $this->actingAs($it)
            ->get(route('payroll.crew.export.excel', ['week' => '2026-12-14']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $pdfResponse = $this->actingAs($it)
            ->get(route('payroll.crew.export.pdf', ['week' => '2026-12-14']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('inline;', (string) $pdfResponse->headers->get('Content-Disposition'));

        $slipResponse = $this->actingAs($it)
            ->get(route('payroll.crew.slip', ['employee' => $crew, 'week' => '2026-12-14']))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('inline;', (string) $slipResponse->headers->get('Content-Disposition'));

        // Cancel payment reopens period back to live Belum Dibayar and reflects updated rate
        $this->actingAs($it)
            ->delete(route('payroll.crew.destroy', $payroll))
            ->assertRedirect();

        $this->assertDatabaseMissing('crew_payrolls', ['id' => $payroll->id]);
        $this->assertDatabaseCount('crew_payroll_items', 0);

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('period.id', null)
                ->where('period.status', 'unpaid')
                ->where('items.data.0.gross_pay', 300000));
    }

    public function test_it_can_save_crew_daily_rate_and_hrd_edit_preserves_it(): void
    {
        $it = $this->userWithRole(Role::IT);
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);

        $payload = [
            'name' => 'Crew Harian',
            'email' => 'crew.harian@pelitatex.co.id',
            'phone' => '081234567890',
            'gender' => Gender::Male->value,
            'marital_status' => MaritalStatus::Single->value,
            'address' => 'Jl. Sudirman',
            'branch_id' => $branch->id,
            'department_id' => $department->id,
            'position_id' => $position->id,
            'employment_type' => EmploymentType::Crew->value,
            'status' => 'active',
            'join_date' => '2026-12-01',
            'basic_salary' => 125000,
        ];

        $this->actingAs($it)
            ->post(route('employees.store'), $payload)
            ->assertRedirect(route('employees.index'));

        $crew = Employee::query()->where('name', 'Crew Harian')->firstOrFail();
        $this->assertSame('125000.00', $crew->basic_salary);

        unset($payload['basic_salary']);

        $this->actingAs($hrd)
            ->put(route('employees.update', $crew), array_merge($payload, [
                'name' => 'Crew Harian Updated',
            ]))
            ->assertRedirect(route('employees.index'));

        $crew->refresh();
        $this->assertSame('Crew Harian Updated', $crew->name);
        $this->assertSame('125000.00', $crew->basic_salary);
    }

    public function test_it_can_update_single_and_bulk_crew_daily_rates_from_payroll_page(): void
    {
        $it = $this->userWithRole(Role::IT);
        $hrd = $this->userWithRole(Role::HRD);

        $crewA = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'basic_salary' => 0,
        ]);
        $crewB = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'basic_salary' => 0,
        ]);
        $permanent = Employee::factory()->create([
            'employment_type' => EmploymentType::Permanent,
            'basic_salary' => 5000000,
        ]);

        Attendance::factory()->create(['employee_id' => $crewA->id, 'work_date' => '2026-12-14', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $crewA->id, 'work_date' => '2026-12-15', 'status' => AttendanceStatus::Present]);
        Attendance::factory()->create(['employee_id' => $crewB->id, 'work_date' => '2026-12-14', 'status' => AttendanceStatus::Present]);

        // User with custom permissions lacking payroll.crew.rates cannot update rates
        $restrictedHrd = $this->userWithRole(Role::HRD);
        $restrictedHrd->forceFill(['has_custom_permissions' => true])->save();
        $restrictedHrd->syncPermissions(['payroll.crew.view']);

        $this->actingAs($restrictedHrd)
            ->patch(route('payroll.crew.rates.update', $crewA), ['daily_rate' => 100000, 'week' => '2026-12-14'])
            ->assertForbidden();

        // Single rate update cannot target non-Crew employee
        $this->actingAs($it)
            ->patch(route('payroll.crew.rates.update', $permanent), ['daily_rate' => 100000])
            ->assertForbidden();

        // Single rate update immediately reflects in live Belum Dibayar calculation
        $this->actingAs($it)
            ->patch(route('payroll.crew.rates.update', $crewA), [
                'daily_rate' => 110000,
                'week' => '2026-12-14',
            ])
            ->assertRedirect();

        $this->assertSame('110000.00', $crewA->fresh()?->basic_salary);

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('items.data', fn ($rows) => collect($rows)->firstWhere('employee_id', $crewA->id)['gross_pay'] == 220000));

        // Bulk update sets rates for multiple Crew
        $this->actingAs($it)
            ->post(route('payroll.crew.rates.bulk'), [
                'week' => '2026-12-14',
                'rates' => [
                    ['employee_id' => $crewA->id, 'daily_rate' => 120000],
                    ['employee_id' => $crewB->id, 'daily_rate' => 95000],
                ],
            ])
            ->assertRedirect();

        $this->assertSame('120000.00', $crewA->fresh()?->basic_salary);
        $this->assertSame('95000.00', $crewB->fresh()?->basic_salary);

        // Paid payroll snapshot stays protected from subsequent bulk rate update
        $this->actingAs($it)->post(route('payroll.crew.pay'), ['week' => '2026-12-14'])->assertRedirect();
        $itemB = CrewPayrollItem::query()->where('employee_id', $crewB->id)->firstOrFail();

        $this->actingAs($it)
            ->post(route('payroll.crew.rates.bulk'), [
                'week' => '2026-12-14',
                'rates' => [
                    ['employee_id' => $crewB->id, 'daily_rate' => 130000],
                ],
            ])
            ->assertRedirect();

        $this->assertSame('130000.00', $crewB->fresh()?->basic_salary);
        $this->assertSame('95000.00', $itemB->fresh()?->gross_pay);
    }

    public function test_it_filters_crew_payroll_by_rate_status_in_unpaid_and_paid(): void
    {
        $it = $this->userWithRole(Role::IT);
        $missing = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'name' => 'Crew Tanpa Upah',
            'basic_salary' => 0,
        ]);
        $filled = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'name' => 'Crew Berupah',
            'basic_salary' => 120000,
        ]);

        // Unpaid live filter: missing & filled
        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14', 'rate_status' => 'missing']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.rate_status', 'missing')
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $missing->id));

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14', 'rate_status' => 'filled']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.rate_status', 'filled')
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $filled->id));

        // Paid snapshot filter: missing & filled
        $this->actingAs($it)->post(route('payroll.crew.pay'), ['week' => '2026-12-14'])->assertRedirect();

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14', 'rate_status' => 'missing']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $missing->id));
    }

    public function test_it_supports_per_employee_partial_payment_and_cancellation(): void
    {
        $it = $this->userWithRole(Role::IT);

        $budi = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'name' => 'Pa Budi',
            'basic_salary' => 100000,
        ]);
        $asep = Employee::factory()->create([
            'employment_type' => EmploymentType::Crew,
            'name' => 'Pa Asep',
            'basic_salary' => 100000,
        ]);

        // Budi attended 5 days, Asep attended Mon-Fri (5 days) and was Sick on Saturday payday
        foreach (['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'] as $date) {
            Attendance::factory()->create(['employee_id' => $budi->id, 'work_date' => $date, 'status' => AttendanceStatus::Present]);
            Attendance::factory()->create(['employee_id' => $asep->id, 'work_date' => $date, 'status' => AttendanceStatus::Present]);
        }
        Attendance::factory()->create(['employee_id' => $asep->id, 'work_date' => '2026-12-19', 'status' => AttendanceStatus::Sick]);

        // Saturday payday: pay only Budi (Asep unchecked)
        $this->actingAs($it)
            ->post(route('payroll.crew.pay'), [
                'week' => '2026-12-14',
                'employee_ids' => [$budi->id],
            ])
            ->assertRedirect();

        $payroll = CrewPayroll::query()->firstOrFail();
        $this->assertSame(CrewPayroll::STATUS_PARTIAL, $payroll->status);
        $this->assertDatabaseHas('crew_payroll_items', [
            'crew_payroll_id' => $payroll->id,
            'employee_id' => $budi->id,
            'paid_by' => $it->id,
        ]);
        $this->assertDatabaseMissing('crew_payroll_items', [
            'crew_payroll_id' => $payroll->id,
            'employee_id' => $asep->id,
        ]);

        // Page reflects partial status, 1 paid & 1 unpaid (Asep)
        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('period.status', 'partial')
                ->where('period.paid_count', 1)
                ->where('period.unpaid_count', 1)
                ->has('unpaidEmployees', 1)
                ->where('unpaidEmployees.0.employee_id', $asep->id));

        // Payment status filter works accurately
        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14', 'payment_status' => 'unpaid']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $asep->id)
                ->where('items.data.0.is_paid', false));

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14', 'payment_status' => 'paid']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('items.data', 1)
                ->where('items.data.0.employee_id', $budi->id)
                ->where('items.data.0.is_paid', true));

        // Updating Asep's rate updates Asep live while Budi's snapshot stays locked
        $this->actingAs($it)
            ->patch(route('payroll.crew.rates.update', $asep), ['daily_rate' => 120000, 'week' => '2026-12-14'])
            ->assertRedirect();
        $this->actingAs($it)
            ->patch(route('payroll.crew.rates.update', $budi), ['daily_rate' => 150000, 'week' => '2026-12-14'])
            ->assertRedirect();

        $this->actingAs($it)
            ->get(route('payroll.crew.index', ['week' => '2026-12-14']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('items.data', fn ($rows): bool => collect($rows)->firstWhere('employee_id', $asep->id)['gross_pay'] == 600000
                    && collect($rows)->firstWhere('employee_id', $budi->id)['gross_pay'] == 500000));

        // Pay Asep later on Monday -> period becomes paid (Dibayar Lunas)
        $this->actingAs($it)
            ->post(route('payroll.crew.pay'), [
                'week' => '2026-12-14',
                'employee_ids' => [$asep->id],
            ])
            ->assertRedirect();

        $this->assertSame(CrewPayroll::STATUS_PAID, $payroll->fresh()?->status);

        // Cancel only Budi -> Asep remains paid and period becomes partial again
        $this->actingAs($it)
            ->delete(route('payroll.crew.employees.cancel', ['employee' => $budi, 'week' => '2026-12-14']))
            ->assertRedirect();

        $this->assertSame(CrewPayroll::STATUS_PARTIAL, $payroll->fresh()?->status);
        $this->assertDatabaseMissing('crew_payroll_items', ['employee_id' => $budi->id]);
        $this->assertDatabaseHas('crew_payroll_items', ['employee_id' => $asep->id]);
    }
}
