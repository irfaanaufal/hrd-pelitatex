<?php

namespace App\Http\Requests;

use App\Concerns\AttendanceValidationRules;
use App\Enums\EmployeeStatus;
use App\Enums\PagePermission;
use App\Models\Employee;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkAttendanceRequest extends FormRequest
{
    use AttendanceValidationRules;

    public function authorize(): bool
    {
        return $this->user()?->canAccessPage(PagePermission::AttendancesDailyBulk) ?? false;
    }

    protected function prepareForValidation(): void
    {
        $this->prepareStatusForValidation();

        $targetType = (string) $this->input('target_type');

        if ($targetType !== 'branch') {
            $this->merge(['branch_id' => null]);
        }

        if ($targetType !== 'department') {
            $this->merge(['department_id' => null]);
        }

        if ($targetType !== 'employees') {
            $this->merge(['employee_ids' => null]);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $targetType = (string) $this->input('target_type');

        return [
            'target_type' => ['required', 'string', Rule::in(['all', 'branch', 'department', 'employees'])],
            'branch_id' => $targetType === 'branch'
                ? ['required', 'integer', Rule::exists('branches', 'id')]
                : ['nullable'],
            'department_id' => $targetType === 'department'
                ? ['required', 'integer', Rule::exists('departments', 'id')]
                : ['nullable'],
            'employee_ids' => $targetType === 'employees'
                ? ['required', 'array', 'min:1']
                : ['nullable'],
            'employee_ids.*' => ['integer', Rule::exists('employees', 'id')],
            ...$this->sharedAttendanceRules(),
        ];
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                if (! $this->validateAttendanceTimingAndRange($validator, true)) {
                    return;
                }

                $targetType = (string) $this->input('target_type');
                $hasEmployees = Employee::query()
                    ->where('status', EmployeeStatus::Active)
                    ->when($targetType === 'branch', fn ($query) => $query->where('branch_id', $this->input('branch_id')))
                    ->when($targetType === 'department', fn ($query) => $query->where('department_id', $this->input('department_id')))
                    ->when($targetType === 'employees', fn ($query) => $query->whereIn('id', (array) $this->input('employee_ids', [])))
                    ->exists();

                if (! $hasEmployees) {
                    $validator->errors()->add(
                        'target_type',
                        'Tidak ada karyawan aktif yang sesuai dengan target pilihan ini.',
                    );
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'target_type' => 'target karyawan',
            'branch_id' => 'toko',
            'department_id' => 'divisi',
            'employee_ids' => 'daftar karyawan',
            ...$this->sharedAttendanceAttributes(),
        ];
    }
}
