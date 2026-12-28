<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EmployeeManagementTest extends TestCase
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

    /**
     * @return array<string, mixed>
     */
    private function employeePayload(Branch $branch, Department $department, Position $position, array $overrides = []): array
    {
        return array_merge([
            'name' => 'Budi Santoso',
            'email' => 'budi.santoso@pelitatex.co.id',
            'phone' => '081234567891',
            'gender' => Gender::Male->value,
            'marital_status' => MaritalStatus::Single->value,
            'address' => 'Jl. Merdeka No. 1',
            'branch_id' => $branch->id,
            'department_id' => $department->id,
            'position_id' => $position->id,
            'employment_type' => EmploymentType::Permanent->value,
            'status' => EmployeeStatus::Active->value,
            'join_date' => '2024-01-02',
        ], $overrides);
    }

    public function test_hrd_can_view_employees_index(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $older = Employee::factory()->create(['name' => 'Andi Pertama']);
        $newer = Employee::factory()->create(['name' => 'Zaki Terbaru']);

        $this->actingAs($hrd)
            ->get(route('employees.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('employees/index')
                ->has('employees.data', 2)
                ->where('employees.data.0.id', $newer->id)
                ->where('employees.data.1.id', $older->id)
                ->has('employees.data.0.branch')
                ->has('employees.data.0.department')
                ->has('employees.data.0.position')
                ->has('branches')
                ->has('departments')
                ->has('statuses'));
    }

    public function test_hrd_can_view_create_form_with_base_fields(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        Department::factory()->create(['branch_id' => $branch->id]);

        $this->actingAs($hrd)
            ->get(route('employees.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('employees/create')
                ->has('branches', 1)
                ->has('departments', 1)
                ->has('genders', 2)
                ->has('maritalStatuses', 2)
                ->has('employmentTypes', 3)
                ->has('statuses', 3)
                ->where('nextEmployeeSequence', 1));

        Employee::factory()->create(['employee_number' => 'P2612005']);

        $this->actingAs($hrd)
            ->get(route('employees.create'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('employees/create')
                ->where('nextEmployeeSequence', 6));
    }

    public function test_hrd_can_create_employee_with_generated_number(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);

        $this->actingAs($hrd)
            ->post(route('employees.store'), $this->employeePayload($branch, $department, $position, [
                'employee_number' => 'P9999999',
                'employment_type' => EmploymentType::Probation->value,
                'status' => EmployeeStatus::Inactive->value,
            ]))
            ->assertRedirect(route('employees.index'));

        $employee = Employee::query()->firstOrFail();

        $this->assertSame('Budi Santoso', $employee->name);
        $this->assertSame('budi.santoso@pelitatex.co.id', $employee->email);
        $this->assertSame('P2401001', $employee->employee_number);
        $this->assertNull($employee->user_id);
        $this->assertSame($branch->id, $employee->branch_id);
        $this->assertSame($department->id, $employee->department_id);
        $this->assertSame(MaritalStatus::Single, $employee->marital_status);
        $this->assertSame(EmploymentType::Probation, $employee->employment_type);
        $this->assertSame(EmployeeStatus::Inactive, $employee->status);
        $this->assertSame('0.00', $employee->basic_salary);
    }

    public function test_hrd_can_create_employee_with_photo(): void
    {
        Storage::fake('public');

        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);
        $photo = UploadedFile::fake()->create('avatar.jpg', 100, 'image/jpeg');

        $this->actingAs($hrd)
            ->post(route('employees.store'), $this->employeePayload($branch, $department, $position, [
                'photo' => $photo,
            ]))
            ->assertRedirect(route('employees.index'));

        $employee = Employee::query()->firstOrFail();

        $this->assertNotNull($employee->photo_path);
        $this->assertStringStartsWith('employees/', $employee->photo_path);
        $this->assertStringStartsWith('/storage/employees/', (string) $employee->photo_url);
        Storage::disk('public')->assertExists($employee->photo_path);
    }

    public function test_hrd_can_replace_employee_photo(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('employees/old.jpg', 'old-photo');

        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create(['photo_path' => 'employees/old.jpg']);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);
        $photo = UploadedFile::fake()->create('new.jpg', 100, 'image/jpeg');

        $this->actingAs($hrd)
            ->post(
                route('employees.update', $employee),
                $this->employeePayload($branch, $department, $position, [
                    '_method' => 'put',
                    'photo' => $photo,
                ]),
            )
            ->assertRedirect(route('employees.index'));

        $employee->refresh();

        $this->assertNotSame('employees/old.jpg', $employee->photo_path);
        Storage::disk('public')->assertMissing('employees/old.jpg');
        Storage::disk('public')->assertExists($employee->photo_path);
    }

    public function test_hrd_update_without_photo_keeps_existing_photo(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('employees/existing.jpg', 'existing-photo');

        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create(['photo_path' => 'employees/existing.jpg']);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);

        $this->actingAs($hrd)
            ->put(
                route('employees.update', $employee),
                $this->employeePayload($branch, $department, $position),
            )
            ->assertRedirect(route('employees.index'));

        $employee->refresh();

        $this->assertSame('employees/existing.jpg', $employee->photo_path);
        Storage::disk('public')->assertExists('employees/existing.jpg');
    }

    public function test_employee_create_requires_base_fields(): void
    {
        $hrd = $this->userWithRole(Role::HRD);

        $this->actingAs($hrd)
            ->post(route('employees.store'), [])
            ->assertSessionHasErrors([
                'name',
                'gender',
                'marital_status',
                'branch_id',
                'department_id',
                'position_id',
                'employment_type',
                'status',
                'join_date',
            ]);

        $this->assertDatabaseCount('employees', 0);
    }

    public function test_department_must_belong_to_selected_branch(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $otherDepartment = Department::factory()->create();
        $position = Position::factory()->create(['department_id' => $otherDepartment->id]);

        $this->actingAs($hrd)
            ->post(route('employees.store'), $this->employeePayload($branch, $otherDepartment, $position))
            ->assertSessionHasErrors('department_id');

        $this->assertDatabaseCount('employees', 0);
    }

    public function test_position_must_belong_to_selected_department(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $otherPosition = Position::factory()->create();

        $this->actingAs($hrd)
            ->post(route('employees.store'), $this->employeePayload($branch, $department, $otherPosition))
            ->assertSessionHasErrors('position_id');

        $this->assertDatabaseCount('employees', 0);
    }

    public function test_hrd_can_update_employee(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();
        $otherEmployee = Employee::factory()->create(['email' => 'terpakai@pelitatex.co.id']);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);

        $originalNumber = $employee->employee_number;
        $originalSalary = $employee->basic_salary;

        $this->actingAs($hrd)
            ->put(
                route('employees.update', $employee),
                $this->employeePayload($branch, $department, $position, [
                    'email' => $otherEmployee->email,
                ]),
            )
            ->assertSessionHasErrors('email');

        $this->actingAs($hrd)
            ->put(
                route('employees.update', $employee),
                $this->employeePayload($branch, $department, $position, [
                    'name' => 'Nama Diperbarui',
                    'email' => 'diperbarui@pelitatex.co.id',
                    'marital_status' => MaritalStatus::Married->value,
                    'employment_type' => EmploymentType::Probation->value,
                    'status' => EmployeeStatus::Resigned->value,
                ]),
            )
            ->assertRedirect(route('employees.index'));

        $employee->refresh();

        $this->assertSame('Nama Diperbarui', $employee->name);
        $this->assertSame('diperbarui@pelitatex.co.id', $employee->email);
        $this->assertSame($originalNumber, $employee->employee_number);
        $this->assertSame($branch->id, $employee->branch_id);
        $this->assertSame($department->id, $employee->department_id);
        $this->assertSame(MaritalStatus::Married, $employee->marital_status);
        $this->assertSame(EmploymentType::Probation, $employee->employment_type);
        $this->assertSame(EmployeeStatus::Resigned, $employee->status);
        $this->assertSame($originalSalary, $employee->basic_salary);
    }

    public function test_hrd_can_delete_employee(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();

        $this->actingAs($hrd)
            ->delete(route('employees.destroy', $employee))
            ->assertRedirect(route('employees.index'));

        $this->assertDatabaseMissing('employees', ['id' => $employee->id]);
    }

    public function test_hrd_can_toggle_employee_status(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create(['status' => EmployeeStatus::Active]);

        $this->actingAs($hrd)
            ->post(route('employees.toggle-status', $employee))
            ->assertRedirect();

        $this->assertSame(EmployeeStatus::Inactive, $employee->fresh()->status);

        $this->actingAs($hrd)
            ->post(route('employees.toggle-status', $employee))
            ->assertRedirect();

        $this->assertSame(EmployeeStatus::Active, $employee->fresh()->status);
    }

    public function test_staff_cannot_access_employee_management(): void
    {
        $staff = User::factory()->create();
        $employee = Employee::factory()->create();

        $this->actingAs($staff)->get(route('employees.index'))->assertForbidden();
        $this->actingAs($staff)->get(route('employees.create'))->assertForbidden();
        $this->actingAs($staff)
            ->post(route('employees.store'), ['name' => 'Test'])
            ->assertForbidden();
        $this->actingAs($staff)
            ->post(route('employees.toggle-status', $employee))
            ->assertForbidden();
    }

    public function test_staff_can_only_view_own_employee_profile(): void
    {
        $staff = User::factory()->create();
        $ownEmployee = Employee::factory()->create(['user_id' => $staff->id]);
        $otherEmployee = Employee::factory()->create();

        $this->actingAs($staff)
            ->get(route('employees.show', $ownEmployee))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('employees/show'));

        $this->actingAs($staff)
            ->get(route('employees.show', $otherEmployee))
            ->assertForbidden();
    }

    public function test_hrd_can_view_any_employee_profile(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $employee = Employee::factory()->create();

        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->subDays(2)->toDateString(),
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->subDay()->toDateString(),
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->toDateString(),
            'status' => AttendanceStatus::Present,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->addDay()->toDateString(),
            'status' => AttendanceStatus::Late,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->addDays(2)->toDateString(),
            'status' => AttendanceStatus::Absent,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->addDays(3)->toDateString(),
            'status' => AttendanceStatus::Leave,
            'notes' => 'Urusan keluarga',
        ]);
        $sickAttendance = Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->addDays(4)->toDateString(),
            'status' => AttendanceStatus::Sick,
            'notes' => 'Demam',
            'attachment_path' => 'attendance-attachments/surat-sakit.jpg',
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => now()->startOfMonth()->addDays(5)->toDateString(),
            'status' => AttendanceStatus::Holiday,
            'notes' => 'Libur mingguan',
        ]);

        $expectedAttachmentUrl = route('attendances.attachment', [
            'attendance' => $sickAttendance->id,
            'filename' => 'surat-sakit.jpg',
        ]);

        $this->actingAs($hrd)
            ->get(route('employees.show', $employee))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('employees/show')
                ->where('summary.present_this_month', 2)
                ->where('summary.late_this_month', 1)
                ->where('summary.absent_this_month', 1)
                ->where('summary.leave_this_month', 1)
                ->where('summary.sick_this_month', 1)
                ->where('summary.leave_and_sick_this_month', 2)
                ->has('absenceHistory', 3)
                ->has('employee.attendances', 6)
                ->where('absenceHistory.0.attachment_url', $expectedAttachmentUrl)
                ->where('employee.attendances.0.attachment_url', $expectedAttachmentUrl));
    }

    public function test_hrd_can_filter_employees_by_branch_department_and_employment_type(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branchA = Branch::factory()->create(['name' => 'Toko A']);
        $branchB = Branch::factory()->create(['name' => 'Toko B']);
        $deptA = Department::factory()->create(['branch_id' => $branchA->id]);
        $deptB = Department::factory()->create(['branch_id' => $branchB->id]);

        $target = Employee::factory()->create([
            'name' => 'Target Karyawan',
            'branch_id' => $branchA->id,
            'department_id' => $deptA->id,
            'employment_type' => EmploymentType::Probation,
        ]);
        Employee::factory()->create([
            'name' => 'Lainnya',
            'branch_id' => $branchB->id,
            'department_id' => $deptB->id,
            'employment_type' => EmploymentType::Permanent,
        ]);

        $this->actingAs($hrd)
            ->get(route('employees.index', [
                'branch_id' => $branchA->id,
                'department_id' => $deptA->id,
                'employment_type' => EmploymentType::Probation->value,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('employees.data', 1)
                ->where('employees.data.0.id', $target->id));
    }

    public function test_hrd_can_create_and_filter_crew_employment_type(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create(['department_id' => $department->id]);

        $this->actingAs($hrd)
            ->post(route('employees.store'), $this->employeePayload($branch, $department, $position, [
                'name' => 'Crew Pelita',
                'employment_type' => EmploymentType::Crew->value,
            ]))
            ->assertRedirect(route('employees.index'));

        $crew = Employee::query()->where('name', 'Crew Pelita')->firstOrFail();

        $this->assertSame(EmploymentType::Crew, $crew->employment_type);

        $this->actingAs($hrd)
            ->get(route('employees.index', [
                'employment_type' => EmploymentType::Crew->value,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('employees.data', 1)
                ->where('employees.data.0.id', $crew->id));
    }
}
