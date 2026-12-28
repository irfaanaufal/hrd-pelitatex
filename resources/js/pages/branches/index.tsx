import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDeleteDialog } from '@/components/hrd/confirm-delete-dialog';
import { EditDeleteButtons } from '@/components/hrd/edit-delete-buttons';
import {
    EmptyState,
    TableEmptyRow,
    TableFillerRows,
} from '@/components/hrd/empty-state';
import { HeaderSearch } from '@/components/hrd/header-search';
import {
    PageCreateButton,
    useRegisterPageCreate,
} from '@/components/hrd/page-actions';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
import { TimeInput } from '@/components/hrd/time-input';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { Can, usePermissions } from '@/hooks/use-permissions';
import { applyAjaxFilters } from '@/lib/filters';
import { formatTime, toTimeInput } from '@/lib/format';
import { cn } from '@/lib/utils';
import { destroy, index as branches, store, update } from '@/routes/branches';
import type { Branch, Paginated } from '@/types/hrd';

type BranchFormData = {
    name: string;
    address: string;
    check_in_time: string;
    check_out_time: string;
};

type Props = {
    branches: Paginated<Branch>;
    filters: { search?: string };
};

export default function BranchesIndex({ branches: paginator }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<Branch | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);
    const [deleting, setDeleting] = useState(false);
    const { can } = usePermissions();
    const canEdit = can('branches.edit');
    const canDelete = can('branches.delete');
    const hasRowActions = canEdit || canDelete;

    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 44,
        });

    const form = useForm<BranchFormData>({
        name: '',
        address: '',
        check_in_time: '09:00',
        check_out_time: '16:45',
    });

    const openCreate = () => {
        setEditing(null);
        form.reset();
        form.clearErrors();
        setDialogOpen(true);
    };

    useRegisterPageCreate(openCreate);

    const openEdit = (branch: Branch) => {
        setEditing(branch);
        form.setData({
            name: branch.name,
            address: branch.address ?? '',
            check_in_time: toTimeInput(branch.check_in_time) || '09:00',
            check_out_time: toTimeInput(branch.check_out_time) || '16:45',
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        };

        if (editing) {
            form.put(update({ branch: editing.id }).url, options);
        } else {
            form.post(store().url, options);
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        router.delete(destroy({ branch: deleteTarget.id }).url, {
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Toko" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 pb-20 sm:p-4 sm:pb-20 md:pb-4">
                <div className="flex flex-col gap-3 md:hidden">
                    {paginator.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada toko"
                            description="Tambahkan cabang atau toko perusahaan terlebih dahulu."
                        />
                    ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {paginator.data.map((branch, index) => (
                                <Card
                                    key={branch.id}
                                    className="min-w-0 gap-0 overflow-hidden py-0"
                                >
                                    <CardContent className="flex flex-col gap-3 p-3.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate font-medium">
                                                    {(paginator.from ?? 1) +
                                                        index}
                                                    . {branch.name}
                                                </p>
                                                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                                    {branch.address ||
                                                        'Alamat belum diisi'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Masuk
                                                </p>
                                                <p className="font-medium tabular-nums">
                                                    {formatTime(
                                                        branch.check_in_time,
                                                    )}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Pulang
                                                </p>
                                                <p className="font-medium tabular-nums">
                                                    {formatTime(
                                                        branch.check_out_time,
                                                    )}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Karyawan
                                                </p>
                                                <p className="font-medium tabular-nums">
                                                    {branch.employees_count ??
                                                        0}
                                                </p>
                                            </div>
                                        </div>

                                        {hasRowActions && (
                                            <div className="border-t pt-2.5">
                                                <EditDeleteButtons
                                                    onEdit={() =>
                                                        openEdit(branch)
                                                    }
                                                    onDelete={() =>
                                                        setDeleteTarget(branch)
                                                    }
                                                    canEdit={canEdit}
                                                    canDelete={canDelete}
                                                    compact={false}
                                                />
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    <MobilePaginationCard
                        paginator={paginator}
                        only={['branches', 'filters']}
                    />
                </div>

                <Card className="hidden min-w-0 flex-1 flex-col gap-0 overflow-hidden py-0 md:flex">
                    <CardContent className="flex min-h-0 flex-1 flex-col justify-between px-0">
                        <div
                            ref={tableWrapperRef}
                            className={cn(
                                'w-full',
                                hasFullPage &&
                                    'flex min-h-0 flex-1 flex-col [&_[data-slot=table-container]]:min-h-0 [&_[data-slot=table-container]]:flex-1',
                            )}
                        >
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12 pl-4 text-center sm:w-16 sm:pl-6">
                                            No
                                        </TableHead>
                                        <TableHead>Toko</TableHead>
                                        <TableHead>Alamat</TableHead>
                                        <TableHead>Jam Masuk</TableHead>
                                        <TableHead>Jam Pulang</TableHead>
                                        <TableHead>Karyawan</TableHead>
                                        {hasRowActions && (
                                            <TableHead className="pr-4 text-right sm:pr-6">
                                                Aksi
                                            </TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginator.data.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={hasRowActions ? 7 : 6}
                                            message="Belum ada toko."
                                        />
                                    ) : (
                                        <>
                                            {paginator.data.map(
                                                (branch, index) => (
                                                    <TableRow
                                                        key={branch.id}
                                                        style={
                                                            hasFullPage &&
                                                            rowHeight !== null
                                                                ? {
                                                                      height: `${rowHeight}px`,
                                                                  }
                                                                : undefined
                                                        }
                                                        className={cn(
                                                            hasFullPage
                                                                ? '[&>td]:py-1'
                                                                : '[&>td]:py-2',
                                                        )}
                                                    >
                                                        <TableCell className="pl-4 text-center text-muted-foreground tabular-nums sm:pl-6">
                                                            {(paginator.from ??
                                                                1) + index}
                                                        </TableCell>
                                                        <TableCell className="font-medium">
                                                            {branch.name}
                                                        </TableCell>
                                                        <TableCell>
                                                            <span
                                                                className="block max-w-[360px] truncate text-muted-foreground"
                                                                title={
                                                                    branch.address ??
                                                                    undefined
                                                                }
                                                            >
                                                                {branch.address ||
                                                                    '-'}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="tabular-nums">
                                                            {formatTime(
                                                                branch.check_in_time,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="tabular-nums">
                                                            {formatTime(
                                                                branch.check_out_time,
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            {branch.employees_count ??
                                                                0}
                                                        </TableCell>
                                                        {hasRowActions && (
                                                            <TableCell className="pr-4 sm:pr-6">
                                                                <EditDeleteButtons
                                                                    onEdit={() =>
                                                                        openEdit(
                                                                            branch,
                                                                        )
                                                                    }
                                                                    onDelete={() =>
                                                                        setDeleteTarget(
                                                                            branch,
                                                                        )
                                                                    }
                                                                    canEdit={
                                                                        canEdit
                                                                    }
                                                                    canDelete={
                                                                        canDelete
                                                                    }
                                                                />
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                ),
                                            )}
                                            <TableFillerRows
                                                count={emptyRowCount}
                                                colSpan={hasRowActions ? 7 : 6}
                                                rowHeight={rowHeight}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={paginator}
                            only={['branches', 'filters']}
                        />
                    </CardContent>
                </Card>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {editing ? 'Ubah Toko' : 'Tambah Toko'}
                        </DialogTitle>
                        <DialogDescription>
                            Isi data toko di bawah ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="name">Nama</Label>
                            <Input
                                id="name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="address">Alamat</Label>
                            <Textarea
                                id="address"
                                value={form.data.address}
                                onChange={(event) =>
                                    form.setData('address', event.target.value)
                                }
                                rows={2}
                            />
                            <InputError message={form.errors.address} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="check_in_time">Jam Masuk</Label>
                                <TimeInput
                                    id="check_in_time"
                                    value={form.data.check_in_time}
                                    onChange={(value) =>
                                        form.setData('check_in_time', value)
                                    }
                                    placeholder="08:00"
                                    required
                                />
                                <InputError
                                    message={form.errors.check_in_time}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="check_out_time">
                                    Jam Pulang
                                </Label>
                                <TimeInput
                                    id="check_out_time"
                                    value={form.data.check_out_time}
                                    onChange={(value) =>
                                        form.setData('check_out_time', value)
                                    }
                                    placeholder="17:00"
                                    required
                                />
                                <InputError
                                    message={form.errors.check_out_time}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                                disabled={form.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDeleteDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
                title="Hapus toko?"
                description={`Toko "${deleteTarget?.name ?? ''}" akan dihapus permanen.`}
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

BranchesIndex.layout = (props: Props) => {
    const search = (value: string) => {
        applyAjaxFilters(branches().url, props.filters, { search: value }, [
            'branches',
            'filters',
        ]);
    };

    return {
        pageTitle: 'Toko',
        pageDescription: 'Kelola daftar toko perusahaan.',
        headerActions: (
            <>
                <Can permission="branches.create">
                    <PageCreateButton label="Tambah Toko" />
                </Can>
                <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-border md:block"
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={search}
                    placeholder="Cari nama atau alamat..."
                    label="Cari toko"
                />
            </>
        ),
    };
};
