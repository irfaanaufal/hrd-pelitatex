<?php

namespace App\Http\Requests;

use App\Models\LeaveType;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LeaveRequestStoreRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $isAdmin = $this->user()?->hasLevel(3) ?? false;

        return [
            'employee_id' => [
                $isAdmin ? 'required' : 'nullable',
                'integer',
                Rule::exists('employees', 'id'),
            ],
            'leave_type_id' => ['required', 'integer', Rule::exists('leave_types', 'id')],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['required', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:2048'],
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

                $leaveType = LeaveType::query()
                    ->whereKey($this->input('leave_type_id'))
                    ->first();

                if ($leaveType?->requires_attachment && ! $this->hasFile('attachment')) {
                    $validator->errors()->add(
                        'attachment',
                        'Lampiran wajib diunggah untuk jenis cuti ini.',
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
            'employee_id' => 'karyawan',
            'leave_type_id' => 'jenis cuti',
            'start_date' => 'tanggal mulai',
            'end_date' => 'tanggal selesai',
            'reason' => 'alasan',
            'attachment' => 'lampiran',
        ];
    }
}
