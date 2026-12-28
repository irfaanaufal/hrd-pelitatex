<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use Database\Factories\AttendanceFactory;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Appends(['attachment_url'])]
#[Fillable([
    'employee_id',
    'work_date',
    'check_in',
    'check_out',
    'status',
    'late_seconds',
    'early_leaving_seconds',
    'overtime_seconds',
    'notes',
    'attachment_path',
])]
class Attendance extends Model
{
    /** @use HasFactory<AttendanceFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'work_date' => 'date:Y-m-d',
            'status' => AttendanceStatus::class,
            'late_seconds' => 'integer',
            'early_leaving_seconds' => 'integer',
            'overtime_seconds' => 'integer',
        ];
    }

    /**
     * Get the authenticated attachment URL.
     *
     * @return Attribute<string|null, never>
     */
    protected function attachmentUrl(): Attribute
    {
        return Attribute::get(
            fn (): ?string => $this->attachment_path === null
                ? null
                : route('attendances.attachment', [
                    'attendance' => $this->id,
                    'filename' => basename($this->attachment_path),
                ]),
        );
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
