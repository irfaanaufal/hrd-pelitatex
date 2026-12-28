import { Head } from '@inertiajs/react';
import { EmployeeForm } from '@/components/hrd/employee-form';
import type {
    BranchOption,
    DepartmentWithPositions,
    Option,
} from '@/types/hrd';

type Props = {
    branches: BranchOption[];
    departments: DepartmentWithPositions[];
    genders: Option[];
    maritalStatuses: Option[];
    employmentTypes: Option[];
    statuses: Option[];
    nextEmployeeSequence: number;
};

export default function EmployeesCreate({
    branches,
    departments,
    genders,
    maritalStatuses,
    employmentTypes,
    statuses,
    nextEmployeeSequence,
}: Props) {
    return (
        <>
            <Head title="Tambah Karyawan" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-4 overflow-x-clip p-4">
                <EmployeeForm
                    branches={branches}
                    departments={departments}
                    genders={genders}
                    maritalStatuses={maritalStatuses}
                    employmentTypes={employmentTypes}
                    statuses={statuses}
                    nextEmployeeSequence={nextEmployeeSequence}
                />
            </div>
        </>
    );
}

EmployeesCreate.layout = {
    pageTitle: 'Tambah Karyawan',
    pageDescription: 'Lengkapi data karyawan baru.',
};
