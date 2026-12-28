<?php

namespace App\Http\Controllers;

use App\Http\Requests\CrewDailyRateRequest;
use App\Models\CrewPayroll;
use App\Models\Employee;
use App\Services\CrewPayrollService;
use App\Services\DailyPayrollService;
use Illuminate\Http\RedirectResponse;

class CrewPayrollController extends DailyPayrollController
{
    public function __construct(
        private readonly CrewPayrollService $crewPayrolls,
    ) {}

    protected function service(): DailyPayrollService
    {
        return $this->crewPayrolls;
    }

    protected function inertiaPage(): string
    {
        return 'payroll/crew';
    }

    protected function periodDeletedMessage(): string
    {
        return 'Seluruh pembayaran minggu ini dibatalkan. Periode kembali ke Belum Dibayar.';
    }

    public function destroy(CrewPayroll $crewPayroll): RedirectResponse
    {
        return $this->handleDestroy($crewPayroll);
    }

    public function updateRate(CrewDailyRateRequest $request, Employee $employee): RedirectResponse
    {
        return $this->handleUpdateRate($request, $employee);
    }

    public function bulkUpdateRates(CrewDailyRateRequest $request): RedirectResponse
    {
        return $this->handleBulkUpdateRates($request);
    }
}
