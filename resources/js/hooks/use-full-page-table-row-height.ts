import { useEffect, useRef, useState } from 'react';

type UseFullPageTableRowHeightOptions = {
    rowCount: number;
    perPage: number;
    minRowHeight?: number;
};

/**
 * Computes a consistent per-row height via ResizeObserver across `perPage`
 * slots when a paginated table has data, so data and filler rows evenly reach
 * the pagination footer.
 */
export function useFullPageTableRowHeight({
    rowCount,
    perPage,
    minRowHeight = 44,
}: UseFullPageTableRowHeightOptions) {
    const [rowHeight, setRowHeight] = useState<number | null>(null);
    const tableWrapperRef = useRef<HTMLDivElement>(null);
    const hasFullPage = rowCount > 0;
    const slotCount = Math.max(rowCount, perPage);
    const emptyRowCount = hasFullPage ? Math.max(0, perPage - rowCount) : 0;

    useEffect(() => {
        const wrapper = tableWrapperRef.current;

        if (!hasFullPage || !wrapper) {
            setRowHeight(null);

            return;
        }

        const updateRowHeight = () => {
            const container = wrapper.querySelector<HTMLElement>(
                '[data-slot="table-container"]',
            );
            const scrollbarHeight = container
                ? Math.max(0, container.offsetHeight - container.clientHeight)
                : 0;
            const availableHeight = wrapper.clientHeight - scrollbarHeight;
            const theadHeight =
                wrapper.querySelector('thead')?.getBoundingClientRect()
                    .height ?? 40;

            if (availableHeight <= theadHeight) {
                return;
            }

            const nextHeight = Math.floor(
                (availableHeight - theadHeight - 1) / slotCount,
            );

            setRowHeight(Math.max(minRowHeight, nextHeight));
        };

        updateRowHeight();

        const observer = new ResizeObserver(updateRowHeight);
        observer.observe(wrapper);

        const tableContainer = wrapper.querySelector<HTMLElement>(
            '[data-slot="table-container"]',
        );
        if (tableContainer) {
            observer.observe(tableContainer);
        }

        return () => observer.disconnect();
    }, [hasFullPage, slotCount, minRowHeight]);

    return {
        tableWrapperRef,
        hasFullPage,
        rowHeight,
        emptyRowCount,
    };
}
