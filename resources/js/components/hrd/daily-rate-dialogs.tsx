import { router } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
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
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    BranchOption,
    DailyPayrollItemRow,
    DailyPayrollRateOption,
} from '@/types/hrd';

const QUICK_RATE_PRESETS = [75_000, 85_000, 100_000, 120_000, 150_000];

export function EditDailyRateDialog({
    target,
    periodParamKey,
    periodValue,
    periodNoun,
    isPaidPeriod,
    getUpdateUrl,
    onOpenChange,
}: {
    target: DailyPayrollItemRow | null;
    periodParamKey: string;
    periodValue: string;
    periodNoun: string;
    isPaidPeriod: boolean;
    getUpdateUrl: (employeeId: number) => string;
    onOpenChange: (open: boolean) => void;
}) {
    const [rate, setRate] = useState('');
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (target) {
            setRate(
                target.daily_rate > 0
                    ? String(Math.round(target.daily_rate))
                    : '',
            );
        }
    }, [target]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!target) {
            return;
        }

        const numericRate = Math.max(0, Number(rate || 0));

        router.patch(
            getUpdateUrl(target.employee_id),
            {
                daily_rate: numericRate,
                [periodParamKey]: periodValue,
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => onOpenChange(false),
            },
        );
    };

    return (
        <Dialog open={target !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Atur Upah Harian</DialogTitle>
                    <DialogDescription>
                        {target
                            ? `${target.employee_name} (${target.employee_number}) · ${target.branch_name ?? 'Tanpa Toko'}`
                            : ''}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="single-daily-rate">
                            Nominal Upah Harian (Rp)
                        </Label>
                        <Input
                            id="single-daily-rate"
                            type="number"
                            min={0}
                            step={1000}
                            inputMode="numeric"
                            placeholder="Contoh: 100000"
                            value={rate}
                            onChange={(event) => setRate(event.target.value)}
                            autoFocus
                            required
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {QUICK_RATE_PRESETS.map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setRate(String(preset))}
                                    className="rounded-md border bg-muted/50 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                >
                                    {formatRupiah(preset)}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Tarif tersimpan:{' '}
                            <span className="font-medium text-foreground">
                                {formatRupiah(Number(rate || 0))} / hari
                            </span>
                        </p>
                        {isPaidPeriod && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">
                                {periodNoun} ini sudah berstatus Dibayar,
                                perubahan akan berlaku untuk periode berikutnya.
                            </p>
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Menyimpan...' : 'Simpan Upah'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function BulkDailyRateDialog({
    open,
    onOpenChange,
    employees,
    branches,
    entityLabel,
    periodNoun,
    periodParamKey,
    periodValue,
    isPaidPeriod,
    bulkUpdateUrl,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employees: DailyPayrollRateOption[];
    branches: BranchOption[];
    entityLabel: string;
    periodNoun: string;
    periodParamKey: string;
    periodValue: string;
    isPaidPeriod: boolean;
    bulkUpdateUrl: string;
}) {
    const [tab, setTab] = useState<'uniform' | 'list'>('uniform');
    const [uniformTarget, setUniformTarget] = useState('all');
    const [uniformRate, setUniformRate] = useState('');
    const [search, setSearch] = useState('');
    const [ratesMap, setRatesMap] = useState<Record<number, string>>({});
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (!open) {
            return;
        }

        const initial: Record<number, string> = {};
        employees.forEach((emp) => {
            initial[emp.id] =
                emp.daily_rate > 0 ? String(Math.round(emp.daily_rate)) : '0';
        });
        setRatesMap(initial);
        setUniformRate('');
        setSearch('');
    }, [open, employees]);

    const uniformTargets = useMemo(() => {
        if (uniformTarget === 'all') {
            return employees;
        }

        if (uniformTarget === 'missing') {
            return employees.filter((emp) => emp.daily_rate <= 0);
        }

        return employees.filter(
            (emp) => String(emp.branch_id ?? '') === uniformTarget,
        );
    }, [employees, uniformTarget]);

    const filteredEmployees = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (!keyword) {
            return employees;
        }

        return employees.filter(
            (emp) =>
                emp.name.toLowerCase().includes(keyword) ||
                emp.employee_number.toLowerCase().includes(keyword) ||
                (emp.branch_name ?? '').toLowerCase().includes(keyword),
        );
    }, [employees, search]);

    const submitRates = (
        payload: { employee_id: number; daily_rate: number }[],
    ) => {
        if (payload.length === 0) {
            return;
        }

        router.post(
            bulkUpdateUrl,
            {
                [periodParamKey]: periodValue,
                rates: payload,
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => onOpenChange(false),
            },
        );
    };

    const handleUniformSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const numericRate = Math.max(0, Number(uniformRate || 0));

        submitRates(
            uniformTargets.map((emp) => ({
                employee_id: emp.id,
                daily_rate: numericRate,
            })),
        );
    };

    const handleListSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        submitRates(
            employees.map((emp) => ({
                employee_id: emp.id,
                daily_rate: Math.max(0, Number(ratesMap[emp.id] || 0)),
            })),
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Atur Upah Harian {entityLabel}</DialogTitle>
                    <DialogDescription>
                        Atur tarif upah harian secara seragam atau sesuaikan
                        masing-masing {entityLabel} sekaligus.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                    <button
                        type="button"
                        onClick={() => setTab('uniform')}
                        className={cn(
                            'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                            tab === 'uniform'
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        Terapkan Seragam
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('list')}
                        className={cn(
                            'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                            tab === 'list'
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        Daftar per {entityLabel} ({employees.length})
                    </button>
                </div>

                {isPaidPeriod && (
                    <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                        {periodNoun} aktif sudah berstatus Dibayar. Perubahan
                        tarif hanya akan disimpan ke profil karyawan untuk
                        periode berikutnya.
                    </p>
                )}

                {tab === 'uniform' ? (
                    <form onSubmit={handleUniformSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label>Target {entityLabel}</Label>
                            <Select
                                value={uniformTarget}
                                onValueChange={setUniformTarget}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua {entityLabel} ({employees.length})
                                    </SelectItem>
                                    <SelectItem value="missing">
                                        Hanya yang Belum Ada Upah / Rp 0 (
                                        {
                                            employees.filter(
                                                (emp) => emp.daily_rate <= 0,
                                            ).length
                                        }
                                        )
                                    </SelectItem>
                                    {branches.map((branch) => (
                                        <SelectItem
                                            key={branch.id}
                                            value={String(branch.id)}
                                        >
                                            Toko: {branch.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="uniform-daily-rate">
                                Upah Harian Baru (Rp)
                            </Label>
                            <Input
                                id="uniform-daily-rate"
                                type="number"
                                min={0}
                                step={1000}
                                inputMode="numeric"
                                placeholder="Contoh: 100000"
                                value={uniformRate}
                                onChange={(event) =>
                                    setUniformRate(event.target.value)
                                }
                                required
                            />
                            <div className="flex flex-wrap gap-1.5">
                                {QUICK_RATE_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() =>
                                            setUniformRate(String(preset))
                                        }
                                        className="rounded-md border bg-muted/50 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                    >
                                        {formatRupiah(preset)}
                                    </button>
                                ))}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Akan menerapkan{' '}
                                <span className="font-medium text-foreground">
                                    {formatRupiah(Number(uniformRate || 0))} /
                                    hari
                                </span>{' '}
                                ke{' '}
                                <span className="font-medium text-foreground">
                                    {uniformTargets.length} {entityLabel}
                                </span>
                                .
                            </p>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                                disabled={processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    processing || uniformTargets.length === 0
                                }
                            >
                                {processing
                                    ? 'Menyimpan...'
                                    : `Simpan (${uniformTargets.length} ${entityLabel})`}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : (
                    <form onSubmit={handleListSubmit} className="space-y-4">
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama, NIK, atau toko..."
                        />

                        <div className="max-h-[42vh] divide-y overflow-y-auto rounded-lg border">
                            {filteredEmployees.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    Tidak ada {entityLabel} yang cocok.
                                </p>
                            ) : (
                                filteredEmployees.map((emp) => (
                                    <div
                                        key={emp.id}
                                        className="flex flex-col gap-2 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="min-w-0 leading-tight">
                                            <p className="truncate text-sm font-medium">
                                                {emp.name}
                                            </p>
                                            <p className="truncate font-mono text-xs text-muted-foreground">
                                                {emp.employee_number} ·{' '}
                                                {emp.branch_name ?? '-'}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2 sm:w-44">
                                            <Input
                                                type="number"
                                                min={0}
                                                step={1000}
                                                inputMode="numeric"
                                                aria-label={`Upah harian ${emp.name}`}
                                                value={ratesMap[emp.id] ?? '0'}
                                                onChange={(event) =>
                                                    setRatesMap((prev) => ({
                                                        ...prev,
                                                        [emp.id]:
                                                            event.target.value,
                                                    }))
                                                }
                                                className="h-8 text-right text-xs tabular-nums"
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                                disabled={processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing || employees.length === 0}
                            >
                                {processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Semua Perubahan'}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
