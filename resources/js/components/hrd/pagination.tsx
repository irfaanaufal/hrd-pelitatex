import { router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Paginated } from '@/types/hrd';

type PageItem = number | 'ellipsis';

function buildPageItems(currentPage: number, lastPage: number): PageItem[] {
    if (lastPage <= 1) {
        return [1];
    }

    const pages = new Set<number>([1, lastPage]);

    for (
        let page = Math.max(1, currentPage - 1);
        page <= Math.min(lastPage, currentPage + 1);
        page++
    ) {
        pages.add(page);
    }

    if (currentPage <= 2) {
        pages.add(Math.min(2, lastPage));
    }

    if (currentPage >= lastPage - 1) {
        pages.add(Math.max(1, lastPage - 1));
    }

    const sorted = Array.from(pages).sort((a, b) => a - b);
    const items: PageItem[] = [];

    for (const page of sorted) {
        const previous = items[items.length - 1];

        if (typeof previous === 'number') {
            if (page - previous === 2) {
                items.push(previous + 1);
            } else if (page - previous > 2) {
                items.push('ellipsis');
            }
        }

        items.push(page);
    }

    return items;
}

function toRelativePageUrl(rawUrl: string | null): string | null {
    if (!rawUrl) {
        return null;
    }

    if (typeof window === 'undefined') {
        return rawUrl;
    }

    try {
        const parsed = new URL(rawUrl, window.location.origin);

        return `${parsed.pathname}${parsed.search}`;
    } catch {
        return rawUrl;
    }
}

function buildPageUrl<T>(paginator: Paginated<T>, page: number): string {
    const base = paginator.first_page_url ?? paginator.path;

    if (typeof window === 'undefined') {
        return `${paginator.path}?page=${page}`;
    }

    try {
        const parsed = new URL(base, window.location.origin);
        parsed.searchParams.set('page', String(page));

        return `${parsed.pathname}${parsed.search}`;
    } catch {
        return `${paginator.path}?page=${page}`;
    }
}

export function Pagination<T>({
    paginator,
    only,
}: {
    paginator: Paginated<T>;
    only?: string[];
}) {
    const [loading, setLoading] = useState(false);

    if (paginator.total === 0) {
        return null;
    }

    const from = paginator.from ?? 0;
    const to = paginator.to ?? 0;
    const prevUrl = toRelativePageUrl(paginator.prev_page_url);
    const nextUrl = toRelativePageUrl(paginator.next_page_url);
    const pageItems = buildPageItems(
        paginator.current_page,
        paginator.last_page,
    );

    const visitPage = (url: string | null) => {
        if (!url || loading) {
            return;
        }

        router.get(
            url,
            {},
            {
                preserveState: true,
                preserveScroll: true,
                showProgress: false,
                ...(only ? { only } : {}),
                onStart: () => setLoading(true),
                onFinish: () => setLoading(false),
            },
        );
    };

    return (
        <div className="flex flex-col items-center gap-2.5 border-t px-4 py-3 text-center sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:text-left">
            <p className="text-sm text-muted-foreground">
                Menampilkan {from}-{to} dari {paginator.total} data
            </p>
            <div className="flex flex-wrap items-center gap-1">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-8 px-0"
                    title="Halaman sebelumnya"
                    aria-label="Halaman sebelumnya"
                    disabled={!prevUrl || loading}
                    onClick={() => visitPage(prevUrl)}
                >
                    <ChevronLeft />
                </Button>

                {pageItems.map((item, index) => {
                    if (item === 'ellipsis') {
                        return (
                            <span
                                key={`ellipsis-${index}`}
                                className="px-1.5 text-sm text-muted-foreground select-none"
                            >
                                ...
                            </span>
                        );
                    }

                    const isCurrent = item === paginator.current_page;

                    return (
                        <Button
                            key={item}
                            type="button"
                            variant={isCurrent ? 'default' : 'outline'}
                            size="sm"
                            className="h-8 min-w-8 px-2.5 tabular-nums"
                            aria-current={isCurrent ? 'page' : undefined}
                            disabled={loading || isCurrent}
                            onClick={() =>
                                visitPage(buildPageUrl(paginator, item))
                            }
                        >
                            {item}
                        </Button>
                    );
                })}

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-8 px-0"
                    title="Halaman berikutnya"
                    aria-label="Halaman berikutnya"
                    disabled={!nextUrl || loading}
                    onClick={() => visitPage(nextUrl)}
                >
                    <ChevronRight />
                </Button>
            </div>
        </div>
    );
}

export function MobilePaginationCard<T>({
    paginator,
    only,
}: {
    paginator: Paginated<T>;
    only?: string[];
}) {
    if (paginator.total === 0) {
        return null;
    }

    return (
        <Card className="overflow-hidden py-0 [&>div]:border-t-0">
            <Pagination paginator={paginator} only={only} />
        </Card>
    );
}
