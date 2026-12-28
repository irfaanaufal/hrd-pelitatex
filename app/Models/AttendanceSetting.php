<?php

namespace App\Models;

use App\Services\AttendanceRuleService;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;

#[Fillable([
    'start_time',
    'end_time',
    'late_grace_seconds',
    'overtime_start_time',
    'overtime_min_minutes',
    'auto_alpha_time',
    'updated_by',
])]
class AttendanceSetting extends Model
{
    protected static function booted(): void
    {
        $flushCache = static function (): void {
            Cache::forget(AttendanceRuleService::CACHE_KEY);
        };

        static::saved($flushCache);
        static::deleted($flushCache);
    }

    protected function casts(): array
    {
        return [
            'late_grace_seconds' => 'integer',
            'overtime_min_minutes' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
