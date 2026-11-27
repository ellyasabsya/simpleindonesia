import { Head, Link, useForm } from '@inertiajs/react';
import { Eye, EyeOff } from 'lucide-react';
import { FormEvent, useState } from 'react';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const form = useForm({ token, email: email ?? '', password: '', password_confirmation: '' });
    const [show, setShow] = useState(false);
    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/reset-password');
    };
    const field = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30';

    return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-violet-50 px-5 py-10 text-slate-800">
            <Head title="Atur kata sandi" />
            <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white/90 p-7 shadow-xl shadow-indigo-500/10">
                <h1 className="text-2xl font-extrabold">Atur kata sandi</h1>
                <p className="mt-1 text-sm text-slate-500">Buat kata sandi baru untuk akun Anda (minimal 8 karakter).</p>

                <form onSubmit={submit} className="mt-5 space-y-4">
                    <div>
                        <label className="text-sm font-bold">Alamat email</label>
                        <input type="email" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} className={field} />
                        {form.errors.email && <p className="mt-1.5 text-xs font-semibold text-rose-600">{form.errors.email}</p>}
                    </div>
                    <div>
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-bold">Kata sandi baru</label>
                            <button type="button" onClick={() => setShow((v) => !v)} className="text-slate-400 hover:text-slate-700" aria-label="Tampilkan atau sembunyikan kata sandi">
                                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        <input type={show ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} className={field} />
                        {form.errors.password && <p className="mt-1.5 text-xs font-semibold text-rose-600">{form.errors.password}</p>}
                    </div>
                    <div>
                        <label className="text-sm font-bold">Ulangi kata sandi baru</label>
                        <input type={show ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={form.data.password_confirmation} onChange={(e) => form.setData('password_confirmation', e.target.value)} className={field} />
                    </div>
                    <button type="submit" disabled={form.processing} className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60">
                        {form.processing ? 'Menyimpan…' : 'Simpan kata sandi'}
                    </button>
                </form>

                <p className="mt-5 text-center text-sm text-slate-500">
                    <Link href="/login" className="font-bold text-indigo-600 hover:underline">Kembali ke halaman masuk</Link>
                </p>
            </div>
        </div>
    );
}
