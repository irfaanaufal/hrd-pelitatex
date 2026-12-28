import type { ReactNode } from 'react';

export type AppLayoutProps = {
    children: ReactNode;
    headerActions?: ReactNode;
    pageTitle?: string;
    pageDescription?: string;
};

export type AppVariant = 'header' | 'sidebar';

export type FlashToast = {
    type: 'success' | 'info' | 'warning' | 'error';
    message: string;
};

export type AuthLayoutProps = {
    children?: ReactNode;
    variant?: 'simple' | 'split';
    name?: string;
    title?: string;
    description?: string;
};
