import { Head } from '@inertiajs/react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
    EmptyState,
    TableEmptyRow,
    TableFillerRows,
} from '@/components/hrd/empty-state';
import { FilterPopover } from '@/components/hrd/filter-popover';
import { HeaderSearch } from '@/components/hrd/header-search';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
import { PeriodRangePicker } from '@/components/hrd/period-range-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { Can } from '@/hooks/use-permissions';
import { applyAjaxFilters } from '@/lib/filters';
import { formatDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { monthly } from '@/routes/attendances';
import {
    excel as exportExcel,
    pdf as exportPdf,
} from '@/routes/attendances/monthly/export';
import type {
    BranchOption,
    DepartmentOption,
    MonthlyAttendanceDayCell,
    MonthlyAttendanceDayMeta,
    MonthlyAttendanceEmployeeRow,
    MonthlyAttendanceFilters,
    MonthlyAttendancePeriodMonth,
    Paginated,
} from '@/types/hrd';

type Props = {
    employees: Paginated<MonthlyAttendanceEmployeeRow>;
    days: MonthlyAttendanceDayMeta[];
    filters: MonthlyAttendanceFilters;
    monthLabel: string;
    periodLabel: string;
    periodMonths: MonthlyAttendancePeriodMonth[];
    branches: BranchOption[];
    departments: DepartmentOption[];
};

const MONTHLY_ONLY_PROPS = [
    'employees',
    'days',
    'filters',
    'monthLabel',
    'periodLabel',
    'periodMonths',
];

const nonWorkBadgeMeta: Record<string, { label: string; className: string }> = {
    leave: {
        label: 'Izin',
        className:
            'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
    },
    wfh: {
        label: 'WFH',
        className:
            'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400',
    },
    sick: {
        label: 'Sakit',
        className:
            'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400',
    },
    absent: {
        label: 'Alpha',
        className:
            'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
    },
    holiday: {
        label: 'Libur',
        className:
            'bg-neutral-100 text-neutral-600 dark:bg-neutral-500/15 dark:text-neutral-400',
    },
};

const summaryColumnMeta = [
    {
        key: 'present',
        label: 'Hadir',
        headerClass:
            'bg-emerald-50/70 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
        activeClass:
            'bg-emerald-50/40 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
    },
    {
        key: 'late',
        label: 'Telat',
        headerClass:
            'bg-amber-50/70 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400',
        activeClass:
            'bg-amber-50/40 font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400',
    },
    {
        key: 'leave',
        label: 'Izin',
        headerClass:
            'bg-sky-50/70 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400',
        activeClass:
            'bg-sky-50/40 font-semibold text-sky-700 dark:bg-sky-500/10 dark:text-sky-400',
    },
    {
        key: 'sick',
        label: 'Sakit',
        headerClass:
            'bg-violet-50/70 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400',
        activeClass:
            'bg-violet-50/40 font-semibold text-violet-700 dark:bg-violet-500/10 dark:text-violet-400',
    },
    {
        key: 'absent',
        label: 'Alpha',
        headerClass:
            'bg-rose-50/70 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
        activeClass:
            'bg-rose-50/40 font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
    },
] as const;

function buildCellTooltip(
    employeeName: string,
    date: string,
    cell: MonthlyAttendanceDayCell | undefined,
    isSunday: boolean,
): string {
    const formattedDate = formatDate(date);

    if (!cell) {
        return isSunday
            ? `${employeeName} · ${formattedDate}: Libur (Hari Minggu)`
            : `${employeeName} · ${formattedDate}: Belum ada data`;
    }

    if (cell.status === 'present' || cell.status === 'late') {
        const flags: string[] = [
            cell.status === 'late' || cell.late_seconds > 0
                ? 'Terlambat'
                : 'Hadir',
        ];

        if (cell.check_out && cell.early_leaving_seconds > 0) {
            flags.push('Pulang Cepat');
        }

        const inTime = formatTime(cell.check_in);
        const outTime = cell.check_out ? formatTime(cell.check_out) : '--:--';
        const notes = cell.notes ? ` (${cell.notes})` : '';

        return `${employeeName} · ${formattedDate}: ${flags.join(', ')} (${inTime} - ${outTime})${notes}`;
    }

    const label = nonWorkBadgeMeta[cell.status]?.label ?? cell.status;
    const notes = cell.notes ? ` (${cell.notes})` : '';

    return `${employeeName} · ${formattedDate}: ${label}${notes}`;
}

function summarizeEmployeeMonth(
    employeeDays: Record<string, MonthlyAttendanceDayCell> | undefined,
    days: MonthlyAttendanceDayMeta[],
) {
    let present = 0;
    let late = 0;
    let leave = 0;
    let sick = 0;
    let absent = 0;

    days.forEach((dayMeta) => {
        const cell = employeeDays?.[dayMeta.date];

        if (!cell) {
            return;
        }

        if (
            cell.status === 'present' ||
            cell.status === 'late' ||
            cell.status === 'wfh'
        ) {
            present += 1;

            if (
                cell.status === 'late' ||
                (cell.status === 'present' && cell.late_seconds > 0)
            ) {
                late += 1;
            }
        } else if (cell.status === 'leave') {
            leave += 1;
        } else if (cell.status === 'sick') {
            sick += 1;
        } else if (cell.status === 'absent') {
            absent += 1;
        }
    });

    return { present, late, leave, sick, absent };
}

function applyMonthlyFilters(
    filters: MonthlyAttendanceFilters,
    next: Record<string, string>,
) {
    applyAjaxFilters(monthly().url, filters, next, MONTHLY_ONLY_PROPS);
}

export default function AttendancesMonthly({
    employees: paginator,
    days,
    filters,
    monthLabel,
    periodLabel,
    periodMonths,
}: Props) {
    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 42,
        });

    const handlePeriodRangeApply = (nextStart: string, nextEnd: string) => {
        const activeMonth =
            filters.month >= nextStart && filters.month <= nextEnd
                ? filters.month
                : nextStart;

        applyMonthlyFilters(filters, {
            start_month: nextStart,
            end_month: nextEnd,
            month: activeMonth,
        });
    };

    const handleMonthSelect = (nextMonth: string) => {
        applyMonthlyFilters(filters, { month: nextMonth });
    };

    return (
        <>
            <Head title="Absensi Bulanan" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 sm:p-4">
                <div className="flex flex-col gap-3 md:hidden">
                    <Card className="gap-0 overflow-hidden py-0">
                        <CardContent className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                            <span className="text-xs font-medium text-muted-foreground">
                                Periode
                            </span>
                            <PeriodRangePicker
                                activeMonth={filters.month}
                                startMonth={filters.start_month}
                                endMonth={filters.end_month}
                                monthLabel={monthLabel}
                                periodLabel={periodLabel}
                                periodMonths={periodMonths}
                                onApplyRange={handlePeriodRangeApply}
                                onSelectMonth={handleMonthSelect}
                            />
                        </CardContent>
                    </Card>
                    {paginator.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada data karyawan"
                            description="Tidak ada data karyawan untuk filter ini."
                        />
                    ) : (
                        <div className="flex flex-col gap-3">
                            {paginator.data.map((employee, index) => {
                                const monthStats = summarizeEmployeeMonth(
                                    employee.days,
                                    days,
                                );

                                return (
                                    <Card
                                        key={employee.id}
                                        className="min-w-0 gap-0 overflow-hidden py-0"
                                    >
                                        <CardContent className="flex flex-col gap-3 p-3.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">
                                                        {(paginator.from ?? 1) +
                                                            index}
                                                        . {employee.name}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium">
                                                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                                                        Hadir{' '}
                                                        {monthStats.present}
                                                    </span>
                                                    {monthStats.late > 0 && (
                                                        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                                                            Telat{' '}
                                                            {monthStats.late}
                                                        </span>
                                                    )}
                                                    {monthStats.leave > 0 && (
                                                        <span className="rounded bg-sky-100 px-2 py-0.5 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400">
                                                            Izin{' '}
                                                            {monthStats.leave}
                                                        </span>
                                                    )}
                                                    {monthStats.sick > 0 && (
                                                        <span className="rounded bg-violet-100 px-2 py-0.5 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400">
                                                            Sakit{' '}
                                                            {monthStats.sick}
                                                        </span>
                                                    )}
                                                    {monthStats.absent > 0 && (
                                                        <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400">
                                                            Alpha{' '}
                                                            {monthStats.absent}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                                                {days.map((dayMeta) => {
                                                    const cell =
                                                        employee.days?.[
                                                            dayMeta.date
                                                        ];
                                                    const badge = cell
                                                        ? nonWorkBadgeMeta[
                                                              cell.status
                                                          ]
                                                        : dayMeta.is_sunday
                                                          ? nonWorkBadgeMeta.holiday
                                                          : undefined;

                                                    return (
                                                        <div
                                                            key={dayMeta.date}
                                                            title={buildCellTooltip(
                                                                employee.name,
                                                                dayMeta.date,
                                                                cell,
                                                                dayMeta.is_sunday,
                                                            )}
                                                            className={cn(
                                                                'flex flex-col items-center justify-between gap-1 rounded-md border px-1.5 py-1.5 text-center',
                                                                dayMeta.is_sunday &&
                                                                    'bg-muted/40',
                                                            )}
                                                        >
                                                            <div
                                                                className={cn(
                                                                    'text-[10px] leading-none font-medium tabular-nums',
                                                                    dayMeta.is_sunday
                                                                        ? 'text-rose-600 dark:text-rose-400'
                                                                        : 'text-muted-foreground',
                                                                )}
                                                            >
                                                                {dayMeta.day}{' '}
                                                                {
                                                                    dayMeta.weekday
                                                                }
                                                            </div>

                                                            {badge ? (
                                                                <span
                                                                    className={cn(
                                                                        'inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium',
                                                                        badge.className,
                                                                    )}
                                                                >
                                                                    {
                                                                        badge.label
                                                                    }
                                                                </span>
                                                            ) : !cell ? (
                                                                <span className="text-xs text-muted-foreground/60">
                                                                    -
                                                                </span>
                                                            ) : (
                                                                <div className="text-[11px] leading-tight font-bold tabular-nums">
                                                                    <p
                                                                        className={cn(
                                                                            cell.status ===
                                                                                'late' ||
                                                                                cell.late_seconds >
                                                                                    0
                                                                                ? 'text-yellow-600 dark:text-yellow-400'
                                                                                : 'text-foreground',
                                                                        )}
                                                                    >
                                                                        {formatTime(
                                                                            cell.check_in,
                                                                        )}
                                                                    </p>
                                                                    <p
                                                                        className={cn(
                                                                            cell.check_out
                                                                                ? cell.early_leaving_seconds >
                                                                                  0
                                                                                    ? 'text-yellow-600 dark:text-yellow-400'
                                                                                    : 'text-foreground'
                                                                                : 'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        {cell.check_out
                                                                            ? formatTime(
                                                                                  cell.check_out,
                                                                              )
                                                                            : '--:--'}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}

                    <MobilePaginationCard
                        paginator={paginator}
                        only={MONTHLY_ONLY_PROPS}
                    />
                </div>

                <Card className="hidden min-w-0 flex-1 flex-col gap-0 overflow-hidden py-0 md:flex">
                    <div className="flex items-center justify-between gap-3 border-b px-6 py-2.5">
                        <span className="text-sm font-medium text-muted-foreground tabular-nums">
                            {paginator.total} karyawan
                        </span>
                        <PeriodRangePicker
                            activeMonth={filters.month}
                            startMonth={filters.start_month}
                            endMonth={filters.end_month}
                            monthLabel={monthLabel}
                            periodLabel={periodLabel}
                            periodMonths={periodMonths}
                            onApplyRange={handlePeriodRangeApply}
                            onSelectMonth={handleMonthSelect}
                        />
                    </div>
                    <CardContent className="flex min-h-0 flex-1 flex-col justify-between px-0">
                        <div
                            ref={tableWrapperRef}
                            className={cn(
                                'w-full',
                                hasFullPage &&
                                    'flex min-h-0 flex-1 flex-col [&_[data-slot=table-container]]:min-h-0 [&_[data-slot=table-container]]:flex-1',
                            )}
                        >
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="sticky left-0 z-20 w-11 max-w-11 min-w-11 bg-card pl-3 text-center sm:w-14 sm:max-w-14 sm:min-w-14 sm:pl-6">
                                            No
                                        </TableHead>
                                        <TableHead className="sticky left-11 z-20 w-[124px] max-w-[124px] min-w-[124px] border-r bg-card sm:left-14 sm:w-[180px] sm:max-w-[180px] sm:min-w-[180px]">
                                            Nama
                                        </TableHead>
                                        {days.map((dayMeta) => (
                                            <TableHead
                                                key={dayMeta.date}
                                                className={cn(
                                                    'min-w-[66px] border-r px-2 py-2 text-center',
                                                    dayMeta.is_sunday &&
                                                        'bg-muted/50 text-rose-600 dark:text-rose-400',
                                                )}
                                            >
                                                <div className="leading-tight">
                                                    <div className="font-semibold tabular-nums">
                                                        {dayMeta.day}
                                                    </div>
                                                    <div className="text-[10px] font-normal text-muted-foreground">
                                                        {dayMeta.weekday}
                                                    </div>
                                                </div>
                                            </TableHead>
                                        ))}
                                        {summaryColumnMeta.map(
                                            (summaryCol, summaryIndex) => (
                                                <TableHead
                                                    key={summaryCol.key}
                                                    className={cn(
                                                        'min-w-[54px] border-r px-2 py-2 text-center text-xs font-semibold last:border-r-0',
                                                        summaryIndex === 0 &&
                                                            'border-l-2 border-l-border',
                                                        summaryCol.headerClass,
                                                    )}
                                                >
                                                    {summaryCol.label}
                                                </TableHead>
                                            ),
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginator.data.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={
                                                2 +
                                                days.length +
                                                summaryColumnMeta.length
                                            }
                                            message="Tidak ada data karyawan untuk filter ini."
                                        />
                                    ) : (
                                        <>
                                            {paginator.data.map(
                                                (employee, index) => {
                                                    const monthStats =
                                                        summarizeEmployeeMonth(
                                                            employee.days,
                                                            days,
                                                        );

                                                    return (
                                                        <TableRow
                                                            key={employee.id}
                                                            style={
                                                                hasFullPage &&
                                                                rowHeight !==
                                                                    null
                                                                    ? {
                                                                          height: `${rowHeight}px`,
                                                                      }
                                                                    : undefined
                                                            }
                                                            className={cn(
                                                                hasFullPage
                                                                    ? '[&>td]:py-1'
                                                                    : '[&>td]:py-2',
                                                            )}
                                                        >
                                                            <TableCell className="sticky left-0 z-10 w-11 max-w-11 min-w-11 bg-card pl-3 text-center text-muted-foreground tabular-nums sm:w-14 sm:max-w-14 sm:min-w-14 sm:pl-6">
                                                                {(paginator.from ??
                                                                    1) + index}
                                                            </TableCell>
                                                            <TableCell className="sticky left-11 z-10 w-[124px] max-w-[124px] min-w-[124px] border-r bg-card sm:left-14 sm:w-[180px] sm:max-w-[180px] sm:min-w-[180px]">
                                                                <p className="truncate font-medium">
                                                                    {
                                                                        employee.name
                                                                    }
                                                                </p>
                                                            </TableCell>
                                                            {days.map(
                                                                (dayMeta) => {
                                                                    const cell =
                                                                        employee
                                                                            .days?.[
                                                                            dayMeta
                                                                                .date
                                                                        ];
                                                                    const badge =
                                                                        cell
                                                                            ? nonWorkBadgeMeta[
                                                                                  cell
                                                                                      .status
                                                                              ]
                                                                            : dayMeta.is_sunday
                                                                              ? nonWorkBadgeMeta.holiday
                                                                              : undefined;

                                                                    return (
                                                                        <TableCell
                                                                            key={
                                                                                dayMeta.date
                                                                            }
                                                                            title={buildCellTooltip(
                                                                                employee.name,
                                                                                dayMeta.date,
                                                                                cell,
                                                                                dayMeta.is_sunday,
                                                                            )}
                                                                            className={cn(
                                                                                'border-r px-2 text-center align-middle leading-tight',
                                                                                dayMeta.is_sunday &&
                                                                                    'bg-muted/40',
                                                                            )}
                                                                        >
                                                                            {badge ? (
                                                                                <span
                                                                                    className={cn(
                                                                                        'inline-flex rounded px-2 py-0.5 text-xs font-medium',
                                                                                        badge.className,
                                                                                    )}
                                                                                >
                                                                                    {
                                                                                        badge.label
                                                                                    }
                                                                                </span>
                                                                            ) : !cell ? (
                                                                                <span className="text-muted-foreground/60">
                                                                                    -
                                                                                </span>
                                                                            ) : (
                                                                                <div className="leading-tight font-bold tabular-nums">
                                                                                    <p
                                                                                        className={cn(
                                                                                            cell.status ===
                                                                                                'late' ||
                                                                                                cell.late_seconds >
                                                                                                    0
                                                                                                ? 'text-yellow-600 dark:text-yellow-400'
                                                                                                : 'text-foreground',
                                                                                        )}
                                                                                    >
                                                                                        {formatTime(
                                                                                            cell.check_in,
                                                                                        )}
                                                                                    </p>
                                                                                    <p
                                                                                        className={cn(
                                                                                            cell.check_out
                                                                                                ? cell.early_leaving_seconds >
                                                                                                  0
                                                                                                    ? 'text-yellow-600 dark:text-yellow-400'
                                                                                                    : 'text-foreground'
                                                                                                : 'text-muted-foreground',
                                                                                        )}
                                                                                    >
                                                                                        {cell.check_out
                                                                                            ? formatTime(
                                                                                                  cell.check_out,
                                                                                              )
                                                                                            : '--:--'}
                                                                                    </p>
                                                                                </div>
                                                                            )}
                                                                        </TableCell>
                                                                    );
                                                                },
                                                            )}
                                                            {summaryColumnMeta.map(
                                                                (
                                                                    summaryCol,
                                                                    summaryIndex,
                                                                ) => {
                                                                    const count =
                                                                        monthStats[
                                                                            summaryCol
                                                                                .key
                                                                        ];

                                                                    return (
                                                                        <TableCell
                                                                            key={
                                                                                summaryCol.key
                                                                            }
                                                                            className={cn(
                                                                                'border-r px-2 text-center text-xs tabular-nums last:border-r-0',
                                                                                summaryIndex ===
                                                                                    0 &&
                                                                                    'border-l-2 border-l-border',
                                                                                count >
                                                                                    0
                                                                                    ? summaryCol.activeClass
                                                                                    : 'text-muted-foreground/50',
                                                                            )}
                                                                        >
                                                                            {
                                                                                count
                                                                            }
                                                                        </TableCell>
                                                                    );
                                                                },
                                                            )}
                                                        </TableRow>
                                                    );
                                                },
                                            )}
                                            <TableFillerRows
                                                count={emptyRowCount}
                                                colSpan={
                                                    2 +
                                                    days.length +
                                                    summaryColumnMeta.length
                                                }
                                                rowHeight={rowHeight}
                                                renderCells={() => (
                                                    <>
                                                        <TableCell className="sticky left-0 z-10 w-11 max-w-11 min-w-11 bg-card pl-3 sm:w-14 sm:max-w-14 sm:min-w-14 sm:pl-6" />
                                                        <TableCell className="sticky left-11 z-10 w-[124px] max-w-[124px] min-w-[124px] border-r bg-card sm:left-14 sm:w-[180px] sm:max-w-[180px] sm:min-w-[180px]" />
                                                        {days.map((dayMeta) => (
                                                            <TableCell
                                                                key={
                                                                    dayMeta.date
                                                                }
                                                                className={cn(
                                                                    'border-r px-2',
                                                                    dayMeta.is_sunday &&
                                                                        'bg-muted/40',
                                                                )}
                                                            />
                                                        ))}
                                                        {summaryColumnMeta.map(
                                                            (
                                                                summaryCol,
                                                                summaryIndex,
                                                            ) => (
                                                                <TableCell
                                                                    key={
                                                                        summaryCol.key
                                                                    }
                                                                    className={cn(
                                                                        'border-r px-2 last:border-r-0',
                                                                        summaryIndex ===
                                                                            0 &&
                                                                            'border-l-2 border-l-border',
                                                                    )}
                                                                />
                                                            ),
                                                        )}
                                                    </>
                                                )}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={paginator}
                            only={MONTHLY_ONLY_PROPS}
                        />
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

AttendancesMonthly.layout = (props: Props) => {
    const applyFilters = (next: Record<string, string>) => {
        applyMonthlyFilters(props.filters, next);
    };

    const filterDepartments = props.filters.branch_id
        ? props.departments.filter(
              (department) =>
                  String(department.branch_id ?? '') ===
                  props.filters.branch_id,
          )
        : props.departments;

    const exportQuery: Record<string, string> = {};
    Object.entries(props.filters).forEach(([key, value]) => {
        if (value && key !== 'month') {
            exportQuery[key] = String(value);
        }
    });

    const pageDescription =
        props.periodMonths.length > 1
            ? `Rekap jam masuk dan keluar periode ${props.periodLabel} (${props.monthLabel}).`
            : `Rekap jam masuk dan keluar bulan ${props.monthLabel}.`;

    return {
        pageTitle: 'Absensi Bulanan',
        pageDescription,
        headerActions: (
            <>
                <Can permission="attendances.monthly.export">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                title="Export Laporan"
                                aria-label="Export Laporan"
                            >
                                <Download className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                                <a
                                    href={exportExcel.url({
                                        query: {
                                            ...exportQuery,
                                            preview: '1',
                                        },
                                    })}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <FileSpreadsheet className="size-4 text-emerald-600 dark:text-emerald-400" />
                                    Export Excel (.xlsx)
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <a
                                    href={exportPdf.url({ query: exportQuery })}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <FileText className="size-4 text-rose-600 dark:text-rose-400" />
                                    Export PDF (.pdf)
                                </a>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </Can>
                <FilterPopover
                    label="Filter Absensi Bulanan"
                    fields={[
                        {
                            key: 'branch_id',
                            label: 'Toko',
                            value: props.filters.branch_id,
                            options: props.branches.map((branch) => ({
                                value: String(branch.id),
                                label: branch.name,
                            })),
                            allLabel: 'Semua toko',
                        },
                        {
                            key: 'department_id',
                            label: 'Divisi',
                            value: props.filters.department_id,
                            options: filterDepartments.map((department) => ({
                                value: String(department.id),
                                label: department.name,
                            })),
                            allLabel: 'Semua divisi',
                        },
                    ]}
                    onApply={applyFilters}
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={(search) => applyFilters({ search })}
                    placeholder="Cari nama karyawan..."
                    label="Cari karyawan"
                />
            </>
        ),
    };
};
