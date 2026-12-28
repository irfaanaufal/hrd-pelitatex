@php
    $renderSections = $sections ?? [[
        'month' => $month ?? now()->format('Y-m'),
        'monthLabel' => $monthLabel ?? now()->format('Y-m'),
        'days' => $days ?? [],
    ]];
    $documentTitle = $periodLabel ?? ($renderSections[0]['monthLabel'] ?? 'Laporan Absensi Bulanan');
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Absensi Bulanan - {{ $documentTitle }}</title>
    <style>
        @page {
            margin: 14px 16px;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 8px;
            color: #18181b;
            margin: 0;
        }
        .month-section {
            page-break-after: always;
        }
        .month-section:last-child {
            page-break-after: auto;
        }
        .header {
            margin-bottom: 8px;
        }
        .title {
            font-size: 13px;
            font-weight: 700;
            margin: 0 0 2px 0;
        }
        .subtitle {
            font-size: 8px;
            color: #52525b;
            margin: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
        }
        th, td {
            border: 1px solid #d4d4d8;
            padding: 2px 1px;
            text-align: center;
            vertical-align: middle;
            word-wrap: break-word;
        }
        th {
            background-color: #f4f4f5;
            font-weight: 700;
            font-size: 7px;
        }
        th.col-no, td.col-no {
            width: 18px;
        }
        th.col-name, td.col-name {
            width: 82px;
            text-align: left;
            padding: 2px 4px;
            font-size: 7.5px;
        }
        td.col-name {
            font-weight: 600;
        }
        th.sunday {
            background-color: #fee2e2;
            color: #b91c1c;
        }
        td.sunday {
            background-color: #fafafa;
        }
        .weekday {
            font-weight: 400;
            font-size: 6px;
            color: #71717a;
        }
        th.sunday .weekday {
            color: #b91c1c;
        }
        .time-cell {
            font-size: 7px;
            font-weight: 700;
            line-height: 1.15;
        }
        .time-alert {
            color: #ca8a04;
        }
        .time-muted {
            color: #71717a;
        }
        .empty {
            color: #a1a1aa;
            font-size: 7px;
        }
        .badge {
            display: inline-block;
            padding: 1px 2px;
            border-radius: 2px;
            font-size: 6px;
            font-weight: 700;
        }
        .badge-wfh { background: #ccfbf1; color: #0f766e; }
        .badge-leave { background: #e0f2fe; color: #0369a1; }
        .badge-sick { background: #ede9fe; color: #6d28d9; }
        .badge-absent { background: #ffe4e6; color: #be123c; }
        .badge-holiday { background: #f4f4f5; color: #525252; }
        th.col-summary, td.col-summary {
            width: 21px;
            font-size: 6.5px;
            font-weight: 700;
        }
        th.col-summary-start, td.col-summary-start {
            border-left: 2px solid #a1a1aa;
        }
        .sum-present { background: #ecfdf5; color: #047857; }
        .sum-late { background: #fffbeb; color: #b45309; }
        .sum-leave { background: #e0f2fe; color: #0369a1; }
        .sum-sick { background: #ede9fe; color: #6d28d9; }
        .sum-absent { background: #ffe4e6; color: #be123c; }
        .sum-zero { color: #a1a1aa; font-weight: 400; }
        .footer {
            margin-top: 6px;
            font-size: 7px;
            color: #71717a;
        }
    </style>
</head>
<body @class(['excel-preview-body' => !empty($excelDownloadUrl)])>
    @if(!empty($excelDownloadUrl))
        @include('exports.partials.excel-preview-bar')
        <div class="excel-preview-sheet">
    @endif
    @foreach($renderSections as $section)
        <div class="month-section">
            <div class="header">
                <p class="title">Laporan Absensi Bulanan &mdash; {{ $section['monthLabel'] }}</p>
                <p class="subtitle">
                    @if(count($renderSections) > 1) Periode: {{ $documentTitle }} &middot; @endif
                    @if($branchName) Toko: {{ $branchName }} &middot; @endif
                    @if($departmentName) Divisi: {{ $departmentName }} &middot; @endif
                    Dicetak: {{ now()->format('d/m/Y H:i') }}
                </p>
            </div>

            <table>
                <thead>
                    <tr>
                        <th class="col-no">No</th>
                        <th class="col-name">Nama</th>
                        @foreach($section['days'] as $dayMeta)
                            <th class="{{ $dayMeta['is_sunday'] ? 'sunday' : '' }}">
                                <div>{{ $dayMeta['day'] }}</div>
                                <div class="weekday">{{ $dayMeta['weekday'] }}</div>
                            </th>
                        @endforeach
                        <th class="col-summary col-summary-start sum-present">Hadir</th>
                        <th class="col-summary sum-late">Telat</th>
                        <th class="col-summary sum-leave">Izin</th>
                        <th class="col-summary sum-sick">Sakit</th>
                        <th class="col-summary sum-absent">Alpha</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($employees as $index => $employee)
                        @php($dayMap = (array) $employee['days'])
                        @php($summary = \App\Services\MonthlyAttendanceReportService::summarizeMonth($dayMap, $section['days']))
                        <tr>
                            <td class="col-no">{{ $index + 1 }}</td>
                            <td class="col-name">{{ $employee['name'] }}</td>
                            @foreach($section['days'] as $dayMeta)
                                @php($cell = $dayMap[$dayMeta['date']] ?? null)
                                <td class="{{ $dayMeta['is_sunday'] ? 'sunday' : '' }}">
                                    @if($cell === null && $dayMeta['is_sunday'])
                                        <span class="badge badge-holiday">Libur</span>
                                    @elseif($cell === null)
                                        <span class="empty">-</span>
                                    @elseif($cell['status'] === 'wfh')
                                        <span class="badge badge-wfh">WFH</span>
                                    @elseif($cell['status'] === 'leave')
                                        <span class="badge badge-leave">Izin</span>
                                    @elseif($cell['status'] === 'sick')
                                        <span class="badge badge-sick">Sakit</span>
                                    @elseif($cell['status'] === 'absent')
                                        <span class="badge badge-absent">Alpha</span>
                                    @elseif($cell['status'] === 'holiday')
                                        <span class="badge badge-holiday">Libur</span>
                                    @else
                                        @php($isLate = $cell['status'] === 'late' || ($cell['late_seconds'] ?? 0) > 0)
                                        @php($isEarlyLeaving = !empty($cell['check_out']) && ($cell['early_leaving_seconds'] ?? 0) > 0)
                                        <div class="time-cell">
                                            <div class="{{ $isLate ? 'time-alert' : '' }}">{{ $cell['check_in'] ? substr($cell['check_in'], 0, 5) : '--:--' }}</div>
                                            <div class="{{ $isEarlyLeaving ? 'time-alert' : (empty($cell['check_out']) ? 'time-muted' : '') }}">{{ !empty($cell['check_out']) ? substr($cell['check_out'], 0, 5) : '--:--' }}</div>
                                        </div>
                                    @endif
                                </td>
                            @endforeach
                            <td class="col-summary col-summary-start {{ $summary['present'] > 0 ? 'sum-present' : 'sum-zero' }}">{{ $summary['present'] }}</td>
                            <td class="col-summary {{ $summary['late'] > 0 ? 'sum-late' : 'sum-zero' }}">{{ $summary['late'] }}</td>
                            <td class="col-summary {{ $summary['leave'] > 0 ? 'sum-leave' : 'sum-zero' }}">{{ $summary['leave'] }}</td>
                            <td class="col-summary {{ $summary['sick'] > 0 ? 'sum-sick' : 'sum-zero' }}">{{ $summary['sick'] }}</td>
                            <td class="col-summary {{ $summary['absent'] > 0 ? 'sum-absent' : 'sum-zero' }}">{{ $summary['absent'] }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="{{ 7 + count($section['days']) }}">Tidak ada data karyawan.</td>
                        </tr>
                    @endforelse
                </tbody>
            </table>

            <div class="footer">
                Keterangan: Baris atas = Jam Masuk, Baris bawah = Jam Keluar (warna kuning = Terlambat / Pulang Cepat).
            </div>
        </div>
    @endforeach
    @if(!empty($excelDownloadUrl))
        </div>
    @endif
</body>
</html>
