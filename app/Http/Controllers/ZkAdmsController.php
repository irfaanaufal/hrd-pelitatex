<?php

namespace App\Http\Controllers;

use App\Models\ZkAdmsCommand;
use App\Models\ZkDevice;
use App\Services\Zkteco\ZkAttendanceImporter;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

class ZkAdmsController extends Controller
{
    public function __construct(
        private readonly ZkAttendanceImporter $importer,
    ) {}

    public function receive(Request $request): Response
    {
        if (! $this->isAuthorized($request)) {
            return response('Unauthorized', 401)->header('Content-Type', 'text/plain');
        }

        $deviceSn = $this->extractDeviceSn($request);
        if (! $this->resolveOrTouchDevice($deviceSn, $request->ip())) {
            return response('Forbidden', 403)->header('Content-Type', 'text/plain');
        }

        if (str_contains(strtolower($request->path()), 'getrequest')) {
            return $this->handleGetRequest($deviceSn);
        }

        if ($request->isMethod('get')) {
            if (strtolower((string) $request->query('options', '')) === 'all') {
                return response($this->buildHandshakeOptions($deviceSn), 200)
                    ->header('Content-Type', 'text/plain');
            }

            return response('OK', 200)->header('Content-Type', 'text/plain');
        }

        $records = $this->extractRecords($request, $deviceSn);

        if ($records === []) {
            return response('OK:0', 200)->header('Content-Type', 'text/plain');
        }

        $stats = $this->importer->import($records);

        return response('OK:'.$stats['stored'], 200)
            ->header('Content-Type', 'text/plain');
    }

    public function commandAck(Request $request): Response
    {
        if (! $this->isAuthorized($request)) {
            return response('Unauthorized', 401)->header('Content-Type', 'text/plain');
        }

        $deviceSn = $this->extractDeviceSn($request);
        if (! $this->resolveOrTouchDevice($deviceSn, $request->ip())) {
            return response('Forbidden', 403)->header('Content-Type', 'text/plain');
        }

        $acks = $this->extractAcks($request);

        foreach ($acks as $ack) {
            $command = ZkAdmsCommand::query()->find($ack['id']);

            if ($command === null) {
                continue;
            }

            $command->update([
                'status' => $ack['status'],
                'acked_at' => now(),
                'response_payload' => $ack['response'],
            ]);
        }

        return response('OK', 200)->header('Content-Type', 'text/plain');
    }

    private function buildHandshakeOptions(string $deviceSn): string
    {
        $sn = $deviceSn !== '' ? $deviceSn : 'DEFAULT';

        return implode("\n", [
            "GET OPTION FROM: {$sn}",
            'Stamp=0',
            'OpStamp=0',
            'ErrorDelay=30',
            'Delay=10',
            'TransTimes=00:00;14:05',
            'TransInterval=1',
            "TransFlag=TransData AttLog\tOpLog",
            'Realtime=1',
            'Encrypt=0',
        ]);
    }

    private function handleGetRequest(string $deviceSn): Response
    {
        $command = ZkAdmsCommand::query()
            ->where('status', 'pending')
            ->when($deviceSn !== '', function ($query) use ($deviceSn): void {
                $query->where(function ($inner) use ($deviceSn): void {
                    $inner->whereNull('device_sn')->orWhere('device_sn', $deviceSn);
                });
            })
            ->orderBy('id')
            ->first();

        if ($command === null) {
            return response('OK', 200)->header('Content-Type', 'text/plain');
        }

        $command->update([
            'status' => 'sent',
            'sent_at' => now(),
        ]);

        return response($command->payload, 200)->header('Content-Type', 'text/plain');
    }

    private function extractDeviceSn(Request $request): string
    {
        return trim((string) (
            $request->query('SN')
            ?? $request->query('sn')
            ?? $request->input('SN')
            ?? $request->input('sn')
            ?? ''
        ));
    }

