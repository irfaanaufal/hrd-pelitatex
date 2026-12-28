<?php

namespace App\Http\Requests;

use App\Enums\PagePermission;
use App\Services\ProbationKpiService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProbationReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        if ($this->input('action') === 'finalize') {
            return $user->canAccessPage(PagePermission::KpiProbationFinalize);
        }

        return $user->canAccessPage(PagePermission::KpiProbationAssess);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $criteriaKeys = array_keys(ProbationKpiService::CRITERIA);

        return [
            'month_number' => ['required', 'integer', 'in:1,2,3'],
            'action' => ['required', 'string', Rule::in(['draft', 'finalize'])],
            'strengths' => ['nullable', 'string', 'max:2000'],
            'improvements' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'scores' => ['required', 'array', 'size:'.count($criteriaKeys)],
            'scores.*.criterion_key' => ['required', 'string', Rule::in($criteriaKeys)],
            'scores.*.score' => ['required', 'integer', 'min:1', 'max:5'],
            'scores.*.notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'month_number' => 'bulan evaluasi',
            'scores' => 'nilai indikator KPI',
            'scores.*.score' => 'skor indikator',
            'strengths' => 'kelebihan karyawan',
            'improvements' => 'area perbaikan',
            'notes' => 'catatan evaluasi',
        ];
    }
}
