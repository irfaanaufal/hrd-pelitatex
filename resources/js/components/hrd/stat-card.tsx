import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Tone = 'default' | 'success' | 'warning' | 'danger' | 'info';

const toneClasses: Record<Tone, string> = {
    default: 'bg-muted text-foreground',
    success:
        'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    warning:
        'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    danger: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
    info: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
};

export function StatCard({
    title,
    value,
    description,
    icon: Icon,
    tone = 'default',
}: {
    title: string;
    value: number | string;
    description?: string;
    icon?: LucideIcon;
    tone?: Tone;
}) {
    return (
        <Card className="min-w-0 gap-0 py-2.5 sm:py-3">
            <CardContent className="flex items-center gap-2.5 px-3 sm:gap-3.5 sm:px-6">
                {Icon && (
                    <div
                        className={cn(
                            'flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-10',
                            toneClasses[tone],
                        )}
                    >
                        <Icon className="size-4 sm:size-5" />
                    </div>
                )}
                <div className="min-w-0">
                    <p className="truncate text-xs text-muted-foreground sm:text-sm">
                        {title}
                    </p>
                    <p className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
                        {value}
                    </p>
                    {description && (
                        <p className="truncate text-xs text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
