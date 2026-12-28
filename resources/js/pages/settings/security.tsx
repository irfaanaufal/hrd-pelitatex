import { Form, Head } from '@inertiajs/react';
import { useRef } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import InputError from '@/components/input-error';
import type { Props as ManagePasskeysProps } from '@/components/manage-passkeys';
import ManagePasskeys from '@/components/manage-passkeys';
import type { Props as ManageTwoFactorProps } from '@/components/manage-two-factor';
import ManageTwoFactor from '@/components/manage-two-factor';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

// oxfmt-ignore
type Props = {
    passwordRules: string;
} & ManagePasskeysProps &
    ManageTwoFactorProps;

export default function Security(props: Props) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const hasSecurityExtras =
        (props.canManageTwoFactor ?? false) ||
        (props.canManagePasskeys ?? false);

    return (
        <>
            <Head title="Pengaturan Keamanan" />

            <div
                className={cn(
                    'grid gap-3 [&>div]:min-w-0',
                    hasSecurityExtras ? 'lg:grid-cols-2' : 'max-w-2xl',
                )}
            >
                <Card className="flex h-fit flex-col gap-0 overflow-hidden py-0">
                    <CardHeader className="gap-1 border-b py-3">
                        <CardTitle>Ubah Kata Sandi</CardTitle>
                        <CardDescription>
                            Gunakan kata sandi yang kuat agar keamanan akun Anda
                            tetap terjaga.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-4 pb-4">
                        <Form
                            {...SecurityController.update.form()}
                            options={{
                                preserveScroll: true,
                            }}
                            resetOnError={[
                                'password',
                                'password_confirmation',
                                'current_password',
                            ]}
                            resetOnSuccess
                            onError={(errors) => {
                                if (errors.password) {
                                    passwordInput.current?.focus();
                                }

                                if (errors.current_password) {
                                    currentPasswordInput.current?.focus();
                                }
                            }}
                            className="space-y-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="current_password">
                                            Kata Sandi Saat Ini
                                        </Label>

                                        <PasswordInput
                                            id="current_password"
                                            ref={currentPasswordInput}
                                            name="current_password"
                                            className="block w-full"
                                            autoComplete="current-password"
                                            placeholder="Masukkan kata sandi saat ini"
                                        />

                                        <InputError
                                            message={errors.current_password}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="password">
                                            Kata Sandi Baru
                                        </Label>

                                        <PasswordInput
                                            id="password"
                                            ref={passwordInput}
                                            name="password"
                                            className="block w-full"
                                            autoComplete="new-password"
                                            placeholder="Minimal 8 karakter"
                                            passwordrules={props.passwordRules}
                                        />

                                        <InputError message={errors.password} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="password_confirmation">
                                            Konfirmasi Kata Sandi
                                        </Label>

                                        <PasswordInput
                                            id="password_confirmation"
                                            name="password_confirmation"
                                            className="block w-full"
                                            autoComplete="new-password"
                                            placeholder="Ulangi kata sandi baru"
                                            passwordrules={props.passwordRules}
                                        />

                                        <InputError
                                            message={
                                                errors.password_confirmation
                                            }
                                        />
                                    </div>

                                    <div className="flex items-center gap-3 pt-1">
                                        <Button
                                            disabled={processing}
                                            data-test="update-password-button"
                                        >
                                            {processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Kata Sandi'}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>

                {hasSecurityExtras && (
                    <div className="flex min-w-0 flex-col gap-3">
                        <ManageTwoFactor
                            canManageTwoFactor={props.canManageTwoFactor}
                            requiresConfirmation={props.requiresConfirmation}
                            twoFactorEnabled={props.twoFactorEnabled}
                        />

                        <ManagePasskeys
                            canManagePasskeys={props.canManagePasskeys}
                            passkeys={props.passkeys}
                        />
                    </div>
                )}
            </div>
        </>
    );
}

Security.layout = () => ({
    pageTitle: 'Keamanan Akun',
    pageDescription:
        'Perbarui kata sandi dan kelola metode keamanan login Anda.',
});
