import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    Banknote,
    CalendarCheck,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    FileText,
    Lock,
    Pencil,
    Undo2,
    Users,
    Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ConfirmDeleteDialog } from '@/components/hrd/confirm-delete-dialog';
import {
    BulkDailyRateDialog,
    EditDailyRateDialog,
} from '@/components/hrd/daily-rate-dialogs';
import {
    EmptyState,
    TableEmptyRow,
    TableFillerRows,
} from '@/components/hrd/empty-state';
import { FilterPopover } from '@/components/hrd/filter-popover';
import { HeaderSearch } from '@/components/hrd/header-search';
import {
    PageSecondaryButton,
    useRegisterPageSecondaryAction,
} from '@/components/hrd/page-actions';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
import { StatCard } from '@/components/hrd/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { Can, usePermissions } from '@/hooks/use-permissions';
import { applyAjaxFilters } from '@/lib/filters';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    DailyPayrollItemRow,
    DailyPayrollPeriod,
    DailyPayrollProps,
    DailyPayrollUnpaidItem,
} from '@/types/hrd';

export type DailyPayrollViewConfig = {
    pageTitle: string;
    pageDescription: (period: DailyPayrollPeriod) => string;
    entityLabel: string;
    entityLowerLabel: string;
    cycleAdjective: string;
    periodNoun: string;
    periodParamKey: 'week' | 'month';
    onlyProps: string[];
    permissions: {
        pay: string;
        rates: string;
        export: string;
    };
    urls: {
        index: () => string;
        markPaid: () => string;
        cancelAll: (payrollId: number) => string;
        cancelEmployee: (employeeId: number, periodValue: string) => string;
        singleRate: (employeeId: number) => string;
        bulkRates: () => string;
        exportExcelPreview: (query: Record<string, string>) => string;
        exportPdf: (query: Record<string, string>) => string;
        slipPdf: (employeeId: number, periodValue: string) => string;
    };
    renderPeriodPicker: (
        period: DailyPayrollPeriod,
        onChange: (nextValue: string) => void,
    ) => ReactNode;
};

const statusBadgeMeta: Record<
    DailyPayrollPeriod['status'],
    { label: string; className: string }
