import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

const glassInputClassName =
    'h-11 rounded-xl border-white/30 bg-white/15 text-white shadow-sm backdrop-blur-md placeholder:text-white/65 focus-visible:border-white/60 focus-visible:ring-white/25 lg:border-zinc-900/12 lg:bg-white/60 lg:text-foreground lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_4px_16px_-4px_rgba(0,0,0,0.08)] lg:backdrop-blur-xl lg:placeholder:text-muted-foreground lg:hover:bg-white/75 lg:focus-visible:border-zinc-900/30 lg:focus-visible:bg-white/85 lg:focus-visible:ring-zinc-900/10 dark:lg:border-white/15 dark:lg:bg-white/[0.07] dark:lg:text-white dark:lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_20px_-4px_rgba(0,0,0,0.45)] dark:lg:placeholder:text-zinc-400 dark:lg:hover:bg-white/[0.11] dark:lg:focus-visible:border-white/35 dark:lg:focus-visible:bg-white/[0.14] dark:lg:focus-visible:ring-white/15';

export default function Login({ status, canResetPassword }: Props) {
    return (
        <>
            <Head title="Masuk" />

            {status && (
                <div className="rounded-lg border border-emerald-300/40 bg-emerald-500/20 px-3.5 py-2.5 text-sm font-medium text-emerald-100 backdrop-blur-md lg:border-emerald-200 lg:bg-emerald-50 lg:text-emerald-700 lg:backdrop-blur-none dark:lg:border-emerald-900/60 dark:lg:bg-emerald-950/50 dark:lg:text-emerald-300">
                    {status}
                </div>
            )}

            <PasskeyVerify
                label="Masuk dengan Passkey"
                loadingLabel="Memverifikasi..."
                separator="Atau masuk dengan email"
            />

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <div className="grid gap-5">
                        <div className="grid gap-2">
                            <Label
                                htmlFor="email"
                                className="text-white lg:text-foreground"
                            >
                                Email
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoFocus
                                tabIndex={1}
                                autoComplete="email"
                                placeholder="email@pelitatex.co.id"
                                className={glassInputClassName}
                            />
                            <InputError
                                message={errors.email}
                                className="text-rose-300 lg:text-destructive"
                            />
                        </div>

                        <div className="grid gap-2">
                            <div className="flex items-center">
                                <Label
                                    htmlFor="password"
                                    className="text-white lg:text-foreground"
                                >
                                    Kata Sandi
                                </Label>
                                {canResetPassword && (
                                    <TextLink
                                        href={request()}
                                        className="ml-auto text-sm text-white/90 decoration-white/40 lg:text-foreground lg:decoration-neutral-300 dark:lg:decoration-neutral-500"
                                        tabIndex={5}
                                    >
                                        Lupa kata sandi?
                                    </TextLink>
                                )}
                            </div>
                            <PasswordInput
                                id="password"
                                name="password"
                                required
                                tabIndex={2}
                                autoComplete="current-password"
                                placeholder="Masukkan kata sandi"
                                className={glassInputClassName}
                                toggleButtonClassName="text-white/75 hover:text-white lg:text-muted-foreground lg:hover:text-foreground"
                            />
                            <InputError
                                message={errors.password}
                                className="text-rose-300 lg:text-destructive"
                            />
                        </div>

                        <div className="flex items-center space-x-2.5">
                            <Checkbox
                                id="remember"
                                name="remember"
                                tabIndex={3}
                                className="border-white/50 bg-white/15 backdrop-blur-sm data-[state=checked]:border-white data-[state=checked]:bg-white data-[state=checked]:text-zinc-950 lg:border-zinc-900/20 lg:bg-white/60 lg:backdrop-blur-md lg:data-[state=checked]:border-primary lg:data-[state=checked]:bg-primary lg:data-[state=checked]:text-primary-foreground dark:lg:border-white/25 dark:lg:bg-white/10"
                            />
                            <Label
                                htmlFor="remember"
                                className="cursor-pointer font-normal text-white lg:text-foreground"
                            >
                                Ingat saya
                            </Label>
                        </div>

                        <Button
                            type="submit"
                            className="mt-1 h-11 w-full rounded-xl bg-white/90 font-semibold text-zinc-950 shadow-lg backdrop-blur-md hover:bg-white lg:border lg:border-zinc-900/10 lg:bg-primary/90 lg:font-medium lg:text-primary-foreground lg:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.28)] lg:backdrop-blur-xl lg:hover:bg-primary dark:lg:border-white/20"
                            tabIndex={4}
                            disabled={processing}
                            data-test="login-button"
                        >
                            {processing && <Spinner />}
                            Masuk
                        </Button>
                    </div>
                )}
            </Form>
        </>
    );
}

Login.layout = {
    variant: 'split' as const,
    title: 'Masuk',
};
