<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Role;
use App\Models\User;
use App\Models\ZkAdmsCommand;
use App\Models\ZkAttendanceLog;
use App\Models\ZkDevice;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ZkAdmsIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    private function employeePayload(Branch $branch, Department $department, Position $position, array $overrides = []): array
    {
        return array_merge([
            'name' => 'Rizky Ramadhan',
            'email' => 'rizky.ramadhan@pelitatex.co.id',
            'phone' => '081299988877',
            'gender' => Gender::Male->value,
            'marital_status' => MaritalStatus::Single->value,
            'address' => 'Jl. Asia Afrika No. 10',
            'branch_id' => $branch->id,
            'department_id' => $department->id,
            'position_id' => $position->id,
            'employment_type' => EmploymentType::Permanent->value,
            'status' => EmployeeStatus::Active->value,
            'join_date' => '2026-01-05',
        ], $overrides);
    }

    public function test_creating_active_employee_automatically_queues_zk_user_command(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->for($branch)->create();
        $position = Position::factory()->for($department)->create();

        $device = ZkDevice::query()->create([
            'device_sn' => 'SF300-BR01',
            'device_name' => 'Mesin Toko A',
            'branch_id' => $branch->id,
            'is_active' => true,
        ]);

        $this->actingAs($hrd)
            ->post(route('employees.store'), $this->employeePayload($branch, $department, $position))
            ->assertRedirect();

        $employee = Employee::query()->where('email', 'rizky.ramadhan@pelitatex.co.id')->firstOrFail();

        $command = ZkAdmsCommand::query()->where('employee_id', $employee->id)->firstOrFail();

        $this->assertSame($device->device_sn, $command->device_sn);
        $this->assertSame('user_upsert', $command->command);
        $this->assertSame('pending', $command->status);
        $this->assertStringContainsString(
            "C:{$command->id}:DATA USER PIN={$employee->employee_number}\tName={$employee->name}\tPri=0",
            $command->payload,
        );
    }

    public function test_updating_and_deactivating_employee_queues_expected_zk_commands(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->for($branch)->create();
        $position = Position::factory()->for($department)->create();

        $employee = Employee::factory()->create([
            'branch_id' => $branch->id,
            'department_id' => $department->id,
            'position_id' => $position->id,
            'name' => 'Andi Pratama',
            'employee_number' => 'P20260101',
            'status' => EmployeeStatus::Active,
        ]);

        $this->actingAs($hrd)
            ->put(route('employees.update', $employee), $this->employeePayload($branch, $department, $position, [
                'name' => 'Andi Pratama Putra',
                'email' => $employee->email,
            ]))
            ->assertRedirect();

        $updateCommand = ZkAdmsCommand::query()
            ->where('employee_id', $employee->id)
            ->latest('id')
            ->firstOrFail();

        $this->assertSame('user_upsert', $updateCommand->command);
        $this->assertNull($updateCommand->device_sn);
        $this->assertStringContainsString('PIN=P20260101', $updateCommand->payload);
        $this->assertStringContainsString('Name=Andi Pratama Putra', $updateCommand->payload);

        $this->actingAs($hrd)
            ->post(route('employees.toggle-status', $employee))
            ->assertRedirect();

        $deleteCommand = ZkAdmsCommand::query()
            ->where('employee_id', $employee->id)
            ->latest('id')
            ->firstOrFail();

        $this->assertSame('user_delete', $deleteCommand->command);
        $this->assertSame("C:{$deleteCommand->id}:DATA DELETE USERINFO PIN=P20260101", $deleteCommand->payload);

        $this->actingAs($hrd)
            ->post(route('employees.toggle-status', $employee))
            ->assertRedirect();

        $reactivateCommand = ZkAdmsCommand::query()
            ->where('employee_id', $employee->id)
            ->latest('id')
            ->firstOrFail();

        $this->assertSame('user_upsert', $reactivateCommand->command);
    }

    public function test_sf300_machine_polls_getrequest_and_acks_devicecmd(): void
    {
        $employee = Employee::factory()->create([
            'employee_number' => 'P20260005',
            'name' => 'Siti Aminah',
        ]);

        $command = ZkAdmsCommand::query()->create([
            'device_sn' => 'SF300-001',
            'employee_id' => $employee->id,
            'command' => 'user_upsert',
            'payload' => "C:1:DATA USER PIN=P20260005\tName=Siti Aminah\tPri=0",
            'status' => 'pending',
        ]);
        $command->update([
            'payload' => "C:{$command->id}:DATA USER PIN=P20260005\tName=Siti Aminah\tPri=0",
        ]);

        $pollResponse = $this->get('/iclock/getrequest?SN=SF300-001');
        $pollResponse->assertOk();
        $this->assertSame($command->fresh()->payload, $pollResponse->getContent());
        $this->assertSame('sent', $command->fresh()->status);

        $this->assertDatabaseHas('zk_devices', [
            'device_sn' => 'SF300-001',
            'is_active' => true,
        ]);

        $ackResponse = $this->call(
            'POST',
            '/iclock/devicecmd?SN=SF300-001',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            "ID={$command->id}&Return=0&CMD=DATA UPDATE USERINFO",
        );

        $ackResponse->assertOk();
        $this->assertSame('acked', $command->fresh()->status);
        $this->assertNotNull($command->fresh()->acked_at);

        $failedCommand = ZkAdmsCommand::query()->create([
            'device_sn' => 'SF300-001',
            'employee_id' => $employee->id,
            'command' => 'user_delete',
            'payload' => 'C:999:DATA DELETE USERINFO PIN=P20260005',
            'status' => 'sent',
        ]);

        $this->call(
            'POST',
            '/iclock/devicecmd?SN=SF300-001',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            "ID={$failedCommand->id}&Return=-1",
        )->assertOk();

        $this->assertSame('failed', $failedCommand->fresh()->status);
    }

    public function test_sf300_cdata_imports_attendance_and_applies_global_rules(): void
    {
        $onTimeEmployee = Employee::factory()->create([
            'employee_number' => 'P20260010',
        ]);
        $lateEmployee = Employee::factory()->create([
            'employee_number' => 'P20260011',
        ]);

        $rawBody = implode("\n", [
            "P20260010\t2026-12-16 09:00:59\t0\t15\t0",
            "P20260010\t2026-12-16 16:45:00\t1\t15\t0",
            "P20260011\t2026-12-16 09:01:00\t0\t15\t0",
            "P20260011\t2026-12-16 16:30:00\t1\t15\t0",
        ]);

        $response = $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-PUSH&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            $rawBody,
        );

        $response->assertOk();
        $this->assertSame('OK:4', $response->getContent());

        // Sending duplicate lines should not duplicate zk_attendance_logs
        $duplicateResponse = $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-PUSH&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            $rawBody,
        );

        $duplicateResponse->assertOk();
        $this->assertSame('OK:0', $duplicateResponse->getContent());
        $this->assertSame(4, ZkAttendanceLog::query()->count());

        $onTimeAttendance = Attendance::query()
            ->where('employee_id', $onTimeEmployee->id)
            ->whereDate('work_date', '2026-12-16')
            ->firstOrFail();

        $this->assertSame(AttendanceStatus::Present, $onTimeAttendance->status);
        $this->assertSame('09:00:59', $onTimeAttendance->check_in);
        $this->assertSame('16:45:00', $onTimeAttendance->check_out);
        $this->assertSame(0, $onTimeAttendance->late_seconds);
        $this->assertSame(0, $onTimeAttendance->early_leaving_seconds);

        $lateAttendance = Attendance::query()
            ->where('employee_id', $lateEmployee->id)
            ->whereDate('work_date', '2026-12-16')
            ->firstOrFail();

        $this->assertSame(AttendanceStatus::Late, $lateAttendance->status);
        $this->assertSame('09:01:00', $lateAttendance->check_in);
        $this->assertSame('16:30:00', $lateAttendance->check_out);
        $this->assertSame(1, $lateAttendance->late_seconds);
        $this->assertSame(900, $lateAttendance->early_leaving_seconds);
    }

    public function test_adms_key_enforces_authentication_when_configured(): void
    {
        config()->set('zkteco.adms_key', 'pelitatex-secret');

        $this->get('/iclock/getrequest?SN=SF300-SEC')->assertUnauthorized();

        $this->withHeader('X-ADMS-KEY', 'pelitatex-secret')
            ->get('/iclock/getrequest?SN=SF300-SEC')
            ->assertOk()
            ->assertSee('OK');
    }

    public function test_hrd_can_manage_fingerprint_devices_and_sync_but_staff_is_forbidden(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $staff = User::factory()->create();
        $branch = Branch::factory()->create();

        Employee::factory()->count(2)->create([
            'branch_id' => $branch->id,
            'status' => EmployeeStatus::Active,
        ]);

        $this->actingAs($staff)
            ->get(route('fingerprint.index'))
            ->assertForbidden();

        $this->actingAs($hrd)
            ->get(route('fingerprint.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('fingerprint/index')
                ->has('devices')
                ->has('commands')
                ->has('logs')
                ->has('rules')
                ->has('stats')
                ->has('admsEndpoints'));

        $this->actingAs($hrd)
            ->post(route('fingerprint.devices.store'), [
                'device_sn' => 'SF300-MAIN',
                'device_name' => 'Mesin Lobby Utama',
                'branch_id' => $branch->id,
                'ip_address' => '192.168.1.201',
                'is_active' => true,
            ])
            ->assertRedirect();

        $device = ZkDevice::query()->where('device_sn', 'SF300-MAIN')->firstOrFail();

        $this->actingAs($hrd)
            ->post(route('fingerprint.sync-employees'), [
                'device_sn' => $device->device_sn,
            ])
            ->assertRedirect();

        $this->assertSame(
            2,
            ZkAdmsCommand::query()->where('device_sn', $device->device_sn)->where('status', 'pending')->count(),
        );

        $command = ZkAdmsCommand::query()->firstOrFail();
        $command->update(['status' => 'failed']);

        $this->actingAs($hrd)
            ->post(route('fingerprint.commands.retry', $command))
            ->assertRedirect();

        $this->assertSame('pending', $command->fresh()->status);

        $this->actingAs($hrd)
            ->put(route('fingerprint.devices.update', $device), [
                'device_sn' => 'SF300-MAIN',
                'device_name' => 'Mesin Lobby Diedit',
                'branch_id' => $branch->id,
                'ip_address' => '192.168.1.202',
                'is_active' => false,
            ])
            ->assertRedirect();

        $this->assertSame('Mesin Lobby Diedit', $device->fresh()->device_name);
        $this->assertFalse($device->fresh()->is_active);

        $this->actingAs($hrd)
            ->delete(route('fingerprint.devices.destroy', $device))
            ->assertRedirect();

        $this->assertDatabaseMissing('zk_devices', ['id' => $device->id]);
    }

    public function test_sf300_boot_handshake_returns_option_block_when_options_all_requested(): void
    {
        $response = $this->get('/iclock/cdata?SN=SF300-OPT&options=all&pushver=2.4.1');

        $response->assertOk()
            ->assertSee('GET OPTION FROM: SF300-OPT')
            ->assertSee('Delay=10')
            ->assertSee('Realtime=1');

        $this->assertDatabaseHas('zk_devices', [
            'device_sn' => 'SF300-OPT',
            'is_active' => true,
        ]);

        $this->get('/iclock/cdata?SN=SF300-OPT')
            ->assertOk()
            ->assertSee('OK');
    }

    public function test_sf300_double_clock_in_with_punch_state_zero_keeps_check_out_null_until_punch_state_one(): void
    {
        $employee = Employee::factory()->create([
            'employee_number' => 'P20260050',
        ]);

        // Two morning check-in scans (state=0) should NOT treat the second scan as check_out
        $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-STRICT&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            implode("\n", [
                "P20260050\t2026-12-16 08:55:00\t0\t15\t0",
                "P20260050\t2026-12-16 08:57:00\t0\t15\t0",
            ]),
        )->assertOk()->assertSee('OK:2');

        $attendance = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', '2026-12-16')
            ->firstOrFail();

        $this->assertSame(AttendanceStatus::Present, $attendance->status);
        $this->assertSame('08:55:00', $attendance->check_in);
        $this->assertNull($attendance->check_out);

        // Afternoon check-out scan (state=1) fills check_out and computes overtime
        $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-STRICT&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            "P20260050\t2026-12-16 17:35:00\t1\t15\t0",
        )->assertOk()->assertSee('OK:1');

        $attendance->refresh();
        $this->assertSame('08:55:00', $attendance->check_in);
        $this->assertSame('17:35:00', $attendance->check_out);
        $this->assertSame(0, $attendance->early_leaving_seconds);
        $this->assertSame(2100, $attendance->overtime_seconds);
    }

    public function test_sf300_ignores_non_attlog_tables_like_operlog(): void
    {
        $response = $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-01&table=OPERLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            "OPLOG 4\t1\t2026-12-16 09:00:00\t0\t0\t0\t0",
        );

        $response->assertOk();
        $this->assertSame('OK:0', $response->getContent());
        $this->assertSame(0, ZkAttendanceLog::query()->count());
    }

    public function test_sf300_accepts_key_value_attlog_and_multiline_devicecmd_acks(): void
    {
        $employee = Employee::factory()->create([
            'employee_number' => 'P20260077',
        ]);

        $this->call(
            'POST',
            '/iclock/cdata?SN=SF300-KV&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            implode("\n", [
                "PIN=P20260077\tCheckTime=2026-12-16 08:50:00\tStatus=0\tVerify=15",
                "PIN=P20260077\tCheckTime=2026-12-16 16:45:00\tStatus=1\tVerify=15",
            ]),
        )->assertOk()->assertSee('OK:2');

        $attendance = Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', '2026-12-16')
            ->firstOrFail();

        $this->assertSame('08:50:00', $attendance->check_in);
        $this->assertSame('16:45:00', $attendance->check_out);

        $cmd1 = ZkAdmsCommand::query()->create([
            'device_sn' => 'SF300-KV',
            'employee_id' => $employee->id,
            'command' => 'user_upsert',
            'payload' => 'C:1:DATA USER PIN=P20260077',
            'status' => 'sent',
        ]);
        $cmd2 = ZkAdmsCommand::query()->create([
            'device_sn' => 'SF300-KV',
            'employee_id' => $employee->id,
            'command' => 'user_upsert',
            'payload' => 'C:2:DATA USER PIN=P20260078',
            'status' => 'sent',
        ]);

        $this->call(
            'POST',
            '/iclock/devicecmd?SN=SF300-KV',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            "ID={$cmd1->id}&Return=0\nID={$cmd2->id}&Return=-2",
        )->assertOk();

        $this->assertSame('acked', $cmd1->fresh()->status);
        $this->assertSame('failed', $cmd2->fresh()->status);
    }

    public function test_api_alias_endpoints_handle_adms_push_and_ack(): void
    {
        $employee = Employee::factory()->create([
            'employee_number' => 'P20260088',
        ]);

        $cmd = ZkAdmsCommand::query()->create([
            'device_sn' => 'SF300-API',
            'employee_id' => $employee->id,
            'command' => 'user_upsert',
            'payload' => 'C:1:DATA USER PIN=P20260088',
            'status' => 'pending',
        ]);
        $cmd->update(['payload' => "C:{$cmd->id}:DATA USER PIN=P20260088"]);

        $this->get('/api/iclock/getrequest?SN=SF300-API')
            ->assertOk()
            ->assertSee("C:{$cmd->id}:DATA USER PIN=P20260088");

        $this->post('/api/zk/adms/command/ack?SN=SF300-API', [
            'id' => $cmd->id,
            'Return' => 0,
        ])->assertOk();

        $this->assertSame('acked', $cmd->fresh()->status);

        $this->call(
            'POST',
            '/api/iclock/cdata?SN=SF300-API&table=ATTLOG',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'text/plain'],
            "P20260088\t2026-12-16 09:00:00\t0\t15\t0",
        )->assertOk()->assertSee('OK:1');

        $this->assertDatabaseHas('zk_attendance_logs', [
            'employee_id' => $employee->id,
            'device_sn' => 'SF300-API',
        ]);
    }
}
