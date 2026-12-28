import { Link, router, usePage } from '@inertiajs/react';
import {
    Award,
    Banknote,
    Briefcase,
    Building2,
    CalendarCheck,
    CalendarRange,
    ChevronDown,
    Coins,
    Fingerprint,
    LayoutGrid,
    LogOut,
    ShieldCheck,
    Store,
    Users,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import AppLogo from '@/components/app-logo';
import { useSidebarMobile } from '@/components/app-shell';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import { dashboard, logout } from '@/routes';
import {
    index as attendances,
    monthly as attendancesMonthly,
} from '@/routes/attendances';
import { index as branches } from '@/routes/branches';
import { index as departments } from '@/routes/departments';
import { index as employees } from '@/routes/employees';
import { index as fingerprint } from '@/routes/fingerprint';
import { index as probationKpi } from '@/routes/kpi/probation';
import { index as positions } from '@/routes/positions';
import { index as crewPayroll } from '@/routes/payroll/crew';
import { index as probationPayroll } from '@/routes/payroll/probation';
import { edit as editProfile } from '@/routes/profile';
import { index as users } from '@/routes/users';
import type { NavGroup, NavItem } from '@/types';

const navGroups: NavGroup[] = [
    {
        label: 'Utama',
        items: [
            {
                title: 'Dashboard',
                href: dashboard(),
                icon: LayoutGrid,
                permission: 'dashboard.view',
            },
        ],
    },
    {
        label: 'Operasional',
        items: [
            {
                title: 'Karyawan',
                href: employees(),
                icon: Users,
                level: 3,
                permission: 'employees.view',
            },
            {
                title: 'Absensi',
                href: attendances(),
                icon: CalendarCheck,
                level: 3,
                children: [
                    {
                        title: 'Absensi Harian',
                        href: attendances(),
                        icon: CalendarCheck,
                        level: 3,
                        permission: 'attendances.daily.view',
                    },
                    {
                        title: 'Absensi Bulanan',
                        href: attendancesMonthly(),
                        icon: CalendarRange,
                        level: 3,
                        permission: 'attendances.monthly.view',
                    },
                ],
            },
            {
                title: 'KPI Probation',
                href: probationKpi(),
                icon: Award,
                level: 3,
                permission: 'kpi.probation.view',
            },
        ],
    },
    {
        label: 'Penggajian',
        items: [
            {
                title: 'Gaji',
                href: crewPayroll(),
                icon: Wallet,
                level: 3,
                children: [
                    {
                        title: 'Probation',
                        href: probationPayroll(),
                        icon: Coins,
                        level: 3,
                        permission: 'payroll.probation.view',
                    },
                    {
                        title: 'Crew',
                        href: crewPayroll(),
                        icon: Banknote,
                        level: 3,
                        permission: 'payroll.crew.view',
                    },
                ],
            },
        ],
    },
    {
        label: 'Master & Sistem',
        items: [
            {
                title: 'Data Organisasi',
                href: branches(),
                icon: Building2,
                level: 3,
                children: [
                    {
                        title: 'Toko',
                        href: branches(),
                        icon: Store,
                        level: 3,
                        permission: 'branches.view',
                    },
                    {
                        title: 'Divisi',
                        href: departments(),
                        icon: Building2,
                        level: 3,
                        permission: 'departments.view',
                    },
                    {
                        title: 'Jabatan',
                        href: positions(),
                        icon: Briefcase,
                        level: 3,
                        permission: 'positions.view',
                    },
                ],
            },
            {
                title: 'Mesin Fingerprint',
                href: fingerprint(),
                icon: Fingerprint,
                level: 3,
                permission: 'fingerprint.view',
            },
            {
                title: 'Hak Akses',
                href: users(),
                icon: ShieldCheck,
                exactLevel: 3,
            },
        ],
    },
];

function SidebarNav({
    expanded,
    variant = 'sidebar',
    onNavigate,
}: {
    expanded: boolean;
    variant?: 'sidebar' | 'dropdown';
    onNavigate?: () => void;
}) {
    const isDropdown = variant === 'dropdown';
    const { auth } = usePage().props;
    const { isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl();

    const canView = (item: NavItem) => {
        if (item.exactLevel !== undefined) {
            return auth.user?.level === item.exactLevel;
        }

        const levelOk =
            item.level === undefined ||
            (auth.user?.level != null && auth.user.level <= item.level);

        if (!levelOk) {
            return false;
        }

        if (item.permission !== undefined) {
            if (auth.user?.level == null || auth.user.level > 3) {
                return true;
            }

            return (auth.user.allowed_pages ?? []).includes(item.permission);
        }

        return true;
    };

    const visibleGroups = navGroups
        .map((group) => ({
            ...group,
            items: group.items
                .filter(canView)
                .map((item) => ({
                    ...item,
                    children: item.children?.filter(canView),
                }))
                .filter((item) => !item.children || item.children.length > 0),
        }))
        .filter((group) => group.items.length > 0);

    const visibleItems = visibleGroups.flatMap((group) => group.items);

    const [openGroups, setOpenGroups] = useState<string[]>(() =>
        visibleItems
            .filter((item) =>
                item.children?.some((child) =>
                    isCurrentOrParentUrl(child.href),
                ),
            )
            .map((item) => item.title),
    );

    const toggleGroup = (title: string) => {
        setOpenGroups((current) =>
            current.includes(title)
                ? current.filter((item) => item !== title)
                : [...current, title],
        );
    };

    const renderNavItem = (item: NavItem) => {
        const Icon = item.icon;
        const children = item.children ?? [];
        const groupActive = children.some((child) =>
            isCurrentOrParentUrl(child.href),
        );
        const active = groupActive || isCurrentOrParentUrl(item.href);
        const open = openGroups.includes(item.title);
        const rowActiveClass = isDropdown
            ? 'bg-gray-100/80 font-semibold text-gray-900 dark:bg-zinc-800/70 dark:text-zinc-100'
            : 'bg-gray-100 font-semibold text-gray-900 shadow-sm dark:bg-zinc-800/70 dark:text-zinc-100';
        const rowInactiveClass = isDropdown
            ? 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-zinc-300 dark:hover:bg-zinc-900/40 dark:hover:text-zinc-100'
            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800 dark:text-zinc-400 dark:hover:bg-zinc-900/40 dark:hover:text-zinc-200';

        if (children.length > 0) {
            return (
                <div
                    key={item.title}
                    className={cn(!isDropdown && 'flex flex-col gap-0.5')}
                >
                    <button
                        type="button"
                        title={item.title}
                        aria-expanded={open}
                        onClick={() => toggleGroup(item.title)}
                        className={cn(
                            'flex h-11 w-full items-center overflow-hidden transition-colors',
                            isDropdown
                                ? 'gap-3 px-4'
                                : expanded
                                  ? 'gap-3 rounded-2xl px-3'
                                  : 'justify-center rounded-2xl px-0',
                            active ? rowActiveClass : rowInactiveClass,
                        )}
                    >
                        <span className="flex w-[18px] shrink-0 justify-center">
                            {Icon && <Icon className="size-[18px]" />}
                        </span>
                        {(expanded || isDropdown) && (
                            <>
                                <span className="flex-1 truncate text-left text-sm font-semibold whitespace-nowrap">
                                    {item.title}
                                </span>
                                <ChevronDown
                                    className={cn(
                                        'size-4 shrink-0 transition-transform',
                                        open && 'rotate-180',
                                    )}
                                />
                            </>
                        )}
                    </button>

                    {(expanded || isDropdown) && open && (
                        <div
                            className={cn(
                                isDropdown
                                    ? 'flex flex-col divide-y divide-gray-100/80 border-t border-gray-100/80 bg-muted/20 dark:divide-zinc-800/60 dark:border-zinc-800/60 dark:bg-zinc-900/30'
                                    : 'flex flex-col gap-0.5',
                            )}
                        >
                            {children.map((child) => {
                                const ChildIcon = child.icon;
                                const childActive = isCurrentUrl(child.href);

                                return (
                                    <Link
                                        key={child.title}
                                        href={child.href}
                                        prefetch
                                        title={child.title}
                                        onClick={onNavigate}
                                        className={cn(
                                            'flex h-10 items-center gap-3 overflow-hidden transition-colors',
                                            isDropdown
                                                ? 'pr-4 pl-10'
                                                : 'rounded-xl pr-3 pl-9',
                                            childActive
                                                ? rowActiveClass
                                                : rowInactiveClass,
                                        )}
                                    >
                                        <span className="flex w-[18px] shrink-0 justify-center">
                                            {ChildIcon && (
                                                <ChildIcon className="size-4" />
                                            )}
                                        </span>
                                        <span className="truncate text-sm font-semibold whitespace-nowrap">
                                            {child.title}
                                        </span>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>
            );
        }

        return (
            <Link
                key={item.title}
                href={item.href}
                prefetch
                title={item.title}
                onClick={onNavigate}
                className={cn(
                    'flex h-11 items-center overflow-hidden transition-colors',
                    isDropdown
                        ? 'gap-3 px-4'
                        : expanded
                          ? 'gap-3 rounded-2xl px-3'
                          : 'justify-center rounded-2xl px-0',
                    active ? rowActiveClass : rowInactiveClass,
                )}
            >
                <span className="flex w-[18px] shrink-0 justify-center">
                    {Icon && <Icon className="size-[18px]" />}
                </span>
                {(expanded || isDropdown) && (
                    <span className="truncate text-sm font-semibold whitespace-nowrap">
                        {item.title}
                    </span>
                )}
            </Link>
        );
    };

    return (
        <nav
            className={cn(
                isDropdown
                    ? 'flex flex-col divide-y divide-gray-100 dark:divide-zinc-800/80'
                    : 'flex flex-1 flex-col gap-0.5 overflow-x-hidden overflow-y-auto px-2',
            )}
        >
            {visibleGroups.map((group, groupIndex) => (
                <div
                    key={group.label}
                    className={cn(
                        isDropdown
                            ? 'flex flex-col divide-y divide-gray-100 dark:divide-zinc-800/80'
                            : 'flex flex-col gap-0.5',
                    )}
                >
                    {expanded || isDropdown ? (
                        <div
                            className={cn(
                                isDropdown
                                    ? 'bg-muted/40 px-4 py-1.5 text-[10px] font-bold tracking-wider text-muted-foreground uppercase'
                                    : cn(
                                          'px-3 pb-1 text-[10px] font-bold tracking-wider text-gray-400 uppercase dark:text-zinc-500',
                                          groupIndex === 0
                                              ? 'pt-0.5'
                                              : 'pt-2.5',
                                      ),
                            )}
                        >
                            {group.label}
                        </div>
                    ) : (
                        groupIndex > 0 && (
                            <hr className="mx-2 my-1 border-gray-100 dark:border-zinc-800" />
                        )
                    )}
                    {group.items.map(renderNavItem)}
                </div>
            ))}
        </nav>
    );
}

function SidebarFooter({
    expanded,
    variant = 'sidebar',
    onNavigate,
}: {
    expanded: boolean;
    variant?: 'sidebar' | 'dropdown';
    onNavigate?: () => void;
}) {
    const { auth } = usePage().props;
    const getInitials = useInitials();
    const user = auth.user;

    if (!user) {
        return null;
    }

    if (variant === 'dropdown') {
        return (
            <div className="flex flex-col divide-y divide-gray-100 border-t border-gray-100 dark:divide-zinc-800/80 dark:border-zinc-800/80">
                <Link
                    href={editProfile()}
                    title="Profil"
                    onClick={onNavigate}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-gray-50 dark:hover:bg-zinc-900/40"
                >
                    <Avatar className="size-8 shrink-0 overflow-hidden rounded-full border-2 border-gray-200 bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800">
                        <AvatarImage src={user.avatar} alt={user.name} />
                        <AvatarFallback className="rounded-full bg-slate-100 text-[10px] font-black text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {getInitials(user.name)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-xs leading-tight font-bold text-gray-800 dark:text-zinc-200">
                            {user.name}
                        </p>
                        <p className="truncate text-[10px] leading-tight text-gray-400 dark:text-zinc-500">
                            {user.email}
                        </p>
                    </div>
                </Link>

                <Link
                    href={logout()}
                    as="button"
                    title="Keluar"
                    onClick={() => {
                        onNavigate?.();
                        router.flushAll();
                    }}
                    className="flex h-11 w-full items-center gap-3 px-4 text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/20"
                >
                    <span className="flex w-[18px] shrink-0 justify-center">
                        <LogOut className="size-[18px]" />
                    </span>
                    <span className="text-sm font-semibold whitespace-nowrap">
                        Keluar
                    </span>
                </Link>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-0.5 px-2 pt-2">
            <hr className="mx-1 mb-2 border-gray-100 dark:border-zinc-800" />

            <Link
                href={logout()}
                as="button"
                title="Keluar"
                onClick={() => {
                    onNavigate?.();
                    router.flushAll();
                }}
                className={cn(
                    'flex h-11 w-full items-center overflow-hidden rounded-2xl text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-rose-950/20',
                    expanded ? 'gap-3 px-3' : 'justify-center px-0',
                )}
            >
                <span className="flex w-[18px] shrink-0 justify-center">
                    <LogOut className="size-[18px]" />
                </span>
                {expanded && (
                    <span className="text-sm font-semibold whitespace-nowrap">
                        Keluar
                    </span>
                )}
            </Link>

            <Link
                href={editProfile()}
                title="Profil"
                onClick={onNavigate}
                className={cn(
                    'flex h-11 items-center overflow-hidden rounded-2xl transition-colors hover:bg-gray-50 dark:hover:bg-zinc-900/40',
                    expanded ? 'gap-3 px-3' : 'justify-center px-0',
                )}
            >
                <Avatar className="size-8 shrink-0 overflow-hidden rounded-full border-2 border-gray-200 bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="rounded-full bg-slate-100 text-[10px] font-black text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {getInitials(user.name)}
                    </AvatarFallback>
                </Avatar>
                {expanded && (
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-xs leading-tight font-bold text-gray-800 dark:text-zinc-200">
                            {user.name}
                        </p>
                        <p className="truncate text-[10px] leading-tight text-gray-400 dark:text-zinc-500">
                            {user.email}
                        </p>
                    </div>
                )}
            </Link>
        </div>
    );
}

export function AppSidebar() {
    const [expanded, setExpanded] = useState(false);
    const { mobileOpen, setMobileOpen } = useSidebarMobile();

    const closeMobile = () => setMobileOpen(false);

    return (
        <>
            <aside
                onMouseEnter={() => setExpanded(true)}
                onMouseLeave={() => setExpanded(false)}
                style={{ width: expanded ? 216 : 68 }}
                className="hidden h-full shrink-0 flex-col overflow-hidden rounded-[28px] border border-gray-200/80 bg-white py-4 shadow-md transition-[width] duration-300 ease-in-out md:flex dark:border-zinc-800 dark:bg-zinc-950"
            >
                <div
                    className={cn(
                        'mb-2 flex items-center',
                        expanded ? 'px-5' : 'justify-center px-3',
                    )}
                >
                    <Link
                        href={dashboard()}
                        prefetch
                        title="Dashboard"
                        className="flex min-w-0 items-center overflow-hidden"
                    >
                        <AppLogo collapsed={!expanded} />
                    </Link>
                </div>

                <hr className="mx-3 mb-3 border-gray-100 dark:border-zinc-800" />

                <SidebarNav expanded={expanded} />

                <SidebarFooter expanded={expanded} />
            </aside>

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetContent
                    side="top"
                    className="max-h-[85svh] w-full gap-0 overflow-hidden rounded-b-2xl border-b border-gray-200 bg-white p-0 dark:border-zinc-800 dark:bg-zinc-950"
                >
                    <SheetHeader className="sr-only">
                        <SheetTitle>Menu</SheetTitle>
                        <SheetDescription>
                            Navigasi utama aplikasi
                        </SheetDescription>
                    </SheetHeader>

                    <div className="flex max-h-[85svh] flex-col">
                        <div className="flex h-14 shrink-0 items-center border-b border-gray-100/80 px-4 pr-12 dark:border-zinc-800/80">
                            <AppLogo />
                        </div>

                        <div className="flex-1 overflow-y-auto">
                            <SidebarNav
                                expanded
                                variant="dropdown"
                                onNavigate={closeMobile}
                            />
                            <SidebarFooter
                                expanded
                                variant="dropdown"
                                onNavigate={closeMobile}
                            />
                        </div>
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}
