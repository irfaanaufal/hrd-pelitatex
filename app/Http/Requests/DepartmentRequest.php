<?php

namespace App\Http\Requests;

use App\Enums\PagePermission;
use App\Models\Department;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $permission = $this->route('department') instanceof Department
            ? PagePermission::DepartmentsEdit
            : PagePermission::DepartmentsCreate;

        return $this->user()?->canAccessPage($permission) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $department = $this->route('department');
        $ignoreId = $department instanceof Department ? $department->id : null;

        return [
            'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')],
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('departments', 'name')
                    ->where('branch_id', $this->input('branch_id'))
                    ->ignore($ignoreId),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'branch_id' => 'toko',
            'name' => 'nama divisi',
        ];
    }
}
