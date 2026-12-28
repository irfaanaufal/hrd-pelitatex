<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $probation_review_id
 * @property string $criterion_key
 * @property string $criterion_label
 * @property int $weight
 * @property int $score
 * @property string $weighted_score
 * @property string|null $notes
 */
#[Fillable([
    'probation_review_id',
    'criterion_key',
    'criterion_label',
    'weight',
    'score',
    'weighted_score',
    'notes',
])]
class ProbationReviewScore extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return [
            'weight' => 'integer',
            'score' => 'integer',
            'weighted_score' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<ProbationReview, $this>
     */
    public function review(): BelongsTo
    {
        return $this->belongsTo(ProbationReview::class, 'probation_review_id');
    }
}
