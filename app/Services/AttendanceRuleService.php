<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Models\AttendanceSetting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class AttendanceRuleService
{
    public const CACHE_KEY = 'attendance.global_rules';

    public function startTime(): string
    {
        return $this->rules()['start_time'];
    }

    public function endTime(): string
    {
        return $this->rules()['end_time'];
    }

    public function lateGraceSeconds(): int
    {
        return $this->rules()['late_grace_seconds'];
    }

    public function overtimeStartTime(): string
    {
        return $this->rules()['overtime_start_time'];
    }

    public function overtimeMinMinutes(): int
    {
        return $this->rules()['overtime_min_minutes'];
    }

    public function autoAlphaTime(): string
    {
        return $this->rules()['auto_alpha_time'];
    }

    /**
     * @return array{
     *     start_time: string,
     *     end_time: string,
     *     late_grace_seconds: int,
     *     overtime_start_time: string,
     *     overtime_min_minutes: int,
     *     auto_alpha_time: string,
     * }
     */
    public function rules(): array
    {
        $stored = $this->storedSetting();

        if ($stored !== null) {
            return $stored;
        }

        return [
            'start_time' => $this->normalizeTime((string) config('attendance.start_time', '09:00:00')) ?? '09:00:00',
            'end_time' => $this->normalizeTime((string) config('attendance.end_time', '16:45:00')) ?? '16:45:00',
            'late_grace_seconds' => max(0, (int) config('attendance.late_grace_seconds', 59)),
            'overtime_start_time' => $this->normalizeTime((string) config('attendance.overtime_start_time', '17:00:00')) ?? '17:00:00',
            'overtime_min_minutes' => max(0, (int) config('attendance.overtime_min_minutes', 30)),
            'auto_alpha_time' => $this->normalizeTime((string) config('attendance.auto_alpha_time', '17:15:00')) ?? '17:15:00',
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateRules(array $data, ?int $userId = null): AttendanceSetting
    {
        $setting = AttendanceSetting::query()->latest('id')->first() ?? new AttendanceSetting;

        $setting->fill([
            'start_time' => $this->normalizeTime((string) $data['start_time']) ?? '09:00:00',
            'end_time' => $this->normalizeTime((string) $data['end_time']) ?? '16:45:00',
            'late_grace_seconds' => max(0, (int) $data['late_grace_seconds']),
            'overtime_start_time' => $this->normalizeTime((string) $data['overtime_start_time']) ?? '17:00:00',
            'overtime_min_minutes' => max(0, (int) $data['overtime_min_minutes']),
            'auto_alpha_time' => $this->normalizeTime(is_string($data['auto_alpha_time'] ?? null) ? $data['auto_alpha_time'] : null)
                ?? $this->normalizeTime($setting->auto_alpha_time ?? null)
                ?? $this->normalizeTime((string) config('attendance.auto_alpha_time', '17:15:00'))
                ?? '17:15:00',
            'updated_by' => $userId,
        ]);
        $setting->save();

        $this->forgetCache();

        return $setting;
    }

    public function forgetCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * @return array{
     *     start_time: string,
     *     end_time: string,
     *     late_grace_seconds: int,
     *     overtime_start_time: string,
     *     overtime_min_minutes: int,
     *     auto_alpha_time: string,
     * }|null
     */
    private function storedSetting(): ?array
    {
        try {
            return Cache::rememberForever(self::CACHE_KEY, function (): ?array {
                if (! Schema::hasTable('attendance_settings')) {
                    return null;
                }

                $setting = AttendanceSetting::query()->latest('id')->first();

                if ($setting === null) {
                    return null;
                }

                return [
                    'start_time' => $this->normalizeTime($setting->start_time) ?? '09:00:00',
                    'end_time' => $this->normalizeTime($setting->end_time) ?? '16:45:00',
                    'late_grace_seconds' => max(0, (int) $setting->late_grace_seconds),
                    'overtime_start_time' => $this->normalizeTime($setting->overtime_start_time) ?? '17:00:00',
                    'overtime_min_minutes' => max(0, (int) $setting->overtime_min_minutes),
                    'auto_alpha_time' => $this->normalizeTime($setting->auto_alpha_time ?? null) ?? '17:15:00',
                ];
            });
        } catch (\Throwable) {
            return null;
        }
    }

    public function normalizeTime(?string $time): ?string
    {
        if ($time === null) {
            return null;
        }

        $trimmed = trim($time);

        if ($trimmed === '') {
            return null;
        }

        if (preg_match('/^\d{2}:\d{2}$/', $trimmed) === 1) {
            return $trimmed.':00';
        }

        if (preg_match('/^\d{2}:\d{2}:\d{2}$/', $trimmed) === 1) {
            return $trimmed;
        }

        return substr($trimmed, 0, 8);
    }

    public function lateSeconds(string $workDate, ?string $checkIn): int
    {
        $normalized = $this->normalizeTime($checkIn);

        if ($normalized === null || $normalized === '00:00:00') {
            return 0;
        }

        $startTimestamp = Carbon::parse($workDate.' '.$this->startTime())->getTimestamp();
        $checkInTimestamp = Carbon::parse($workDate.' '.$normalized)->getTimestamp();

        return max($checkInTimestamp - $startTimestamp - $this->lateGraceSeconds(), 0);
    }

    public function earlyLeavingSeconds(string $workDate, ?string $checkOut): int
    {
        $normalized = $this->normalizeTime($checkOut);

        if ($normalized === null || $normalized === '00:00:00') {
            return 0;
        }

        $endTimestamp = Carbon::parse($workDate.' '.$this->endTime())->getTimestamp();
        $checkOutTimestamp = Carbon::parse($workDate.' '.$normalized)->getTimestamp();

        return max($endTimestamp - $checkOutTimestamp, 0);
    }

    public function overtimeSeconds(string $workDate, ?string $checkOut): int
    {
        $normalized = $this->normalizeTime($checkOut);

        if ($normalized === null || $normalized === '00:00:00') {
            return 0;
        }

        $overtimeStartTimestamp = Carbon::parse($workDate.' '.$this->overtimeStartTime())->getTimestamp();
        $checkOutTimestamp = Carbon::parse($workDate.' '.$normalized)->getTimestamp();

        $seconds = max($checkOutTimestamp - $overtimeStartTimestamp, 0);
        $minimumSeconds = $this->overtimeMinMinutes() * 60;

        return $seconds >= $minimumSeconds ? $seconds : 0;
    }

    /**
     * @return array{
     *     status: AttendanceStatus,
     *     check_in: ?string,
     *     check_out: ?string,
     *     late_seconds: int,
     *     early_leaving_seconds: int,
     *     overtime_seconds: int,
     * }
     */
    public function evaluate(
        string $workDate,
        ?string $checkIn,
        ?string $checkOut,
        ?AttendanceStatus $requestedStatus = null,
    ): array {
        $normalizedCheckIn = $this->normalizeTime($checkIn);
        $normalizedCheckOut = $this->normalizeTime($checkOut);

        if ($requestedStatus !== null && in_array($requestedStatus, [
            AttendanceStatus::Absent,
            AttendanceStatus::Leave,
            AttendanceStatus::Sick,
            AttendanceStatus::Holiday,
            AttendanceStatus::Wfh,
        ], true)) {
            return [
                'status' => $requestedStatus,
                'check_in' => $normalizedCheckIn,
                'check_out' => $normalizedCheckOut,
                'late_seconds' => 0,
                'early_leaving_seconds' => 0,
                'overtime_seconds' => 0,
            ];
        }

        $lateSeconds = $this->lateSeconds($workDate, $normalizedCheckIn);
        $earlyLeavingSeconds = $this->earlyLeavingSeconds($workDate, $normalizedCheckOut);
        $overtimeSeconds = $this->overtimeSeconds($workDate, $normalizedCheckOut);

        return [
            'status' => $lateSeconds > 0 ? AttendanceStatus::Late : AttendanceStatus::Present,
            'check_in' => $normalizedCheckIn,
            'check_out' => $normalizedCheckOut,
            'late_seconds' => $lateSeconds,
            'early_leaving_seconds' => $earlyLeavingSeconds,
            'overtime_seconds' => $overtimeSeconds,
        ];
    }
}
