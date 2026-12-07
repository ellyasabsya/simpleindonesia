import { usePage as usePageProps } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Download, Plus, ScanLine, Search, Send, Trash2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { CARD, FIELD, GROUP, MUTED, PRESS } from '../kit/soft';

type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'file';
type Field = { key: string; label: string; archived?: boolean };
type Item = { key?: string; label: string; type: FieldType; required: boolean; optionsText: string; stage: 'register' | 'after' };
type Row = {
    id: number; source?: 'tiket'; participant_code: string | null; name: string; email: string; phone: string | null; school: string | null; category: string | null;
    status: string; amount: number; proof: boolean; note: string | null; at: string; followup_done: boolean;
    teams: { name: string; category: string | null }[]; answers: Record<string, unknown>;
};

type Props = {
    eventId: number;
    fee: number;
    isTeam: boolean;
    published: boolean;
    quota: number | null;
    used: number;
    menunggu: number;
    disetujui: number;
    total: number;
    hasAfter: boolean;
    tab: 'data' | 'form'; setTab: (t: 'data' | 'form') => void;
    q: string; setQ: (v: string) => void;
    st: string; setSt: (v: string) => void;
    statusMap: Record<string, { label: string; style: string }>;
    list: Row[];
    view: Row[];
    pg: number; pages: number; setPage: (n: number) => void;
    shown: Field[];
    answer: (r: Row, k: string) => ReactNode;
    review: (r: Row, s: 'terdaftar' | 'ditolak') => void;
    onDelete: (r: Row) => void;
    items: Item[];
    types: { value: FieldType; label: string }[];
    patch: (i: number, p: Partial<Item>) => void;
    move: (i: number, d: number) => void;
    add: () => void;
    remove: (i: number) => void;
    save: () => void;
    saving: boolean;
    saved: boolean;
    errors: string[];
    sentAt: string | null;
    sendBusy: boolean;
    canSend: boolean;
    onSend: () => void;
    formDone: number;
    responses: { key: string; name: string; email: string; code: string | null; filled: boolean; answers: [string, string][] }[];
};

const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);
const sel = 'h-10 min-w-0 rounded-xl px-3 text-base ' + FIELD;
const tabCls = (on: boolean) =>
    'inline-flex h-10 flex-1 items-center justify-center rounded-full px-3 text-xs font-medium ' + PRESS + ' ' +
    (on ? 'bg-indigo-600 text-white dark:bg-indigo-500' : CARD + ' text-slate-800 dark:text-slate-100');
const mini = 'flex size-9 shrink-0 items-center justify-center rounded-full disabled:opacity-30 ' + FIELD + ' ' + PRESS;

