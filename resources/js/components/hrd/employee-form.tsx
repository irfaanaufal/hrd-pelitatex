import { Link, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { EmployeeAvatar } from '@/components/hrd/employee-avatar';
import { RadioPillGroup } from '@/components/hrd/radio-pill-group';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatRupiah, toDateInput } from '@/lib/format';
import { index as employees, store, update } from '@/routes/employees';
import type {
    BranchOption,
    DepartmentWithPositions,
    Employee,
    Option,
} from '@/types/hrd';

type EmployeeFormData = {
    name: string;
    email: string;
    phone: string;
    gender: string;
    marital_status: string;
    address: string;
    branch_id: string;
    department_id: string;
    position_id: string;
    employment_type: string;
    status: string;
    join_date: string;
    basic_salary: string;
    photo?: File | null;
};

const selectTriggerClass =
    'w-full min-w-0 overflow-hidden [&_[data-slot=select-value]]:min-w-0';

function formatEmployeeNumberPreview(
    joinDate: string,
    nextSequence?: number,
): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joinDate) || nextSequence === undefined) {
        return '';
    }

    const year = joinDate.slice(2, 4);
    const month = joinDate.slice(5, 7);
    const sequence = String(nextSequence).padStart(3, '0');

    return `P${year}${month}${sequence}`;
}

