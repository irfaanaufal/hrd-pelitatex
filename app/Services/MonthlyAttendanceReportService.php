<?php

namespace App\Services;

use App\Enums\EmployeeStatus;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Support\ExcelCell;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Shuchkin\SimpleXLSXGen;

class MonthlyAttendanceReportService
{
    private const MAX_PERIOD_MONTHS = 12;

    /**
     * @var list<string>
     */
    private const MONTHS_ID = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];

    /**
     * @var list<string>
     */
    private const SHORT_MONTHS_ID = [
        'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];

    /**
     * @var list<string>
     */
    private const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    /**
     * @var list<array{key: string, label: string, xlsx_bg: string, xlsx_color: string}>
     */
    private const SUMMARY_META = [
        ['key' => 'present', 'label' => 'Hadir', 'xlsx_bg' => '#ECFDF5', 'xlsx_color' => '#047857'],
        ['key' => 'late', 'label' => 'Telat', 'xlsx_bg' => '#FFFBEB', 'xlsx_color' => '#B45309'],
        ['key' => 'leave', 'label' => 'Izin', 'xlsx_bg' => '#E0F2FE', 'xlsx_color' => '#0369A1'],
        ['key' => 'sick', 'label' => 'Sakit', 'xlsx_bg' => '#EDE9FE', 'xlsx_color' => '#6D28D9'],
        ['key' => 'absent', 'label' => 'Alpha', 'xlsx_bg' => '#FFE4E6', 'xlsx_color' => '#BE123C'],
    ];

    /**
     * @param  array<string, array<string, mixed>>  $dayMap
     * @param  list<array{day: int, date: string, weekday: string, is_sunday: bool}>  $days
     * @return array{present: int, late: int, leave: int, sick: int, absent: int}
     */
    public static function summarizeMonth(array $dayMap, array $days): array
    {
        $summary = [
            'present' => 0,
            'late' => 0,
            'leave' => 0,
            'sick' => 0,
            'absent' => 0,
        ];

        foreach ($days as $dayMeta) {
            $cell = $dayMap[$dayMeta['date']] ?? null;
            if ($cell === null) {
                continue;
            }

            $status = (string) ($cell['status'] ?? '');
            if ($status === 'present' || $status === 'late' || $status === 'wfh') {
                $summary['present']++;

                if ($status === 'late' || ($status === 'present' && ((int) ($cell['late_seconds'] ?? 0)) > 0)) {
                    $summary['late']++;
                }
            } elseif ($status === 'leave') {
                $summary['leave']++;
            } elseif ($status === 'sick') {
                $summary['sick']++;
            } elseif ($status === 'absent') {
                $summary['absent']++;
            }
        }

        return $summary;
    }

    /**
     * @var array<string, array{label: string, xlsx_bg: string, xlsx_color: string}>
     */
    private const NON_WORK_META = [
        'wfh' => ['label' => 'WFH', 'xlsx_bg' => '#CCFBF1', 'xlsx_color' => '#0F766E'],
        'leave' => ['label' => 'Izin', 'xlsx_bg' => '#E0F2FE', 'xlsx_color' => '#0369A1'],
        'sick' => ['label' => 'Sakit', 'xlsx_bg' => '#EDE9FE', 'xlsx_color' => '#6D28D9'],
        'absent' => ['label' => 'Alpha', 'xlsx_bg' => '#FFE4E6', 'xlsx_color' => '#BE123C'],
        'holiday' => ['label' => 'Libur', 'xlsx_bg' => '#F5F5F5', 'xlsx_color' => '#525252'],
    ];

    /**
     * @return array{
     *     month: string,
     *     startMonth: string,
     *     endMonth: string,
     *     monthLabel: string,
     *     periodLabel: string,
     *     periodMonths: list<array{month: string, label: string, short_label: string}>,
     *     days: list<array{day: int, date: string, weekday: string, is_sunday: bool}>,
     *     filters: array{month: string, start_month: string, end_month: string, branch_id: string, department_id: string, search: string},
     *     branchName: ?string,
     *     departmentName: ?string,
     *     employees: LengthAwarePaginator<int, array<string, mixed>>|Collection<int, array<string, mixed>>,
     * }
     */
    public function build(Request $request, bool $paginate = true): array
    {
        $period = $this->resolvePeriod($request);
        $filters = $this->buildFilters($request, $period);
        $monthMeta = $this->buildMonthMeta($period['activeMonth']);

        $activeStart = Carbon::createFromFormat('Y-m-d', $period['activeMonth'].'-01')->startOfMonth();
        $activeEnd = $activeStart->copy()->endOfMonth();

        $query = $this->buildEmployeeQuery($filters, $activeStart, $activeEnd);
        $mapper = fn (Employee $employee): array => $this->mapEmployee($employee);

        $employees = $paginate
            ? $query->paginate(10)->withQueryString()->through($mapper)
            : $query->get()->map($mapper);

        [$branchName, $departmentName] = $this->resolveFilterLabels($filters);

        return [
            'month' => $period['activeMonth'],
            'startMonth' => $period['startMonth'],
            'endMonth' => $period['endMonth'],
            'monthLabel' => $monthMeta['monthLabel'],
            'periodLabel' => $period['periodLabel'],
            'periodMonths' => $period['periodMonths'],
            'days' => $monthMeta['days'],
            'filters' => $filters,
            'branchName' => $branchName,
            'departmentName' => $departmentName,
            'employees' => $employees,
        ];
    }

    /**
     * @return array{
     *     startMonth: string,
     *     endMonth: string,
     *     periodLabel: string,
     *     filters: array{month: string, start_month: string, end_month: string, branch_id: string, department_id: string, search: string},
     *     branchName: ?string,
     *     departmentName: ?string,
     *     sections: list<array{month: string, monthLabel: string, shortLabel: string, days: list<array{day: int, date: string, weekday: string, is_sunday: bool}>}>,
     *     employees: Collection<int, array<string, mixed>>,
     * }
     */
    public function buildForExport(Request $request): array
    {
        $period = $this->resolvePeriod($request);
        $filters = $this->buildFilters($request, $period);

        $rangeStart = Carbon::createFromFormat('Y-m-d', $period['startMonth'].'-01')->startOfMonth();
        $rangeEnd = Carbon::createFromFormat('Y-m-d', $period['endMonth'].'-01')->endOfMonth();

        $employees = $this->buildEmployeeQuery($filters, $rangeStart, $rangeEnd)
            ->get()
            ->map(fn (Employee $employee): array => $this->mapEmployee($employee));

        $sections = array_map(
            fn (array $item): array => $this->buildMonthMeta($item['month']),
            $period['periodMonths'],
        );

        [$branchName, $departmentName] = $this->resolveFilterLabels($filters);

        return [
            'startMonth' => $period['startMonth'],
            'endMonth' => $period['endMonth'],
            'periodLabel' => $period['periodLabel'],
            'filters' => $filters,
            'branchName' => $branchName,
            'departmentName' => $departmentName,
            'sections' => $sections,
            'employees' => $employees,
        ];
    }

    /**
     * @param  array{
     *     branchName?: ?string,
     *     departmentName?: ?string,
     *     employees: Collection<int, array<string, mixed>>,
     *     sections?: list<array{month: string, monthLabel: string, shortLabel?: string, days: list<array{day: int, date: string, weekday: string, is_sunday: bool}>}>,
     *     month?: string,
     *     monthLabel?: string,
     *     days?: list<array{day: int, date: string, weekday: string, is_sunday: bool}>,
     * }  $report
     */
    public function toXlsx(array $report): string
    {
        $sections = $report['sections'] ?? [[
            'month' => $report['month'] ?? now()->format('Y-m'),
            'monthLabel' => $report['monthLabel'] ?? now()->format('Y-m'),
            'shortLabel' => $report['monthLabel'] ?? 'Absensi Bulanan',
            'days' => $report['days'] ?? [],
        ]];

        $xlsx = new SimpleXLSXGen;
        $branchName = $report['branchName'] ?? null;
        $departmentName = $report['departmentName'] ?? null;
        $employees = $report['employees']->values();

        foreach ($sections as $sectionIndex => $section) {
            $days = $section['days'];
            $dayColumnCount = count($days);
            $summaryColumnCount = count(self::SUMMARY_META);
            $totalColumns = 2 + $dayColumnCount + $summaryColumnCount;
            $lastCol = SimpleXLSXGen::coord2cell($totalColumns - 1);

            $subtitleParts = ['Bulan: '.$section['monthLabel']];
            if ($branchName !== null) {
                $subtitleParts[] = 'Toko: '.$branchName;
            }
            if ($departmentName !== null) {
                $subtitleParts[] = 'Divisi: '.$departmentName;
            }

            $rows = [];
            $rows[] = ['<style font-size="13" height="24"><b>LAPORAN ABSENSI BULANAN - '.ExcelCell::escapeText((string) $section['monthLabel']).'</b></style>'];
            $rows[] = ['<style color="#52525B" height="18">'.ExcelCell::escapeText(implode(' | ', $subtitleParts)).'</style>'];

            $header = [
                '<style bgcolor="#F4F4F5" border="thin" height="28"><center><middle><b>No</b></middle></center></style>',
                '<style bgcolor="#F4F4F5" border="thin" height="28"><left><middle><b>Nama</b></middle></left></style>',
            ];

            foreach ($days as $dayMeta) {
                $bg = $dayMeta['is_sunday'] ? '#FEE2E2' : '#F4F4F5';
                $color = $dayMeta['is_sunday'] ? '#B91C1C' : '#18181B';
                $header[] = '<style bgcolor="'.$bg.'" color="'.$color.'" border="thin"><center><middle><wraptext><b>'.$dayMeta['day']."\n".$dayMeta['weekday'].'</b></wraptext></middle></center></style>';
            }

            foreach (self::SUMMARY_META as $meta) {
                $header[] = '<style bgcolor="'.$meta['xlsx_bg'].'" color="'.$meta['xlsx_color'].'" border="thin" height="28"><center><middle><b>'.$meta['label'].'</b></middle></center></style>';
            }
            $rows[] = $header;

            foreach ($employees as $index => $employee) {
                $row = [
                    '<style border="thin"><center><middle>'.($index + 1).'</middle></center></style>',
                    '<style border="thin"><left><middle><b>'.ExcelCell::escapeText((string) $employee['name']).'</b></middle></left></style>',
                ];

                /** @var array<string, array<string, mixed>> $dayMap */
                $dayMap = (array) $employee['days'];

                foreach ($days as $dayMeta) {
                    $cell = $dayMap[$dayMeta['date']] ?? null;
                    $sundayBg = $dayMeta['is_sunday'] ? '#F4F4F5' : '#FFFFFF';

                    if ($cell === null) {
                        if ($dayMeta['is_sunday']) {
                            $meta = self::NON_WORK_META['holiday'];
                            $row[] = '<style bgcolor="'.$meta['xlsx_bg'].'" color="'.$meta['xlsx_color'].'" border="thin"><center><middle><b>'.$meta['label'].'</b></middle></center></style>';

                            continue;
                        }

                        $row[] = '<style bgcolor="'.$sundayBg.'" color="#A1A1AA" border="thin"><center><middle>-</middle></center></style>';

                        continue;
                    }

                    $status = (string) ($cell['status'] ?? '');

                    if (isset(self::NON_WORK_META[$status])) {
                        $meta = self::NON_WORK_META[$status];
                        $row[] = '<style bgcolor="'.$meta['xlsx_bg'].'" color="'.$meta['xlsx_color'].'" border="thin"><center><middle><b>'.$meta['label'].'</b></middle></center></style>';

                        continue;
                    }

                    $checkIn = $this->formatShortTime($cell['check_in'] ?? null);
                    $checkOut = $this->formatShortTime($cell['check_out'] ?? null, '--:--');
                    $isLate = $status === 'late' || ((int) ($cell['late_seconds'] ?? 0)) > 0;
                    $isEarlyLeaving = $checkOut !== '--:--' && ((int) ($cell['early_leaving_seconds'] ?? 0)) > 0;
                    $textColor = ($isLate || $isEarlyLeaving) ? '#CA8A04' : '#18181B';

                    $row[] = '<style bgcolor="'.$sundayBg.'" color="'.$textColor.'" border="thin"><center><middle><wraptext><b>'.$checkIn."\n".$checkOut.'</b></wraptext></middle></center></style>';
                }

                $summary = self::summarizeMonth($dayMap, $days);
                foreach (self::SUMMARY_META as $meta) {
                    $count = $summary[$meta['key']];
                    $cellColor = $count > 0 ? $meta['xlsx_color'] : '#A1A1AA';
                    $cellBg = $count > 0 ? $meta['xlsx_bg'] : '#FFFFFF';
                    $row[] = '<style bgcolor="'.$cellBg.'" color="'.$cellColor.'" border="thin"><center><middle><b>'.$count.'</b></middle></center></style>';
                }

                $rows[] = $row;
            }

            $sheetTitle = count($sections) === 1
                ? 'Absensi Bulanan'
                : ($section['shortLabel'] ?? $section['month']);

            $xlsx->addSheet($rows, $sheetTitle);
            if ($sectionIndex === 0) {
                $firstMonth = $sections[0]['month'];
                $lastMonth = $sections[count($sections) - 1]['month'];
                $xlsx->setTitle(count($sections) === 1 ? 'Absensi Bulanan' : 'Laporan Absensi '.$firstMonth.' sd '.$lastMonth);
            }

            $xlsx->mergeCells('A1:'.$lastCol.'1')
                ->mergeCells('A2:'.$lastCol.'2')
                ->freezePanes('C4')
                ->setColWidth(0, 6)
                ->setColWidth(1, 24);

            for ($col = 2; $col < 2 + $dayColumnCount; $col++) {
                $xlsx->setColWidth($col, 8);
            }
            for ($col = 2 + $dayColumnCount; $col < $totalColumns; $col++) {
                $xlsx->setColWidth($col, 7);
            }
        }

        return (string) $xlsx;
    }

    /**
     * @return array{
     *     startMonth: string,
     *     endMonth: string,
     *     activeMonth: string,
     *     periodLabel: string,
     *     periodMonths: list<array{month: string, label: string, short_label: string}>,
     * }
     */
    private function resolvePeriod(Request $request): array
    {
        $parsedMonth = $this->parseMonth($request->query('month'));
        $parsedStart = $this->parseMonth($request->query('start_month'));
        $parsedEnd = $this->parseMonth($request->query('end_month'));

        if ($parsedStart === null && $parsedEnd === null) {
            $startMonth = $parsedMonth ?? now()->format('Y-m');
            $endMonth = $startMonth;
        } elseif ($parsedStart !== null && $parsedEnd === null) {
            $startMonth = $parsedStart;
            $endMonth = $parsedStart;
        } elseif ($parsedStart === null && $parsedEnd !== null) {
            $startMonth = $parsedEnd;
            $endMonth = $parsedEnd;
        } else {
            $startMonth = (string) $parsedStart;
            $endMonth = (string) $parsedEnd;
        }

        if ($startMonth > $endMonth) {
            [$startMonth, $endMonth] = [$endMonth, $startMonth];
        }

        $cursor = Carbon::createFromFormat('Y-m-d', $startMonth.'-01')->startOfMonth();
        $endCursor = Carbon::createFromFormat('Y-m-d', $endMonth.'-01')->startOfMonth();
        $maxCursor = $cursor->copy()->addMonths(self::MAX_PERIOD_MONTHS - 1);
        if ($endCursor->gt($maxCursor)) {
            $endCursor = $maxCursor;
            $endMonth = $endCursor->format('Y-m');
        }

        $periodMonths = [];
        for ($iter = $cursor->copy(); $iter->lte($endCursor); $iter->addMonth()) {
            $periodMonths[] = [
                'month' => $iter->format('Y-m'),
                'label' => self::MONTHS_ID[$iter->month - 1].' '.$iter->year,
                'short_label' => self::SHORT_MONTHS_ID[$iter->month - 1].' '.$iter->year,
            ];
        }

        $activeMonth = ($parsedMonth !== null && $parsedMonth >= $startMonth && $parsedMonth <= $endMonth)
            ? $parsedMonth
            : $startMonth;

        if (count($periodMonths) === 1) {
            $periodLabel = $periodMonths[0]['label'];
        } elseif ($cursor->year === $endCursor->year) {
            $periodLabel = self::MONTHS_ID[$cursor->month - 1].' – '.self::MONTHS_ID[$endCursor->month - 1].' '.$cursor->year;
        } else {
            $last = $periodMonths[count($periodMonths) - 1];
            $periodLabel = $periodMonths[0]['label'].' – '.$last['label'];
        }

        return [
            'startMonth' => $startMonth,
            'endMonth' => $endMonth,
            'activeMonth' => $activeMonth,
            'periodLabel' => $periodLabel,
            'periodMonths' => $periodMonths,
        ];
    }

    private function parseMonth(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $trimmed) === 1 ? $trimmed : null;
    }

    /**
     * @param  array{startMonth: string, endMonth: string, activeMonth: string}  $period
     * @return array{month: string, start_month: string, end_month: string, branch_id: string, department_id: string, search: string}
     */
    private function buildFilters(Request $request, array $period): array
    {
        return [
            'month' => $period['activeMonth'],
            'start_month' => $period['startMonth'],
            'end_month' => $period['endMonth'],
            'branch_id' => $request->query('branch_id') ? (string) $request->query('branch_id') : '',
            'department_id' => $request->query('department_id') ? (string) $request->query('department_id') : '',
            'search' => trim((string) $request->query('search', '')),
        ];
    }

    /**
     * @return array{
     *     month: string,
     *     monthLabel: string,
     *     shortLabel: string,
     *     days: list<array{day: int, date: string, weekday: string, is_sunday: bool}>,
     * }
     */
    private function buildMonthMeta(string $month): array
    {
        $monthStart = Carbon::createFromFormat('Y-m-d', $month.'-01')->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();

        $days = [];
        for ($cursor = $monthStart->copy(); $cursor->lte($monthEnd); $cursor->addDay()) {
            $days[] = [
                'day' => $cursor->day,
                'date' => $cursor->toDateString(),
                'weekday' => self::WEEKDAYS_ID[$cursor->dayOfWeek],
                'is_sunday' => $cursor->isSunday(),
            ];
        }

        return [
            'month' => $month,
            'monthLabel' => self::MONTHS_ID[$monthStart->month - 1].' '.$monthStart->year,
            'shortLabel' => self::SHORT_MONTHS_ID[$monthStart->month - 1].' '.$monthStart->year,
            'days' => $days,
        ];
    }

    /**
     * @param  array{branch_id: string, department_id: string, search: string}  $filters
     */
    private function buildEmployeeQuery(array $filters, Carbon $rangeStart, Carbon $rangeEnd)
    {
        return Employee::query()
            ->where('status', EmployeeStatus::Active)
            ->with([
                'branch:id,name',
                'department:id,name',
                'attendances' => fn ($attendanceQuery) => $attendanceQuery->whereBetween('work_date', [
                    $rangeStart->toDateString(),
                    $rangeEnd->toDateString(),
                ]),
            ])
            ->when($filters['branch_id'] !== '', fn ($q) => $q->where('branch_id', $filters['branch_id']))
            ->when($filters['department_id'] !== '', fn ($q) => $q->where('department_id', $filters['department_id']))
            ->when($filters['search'] !== '', fn ($q) => $q->where(function ($searchQuery) use ($filters): void {
                $search = $filters['search'];
                $searchQuery->where('name', 'like', "%{$search}%")
                    ->orWhere('employee_number', 'like', "%{$search}%");
            }))
            ->orderBy('name');
    }

    /**
     * @return array<string, mixed>
     */
    private function mapEmployee(Employee $employee): array
    {
        $dayMap = [];

        foreach ($employee->attendances as $attendance) {
            $dayMap[$attendance->work_date->toDateString()] = [
                'status' => $attendance->status->value,
                'check_in' => $attendance->check_in,
                'check_out' => $attendance->check_out,
                'late_seconds' => $attendance->late_seconds,
                'early_leaving_seconds' => $attendance->early_leaving_seconds,
                'notes' => $attendance->notes,
            ];
        }

        return [
            'id' => $employee->id,
            'employee_number' => $employee->employee_number,
            'name' => $employee->name,
            'branch_name' => $employee->branch?->name,
            'department_name' => $employee->department?->name,
            'days' => (object) $dayMap,
        ];
    }

    /**
     * @param  array{branch_id: string, department_id: string}  $filters
     * @return array{0: ?string, 1: ?string}
     */
    private function resolveFilterLabels(array $filters): array
    {
        $branchName = $filters['branch_id'] !== ''
            ? Branch::query()->whereKey($filters['branch_id'])->value('name')
            : null;
        $departmentName = $filters['department_id'] !== ''
            ? Department::query()->whereKey($filters['department_id'])->value('name')
            : null;

        return [
            is_string($branchName) ? $branchName : null,
            is_string($departmentName) ? $departmentName : null,
        ];
    }

    private function formatShortTime(mixed $value, string $fallback = '--:--'): string
    {
        if (! is_string($value) || trim($value) === '') {
            return $fallback;
        }

        return substr(trim($value), 0, 5);
    }
}
