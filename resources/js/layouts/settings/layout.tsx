import { Link } from '@inertiajs/react';
import { Palette, ShieldCheck, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

type SettingsTabItem = Omit<NavItem, 'icon'> & {
    icon: LucideIcon;
};

const settingsTabs: SettingsTabItem[] = [
    {
        title: 'Profil',
        href: edit(),
        icon: User,
    },
    {
        title: 'Keamanan',
        href: editSecurity(),
        icon: ShieldCheck,
    },
    {
        title: 'Tampilan',
        href: editAppearance(),
        icon: Palette,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3">
            <nav
                className="inline-flex w-full items-center gap-1 overflow-x-auto rounded-xl border bg-card p-1 sm:w-fit"
                aria-label="Navigasi Pengaturan"
            >
                {settingsTabs.map((item) => {
                    const active = isCurrentOrParentUrl(item.href);
                    const Icon = item.icon;

                    return (
                        <Button
                            key={toUrl(item.href)}
                            size="sm"
                            variant={active ? 'default' : 'ghost'}
                            asChild
                            className={cn(
                                'h-8 flex-1 gap-1.5 px-3 text-xs sm:flex-none',
                                !active &&
                                    'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Link href={item.href}>
                                <Icon className="size-3.5" />
                                {item.title}
                            </Link>
                        </Button>
                    );
                })}
            </nav>

            <div className="min-w-0 flex-1">{children}</div>
        </div>
    );
}
