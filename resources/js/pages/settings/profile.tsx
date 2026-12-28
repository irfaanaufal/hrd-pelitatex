import { Form, Head, Link, usePage } from '@inertiajs/react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { send } from '@/routes/verification';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
};

export default function Profile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const { auth } = usePage<PageProps>().props;

    return (
        <>
            <Head title="Pengaturan Profil" />

            <div className="grid gap-3 lg:grid-cols-2 [&>div]:min-w-0">
                <Card className="flex h-fit flex-col gap-0 overflow-hidden py-0">
                    <CardHeader className="gap-1 border-b py-3">
                        <CardTitle>Informasi Profil</CardTitle>
                        <CardDescription>
                            Perbarui nama lengkap dan alamat email akun Anda.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-4 pb-4">
                        <Form
                            {...ProfileController.update.form()}
                            options={{
                                preserveScroll: true,
                            }}
                            className="space-y-4"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Nama</Label>

                                        <Input
                                            id="name"
                                            className="block w-full"
                                            defaultValue={auth.user.name}
                                            name="name"
                                            required
                                            autoComplete="name"
                                            placeholder="Nama lengkap"
                                        />

                                        <InputError message={errors.name} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="email">
                                            Alamat Email
                                        </Label>

                                        <Input
                                            id="email"
                                            type="email"
                                            className="block w-full"
                                            defaultValue={auth.user.email}
                                            name="email"
                                            required
                                            autoComplete="username"
                                            placeholder="Alamat email"
                                        />

                                        <InputError message={errors.email} />
                                    </div>

                                    {mustVerifyEmail &&
                                        auth.user.email_verified_at ===
                                            null && (
                                            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                                                <p className="text-muted-foreground">
                                                    Alamat email Anda belum
                                                    terverifikasi.{' '}
                                                    <Link
                                                        href={send()}
                                                        as="button"
                                                        className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                                                    >
                                                        Klik di sini untuk
                                                        mengirim ulang email
                                                        verifikasi.
                                                    </Link>
                                                </p>

                                                {status ===
                                                    'verification-link-sent' && (
                                                    <div className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                                        Tautan verifikasi baru
                                                        telah dikirim ke alamat
                                                        email Anda.
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                    <div className="flex items-center gap-3 pt-1">
                                        <Button
                                            disabled={processing}
                                            data-test="update-profile-button"
                                        >
                                            {processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Perubahan'}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>

                <DeleteUser />
            </div>
        </>
    );
}

Profile.layout = () => ({
    pageTitle: 'Pengaturan Akun',
    pageDescription: 'Kelola informasi profil, alamat email, dan akun Anda.',
});
