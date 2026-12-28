<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\PagePermission;
use App\Http\Requests\AttendanceRequest;
use App\Http\Requests\BulkAttendanceRequest;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\User;
use App\Services\AttendanceRuleService;
use App\Services\AutoAlphaAttendanceService;
use App\Services\MonthlyAttendanceReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceController extends Controller
{
    public function __construct(
        private readonly AttendanceRuleService $attendanceRules,
        private readonly MonthlyAttendanceReportService $monthlyReports,
        private readonly AutoAlphaAttendanceService $autoAlpha,
    ) {}
    public function index(Request $request): Response
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $isAdmin = $user->hasLevel(3);
        if ($isAdmin) {
            abort_unless(
                $user->canAccessPage(PagePermission::AttendancesDailyView),
                403,
                'Anda tidak memiliki hak akses untuk halaman ini.',
            );
            $this->autoAlpha->ensureTodayMarkedIfPastCutoff();
        }
        $filters = $request->only(['date', 'month', 'status', 'department_id', 'search']);

        $query = Attendance::query()
            ->with([
                'employee:id,name,employee_number,department_id',
                'employee.department:id,name',
            ]);

        if ($isAdmin) {
            $filters['date'] ??= now()->toDateString();
            $query->whereDate('work_date', $filters['date']);
        } else {
            $employee = $user->employee;

            abort_if($employee === null, 403, 'Akun Anda belum terhubung dengan data karyawan.');

            $start = $this->resolveMonthFilter($filters['month'] ?? null);
            $filters['month'] = $start->format('Y-m');

            $query->where('employee_id', $employee->id)
                ->whereBetween('work_date', [
                    $start->toDateString(),
                    $start->copy()->endOfMonth()->toDateString(),
                ]);
        }

        $query
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['department_id'] ?? null, fn ($query, $departmentId) => $query->whereHas(
                'employee',
                fn ($query) => $query->where('department_id', $departmentId),
            ))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->whereHas(
                'employee',
                fn ($query) => $query->where('name', 'like', "%{$search}%")
                    ->orWhere('employee_number', 'like', "%{$search}%"),
            ));

        $attendances = $query
            ->orderByDesc('work_date')
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('attendances/index', [
            'isAdmin' => $isAdmin,
            'attendances' => $attendances,
            'filters' => $filters,
            'stats' => $this->stats($user, $isAdmin, $filters),
            'statuses' => $this->enumOptions(AttendanceStatus::cases()),
            'rules' => $this->attendanceRules->rules(),
            'employees' => $isAdmin
                ? Employee::query()
                    ->where('status', EmployeeStatus::Active)
                    ->orderBy('name')
                    ->get(['id', 'name', 'employee_number', 'branch_id', 'department_id'])
                : [],
            'branches' => $isAdmin
                ? Branch::query()->orderBy('name')->get(['id', 'name'])
                : [],
            'departments' => $isAdmin
                ? Department::query()->orderBy('name')->get(['id', 'name', 'code'])
                : [],
        ]);
    }

    public function monthly(Request $request): Response
    {
        $this->autoAlpha->ensureTodayMarkedIfPastCutoff();
        $report = $this->monthlyReports->build($request, true);

        return Inertia::render('attendances/monthly', [
            'employees' => $report['employees'],
            'days' => $report['days'],
            'filters' => $report['filters'],
            'monthLabel' => $report['monthLabel'],
            'periodLabel' => $report['periodLabel'],
            'periodMonths' => $report['periodMonths'],
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'departments' => Department::query()->orderBy('name')->get(['id', 'branch_id', 'name']),
        ]);
    }

    public function exportMonthlyExcel(Request $request): HttpResponse
    {
        $this->autoAlpha->ensureTodayMarkedIfPastCutoff();
        $report = $this->monthlyReports->buildForExport($request);
        $filename = 'absensi-bulanan-'.$this->formatExportPeriodSlug($report).'.xlsx';

        if ($request->boolean('preview')) {
            return response()->view('exports.monthly-attendance-pdf', array_merge($report, [
                'excelFilename' => $filename,
                'excelDownloadUrl' => $request->fullUrlWithQuery(['preview' => null]),
            ]));
        }

        $content = $this->monthlyReports->toXlsx($report);

        return response($content, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    public function exportMonthlyPdf(Request $request): HttpResponse
    {
        $this->autoAlpha->ensureTodayMarkedIfPastCutoff();
        $report = $this->monthlyReports->buildForExport($request);
        $filename = 'absensi-bulanan-'.$this->formatExportPeriodSlug($report).'.pdf';

        return Pdf::loadView('exports.monthly-attendance-pdf', $report)
            ->setPaper('a4', 'landscape')
            ->stream($filename);
    }

    /**
     * @param  array{startMonth: string, endMonth: string}  $report
     */
    private function formatExportPeriodSlug(array $report): string
    {
        return $report['startMonth'] === $report['endMonth']
            ? $report['startMonth']
            : $report['startMonth'].'-sd-'.$report['endMonth'];
    }

    public function store(AttendanceRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $endDate = $data['end_date'] ?? null;
        unset($data['end_date'], $data['attachment']);

        if ($request->hasFile('attachment')) {
            $data['attachment_path'] = $request->file('attachment')->store('attendance-attachments', 'local');
        }

        $dates = $this->resolveDateRange(
            (string) $data['work_date'],
            is_string($endDate) ? $endDate : null,
        );

        DB::transaction(function () use ($dates, $data): void {
            $requestedStatus = isset($data['status']) ? AttendanceStatus::from($data['status']) : null;

            foreach ($dates as $date) {
                $evaluated = $this->attendanceRules->evaluate(
                    $date,
                    $data['check_in'] ?? null,
                    $data['check_out'] ?? null,
                    $requestedStatus,
                );

                Attendance::query()->create([
                    ...$data,
                    'work_date' => $date,
                    ...$evaluated,
                ]);
            }
        });

        $this->toast(
            'success',
            count($dates) > 1
                ? 'Absensi sebanyak '.count($dates).' hari berhasil dicatat.'
                : 'Absensi berhasil dicatat.',
        );

        return to_route('attendances.index');
    }

    public function bulkStore(BulkAttendanceRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $targetType = (string) $data['target_type'];

        $employeeIds = Employee::query()
            ->where('status', EmployeeStatus::Active)
            ->when($targetType === 'branch', fn ($query) => $query->where('branch_id', $data['branch_id']))
            ->when($targetType === 'department', fn ($query) => $query->where('department_id', $data['department_id']))
            ->when($targetType === 'employees', fn ($query) => $query->whereIn('id', $data['employee_ids']))
            ->pluck('id');

        $dates = $this->resolveDateRange(
            (string) $data['work_date'],
            isset($data['end_date']) && is_string($data['end_date']) ? $data['end_date'] : null,
        );

        $existingKeys = Attendance::query()
            ->whereIn('employee_id', $employeeIds)
            ->where(function ($dateQuery) use ($dates): void {
                foreach ($dates as $date) {
                    $dateQuery->orWhereDate('work_date', $date);
                }
            })
            ->get(['employee_id', 'work_date'])
            ->mapWithKeys(fn (Attendance $attendance): array => [
                $attendance->employee_id.'|'.$attendance->work_date->toDateString() => true,
            ]);

        $requestedStatus = isset($data['status']) ? AttendanceStatus::from($data['status']) : null;
        $notes = $data['notes'] ?? null;
        $checkIn = $data['check_in'] ?? null;
        $checkOut = $data['check_out'] ?? null;

        $evaluatedByDate = [];
        foreach ($dates as $date) {
            $evaluatedByDate[$date] = $this->attendanceRules->evaluate(
                $date,
                $checkIn,
                $checkOut,
                $requestedStatus,
            );
        }

        $created = 0;
        $skipped = 0;

        DB::transaction(function () use ($dates, $employeeIds, $existingKeys, $evaluatedByDate, $notes, &$created, &$skipped): void {
            foreach ($dates as $date) {
                $evaluated = $evaluatedByDate[$date];

                foreach ($employeeIds as $employeeId) {
                    if ($existingKeys->has($employeeId.'|'.$date)) {
                        $skipped++;

                        continue;
                    }

                    Attendance::query()->create([
                        'employee_id' => $employeeId,
                        'work_date' => $date,
                        'notes' => $notes,
                        ...$evaluated,
                    ]);
                    $created++;
                }
            }
        });

        $message = match (true) {
            $created > 0 && $skipped > 0 => "{$created} absensi berhasil dicatat, {$skipped} dilewati karena sudah tercatat.",
            $created > 0 => "{$created} absensi berhasil dicatat.",
            default => "Semua {$skipped} data absensi pada rentang tanggal tersebut sudah tercatat.",
        };

        $this->toast($created > 0 ? 'success' : 'error', $message);

        if ($created === 0) {
            return back()->withErrors([
                'work_date' => $message,
            ]);
        }

        $firstDate = $dates[0];

        return to_route(
            'attendances.index',
            $firstDate === now()->toDateString() ? [] : ['date' => $firstDate],
        );
    }

    /**
     * @return list<string>
     */
    private function resolveDateRange(string $workDate, ?string $endDate): array
    {
        $start = Carbon::parse($workDate)->startOfDay();
        $end = filled($endDate) ? Carbon::parse((string) $endDate)->startOfDay() : $start->copy();

        $dates = [];
        for ($cursor = $start->copy(); $cursor->lte($end); $cursor->addDay()) {
            $dates[] = $cursor->toDateString();
        }

        return $dates;
    }

    public function update(AttendanceRequest $request, Attendance $attendance): RedirectResponse
    {
        $data = $request->validated();
        unset($data['end_date'], $data['attachment']);

        if ($request->hasFile('attachment')) {
            $oldPath = $attendance->attachment_path;
            $data['attachment_path'] = $request->file('attachment')->store('attendance-attachments', 'local');
            $this->deleteAttachmentIfUnused($oldPath, $attendance->id);
        }

        $evaluated = $this->attendanceRules->evaluate(
            (string) $data['work_date'],
            $data['check_in'] ?? null,
            $data['check_out'] ?? null,
            isset($data['status']) ? AttendanceStatus::from($data['status']) : null,
        );

        $originalDate = $attendance->work_date->toDateString();

        $attendance->update([
            ...$data,
            ...$evaluated,
        ]);

        $this->toast('success', 'Absensi berhasil diperbarui.');

        $newDate = Carbon::parse($data['work_date'])->toDateString();

        if ($originalDate !== $newDate) {
            return to_route(
                'attendances.index',
                $newDate === now()->toDateString() ? [] : ['date' => $newDate],
            );
        }

        return back();
    }

    public function destroy(Attendance $attendance): RedirectResponse
    {
        $oldPath = $attendance->attachment_path;
        $attendance->delete();
        $this->deleteAttachmentIfUnused($oldPath);

        $this->toast('success', 'Absensi berhasil dihapus.');

        return back();
    }

    public function attachment(Request $request, Attendance $attendance): StreamedResponse
    {
        $user = $request->user();

        abort_if($user === null, 401);

        $attendance->loadMissing('employee');

        $canViewAdmin = $user->hasLevel(3) && (
            $user->canAccessPage(PagePermission::AttendancesDailyView)
            || $user->canAccessPage(PagePermission::EmployeesView)
        );
        $isOwnerOfAttendance = $attendance->employee !== null && $attendance->employee->user_id === $user->id;

        abort_unless($canViewAdmin || $isOwnerOfAttendance, 403, 'Anda tidak memiliki hak akses untuk lampiran ini.');

        $path = $attendance->attachment_path;
        abort_if($path === null || $path === '', 404);

        $disk = Storage::disk('local')->exists($path)
            ? 'local'
            : (Storage::disk('public')->exists($path) ? 'public' : null);

        abort_if($disk === null, 404);

        return Storage::disk($disk)->response($path, basename($path), [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=300',
        ]);
    }

    private function deleteAttachmentIfUnused(?string $path, ?int $ignoreAttendanceId = null): void
    {
        if ($path === null) {
            return;
        }

        $stillUsed = Attendance::query()
            ->where('attachment_path', $path)
            ->when($ignoreAttendanceId !== null, fn ($query) => $query->whereKeyNot($ignoreAttendanceId))
            ->exists();

        if (! $stillUsed) {
            Storage::disk('local')->delete($path);
            Storage::disk('public')->delete($path);
        }
    }

    public function checkIn(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $employee = $user->employee;

        if ($employee === null) {
            $this->toast('error', 'Akun Anda belum terhubung dengan data karyawan.');

            return back();
        }

        $attendance = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', now()->toDateString())
            ->first();

        if ($attendance?->check_in !== null) {
            $this->toast('error', 'Anda sudah mencatat absen masuk hari ini.');

            return back();
        }

        $workDate = now()->toDateString();

        $attendance ??= new Attendance([
            'employee_id' => $employee->id,
            'work_date' => $workDate,
        ]);

        $time = now()->format('H:i:s');
        $evaluated = $this->attendanceRules->evaluate($workDate, $time, null);

        $attendance->fill([
            'check_in' => $evaluated['check_in'],
            'status' => $evaluated['status'],
            'late_seconds' => $evaluated['late_seconds'],
        ])->save();

        $this->toast('success', 'Absen masuk tercatat pukul '.now()->format('H:i').'.');

        return back();
    }

    public function checkOut(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $employee = $user->employee;

        if ($employee === null) {
            $this->toast('error', 'Akun Anda belum terhubung dengan data karyawan.');

            return back();
        }

        $attendance = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', now()->toDateString())
            ->first();

        if ($attendance === null || $attendance->check_in === null) {
            $this->toast('error', 'Anda belum mencatat absen masuk hari ini.');

            return back();
        }

        if ($attendance->check_out !== null) {
            $this->toast('error', 'Anda sudah mencatat absen keluar hari ini.');

            return back();
        }

        $workDate = $attendance->work_date->toDateString();
        $time = now()->format('H:i:s');

        $attendance->update([
            'check_out' => $time,
            'early_leaving_seconds' => $this->attendanceRules->earlyLeavingSeconds($workDate, $time),
            'overtime_seconds' => $this->attendanceRules->overtimeSeconds($workDate, $time),
        ]);

        $this->toast('success', 'Absen keluar tercatat pukul '.now()->format('H:i').'.');

        return back();
    }

    public function updateRules(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'start_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'end_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'late_grace_seconds' => ['required', 'integer', 'min:0', 'max:3600'],
            'overtime_start_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'overtime_min_minutes' => ['required', 'integer', 'min:0', 'max:480'],
            'auto_alpha_time' => ['nullable', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
        ]);

        $this->attendanceRules->updateRules($data, $request->user()?->id);
        $this->toast('success', 'Aturan jam kerja global berhasil diperbarui.');

        return back();
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, int>
     */
    private function stats(User $user, bool $isAdmin, array $filters): array
    {
        $query = Attendance::query();

        if ($isAdmin) {
            $query->whereDate('work_date', $filters['date'] ?? now()->toDateString());
        } else {
            $start = $this->resolveMonthFilter($filters['month'] ?? null);

            $query->where('employee_id', $user->employee?->id)
                ->whereBetween('work_date', [
                    $start->toDateString(),
                    $start->copy()->endOfMonth()->toDateString(),
                ]);
        }

        return [
            'present' => (clone $query)->where('status', AttendanceStatus::Present)->count(),
            'wfh' => (clone $query)->where('status', AttendanceStatus::Wfh)->count(),
            'late' => (clone $query)->where('status', AttendanceStatus::Late)->count(),
            'absent' => (clone $query)->where('status', AttendanceStatus::Absent)->count(),
            'sick' => (clone $query)->where('status', AttendanceStatus::Sick)->count(),
            'leave' => (clone $query)->where('status', AttendanceStatus::Leave)->count(),
        ];
    }

    private function resolveMonthFilter(mixed $month): CarbonInterface
    {
        if (is_string($month) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) === 1) {
            $parsed = Carbon::createFromFormat('!Y-m', $month);

            if ($parsed !== false && $parsed->format('Y-m') === $month) {
                return $parsed->startOfMonth();
            }
        }

        return now()->startOfMonth();
    }
}
