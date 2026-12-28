import { usePage } from '@inertiajs/react';

import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo({
    collapsed = false,
}: {
    collapsed?: boolean;
}) {
    const { name } = usePage().props;

    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex aspect-square size-6 shrink-0 items-center justify-center">
                <AppLogoIcon className="size-6 object-contain" />
            </div>
            {!collapsed && (
                <div className="grid min-w-0 flex-1 text-left text-sm">
                    <span className="truncate leading-tight font-semibold">
                        {name}
                    </span>
                </div>
            )}
        </div>
    );
}
