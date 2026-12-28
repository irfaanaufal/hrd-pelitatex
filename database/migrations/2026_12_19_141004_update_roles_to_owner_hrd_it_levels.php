<?php

use App\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles')) {
            return;
        }

        foreach (Role::LEVELS as $name => $level) {
            Role::query()->updateOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                ['level' => $level],
            );
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        if (! Schema::hasTable('roles')) {
            return;
        }

        Role::query()
            ->where('guard_name', 'web')
            ->whereIn('name', [Role::OWNER, Role::IT])
            ->delete();

        Role::query()
            ->where('guard_name', 'web')
            ->where('name', Role::HRD)
            ->update(['level' => 1]);

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
