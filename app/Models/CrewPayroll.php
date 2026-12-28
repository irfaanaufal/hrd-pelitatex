<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon $week_start
 * @property Carbon $week_end
 * @property string $status
 * @property string|null $notes
 * @property Carbon|null $paid_at
 * @property int|null $created_by
 * @property int|null $paid_by
 */
#[Fillable([
    'week_start',
    'week_end',
    'status',
    'notes',
    'paid_at',
    'created_by',
    'paid_by',
])]
class CrewPayroll extends Model
{
    use HasFactory;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PARTIAL = 'partial';

    public const STATUS_PAID = 'paid';

    protected function casts(): array
    {
        return [
            'week_start' => 'date:Y-m-d',
            'week_end' => 'date:Y-m-d',
            'paid_at' => 'datetime',
        ];
    }

    /**
     * @return HasMany<CrewPayrollItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(CrewPayrollItem::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function payer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'paid_by');
    }
}
