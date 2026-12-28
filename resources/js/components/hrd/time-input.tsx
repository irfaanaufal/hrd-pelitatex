import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type TimeInputProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
    className?: string;
};

const HOURS = Array.from({ length: 24 }, (_, index) =>
    String(index).padStart(2, '0'),
);
const MINUTES = Array.from({ length: 60 }, (_, index) =>
    String(index).padStart(2, '0'),
);

function formatTimeDigits(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 4);

    if (digits.length <= 2) {
        return digits;
    }

    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function normalizeOnBlur(value: string): string {
    if (!value) {
        return '';
    }

    const match = value.match(/^(\d{1,2}):(\d{1,2})$/);

    if (!match) {
        return value;
    }

    return `${match[1].padStart(2, '0')}:${match[2].padStart(2, '0')}`;
}

function parseTimeParts(value: string): { hour: string; minute: string } {
    const match = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);

    if (!match) {
        return { hour: '', minute: '' };
    }

    return { hour: match[1], minute: match[2] };
}

export function TimeInput({
    id,
    value,
    onChange,
    required,
    placeholder = '08:00',
    className,
}: TimeInputProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const hoursListRef = useRef<HTMLDivElement>(null);
    const minutesListRef = useRef<HTMLDivElement>(null);

    const { hour: selectedHour, minute: selectedMinute } =
        parseTimeParts(value);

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

    useEffect(() => {
        if (!open) {
            return;
        }

        const centerSelected = (container: HTMLDivElement | null) => {
            if (!container) {
                return;
            }

            const selected = container.querySelector<HTMLElement>(
                '[data-selected="true"]',
            );

            if (!selected) {
                return;
            }

            container.scrollTop =
                selected.offsetTop -
                container.clientHeight / 2 +
                selected.clientHeight / 2;
        };

        centerSelected(hoursListRef.current);
        centerSelected(minutesListRef.current);
    }, [open]);

    const selectHour = (hour: string) => {
        onChange(`${hour}:${selectedMinute || '00'}`);
    };

    const selectMinute = (minute: string) => {
        onChange(`${selectedHour || '08'}:${minute}`);
    };

    return (
        <div ref={containerRef} className="relative">
            <Input
                id={id}
                type="text"
                inputMode="numeric"
                maxLength={5}
                placeholder={placeholder}
                pattern="^([01]\d|2[0-3]):[0-5]\d$"
                title="Gunakan format 24 jam (HH:MM), contoh 08:00 atau 17:30"
                value={value}
                onFocus={() => setOpen(true)}
                onClick={() => setOpen(true)}
                onChange={(event) => {
                    const next = event.target.value;

                    if (
                        /^\d{1,2}:$/.test(next) &&
                        next.length >= value.length
                    ) {
                        onChange(next);

                        return;
                    }

                    onChange(formatTimeDigits(next));
                }}
                onBlur={(event) => {
                    const normalized = normalizeOnBlur(event.target.value);

                    if (normalized !== value) {
                        onChange(normalized);
                    }
                }}
                required={required}
                className={cn('pr-9 tabular-nums', className)}
            />
            <button
                type="button"
                aria-label="Pilih jam"
                title="Pilih jam (24 jam)"
                onClick={() => setOpen((current) => !current)}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
                <Clock className="size-4" />
            </button>

            {open && (
                <div className="absolute top-full right-0 z-50 mt-1.5 w-44 rounded-xl border bg-popover p-2 text-popover-foreground shadow-lg sm:right-auto sm:left-0">
                    <div className="grid grid-cols-2 gap-1.5">
                        <div className="min-w-0">
                            <p className="pb-1 text-center text-[11px] font-medium text-muted-foreground">
                                Jam
                            </p>
                            <div
                                ref={hoursListRef}
                                className="flex max-h-44 flex-col gap-0.5 overflow-y-auto pr-0.5"
                            >
                                {HOURS.map((hour) => {
                                    const active = hour === selectedHour;

                                    return (
                                        <button
                                            key={hour}
                                            type="button"
                                            data-selected={active}
                                            onClick={() => selectHour(hour)}
                                            className={cn(
                                                'rounded-md py-1 text-center text-xs tabular-nums transition-colors',
                                                active
                                                    ? 'bg-primary font-semibold text-primary-foreground'
                                                    : 'hover:bg-accent hover:text-accent-foreground',
                                            )}
                                        >
                                            {hour}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="min-w-0">
                            <p className="pb-1 text-center text-[11px] font-medium text-muted-foreground">
                                Menit
                            </p>
                            <div
                                ref={minutesListRef}
                                className="flex max-h-44 flex-col gap-0.5 overflow-y-auto pr-0.5"
                            >
                                {MINUTES.map((minute) => {
                                    const active = minute === selectedMinute;

                                    return (
                                        <button
                                            key={minute}
                                            type="button"
                                            data-selected={active}
                                            onClick={() => selectMinute(minute)}
                                            className={cn(
                                                'rounded-md py-1 text-center text-xs tabular-nums transition-colors',
                                                active
                                                    ? 'bg-primary font-semibold text-primary-foreground'
                                                    : 'hover:bg-accent hover:text-accent-foreground',
                                            )}
                                        >
                                            {minute}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 border-t pt-1.5">
                        {!required && value ? (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-muted-foreground"
                                onClick={() => {
                                    onChange('');
                                    setOpen(false);
                                }}
                            >
                                Hapus
                            </Button>
                        ) : (
                            <span />
                        )}
                        <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => setOpen(false)}
                        >
                            Selesai
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
