<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Payroll {{ $entityLabel }} - {{ $period['label'] }}</title>
    <style>
        @page {
            margin: 18px 20px;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9px;
            color: #18181b;
            margin: 0;
        }
        .header {
            margin-bottom: 12px;
            border-bottom: 1.5px solid #18181b;
            padding-bottom: 8px;
        }
        .title {
            font-size: 14px;
            font-weight: 700;
            margin: 0 0 3px 0;
        }
        .subtitle {
            font-size: 9px;
            color: #52525b;
            margin: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th, td {
            border: 1px solid #d4d4d8;
            padding: 5px 6px;
            vertical-align: middle;
        }
        th {
            background-color: #f4f4f5;
            font-weight: 700;
            font-size: 8px;
            text-align: left;
        }
        .center {
            text-align: center;
        }
        .right {
            text-align: right;
        }
        .mono {
            font-family: DejaVu Sans Mono, monospace;
        }
        .summary-row td {
            background-color: #fafafa;
            font-weight: 700;
        }
        .footer {
            margin-top: 10px;
            font-size: 8px;
            color: #71717a;
            text-align: right;
        }
    </style>
</head>
<body @class(['excel-preview-body' => !empty($excelDownloadUrl)])>
    @if(!empty($excelDownloadUrl))
        @include('exports.partials.excel-preview-bar')
        <div class="excel-preview-sheet">
    @endif
    <div class="header">
        <p class="title">{{ $reportHeading }} — HRD PELITATEX</p>
        <p class="subtitle">
            Periode: {{ $period['label'] }} ({{ $periodNote }})
            · Status: {{ $period['status_label'] }}
            @if(!empty($branchName))
                · Toko: {{ $branchName }}
            @endif
            @if(!empty($search))
                · Filter: "{{ $search }}"
            @endif
        </p>
    </div>

    <table>
        <thead>
            <tr>
                <th class="center" style="width: 28px;">No</th>
                <th style="width: 78px;">NIK</th>
                <th>Nama {{ $entityLabel }}</th>
                <th style="width: 95px;">Toko</th>
                <th class="center" style="width: 40px;">Hadir</th>
                <th class="center" style="width: 40px;">Telat</th>
                <th class="center" style="width: 40px;">WFH</th>
                <th class="center" style="width: 56px;">Total Masuk</th>
                <th class="center" style="width: 38px;">Izin</th>
                <th class="center" style="width: 38px;">Sakit</th>
                <th class="center" style="width: 40px;">Alpha</th>
                <th class="right" style="width: 86px;">Upah Harian</th>
                <th class="right" style="width: 94px;">Total Gaji</th>
                <th class="center" style="width: 72px;">Status</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $index => $row)
                <tr>
                    <td class="center">{{ $index + 1 }}</td>
                    <td class="mono">{{ $row['employee_number'] }}</td>
                    <td>{{ $row['employee_name'] }}</td>
                    <td>{{ $row['branch_name'] ?? '-' }}</td>
                    <td class="center">{{ $row['present_days'] }}</td>
                    <td class="center">{{ $row['late_days'] }}</td>
                    <td class="center">{{ $row['wfh_days'] }}</td>
                    <td class="center"><strong>{{ $row['work_days'] }}</strong></td>
                    <td class="center">{{ $row['leave_days'] }}</td>
                    <td class="center">{{ $row['sick_days'] }}</td>
                    <td class="center">{{ $row['absent_days'] }}</td>
                    <td class="right">Rp {{ number_format((float) $row['daily_rate'], 0, ',', '.') }}</td>
                    <td class="right"><strong>Rp {{ number_format((float) $row['gross_pay'], 0, ',', '.') }}</strong></td>
                    <td class="center">{{ !empty($row['is_paid']) ? 'Dibayar' : 'Belum Dibayar' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="14" class="center">Belum ada data {{ $entityLabel }} untuk periode ini.</td>
                </tr>
            @endforelse
            @if(count($rows) > 0)
                <tr class="summary-row">
                    <td colspan="7" class="right">TOTAL ({{ $summary['employee_total'] }} {{ $entityLabel }})</td>
                    <td class="center">{{ $summary['work_days_total'] }} hr</td>
                    <td colspan="4"></td>
                    <td class="right">Rp {{ number_format((float) $summary['gross_pay_total'], 0, ',', '.') }}</td>
                    <td></td>
                </tr>
            @endif
        </tbody>
    </table>

    <div class="footer">
        Dicetak pada {{ $generatedAt }}
    </div>
    @if(!empty($excelDownloadUrl))
        </div>
    @endif
</body>
</html>
