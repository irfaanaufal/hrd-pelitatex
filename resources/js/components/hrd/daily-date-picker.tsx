import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { todayInput } from '@/lib/format';
import { cn } from '@/lib/utils';

const dailyLabelFormatter = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
});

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

function formatDailyLabel(value: string): string {
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);

    if (!year || !month || !day) {
        return value;
    }

    return dailyLabelFormatter.format(new Date(year, month - 1, day));
}

export function DailyDatePicker({
    value,
    onChange,
    className,
}: {
    value: string;
    onChange: (nextDate: string) => void;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(value);
    const [panelPos, setPanelPos] = useState({ top: 64, right: 16 });
    const containerRef = useRef<HTMLDivElement>(null);
    const id = useId();

    const today = todayInput();
    const yesterday = shiftDateInput(today, -1);
    const isToday = value === today;

    const openPanel = () => {
        setDraft(value);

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
            {!isToday && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs font-medium"
                    onClick={() => onChange(today)}
                >
                    Hari Ini
                </Button>
            )}

            <div className="flex items-center rounded-md border bg-background">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-r-none border-r"
                    title="Hari sebelumnya"
                    aria-label="Hari sebelumnya"
                    onClick={() => onChange(shiftDateInput(value, -1))}
                >
                    <ChevronLeft className="size-4" />
                </Button>
                <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={`${id}-panel`}
                    title="Pilih tanggal absensi"
                    onClick={() => (open ? setOpen(false) : openPanel())}
                    className="inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none"
                >
                    <CalendarDays className="size-3.5 text-muted-foreground" />
                    <span className="tabular-nums">
                        {formatDailyLabel(value)}
                    </span>
                </button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-l-none border-l"
                    title="Hari berikutnya"
                    aria-label="Hari berikutnya"
                    onClick={() => onChange(shiftDateInput(value, 1))}
                >
                    <ChevronRight className="size-4" />
                </Button>
            </div>

            {open && (
                <div
                    id={`${id}-panel`}
                    role="dialog"
                    aria-label="Pilih tanggal absensi"
                    style={
                        {
                            '--date-top': `${panelPos.top}px`,
                            '--date-right': `${panelPos.right}px`,
                        } as CSSProperties
                    }
                    className="fixed inset-x-3 top-[var(--date-top)] z-50 w-auto animate-in rounded-lg border bg-popover p-3.5 text-popover-foreground shadow-lg fade-in-0 zoom-in-95 sm:right-[var(--date-right)] sm:left-auto sm:w-64 sm:origin-top-right"
                >
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor={`${id}-input`} className="text-xs">
                                Pilih Tanggal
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
                                        value === yesterday
                                            ? 'secondary'
                                            : 'outline'
                                    }
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => applyAndClose(yesterday)}
                                >
                                    Kemarin
                                </Button>
                                <Button
                                    type="button"
                                    variant={isToday ? 'secondary' : 'outline'}
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => applyAndClose(today)}
                                >
                                    Hari Ini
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
