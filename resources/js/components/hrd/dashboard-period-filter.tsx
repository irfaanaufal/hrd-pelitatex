import { router } from '@inertiajs/react';
import { CalendarRange } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import {
    MONTH_OPTIONS,
    shiftYearMonth,
    splitYearMonth,
} from '@/components/hrd/period-range-picker';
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
import { dashboard } from '@/routes';
import type { DashboardPeriodFilter as DashboardPeriodFilterValue } from '@/types/hrd';

type PeriodMode = 'today' | '1m' | '3m';

const MODE_OPTIONS: { value: PeriodMode; label: string }[] = [
    { value: 'today', label: 'Hari Ini' },
    { value: '1m', label: '1 Bulan' },
    { value: '3m', label: '3 Bulan' },
];

const DASHBOARD_ONLY_PROPS = [
    'stats',
    'todayAbsences',
    'attendanceTrend',
    'trendBranches',
    'todayComposition',
    'periodFilter',
];

function getCurrentYearMonth(): string {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatThreeMonthPreview(endYearMonth: string): string {
    const startYearMonth = shiftYearMonth(endYearMonth, -2);
    const start = splitYearMonth(startYearMonth);
    const end = splitYearMonth(endYearMonth);
    const startShort =
        MONTH_OPTIONS.find((item) => item.value === start.month)?.shortLabel ??
        start.month;
    const endShort =
        MONTH_OPTIONS.find((item) => item.value === end.month)?.shortLabel ??
        end.month;

    if (start.year === end.year) {
        return `${startShort} – ${endShort} ${end.year}`;
    }

    return `${startShort} ${start.year} – ${endShort} ${end.year}`;
}

/**
 * Header popover icon button allowing admins to filter Dashboard metrics by
 * default (today), single month, or 3-month window.
 */
export function DashboardPeriodFilter({
    filters,
}: {
    filters?: DashboardPeriodFilterValue | null;
}) {
    const currentPeriod: PeriodMode = filters?.period ?? 'today';
    const currentMonth = filters?.month || getCurrentYearMonth();

    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState<PeriodMode>(currentPeriod);
    const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
    const [mobileTop, setMobileTop] = useState(64);
    const containerRef = useRef<HTMLDivElement>(null);
    const openSelectsRef = useRef(0);
    const selectJustClosedRef = useRef(false);
    const selectCooldownTimerRef = useRef<number | null>(null);
    const id = useId();

    const isActive = currentPeriod !== 'today';

    const years = useMemo(() => {
        const baseYear = new Date().getFullYear();

        return Array.from({ length: 7 }, (_, index) =>
            String(baseYear - 3 + index),
        );
    }, []);

    const openPanel = () => {
        setMode(currentPeriod);
        setSelectedMonth(currentMonth);

        if (containerRef.current) {
            setMobileTop(
                Math.round(
                    containerRef.current.getBoundingClientRect().bottom + 8,
                ),
            );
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

    const applyFilter = (nextMode: PeriodMode, nextMonth: string) => {
        const query =
            nextMode === 'today' ? {} : { period: nextMode, month: nextMonth };

        router.get(dashboard().url, query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: DASHBOARD_ONLY_PROPS,
        });
        setOpen(false);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyFilter(mode, selectedMonth);
    };

    const { year, month } = splitYearMonth(selectedMonth);
    const buttonLabel = isActive
        ? `Filter Periode (${filters?.label ?? ''})`
        : 'Filter Periode Dashboard';

    return (
        <div ref={containerRef} className="relative">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative"
                title={buttonLabel}
                aria-label={buttonLabel}
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls={`${id}-panel`}
                onClick={() => {
                    if (open) {
                        setOpen(false);
                    } else {
                        openPanel();
                    }
                }}
            >
                <CalendarRange />
                {isActive && (
                    <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />
                )}
            </Button>

            {open && (
                <div
                    id={`${id}-panel`}
                    role="dialog"
                    aria-label="Filter Periode Dashboard"
                    style={
                        { '--filter-top': `${mobileTop}px` } as CSSProperties
                    }
                    className="fixed inset-x-3 top-[var(--filter-top)] z-50 w-auto animate-in rounded-lg border bg-popover p-3 text-popover-foreground shadow-lg fade-in-0 zoom-in-95 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-76 sm:origin-top-right"
                >
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <div className="space-y-1.5">
                            <Label className="text-xs">Mode Periode</Label>
                            <div className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1">
                                {MODE_OPTIONS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setMode(option.value)}
                                        className={cn(
                                            'rounded px-2 py-1.5 text-xs font-medium transition-colors',
                                            mode === option.value
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {mode !== 'today' && (
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor={`${id}-month`}
                                    className="text-xs"
                                >
                                    {mode === '3m'
                                        ? 'Sampai Bulan'
                                        : 'Pilih Bulan'}
                                </Label>
                                <div className="grid grid-cols-[1fr_5.75rem] gap-2">
                                    <Select
                                        value={month}
                                        onOpenChange={handleSelectOpenChange}
                                        onValueChange={(nextMonth) =>
                                            setSelectedMonth(
                                                `${year}-${nextMonth}`,
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id={`${id}-month`}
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
                                        onOpenChange={handleSelectOpenChange}
                                        onValueChange={(nextYear) =>
                                            setSelectedMonth(
                                                `${nextYear}-${month}`,
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            aria-label="Tahun Periode"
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

                                {mode === '3m' && (
                                    <p className="text-[11px] text-muted-foreground">
                                        Rentang:{' '}
                                        <span className="font-medium text-foreground">
                                            {formatThreeMonthPreview(
                                                selectedMonth,
                                            )}
                                        </span>
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-1">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyFilter('today', getCurrentYearMonth())
                                }
                            >
                                Reset
                            </Button>
                            <Button type="submit" size="sm">
                                Terapkan
                            </Button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
