import { useForm } from '@inertiajs/react';
import { Info, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DateInput } from '@/components/hrd/date-input';
import { TimeInput } from '@/components/hrd/time-input';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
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
import { toTimeInput } from '@/lib/format';
import { cn } from '@/lib/utils';
import { bulk } from '@/routes/attendances';
import type {
    AttendanceRules,
    BranchOption,
    DepartmentOption,
    EmployeeOption,
    Option,
} from '@/types/hrd';

type TargetType = 'all' | 'branch' | 'department' | 'employees';

type BulkAttendanceFormData = {
    target_type: TargetType;
    branch_id: string;
    department_id: string;
    employee_ids: number[];
    work_date: string;
    end_date: string;
    status: string;
    check_in: string;
    check_out: string;
    notes: string;
};

type BulkAttendanceDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    defaultDate: string;
    statuses: Option[];
    rules: AttendanceRules;
    employees: EmployeeOption[];
    branches: BranchOption[];
    departments: DepartmentOption[];
};

const TARGET_OPTIONS: Array<{ value: TargetType; label: string }> = [
    { value: 'all', label: 'Semua' },
    { value: 'branch', label: 'Per Toko' },
    { value: 'department', label: 'Per Divisi' },
    { value: 'employees', label: 'Pilih Manual' },
];

