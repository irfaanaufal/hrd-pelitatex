<?php

namespace App\Concerns;

use App\Enums\AttendanceStatus;
use App\Services\AttendanceRuleService;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

trait AttendanceValidationRules
{
    private const TIME_REGEX = '/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/';

    protected function prepareStatusForValidation(): void
    {
        $status = $this->input('status');

        if ($status === '' || $status === 'auto') {
            $this->merge(['status' => null]);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    protected function sharedAttendanceRules(): array
    {
        return [
            'work_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:work_date'],
            'check_in' => ['nullable', 'regex:'.self::TIME_REGEX],
            'check_out' => ['nullable', 'regex:'.self::TIME_REGEX],
            'status' => ['nullable', Rule::enum(AttendanceStatus::class)],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function sharedAttendanceAttributes(): array
    {
        return [
            'work_date' => 'tanggal',
            'end_date' => 'sampai tanggal',
            'check_in' => 'jam masuk',
            'check_out' => 'jam keluar',
            'status' => 'status',
            'notes' => 'catatan',
        ];
    }

    protected function validateAttendanceTimingAndRange(Validator $validator, bool $allowRange = true): bool
    {
        $ruleService = app(AttendanceRuleService::class);
        $checkIn = $ruleService->normalizeTime($this->input('check_in'));
        $checkOut = $ruleService->normalizeTime($this->input('check_out'));
        $status = $this->input('status');

        $requiresCheckIn = $status === null
            || in_array($status, [AttendanceStatus::Present->value, AttendanceStatus::Late->value], true);

        if ($requiresCheckIn && $checkIn === null) {
            $validator->errors()->add(
                'check_in',
                'Jam masuk wajib diisi untuk perhitungan status kehadiran otomatis.',
            );

            return false;
        }

        if ($checkIn !== null && $checkOut !== null && $checkOut < $checkIn) {
            $validator->errors()->add(
                'check_out',
                'Jam keluar harus sama atau setelah jam masuk.',
            );

            return false;
        }

        $start = Carbon::parse((string) $this->input('work_date'))->startOfDay();
        $endRaw = $this->input('end_date');
        $end = $allowRange && filled($endRaw)
            ? Carbon::parse((string) $endRaw)->startOfDay()
            : $start->copy();

        if ($start->diffInDays($end) > 30) {
            $validator->errors()->add(
                'end_date',
                'Rentang tanggal maksimal 31 hari.',
            );

            return false;
        }

        return true;
    }

    /**
     * @return list<string>
     */
    protected function buildValidatedDateRange(bool $allowRange = true): array
    {
        $start = Carbon::parse((string) $this->input('work_date'))->startOfDay();
        $endRaw = $this->input('end_date');
        $end = $allowRange && filled($endRaw)
            ? Carbon::parse((string) $endRaw)->startOfDay()
            : $start->copy();

        $dates = [];
        for ($cursor = $start->copy(); $cursor->lte($end); $cursor->addDay()) {
            $dates[] = $cursor->toDateString();
        }

        return $dates;
    }
}
