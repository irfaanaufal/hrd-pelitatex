const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
});

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

export function formatDate(value: string | null | undefined): string {
    if (!value) {
        return '-';
    }

    const [year, month, day] = value.slice(0, 10).split('-').map(Number);

    if (!year || !month || !day) {
        return '-';
    }

    return dateFormatter.format(new Date(year, month - 1, day));
}

export function formatDateTime(value: string | null | undefined): string {
    if (!value) {
        return '-';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '-';
    }

    return dateTimeFormatter.format(date);
}

export function formatTime(value: string | null | undefined): string {
    if (!value) {
        return '-';
    }

    return value.slice(0, 5);
}

export function formatRupiah(
    value: string | number | null | undefined,
): string {
    const numeric = typeof value === 'string' ? Number(value) : value;

    if (numeric === null || numeric === undefined || Number.isNaN(numeric)) {
        return '-';
    }

    return currencyFormatter.format(numeric);
}

export function toDateInput(value: string | null | undefined): string {
    return value ? value.slice(0, 10) : '';
}

export function todayInput(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${now.getFullYear()}-${month}-${day}`;
}

export function toTimeInput(value: string | null | undefined): string {
    return value ? value.slice(0, 5) : '';
}

export function formatDurationCompact(seconds: number): string {
    if (seconds <= 0) {
        return '';
    }

    if (seconds < 60) {
        return `${seconds} dtk`;
    }

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0 && minutes > 0) {
        return `${hours} jam ${minutes} mnt`;
    }

    if (hours > 0) {
        return `${hours} jam`;
    }

    return `${minutes} mnt`;
}

export function initials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
}

export function computeTotalDays(start: string, end: string): number {
    if (!start || !end) {
        return 0;
    }

    const startDate = new Date(`${start}T00:00:00`);
    const endDate = new Date(`${end}T00:00:00`);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return 0;
    }

    const diff = Math.floor(
        (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
    );

    return diff < 0 ? 0 : diff + 1;
}

export function parseSecondsOfDay(
    value: string | null | undefined,
): number | null {
    if (!value) {
        return null;
    }

    const match = value
        .trim()
        .match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);

    if (!match) {
        return null;
    }

    return (
        Number(match[1]) * 3600 +
        Number(match[2]) * 60 +
        Number(match[3] ?? '0')
    );
}

export function addSecondsToTime(time: string, deltaSeconds: number): string {
    const base = parseSecondsOfDay(time);

    if (base === null) {
        return '-';
    }

    const total = Math.min(Math.max(base + deltaSeconds, 0), 23 * 3600 + 3599);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;

    return [hours, minutes, seconds]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');
}

export function isImagePath(value: string | null | undefined): boolean {
    if (!value) {
        return false;
    }

    return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(value);
}

export function isPdfPath(value: string | null | undefined): boolean {
    if (!value) {
        return false;
    }

    return /\.pdf(\?.*)?$/i.test(value);
}
