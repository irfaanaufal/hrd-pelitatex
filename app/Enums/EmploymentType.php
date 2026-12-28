<?php

namespace App\Enums;

enum EmploymentType: string implements HasLabel
{
    case Permanent = 'permanent';
    case Probation = 'probation';
    case Crew = 'crew';

    public function label(): string
    {
        return match ($this) {
            self::Permanent => 'Karyawan Tetap',
            self::Probation => 'Probation',
            self::Crew => 'Crew',
        };
    }
}
