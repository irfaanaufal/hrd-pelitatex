import { Head, router, useForm } from '@inertiajs/react';
import {
    CalendarDays,
    Clock,
    Laptop,
    Paperclip,
    Thermometer,
    UserCheck,
    Users,
    UserX,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { BulkAttendanceDialog } from '@/components/hrd/bulk-attendance-dialog';
import { ConfirmDeleteDialog } from '@/components/hrd/confirm-delete-dialog';
import { DailyDatePicker } from '@/components/hrd/daily-date-picker';
import { DateInput } from '@/components/hrd/date-input';
import { EditDeleteButtons } from '@/components/hrd/edit-delete-buttons';
import {
    EmptyState,
    TableEmptyRow,
    TableFillerRows,
} from '@/components/hrd/empty-state';
import { FilterPopover } from '@/components/hrd/filter-popover';
import { HeaderSearch } from '@/components/hrd/header-search';
import {
    PageCreateButton,
    PageSecondaryButton,
    useRegisterPageCreate,
    useRegisterPageSecondaryAction,
} from '@/components/hrd/page-actions';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
import { SearchableSelect } from '@/components/hrd/searchable-select';
import { StatCard } from '@/components/hrd/stat-card';
import { StatusBadge } from '@/components/hrd/status-badge';
import { TimeInput } from '@/components/hrd/time-input';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { Can, usePermissions } from '@/hooks/use-permissions';
import { applyAjaxFilters } from '@/lib/filters';
import {
    addSecondsToTime,
    formatDate,
    formatDurationCompact,
    formatTime,
    isImagePath,
    parseSecondsOfDay,
    toDateInput,
    toTimeInput,
    todayInput,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import {
    destroy,
    index as attendances,
    store,
    update,
} from '@/routes/attendances';
import type {
    Attendance,
    AttendanceFilters,
    AttendanceRules,
    AttendanceStats,
    BranchOption,
    DepartmentOption,
    EmployeeOption,
    Option,
    Paginated,
} from '@/types/hrd';

type AttendanceFormData = {
    employee_id: string;
    work_date: string;
    end_date: string;
    check_in: string;
    check_out: string;
    status: string;
    notes: string;
    attachment: File | null;
};

type Props = {
    isAdmin: boolean;
    attendances: Paginated<Attendance>;
    filters: AttendanceFilters;
    stats: AttendanceStats;
    statuses: Option[];
    rules: AttendanceRules;
    employees: EmployeeOption[];
    branches: BranchOption[];
    departments: DepartmentOption[];
};

function previewAttendanceEvaluation(
    checkIn: string,
    checkOut: string,
    rules: AttendanceRules,
) {
    const checkInSec = parseSecondsOfDay(checkIn);
    const checkOutSec = parseSecondsOfDay(checkOut);
    const startSec = parseSecondsOfDay(rules.start_time) ?? 9 * 3600;
    const endSec = parseSecondsOfDay(rules.end_time) ?? 16 * 3600 + 45 * 60;
    const overtimeStartSec =
        parseSecondsOfDay(rules.overtime_start_time) ?? 17 * 3600;

    const lateSeconds =
        checkInSec !== null
            ? Math.max(checkInSec - startSec - rules.late_grace_seconds, 0)
            : 0;
    const earlyLeavingSeconds =
        checkOutSec !== null ? Math.max(endSec - checkOutSec, 0) : 0;
    const overtimeDiff =
        checkOutSec !== null ? Math.max(checkOutSec - overtimeStartSec, 0) : 0;
    const overtimeSeconds =
        overtimeDiff >= rules.overtime_min_minutes * 60 ? overtimeDiff : 0;

    return {
        status: lateSeconds > 0 ? 'late' : 'present',
        lateSeconds,
        earlyLeavingSeconds,
        overtimeSeconds,
    };
}

function AttendanceAdmin({
    attendances: paginator,
    filters,
    stats,
    statuses,
    rules,
    employees,
    branches,
    departments,
}: Omit<Props, 'isAdmin'>) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
    const [editing, setEditing] = useState<Attendance | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Attendance | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<
        string | null
    >(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 40,
        });

    const form = useForm<AttendanceFormData>({
        employee_id: '',
        work_date: filters.date ?? todayInput(),
        end_date: '',
        check_in: '',
        check_out: '',
        status: 'auto',
        notes: '',
        attachment: null,
    });

    useEffect(() => {
        const file = form.data.attachment;

        if (!file || !file.type.startsWith('image/')) {
            setAttachmentPreviewUrl(null);

            return;
        }

        const objectUrl = URL.createObjectURL(file);
        setAttachmentPreviewUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [form.data.attachment]);

    const manualStatuses = statuses.filter(
        (option) => option.value !== 'present' && option.value !== 'late',
    );
    const employeeOptions = useMemo(
        () =>
            employees.map((employee) => ({
                value: String(employee.id),
                label: `${employee.name} (${employee.employee_number})`,
                keywords: `${employee.name} ${employee.employee_number}`,
            })),
        [employees],
    );
    const isAutoStatus = form.data.status === 'auto';
    const preview = isAutoStatus
        ? previewAttendanceEvaluation(
              form.data.check_in,
              form.data.check_out,
              rules,
          )
        : null;
    const activeDate = filters.date ?? todayInput();
    const { can } = usePermissions();
    const canEdit = can('attendances.daily.edit');
    const canDelete = can('attendances.daily.delete');
    const hasRowActions = canEdit || canDelete;

    const handleDateChange = (nextDate: string) => {
        applyAjaxFilters(attendances().url, filters, { date: nextDate }, [
            'attendances',
            'filters',
            'stats',
        ]);
    };

    const openCreate = () => {
        setEditing(null);
        form.reset();
        form.clearErrors();
        form.setData({
            employee_id: '',
            work_date: filters.date ?? todayInput(),
            end_date: '',
            check_in: '',
            check_out: '',
            status: 'auto',
            notes: '',
            attachment: null,
        });
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        setDialogOpen(true);
    };

    useRegisterPageCreate(openCreate);
    useRegisterPageSecondaryAction(() => setBulkDialogOpen(true));

    const openEdit = (attendance: Attendance) => {
        setEditing(attendance);
        const initialStatus =
            attendance.status === 'present' || attendance.status === 'late'
                ? 'auto'
                : attendance.status;

        form.setData({
            employee_id: String(attendance.employee_id),
            work_date: toDateInput(attendance.work_date),
            end_date: '',
            check_in: toTimeInput(attendance.check_in),
            check_out: toTimeInput(attendance.check_out),
            status: initialStatus,
            notes: attendance.notes ?? '',
            attachment: null,
        });
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        form.clearErrors();
        setDialogOpen(true);
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        };

        if (editing) {
            if (form.data.attachment) {
                form.transform((values) => ({
                    ...values,
                    _method: 'put',
                }));
                form.post(update({ attendance: editing.id }).url, {
                    ...options,
                    forceFormData: true,
                });
            } else {
                form.transform(({ attachment, ...rest }) => {
                    void attachment;

                    return rest;
                });
                form.put(update({ attendance: editing.id }).url, options);
            }
        } else {
            form.transform(({ attachment, ...rest }) =>
                attachment ? { ...rest, attachment } : rest,
            );
            form.post(store().url, {
                ...options,
                forceFormData: true,
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        router.delete(destroy({ attendance: deleteTarget.id }).url, {
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
                <StatCard
                    title="Hadir"
                    value={stats.present}
                    icon={UserCheck}
                    tone="success"
                />
                <StatCard
                    title="WFH"
                    value={stats.wfh}
                    icon={Laptop}
                    tone="info"
                />
                <StatCard
                    title="Terlambat"
                    value={stats.late}
                    icon={Clock}
                    tone="warning"
                />
                <StatCard
                    title="Alpha"
                    value={stats.absent}
                    icon={UserX}
                    tone="danger"
                />
                <StatCard
                    title="Sakit"
                    value={stats.sick}
                    icon={Thermometer}
                    tone="info"
                />
                <StatCard
                    title="Izin"
                    value={stats.leave}
                    icon={CalendarDays}
                    tone="default"
                />
            </div>

            <div className="flex flex-col gap-3 md:hidden">
                <Card className="gap-0 overflow-hidden py-0">
                    <CardContent className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <span className="text-xs font-medium text-muted-foreground">
                            Tanggal
                        </span>
                        <DailyDatePicker
                            value={activeDate}
                            onChange={handleDateChange}
                        />
                    </CardContent>
                </Card>

                {paginator.data.length === 0 ? (
                    <EmptyState
                        title="Belum ada data absensi"
                        description="Tidak ada data absensi untuk filter ini."
                    />
                ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                        {paginator.data.map((attendance, index) => (
                            <Card
                                key={attendance.id}
                                className="min-w-0 gap-0 overflow-hidden py-0"
                            >
                                <CardContent className="flex flex-col gap-3 p-3.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">
                                                {attendance.employee?.name ??
                                                    '-'}
                                            </p>
                                            <p className="truncate font-mono text-xs text-muted-foreground tabular-nums">
                                                #{(paginator.from ?? 1) + index}{' '}
                                                ·{' '}
                                                {attendance.employee
                                                    ?.employee_number ??
                                                    '-'}{' '}
                                                ·{' '}
                                                {formatDate(
                                                    attendance.work_date,
                                                )}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 flex-col items-end gap-1">
                                            <StatusBadge
                                                kind="attendance"
                                                value={attendance.status}
                                            />
                                            {attendance.early_leaving_seconds >
                                                0 && (
                                                <Badge
                                                    variant="outline"
                                                    className="border-transparent bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                                                >
                                                    Pulang Cepat
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                                        <div className="min-w-0">
                                            <p className="text-[11px] text-muted-foreground">
                                                Masuk
                                            </p>
                                            <p className="font-medium tabular-nums">
                                                {formatTime(
                                                    attendance.check_in,
                                                )}
                                            </p>
                                            {attendance.late_seconds > 0 && (
                                                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                                    +
                                                    {formatDurationCompact(
                                                        attendance.late_seconds,
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[11px] text-muted-foreground">
                                                Keluar
                                            </p>
                                            <p className="font-medium tabular-nums">
                                                {formatTime(
                                                    attendance.check_out,
                                                )}
                                            </p>
                                            {attendance.early_leaving_seconds >
                                            0 ? (
                                                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                                    Pulang cepat{' '}
                                                    {formatDurationCompact(
                                                        attendance.early_leaving_seconds,
                                                    )}
                                                </p>
                                            ) : (
                                                attendance.overtime_seconds >
                                                    0 && (
                                                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                                        Lembur{' '}
                                                        {formatDurationCompact(
                                                            attendance.overtime_seconds,
                                                        )}
                                                    </p>
                                                )
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[11px] text-muted-foreground">
                                                Departemen
                                            </p>
                                            <p className="truncate font-medium">
                                                {attendance.employee?.department
                                                    ?.name ?? '-'}
                                            </p>
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[11px] text-muted-foreground">
                                                Catatan
                                            </p>
                                            <p className="truncate font-medium">
                                                {attendance.notes ?? '-'}
                                            </p>
                                            {attendance.attachment_url && (
                                                <a
                                                    href={
                                                        attendance.attachment_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                                                >
                                                    <Paperclip className="size-3" />
                                                    Lihat bukti
                                                </a>
                                            )}
                                        </div>
                                    </div>

                                    {hasRowActions && (
                                        <div className="border-t pt-2.5">
                                            <EditDeleteButtons
                                                onEdit={() =>
                                                    openEdit(attendance)
                                                }
                                                onDelete={() =>
                                                    setDeleteTarget(attendance)
                                                }
                                                canEdit={canEdit}
                                                canDelete={canDelete}
                                                compact={false}
                                            />
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                <MobilePaginationCard
                    paginator={paginator}
                    only={['attendances', 'filters', 'stats']}
                />
            </div>

            <Card className="hidden min-w-0 flex-1 flex-col gap-0 overflow-hidden py-0 md:flex">
                <div className="flex items-center justify-between gap-3 border-b px-6 py-2.5">
                    <span className="text-sm font-medium text-muted-foreground tabular-nums">
                        {paginator.total} absensi
                    </span>
                    <DailyDatePicker
                        value={activeDate}
                        onChange={handleDateChange}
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
                                    <TableHead className="w-12 pl-4 text-center sm:w-16 sm:pl-6">
                                        No
                                    </TableHead>
                                    <TableHead>Tanggal</TableHead>
                                    <TableHead>Karyawan</TableHead>
                                    <TableHead>Departemen</TableHead>
                                    <TableHead>Masuk</TableHead>
                                    <TableHead>Keluar</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Catatan</TableHead>
                                    {hasRowActions && (
                                        <TableHead className="pr-4 text-right sm:pr-6">
                                            Aksi
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginator.data.length === 0 ? (
                                    <TableEmptyRow
                                        colSpan={hasRowActions ? 9 : 8}
                                        message="Tidak ada data absensi untuk filter ini."
                                    />
                                ) : (
                                    <>
                                        {paginator.data.map(
                                            (attendance, index) => (
                                                <TableRow
                                                    key={attendance.id}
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
                                                        {(paginator.from ?? 1) +
                                                            index}
                                                    </TableCell>
                                                    <TableCell>
                                                        {formatDate(
                                                            attendance.work_date,
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="min-w-0 leading-tight">
                                                            <p className="truncate font-medium">
                                                                {attendance
                                                                    .employee
                                                                    ?.name ??
                                                                    '-'}
                                                            </p>
                                                            <p className="truncate text-xs text-muted-foreground">
                                                                {attendance
                                                                    .employee
                                                                    ?.employee_number ??
                                                                    '-'}
                                                            </p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {attendance.employee
                                                            ?.department
                                                            ?.name ?? '-'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="leading-tight">
                                                            <p>
                                                                {formatTime(
                                                                    attendance.check_in,
                                                                )}
                                                            </p>
                                                            {attendance.late_seconds >
                                                                0 && (
                                                                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                                                    +
                                                                    {formatDurationCompact(
                                                                        attendance.late_seconds,
                                                                    )}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="leading-tight">
                                                            <p>
                                                                {formatTime(
                                                                    attendance.check_out,
                                                                )}
                                                            </p>
                                                            {attendance.early_leaving_seconds >
                                                            0 ? (
                                                                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                                                                    Pulang cepat{' '}
                                                                    {formatDurationCompact(
                                                                        attendance.early_leaving_seconds,
                                                                    )}
                                                                </p>
                                                            ) : (
                                                                attendance.overtime_seconds >
                                                                    0 && (
                                                                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                                                        Lembur{' '}
                                                                        {formatDurationCompact(
                                                                            attendance.overtime_seconds,
                                                                        )}
                                                                    </p>
                                                                )
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            <StatusBadge
                                                                kind="attendance"
                                                                value={
                                                                    attendance.status
                                                                }
                                                            />
                                                            {attendance.early_leaving_seconds >
                                                                0 && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-transparent bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                                                                >
                                                                    Pulang Cepat
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="max-w-[180px] space-y-0.5 leading-tight">
                                                            <span
                                                                className="block truncate"
                                                                title={
                                                                    attendance.notes ??
                                                                    ''
                                                                }
                                                            >
                                                                {attendance.notes ??
                                                                    '-'}
                                                            </span>
                                                            {attendance.attachment_url && (
                                                                <a
                                                                    href={
                                                                        attendance.attachment_url
                                                                    }
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                                                >
                                                                    <Paperclip className="size-3" />
                                                                    Lihat bukti
                                                                </a>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    {hasRowActions && (
                                                        <TableCell className="pr-4 sm:pr-6">
                                                            <EditDeleteButtons
                                                                onEdit={() =>
                                                                    openEdit(
                                                                        attendance,
                                                                    )
                                                                }
                                                                onDelete={() =>
                                                                    setDeleteTarget(
                                                                        attendance,
                                                                    )
                                                                }
                                                                canEdit={
                                                                    canEdit
                                                                }
                                                                canDelete={
                                                                    canDelete
                                                                }
                                                            />
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            ),
                                        )}
                                        <TableFillerRows
                                            count={emptyRowCount}
                                            colSpan={hasRowActions ? 9 : 8}
                                            rowHeight={rowHeight}
                                        />
                                    </>
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    <Pagination
                        paginator={paginator}
                        only={['attendances', 'filters', 'stats']}
                    />
                </CardContent>
            </Card>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {editing ? 'Ubah Absensi' : 'Catat Absensi'}
                        </DialogTitle>
                        <DialogDescription>
                            Isi data kehadiran karyawan.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="employee_id">Karyawan</Label>
                            <SearchableSelect
                                id="employee_id"
                                value={form.data.employee_id}
                                onChange={(value) =>
                                    form.setData('employee_id', value)
                                }
                                options={employeeOptions}
                                placeholder="Pilih karyawan"
                                searchPlaceholder="Cari nama atau NIK karyawan..."
                                emptyMessage="Karyawan tidak ditemukan."
                                fallbackLabel={
                                    editing?.employee
                                        ? `${editing.employee.name} (${editing.employee.employee_number})`
                                        : undefined
                                }
                            />
                            <InputError message={form.errors.employee_id} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="work_date">Tanggal</Label>
                                <DateInput
                                    id="work_date"
                                    value={form.data.work_date}
                                    onChange={(value) =>
                                        form.setData('work_date', value)
                                    }
                                    required
                                />
                                <InputError message={form.errors.work_date} />
                            </div>
                            {!editing && (
                                <div className="grid gap-2">
                                    <Label htmlFor="end_date">
                                        Sampai tanggal (opsional)
                                    </Label>
                                    <DateInput
                                        id="end_date"
                                        value={form.data.end_date}
                                        onChange={(value) =>
                                            form.setData('end_date', value)
                                        }
                                        placeholder="Kosong = 1 hari"
                                    />
                                    <InputError
                                        message={form.errors.end_date}
                                    />
                                </div>
                            )}
                            <div
                                className={
                                    editing
                                        ? 'grid gap-2'
                                        : 'grid gap-2 sm:col-span-2'
                                }
                            >
                                <Label htmlFor="status">Status</Label>
                                <Select
                                    value={form.data.status}
                                    onValueChange={(value) => {
                                        if (value === 'auto') {
                                            form.setData('status', value);
                                        } else {
                                            form.setData({
                                                ...form.data,
                                                status: value,
                                                check_in: '',
                                                check_out: '',
                                            });
                                        }
                                    }}
                                >
                                    <SelectTrigger
                                        id="status"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="auto">
                                            Otomatis (dari jam masuk)
                                        </SelectItem>
                                        {manualStatuses.map((option) => (
                                            <SelectItem
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.status} />
                            </div>
                            {isAutoStatus ? (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="check_in">
                                            Jam masuk
                                        </Label>
                                        <TimeInput
                                            id="check_in"
                                            value={form.data.check_in}
                                            onChange={(value) =>
                                                form.setData('check_in', value)
                                            }
                                            placeholder={toTimeInput(
                                                rules.start_time,
                                            )}
                                        />
                                        <InputError
                                            message={form.errors.check_in}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="check_out">
                                            Jam keluar
                                        </Label>
                                        <TimeInput
                                            id="check_out"
                                            value={form.data.check_out}
                                            onChange={(value) =>
                                                form.setData('check_out', value)
                                            }
                                            placeholder={toTimeInput(
                                                rules.end_time,
                                            )}
                                        />
                                        <InputError
                                            message={form.errors.check_out}
                                        />
                                    </div>
                                </>
                            ) : (
                                <p className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
                                    Untuk status WFH, Izin, Sakit, Alpha, atau
                                    Libur, jam masuk dan jam keluar tidak
                                    diperlukan.
                                </p>
                            )}
                        </div>

                        {preview && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
                                <span className="text-muted-foreground">
                                    Aturan global: masuk ≤{' '}
                                    {addSecondsToTime(
                                        rules.start_time,
                                        rules.late_grace_seconds,
                                    )}
                                    , pulang ≥ {toTimeInput(rules.end_time)},
                                    otomatis Alpha ≥{' '}
                                    {toTimeInput(rules.auto_alpha_time)}
                                </span>
                                {form.data.check_in && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <StatusBadge
                                            kind="attendance"
                                            value={preview.status}
                                        />
                                        {preview.earlyLeavingSeconds > 0 && (
                                            <Badge
                                                variant="outline"
                                                className="border-transparent bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                                            >
                                                Pulang Cepat
                                            </Badge>
                                        )}
                                        {preview.overtimeSeconds > 0 && (
                                            <Badge
                                                variant="outline"
                                                className="border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                            >
                                                Lembur{' '}
                                                {formatDurationCompact(
                                                    preview.overtimeSeconds,
                                                )}
                                            </Badge>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="notes">Catatan</Label>
                            <Textarea
                                id="notes"
                                value={form.data.notes}
                                onChange={(event) =>
                                    form.setData('notes', event.target.value)
                                }
                                rows={3}
                            />
                            <InputError message={form.errors.notes} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="attachment">
                                Foto Surat Sakit / Data Pendukung (opsional)
                            </Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    ref={fileInputRef}
                                    id="attachment"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/*,application/pdf"
                                    onChange={(event) =>
                                        form.setData(
                                            'attachment',
                                            event.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="cursor-pointer"
                                />
                                {form.data.attachment && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        title="Hapus file dipilih"
                                        aria-label="Hapus file dipilih"
                                        onClick={() => {
                                            form.setData('attachment', null);
                                            if (fileInputRef.current) {
                                                fileInputRef.current.value = '';
                                            }
                                        }}
                                    >
                                        <X className="size-4" />
                                    </Button>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Format JPG, PNG, WEBP, atau PDF (maks. 4 MB).
                            </p>
                            {attachmentPreviewUrl ? (
                                <img
                                    src={attachmentPreviewUrl}
                                    alt="Preview lampiran"
                                    className="mt-1 max-h-40 rounded-lg border object-contain"
                                />
                            ) : form.data.attachment ? (
                                <p className="text-xs text-muted-foreground">
                                    File dipilih: {form.data.attachment.name}
                                </p>
                            ) : (
                                editing?.attachment_url && (
                                    <div className="space-y-1.5 pt-1">
                                        {isImagePath(editing.attachment_url) ? (
                                            <a
                                                href={editing.attachment_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-block"
                                            >
                                                <img
                                                    src={editing.attachment_url}
                                                    alt="Lampiran saat ini"
                                                    className="max-h-40 rounded-lg border object-contain"
                                                />
                                            </a>
                                        ) : null}
                                        <a
                                            href={editing.attachment_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                        >
                                            <Paperclip className="size-3.5" />
                                            Lihat lampiran saat ini
                                        </a>
                                    </div>
                                )
                            )}
                            <InputError message={form.errors.attachment} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                                disabled={form.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <BulkAttendanceDialog
                open={bulkDialogOpen}
                onOpenChange={setBulkDialogOpen}
                defaultDate={filters.date ?? todayInput()}
                statuses={statuses}
                rules={rules}
                employees={employees}
                branches={branches}
                departments={departments}
            />

            <ConfirmDeleteDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
                title="Hapus absensi?"
                description={`Absensi "${deleteTarget?.employee?.name ?? ''}" pada ${formatDate(deleteTarget?.work_date)} akan dihapus permanen.`}
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

export default function AttendancesIndex({ isAdmin, ...props }: Props) {
    return (
        <>
            <Head title="Absensi Harian" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 pb-20 sm:p-4 sm:pb-20 md:pb-4">
                {isAdmin ? (
                    <AttendanceAdmin {...props} />
                ) : (
                    <EmptyState
                        title="Halaman absensi khusus HRD"
                        description="Pencatatan absen mandiri untuk karyawan akan tersedia pada pembaruan berikutnya."
                    />
                )}
            </div>
        </>
    );
}

AttendancesIndex.layout = (props: Props) => {
    if (!props.isAdmin) {
        return {
            pageTitle: 'Absensi',
            pageDescription: 'Riwayat kehadiran Anda.',
        };
    }

    const applyFilters = (next: Record<string, string>) => {
        applyAjaxFilters(attendances().url, props.filters, next, [
            'attendances',
            'filters',
            'stats',
        ]);
    };

    return {
        pageTitle: 'Absensi Harian',
        pageDescription: 'Catat dan kelola kehadiran harian karyawan.',
        headerActions: (
            <>
                <Can permission="attendances.daily.create">
                    <PageCreateButton label="Catat Absensi" />
                </Can>
                <Can permission="attendances.daily.bulk">
                    <PageSecondaryButton
                        label="Input Massal Absensi"
                        icon={<Users />}
                    />
                </Can>
                <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-border md:block"
                />
                <FilterPopover
                    label="Filter Absensi"
                    fields={[
                        {
                            key: 'status',
                            label: 'Status',
                            value: props.filters.status,
                            options: props.statuses,
                            allLabel: 'Semua status',
                        },
                        {
                            key: 'department_id',
                            label: 'Departemen',
                            value: props.filters.department_id,
                            options: props.departments.map((department) => ({
                                value: String(department.id),
                                label: department.name,
                            })),
                            allLabel: 'Semua departemen',
                        },
                    ]}
                    onApply={applyFilters}
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={(search) => applyFilters({ search })}
                    placeholder="Cari nama atau NIK..."
                    label="Cari absensi"
                />
            </>
        ),
    };
};
