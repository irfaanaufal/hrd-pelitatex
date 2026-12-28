<?php

namespace App\Http\Requests;

use App\Models\LeaveType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LeaveTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasLevel(3) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $leaveType = $this->route('leave_type');
        $ignoreId = $leaveType instanceof LeaveType ? $leaveType->id : null;

        return [
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('leave_types', 'name')->ignore($ignoreId),
            ],
            'max_days_per_year' => ['required', 'integer', 'min:1', 'max:365'],
            'is_paid' => ['required', 'boolean'],
            'requires_attachment' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama tipe cuti',
            'max_days_per_year' => 'maksimal hari per tahun',
            'is_paid' => 'dibayar',
            'requires_attachment' => 'wajib lampiran',
        ];
    }
}
