import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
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

function currentYearMonth(): string {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Compact calendar-month navigator matching WeeklyPeriodPicker styling for
 * monthly payroll views.
 */
export function MonthlyPeriodPicker({
    monthValue,
    prevMonth,
    nextMonth,
    label,
    onChange,
    className,
}: {
    monthValue: string;
    prevMonth: string;
    nextMonth: string;
    label: string;
    onChange: (nextMonth: string) => void;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(monthValue);
    const [selectOpen, setSelectOpen] = useState(false);
    const [panelPos, setPanelPos] = useState({ top: 64, right: 16 });
    const containerRef = useRef<HTMLDivElement>(null);
    const id = useId();

    const thisMonth = currentYearMonth();
    const lastMonth = shiftYearMonth(thisMonth, -1);
    const isCurrentMonth = monthValue === thisMonth;

    const years = useMemo(() => {
        const currentYear = Number(thisMonth.split('-')[0]);
        const selectedYear = Number(draft.split('-')[0] || currentYear);
        const minYear = Math.min(currentYear - 4, selectedYear - 1);
        const maxYear = Math.max(currentYear + 1, selectedYear + 1);
        const list: string[] = [];

        for (let year = maxYear; year >= minYear; year--) {
            list.push(String(year));
        }

        return list;
    }, [draft, thisMonth]);

    const openPanel = () => {
        setDraft(monthValue);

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
            if (selectOpen) {
                return;
            }

            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }

            if (
                containerRef.current?.contains(target) ||
                target.closest('[data-slot="select-content"]')
            ) {
                return;
            }

            setOpen(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !selectOpen) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('touchstart', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('touchstart', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, selectOpen]);

    const applyAndClose = (nextValue: string) => {
        if (!/^\d{4}-\d{2}$/.test(nextValue)) {
            return;
        }

        onChange(nextValue);
        setOpen(false);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyAndClose(draft);
    };

    const { year, month } = splitYearMonth(draft);

    return (
        <div
            ref={containerRef}
            className={cn(
                'relative flex flex-wrap items-center gap-2',
                className,
            )}
        >
            {!isCurrentMonth && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs font-medium"
                    onClick={() => onChange(thisMonth)}
                >
                    Bulan Ini
                </Button>
            )}

            <div className="flex items-center rounded-md border bg-background">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-r-none border-r"
                    title="Bulan sebelumnya"
                    aria-label="Bulan sebelumnya"
                    onClick={() => onChange(prevMonth)}
                >
                    <ChevronLeft className="size-4" />
                </Button>
                <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={`${id}-panel`}
                    title="Pilih periode bulan"
                    onClick={() => (open ? setOpen(false) : openPanel())}
                    className="inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none"
                >
                    <CalendarDays className="size-3.5 text-muted-foreground" />
                    <span className="tabular-nums">{label}</span>
                </button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-l-none border-l"
                    title="Bulan berikutnya"
                    aria-label="Bulan berikutnya"
                    onClick={() => onChange(nextMonth)}
                >
                    <ChevronRight className="size-4" />
                </Button>
            </div>

            {open && (
                <div
                    id={`${id}-panel`}
                    role="dialog"
                    aria-label="Pilih bulan payroll"
                    style={
                        {
                            '--month-top': `${panelPos.top}px`,
                            '--month-right': `${panelPos.right}px`,
                        } as CSSProperties
                    }
                    className="fixed inset-x-3 top-[var(--month-top)] z-50 w-auto animate-in rounded-lg border bg-popover p-3.5 text-popover-foreground shadow-lg fade-in-0 zoom-in-95 sm:right-[var(--month-right)] sm:left-auto sm:w-72 sm:origin-top-right"
                >
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor={`${id}-month`} className="text-xs">
                                Pilih Bulan &amp; Tahun
                            </Label>
                            <div className="grid grid-cols-[1fr_5.75rem] gap-2">
                                <Select
                                    value={month}
                                    onOpenChange={setSelectOpen}
                                    onValueChange={(nextMonth) =>
                                        setDraft(`${year}-${nextMonth}`)
                                    }
                                >
                                    <SelectTrigger
                                        id={`${id}-month`}
                                        className="h-8 text-xs"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {MONTH_OPTIONS.map((item) => (
                                            <SelectItem
                                                key={item.value}
                                                value={item.value}
                                            >
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select
                                    value={year}
                                    onOpenChange={setSelectOpen}
                                    onValueChange={(nextYear) =>
                                        setDraft(`${nextYear}-${month}`)
                                    }
                                >
                                    <SelectTrigger className="h-8 text-xs tabular-nums">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {years.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                                <Button
                                    type="button"
                                    variant={
                                        monthValue === lastMonth
                                            ? 'secondary'
                                            : 'outline'
                                    }
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => applyAndClose(lastMonth)}
                                >
                                    Bulan Lalu
                                </Button>
                                <Button
                                    type="button"
                                    variant={
                                        isCurrentMonth ? 'secondary' : 'outline'
                                    }
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => applyAndClose(thisMonth)}
                                >
                                    Bulan Ini
                                </Button>
                            </div>
                            <Button
                                type="submit"
                                size="sm"
                                className="h-7 px-2.5 text-xs"
                            >
                                Buka
                            </Button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
