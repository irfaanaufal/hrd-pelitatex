import { Head, Link } from '@inertiajs/react';
import { CalendarDays, Clock, UserCheck, Users, UserX } from 'lucide-react';
import {
    AttendanceCompositionChart,
    AttendanceTrendChart,
} from '@/components/hrd/dashboard-charts';
import { DashboardPeriodFilter } from '@/components/hrd/dashboard-period-filter';
import { EmptyState } from '@/components/hrd/empty-state';
import { StatCard } from '@/components/hrd/stat-card';
import { StatusBadge } from '@/components/hrd/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate, formatTime } from '@/lib/format';
import { index as attendances } from '@/routes/attendances';
import type { DashboardProps } from '@/types/hrd';

function AdminDashboard({
    stats,
    todayAbsences,
    branchCounts,
    attendanceTrend,
    trendBranches,
    todayComposition,
    periodFilter,
}: Pick<
    DashboardProps,
    | 'stats'
    | 'todayAbsences'
    | 'branchCounts'
    | 'attendanceTrend'
    | 'trendBranches'
    | 'todayComposition'
    | 'periodFilter'
>) {
    const maxBranchCount = Math.max(
        ...branchCounts.map((item) => item.employees_count),
        1,
    );
    const isPeriodFiltered =
        periodFilter !== null &&
        periodFilter !== undefined &&
        periodFilter.period !== 'today';

    return (
        <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
                <StatCard
                    title="Karyawan Aktif"
                    value={stats?.employees_total ?? 0}
                    description={`${stats?.branches_total ?? 0} toko · ${stats?.departments_total ?? 0} divisi`}
                    icon={Users}
                    tone="info"
                />
                <StatCard
                    title="Tingkat Kehadiran"
                    value={`${stats?.attendance_rate ?? 0}%`}
                    description={
                        isPeriodFiltered
                            ? `${stats?.present_today ?? 0} dari ${stats?.work_records_total ?? 0} catatan hadir`
                            : `${stats?.present_today ?? 0} dari ${stats?.employees_total ?? 0} karyawan hadir`
                    }
                    icon={UserCheck}
                    tone="success"
                />
                <StatCard
                    title="Belum Absen"
                    value={stats?.unrecorded_today ?? 0}
                    description="Aktif belum tercatat absensi hari ini"
                    icon={UserX}
                    tone={
                        (stats?.unrecorded_today ?? 0) > 0
                            ? 'warning'
                            : 'success'
                    }
                />
                <StatCard
                    title={
                        isPeriodFiltered
                            ? 'Tidak Hadir'
                            : 'Tidak Hadir Hari Ini'
                    }
                    value={stats?.unpresent_today ?? 0}
                    description={`${stats?.leave_today ?? 0} izin · ${stats?.sick_today ?? 0} sakit · ${stats?.absent_today ?? 0} alpha`}
                    icon={CalendarDays}
                    tone={
                        (stats?.unpresent_today ?? 0) > 0
                            ? 'warning'
                            : 'default'
                    }
                />
            </div>

            <div className="grid flex-1 gap-3 xl:grid-cols-3">
                <AttendanceTrendChart
                    data={attendanceTrend}
                    branches={trendBranches}
                    periodFilter={periodFilter}
                    className="min-w-0 xl:col-span-2"
                />

                <div className="flex min-h-0 min-w-0 flex-col gap-3">
                    <AttendanceCompositionChart
                        composition={todayComposition}
                        periodFilter={periodFilter}
                        className="min-w-0 flex-1"
                    />

                    <Card className="min-w-0 gap-0 overflow-hidden py-0">
                        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b py-2.5">
                            <CardTitle>
                                {isPeriodFiltered
                                    ? 'Ketidakhadiran Terbaru'
                                    : 'Ketidakhadiran Hari Ini'}
                            </CardTitle>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={attendances()}>Lihat Semua</Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="pt-2.5 pb-2.5">
                            {todayAbsences.length === 0 ? (
                                <p className="py-3 text-center text-sm text-muted-foreground">
                                    {isPeriodFiltered
                                        ? 'Tidak ada karyawan izin, sakit, atau alpha pada periode ini.'
                                        : 'Tidak ada karyawan izin, sakit, atau alpha hari ini.'}
                                </p>
                            ) : (
                                <div className="divide-y">
                                    {todayAbsences.map((item) => {
                                        const noteText =
                                            item.notes?.trim() ||
                                            item.employee?.employee_number ||
                                            '-';
                                        const subtitle = isPeriodFiltered
                                            ? `${formatDate(item.work_date)} · ${noteText}`
                                            : noteText;

                                        return (
                                            <div
                                                key={item.id}
                                                className="flex items-center justify-between gap-2 py-1.5"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium">
                                                        {item.employee?.name ??
                                                            '-'}
                                                    </p>
                                                    <p
                                                        className="mt-0.5 truncate text-xs text-muted-foreground"
                                                        title={subtitle}
                                                    >
                                                        {subtitle}
                                                    </p>
                                                </div>
                                                <StatusBadge
                                                    kind="attendance"
                                                    value={item.status}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="min-w-0 gap-0 overflow-hidden py-0">
                        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-2.5">
                            <CardTitle>Sebaran Karyawan</CardTitle>
                            <span className="text-xs text-muted-foreground">
                                Per Toko
                            </span>
                        </CardHeader>
                        <CardContent className="pt-3 pb-3">
                            {branchCounts.length === 0 ? (
                                <p className="py-3 text-center text-sm text-muted-foreground">
                                    Belum ada data toko.
                                </p>
                            ) : (
                                <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                                    {branchCounts.map((item) => (
                                        <div
                                            key={item.id}
                                            className="min-w-0 space-y-1"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span
                                                    className="truncate text-sm"
                                                    title={item.name}
                                                >
                                                    {item.name}
                                                </span>
                                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                    {item.employees_count}
                                                </span>
                                            </div>
                                            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-primary"
                                                    style={{
                                                        width: `${(item.employees_count / maxBranchCount) * 100}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

function PersonalDashboard({
    employee,
    myAttendance,
    monthSummary,
}: Pick<DashboardProps, 'employee' | 'myAttendance' | 'monthSummary'>) {
    if (!employee) {
        return (
            <>
                <EmptyState
                    title="Akun belum terhubung dengan data karyawan"
                    description="Hubungi HRD untuk menghubungkan akun Anda dengan data karyawan."
                />
            </>
        );
    }

    return (
        <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
                <Card>
                    <CardContent className="pt-6">
                        <p className="text-sm text-muted-foreground">
                            Absensi Hari Ini
                        </p>
                        <div className="mt-2">
                            {myAttendance ? (
                                <StatusBadge
                                    kind="attendance"
                                    value={myAttendance.status}
                                />
                            ) : (
                                <span className="text-sm text-muted-foreground">
                                    Belum ada absensi
                                </span>
                            )}
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                            Masuk {formatTime(myAttendance?.check_in)} · Keluar{' '}
                            {formatTime(myAttendance?.check_out)}
                        </p>
                    </CardContent>
                </Card>
                <StatCard
                    title="Hadir Bulan Ini"
                    value={monthSummary?.present ?? 0}
                    icon={UserCheck}
                    tone="success"
                />
                <StatCard
                    title="Terlambat Bulan Ini"
                    value={monthSummary?.late ?? 0}
                    icon={Clock}
                    tone="warning"
                />
                <StatCard
                    title="Izin Bulan Ini"
                    value={monthSummary?.leave ?? 0}
                    icon={CalendarDays}
                    tone="info"
                />
            </div>
        </>
    );
}

export default function Dashboard(props: DashboardProps) {
    return (
        <>
            <Head title="Dashboard" />
            <div className="flex min-h-full min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3">
                {props.isAdmin ? (
                    <AdminDashboard
                        stats={props.stats}
                        todayAbsences={props.todayAbsences}
                        branchCounts={props.branchCounts}
                        attendanceTrend={props.attendanceTrend}
                        trendBranches={props.trendBranches}
                        todayComposition={props.todayComposition}
                        periodFilter={props.periodFilter}
                    />
                ) : (
                    <PersonalDashboard
                        employee={props.employee}
                        myAttendance={props.myAttendance}
                        monthSummary={props.monthSummary}
                    />
                )}
            </div>
        </>
    );
}

Dashboard.layout = (props: DashboardProps) => {
    const periodLabel =
        props.periodFilter && props.periodFilter.period !== 'today'
            ? props.periodFilter.label
            : null;

    return {
        pageTitle:
            !props.isAdmin && props.employee
                ? `Halo, ${props.employee.name}`
                : 'Dashboard',
        pageDescription: props.isAdmin
            ? periodLabel
                ? `Ringkasan kehadiran dan aktivitas HRD periode ${periodLabel}.`
                : 'Ringkasan kehadiran dan aktivitas HRD hari ini.'
            : props.employee
              ? 'Ringkasan aktivitas kepegawaian Anda bulan ini.'
              : 'Ringkasan aktivitas kepegawaian Anda.',
        headerActions: props.isAdmin ? (
            <DashboardPeriodFilter filters={props.periodFilter} />
        ) : undefined,
    };
};
