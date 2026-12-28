<?php

namespace App\Http\Requests;

use App\Enums\PagePermission;
use App\Models\Position;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $permission = $this->route('position') instanceof Position
            ? PagePermission::PositionsEdit
            : PagePermission::PositionsCreate;

        return $this->user()?->canAccessPage($permission) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $position = $this->route('position');
        $ignoreId = $position instanceof Position ? $position->id : null;

        return [
            'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')],
            'department_id' => [
                'required',
                'integer',
                Rule::exists('departments', 'id')
                    ->where('branch_id', $this->input('branch_id')),
            ],
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('positions', 'name')
                    ->where('department_id', $this->input('department_id'))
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
            'department_id' => 'divisi',
            'name' => 'nama jabatan',
        ];
    }
}
