<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'device_sn',
    'employee_id',
    'command',
    'payload',
    'status',
    'sent_at',
    'acked_at',
    'response_payload',
    'created_by',
])]
class ZkAdmsCommand extends Model
{
    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
            'acked_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
