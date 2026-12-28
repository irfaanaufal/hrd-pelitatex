import { router } from '@inertiajs/react';
import { Award, Lock, Unlock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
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
import { Textarea } from '@/components/ui/textarea';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { evaluate, promote } from '@/routes/kpi/probation';
import { reopen as reopenReview } from '@/routes/kpi/probation/reviews';
import type {
    ProbationKpiCriterion,
    ProbationKpiEmployeeRow,
} from '@/types/hrd';

const RATING_LABELS: Record<number, string> = {
    1: 'Sangat Kurang',
    2: 'Kurang',
    3: 'Cukup',
    4: 'Baik',
    5: 'Sangat Baik',
};

const RATING_VALUES = [1, 2, 3, 4, 5] as const;

export const RECOMMENDATION_META: Record<
    'pass' | 'fail',
    { label: string; shortLabel: string; className: string }
> = {
    pass: {
        label: 'Lulus (Karyawan Tetap)',
        shortLabel: 'Lulus',
        className:
            'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
    fail: {
        label: 'Tidak Lulus',
        shortLabel: 'Tidak Lulus',
        className:
            'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
    },
};

function resolveScoreMeta(score: number): {
    predicate: string;
    recommendation: 'pass' | 'fail';
} {
    const predicate =
        score >= 85
            ? 'Sangat Baik'
            : score >= 75
              ? 'Baik'
              : score >= 65
                ? 'Cukup'
                : 'Kurang';

    const recommendation = score >= 75 ? 'pass' : 'fail';

    return { predicate, recommendation };
}

export function ProbationEvaluationDialog({
    employee,
    initialMonth,
    criteria,
    canAssess,
    canFinalize,
    onOpenChange,
}: {
    employee: ProbationKpiEmployeeRow | null;
    initialMonth: number;
    criteria: ProbationKpiCriterion[];
    canAssess: boolean;
    canFinalize: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [activeMonth, setActiveMonth] = useState(initialMonth);
    const [ratings, setRatings] = useState<Record<string, number>>({});
    const [strengths, setStrengths] = useState('');
    const [improvements, setImprovements] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setActiveMonth(initialMonth);
    }, [initialMonth, employee?.employee_id]);

    const monthSlot = useMemo(
        () =>
            employee?.months.find((m) => m.month_number === activeMonth) ??
            employee?.months[0] ??
            null,
        [employee, activeMonth],
    );

    useEffect(() => {
        if (!monthSlot) {
            return;
        }

        const review = monthSlot.review;
        const nextRatings: Record<string, number> = {};

        criteria.forEach((criterion) => {
            const existingScore = review?.scores.find(
                (item) => item.criterion_key === criterion.key,
            );
            nextRatings[criterion.key] = existingScore?.score ?? 3;
        });

        setRatings(nextRatings);
        setStrengths(review?.strengths ?? '');
        setImprovements(review?.improvements ?? '');
        setNotes(review?.notes ?? '');
    }, [monthSlot, criteria]);

    const isLockedFinal = monthSlot?.review?.status === 'final';

    const liveQualitative = useMemo(() => {
        return criteria.reduce((sum, criterion) => {
            const score = ratings[criterion.key] ?? 3;

            return sum + (score / 5) * criterion.weight;
        }, 0);
    }, [criteria, ratings]);

    const objective = monthSlot?.objective;
    const objectiveScore = objective?.objective_weighted_score ?? 0;
    const attendanceWeighted = (objective?.attendance_score ?? 0) * 0.2;
    const disciplineWeighted = (objective?.discipline_score ?? 0) * 0.1;
    const liveTotal = Number((objectiveScore + liveQualitative).toFixed(1));
    const liveMeta = resolveScoreMeta(liveTotal);
    const recommendationMeta = RECOMMENDATION_META[liveMeta.recommendation];

    const submitEvaluation = (action: 'draft' | 'finalize') => {
        if (!employee || !monthSlot) {
            return;
        }

        router.post(
            evaluate(employee.employee_id).url,
            {
                month_number: monthSlot.month_number,
                action,
                strengths,
                improvements,
                notes,
                scores: criteria.map((criterion) => ({
                    criterion_key: criterion.key,
                    score: ratings[criterion.key] ?? 3,
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setSubmitting(true),
                onFinish: () => setSubmitting(false),
                onSuccess: () => onOpenChange(false),
            },
        );
    };

    const handleReopen = () => {
        const reviewId = monthSlot?.review?.id;

        if (!reviewId) {
            return;
        }

        router.post(
            reopenReview(reviewId).url,
            {},
            {
                preserveScroll: true,
                onStart: () => setSubmitting(true),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const inputsDisabled = isLockedFinal || !canAssess;

    return (
        <Dialog open={employee !== null} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>
                        Evaluasi KPI
                        {employee ? ` · ${employee.employee_name}` : ''}
                    </DialogTitle>
                    <DialogDescription>
                        {employee
                            ? `${employee.employee_number} · ${employee.branch_name ?? '-'} · ${employee.department_name ?? '-'}`
                            : ''}
                    </DialogDescription>
                </DialogHeader>

                {employee && monthSlot && objective && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                            <div className="inline-flex rounded-lg bg-muted p-1">
                                {employee.months.map((slot) => {
                                    const active =
                                        slot.month_number ===
                                        monthSlot.month_number;

                                    return (
                                        <button
                                            key={slot.month_number}
                                            type="button"
                                            onClick={() =>
                                                setActiveMonth(
                                                    slot.month_number,
                                                )
                                            }
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs transition-colors',
                                                active
                                                    ? 'bg-background font-semibold text-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <span>
                                                Bulan {slot.month_number}
                                            </span>
                                            {slot.review && (
                                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                                    {slot.review.total_score.toFixed(
                                                        0,
                                                    )}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground tabular-nums">
                                    {monthSlot.label}
                                </span>
                                {isLockedFinal ? (
                                    <Badge
                                        variant="outline"
                                        className="gap-1 border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                    >
                                        <Lock className="size-3" />
                                        Final
                                    </Badge>
                                ) : monthSlot.review ? (
                                    <Badge
                                        variant="outline"
                                        className="border-transparent bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                                    >
                                        Draft
                                    </Badge>
                                ) : (
                                    <Badge variant="outline">Baru</Badge>
                                )}
                                {isLockedFinal && canFinalize && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={submitting}
                                        onClick={handleReopen}
                                        className="h-7 gap-1 px-2 text-xs"
                                    >
                                        <Unlock className="size-3" />
                                        Buka Draft
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-[1fr_15.5rem] md:items-stretch">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-foreground">
                                        Indikator Kinerja (70%)
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        1 = Kurang · 5 = Sangat Baik
                                    </span>
                                </div>

                                <div className="flex flex-1 flex-col divide-y rounded-lg border">
                                    {criteria.map((criterion) => {
                                        const current =
                                            ratings[criterion.key] ?? 3;
                                        const contribution =
                                            (current / 5) * criterion.weight;

                                        return (
                                            <div
                                                key={criterion.key}
                                                className="flex flex-1 flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                                            >
                                                <div
                                                    title={
                                                        criterion.description
                                                    }
                                                    className="min-w-0 flex-1"
                                                >
                                                    <span className="text-xs font-medium text-foreground">
                                                        {criterion.label}
                                                    </span>
                                                    <span className="ml-1.5 text-[11px] text-muted-foreground tabular-nums">
                                                        {criterion.weight}%
                                                    </span>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-1.5">
                                                    <div className="flex items-center gap-1">
                                                        {RATING_VALUES.map(
                                                            (val) => (
                                                                <button
                                                                    key={val}
                                                                    type="button"
                                                                    disabled={
                                                                        inputsDisabled
                                                                    }
                                                                    title={`${val} · ${RATING_LABELS[val]}`}
                                                                    onClick={() =>
                                                                        setRatings(
                                                                            (
                                                                                prev,
                                                                            ) => ({
                                                                                ...prev,
                                                                                [criterion.key]:
                                                                                    val,
                                                                            }),
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        'flex size-7 items-center justify-center rounded-md border text-xs font-medium tabular-nums transition-colors',
                                                                        current ===
                                                                            val
                                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                                            : 'bg-background text-muted-foreground hover:bg-muted',
                                                                        inputsDisabled &&
                                                                            'cursor-not-allowed opacity-60',
                                                                    )}
                                                                >
                                                                    {val}
                                                                </button>
                                                            ),
                                                        )}
                                                    </div>
                                                    <span className="w-9 text-right text-xs font-medium text-muted-foreground tabular-nums">
                                                        {contribution.toFixed(
                                                            1,
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <aside className="flex flex-col justify-between gap-2.5 rounded-lg border bg-muted/25 p-3">
                                <div className="space-y-3">
                                    <div>
                                        <p className="text-[11px] font-medium text-muted-foreground">
                                            Skor Bulan ke-
                                            {monthSlot.month_number}
                                        </p>
                                        <div className="mt-1 flex items-baseline gap-1.5">
                                            <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                                                {liveTotal.toFixed(1)}
                                            </span>
                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                / 100
                                            </span>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className={cn(
                                                'mt-1.5 border-transparent',
                                                recommendationMeta.className,
                                            )}
                                        >
                                            {liveMeta.predicate} ·{' '}
                                            {recommendationMeta.shortLabel}
                                        </Badge>
                                    </div>

                                    <div className="divide-y border-t pt-2.5 text-xs">
                                        <div className="flex items-center justify-between py-1.5">
                                            <div>
                                                <p className="font-medium text-foreground">
                                                    Kehadiran (20%)
                                                </p>
                                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                                    {objective.paid_days}/
                                                    {objective.working_days} hr
                                                    ·{' '}
                                                    {objective.attendance_score.toFixed(
                                                        0,
                                                    )}
                                                    %
                                                </p>
                                            </div>
                                            <span className="font-semibold text-foreground tabular-nums">
                                                {attendanceWeighted.toFixed(1)}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between py-1.5">
                                            <div>
                                                <p className="font-medium text-foreground">
                                                    Disiplin (10%)
                                                </p>
                                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                                    {objective.late_days}T ·{' '}
                                                    {objective.absent_days}A
                                                    {objective.early_leave_days >
                                                    0
                                                        ? ` · ${objective.early_leave_days}PC`
                                                        : ''}
                                                </p>
                                            </div>
                                            <span className="font-semibold text-foreground tabular-nums">
                                                {disciplineWeighted.toFixed(1)}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between pt-1.5">
                                            <p className="font-medium text-foreground">
                                                Kinerja (70%)
                                            </p>
                                            <span className="font-semibold text-foreground tabular-nums">
                                                {liveQualitative.toFixed(1)}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1 border-t pt-2.5 text-[11px] text-muted-foreground">
                                    {!monthSlot.has_started && (
                                        <p>Periode bulan ini belum dimulai.</p>
                                    )}
                                    {objective.absent_days >= 3 && (
                                        <p className="font-medium text-rose-600 dark:text-rose-400">
                                            Terdapat {objective.absent_days}{' '}
                                            hari Alpha.
                                        </p>
                                    )}
                                    <p className="tabular-nums">
                                        Minimal Lulus ≥ 75
                                    </p>
                                </div>
                            </aside>
                        </div>

                        <div className="grid gap-3 md:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="kpi-strengths"
                                    className="text-xs font-medium text-foreground"
                                >
                                    Kelebihan
                                </Label>
                                <Textarea
                                    id="kpi-strengths"
                                    rows={3}
                                    disabled={inputsDisabled}
                                    value={strengths}
                                    onChange={(event) =>
                                        setStrengths(event.target.value)
                                    }
                                    placeholder="Poin positif utama selama masa probation..."
                                    className="min-h-20 resize-y text-sm"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="kpi-improvements"
                                    className="text-xs font-medium text-foreground"
                                >
                                    Perbaikan
                                </Label>
                                <Textarea
                                    id="kpi-improvements"
                                    rows={3}
                                    disabled={inputsDisabled}
                                    value={improvements}
                                    onChange={(event) =>
                                        setImprovements(event.target.value)
                                    }
                                    placeholder="Hal yang perlu dibenahi atau ditingkatkan..."
                                    className="min-h-20 resize-y text-sm"
                                />
                            </div>
                            <div className="grid gap-1.5 md:col-span-2">
                                <Label
                                    htmlFor="kpi-notes"
                                    className="text-xs font-medium text-foreground"
                                >
                                    Catatan Evaluasi
                                </Label>
                                <Textarea
                                    id="kpi-notes"
                                    rows={2}
                                    disabled={inputsDisabled}
                                    value={notes}
                                    onChange={(event) =>
                                        setNotes(event.target.value)
                                    }
                                    placeholder="Catatan tambahan dari HRD / atasan (opsional)..."
                                    className="min-h-18 resize-y text-sm"
                                />
                            </div>
                        </div>
                    </div>
                )}

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={submitting}
                    >
                        Tutup
                    </Button>
                    {!isLockedFinal && canAssess && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={submitting}
                            onClick={() => submitEvaluation('draft')}
                        >
                            Simpan Draft
                        </Button>
                    )}
                    {!isLockedFinal && canFinalize && (
                        <Button
                            type="button"
                            disabled={submitting}
                            onClick={() => submitEvaluation('finalize')}
                        >
                            {submitting ? 'Menyimpan...' : 'Finalisasi'}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function PromoteProbationDialog({
    employee,
    onOpenChange,
}: {
    employee: ProbationKpiEmployeeRow | null;
    onOpenChange: (open: boolean) => void;
}) {
    const [salary, setSalary] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (employee) {
            setSalary(
                employee.basic_salary > 0
                    ? String(Math.round(employee.basic_salary))
                    : '',
            );
            setNotes('');
        }
    }, [employee]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!employee) {
            return;
        }

        router.post(
            promote(employee.employee_id).url,
            {
                basic_salary: salary.trim() === '' ? null : Number(salary),
                notes,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmitting(true),
                onFinish: () => setSubmitting(false),
                onSuccess: () => onOpenChange(false),
            },
        );
    };

    return (
        <Dialog open={employee !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Award className="size-4 text-emerald-600" />
                        Angkat Jadi Karyawan Tetap
                    </DialogTitle>
                    <DialogDescription>
                        {employee
                            ? `${employee.employee_name} (${employee.employee_number}) akan diubah menjadi Karyawan Tetap.`
                            : ''}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                    {employee && (
                        <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs">
                            <span className="text-muted-foreground">
                                Rata-rata KPI
                            </span>
                            <span className="font-semibold text-foreground tabular-nums">
                                {employee.average_score !== null
                                    ? `${employee.average_score.toFixed(1)} (${employee.predicate ?? '-'})`
                                    : 'Belum ada nilai'}
                            </span>
                        </div>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="promote-salary" className="text-xs">
                            Gaji Pokok Baru (Opsional)
                        </Label>
                        <Input
                            id="promote-salary"
                            type="number"
                            min={0}
                            step={50000}
                            inputMode="numeric"
                            placeholder="Kosongkan jika tetap"
                            value={salary}
                            onChange={(event) => setSalary(event.target.value)}
                            className="h-9 text-sm"
                        />
                        {salary.trim() !== '' && (
                            <p className="text-xs text-muted-foreground">
                                {formatRupiah(Number(salary))}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="promote-notes" className="text-xs">
                            Catatan (Opsional)
                        </Label>
                        <Input
                            id="promote-notes"
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            placeholder="Catatan pengangkatan..."
                            className="h-9 text-xs"
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={submitting}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={submitting}>
                            {submitting ? 'Memproses...' : 'Angkat Tetap'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