export function BulkAttendanceDialog({
    open,
    onOpenChange,
    defaultDate,
    statuses,
    rules,
    employees,
    branches,
    departments,
}: BulkAttendanceDialogProps) {
    const [employeeSearch, setEmployeeSearch] = useState('');

    const form = useForm<BulkAttendanceFormData>({
        target_type: 'all',
        branch_id: '',
        department_id: '',
        employee_ids: [],
        work_date: defaultDate,
        end_date: '',
        status: 'holiday',
        check_in: '',
        check_out: '',
        notes: '',
    });

    useEffect(() => {
        if (!open) {
            return;
        }

        form.setData({
            target_type: 'all',
            branch_id: '',
            department_id: '',
            employee_ids: [],
            work_date: defaultDate,
            end_date: '',
            status: 'holiday',
            check_in: '',
            check_out: '',
            notes: '',
        });
        form.clearErrors();
        setEmployeeSearch('');
    }, [open, defaultDate]);

    const manualStatuses = useMemo(
        () =>
            statuses.filter(
                (option) =>
                    option.value !== 'present' && option.value !== 'late',
            ),
        [statuses],
    );

    const filteredEmployees = useMemo(() => {
        const keyword = employeeSearch.trim().toLowerCase();

        if (!keyword) {
            return employees;
        }

        return employees.filter((employee) =>
            `${employee.name} ${employee.employee_number}`
                .toLowerCase()
                .includes(keyword),
        );
    }, [employees, employeeSearch]);

    const countByRelationId = (key: 'branch_id' | 'department_id') => {
        const counts = new Map<string, number>();

        employees.forEach((employee) => {
            const relationId = employee[key];
            if (relationId == null) {
                return;
            }

            const strKey = String(relationId);
            counts.set(strKey, (counts.get(strKey) ?? 0) + 1);
        });

        return counts;
    };

    const branchEmployeeCounts = useMemo(
        () => countByRelationId('branch_id'),
        [employees],
    );

    const departmentEmployeeCounts = useMemo(
        () => countByRelationId('department_id'),
        [employees],
    );

    const selectedTargetCount = useMemo(() => {
        if (form.data.target_type === 'all') {
            return employees.length;
        }

        if (form.data.target_type === 'branch') {
            if (!form.data.branch_id) {
                return 0;
            }

            return employees.filter(
                (employee) =>
                    String(employee.branch_id ?? '') === form.data.branch_id,
            ).length;
        }

        if (form.data.target_type === 'department') {
            if (!form.data.department_id) {
                return 0;
            }

            return employees.filter(
                (employee) =>
                    String(employee.department_id ?? '') ===
                    form.data.department_id,
            ).length;
        }

        return form.data.employee_ids.length;
    }, [employees, form.data]);

    const isAutoStatus = form.data.status === 'auto';

    const toggleEmployee = (employeeId: number, checked: boolean) => {
        if (checked) {
            if (form.data.employee_ids.includes(employeeId)) {
                return;
            }

            form.setData('employee_ids', [
                ...form.data.employee_ids,
                employeeId,
            ]);

            return;
        }

        form.setData(
            'employee_ids',
            form.data.employee_ids.filter((id) => id !== employeeId),
        );
    };

    const selectFilteredEmployees = () => {
        const merged = new Set(form.data.employee_ids);
        filteredEmployees.forEach((employee) => merged.add(employee.id));
        form.setData('employee_ids', Array.from(merged));
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.transform((values) => ({
            ...values,
            branch_id: values.target_type === 'branch' ? values.branch_id : '',
            department_id:
                values.target_type === 'department' ? values.department_id : '',
            employee_ids:
                values.target_type === 'employees' ? values.employee_ids : [],
        }));

        form.post(bulk().url, {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                aria-describedby={undefined}
                className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
            >
                <DialogHeader>
                    <DialogTitle>Input Massal Absensi</DialogTitle>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-3.5">
                    <div className="grid gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <Label>Target</Label>
                            <Badge
                                variant={
                                    selectedTargetCount === 0
                                        ? 'outline'
                                        : 'secondary'
                                }
                                className="text-[11px] font-medium tabular-nums"
                            >
                                {selectedTargetCount} karyawan
                            </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                            {TARGET_OPTIONS.map((option) => {
                                const active =
                                    form.data.target_type === option.value;

                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() =>
                                            form.setData(
                                                'target_type',
                                                option.value,
                                            )
                                        }
                                        className={cn(
                                            'rounded-md border px-2 py-1.5 text-center text-xs font-medium transition-colors',
                                            active
                                                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                                : 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                );
                            })}
                        </div>
                        <InputError message={form.errors.target_type} />
                    </div>

                    {form.data.target_type === 'branch' && (
                        <div className="grid gap-2">
                            <Label htmlFor="bulk_branch_id">Pilih Toko</Label>
                            <Select
                                value={form.data.branch_id || undefined}
                                onValueChange={(value) =>
                                    form.setData('branch_id', value)
                                }
                            >
                                <SelectTrigger
                                    id="bulk_branch_id"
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
                                            {branch.name} (
                                            {branchEmployeeCounts.get(
                                                String(branch.id),
                                            ) ?? 0}
                                            )
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.branch_id} />
                        </div>
                    )}

                    {form.data.target_type === 'department' && (
                        <div className="grid gap-2">
                            <Label htmlFor="bulk_department_id">
                                Pilih Divisi
                            </Label>
                            <Select
                                value={form.data.department_id || undefined}
                                onValueChange={(value) =>
                                    form.setData('department_id', value)
                                }
                            >
                                <SelectTrigger
                                    id="bulk_department_id"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih divisi" />
                                </SelectTrigger>
                                <SelectContent>
                                    {departments.map((department) => (
                                        <SelectItem
                                            key={department.id}
                                            value={String(department.id)}
                                        >
                                            {department.name} (
                                            {departmentEmployeeCounts.get(
                                                String(department.id),
                                            ) ?? 0}
                                            )
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.department_id} />
                        </div>
                    )}

                    {form.data.target_type === 'employees' && (
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor="bulk_employee_search">
                                    Daftar Karyawan
                                </Label>
                                <div className="flex items-center gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={selectFilteredEmployees}
                                        className="font-medium text-primary hover:underline"
                                    >
                                        Pilih semua
                                    </button>
                                    <span className="text-muted-foreground">
                                        ·
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            form.setData('employee_ids', [])
                                        }
                                        className="text-muted-foreground hover:text-foreground hover:underline"
                                    >
                                        Kosongkan
                                    </button>
                                </div>
                            </div>

                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    id="bulk_employee_search"
                                    type="text"
                                    value={employeeSearch}
                                    onChange={(event) =>
                                        setEmployeeSearch(event.target.value)
                                    }
                                    placeholder="Cari nama atau NIK karyawan..."
                                    className="pl-8"
                                />
                            </div>

                            <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border p-2">
                                {filteredEmployees.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-muted-foreground">
                                        Karyawan tidak ditemukan.
                                    </p>
                                ) : (
                                    filteredEmployees.map((employee) => {
                                        const checked =
                                            form.data.employee_ids.includes(
                                                employee.id,
                                            );

                                        return (
                                            <label
                                                key={employee.id}
                                                className="flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                                            >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <Checkbox
                                                        checked={checked}
                                                        onCheckedChange={(
                                                            next,
                                                        ) =>
                                                            toggleEmployee(
                                                                employee.id,
                                                                next === true,
                                                            )
                                                        }
                                                    />
                                                    <span className="truncate">
                                                        {employee.name}
                                                    </span>
                                                </div>
                                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                    {employee.employee_number}
                                                </span>
                                            </label>
                                        );
                                    })
                                )}
                            </div>
                            <InputError message={form.errors.employee_ids} />
                        </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="bulk_work_date">Dari Tanggal</Label>
                            <DateInput
                                id="bulk_work_date"
                                value={form.data.work_date}
                                onChange={(value) =>
                                    form.setData('work_date', value)
                                }
                                required
                            />
                            <InputError message={form.errors.work_date} />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="bulk_end_date">
                                Sampai{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <DateInput
                                id="bulk_end_date"
                                value={form.data.end_date}
                                onChange={(value) =>
                                    form.setData('end_date', value)
                                }
                                placeholder="1 hari"
                            />
                            <InputError message={form.errors.end_date} />
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5 sm:col-span-2">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor="bulk_status">Status</Label>
                                {!isAutoStatus && (
                                    <span className="text-[11px] text-muted-foreground">
                                        Tanpa jam masuk &amp; keluar
                                    </span>
                                )}
                            </div>
                            <Select
                                value={form.data.status}
                                onValueChange={(value) => {
                                    if (value === 'auto') {
                                        form.setData('status', value);
                                    } else {
                                        form.setData({
                                            ...form.data,
                                            status: value,
                                            check_in: '',
                                            check_out: '',
                                        });
                                    }
                                }}
                            >
                                <SelectTrigger
                                    id="bulk_status"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="auto">
                                        Otomatis (dari jam masuk)
                                    </SelectItem>
                                    {manualStatuses.map((option) => (
                                        <SelectItem
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.status} />
                        </div>

                        {isAutoStatus && (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="bulk_check_in">
                                        Jam masuk
                                    </Label>
                                    <TimeInput
                                        id="bulk_check_in"
                                        value={form.data.check_in}
                                        onChange={(value) =>
                                            form.setData('check_in', value)
                                        }
                                        placeholder={toTimeInput(
                                            rules.start_time,
                                        )}
                                    />
                                    <InputError
                                        message={form.errors.check_in}
                                    />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="bulk_check_out">
                                        Jam keluar
                                    </Label>
                                    <TimeInput
                                        id="bulk_check_out"
                                        value={form.data.check_out}
                                        onChange={(value) =>
                                            form.setData('check_out', value)
                                        }
                                        placeholder={toTimeInput(
                                            rules.end_time,
                                        )}
                                    />
                                    <InputError
                                        message={form.errors.check_out}
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="bulk_notes">Catatan</Label>
                        <Input
                            id="bulk_notes"
                            type="text"
                            value={form.data.notes}
                            onChange={(event) =>
                                form.setData('notes', event.target.value)
                            }
                            placeholder="Opsional, mis. Libur Nasional / WFH"
                        />
                        <InputError message={form.errors.notes} />
                    </div>

                    <DialogFooter className="flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                        <p
                            className={cn(
                                'flex items-center gap-1.5 text-xs',
                                selectedTargetCount === 0
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-muted-foreground',
                            )}
                        >
                            <Info className="size-3.5 shrink-0" />
                            <span>
                                {selectedTargetCount === 0
                                    ? 'Pilih minimal 1 karyawan.'
                                    : 'Absensi yang sudah ada tidak ditimpa.'}
                            </span>
                        </p>
                        <div className="flex items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Massal'}
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
