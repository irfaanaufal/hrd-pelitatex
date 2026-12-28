<?php

namespace App\Services\Zkteco;

use App\Enums\EmployeeStatus;
use App\Models\Employee;
use App\Models\ZkAdmsCommand;
use App\Models\ZkDevice;
use Illuminate\Support\Facades\Auth;

class ZkAdmsUserSyncService
{
    public function queueUpsertUser(Employee $employee, ?string $specificDeviceSn = null): int
    {
        $pin = trim((string) $employee->employee_number);
        $name = trim((string) preg_replace('/[\t\r\n]+/', ' ', $employee->name));

        if ($pin === '' || $name === '') {
            return 0;
        }

        $targets = $this->resolveTargetSerials($employee, $specificDeviceSn);
        $count = 0;

        foreach ($targets as $deviceSn) {
            $command = ZkAdmsCommand::query()->create([
                'device_sn' => $deviceSn,
                'employee_id' => $employee->id,
                'command' => 'user_upsert',
                'payload' => 'PENDING',
                'status' => 'pending',
                'created_by' => Auth::id(),
            ]);

            $command->update([
                'payload' => "C:{$command->id}:DATA USER PIN={$pin}\tName={$name}\tPri=0",
            ]);

            $count++;
        }

        return $count;
    }

    public function queueDeleteUser(Employee $employee, ?string $specificDeviceSn = null): int
    {
        $pin = trim((string) $employee->employee_number);

        if ($pin === '') {
            return 0;
        }

        $targets = $this->resolveTargetSerials($employee, $specificDeviceSn);
        $count = 0;

        foreach ($targets as $deviceSn) {
            $command = ZkAdmsCommand::query()->create([
                'device_sn' => $deviceSn,
                'employee_id' => $employee->id,
                'command' => 'user_delete',
                'payload' => 'PENDING',
                'status' => 'pending',
                'created_by' => Auth::id(),
            ]);

            $command->update([
                'payload' => "C:{$command->id}:DATA DELETE USERINFO PIN={$pin}",
            ]);

            $count++;
        }

        return $count;
    }

    public function syncAllActiveEmployees(?string $specificDeviceSn = null): int
    {
        $branchId = null;

        if ($specificDeviceSn !== null) {
            $branchId = ZkDevice::query()
                ->where('device_sn', $specificDeviceSn)
                ->value('branch_id');
        }

        $employees = Employee::query()
            ->where('status', EmployeeStatus::Active)
            ->when($branchId !== null, fn ($query) => $query->where('branch_id', $branchId))
            ->orderBy('id')
            ->get();

        $total = 0;

        foreach ($employees as $employee) {
            $total += $this->queueUpsertUser($employee, $specificDeviceSn);
        }

        return $total;
    }

    /**
     * @return array<int, string|null>
     */
    private function resolveTargetSerials(Employee $employee, ?string $specificDeviceSn): array
    {
        if ($specificDeviceSn !== null && trim($specificDeviceSn) !== '') {
            return [trim($specificDeviceSn)];
        }

        if ($employee->branch_id !== null) {
            $branchSerials = ZkDevice::query()
                ->where('branch_id', $employee->branch_id)
                ->where('is_active', true)
                ->pluck('device_sn')
                ->all();

            if ($branchSerials !== []) {
                return $branchSerials;
            }
        }

        return [null];
    }
}
