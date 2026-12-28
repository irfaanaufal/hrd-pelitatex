import { Head } from '@inertiajs/react';
import { EmployeeForm } from '@/components/hrd/employee-form';
import type {
    BranchOption,
    DepartmentWithPositions,
    Employee,
    Option,
} from '@/types/hrd';

type Props = {
    employee: Employee;
    branches: BranchOption[];
    departments: DepartmentWithPositions[];
    genders: Option[];
    maritalStatuses: Option[];
    employmentTypes: Option[];
    statuses: Option[];
};

export default function EmployeesEdit({
    employee,
    branches,
    departments,
    genders,
    maritalStatuses,
    employmentTypes,
    statuses,
}: Props) {
    return (
        <>
            <Head title={`Ubah Karyawan - ${employee.name}`} />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-4 overflow-x-clip p-4">
                <EmployeeForm
                    employee={employee}
                    branches={branches}
                    departments={departments}
                    genders={genders}
                    maritalStatuses={maritalStatuses}
                    employmentTypes={employmentTypes}
                    statuses={statuses}
                />
            </div>
        </>
    );
}

EmployeesEdit.layout = (props: Props) => ({
    pageTitle: 'Ubah Karyawan',
    pageDescription: `Perbarui data ${props.employee.name}.`,
});
