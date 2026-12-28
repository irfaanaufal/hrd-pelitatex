<?php

namespace App\Http\Requests;

use App\Concerns\AttendanceValidationRules;
use App\Enums\PagePermission;
use App\Models\Attendance;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AttendanceRequest extends FormRequest
{
    use AttendanceValidationRules;

    public function authorize(): bool
    {
        $permission = $this->route('attendance') instanceof Attendance
            ? PagePermission::AttendancesDailyEdit
            : PagePermission::AttendancesDailyCreate;

        return $this->user()?->canAccessPage($permission) ?? false;
    }

    protected function prepareForValidation(): void
    {
        $this->prepareStatusForValidation();
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'employee_id' => ['required', 'integer', Rule::exists('employees', 'id')],
            ...$this->sharedAttendanceRules(),
            'attachment' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:4096'],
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

                $attendance = $this->route('attendance');
                $allowRange = ! ($attendance instanceof Attendance);

                if (! $this->validateAttendanceTimingAndRange($validator, $allowRange)) {
                    return;
                }

                $dates = $this->buildValidatedDateRange($allowRange);

                $query = Attendance::query()
                    ->where('employee_id', $this->input('employee_id'))
                    ->where(function ($dateQuery) use ($dates): void {
                        foreach ($dates as $date) {
                            $dateQuery->orWhereDate('work_date', $date);
                        }
                    });

                if ($attendance instanceof Attendance) {
                    $query->whereKeyNot($attendance->id);
                }

                if ($query->exists()) {
                    $validator->errors()->add(
                        'work_date',
                        count($dates) > 1
                            ? 'Sebagian tanggal pada rentang tersebut sudah memiliki data absensi untuk karyawan ini.'
                            : 'Absensi untuk karyawan ini pada tanggal tersebut sudah ada.',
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
            ...$this->sharedAttendanceAttributes(),
            'attachment' => 'lampiran',
        ];
    }
}
