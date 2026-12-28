import { Head } from '@inertiajs/react';

const STATUS_TITLES: Record<number, string> = {
    401: 'Sesi Tidak Sah',
    403: 'Akses Ditolak',
    404: 'Halaman Tidak Ditemukan',
    419: 'Halaman Kedaluwarsa',
    429: 'Terlalu Banyak Permintaan',
    500: 'Terjadi Kesalahan Sistem',
    503: 'Layanan Sedang Pemeliharaan',
};

export default function ErrorPage({ status }: { status: number }) {
    const title = STATUS_TITLES[status] ?? `Error ${status}`;

    return (
        <>
            <Head title={`${status} - ${title}`} />

            <main className="error-cage-backdrop relative flex min-h-svh items-center justify-center overflow-hidden">
                <div
                    aria-hidden="true"
                    className="error-cage-bars pointer-events-none absolute inset-0 z-20"
                />

                <h1 className="relative z-10 m-0 flex items-center justify-center select-none">
                    <span
                        className="error-cage-code"
                        data-code={String(status)}
                    >
                        {status}
                    </span>
                </h1>
            </main>
        </>
    );
}
