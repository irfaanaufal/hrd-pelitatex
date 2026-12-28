<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $crew_payroll_id
 * @property int $employee_id
 * @property string $daily_rate
 * @property int $work_days
 * @property int $present_days
 * @property int $late_days
 * @property int $wfh_days
 * @property int $leave_days
 * @property int $sick_days
 * @property int $absent_days
 * @property string $gross_pay
 * @property \Illuminate\Support\Carbon|null $paid_at
 * @property int|null $paid_by
 */
#[Fillable([
    'crew_payroll_id',
    'employee_id',
    'daily_rate',
    'work_days',
    'present_days',
    'late_days',
    'wfh_days',
    'leave_days',
    'sick_days',
    'absent_days',
    'gross_pay',
    'paid_at',
    'paid_by',
])]
class CrewPayrollItem extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return [
            'daily_rate' => 'decimal:2',
            'work_days' => 'integer',
            'present_days' => 'integer',
            'late_days' => 'integer',
            'wfh_days' => 'integer',
            'leave_days' => 'integer',
            'sick_days' => 'integer',
            'absent_days' => 'integer',
            'gross_pay' => 'decimal:2',
            'paid_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function payer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'paid_by');
    }

    /**
     * @return BelongsTo<CrewPayroll, $this>
     */
    public function crewPayroll(): BelongsTo
    {
        return $this->belongsTo(CrewPayroll::class);
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
