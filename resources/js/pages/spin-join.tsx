import { Head } from '@inertiajs/react';

export default function SpinJoin({ eventTitle, name, active }: { eventTitle: string; name: string | null; active: boolean }) {
    return (
        <div className="fixed inset-0 z-[9999] grid place-items-center bg-gradient-to-br from-indigo-900 to-fuchsia-800 p-6 text-center text-white">
            <Head title="Roda Keberuntungan" />
            <style>{'.afab{display:none!important}'}</style>
            <div className="space-y-3">
                <p className="font-bold text-amber-300">{eventTitle}</p>
                <h1 className="text-3xl font-black">
                    {!name ? 'Anda belum terdaftar di acara ini' : active ? 'Anda sudah masuk undian!' : 'Nama Anda tidak diikutkan'}
                </h1>
                {name && <p className="text-2xl font-bold">{name}</p>}
                <p className="text-white/70">{name && active ? 'Perhatikan layar panggung.' : 'Hubungi panitia.'}</p>
            </div>
        </div>
    );
}
