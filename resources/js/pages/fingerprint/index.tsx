import { Head, router, useForm } from '@inertiajs/react';
import {
    Activity,
    Cpu,
    Pencil,
    RefreshCw,
    RotateCcw,
    Send,
    Settings2,
    Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDeleteDialog } from '@/components/hrd/confirm-delete-dialog';
import { TableEmptyRow } from '@/components/hrd/empty-state';
import {
    PageCreateButton,
    useRegisterPageCreate,
} from '@/components/hrd/page-actions';
import { StatCard } from '@/components/hrd/stat-card';
import { TimeInput } from '@/components/hrd/time-input';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Can, usePermissions } from '@/hooks/use-permissions';
import { addSecondsToTime, formatDateTime, toTimeInput } from '@/lib/format';
import { update as updateRules } from '@/routes/attendances/rules';
import { syncEmployees } from '@/routes/fingerprint';
import { retry as retryCommand } from '@/routes/fingerprint/commands';
import {
    destroy as destroyDevice,
    store as storeDevice,
    update as updateDevice,
} from '@/routes/fingerprint/devices';
import type {
    AttendanceRules,
    BranchOption,
    ZkAdmsCommand,
    ZkAttendanceLog,
    ZkDevice,
} from '@/types/hrd';

type DeviceFormData = {
    device_sn: string;
    device_name: string;
    branch_id: string;
    ip_address: string;
    is_active: boolean;
};

type Props = {
    devices: ZkDevice[];
    branches: BranchOption[];
    commands: ZkAdmsCommand[];
    logs: ZkAttendanceLog[];
    rules: AttendanceRules;
    stats: {
        devices_total: number;
        devices_active: number;
        commands_pending: number;
        logs_today: number;
    };
    admsEndpoints: {
        cdata: string;
        getrequest: string;
        devicecmd: string;
    };
};

const commandStatusClass: Record<string, string> = {
    pending:
        'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    sent: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
    acked: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    failed: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
};

const commandStatusLabel: Record<string, string> = {
    pending: 'Menunggu',
    sent: 'Terkirim',
    acked: 'Diterima',
    failed: 'Gagal',
};

function punchStateLabel(state: string | null): string {
    if (state === '0') {
        return 'Masuk';
    }

    if (state === '1') {
        return 'Keluar';
    }

    return state || '-';
}

