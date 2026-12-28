import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

export function usePermissions() {
    const { auth } = usePage().props;
    const allowedPages = auth.user?.allowed_pages ?? [];
    const level = auth.user?.level;

    const can = (permission: string): boolean => {
        if (level == null || level > 3) {
            return false;
        }

        return allowedPages.includes(permission);
    };

    return {
        can,
        allowedPages,
    };
}

export function Can({
    permission,
    children,
}: {
    permission: string;
    children: ReactNode;
}) {
    const { can } = usePermissions();

    if (!can(permission)) {
        return null;
    }

    return <>{children}</>;
}
