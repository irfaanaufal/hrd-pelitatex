import * as React from 'react';
import { cn } from '@/lib/utils';
import type { AppVariant } from '@/types';

type Props = React.ComponentProps<'main'> & {
    variant?: AppVariant;
};

export function AppContent({
    variant = 'sidebar',
    className,
    children,
    ...props
}: Props) {
    if (variant === 'sidebar') {
        return (
            <main
                className={cn(
                    'flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-[#f5f5f7] transition-colors md:rounded-[32px] md:border md:border-gray-200/80 md:shadow-lg dark:bg-[#111111] dark:md:border-zinc-800/80',
                    className,
                )}
                {...props}
            >
                {children}
            </main>
        );
    }

    return (
        <main
            className={cn(
                'mx-auto flex h-full w-full max-w-7xl flex-1 flex-col gap-4 rounded-xl',
                className,
            )}
            {...props}
        >
            {children}
        </main>
    );
}
