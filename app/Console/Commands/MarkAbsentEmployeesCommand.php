<?php

namespace App\Console\Commands;

use App\Services\AutoAlphaAttendanceService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

#[Signature('attendance:mark-alpha {--date= : Tanggal target (YYYY-MM-DD), default hari ini} {--force : Paksa jalankan meski sebelum jam batas}')]
#[Description('Tandai otomatis Alpha untuk karyawan aktif yang belum memiliki absen masuk dan keluar melewati jam batas.')]
class MarkAbsentEmployeesCommand extends Command
{
    public function handle(AutoAlphaAttendanceService $autoAlpha): int
    {
        $rawDate = $this->option('date');
        $force = (bool) $this->option('force');

        if (is_string($rawDate) && trim($rawDate) !== '') {
            try {
                $target = Carbon::createFromFormat('Y-m-d', trim($rawDate));
            } catch (\Throwable) {
                $this->error('Format --date tidak valid. Gunakan format YYYY-MM-DD.');

                return self::INVALID;
            }
        } else {
            $target = now();
        }

        if ($target->isSunday()) {
            $this->info('Hari Minggu dilewati (libur).');

            return self::SUCCESS;
        }

        $isToday = $target->isSameDay(now());
        if ($isToday && ! $force && ! $autoAlpha->isPastCutoff()) {
            $this->info('Belum melewati jam batas otomatis Alpha.');

            return self::SUCCESS;
        }

        $marked = $force || ! $isToday
            ? $autoAlpha->markAbsentForDate($target)
            : $autoAlpha->ensureTodayMarkedIfPastCutoff();

        $this->info("Selesai: {$marked} karyawan ditandai Alpha pada {$target->toDateString()}.");

        return self::SUCCESS;
    }
}
