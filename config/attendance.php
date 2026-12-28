<?php

return [
    'start_time' => env('ATTENDANCE_START_TIME', '09:00:00'),
    'end_time' => env('ATTENDANCE_END_TIME', '16:45:00'),
    'late_grace_seconds' => (int) env('ATTENDANCE_LATE_GRACE_SECONDS', 59),
    'overtime_start_time' => env('ATTENDANCE_OVERTIME_START_TIME', '17:00:00'),
    'overtime_min_minutes' => (int) env('ATTENDANCE_OVERTIME_MIN_MINUTES', 30),
    'auto_alpha_time' => env('ATTENDANCE_AUTO_ALPHA_TIME', '17:15:00'),
];
