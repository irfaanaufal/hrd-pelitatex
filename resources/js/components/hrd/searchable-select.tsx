import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

export type SearchableSelectOption = {
    value: string;
    label: string;
    keywords?: string;
};

type SearchableSelectProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    options: SearchableSelectOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyMessage?: string;
    fallbackLabel?: string;
    className?: string;
    disabled?: boolean;
};

export function SearchableSelect({
    id,
    value,
    onChange,
    options,
    placeholder = 'Pilih data',
    searchPlaceholder = 'Cari...',
    emptyMessage = 'Data tidak ditemukan.',
    fallbackLabel,
    className,
    disabled = false,
}: SearchableSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const listboxId = useId();

    const selectedOption = useMemo(
        () => options.find((option) => option.value === value) ?? null,
        [options, value],
    );

    const filteredOptions = useMemo(() => {
        const normalized = query.trim().toLowerCase();

        if (!normalized) {
            return options;
        }

        return options.filter((option) => {
            const haystack =
                `${option.label} ${option.keywords ?? ''}`.toLowerCase();

            return haystack.includes(normalized);
        });
    }, [options, query]);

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
            setQuery('');
        };

        const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                setOpen(false);
                setQuery('');
                triggerRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('touchstart', handlePointerDown);
        document.addEventListener('keydown', handleDocumentKeyDown, true);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('touchstart', handlePointerDown);
            document.removeEventListener(
                'keydown',
                handleDocumentKeyDown,
                true,
            );
        };
    }, [open]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const selectedIndex = filteredOptions.findIndex(
            (option) => option.value === value,
        );
        const initialIndex = selectedIndex >= 0 ? selectedIndex : 0;
        setHighlightedIndex(initialIndex);

        const frameId = requestAnimationFrame(() => {
            searchInputRef.current?.focus();
            optionRefs.current[initialIndex]?.scrollIntoView({
                block: 'nearest',
            });
        });

        return () => cancelAnimationFrame(frameId);
    }, [open]);

    useEffect(() => {
        if (!open) {
            return;
        }

        setHighlightedIndex((current) => {
            if (filteredOptions.length === 0) {
                return -1;
            }

            return Math.min(Math.max(current, 0), filteredOptions.length - 1);
        });
    }, [filteredOptions, open]);

    useEffect(() => {
        if (!open || highlightedIndex < 0) {
            return;
        }

        optionRefs.current[highlightedIndex]?.scrollIntoView({
            block: 'nearest',
        });
    }, [highlightedIndex, open]);

    const closeDropdown = (restoreFocus = false) => {
        setOpen(false);
        setQuery('');

        if (restoreFocus) {
            triggerRef.current?.focus();
        }
    };

    const selectValue = (nextValue: string) => {
        onChange(nextValue);
        closeDropdown(true);
    };

    const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (disabled) {
            return;
        }

        if (
            event.key === 'ArrowDown' ||
            event.key === 'ArrowUp' ||
            event.key === 'Enter' ||
            event.key === ' '
        ) {
            event.preventDefault();
            setOpen(true);
        }
    };

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();

            if (filteredOptions.length === 0) {
                return;
            }

            setHighlightedIndex((current) =>
                current < filteredOptions.length - 1 ? current + 1 : 0,
            );
            return;
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();

            if (filteredOptions.length === 0) {
                return;
            }

            setHighlightedIndex((current) =>
                current > 0 ? current - 1 : filteredOptions.length - 1,
            );
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();

            if (
                highlightedIndex >= 0 &&
                highlightedIndex < filteredOptions.length
            ) {
                selectValue(filteredOptions[highlightedIndex].value);
            }
            return;
        }

        if (event.key === 'Tab') {
            closeDropdown(false);
        }
    };

    const displayLabel =
        selectedOption?.label ?? (value ? fallbackLabel : null);

    return (
        <div ref={containerRef} className="relative">
            <button
                ref={triggerRef}
                id={id}
                type="button"
                disabled={disabled}
                role="combobox"
                aria-expanded={open}
                aria-controls={listboxId}
                aria-haspopup="listbox"
                onClick={() => {
                    if (open) {
                        closeDropdown(false);
                    } else {
                        setOpen(true);
                    }
                }}
                onKeyDown={handleTriggerKeyDown}
                className={cn(
                    'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-2 text-left text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:hover:bg-input/50',
                    !displayLabel && 'text-muted-foreground',
                    className,
                )}
            >
                <span className="truncate">{displayLabel ?? placeholder}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground opacity-50" />
            </button>

            {open && (
                <div className="absolute top-full left-0 z-50 mt-1 w-full overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md">
                    <div className="flex items-center gap-2 border-b px-3 py-2">
                        <Search className="size-4 shrink-0 text-muted-foreground" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setHighlightedIndex(0);
                            }}
                            onKeyDown={handleSearchKeyDown}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    setHighlightedIndex(0);
                                    searchInputRef.current?.focus();
                                }}
                                className="rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                title="Bersihkan pencarian"
                                aria-label="Bersihkan pencarian"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </div>

                    <div
                        id={listboxId}
                        role="listbox"
                        className="max-h-60 overflow-y-auto p-1"
                    >
                        {filteredOptions.length === 0 ? (
                            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                                {emptyMessage}
                            </div>
                        ) : (
                            filteredOptions.map((option, index) => {
                                const isSelected = option.value === value;
                                const isHighlighted =
                                    index === highlightedIndex;

                                return (
                                    <button
                                        key={option.value}
                                        ref={(element) => {
                                            optionRefs.current[index] = element;
                                        }}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onMouseEnter={() =>
                                            setHighlightedIndex(index)
                                        }
                                        onClick={() =>
                                            selectValue(option.value)
                                        }
                                        className={cn(
                                            'flex w-full cursor-default items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none select-none',
                                            isHighlighted &&
                                                'bg-accent text-accent-foreground',
                                        )}
                                    >
                                        <span className="truncate">
                                            {option.label}
                                        </span>
                                        {isSelected && (
                                            <Check className="size-4 shrink-0 text-primary" />
                                        )}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
