<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'employee_id',
    'employee_code',
    'device_sn',
    'punch_time',
    'punch_state',
    'verify_type',
    'work_code',
    'raw_payload',
])]
class ZkAttendanceLog extends Model
{
    protected function casts(): array
    {
        return [
            'punch_time' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
