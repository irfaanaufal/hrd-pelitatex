<?php

namespace App\Http\Requests;

use App\Enums\PagePermission;
use App\Models\Branch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BranchRequest extends FormRequest
{
    public function authorize(): bool
    {
        $permission = $this->route('branch') instanceof Branch
            ? PagePermission::BranchesEdit
            : PagePermission::BranchesCreate;

        return $this->user()?->canAccessPage($permission) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $branch = $this->route('branch');
        $ignoreId = $branch instanceof Branch ? $branch->id : null;

        return [
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('branches', 'name')->ignore($ignoreId),
            ],
            'address' => ['nullable', 'string', 'max:255'],
            'check_in_time' => ['required', 'date_format:H:i'],
            'check_out_time' => ['required', 'date_format:H:i', 'after:check_in_time'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama toko',
            'address' => 'alamat',
            'check_in_time' => 'jam masuk',
            'check_out_time' => 'jam pulang',
        ];
    }
}
