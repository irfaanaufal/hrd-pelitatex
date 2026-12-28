<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use App\Http\Requests\EmployeeRequest;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Services\Zkteco\ZkAdmsUserSyncService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class EmployeeController extends Controller
{
    public function __construct(
        private readonly ZkAdmsUserSyncService $zkSync,
    ) {}
    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'branch_id', 'department_id', 'status', 'employment_type']);

        $employees = Employee::query()
            ->with([
                'branch:id,name',
                'department:id,name,code',
                'position:id,name',
            ])
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('employee_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query->where('branch_id', $branchId))
            ->when($filters['department_id'] ?? null, fn ($query, $departmentId) => $query->where('department_id', $departmentId))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['employment_type'] ?? null, fn ($query, $type) => $query->where('employment_type', $type))
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('employees/index', [
            'employees' => $employees,
            'filters' => $filters,
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'departments' => Department::query()
                ->with('branch:id,name')
                ->orderBy('name')
                ->get(['id', 'branch_id', 'name', 'code']),
            'statuses' => $this->enumOptions(EmployeeStatus::cases()),
            'employmentTypes' => $this->enumOptions(EmploymentType::cases()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('employees/create', [
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'departments' => $this->departmentOptions(),
            'genders' => $this->enumOptions(Gender::cases()),
            'maritalStatuses' => $this->enumOptions(MaritalStatus::cases()),
            'employmentTypes' => $this->enumOptions(EmploymentType::cases()),
            'statuses' => $this->enumOptions(EmployeeStatus::cases()),
            'nextEmployeeSequence' => Employee::nextSequence(),
        ]);
    }

    public function store(EmployeeRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['employee_number'] = Employee::nextEmployeeNumber($data['join_date']);
        $data['basic_salary'] = $request->user()?->isExactLevel(3)
            ? (float) ($data['basic_salary'] ?? 0)
            : 0;

        if ($request->hasFile('photo')) {
            $data['photo_path'] = $request->file('photo')->store('employees', 'public');
        }

        unset($data['photo']);

        $employee = Employee::query()->create($data);

        if ($employee->status === EmployeeStatus::Active && config('zkteco.sync_on_create', true)) {
            $this->zkSync->queueUpsertUser($employee);
        }

        $this->toast('success', 'Data karyawan berhasil ditambahkan.');

        return to_route('employees.index');
    }

    public function show(Employee $employee): Response
    {
        Gate::authorize('view', $employee);

        $monthStart = now()->startOfMonth()->toDateString();
        $monthEnd = now()->endOfMonth()->toDateString();

        $employee->load([
            'user:id,name,email',
            'branch:id,name,check_in_time,check_out_time',
            'department:id,name,code',
            'department.manager:id,name',
            'position:id,name,level',
            'attendances' => fn ($query) => $query
                ->where('status', '!=', AttendanceStatus::Holiday)
                ->latest('work_date')
                ->limit(6),
        ]);

        $absenceHistory = $employee->attendances()
            ->whereIn('status', [
                AttendanceStatus::Leave,
                AttendanceStatus::Sick,
                AttendanceStatus::Absent,
            ])
            ->latest('work_date')
            ->limit(6)
            ->get();

        $monthlyAttendances = $employee->attendances()
            ->whereBetween('work_date', [$monthStart, $monthEnd]);

        $leaveThisMonth = (clone $monthlyAttendances)
            ->where('status', AttendanceStatus::Leave)
            ->count();
        $sickThisMonth = (clone $monthlyAttendances)
            ->where('status', AttendanceStatus::Sick)
            ->count();

        $summary = [
            'present_this_month' => (clone $monthlyAttendances)
                ->whereIn('status', [AttendanceStatus::Present, AttendanceStatus::Late])
                ->count(),
            'late_this_month' => (clone $monthlyAttendances)
                ->where('status', AttendanceStatus::Late)
                ->count(),
            'absent_this_month' => (clone $monthlyAttendances)
                ->where('status', AttendanceStatus::Absent)
                ->count(),
            'leave_this_month' => $leaveThisMonth,
            'sick_this_month' => $sickThisMonth,
            'leave_and_sick_this_month' => $leaveThisMonth + $sickThisMonth,
        ];

        return Inertia::render('employees/show', [
            'employee' => $employee,
            'summary' => $summary,
            'absenceHistory' => $absenceHistory,
        ]);
    }

    public function edit(Employee $employee): Response
    {
        return Inertia::render('employees/edit', [
            'employee' => $employee->load(['branch:id,name', 'department:id,name', 'position:id,name,department_id']),
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'departments' => $this->departmentOptions(),
            'genders' => $this->enumOptions(Gender::cases()),
            'maritalStatuses' => $this->enumOptions(MaritalStatus::cases()),
            'employmentTypes' => $this->enumOptions(EmploymentType::cases()),
            'statuses' => $this->enumOptions(EmployeeStatus::cases()),
        ]);
    }

    public function update(EmployeeRequest $request, Employee $employee): RedirectResponse
    {
        $data = $request->validated();
        $oldName = $employee->name;
        $oldBranchId = $employee->branch_id;
        $oldStatus = $employee->status;

        if ($request->hasFile('photo')) {
            $path = $request->file('photo')->store('employees', 'public');

            if ($employee->photo_path !== null) {
                Storage::disk('public')->delete($employee->photo_path);
            }

            $data['photo_path'] = $path;
        }

        unset($data['photo']);

        if (! $request->user()?->isExactLevel(3)) {
            unset($data['basic_salary']);
        } elseif (array_key_exists('basic_salary', $data)) {
            $data['basic_salary'] = (float) ($data['basic_salary'] ?? 0);
        }

        $employee->update($data);

        if ($employee->status === EmployeeStatus::Active) {
            if (
                config('zkteco.sync_on_update', true)
                && (
                    $oldStatus !== EmployeeStatus::Active
                    || $oldName !== $employee->name
                    || $oldBranchId !== $employee->branch_id
                )
            ) {
                $this->zkSync->queueUpsertUser($employee);
            }
        } elseif ($oldStatus === EmployeeStatus::Active && config('zkteco.sync_on_deactivate', true)) {
            $this->zkSync->queueDeleteUser($employee);
        }

        $this->toast('success', 'Data karyawan berhasil diperbarui.');

        return to_route('employees.index');
    }

    public function toggleStatus(Employee $employee): RedirectResponse
    {
        $isActive = $employee->status === EmployeeStatus::Active;

        $employee->update([
            'status' => $isActive ? EmployeeStatus::Inactive : EmployeeStatus::Active,
        ]);

        if ($isActive && config('zkteco.sync_on_deactivate', true)) {
            $this->zkSync->queueDeleteUser($employee);
        } elseif (! $isActive && config('zkteco.sync_on_create', true)) {
            $this->zkSync->queueUpsertUser($employee);
        }

        $this->toast(
            'success',
            $isActive
                ? 'Karyawan berhasil dinonaktifkan.'
                : 'Karyawan berhasil diaktifkan.',
        );

        return back();
    }

    public function destroy(Employee $employee): RedirectResponse
    {
        if ($employee->photo_path !== null) {
            Storage::disk('public')->delete($employee->photo_path);
        }

        $employee->delete();

        $this->toast('success', 'Data karyawan berhasil dihapus.');

        return to_route('employees.index');
    }

    /**
     * @return Collection<int, Department>
     */
    private function departmentOptions(): Collection
    {
        return Department::query()
            ->with(['positions:id,department_id,name,level'])
            ->orderBy('name')
            ->get(['id', 'branch_id', 'name', 'code']);
    }
}
