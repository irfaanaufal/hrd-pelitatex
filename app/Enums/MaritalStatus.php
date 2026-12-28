<?php

namespace App\Enums;

enum MaritalStatus: string implements HasLabel
{
    case Single = 'single';
    case Married = 'married';

    public function label(): string
    {
        return match ($this) {
            self::Single => 'Belum Menikah',
            self::Married => 'Menikah',
        };
    }
}
