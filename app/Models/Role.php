<?php

namespace App\Models;

use Spatie\Permission\Models\Role as SpatieRole;

class Role extends SpatieRole
{
    /**
     * The Owner role name.
     */
    public const OWNER = 'owner';

    /**
     * The HRD role name.
     */
    public const HRD = 'hrd';

    /**
     * The IT role name.
     */
    public const IT = 'it';

    /**
     * Role names mapped to their level (lower number = higher authority).
     *
     * @var array<string, int>
     */
    public const LEVELS = [
        self::OWNER => 1,
        self::HRD => 2,
        self::IT => 3,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'level' => 'integer',
        ];
    }
}
