import {
    DailyPayrollView,
    buildDailyPayrollLayout,
} from '@/components/hrd/daily-payroll-view';
import type { DailyPayrollViewConfig } from '@/components/hrd/daily-payroll-view';
import { WeeklyPeriodPicker } from '@/components/hrd/weekly-period-picker';
import {
    index as crewPayrollIndex,
    destroy as cancelCrewPayrollPayment,
    pay as markCrewPayrollPaid,
    slip as downloadCrewSlip,
} from '@/routes/payroll/crew';
import { cancel as cancelEmployeeCrewPayment } from '@/routes/payroll/crew/employees';
import {
    excel as exportExcel,
    pdf as exportPdf,
} from '@/routes/payroll/crew/export';
import {
    bulk as bulkUpdateCrewRates,
    update as updateCrewRate,
} from '@/routes/payroll/crew/rates';
import type { DailyPayrollProps } from '@/types/hrd';

const CREW_PAYROLL_CONFIG: DailyPayrollViewConfig = {
    pageTitle: 'Payroll Crew',
    pageDescription: (period) =>
        `Rekap upah harian mingguan periode ${period.label} (Senin–Sabtu).`,
    entityLabel: 'Crew',
    entityLowerLabel: 'crew',
    cycleAdjective: 'Mingguan',
    periodNoun: 'Minggu',
    periodParamKey: 'week',
    onlyProps: [
        'items',
        'filters',
        'period',
        'summary',
        'employees',
        'crewEmployees',
        'unpaidEmployees',
    ],
    permissions: {
        pay: 'payroll.crew.pay',
        rates: 'payroll.crew.rates',
        export: 'payroll.crew.export',
    },
    urls: {
        index: () => crewPayrollIndex().url,
        markPaid: () => markCrewPayrollPaid().url,
        cancelAll: (payrollId) => cancelCrewPayrollPayment(payrollId).url,
        cancelEmployee: (employeeId, week) =>
            cancelEmployeeCrewPayment(employeeId, { query: { week } }).url,
        singleRate: (employeeId) => updateCrewRate(employeeId).url,
        bulkRates: () => bulkUpdateCrewRates().url,
        exportExcelPreview: (query) => exportExcel.url({ query }),
        exportPdf: (query) => exportPdf.url({ query }),
        slipPdf: (employeeId, week) =>
            downloadCrewSlip(employeeId, { query: { week } }).url,
    },
    renderPeriodPicker: (period, onChange) => (
        <WeeklyPeriodPicker
            weekStart={period.period_start}
            prevWeek={period.prev_period}
            nextWeek={period.next_period}
            label={period.label}
            onChange={onChange}
        />
    ),
};

export default function CrewPayrollPage(props: DailyPayrollProps) {
    return <DailyPayrollView props={props} config={CREW_PAYROLL_CONFIG} />;
}

CrewPayrollPage.layout = (props: DailyPayrollProps) =>
    buildDailyPayrollLayout(props, CREW_PAYROLL_CONFIG);
