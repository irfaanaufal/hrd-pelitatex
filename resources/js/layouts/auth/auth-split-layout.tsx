import { ThemeToggle } from '@/components/theme-toggle';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="relative grid min-h-svh lg:grid-cols-3">
            <div className="relative hidden h-full overflow-hidden bg-zinc-950 lg:col-span-2 lg:block dark:border-r">
                <img
                    src="/images/login-hero.jpeg"
                    alt="Pelitatex HRD"
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-zinc-950/35 via-zinc-950/10 to-zinc-950/15" />
                <div className="pointer-events-none absolute top-7 left-8 z-10 select-none">
                    <span className="text-lg font-bold tracking-[0.18em] text-white uppercase drop-shadow-md">
                        HR PELITATEX
                    </span>
                </div>
            </div>

            <div className="relative flex min-h-svh w-full flex-col justify-center overflow-hidden bg-gradient-to-br from-zinc-100 via-white to-rose-50/60 px-5 py-8 sm:px-10 lg:px-8 xl:px-12 dark:from-zinc-950 dark:via-zinc-950 dark:to-rose-950/20">
                <img
                    src="/images/login-hero.jpeg"
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-cover lg:hidden"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/55 via-zinc-950/45 to-zinc-950/75 lg:hidden" />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -right-20 hidden size-72 rounded-full bg-rose-500/15 blur-3xl lg:block dark:bg-rose-500/20"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-20 -left-16 hidden size-64 rounded-full bg-zinc-400/20 blur-3xl lg:block dark:bg-zinc-600/15"
                />

                <ThemeToggle className="absolute top-4 right-4 z-10 border border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25 sm:top-6 sm:right-6 lg:border-0 lg:bg-transparent lg:text-foreground lg:backdrop-blur-none lg:hover:bg-accent" />

                <div className="relative z-10 mx-auto flex w-full max-w-[380px] flex-col justify-center space-y-6">
                    <div className="flex flex-col items-center gap-1.5 text-center">
                        <h1 className="text-2xl font-semibold tracking-tight text-white lg:text-foreground">
                            {title}
                        </h1>
                        {description && (
                            <p className="text-sm text-balance text-white/80 lg:text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