/** Registrasi lewat formulir dan bukti transfer, HP (ringkas). */
export default function RegistrasiFormMobile(p: Props) {
    const paid = p.fee > 0;
    const who = p.isTeam ? 'Tim' : 'Peserta';
    const netIncome = usePageProps<{ netIncome?: { transfer: number; tiket: number } }>().props.netIncome;
    const title = paid ? 'Pendaftaran formulir dan bukti transfer' : 'Pendaftaran lewat formulir';
    const desc = paid
        ? who + ' mengisi formulir dan mengunggah bukti transfer ' + rupiah(p.fee) + (p.isTeam ? ' per tim' : '') + '. Anda yang memverifikasinya.'
        : who + ' cukup mengisi formulir, tanpa biaya.';
    const stats: [string, string][] = [
        [p.isTeam ? 'Tim' : 'Pendaftar', String(p.used) + (p.quota ? '/' + p.quota : '')],
        ['Menunggu', String(p.menunggu)],
        ['Disetujui', String(p.disetujui)],
    ];

    return (
        <div className="space-y-3 pb-24">
            <section className={'space-y-2.5 rounded-2xl p-3 ' + CARD}>
                <h2 className="text-sm leading-tight font-semibold">{title}</h2>
                <details>
                    <summary className="cursor-pointer text-[12px] font-medium text-indigo-700 dark:text-indigo-300">Keterangan</summary>
                    <p className={'mt-1 text-xs leading-snug ' + MUTED}>{desc}</p>
                </details>
                {!p.published && <p className="text-[12px] font-medium text-amber-700 dark:text-amber-300">Event belum terbit, jadi form publik belum bisa dibuka.</p>}

                <div className="grid grid-cols-3 divide-x divide-slate-900/[0.07] dark:divide-white/10">
                    {stats.map(([l, n]) => (
                        <div key={l} className="text-center">
                            <p className="text-base leading-tight font-semibold">{n}</p>
                            <p className={'text-[12px] ' + MUTED}>{l}</p>
                        </div>
                    ))}
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-slate-900/[0.07] pt-2.5 dark:border-white/10">
                    <p className={'text-[12px] ' + MUTED}>Pendapatan bersih</p>
                    <p className="text-base font-semibold">{rupiah((netIncome?.transfer ?? 0) + (netIncome?.tiket ?? 0))}</p>
                </div>

                <div className="flex gap-1.5">
                    <button type="button" onClick={() => p.setTab('data')} className={tabCls(p.tab === 'data')}>Pendaftar ({p.total})</button>
                    <button type="button" onClick={() => p.setTab('form')} className={tabCls(p.tab === 'form')}>Form tambahan</button>
                </div>

                {p.tab === 'data' && (
                    <>
                        <label className={'flex h-10 items-center gap-2 rounded-xl px-3 ' + FIELD}>
                            <Search className="size-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
                            <input type="search" value={p.q} onChange={(e) => p.setQ(e.target.value)} placeholder="Cari nama, email, sekolah, atau tim" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400" />
                        </label>
                        <div className="flex items-center gap-2">
                            <select value={p.st} onChange={(e) => p.setSt(e.target.value)} className={sel + ' min-w-0 flex-1'}>
                                <option value="">Semua status</option>
                                {Object.entries(p.statusMap).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                            </select>
                            <a href={'/panel/event/' + p.eventId + '/registrasi/export'} aria-label="Ekspor Excel" className={'flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white dark:bg-indigo-500 ' + PRESS}><Download className="size-4" /></a>
                            <a href={'/panel/event/' + p.eventId + '/checkin'} aria-label="Buka scanner" className={'flex size-10 shrink-0 items-center justify-center rounded-xl ' + FIELD + ' ' + PRESS}><ScanLine className="size-4" /></a>
                        </div>
                    </>
                )}
            </section>

            {p.tab === 'data' && (
                <section>
                    <p className={'mb-1 px-1 text-[12px] ' + MUTED}>Daftar pendaftar ({p.list.length})</p>
                    {p.view.length === 0 ? (
                        <div className={'rounded-2xl px-4 py-8 text-center text-[13px] ' + FIELD + ' ' + MUTED}>{p.total === 0 ? 'Belum ada pendaftar.' : 'Tidak ada data yang cocok.'}</div>
                    ) : (
                        <div className={GROUP}>
                            {p.view.map((r) => {
                                const s = p.statusMap[r.status] ?? { label: r.status, style: '' };
                                const cls = r.status === 'tiket' ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300' : r.status === 'terdaftar' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                    : r.status === 'menunggu' ? 'bg-amber-500/10 text-amber-800 dark:text-amber-200'
                                    : r.status === 'ditolak' ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                    : 'bg-slate-500/10 text-slate-600 dark:text-slate-300';
                                const teams = r.teams.map((t) => t.name + (t.category ? ' (' + t.category + ')' : '')).join(', ');
                                const answers = p.shown.filter((x) => r.answers[x.key] != null && r.answers[x.key] !== '');
                                return (
                                    <div key={r.id} className="space-y-0.5 px-3 py-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm leading-tight font-semibold">{r.name}</span>
                                                <span className={'block truncate text-[12px] leading-snug ' + MUTED}>{[r.email, r.phone].filter(Boolean).join(' · ')}</span>
                                            </span>
                                            <span className={'shrink-0 rounded-full px-2 py-0.5 text-[12px] font-medium ' + cls}>{s.label}</span>
                                        </div>
                                        <p className={'truncate text-[12px] leading-snug ' + MUTED}>
                                            {[r.participant_code, r.school, p.isTeam ? teams : r.category].filter(Boolean).join(' · ')}
                                        </p>
                                        <p className={'flex flex-wrap items-center gap-x-2 text-[12px] leading-snug ' + MUTED}>
                                            {paid && <span>{rupiah(r.amount)}</span>}
                                            {paid && (r.proof
                                                ? <a href={'/panel/event/' + p.eventId + '/registrasi/bukti/' + r.id} target="_blank" rel="noreferrer" className="font-medium text-indigo-700 underline dark:text-indigo-300">Bukti</a>
                                                : <span>Tanpa bukti</span>)}
                                            <span>{r.at}</span>
                                        </p>
                                        {r.status === 'ditolak' && r.note && <p className={'text-[12px] ' + MUTED}>Alasan: {r.note}</p>}
                                        {r.status === 'terdaftar' && !p.isTeam && p.hasAfter && <p className={'text-[12px] ' + MUTED}>{r.followup_done ? 'Data lengkap' : 'Menunggu data lanjutan'}</p>}
                                        {answers.length > 0 && (
                                            <details>
                                                <summary className="cursor-pointer text-[12px] font-medium text-indigo-700 dark:text-indigo-300">Data formulir ({answers.length})</summary>
                                                <dl className="mt-1 space-y-0.5 text-[12px]">
                                                    {answers.map((x) => (
                                                        <div key={x.key} className="flex gap-1.5"><dt className={'shrink-0 ' + MUTED}>{x.label}{x.archived ? ' (arsip)' : ''}:</dt><dd className="min-w-0 break-words">{p.answer(r, x.key)}</dd></div>
                                                    ))}
                                                </dl>
                                            </details>
                                        )}
                                        <div className="flex justify-end gap-1 pt-0.5">
                                            {r.source !== 'tiket' && r.status !== 'terdaftar' && <button type="button" aria-label="Setujui" onClick={() => p.review(r, 'terdaftar')} className={'flex h-10 items-center gap-1 rounded-full bg-emerald-500/10 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 ' + PRESS}><Check className="size-4" /> Setujui</button>}
                                            {r.source !== 'tiket' && r.status !== 'ditolak' && <button type="button" aria-label="Tolak" onClick={() => p.review(r, 'ditolak')} className={'flex h-10 items-center gap-1 rounded-full bg-amber-500/10 px-3 text-xs font-medium text-amber-800 dark:text-amber-200 ' + PRESS}><X className="size-4" /> Tolak</button>}
                                            {r.source !== 'tiket' && <button type="button" aria-label="Hapus pendaftar" onClick={() => p.onDelete(r)} className={'flex size-9 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 ' + PRESS}><Trash2 className="size-4" /></button>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    {p.pages > 1 && (
                        <nav className="mt-2 flex items-center justify-between gap-3">
                            <button type="button" disabled={p.pg <= 1} onClick={() => p.setPage(p.pg - 1)} aria-label="Sebelumnya" className={'flex size-9 items-center justify-center rounded-full disabled:opacity-40 ' + CARD}><ChevronLeft className="size-4" /></button>
                            <span className={'text-xs ' + MUTED}>{p.pg} / {p.pages}</span>
                            <button type="button" disabled={p.pg >= p.pages} onClick={() => p.setPage(p.pg + 1)} aria-label="Berikutnya" className={'flex size-9 items-center justify-center rounded-full disabled:opacity-40 ' + CARD}><ChevronRight className="size-4" /></button>
                        </nav>
                    )}
                </section>
            )}

            {p.tab === 'form' && (
                <section className="space-y-2">
                    {p.items.map((f, i) => (
                        <div key={f.key ?? 'new-' + i} className={'space-y-2 rounded-2xl p-3 ' + CARD}>
                            <input value={f.label} onChange={(e) => p.patch(i, { label: e.target.value })} placeholder="Label kolom, misalnya Nama sekolah" maxLength={120} className={'h-10 w-full rounded-xl px-3 text-base outline-none ' + FIELD} />
                            <div className={'grid gap-2 ' + (p.isTeam ? 'grid-cols-1' : 'grid-cols-2')}>
                                <select value={f.type} onChange={(e) => p.patch(i, { type: e.target.value as FieldType })} className={sel}>
                                    {p.types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                                {!p.isTeam && (
                                    <select value={f.stage} onChange={(e) => p.patch(i, { stage: e.target.value as 'register' | 'after' })} className={sel}>
                                        <option value="register">Saat daftar</option>
                                        <option value="after">Setelah disetujui</option>
                                    </select>
                                )}
                            </div>
                            {(f.type === 'select' || f.type === 'checkbox') && (
                                <textarea value={f.optionsText} onChange={(e) => p.patch(i, { optionsText: e.target.value })} rows={3} placeholder={'Satu pilihan per baris\nContoh:\nSD\nSMP\nSMA'} className={'w-full rounded-xl px-3 py-2 text-base outline-none ' + FIELD} />
                            )}
                            {f.type === 'file' && <p className={'text-[12px] leading-snug ' + MUTED}>JPG, PNG, WEBP, atau PDF, maksimal 5 MB. Berkas privat, hanya bisa dibuka dari tab Pendaftar.</p>}
                            <div className="flex items-center gap-2">
                                <label className="mr-auto flex items-center gap-2 text-[13px] font-medium">
                                    <input type="checkbox" checked={f.required} onChange={(e) => p.patch(i, { required: e.target.checked })} className="size-4" /> Wajib
                                </label>
                                <button type="button" className={mini} disabled={i === 0} onClick={() => p.move(i, -1)} aria-label="Naik"><ArrowUp className="size-4" /></button>
                                <button type="button" className={mini} disabled={i === p.items.length - 1} onClick={() => p.move(i, 1)} aria-label="Turun"><ArrowDown className="size-4" /></button>
                                <button type="button" className={'flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 ' + PRESS} onClick={() => p.remove(i)} aria-label="Hapus"><Trash2 className="size-4" /></button>
                            </div>
                        </div>
                    ))}

                    {p.errors.length > 0 && (
                        <div className="space-y-0.5 rounded-2xl bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                            {p.errors.map((e, i) => <div key={i}>{e}</div>)}
                        </div>
                    )}

                    <div data-aksi-form className="space-y-2">
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={p.add} className={'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-dashed border-indigo-300 text-[13px] font-medium text-indigo-700 dark:border-indigo-400/40 dark:text-indigo-300 ' + PRESS}>
                                <Plus className="size-4" /> Tambah kolom
                            </button>
                            <button type="button" onClick={p.save} disabled={p.saving} className={'h-10 flex-1 rounded-full bg-indigo-600 text-sm font-medium text-white disabled:opacity-60 dark:bg-indigo-500 ' + PRESS}>{p.saving ? 'Menyimpan...' : 'Simpan form'}</button>
                        </div>
                        {p.saved && <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"><Check className="size-4" /> Tersimpan</span>}
                    </div>
                    <div className={'space-y-3 rounded-3xl p-4 ' + CARD}>
                        <div className="flex items-center gap-3">
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30"><Send className="size-5" /></div>
                            <div className="min-w-0 flex-1">
                                <div className="text-[15px] font-semibold">Kirim form ke peserta</div>
                                <span className={'mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ' + (p.sentAt ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-800 dark:text-amber-200')}>{p.sentAt ? 'Terakhir dikirim ' + p.sentAt : 'Belum dikirim'}</span>
                            </div>
                        </div>
                        <div>
                            <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400"><span>Kemajuan pengisian</span><span>{p.formDone} dari {p.responses.length} sudah mengisi</span></div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: (p.responses.length ? Math.round((p.formDone / p.responses.length) * 100) : 0) + '%' }} /></div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={p.onSend} disabled={p.sendBusy || !p.canSend} className={'flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-sm font-medium text-white disabled:opacity-50 ' + PRESS}><Send className="size-4" /> {p.sendBusy ? 'Mengirim...' : p.sentAt ? 'Kirim ulang ke yang belum isi' : 'Kirim ke peserta'}</button>
                        </div>
                    </div>

                    <div className={GROUP}>
                        <div className="px-4 py-3 text-[15px] font-semibold">Jawaban peserta</div>
                        {p.responses.length === 0 && <p className={'px-4 py-6 text-center text-sm ' + MUTED}>Belum ada peserta yang disetujui.</p>}
                        {p.responses.map((r) => (
                            <div key={r.key} className="space-y-1.5 px-4 py-3">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">{r.code && <div className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">{r.code}</div>}<div className="truncate text-sm font-semibold">{r.name}</div><div className={'truncate text-xs ' + MUTED}>{r.email}</div></div>
                                    <span className={'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ' + (r.filled ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-800 dark:text-amber-200')}>{r.filled ? 'Sudah isi' : 'Belum isi'}</span>
                                </div>
                                {r.answers.filter(([, v]) => v !== '').map(([l, v]) => (
                                    <div key={l} className="flex justify-between gap-3 text-xs"><span className={MUTED}>{l}</span><span className="min-w-0 break-words text-right font-medium">{v}</span></div>
                                ))}
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
