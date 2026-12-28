<?php

use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\BranchController;
use App\Http\Controllers\CrewPayrollController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\PositionController;
use App\Http\Controllers\ProbationKpiController;
use App\Http\Controllers\ProbationPayrollController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\ZkAdmsController;
use App\Http\Controllers\ZkDeviceController;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request): RedirectResponse {
    if ($request->user() !== null) {
        return to_route($request->user()->firstAllowedRouteName() ?? 'dashboard');
    }

    return to_route('login');
})->name('home');

Route::middleware('throttle:120,1')->group(function () {
    Route::match(['get', 'post'], 'iclock/cdata', [ZkAdmsController::class, 'receive'])->name('zk.adms.cdata');
    Route::match(['get', 'post'], 'iclock/getrequest', [ZkAdmsController::class, 'receive'])->name('zk.adms.getrequest');
    Route::match(['get', 'post'], 'iclock/devicecmd', [ZkAdmsController::class, 'commandAck'])->name('zk.adms.devicecmd');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('employees/{employee}', [EmployeeController::class, 'show'])
        ->whereNumber('employee')
        ->name('employees.show');

    Route::get('attendances', [AttendanceController::class, 'index'])->name('attendances.index');
    Route::get('attendances/{attendance}/attachment/{filename?}', [AttendanceController::class, 'attachment'])
        ->whereNumber('attendance')
        ->name('attendances.attachment');
    Route::post('attendances/check-in', [AttendanceController::class, 'checkIn'])->name('attendances.check-in');
    Route::post('attendances/check-out', [AttendanceController::class, 'checkOut'])->name('attendances.check-out');

    Route::middleware('level:3')->group(function () {
        Route::get('employees', [EmployeeController::class, 'index'])
            ->middleware('page.access:employees.view')
            ->name('employees.index');
        Route::get('employees/create', [EmployeeController::class, 'create'])
            ->middleware('page.access:employees.create')
            ->name('employees.create');
        Route::post('employees', [EmployeeController::class, 'store'])
            ->middleware('page.access:employees.create')
            ->name('employees.store');
        Route::get('employees/{employee}/edit', [EmployeeController::class, 'edit'])
            ->middleware('page.access:employees.edit')
            ->name('employees.edit');
        Route::match(['put', 'patch'], 'employees/{employee}', [EmployeeController::class, 'update'])
            ->middleware('page.access:employees.edit')
            ->name('employees.update');
        Route::post('employees/{employee}/toggle-status', [EmployeeController::class, 'toggleStatus'])
            ->middleware('page.access:employees.edit')
            ->name('employees.toggle-status');
        Route::delete('employees/{employee}', [EmployeeController::class, 'destroy'])
            ->middleware('page.access:employees.delete')
            ->name('employees.destroy');

        Route::get('branches', [BranchController::class, 'index'])
            ->middleware('page.access:branches.view')
            ->name('branches.index');
        Route::post('branches', [BranchController::class, 'store'])
            ->middleware('page.access:branches.create')
            ->name('branches.store');
        Route::match(['put', 'patch'], 'branches/{branch}', [BranchController::class, 'update'])
            ->middleware('page.access:branches.edit')
            ->name('branches.update');
        Route::delete('branches/{branch}', [BranchController::class, 'destroy'])
            ->middleware('page.access:branches.delete')
            ->name('branches.destroy');

        Route::get('departments', [DepartmentController::class, 'index'])
            ->middleware('page.access:departments.view')
            ->name('departments.index');
        Route::post('departments', [DepartmentController::class, 'store'])
            ->middleware('page.access:departments.create')
            ->name('departments.store');
        Route::match(['put', 'patch'], 'departments/{department}', [DepartmentController::class, 'update'])
            ->middleware('page.access:departments.edit')
            ->name('departments.update');
        Route::delete('departments/{department}', [DepartmentController::class, 'destroy'])
            ->middleware('page.access:departments.delete')
            ->name('departments.destroy');

        Route::get('positions', [PositionController::class, 'index'])
            ->middleware('page.access:positions.view')
            ->name('positions.index');
        Route::post('positions', [PositionController::class, 'store'])
            ->middleware('page.access:positions.create')
            ->name('positions.store');
        Route::match(['put', 'patch'], 'positions/{position}', [PositionController::class, 'update'])
            ->middleware('page.access:positions.edit')
            ->name('positions.update');
        Route::delete('positions/{position}', [PositionController::class, 'destroy'])
            ->middleware('page.access:positions.delete')
            ->name('positions.destroy');

        Route::get('attendances/monthly', [AttendanceController::class, 'monthly'])
            ->middleware('page.access:attendances.monthly.view')
            ->name('attendances.monthly');
        Route::middleware(['page.access:attendances.monthly.export', 'throttle:30,1'])->group(function () {
            Route::get('attendances/monthly/export/excel', [AttendanceController::class, 'exportMonthlyExcel'])->name('attendances.monthly.export.excel');
            Route::get('attendances/monthly/export/pdf', [AttendanceController::class, 'exportMonthlyPdf'])->name('attendances.monthly.export.pdf');
        });

        Route::put('attendances/rules', [AttendanceController::class, 'updateRules'])
            ->middleware('page.access:fingerprint.rules')
            ->name('attendances.rules.update');

        Route::get('fingerprint', [ZkDeviceController::class, 'index'])
            ->middleware('page.access:fingerprint.view')
            ->name('fingerprint.index');
        Route::middleware('page.access:fingerprint.manage')->group(function () {
            Route::post('fingerprint/devices', [ZkDeviceController::class, 'store'])->name('fingerprint.devices.store');
            Route::put('fingerprint/devices/{zkDevice}', [ZkDeviceController::class, 'update'])->name('fingerprint.devices.update');
            Route::delete('fingerprint/devices/{zkDevice}', [ZkDeviceController::class, 'destroy'])->name('fingerprint.devices.destroy');
            Route::post('fingerprint/sync-employees', [ZkDeviceController::class, 'syncEmployees'])->name('fingerprint.sync-employees');
            Route::post('fingerprint/commands/{zkAdmsCommand}/retry', [ZkDeviceController::class, 'retryCommand'])->name('fingerprint.commands.retry');
        });

        Route::post('attendances/bulk', [AttendanceController::class, 'bulkStore'])
            ->middleware('page.access:attendances.daily.bulk')
            ->name('attendances.bulk');
        Route::post('attendances', [AttendanceController::class, 'store'])
            ->middleware('page.access:attendances.daily.create')
            ->name('attendances.store');
        Route::put('attendances/{attendance}', [AttendanceController::class, 'update'])
            ->whereNumber('attendance')
            ->middleware('page.access:attendances.daily.edit')
            ->name('attendances.update');
        Route::delete('attendances/{attendance}', [AttendanceController::class, 'destroy'])
            ->whereNumber('attendance')
            ->middleware('page.access:attendances.daily.delete')
            ->name('attendances.destroy');

        Route::get('payroll/crew', [CrewPayrollController::class, 'index'])
            ->middleware('page.access:payroll.crew.view')
            ->name('payroll.crew.index');

        Route::middleware('page.access:payroll.crew.pay')->group(function () {
            Route::post('payroll/crew/pay', [CrewPayrollController::class, 'markPaid'])->name('payroll.crew.pay');
            Route::delete('payroll/crew/employees/{employee}', [CrewPayrollController::class, 'cancelEmployeePayment'])->name('payroll.crew.employees.cancel');
            Route::delete('payroll/crew/{crewPayroll}', [CrewPayrollController::class, 'destroy'])->name('payroll.crew.destroy');
        });

        Route::middleware('page.access:payroll.crew.rates')->group(function () {
            Route::patch('payroll/crew/rates/{employee}', [CrewPayrollController::class, 'updateRate'])->name('payroll.crew.rates.update');
            Route::post('payroll/crew/rates/bulk', [CrewPayrollController::class, 'bulkUpdateRates'])->name('payroll.crew.rates.bulk');
        });

        Route::middleware(['page.access:payroll.crew.export', 'throttle:30,1'])->group(function () {
            Route::get('payroll/crew/export/excel', [CrewPayrollController::class, 'exportExcel'])->name('payroll.crew.export.excel');
            Route::get('payroll/crew/export/pdf', [CrewPayrollController::class, 'exportPdf'])->name('payroll.crew.export.pdf');
            Route::get('payroll/crew/slip/{employee}', [CrewPayrollController::class, 'slipPdf'])->name('payroll.crew.slip');
        });

        Route::get('payroll/probation', [ProbationPayrollController::class, 'index'])
            ->middleware('page.access:payroll.probation.view')
            ->name('payroll.probation.index');

        Route::middleware('page.access:payroll.probation.pay')->group(function () {
            Route::post('payroll/probation/pay', [ProbationPayrollController::class, 'markPaid'])->name('payroll.probation.pay');
            Route::delete('payroll/probation/employees/{employee}', [ProbationPayrollController::class, 'cancelEmployeePayment'])->name('payroll.probation.employees.cancel');
            Route::delete('payroll/probation/{probationPayroll}', [ProbationPayrollController::class, 'destroy'])->name('payroll.probation.destroy');
        });

        Route::middleware('page.access:payroll.probation.rates')->group(function () {
            Route::patch('payroll/probation/rates/{employee}', [ProbationPayrollController::class, 'updateRate'])->name('payroll.probation.rates.update');
            Route::post('payroll/probation/rates/bulk', [ProbationPayrollController::class, 'bulkUpdateRates'])->name('payroll.probation.rates.bulk');
        });

        Route::middleware(['page.access:payroll.probation.export', 'throttle:30,1'])->group(function () {
            Route::get('payroll/probation/export/excel', [ProbationPayrollController::class, 'exportExcel'])->name('payroll.probation.export.excel');
            Route::get('payroll/probation/export/pdf', [ProbationPayrollController::class, 'exportPdf'])->name('payroll.probation.export.pdf');
            Route::get('payroll/probation/slip/{employee}', [ProbationPayrollController::class, 'slipPdf'])->name('payroll.probation.slip');
        });

        Route::get('kpi/probation', [ProbationKpiController::class, 'index'])
            ->middleware('page.access:kpi.probation.view')
            ->name('kpi.probation.index');

        Route::post('kpi/probation/{employee}/evaluate', [ProbationKpiController::class, 'storeEvaluation'])
            ->name('kpi.probation.evaluate');

        Route::middleware('page.access:kpi.probation.finalize')->group(function () {
            Route::post('kpi/probation/reviews/{probationReview}/reopen', [ProbationKpiController::class, 'reopen'])->name('kpi.probation.reviews.reopen');
            Route::post('kpi/probation/{employee}/promote', [ProbationKpiController::class, 'promote'])->name('kpi.probation.promote');
        });

        Route::get('kpi/probation/{employee}/report', [ProbationKpiController::class, 'reportPdf'])
            ->middleware(['page.access:kpi.probation.export', 'throttle:30,1'])
            ->name('kpi.probation.report');
    });

    Route::middleware('level-exact:3')->group(function () {
        Route::resource('users', UserController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::put('users/{user}/permissions', [UserController::class, 'updatePermissions'])->name('users.permissions.update');
    });
});

require __DIR__.'/settings.php';
