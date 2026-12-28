<?php

namespace App\Http\Requests;

use App\Enums\PagePermission;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UserRequest extends FormRequest
{
    public function authorize(): bool
    {
        if (! ($this->user()?->isExactLevel(3) ?? false)) {
            return false;
        }

        $target = $this->route('user');

        if ($target instanceof User && ($target->level() ?? PHP_INT_MAX) < 3) {
            return false;
        }

        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $user = $this->route('user');
        $ignoreId = $user instanceof User ? $user->id : null;
        $roleRule = Rule::exists('roles', 'name');

        if ($user instanceof User) {
            $roleRule->where(
                fn (Builder $query): Builder => $query->where('level', '>=', 3),
            );
        }

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($ignoreId),
            ],
            'password' => [
                $user instanceof User ? 'nullable' : 'required',
                'string',
                'min:8',
            ],
            'role' => [
                'required',
                'string',
                $roleRule,
            ],
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['required', 'string', Rule::in(PagePermission::values())],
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
            'password' => 'kata sandi',
            'role' => 'level',
        ];
    }
}
