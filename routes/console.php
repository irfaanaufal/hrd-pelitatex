<?php

use Illuminate\Console\Scheduling\Schedule as ConsoleSchedule;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('attendance:mark-alpha')
    ->everyFiveMinutes()
    ->days([
        ConsoleSchedule::MONDAY,
        ConsoleSchedule::TUESDAY,
        ConsoleSchedule::WEDNESDAY,
        ConsoleSchedule::THURSDAY,
        ConsoleSchedule::FRIDAY,
        ConsoleSchedule::SATURDAY,
    ]);
