import { Head, Link, router } from '@inertiajs/react';
import { Eye, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { EmployeeAvatar } from '@/components/hrd/employee-avatar';
import {
    EmptyState,
    TableEmptyRow,
    TableFillerRows,
} from '@/components/hrd/empty-state';
import { FilterPopover } from '@/components/hrd/filter-popover';
import { HeaderSearch } from '@/components/hrd/header-search';
import { MobilePaginationCard, Pagination } from '@/components/hrd/pagination';
import { StatusBadge } from '@/components/hrd/status-badge';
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
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { create, edit, index, show, toggleStatus } from '@/routes/employees';
import type {
    BranchOption,
    DepartmentOption,
    Employee,
    EmployeeFilters,
    Option,
    Paginated,
} from '@/types/hrd';

type Props = {
    employees: Paginated<Employee>;
    filters: EmployeeFilters;
    branches: BranchOption[];
    departments: DepartmentOption[];
    statuses: Option[];
    employmentTypes: Option[];
};

function EmployeeActionButtons({
    employee,
    onToggleStatus,
    canEdit = true,
    compact = true,
}: {
    employee: Employee;
    onToggleStatus: (employee: Employee) => void;
    canEdit?: boolean;
    compact?: boolean;
}) {
    const toggleLabel =
        employee.status === 'active' ? 'Nonaktifkan' : 'Aktifkan';

    if (compact) {
        return (
            <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" asChild>
                    <Link href={show(employee.id)} title="Detail">
                        <Eye />
                    </Link>
                </Button>
                {canEdit && (
                    <>
                        <Button variant="ghost" size="icon" asChild>
                            <Link href={edit(employee.id)} title="Ubah">
                                <Pencil />
                            </Link>
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            title={toggleLabel}
                            aria-label={toggleLabel}
                            onClick={() => onToggleStatus(employee)}
                        >
                            {employee.status === 'active' ? (
                                <UserX className="text-amber-600 dark:text-amber-400" />
                            ) : (
                                <UserCheck className="text-emerald-600 dark:text-emerald-400" />
                            )}
                        </Button>
                    </>
                )}
            </div>
        );
    }

    return (
        <div className="flex items-center gap-1.5">
            <Button
                variant="outline"
                size="sm"
                className="h-8 flex-1 text-xs"
                asChild
            >
                <Link href={show(employee.id)}>
                    <Eye className="size-3.5" />
                    Detail
                </Link>
            </Button>
            {canEdit && (
                <>
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 flex-1 text-xs"
                        asChild
                    >
                        <Link href={edit(employee.id)}>
                            <Pencil className="size-3.5" />
                            Ubah
                        </Link>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-8 shrink-0"
                        title={toggleLabel}
                        aria-label={toggleLabel}
                        onClick={() => onToggleStatus(employee)}
                    >
                        {employee.status === 'active' ? (
                            <UserX className="size-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                            <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                    </Button>
                </>
            )}
        </div>
    );
}

export default function EmployeesIndex({ employees }: Props) {
    const [statusTarget, setStatusTarget] = useState<Employee | null>(null);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const { can } = usePermissions();
    const canEdit = can('employees.edit');
    const { tableWrapperRef, hasFullPage, rowHeight, emptyRowCount } =
        useFullPageTableRowHeight({
            rowCount: employees.data.length,
            perPage: employees.per_page,
            minRowHeight: 44,
        });

    const handleToggleStatus = () => {
        if (!statusTarget) {
            return;
        }

        router.post(
            toggleStatus({ employee: statusTarget.id }).url,
            {},
            {
                preserveScroll: true,
                onStart: () => setUpdatingStatus(true),
                onFinish: () => setUpdatingStatus(false),
                onSuccess: () => setStatusTarget(null),
            },
        );
    };

    return (
        <>
            <Head title="Karyawan" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 sm:p-4">
                <div className="flex flex-col gap-3 pb-20 md:hidden">
                    {employees.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada karyawan"
                            description="Tidak ada karyawan yang cocok dengan filter."
                        />
                    ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {employees.data.map((employee, index) => (
                                <Card
                                    key={employee.id}
                                    className="min-w-0 gap-0 overflow-hidden py-0"
                                >
                                    <CardContent className="flex flex-col gap-3 p-3.5">
                                        <div className="flex items-start justify-between gap-2.5">
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <EmployeeAvatar
                                                    name={employee.name}
                                                    photoUrl={
                                                        employee.photo_url
                                                    }
                                                    className="size-10 shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">
                                                        {employee.name}
                                                    </p>
                                                    <p className="truncate font-mono text-xs text-muted-foreground tabular-nums">
                                                        #
                                                        {(employees.from ?? 1) +
                                                            index}{' '}
                                                        ·{' '}
                                                        {
                                                            employee.employee_number
                                                        }
                                                    </p>
                                                </div>
                                            </div>
                                            <StatusBadge
                                                kind="employee"
                                                value={employee.status}
                                                className="shrink-0"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Branch
                                                </p>
                                                <p className="truncate font-medium">
                                                    {employee.branch?.name ??
                                                        '-'}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Divisi
                                                </p>
                                                <p className="truncate font-medium">
                                                    {employee.department
                                                        ?.name ?? '-'}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Posisi
                                                </p>
                                                <p className="truncate font-medium">
                                                    {employee.position?.name ??
                                                        '-'}
                                                </p>
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] text-muted-foreground">
                                                    Bergabung
                                                </p>
                                                <p className="truncate font-medium tabular-nums">
                                                    {formatDate(
                                                        employee.join_date,
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="border-t pt-2.5">
                                            <EmployeeActionButtons
                                                employee={employee}
                                                onToggleStatus={setStatusTarget}
                                                canEdit={canEdit}
                                                compact={false}
                                            />
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    <MobilePaginationCard
                        paginator={employees}
                        only={['employees', 'filters']}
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
                                        <TableHead className="w-11 pl-4 text-center sm:w-16 sm:pl-6">
                                            No
                                        </TableHead>
                                        <TableHead>NIK</TableHead>
                                        <TableHead>Nama</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Branch
                                        </TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Divisi
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            Posisi
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            Bergabung
                                        </TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Status
                                        </TableHead>
                                        <TableHead className="pr-4 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {employees.data.length === 0 ? (
                                        <TableEmptyRow
                                            colSpan={9}
                                            message="Tidak ada karyawan yang cocok dengan filter."
                                        />
                                    ) : (
                                        <>
                                            {employees.data.map(
                                                (employee, index) => (
                                                    <TableRow
                                                        key={employee.id}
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
                                                            {(employees.from ??
                                                                1) + index}
                                                        </TableCell>
                                                        <TableCell className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                                                            {
                                                                employee.employee_number
                                                            }
                                                        </TableCell>
                                                        <TableCell className="whitespace-normal">
                                                            <div className="flex items-center gap-3">
                                                                <EmployeeAvatar
                                                                    name={
                                                                        employee.name
                                                                    }
                                                                    photoUrl={
                                                                        employee.photo_url
                                                                    }
                                                                    className="size-9 shrink-0"
                                                                />
                                                                <span className="font-medium">
                                                                    {
                                                                        employee.name
                                                                    }
                                                                </span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="hidden whitespace-normal md:table-cell">
                                                            {employee.branch
                                                                ?.name ?? '-'}
                                                        </TableCell>
                                                        <TableCell className="hidden whitespace-normal sm:table-cell">
                                                            {employee.department
                                                                ?.name ?? '-'}
                                                        </TableCell>
                                                        <TableCell className="hidden whitespace-normal text-muted-foreground lg:table-cell">
                                                            {employee.position
                                                                ?.name ?? '-'}
                                                        </TableCell>
                                                        <TableCell className="hidden whitespace-nowrap lg:table-cell">
                                                            {formatDate(
                                                                employee.join_date,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="hidden sm:table-cell">
                                                            <StatusBadge
                                                                kind="employee"
                                                                value={
                                                                    employee.status
                                                                }
                                                            />
                                                        </TableCell>
                                                        <TableCell className="pr-4">
                                                            <EmployeeActionButtons
                                                                employee={
                                                                    employee
                                                                }
                                                                onToggleStatus={
                                                                    setStatusTarget
                                                                }
                                                                canEdit={
                                                                    canEdit
                                                                }
                                                            />
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                            <TableFillerRows
                                                count={emptyRowCount}
                                                colSpan={9}
                                                rowHeight={rowHeight}
                                            />
                                        </>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <Pagination
                            paginator={employees}
                            only={['employees', 'filters']}
                        />
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={statusTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setStatusTarget(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {statusTarget?.status === 'active'
                                ? 'Nonaktifkan karyawan?'
                                : 'Aktifkan karyawan?'}
                        </DialogTitle>
                        <DialogDescription>
                            {statusTarget?.status === 'active'
                                ? `Status "${statusTarget?.name ?? ''}" akan diubah menjadi nonaktif. Riwayat absensi tetap tersimpan.`
                                : `Status "${statusTarget?.name ?? ''}" akan diubah kembali menjadi aktif.`}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setStatusTarget(null)}
                            disabled={updatingStatus}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant={
                                statusTarget?.status === 'active'
                                    ? 'destructive'
                                    : 'default'
                            }
                            onClick={handleToggleStatus}
                            disabled={updatingStatus}
                        >
                            {statusTarget?.status === 'active'
                                ? 'Nonaktifkan'
                                : 'Aktifkan'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

EmployeesIndex.layout = (props: Props) => {
    const applyFilters = (next: Record<string, string>) => {
        applyAjaxFilters(index().url, props.filters, next, [
            'employees',
            'filters',
        ]);
    };

    return {
        pageTitle: 'Karyawan',
        pageDescription: 'Kelola data karyawan perusahaan.',
        headerActions: (
            <>
                <Can permission="employees.create">
                    <Button
                        size="icon"
                        asChild
                        title="Tambah Karyawan"
                        aria-label="Tambah Karyawan"
                        className="fixed right-5 bottom-5 z-40 size-12 rounded-full bg-black text-white shadow-lg hover:bg-neutral-800 md:static md:size-9 md:rounded-md md:shadow-none dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                    >
                        <Link href={create()}>
                            <Plus className="size-5 md:size-4" />
                        </Link>
                    </Button>
                </Can>
                <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-border md:block"
                />
                <FilterPopover
                    label="Filter Karyawan"
                    fields={[
                        {
                            key: 'branch_id',
                            label: 'Branch',
                            value: props.filters.branch_id,
                            options: props.branches.map((branch) => ({
                                value: String(branch.id),
                                label: branch.name,
                            })),
                            allLabel: 'Semua branch',
                        },
                        {
                            key: 'department_id',
                            label: 'Departemen',
                            value: props.filters.department_id,
                            options: props.departments.map((department) => ({
                                value: String(department.id),
                                label: department.branch
                                    ? `${department.name} (${department.branch.name})`
                                    : department.name,
                            })),
                            allLabel: 'Semua departemen',
                        },
                        {
                            key: 'employment_type',
                            label: 'Tipe kepegawaian',
                            value: props.filters.employment_type,
                            options: props.employmentTypes,
                            allLabel: 'Semua tipe',
                        },
                    ]}
                    onApply={applyFilters}
                />
                <HeaderSearch
                    value={props.filters.search}
                    onSearch={(search) => applyFilters({ search })}
                    placeholder="Cari karyawan..."
                    label="Cari karyawan"
                />
            </>
        ),
    };
};
