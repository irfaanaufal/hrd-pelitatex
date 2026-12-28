<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\ZkAdmsCommand;
use App\Models\ZkAttendanceLog;
use App\Models\ZkDevice;
use App\Services\AttendanceRuleService;
use App\Services\Zkteco\ZkAdmsUserSyncService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ZkDeviceController extends Controller
{
    public function index(AttendanceRuleService $attendanceRules): Response
    {
        $devices = ZkDevice::query()
            ->with('branch:id,name')
            ->latest('id')
            ->get();

        $commands = ZkAdmsCommand::query()
            ->with('employee:id,name,employee_number')
            ->latest('id')
            ->limit(25)
            ->get();

        $logs = ZkAttendanceLog::query()
            ->with('employee:id,name,employee_number')
            ->latest('punch_time')
            ->limit(25)
            ->get();

        return Inertia::render('fingerprint/index', [
            'devices' => $devices,
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'commands' => $commands,
            'logs' => $logs,
            'rules' => $attendanceRules->rules(),
            'stats' => [
                'devices_total' => ZkDevice::query()->count(),
                'devices_active' => ZkDevice::query()->where('is_active', true)->count(),
                'commands_pending' => ZkAdmsCommand::query()->where('status', 'pending')->count(),
                'logs_today' => ZkAttendanceLog::query()->whereDate('punch_time', now()->toDateString())->count(),
            ],
            'admsEndpoints' => [
                'cdata' => url('/iclock/cdata'),
                'getrequest' => url('/iclock/getrequest'),
                'devicecmd' => url('/iclock/devicecmd'),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'device_sn' => ['required', 'string', 'max:100', Rule::unique('zk_devices', 'device_sn')],
            'device_name' => ['nullable', 'string', 'max:255'],
            'branch_id' => ['nullable', 'integer', Rule::exists('branches', 'id')],
            'ip_address' => ['nullable', 'string', 'max:45'],
            'is_active' => ['boolean'],
        ]);

        ZkDevice::query()->create([
            'device_sn' => trim($data['device_sn']),
            'device_name' => $data['device_name'] ?? null,
            'branch_id' => $data['branch_id'] ?? null,
            'ip_address' => $data['ip_address'] ?? null,
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->toast('success', 'Mesin fingerprint berhasil ditambahkan.');

        return back();
    }

    public function update(Request $request, ZkDevice $zkDevice): RedirectResponse
    {
        $data = $request->validate([
            'device_sn' => ['required', 'string', 'max:100', Rule::unique('zk_devices', 'device_sn')->ignore($zkDevice)],
            'device_name' => ['nullable', 'string', 'max:255'],
            'branch_id' => ['nullable', 'integer', Rule::exists('branches', 'id')],
            'ip_address' => ['nullable', 'string', 'max:45'],
            'is_active' => ['boolean'],
        ]);

        $zkDevice->update([
            'device_sn' => trim($data['device_sn']),
            'device_name' => $data['device_name'] ?? null,
            'branch_id' => $data['branch_id'] ?? null,
            'ip_address' => $data['ip_address'] ?? null,
            'is_active' => $data['is_active'] ?? $zkDevice->is_active,
        ]);

        $this->toast('success', 'Data mesin fingerprint berhasil diperbarui.');

        return back();
    }

    public function destroy(ZkDevice $zkDevice): RedirectResponse
    {
        $zkDevice->delete();

        $this->toast('success', 'Mesin fingerprint berhasil dihapus.');

        return back();
    }

    public function syncEmployees(Request $request, ZkAdmsUserSyncService $syncService): RedirectResponse
    {
        $data = $request->validate([
            'device_sn' => ['nullable', 'string', 'max:100'],
        ]);

        $deviceSn = isset($data['device_sn']) && trim($data['device_sn']) !== ''
            ? trim($data['device_sn'])
            : null;

        $count = $syncService->syncAllActiveEmployees($deviceSn);

        $this->toast('success', "{$count} perintah sinkronisasi karyawan ke mesin ZKTeco berhasil diantrikan.");

        return back();
    }

    public function retryCommand(ZkAdmsCommand $zkAdmsCommand): RedirectResponse
    {
        $zkAdmsCommand->update([
            'status' => 'pending',
            'sent_at' => null,
            'acked_at' => null,
            'response_payload' => null,
        ]);

        $this->toast('success', 'Perintah dimasukkan kembali ke antrian mesin.');

        return back();
    }
}
