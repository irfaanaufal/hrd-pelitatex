import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import type { AppLayoutProps } from '@/types';

export default function AppLayout({
    headerActions,
    pageTitle,
    pageDescription,
    children,
}: AppLayoutProps) {
    return (
        <AppLayoutTemplate
            headerActions={headerActions}
            pageTitle={pageTitle}
            pageDescription={pageDescription}
        >
            {children}
        </AppLayoutTemplate>
    );
}
