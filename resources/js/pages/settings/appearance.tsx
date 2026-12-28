import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

export default function Appearance() {
    return (
        <>
            <Head title="Pengaturan Tampilan" />

            <Card className="flex h-fit max-w-2xl flex-col gap-0 overflow-hidden py-0">
                <CardHeader className="gap-1 border-b py-3">
                    <CardTitle>Tema Tampilan</CardTitle>
                    <CardDescription>
                        Pilih tema terang, gelap, atau mengikuti pengaturan
                        sistem perangkat Anda.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 pb-4">
                    <AppearanceTabs />
                </CardContent>
            </Card>
        </>
    );
}

Appearance.layout = () => ({
    pageTitle: 'Tampilan Aplikasi',
    pageDescription: 'Sesuaikan tema warna aplikasi sesuai kenyamanan Anda.',
});