export function EmployeeForm({
    employee,
    branches,
    departments,
    genders,
    maritalStatuses,
    employmentTypes,
    statuses,
    nextEmployeeSequence,
}: {
    employee?: Employee;
    branches: BranchOption[];
    departments: DepartmentWithPositions[];
    genders: Option[];
    maritalStatuses: Option[];
    employmentTypes: Option[];
    statuses: Option[];
    nextEmployeeSequence?: number;
}) {
    const { auth } = usePage().props;
    const isItLevelThree = auth.user?.level === 3;

    const { data, setData, post, processing, errors, clearErrors, transform } =
        useForm<EmployeeFormData>({
            name: employee?.name ?? '',
            email: employee?.email ?? '',
            phone: employee?.phone ?? '',
            gender: employee?.gender ?? 'male',
            marital_status: employee?.marital_status ?? 'single',
            address: employee?.address ?? '',
            branch_id: employee?.branch_id ? String(employee.branch_id) : '',
            department_id: employee?.department_id
                ? String(employee.department_id)
                : '',
            position_id: employee?.position_id
                ? String(employee.position_id)
                : '',
            employment_type: employee?.employment_type ?? 'permanent',
            status: employee?.status ?? 'active',
            join_date: toDateInput(employee?.join_date),
            basic_salary: employee?.basic_salary
                ? String(Math.round(Number(employee.basic_salary)))
                : '',
        });

    // Keep the File outside Inertia useForm state so typing in text fields
    // does not cloneDeep the File and recreate the blob URL on every keystroke.
    const [photoFile, setPhotoFile] = useState<File | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!photoFile) {
            setPhotoPreview(null);

            return;
        }

        const url = URL.createObjectURL(photoFile);
        setPhotoPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [photoFile]);

    transform((values) => {
        const nextValues: Record<string, unknown> = {
            ...values,
            ...(employee ? { _method: 'put' } : {}),
            ...(photoFile ? { photo: photoFile } : {}),
        };

        if (!employee || !isItLevelThree) {
            delete nextValues.basic_salary;
        }

        return nextValues;
    });

    const employeeNumberValue =
        employee?.employee_number ??
        formatEmployeeNumberPreview(data.join_date, nextEmployeeSequence);

    const branchDepartments = departments.filter(
        (department) => String(department.branch_id ?? '') === data.branch_id,
    );
    const selectedDepartment = branchDepartments.find(
        (department) => String(department.id) === data.department_id,
    );
    const positions = selectedDepartment?.positions ?? [];

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        // PHP does not parse multipart/form-data on HTTP PUT, so updates with
        // forceFormData must use POST with _method=put spoofing.
        post(employee ? update({ employee: employee.id }).url : store().url, {
            preserveScroll: true,
            forceFormData: true,
        });
    };

    return (
        <form
            onSubmit={submit}
            className="flex w-full min-w-0 flex-1 flex-col gap-4 overflow-x-clip"
        >
            <Card className="flex min-w-0 flex-1 flex-col gap-0 overflow-hidden py-0">
                <CardHeader className="shrink-0 pt-5 pb-4">
                    <CardTitle>Detail Karyawan</CardTitle>
                    <CardDescription>
                        Lengkapi data pribadi, penempatan, dan kepegawaian
                        karyawan.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-5 pb-5">
                    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
                        <EmployeeAvatar
                            name={data.name || employee?.name || '?'}
                            photoUrl={photoPreview ?? employee?.photo_url}
                            className="size-16 shrink-0"
                        />
                        <div className="flex w-full min-w-0 flex-1 flex-col gap-2">
                            <Label htmlFor="photo">Foto Profil</Label>
                            <Input
                                id="photo"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) => {
                                    setPhotoFile(
                                        event.target.files?.[0] ?? null,
                                    );
                                    clearErrors('photo');
                                }}
                            />
                            <p className="text-xs text-muted-foreground">
                                Format JPG, PNG, atau WEBP. Maksimal 2 MB.
                            </p>
                            <InputError message={errors.photo} />
                        </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 [&>div]:min-w-0">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="name">
                                Nama
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={(event) =>
                                    setData('name', event.target.value)
                                }
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="phone">Telepon</Label>
                            <Input
                                id="phone"
                                value={data.phone}
                                onChange={(event) =>
                                    setData('phone', event.target.value)
                                }
                            />
                            <InputError message={errors.phone} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={data.email}
                                onChange={(event) =>
                                    setData('email', event.target.value)
                                }
                            />
                            <InputError message={errors.email} />
                        </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 [&>div]:min-w-0">
                        <RadioPillGroup
                            id="gender"
                            label="Jenis Kelamin"
                            value={data.gender}
                            options={genders}
                            onChange={(value) => setData('gender', value)}
                            required
                            error={errors.gender}
                        />

                        <RadioPillGroup
                            id="marital_status"
                            label="Status Pernikahan"
                            value={data.marital_status}
                            options={maritalStatuses}
                            onChange={(value) =>
                                setData('marital_status', value)
                            }
                            required
                            error={errors.marital_status}
                        />

                        <div className="flex min-w-0 flex-col gap-2">
                            <Label htmlFor="employee_number">NIK</Label>
                            <Input
                                id="employee_number"
                                value={employeeNumberValue}
                                readOnly
                                className="min-w-0 bg-muted tabular-nums"
                                placeholder={
                                    employee
                                        ? undefined
                                        : 'Isi tanggal bergabung'
                                }
                            />
                            <p className="text-xs text-muted-foreground">
                                Dibuat otomatis berdasarkan tanggal bergabung.
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 [&>div]:min-w-0">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="branch_id">
                                Toko
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Select
                                value={data.branch_id || undefined}
                                onValueChange={(value) =>
                                    setData((values) => ({
                                        ...values,
                                        branch_id: value,
                                        department_id: '',
                                        position_id: '',
                                    }))
                                }
                            >
                                <SelectTrigger
                                    id="branch_id"
                                    aria-required="true"
                                    className={selectTriggerClass}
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
                            <InputError message={errors.branch_id} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="department_id">
                                Divisi
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Select
                                value={data.department_id || undefined}
                                onValueChange={(value) =>
                                    setData((values) => ({
                                        ...values,
                                        department_id: value,
                                        position_id: '',
                                    }))
                                }
                                disabled={!data.branch_id}
                            >
                                <SelectTrigger
                                    id="department_id"
                                    aria-required="true"
                                    className={selectTriggerClass}
                                >
                                    <SelectValue placeholder="Pilih divisi" />
                                </SelectTrigger>
                                <SelectContent>
                                    {branchDepartments.map((department) => (
                                        <SelectItem
                                            key={department.id}
                                            value={String(department.id)}
                                        >
                                            {department.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.department_id} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="position_id">
                                Jabatan
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Select
                                value={data.position_id || undefined}
                                onValueChange={(value) =>
                                    setData('position_id', value)
                                }
                                disabled={!data.department_id}
                            >
                                <SelectTrigger
                                    id="position_id"
                                    aria-required="true"
                                    className={selectTriggerClass}
                                >
                                    <SelectValue placeholder="Pilih jabatan" />
                                </SelectTrigger>
                                <SelectContent>
                                    {positions.map((position) => (
                                        <SelectItem
                                            key={position.id}
                                            value={String(position.id)}
                                        >
                                            {position.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.position_id} />
                        </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 [&>div]:min-w-0">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="employment_type">
                                Tipe Kepegawaian
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Select
                                value={data.employment_type || undefined}
                                onValueChange={(value) =>
                                    setData('employment_type', value)
                                }
                            >
                                <SelectTrigger
                                    id="employment_type"
                                    aria-required="true"
                                    className={selectTriggerClass}
                                >
                                    <SelectValue placeholder="Pilih tipe kepegawaian" />
                                </SelectTrigger>
                                <SelectContent>
                                    {employmentTypes.map((type) => (
                                        <SelectItem
                                            key={type.value}
                                            value={type.value}
                                        >
                                            {type.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.employment_type} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="status">
                                Status Karyawan
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Select
                                value={data.status || undefined}
                                onValueChange={(value) =>
                                    setData('status', value)
                                }
                            >
                                <SelectTrigger
                                    id="status"
                                    aria-required="true"
                                    className={selectTriggerClass}
                                >
                                    <SelectValue placeholder="Pilih status karyawan" />
                                </SelectTrigger>
                                <SelectContent>
                                    {statuses.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="join_date">
                                Tanggal Bergabung
                                <span className="ml-0.5 text-destructive">
                                    *
                                </span>
                            </Label>
                            <Input
                                id="join_date"
                                type="date"
                                value={data.join_date}
                                onChange={(event) =>
                                    setData('join_date', event.target.value)
                                }
                                required
                            />
                            <InputError message={errors.join_date} />
                        </div>
                    </div>

                    {employee &&
                        isItLevelThree &&
                        (data.employment_type === 'crew' ||
                            data.employment_type === 'probation') && (
                            <div className="grid gap-2 sm:max-w-xs">
                                <Label htmlFor="basic_salary">
                                    {data.employment_type === 'probation'
                                        ? 'Upah Harian Probation (Rp)'
                                        : 'Upah Harian Crew (Rp)'}
                                </Label>
                                <Input
                                    id="basic_salary"
                                    type="number"
                                    min={0}
                                    step={1000}
                                    inputMode="numeric"
                                    placeholder="Contoh: 100000"
                                    value={data.basic_salary}
                                    onChange={(event) =>
                                        setData(
                                            'basic_salary',
                                            event.target.value,
                                        )
                                    }
                                />
                                <p className="text-xs text-muted-foreground">
                                    {Number(data.basic_salary) > 0
                                        ? `Tarif per hari masuk: ${formatRupiah(data.basic_salary)}`
                                        : data.employment_type === 'probation'
                                          ? 'Dipakai untuk perhitungan Payroll Probation bulanan.'
                                          : 'Dipakai untuk perhitungan Payroll Crew mingguan (Senin–Sabtu).'}
                                </p>
                                <InputError message={errors.basic_salary} />
                            </div>
                        )}

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="address">Alamat</Label>
                        <Textarea
                            id="address"
                            value={data.address}
                            onChange={(event) =>
                                setData('address', event.target.value)
                            }
                            rows={2}
                        />
                        <InputError message={errors.address} />
                    </div>
                </CardContent>
                <CardFooter className="shrink-0 justify-end gap-2 border-t py-4 pr-4 pl-6">
                    <Button type="button" variant="outline" asChild>
                        <Link href={employees()}>Batal</Link>
                    </Button>
                    <Button type="submit" disabled={processing}>
                        Simpan
                    </Button>
                </CardFooter>
            </Card>
        </form>
    );
}
