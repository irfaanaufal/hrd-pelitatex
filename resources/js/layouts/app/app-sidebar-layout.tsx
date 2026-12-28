import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { PageActionsProvider } from '@/components/hrd/page-actions';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    headerActions,
    pageTitle,
    pageDescription,
}: AppLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar">
                <PageActionsProvider>
                    <AppSidebarHeader
                        headerActions={headerActions}
                        pageTitle={pageTitle}
                        pageDescription={pageDescription}
                    />
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
                        {children}
                    </div>
                </PageActionsProvider>
            </AppContent>
        </AppShell>
    );
}
