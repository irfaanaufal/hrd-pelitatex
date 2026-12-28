<?php

namespace App\Enums;

enum EmployeeStatus: string implements HasLabel
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Resigned = 'resigned';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Aktif',
            self::Inactive => 'Nonaktif',
            self::Resigned => 'Resign',
        };
    }
}
