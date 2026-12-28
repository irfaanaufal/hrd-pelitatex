<?php

namespace App\Models;

use App\Enums\EmployeeStatus;
use App\Enums\EmploymentType;
use App\Enums\Gender;
use App\Enums\MaritalStatus;
use Database\Factories\EmployeeFactory;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

#[Appends(['photo_url'])]
#[Fillable([
    'user_id',
    'employee_number',
    'name',
    'email',
    'phone',
    'gender',
    'marital_status',
    'birth_date',
    'address',
    'join_date',
    'branch_id',
    'department_id',
    'position_id',
    'employment_type',
    'status',
    'basic_salary',
    'photo_path',
])]
class Employee extends Model
{
    /** @use HasFactory<EmployeeFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'gender' => Gender::class,
            'marital_status' => MaritalStatus::class,
            'birth_date' => 'date:Y-m-d',
            'join_date' => 'date:Y-m-d',
            'employment_type' => EmploymentType::class,
            'status' => EmployeeStatus::class,
            'basic_salary' => 'decimal:2',
        ];
    }

    public static function nextSequence(): int
    {
        $latest = static::query()->orderByDesc('id')->value('employee_number');

        if (is_string($latest) && preg_match('/(\d{3})$/', $latest, $matches) === 1) {
            return (int) $matches[1] + 1;
        }

        return 1;
    }

    public static function nextEmployeeNumber(?string $joinDate = null): string
    {
        $date = $joinDate === null ? now() : Carbon::parse($joinDate);

        return 'P'.$date->format('ym').str_pad((string) static::nextSequence(), 3, '0', STR_PAD_LEFT);
    }

    /**
     * Get the publicly accessible photo URL.
     *
     * @return Attribute<string|null, never>
     */
    protected function photoUrl(): Attribute
    {
        return Attribute::get(
            fn (): ?string => $this->photo_path === null
                ? null
                : Storage::disk('public')->url($this->photo_path),
        );
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return BelongsTo<Department, $this>
     */
    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    /**
     * @return BelongsTo<Position, $this>
     */
    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class);
    }

    /**
     * @return HasMany<Attendance, $this>
     */
    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    /**
     * @return HasMany<LeaveRequest, $this>
     */
    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }

    /**
     * @return HasMany<ProbationReview, $this>
     */
    public function probationReviews(): HasMany
    {
        return $this->hasMany(ProbationReview::class);
    }
}
