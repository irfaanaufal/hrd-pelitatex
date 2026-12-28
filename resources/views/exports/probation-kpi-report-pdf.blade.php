@php
    $recommendationLabels = [
        'pass' => 'LULUS — DIREKOMENDASIKAN KARYAWAN TETAP',
        'fail' => 'TIDAK LULUS — TIDAK DIANGKAT TETAP',
    ];
    $predicate = $row['predicate'] ?? 'Belum Dinilai';
    $recText = $row['is_promoted']
        ? 'RESMI DIANGKAT MENJADI KARYAWAN TETAP'
        : ($row['recommendation'] !== null
            ? ($recommendationLabels[$row['recommendation']] ?? '-')
            : 'MENUNGGU HASIL EVALUASI');
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rapor KPI Probation - {{ $employee->name }}</title>
    <style>
        @page {
            margin: 18px 22px;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9px;
            color: #18181b;
            margin: 0;
            line-height: 1.4;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2px solid #8b232a;
            margin-bottom: 12px;
        }
        .header-table td {
            padding-bottom: 8px;
            vertical-align: middle;
        }
        .brand-wrap {
            border-collapse: collapse;
        }
        .brand-wrap td {
            padding: 0;
            vertical-align: middle;
        }
        .logo-img {
            width: 36px;
            height: 36px;
            display: block;
            margin-right: 10px;
        }
        .company-name {
            font-size: 14px;
            font-weight: 700;
            color: #111827;
            margin: 0;
        }
        .company-sub {
            font-size: 8px;
            color: #52525b;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            margin: 1px 0 0 0;
        }
        .doc-title {
            font-size: 12px;
            font-weight: 700;
            color: #8b232a;
            margin: 0 0 2px 0;
            text-align: right;
        }
        .doc-meta {
            font-size: 8px;
            color: #52525b;
            text-align: right;
            margin: 0;
        }
        .info-box {
            width: 100%;
            border-collapse: collapse;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            margin-bottom: 12px;
        }
        .info-box td {
            padding: 4.5px 8px;
            font-size: 8.5px;
        }
        .lbl {
            color: #64748b;
            width: 96px;
        }
        .val {
            color: #0f172a;
            font-weight: 600;
            width: 34%;
        }
        .section-title {
            font-size: 10px;
            font-weight: 700;
            color: #0f172a;
            margin: 12px 0 6px;
            border-left: 3px solid #8b232a;
            padding-left: 7px;
        }
        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .data-table th, .data-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 7px;
        }
        .data-table th {
            background: #f1f5f9;
            font-size: 8px;
            font-weight: 700;
            text-transform: uppercase;
            text-align: left;
        }
        .center { text-align: center; }
        .right { text-align: right; }
        .summary-bar {
            background: #fef2f2;
            border: 1px solid #fecaca;
            border-left: 4px solid #8b232a;
            padding: 8px 10px;
            margin: 10px 0 12px;
        }
        .summary-bar .score {
            font-size: 13px;
            font-weight: 700;
            color: #8b232a;
        }
        .notes-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .notes-grid td {
            width: 50%;
            border: 1px solid #cbd5e1;
            padding: 6px 8px;
            vertical-align: top;
            font-size: 8.5px;
        }
        .notes-heading {
            font-weight: 700;
            color: #334155;
            margin-bottom: 3px;
        }
        .sign-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 16px;
        }
        .sign-table td {
            width: 25%;
            text-align: center;
            vertical-align: bottom;
            font-size: 8.5px;
        }
        .sign-space { height: 38px; }
        .sign-line {
            border-top: 1px solid #94a3b8;
            width: 82%;
            margin: 0 auto;
            padding-top: 3px;
            font-weight: 600;
        }
        .sign-role {
            font-size: 7.5px;
            color: #64748b;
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
                            <td><img src="{{ $logoDataUri }}" alt="Logo Pelitatex" class="logo-img"></td>
                        @endif
                        <td>
                            <p class="company-name">PELITATEX</p>
                            <p class="company-sub">Human Resources Department · {{ $employee->branch?->name ?? 'Kantor Pusat' }}</p>
                        </td>
                    </tr>
                </table>
            </td>
            <td>
                <p class="doc-title">RAPOR EVALUASI KPI PROBATION</p>
                <p class="doc-meta">Dicetak: {{ $generatedAt }}</p>
            </td>
        </tr>
    </table>

    <table class="info-box">
        <tr>
            <td class="lbl">Nama Karyawan</td>
            <td class="val">: {{ $employee->name }}</td>
            <td class="lbl">NIK</td>
            <td class="val">: {{ $employee->employee_number }}</td>
        </tr>
        <tr>
            <td class="lbl">Toko / Unit</td>
            <td class="val">: {{ $employee->branch?->name ?? '-' }}</td>
            <td class="lbl">Divisi / Jabatan</td>
            <td class="val">: {{ $employee->department?->name ?? '-' }} · {{ $employee->position?->name ?? '-' }}</td>
        </tr>
        <tr>
            <td class="lbl">Tanggal Masuk</td>
            <td class="val">: {{ \Illuminate\Support\Carbon::parse($row['join_date'])->format('d/m/Y') }}</td>
            <td class="lbl">Akhir Probation</td>
            <td class="val">: {{ \Illuminate\Support\Carbon::parse($row['probation_end_date'])->format('d/m/Y') }}</td>
        </tr>
    </table>

    <div class="section-title">Rekap Evaluasi Bulanan (Masa Percobaan 3 Bulan)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th>Tahap</th>
                <th>Periode</th>
                <th class="center">Hadir / Kerja</th>
                <th class="center">Telat / Alpha</th>
                <th class="right">Absensi (30%)</th>
                <th class="right">Kinerja (70%)</th>
                <th class="right">Total Skor</th>
                <th class="center">Status</th>
            </tr>
        </thead>
        <tbody>
            @foreach($row['months'] as $month)
                @php
                    $obj = $month['objective'];
                    $rev = $month['review'];
                @endphp
                <tr>
                    <td><strong>Bulan ke-{{ $month['month_number'] }}</strong></td>
                    <td>{{ $month['label'] }}</td>
                    <td class="center">{{ $obj['paid_days'] }} / {{ $obj['working_days'] }} hr</td>
                    <td class="center">{{ $obj['late_days'] }} telat · {{ $obj['absent_days'] }} alpha</td>
                    <td class="right">{{ number_format((float) $obj['objective_weighted_score'], 2) }}</td>
                    <td class="right">{{ $rev !== null ? number_format((float) $rev['qualitative_weighted_score'], 2) : '-' }}</td>
                    <td class="right"><strong>{{ $rev !== null ? number_format((float) $rev['total_score'], 2) : '-' }}</strong></td>
                    <td class="center">
                        @if($rev === null)
                            Belum Dinilai
                        @elseif($rev['status'] === 'final')
                            Final
                        @else
                            Draft
                        @endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    @if($latestScoredMonth !== null)
        @php
            $latestReview = $latestScoredMonth['review'];
        @endphp
        <div class="section-title">Rincian Indikator Kinerja (Evaluasi Bulan ke-{{ $latestScoredMonth['month_number'] }})</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 30px;">No</th>
                    <th>Aspek Penilaian</th>
                    <th class="center" style="width: 65px;">Bobot</th>
                    <th class="center" style="width: 75px;">Skor (1–5)</th>
                    <th class="right" style="width: 85px;">Nilai Kontribusi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($latestReview['scores'] as $idx => $score)
                    <tr>
                        <td class="center">{{ $idx + 1 }}</td>
                        <td>{{ $score['criterion_label'] }}</td>
                        <td class="center">{{ $score['weight'] }}%</td>
                        <td class="center">{{ $score['score'] }} / 5</td>
                        <td class="right">{{ number_format((float) $score['weighted_score'], 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <table class="notes-grid">
            <tr>
                <td>
                    <div class="notes-heading">Kelebihan / Pencapaian</div>
                    <div>{{ $latestReview['strengths'] ?: '-' }}</div>
                </td>
                <td>
                    <div class="notes-heading">Area Perbaikan</div>
                    <div>{{ $latestReview['improvements'] ?: '-' }}</div>
                </td>
            </tr>
        </table>
    @endif

    <div class="summary-bar">
        <table style="width: 100%; border-collapse: collapse;">
            <tr>
                <td>
                    <div style="font-size: 8px; color: #52525b;">REKOMENDASI &amp; KEPUTUSAN AKHIR</div>
                    <div style="font-weight: 700; font-size: 10px; color: #111827;">{{ $recText }}</div>
                </td>
                <td class="right">
                    <div style="font-size: 8px; color: #52525b;">RATA-RATA SKOR ({{ $predicate }})</div>
                    <div class="score">{{ $row['average_score'] !== null ? number_format((float) $row['average_score'], 2) : '-' }} / 100</div>
                </td>
            </tr>
        </table>
    </div>

    <table class="sign-table">
        <tr>
            <td>
                <div>Karyawan Ybs,</div>
                <div class="sign-space"></div>
                <div class="sign-line">{{ $employee->name }}</div>
                <div class="sign-role">{{ $employee->position?->name ?? 'Probation' }}</div>
            </td>
            <td>
                <div>Atasan / Kepala Unit,</div>
                <div class="sign-space"></div>
                <div class="sign-line">&nbsp;</div>
                <div class="sign-role">Penilai Lapangan</div>
            </td>
            <td>
                <div>HRD,</div>
                <div class="sign-space"></div>
                <div class="sign-line">&nbsp;</div>
                <div class="sign-role">Human Resources</div>
            </td>
            <td>
                <div>Disetujui Oleh,</div>
                <div class="sign-space"></div>
                <div class="sign-line">&nbsp;</div>
                <div class="sign-role">Owner / Pimpinan</div>
            </td>
        </tr>
    </table>
</body>
</html>
