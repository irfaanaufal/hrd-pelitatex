import { Plus } from 'lucide-react';
import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

type PageActions = {
    create?: () => void;
    secondary?: () => void;
};

type PageActionsStore = {
    current: PageActions;
};

const PageActionsContext = createContext<PageActionsStore | null>(null);

function usePageActionsStore() {
    const store = useContext(PageActionsContext);

    if (!store) {
        throw new Error('PageActionsProvider is missing.');
    }

    return store;
}

export function PageActionsProvider({ children }: { children: ReactNode }) {
    const store = useRef<PageActions>({});

    return (
        <PageActionsContext.Provider value={store}>
            {children}
        </PageActionsContext.Provider>
    );
}

export function useRegisterPageCreate(create: () => void) {
    const store = usePageActionsStore();

    useEffect(() => {
        store.current.create = create;
    }, [store, create]);

    useEffect(() => {
        return () => {
            store.current.create = undefined;
        };
    }, [store]);
}

export function useRegisterPageSecondaryAction(action: () => void) {
    const store = usePageActionsStore();

    useEffect(() => {
        store.current.secondary = action;
    }, [store, action]);

    useEffect(() => {
        return () => {
            store.current.secondary = undefined;
        };
    }, [store]);
}

export function PageCreateButton({ label }: { label: string }) {
    const store = usePageActionsStore();

    return (
        <Button
            type="button"
            size="icon"
            title={label}
            aria-label={label}
            className="fixed right-5 bottom-5 z-40 size-12 rounded-full bg-black text-white shadow-lg hover:bg-neutral-800 md:static md:size-9 md:rounded-md md:shadow-none dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
            onClick={() => store.current.create?.()}
        >
            <Plus className="size-5 md:size-4" />
        </Button>
    );
}

export function PageSecondaryButton({
    label,
    icon,
}: {
    label: string;
    icon: ReactNode;
}) {
    const store = usePageActionsStore();

    return (
        <Button
            type="button"
            variant="outline"
            size="icon"
            title={label}
            aria-label={label}
            onClick={() => store.current.secondary?.()}
        >
            {icon}
        </Button>
    );
}
