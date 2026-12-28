<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProbationDailyRateRequest;
use App\Models\Employee;
use App\Models\ProbationPayroll;
use App\Services\DailyPayrollService;
use App\Services\ProbationPayrollService;
use Illuminate\Http\RedirectResponse;

class ProbationPayrollController extends DailyPayrollController
{
    public function __construct(
        private readonly ProbationPayrollService $probationPayrolls,
    ) {}

    protected function service(): DailyPayrollService
    {
        return $this->probationPayrolls;
    }

    protected function inertiaPage(): string
    {
        return 'payroll/probation';
    }

    protected function periodDeletedMessage(): string
    {
        return 'Seluruh pembayaran bulan ini dibatalkan. Periode kembali ke Belum Dibayar.';
    }

    public function destroy(ProbationPayroll $probationPayroll): RedirectResponse
    {
        return $this->handleDestroy($probationPayroll);
    }

    public function updateRate(ProbationDailyRateRequest $request, Employee $employee): RedirectResponse
    {
        return $this->handleUpdateRate($request, $employee);
    }

    public function bulkUpdateRates(ProbationDailyRateRequest $request): RedirectResponse
    {
        return $this->handleBulkUpdateRates($request);
    }
}
