<?php

namespace Tests\Feature\Hrd;

use App\Models\Branch;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BranchManagementTest extends TestCase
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

    public function test_hrd_can_view_branches_index(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $older = Branch::factory()->create(['name' => 'Cabang A']);
        $newer = Branch::factory()->create(['name' => 'Cabang Z']);

        $this->actingAs($hrd)
            ->get(route('branches.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('branches/index')
                ->has('branches.data', 2)
                ->where('branches.data.0.id', $newer->id)
                ->where('branches.data.1.id', $older->id));
    }

    public function test_hrd_can_manage_branches(): void
    {
        $hrd = $this->userWithRole(Role::HRD);

        $this->actingAs($hrd)
            ->post(route('branches.store'), [
                'name' => 'Toko Cabang',
                'address' => 'Jl. Merdeka No. 1',
                'check_in_time' => '08:30',
                'check_out_time' => '17:30',
            ])
            ->assertRedirect(route('branches.index'));

        $branch = Branch::query()->where('name', 'Toko Cabang')->firstOrFail();

        $this->assertSame('08:30:00', $branch->check_in_time);
        $this->assertSame('17:30:00', $branch->check_out_time);

        $this->actingAs($hrd)
            ->put(route('branches.update', $branch), [
                'name' => 'Toko Cabang Baru',
                'address' => 'Jl. Merdeka No. 2',
                'check_in_time' => '09:00',
                'check_out_time' => '18:00',
            ])
            ->assertRedirect(route('branches.index'));

        $this->assertDatabaseHas('branches', [
            'id' => $branch->id,
            'name' => 'Toko Cabang Baru',
            'address' => 'Jl. Merdeka No. 2',
            'check_in_time' => '09:00:00',
            'check_out_time' => '18:00:00',
        ]);

        $this->actingAs($hrd)
            ->delete(route('branches.destroy', $branch))
            ->assertRedirect(route('branches.index'));

        $this->assertDatabaseMissing('branches', ['id' => $branch->id]);
    }

    public function test_branch_name_is_unique(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        Branch::factory()->create(['name' => 'Toko Pusat']);

        $this->actingAs($hrd)
            ->post(route('branches.store'), [
                'name' => 'Toko Pusat',
                'check_in_time' => '08:00',
                'check_out_time' => '17:00',
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_branch_check_out_time_must_be_after_check_in_time(): void
    {
        $hrd = $this->userWithRole(Role::HRD);

        $this->actingAs($hrd)
            ->post(route('branches.store'), [
                'name' => 'Toko Baru',
                'check_in_time' => '09:00',
                'check_out_time' => '08:00',
            ])
            ->assertSessionHasErrors('check_out_time');
    }

    public function test_staff_cannot_access_branch_management(): void
    {
        $staff = User::factory()->create();

        $this->actingAs($staff)->get(route('branches.index'))->assertForbidden();
    }
}
