import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type DateInputProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
    className?: string;
};

const MONTH_NAMES = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function parseIsoDate(
    value: string,
): { year: number; month: number; day: number } | null {
    const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const candidate = new Date(year, month - 1, day);

    if (
        candidate.getFullYear() !== year ||
        candidate.getMonth() !== month - 1 ||
        candidate.getDate() !== day
    ) {
        return null;
    }

    return { year, month, day };
}

function isoToDisplay(value: string): string {
    const parsed = parseIsoDate(value);

    if (!parsed) {
        return '';
    }

    return `${String(parsed.day).padStart(2, '0')}/${String(parsed.month).padStart(2, '0')}/${parsed.year}`;
}

function displayToIso(display: string): string | null {
    const match = display.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (!match) {
        return null;
    }

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const candidate = new Date(year, month - 1, day);

    if (
        year < 1900 ||
        year > 2100 ||
        candidate.getFullYear() !== year ||
        candidate.getMonth() !== month - 1 ||
        candidate.getDate() !== day
    ) {
        return null;
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDateDigits(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 8);

    if (digits.length <= 2) {
        return digits;
    }

    if (digits.length <= 4) {
        return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }

    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function formatIso(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function DateInput({
    id,
    value,
    onChange,
    required,
    placeholder = 'tgl/bln/thn',
    className,
}: DateInputProps) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState(() => isoToDisplay(value));
    const parsedSelected = parseIsoDate(value);
    const today = new Date();
    const [viewYear, setViewYear] = useState(
        parsedSelected?.year ?? today.getFullYear(),
    );
    const [viewMonth, setViewMonth] = useState(
        parsedSelected?.month ?? today.getMonth() + 1,
    );
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setText(isoToDisplay(value));
        const parsed = parseIsoDate(value);

        if (parsed) {
            setViewYear(parsed.year);
            setViewMonth(parsed.month);
        }
    }, [value]);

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
                event.stopPropagation();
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

    const firstWeekdayOffset =
        (new Date(viewYear, viewMonth - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<number | null> = [
        ...Array.from({ length: firstWeekdayOffset }, () => null),
        ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];

    const goMonth = (delta: number) => {
        const next = new Date(viewYear, viewMonth - 1 + delta, 1);
        setViewYear(next.getFullYear());
        setViewMonth(next.getMonth() + 1);
    };

    const pickDay = (day: number) => {
        const iso = formatIso(viewYear, viewMonth, day);
        onChange(iso);
        setText(isoToDisplay(iso));
        setOpen(false);
    };

    const pickToday = () => {
        const now = new Date();
        const iso = formatIso(
            now.getFullYear(),
            now.getMonth() + 1,
            now.getDate(),
        );
        onChange(iso);
        setText(isoToDisplay(iso));
        setOpen(false);
    };

    const todayIso = formatIso(
        today.getFullYear(),
        today.getMonth() + 1,
        today.getDate(),
    );

    return (
        <div ref={containerRef} className="relative">
            <Input
                id={id}
                type="text"
                inputMode="numeric"
                value={text}
                required={required}
                placeholder={placeholder}
                maxLength={10}
                className={cn('pr-9 tabular-nums', className)}
                onChange={(event) => {
                    const formatted = formatDateDigits(event.target.value);
                    setText(formatted);

                    if (formatted === '') {
                        onChange('');

                        return;
                    }

                    const iso = displayToIso(formatted);

                    if (iso) {
                        onChange(iso);
                    }
                }}
                onBlur={() => {
                    const iso = displayToIso(text);

                    if (iso) {
                        onChange(iso);
                        setText(isoToDisplay(iso));
                    } else if (text.trim() === '') {
                        onChange('');
                    } else {
                        setText(isoToDisplay(value));
                    }
                }}
            />

            <button
                type="button"
                aria-label="Pilih tanggal"
                onClick={() => setOpen((current) => !current)}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-muted-foreground transition-colors hover:text-foreground"
            >
                <CalendarDays className="size-4" />
            </button>

            {open && (
                <div className="absolute top-full left-0 z-50 mt-1.5 w-64 rounded-lg border bg-popover p-3 text-popover-foreground shadow-md">
                    <div className="mb-2 flex items-center justify-between">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-label="Bulan sebelumnya"
                            onClick={() => goMonth(-1)}
                        >
                            <ChevronLeft className="size-4" />
                        </Button>
                        <span className="text-xs font-semibold">
                            {MONTH_NAMES[viewMonth - 1]} {viewYear}
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-label="Bulan berikutnya"
                            onClick={() => goMonth(1)}
                        >
                            <ChevronRight className="size-4" />
                        </Button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
                        {WEEKDAYS.map((dayLabel) => (
                            <div key={dayLabel} className="py-1">
                                {dayLabel}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                        {cells.map((day, index) => {
                            if (day === null) {
                                return <div key={`empty-${index}`} />;
                            }

                            const cellIso = formatIso(viewYear, viewMonth, day);
                            const isSelected = cellIso === value;
                            const isToday = cellIso === todayIso;

                            return (
                                <button
                                    key={cellIso}
                                    type="button"
                                    onClick={() => pickDay(day)}
                                    className={cn(
                                        'flex size-8 items-center justify-center rounded-md text-xs tabular-nums transition-colors',
                                        isSelected
                                            ? 'bg-primary font-semibold text-primary-foreground'
                                            : isToday
                                              ? 'border border-primary/50 font-medium text-primary hover:bg-accent'
                                              : 'hover:bg-accent hover:text-accent-foreground',
                                    )}
                                >
                                    {day}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-2 border-t pt-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-full text-xs"
                            onClick={pickToday}
                        >
                            Hari ini
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
