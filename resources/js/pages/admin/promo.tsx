import { Head, router, useForm } from '@inertiajs/react';
import { ExternalLink, ImagePlus, MousePointerClick, Pencil, Plus, Trash2, X } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import AdminLayout from '@/components/admin/admin-layout';

type Row = {
    id: number;
    title: string;
    image_url: string;
    url: string;
    show_event: boolean;
    show_tiket: boolean;
    show_voting: boolean;
    starts_at: string | null;
    ends_at: string | null;
    sort: number;
    active: boolean;
    clicks: number;
    status: { key: string; label: string };
};
type Shape = {
    title: string;
    url: string;
    image: File | null;
    show_event: boolean;
    show_tiket: boolean;
    show_voting: boolean;
    starts_at: string;
    ends_at: string;
    sort: string;
    active: boolean;
};

const blank: Shape = { title: '', url: '', image: null, show_event: true, show_tiket: true, show_voting: true, starts_at: '', ends_at: '', sort: '0', active: true };
const STATUS: Record<string, string> = {
    tayang: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
    terjadwal: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
    berakhir: 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300',
    nonaktif: 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300',
};
const input =
    'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-white/5';
const label = 'text-xs font-bold uppercase tracking-wider text-slate-500';
const card = 'rounded-2xl border border-slate-200 bg-white/80 shadow-sm dark:border-white/10 dark:bg-white/5';
const outlineBtn =
    'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/20';

function Err({ m }: { m?: string }) {
    return m ? <p className="mt-1 text-xs font-semibold text-rose-600">{m}</p> : null;
}

