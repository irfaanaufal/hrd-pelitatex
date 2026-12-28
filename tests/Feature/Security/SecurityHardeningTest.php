<?php

namespace Tests\Feature\Security;

use App\Enums\AttendanceStatus;
use App\Enums\PagePermission;
use App\Models\Attendance;
use App\Models\Employee;
use App\Models\Role;
use App\Models\User;
use App\Models\ZkDevice;
use App\Services\MonthlyAttendanceReportService;
use App\Support\ExcelCell;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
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

    public function test_zk_adms_fails_closed_when_insecure_local_is_disabled_and_rejects_unregistered_or_inactive_devices(): void
    {
        config([
            'zkteco.adms_key' => '',
            'zkteco.allow_insecure_local' => false,
            'zkteco.auto_register_devices' => false,
        ]);

        $this->get('/iclock/getrequest?SN=SF300-STRICT')->assertUnauthorized();

        config(['zkteco.adms_key' => 'pelitatex-secret']);

        $this->withHeader('X-ADMS-KEY', 'pelitatex-secret')
            ->get('/iclock/getrequest?SN=SF300-UNREGISTERED')
            ->assertForbidden();

        ZkDevice::query()->create([
            'device_sn' => 'SF300-INACTIVE',
            'device_name' => 'Mesin Nonaktif',
            'is_active' => false,
        ]);

        $this->withHeader('X-ADMS-KEY', 'pelitatex-secret')
            ->get('/iclock/getrequest?SN=SF300-INACTIVE')
            ->assertForbidden();

        ZkDevice::query()->create([
            'device_sn' => 'SF300-ACTIVE',
            'device_name' => 'Mesin Aktif',
            'is_active' => true,
        ]);

        $this->withHeader('X-ADMS-KEY', 'pelitatex-secret')
            ->get('/iclock/getrequest?SN=SF300-ACTIVE')
            ->assertOk()
            ->assertSee('OK');
    }

    public function test_attendance_attachments_are_stored_privately_and_require_authorization(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $hrd = $this->userWithRole(Role::HRD);
        $employeeOwner = User::factory()->create();
        $otherUser = User::factory()->create();
        $hrdWithoutAttendanceView = $this->userWithRole(Role::HRD);
        $hrdWithoutAttendanceView->forceFill(['has_custom_permissions' => true])->save();
        $hrdWithoutAttendanceView->syncPermissions([PagePermission::DashboardView->value]);

        $employee = Employee::factory()->create([
            'user_id' => $employeeOwner->id,
        ]);

        $file = UploadedFile::fake()->image('surat-sakit.jpg');

        $this->actingAs($hrd)
            ->post(route('attendances.store'), [
                'employee_id' => $employee->id,
                'work_date' => '2026-06-12',
                'status' => AttendanceStatus::Sick->value,
                'attachment' => $file,
            ])
            ->assertRedirect(route('attendances.index'));

        $attendance = Attendance::query()->firstOrFail();
        $this->assertNotNull($attendance->attachment_path);

        Storage::disk('local')->assertExists($attendance->attachment_path);
        Storage::disk('public')->assertMissing($attendance->attachment_path);

        $attachmentUrl = $attendance->attachment_url;
        $this->assertNotNull($attachmentUrl);
        $this->assertStringContainsString('/attendances/'.$attendance->id.'/attachment/', $attachmentUrl);

        $this->app['auth']->guard('web')->logout();
        $this->flushSession();

        $this->get($attachmentUrl)->assertRedirect(route('login'));
        $this->actingAs($otherUser)->get($attachmentUrl)->assertForbidden();
        $this->actingAs($hrdWithoutAttendanceView)->get($attachmentUrl)->assertForbidden();

        $this->actingAs($employeeOwner)
            ->get($attachmentUrl)
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $this->actingAs($hrd)
            ->get($attachmentUrl)
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $storedPath = $attendance->attachment_path;
        $this->actingAs($hrd)
            ->delete(route('attendances.destroy', $attendance))
            ->assertRedirect();

        Storage::disk('local')->assertMissing($storedPath);
    }

    public function test_excel_exports_sanitize_spreadsheet_formula_injection(): void
    {
        $this->assertSame("'=cmd|' /C calc'!A0", ExcelCell::escapeText("=cmd|' /C calc'!A0"));
        $this->assertSame("'+1+1", ExcelCell::escapeText('+1+1'));
        $this->assertSame("'-10+5", ExcelCell::escapeText('-10+5'));
        $this->assertSame("'@SUM(1,1)", ExcelCell::escapeText('@SUM(1,1)'));
        $this->assertSame("'\t=1+1", ExcelCell::escapeText("\t=1+1"));
        $this->assertSame("' =SUM(A1)", ExcelCell::escapeText(' =SUM(A1)'));

        $xlsx = app(MonthlyAttendanceReportService::class)->toXlsx([
            'sections' => [[
                'month' => '2026-06',
                'monthLabel' => 'Juni 2026',
                'shortLabel' => 'Jun 2026',
                'days' => [],
            ]],
            'branchName' => null,
            'departmentName' => null,
            'employees' => collect([[
                'name' => '=HYPERLINK("http://evil.test","Klik")',
                'days' => [],
                'summary' => [
                    'present' => 1,
                    'late' => 0,
                    'wfh' => 0,
                    'absent' => 0,
                    'sick' => 0,
                    'leave' => 0,
                ],
            ]]),
        ]);

        $sharedStrings = $this->extractZipEntry($xlsx, 'xl/sharedStrings.xml');

        $this->assertIsString($sharedStrings);
        $this->assertStringContainsString("'=HYPERLINK(", $sharedStrings);
    }

    private function extractZipEntry(string $zipBinary, string $targetFilename): ?string
    {
        $offset = 0;
        $length = strlen($zipBinary);

        while ($offset + 30 <= $length && substr($zipBinary, $offset, 4) === "\x50\x4b\x03\x04") {
            $header = unpack('vcmethod/Vcsize/Vusize/vnamelen/vextralen', substr($zipBinary, $offset + 8, 2).substr($zipBinary, $offset + 18, 12));
            if ($header === false) {
                return null;
            }

            $nameStart = $offset + 30;
            $filename = substr($zipBinary, $nameStart, $header['namelen']);
            $dataStart = $nameStart + $header['namelen'] + $header['extralen'];
            $rawData = substr($zipBinary, $dataStart, $header['csize']);

            if ($filename === $targetFilename) {
                return $header['cmethod'] === 8 ? (gzinflate($rawData) ?: null) : $rawData;
            }

            $offset = $dataStart + $header['csize'];
        }

        return null;
    }

    public function test_security_headers_and_safe_month_filter_fallback(): void
    {
        $this->get(route('login'))
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        $staffUser = User::factory()->create();
        Employee::factory()->create(['user_id' => $staffUser->id]);

        $this->actingAs($staffUser)
            ->get(route('attendances.index', ['month' => 'invalid-month']))
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    }
}
