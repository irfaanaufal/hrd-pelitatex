<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\PagePermission;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\User;
use App\Services\AutoAlphaAttendanceService;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(
        private readonly AutoAlphaAttendanceService $autoAlpha,
    ) {}

    /**
     * @var list<string>
     */
    private const ATTENDANCE_STATUSES = [
        'present',
        'late',
        'wfh',
        'absent',
        'leave',
        'sick',
        'holiday',
    ];

    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        if ($user->hasLevel(3)) {
            if (! $user->canAccessPage(PagePermission::DashboardView)) {
                $fallbackRoute = $user->firstAllowedRouteName();

                if ($fallbackRoute !== null && $fallbackRoute !== 'dashboard') {
                    return to_route($fallbackRoute);
                }

                if ($user->canManageAccess()) {
                    return to_route('users.index');
                }

                abort(403, 'Anda belum memiliki hak akses ke halaman mana pun.');
            }

            $this->autoAlpha->ensureTodayMarkedIfPastCutoff();

            return $this->adminDashboard($request);
        }

        return $this->personalDashboard($user);
    }

    private function adminDashboard(Request $request): Response
    {
        $today = now()->toDateString();
        $periodFilter = $this->resolvePeriodWindow($request);
        $period = $periodFilter['period'];
        $startDate = $periodFilter['start'];
        $endDate = $periodFilter['end'];

        $composition = $period === 'today'
            ? $this->periodComposition(CarbonImmutable::parse($today), CarbonImmutable::parse($today))
            : $this->periodComposition($startDate, $endDate);

        $employeesTotal = Employee::query()
            ->where('status', EmployeeStatus::Active)
            ->count();

        $presentInPeriod = $composition['present'] + $composition['late'] + $composition['wfh'];
        $unpresentInPeriod = $composition['absent'] + $composition['leave'] + $composition['sick'];
        $workRecordsTotal = $presentInPeriod + $unpresentInPeriod;

        if ($period === 'today') {
            $attendanceRate = $employeesTotal > 0
                ? (int) round(($presentInPeriod / $employeesTotal) * 100)
                : 0;
        } else {
            $attendanceRate = $workRecordsTotal > 0
                ? (int) round(($presentInPeriod / $workRecordsTotal) * 100)
                : 0;
        }

        $absencesQuery = Attendance::query()
            ->with('employee:id,name,employee_number')
            ->whereIn('status', [
                AttendanceStatus::Leave,
                AttendanceStatus::Sick,
                AttendanceStatus::Absent,
            ]);

        if ($period === 'today') {
            $absencesQuery->whereDate('work_date', $today)->latest('id');
        } else {
            $absencesQuery
                ->whereDate('work_date', '>=', $startDate->toDateString())
                ->whereDate('work_date', '<=', $endDate->toDateString())
                ->latest('work_date')
                ->latest('id');
        }

        $todayAbsences = $absencesQuery->limit(3)->get();

        $departmentCounts = Department::query()
            ->withCount([
                'employees' => fn ($query) => $query->where('status', EmployeeStatus::Active),
            ])
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $branchCounts = Branch::query()
            ->withCount([
                'employees' => fn ($query) => $query->where('status', EmployeeStatus::Active),
            ])
            ->orderBy('name')
            ->get(['id', 'name']);

        $stats = [
            'employees_total' => $employeesTotal,
            'present_today' => $presentInPeriod,
            'late_today' => $composition['late'],
            'wfh_today' => $composition['wfh'],
            'absent_today' => $composition['absent'],
            'leave_today' => $composition['leave'],
            'sick_today' => $composition['sick'],
            'unpresent_today' => $unpresentInPeriod,
            'attendance_rate' => $attendanceRate,
            'work_records_total' => $workRecordsTotal,
            'unrecorded_today' => $this->unrecordedTodayCount($today),
            'branches_total' => $branchCounts->count(),
            'departments_total' => $departmentCounts->count(),
        ];

        $attendanceTrend = $this->attendanceTrend($branchCounts, $period, $startDate, $endDate);

        return Inertia::render('dashboard', [
            'isAdmin' => true,
            'stats' => $stats,
            'todayAbsences' => $todayAbsences,
            'departmentCounts' => $departmentCounts,
            'branchCounts' => $branchCounts,
            'attendanceTrend' => $attendanceTrend['points'],
            'trendBranches' => $attendanceTrend['branches'],
            'todayComposition' => $composition,
            'periodFilter' => [
                'period' => $periodFilter['period'],
                'month' => $periodFilter['month'],
                'label' => $periodFilter['label'],
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
            ],
            'employee' => null,
            'myAttendance' => null,
            'monthSummary' => null,
        ]);
    }

    private function unrecordedTodayCount(string $today): int
    {
        return Employee::query()
            ->where('status', EmployeeStatus::Active)
            ->whereDoesntHave('attendances', fn ($query) => $query->whereDate('work_date', $today))
            ->count();
    }

    /**
     * @param  Collection<int, Branch>  $branches
     * @return array{
     *     points: list<array<string, int|string>>,
     *     branches: list<array{id: int, name: string, key: string}>
     * }
     */
    private function attendanceTrend(
        $branches,
        string $period,
        CarbonImmutable $startDate,
        CarbonImmutable $endDate,
    ): array {
        $trendBranches = array_values(
            $branches
                ->map(fn (Branch $branch): array => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                    'key' => 'branch_'.$branch->id,
                ])
                ->all(),
        );

        if ($period === 'today') {
            $dates = [];
            $cursor = now()->startOfDay()->toImmutable();

            while (count($dates) < 7) {
                if (! $cursor->isSunday()) {
                    $dates[] = $cursor;
                }

                $cursor = $cursor->subDay();
            }

            $dates = array_reverse($dates);
            $counts = $this->branchAttendanceCounts($dates[0], $dates[6]);

            $points = array_map(function (CarbonInterface $date) use ($counts, $trendBranches): array {
                $branchTotals = [];

                foreach ($trendBranches as $branch) {
                    $branchTotals[$branch['key']] = $counts[$date->toDateString()][$branch['id']] ?? 0;
                }

                return [
                    'date' => $date->toDateString(),
                    'label' => ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][$date->dayOfWeek],
                    ...$branchTotals,
                ];
            }, $dates);

            return [
                'points' => $points,
                'branches' => $trendBranches,
            ];
        }

        $counts = $this->branchAttendanceCounts($startDate, $endDate);

        if ($period === '1m') {
            $dates = [];
            $cursor = $startDate;

            while ($cursor->lessThanOrEqualTo($endDate)) {
                if (! $cursor->isSunday()) {
                    $dates[] = $cursor;
                }

                $cursor = $cursor->addDay();
            }

            $points = array_map(function (CarbonImmutable $date) use ($counts, $trendBranches): array {
                $branchTotals = [];

                foreach ($trendBranches as $branch) {
                    $branchTotals[$branch['key']] = $counts[$date->toDateString()][$branch['id']] ?? 0;
                }

                return [
                    'date' => $date->toDateString(),
                    'label' => (string) $date->day,
                    'tooltip_label' => $this->formatShortDate($date),
                    ...$branchTotals,
                ];
            }, $dates);

            return [
                'points' => $points,
                'branches' => $trendBranches,
            ];
        }

        // Group 3-month window into weekly buckets so the chart curve stays legible.
        $points = [];
        $cursor = $startDate;

        while ($cursor->lessThanOrEqualTo($endDate)) {
            $bucketStart = $cursor;
            $bucketEnd = $cursor->endOfWeek(CarbonInterface::SUNDAY)->startOfDay();

            if ($bucketEnd->greaterThan($endDate)) {
                $bucketEnd = $endDate;
            }

            $branchTotals = [];

            foreach ($trendBranches as $branch) {
                $branchTotals[$branch['key']] = 0;
            }

            $day = $bucketStart;
            while ($day->lessThanOrEqualTo($bucketEnd)) {
                $dayKey = $day->toDateString();
                foreach ($trendBranches as $branch) {
                    $branchTotals[$branch['key']] += $counts[$dayKey][$branch['id']] ?? 0;
                }
                $day = $day->addDay();
            }

            $points[] = [
                'date' => $bucketStart->toDateString(),
                'label' => $this->formatDayMonth($bucketStart),
                'tooltip_label' => $this->formatDayMonth($bucketStart).' – '.$this->formatShortDate($bucketEnd),
                ...$branchTotals,
            ];

            $cursor = $bucketEnd->addDay();
        }

        return [
            'points' => $points,
            'branches' => $trendBranches,
        ];
    }

    /**
     * @return array<string, array<int, int>>
     */
    private function branchAttendanceCounts(CarbonImmutable $startDate, CarbonImmutable $endDate): array
    {
        /** @var array<string, array<int, int>> $counts */
        $counts = [];

        Attendance::query()
            ->toBase()
            ->join('employees', 'attendances.employee_id', '=', 'employees.id')
            ->selectRaw('attendances.work_date, employees.branch_id, COUNT(*) as total')
            ->whereNotNull('employees.branch_id')
            ->whereIn('attendances.status', [
                AttendanceStatus::Present->value,
                AttendanceStatus::Late->value,
                AttendanceStatus::Wfh->value,
            ])
            ->whereDate('attendances.work_date', '>=', $startDate->toDateString())
            ->whereDate('attendances.work_date', '<=', $endDate->toDateString())
            ->groupBy('attendances.work_date', 'employees.branch_id')
            ->get()
            ->each(function (object $row) use (&$counts): void {
                $record = (array) $row;
                $date = substr((string) $record['work_date'], 0, 10);
                $branchId = (int) $record['branch_id'];

                $counts[$date][$branchId] = (int) $record['total'];
            });

        return $counts;
    }

    /**
     * @return array<string, int>
     */
    private function periodComposition(CarbonImmutable $startDate, CarbonImmutable $endDate): array
    {
        $composition = array_fill_keys(self::ATTENDANCE_STATUSES, 0);

        Attendance::query()
            ->toBase()
            ->selectRaw('status, COUNT(*) as total')
            ->whereDate('work_date', '>=', $startDate->toDateString())
            ->whereDate('work_date', '<=', $endDate->toDateString())
            ->groupBy('status')
            ->get()
            ->each(function (object $row) use (&$composition): void {
                $record = (array) $row;
                $status = (string) $record['status'];

                if (array_key_exists($status, $composition)) {
                    $composition[$status] = (int) $record['total'];
                }
            });

        return $composition;
    }

    /**
     * @return array{period: 'today'|'1m'|'3m', month: string, label: string, start: CarbonImmutable, end: CarbonImmutable}
     */
    private function resolvePeriodWindow(Request $request): array
    {
        $rawPeriod = $request->query('period');
        $period = match ($rawPeriod) {
            '1m', '3m' => $rawPeriod,
            default => 'today',
        };

        $rawMonth = (string) $request->query('month', '');
        $month = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $rawMonth) === 1
            ? $rawMonth
            : now()->format('Y-m');

        if ($period === 'today') {
            $today = now()->toImmutable();

            return [
                'period' => 'today',
                'month' => $month,
                'label' => 'Hari Ini',
                'start' => $today->startOfDay(),
                'end' => $today->endOfDay(),
            ];
        }

        $anchor = CarbonImmutable::createFromFormat('Y-m', $month)?->startOfMonth()
            ?? now()->startOfMonth()->toImmutable();

        if ($period === '1m') {
            return [
                'period' => '1m',
                'month' => $month,
                'label' => $this->formatFullMonth($anchor),
                'start' => $anchor->startOfMonth(),
                'end' => $anchor->endOfMonth(),
            ];
        }

        $start = $anchor->subMonths(2)->startOfMonth();
        $end = $anchor->endOfMonth();

        return [
            'period' => '3m',
            'month' => $month,
            'label' => $this->formatThreeMonthRange($start, $end),
            'start' => $start,
            'end' => $end,
        ];
    }

    private function formatFullMonth(CarbonImmutable $date): string
    {
        $months = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        return ($months[$date->month] ?? '').' '.$date->year;
    }

    private function formatShortMonth(CarbonImmutable $date): string
    {
        $months = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];

        return $months[$date->month] ?? '';
    }

    private function formatDayMonth(CarbonImmutable $date): string
    {
        return $date->day.' '.$this->formatShortMonth($date);
    }

    private function formatShortDate(CarbonImmutable $date): string
    {
        return $this->formatDayMonth($date).' '.$date->year;
    }

    private function formatThreeMonthRange(CarbonImmutable $start, CarbonImmutable $end): string
    {
        $startMonth = $this->formatShortMonth($start);
        $endMonth = $this->formatShortMonth($end);

        if ($start->year === $end->year) {
            return "{$startMonth} – {$endMonth} {$end->year}";
        }

        return "{$startMonth} {$start->year} – {$endMonth} {$end->year}";
    }

    private function personalDashboard(User $user): Response
    {
        $employee = $user->employee()
            ->with(['department:id,name,code', 'position:id,name'])
            ->first();

        if ($employee === null) {
            return Inertia::render('dashboard', [
                'isAdmin' => false,
                'stats' => null,
                'todayAbsences' => [],
                'departmentCounts' => [],
                'branchCounts' => [],
                'attendanceTrend' => [],
                'trendBranches' => [],
                'todayComposition' => null,
                'periodFilter' => null,
                'employee' => null,
                'myAttendance' => null,
                'monthSummary' => null,
            ]);
        }

        $myAttendance = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', now()->toDateString())
            ->first();

        $monthAttendances = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereBetween('work_date', [
                now()->startOfMonth()->toDateString(),
                now()->endOfMonth()->toDateString(),
            ])
            ->get();

        $monthSummary = [
            'present' => $monthAttendances->where('status', AttendanceStatus::Present)->count(),
            'wfh' => $monthAttendances->where('status', AttendanceStatus::Wfh)->count(),
            'late' => $monthAttendances->where('status', AttendanceStatus::Late)->count(),
            'absent' => $monthAttendances->where('status', AttendanceStatus::Absent)->count(),
            'sick' => $monthAttendances->where('status', AttendanceStatus::Sick)->count(),
            'leave' => $monthAttendances->where('status', AttendanceStatus::Leave)->count(),
        ];

        return Inertia::render('dashboard', [
            'isAdmin' => false,
            'stats' => null,
            'todayAbsences' => [],
            'departmentCounts' => [],
            'branchCounts' => [],
            'attendanceTrend' => [],
            'trendBranches' => [],
            'todayComposition' => null,
            'periodFilter' => null,
            'employee' => $employee,
            'myAttendance' => $myAttendance,
            'monthSummary' => $monthSummary,
        ]);
    }
}
