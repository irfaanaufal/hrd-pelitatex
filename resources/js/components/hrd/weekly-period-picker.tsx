import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { todayInput } from '@/lib/format';
import { cn } from '@/lib/utils';

function shiftDateInput(value: string, deltaDays: number): string {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const now = new Date();
    const year = match ? Number(match[1]) : now.getFullYear();
    const month = match ? Number(match[2]) - 1 : now.getMonth();
    const day = match
        ? Number(match[3]) + deltaDays
        : now.getDate() + deltaDays;
    const next = new Date(year, month, day);

    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
}

function getWeekMondayInput(value: string): string {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const now = new Date();
    const date = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekday = date.getDay();
    const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
    date.setDate(date.getDate() + diffToMonday);

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Compact weekly period navigator styled consistently with DailyDatePicker
 * and PeriodRangePicker, keeping the raw date input inside a popover panel.
 */
export function WeeklyPeriodPicker({
    weekStart,
    prevWeek,
    nextWeek,
    label,
    onChange,
    className,
}: {
    weekStart: string;
    prevWeek: string;
    nextWeek: string;
    label: string;
    onChange: (nextDateOrWeekStart: string) => void;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(weekStart);
    const [panelPos, setPanelPos] = useState({ top: 64, right: 16 });
    const containerRef = useRef<HTMLDivElement>(null);
    const id = useId();

    const currentWeekStart = getWeekMondayInput(todayInput());
    const lastWeekStart = shiftDateInput(currentWeekStart, -7);
    const isCurrentWeek = weekStart === currentWeekStart;

    const openPanel = () => {
        setDraft(weekStart);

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
                !(target instanceof Element) ||
                containerRef.current?.contains(target)
            ) {
                return;
            }

            setOpen(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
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
    }, [open]);

    const applyAndClose = (nextDate: string) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
            return;
        }

        onChange(nextDate);
        setOpen(false);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyAndClose(draft);
    };

    return (
        <div
            ref={containerRef}
            className={cn(
                'relative flex flex-wrap items-center gap-2',
                className,
            )}
        >
            {!isCurrentWeek && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs font-medium"
                    onClick={() => onChange(currentWeekStart)}
                >
                    Minggu Ini
                </Button>
            )}

            <div className="flex items-center rounded-md border bg-background">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-r-none border-r"
                    title="Minggu sebelumnya"
                    aria-label="Minggu sebelumnya"
                    onClick={() => onChange(prevWeek)}
                >
                    <ChevronLeft className="size-4" />
                </Button>
                <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={`${id}-panel`}
                    title="Pilih periode minggu"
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
                    title="Minggu berikutnya"
                    aria-label="Minggu berikutnya"
                    onClick={() => onChange(nextWeek)}
                >
                    <ChevronRight className="size-4" />
                </Button>
            </div>

            {open && (
                <div
                    id={`${id}-panel`}
                    role="dialog"
                    aria-label="Pilih minggu payroll"
                    style={
                        {
                            '--week-top': `${panelPos.top}px`,
                            '--week-right': `${panelPos.right}px`,
                        } as CSSProperties
                    }
                    className="fixed inset-x-3 top-[var(--week-top)] z-50 w-auto animate-in rounded-lg border bg-popover p-3.5 text-popover-foreground shadow-lg fade-in-0 zoom-in-95 sm:right-[var(--week-right)] sm:left-auto sm:w-68 sm:origin-top-right"
                >
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor={`${id}-input`} className="text-xs">
                                Pilih Tanggal dalam Minggu
                            </Label>
                            <Input
                                id={`${id}-input`}
                                type="date"
                                value={draft}
                                onChange={(event) =>
                                    setDraft(event.target.value)
                                }
                                className="h-8 text-xs tabular-nums"
                                required
                            />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                                <Button
                                    type="button"
                                    variant={
                                        weekStart === lastWeekStart
                                            ? 'secondary'
                                            : 'outline'
                                    }
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => applyAndClose(lastWeekStart)}
                                >
                                    Minggu Lalu
                                </Button>
                                <Button
                                    type="button"
                                    variant={
                                        isCurrentWeek ? 'secondary' : 'outline'
                                    }
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() =>
                                        applyAndClose(currentWeekStart)
                                    }
                                >
                                    Minggu Ini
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
