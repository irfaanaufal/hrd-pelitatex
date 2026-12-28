import { router } from '@inertiajs/react';

export function applyAjaxFilters(
    url: string,
    currentFilters: Record<string, string | undefined>,
    nextFilters: Record<string, string | undefined>,
    only?: string[],
): void {
    const params: Record<string, string> = {};

    Object.entries({ ...currentFilters, ...nextFilters }).forEach(
        ([key, value]) => {
            if (key === 'page') {
                return;
            }

            if (value) {
                params[key] = String(value);
            }
        },
    );

    router.get(url, params, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        showProgress: false,
        ...(only ? { only } : {}),
    });
}
