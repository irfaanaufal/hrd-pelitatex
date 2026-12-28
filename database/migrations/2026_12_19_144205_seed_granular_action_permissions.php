<?php

use App\Enums\PagePermission;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('permissions')) {
            return;
        }

        foreach (PagePermission::values() as $permission) {
            Permission::query()->firstOrCreate([
                'name' => $permission,
                'guard_name' => 'web',
            ]);
        }

        $legacyMap = [
            'employees.manage' => ['employees.view', 'employees.create', 'employees.edit', 'employees.delete'],
            'attendances.daily' => ['attendances.daily.view', 'attendances.daily.create', 'attendances.daily.edit', 'attendances.daily.delete', 'attendances.daily.bulk'],
            'attendances.monthly' => ['attendances.monthly.view', 'attendances.monthly.export'],
            'branches.manage' => ['branches.view', 'branches.create', 'branches.edit', 'branches.delete'],
            'departments.manage' => ['departments.view', 'departments.create', 'departments.edit', 'departments.delete'],
            'positions.manage' => ['positions.view', 'positions.create', 'positions.edit', 'positions.delete'],
            'fingerprint.manage' => ['fingerprint.view', 'fingerprint.manage', 'fingerprint.rules'],
        ];

        User::query()
            ->where('has_custom_permissions', true)
            ->with('permissions:id,name')
            ->get()
            ->each(function (User $user) use ($legacyMap): void {
                $expanded = [];

                foreach ($user->permissions->pluck('name') as $name) {
                    if (isset($legacyMap[$name])) {
                        array_push($expanded, ...$legacyMap[$name]);
                    } elseif (in_array($name, PagePermission::values(), true)) {
                        $expanded[] = $name;
                    }
                }

                $user->syncPermissions(array_values(array_unique($expanded)));
            });

        Permission::query()
            ->where('guard_name', 'web')
            ->whereNotIn('name', PagePermission::values())
            ->delete();

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // No destructive rollback for granular permissions.
    }
};
