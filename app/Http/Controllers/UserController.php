<?php

namespace App\Http\Controllers;

use App\Enums\PagePermission;
use App\Http\Requests\UserPermissionsRequest;
use App\Http\Requests\UserRequest;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\PermissionRegistrar;

class UserController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'role' => trim((string) $request->query('role', '')),
        ];

        $users = User::query()
            ->with(['roles:id,name,level', 'permissions:id,name'])
            ->when($filters['search'] !== '', function ($query) use ($filters): void {
                $search = $filters['search'];
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($filters['role'] !== '', fn ($query) => $query->role($filters['role']))
            ->latest('id')
            ->paginate(10)
            ->withQueryString()
            ->through(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'level' => $user->level(),
                'roles' => $user->roles->map(fn (Role $role): array => [
                    'id' => $role->id,
                    'name' => $role->name,
                    'level' => $role->level,
                ])->values()->all(),
                'has_custom_permissions' => $user->has_custom_permissions,
                'allowed_pages' => $user->allowedPages(),
                'can_manage_access' => $user->canManageAccess(),
                'can_edit_credentials' => ($user->level() ?? PHP_INT_MAX) >= 3,
                'created_at' => $user->created_at?->toISOString(),
            ]);

        return Inertia::render('users/index', [
            'users' => $users,
            'filters' => $filters,
            'roles' => Role::query()->orderBy('level')->get(['id', 'name', 'level']),
            'pagePermissions' => PagePermission::groupedOptions(),
        ]);
    }

    public function store(UserRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'has_custom_permissions' => array_key_exists('permissions', $data),
        ]);

        $user->markEmailAsVerified();
        $user->syncRoles([$data['role']]);

        if (array_key_exists('permissions', $data)) {
            $user->syncPermissions($data['permissions'] ?? []);
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        }

        $this->toast('success', 'Pengguna berhasil ditambahkan.');

        return to_route('users.index')
            ->with('success', 'Pengguna berhasil ditambahkan.');
    }

    public function update(UserRequest $request, User $user): RedirectResponse
    {
        abort_if(
            ($user->level() ?? PHP_INT_MAX) < 3,
            403,
            'Akun Owner dan HRD hanya dapat diatur hak akses halamannya, tidak dapat diubah kredensial atau rolenya.',
        );

        $data = $request->validated();

        if ($user->is($request->user()) && ! $user->hasRole($data['role'])) {
            $this->toast('error', 'Anda tidak dapat mengubah level akun sendiri.');

            return to_route('users.index')
                ->with('error', 'Anda tidak dapat mengubah level akun sendiri.');
        }

        $user->update([
            'name' => $data['name'],
            'email' => $data['email'],
            ...(array_key_exists('permissions', $data) ? ['has_custom_permissions' => true] : []),
        ]);

        if (! empty($data['password'])) {
            $user->update(['password' => $data['password']]);
        }

        $user->syncRoles([$data['role']]);

        if (array_key_exists('permissions', $data)) {
            $user->syncPermissions($data['permissions'] ?? []);
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        }

        $this->toast('success', 'Data pengguna berhasil diperbarui.');

        return to_route('users.index')
            ->with('success', 'Data pengguna berhasil diperbarui.');
    }

    public function updatePermissions(UserPermissionsRequest $request, User $user): RedirectResponse
    {
        $permissions = $request->validated('permissions', []);

        $user->forceFill(['has_custom_permissions' => true])->save();
        $user->syncPermissions($permissions);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->toast('success', 'Hak akses halaman untuk '.$user->name.' berhasil diperbarui.');

        return to_route('users.index')
            ->with('success', 'Hak akses halaman berhasil diperbarui.');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        abort_if(
            ($user->level() ?? PHP_INT_MAX) < 3,
            403,
            'Akun Owner dan HRD tidak dapat dihapus.',
        );

        if ($user->is($request->user())) {
            $this->toast('error', 'Anda tidak dapat menghapus akun sendiri.');

            return to_route('users.index')
                ->with('error', 'Anda tidak dapat menghapus akun sendiri.');
        }

        if ($user->hasRole(Role::OWNER) && User::role(Role::OWNER)->count() <= 1) {
            $this->toast('error', 'Akun Owner terakhir tidak dapat dihapus.');

            return to_route('users.index')
                ->with('error', 'Akun Owner terakhir tidak dapat dihapus.');
        }

        if ($user->hasRole(Role::HRD) && User::role(Role::HRD)->count() <= 1) {
            $this->toast('error', 'Akun HRD terakhir tidak dapat dihapus.');

            return to_route('users.index')
                ->with('error', 'Akun HRD terakhir tidak dapat dihapus.');
        }

        $user->delete();

        $this->toast('success', 'Pengguna berhasil dihapus.');

        return to_route('users.index')
            ->with('success', 'Pengguna berhasil dihapus.');
    }
}
