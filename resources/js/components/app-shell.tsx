import {
    createContext,
    useContext,
    useState,
    type Dispatch,
    type ReactNode,
    type SetStateAction,
} from 'react';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

type SidebarMobileContextValue = {
    mobileOpen: boolean;
    setMobileOpen: Dispatch<SetStateAction<boolean>>;
};

const SidebarMobileContext = createContext<SidebarMobileContextValue | null>(
    null,
);

export function useSidebarMobile() {
    const context = useContext(SidebarMobileContext);

    if (!context) {
        throw new Error('useSidebarMobile must be used within AppShell.');
    }

    return context;
}

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const [mobileOpen, setMobileOpen] = useState(false);

    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    return (
        <SidebarMobileContext.Provider value={{ mobileOpen, setMobileOpen }}>
            <div className="flex h-svh w-full gap-0 overflow-hidden bg-[#e8e9eb] p-0 text-foreground transition-colors md:gap-4 md:p-4 dark:bg-[#0a0a0a]">
                {children}
            </div>
        </SidebarMobileContext.Provider>
    );
}
