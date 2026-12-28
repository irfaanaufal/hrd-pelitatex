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
 * @property int $employee_id
 * @property int $month_number
 * @property Carbon $period_start
 * @property Carbon $period_end
 * @property string $status
 * @property int $working_days
 * @property int $present_days
 * @property int $late_days
 * @property int $wfh_days
 * @property int $leave_days
 * @property int $sick_days
 * @property int $absent_days
 * @property int $early_leave_days
 * @property string $attendance_score
 * @property string $discipline_score
 * @property string $objective_weighted_score
 * @property string $qualitative_weighted_score
 * @property string $total_score
 * @property string $recommendation
 * @property string|null $final_decision
 * @property string|null $strengths
 * @property string|null $improvements
 * @property string|null $notes
 * @property int|null $evaluated_by
 * @property int|null $finalized_by
 * @property Carbon|null $finalized_at
 * @property Carbon|null $promoted_at
 */
#[Fillable([
    'employee_id',
    'month_number',
    'period_start',
    'period_end',
    'status',
    'working_days',
    'present_days',
    'late_days',
    'wfh_days',
    'leave_days',
    'sick_days',
    'absent_days',
    'early_leave_days',
    'attendance_score',
    'discipline_score',
    'objective_weighted_score',
    'qualitative_weighted_score',
    'total_score',
    'recommendation',
    'final_decision',
    'strengths',
    'improvements',
    'notes',
    'evaluated_by',
    'finalized_by',
    'finalized_at',
    'promoted_at',
])]
class ProbationReview extends Model
{
    use HasFactory;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_FINAL = 'final';

    public const RECOMMEND_PASS = 'pass';

    public const RECOMMEND_FAIL = 'fail';

    public const DECISION_PENDING = 'pending';

    public const DECISION_PROMOTED = 'promoted';

    public const DECISION_TERMINATED = 'terminated';

    protected function casts(): array
    {
        return [
            'month_number' => 'integer',
            'period_start' => 'date:Y-m-d',
            'period_end' => 'date:Y-m-d',
            'working_days' => 'integer',
            'present_days' => 'integer',
            'late_days' => 'integer',
            'wfh_days' => 'integer',
            'leave_days' => 'integer',
            'sick_days' => 'integer',
            'absent_days' => 'integer',
            'early_leave_days' => 'integer',
            'attendance_score' => 'decimal:2',
            'discipline_score' => 'decimal:2',
            'objective_weighted_score' => 'decimal:2',
            'qualitative_weighted_score' => 'decimal:2',
            'total_score' => 'decimal:2',
            'finalized_at' => 'datetime',
            'promoted_at' => 'datetime',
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
     * @return HasMany<ProbationReviewScore, $this>
     */
    public function scores(): HasMany
    {
        return $this->hasMany(ProbationReviewScore::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluated_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function finalizer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'finalized_by');
    }
}
