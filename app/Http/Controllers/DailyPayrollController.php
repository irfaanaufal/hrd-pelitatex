<?php

namespace App\Http\Controllers;

use App\Http\Requests\DailyPayrollRateRequest;
use App\Models\Employee;
use App\Services\DailyPayrollService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

abstract class DailyPayrollController extends Controller
{
    abstract protected function service(): DailyPayrollService;

    abstract protected function inertiaPage(): string;

    abstract protected function periodDeletedMessage(): string;

    public function index(Request $request): Response
    {
        return Inertia::render($this->inertiaPage(), $this->service()->buildIndexData($request));
    }

    public function markPaid(Request $request): RedirectResponse
    {
        $userId = $request->user()?->id;

        if ($userId === null) {
            abort(401);
        }

        $service = $this->service();
        $queryKey = $service->queryKey();

        $validated = $request->validate([
            $queryKey => ['nullable', 'string', 'max:20'],
            'employee_ids' => ['nullable', 'array'],
            'employee_ids.*' => ['integer', 'exists:employees,id'],
        ]);

        $window = $service->resolvePeriodWindow($validated[$queryKey] ?? $request->input($queryKey));
        /** @var list<int>|null $employeeIds */
        $employeeIds = isset($validated['employee_ids'])
            ? array_values(array_map('intval', $validated['employee_ids']))
            : null;

        $paidCount = $service->markEmployeesPaid(
            $window['period_start'],
            $window['period_end'],
            $employeeIds,
            $userId,
        );

        if ($paidCount === 0) {
            $this->toast('error', 'Tidak ada karyawan yang ditandai dibayar.');

            return back();
        }

        $this->toast('success', "{$paidCount} {$service->entityLabel()} berhasil ditandai Dibayar.");

        return back();
    }

    public function cancelEmployeePayment(Request $request, Employee $employee): RedirectResponse
    {
        $service = $this->service();
        $queryKey = $service->queryKey();
        $window = $service->resolvePeriodWindow($request->query($queryKey, $request->input($queryKey)));

        if (! $service->cancelEmployeePayment($window['period_start'], $window['period_end'], $employee)) {
            $this->toast('error', "Status {$employee->name} sudah Belum Dibayar.");

            return back();
        }

        $this->toast('success', "Pembayaran {$employee->name} dibatalkan (kembali Belum Dibayar).");

        return back();
    }

    protected function handleDestroy(Model $payroll): RedirectResponse
    {
        $this->service()->reopenToUnpaid($payroll);

        $this->toast('success', $this->periodDeletedMessage());

        return back();
    }

    protected function handleUpdateRate(DailyPayrollRateRequest $request, Employee $employee): RedirectResponse
    {
        $service = $this->service();
        $queryKey = $service->queryKey();
        $data = $request->validated();

        $result = $service->updateRates(
            [[
                'employee_id' => $employee->id,
                'daily_rate' => $data['daily_rate'],
            ]],
            isset($data[$queryKey]) ? (string) $data[$queryKey] : null,
        );

        $message = $result['locked_paid']
            ? "Upah harian {$employee->name} diperbarui untuk periode berikutnya (periode ini sudah Dibayar)."
            : "Upah harian {$employee->name} berhasil diperbarui.";

        $this->toast('success', $message);

        return back();
    }

    protected function handleBulkUpdateRates(DailyPayrollRateRequest $request): RedirectResponse
    {
        $service = $this->service();
        $queryKey = $service->queryKey();
        $data = $request->validated();

        $result = $service->updateRates(
            $data['rates'],
            isset($data[$queryKey]) ? (string) $data[$queryKey] : null,
        );

        $entity = $service->entityLabel();
        $message = $result['locked_paid']
            ? "Upah harian {$result['updated']} {$entity} diperbarui untuk periode berikutnya (periode ini sudah Dibayar)."
            : "Upah harian {$result['updated']} {$entity} berhasil diperbarui.";

        $this->toast('success', $message);

        return back();
    }

    public function exportExcel(Request $request): HttpResponse
    {
        $service = $this->service();
        $report = $service->buildExportData($request);
        $filename = 'payroll-'.$service->filePrefix().'-'.$report['period']['filter_value'].'.xlsx';

        if ($request->boolean('preview')) {
            return response()->view('exports.daily-payroll-pdf', array_merge($report, [
                'excelFilename' => $filename,
                'excelDownloadUrl' => $request->fullUrlWithQuery(['preview' => null]),
            ]));
        }

        $content = $service->toXlsx($report);

        return response($content, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    public function exportPdf(Request $request): HttpResponse
    {
        $service = $this->service();
        $report = $service->buildExportData($request);
        $filename = 'payroll-'.$service->filePrefix().'-'.$report['period']['filter_value'].'.pdf';

        return Pdf::loadView('exports.daily-payroll-pdf', $report)
            ->setPaper('a4', 'landscape')
            ->stream($filename);
    }

    public function slipPdf(Request $request, Employee $employee): HttpResponse
    {
        $service = $this->service();

        abort_unless($employee->employment_type === $service->employmentType(), 404);

        $data = $service->buildSlipData($employee, $request->query($service->queryKey()));
        $filename = 'slip-'.$service->filePrefix().'-'.$employee->employee_number.'-'.$data['periodCode'].'.pdf';

        return Pdf::loadView('exports.daily-payroll-slip-pdf', $data)
            ->setPaper('a5', 'landscape')
            ->stream($filename);
    }
}
