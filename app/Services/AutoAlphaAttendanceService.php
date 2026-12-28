<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Models\Attendance;
use App\Models\Employee;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AutoAlphaAttendanceService
{
    public const AUTO_ALPHA_NOTE = 'Otomatis Alpha (tidak ada absen masuk dan keluar)';

    public function __construct(
        private readonly AttendanceRuleService $attendanceRules,
    ) {}

    public function isPastCutoff(?CarbonInterface $moment = null): bool
    {
        $now = $moment ?? now();

        if ($now->isSunday()) {
            return false;
        }

        return $now->format('H:i:s') >= $this->attendanceRules->autoAlphaTime();
    }

    public function ensureTodayMarkedIfPastCutoff(): int
    {
        $now = now();

        if (! $this->isPastCutoff($now)) {
            return 0;
        }

        $today = $now->toDateString();
        $cutoff = $this->attendanceRules->autoAlphaTime();
        $cacheKey = 'attendance:auto_alpha_ran:'.$today.'|'.$cutoff;

        if (! Cache::add($cacheKey, true, $now->copy()->endOfDay())) {
            return 0;
        }

        return $this->markAbsentForDate($today);
    }

    public function markAbsentForDate(CarbonInterface|string $date): int
    {
        $target = $date instanceof CarbonInterface
            ? $date->copy()->startOfDay()
            : Carbon::parse($date)->startOfDay();

        if ($target->isSunday()) {
            return 0;
        }

        $workDate = $target->toDateString();

        return DB::transaction(function () use ($workDate): int {
            $activeEmployeeIds = Employee::query()
                ->where('status', EmployeeStatus::Active)
                ->pluck('id');

            if ($activeEmployeeIds->isEmpty()) {
                return 0;
            }

            $existingByEmployee = Attendance::query()
                ->whereDate('work_date', $workDate)
                ->get(['id', 'employee_id', 'status', 'check_in', 'check_out', 'notes'])
                ->keyBy('employee_id');

            $marked = 0;

            foreach ($activeEmployeeIds as $employeeId) {
                $existing = $existingByEmployee->get($employeeId);

                if ($existing === null) {
                    Attendance::query()->create([
                        'employee_id' => $employeeId,
                        'work_date' => $workDate,
                        'status' => AttendanceStatus::Absent,
                        'check_in' => null,
                        'check_out' => null,
                        'late_seconds' => 0,
                        'early_leaving_seconds' => 0,
                        'overtime_seconds' => 0,
                        'notes' => self::AUTO_ALPHA_NOTE,
                    ]);
                    $marked++;

                    continue;
                }

                $isEmptyWorkRow = in_array($existing->status, [
                    AttendanceStatus::Present,
                    AttendanceStatus::Late,
                ], true) && $existing->check_in === null && $existing->check_out === null;

                if (! $isEmptyWorkRow) {
                    continue;
                }

                $existing->update([
                    'status' => AttendanceStatus::Absent,
                    'late_seconds' => 0,
                    'early_leaving_seconds' => 0,
                    'overtime_seconds' => 0,
                    'notes' => filled($existing->notes) ? $existing->notes : self::AUTO_ALPHA_NOTE,
                ]);
                $marked++;
            }

            return $marked;
        });
    }
}
