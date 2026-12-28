<style>
    .excel-preview-body {
        background: #f4f4f5;
        padding: 16px 24px 32px;
        font-size: 11px !important;
    }
    .excel-preview-bar {
        position: sticky;
        top: 0;
        z-index: 20;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin: -16px -24px 16px;
        padding: 12px 24px;
        background: #ffffff;
        border-bottom: 1px solid #e4e4e7;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .excel-preview-meta {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .excel-preview-tag {
        display: inline-block;
        padding: 3px 8px;
        border-radius: 6px;
        background: #dcfce7;
        color: #15803d;
        font-size: 11px;
        font-weight: 600;
    }
    .excel-preview-name {
        font-size: 13px;
        font-weight: 600;
        color: #18181b;
    }
    .excel-preview-actions {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .excel-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 34px;
        padding: 0 14px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        text-decoration: none;
        cursor: pointer;
        border: 1px solid #d4d4d8;
        background: #ffffff;
        color: #18181b;
    }
    .excel-btn:hover {
        background: #f4f4f5;
    }
    .excel-btn-primary {
        border-color: #18181b;
        background: #18181b;
        color: #ffffff;
    }
    .excel-btn-primary:hover {
        background: #27272a;
    }
    .excel-preview-sheet {
        background: #ffffff;
        border: 1px solid #e4e4e7;
        border-radius: 10px;
        padding: 18px 20px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        overflow-x: auto;
    }
    @media print {
        .excel-preview-body {
            background: #ffffff;
            padding: 0;
        }
        .excel-preview-bar {
            display: none !important;
        }
        .excel-preview-sheet {
            border: 0;
            border-radius: 0;
            padding: 0;
            box-shadow: none;
        }
    }
</style>
<div class="excel-preview-bar">
    <div class="excel-preview-meta">
        <span class="excel-preview-tag">Preview Excel (.xlsx)</span>
        <span class="excel-preview-name">{{ $excelFilename ?? 'laporan.xlsx' }}</span>
    </div>
    <div class="excel-preview-actions">
        <button type="button" class="excel-btn" onclick="window.print()">
            Cetak
        </button>
        <a href="{{ $excelDownloadUrl }}" class="excel-btn excel-btn-primary">
            Download Excel (.xlsx)
        </a>
    </div>
</div>
