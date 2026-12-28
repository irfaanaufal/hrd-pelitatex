<?php

namespace Tests\Feature\Authorization;

use App\Enums\PagePermission;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class LevelAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);

        Route::middleware(['auth', 'level:3'])->get('/testing/level-3', fn () => 'level 3');
        Route::middleware(['auth', 'level:2'])->get('/testing/level-2', fn () => 'level 2');
        Route::middleware(['auth', 'level:1'])->get('/testing/level-1', fn () => 'level 1');
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    public function test_owner_hrd_and_it_follow_level_hierarchy(): void
    {
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);

        $this->actingAs($owner)->get('/testing/level-1')->assertOk();
        $this->actingAs($owner)->get('/testing/level-2')->assertOk();
        $this->actingAs($owner)->get('/testing/level-3')->assertOk();

        $this->actingAs($hrd)->get('/testing/level-1')->assertForbidden();
        $this->actingAs($hrd)->get('/testing/level-2')->assertOk();
        $this->actingAs($hrd)->get('/testing/level-3')->assertOk();

        $this->actingAs($it)->get('/testing/level-1')->assertForbidden();
        $this->actingAs($it)->get('/testing/level-2')->assertForbidden();
        $this->actingAs($it)->get('/testing/level-3')->assertOk();
    }

    public function test_owner_hrd_and_it_have_full_access_to_operational_pages_and_only_it_can_manage_users(): void
    {
        $operationalPages = [
            route('dashboard'),
            route('employees.index'),
            route('attendances.index'),
            route('attendances.monthly'),
            route('branches.index'),
            route('departments.index'),
            route('positions.index'),
            route('fingerprint.index'),
        ];

        foreach ([Role::OWNER, Role::HRD, Role::IT] as $roleName) {
            $user = $this->userWithRole($roleName);

            foreach ($operationalPages as $url) {
                $this->actingAs($user)->get($url)->assertOk();
            }
        }

        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);

        $this->actingAs($owner)->get(route('users.index'))->assertForbidden();
        $this->actingAs($hrd)->get(route('users.index'))->assertForbidden();
        $this->actingAs($it)->get(route('users.index'))->assertOk();
    }

    public function test_per_user_page_permissions_block_unchecked_pages_and_redirect_dashboard(): void
    {
        $it = $this->userWithRole(Role::IT);
        $hrd = $this->userWithRole(Role::HRD);

        $this->actingAs($it)
            ->put(route('users.permissions.update', $hrd), [
                'permissions' => [
                    PagePermission::AttendancesDailyView->value,
                    PagePermission::AttendancesMonthlyView->value,
                ],
            ])
            ->assertRedirect(route('users.index'));

        $hrd = $hrd->fresh();
        $this->assertNotNull($hrd);

        // Allowed pages work
        $this->actingAs($hrd)->get(route('attendances.index'))->assertOk();
        $this->actingAs($hrd)->get(route('attendances.monthly'))->assertOk();

        // Unchecked pages return 403 Forbidden
        $this->actingAs($hrd)->get(route('employees.index'))->assertForbidden();
        $this->actingAs($hrd)->get(route('branches.index'))->assertForbidden();
        $this->actingAs($hrd)->get(route('fingerprint.index'))->assertForbidden();

        // Dashboard redirects cleanly to first allowed page when dashboard.view is unchecked
        $this->actingAs($hrd)
            ->get(route('dashboard'))
            ->assertRedirect(route('attendances.index'));
    }

    public function test_granular_action_permissions_block_disallowed_actions_even_when_view_is_allowed(): void
    {
        $it = $this->userWithRole(Role::IT);
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        $position = Position::factory()->create([
            'department_id' => $department->id,
        ]);
        $employee = Employee::factory()->create([
            'branch_id' => $branch->id,
            'department_id' => $department->id,
            'position_id' => $position->id,
        ]);
        $attendance = Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-12-18',
        ]);

        $this->actingAs($it)
            ->put(route('users.permissions.update', $hrd), [
                'permissions' => [
                    PagePermission::AttendancesDailyView->value,
                    PagePermission::AttendancesMonthlyView->value,
                    PagePermission::EmployeesView->value,
                    PagePermission::BranchesView->value,
                    PagePermission::DepartmentsView->value,
                    PagePermission::PositionsView->value,
                    PagePermission::FingerprintView->value,
                ],
            ])
            ->assertRedirect(route('users.index'));

        $hrd = $hrd->fresh();
        $this->assertNotNull($hrd);

        // View-only pages succeed
        $this->actingAs($hrd)->get(route('attendances.index'))->assertOk();
        $this->actingAs($hrd)->get(route('attendances.monthly'))->assertOk();
        $this->actingAs($hrd)->get(route('employees.index'))->assertOk();
        $this->actingAs($hrd)->get(route('employees.show', $employee))->assertOk();
        $this->actingAs($hrd)->get(route('branches.index'))->assertOk();
        $this->actingAs($hrd)->get(route('departments.index'))->assertOk();
        $this->actingAs($hrd)->get(route('positions.index'))->assertOk();
        $this->actingAs($hrd)->get(route('fingerprint.index'))->assertOk();

        // Action endpoints without action permissions return 403 Forbidden
        $this->actingAs($hrd)->post(route('attendances.store'), [])->assertForbidden();
        $this->actingAs($hrd)->put(route('attendances.update', $attendance), [])->assertForbidden();
        $this->actingAs($hrd)->delete(route('attendances.destroy', $attendance))->assertForbidden();
        $this->actingAs($hrd)->post(route('attendances.bulk'), [])->assertForbidden();
        $this->actingAs($hrd)->get(route('attendances.monthly.export.excel'))->assertForbidden();
        $this->actingAs($hrd)->get(route('attendances.monthly.export.pdf'))->assertForbidden();
        $this->actingAs($hrd)->get(route('employees.create'))->assertForbidden();
        $this->actingAs($hrd)->post(route('employees.store'), [])->assertForbidden();
        $this->actingAs($hrd)->get(route('employees.edit', $employee))->assertForbidden();
        $this->actingAs($hrd)->post(route('branches.store'), [])->assertForbidden();
        $this->actingAs($hrd)->post(route('departments.store'), [])->assertForbidden();
        $this->actingAs($hrd)->post(route('positions.store'), [])->assertForbidden();
        $this->actingAs($hrd)->put(route('attendances.rules.update'), [])->assertForbidden();
        $this->actingAs($hrd)->post(route('fingerprint.sync-employees'), [])->assertForbidden();

        // Granting specific action permissions unlocks only those actions
        $this->actingAs($it)
            ->put(route('users.permissions.update', $hrd), [
                'permissions' => [
                    PagePermission::AttendancesDailyView->value,
                    PagePermission::AttendancesDailyCreate->value,
                    PagePermission::AttendancesMonthlyView->value,
                    PagePermission::AttendancesMonthlyExport->value,
                ],
            ])
            ->assertRedirect(route('users.index'));

        $hrd = $hrd->fresh();
        $this->assertNotNull($hrd);

        $this->actingAs($hrd)->get(route('attendances.monthly.export.excel'))->assertOk();
        $this->actingAs($hrd)->post(route('attendances.store'), [])->assertSessionHasErrors();
        $this->actingAs($hrd)->delete(route('attendances.destroy', $attendance))->assertForbidden();
    }

    public function test_user_without_role_cannot_access_level_routes(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get('/testing/level-1')
            ->assertForbidden();

        $this->actingAs($user)
            ->get('/testing/level-2')
            ->assertForbidden();

        $this->actingAs($user)
            ->get('/testing/level-3')
            ->assertForbidden();
    }

    public function test_lower_level_role_cannot_access_higher_level_routes(): void
    {
        Role::query()->create(['name' => 'viewer', 'guard_name' => 'web', 'level' => 4]);
        $viewer = $this->userWithRole('viewer');

        $this->actingAs($viewer)->get('/testing/level-1')->assertForbidden();
        $this->actingAs($viewer)->get('/testing/level-2')->assertForbidden();
        $this->actingAs($viewer)->get('/testing/level-3')->assertForbidden();
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/testing/level-1')->assertRedirect('/login');
        $this->get('/testing/level-2')->assertRedirect('/login');
        $this->get('/testing/level-3')->assertRedirect('/login');
    }

    public function test_seeded_roles_contain_owner_hrd_and_it_levels(): void
    {
        $levels = Role::query()
            ->orderBy('level')
            ->pluck('level', 'name')
            ->all();

        $this->assertSame([
            Role::OWNER => 1,
            Role::HRD => 2,
            Role::IT => 3,
        ], $levels);
    }

    public function test_user_level_returns_highest_authority_role_level(): void
    {
        $user = User::factory()->create();
        $user->assignRole(Role::OWNER, Role::IT);

        $this->assertSame(1, $user->level());
        $this->assertTrue($user->hasLevel(1));
        $this->assertTrue($user->hasLevel(2));
        $this->assertTrue($user->hasLevel(3));
    }
}
