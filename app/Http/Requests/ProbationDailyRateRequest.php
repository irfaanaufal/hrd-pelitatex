<?php

namespace App\Http\Requests;

use App\Enums\EmploymentType;
use App\Enums\PagePermission;

class ProbationDailyRateRequest extends DailyPayrollRateRequest
{
    protected function permission(): PagePermission
    {
        return PagePermission::PayrollProbationRates;
    }

    protected function employmentType(): EmploymentType
    {
        return EmploymentType::Probation;
    }

    protected function periodQueryKey(): string
    {
        return 'month';
    }

    protected function employeeLabel(): string
    {
        return 'karyawan Probation';
    }
}
