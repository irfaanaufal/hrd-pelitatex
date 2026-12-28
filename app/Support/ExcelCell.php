<?php

namespace App\Support;

use Shuchkin\SimpleXLSXGen;

final class ExcelCell
{
    /**
     * Prevent spreadsheet formula injection before escaping XML characters for SimpleXLSXGen.
     */
    public static function escapeText(string $value): string
    {
        $trimmed = ltrim($value, ' ');

        if ($trimmed !== '' && in_array($trimmed[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            $value = "'".$value;
        }

        return SimpleXLSXGen::esc($value);
    }
}
