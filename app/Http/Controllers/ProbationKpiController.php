<?php

namespace App\Http\Controllers;

use App\Enums\EmploymentType;
use App\Http\Requests\ProbationReviewRequest;
use App\Models\Employee;
use App\Models\ProbationReview;
use App\Services\ProbationKpiService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class ProbationKpiController extends Controller
{
    public function __construct(
        private readonly ProbationKpiService $probationKpis,
    ) {}

    public function index(Request $request): Response
    {
        return Inertia::render('kpi/probation', $this->probationKpis->buildIndexData($request));
    }

    public function storeEvaluation(ProbationReviewRequest $request, Employee $employee): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $hasReviews = $employee->probationReviews()->exists();

        if ($employee->employment_type !== EmploymentType::Probation && ! $hasReviews) {
            abort(404);
        }

        $validated = $request->validated();
        $finalize = $validated['action'] === 'finalize';

        $review = $this->probationKpis->saveEvaluation(
            $employee,
            (int) $validated['month_number'],
            $validated,
            $user,
            $finalize,
        );

        $label = $finalize ? 'difinalisasi' : 'disimpan sebagai Draft';
        $this->toast('success', "KPI Bulan ke-{$review->month_number} {$employee->name} berhasil {$label}.");

        return back();
    }

    public function reopen(ProbationReview $probationReview): RedirectResponse
    {
        $this->probationKpis->reopenEvaluation($probationReview);

        $this->toast('success', "Evaluasi Bulan ke-{$probationReview->month_number} dikembalikan ke Draft.");

        return back();
    }

    public function promote(Request $request, Employee $employee): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        if ($employee->employment_type !== EmploymentType::Probation) {
            $this->toast('error', "{$employee->name} sudah berstatus {$employee->employment_type->label()}.");

            return back();
        }

        $validated = $request->validate([
            'basic_salary' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $salary = array_key_exists('basic_salary', $validated) && $validated['basic_salary'] !== null
            ? (float) $validated['basic_salary']
            : null;

        $this->probationKpis->promoteToPermanent(
            $employee,
            $salary,
            $user,
            $validated['notes'] ?? null,
        );

        $this->toast('success', "{$employee->name} resmi diangkat menjadi Karyawan Tetap.");

        return back();
    }

    public function reportPdf(Employee $employee): HttpResponse
    {
        $hasReviews = $employee->probationReviews()->exists();

        abort_unless(
            $employee->employment_type === EmploymentType::Probation || $hasReviews,
            404,
        );

        $data = $this->probationKpis->buildReportPdfData($employee);
        $filename = 'rapor-kpi-probation-'.$employee->employee_number.'.pdf';

        return Pdf::loadView('exports.probation-kpi-report-pdf', $data)
            ->setPaper('a4', 'portrait')
            ->stream($filename);
    }
}
