<?php

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('users')) {
            return;
        }

        $legacyRoleIds = DB::table('roles')
            ->where('guard_name', 'web')
            ->whereIn('name', ['owner', 'staff', 'crew'])
            ->pluck('id');

        if ($legacyRoleIds->isNotEmpty() && Schema::hasTable('model_has_roles')) {
            DB::table('model_has_roles')->whereIn('role_id', $legacyRoleIds)->delete();
        }

        if ($legacyRoleIds->isNotEmpty() && Schema::hasTable('role_has_permissions')) {
            DB::table('role_has_permissions')->whereIn('role_id', $legacyRoleIds)->delete();
        }

        DB::table('roles')
            ->where('guard_name', 'web')
            ->whereIn('name', ['owner', 'staff', 'crew'])
            ->delete();

        $legacyUsers = User::query()
            ->whereIn('email', [
                'owner@pelitatex.co.id',
                'staff@pelitatex.co.id',
                'crew@pelitatex.co.id',
            ])
            ->get();

        foreach ($legacyUsers as $legacyUser) {
            $legacyUser->syncRoles([]);
            $legacyUser->delete();
        }

        $hrdRole = Role::query()
            ->where('name', Role::HRD)
            ->where('guard_name', 'web')
            ->first();

        if ($hrdRole !== null) {
            $hrdRole->update(['level' => 1]);
        }

        $hrdUser = User::query()->where('email', 'hrd@pelitatex.co.id')->first();
        if ($hrdUser !== null) {
            if ($hrdRole === null) {
                $hrdRole = Role::query()->create([
                    'name' => Role::HRD,
                    'guard_name' => 'web',
                    'level' => 1,
                ]);
            }

            $hrdUser->syncRoles([$hrdRole->name]);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        if (! Schema::hasTable('roles')) {
            return;
        }

        Role::query()
            ->where('name', Role::HRD)
            ->where('guard_name', 'web')
            ->update(['level' => 2]);

        foreach (['owner' => 1, 'staff' => 3, 'crew' => 4] as $name => $level) {
            Role::query()->updateOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                ['level' => $level],
            );
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