export default function Promo({ promos }: { promos: Row[] }) {
    const form = useForm<Shape>(blank);
    const [editing, setEditing] = useState<Row | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    const reset = () => {
        form.setData(blank);
        form.clearErrors();
        setEditing(null);
        setPreview(null);
        if (fileRef.current) fileRef.current.value = '';
    };

    const edit = (r: Row) => {
        form.setData({
            title: r.title, url: r.url, image: null, show_event: r.show_event, show_tiket: r.show_tiket, show_voting: r.show_voting,
            starts_at: r.starts_at ?? '', ends_at: r.ends_at ?? '', sort: String(r.sort), active: r.active,
        });
        form.clearErrors();
        setEditing(r);
        setPreview(r.image_url);
        if (fileRef.current) fileRef.current.value = '';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const pick = (f: File | null) => {
        form.setData('image', f);
        setPreview(f ? URL.createObjectURL(f) : (editing?.image_url ?? null));
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(editing ? `/admin/promo/${editing.id}` : '/admin/promo', { forceFormData: true, preserveScroll: true, onSuccess: reset });
    };

    const toggle = (r: Row) => router.patch(`/admin/promo/${r.id}/aktif`, {}, { preserveScroll: true });
    const remove = (r: Row) => {
        if (confirm(`Hapus promo "${r.title}"? Tindakan ini tidak bisa dibatalkan.`)) {
            router.delete(`/admin/promo/${r.id}`, { preserveScroll: true, onSuccess: () => editing?.id === r.id && reset() });
        }
    };

    const pageBox = (key: 'show_event' | 'show_tiket' | 'show_voting', text: string) => (
        <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.data[key]} onChange={(e) => form.setData(key, e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            {text}
        </label>
    );

    return (
        <AdminLayout title="Promo">
            <Head title="Promo" />
            <div className="w-full space-y-5">
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-yellow-500 to-orange-500 px-6 py-6 text-white shadow-lg shadow-amber-500/20">
                    <h2 className="text-2xl font-extrabold">Promo</h2>
                    <p className="mt-1 max-w-2xl text-sm text-white/90">
                        Gambar promo tampil sebagai carousel di kartu emas halaman Event, Tiket, dan Voting versi HP. Klik gambar membuka link tujuan.
                    </p>
                </div>

                <form onSubmit={submit} className={`${card} space-y-4 p-5`}>
                    <div className="flex items-center justify-between">
                        <h3 className="text-base font-extrabold">{editing ? `Ubah promo: ${editing.title}` : 'Tambah promo'}</h3>
                        {editing && (
                            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-slate-800">
                                <X className="h-4 w-4" /> Batal ubah
                            </button>
                        )}
                    </div>

                    <div className="grid gap-5 md:grid-cols-[200px_1fr]">
                        <div>
                            <div className={label}>Gambar (rasio 4:5)</div>
                            <button
                                type="button"
                                onClick={() => fileRef.current?.click()}
                                className="mt-1 flex aspect-[4/5] w-full max-w-[200px] items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-indigo-400 dark:border-white/20 dark:bg-white/5"
                            >
                                {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-8 w-8" />}
                            </button>
                            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
                            <p className="mt-1 text-xs text-slate-500">JPG, PNG, atau WebP, maks. 4 MB.{editing && ' Kosongkan jika tidak ingin mengganti gambar.'}</p>
                            <Err m={form.errors.image} />
                        </div>

                        <div className="space-y-4">
                            <div>
                                <div className={label}>Judul (hanya untuk admin)</div>
                                <input className={input} value={form.data.title} maxLength={120} onChange={(e) => form.setData('title', e.target.value)} placeholder="Contoh: Promo bergabung jadi penyelenggara" />
                                <Err m={form.errors.title} />
                            </div>
                            <div>
                                <div className={label}>Link tujuan</div>
                                <input className={input} value={form.data.url} onChange={(e) => form.setData('url', e.target.value)} placeholder="https://contoh.com/daftar atau /lembaga/daftar" />
                                <Err m={form.errors.url} />
                            </div>
                            <div>
                                <div className={label}>Tampil di halaman</div>
                                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                                    {pageBox('show_event', 'Event')}
                                    {pageBox('show_tiket', 'Tiket')}
                                    {pageBox('show_voting', 'Voting')}
                                </div>
                                <Err m={form.errors.show_event} />
                            </div>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <div className={label}>Mulai tayang</div>
                                    <input type="date" className={input} value={form.data.starts_at} onChange={(e) => form.setData('starts_at', e.target.value)} />
                                    <Err m={form.errors.starts_at} />
                                </div>
                                <div>
                                    <div className={label}>Akhir tayang</div>
                                    <input type="date" className={input} min={form.data.starts_at || undefined} value={form.data.ends_at} onChange={(e) => form.setData('ends_at', e.target.value)} />
                                    <Err m={form.errors.ends_at} />
                                </div>
                                <div>
                                    <div className={label}>Urutan</div>
                                    <input type="number" min={0} max={9999} className={input} value={form.data.sort} onChange={(e) => form.setData('sort', e.target.value)} />
                                    <Err m={form.errors.sort} />
                                </div>
                            </div>
                            <p className="text-xs text-slate-500">Kosongkan tanggal agar tayang terus. Tanggal akhir berlaku sampai pukul 23:59 WIB. Urutan kecil tampil lebih dulu.</p>
                            <label className="flex items-center gap-2 text-sm font-semibold">
                                <input type="checkbox" checked={form.data.active} onChange={(e) => form.setData('active', e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                                Aktif
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button type="submit" disabled={form.processing} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60">
                            <Plus className="h-4 w-4" /> {form.processing ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Tambah promo'}
                        </button>
                    </div>
                </form>

                <div className="grid gap-3 md:grid-cols-2">
                    {promos.length === 0 && <div className={`${card} p-6 text-center text-sm text-slate-500 md:col-span-2`}>Belum ada promo. Kartu emas polos tampil sampai ada promo aktif.</div>}
                    {promos.map((r) => (
                        <div key={r.id} className={`${card} flex gap-4 p-4`}>
                            <img src={r.image_url} alt="" className="aspect-[4/5] w-24 shrink-0 rounded-xl object-cover" />
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="truncate text-base font-extrabold">{r.title}</span>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS[r.status.key] ?? STATUS.nonaktif}`}>{r.status.label}</span>
                                </div>
                                <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-xs text-indigo-600 hover:underline">
                                    <ExternalLink className="h-3 w-3 shrink-0" /> <span className="truncate">{r.url}</span>
                                </a>
                                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                    {r.show_event && <span className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-white/10">Event</span>}
                                    {r.show_tiket && <span className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-white/10">Tiket</span>}
                                    {r.show_voting && <span className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-white/10">Voting</span>}
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-1"><MousePointerClick className="h-3.5 w-3.5" /> {r.clicks.toLocaleString('id-ID')} klik</span>
                                    <span>{r.starts_at || r.ends_at ? `${r.starts_at ?? 'Sekarang'} s/d ${r.ends_at ?? 'seterusnya'}` : 'Tayang terus'}</span>
                                    <span>Urutan {r.sort}</span>
                                </div>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <button type="button" onClick={() => edit(r)} className={`${outlineBtn} inline-flex items-center gap-1.5`}><Pencil className="h-3.5 w-3.5" /> Ubah</button>
                                    <button type="button" onClick={() => toggle(r)} className={outlineBtn}>{r.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                                    <button type="button" onClick={() => remove(r)} className={`${outlineBtn} inline-flex items-center gap-1.5 !text-rose-600`}><Trash2 className="h-3.5 w-3.5" /> Hapus</button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </AdminLayout>
    );
}
