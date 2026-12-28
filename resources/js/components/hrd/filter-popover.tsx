import { ListFilter } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { Option } from '@/types/hrd';

export type FilterField = {
    key: string;
    label: string;
    value?: string;
    type?: 'select' | 'date';
    options?: Option[];
    placeholder?: string;
    allLabel?: string;
    isActive?: (value: string) => boolean;
};

export function FilterPopover({
    fields,
    onApply,
    label = 'Filter',
}: {
    fields: FilterField[];
    onApply: (values: Record<string, string>) => void;
    label?: string;
}) {
    const [open, setOpen] = useState(false);
    const [values, setValues] = useState<Record<string, string>>({});
    const [mobileTop, setMobileTop] = useState(64);
    const containerRef = useRef<HTMLDivElement>(null);
    const openSelectsRef = useRef(0);
    const selectJustClosedRef = useRef(false);
    const selectCooldownTimerRef = useRef<number | null>(null);
    const id = useId();

    const activeCount = fields.filter((field) => {
        if (!field.value) {
            return false;
        }

        return field.isActive ? field.isActive(field.value) : true;
    }).length;

    const openPanel = () => {
        const next: Record<string, string> = {};

        fields.forEach((field) => {
            next[field.key] = field.value ?? '';
        });

        if (containerRef.current) {
            setMobileTop(
                Math.round(
                    containerRef.current.getBoundingClientRect().bottom + 8,
                ),
            );
        }

        setValues(next);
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

    const apply = (next: Record<string, string>) => {
        onApply(next);
        setOpen(false);
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        apply(values);
    };

    const reset = () => {
        const next: Record<string, string> = {};

        fields.forEach((field) => {
            next[field.key] = '';
        });

        apply(next);
    };

    return (
        <div ref={containerRef} className="relative">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative"
                title={
                    activeCount > 0 ? `${label} (${activeCount} aktif)` : label
                }
                aria-label={label}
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
                <ListFilter />
                {activeCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                        {activeCount}
                    </span>
                )}
            </Button>

            {open && (
                <div
                    id={`${id}-panel`}
                    role="dialog"
                    aria-label={label}
                    style={
                        { '--filter-top': `${mobileTop}px` } as CSSProperties
                    }
                    className="fixed inset-x-3 top-[var(--filter-top)] z-50 w-auto animate-in rounded-lg border bg-popover p-3 text-popover-foreground shadow-lg fade-in-0 zoom-in-95 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-72 sm:origin-top-right"
                >
                    <form onSubmit={submit} className="space-y-3">
                        {fields.map((field) => {
                            const fieldId = `${id}-${field.key}`;

                            return (
                                <div key={field.key} className="grid gap-1.5">
                                    <Label
                                        htmlFor={fieldId}
                                        className="text-xs"
                                    >
                                        {field.label}
                                    </Label>
                                    {field.type === 'date' ? (
                                        <Input
                                            id={fieldId}
                                            type="date"
                                            value={values[field.key] ?? ''}
                                            onChange={(event) =>
                                                setValues((previous) => ({
                                                    ...previous,
                                                    [field.key]:
                                                        event.target.value,
                                                }))
                                            }
                                        />
                                    ) : (
                                        <Select
                                            value={values[field.key] || 'all'}
                                            onOpenChange={
                                                handleSelectOpenChange
                                            }
                                            onValueChange={(value) =>
                                                setValues((previous) => ({
                                                    ...previous,
                                                    [field.key]:
                                                        value === 'all'
                                                            ? ''
                                                            : value,
                                                }))
                                            }
                                        >
                                            <SelectTrigger
                                                id={fieldId}
                                                className="w-full"
                                            >
                                                <SelectValue
                                                    placeholder={
                                                        field.placeholder ??
                                                        field.label
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    {field.allLabel ?? 'Semua'}
                                                </SelectItem>
                                                {(field.options ?? []).map(
                                                    (option) => (
                                                        <SelectItem
                                                            key={option.value}
                                                            value={String(
                                                                option.value,
                                                            )}
                                                        >
                                                            {option.label}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                    )}
                                </div>
                            );
                        })}

                        <div className="flex justify-end gap-2 pt-1">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={reset}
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
