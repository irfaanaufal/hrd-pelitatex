<?php

namespace App\Services\Zkteco;

use App\Models\Attendance;
use App\Models\Employee;
use App\Models\ZkAttendanceLog;
use App\Services\AttendanceRuleService;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class ZkAttendanceImporter
{
    public function __construct(
        private readonly AttendanceRuleService $attendanceRules,
    ) {}

    /**
     * @param  array<int, array<string, mixed>>  $records
     * @return array{received: int, stored: int, skipped: int, attendance_upserted: int}
     */
    public function import(array $records): array
    {
        $stats = [
            'received' => count($records),
            'stored' => 0,
            'skipped' => 0,
            'attendance_upserted' => 0,
        ];

        $candidates = collect();

        foreach ($records as $record) {
            $normalized = $this->normalizeRecord($record);

            if ($normalized['employee_code'] === '' || $normalized['punch_time'] === null) {
                $stats['skipped']++;

                continue;
            }

            $exists = ZkAttendanceLog::query()
                ->where('employee_code', $normalized['employee_code'])
                ->where('punch_time', $normalized['punch_time'])
                ->when(
                    $normalized['device_sn'] === null,
                    fn ($query) => $query->whereNull('device_sn'),
                    fn ($query) => $query->where('device_sn', $normalized['device_sn']),
                )
                ->when(
                    $normalized['punch_state'] === null,
                    fn ($query) => $query->whereNull('punch_state'),
                    fn ($query) => $query->where('punch_state', $normalized['punch_state']),
                )
                ->exists();

            if ($exists) {
                $stats['skipped']++;
                $candidates->push($normalized);

                continue;
            }

            $log = ZkAttendanceLog::query()->create($normalized);
            $stats['stored']++;
            $candidates->push([
                ...$normalized,
                'employee_id' => $log->employee_id,
            ]);
        }

        $stats['attendance_upserted'] = $this->upsertAttendanceSummaries($candidates);

        return $stats;
    }

    /**
     * @param  array<string, mixed>  $record
     * @return array{
     *     employee_id: int|null,
     *     employee_code: string,
     *     device_sn: string|null,
     *     punch_time: string|null,
     *     punch_state: string|null,
     *     verify_type: string|null,
     *     work_code: string|null,
     *     raw_payload: string,
     * }
     */
    private function normalizeRecord(array $record): array
    {
        $employeeCode = trim((string) Arr::get($record, 'employee_code', ''));
        $punchTimeRaw = Arr::get($record, 'punch_time');
        $punchTime = null;

        if ($punchTimeRaw !== null && trim((string) $punchTimeRaw) !== '') {
            try {
                $punchTime = Carbon::parse((string) $punchTimeRaw)->format('Y-m-d H:i:s');
            } catch (\Throwable) {
                $punchTime = null;
            }
        }

        $employee = $this->resolveEmployee($employeeCode);

        return [
            'employee_id' => $employee?->id,
            'employee_code' => $employeeCode,
            'device_sn' => $this->nullableTrim(Arr::get($record, 'device_sn')),
            'punch_time' => $punchTime,
            'punch_state' => $this->nullableTrim(Arr::get($record, 'punch_state')),
            'verify_type' => $this->nullableTrim(Arr::get($record, 'verify_type')),
            'work_code' => $this->nullableTrim(Arr::get($record, 'work_code')),
            'raw_payload' => json_encode(Arr::get($record, '_raw', $record)) ?: '{}',
        ];
    }

    private function resolveEmployee(string $employeeCode): ?Employee
    {
        if ($employeeCode === '') {
            return null;
        }

        $employee = Employee::query()->where('employee_number', $employeeCode)->first();

        if ($employee !== null) {
            return $employee;
        }

        if (ctype_digit($employeeCode)) {
            return Employee::query()->where('employee_number', 'P'.$employeeCode)->first();
        }

        return null;
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $records
     */
    private function upsertAttendanceSummaries(Collection $records): int
    {
        $upserted = 0;

        $records
            ->filter(fn (array $item): bool => ! empty($item['employee_id']) && ! empty($item['punch_time']))
            ->groupBy(function (array $item): string {
                $date = Carbon::parse((string) $item['punch_time'])->toDateString();

                return $item['employee_id'].'|'.$date;
            })
            ->each(function (Collection $group) use (&$upserted): void {
                $employeeId = (int) $group->first()['employee_id'];
                $entries = $group
                    ->map(fn (array $item): array => [
                        'time' => Carbon::parse((string) $item['punch_time']),
                        'state' => trim((string) ($item['punch_state'] ?? '')),
                    ])
                    ->sortBy(fn (array $entry): int => $entry['time']->getTimestamp())
                    ->values();

                if ($entries->isEmpty()) {
                    return;
                }

                $workDate = $entries->first()['time']->toDateString();
                $existing = Attendance::query()
                    ->where('employee_id', $employeeId)
                    ->whereDate('work_date', $workDate)
                    ->first();

                $existingCheckIn = $this->attendanceRules->normalizeTime($existing?->check_in);
                $existingCheckOut = $this->attendanceRules->normalizeTime($existing?->check_out);

                [$checkIn, $checkOut] = $this->resolveCheckInAndOut(
                    $workDate,
                    $entries,
                    $existingCheckIn,
                    $existingCheckOut,
                );

                $evaluated = $this->attendanceRules->evaluate($workDate, $checkIn, $checkOut);

                Attendance::query()->updateOrCreate(
                    [
                        'employee_id' => $employeeId,
                        'work_date' => $workDate,
                    ],
                    [
                        'status' => $evaluated['status'],
                        'check_in' => $evaluated['check_in'],
                        'check_out' => $evaluated['check_out'],
                        'late_seconds' => $evaluated['late_seconds'],
                        'early_leaving_seconds' => $evaluated['early_leaving_seconds'],
                        'overtime_seconds' => $evaluated['overtime_seconds'],
                    ],
                );

                $upserted++;
            });

        return $upserted;
    }

    /**
     * @param  Collection<int, array{time: Carbon, state: string}>  $entries
     * @return array{0: ?string, 1: ?string}
     */
    private function resolveCheckInAndOut(
        string $workDate,
        Collection $entries,
        ?string $existingCheckIn,
        ?string $existingCheckOut,
    ): array {
        $knownStates = ['0', '1', '2', '3', '4', '5'];
        $hasKnownState = $entries->contains(fn (array $entry): bool => in_array($entry['state'], $knownStates, true));

        if ($hasKnownState) {
            $checkInTimes = $entries->where('state', '0')->pluck('time');
            $checkOutTimes = $entries->where('state', '1')->pluck('time');

            if ($existingCheckIn !== null && $existingCheckIn !== '00:00:00') {
                $checkInTimes->push(Carbon::parse($workDate.' '.$existingCheckIn));
            }

            if ($existingCheckOut !== null && $existingCheckOut !== '00:00:00') {
                $checkOutTimes->push(Carbon::parse($workDate.' '.$existingCheckOut));
            }

            $checkIn = $checkInTimes->sortBy(fn (Carbon $time): int => $time->getTimestamp())->first();
            $checkOut = $checkOutTimes->sortBy(fn (Carbon $time): int => $time->getTimestamp())->last();

            if ($checkIn !== null || $checkOut !== null) {
                return [
                    $checkIn?->format('H:i:s'),
                    $checkOut?->format('H:i:s'),
                ];
            }
        }

        $allTimes = $entries->pluck('time');

        if ($existingCheckIn !== null && $existingCheckIn !== '00:00:00') {
            $allTimes->push(Carbon::parse($workDate.' '.$existingCheckIn));
        }

        if ($existingCheckOut !== null && $existingCheckOut !== '00:00:00') {
            $allTimes->push(Carbon::parse($workDate.' '.$existingCheckOut));
        }

        $sorted = $allTimes->sortBy(fn (Carbon $time): int => $time->getTimestamp())->values();
        $first = $sorted->first();
        $last = $sorted->count() > 1 ? $sorted->last() : null;

        if ($last !== null && $first !== null && $last->equalTo($first)) {
            $last = null;
        }

        return [
            $first?->format('H:i:s'),
            $last?->format('H:i:s'),
        ];
    }

    private function nullableTrim(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim((string) $value);

        return $trimmed === '' ? null : $trimmed;
    }
}
