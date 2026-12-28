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
import { FilterPopover } from '@/components/hrd/filter-popover';
import { HeaderSearch } from '@/components/hrd/header-search';
import {
    PageCreateButton,
    useRegisterPageCreate,
} from '@/components/hrd/page-actions';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useFullPageTableRowHeight } from '@/hooks/use-full-page-table-row-height';
import { Can, usePermissions } from '@/hooks/use-permissions';
import { applyAjaxFilters } from '@/lib/filters';
import { cn } from '@/lib/utils';
import {
    destroy,
    index as departments,
    store,
    update,
} from '@/routes/departments';
import type { BranchOption, Department, Paginated } from '@/types/hrd';

type DepartmentFormData = {
    branch_id: string;
    name: string;
};

type Props = {
    departments: Paginated<Department>;
    filters: { search?: string; branch_id?: string };
    branches: BranchOption[];
};

export default function DepartmentsIndex({
    departments: paginator,
    branches,
}: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<Department | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
    const [deleting, setDeleting] = useState(false);
    const { can } = usePermissions();
    const canEdit = can('departments.edit');
    const canDelete = can('departments.delete');
    const hasRowActions = canEdit || canDelete;

    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 44,
        });

    const form = useForm<DepartmentFormData>({
        branch_id: '',
        name: '',
    });

    const openCreate = () => {
        setEditing(null);
        form.reset();
        form.clearErrors();
        setDialogOpen(true);
    };

    useRegisterPageCreate(openCreate);

    const openEdit = (department: Department) => {
        setEditing(department);
        form.setData({
            branch_id: department.branch_id ? String(department.branch_id) : '',
            name: department.name,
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
            form.put(update({ department: editing.id }).url, options);
        } else {
            form.post(store().url, options);
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        router.delete(destroy({ department: deleteTarget.id }).url, {
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Divisi" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 pb-20 sm:p-4 sm:pb-20 md:pb-4">
                <div className="flex flex-col gap-3 md:hidden">
                    {paginator.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada divisi"
                            description="Tambahkan struktur divisi pada toko terlebih dahulu."
                        />
                    ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {paginator.data.map((department, index) => (
                                <Card
                                    key={department.id}
                                    className="min-w-0 gap-0 overflow-hidden py-0"
                                >
                                    <CardContent className="flex flex-col gap-3 p-3.5">
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">
                                                {(paginator.from ?? 1) + index}.{' '}
                                                {department.name}
                                            </p>
                                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                Toko:{' '}
                                                {department.branch?.name ?? '-'}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Karyawan
                                                </p>
                                                <p className="font-medium tabular-nums">
                                                    {department.employees_count ??
                                                        0}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Jabatan
                                                </p>
                                                <p className="font-medium tabular-nums">
                                                    {department.positions_count ??
                                                        0}
                                                </p>
                                            </div>
                                        </div>

                                        {hasRowActions && (
                                            <div className="border-t pt-2.5">
                                                <EditDeleteButtons
                                                    onEdit={() =>
                                                        openEdit(department)
                                                    }
                                                    onDelete={() =>
                                                        setDeleteTarget(
                                                            department,
                                                        )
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
                        only={['departments', 'filters']}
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
                                        <TableHead>Divisi</TableHead>
                                        <TableHead>Toko</TableHead>
                                        <TableHead>Karyawan</TableHead>
                                        <TableHead>Jabatan</TableHead>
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
                                            colSpan={hasRowActions ? 6 : 5}
                                            message="Belum ada divisi."
                                        />
                                    ) : (
                                        <>
                                            {paginator.data.map(
                                                (department, index) => (
                                                    <TableRow
                                                        key={department.id}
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
                                                            {department.name}
                                                        </TableCell>
                                                        <TableCell>
                                                            {department.branch
                                                                ?.name ?? '-'}
                                                        </TableCell>
                                                        <TableCell>
                                                            {department.employees_count ??
                                                                0}
                                                        </TableCell>
                                                        <TableCell>
                                                            {department.positions_count ??
                                                                0}
                                                        </TableCell>
                                                        {hasRowActions && (
                                                            <TableCell className="pr-4 sm:pr-6">
                                                                <EditDeleteButtons
                                                                    onEdit={() =>
                                                                        openEdit(
                                                                            department,
                                                                        )
                                                                    }
                                                                    onDelete={() =>
                                                                        setDeleteTarget(
                                                                            department,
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
                                                colSpan={hasRowActions ? 6 : 5}
                                                rowHeight={rowHeight}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={paginator}
                            only={['departments', 'filters']}
                        />
                    </CardContent>
                </Card>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {editing ? 'Ubah Divisi' : 'Tambah Divisi'}
                        </DialogTitle>
                        <DialogDescription>
                            Pilih toko dan isi nama divisi di bawah ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="branch_id">Toko</Label>
                            <Select
                                value={form.data.branch_id || undefined}
                                onValueChange={(value) =>
                                    form.setData('branch_id', value)
                                }
                            >
                                <SelectTrigger
                                    id="branch_id"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih toko" />
                                </SelectTrigger>
                                <SelectContent>
                                    {branches.map((branch) => (
                                        <SelectItem
                                            key={branch.id}
                                            value={String(branch.id)}
                                        >
                                            {branch.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.branch_id} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="name">Nama Divisi</Label>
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
                title="Hapus divisi?"
                description={`Divisi "${deleteTarget?.name ?? ''}" akan dihapus permanen.`}
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

DepartmentsIndex.layout = (props: Props) => {
    const applyFilters = (next: Record<string, string>) => {
        applyAjaxFilters(departments().url, props.filters, next, [
            'departments',
            'filters',
        ]);
    };

    return {
        pageTitle: 'Divisi',
        pageDescription: 'Kelola struktur divisi pada setiap toko.',
        headerActions: (
            <>
                <Can permission="departments.create">
                    <PageCreateButton label="Tambah Divisi" />
                </Can>
                <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-border md:block"
                />
                <FilterPopover
                    label="Filter Divisi"
                    fields={[
                        {
                            key: 'branch_id',
                            label: 'Toko',
                            value: props.filters.branch_id,
                            options: props.branches.map((branch) => ({
                                value: String(branch.id),
                                label: branch.name,
                            })),
                            allLabel: 'Semua toko',
                        },
                    ]}
                    onApply={applyFilters}
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={(search) => applyFilters({ search })}
                    placeholder="Cari nama divisi atau toko..."
                    label="Cari divisi"
                />
            </>
        ),
    };
};
