<?php

namespace App\Services;

use App\Enums\EmploymentType;
use App\Models\ProbationPayroll;
use App\Models\ProbationPayrollItem;
use Carbon\CarbonImmutable;

class ProbationPayrollService extends DailyPayrollService
{
    public function employmentType(): EmploymentType
    {
        return EmploymentType::Probation;
    }

    public function queryKey(): string
    {
        return 'month';
    }

    public function entityLabel(): string
    {
        return 'Probation';
    }

    public function periodCycleLabel(): string
    {
        return 'Bulanan';
    }

    public function periodNote(): string
    {
        return '1 Bulan Kalender';
    }

    public function reportHeading(): string
    {
        return 'REKAP PAYROLL PROBATION BULANAN';
    }

    public function slipTitle(): string
    {
        return 'SLIP UPAH KARYAWAN PROBATION';
    }

    public function workSystemLabel(): string
    {
        return 'Harian (Periode Bulanan)';
    }

    public function employeeRoleLabel(): string
    {
        return 'Karyawan Probation';
    }

    public function filePrefix(): string
    {
        return 'probation';
    }

    public function periodStartColumn(): string
    {
        return 'month_start';
    }

    public function periodEndColumn(): string
    {
        return 'month_end';
    }

    public function prevPeriodKey(): string
    {
        return 'prev_month';
    }

    public function nextPeriodKey(): string
    {
        return 'next_month';
    }

    public function employeesPropKey(): string
    {
        return 'probationEmployees';
    }

    public function totalSummaryKey(): string
    {
        return 'probation_total';
    }

    protected function payrollModelClass(): string
    {
        return ProbationPayroll::class;
    }

    protected function payrollItemModelClass(): string
    {
        return ProbationPayrollItem::class;
    }

    protected function payrollForeignKey(): string
    {
        return 'probation_payroll_id';
    }

    public function resolvePeriodWindow(?string $rawPeriod = null): array
    {
        $anchor = null;

        if (is_string($rawPeriod)) {
            $trimmed = trim($rawPeriod);

            if (preg_match('/^\d{4}-\d{2}$/', $trimmed) === 1) {
                $anchor = CarbonImmutable::createFromFormat('Y-m-d', $trimmed.'-01');
            } elseif (preg_match('/^\d{4}-\d{2}-\d{2}$/', $trimmed) === 1) {
                $anchor = CarbonImmutable::createFromFormat('Y-m-d', $trimmed);
            }
        }

        $anchor ??= now()->toImmutable();

        $monthStart = $anchor->startOfMonth()->startOfDay();
        $monthEnd = $monthStart->endOfMonth()->endOfDay();

        $expectedWorkDays = 0;
        for ($cursor = $monthStart; $cursor->lessThanOrEqualTo($monthEnd); $cursor = $cursor->addDay()) {
            if (! $cursor->isSunday()) {
                $expectedWorkDays++;
            }
        }

        $monthName = self::FULL_MONTHS_ID[$monthStart->month - 1] ?? $monthStart->format('F');

        return [
            'period_start' => $monthStart,
            'period_end' => $monthEnd,
            'filter_value' => $monthStart->format('Y-m'),
            'prev_value' => $monthStart->subMonth()->format('Y-m'),
            'next_value' => $monthStart->addMonth()->format('Y-m'),
            'label' => "{$monthName} {$monthStart->year}",
            'range_label' => $this->formatDateRangeLabel($monthStart, $monthEnd),
            'expected_work_days' => $expectedWorkDays,
        ];
    }
}
