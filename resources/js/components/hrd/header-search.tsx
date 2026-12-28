import { router } from '@inertiajs/react';
import { Loader2, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const SEARCH_DEBOUNCE_MS = 300;

export function HeaderSearch({
    value,
    onSearch,
    placeholder = 'Cari...',
    label = 'Cari',
}: {
    value?: string;
    onSearch: (value: string) => void;
    placeholder?: string;
    label?: string;
}) {
    const [expanded, setExpanded] = useState(Boolean(value));
    const [query, setQuery] = useState(value ?? '');
    const [searching, setSearching] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const debounceRef = useRef<number | null>(null);
    const lastSentRef = useRef(value ?? '');
    const activeRequestRef = useRef(false);

    useEffect(() => {
        const normalized = value ?? '';
        lastSentRef.current = normalized;

        if (document.activeElement !== inputRef.current) {
            setQuery(normalized);
        }
    }, [value]);

    useEffect(() => {
        if (expanded) {
            inputRef.current?.focus();
        }
    }, [expanded]);

    useEffect(() => {
        const removeFinish = router.on('finish', () => {
            if (activeRequestRef.current) {
                activeRequestRef.current = false;
                setSearching(false);
            }
        });

        return () => {
            removeFinish();

            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
            }
        };
    }, []);

    const clearPendingDebounce = () => {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
    };

    const triggerSearch = (nextValue: string) => {
        if (nextValue === lastSentRef.current) {
            return;
        }

        lastSentRef.current = nextValue;
        activeRequestRef.current = true;
        setSearching(true);
        onSearch(nextValue);
    };

    const handleChange = (nextValue: string) => {
        setQuery(nextValue);
        clearPendingDebounce();

        debounceRef.current = window.setTimeout(() => {
            triggerSearch(nextValue.trim());
        }, SEARCH_DEBOUNCE_MS);
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        clearPendingDebounce();
        triggerSearch(query.trim());
    };

    const clear = () => {
        clearPendingDebounce();
        setQuery('');
        triggerSearch('');
        inputRef.current?.focus();
    };

    if (!expanded) {
        return (
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative"
                title={value ? `${label} (aktif: ${value})` : label}
                aria-label={label}
                onClick={() => setExpanded(true)}
            >
                <Search />
                {value && (
                    <span className="absolute top-1 right-1 size-2 rounded-full bg-primary" />
                )}
            </Button>
        );
    }

    return (
        <form
            onSubmit={submit}
            className="relative"
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    clearPendingDebounce();
                    const reset = value ?? '';
                    setQuery(reset);
                    if (!reset) {
                        setExpanded(false);
                    }
                }
            }}
        >
            {searching ? (
                <Loader2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            ) : (
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            )}
            <Input
                ref={inputRef}
                value={query}
                onChange={(event) => handleChange(event.target.value)}
                onBlur={() => {
                    if (!query.trim()) {
                        clearPendingDebounce();
                        triggerSearch('');
                        setExpanded(false);
                    }
                }}
                placeholder={placeholder}
                aria-label={label}
                className="h-9 w-36 pr-9 pl-9 sm:w-56"
            />
            {query && (
                <button
                    type="button"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
                    title="Hapus pencarian"
                    aria-label="Hapus pencarian"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={clear}
                >
                    <X className="size-4" />
                </button>
            )}
        </form>
    );
}