> = {
    unpaid: {
        label: 'Belum Dibayar',
        className:
            'bg-neutral-100 text-neutral-700 dark:bg-neutral-500/15 dark:text-neutral-300',
    },
    partial: {
        label: 'Dibayar Sebagian',
        className:
            'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    },
    paid: {
        label: 'Dibayar Lunas',
        className:
            'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
};

function formatDayBreakdown(item: DailyPayrollItemRow): string {
    const unpaid = item.leave_days + item.sick_days + item.absent_days;
    const paidParts = [
        item.present_days > 0 ? `${item.present_days}H` : null,
        item.late_days > 0 ? `${item.late_days}T` : null,
        item.wfh_days > 0 ? `${item.wfh_days}W` : null,
    ].filter(Boolean);

    const paidText =
        paidParts.length > 0 ? paidParts.join(' · ') : 'Belum ada masuk';

    return unpaid > 0 ? `${paidText} · ${unpaid} tdk dibayar` : paidText;
}

function InlineRateEditButton({
    item,
    isPaidPeriod,
    canEdit,
    compact = false,
    onEdit,
}: {
    item: DailyPayrollItemRow;
    isPaidPeriod: boolean;
    canEdit: boolean;
    compact?: boolean;
    onEdit: (target: DailyPayrollItemRow) => void;
}) {
    if (!canEdit) {
        return null;
    }

    const buttonSize = compact ? 'size-5' : 'size-6';
    const iconSize = compact ? 'size-3' : 'size-3.5';

    if (isPaidPeriod) {
        return (
            <button
                type="button"
                disabled
                title="Batalkan pembayaran terlebih dahulu untuk mengubah upah periode ini"
                aria-label={`Upah ${item.employee_name} terkunci`}
                className={cn(
                    'inline-flex cursor-not-allowed items-center justify-center rounded text-muted-foreground/45',
                    buttonSize,
                )}
            >
                <Lock className={iconSize} />
            </button>
        );
    }

    return (
        <button
            type="button"
            title="Ubah upah harian"
            aria-label={`Ubah upah harian ${item.employee_name}`}
            onClick={() => onEdit(item)}
            className={cn(
                'inline-flex items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                buttonSize,
            )}
        >
            <Pencil className={iconSize} />
        </button>
    );
}

function RowPaymentBadge({ item }: { item: DailyPayrollItemRow }) {
    if (item.is_paid) {
        return (
            <Badge
                variant="outline"
                title={
                    item.paid_at
                        ? `Dibayar ${formatDateTime(item.paid_at)}${item.paid_by_name ? ` oleh ${item.paid_by_name}` : ''}`
                        : 'Sudah dibayar'
                }
                className="border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
            >
                Dibayar
            </Badge>
        );
    }

    return (
        <Badge
            variant="outline"
            className="border-transparent bg-neutral-100 text-neutral-700 dark:bg-neutral-500/15 dark:text-neutral-300"
        >
            Belum Dibayar
        </Badge>
    );
}

function HeaderIconTooltip({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent side="bottom">{label}</TooltipContent>
        </Tooltip>
    );
}

function WorkflowHeaderActions({
    period,
    unpaidEmployees,
    config,
}: {
    period: DailyPayrollPeriod;
    unpaidEmployees: DailyPayrollUnpaidItem[];
    config: DailyPayrollViewConfig;
}) {
    const [submitting, setSubmitting] = useState(false);
    const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
    const [confirmPayOpen, setConfirmPayOpen] = useState(false);
    const [checklistSearch, setChecklistSearch] = useState('');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const periodId = period.id;

    useEffect(() => {
        if (confirmPayOpen) {
            setSelectedIds(unpaidEmployees.map((emp) => emp.employee_id));
            setChecklistSearch('');
        }
    }, [confirmPayOpen, unpaidEmployees]);

    const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

    const visibleUnpaid = useMemo(() => {
        const needle = checklistSearch.trim().toLowerCase();

        if (!needle) {
            return unpaidEmployees;
        }

        return unpaidEmployees.filter(
            (emp) =>
                emp.employee_name.toLowerCase().includes(needle) ||
                emp.employee_number.toLowerCase().includes(needle) ||
                (emp.branch_name ?? '').toLowerCase().includes(needle),
        );
    }, [unpaidEmployees, checklistSearch]);

    const selectedRows = useMemo(
        () => unpaidEmployees.filter((emp) => selectedSet.has(emp.employee_id)),
        [unpaidEmployees, selectedSet],
    );

    const selectedGrossTotal = useMemo(
        () => selectedRows.reduce((sum, emp) => sum + emp.gross_pay, 0),
        [selectedRows],
    );

    const selectedMissingRateCount = useMemo(
        () => selectedRows.filter((emp) => emp.daily_rate <= 0).length,
        [selectedRows],
    );

    const toggleEmployee = (employeeId: number) => {
        setSelectedIds((prev) =>
            prev.includes(employeeId)
                ? prev.filter((id) => id !== employeeId)
                : [...prev, employeeId],
        );
    };

    const handleMarkPaid = () => {
        if (selectedIds.length === 0) {
            return;
        }

        router.post(
            config.urls.markPaid(),
            {
                [config.periodParamKey]: period.filter_value,
                employee_ids: selectedIds,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmitting(true),
                onFinish: () => {
                    setSubmitting(false);
                    setConfirmPayOpen(false);
                },
            },
        );
    };

    const handleCancelAllPayments = () => {
        if (!periodId) {
            return;
        }

        router.delete(config.urls.cancelAll(periodId), {
            preserveScroll: true,
            onStart: () => setSubmitting(true),
            onFinish: () => {
                setSubmitting(false);
                setConfirmCancelOpen(false);
            },
        });
    };

    return (
        <>
            {unpaidEmployees.length > 0 && (
                <HeaderIconTooltip label="Tandai Sudah Dibayar">
                    <Button
                        type="button"
                        size="icon"
                        disabled={submitting}
                        aria-label="Tandai Sudah Dibayar"
                        onClick={() => setConfirmPayOpen(true)}
                    >
                        <CheckCircle2 className="size-4" />
                    </Button>
                </HeaderIconTooltip>
            )}
            {periodId && (
                <HeaderIconTooltip label="Batalkan Semua Pembayaran">
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={submitting}
                        aria-label="Batalkan Semua Pembayaran"
                        onClick={() => setConfirmCancelOpen(true)}
                    >
                        <Undo2 className="size-4 text-rose-600 dark:text-rose-400" />
                    </Button>
                </HeaderIconTooltip>
            )}

            <ConfirmDeleteDialog
                open={confirmCancelOpen}
                onOpenChange={setConfirmCancelOpen}
                title={`Batalkan Semua Pembayaran ${config.periodNoun} Ini?`}
                description={`Seluruh pembayaran pada periode ${period.label} akan dibuka kembali menjadi Belum Dibayar agar mengikuti absensi serta tarif terbaru.`}
                confirmLabel="Batalkan Semua"
                processing={submitting}
                onConfirm={handleCancelAllPayments}
            />

            <Dialog open={confirmPayOpen} onOpenChange={setConfirmPayOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Tandai Payroll Sudah Dibayar</DialogTitle>
                        <DialogDescription>
                            Periode {period.label}. Hapus centang pada karyawan
                            yang belum menerima gaji (misal sedang sakit/izin
                            saat gajian).
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Input
                                value={checklistSearch}
                                onChange={(event) =>
                                    setChecklistSearch(event.target.value)
                                }
                                placeholder="Cari nama atau NIK..."
                                className="h-8 flex-1 text-xs"
                            />
                            <div className="flex items-center gap-1.5">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 px-2.5 text-xs"
                                    onClick={() =>
                                        setSelectedIds(
                                            unpaidEmployees.map(
                                                (emp) => emp.employee_id,
                                            ),
                                        )
                                    }
                                >
                                    Pilih Semua
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 px-2.5 text-xs"
                                    onClick={() => setSelectedIds([])}
                                >
                                    Kosongkan
                                </Button>
                            </div>
                        </div>

                        <div className="max-h-56 divide-y overflow-y-auto rounded-lg border">
                            {visibleUnpaid.length === 0 ? (
                                <p className="p-4 text-center text-xs text-muted-foreground">
                                    Tidak ada {config.entityLowerLabel} yang
                                    cocok.
                                </p>
                            ) : (
                                visibleUnpaid.map((emp) => {
                                    const checked = selectedSet.has(
                                        emp.employee_id,
                                    );

                                    return (
                                        <label
                                            key={emp.employee_id}
                                            className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-xs transition-colors hover:bg-muted/40"
                                        >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <Checkbox
                                                    checked={checked}
                                                    onCheckedChange={() =>
                                                        toggleEmployee(
                                                            emp.employee_id,
                                                        )
                                                    }
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {emp.employee_name}
                                                    </p>
                                                    <p className="truncate text-[11px] text-muted-foreground">
                                                        {emp.employee_number} ·{' '}
                                                        {emp.branch_name ?? '-'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="shrink-0 text-right tabular-nums">
                                                <p className="font-semibold text-foreground">
                                                    {formatRupiah(
                                                        emp.gross_pay,
                                                    )}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    {emp.work_days} hari
                                                </p>
                                            </div>
                                        </label>
                                    );
                                })
                            )}
                        </div>

                        <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">
                                    {config.entityLabel} Dipilih
                                </span>
                                <span className="font-medium tabular-nums">
                                    {selectedRows.length} dari{' '}
                                    {unpaidEmployees.length} orang
                                </span>
                            </div>
                            <div className="flex items-center justify-between border-t pt-1.5">
                                <span className="font-medium text-foreground">
                                    Total Dibayarkan
                                </span>
                                <span className="font-semibold text-foreground tabular-nums">
                                    {formatRupiah(selectedGrossTotal)}
                                </span>
                            </div>
                        </div>

                        {selectedMissingRateCount > 0 && (
                            <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                                Perhatian: Ada{' '}
                                <span className="font-semibold">
                                    {selectedMissingRateCount}{' '}
                                    {config.entityLowerLabel} terpilih
                                </span>{' '}
                                dengan upah harian Rp 0.
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmPayOpen(false)}
                            disabled={submitting}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            disabled={submitting || selectedRows.length === 0}
                            onClick={handleMarkPaid}
                        >
                            {submitting
                                ? 'Memproses...'
                                : `Tandai Dibayar (${selectedRows.length})`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function LayoutHeaderActions({
    props,
    exportQuery,
    applyFilters,
    config,
}: {
    props: DailyPayrollProps;
    exportQuery: Record<string, string>;
    applyFilters: (next: Record<string, string>) => void;
    config: DailyPayrollViewConfig;
}) {
    const { can } = usePermissions();
    const showWorkflowDivider =
        can(config.permissions.pay) || can(config.permissions.rates);

    return (
        <>
            <TooltipProvider delayDuration={150}>
                <Can permission={config.permissions.pay}>
                    <WorkflowHeaderActions
                        period={props.period}
                        unpaidEmployees={props.unpaidEmployees}
                        config={config}
                    />
                </Can>
                <Can permission={config.permissions.rates}>
                    <HeaderIconTooltip label="Atur Upah Harian">
                        <span className="inline-flex">
                            <PageSecondaryButton
                                label="Atur Upah Harian"
                                icon={<Banknote />}
                            />
                        </span>
                    </HeaderIconTooltip>
                </Can>
            </TooltipProvider>
            {showWorkflowDivider && (
                <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-border sm:block"
                />
            )}
            <Can permission={config.permissions.export}>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            title="Export Rekap Payroll"
                            aria-label="Export Rekap Payroll"
                        >
                            <Download className="size-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                            <a
                                href={config.urls.exportExcelPreview({
                                    ...exportQuery,
                                    preview: '1',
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
                                href={config.urls.exportPdf(exportQuery)}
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
                label={`Filter ${config.pageTitle}`}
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
                        key: 'payment_status',
                        label: 'Status Bayar',
                        value: props.filters.payment_status,
                        options: [
                            {
                                value: 'unpaid',
                                label: 'Belum Dibayar',
                            },
                            {
                                value: 'paid',
                                label: 'Dibayar',
                            },
                        ],
                        allLabel: 'Semua status bayar',
                    },
                    {
                        key: 'rate_status',
                        label: 'Status Upah',
                        value: props.filters.rate_status,
                        options: [
                            {
                                value: 'missing',
                                label: 'Belum Diisi (Rp 0)',
                            },
                            {
                                value: 'filled',
                                label: 'Sudah Diisi',
                            },
                        ],
                        allLabel: 'Semua status',
                    },
                ]}
                onApply={applyFilters}
            />
            <HeaderSearch
                value={props.filters.search}
                onSearch={(search) => applyFilters({ search })}
                placeholder="Cari nama atau NIK..."
                label={`Cari ${config.entityLowerLabel}`}
            />
        </>
    );
}

export function buildDailyPayrollLayout(
    props: DailyPayrollProps,
    config: DailyPayrollViewConfig,
) {
    const applyFilters = (next: Record<string, string>) => {
        applyAjaxFilters(
            config.urls.index(),
            props.filters,
            next,
            config.onlyProps,
        );
    };

    const exportQuery: Record<string, string> = {
        [config.periodParamKey]: props.period.filter_value,
    };

    if (props.filters.branch_id) {
        exportQuery.branch_id = props.filters.branch_id;
    }

    if (props.filters.search) {
        exportQuery.search = props.filters.search;
    }

    if (props.filters.rate_status) {
        exportQuery.rate_status = props.filters.rate_status;
    }

    if (props.filters.payment_status) {
        exportQuery.payment_status = props.filters.payment_status;
    }

    return {
        pageTitle: config.pageTitle,
        pageDescription: config.pageDescription(props.period),
        headerActions: (
            <LayoutHeaderActions
                props={props}
                exportQuery={exportQuery}
                applyFilters={applyFilters}
                config={config}
            />
        ),
    };
}

export function DailyPayrollView({
    props,
    config,
}: {
    props: DailyPayrollProps;
    config: DailyPayrollViewConfig;
}) {
    const {
        items: paginator,
        filters,
        period,
        summary,
        branches,
        employees,
    } = props;

    const { can } = usePermissions();
    const canPay = can(config.permissions.pay);
    const canRates = can(config.permissions.rates);
    const canExport = can(config.permissions.export);
    const hasRowActions = canPay || canExport;

    const [editRateTarget, setEditRateTarget] =
        useState<DailyPayrollItemRow | null>(null);
    const [cancelEmployeeTarget, setCancelEmployeeTarget] =
        useState<DailyPayrollItemRow | null>(null);
    const [rowSubmittingId, setRowSubmittingId] = useState<number | null>(null);
    const [bulkRateOpen, setBulkRateOpen] = useState(false);

    useRegisterPageSecondaryAction(() => setBulkRateOpen(true));

    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 46,
        });

    const changePeriod = (nextValue: string) => {
        if (!nextValue) {
            return;
        }

        applyAjaxFilters(
            config.urls.index(),
            filters,
            { [config.periodParamKey]: nextValue },
            config.onlyProps,
        );
    };

    const handlePaySingleRow = (item: DailyPayrollItemRow) => {
        setRowSubmittingId(item.employee_id);
        router.post(
            config.urls.markPaid(),
            {
                [config.periodParamKey]: period.filter_value,
                employee_ids: [item.employee_id],
            },
            {
                preserveScroll: true,
                onFinish: () => setRowSubmittingId(null),
            },
        );
    };

    const handleConfirmCancelEmployee = () => {
        if (!cancelEmployeeTarget) {
            return;
        }

        const targetId = cancelEmployeeTarget.employee_id;
        setRowSubmittingId(targetId);

        router.delete(
            config.urls.cancelEmployee(targetId, period.filter_value),
            {
                preserveScroll: true,
                onFinish: () => {
                    setRowSubmittingId(null);
                    setCancelEmployeeTarget(null);
                },
            },
        );
    };

    const statusBadge = statusBadgeMeta[period.status];
    const statusLabelText =
        period.status === 'partial'
            ? `${statusBadge.label} (${period.paid_count}/${period.paid_count + period.unpaid_count})`
            : statusBadge.label;
    const paidMetaText =
        period.paid_count > 0 && period.paid_at
            ? `${period.paid_count} dibayar${period.unpaid_count > 0 ? ` · ${period.unpaid_count} belum` : ''} · ${formatDateTime(period.paid_at)}${period.paid_by_name ? ` · ${period.paid_by_name}` : ''}`
            : null;

    return (
        <>
            <Head title={config.pageTitle} />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 sm:p-4">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
                    <StatCard
                        title={`Total ${config.entityLabel}`}
                        value={summary.employee_total}
                        description={`Karyawan tipe ${config.entityLabel}`}
                        icon={Users}
                        tone="info"
                    />
                    <StatCard
                        title="Total Hari Masuk"
                        value={`${summary.work_days_total} hari`}
                        description="Hadir, Terlambat & WFH"
                        icon={CalendarCheck}
                        tone="success"
                    />
                    <StatCard
                        title={`Total Gaji ${config.cycleAdjective}`}
                        value={formatRupiah(summary.gross_pay_total)}
                        description="Upah harian × hari masuk"
                        icon={Wallet}
                        tone="default"
                    />
                    <StatCard
                        title="Upah Belum Diisi"
                        value={summary.missing_rate_count}
                        description={`${config.entityLabel} dengan upah Rp 0`}
                        icon={AlertCircle}
                        tone={
                            summary.missing_rate_count > 0
                                ? 'warning'
                                : 'success'
                        }
                    />
                </div>

                <div className="flex flex-col gap-3 md:hidden">
                    <Card className="gap-0 overflow-hidden py-0">
                        <CardContent className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Periode
                                </span>
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        'border-transparent',
                                        statusBadge.className,
                                    )}
                                >
                                    {statusLabelText}
                                </Badge>
                            </div>
                            {config.renderPeriodPicker(period, changePeriod)}
                            {paidMetaText && (
                                <p className="w-full text-[11px] text-muted-foreground">
                                    {paidMetaText}
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    {paginator.data.length === 0 ? (
                        <EmptyState
                            title={`Belum ada karyawan ${config.entityLabel}`}
                            description={`Tambahkan karyawan bertipe ${config.entityLabel} atau ubah filter pencarian.`}
                        />
                    ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {paginator.data.map((item, index) => (
                                <Card
                                    key={item.employee_id}
                                    className="gap-0 overflow-hidden py-0"
                                >
                                    <CardContent className="flex flex-col gap-3 p-3.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate font-medium">
                                                    {item.employee_name}
                                                </p>
                                                <p className="truncate font-mono text-xs text-muted-foreground tabular-nums">
                                                    #
                                                    {(paginator.from ?? 1) +
                                                        index}{' '}
                                                    · {item.employee_number} ·{' '}
                                                    {item.branch_name ?? '-'}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 flex-col items-end gap-1">
                                                <RowPaymentBadge item={item} />
                                                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                                                    {item.work_days} hari
                                                </span>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Upah Harian
                                                </p>
                                                <div className="flex items-center gap-1">
                                                    <p className="font-medium tabular-nums">
                                                        {formatRupiah(
                                                            item.daily_rate,
                                                        )}
                                                    </p>
                                                    <InlineRateEditButton
                                                        item={item}
                                                        isPaidPeriod={
                                                            item.is_paid
                                                        }
                                                        canEdit={canRates}
                                                        compact
                                                        onEdit={
                                                            setEditRateTarget
                                                        }
                                                    />
                                                </div>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Total Gaji
                                                </p>
                                                <p className="font-semibold text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        item.gross_pay,
                                                    )}
                                                </p>
                                            </div>
                                            <div className="col-span-2 min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Rincian Kehadiran
                                                </p>
                                                <p className="truncate font-medium">
                                                    {formatDayBreakdown(item)}
                                                </p>
                                            </div>
                                        </div>

                                        {hasRowActions && (
                                            <div className="flex items-center gap-2">
                                                {canPay &&
                                                    (item.is_paid ? (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={
                                                                rowSubmittingId ===
                                                                item.employee_id
                                                            }
                                                            onClick={() =>
                                                                setCancelEmployeeTarget(
                                                                    item,
                                                                )
                                                            }
                                                            className="h-8 flex-1 text-xs text-rose-600 dark:text-rose-400"
                                                        >
                                                            <Undo2 className="size-3.5" />
                                                            Batalkan Bayar
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={
                                                                rowSubmittingId ===
                                                                item.employee_id
                                                            }
                                                            onClick={() =>
                                                                handlePaySingleRow(
                                                                    item,
                                                                )
                                                            }
                                                            className="h-8 flex-1 text-xs"
                                                        >
                                                            <CheckCircle2 className="size-3.5" />
                                                            Tandai Dibayar
                                                        </Button>
                                                    ))}
                                                {canExport && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 flex-1 text-xs"
                                                        asChild
                                                    >
                                                        <a
                                                            href={config.urls.slipPdf(
                                                                item.employee_id,
                                                                period.filter_value,
                                                            )}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            <FileText className="size-3.5" />
                                                            Slip PDF
                                                        </a>
                                                    </Button>
                                                )}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    <MobilePaginationCard
                        paginator={paginator}
                        only={config.onlyProps}
                    />
                </div>

                <Card className="hidden min-w-0 flex-1 flex-col gap-0 overflow-hidden py-0 md:flex">
                    <div className="flex items-center justify-between gap-3 border-b px-6 py-2.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-sm font-medium text-muted-foreground tabular-nums">
                                {paginator.total} {config.entityLowerLabel}
                            </span>
                            <Badge
                                variant="outline"
                                className={cn(
                                    'border-transparent',
                                    statusBadge.className,
                                )}
                            >
                                {statusBadge.label}
                            </Badge>
                            {paidMetaText && (
                                <span className="text-xs text-muted-foreground">
                                    {paidMetaText}
                                </span>
                            )}
                        </div>

                        {config.renderPeriodPicker(period, changePeriod)}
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
                            <Table className="lg:table-fixed [&_td]:px-3 xl:[&_td]:px-4 [&_td:first-child]:pl-4 sm:[&_td:first-child]:pl-6 [&_td:last-child]:pr-4 sm:[&_td:last-child]:pr-6 [&_th]:px-3 xl:[&_th]:px-4 [&_th:first-child]:pl-4 sm:[&_th:first-child]:pl-6 [&_th:last-child]:pr-4 sm:[&_th:last-child]:pr-6">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-14 text-center sm:w-16">
                                            No
                                        </TableHead>
                                        <TableHead className="min-w-[180px] lg:w-[22%]">
                                            Karyawan
                                        </TableHead>
                                        <TableHead className="min-w-[110px] lg:w-[13%]">
                                            Toko
                                        </TableHead>
                                        <TableHead className="min-w-[140px] lg:w-[16%]">
                                            Hari Masuk
                                        </TableHead>
                                        <TableHead className="min-w-[135px] text-right lg:w-[15%]">
                                            Upah Harian
                                        </TableHead>
                                        <TableHead className="min-w-[120px] text-right lg:w-[13%]">
                                            Total Gaji
                                        </TableHead>
                                        <TableHead className="w-32 text-center lg:w-[13%]">
                                            Status
                                        </TableHead>
                                        {hasRowActions && (
                                            <TableHead className="w-24 text-right">
                                                Aksi
                                            </TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginator.data.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={hasRowActions ? 8 : 7}
                                            message={`Belum ada karyawan ${config.entityLabel} untuk filter ini.`}
                                        />
                                    ) : (
                                        <>
                                            {paginator.data.map(
                                                (item, index) => (
                                                    <TableRow
                                                        key={item.employee_id}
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
                                                        <TableCell>
                                                            <div className="min-w-0 leading-tight">
                                                                <p className="truncate font-medium">
                                                                    {
                                                                        item.employee_name
                                                                    }
                                                                </p>
                                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                                    {
                                                                        item.employee_number
                                                                    }
                                                                </p>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            {item.branch_name ??
                                                                '-'}
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="leading-tight">
                                                                <p className="font-medium tabular-nums">
                                                                    {
                                                                        item.work_days
                                                                    }{' '}
                                                                    hari
                                                                </p>
                                                                <p className="text-[11px] text-muted-foreground">
                                                                    {formatDayBreakdown(
                                                                        item,
                                                                    )}
                                                                </p>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-right tabular-nums">
                                                            <div className="inline-flex items-center justify-end gap-1.5">
                                                                <span>
                                                                    {formatRupiah(
                                                                        item.daily_rate,
                                                                    )}
                                                                </span>
                                                                <InlineRateEditButton
                                                                    item={item}
                                                                    isPaidPeriod={
                                                                        item.is_paid
                                                                    }
                                                                    canEdit={
                                                                        canRates
                                                                    }
                                                                    onEdit={
                                                                        setEditRateTarget
                                                                    }
                                                                />
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-right font-semibold tabular-nums">
                                                            {formatRupiah(
                                                                item.gross_pay,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-center">
                                                            <RowPaymentBadge
                                                                item={item}
                                                            />
                                                        </TableCell>
                                                        {hasRowActions && (
                                                            <TableCell className="pr-4 text-right sm:pr-6">
                                                                <div className="inline-flex items-center justify-end gap-1">
                                                                    {canPay &&
                                                                        (item.is_paid ? (
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                disabled={
                                                                                    rowSubmittingId ===
                                                                                    item.employee_id
                                                                                }
                                                                                title={`Batalkan pembayaran ${item.employee_name}`}
                                                                                aria-label={`Batalkan pembayaran ${item.employee_name}`}
                                                                                onClick={() =>
                                                                                    setCancelEmployeeTarget(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <Undo2 className="size-4 text-rose-600 dark:text-rose-400" />
                                                                            </Button>
                                                                        ) : (
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                disabled={
                                                                                    rowSubmittingId ===
                                                                                    item.employee_id
                                                                                }
                                                                                title={`Tandai ${item.employee_name} dibayar`}
                                                                                aria-label={`Tandai ${item.employee_name} dibayar`}
                                                                                onClick={() =>
                                                                                    handlePaySingleRow(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                                                                            </Button>
                                                                        ))}
                                                                    {canExport && (
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            title="Download Slip Gaji PDF"
                                                                            aria-label="Download Slip Gaji PDF"
                                                                            asChild
                                                                        >
                                                                            <a
                                                                                href={config.urls.slipPdf(
                                                                                    item.employee_id,
                                                                                    period.filter_value,
                                                                                )}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                            >
                                                                                <FileText className="size-4" />
                                                                            </a>
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                ),
                                            )}
                                            <TableFillerRows
                                                count={emptyRowCount}
                                                colSpan={hasRowActions ? 8 : 7}
                                                rowHeight={rowHeight}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={paginator}
                            only={config.onlyProps}
                        />
                    </CardContent>
                </Card>
            </div>

            <EditDailyRateDialog
                target={editRateTarget}
                periodParamKey={config.periodParamKey}
                periodValue={period.filter_value}
                periodNoun={config.periodNoun}
                isPaidPeriod={Boolean(editRateTarget?.is_paid)}
                getUpdateUrl={config.urls.singleRate}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditRateTarget(null);
                    }
                }}
            />

            <BulkDailyRateDialog
                open={bulkRateOpen}
                onOpenChange={setBulkRateOpen}
                employees={employees}
                branches={branches}
                entityLabel={config.entityLabel}
                periodNoun={config.periodNoun}
                periodParamKey={config.periodParamKey}
                periodValue={period.filter_value}
                isPaidPeriod={period.status === 'paid'}
                bulkUpdateUrl={config.urls.bulkRates()}
            />

            <ConfirmDeleteDialog
                open={cancelEmployeeTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setCancelEmployeeTarget(null);
                    }
                }}
                title="Batalkan Pembayaran Karyawan?"
                description={`Status ${cancelEmployeeTarget?.employee_name ?? ''} pada periode ${period.label} akan dikembalikan ke Belum Dibayar agar mengikuti absensi serta tarif terbaru.`}
                confirmLabel="Batalkan Bayar"
                processing={rowSubmittingId !== null}
                onConfirm={handleConfirmCancelEmployee}
            />
        </>
    );
}