function DeviceActionButtons({
    syncing,
    onSync,
    onEdit,
    onDelete,
    compact = true,
}: {
    syncing: boolean;
    onSync: () => void;
    onEdit: () => void;
    onDelete: () => void;
    compact?: boolean;
}) {
    if (compact) {
        return (
            <div className="flex justify-end gap-1">
                <Button
                    variant="ghost"
                    size="icon"
                    title="Kirim semua karyawan ke mesin ini"
                    disabled={syncing}
                    onClick={onSync}
                >
                    <Send />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    title="Ubah"
                    onClick={onEdit}
                >
                    <Pencil />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    title="Hapus"
                    onClick={onDelete}
                >
                    <Trash2 className="text-destructive" />
                </Button>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-1.5">
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 flex-1 text-xs"
                disabled={syncing}
                onClick={onSync}
            >
                <Send className="size-3.5" />
                Sinkron
            </Button>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 flex-1 text-xs"
                onClick={onEdit}
            >
                <Pencil className="size-3.5" />
                Ubah
            </Button>
            <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8 shrink-0 text-destructive hover:text-destructive"
                title="Hapus"
                aria-label="Hapus"
                onClick={onDelete}
            >
                <Trash2 className="size-3.5" />
            </Button>
        </div>
    );
}

type RulesFormData = {
    start_time: string;
    end_time: string;
    late_grace_seconds: string;
    overtime_start_time: string;
    overtime_min_minutes: string;
    auto_alpha_time: string;
};

export default function FingerprintIndex({
    devices,
    branches,
    commands,
    logs,
    rules,
    stats,
    admsEndpoints,
}: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [rulesOpen, setRulesOpen] = useState(false);
    const [editing, setEditing] = useState<ZkDevice | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ZkDevice | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const { can } = usePermissions();
    const canManage = can('fingerprint.manage');

    const form = useForm<DeviceFormData>({
        device_sn: '',
        device_name: '',
        branch_id: '',
        ip_address: '',
        is_active: true,
    });

    const rulesForm = useForm<RulesFormData>({
        start_time: toTimeInput(rules.start_time),
        end_time: toTimeInput(rules.end_time),
        late_grace_seconds: String(rules.late_grace_seconds),
        overtime_start_time: toTimeInput(rules.overtime_start_time),
        overtime_min_minutes: String(rules.overtime_min_minutes),
        auto_alpha_time: toTimeInput(rules.auto_alpha_time),
    });

    const openRulesRef = useRef<() => void>(() => {});
    openRulesRef.current = () => {
        rulesForm.setData({
            start_time: toTimeInput(rules.start_time),
            end_time: toTimeInput(rules.end_time),
            late_grace_seconds: String(rules.late_grace_seconds),
            overtime_start_time: toTimeInput(rules.overtime_start_time),
            overtime_min_minutes: String(rules.overtime_min_minutes),
            auto_alpha_time: toTimeInput(rules.auto_alpha_time),
        });
        rulesForm.clearErrors();
        setRulesOpen(true);
    };

    useEffect(() => {
        const handleOpenRules = () => openRulesRef.current();

        window.addEventListener('fingerprint:open-rules', handleOpenRules);

        return () => {
            window.removeEventListener(
                'fingerprint:open-rules',
                handleOpenRules,
            );
        };
    }, []);

    const submitRules = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        rulesForm.put(updateRules().url, {
            preserveScroll: true,
            onSuccess: () => setRulesOpen(false),
        });
    };

    const openCreate = () => {
        setEditing(null);
        form.reset();
        form.clearErrors();
        form.setData('is_active', true);
        setDialogOpen(true);
    };

    useRegisterPageCreate(openCreate);

    const openEdit = (device: ZkDevice) => {
        setEditing(device);
        form.setData({
            device_sn: device.device_sn,
            device_name: device.device_name ?? '',
            branch_id: device.branch_id ? String(device.branch_id) : '',
            ip_address: device.ip_address ?? '',
            is_active: device.is_active,
        });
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
            form.put(updateDevice({ zkDevice: editing.id }).url, options);
        } else {
            form.post(storeDevice().url, options);
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        router.delete(destroyDevice({ zkDevice: deleteTarget.id }).url, {
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const handleSyncEmployees = (deviceSn?: string) => {
        router.post(
            syncEmployees().url,
            deviceSn ? { device_sn: deviceSn } : {},
            {
                preserveScroll: true,
                onStart: () => setSyncing(true),
                onFinish: () => setSyncing(false),
            },
        );
    };

    return (
        <>
            <Head title="Mesin Fingerprint ZKTeco" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-4 overflow-x-clip p-3 pb-20 sm:p-4 sm:pb-20 md:pb-4">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                    <StatCard
                        title="Total Mesin"
                        value={stats.devices_total}
                        icon={Cpu}
                    />
                    <StatCard
                        title="Mesin Aktif"
                        value={stats.devices_active}
                        icon={Activity}
                        tone="success"
                    />
                    <StatCard
                        title="Antrian Perintah"
                        value={stats.commands_pending}
                        icon={Send}
                        tone="warning"
                    />
                    <StatCard
                        title="Log Hari Ini"
                        value={stats.logs_today}
                        icon={RefreshCw}
                        tone="info"
                    />
                </div>

                <Card className="gap-0 py-0">
                    <CardHeader className="flex flex-col gap-2 pt-4 pb-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle>Daftar Mesin ZKTeco SF300</CardTitle>
                            <CardDescription>
                                Arahkan ADMS Push mesin ke endpoint{' '}
                                <span className="font-mono break-all text-foreground">
                                    {admsEndpoints.cdata}
                                </span>
                                .
                            </CardDescription>
                        </div>
                        {canManage && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="w-full sm:w-auto"
                                disabled={syncing}
                                onClick={() => handleSyncEmployees()}
                            >
                                <Send className="size-4" />
                                Sinkronkan Semua Karyawan
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent className="px-0">
                        <div className="space-y-2.5 px-4 pb-4 md:hidden">
                            {devices.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    Belum ada mesin fingerprint terdaftar. Mesin
                                    akan terdeteksi otomatis saat melakukan push
                                    ADMS atau tambah manual.
                                </p>
                            ) : (
                                devices.map((device, index) => (
                                    <div
                                        key={device.id}
                                        className="rounded-lg border p-3"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate font-medium">
                                                    {index + 1}.{' '}
                                                    {device.device_name || '-'}
                                                </p>
                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                    {device.device_sn}
                                                </p>
                                            </div>
                                            <Badge
                                                variant="outline"
                                                className={
                                                    device.is_active
                                                        ? 'shrink-0 border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                                        : 'shrink-0 border-transparent bg-neutral-100 text-neutral-600 dark:bg-neutral-500/15 dark:text-neutral-400'
                                                }
                                            >
                                                {device.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </Badge>
                                        </div>

                                        <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-muted/40 p-2.5 text-xs">
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Toko
                                                </p>
                                                <p className="truncate font-medium">
                                                    {device.branch?.name ??
                                                        'Semua Toko'}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    IP Address
                                                </p>
                                                <p className="truncate font-mono font-medium">
                                                    {device.ip_address || '-'}
                                                </p>
                                            </div>
                                            <div className="col-span-2 min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Terakhir Online
                                                </p>
                                                <p className="truncate font-medium tabular-nums">
                                                    {formatDateTime(
                                                        device.last_seen_at,
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        {canManage && (
                                            <div className="mt-2.5 border-t pt-2.5">
                                                <DeviceActionButtons
                                                    syncing={syncing}
                                                    onSync={() =>
                                                        handleSyncEmployees(
                                                            device.device_sn,
                                                        )
                                                    }
                                                    onEdit={() =>
                                                        openEdit(device)
                                                    }
                                                    onDelete={() =>
                                                        setDeleteTarget(device)
                                                    }
                                                    compact={false}
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-16 pl-6 text-center">
                                            No
                                        </TableHead>
                                        <TableHead>Serial Number</TableHead>
                                        <TableHead>Nama Mesin</TableHead>
                                        <TableHead>Toko</TableHead>
                                        <TableHead>IP Address</TableHead>
                                        <TableHead>Terakhir Online</TableHead>
                                        <TableHead>Status</TableHead>
                                        {canManage && (
                                            <TableHead className="pr-6 text-right">
                                                Aksi
                                            </TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {devices.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={canManage ? 8 : 7}
                                            message="Belum ada mesin fingerprint terdaftar. Mesin akan terdeteksi otomatis saat melakukan push ADMS atau tambah manual."
                                        />
                                    ) : (
                                        devices.map((device, index) => (
                                            <TableRow key={device.id}>
                                                <TableCell className="pl-6 text-center text-muted-foreground tabular-nums">
                                                    {index + 1}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs">
                                                    {device.device_sn}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {device.device_name || '-'}
                                                </TableCell>
                                                <TableCell>
                                                    {device.branch?.name ??
                                                        'Semua Toko'}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs text-muted-foreground">
                                                    {device.ip_address || '-'}
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">
                                                    {formatDateTime(
                                                        device.last_seen_at,
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            device.is_active
                                                                ? 'border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                                                : 'border-transparent bg-neutral-100 text-neutral-600 dark:bg-neutral-500/15 dark:text-neutral-400'
                                                        }
                                                    >
                                                        {device.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                </TableCell>
                                                {canManage && (
                                                    <TableCell className="pr-6">
                                                        <DeviceActionButtons
                                                            syncing={syncing}
                                                            onSync={() =>
                                                                handleSyncEmployees(
                                                                    device.device_sn,
                                                                )
                                                            }
                                                            onEdit={() =>
                                                                openEdit(device)
                                                            }
                                                            onDelete={() =>
                                                                setDeleteTarget(
                                                                    device,
                                                                )
                                                            }
                                                        />
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <div className="grid gap-4 xl:grid-cols-2 [&>div]:min-w-0">
                    <Card className="min-w-0 gap-0 overflow-hidden py-0">
                        <CardHeader className="pt-4 pb-3">
                            <CardTitle>Antrian Sinkronisasi User</CardTitle>
                            <CardDescription>
                                Perintah ADMS yang dikirim otomatis saat
                                tambah/ubah/nonaktif karyawan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="px-0 pb-2">
                            <div className="space-y-2 px-4 pb-2 md:hidden">
                                {commands.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                        Belum ada antrian perintah.
                                    </p>
                                ) : (
                                    commands.map((cmd, index) => (
                                        <div
                                            key={cmd.id}
                                            className="rounded-lg border p-3 text-xs"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">
                                                        {index + 1}.{' '}
                                                        {cmd.employee?.name ??
                                                            '-'}
                                                    </p>
                                                    <p className="truncate font-mono text-muted-foreground">
                                                        {cmd.employee
                                                            ?.employee_number ??
                                                            cmd.command}
                                                    </p>
                                                </div>
                                                <Badge
                                                    variant="outline"
                                                    className={`shrink-0 border-transparent ${commandStatusClass[cmd.status] ?? ''}`}
                                                >
                                                    {commandStatusLabel[
                                                        cmd.status
                                                    ] ?? cmd.status}
                                                </Badge>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
                                                <span className="truncate font-mono text-muted-foreground">
                                                    Mesin:{' '}
                                                    {cmd.device_sn ?? 'Semua'}
                                                </span>
                                                {canManage &&
                                                    cmd.status !==
                                                        'pending' && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-7 px-2 text-xs"
                                                            onClick={() =>
                                                                router.post(
                                                                    retryCommand(
                                                                        {
                                                                            zkAdmsCommand:
                                                                                cmd.id,
                                                                        },
                                                                    ).url,
                                                                    {},
                                                                    {
                                                                        preserveScroll: true,
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            <RotateCcw className="size-3" />
                                                            Ulangi
                                                        </Button>
                                                    )}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="hidden md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-14 pl-6 text-center">
                                                No
                                            </TableHead>
                                            <TableHead>Karyawan</TableHead>
                                            <TableHead>Mesin</TableHead>
                                            <TableHead>Status</TableHead>
                                            {canManage && (
                                                <TableHead className="pr-6 text-right">
                                                    Aksi
                                                </TableHead>
                                            )}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {commands.length === 0 ? (
                                            <TableEmptyRow
                                                colSpan={canManage ? 5 : 4}
                                                message="Belum ada antrian perintah."
                                            />
                                        ) : (
                                            commands.map((cmd, index) => (
                                                <TableRow key={cmd.id}>
                                                    <TableCell className="pl-6 text-center text-muted-foreground tabular-nums">
                                                        {index + 1}
                                                    </TableCell>
                                                    <TableCell className="whitespace-normal">
                                                        <p className="font-medium">
                                                            {cmd.employee
                                                                ?.name ?? '-'}
                                                        </p>
                                                        <p className="font-mono text-xs text-muted-foreground">
                                                            {cmd.employee
                                                                ?.employee_number ??
                                                                cmd.command}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="font-mono text-xs text-muted-foreground">
                                                        {cmd.device_sn ??
                                                            'Semua'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge
                                                            variant="outline"
                                                            className={`border-transparent ${commandStatusClass[cmd.status] ?? ''}`}
                                                        >
                                                            {commandStatusLabel[
                                                                cmd.status
                                                            ] ?? cmd.status}
                                                        </Badge>
                                                    </TableCell>
                                                    {canManage && (
                                                        <TableCell className="pr-6 text-right">
                                                            {cmd.status !==
                                                                'pending' && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    title="Antrikan ulang"
                                                                    onClick={() =>
                                                                        router.post(
                                                                            retryCommand(
                                                                                {
                                                                                    zkAdmsCommand:
                                                                                        cmd.id,
                                                                                },
                                                                            )
                                                                                .url,
                                                                            {},
                                                                            {
                                                                                preserveScroll: true,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    <RotateCcw className="size-4" />
                                                                </Button>
                                                            )}
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="min-w-0 gap-0 overflow-hidden py-0">
                        <CardHeader className="pt-4 pb-3">
                            <CardTitle>Log Scan Fingerprint Terbaru</CardTitle>
                            <CardDescription>
                                25 rekaman tap terbaru yang diterima dari mesin
                                ZKTeco.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="px-0 pb-2">
                            <div className="space-y-2 px-4 pb-2 md:hidden">
                                {logs.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                        Belum ada log scan fingerprint.
                                    </p>
                                ) : (
                                    logs.map((log, index) => (
                                        <div
                                            key={log.id}
                                            className="rounded-lg border p-3 text-xs"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">
                                                        {index + 1}.{' '}
                                                        {log.employee?.name ??
                                                            'Belum terpetakan'}
                                                    </p>
                                                    <p className="truncate font-mono text-muted-foreground">
                                                        PIN: {log.employee_code}
                                                    </p>
                                                </div>
                                                <Badge
                                                    variant="outline"
                                                    className="shrink-0"
                                                >
                                                    {punchStateLabel(
                                                        log.punch_state,
                                                    )}
                                                </Badge>
                                            </div>
                                            <div className="mt-2 grid grid-cols-2 gap-2 rounded-md bg-muted/40 p-2">
                                                <div className="min-w-0">
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Waktu Tap
                                                    </p>
                                                    <p className="truncate font-medium tabular-nums">
                                                        {formatDateTime(
                                                            log.punch_time,
                                                        )}
                                                    </p>
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[11px] text-muted-foreground">
                                                        Mesin
                                                    </p>
                                                    <p className="truncate font-mono font-medium">
                                                        {log.device_sn ?? '-'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="hidden md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-14 pl-6 text-center">
                                                No
                                            </TableHead>
                                            <TableHead>
                                                Karyawan / PIN
                                            </TableHead>
                                            <TableHead>Waktu Tap</TableHead>
                                            <TableHead>Tipe</TableHead>
                                            <TableHead className="pr-6">
                                                Mesin
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {logs.length === 0 ? (
                                            <TableEmptyRow
                                                colSpan={5}
                                                message="Belum ada log scan fingerprint."
                                            />
                                        ) : (
                                            logs.map((log, index) => (
                                                <TableRow key={log.id}>
                                                    <TableCell className="pl-6 text-center text-muted-foreground tabular-nums">
                                                        {index + 1}
                                                    </TableCell>
                                                    <TableCell className="whitespace-normal">
                                                        <p className="font-medium">
                                                            {log.employee
                                                                ?.name ??
                                                                'Belum terpetakan'}
                                                        </p>
                                                        <p className="font-mono text-xs text-muted-foreground">
                                                            {log.employee_code}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="whitespace-nowrap">
                                                        {formatDateTime(
                                                            log.punch_time,
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {punchStateLabel(
                                                            log.punch_state,
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="pr-6 font-mono text-xs text-muted-foreground">
                                                        {log.device_sn ?? '-'}
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {editing
                                ? 'Ubah Mesin Fingerprint'
                                : 'Tambah Mesin Fingerprint'}
                        </DialogTitle>
                        <DialogDescription>
                            Hubungkan serial number mesin ZKTeco SF300 ke toko
                            tertentu.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="device_sn">Serial Number</Label>
                            <Input
                                id="device_sn"
                                value={form.data.device_sn}
                                onChange={(event) =>
                                    form.setData(
                                        'device_sn',
                                        event.target.value,
                                    )
                                }
                                placeholder="Contoh: BCKD234560001"
                                required
                            />
                            <InputError message={form.errors.device_sn} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="device_name">Nama Mesin</Label>
                            <Input
                                id="device_name"
                                value={form.data.device_name}
                                onChange={(event) =>
                                    form.setData(
                                        'device_name',
                                        event.target.value,
                                    )
                                }
                                placeholder="Contoh: SF300 Pintu Utama"
                            />
                            <InputError message={form.errors.device_name} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="branch_id">Toko</Label>
                                <Select
                                    value={form.data.branch_id || 'all'}
                                    onValueChange={(value) =>
                                        form.setData(
                                            'branch_id',
                                            value === 'all' ? '' : value,
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="branch_id"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih toko" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Toko
                                        </SelectItem>
                                        {branches.map((branch) => (
                                            <SelectItem
                                                key={branch.id}
                                                value={String(branch.id)}
                                            >
                                                {branch.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.branch_id} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="ip_address">IP Address</Label>
                                <Input
                                    id="ip_address"
                                    value={form.data.ip_address}
                                    onChange={(event) =>
                                        form.setData(
                                            'ip_address',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="192.168.1.201"
                                />
                                <InputError message={form.errors.ip_address} />
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="is_active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="is_active"
                                className="cursor-pointer font-normal"
                            >
                                Mesin aktif menerima sinkronisasi
                            </Label>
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

            <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Atur Jam Kerja Global</DialogTitle>
                        <DialogDescription>
                            Perubahan aturan ini langsung berlaku untuk
                            pencatatan absensi baru dan mesin ZKTeco SF300.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submitRules} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="global_start_time">
                                    Jam Masuk
                                </Label>
                                <TimeInput
                                    id="global_start_time"
                                    value={rulesForm.data.start_time}
                                    onChange={(value) =>
                                        rulesForm.setData('start_time', value)
                                    }
                                    required
                                    placeholder="09:00"
                                />
                                <InputError
                                    message={rulesForm.errors.start_time}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="global_late_grace">
                                    Toleransi Terlambat (detik)
                                </Label>
                                <Input
                                    id="global_late_grace"
                                    type="number"
                                    min={0}
                                    max={3600}
                                    value={rulesForm.data.late_grace_seconds}
                                    onChange={(event) =>
                                        rulesForm.setData(
                                            'late_grace_seconds',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={
                                        rulesForm.errors.late_grace_seconds
                                    }
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="global_end_time">
                                    Jam Pulang
                                </Label>
                                <TimeInput
                                    id="global_end_time"
                                    value={rulesForm.data.end_time}
                                    onChange={(value) =>
                                        rulesForm.setData('end_time', value)
                                    }
                                    required
                                    placeholder="16:45"
                                />
                                <InputError
                                    message={rulesForm.errors.end_time}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="global_overtime_start">
                                    Mulai Hitung Lembur
                                </Label>
                                <TimeInput
                                    id="global_overtime_start"
                                    value={rulesForm.data.overtime_start_time}
                                    onChange={(value) =>
                                        rulesForm.setData(
                                            'overtime_start_time',
                                            value,
                                        )
                                    }
                                    required
                                    placeholder="17:00"
                                />
                                <InputError
                                    message={
                                        rulesForm.errors.overtime_start_time
                                    }
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="global_overtime_min">
                                    Minimal Lembur (menit)
                                </Label>
                                <Input
                                    id="global_overtime_min"
                                    type="number"
                                    min={0}
                                    max={480}
                                    value={rulesForm.data.overtime_min_minutes}
                                    onChange={(event) =>
                                        rulesForm.setData(
                                            'overtime_min_minutes',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={
                                        rulesForm.errors.overtime_min_minutes
                                    }
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="global_auto_alpha_time">
                                    Jam Batas Otomatis Alpha
                                </Label>
                                <TimeInput
                                    id="global_auto_alpha_time"
                                    value={rulesForm.data.auto_alpha_time}
                                    onChange={(value) =>
                                        rulesForm.setData(
                                            'auto_alpha_time',
                                            value,
                                        )
                                    }
                                    required
                                    placeholder="17:15"
                                />
                                <InputError
                                    message={rulesForm.errors.auto_alpha_time}
                                />
                            </div>
                        </div>

                        <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                            Batas tepat waktu: masuk ≤{' '}
                            <span className="font-medium text-foreground">
                                {addSecondsToTime(
                                    rulesForm.data.start_time,
                                    Number(
                                        rulesForm.data.late_grace_seconds || 0,
                                    ),
                                )}
                            </span>
                            , pulang minimal{' '}
                            <span className="font-medium text-foreground">
                                {rulesForm.data.end_time || '-'}
                            </span>
                            , lembur dihitung jika pulang ≥{' '}
                            <span className="font-medium text-foreground">
                                {addSecondsToTime(
                                    rulesForm.data.overtime_start_time,
                                    Number(
                                        rulesForm.data.overtime_min_minutes ||
                                            0,
                                    ) * 60,
                                ).slice(0, 5)}
                            </span>
                            , otomatis Alpha (Senin–Sabtu) jika belum absen ≥{' '}
                            <span className="font-medium text-foreground">
                                {rulesForm.data.auto_alpha_time || '17:15'}
                            </span>
                            .
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRulesOpen(false)}
                                disabled={rulesForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={rulesForm.processing}
                            >
                                Simpan Aturan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
                title="Hapus mesin fingerprint?"
                description={`Mesin "${deleteTarget?.device_sn ?? ''}" akan dihapus dari daftar.`}
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

FingerprintIndex.layout = {
    pageTitle: 'Mesin Fingerprint',
    pageDescription:
        'Kelola perangkat ZKTeco SF300, antrian user otomatis, dan log absensi.',
    headerActions: (
        <>
            <Can permission="fingerprint.manage">
                <PageCreateButton label="Tambah Mesin" />
            </Can>
            <Can permission="fingerprint.rules">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    title="Atur Jam Kerja Global"
                    aria-label="Atur Jam Kerja Global"
                    onClick={() =>
                        window.dispatchEvent(
                            new CustomEvent('fingerprint:open-rules'),
                        )
                    }
                >
                    <Settings2 />
                </Button>
            </Can>
        </>
    ),
};
