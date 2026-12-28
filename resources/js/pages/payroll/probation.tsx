import {
    DailyPayrollView,
    buildDailyPayrollLayout,
} from '@/components/hrd/daily-payroll-view';
import type { DailyPayrollViewConfig } from '@/components/hrd/daily-payroll-view';
import { MonthlyPeriodPicker } from '@/components/hrd/monthly-period-picker';
import {
    index as probationPayrollIndex,
    destroy as cancelProbationPayrollPayment,
    pay as markProbationPayrollPaid,
    slip as downloadProbationSlip,
} from '@/routes/payroll/probation';
import { cancel as cancelEmployeeProbationPayment } from '@/routes/payroll/probation/employees';
import {
    excel as exportExcel,
    pdf as exportPdf,
} from '@/routes/payroll/probation/export';
import {
    bulk as bulkUpdateProbationRates,
    update as updateProbationRate,
} from '@/routes/payroll/probation/rates';
import type { DailyPayrollProps } from '@/types/hrd';

const PROBATION_PAYROLL_CONFIG: DailyPayrollViewConfig = {
    pageTitle: 'Payroll Probation',
    pageDescription: (period) =>
        `Rekap upah harian bulanan periode ${period.label} (${period.range_label}).`,
    entityLabel: 'Probation',
    entityLowerLabel: 'probation',
    cycleAdjective: 'Bulanan',
    periodNoun: 'Bulan',
    periodParamKey: 'month',
    onlyProps: [
        'items',
        'filters',
        'period',
        'summary',
        'employees',
        'probationEmployees',
        'unpaidEmployees',
    ],
    permissions: {
        pay: 'payroll.probation.pay',
        rates: 'payroll.probation.rates',
        export: 'payroll.probation.export',
    },
    urls: {
        index: () => probationPayrollIndex().url,
        markPaid: () => markProbationPayrollPaid().url,
        cancelAll: (payrollId) => cancelProbationPayrollPayment(payrollId).url,
        cancelEmployee: (employeeId, month) =>
            cancelEmployeeProbationPayment(employeeId, { query: { month } })
                .url,
        singleRate: (employeeId) => updateProbationRate(employeeId).url,
        bulkRates: () => bulkUpdateProbationRates().url,
        exportExcelPreview: (query) => exportExcel.url({ query }),
        exportPdf: (query) => exportPdf.url({ query }),
        slipPdf: (employeeId, month) =>
            downloadProbationSlip(employeeId, { query: { month } }).url,
    },
    renderPeriodPicker: (period, onChange) => (
        <MonthlyPeriodPicker
            monthValue={period.filter_value}
            prevMonth={period.prev_period}
            nextMonth={period.next_period}
            label={period.label}
            onChange={onChange}
        />
    ),
};

export default function ProbationPayrollPage(props: DailyPayrollProps) {
    return <DailyPayrollView props={props} config={PROBATION_PAYROLL_CONFIG} />;
}

ProbationPayrollPage.layout = (props: DailyPayrollProps) =>
    buildDailyPayrollLayout(props, PROBATION_PAYROLL_CONFIG);
