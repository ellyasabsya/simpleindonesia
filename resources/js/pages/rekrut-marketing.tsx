import { Head } from '@inertiajs/react';
import { BarChart3, Users, Wallet } from 'lucide-react';

const KEUNGGULAN = [
    { icon: BarChart3, title: 'Kelola Event dengan Mudah', text: 'Semua dikelola dari satu platform SIMPLE.' },
    { icon: Users, title: 'Jangkau Peserta Lebih Luas', text: 'Bantu lembaga dan penyelenggara menjangkau lebih banyak peserta.' },
    { icon: Wallet, title: 'Raih Penghasilan dari Setiap Event', text: 'Dapatkan penghasilan tambahan dari event yang Anda bawa.' },
];

const LANGKAH = ['Hubungi admin lewat WhatsApp.', 'Kenalan dan dapatkan penjelasan program marketing.', 'Mulai ajak lembaga dan penyelenggara bergabung.'];

export default function RekrutMarketing({ whatsapp }: { whatsapp: string | null }) {
    const pesan = encodeURIComponent('Halo admin SIMPLE, saya tertarik bergabung sebagai marketing.');
    const wa = whatsapp ? `https://wa.me/${whatsapp}?text=${pesan}` : null;

    return (
        <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-amber-50 text-slate-800">
            <Head title="Rekrut Marketing" />
            <div className="mx-auto max-w-2xl px-5 py-10">
                <div className="rounded-3xl bg-gradient-to-br from-indigo-700 via-blue-600 to-violet-600 px-6 py-9 text-white shadow-lg shadow-indigo-500/20">
                    <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.25em] uppercase">Program Marketing</span>
                    <h1 className="mt-4 text-3xl leading-tight font-extrabold">Dapat Penghasilan Tambahan, Silakan Bergabung!</h1>
                    <p className="mt-3 text-sm text-white/85">Jadi bagian dari tim marketing SIMPLE dan bantu lebih banyak event berjalan lancar.</p>
                    {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-50">
                            Daftar lewat WhatsApp
                        </a>
                    )}
                </div>

                <div className="mt-6 space-y-3">
                    {KEUNGGULAN.map(({ icon: Icon, title, text }) => (
                        <div key={title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                                <Icon className="h-5 w-5" />
                            </div>
                            <div>
                                <div className="font-extrabold">{title}</div>
                                <div className="mt-0.5 text-sm text-slate-500">{text}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-6 rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm">
                    <h2 className="font-extrabold">Cara bergabung</h2>
                    <ol className="mt-3 space-y-2 text-sm text-slate-600">
                        {LANGKAH.map((t, i) => (
                            <li key={t} className="flex gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-extrabold text-white">{i + 1}</span>
                                {t}
                            </li>
                        ))}
                    </ol>
                </div>

                <p className="mt-6 text-center text-xs text-slate-400">Halaman sementara. Detail program akan diperbarui.</p>
            </div>
        </div>
    );
}
