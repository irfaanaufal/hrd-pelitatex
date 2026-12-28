import AuthSimpleLayout from '@/layouts/auth/auth-simple-layout';
import AuthSplitLayout from '@/layouts/auth/auth-split-layout';
import type { AuthLayoutProps } from '@/types';

export default function AuthLayout({
    variant = 'simple',
    title = '',
    description = '',
    children,
}: AuthLayoutProps) {
    const Layout = variant === 'split' ? AuthSplitLayout : AuthSimpleLayout;

    return (
        <Layout title={title} description={description}>
            {children}
        </Layout>
    );
}
