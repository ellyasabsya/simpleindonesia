import { Head, Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

export default function ForgotPassword({ status }: { status?: string }) {
    const form = useForm({ email: '' });
    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/forgot-password');
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-violet-50 px-5 py-10 text-slate-800">
            <Head title="Lupa kata sandi" />
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white/90 p-7 shadow-xl shadow-indigo-500/10">
                <h1 className="text-2xl font-extrabold">Lupa kata sandi?</h1>
                <p className="mt-1 text-sm text-slate-500">Masukkan email akun Anda. Kami kirim link untuk mengatur kata sandi baru.</p>

                {status && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{status}</div>}

                <form onSubmit={submit} className="mt-5 space-y-4">
                    <div>
                        <label className="text-sm font-bold">Alamat email</label>
                        <input
                            type="email"
                            autoComplete="email"
                            autoCapitalize="off"
                            autoCorrect="off"
                            spellCheck={false}
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                            placeholder="nama@gmail.com"
                        />
                        {form.errors.email && <p className="mt-1.5 text-xs font-semibold text-rose-600">{form.errors.email}</p>}
                    </div>
                    <button type="submit" disabled={form.processing} className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60">
                        {form.processing ? 'Mengirim…' : 'Kirim link'}
                    </button>
                </form>

                <p className="mt-5 text-center text-sm text-slate-500">
                    <Link href="/login" className="font-bold text-indigo-600 hover:underline">Kembali ke halaman masuk</Link>
                </p>
            </div>
        </div>
    );
}
