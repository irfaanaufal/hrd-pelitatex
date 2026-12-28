import { ChartPie } from 'lucide-react';
import {
    CartesianGrid,
    Cell,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import type { TooltipContentProps } from 'recharts';
import { statusLabel } from '@/components/hrd/status-badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    AttendanceStatusCounts,
    AttendanceTrendPoint,
    DashboardPeriodFilter,
    DashboardTrendBranch,
} from '@/types/hrd';

const ATTENDANCE_STATUSES = [
    'present',
    'late',
    'wfh',
    'absent',
    'leave',
    'sick',
    'holiday',
] as const;

type AttendanceStatusKey = (typeof ATTENDANCE_STATUSES)[number];

const statusColors: Record<AttendanceStatusKey, string> = {
    present: '#10b981',
    late: '#f59e0b',
    wfh: '#14b8a6',
    absent: '#f43f5e',
    leave: '#0ea5e9',
    sick: '#8b5cf6',
    holiday: '#a1a1aa',
};

const branchPalette = [
    '#10b981',
    '#0ea5e9',
    '#f59e0b',
    '#8b5cf6',
    '#f43f5e',
    '#14b8a6',
    '#ec4899',
    '#6366f1',
];

const statusMeta = ATTENDANCE_STATUSES.map((status) => ({
    status,
    label: statusLabel('attendance', status),
    color: statusColors[status],
}));

type CompositionDatum = {
    label: string;
    value: number;
    color: string;
};

function StatusLegend({
    items,
    className,
}: {
    items: { label: string; color: string }[];
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground',
                className,
            )}
        >
            {items.map((item) => (
                <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5"
                >
                    <span
                        aria-hidden="true"
                        className="size-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                </span>
            ))}
        </div>
    );
}

type BranchSeriesItem = DashboardTrendBranch & {
    color: string;
};

