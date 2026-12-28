import { Head } from '@inertiajs/react';
import {
    Award,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    FileText,
    Star,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import {
    EmptyState,
    TableEmptyRow,
    TableFillerRows,
} from '@/components/hrd/empty-state';
import { FilterPopover } from '@/components/hrd/filter-popover';
import { HeaderSearch } from '@/components/hrd/header-search';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
import {
    ProbationEvaluationDialog,
    PromoteProbationDialog,
    RECOMMENDATION_META,
} from '@/components/hrd/probation-kpi-dialogs';
import { StatCard } from '@/components/hrd/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { usePermissions } from '@/hooks/use-permissions';
import { applyAjaxFilters } from '@/lib/filters';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { index as probationKpiIndex, report } from '@/routes/kpi/probation';
import type {
    ProbationKpiEmployeeRow,
    ProbationKpiMonthSlot,
    ProbationKpiProps,
} from '@/types/hrd';

const PROBATION_KPI_ONLY_PROPS = ['employees', 'filters', 'summary'];

function MonthScorePill({
    slot,
    onClick,
}: {
    slot: ProbationKpiMonthSlot;
    onClick: () => void;
}) {
    const review = slot.review;

    const pillClass = !review
        ? 'border-dashed border-muted-foreground/30 bg-background text-muted-foreground hover:bg-muted'
        : review.status === 'final'
          ? 'border-transparent bg-emerald-100 text-emerald-700 hover:bg-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-400'
          : 'border-transparent bg-amber-100 text-amber-700 hover:bg-amber-200/70 dark:bg-amber-500/15 dark:text-amber-400';

    return (
        <button
            type="button"
            onClick={onClick}
            title={`Bulan ke-${slot.month_number} (${slot.label})`}
            className={cn(
                'inline-flex h-6 items-center gap-0.5 rounded-md border px-1.5 text-[11px] font-medium tabular-nums transition-colors',
                pillClass,
            )}
        >
            <span>B{slot.month_number}:</span>
            <span>{review ? review.total_score.toFixed(0) : '-'}</span>
        </button>
    );
}

function FinalResultBadge({ row }: { row: ProbationKpiEmployeeRow }) {
    if (row.is_promoted) {
        return (
            <Badge
                variant="outline"
                className="border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
            >
                Diangkat Tetap
            </Badge>
        );
    }

    if (row.average_score === null || row.recommendation === null) {
        return (
            <Badge
                variant="outline"
                className="border-transparent bg-neutral-100 text-neutral-700 dark:bg-neutral-500/15 dark:text-neutral-300"
            >
                Belum Dinilai
            </Badge>
        );
    }

    const meta = RECOMMENDATION_META[row.recommendation];

    return (
        <div className="flex flex-col items-end gap-0.5 md:items-center">
            <span className="text-sm font-bold text-foreground tabular-nums">
                {row.average_score.toFixed(1)}
            </span>
            <Badge
                variant="outline"
                className={cn(
                    'border-transparent px-1.5 py-0 text-[10px]',
                    meta.className,
                )}
            >
                {meta.shortLabel}
            </Badge>
        </div>
    );
}

function formatAttendanceTone(score: number): string {
    if (score >= 90) {
        return 'text-emerald-600 dark:text-emerald-400';
    }

    if (score >= 75) {
        return 'text-amber-600 dark:text-amber-400';
    }

    return 'text-rose-600 dark:text-rose-400';
}

function defaultMonthForEmployee(row: ProbationKpiEmployeeRow): number {
    const nextUnfinalized = row.months.find(
        (m) => m.has_started && m.review?.status !== 'final',
    );

    return nextUnfinalized?.month_number ?? 1;
}

export default function ProbationKpiPage({
    employees: paginator,
    summary,
    criteria,
}: ProbationKpiProps) {
    const { can } = usePermissions();
    const canAssess = can('kpi.probation.assess');
    const canFinalize = can('kpi.probation.finalize');
    const canExport = can('kpi.probation.export');

    const [evalTarget, setEvalTarget] = useState<{
        employee: ProbationKpiEmployeeRow;
        month: number;
    } | null>(null);
    const [promoteTarget, setPromoteTarget] =
        useState<ProbationKpiEmployeeRow | null>(null);

    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 40,
        });

    const openEvaluation = (
        employee: ProbationKpiEmployeeRow,
        month?: number,
    ) => {
        setEvalTarget({
            employee,
            month: month ?? defaultMonthForEmployee(employee),
        });
    };

    return (
        <>
            <Head title="KPI Probation" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 sm:p-4 md:h-full md:min-h-0">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
                    <StatCard
                        title="Karyawan Probation"
                        value={summary.probation_total}
                        description="Aktif masa percobaan"
                        icon={Users}
                        tone="info"
                    />
                    <StatCard
                        title="Menunggu Evaluasi"
                        value={summary.pending_evaluation_count}
                        description="Belum lengkap 3 bulan final"
                        icon={Clock}
                        tone={
                            summary.pending_evaluation_count > 0
                                ? 'warning'
                                : 'success'
                        }
                    />
                    <StatCard
                        title="Rekomendasi Lulus"
                        value={summary.recommended_pass_count}
                        description="Skor rata-rata ≥ 75"
                        icon={CheckCircle2}
                        tone="success"
                    />
                    <StatCard
                        title="Rata-Rata Skor KPI"
                        value={
                            summary.average_score !== null
                                ? `${summary.average_score.toFixed(1)}`
                                : '-'
                        }
                        description="Absensi 30% + Kinerja 70%"
                        icon={Star}
                        tone="default"
                    />
                </div>

                <div className="flex flex-col gap-3 md:hidden">
                    {paginator.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada karyawan Probation"
                            description="Tambahkan karyawan bertipe Probation atau ubah filter pencarian."
                        />
                    ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {paginator.data.map((row, index) => (
                                <Card
                                    key={row.employee_id}
                                    className="gap-0 overflow-hidden py-0"
                                >
                                    <CardContent className="flex flex-col gap-3 p-3.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate font-medium">
                                                    {row.employee_name}
                                                </p>
                                                <p className="truncate font-mono text-xs text-muted-foreground tabular-nums">
                                                    #
                                                    {(paginator.from ?? 1) +
                                                        index}{' '}
                                                    · {row.employee_number} ·{' '}
                                                    {row.branch_name ?? '-'}
                                                </p>
                                            </div>
                                            <FinalResultBadge row={row} />
                                        </div>

                                        <div className="space-y-1.5 rounded-lg bg-muted/40 p-2.5 text-xs">
                                            <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                                                <span>
                                                    Join:{' '}
                                                    {formatDate(row.join_date)}
                                                </span>
                                                <span>
                                                    Hari {row.elapsed_days}/
                                                    {row.total_days}
                                                </span>
                                            </div>
                                            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-primary transition-all"
                                                    style={{
                                                        width: `${row.progress_percent}%`,
                                                    }}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between pt-0.5 text-[11px] tabular-nums">
                                                <span className="text-muted-foreground">
                                                    Kehadiran (sejak join)
                                                </span>
                                                <span
                                                    className={cn(
                                                        'font-semibold',
                                                        formatAttendanceTone(
                                                            row
                                                                .cumulative_attendance
                                                                .attendance_score,
                                                        ),
                                                    )}
                                                >
                                                    {row.cumulative_attendance.attendance_score.toFixed(
                                                        0,
                                                    )}
                                                    % (
                                                    {
                                                        row
                                                            .cumulative_attendance
                                                            .paid_days
                                                    }
                                                    /
                                                    {
                                                        row
                                                            .cumulative_attendance
                                                            .working_days
                                                    }{' '}
                                                    hr)
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            {row.months.map((slot) => (
                                                <MonthScorePill
                                                    key={slot.month_number}
                                                    slot={slot}
                                                    onClick={() =>
                                                        openEvaluation(
                                                            row,
                                                            slot.month_number,
                                                        )
                                                    }
                                                />
                                            ))}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    openEvaluation(row)
                                                }
                                                className="h-8 flex-1 text-xs"
                                            >
                                                <ClipboardCheck className="size-3.5" />
                                                Nilai KPI
                                            </Button>
                                            {canFinalize &&
                                                !row.is_promoted && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() =>
                                                            setPromoteTarget(
                                                                row,
                                                            )
                                                        }
                                                        className="h-8 flex-1 text-xs"
                                                    >
                                                        <Award className="size-3.5" />
                                                        Angkat Tetap
                                                    </Button>
                                                )}
                                            {canExport && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-8 flex-1 text-xs"
                                                    asChild
                                                >
                                                    <a
                                                        href={
                                                            report(
                                                                row.employee_id,
                                                            ).url
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <FileText className="size-3.5" />
                                                        Rapor PDF
                                                    </a>
                                                </Button>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    <MobilePaginationCard
                        paginator={paginator}
                        only={PROBATION_KPI_ONLY_PROPS}
                    />
                </div>

                <Card className="hidden min-w-0 flex-1 flex-col gap-0 overflow-hidden py-0 md:flex">
                    <CardContent className="flex min-h-0 flex-1 flex-col justify-between px-0">
                        <div
                            ref={tableWrapperRef}
                            className={cn(
                                'w-full',
                                hasFullPage &&
                                    'flex min-h-0 flex-1 flex-col [&_[data-slot=table-container]]:min-h-0 [&_[data-slot=table-container]]:flex-1',
                            )}
                        >
                            <Table className="w-full table-fixed [&_td]:px-2.5 xl:[&_td]:px-4 [&_td:first-child]:pl-4 sm:[&_td:first-child]:pl-6 [&_td:last-child]:pr-4 sm:[&_td:last-child]:pr-6 [&_th]:px-2.5 xl:[&_th]:px-4 [&_th:first-child]:pl-4 sm:[&_th:first-child]:pl-6 [&_th:last-child]:pr-4 sm:[&_th:last-child]:pr-6">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12 pl-4 text-center sm:w-14 sm:pl-6 xl:w-[5%]">
                                            No
                                        </TableHead>
                                        <TableHead className="xl:w-[19%]">
                                            Karyawan
                                        </TableHead>
                                        <TableHead className="hidden xl:table-cell xl:w-[15%]">
                                            Toko / Divisi
                                        </TableHead>
                                        <TableHead className="w-28 xl:w-[15%]">
                                            Masa Probation
                                        </TableHead>
                                        <TableHead className="w-20 xl:w-[11%]">
                                            Kehadiran
                                        </TableHead>
                                        <TableHead className="w-36 xl:w-[15%]">
                                            Evaluasi KPI
                                        </TableHead>
                                        <TableHead className="w-20 text-center xl:w-[9%]">
                                            Skor Akhir
                                        </TableHead>
                                        <TableHead className="w-[108px] text-right xl:w-[11%]">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginator.data.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={8}
                                            message="Belum ada karyawan Probation untuk filter ini."
                                        />
                                    ) : (
                                        <>
                                            {paginator.data.map(
                                                (row, index) => (
                                                    <TableRow
                                                        key={row.employee_id}
                                                        style={
                                                            hasFullPage &&
                                                            rowHeight !== null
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
                                                        <TableCell className="pl-4 text-center text-muted-foreground tabular-nums sm:pl-6">
                                                            {(paginator.from ??
                                                                1) + index}
                                                        </TableCell>
                                                        <TableCell className="overflow-hidden">
                                                            <div className="min-w-0 leading-tight">
                                                                <p className="truncate font-medium">
                                                                    {
                                                                        row.employee_name
                                                                    }
                                                                </p>
                                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                                    {
                                                                        row.employee_number
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {row.position_name ??
                                                                        '-'}
                                                                    <span className="xl:hidden">
                                                                        {' '}
                                                                        ·{' '}
                                                                        {row.branch_name ??
                                                                            '-'}
                                                                    </span>
                                                                </p>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="hidden overflow-hidden xl:table-cell">
                                                            <div className="min-w-0 leading-tight">
                                                                <p className="truncate font-medium">
                                                                    {row.branch_name ??
                                                                        '-'}
                                                                </p>
                                                                <p className="truncate text-xs text-muted-foreground">
                                                                    {row.department_name ??
                                                                        '-'}
                                                                </p>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="overflow-hidden">
                                                            <div className="space-y-1 leading-tight">
                                                                <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                                                                    <span className="truncate">
                                                                        {formatDate(
                                                                            row.join_date,
                                                                        )}
                                                                    </span>
                                                                    <span className="shrink-0 text-muted-foreground">
                                                                        {
                                                                            row.elapsed_days
                                                                        }
                                                                        /
                                                                        {
                                                                            row.total_days
                                                                        }
                                                                    </span>
                                                                </div>
                                                                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                                                    <div
                                                                        className="h-full rounded-full bg-primary"
                                                                        style={{
                                                                            width: `${row.progress_percent}%`,
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="overflow-hidden">
                                                            <div className="leading-tight tabular-nums">
                                                                <p
                                                                    className={cn(
                                                                        'text-xs font-semibold',
                                                                        formatAttendanceTone(
                                                                            row
                                                                                .cumulative_attendance
                                                                                .attendance_score,
                                                                        ),
                                                                    )}
                                                                >
                                                                    {row.cumulative_attendance.attendance_score.toFixed(
                                                                        0,
                                                                    )}
                                                                    %
                                                                </p>
                                                                <p className="truncate text-[11px] text-muted-foreground">
                                                                    {
                                                                        row
                                                                            .cumulative_attendance
                                                                            .paid_days
                                                                    }
                                                                    /
                                                                    {
                                                                        row
                                                                            .cumulative_attendance
                                                                            .working_days
                                                                    }{' '}
                                                                    hr
                                                                </p>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="whitespace-normal">
                                                            <div className="flex flex-wrap items-center gap-1">
                                                                {row.months.map(
                                                                    (slot) => (
                                                                        <MonthScorePill
                                                                            key={
                                                                                slot.month_number
                                                                            }
                                                                            slot={
                                                                                slot
                                                                            }
                                                                            onClick={() =>
                                                                                openEvaluation(
                                                                                    row,
                                                                                    slot.month_number,
                                                                                )
                                                                            }
                                                                        />
                                                                    ),
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-center">
                                                            <FinalResultBadge
                                                                row={row}
                                                            />
                                                        </TableCell>
                                                        <TableCell className="pr-4 text-right sm:pr-6">
                                                            <div className="inline-flex items-center justify-end gap-0.5">
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-7"
                                                                    title={`Evaluasi KPI ${row.employee_name}`}
                                                                    aria-label={`Evaluasi KPI ${row.employee_name}`}
                                                                    onClick={() =>
                                                                        openEvaluation(
                                                                            row,
                                                                        )
                                                                    }
                                                                >
                                                                    <ClipboardCheck className="size-3.5" />
                                                                </Button>
                                                                {canFinalize &&
                                                                    !row.is_promoted && (
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="size-7"
                                                                            title={`Angkat ${row.employee_name} Jadi Karyawan Tetap`}
                                                                            aria-label={`Angkat ${row.employee_name} Jadi Karyawan Tetap`}
                                                                            onClick={() =>
                                                                                setPromoteTarget(
                                                                                    row,
                                                                                )
                                                                            }
                                                                        >
                                                                            <Award className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                                        </Button>
                                                                    )}
                                                                {canExport && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="size-7"
                                                                        title="Cetak Rapor KPI PDF"
                                                                        aria-label="Cetak Rapor KPI PDF"
                                                                        asChild
                                                                    >
                                                                        <a
                                                                            href={
                                                                                report(
                                                                                    row.employee_id,
                                                                                )
                                                                                    .url
                                                                            }
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                        >
                                                                            <FileText className="size-3.5" />
                                                                        </a>
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                            <TableFillerRows
                                                count={emptyRowCount}
                                                colSpan={8}
                                                rowHeight={rowHeight}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={paginator}
                            only={PROBATION_KPI_ONLY_PROPS}
                        />
                    </CardContent>
                </Card>
            </div>

            <ProbationEvaluationDialog
                employee={evalTarget?.employee ?? null}
                initialMonth={evalTarget?.month ?? 1}
                criteria={criteria}
                canAssess={canAssess}
                canFinalize={canFinalize}
                onOpenChange={(open) => {
                    if (!open) {
                        setEvalTarget(null);
                    }
                }}
            />

            <PromoteProbationDialog
                employee={promoteTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setPromoteTarget(null);
                    }
                }}
            />
        </>
    );
}

ProbationKpiPage.layout = (props: ProbationKpiProps) => {
    const applyFilters = (next: Record<string, string>) => {
        applyAjaxFilters(
            probationKpiIndex().url,
            props.filters,
            next,
            PROBATION_KPI_ONLY_PROPS,
        );
    };

    return {
        pageTitle: 'KPI Probation',
        pageDescription:
            'Evaluasi 3 bulan masa percobaan (Absensi otomatis 30% + Kinerja 70%).',
        headerActions: (
            <>
                <FilterPopover
                    label="Filter KPI Probation"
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
                            options: props.departments.map((department) => ({
                                value: String(department.id),
                                label: department.name,
                            })),
                            allLabel: 'Semua divisi',
                        },
                        {
                            key: 'lifecycle',
                            label: 'Tahap Probation',
                            value: props.filters.lifecycle,
                            options: [
                                {
                                    value: 'evaluating',
                                    label: 'Sedang Berjalan',
                                },
                                {
                                    value: 'ready',
                                    label: 'Siap Keputusan Akhir',
                                },
                                {
                                    value: 'promoted',
                                    label: 'Sudah Diangkat Tetap',
                                },
                            ],
                            allLabel: 'Semua tahap',
                        },
                        {
                            key: 'recommendation',
                            label: 'Rekomendasi',
                            value: props.filters.recommendation,
                            options: [
                                {
                                    value: 'pass',
                                    label: 'Lulus (Karyawan Tetap)',
                                },
                                {
                                    value: 'fail',
                                    label: 'Tidak Lulus',
                                },
                            ],
                            allLabel: 'Semua rekomendasi',
                        },
                    ]}
                    onApply={applyFilters}
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={(search) => applyFilters({ search })}
                    placeholder="Cari nama atau NIK..."
                    label="Cari karyawan probation"
                />
            </>
        ),
    };
};
