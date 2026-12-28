import { Form } from '@inertiajs/react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);

    return (
        <Card className="flex h-fit flex-col gap-0 overflow-hidden py-0">
            <CardHeader className="gap-1 border-b py-3">
                <CardTitle>Hapus Akun</CardTitle>
                <CardDescription>
                    Hapus akun beserta seluruh data terkait secara permanen.
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 pb-4">
                <div className="space-y-4 rounded-lg border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
                    <div className="space-y-1 text-rose-700 dark:text-rose-200">
                        <p className="text-sm font-semibold">Peringatan</p>
                        <p className="text-xs leading-relaxed">
                            Tindakan ini bersifat permanen dan tidak dapat
                            dibatalkan. Pastikan Anda benar-benar yakin sebelum
                            menghapus akun.
                        </p>
                    </div>

                    <Dialog>
                        <DialogTrigger asChild>
                            <Button
                                variant="destructive"
                                data-test="delete-user-button"
                            >
                                Hapus Akun
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogTitle>
                                Yakin ingin menghapus akun Anda?
                            </DialogTitle>
                            <DialogDescription>
                                Setelah akun dihapus, seluruh data dan sesi Anda
                                akan terhapus permanen. Masukkan kata sandi
                                untuk mengonfirmasi penghapusan akun.
                            </DialogDescription>

                            <Form
                                {...ProfileController.destroy.form()}
                                options={{
                                    preserveScroll: true,
                                }}
                                onError={() => passwordInput.current?.focus()}
                                resetOnSuccess
                                className="space-y-4"
                            >
                                {({
                                    resetAndClearErrors,
                                    processing,
                                    errors,
                                }) => (
                                    <>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="password"
                                                className="sr-only"
                                            >
                                                Kata Sandi
                                            </Label>

                                            <PasswordInput
                                                id="password"
                                                name="password"
                                                ref={passwordInput}
                                                placeholder="Masukkan kata sandi"
                                                autoComplete="current-password"
                                            />

                                            <InputError
                                                message={errors.password}
                                            />
                                        </div>

                                        <DialogFooter className="gap-2">
                                            <DialogClose asChild>
                                                <Button
                                                    variant="outline"
                                                    onClick={() =>
                                                        resetAndClearErrors()
                                                    }
                                                >
                                                    Batal
                                                </Button>
                                            </DialogClose>

                                            <Button
                                                variant="destructive"
                                                disabled={processing}
                                                asChild
                                            >
                                                <button
                                                    type="submit"
                                                    data-test="confirm-delete-user-button"
                                                >
                                                    {processing
                                                        ? 'Menghapus...'
                                                        : 'Hapus Akun'}
                                                </button>
                                            </Button>
                                        </DialogFooter>
                                    </>
                                )}
                            </Form>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardContent>
        </Card>
    );
}
