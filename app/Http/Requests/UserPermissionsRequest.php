<?php

namespace App\Http\Requests;

use App\Enums\PagePermission;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UserPermissionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isExactLevel(3) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'permissions' => ['present', 'array'],
            'permissions.*' => ['required', 'string', Rule::in(PagePermission::values())],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'permissions' => 'hak akses halaman',
        ];
    }
}
