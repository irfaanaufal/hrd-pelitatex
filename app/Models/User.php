<?php

namespace App\Models;

use App\Enums\PagePermission;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property bool $has_custom_permissions
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'has_custom_permissions'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'has_custom_permissions' => 'boolean',
        ];
    }

    /**
     * Get the user's role level (lower number = higher authority).
     */
    public function level(): ?int
    {
        $level = $this->roles->min('level');

        return $level === null ? null : (int) $level;
    }

    /**
     * Determine if the user's role level is at most the given level.
     */
    public function hasLevel(int $maxLevel): bool
    {
        $level = $this->level();

        return $level !== null && $level <= $maxLevel;
    }

    /**
     * Determine if the user has the exact given role level.
     */
    public function isExactLevel(int $level): bool
    {
        return $this->level() === $level;
    }

    /**
     * Only level 3 (IT) can manage users and page access permissions.
     */
    public function canManageAccess(): bool
    {
        return $this->isExactLevel(3);
    }

    public function canAccessPage(PagePermission|string $permission): bool
    {
        if (! $this->hasLevel(3)) {
            return false;
        }

        if (! $this->has_custom_permissions) {
            return true;
        }

        $permissionName = $permission instanceof PagePermission ? $permission->value : $permission;

        return $this->hasDirectPermission($permissionName);
    }

    /**
     * @return list<string>
     */
    public function allowedPages(): array
    {
        if (! $this->hasLevel(3)) {
            return [];
        }

        if (! $this->has_custom_permissions) {
            return PagePermission::values();
        }

        return array_values(array_filter(
            PagePermission::values(),
            fn (string $permission): bool => $this->hasDirectPermission($permission),
        ));
    }

    public function firstAllowedRouteName(): ?string
    {
        foreach (PagePermission::cases() as $permission) {
            $routeName = $permission->routeName();

            if ($routeName !== null && $this->canAccessPage($permission)) {
                return $routeName;
            }
        }

        return null;
    }

    /**
     * Get the employee record linked to the user.
     *
     * @return HasOne<Employee, $this>
     */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }
}