    private function resolveOrTouchDevice(string $deviceSn, ?string $ipAddress): bool
    {
        if ($deviceSn === '') {
            return ! app()->isProduction() && (bool) config('zkteco.auto_register_devices', false);
        }

        $device = ZkDevice::query()->where('device_sn', $deviceSn)->first();

        if ($device === null) {
            if (app()->isProduction() || ! (bool) config('zkteco.auto_register_devices', false)) {
                return false;
            }

            $device = ZkDevice::query()->create([
                'device_sn' => $deviceSn,
                'device_name' => 'ZKTeco '.$deviceSn,
                'is_active' => true,
            ]);
        }

        if (! $device->is_active) {
            return false;
        }

        $device->forceFill([
            'ip_address' => $ipAddress ?? $device->ip_address,
            'last_seen_at' => now(),
        ])->save();

        return true;
    }

    private function isAuthorized(Request $request): bool
    {
        $secret = trim((string) config('zkteco.adms_key', ''));

        if ($secret === '') {
            if (app()->isProduction()) {
                return false;
            }

            return (bool) config('zkteco.allow_insecure_local', false);
        }

        $incoming = (string) (
            $request->header('X-ADMS-KEY')
            ?? $request->query('key')
            ?? $request->input('key')
            ?? ''
        );

        return hash_equals($secret, $incoming);
    }

    /**
     * @return array<int, array{id: int, status: string, response: string}>
     */
    private function extractAcks(Request $request): array
    {
        $acks = [];
        $directId = (int) ($request->input('id') ?? $request->input('ID') ?? $request->query('id') ?? $request->query('ID') ?? 0);

        if ($directId > 0) {
            $returnCode = $request->input('Return') ?? $request->input('return') ?? $request->query('Return');
            $explicitStatus = $request->input('status') ?? $request->query('status');
            $status = $this->resolveAckStatus($explicitStatus, $returnCode);

            $acks[] = [
                'id' => $directId,
                'status' => $status,
                'response' => trim((string) ($request->input('response') ?? $request->getContent())) ?: 'Return='.((string) ($returnCode ?? '0')),
            ];
        }

        $raw = trim((string) $request->getContent());

        if ($raw === '') {
            return $acks;
        }

        foreach (preg_split('/\r\n|\r|\n/', $raw) ?: [] as $line) {
            $line = trim($line);

            if ($line === '' || ! str_contains($line, '=')) {
                continue;
            }

            parse_str(str_replace(["\t", ','], '&', $line), $parsed);
            $id = (int) ($parsed['ID'] ?? $parsed['id'] ?? 0);

            if ($id <= 0) {
                continue;
            }

            $acks[] = [
                'id' => $id,
                'status' => $this->resolveAckStatus($parsed['status'] ?? null, $parsed['Return'] ?? $parsed['return'] ?? null),
                'response' => $line,
            ];
        }

        return $acks;
    }

