import { router } from '@inertiajs/react';
import { ArrowLeft, Menu } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSidebarMobile } from '@/components/app-shell';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { dashboard } from '@/routes';

export function AppSidebarHeader({
    headerActions,
    pageTitle,
    pageDescription,
}: {
    headerActions?: ReactNode;
    pageTitle?: string;
    pageDescription?: string;
}) {
    const { setMobileOpen } = useSidebarMobile();
    const { isCurrentUrl } = useCurrentUrl();
    const showBackButton = !isCurrentUrl(dashboard());

    const handleBack = () => {
        if (window.history.length > 1) {
            window.history.back();

            return;
        }

        router.visit(dashboard().url);
    };

    return (
        <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-gray-200/60 px-4 py-2 transition-colors md:h-[72px] md:flex-nowrap md:justify-start md:py-0 dark:border-zinc-800/60">
            <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
                <Button
                    variant="ghost"
                    size="icon"
                    className="-ml-2 shrink-0 md:hidden"
                    title="Buka menu"
                    aria-label="Buka menu"
                    onClick={() => setMobileOpen(true)}
                >
                    <Menu />
                </Button>
                {showBackButton && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="hidden size-8 shrink-0 md:-ml-2 md:inline-flex"
                        title="Kembali"
                        aria-label="Kembali"
                        onClick={handleBack}
                    >
                        <ArrowLeft className="size-4" />
                    </Button>
                )}
                {pageTitle && (
                    <div className="min-w-0">
                        <h1 className="truncate text-base leading-tight font-bold tracking-tight text-gray-800 md:text-lg dark:text-zinc-100">
                            {pageTitle}
                        </h1>
                        {pageDescription && (
                            <p className="mt-0.5 hidden truncate text-[10px] font-semibold tracking-wide text-gray-400 md:block dark:text-zinc-500">
                                {pageDescription}
                            </p>
                        )}
                    </div>
                )}
            </div>
            <div className="flex max-w-full flex-wrap items-center justify-end gap-1 md:ml-auto md:max-w-none md:shrink-0 md:flex-nowrap">
                {headerActions}
                <ThemeToggle />
            </div>
        </header>
    );
}
