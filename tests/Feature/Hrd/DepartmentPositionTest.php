<?php

namespace Tests\Feature\Hrd;

use App\Models\Branch;
use App\Models\Department;
use App\Models\Position;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DepartmentPositionTest extends TestCase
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

    public function test_hrd_can_manage_departments(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $otherBranch = Branch::factory()->create();

        $this->actingAs($hrd)
            ->post(route('departments.store'), [
                'branch_id' => $branch->id,
                'name' => 'Produksi',
            ])
            ->assertRedirect(route('departments.index'));

        $department = Department::query()
            ->where('branch_id', $branch->id)
            ->where('name', 'Produksi')
            ->firstOrFail();

        $this->actingAs($hrd)
            ->put(route('departments.update', $department), [
                'branch_id' => $otherBranch->id,
                'name' => 'Produksi Baru',
            ])
            ->assertRedirect(route('departments.index'));

        $this->assertDatabaseHas('departments', [
            'id' => $department->id,
            'branch_id' => $otherBranch->id,
            'name' => 'Produksi Baru',
        ]);

        $this->actingAs($hrd)
            ->delete(route('departments.destroy', $department))
            ->assertRedirect(route('departments.index'));

        $this->assertDatabaseMissing('departments', ['id' => $department->id]);
    }

    public function test_department_name_is_unique_per_branch(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branchA = Branch::factory()->create();
        $branchB = Branch::factory()->create();

        Department::factory()->create([
            'branch_id' => $branchA->id,
            'name' => 'Produksi',
        ]);

        $this->actingAs($hrd)
            ->post(route('departments.store'), [
                'branch_id' => $branchA->id,
                'name' => 'Produksi',
            ])
            ->assertSessionHasErrors('name');

        $this->actingAs($hrd)
            ->post(route('departments.store'), [
                'branch_id' => $branchB->id,
                'name' => 'Produksi',
            ])
            ->assertRedirect(route('departments.index'));
    }

    public function test_hrd_can_view_departments_index(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        Department::factory()->count(2)->create();

        $this->actingAs($hrd)
            ->get(route('departments.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('departments/index')
                ->has('departments.data', 2)
                ->has('branches', 2));
    }

    public function test_hrd_can_manage_positions(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);

        $this->actingAs($hrd)
            ->post(route('positions.store'), [
                'branch_id' => $branch->id,
                'department_id' => $department->id,
                'name' => 'Operator',
            ])
            ->assertRedirect(route('positions.index'));

        $position = Position::query()->where('name', 'Operator')->firstOrFail();

        $this->actingAs($hrd)
            ->put(route('positions.update', $position), [
                'branch_id' => $branch->id,
                'department_id' => $department->id,
                'name' => 'Operator Senior',
            ])
            ->assertRedirect(route('positions.index'));

        $this->assertDatabaseHas('positions', [
            'id' => $position->id,
            'name' => 'Operator Senior',
        ]);

        $this->actingAs($hrd)
            ->delete(route('positions.destroy', $position))
            ->assertRedirect(route('positions.index'));

        $this->assertDatabaseMissing('positions', ['id' => $position->id]);
    }

    public function test_position_department_must_belong_to_selected_branch(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branchA = Branch::factory()->create();
        $branchB = Branch::factory()->create();
        $departmentB = Department::factory()->create(['branch_id' => $branchB->id]);

        $this->actingAs($hrd)
            ->post(route('positions.store'), [
                'branch_id' => $branchA->id,
                'department_id' => $departmentB->id,
                'name' => 'Operator',
            ])
            ->assertSessionHasErrors('department_id');
    }

    public function test_position_name_is_unique_within_department(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();
        $department = Department::factory()->create(['branch_id' => $branch->id]);
        Position::factory()->create(['department_id' => $department->id, 'name' => 'Operator']);

        $this->actingAs($hrd)
            ->post(route('positions.store'), [
                'branch_id' => $branch->id,
                'department_id' => $department->id,
                'name' => 'Operator',
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_staff_cannot_access_department_and_position_management(): void
    {
        $staff = User::factory()->create();

        $this->actingAs($staff)->get(route('departments.index'))->assertForbidden();
        $this->actingAs($staff)->get(route('positions.index'))->assertForbidden();
    }

    public function test_departments_and_positions_list_newly_added_items_first(): void
    {
        $hrd = $this->userWithRole(Role::HRD);
        $branch = Branch::factory()->create();

        $olderDept = Department::factory()->create(['branch_id' => $branch->id, 'name' => 'Alpha']);
        $newerDept = Department::factory()->create(['branch_id' => $branch->id, 'name' => 'Zulu']);

        $olderPos = Position::factory()->create(['department_id' => $olderDept->id, 'name' => 'Admin']);
        $newerPos = Position::factory()->create(['department_id' => $olderDept->id, 'name' => 'Zebra']);

        $this->actingAs($hrd)
            ->get(route('departments.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('departments.data.0.id', $newerDept->id)
                ->where('departments.data.1.id', $olderDept->id));

        $this->actingAs($hrd)
            ->get(route('positions.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('positions.data.0.id', $newerPos->id)
                ->where('positions.data.1.id', $olderPos->id));
    }
}
