<?php

namespace Database\Seeders;

use App\Enums\PagePermission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class RoleSeeder extends Seeder
{
    /**
     * Seed the application's roles (level 1 = highest authority) and page permissions.
     */
    public function run(): void
    {
        Role::query()
            ->where('guard_name', 'web')
            ->whereNotIn('name', array_keys(Role::LEVELS))
            ->delete();

        foreach (Role::LEVELS as $name => $level) {
            Role::query()->updateOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                ['level' => $level],
            );
        }

        Permission::query()
            ->where('guard_name', 'web')
            ->whereNotIn('name', PagePermission::values())
            ->delete();

        foreach (PagePermission::values() as $permission) {
            Permission::query()->firstOrCreate([
                'name' => $permission,
                'guard_name' => 'web',
            ]);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
