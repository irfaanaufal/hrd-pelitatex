<?php

namespace App\Enums;

enum PagePermission: string implements HasLabel
{
    case DashboardView = 'dashboard.view';

    case EmployeesView = 'employees.view';
    case EmployeesCreate = 'employees.create';
    case EmployeesEdit = 'employees.edit';
    case EmployeesDelete = 'employees.delete';

    case AttendancesDailyView = 'attendances.daily.view';
    case AttendancesDailyCreate = 'attendances.daily.create';
    case AttendancesDailyEdit = 'attendances.daily.edit';
    case AttendancesDailyDelete = 'attendances.daily.delete';
    case AttendancesDailyBulk = 'attendances.daily.bulk';

    case AttendancesMonthlyView = 'attendances.monthly.view';
    case AttendancesMonthlyExport = 'attendances.monthly.export';

    case BranchesView = 'branches.view';
    case BranchesCreate = 'branches.create';
    case BranchesEdit = 'branches.edit';
    case BranchesDelete = 'branches.delete';

    case DepartmentsView = 'departments.view';
    case DepartmentsCreate = 'departments.create';
    case DepartmentsEdit = 'departments.edit';
    case DepartmentsDelete = 'departments.delete';

    case PositionsView = 'positions.view';
    case PositionsCreate = 'positions.create';
    case PositionsEdit = 'positions.edit';
    case PositionsDelete = 'positions.delete';

    case FingerprintView = 'fingerprint.view';
    case FingerprintManage = 'fingerprint.manage';
    case FingerprintRules = 'fingerprint.rules';

    case PayrollCrewView = 'payroll.crew.view';
    case PayrollCrewRates = 'payroll.crew.rates';
    case PayrollCrewPay = 'payroll.crew.pay';
    case PayrollCrewExport = 'payroll.crew.export';

    case PayrollProbationView = 'payroll.probation.view';
    case PayrollProbationRates = 'payroll.probation.rates';
    case PayrollProbationPay = 'payroll.probation.pay';
    case PayrollProbationExport = 'payroll.probation.export';

    case KpiProbationView = 'kpi.probation.view';
    case KpiProbationAssess = 'kpi.probation.assess';
    case KpiProbationFinalize = 'kpi.probation.finalize';
    case KpiProbationExport = 'kpi.probation.export';

    public function label(): string
    {
        return match ($this) {
            self::DashboardView,
            self::EmployeesView,
            self::AttendancesDailyView,
            self::AttendancesMonthlyView,
            self::BranchesView,
            self::DepartmentsView,
            self::PositionsView,
            self::FingerprintView,
            self::PayrollCrewView,
            self::PayrollProbationView,
            self::KpiProbationView => 'Lihat',
            self::EmployeesCreate,
            self::BranchesCreate,
            self::DepartmentsCreate,
            self::PositionsCreate => 'Tambah',
            self::EmployeesEdit,
            self::AttendancesDailyEdit,
            self::BranchesEdit,
            self::DepartmentsEdit,
            self::PositionsEdit => 'Ubah',
            self::EmployeesDelete,
            self::AttendancesDailyDelete,
            self::BranchesDelete,
            self::DepartmentsDelete,
            self::PositionsDelete => 'Hapus',
            self::AttendancesDailyCreate => 'Catat',
            self::AttendancesDailyBulk => 'Input Massal',
            self::AttendancesMonthlyExport => 'Export Excel/PDF',
            self::FingerprintManage => 'Kelola Mesin & Sync',
            self::FingerprintRules => 'Atur Jam Kerja',
            self::PayrollCrewRates,
            self::PayrollProbationRates => 'Atur Upah',
            self::PayrollCrewPay,
            self::PayrollProbationPay => 'Tandai & Batalkan Bayar',
            self::PayrollCrewExport,
            self::PayrollProbationExport => 'Export & Slip PDF',
            self::KpiProbationAssess => 'Nilai & Ubah',
            self::KpiProbationFinalize => 'Finalisasi & Pengangkatan',
            self::KpiProbationExport => 'Cetak Rapor PDF',
        };
    }

