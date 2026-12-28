<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Employee;
use App\Support\ExcelCell;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Shuchkin\SimpleXLSXGen;

abstract class DailyPayrollService
{
    public const STATUS_PARTIAL = 'partial';

    public const STATUS_PAID = 'paid';

    /**
     * @var list<string>
     */
    protected const SHORT_MONTHS_ID = [
        'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];

    /**
     * @var list<string>
     */
    protected const FULL_MONTHS_ID = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];

    abstract public function employmentType(): EmploymentType;

    abstract public function queryKey(): string;

    abstract public function entityLabel(): string;

    abstract public function periodCycleLabel(): string;

    abstract public function periodNote(): string;

    abstract public function reportHeading(): string;

    abstract public function slipTitle(): string;

    abstract public function workSystemLabel(): string;

    abstract public function employeeRoleLabel(): string;

    abstract public function filePrefix(): string;

    abstract public function periodStartColumn(): string;

    abstract public function periodEndColumn(): string;

    abstract public function prevPeriodKey(): string;

    abstract public function nextPeriodKey(): string;

    abstract public function employeesPropKey(): string;

    abstract public function totalSummaryKey(): string;

    /**
     * @return class-string<Model>
     */
    abstract protected function payrollModelClass(): string;

    /**
     * @return class-string<Model>
     */
    abstract protected function payrollItemModelClass(): string;

    abstract protected function payrollForeignKey(): string;

    /**
     * @return array{
     *     period_start: CarbonImmutable,
     *     period_end: CarbonImmutable,
     *     filter_value: string,
     *     prev_value: string,
     *     next_value: string,
     *     label: string,
     *     range_label: string,
     *     expected_work_days: int,
     * }
     */
    abstract public function resolvePeriodWindow(?string $rawPeriod = null): array;

