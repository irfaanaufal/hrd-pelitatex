<?php

namespace Tests\Feature\Hrd;

use App\Enums\PagePermission;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserManagementTest extends TestCase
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

    public function test_only_it_level_three_can_view_and_manage_users_and_permissions(): void
    {
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);
        $target = $this->userWithRole(Role::HRD);

        $this->actingAs($owner)->get(route('users.index'))->assertForbidden();
        $this->actingAs($hrd)->get(route('users.index'))->assertForbidden();

        $this->actingAs($owner)
            ->put(route('users.permissions.update', $target), [
                'permissions' => [PagePermission::DashboardView->value],
            ])
            ->assertForbidden();

        $this->actingAs($hrd)
            ->put(route('users.permissions.update', $target), [
                'permissions' => [PagePermission::DashboardView->value],
            ])
            ->assertForbidden();

        $this->actingAs($it)
            ->get(route('users.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('users/index')
                ->has('users.data')
                ->where('users.data.0.id', $target->id)
                ->has('roles', 3)
                ->has('pagePermissions', count(PagePermission::groupedOptions())));
    }

    public function test_it_can_create_user_with_custom_page_permissions(): void
    {
        $it = $this->userWithRole(Role::IT);

        $this->actingAs($it)
            ->post(route('users.store'), [
                'name' => 'Pengguna Baru',
                'email' => 'baru@pelitatex.co.id',
                'password' => 'password123',
                'role' => Role::HRD,
                'permissions' => [
                    PagePermission::DashboardView->value,
                    PagePermission::AttendancesDailyView->value,
                ],
            ])
            ->assertRedirect(route('users.index'));

        $hrdUser = User::query()->where('email', 'baru@pelitatex.co.id')->firstOrFail();

        $this->assertTrue($hrdUser->hasRole(Role::HRD));
        $this->assertNotNull($hrdUser->email_verified_at);
        $this->assertTrue($hrdUser->has_custom_permissions);
        $this->assertSame(
            [PagePermission::DashboardView->value, PagePermission::AttendancesDailyView->value],
            $hrdUser->allowedPages(),
        );

        $this->actingAs($it)
            ->post(route('users.store'), [
                'name' => 'Owner Baru',
                'email' => 'owner.baru@pelitatex.co.id',
                'password' => 'password123',
                'role' => Role::OWNER,
            ])
            ->assertRedirect(route('users.index'));

        $ownerUser = User::query()->where('email', 'owner.baru@pelitatex.co.id')->firstOrFail();
        $this->assertTrue($ownerUser->hasRole(Role::OWNER));
    }

    public function test_it_cannot_promote_existing_it_or_modify_owner_and_hrd_credentials_but_can_sync_permissions(): void
    {
        $it = $this->userWithRole(Role::IT);
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $peerIt = $this->userWithRole(Role::IT);

        $this->actingAs($it)
            ->put(route('users.update', $peerIt), [
                'name' => $peerIt->name,
                'email' => $peerIt->email,
                'role' => Role::OWNER,
            ])
            ->assertSessionHasErrors('role');

        $this->actingAs($it)
            ->put(route('users.update', $owner), [
                'name' => 'Diubah IT',
                'email' => $owner->email,
                'role' => Role::IT,
            ])
            ->assertForbidden();

        $this->actingAs($it)
            ->put(route('users.update', $hrd), [
                'name' => 'Diubah IT',
                'email' => $hrd->email,
                'role' => Role::IT,
            ])
            ->assertForbidden();

        $this->actingAs($it)
            ->put(route('users.permissions.update', $hrd), [
                'permissions' => [PagePermission::AttendancesMonthlyView->value],
            ])
            ->assertRedirect(route('users.index'));

        $freshHrd = $hrd->fresh();
        $this->assertNotNull($freshHrd);
        $this->assertTrue($freshHrd->has_custom_permissions);
        $this->assertSame([PagePermission::AttendancesMonthlyView->value], $freshHrd->allowedPages());

        $this->actingAs($it)
            ->put(route('users.permissions.update', $owner), [
                'permissions' => [PagePermission::DashboardView->value],
            ])
            ->assertRedirect(route('users.index'));

        $this->assertSame([PagePermission::DashboardView->value], $owner->fresh()?->allowedPages());
    }

    public function test_it_cannot_change_own_role(): void
    {
        $it = $this->userWithRole(Role::IT);

        $this->actingAs($it)
            ->put(route('users.update', $it), [
                'name' => $it->name,
                'email' => $it->email,
                'role' => Role::HRD,
            ])
            ->assertSessionHasErrors('role');

        $this->assertTrue($it->fresh()?->hasRole(Role::IT) ?? false);
    }

    public function test_it_cannot_delete_own_account(): void
    {
        $it = $this->userWithRole(Role::IT);

        $this->actingAs($it)
            ->delete(route('users.destroy', $it))
            ->assertRedirect(route('users.index'))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('users', ['id' => $it->id]);
    }

    public function test_it_can_delete_another_user_but_owner_and_hrd_are_protected(): void
    {
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);
        $user = User::factory()->create();

        $this->actingAs($it)
            ->delete(route('users.destroy', $user))
            ->assertRedirect(route('users.index'));

        $this->assertDatabaseMissing('users', ['id' => $user->id]);

        $this->actingAs($it)
            ->delete(route('users.destroy', $owner))
            ->assertForbidden();

        $this->actingAs($it)
            ->delete(route('users.destroy', $hrd))
            ->assertForbidden();

        $this->assertDatabaseHas('users', ['id' => $owner->id]);
        $this->assertDatabaseHas('users', ['id' => $hrd->id]);
    }

    public function test_user_without_role_cannot_access_user_management(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('users.index'))->assertForbidden();
    }
}
