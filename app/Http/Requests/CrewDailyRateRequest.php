<?php

namespace App\Http\Requests;

use App\Enums\EmploymentType;
use App\Enums\PagePermission;

class CrewDailyRateRequest extends DailyPayrollRateRequest
{
    protected function permission(): PagePermission
    {
        return PagePermission::PayrollCrewRates;
    }

    protected function employmentType(): EmploymentType
    {
        return EmploymentType::Crew;
    }

    protected function periodQueryKey(): string
    {
        return 'week';
    }

    protected function employeeLabel(): string
    {
        return 'karyawan Crew';
    }
}