    /**
     * @return array<string, mixed>
     */
    public function buildIndexData(Request $request, int $perPage = 10): array
    {
        $window = $this->resolvePeriodWindow($request->query($this->queryKey()));
        $periodStart = $window['period_start'];
        $periodEnd = $window['period_end'];

        $filters = $this->extractFilters($request, $window['filter_value']);

        $payroll = $this->findPayrollForWindow($periodStart, $periodEnd);
        $allRows = $this->buildPeriodRows($payroll, $periodStart, $periodEnd);
        $rows = $this->applyRowFilters($allRows, $filters);
        $summary = $this->summarizeRows($rows);

        $page = max(1, (int) $request->query('page', 1));
        $paginator = new LengthAwarePaginator(
            $rows->forPage($page, $perPage)->values(),
            $rows->count(),
            $perPage,
            $page,
            [
                'path' => $request->url(),
                'query' => $request->query(),
            ],
        );

        $rateOptions = Employee::query()
            ->with('branch:id,name')
            ->where('employment_type', $this->employmentType())
            ->where('status', EmployeeStatus::Active)
            ->latest('id')
            ->get(['id', 'employee_number', 'name', 'branch_id', 'basic_salary'])
            ->map(fn (Employee $employee): array => [
                'id' => $employee->id,
                'employee_number' => $employee->employee_number,
                'name' => $employee->name,
                'branch_id' => $employee->branch_id,
                'branch_name' => $employee->branch?->name,
                'daily_rate' => (float) $employee->basic_salary,
            ])
            ->values()
            ->all();

        $unpaidEmployees = $allRows
            ->filter(fn (array $row): bool => ! (bool) $row['is_paid'])
            ->map(fn (array $row): array => [
                'employee_id' => $row['employee_id'],
                'employee_number' => $row['employee_number'],
                'employee_name' => $row['employee_name'],
                'branch_name' => $row['branch_name'],
                'daily_rate' => $row['daily_rate'],
                'work_days' => $row['work_days'],
                'gross_pay' => $row['gross_pay'],
            ])
            ->values()
            ->all();

        return [
            'items' => $paginator,
            'filters' => $filters,
            'period' => $this->serializePeriod($payroll, $window, $allRows),
            'summary' => $summary,
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'employees' => $rateOptions,
            $this->employeesPropKey() => $rateOptions,
            'unpaidEmployees' => $unpaidEmployees,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function buildExportData(Request $request): array
    {
        $window = $this->resolvePeriodWindow($request->query($this->queryKey()));
        $periodStart = $window['period_start'];
        $periodEnd = $window['period_end'];

        $filters = $this->extractFilters($request, $window['filter_value']);

        $payroll = $this->findPayrollForWindow($periodStart, $periodEnd);
        $allRows = $this->buildPeriodRows($payroll, $periodStart, $periodEnd);
        $rows = $this->applyRowFilters($allRows, $filters)->values();
        $branchName = $filters['branch_id'] !== ''
            ? Branch::query()->whereKey($filters['branch_id'])->value('name')
            : null;

        return [
            'rows' => $rows->all(),
            'summary' => $this->summarizeRows($rows),
            'period' => $this->serializePeriod($payroll, $window, $allRows),
            'branchName' => is_string($branchName) ? $branchName : null,
            'search' => $filters['search'] !== '' ? $filters['search'] : null,
            'generatedAt' => now()->format('d/m/Y H:i'),
            'reportHeading' => $this->reportHeading(),
            'periodNote' => $this->periodNote(),
            'entityLabel' => $this->entityLabel(),
        ];
    }

    /**
     * @param  list<int>|null  $employeeIds
     */
    public function markEmployeesPaid(
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
        ?array $employeeIds,
        int $userId,
    ): int {
        $modelClass = $this->payrollModelClass();
        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();

        $existing = $this->periodQuery($periodStart, $periodEnd)->first();

        $allCalculated = $this->calculateRows($periodStart, $periodEnd);

        $alreadyPaidIds = $existing !== null
            ? $itemClass::query()
                ->where($foreignKey, $existing->getKey())
                ->pluck('employee_id')
                ->map(fn ($id): int => (int) $id)
                ->all()
            : [];

        $targetSet = $employeeIds !== null ? array_flip($employeeIds) : null;

        $toPay = $allCalculated
            ->reject(fn (array $row): bool => in_array((int) $row['employee_id'], $alreadyPaidIds, true))
            ->when(
                $targetSet !== null,
                fn (Collection $rows): Collection => $rows->filter(
                    fn (array $row): bool => isset($targetSet[(int) $row['employee_id']]),
                ),
            )
            ->values();

        if ($toPay->isEmpty()) {
            return 0;
        }

        $now = now();

        DB::transaction(function () use (
            $existing,
            $modelClass,
            $itemClass,
            $foreignKey,
            $periodStart,
            $periodEnd,
            $userId,
            $toPay,
            $allCalculated,
            $now,
        ): void {
            if ($existing === null) {
                $payroll = $modelClass::query()->create([
                    $this->periodStartColumn() => $periodStart->toDateString(),
                    $this->periodEndColumn() => $periodEnd->toDateString(),
                    'status' => self::STATUS_PARTIAL,
                    'created_by' => $userId,
                    'paid_at' => $now,
                    'paid_by' => $userId,
                ]);
            } else {
                $payroll = $existing;
            }

            foreach ($toPay as $row) {
                $itemClass::query()->updateOrCreate(
                    [
                        $foreignKey => $payroll->getKey(),
                        'employee_id' => $row['employee_id'],
                    ],
                    [
                        'daily_rate' => $row['daily_rate'],
                        'work_days' => $row['work_days'],
                        'present_days' => $row['present_days'],
                        'late_days' => $row['late_days'],
                        'wfh_days' => $row['wfh_days'],
                        'leave_days' => $row['leave_days'],
                        'sick_days' => $row['sick_days'],
                        'absent_days' => $row['absent_days'],
                        'gross_pay' => $row['gross_pay'],
                        'paid_at' => $now,
                        'paid_by' => $userId,
                    ],
                );
            }

            $this->syncPayrollHeaderStatus($payroll, $allCalculated->count(), $now, $userId);
        });

        return $toPay->count();
    }

    public function cancelEmployeePayment(
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
        Employee $employee,
    ): bool {
        $payroll = $this->periodQuery($periodStart, $periodEnd)->first();

        if ($payroll === null) {
            return false;
        }

        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();
        $deleted = 0;
        $expectedCount = $this->calculateRows($periodStart, $periodEnd)->count();

        DB::transaction(function () use ($payroll, $itemClass, $foreignKey, $employee, $expectedCount, &$deleted): void {
            $deleted = $itemClass::query()
                ->where($foreignKey, $payroll->getKey())
                ->where('employee_id', $employee->id)
                ->delete();

            if ($deleted > 0) {
                $this->syncPayrollHeaderStatus($payroll, $expectedCount);
            }
        });

        return $deleted > 0;
    }

    public function reopenToUnpaid(Model $payroll): void
    {
        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();

        DB::transaction(function () use ($payroll, $itemClass, $foreignKey): void {
            $itemClass::query()->where($foreignKey, $payroll->getKey())->delete();
            $payroll->delete();
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function buildSlipData(Employee $employee, ?string $rawPeriod = null): array
    {
        $employee->loadMissing([
            'branch:id,name',
            'department:id,name',
            'position:id,name',
        ]);

        $window = $this->resolvePeriodWindow($rawPeriod);
        $periodStart = $window['period_start'];
        $periodEnd = $window['period_end'];

        $payroll = $this->findPayrollForWindow($periodStart, $periodEnd);
        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();

        $snapshot = $payroll !== null
            ? $itemClass::query()
                ->with('payer:id,name')
                ->where($foreignKey, $payroll->getKey())
                ->where('employee_id', $employee->id)
                ->first()
            : null;

        if ($snapshot !== null) {
            $item = (object) [
                'daily_rate' => (float) $snapshot->getAttribute('daily_rate'),
                'work_days' => (int) $snapshot->getAttribute('work_days'),
                'present_days' => (int) $snapshot->getAttribute('present_days'),
                'late_days' => (int) $snapshot->getAttribute('late_days'),
                'wfh_days' => (int) $snapshot->getAttribute('wfh_days'),
                'leave_days' => (int) $snapshot->getAttribute('leave_days'),
                'sick_days' => (int) $snapshot->getAttribute('sick_days'),
                'absent_days' => (int) $snapshot->getAttribute('absent_days'),
                'gross_pay' => (float) $snapshot->getAttribute('gross_pay'),
            ];
            /** @var \Illuminate\Support\Carbon|null $paidAt */
            $paidAt = $snapshot->getAttribute('paid_at') ?? $payroll->getAttribute('paid_at');
            /** @var \App\Models\User|null $snapshotPayer */
            $snapshotPayer = $snapshot->getRelation('payer');
            /** @var \App\Models\User|null $headerPayer */
            $headerPayer = $payroll->getRelation('payer');
            $paidByName = $snapshotPayer?->name ?? $headerPayer?->name;
        } else {
            $statusCounts = $this->aggregateAttendanceStatuses([$employee->id], $periodStart, $periodEnd);
            $item = (object) $this->buildEmployeeCalculation($employee, $statusCounts[$employee->id] ?? []);
            $paidAt = null;
            $paidByName = null;
        }

        return [
            'employee' => $employee,
            'item' => $item,
            'isPaid' => $snapshot !== null,
            'statusLabel' => $snapshot !== null ? 'Dibayar' : 'Belum Dibayar',
            'paidAtLabel' => $paidAt?->format('d/m/Y H:i'),
            'paidByName' => $paidByName,
            'periodLabel' => $window['range_label'],
            'periodCode' => str_replace('-', '', $periodStart->toDateString()),
            'expectedWorkDays' => $window['expected_work_days'],
            'slipTitle' => $this->slipTitle(),
            'workSystemLabel' => $this->workSystemLabel(),
            'employeeRoleLabel' => $this->employeeRoleLabel(),
            'amountInWords' => $this->toIndonesianWords((int) round((float) $item->gross_pay)).' Rupiah',
            'logoDataUri' => $this->logoDataUri(),
            'generatedAt' => now()->format('d/m/Y H:i'),
        ];
    }

    /**
     * @param  list<array{employee_id: int, daily_rate: float|int|string}>  $rates
     * @return array{updated: int, locked_paid: bool}
     */
    public function updateRates(array $rates, ?string $rawPeriod = null): array
    {
        $normalized = [];

        foreach ($rates as $entry) {
            $employeeId = (int) $entry['employee_id'];
            $normalized[$employeeId] = round(max(0, (float) $entry['daily_rate']), 2);
        }

        $window = $rawPeriod !== null && trim($rawPeriod) !== ''
            ? $this->resolvePeriodWindow($rawPeriod)
            : null;

        $lockedPaid = false;
        $employmentType = $this->employmentType();
        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();

        DB::transaction(function () use ($normalized, $window, $employmentType, $itemClass, $foreignKey, &$lockedPaid): void {
            foreach ($normalized as $employeeId => $dailyRate) {
                Employee::query()
                    ->whereKey($employeeId)
                    ->where('employment_type', $employmentType)
                    ->update(['basic_salary' => $dailyRate]);
            }

            if ($window === null) {
                return;
            }

            $payroll = $this->findPayrollForWindow($window['period_start'], $window['period_end']);

            if ($payroll === null) {
                return;
            }

            $lockedPaid = $itemClass::query()
                ->where($foreignKey, $payroll->getKey())
                ->whereIn('employee_id', array_keys($normalized))
                ->exists();
        });

        return [
            'updated' => count($normalized),
            'locked_paid' => $lockedPaid,
        ];
    }

    /**
     * @param  array<string, mixed>  $report
     */
    public function toXlsx(array $report): string
    {
        $period = $report['period'];
        $summary = $report['summary'];
        $rows = $report['rows'];
        $entityLabel = $this->entityLabel();

        $filterParts = [];
        if (! empty($report['branchName'])) {
            $filterParts[] = 'Toko: '.$report['branchName'];
        }
        if (! empty($report['search'])) {
            $filterParts[] = 'Pencarian: '.$report['search'];
        }
        $filterLine = $filterParts === [] ? 'Semua Toko' : implode(' | ', $filterParts);

        $sheetRows = [
            ['<b><style font-size="13">'.ExcelCell::escapeText($this->reportHeading()).' — PELITATEX</style></b>'],
            ['Periode: '.ExcelCell::escapeText((string) $period['label']).' ('.ExcelCell::escapeText($this->periodNote()).') | Status: '.ExcelCell::escapeText((string) $period['status_label']).' | '.ExcelCell::escapeText($filterLine)],
            [],
            [
                '<center><b>No</b></center>',
                '<b>NIK</b>',
                '<b>Nama '.$entityLabel.'</b>',
                '<b>Toko</b>',
                '<center><b>Hadir</b></center>',
                '<center><b>Telat</b></center>',
                '<center><b>WFH</b></center>',
                '<center><b>Total Masuk</b></center>',
                '<center><b>Izin</b></center>',
                '<center><b>Sakit</b></center>',
                '<center><b>Alpha</b></center>',
                '<right><b>Upah Harian</b></right>',
                '<right><b>Total Gaji</b></right>',
                '<center><b>Status Bayar</b></center>',
            ],
        ];

        foreach ($rows as $index => $row) {
            $sheetRows[] = [
                '<center>'.($index + 1).'</center>',
                ExcelCell::escapeText((string) $row['employee_number']),
                ExcelCell::escapeText((string) $row['employee_name']),
                ExcelCell::escapeText((string) ($row['branch_name'] ?? '-')),
                '<center>'.$row['present_days'].'</center>',
                '<center>'.$row['late_days'].'</center>',
                '<center>'.$row['wfh_days'].'</center>',
                '<center><b>'.$row['work_days'].'</b></center>',
                '<center>'.$row['leave_days'].'</center>',
                '<center>'.$row['sick_days'].'</center>',
                '<center>'.$row['absent_days'].'</center>',
                $this->formatRupiah((float) $row['daily_rate']),
                '<b>'.$this->formatRupiah((float) $row['gross_pay']).'</b>',
                '<center>'.(! empty($row['is_paid']) ? 'Dibayar' : 'Belum Dibayar').'</center>',
            ];
        }

        $sheetRows[] = [];
        $sheetRows[] = [
            '',
            '',
            '<b>TOTAL ('.$summary['employee_total'].' '.$entityLabel.')</b>',
            '',
            '',
            '',
            '',
            '<center><b>'.$summary['work_days_total'].' hari</b></center>',
            '',
            '',
            '',
            '',
            '<b>'.$this->formatRupiah((float) $summary['gross_pay_total']).'</b>',
            '',
        ];

        return (string) SimpleXLSXGen::fromArray($sheetRows)
            ->setDefaultFont('Arial')
            ->setDefaultFontSize(10)
            ->mergeCells('A1:N1')
            ->mergeCells('A2:N2');
    }

    public function formatDateRangeLabel(CarbonImmutable $start, CarbonImmutable $end): string
    {
        $startMonth = self::SHORT_MONTHS_ID[$start->month - 1] ?? '';
        $endMonth = self::SHORT_MONTHS_ID[$end->month - 1] ?? '';

        if ($start->year === $end->year && $start->month === $end->month) {
            return "{$start->day} – {$end->day} {$endMonth} {$end->year}";
        }

        if ($start->year === $end->year) {
            return "{$start->day} {$startMonth} – {$end->day} {$endMonth} {$end->year}";
        }

        return "{$start->day} {$startMonth} {$start->year} – {$end->day} {$endMonth} {$end->year}";
    }

    /**
     * @return Builder<Model>
     */
    protected function periodQuery(CarbonImmutable $periodStart, CarbonImmutable $periodEnd): Builder
    {
        $modelClass = $this->payrollModelClass();

        return $modelClass::query()
            ->whereDate($this->periodStartColumn(), $periodStart->toDateString())
            ->whereDate($this->periodEndColumn(), $periodEnd->toDateString());
    }

    protected function findPayrollForWindow(CarbonImmutable $periodStart, CarbonImmutable $periodEnd): ?Model
    {
        return $this->periodQuery($periodStart, $periodEnd)
            ->with(['creator:id,name', 'payer:id,name'])
            ->whereIn('status', [self::STATUS_PARTIAL, self::STATUS_PAID])
            ->first();
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    protected function buildPeriodRows(
        ?Model $payroll,
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
    ): Collection {
        $liveRows = $this->calculateRows($periodStart, $periodEnd)
            ->keyBy(fn (array $row): int => (int) $row['employee_id']);

        if ($payroll === null) {
            return $liveRows->values();
        }

        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();

        $paidItems = $itemClass::query()
            ->where($foreignKey, $payroll->getKey())
            ->with([
                'payer:id,name',
                'employee:id,employee_number,name,branch_id,department_id',
                'employee.branch:id,name',
                'employee.department:id,name',
            ])
            ->get()
            ->keyBy('employee_id');

        $allIds = $liveRows->keys()
            ->merge($paidItems->keys())
            ->unique()
            ->sortDesc()
            ->values();

        return $allIds->map(function ($employeeId) use ($liveRows, $paidItems, $payroll): array {
            $id = (int) $employeeId;
            /** @var Model|null $snapshot */
            $snapshot = $paidItems->get($id);

            if ($snapshot !== null) {
                /** @var Employee|null $employee */
                $employee = $snapshot->getRelation('employee');
                /** @var \App\Models\User|null $snapshotPayer */
                $snapshotPayer = $snapshot->getRelation('payer');
                /** @var \App\Models\User|null $headerPayer */
                $headerPayer = $payroll->getRelation('payer');
                /** @var \Illuminate\Support\Carbon|null $paidAt */
                $paidAt = $snapshot->getAttribute('paid_at') ?? $payroll->getAttribute('paid_at');

                return [
                    'item_id' => $snapshot->getKey(),
                    'employee_id' => (int) $snapshot->getAttribute('employee_id'),
                    'employee_number' => $employee?->employee_number ?? '-',
                    'employee_name' => $employee?->name ?? '-',
                    'branch_id' => $employee?->branch_id,
                    'branch_name' => $employee?->branch?->name,
                    'department_name' => $employee?->department?->name,
                    'daily_rate' => (float) $snapshot->getAttribute('daily_rate'),
                    'work_days' => (int) $snapshot->getAttribute('work_days'),
                    'present_days' => (int) $snapshot->getAttribute('present_days'),
                    'late_days' => (int) $snapshot->getAttribute('late_days'),
                    'wfh_days' => (int) $snapshot->getAttribute('wfh_days'),
                    'leave_days' => (int) $snapshot->getAttribute('leave_days'),
                    'sick_days' => (int) $snapshot->getAttribute('sick_days'),
                    'absent_days' => (int) $snapshot->getAttribute('absent_days'),
                    'gross_pay' => (float) $snapshot->getAttribute('gross_pay'),
                    'is_paid' => true,
                    'paid_at' => $paidAt?->toISOString(),
                    'paid_by_name' => $snapshotPayer?->name ?? $headerPayer?->name,
                ];
            }

            return $liveRows->get($id);
        })->filter()->values();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  array<string, string>  $filters
     * @return Collection<int, array<string, mixed>>
     */
    protected function applyRowFilters(Collection $rows, array $filters): Collection
    {
        return $rows->filter(function (array $row) use ($filters): bool {
            if ($filters['branch_id'] !== '' && (string) ($row['branch_id'] ?? '') !== $filters['branch_id']) {
                return false;
            }

            if ($filters['rate_status'] === 'missing' && (float) $row['daily_rate'] > 0) {
                return false;
            }

            if ($filters['rate_status'] === 'filled' && (float) $row['daily_rate'] <= 0) {
                return false;
            }

            if ($filters['payment_status'] === 'paid' && ! (bool) $row['is_paid']) {
                return false;
            }

            if ($filters['payment_status'] === 'unpaid' && (bool) $row['is_paid']) {
                return false;
            }

            if ($filters['search'] !== '') {
                $needle = mb_strtolower($filters['search']);
                $name = mb_strtolower((string) $row['employee_name']);
                $number = mb_strtolower((string) $row['employee_number']);

                if (! str_contains($name, $needle) && ! str_contains($number, $needle)) {
                    return false;
                }
            }

            return true;
        })->values();
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    protected function calculateRows(CarbonImmutable $periodStart, CarbonImmutable $periodEnd): Collection
    {
        $employees = Employee::query()
            ->with(['branch:id,name', 'department:id,name'])
            ->where('employment_type', $this->employmentType())
            ->where(function ($query) use ($periodStart, $periodEnd): void {
                $query->where('status', EmployeeStatus::Active)
                    ->orWhereHas('attendances', function ($attendanceQuery) use ($periodStart, $periodEnd): void {
                        $attendanceQuery
                            ->whereDate('work_date', '>=', $periodStart->toDateString())
                            ->whereDate('work_date', '<=', $periodEnd->toDateString());
                    });
            })
            ->latest('id')
            ->get();

        $employeeIds = $employees->pluck('id')->all();
        $statusCounts = $this->aggregateAttendanceStatuses($employeeIds, $periodStart, $periodEnd);

        return $employees->map(
            fn (Employee $employee): array => $this->buildEmployeeCalculation($employee, $statusCounts[$employee->id] ?? []),
        );
    }

    /**
     * @param  list<int>  $employeeIds
     * @return array<int, array<string, int>>
     */
    protected function aggregateAttendanceStatuses(array $employeeIds, CarbonImmutable $periodStart, CarbonImmutable $periodEnd): array
    {
        if ($employeeIds === []) {
            return [];
        }

        /** @var array<int, array<string, int>> $statusCounts */
        $statusCounts = [];

        Attendance::query()
            ->toBase()
            ->selectRaw('employee_id, status, COUNT(*) as total')
            ->whereIn('employee_id', $employeeIds)
            ->whereDate('work_date', '>=', $periodStart->toDateString())
            ->whereDate('work_date', '<=', $periodEnd->toDateString())
            ->groupBy('employee_id', 'status')
            ->get()
            ->each(function (object $row) use (&$statusCounts): void {
                $record = (array) $row;
                $employeeId = (int) $record['employee_id'];
                $status = (string) $record['status'];

                $statusCounts[$employeeId][$status] = (int) $record['total'];
            });

        return $statusCounts;
    }

    /**
     * @param  array<string, int>  $counts
     * @return array<string, mixed>
     */
    protected function buildEmployeeCalculation(Employee $employee, array $counts): array
    {
        $presentDays = $counts[AttendanceStatus::Present->value] ?? 0;
        $lateDays = $counts[AttendanceStatus::Late->value] ?? 0;
        $wfhDays = $counts[AttendanceStatus::Wfh->value] ?? 0;
        $workDays = $presentDays + $lateDays + $wfhDays;
        $dailyRate = (float) $employee->basic_salary;

        return [
            'item_id' => null,
            'employee_id' => $employee->id,
            'employee_number' => $employee->employee_number,
            'employee_name' => $employee->name,
            'branch_id' => $employee->branch_id,
            'branch_name' => $employee->branch?->name,
            'department_name' => $employee->department?->name,
            'daily_rate' => $dailyRate,
            'work_days' => $workDays,
            'present_days' => $presentDays,
            'late_days' => $lateDays,
            'wfh_days' => $wfhDays,
            'leave_days' => $counts[AttendanceStatus::Leave->value] ?? 0,
            'sick_days' => $counts[AttendanceStatus::Sick->value] ?? 0,
            'absent_days' => $counts[AttendanceStatus::Absent->value] ?? 0,
            'gross_pay' => round($dailyRate * $workDays, 2),
            'is_paid' => false,
            'paid_at' => null,
            'paid_by_name' => null,
        ];
    }

    protected function syncPayrollHeaderStatus(
        Model $payroll,
        int $expectedCount,
        mixed $paidAt = null,
        ?int $paidBy = null,
    ): void {
        $itemClass = $this->payrollItemModelClass();
        $foreignKey = $this->payrollForeignKey();
        $paidCount = $itemClass::query()->where($foreignKey, $payroll->getKey())->count();

        if ($paidCount === 0) {
            $payroll->delete();

            return;
        }

        $nextStatus = $expectedCount > 0 && $paidCount >= $expectedCount
            ? self::STATUS_PAID
            : self::STATUS_PARTIAL;

        $payroll->update([
            'status' => $nextStatus,
            'paid_at' => $paidAt ?? $payroll->getAttribute('paid_at') ?? now(),
            'paid_by' => $paidBy ?? $payroll->getAttribute('paid_by'),
        ]);
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @return array<string, int|float>
     */
    protected function summarizeRows(Collection $rows): array
    {
        $total = $rows->count();

        return [
            'employee_total' => $total,
            $this->totalSummaryKey() => $total,
            'work_days_total' => (int) $rows->sum('work_days'),
            'gross_pay_total' => round((float) $rows->sum('gross_pay'), 2),
            'missing_rate_count' => $rows->filter(fn (array $row): bool => (float) $row['daily_rate'] <= 0)->count(),
        ];
    }

    /**
     * @param  array{
     *     period_start: CarbonImmutable,
     *     period_end: CarbonImmutable,
     *     filter_value: string,
     *     prev_value: string,
     *     next_value: string,
     *     label: string,
     *     range_label: string,
     *     expected_work_days: int,
     * }  $window
     * @param  Collection<int, array<string, mixed>>  $allRows
     * @return array<string, mixed>
     */
    protected function serializePeriod(?Model $payroll, array $window, Collection $allRows): array
    {
        $paidCount = $allRows->filter(fn (array $row): bool => (bool) $row['is_paid'])->count();
        $unpaidCount = $allRows->count() - $paidCount;

        $status = match (true) {
            $paidCount === 0 => 'unpaid',
            $unpaidCount > 0 => 'partial',
            default => 'paid',
        };

        /** @var \Illuminate\Support\Carbon|null $paidAt */
        $paidAt = $payroll?->getAttribute('paid_at');
        /** @var \App\Models\User|null $payer */
        $payer = $payroll?->getRelation('payer');

        $startDate = $window['period_start']->toDateString();
        $endDate = $window['period_end']->toDateString();

        return [
            'id' => $payroll?->getKey(),
            'period_start' => $startDate,
            'period_end' => $endDate,
            'filter_value' => $window['filter_value'],
            'prev_period' => $window['prev_value'],
            'next_period' => $window['next_value'],
            $this->periodStartColumn() => $startDate,
            $this->periodEndColumn() => $endDate,
            $this->prevPeriodKey() => $window['prev_value'],
            $this->nextPeriodKey() => $window['next_value'],
            'label' => $window['label'],
            'range_label' => $window['range_label'],
            'status' => $status,
            'status_label' => match ($status) {
                'paid' => 'Dibayar Lunas',
                'partial' => "Dibayar Sebagian ({$paidCount}/{$allRows->count()})",
                default => 'Belum Dibayar',
            },
            'paid_count' => $paidCount,
            'unpaid_count' => $unpaidCount,
            'paid_at' => $paidAt?->toISOString(),
            'paid_by_name' => $payer?->name,
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function extractFilters(Request $request, string $periodFilterValue): array
    {
        $rateStatus = trim((string) $request->query('rate_status', ''));
        $paymentStatus = trim((string) $request->query('payment_status', ''));

        return [
            $this->queryKey() => $periodFilterValue,
            'branch_id' => trim((string) $request->query('branch_id', '')),
            'search' => trim((string) $request->query('search', '')),
            'rate_status' => in_array($rateStatus, ['missing', 'filled'], true) ? $rateStatus : '',
            'payment_status' => in_array($paymentStatus, ['paid', 'unpaid'], true) ? $paymentStatus : '',
        ];
    }

    protected function formatRupiah(float $amount): string
    {
        return 'Rp '.number_format($amount, 0, ',', '.');
    }

    protected function logoDataUri(): ?string
    {
        $path = public_path('images/logo.png');

        if (! is_file($path)) {
            return null;
        }

        $content = file_get_contents($path);

        return $content !== false
            ? 'data:image/png;base64,'.base64_encode($content)
            : null;
    }

    protected function toIndonesianWords(int $number): string
    {
        if ($number <= 0) {
            return 'Nol';
        }

        $units = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

        $convert = function (int $value) use (&$convert, $units): string {
            return match (true) {
                $value < 12 => $units[$value],
                $value < 20 => $convert($value - 10).' Belas',
                $value < 100 => $convert(intdiv($value, 10)).' Puluh'.($value % 10 > 0 ? ' '.$convert($value % 10) : ''),
                $value < 200 => 'Seratus'.($value % 100 > 0 ? ' '.$convert($value - 100) : ''),
                $value < 1000 => $convert(intdiv($value, 100)).' Ratus'.($value % 100 > 0 ? ' '.$convert($value % 100) : ''),
                $value < 2000 => 'Seribu'.($value % 1000 > 0 ? ' '.$convert($value - 1000) : ''),
                $value < 1_000_000 => $convert(intdiv($value, 1000)).' Ribu'.($value % 1000 > 0 ? ' '.$convert($value % 1000) : ''),
                $value < 1_000_000_000 => $convert(intdiv($value, 1_000_000)).' Juta'.($value % 1_000_000 > 0 ? ' '.$convert($value % 1_000_000) : ''),
                default => $convert(intdiv($value, 1_000_000_000)).' Miliar'.($value % 1_000_000_000 > 0 ? ' '.$convert($value % 1_000_000_000) : ''),
            };
        };

        return trim($convert($number));
    }
}