    public function moduleKey(): string
    {
        return match ($this) {
            self::DashboardView => 'dashboard',
            self::EmployeesView,
            self::EmployeesCreate,
            self::EmployeesEdit,
            self::EmployeesDelete => 'employees',
            self::AttendancesDailyView,
            self::AttendancesDailyCreate,
            self::AttendancesDailyEdit,
            self::AttendancesDailyDelete,
            self::AttendancesDailyBulk => 'attendances_daily',
            self::AttendancesMonthlyView,
            self::AttendancesMonthlyExport => 'attendances_monthly',
            self::BranchesView,
            self::BranchesCreate,
            self::BranchesEdit,
            self::BranchesDelete => 'branches',
            self::DepartmentsView,
            self::DepartmentsCreate,
            self::DepartmentsEdit,
            self::DepartmentsDelete => 'departments',
            self::PositionsView,
            self::PositionsCreate,
            self::PositionsEdit,
            self::PositionsDelete => 'positions',
            self::FingerprintView,
            self::FingerprintManage,
            self::FingerprintRules => 'fingerprint',
            self::PayrollCrewView,
            self::PayrollCrewRates,
            self::PayrollCrewPay,
            self::PayrollCrewExport => 'payroll_crew',
            self::PayrollProbationView,
            self::PayrollProbationRates,
            self::PayrollProbationPay,
            self::PayrollProbationExport => 'payroll_probation',
            self::KpiProbationView,
            self::KpiProbationAssess,
            self::KpiProbationFinalize,
            self::KpiProbationExport => 'probation_kpi',
        };
    }

    public function moduleLabel(): string
    {
        return match ($this->moduleKey()) {
            'dashboard' => 'Dashboard',
            'employees' => 'Karyawan',
            'attendances_daily' => 'Absensi Harian',
            'attendances_monthly' => 'Absensi Bulanan',
            'branches' => 'Toko',
            'departments' => 'Divisi',
            'positions' => 'Jabatan',
            'fingerprint' => 'Mesin Fingerprint',
            'payroll_crew' => 'Gaji Crew',
            'payroll_probation' => 'Gaji Probation',
            'probation_kpi' => 'KPI Probation',
        };
    }

    public function group(): string
    {
        return match ($this->moduleKey()) {
            'dashboard' => 'Utama',
            'employees', 'attendances_daily', 'attendances_monthly', 'probation_kpi' => 'Operasional',
            'payroll_crew', 'payroll_probation' => 'Penggajian',
            'branches', 'departments', 'positions', 'fingerprint' => 'Master & Sistem',
        };
    }

    public function isViewPermission(): bool
    {
        return str_ends_with($this->value, '.view');
    }

    public function routeName(): ?string
    {
        return match ($this) {
            self::DashboardView => 'dashboard',
            self::EmployeesView => 'employees.index',
            self::AttendancesDailyView => 'attendances.index',
            self::AttendancesMonthlyView => 'attendances.monthly',
            self::BranchesView => 'branches.index',
            self::DepartmentsView => 'departments.index',
            self::PositionsView => 'positions.index',
            self::FingerprintView => 'fingerprint.index',
            self::PayrollCrewView => 'payroll.crew.index',
            self::PayrollProbationView => 'payroll.probation.index',
            self::KpiProbationView => 'kpi.probation.index',
            default => null,
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(fn (self $permission): string => $permission->value, self::cases());
    }

    /**
     * @return list<array{
     *     key: string,
     *     label: string,
     *     group: string,
     *     view_key: string,
     *     actions: list<array{key: string, label: string, is_view: bool}>,
     * }>
     */
    public static function groupedOptions(): array
    {
        $modules = [];

        foreach (self::cases() as $permission) {
            $moduleKey = $permission->moduleKey();

            if (! isset($modules[$moduleKey])) {
                $modules[$moduleKey] = [
                    'key' => $moduleKey,
                    'label' => $permission->moduleLabel(),
                    'group' => $permission->group(),
                    'view_key' => $permission->value,
                    'actions' => [],
                ];
            }

            if ($permission->isViewPermission()) {
                $modules[$moduleKey]['view_key'] = $permission->value;
            }

            $modules[$moduleKey]['actions'][] = [
                'key' => $permission->value,
                'label' => $permission->label(),
                'is_view' => $permission->isViewPermission(),
            ];
        }

        return array_values($modules);
    }
}
