import { Inbox } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { TableCell, TableRow } from '@/components/ui/table';

export function EmptyState({
    title = 'Belum ada data',
    description,
    icon: Icon = Inbox,
    action,
}: {
    title?: string;
    description?: string;
    icon?: LucideIcon;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                <Icon className="size-6 text-muted-foreground" />
            </div>
            <div className="space-y-1">
                <p className="font-medium">{title}</p>
                {description && (
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {action}
        </div>
    );
}

export function TableEmptyRow({
    colSpan,
    message = 'Belum ada data.',
}: {
    colSpan: number;
    message?: string;
}) {
    return (
        <TableRow>
            <TableCell
                colSpan={colSpan}
                className="h-24 text-center text-muted-foreground"
            >
                {message}
            </TableCell>
        </TableRow>
    );
}

export function TableFillerRows({
    count,
    colSpan,
    rowHeight,
    renderCells,
}: {
    count: number;
    colSpan: number;
    rowHeight: number | null;
    renderCells?: () => ReactNode;
}) {
    if (count <= 0) {
        return null;
    }

    return Array.from({ length: count }, (_, index) => (
        <TableRow
            key={`filler-${index}`}
            aria-hidden="true"
            style={
                rowHeight !== null ? { height: `${rowHeight}px` } : undefined
            }
            className="pointer-events-none hover:bg-transparent"
        >
            {renderCells ? (
                renderCells()
            ) : (
                <TableCell colSpan={colSpan} className="p-0">
                    &nbsp;
                </TableCell>
            )}
        </TableRow>
    ));
}
