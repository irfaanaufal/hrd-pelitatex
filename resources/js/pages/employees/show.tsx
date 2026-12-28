import { Head, usePage } from '@inertiajs/react';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { AttachmentPreviewDialog } from '@/components/hrd/attachment-preview-dialog';
import type { PreviewAttachment } from '@/components/hrd/attachment-preview-dialog';
import { EmployeeAvatar } from '@/components/hrd/employee-avatar';
import { TableEmptyRow, TableFillerRows } from '@/components/hrd/empty-state';
import { StatusBadge } from '@/components/hrd/status-badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { formatDate, formatRupiah, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Attendance, Employee, EmployeeDetailSummary } from '@/types/hrd';

const HISTORY_SLOT_COUNT = 6;

const genderLabels: Record<string, string> = {
    male: 'Laki-Laki',
    female: 'Perempuan',
};

const maritalStatusLabels: Record<string, string> = {
    single: 'Belum Menikah',
    married: 'Menikah',
};

const employmentTypeLabels: Record<string, string> = {
    permanent: 'Karyawan Tetap',
    probation: 'Probation',
    crew: 'Crew',
};

function formatTenure(joinDate: string): string {
    const start = new Date(`${joinDate.slice(0, 10)}T00:00:00`);

    if (Number.isNaN(start.getTime())) {
        return '-';
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (start > today) {
        return 'Belum mulai';
    }

    let months =
        (today.getFullYear() - start.getFullYear()) * 12 +
        (today.getMonth() - start.getMonth());

    if (today.getDate() < start.getDate()) {
        months -= 1;
    }

    if (months <= 0) {
        const days = Math.floor(
            (today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
        );

        return days === 0 ? 'Hari ini' : `${days} hari`;
    }

    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;

    if (years > 0 && remainingMonths > 0) {
        return `${years} thn ${remainingMonths} bln`;
    }

    return years > 0 ? `${years} tahun` : `${remainingMonths} bulan`;
}

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-start justify-between gap-3 py-2">
            <dt className="shrink-0 text-xs font-medium tracking-wide text-muted-foreground">
                {label}
            </dt>
            <dd className="min-w-0 text-right text-sm font-medium break-words">
                {value}
            </dd>
        </div>
    );
}

function SummaryMetric({
    label,
    value,
    hint,
}: {
    label: string;
    value: string;
    hint?: string;
}) {
    return (
        <div className="min-w-0 rounded-lg border bg-muted/40 px-3 py-2 text-left">
            <p className="truncate text-[11px] font-medium text-muted-foreground">
                {label}
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">
                {value}
            </p>
            {hint && (
                <p className="truncate text-[11px] text-muted-foreground">
                    {hint}
                </p>
            )}
        </div>
    );
}

function AttachmentEyeAction({
    item,
    onPreview,
    compact = true,
}: {
    item: Attendance;
    onPreview: (item: Attendance) => void;
    compact?: boolean;
}) {
    if (!item.attachment_url) {
        return compact ? (
            <span className="pr-2 text-muted-foreground">-</span>
        ) : null;
    }

    if (compact) {
        return (
            <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Lihat bukti pendukung"
                aria-label="Lihat bukti pendukung"
                onClick={() => onPreview(item)}
            >
                <Eye />
            </Button>
        );
    }

    return (
        <div className="mt-2 border-t pt-2">
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 w-full text-xs"
                onClick={() => onPreview(item)}
            >
                <Eye className="size-3.5" />
                Lihat bukti
            </Button>
        </div>
    );
}

