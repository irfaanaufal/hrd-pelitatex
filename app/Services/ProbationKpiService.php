<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\ProbationReview;
use App\Models\ProbationReviewScore;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ProbationKpiService
{
    /**
     * @var array<string, array{label: string, description: string, weight: int}>
     */
    public const CRITERIA = [
        'work_quality' => [
            'label' => 'Kualitas & Ketelitian Kerja',
            'description' => 'Kerapihan, ketelitian, dan akurasi hasil pekerjaan sehari-hari.',
            'weight' => 15,
        ],
        'productivity' => [
            'label' => 'Produktivitas & Pencapaian Target',
            'description' => 'Kecepatan menyelesaikan tugas harian dan pencapaian target divisi/toko.',
            'weight' => 20,
        ],
        'sop_adaptability' => [
            'label' => 'Pemahaman SOP & Daya Adaptasi',
            'description' => 'Kecepatan memahami alur kerja serta kepatuhan terhadap aturan perusahaan.',
            'weight' => 15,
        ],
        'initiative' => [
            'label' => 'Inisiatif & Tanggung Jawab',
            'description' => 'Kemandirian menangani kendala dan rasa memiliki terhadap tugas.',
            'weight' => 10,
        ],
        'teamwork_attitude' => [
            'label' => 'Sikap Kerja & Kerja Sama Tim',
            'description' => 'Etika komunikasi, disiplin sikap, dan kolaborasi dengan rekan maupun atasan.',
            'weight' => 10,
        ],
    ];

    /**
     * @var list<string>
     */
    private const SHORT_MONTHS_ID = [
        'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];

    /**
     * @return list<array{key: string, label: string, description: string, weight: int}>
     */
    public function criteriaDefinitions(): array
    {
        $items = [];

        foreach (self::CRITERIA as $key => $meta) {
            $items[] = [
                'key' => $key,
                'label' => $meta['label'],
                'description' => $meta['description'],
                'weight' => $meta['weight'],
            ];
        }

        return $items;
    }

    /**
     * @return array<string, mixed>
     */
    public function buildIndexData(Request $request, int $perPage = 8): array
    {
        $filters = $this->extractFilters($request);

        $employees = Employee::query()
            ->with([
                'branch:id,name',
                'department:id,name',
                'position:id,name',
                'probationReviews' => fn ($query) => $query
                    ->with(['scores', 'evaluator:id,name', 'finalizer:id,name'])
                    ->orderBy('month_number'),
            ])
            ->where(function ($query): void {
                $query->where(function ($probQuery): void {
                    $probQuery->where('employment_type', EmploymentType::Probation)
                        ->where('status', EmployeeStatus::Active);
                })->orWhereHas('probationReviews', function ($reviewQuery): void {
                    $reviewQuery->whereNotNull('promoted_at');
                });
            })
            ->latest('id')
            ->get();

        $allRows = $employees->map(fn (Employee $employee): array => $this->buildEmployeeRow($employee));
        $filteredRows = $this->applyFilters($allRows, $filters);

        $page = max(1, (int) $request->query('page', 1));
        $paginator = new LengthAwarePaginator(
            $filteredRows->forPage($page, $perPage)->values(),
            $filteredRows->count(),
            $perPage,
            $page,
            [
                'path' => $request->url(),
                'query' => $request->query(),
            ],
        );

        return [
            'employees' => $paginator,
            'filters' => $filters,
            'summary' => $this->summarizeRows($filteredRows),
            'criteria' => $this->criteriaDefinitions(),
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'departments' => Department::query()->orderBy('name')->get(['id', 'branch_id', 'name']),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveEvaluation(
        Employee $employee,
        int $monthNumber,
        array $payload,
        User $actor,
        bool $finalize = false,
    ): ProbationReview {
        $windows = $this->resolveMonthWindows($employee);
        $window = $windows[$monthNumber];

        $objective = $this->computeObjectiveStats($employee, $window['period_start'], $window['period_end']);

        $scoreRows = [];
        $qualitativeWeighted = 0.0;

        /** @var array<int, array{criterion_key: string, score: int, notes?: ?string}> $submittedScores */
        $submittedScores = $payload['scores'] ?? [];
        $indexedScores = collect($submittedScores)->keyBy('criterion_key');

        foreach (self::CRITERIA as $key => $meta) {
            $entry = $indexedScores->get($key);
            $rating = max(1, min(5, (int) ($entry['score'] ?? 3)));
            $weighted = round(($rating / 5) * $meta['weight'], 2);
            $qualitativeWeighted += $weighted;

            $scoreRows[] = [
                'criterion_key' => $key,
                'criterion_label' => $meta['label'],
                'weight' => $meta['weight'],
                'score' => $rating,
                'weighted_score' => $weighted,
                'notes' => isset($entry['notes']) && trim((string) $entry['notes']) !== ''
                    ? trim((string) $entry['notes'])
                    : null,
            ];
        }

        $qualitativeWeighted = round($qualitativeWeighted, 2);
        $totalScore = round($objective['objective_weighted_score'] + $qualitativeWeighted, 2);
        $recommendation = $this->resolveRecommendation($totalScore);

        return DB::transaction(function () use (
            $employee,
            $monthNumber,
            $window,
            $objective,
            $qualitativeWeighted,
            $totalScore,
            $recommendation,
            $payload,
            $actor,
            $finalize,
            $scoreRows,
        ): ProbationReview {
            $review = ProbationReview::query()->updateOrCreate(
                [
                    'employee_id' => $employee->id,
                    'month_number' => $monthNumber,
                ],
                [
                    'period_start' => $window['period_start']->toDateString(),
                    'period_end' => $window['period_end']->toDateString(),
                    'status' => $finalize ? ProbationReview::STATUS_FINAL : ProbationReview::STATUS_DRAFT,
                    'working_days' => $objective['working_days'],
                    'present_days' => $objective['present_days'],
                    'late_days' => $objective['late_days'],
                    'wfh_days' => $objective['wfh_days'],
                    'leave_days' => $objective['leave_days'],
                    'sick_days' => $objective['sick_days'],
                    'absent_days' => $objective['absent_days'],
                    'early_leave_days' => $objective['early_leave_days'],
                    'attendance_score' => $objective['attendance_score'],
                    'discipline_score' => $objective['discipline_score'],
                    'objective_weighted_score' => $objective['objective_weighted_score'],
                    'qualitative_weighted_score' => $qualitativeWeighted,
                    'total_score' => $totalScore,
                    'recommendation' => $recommendation,
                    'strengths' => $this->nullableTrim($payload['strengths'] ?? null),
                    'improvements' => $this->nullableTrim($payload['improvements'] ?? null),
                    'notes' => $this->nullableTrim($payload['notes'] ?? null),
                    'evaluated_by' => $actor->id,
                    'finalized_by' => $finalize ? $actor->id : null,
                    'finalized_at' => $finalize ? now() : null,
                ],
            );

            foreach ($scoreRows as $scoreRow) {
                ProbationReviewScore::query()->updateOrCreate(
                    [
                        'probation_review_id' => $review->id,
                        'criterion_key' => $scoreRow['criterion_key'],
                    ],
                    $scoreRow,
                );
            }

            return $review->load(['scores', 'evaluator:id,name', 'finalizer:id,name']);
        });
    }

    public function reopenEvaluation(ProbationReview $review): void
    {
        $review->update([
            'status' => ProbationReview::STATUS_DRAFT,
            'finalized_by' => null,
            'finalized_at' => null,
        ]);
    }

    public function promoteToPermanent(
        Employee $employee,
        ?float $newBasicSalary,
        User $actor,
        ?string $notes = null,
    ): void {
        DB::transaction(function () use ($employee, $newBasicSalary, $actor, $notes): void {
            $updateEmployee = [
                'employment_type' => EmploymentType::Permanent,
            ];

            if ($newBasicSalary !== null && $newBasicSalary >= 0) {
                $updateEmployee['basic_salary'] = round($newBasicSalary, 2);
            }

            $employee->update($updateEmployee);

            $now = now();
            $reviews = ProbationReview::query()
                ->where('employee_id', $employee->id)
                ->orderByDesc('month_number')
                ->get();

            if ($reviews->isEmpty()) {
                $windows = $this->resolveMonthWindows($employee);
                $window = $windows[1];
                $objective = $this->computeObjectiveStats($employee, $window['period_start'], $window['period_end']);

                ProbationReview::query()->create([
                    'employee_id' => $employee->id,
                    'month_number' => 1,
                    'period_start' => $window['period_start']->toDateString(),
                    'period_end' => $window['period_end']->toDateString(),
                    'status' => ProbationReview::STATUS_FINAL,
                    'working_days' => $objective['working_days'],
                    'present_days' => $objective['present_days'],
                    'late_days' => $objective['late_days'],
                    'wfh_days' => $objective['wfh_days'],
                    'leave_days' => $objective['leave_days'],
                    'sick_days' => $objective['sick_days'],
                    'absent_days' => $objective['absent_days'],
                    'early_leave_days' => $objective['early_leave_days'],
                    'attendance_score' => $objective['attendance_score'],
                    'discipline_score' => $objective['discipline_score'],
                    'objective_weighted_score' => $objective['objective_weighted_score'],
                    'qualitative_weighted_score' => 0,
                    'total_score' => $objective['objective_weighted_score'],
                    'recommendation' => ProbationReview::RECOMMEND_PASS,
                    'final_decision' => ProbationReview::DECISION_PROMOTED,
                    'notes' => $this->nullableTrim($notes) ?? 'Diangkat menjadi Karyawan Tetap.',
                    'evaluated_by' => $actor->id,
                    'finalized_by' => $actor->id,
                    'finalized_at' => $now,
                    'promoted_at' => $now,
                ]);

                return;
            }

            $latest = $reviews->first();

            if ($latest !== null) {
                $latest->update([
                    'final_decision' => ProbationReview::DECISION_PROMOTED,
                    'promoted_at' => $now,
                    'notes' => $this->nullableTrim($notes) ?? $latest->notes,
                ]);
            }
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function buildReportPdfData(Employee $employee): array
    {
        $employee->load([
            'branch:id,name',
            'department:id,name',
            'position:id,name',
            'probationReviews' => fn ($query) => $query
                ->with(['scores', 'evaluator:id,name', 'finalizer:id,name'])
                ->orderBy('month_number'),
        ]);

        $row = $this->buildEmployeeRow($employee);

        $latestScoredMonth = collect($row['months'])
            ->filter(fn (array $month): bool => $month['review'] !== null && count($month['review']['scores']) > 0)
            ->sortByDesc('month_number')
            ->first();

        return [
            'employee' => $employee,
            'row' => $row,
            'criteria' => $this->criteriaDefinitions(),
            'latestScoredMonth' => $latestScoredMonth,
            'logoDataUri' => $this->logoDataUri(),
            'generatedAt' => now()->format('d/m/Y H:i'),
        ];
    }

    /**
     * @return array<int, array{month_number: int, period_start: CarbonImmutable, period_end: CarbonImmutable, label: string}>
     */
    public function resolveMonthWindows(Employee $employee): array
    {
        $joinDate = CarbonImmutable::parse($employee->join_date ?? now())->startOfDay();
        $windows = [];

        for ($month = 1; $month <= 3; $month++) {
            $start = $joinDate->addMonthsNoOverflow($month - 1);
            $end = $joinDate->addMonthsNoOverflow($month)->subDay();

            $windows[$month] = [
                'month_number' => $month,
                'period_start' => $start,
                'period_end' => $end,
                'label' => $this->formatDateRangeLabel($start, $end),
            ];
        }

        return $windows;
    }

    /**
     * @return array<string, mixed>
     */
    public function computeObjectiveStats(
        Employee $employee,
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
    ): array {
        $today = CarbonImmutable::today();
        $effectiveEnd = $periodEnd->gt($today) ? $today : $periodEnd;

        if ($effectiveEnd->lt($periodStart)) {
            return [
                'has_started' => false,
                'working_days' => 0,
                'present_days' => 0,
                'late_days' => 0,
                'wfh_days' => 0,
                'leave_days' => 0,
                'sick_days' => 0,
                'absent_days' => 0,
                'early_leave_days' => 0,
                'paid_days' => 0,
                'attendance_score' => 100.0,
                'discipline_score' => 100.0,
                'objective_weighted_score' => 30.0,
            ];
        }

        $attendances = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', '>=', $periodStart->toDateString())
            ->whereDate('work_date', '<=', $effectiveEnd->toDateString())
            ->get(['work_date', 'status', 'early_leaving_seconds']);

        $counts = [
            AttendanceStatus::Present->value => 0,
            AttendanceStatus::Late->value => 0,
            AttendanceStatus::Wfh->value => 0,
            AttendanceStatus::Leave->value => 0,
            AttendanceStatus::Sick->value => 0,
            AttendanceStatus::Absent->value => 0,
            AttendanceStatus::Holiday->value => 0,
        ];

        $holidayDates = [];
        $earlyLeaveDays = 0;

        foreach ($attendances as $attendance) {
            $statusValue = $attendance->status instanceof AttendanceStatus
                ? $attendance->status->value
                : (string) $attendance->status;

            if (isset($counts[$statusValue])) {
                $counts[$statusValue]++;
            }

            if ($statusValue === AttendanceStatus::Holiday->value) {
                $holidayDates[(string) $attendance->work_date->toDateString()] = true;
            }

            if ((int) $attendance->early_leaving_seconds > 0) {
                $earlyLeaveDays++;
            }
        }

        $workingDays = 0;

        for ($cursor = $periodStart; $cursor->lte($effectiveEnd); $cursor = $cursor->addDay()) {
            if ($cursor->isSunday() || isset($holidayDates[$cursor->toDateString()])) {
                continue;
            }

            $workingDays++;
        }

        $presentDays = $counts[AttendanceStatus::Present->value];
        $lateDays = $counts[AttendanceStatus::Late->value];
        $wfhDays = $counts[AttendanceStatus::Wfh->value];
        $absentDays = $counts[AttendanceStatus::Absent->value];
        $paidDays = $presentDays + $lateDays + $wfhDays;

        $attendanceScore = $workingDays > 0
            ? min(100.0, round(($paidDays / $workingDays) * 100, 2))
            : 100.0;

        $penalty = ($absentDays * 25) + ($lateDays * 5) + ($earlyLeaveDays * 3);
        $disciplineScore = max(0.0, round(100.0 - $penalty, 2));
        $objectiveWeighted = round(($attendanceScore * 0.20) + ($disciplineScore * 0.10), 2);

        return [
            'has_started' => true,
            'working_days' => $workingDays,
            'present_days' => $presentDays,
            'late_days' => $lateDays,
            'wfh_days' => $wfhDays,
            'leave_days' => $counts[AttendanceStatus::Leave->value],
            'sick_days' => $counts[AttendanceStatus::Sick->value],
            'absent_days' => $absentDays,
            'early_leave_days' => $earlyLeaveDays,
            'paid_days' => $paidDays,
            'attendance_score' => $attendanceScore,
            'discipline_score' => $disciplineScore,
            'objective_weighted_score' => $objectiveWeighted,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildEmployeeRow(Employee $employee): array
    {
        $joinDate = CarbonImmutable::parse($employee->join_date ?? now())->startOfDay();
        $windows = $this->resolveMonthWindows($employee);
        $probationEnd = $windows[3]['period_end'];

        $totalDays = max(1, $joinDate->diffInDays($probationEnd) + 1);
        $today = CarbonImmutable::today();
        $elapsedDays = $today->lt($joinDate)
            ? 0
            : min($totalDays, $joinDate->diffInDays($today) + 1);

        $reviewsByMonth = $employee->probationReviews->keyBy('month_number');
        $months = [];
        $finalScores = [];
        $draftScores = [];
        $hasDisciplineWarning = false;

        foreach ($windows as $monthNumber => $window) {
            /** @var ProbationReview|null $review */
            $review = $reviewsByMonth->get($monthNumber);
            $liveObjective = $this->computeObjectiveStats($employee, $window['period_start'], $window['period_end']);

            if ($review !== null && $review->status === ProbationReview::STATUS_FINAL) {
                $objective = [
                    'has_started' => true,
                    'working_days' => $review->working_days,
                    'present_days' => $review->present_days,
                    'late_days' => $review->late_days,
                    'wfh_days' => $review->wfh_days,
                    'leave_days' => $review->leave_days,
                    'sick_days' => $review->sick_days,
                    'absent_days' => $review->absent_days,
                    'early_leave_days' => $review->early_leave_days,
                    'paid_days' => $review->present_days + $review->late_days + $review->wfh_days,
                    'attendance_score' => (float) $review->attendance_score,
                    'discipline_score' => (float) $review->discipline_score,
                    'objective_weighted_score' => (float) $review->objective_weighted_score,
                ];
            } else {
                $objective = $liveObjective;
            }

            if ($objective['absent_days'] >= 3) {
                $hasDisciplineWarning = true;
            }

            if ($review !== null) {
                $recalculatedTotal = $review->status === ProbationReview::STATUS_FINAL
                    ? (float) $review->total_score
                    : round($objective['objective_weighted_score'] + (float) $review->qualitative_weighted_score, 2);

                if ($review->status === ProbationReview::STATUS_FINAL) {
                    $finalScores[] = $recalculatedTotal;
                } else {
                    $draftScores[] = $recalculatedTotal;
                }
            }

            $months[] = [
                'month_number' => $monthNumber,
                'period_start' => $window['period_start']->toDateString(),
                'period_end' => $window['period_end']->toDateString(),
                'label' => $window['label'],
                'has_started' => $liveObjective['has_started'],
                'objective' => $objective,
                'review' => $review !== null ? $this->serializeReview($review, $objective['objective_weighted_score']) : null,
            ];
        }

        $scorePool = $finalScores !== [] ? $finalScores : $draftScores;
        $averageScore = $scorePool !== []
            ? round(array_sum($scorePool) / count($scorePool), 2)
            : null;

        $isPromoted = $employee->employment_type === EmploymentType::Permanent
            || $employee->probationReviews->contains(fn (ProbationReview $review): bool => $review->promoted_at !== null);

        $isReady = ! $isPromoted && ($elapsedDays >= 75 || count($finalScores) === 3);

        $recommendation = $averageScore !== null
            ? $this->resolveRecommendation($averageScore)
            : null;

        $cumulativeAttendance = $this->computeObjectiveStats($employee, $joinDate, $probationEnd);

        return [
            'employee_id' => $employee->id,
            'employee_number' => $employee->employee_number,
            'employee_name' => $employee->name,
            'branch_id' => $employee->branch_id,
            'branch_name' => $employee->branch?->name,
            'department_id' => $employee->department_id,
            'department_name' => $employee->department?->name,
            'position_name' => $employee->position?->name,
            'join_date' => $joinDate->toDateString(),
            'probation_end_date' => $probationEnd->toDateString(),
            'basic_salary' => (float) $employee->basic_salary,
            'elapsed_days' => $elapsedDays,
            'total_days' => $totalDays,
            'remaining_days' => max(0, $totalDays - $elapsedDays),
            'progress_percent' => (int) min(100, round(($elapsedDays / $totalDays) * 100)),
            'cumulative_attendance' => $cumulativeAttendance,
            'completed_count' => count($finalScores),
            'average_score' => $averageScore,
            'predicate' => $averageScore !== null ? $this->resolvePredicate($averageScore) : null,
            'recommendation' => $recommendation,
            'has_discipline_warning' => $hasDisciplineWarning,
            'is_promoted' => $isPromoted,
            'is_ready' => $isReady,
            'lifecycle_status' => $isPromoted ? 'promoted' : ($isReady ? 'ready' : 'evaluating'),
            'months' => $months,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeReview(ProbationReview $review, float $liveObjectiveWeighted): array
    {
        $isFinal = $review->status === ProbationReview::STATUS_FINAL;
        $totalScore = $isFinal
            ? (float) $review->total_score
            : round($liveObjectiveWeighted + (float) $review->qualitative_weighted_score, 2);

        return [
            'id' => $review->id,
            'month_number' => $review->month_number,
            'status' => $review->status,
            'objective_weighted_score' => $isFinal ? (float) $review->objective_weighted_score : $liveObjectiveWeighted,
            'qualitative_weighted_score' => (float) $review->qualitative_weighted_score,
            'total_score' => $totalScore,
            'recommendation' => $isFinal ? $review->recommendation : $this->resolveRecommendation($totalScore),
            'predicate' => $this->resolvePredicate($totalScore),
            'final_decision' => $review->final_decision,
            'strengths' => $review->strengths,
            'improvements' => $review->improvements,
            'notes' => $review->notes,
            'evaluator_name' => $review->evaluator?->name,
            'finalizer_name' => $review->finalizer?->name,
            'finalized_at' => $review->finalized_at?->toISOString(),
            'promoted_at' => $review->promoted_at?->toISOString(),
            'scores' => $review->scores
                ->map(fn (ProbationReviewScore $score): array => [
                    'criterion_key' => $score->criterion_key,
                    'criterion_label' => $score->criterion_label,
                    'weight' => $score->weight,
                    'score' => $score->score,
                    'weighted_score' => (float) $score->weighted_score,
                    'notes' => $score->notes,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  array<string, string>  $filters
     * @return Collection<int, array<string, mixed>>
     */
    private function applyFilters(Collection $rows, array $filters): Collection
    {
        return $rows->filter(function (array $row) use ($filters): bool {
            if ($filters['branch_id'] !== '' && (string) ($row['branch_id'] ?? '') !== $filters['branch_id']) {
                return false;
            }

            if ($filters['department_id'] !== '' && (string) ($row['department_id'] ?? '') !== $filters['department_id']) {
                return false;
            }

            if ($filters['lifecycle'] !== '' && $row['lifecycle_status'] !== $filters['lifecycle']) {
                return false;
            }

            if ($filters['recommendation'] !== '' && $row['recommendation'] !== $filters['recommendation']) {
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
     * @param  Collection<int, array<string, mixed>>  $rows
     * @return array<string, int|float|null>
     */
    private function summarizeRows(Collection $rows): array
    {
        $scored = $rows->filter(fn (array $row): bool => $row['average_score'] !== null);

        return [
            'probation_total' => $rows->filter(fn (array $row): bool => ! $row['is_promoted'])->count(),
            'pending_evaluation_count' => $rows->filter(fn (array $row): bool => ! $row['is_promoted'] && $row['completed_count'] < 3)->count(),
            'recommended_pass_count' => $rows->filter(fn (array $row): bool => ! $row['is_promoted'] && $row['recommendation'] === ProbationReview::RECOMMEND_PASS)->count(),
            'average_score' => $scored->isNotEmpty()
                ? round((float) $scored->avg('average_score'), 2)
                : null,
        ];
    }

    /**
     * @return array<string, string>
     */
    private function extractFilters(Request $request): array
    {
        $lifecycle = trim((string) $request->query('lifecycle', ''));
        $recommendation = trim((string) $request->query('recommendation', ''));

        return [
            'branch_id' => trim((string) $request->query('branch_id', '')),
            'department_id' => trim((string) $request->query('department_id', '')),
            'lifecycle' => in_array($lifecycle, ['evaluating', 'ready', 'promoted'], true) ? $lifecycle : '',
            'recommendation' => in_array($recommendation, ['pass', 'fail'], true) ? $recommendation : '',
            'search' => trim((string) $request->query('search', '')),
        ];
    }

    private function resolveRecommendation(float $score): string
    {
        return $score >= 75
            ? ProbationReview::RECOMMEND_PASS
            : ProbationReview::RECOMMEND_FAIL;
    }

    private function resolvePredicate(float $score): string
    {
        return match (true) {
            $score >= 85 => 'Sangat Baik',
            $score >= 75 => 'Baik',
            $score >= 65 => 'Cukup',
            default => 'Kurang',
        };
    }

    private function formatDateRangeLabel(CarbonImmutable $start, CarbonImmutable $end): string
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

    private function nullableTrim(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }

    private function logoDataUri(): ?string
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
}