function TrendTooltip({
    active,
    payload,
    series,
}: TooltipContentProps & { series: BranchSeriesItem[] }) {
    if (!active || !payload?.length) {
        return null;
    }

    const point = payload[0]?.payload as AttendanceTrendPoint | undefined;

    if (!point) {
        return null;
    }

    const items = series.map((branch) => ({
        ...branch,
        value: Number(point[branch.key] ?? 0),
    }));

    return (
        <div className="min-w-44 rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-md">
            <p className="font-medium">
                {point.tooltip_label ?? formatDate(point.date)}
            </p>
            {items.length === 0 ? (
                <p className="mt-2 text-muted-foreground">Tidak ada data.</p>
            ) : (
                <div className="mt-2 space-y-1.5">
                    {items.map((item) => (
                        <div
                            key={item.key}
                            className="flex items-center justify-between gap-4"
                        >
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                <span
                                    aria-hidden="true"
                                    className="size-2 rounded-full"
                                    style={{ backgroundColor: item.color }}
                                />
                                {item.name}
                            </span>
                            <span className="font-medium tabular-nums">
                                {item.value} hadir
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function CompositionTooltip({ active, payload }: TooltipContentProps) {
    if (!active || !payload?.length) {
        return null;
    }

    const datum = payload[0]?.payload as CompositionDatum | undefined;

    if (!datum) {
        return null;
    }

    return (
        <div className="flex items-center gap-3 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ backgroundColor: datum.color }}
                />
                {datum.label}
            </span>
            <span className="font-medium tabular-nums">{datum.value}</span>
        </div>
    );
}

export function AttendanceTrendChart({
    data,
    branches,
    periodFilter,
    className,
}: {
    data: AttendanceTrendPoint[];
    branches: DashboardTrendBranch[];
    periodFilter?: DashboardPeriodFilter | null;
    className?: string;
}) {
    const series: BranchSeriesItem[] = branches.map((branch, index) => ({
        ...branch,
        color: branchPalette[index % branchPalette.length],
    }));

    const hasData =
        series.length > 0 &&
        data.some((point) =>
            series.some((branch) => Number(point[branch.key] ?? 0) > 0),
        );

    const period = periodFilter?.period ?? 'today';
    const descriptionText =
        period === '1m'
            ? `Harian ${periodFilter?.label ?? ''} · Hadir, Terlambat & WFH`
            : period === '3m'
              ? `Mingguan ${periodFilter?.label ?? ''} · Hadir, Terlambat & WFH`
              : '7 hari kerja terakhir · Hadir & Terlambat';

    return (
        <Card
            className={cn(
                'flex flex-col gap-0 overflow-hidden py-0',
                className,
            )}
        >
            <CardHeader className="flex flex-col gap-3 border-b py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                    <CardTitle>Tren Kehadiran per Toko</CardTitle>
                    <CardDescription title="Jumlah karyawan hadir, terlambat, dan WFH per toko sesuai periode aktif.">
                        {descriptionText}
                    </CardDescription>
                </div>
                {series.length > 0 && (
                    <StatusLegend
                        items={series.map((branch) => ({
                            label: branch.name,
                            color: branch.color,
                        }))}
                        className="min-w-0 sm:justify-end"
                    />
                )}
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col pt-3 pb-3">
                {hasData ? (
                    <div
                        role="img"
                        aria-label="Grafik garis tren kehadiran per toko tujuh hari kerja terakhir"
                        className="relative min-h-[180px] w-full min-w-0 flex-1"
                    >
                        <div className="absolute inset-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                    data={data}
                                    margin={{
                                        top: 8,
                                        right: 12,
                                        left: 0,
                                        bottom: 0,
                                    }}
                                >
                                    <CartesianGrid
                                        vertical={false}
                                        stroke="var(--border)"
                                        strokeDasharray="3 3"
                                    />
                                    <XAxis
                                        dataKey="label"
                                        axisLine={false}
                                        tickLine={false}
                                        interval={
                                            data.length > 10
                                                ? 'preserveStartEnd'
                                                : 0
                                        }
                                        minTickGap={16}
                                        tick={{
                                            fill: 'var(--muted-foreground)',
                                            fontSize: 12,
                                        }}
                                        dy={8}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        axisLine={false}
                                        tickLine={false}
                                        width={32}
                                        tick={{
                                            fill: 'var(--muted-foreground)',
                                            fontSize: 11,
                                        }}
                                    />
                                    <Tooltip
                                        content={(tooltipProps) => (
                                            <TrendTooltip
                                                {...tooltipProps}
                                                series={series}
                                            />
                                        )}
                                    />
                                    {series.map((branch) => (
                                        <Line
                                            key={branch.key}
                                            type="monotone"
                                            dataKey={branch.key}
                                            name={branch.name}
                                            stroke={branch.color}
                                            strokeWidth={2}
                                            dot={{ r: 3, strokeWidth: 2 }}
                                            activeDot={{ r: 5 }}
                                        />
                                    ))}
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                ) : (
                    <div className="flex min-h-[180px] flex-1 flex-col items-center justify-center gap-2 text-center">
                        <ChartPie className="size-8 text-muted-foreground/60" />
                        <p className="text-sm text-muted-foreground">
                            Belum ada data kehadiran per toko.
                        </p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export function AttendanceCompositionChart({
    composition,
    periodFilter,
    className,
}: {
    composition: AttendanceStatusCounts | null;
    periodFilter?: DashboardPeriodFilter | null;
    className?: string;
}) {
    const items = statusMeta.map((item) => ({
        ...item,
        value: composition?.[item.status] ?? 0,
    }));
    const total = items.reduce((sum, item) => sum + item.value, 0);
    const chartData: CompositionDatum[] = items.filter(
        (item) => item.value > 0,
    );
    const isPeriodFiltered =
        periodFilter !== null &&
        periodFilter !== undefined &&
        periodFilter.period !== 'today';

    return (
        <Card
            className={cn(
                'flex flex-col gap-0 overflow-hidden py-0',
                className,
            )}
        >
            <CardHeader className="gap-0.5 border-b py-2.5">
                <CardTitle>
                    {isPeriodFiltered
                        ? 'Komposisi Kehadiran'
                        : 'Komposisi Hari Ini'}
                </CardTitle>
                <CardDescription>
                    {isPeriodFiltered
                        ? `Status absensi periode ${periodFilter.label}.`
                        : 'Status absensi yang tercatat hari ini.'}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex min-h-[164px] flex-1 flex-col items-center justify-center pt-3 pb-3">
                {total === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
                        <ChartPie className="size-8 text-muted-foreground/60" />
                        <p className="text-sm text-muted-foreground">
                            {isPeriodFiltered
                                ? 'Belum ada absensi pada periode ini.'
                                : 'Belum ada absensi hari ini.'}
                        </p>
                    </div>
                ) : (
                    <div
                        role="img"
                        aria-label="Grafik komposisi status absensi hari ini"
                        className="relative size-[222px] shrink-0"
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={chartData}
                                    dataKey="value"
                                    nameKey="label"
                                    innerRadius="62%"
                                    outerRadius="100%"
                                    paddingAngle={2}
                                    startAngle={90}
                                    endAngle={-270}
                                    stroke="var(--card)"
                                    strokeWidth={2}
                                >
                                    {chartData.map((item) => (
                                        <Cell
                                            key={item.label}
                                            fill={item.color}
                                        />
                                    ))}
                                </Pie>
                                <Tooltip
                                    content={CompositionTooltip}
                                    cursor={false}
                                    wrapperStyle={{ zIndex: 20 }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-3xl font-semibold tabular-nums">
                                {total}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                Tercatat
                            </span>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
