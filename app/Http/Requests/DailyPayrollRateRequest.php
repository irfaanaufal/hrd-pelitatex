<?php

namespace App\Http\Requests;

use App\Enums\EmploymentType;
use App\Enums\PagePermission;
use App\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

abstract class DailyPayrollRateRequest extends FormRequest
{
    abstract protected function permission(): PagePermission;

    abstract protected function employmentType(): EmploymentType;

    abstract protected function periodQueryKey(): string;

    abstract protected function employeeLabel(): string;

    public function authorize(): bool
    {
        if (! ($this->user()?->canAccessPage($this->permission()) ?? false)) {
            return false;
        }

        $employee = $this->route('employee');

        if ($employee instanceof Employee) {
            return $employee->employment_type === $this->employmentType();
        }

        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $periodRule = ['nullable', 'string', 'max:20'];

        if ($this->route('employee') instanceof Employee) {
            return [
                'daily_rate' => $this->rateRules(),
                $this->periodQueryKey() => $periodRule,
            ];
        }

        return [
            $this->periodQueryKey() => $periodRule,
            'rates' => ['required', 'array', 'min:1'],
            'rates.*.employee_id' => [
                'required',
                'integer',
                Rule::exists('employees', 'id')->where(
                    'employment_type',
                    $this->employmentType()->value,
                ),
            ],
            'rates.*.daily_rate' => $this->rateRules(),
        ];
    }

    /**
     * @return list<string>
     */
    private function rateRules(): array
    {
        return ['required', 'numeric', 'min:0', 'max:999999999'];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'daily_rate' => 'upah harian',
            'rates' => 'daftar upah harian',
            'rates.*.employee_id' => $this->employeeLabel(),
            'rates.*.daily_rate' => 'upah harian',
        ];
    }
}
