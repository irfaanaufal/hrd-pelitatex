import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { MonthlyAttendancePeriodMonth } from '@/types/hrd';

export const MONTH_OPTIONS = [
    { value: '01', label: 'Januari', shortLabel: 'Jan' },
    { value: '02', label: 'Februari', shortLabel: 'Feb' },
    { value: '03', label: 'Maret', shortLabel: 'Mar' },
    { value: '04', label: 'April', shortLabel: 'Apr' },
    { value: '05', label: 'Mei', shortLabel: 'Mei' },
    { value: '06', label: 'Juni', shortLabel: 'Jun' },
    { value: '07', label: 'Juli', shortLabel: 'Jul' },
    { value: '08', label: 'Agustus', shortLabel: 'Agu' },
    { value: '09', label: 'September', shortLabel: 'Sep' },
    { value: '10', label: 'Oktober', shortLabel: 'Okt' },
    { value: '11', label: 'November', shortLabel: 'Nov' },
    { value: '12', label: 'Desember', shortLabel: 'Des' },
];

const MAX_RANGE_MONTHS = 12;

export function shiftYearMonth(month: string, delta: number): string {
    const match = month.match(/^(\d{4})-(\d{2})$/);
    const now = new Date();
    const year = match ? Number(match[1]) : now.getFullYear();
    const monthIndex = match ? Number(match[2]) - 1 : now.getMonth();
    const next = new Date(year, monthIndex + delta, 1);

    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

function getCurrentYearMonth(): string {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthDiffInclusive(start: string, end: string): number {
    const [sy, sm] = start.split('-').map(Number);
    const [ey, em] = end.split('-').map(Number);

    return (ey - sy) * 12 + (em - sm) + 1;
}

export function splitYearMonth(value: string): { year: string; month: string } {
    const [year, month] = value.split('-');

    return {
        year: year || String(new Date().getFullYear()),
        month: month || '01',
    };
}

function formatCompactPeriodLabel(
    startMonth: string,
    endMonth: string,
    periodLabel: string,
): string {
    if (startMonth === endMonth) {
        return periodLabel;
    }

    const start = splitYearMonth(startMonth);
    const end = splitYearMonth(endMonth);
    const startShort =
        MONTH_OPTIONS.find((item) => item.value === start.month)?.shortLabel ??
        start.month;
    const endShort =
        MONTH_OPTIONS.find((item) => item.value === end.month)?.shortLabel ??
        end.month;

    if (start.year === end.year) {
        return `${startShort} – ${endShort} ${start.year}`;
    }

    return `${startShort} ${start.year} – ${endShort} ${end.year}`;
}

function MonthYearFields({
    idPrefix,
    label,
    value,
    years,
    onChange,
    onSelectOpenChange,
}: {
    idPrefix: string;
    label: string;
    value: string;
    years: string[];
    onChange: (nextValue: string) => void;
    onSelectOpenChange: (open: boolean) => void;
}) {
    const { year, month } = splitYearMonth(value);

    return (
        <div className="grid gap-1.5">
            <Label htmlFor={`${idPrefix}-month`} className="text-xs">
                {label}
            </Label>
            <div className="grid grid-cols-[1fr_5.75rem] gap-2">
                <Select
                    value={month}
                    onOpenChange={onSelectOpenChange}
                    onValueChange={(nextMonth) =>
                        onChange(`${year}-${nextMonth}`)
                    }
                >
                    <SelectTrigger
                        id={`${idPrefix}-month`}
                        className="h-8 w-full text-xs"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {MONTH_OPTIONS.map((option) => (
                            <SelectItem
                                key={option.value}
                                value={option.value}
                                className="text-xs"
                            >
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select
                    value={year}
                    onOpenChange={onSelectOpenChange}
                    onValueChange={(nextYear) =>
                        onChange(`${nextYear}-${month}`)
                    }
                >
                    <SelectTrigger
                        aria-label={`Tahun ${label}`}
                        className="h-8 w-full text-xs tabular-nums"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {years.map((item) => (
                            <SelectItem
                                key={item}
                                value={item}
                                className="text-xs tabular-nums"
                            >
                                {item}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </div>
    );
}

export function PeriodRangePicker({
    activeMonth,
    startMonth,
    endMonth,
    monthLabel,
    periodLabel,
    periodMonths,
    onApplyRange,
    onSelectMonth,
    className,
}: {
    activeMonth: string;
    startMonth: string;
    endMonth: string;
    monthLabel: string;
    periodLabel: string;
    periodMonths: MonthlyAttendancePeriodMonth[];
    onApplyRange: (nextStart: string, nextEnd: string) => void;
    onSelectMonth: (nextMonth: string) => void;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const [draftStart, setDraftStart] = useState(startMonth);
    const [draftEnd, setDraftEnd] = useState(endMonth);
    const [panelPos, setPanelPos] = useState({ top: 64, right: 16 });
    const containerRef = useRef<HTMLDivElement>(null);
    const openSelectsRef = useRef(0);
    const selectJustClosedRef = useRef(false);
    const selectCooldownTimerRef = useRef<number | null>(null);
    const id = useId();

    const isSingleMonth = periodMonths.length <= 1;
    const currentMonthIndex = periodMonths.findIndex(
        (item) => item.month === activeMonth,
    );
    const prevPeriodMonth =
        currentMonthIndex > 0 ? periodMonths[currentMonthIndex - 1] : null;
    const nextPeriodMonth =
        currentMonthIndex >= 0 && currentMonthIndex < periodMonths.length - 1
            ? periodMonths[currentMonthIndex + 1]
            : null;

    const compactLabel = useMemo(
        () => formatCompactPeriodLabel(startMonth, endMonth, periodLabel),
        [startMonth, endMonth, periodLabel],
    );

    const years = useMemo(() => {
        const nowYear = new Date().getFullYear();
        const selectedYears = [
            Number(splitYearMonth(startMonth).year),
            Number(splitYearMonth(endMonth).year),
            Number(splitYearMonth(draftStart).year),
            Number(splitYearMonth(draftEnd).year),
        ];
        const minYear = Math.min(nowYear - 4, ...selectedYears);
        const maxYear = Math.max(nowYear + 1, ...selectedYears);
        const result: string[] = [];

        for (let year = maxYear; year >= minYear; year -= 1) {
            result.push(String(year));
        }

        return result;
    }, [startMonth, endMonth, draftStart, draftEnd]);

    const presets = useMemo(() => {
        const current = getCurrentYearMonth();
        const currentYear = splitYearMonth(current).year;

        return [
            { label: 'Bulan Ini', start: current, end: current },
            {
                label: '3 Bulan Terakhir',
                start: shiftYearMonth(current, -2),
                end: current,
            },
            {
                label: '6 Bulan Terakhir',
                start: shiftYearMonth(current, -5),
                end: current,
            },
            {
                label: `Tahun ${currentYear}`,
                start: `${currentYear}-01`,
                end: `${currentYear}-12`,
            },
        ];
    }, []);

    const openPanel = () => {
        setDraftStart(startMonth);
        setDraftEnd(endMonth);

        if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            setPanelPos({
                top: Math.round(rect.bottom + 8),
                right: Math.max(12, Math.round(window.innerWidth - rect.right)),
            });
        }

        setOpen(true);
    };

    useEffect(() => {
        if (!open) {
            return;
        }

        const handlePointerDown = (event: MouseEvent | TouchEvent) => {
            const target = event.target;

            if (
                openSelectsRef.current > 0 ||
                selectJustClosedRef.current ||
                document.querySelector(
                    '[data-slot="select-content"][data-state="open"]',
                ) !== null
            ) {
                return;
            }

            if (
                !(target instanceof Element) ||
                containerRef.current?.contains(target) ||
                target.closest('[data-slot="select-content"]') ||
                target.closest('[data-radix-popper-content-wrapper]')
            ) {
                return;
            }

            setOpen(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') {
                return;
            }

            if (
                document.querySelector(
                    '[data-slot="select-content"][data-state="open"]',
                )
            ) {
                return;
            }

            setOpen(false);
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('touchstart', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('touchstart', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);

            if (selectCooldownTimerRef.current !== null) {
                window.clearTimeout(selectCooldownTimerRef.current);
                selectCooldownTimerRef.current = null;
            }

            openSelectsRef.current = 0;
            selectJustClosedRef.current = false;
        };
    }, [open]);

    const handleSelectOpenChange = (selectOpen: boolean) => {
        if (selectOpen) {
            if (selectCooldownTimerRef.current !== null) {
                window.clearTimeout(selectCooldownTimerRef.current);
                selectCooldownTimerRef.current = null;
            }

            selectJustClosedRef.current = false;
            openSelectsRef.current += 1;

            return;
        }

        openSelectsRef.current = Math.max(0, openSelectsRef.current - 1);
        selectJustClosedRef.current = true;

        if (selectCooldownTimerRef.current !== null) {
            window.clearTimeout(selectCooldownTimerRef.current);
        }

        selectCooldownTimerRef.current = window.setTimeout(() => {
            selectJustClosedRef.current = false;
            selectCooldownTimerRef.current = null;
        }, 150);
    };

    const handleDraftStartChange = (nextStart: string) => {
        let nextEnd = draftEnd;

        if (nextStart > nextEnd) {
            nextEnd = nextStart;
        } else if (monthDiffInclusive(nextStart, nextEnd) > MAX_RANGE_MONTHS) {
            nextEnd = shiftYearMonth(nextStart, MAX_RANGE_MONTHS - 1);
        }

        setDraftStart(nextStart);
        setDraftEnd(nextEnd);
    };

    const handleDraftEndChange = (nextEnd: string) => {
        let nextStart = draftStart;

        if (nextEnd < nextStart) {
            nextStart = nextEnd;
        } else if (monthDiffInclusive(nextStart, nextEnd) > MAX_RANGE_MONTHS) {
            nextStart = shiftYearMonth(nextEnd, -(MAX_RANGE_MONTHS - 1));
        }

        setDraftStart(nextStart);
        setDraftEnd(nextEnd);
    };

    const applyAndClose = (nextStart: string, nextEnd: string) => {
        onApplyRange(nextStart, nextEnd);
        setOpen(false);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyAndClose(draftStart, draftEnd);
    };

    const handleReset = () => {
        const current = getCurrentYearMonth();
        applyAndClose(current, current);
    };

    return (
        <div
            ref={containerRef}
            className={cn(
                'relative flex flex-wrap items-center gap-2',
                className,
            )}
        >
            {isSingleMonth ? (
                <div className="flex items-center rounded-md border bg-background">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-r-none border-r"
                        title="Bulan sebelumnya"
                        aria-label="Bulan sebelumnya"
                        onClick={() => {
                            const prev = shiftYearMonth(startMonth, -1);
                            onApplyRange(prev, prev);
                        }}
                    >
                        <ChevronLeft className="size-4" />
                    </Button>
                    <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-expanded={open}
                        aria-controls={`${id}-panel`}
                        title="Atur rentang periode"
                        onClick={() => (open ? setOpen(false) : openPanel())}
                        className="inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none"
                    >
                        <CalendarDays className="size-3.5 text-muted-foreground" />
                        <span className="tabular-nums">{monthLabel}</span>
                    </button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-l-none border-l"
                        title="Bulan berikutnya"
                        aria-label="Bulan berikutnya"
                        onClick={() => {
                            const next = shiftYearMonth(startMonth, 1);
                            onApplyRange(next, next);
                        }}
                    >
                        <ChevronRight className="size-4" />
                    </Button>
                </div>
            ) : (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-haspopup="dialog"
                        aria-expanded={open}
                        aria-controls={`${id}-panel`}
                        title="Atur rentang periode"
                        onClick={() => (open ? setOpen(false) : openPanel())}
                        className="h-8 gap-1.5 px-2.5 text-xs font-medium"
                    >
                        <CalendarDays className="size-3.5 text-muted-foreground" />
                        <span className="tabular-nums">{compactLabel}</span>
                    </Button>

                    <div className="flex items-center rounded-md border bg-background">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-r-none border-r"
                            title="Bulan sebelumnya dalam periode"
                            aria-label="Bulan sebelumnya dalam periode"
                            disabled={!prevPeriodMonth}
                            onClick={() =>
                                prevPeriodMonth &&
                                onSelectMonth(prevPeriodMonth.month)
                            }
                        >
                            <ChevronLeft className="size-4" />
                        </Button>
                        <Select
                            value={activeMonth}
                            onValueChange={onSelectMonth}
                        >
                            <SelectTrigger
                                aria-label="Pilih bulan yang ditampilkan"
                                className="h-8 w-auto min-w-[6.75rem] rounded-none border-0 bg-transparent px-2 text-xs font-medium shadow-none focus-visible:ring-0 dark:bg-transparent"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {periodMonths.map((item) => (
                                    <SelectItem
                                        key={item.month}
                                        value={item.month}
                                        className="text-xs tabular-nums"
                                    >
                                        {item.short_label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-l-none border-l"
                            title="Bulan berikutnya dalam periode"
                            aria-label="Bulan berikutnya dalam periode"
                            disabled={!nextPeriodMonth}
                            onClick={() =>
                                nextPeriodMonth &&
                                onSelectMonth(nextPeriodMonth.month)
                            }
                        >
                            <ChevronRight className="size-4" />
                        </Button>
                    </div>
                </>
            )}

            {open && (
                <div
                    id={`${id}-panel`}
                    role="dialog"
                    aria-label="Atur rentang periode"
                    style={
                        {
                            '--period-top': `${panelPos.top}px`,
                            '--period-right': `${panelPos.right}px`,
                        } as CSSProperties
                    }
                    className="fixed inset-x-3 top-[var(--period-top)] z-50 w-auto animate-in rounded-lg border bg-popover p-3.5 text-popover-foreground shadow-lg fade-in-0 zoom-in-95 sm:right-[var(--period-right)] sm:left-auto sm:w-80 sm:origin-top-right"
                >
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-foreground">
                                Rentang Periode
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                Tampilan web per bulan, export mencakup seluruh
                                rentang (maks. {MAX_RANGE_MONTHS} bulan).
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                            {presets.map((preset) => {
                                const isActivePreset =
                                    draftStart === preset.start &&
                                    draftEnd === preset.end;

                                return (
                                    <Button
                                        key={preset.label}
                                        type="button"
                                        size="sm"
                                        variant={
                                            isActivePreset
                                                ? 'secondary'
                                                : 'outline'
                                        }
                                        className={cn(
                                            'h-7 justify-start px-2 text-[11px] font-medium',
                                            isActivePreset &&
                                                'border-primary/40 text-foreground',
                                        )}
                                        onClick={() => {
                                            setDraftStart(preset.start);
                                            setDraftEnd(preset.end);
                                        }}
                                    >
                                        {preset.label}
                                    </Button>
                                );
                            })}
                        </div>

                        <div className="space-y-2.5 border-t pt-2.5">
                            <MonthYearFields
                                idPrefix={`${id}-start`}
                                label="Dari Bulan"
                                value={draftStart}
                                years={years}
                                onChange={handleDraftStartChange}
                                onSelectOpenChange={handleSelectOpenChange}
                            />
                            <MonthYearFields
                                idPrefix={`${id}-end`}
                                label="Sampai Bulan"
                                value={draftEnd}
                                years={years}
                                onChange={handleDraftEndChange}
                                onSelectOpenChange={handleSelectOpenChange}
                            />
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                                {monthDiffInclusive(draftStart, draftEnd)} bulan
                                dipilih
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2.5 text-xs"
                                    onClick={handleReset}
                                >
                                    Reset
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    className="h-7 px-3 text-xs"
                                >
                                    Terapkan
                                </Button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
