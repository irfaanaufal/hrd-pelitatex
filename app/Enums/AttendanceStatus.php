<?php

namespace App\Enums;

enum AttendanceStatus: string implements HasLabel
{
    case Present = 'present';
    case Late = 'late';
    case Absent = 'absent';
    case Leave = 'leave';
    case Sick = 'sick';
    case Holiday = 'holiday';
    case Wfh = 'wfh';

    public function label(): string
    {
        return match ($this) {
            self::Present => 'Hadir',
            self::Late => 'Terlambat',
            self::Absent => 'Alpha',
            self::Leave => 'Izin',
            self::Sick => 'Sakit',
            self::Holiday => 'Libur',
            self::Wfh => 'WFH',
        };
    }
}