    private function resolveAckStatus(mixed $explicitStatus, mixed $returnCode): string
    {
        if (is_string($explicitStatus) && in_array($explicitStatus, ['acked', 'failed'], true)) {
            return $explicitStatus;
        }

        if ($returnCode !== null && is_numeric($returnCode) && (int) $returnCode < 0) {
            return 'failed';
        }

        return 'acked';
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function extractRecords(Request $request, string $deviceSn): array
    {
        $records = [];

        $single = $this->mapSingleRecord([
            'pin' => $request->input('PIN') ?? $request->input('pin') ?? $request->input('employee_code'),
            'checktime' => $request->input('CHECKTIME') ?? $request->input('checktime') ?? $request->input('punch_time'),
            'status' => $request->input('STATUS') ?? $request->input('status') ?? $request->input('punch_state'),
            'verify' => $request->input('VERIFY') ?? $request->input('verify') ?? $request->input('verify_type'),
            'workcode' => $request->input('WorkCode') ?? $request->input('workcode') ?? $request->input('work_code'),
        ], $deviceSn);

        if ($single !== null) {
            $records[] = $single;
        }

        $raw = trim((string) $request->getContent());

        if ($raw === '') {
            return $records;
        }

        $table = strtoupper((string) ($request->query('table') ?? ''));

        if ($table !== '' && $table !== 'ATTLOG') {
            return $records;
        }

        foreach (preg_split('/\r\n|\r|\n/', $raw) ?: [] as $line) {
            $line = trim($line);

            if ($line === '') {
                continue;
            }

            if (str_contains($line, '=')) {
                $kvRow = $this->parseKeyValueLine($line);
                $mapped = $kvRow !== [] ? $this->mapSingleRecord($kvRow, $deviceSn) : null;

                if ($mapped !== null) {
                    $records[] = $mapped;
                }

                continue;
            }

            $line = preg_replace('/^(C1|ATTLOG)\s+/i', '', $line) ?? $line;
            $parts = $this->splitLine($line);

            if (count($parts) < 2) {
                continue;
            }

            $mapped = $this->mapSingleRecord([
                'pin' => $parts[0] ?? null,
                'checktime' => $parts[1] ?? null,
                'status' => $parts[2] ?? null,
                'verify' => $parts[3] ?? null,
                'workcode' => $parts[4] ?? null,
            ], $deviceSn);

            if ($mapped !== null) {
                $records[] = $mapped;
            }
        }

        return $records;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>|null
     */
    private function mapSingleRecord(array $row, string $deviceSn): ?array
    {
        $employeeCode = trim((string) ($row['pin'] ?? ''));
        $checkTime = trim((string) ($row['checktime'] ?? ''));

        if ($employeeCode === '' || $checkTime === '') {
            return null;
        }

        try {
            $punchTime = Carbon::parse($checkTime)->format('Y-m-d H:i:s');
        } catch (\Throwable) {
            return null;
        }

        return [
            'employee_code' => $employeeCode,
            'device_sn' => $deviceSn !== '' ? $deviceSn : null,
            'punch_time' => $punchTime,
            'punch_state' => isset($row['status']) ? (string) $row['status'] : null,
            'verify_type' => isset($row['verify']) ? (string) $row['verify'] : null,
            'work_code' => isset($row['workcode']) ? (string) $row['workcode'] : null,
            '_raw' => $row,
        ];
    }

    /**
     * @return array<int, string>
     */
    private function splitLine(string $line): array
    {
        if (str_contains($line, "\t")) {
            return array_map('trim', explode("\t", $line));
        }

        if (str_contains($line, ',')) {
            return array_map('trim', explode(',', $line));
        }

        return preg_split('/\s+/', $line) ?: [];
    }

    /**
     * @return array<string, string>
     */
    private function parseKeyValueLine(string $line): array
    {
        $result = [];

        foreach (preg_split('/[\t,;]+/', $line) ?: [] as $token) {
            $token = trim($token);

            if ($token === '' || ! str_contains($token, '=')) {
                continue;
            }

            [$key, $value] = array_pad(explode('=', $token, 2), 2, '');
            $key = strtolower(trim($key));
            $value = trim($value);

            if ($key === '' || $value === '') {
                continue;
            }

            if (in_array($key, ['pin', 'badgenumber', 'userid', 'employee_code'], true)) {
                $result['pin'] = $value;
            } elseif (in_array($key, ['checktime', 'punch_time', 'time', 'datetime'], true)) {
                $result['checktime'] = $value;
            } elseif (in_array($key, ['status', 'state', 'punch_state'], true)) {
                $result['status'] = $value;
            } elseif (in_array($key, ['verify', 'verify_type', 'verifymode'], true)) {
                $result['verify'] = $value;
            } elseif (in_array($key, ['workcode', 'work_code'], true)) {
                $result['workcode'] = $value;
            }
        }

        return $result;
    }
}
