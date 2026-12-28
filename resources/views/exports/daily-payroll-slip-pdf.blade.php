@php
    $unpaidDays = $item->leave_days + $item->sick_days + $item->absent_days;
    $slipNumber = ($employee->employee_number ?? $employee->id).'/'.$periodCode;
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $slipTitle }} - {{ $employee->name }}</title>
    <style>
        @page {
            margin: 12px 18px;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 8.5px;
            color: #18181b;
            margin: 0;
            line-height: 1.35;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2px solid #8b232a;
            padding-bottom: 6px;
            margin-bottom: 8px;
        }
        .header-table td {
            vertical-align: middle;
            padding-bottom: 6px;
        }
        .brand-wrap {
            border-collapse: collapse;
        }
        .brand-wrap td {
            padding: 0;
            vertical-align: middle;
        }
        .logo-cell {
            width: 38px;
            padding-right: 10px !important;
        }
        .logo-img {
            width: 34px;
            height: 34px;
            display: block;
        }
        .company-name {
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.4px;
            color: #111827;
            margin: 0;
        }
        .company-sub {
            font-size: 7.5px;
            color: #52525b;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 1px 0 0 0;
        }
        .slip-title-box {
            text-align: right;
        }
        .slip-title {
            font-size: 11px;
            font-weight: 700;
            color: #8b232a;
            letter-spacing: 0.6px;
            margin: 0 0 2px 0;
        }
        .slip-meta {
            font-size: 8px;
            color: #3f3f46;
            margin: 0;
        }
        .employee-box {
            width: 100%;
            border-collapse: collapse;
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            margin-bottom: 8px;
        }
        .employee-box td {
            padding: 3.5px 8px;
            font-size: 8px;
            vertical-align: top;
        }
        .emp-label {
            color: #64748b;
            width: 84px;
            white-space: nowrap;
        }
        .emp-value {
            color: #0f172a;
            font-weight: 600;
            width: 36%;
        }
        .panels-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }
        .panel-left {
            width: 59%;
            vertical-align: top;
            padding-right: 8px;
        }
        .panel-right {
            width: 41%;
            vertical-align: top;
            padding-left: 4px;
        }
        .detail-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
        }
        .detail-table th {
            padding: 4.5px 8px;
            font-size: 7.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            color: #ffffff;
            text-align: left;
        }
        .th-income {
            background-color: #8b232a;
        }
        .th-attendance {
            background-color: #1e293b;
        }
        .detail-table td {
            padding: 4px 8px;
            border-top: 1px solid #e2e8f0;
            font-size: 8px;
        }
        .right {
            text-align: right;
        }
        .center {
            text-align: center;
        }
        .thp-row td {
            background-color: #fef2f2;
            border-top: 1.5px solid #8b232a;
            font-weight: 700;
            font-size: 9.5px;
            color: #8b232a;
            padding: 5.5px 8px;
        }
        .att-total-row td {
            background-color: #f8fafc;
            border-top: 1.5px solid #334155;
            font-weight: 700;
            padding: 5.5px 8px;
        }
        .words-bar {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-left: 3px solid #8b232a;
            padding: 4.5px 8px;
            margin-bottom: 10px;
            font-size: 8px;
            color: #334155;
        }
        .sign-table {
            width: 100%;
            border-collapse: collapse;
        }
        .sign-table td {
            vertical-align: bottom;
            font-size: 8px;
        }
        .sign-box {
            width: 28%;
            text-align: center;
        }
        .sign-space {
            height: 26px;
        }
        .sign-line {
            border-top: 1px solid #94a3b8;
            padding-top: 3px;
            font-weight: 600;
            color: #0f172a;
            margin: 0 auto;
            width: 85%;
        }
        .sign-role {
            font-size: 7px;
            color: #64748b;
        }
        .doc-note {
            width: 44%;
            text-align: center;
            color: #64748b;
            font-size: 7px;
            padding: 0 8px 4px;
        }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td>
                <table class="brand-wrap">
                    <tr>
                        @if(!empty($logoDataUri))
                            <td class="logo-cell">
                                <img src="{{ $logoDataUri }}" alt="Logo Pelitatex" class="logo-img">
                            </td>
                        @endif
                        <td>
                            <p class="company-name">PELITATEX</p>
                            <p class="company-sub">Human Resources &amp; Payroll · {{ $employee->branch?->name ?? 'Kantor Pusat' }}</p>
                        </td>
                    </tr>
                </table>
            </td>
            <td class="slip-title-box">
                <p class="slip-title">{{ $slipTitle }}</p>
                <p class="slip-meta">
                    No. #{{ $slipNumber }} &nbsp;|&nbsp;
                    Periode: <strong>{{ $periodLabel }}</strong>
                </p>
            </td>
        </tr>
    </table>

    <table class="employee-box">
        <tr>
            <td class="emp-label">Nama Karyawan</td>
            <td class="emp-value">: {{ $employee->name }}</td>
            <td class="emp-label">NIK</td>
            <td class="emp-value">: {{ $employee->employee_number ?? '-' }}</td>
        </tr>
        <tr>
            <td class="emp-label">Toko / Unit</td>
            <td class="emp-value">: {{ $employee->branch?->name ?? '-' }}</td>
            <td class="emp-label">Divisi / Jabatan</td>
            <td class="emp-value">: {{ $employee->department?->name ?? '-' }} · {{ $employee->position?->name ?? '-' }}</td>
        </tr>
        <tr>
            <td class="emp-label">Sistem Kerja</td>
            <td class="emp-value">: {{ $workSystemLabel }}</td>
            <td class="emp-label">Tgl Pembayaran</td>
            <td class="emp-value">: {{ $paidAtLabel ?? 'Menunggu Pembayaran' }}</td>
        </tr>
    </table>

    <table class="panels-table">
        <tr>
            <td class="panel-left">
                <table class="detail-table">
                    <thead>
                        <tr>
                            <th class="th-income">Rincian Penerimaan</th>
                            <th class="th-income right">Nominal</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Tarif Upah Harian Pokok</td>
                            <td class="right">Rp {{ number_format((float) $item->daily_rate, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Upah Kerja ({{ $item->work_days }} hari × Rp {{ number_format((float) $item->daily_rate, 0, ',', '.') }})</td>
                            <td class="right">Rp {{ number_format((float) $item->gross_pay, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Potongan Hari Tidak Masuk ({{ $unpaidDays }} hari)</td>
                            <td class="right">Rp 0</td>
                        </tr>
                        <tr class="thp-row">
                            <td>TOTAL UPAH DITERIMA (TAKE HOME PAY)</td>
                            <td class="right">Rp {{ number_format((float) $item->gross_pay, 0, ',', '.') }}</td>
                        </tr>
                    </tbody>
                </table>
            </td>
            <td class="panel-right">
                <table class="detail-table">
                    <thead>
                        <tr>
                            <th class="th-attendance">Rekap Kehadiran</th>
                            <th class="th-attendance right">Jumlah</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Hadir Normal / WFH</td>
                            <td class="right">{{ $item->present_days + $item->wfh_days }} hari</td>
                        </tr>
                        <tr>
                            <td>Hadir Terlambat</td>
                            <td class="right">{{ $item->late_days }} hari</td>
                        </tr>
                        <tr>
                            <td>Izin / Sakit / Alpha</td>
                            <td class="right">{{ $item->leave_days }} / {{ $item->sick_days }} / {{ $item->absent_days }} hari</td>
                        </tr>
                        <tr class="att-total-row">
                            <td>Total Hari Dibayar</td>
                            <td class="right">{{ $item->work_days }} / {{ $expectedWorkDays }} hari</td>
                        </tr>
                    </tbody>
                </table>
            </td>
        </tr>
    </table>

    <div class="words-bar">
        <strong>Terbilang:</strong> <em>{{ $amountInWords }}</em>
    </div>

    <table class="sign-table">
        <tr>
            <td class="sign-box">
                <div>Diterima Oleh,</div>
                <div class="sign-space"></div>
                <div class="sign-line">{{ $employee->name }}</div>
                <div class="sign-role">{{ $employeeRoleLabel }}</div>
            </td>
            <td class="doc-note">
                Slip gaji ini diterbitkan oleh sistem HRD Pelitatex.<br>
                Dicetak pada {{ $generatedAt }}
            </td>
            <td class="sign-box">
                <div>Disahkan Oleh,</div>
                <div class="sign-space"></div>
                <div class="sign-line">{{ $paidByName ?? 'HRD & Finance' }}</div>
                <div class="sign-role">HRD / Payroll</div>
            </td>
        </tr>
    </table>
</body>
</html>
