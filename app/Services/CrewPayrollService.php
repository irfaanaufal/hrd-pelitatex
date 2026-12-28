<?php

namespace App\Services;

use App\Enums\EmploymentType;
use App\Models\CrewPayroll;
use App\Models\CrewPayrollItem;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

class CrewPayrollService extends DailyPayrollService
{
    public function employmentType(): EmploymentType
    {
        return EmploymentType::Crew;
    }

    public function queryKey(): string
    {
        return 'week';
    }

    public function entityLabel(): string
    {
        return 'Crew';
    }

    public function periodCycleLabel(): string
    {
        return 'Mingguan';
    }

    public function periodNote(): string
    {
        return 'Senin–Sabtu';
    }

    public function reportHeading(): string
    {
        return 'REKAP PAYROLL CREW MINGGUAN';
    }

    public function slipTitle(): string
    {
        return 'SLIP UPAH KARYAWAN CREW';
    }

    public function workSystemLabel(): string
    {
        return 'Harian (Senin–Sabtu)';
    }

    public function employeeRoleLabel(): string
    {
        return 'Karyawan Crew';
    }

    public function filePrefix(): string
    {
        return 'crew';
    }

    public function periodStartColumn(): string
    {
        return 'week_start';
    }

    public function periodEndColumn(): string
    {
        return 'week_end';
    }

    public function prevPeriodKey(): string
    {
        return 'prev_week';
    }

    public function nextPeriodKey(): string
    {
        return 'next_week';
    }

    public function employeesPropKey(): string
    {
        return 'crewEmployees';
    }

    public function totalSummaryKey(): string
    {
        return 'crew_total';
    }

    protected function payrollModelClass(): string
    {
        return CrewPayroll::class;
    }

    protected function payrollItemModelClass(): string
    {
        return CrewPayrollItem::class;
    }

    protected function payrollForeignKey(): string
    {
        return 'crew_payroll_id';
    }

    /**
     * @return array{week_start: CarbonImmutable, week_end: CarbonImmutable, label: string}
     */
    public function resolveWeekWindow(?string $rawDate = null): array
    {
        $window = $this->resolvePeriodWindow($rawDate);

        return [
            'week_start' => $window['period_start'],
            'week_end' => $window['period_end'],
            'label' => $window['label'],
        ];
    }

    public function resolvePeriodWindow(?string $rawPeriod = null): array
    {
        $anchor = is_string($rawPeriod) && preg_match('/^\d{4}-\d{2}-\d{2}$/', trim($rawPeriod)) === 1
            ? CarbonImmutable::createFromFormat('Y-m-d', trim($rawPeriod))
            : null;

        $anchor ??= now()->toImmutable();

        // Keep Monday-Saturday as the 6-day Crew payroll window.
        $weekStart = $anchor->startOfWeek(CarbonInterface::MONDAY)->startOfDay();
        $weekEnd = $weekStart->addDays(5)->endOfDay();
        $label = $this->formatDateRangeLabel($weekStart, $weekEnd);

        return [
            'period_start' => $weekStart,
            'period_end' => $weekEnd,
            'filter_value' => $weekStart->toDateString(),
            'prev_value' => $weekStart->subWeek()->toDateString(),
            'next_value' => $weekStart->addWeek()->toDateString(),
            'label' => $label,
            'range_label' => $label,
            'expected_work_days' => 6,
        ];
    }
}