export default function EmployeesShow({
    employee,
    summary,
    absenceHistory,
}: {
    employee: Employee;
    summary: EmployeeDetailSummary;
    absenceHistory: Attendance[];
}) {
    const { auth } = usePage().props;
    const isItLevelThree = auth.user?.level === 3;
    const [previewAttachment, setPreviewAttachment] =
        useState<PreviewAttachment | null>(null);
    const attendances = employee.attendances ?? [];
    const branchHours =
        employee.branch?.check_in_time && employee.branch?.check_out_time
            ? `${formatTime(employee.branch.check_in_time)} - ${formatTime(employee.branch.check_out_time)}`
            : '-';

    const openAttachmentPreview = (item: Attendance) => {
        if (!item.attachment_url) {
            return;
        }

        setPreviewAttachment({
            url: item.attachment_url,
            title: 'Bukti Pendukung Absensi',
            subtitle: `${employee.name} · ${formatDate(item.work_date)}`,
            status: item.status,
            notes: item.notes,
        });
    };

    const attendanceTable = useFullPageTableRowHeight({
        rowCount: attendances.length,
        perPage: HISTORY_SLOT_COUNT,
        minRowHeight: 42,
    });
    const absenceTable = useFullPageTableRowHeight({
        rowCount: absenceHistory.length,
        perPage: HISTORY_SLOT_COUNT,
        minRowHeight: 42,
    });

    return (
        <>
            <Head title={`Karyawan - ${employee.name}`} />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3">
                <div className="grid gap-3 xl:grid-cols-12 [&>div]:min-w-0">
                    <Card className="flex h-full min-w-0 flex-col gap-0 overflow-hidden py-0 xl:col-span-4">
                        <CardContent className="flex flex-1 flex-col items-center justify-between gap-4 py-4 text-center">
                            <div className="flex min-w-0 flex-col items-center gap-2.5">
                                <EmployeeAvatar
                                    name={employee.name}
                                    photoUrl={employee.photo_url}
                                    className="size-20 ring-4 ring-muted"
                                />
                                <div className="min-w-0">
                                    <h2 className="truncate text-lg font-semibold">
                                        {employee.name}
                                    </h2>
                                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                                        NIK {employee.employee_number}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-1.5">
                                    <StatusBadge
                                        kind="employee"
                                        value={employee.status}
                                    />
                                    <StatusBadge
                                        kind="employment"
                                        value={employee.employment_type}
                                    />
                                </div>
                            </div>

                            <div className="grid w-full grid-cols-2 gap-2">
                                <SummaryMetric
                                    label="Masa Kerja"
                                    value={formatTenure(employee.join_date)}
                                />
                                <SummaryMetric
                                    label="Hadir Bulan Ini"
                                    value={`${summary.present_this_month} hari`}
                                    hint={
                                        summary.late_this_month > 0
                                            ? `${summary.late_this_month} terlambat`
                                            : undefined
                                    }
                                />
                                <SummaryMetric
                                    label="Alpha Bulan Ini"
                                    value={`${summary.absent_this_month} hari`}
                                />
                                <SummaryMetric
                                    label="Izin & Sakit Bulan Ini"
                                    value={`${summary.leave_and_sick_this_month} hari`}
                                    hint={
                                        summary.leave_and_sick_this_month > 0
                                            ? `${summary.leave_this_month} izin · ${summary.sick_this_month} sakit`
                                            : undefined
                                    }
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="flex h-full min-w-0 flex-col gap-0 overflow-hidden py-0 xl:col-span-4">
                        <CardHeader className="pt-4 pb-1.5">
                            <CardTitle>Detail Personal</CardTitle>
                        </CardHeader>
                        <CardContent className="pb-4">
                            <dl className="divide-y">
                                <InfoRow
                                    label="Email"
                                    value={employee.email || '-'}
                                />
                                <InfoRow
                                    label="Telepon"
                                    value={employee.phone || '-'}
                                />
                                <InfoRow
                                    label="Jenis Kelamin"
                                    value={
                                        genderLabels[employee.gender ?? ''] ??
                                        '-'
                                    }
                                />
                                <InfoRow
                                    label="Status Pernikahan"
                                    value={
                                        maritalStatusLabels[
                                            employee.marital_status ?? ''
                                        ] ?? '-'
                                    }
                                />
                                <InfoRow
                                    label="Alamat"
                                    value={employee.address || '-'}
                                />
                            </dl>
                        </CardContent>
                    </Card>

                    <Card className="flex h-full min-w-0 flex-col gap-0 overflow-hidden py-0 xl:col-span-4">
                        <CardHeader className="pt-4 pb-1.5">
                            <CardTitle>Detail Perusahaan</CardTitle>
                        </CardHeader>
                        <CardContent className="pb-4">
                            <dl className="divide-y">
                                <InfoRow
                                    label="Toko"
                                    value={employee.branch?.name ?? '-'}
                                />
                                <InfoRow
                                    label="Jam Kerja"
                                    value={branchHours}
                                />
                                <InfoRow
                                    label="Divisi"
                                    value={employee.department?.name ?? '-'}
                                />
                                <InfoRow
                                    label="Jabatan"
                                    value={employee.position?.name ?? '-'}
                                />
                                <InfoRow
                                    label="Tipe Kepegawaian"
                                    value={
                                        employmentTypeLabels[
                                            employee.employment_type
                                        ] ?? '-'
                                    }
                                />
                                {isItLevelThree &&
                                    employee.employment_type === 'crew' && (
                                        <InfoRow
                                            label="Upah Harian"
                                            value={`${formatRupiah(employee.basic_salary)} / hari`}
                                        />
                                    )}
                                <InfoRow
                                    label="Tanggal Bergabung"
                                    value={formatDate(employee.join_date)}
                                />
                                <InfoRow
                                    label="Akun Login"
                                    value={
                                        employee.user?.email ??
                                        'Belum terhubung'
                                    }
                                />
                            </dl>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid flex-1 gap-3 xl:grid-cols-2 [&>div]:min-w-0">
                    <Card className="flex h-full min-w-0 flex-col gap-0 overflow-hidden py-0">
                        <CardHeader className="gap-1 pt-4 pb-3">
                            <CardTitle>Riwayat Absensi Terakhir</CardTitle>
                            <CardDescription>
                                6 catatan absensi terbaru (tanpa hari libur).
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex min-h-0 flex-1 flex-col justify-between px-0 pb-2 md:pb-0">
                            <div className="space-y-2 px-4 pb-2 md:hidden">
                                {attendances.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                        Belum ada riwayat absensi.
                                    </p>
                                ) : (
                                    attendances.map((attendance, idx) => (
                                        <div
                                            key={attendance.id}
                                            className="rounded-lg border p-3 text-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-medium tabular-nums">
                                                    {idx + 1}.{' '}
                                                    {formatDate(
                                                        attendance.work_date,
                                                    )}
                                                </span>
                                                <StatusBadge
                                                    kind="attendance"
                                                    value={attendance.status}
                                                />
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 rounded-md bg-muted/40 p-2">
                                                <div>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Masuk
                                                    </p>
                                                    <p className="font-medium tabular-nums">
                                                        {formatTime(
                                                            attendance.check_in,
                                                        )}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Keluar
                                                    </p>
                                                    <p className="font-medium tabular-nums">
                                                        {formatTime(
                                                            attendance.check_out,
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                            {attendance.notes && (
                                                <p className="mt-2 text-muted-foreground">
                                                    {attendance.notes}
                                                </p>
                                            )}
                                            <AttachmentEyeAction
                                                item={attendance}
                                                onPreview={
                                                    openAttachmentPreview
                                                }
                                                compact={false}
                                            />
                                        </div>
                                    ))
                                )}
                            </div>

                            <div
                                ref={attendanceTable.tableWrapperRef}
                                className={cn(
                                    'hidden w-full md:block',
                                    attendanceTable.hasFullPage &&
                                        'md:flex md:min-h-0 md:flex-1 md:flex-col [&_[data-slot=table-container]]:min-h-0 [&_[data-slot=table-container]]:flex-1',
                                )}
                            >
                                <Table className="table-fixed">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-10 pl-3 text-center sm:w-12 sm:pl-6">
                                                No
                                            </TableHead>
                                            <TableHead className="w-[90px] sm:w-[104px]">
                                                Tanggal
                                            </TableHead>
                                            <TableHead className="w-[52px] sm:w-[62px]">
                                                Masuk
                                            </TableHead>
                                            <TableHead className="w-[52px] sm:w-[62px]">
                                                Keluar
                                            </TableHead>
                                            <TableHead className="w-[82px] sm:w-[90px]">
                                                Status
                                            </TableHead>
                                            <TableHead className="hidden sm:table-cell">
                                                Catatan
                                            </TableHead>
                                            <TableHead className="w-14 pr-4 text-right sm:w-16 sm:pr-6">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {attendances.length === 0 ? (
                                            <TableEmptyRow
                                                colSpan={7}
                                                message="Belum ada riwayat absensi."
                                            />
                                        ) : (
                                            <>
                                                {attendances.map(
                                                    (attendance, idx) => (
                                                        <TableRow
                                                            key={attendance.id}
                                                            style={
                                                                attendanceTable.hasFullPage &&
                                                                attendanceTable.rowHeight !==
                                                                    null
                                                                    ? {
                                                                          height: `${attendanceTable.rowHeight}px`,
                                                                      }
                                                                    : undefined
                                                            }
                                                            className={cn(
                                                                attendanceTable.hasFullPage
                                                                    ? '[&>td]:py-1'
                                                                    : '[&>td]:py-2',
                                                            )}
                                                        >
                                                            <TableCell className="pl-3 text-center text-muted-foreground tabular-nums sm:pl-6">
                                                                {idx + 1}
                                                            </TableCell>
                                                            <TableCell className="whitespace-nowrap">
                                                                {formatDate(
                                                                    attendance.work_date,
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="whitespace-nowrap">
                                                                {formatTime(
                                                                    attendance.check_in,
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="whitespace-nowrap">
                                                                {formatTime(
                                                                    attendance.check_out,
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <StatusBadge
                                                                    kind="attendance"
                                                                    value={
                                                                        attendance.status
                                                                    }
                                                                />
                                                            </TableCell>
                                                            <TableCell className="hidden sm:table-cell">
                                                                <span
                                                                    className="block truncate"
                                                                    title={
                                                                        attendance.notes ??
                                                                        undefined
                                                                    }
                                                                >
                                                                    {attendance.notes ||
                                                                        '-'}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="pr-4 text-right sm:pr-6">
                                                                <AttachmentEyeAction
                                                                    item={
                                                                        attendance
                                                                    }
                                                                    onPreview={
                                                                        openAttachmentPreview
                                                                    }
                                                                />
                                                            </TableCell>
                                                        </TableRow>
                                                    ),
                                                )}
                                                <TableFillerRows
                                                    count={
                                                        attendanceTable.emptyRowCount
                                                    }
                                                    colSpan={7}
                                                    rowHeight={
                                                        attendanceTable.rowHeight
                                                    }
                                                />
                                            </>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="flex h-full min-w-0 flex-col gap-0 overflow-hidden py-0">
                        <CardHeader className="gap-1 pt-4 pb-3">
                            <CardTitle>Riwayat Ketidakhadiran</CardTitle>
                            <CardDescription>
                                6 catatan izin, sakit, atau alpha terbaru.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex min-h-0 flex-1 flex-col justify-between px-0 pb-2 md:pb-0">
                            <div className="space-y-2 px-4 pb-2 md:hidden">
                                {absenceHistory.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                        Belum ada riwayat ketidakhadiran.
                                    </p>
                                ) : (
                                    absenceHistory.map((item, idx) => (
                                        <div
                                            key={item.id}
                                            className="rounded-lg border p-3 text-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-medium tabular-nums">
                                                    {idx + 1}.{' '}
                                                    {formatDate(item.work_date)}
                                                </span>
                                                <StatusBadge
                                                    kind="attendance"
                                                    value={item.status}
                                                />
                                            </div>
                                            <p className="mt-2 text-muted-foreground">
                                                {item.notes ||
                                                    'Tidak ada catatan.'}
                                            </p>
                                            <AttachmentEyeAction
                                                item={item}
                                                onPreview={
                                                    openAttachmentPreview
                                                }
                                                compact={false}
                                            />
                                        </div>
                                    ))
                                )}
                            </div>

                            <div
                                ref={absenceTable.tableWrapperRef}
                                className={cn(
                                    'hidden w-full md:block',
                                    absenceTable.hasFullPage &&
                                        'md:flex md:min-h-0 md:flex-1 md:flex-col [&_[data-slot=table-container]]:min-h-0 [&_[data-slot=table-container]]:flex-1',
                                )}
                            >
                                <Table className="table-fixed">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-10 pl-3 text-center sm:w-12 sm:pl-6">
                                                No
                                            </TableHead>
                                            <TableHead className="w-[96px] sm:w-[120px]">
                                                Tanggal
                                            </TableHead>
                                            <TableHead className="w-[84px] sm:w-[96px]">
                                                Status
                                            </TableHead>
                                            <TableHead className="hidden sm:table-cell">
                                                Catatan
                                            </TableHead>
                                            <TableHead className="w-14 pr-4 text-right sm:w-16 sm:pr-6">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {absenceHistory.length === 0 ? (
                                            <TableEmptyRow
                                                colSpan={5}
                                                message="Belum ada riwayat ketidakhadiran."
                                            />
                                        ) : (
                                            <>
                                                {absenceHistory.map(
                                                    (item, idx) => (
                                                        <TableRow
                                                            key={item.id}
                                                            style={
                                                                absenceTable.hasFullPage &&
                                                                absenceTable.rowHeight !==
                                                                    null
                                                                    ? {
                                                                          height: `${absenceTable.rowHeight}px`,
                                                                      }
                                                                    : undefined
                                                            }
                                                            className={cn(
                                                                absenceTable.hasFullPage
                                                                    ? '[&>td]:py-1'
                                                                    : '[&>td]:py-2',
                                                            )}
                                                        >
                                                            <TableCell className="pl-3 text-center text-muted-foreground tabular-nums sm:pl-6">
                                                                {idx + 1}
                                                            </TableCell>
                                                            <TableCell className="whitespace-nowrap">
                                                                {formatDate(
                                                                    item.work_date,
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <StatusBadge
                                                                    kind="attendance"
                                                                    value={
                                                                        item.status
                                                                    }
                                                                />
                                                            </TableCell>
                                                            <TableCell className="hidden sm:table-cell">
                                                                <span
                                                                    className="block truncate"
                                                                    title={
                                                                        item.notes ||
                                                                        undefined
                                                                    }
                                                                >
                                                                    {item.notes ||
                                                                        '-'}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="pr-4 text-right sm:pr-6">
                                                                <AttachmentEyeAction
                                                                    item={item}
                                                                    onPreview={
                                                                        openAttachmentPreview
                                                                    }
                                                                />
                                                            </TableCell>
                                                        </TableRow>
                                                    ),
                                                )}
                                                <TableFillerRows
                                                    count={
                                                        absenceTable.emptyRowCount
                                                    }
                                                    colSpan={5}
                                                    rowHeight={
                                                        absenceTable.rowHeight
                                                    }
                                                />
                                            </>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            <AttachmentPreviewDialog
                attachment={previewAttachment}
                onOpenChange={(open) => {
                    if (!open) {
                        setPreviewAttachment(null);
                    }
                }}
            />
        </>
    );
}

EmployeesShow.layout = (props: { employee: Employee }) => ({
    pageTitle: props.employee.name,
    pageDescription: `NIK ${props.employee.employee_number}`,
});
