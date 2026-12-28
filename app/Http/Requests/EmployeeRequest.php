<?php

namespace App\Http\Requests;

use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use App\Enums\PagePermission;
use App\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EmployeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $permission = $this->route('employee') instanceof Employee
            ? PagePermission::EmployeesEdit
            : PagePermission::EmployeesCreate;

        return $this->user()?->canAccessPage($permission) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        /** @var Employee|null $employee */
        $employee = $this->route('employee');

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('employees', 'email')->ignore($employee)],
            'phone' => ['nullable', 'string', 'max:30'],
            'gender' => ['required', Rule::enum(Gender::class)],
            'marital_status' => ['required', Rule::enum(MaritalStatus::class)],
            'address' => ['nullable', 'string'],
            'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')],
            'department_id' => [
                'required',
                'integer',
                Rule::exists('departments', 'id')
                    ->where('branch_id', $this->input('branch_id')),
            ],
            'position_id' => [
                'required',
                'integer',
                Rule::exists('positions', 'id')
                    ->where('department_id', $this->input('department_id')),
            ],
            'employment_type' => ['required', Rule::enum(EmploymentType::class)],
            'status' => ['required', Rule::enum(EmployeeStatus::class)],
            'join_date' => ['required', 'date'],
            'basic_salary' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama',
            'email' => 'email',
            'phone' => 'telepon',
            'gender' => 'jenis kelamin',
            'marital_status' => 'status pernikahan',
            'address' => 'alamat',
            'branch_id' => 'toko',
            'department_id' => 'divisi',
            'position_id' => 'jabatan',
            'employment_type' => 'tipe kepegawaian',
            'status' => 'status',
            'join_date' => 'tanggal bergabung',
            'basic_salary' => 'upah harian',
            'photo' => 'foto',
        ];
    }
}
