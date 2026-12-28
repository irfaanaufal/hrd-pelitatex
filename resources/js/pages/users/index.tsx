import { Head, router, useForm, usePage } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { applyAjaxFilters } from '@/lib/filters';
import { cn } from '@/lib/utils';
import { destroy, index as usersIndex, store, update } from '@/routes/users';
import { update as updateUserPermissions } from '@/routes/users/permissions';
import type {
    ManagedUser,
    Paginated,
    PermissionModuleOption,
    RoleOption,
    UserFilters,
} from '@/types/hrd';

type Props = {
    users: Paginated<ManagedUser>;
    filters: UserFilters;
    roles: RoleOption[];
    pagePermissions: PermissionModuleOption[];
};

type UserFormData = {
    name: string;
    email: string;
    password: string;
    role: string;
    permissions: string[];
};

const USER_ONLY_PROPS = ['users', 'filters'];

const roleBadgeMeta: Record<string, { label: string; className: string }> = {
    owner: {
        label: 'Owner · Level 1',
        className:
            'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    },
    hrd: {
        label: 'HRD · Level 2',
        className:
            'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
    },
    it: {
        label: 'IT · Level 3',
        className:
            'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
};

function formatRoleOptionLabel(role: RoleOption): string {
    const labelMap: Record<string, string> = {
        owner: 'Owner',
        hrd: 'HRD',
        it: 'IT',
    };

    const label = labelMap[role.name] ?? role.name.toUpperCase();

    return `${label} (Level ${role.level})`;
}

function getRoleBadge(user: ManagedUser): {
    label: string;
    className: string;
} {
    const primaryRole = user.roles[0];

    if (!primaryRole) {
        return {
            label: 'Tanpa Role',
            className:
                'bg-neutral-100 text-neutral-600 dark:bg-neutral-500/15 dark:text-neutral-400',
        };
    }

    return (
        roleBadgeMeta[primaryRole.name] ?? {
            label: `${primaryRole.name.toUpperCase()} · Level ${primaryRole.level}`,
            className:
                'bg-neutral-100 text-neutral-700 dark:bg-neutral-500/15 dark:text-neutral-300',
        }
    );
}

function PermissionChecklist({
    modules,
    selected,
    onChange,
}: {
    modules: PermissionModuleOption[];
    selected: string[];
    onChange: (next: string[]) => void;
}) {
    const allKeys = useMemo(
        () =>
            modules.flatMap((module) =>
                module.actions.map((action) => action.key),
            ),
        [modules],
    );

    const toggleAction = (
        module: PermissionModuleOption,
        actionKey: string,
        checked: boolean,
    ) => {
        const nextSet = new Set(selected);

        if (checked) {
            nextSet.add(actionKey);
            nextSet.add(module.view_key);
        } else if (actionKey === module.view_key) {
            module.actions.forEach((action) => nextSet.delete(action.key));
        } else {
            nextSet.delete(actionKey);
        }

        onChange(allKeys.filter((key) => nextSet.has(key)));
    };

    const toggleModuleAll = (
        module: PermissionModuleOption,
        selectAll: boolean,
    ) => {
        const nextSet = new Set(selected);

        module.actions.forEach((action) => {
            if (selectAll) {
                nextSet.add(action.key);
            } else {
                nextSet.delete(action.key);
            }
        });

        onChange(allKeys.filter((key) => nextSet.has(key)));
    };

    return (
        <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {selected.length}/{allKeys.length} hak akses dipilih
                </span>
                <div className="flex items-center gap-2 text-xs">
                    <button
                        type="button"
                        onClick={() => onChange(allKeys)}
                        className="font-medium text-primary hover:underline"
                    >
                        Pilih semua
                    </button>
                    <span className="text-muted-foreground">·</span>
                    <button
                        type="button"
                        onClick={() => onChange([])}
                        className="text-muted-foreground hover:text-foreground hover:underline"
                    >
                        Kosongkan
                    </button>
                </div>
            </div>

            <div className="space-y-2">
                {modules.map((module) => {
                    const moduleKeys = module.actions.map((a) => a.key);
                    const selectedInModule = moduleKeys.filter((key) =>
                        selected.includes(key),
                    ).length;
                    const allModuleSelected =
                        selectedInModule === moduleKeys.length;

                    return (
                        <div
                            key={module.key}
                            className="rounded-lg border bg-card p-2.5"
                        >
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                    <span className="truncate text-xs font-semibold text-foreground">
                                        {module.label}
                                    </span>
                                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                        {module.group}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        toggleModuleAll(
                                            module,
                                            !allModuleSelected,
                                        )
                                    }
                                    className="shrink-0 text-[11px] font-medium text-primary hover:underline"
                                >
                                    {allModuleSelected
                                        ? 'Kosongkan'
                                        : 'Semua aksi'}
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {module.actions.map((action) => {
                                    const checked = selected.includes(
                                        action.key,
                                    );

                                    return (
                                        <label
                                            key={action.key}
                                            className={cn(
                                                'flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors',
                                                checked
                                                    ? 'border-primary/40 bg-primary/5 font-medium text-foreground'
                                                    : 'border-transparent bg-muted/40 text-muted-foreground hover:bg-muted/70',
                                            )}
                                        >
                                            <Checkbox
                                                checked={checked}
                                                onCheckedChange={(next) =>
                                                    toggleAction(
                                                        module,
                                                        action.key,
                                                        next === true,
                                                    )
                                                }
                                            />
                                            <span>{action.label}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function AccessSummaryBadge({
    allowedPages,
    totalPages,
}: {
    allowedPages: string[];
    totalPages: number;
}) {
    const count = allowedPages.length;
    const toneClass =
        count === totalPages
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
            : count > 0
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
              : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400';

    return (
        <Badge
            variant="outline"
            className={cn('border-transparent tabular-nums', toneClass)}
        >
            {count === totalPages
                ? `Penuh (${count}/${totalPages})`
                : `${count}/${totalPages} izin`}
        </Badge>
    );
}

export default function UsersIndex({
    users: paginator,
    roles,
    pagePermissions,
}: Props) {
    const { auth } = usePage().props;
    const currentUserId = auth.user?.id;

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<ManagedUser | null>(null);
    const [accessTarget, setAccessTarget] = useState<ManagedUser | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
    const [deleting, setDeleting] = useState(false);

    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: paginator.data.length,
            perPage: paginator.per_page,
            minRowHeight: 46,
        });

    const assignableRoles = useMemo(
        () => roles.filter((role) => role.level >= 3),
        [roles],
    );

    const allPermissionKeys = useMemo(
        () =>
            pagePermissions.flatMap((module) =>
                module.actions.map((action) => action.key),
            ),
        [pagePermissions],
    );

    const form = useForm<UserFormData>({
        name: '',
        email: '',
        password: '',
        role: roles[0]?.name ?? 'hrd',
        permissions: allPermissionKeys,
    });

    const accessForm = useForm<{ permissions: string[] }>({
        permissions: [],
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            name: '',
            email: '',
            password: '',
            role: roles[0]?.name ?? 'hrd',
            permissions: allPermissionKeys,
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    useRegisterPageCreate(openCreate);

    const openEdit = (user: ManagedUser) => {
        setEditing(user);
        form.setData({
            name: user.name,
            email: user.email,
            password: '',
            role: user.roles[0]?.name ?? assignableRoles[0]?.name ?? 'it',
            permissions: user.allowed_pages,
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openAccessModal = (user: ManagedUser) => {
        setAccessTarget(user);
        accessForm.setData({
            permissions: user.allowed_pages,
        });
        accessForm.clearErrors();
    };

    const submitUser = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        };

        if (editing) {
            form.put(update({ user: editing.id }).url, options);
        } else {
            form.post(store().url, options);
        }
    };

    const submitAccess = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!accessTarget) {
            return;
        }

        accessForm.put(updateUserPermissions({ user: accessTarget.id }).url, {
            preserveScroll: true,
            onSuccess: () => setAccessTarget(null),
        });
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        router.delete(destroy({ user: deleteTarget.id }).url, {
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Pengguna & Hak Akses" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 pb-20 sm:p-4 sm:pb-20 md:pb-4">
                <div className="flex flex-col gap-3 md:hidden">
                    {paginator.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada data pengguna"
                            description="Tambahkan pengguna baru atau ubah filter pencarian."
                        />
                    ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {paginator.data.map((user, index) => {
                                const roleBadge = getRoleBadge(user);
                                const isSelf = user.id === currentUserId;

                                return (
                                    <Card
                                        key={user.id}
                                        className="min-w-0 gap-0 overflow-hidden py-0"
                                    >
                                        <CardContent className="flex flex-col gap-3 p-3.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">
                                                        {(paginator.from ?? 1) +
                                                            index}
                                                        . {user.name}
                                                        {isSelf && (
                                                            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                                                (Anda)
                                                            </span>
                                                        )}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {user.email}
                                                    </p>
                                                </div>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        'shrink-0 border-transparent',
                                                        roleBadge.className,
                                                    )}
                                                >
                                                    {roleBadge.label}
                                                </Badge>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <span className="text-muted-foreground">
                                                    Akses Halaman
                                                </span>
                                                <AccessSummaryBadge
                                                    allowedPages={
                                                        user.allowed_pages
                                                    }
                                                    totalPages={
                                                        allPermissionKeys.length
                                                    }
                                                />
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 gap-1.5 text-xs"
                                                    onClick={() =>
                                                        openAccessModal(user)
                                                    }
                                                >
                                                    <ShieldCheck className="size-3.5" />
                                                    Atur Akses
                                                </Button>
                                                <EditDeleteButtons
                                                    canEdit={
                                                        user.can_edit_credentials
                                                    }
                                                    canDelete={
                                                        user.can_edit_credentials &&
                                                        !isSelf
                                                    }
                                                    onEdit={() =>
                                                        openEdit(user)
                                                    }
                                                    onDelete={() =>
                                                        setDeleteTarget(user)
                                                    }
                                                />
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}

                    <MobilePaginationCard
                        paginator={paginator}
                        only={USER_ONLY_PROPS}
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
                                        <TableHead className="w-16 pl-6 text-center">
                                            No
                                        </TableHead>
                                        <TableHead>Pengguna</TableHead>
                                        <TableHead>Role</TableHead>
                                        <TableHead>Hak Akses Halaman</TableHead>
                                        <TableHead className="pr-6 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginator.data.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={5}
                                            message="Tidak ada data pengguna untuk filter ini."
                                        />
                                    ) : (
                                        <>
                                            {paginator.data.map(
                                                (user, index) => {
                                                    const roleBadge =
                                                        getRoleBadge(user);
                                                    const isSelf =
                                                        user.id ===
                                                        currentUserId;

                                                    return (
                                                        <TableRow
                                                            key={user.id}
                                                            style={
                                                                hasFullPage &&
                                                                rowHeight !==
                                                                    null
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
                                                            <TableCell className="pl-6 text-center text-muted-foreground tabular-nums">
                                                                {(paginator.from ??
                                                                    1) + index}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="min-w-0 leading-tight">
                                                                    <p className="truncate font-medium">
                                                                        {
                                                                            user.name
                                                                        }
                                                                        {isSelf && (
                                                                            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                                                                (Anda)
                                                                            </span>
                                                                        )}
                                                                    </p>
                                                                    <p className="truncate text-xs text-muted-foreground">
                                                                        {
                                                                            user.email
                                                                        }
                                                                    </p>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge
                                                                    variant="outline"
                                                                    className={cn(
                                                                        'border-transparent',
                                                                        roleBadge.className,
                                                                    )}
                                                                >
                                                                    {
                                                                        roleBadge.label
                                                                    }
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openAccessModal(
                                                                            user,
                                                                        )
                                                                    }
                                                                    className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-80"
                                                                    title="Klik untuk atur hak akses halaman"
                                                                >
                                                                    <AccessSummaryBadge
                                                                        allowedPages={
                                                                            user.allowed_pages
                                                                        }
                                                                        totalPages={
                                                                            allPermissionKeys.length
                                                                        }
                                                                    />
                                                                </button>
                                                            </TableCell>
                                                            <TableCell className="pr-6">
                                                                <div className="flex items-center justify-end gap-1.5">
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        className="h-8 gap-1.5 text-xs"
                                                                        onClick={() =>
                                                                            openAccessModal(
                                                                                user,
                                                                            )
                                                                        }
                                                                    >
                                                                        <ShieldCheck className="size-3.5" />
                                                                        Atur
                                                                        Akses
                                                                    </Button>
                                                                    <EditDeleteButtons
                                                                        canEdit={
                                                                            user.can_edit_credentials
                                                                        }
                                                                        canDelete={
                                                                            user.can_edit_credentials &&
                                                                            !isSelf
                                                                        }
                                                                        onEdit={() =>
                                                                            openEdit(
                                                                                user,
                                                                            )
                                                                        }
                                                                        onDelete={() =>
                                                                            setDeleteTarget(
                                                                                user,
                                                                            )
                                                                        }
                                                                    />
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                },
                                            )}
                                            <TableFillerRows
                                                count={emptyRowCount}
                                                colSpan={5}
                                                rowHeight={rowHeight}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={paginator}
                            only={USER_ONLY_PROPS}
                        />
                    </CardContent>
                </Card>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
                    <DialogHeader className="shrink-0 border-b px-6 py-4">
                        <DialogTitle>
                            {editing ? 'Ubah Pengguna' : 'Tambah Pengguna'}
                        </DialogTitle>
                        <DialogDescription>
                            Tentukan akun, role, serta checklist halaman dan
                            aksi yang boleh diakses.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitUser}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-6 py-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="user_name">Nama</Label>
                                    <Input
                                        id="user_name"
                                        value={form.data.name}
                                        onChange={(event) =>
                                            form.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError message={form.errors.name} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="user_email">Email</Label>
                                    <Input
                                        id="user_email"
                                        type="email"
                                        value={form.data.email}
                                        onChange={(event) =>
                                            form.setData(
                                                'email',
                                                event.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError message={form.errors.email} />
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="user_role">Role</Label>
                                    <Select
                                        value={form.data.role}
                                        onValueChange={(value) =>
                                            form.setData('role', value)
                                        }
                                        disabled={editing?.id === currentUserId}
                                    >
                                        <SelectTrigger
                                            id="user_role"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Pilih role" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(editing
                                                ? assignableRoles
                                                : roles
                                            ).map((role) => (
                                                <SelectItem
                                                    key={role.id}
                                                    value={role.name}
                                                >
                                                    {formatRoleOptionLabel(
                                                        role,
                                                    )}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={form.errors.role} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="user_password">
                                        Kata Sandi{' '}
                                        {editing && (
                                            <span className="font-normal text-muted-foreground">
                                                (opsional)
                                            </span>
                                        )}
                                    </Label>
                                    <Input
                                        id="user_password"
                                        type="password"
                                        value={form.data.password}
                                        onChange={(event) =>
                                            form.setData(
                                                'password',
                                                event.target.value,
                                            )
                                        }
                                        placeholder={
                                            editing
                                                ? 'Kosongkan jika tetap'
                                                : 'Minimal 8 karakter'
                                        }
                                        required={!editing}
                                    />
                                    <InputError
                                        message={form.errors.password}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5 border-t pt-3">
                                <Label>Hak Akses Halaman &amp; Aksi</Label>
                                <PermissionChecklist
                                    modules={pagePermissions}
                                    selected={form.data.permissions}
                                    onChange={(next) =>
                                        form.setData('permissions', next)
                                    }
                                />
                                <InputError message={form.errors.permissions} />
                            </div>
                        </div>

                        <DialogFooter className="shrink-0 border-t px-6 py-3.5">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={accessTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setAccessTarget(null);
                    }
                }}
            >
                <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
                    <DialogHeader className="shrink-0 border-b px-6 py-4">
                        <DialogTitle>
                            Atur Hak Akses — {accessTarget?.name}
                        </DialogTitle>
                        <DialogDescription>
                            Centang halaman dan aksi yang boleh diakses oleh
                            pengguna ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitAccess}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4">
                            <PermissionChecklist
                                modules={pagePermissions}
                                selected={accessForm.data.permissions}
                                onChange={(next) =>
                                    accessForm.setData('permissions', next)
                                }
                            />
                            <InputError
                                message={accessForm.errors.permissions}
                            />
                        </div>

                        <DialogFooter className="shrink-0 border-t px-6 py-3.5">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAccessTarget(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={accessForm.processing}
                            >
                                {accessForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Hak Akses'}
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
                title="Hapus pengguna?"
                description={`Akun "${deleteTarget?.name ?? ''}" akan dihapus permanen.`}
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

UsersIndex.layout = (props: Props) => {
    const applyFilters = (next: Record<string, string>) => {
        applyAjaxFilters(
            usersIndex().url,
            props.filters,
            next,
            USER_ONLY_PROPS,
        );
    };

    return {
        pageTitle: 'Pengguna & Hak Akses',
        pageDescription:
            'Kelola akun pengguna, role, dan checklist akses halaman.',
        headerActions: (
            <>
                <PageCreateButton label="Tambah Pengguna" />
                <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-border md:block"
                />
                <FilterPopover
                    label="Filter Pengguna"
                    fields={[
                        {
                            key: 'role',
                            label: 'Role',
                            value: props.filters.role,
                            options: props.roles.map((role) => ({
                                value: role.name,
                                label: formatRoleOptionLabel(role),
                            })),
                            allLabel: 'Semua role',
                        },
                    ]}
                    onApply={applyFilters}
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={(search) => applyFilters({ search })}
                    placeholder="Cari nama atau email..."
                    label="Cari pengguna"
                />
            </>
        ),
    };
};
