import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type StatusKind = 'employee' | 'employment' | 'attendance' | 'leave';

type StatusConfig = {
    label: string;
    className: string;
};

const statusMaps: Record<StatusKind, Record<string, StatusConfig>> = {
    employee: {
        active: {
            label: 'Aktif',
            className:
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
        },
        inactive: {
            label: 'Nonaktif',
            className:
                'bg-neutral-100 text-neutral-600 dark:bg-neutral-500/15 dark:text-neutral-400',
        },
        resigned: {
            label: 'Resign',
            className:
                'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
        },
    },
    employment: {
        permanent: {
            label: 'Tetap',
            className:
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
        },
        probation: {
            label: 'Probation',
            className:
                'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
        },
        crew: {
            label: 'Crew',
            className:
                'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400',
        },
    },
    attendance: {
        present: {
            label: 'Hadir',
            className:
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
        },
        late: {
            label: 'Terlambat',
            className:
                'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
        },
        wfh: {
            label: 'WFH',
            className:
                'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400',
        },
        absent: {
            label: 'Alpha',
            className:
                'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
        },
        leave: {
            label: 'Izin',
            className:
                'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
        },
        sick: {
            label: 'Sakit',
            className:
                'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400',
        },
        holiday: {
            label: 'Libur',
            className:
                'bg-neutral-100 text-neutral-600 dark:bg-neutral-500/15 dark:text-neutral-400',
        },
    },
    leave: {
        pending: {
            label: 'Menunggu',
            className:
                'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
        },
        approved: {
            label: 'Disetujui',
            className:
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
        },
        rejected: {
            label: 'Ditolak',
            className:
                'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
        },
    },
};

export function statusLabel(kind: StatusKind, value: string): string {
    return statusMaps[kind][value]?.label ?? value;
}

export function StatusBadge({
    kind,
    value,
    className,
}: {
    kind: StatusKind;
    value: string;
    className?: string;
}) {
    const config = statusMaps[kind][value];

    return (
        <Badge
            variant="outline"
            className={cn('border-transparent', config?.className, className)}
        >
            {config?.label ?? value}
        </Badge>
    );
}
