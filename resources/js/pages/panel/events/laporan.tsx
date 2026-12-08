import PanelLayout from '@/components/panel/panel-layout';
import { Link, router, usePage } from '@inertiajs/react';
import { createPortal } from 'react-dom';
import { Activity, BarChart3, Calendar, CheckCircle2, ChevronRight, Clock, Gavel, History, Layers, Printer, ScanLine, Ticket, Users, UserX, Wallet, type LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';

type Sum = { total: number; lunas: number; menunggu: number; batal: number; revenue: number; tickets: number; hadir: number };
type Fin = { gross: number; service_fee: number; mdr_fee: number; expense: number; balance: number; bySource: Record<string, { n: number; gross: number }> };
type Sub = Sum & { id: number; title: string };
type TypeRow = { sub: string; name: string; price: number; quota: number; sold: number; hadir: number; revenue: number };
type Point = { key: string; date: string; n: number; revenue: number };
type Att = { total: number; hadir: number; pct: number | null };
type Act = { type: string; title: string; detail: string; amount: number | null; at: string };
type Props = {
    isParent: boolean;
    summary: Sum;
    subs: Sub[];
    types: TypeRow[];
    cats: { name: string; n: number }[];
    trend: { date: string; n: number }[];
    series?: Point[];
    payment?: { lunas: number; menunggu: number; batal: number };
    period?: { days: number | null; label: string; from: string | null; to: string | null };
    prev?: Sum | null;
    finance?: Fin | null;
    attendance?: Att;
    prevAttendance?: Att | null;
    activity?: Act[];
    tabs?: string[];
};

const TAB_LABEL: Record<string, { label: string; Icon: LucideIcon }> = {
    ringkasan: { label: 'Ringkasan', Icon: Layers },
    peserta: { label: 'Peserta', Icon: Users },
    keuangan: { label: 'Keuangan', Icon: Wallet },
    tiket: { label: 'Tiket & Kehadiran', Icon: Ticket },
    kehadiran: { label: 'Kehadiran', Icon: ScanLine },
    penilaian: { label: 'Penilaian', Icon: Gavel },
    aktivitas: { label: 'Aktivitas', Icon: History },
};
const PERIODS = [
    { v: 0, l: 'Semua waktu' },
    { v: 7, l: '7 hari terakhir' },
    { v: 30, l: '30 hari terakhir' },
    { v: 90, l: '90 hari terakhir' },
];

const NAVY = '#312e81';
const TEAL = '#0f9d8f';
const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5';
const rp = (n: number) => 'Rp' + n.toLocaleString('id-ID');
const th = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500';

const delta = (cur: number, prev?: number | null) => (prev == null || prev === 0 ? null : Math.round(((cur - prev) / prev) * 100));

function Delta({ cur, prev, upGood = true }: { cur: number; prev?: number | null; upGood?: boolean }) {
    const d = delta(cur, prev);
    if (d === null) return <div className="mt-2 h-4 text-[11px] text-slate-400">&nbsp;</div>;
    const good = d === 0 ? null : d > 0 === upGood;
    const tone = good === null ? 'text-slate-500' : good ? 'text-emerald-600' : 'text-rose-600';
    return <div className={`mt-2 text-[11px] font-semibold ${tone}`}>{d > 0 ? '↑ +' : d < 0 ? '↓ ' : ''}{d}% dari periode lalu</div>;
}

function Empty({ text }: { text: string }) {
    return (
        <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-white/10"><BarChart3 className="size-5" /></span>
            <p className="text-sm font-semibold text-slate-500">{text}</p>
        </div>
    );
}

function LineChart({ data, color, fmt, label }: { data: { date: string; v: number }[]; color: string; fmt: (n: number) => string; label: string }) {
    const gid = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
    const W = 640, H = 220, L = 46, R = 16, T = 20, B = 30;
    const top = Math.max(0, ...data.map((d) => d.v));
    if (data.length === 0 || top === 0) return <Empty text="Belum ada data pada periode ini." />;
    const step = top <= 4 ? 1 : Math.ceil(top / 4);
    const yMax = Math.ceil(top / step) * step;
    const ticks = Array.from({ length: Math.floor(yMax / step) + 1 }, (_, i) => i * step);
    const px = (i: number) => (data.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (data.length - 1));
    const py = (v: number) => T + (1 - v / yMax) * (H - T - B);
    const pts = data.map((d, i) => ({ x: px(i), y: py(d.v), d }));
    let line = '';
    pts.forEach((p, i) => {
        if (i === 0) line = `M${p.x},${p.y}`;
        else {
            const q = pts[i - 1];
            const cx = (q.x + p.x) / 2;
            line += ` C${cx},${q.y} ${cx},${p.y} ${p.x},${p.y}`;
        }
    });
    const base = H - B;
    const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x},${base} L${pts[0].x},${base} Z` : '';
    const every = Math.max(1, Math.ceil(pts.length / 7));
    const showDots = pts.length <= 31;

    return (
        <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[480px]" role="img" aria-label={label}>
                <defs>
                    <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                </defs>
                {ticks.map((v) => (
                    <g key={v}>
                        <line x1={L} x2={W - R} y1={py(v)} y2={py(v)} stroke="currentColor" strokeOpacity={v === 0 ? 0.25 : 0.1} strokeDasharray={v === 0 ? undefined : '4 4'} />
                        <text x={L - 8} y={py(v) + 4} textAnchor="end" className="fill-slate-500" fontSize="11" fontWeight="600">{fmt(v)}</text>
                    </g>
                ))}
                {area && <path d={area} fill={`url(#${gid})`} />}
                {pts.length > 1 && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
                {pts.map((p, i) => (
                    <g key={p.d.date + i}>
                        {showDots && <circle cx={p.x} cy={p.y} r="3.5" fill="#fff" stroke={color} strokeWidth="2.5"><title>{`${p.d.date}: ${fmt(p.d.v)}`}</title></circle>}
                        {i % every === 0 && <text x={p.x} y={H - 8} textAnchor="middle" className="fill-slate-500" fontSize="11" fontWeight="600">{p.d.date}</text>}
                    </g>
                ))}
            </svg>
        </div>
    );
}

function Donut({ parts }: { parts: { label: string; v: number; color: string }[] }) {
    const total = parts.reduce((a, b) => a + b.v, 0);
    if (total === 0) return <Empty text="Belum ada transaksi." />;
    const r = 42, c = 2 * Math.PI * r;
    let off = 0;
    const main = Math.round((parts[0].v / total) * 100);
    return (
        <div className="flex flex-wrap items-center justify-center gap-6">
            <svg viewBox="0 0 120 120" className="size-36 shrink-0" role="img" aria-label="Distribusi status pembayaran">
                <g transform="rotate(-90 60 60)">
                    <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
                    {parts.map((p) => {
                        const len = (p.v / total) * c;
                        const el = <circle key={p.label} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} />;
                        off += len;
                        return el;
                    })}
                </g>
                <text x="60" y="58" textAnchor="middle" className="fill-slate-900 dark:fill-white" fontSize="20" fontWeight="800">{main}%</text>
                <text x="60" y="74" textAnchor="middle" className="fill-slate-500" fontSize="9" fontWeight="600">{parts[0].label}</text>
            </svg>
            <ul className="space-y-2 text-sm">
                {parts.map((p) => (
                    <li key={p.label} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: p.color }} />
                        <span className="w-20 text-slate-600 dark:text-slate-300">{p.label}</span>
                        <span className="font-bold tabular-nums">{p.v}</span>
                        <span className="text-xs text-slate-400">({Math.round((p.v / total) * 100)}%)</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function Ring({ att }: { att?: Att }) {
    if (!att || att.total === 0) return <Empty text="Belum ada peserta untuk dihitung kehadirannya." />;
    const r = 42, c = 2 * Math.PI * r, pct = att.pct ?? 0;
    return (
        <div className="flex flex-wrap items-center justify-center gap-6">
            <svg viewBox="0 0 120 120" className="size-36 shrink-0" role="img" aria-label="Tingkat kehadiran">
                <g transform="rotate(-90 60 60)">
                    <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="12" />
                    <circle cx="60" cy="60" r={r} fill="none" stroke={TEAL} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} />
                </g>
                <text x="60" y="68" textAnchor="middle" className="fill-slate-900 dark:fill-white" fontSize="22" fontWeight="800">{pct}%</text>
            </svg>
            <div>
                <div className="text-3xl font-extrabold tabular-nums">{att.hadir.toLocaleString('id-ID')}</div>
                <div className="text-sm text-slate-500">hadir dari {att.total.toLocaleString('id-ID')} peserta</div>
            </div>
        </div>
    );
}

function Panel({ title, Icon, children, className = '' }: { title: string; Icon: LucideIcon; children: React.ReactNode; className?: string }) {
    return (
        <section className={`${card} p-4 md:p-5 ${className}`}>
            <h3 className="mb-3 flex items-center gap-2 text-[15px] font-bold" style={{ color: NAVY }}>
                <Icon className="size-4.5" style={{ color: TEAL }} /> <span className="dark:text-white">{title}</span>
            </h3>
            {children}
        </section>
    );
}

function Activities({ items }: { items: Act[] }) {
    if (items.length === 0) return <Empty text="Belum ada aktivitas." />;
    return (
        <ul className="space-y-3">
            {items.map((a, i) => (
                <li key={i} className="flex items-start gap-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: a.type === 'pembayaran' ? TEAL : NAVY }} />
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{a.title}</div>
                        <div className="truncate text-xs text-slate-500">{a.detail}</div>
                        <div className="text-[11px] text-slate-400">{new Date(a.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                    {a.amount != null && <span className="shrink-0 text-xs font-bold text-emerald-700">{rp(a.amount)}</span>}
                </li>
            ))}
        </ul>
    );
}

function TypesTable({ types, isParent }: { types: TypeRow[]; isParent: boolean }) {
    if (types.length === 0) return <Empty text="Belum ada jenis tiket." />;
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-slate-200 dark:border-white/10"><tr>
                    {isParent && <th className={th}>Sub-event</th>}
                    <th className={th}>Tiket</th><th className={th}>Harga</th><th className={th}>Terjual / kuota</th><th className={th}>Hadir</th><th className={th}>Pendapatan</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {types.map((t, i) => (
                        <tr key={`${t.sub}-${t.name}-${i}`}>
                            {isParent && <td className="px-4 py-3 font-semibold">{t.sub}</td>}
                            <td className="px-4 py-3 font-semibold">{t.name}</td>
                            <td className="px-4 py-3">{t.price > 0 ? rp(t.price) : 'Gratis'}</td>
                            <td className="px-4 py-3 tabular-nums">{t.sold} / {t.quota}</td>
                            <td className="px-4 py-3 tabular-nums">{t.hadir}</td>
                            <td className="px-4 py-3 font-semibold tabular-nums">{rp(t.revenue)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function SubsTable({ subs }: { subs: Sub[] }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
                <thead className="border-b border-slate-200 dark:border-white/10"><tr>
                    <th className={th}>Sub-event</th><th className={th}>Peserta</th><th className={th}>Lunas</th><th className={th}>Menunggu</th><th className={th}>Pendapatan</th><th className={th}>Hadir</th><th className={th} />
                </tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {subs.map((c) => (
                        <tr key={c.id}>
                            <td className="px-4 py-3 font-semibold">{c.title}</td>
                            <td className="px-4 py-3 tabular-nums">{c.total}</td>
                            <td className="px-4 py-3 tabular-nums">{c.lunas}</td>
                            <td className="px-4 py-3 tabular-nums">{c.menunggu}</td>
                            <td className="px-4 py-3 font-semibold tabular-nums">{rp(c.revenue)}</td>
                            <td className="px-4 py-3 tabular-nums">{c.tickets > 0 ? `${c.hadir}/${c.tickets}` : '-'}</td>
                            <td className="px-4 py-3 text-right"><Link href={`/panel/event/${c.id}/laporan`} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white" style={{ background: NAVY }}>Detail<ChevronRight className="size-3.5" /></Link></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

const printFmt = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : String(n));

function PrintLine({ data, color }: { data: { date: string; v: number }[]; color: string }) {
    if (data.length === 0) return <div style={{ fontSize: '8pt', color: '#64748b' }}>Belum ada data.</div>;
    const W = 320, H = 96, L = 38, R = 8, T = 8, B = 18;
    const max = Math.max(1, ...data.map((d) => d.v));
    const x = (i: number) => L + (data.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (data.length - 1));
    const y = (v: number) => T + (H - T - B) * (1 - v / max);

    return (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            <line x1={L} y1={y(0)} x2={W - R} y2={y(0)} stroke="#cbd5e1" strokeWidth="1" />
            <line x1={L} y1={y(max)} x2={W - R} y2={y(max)} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
            <text x={L - 4} y={y(max) + 3} textAnchor="end" fontSize="9" fill="#64748b">{printFmt(max)}</text>
            <text x={L - 4} y={y(0) + 3} textAnchor="end" fontSize="9" fill="#64748b">0</text>
            {data.length > 1 && <polyline points={data.map((d, i) => `${x(i)},${y(d.v)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" />}
            {data.map((d, i) => <circle key={i} cx={x(i)} cy={y(d.v)} r="2.5" fill={color} />)}
            <text x={x(0)} y={H - 4} textAnchor={data.length === 1 ? 'middle' : 'start'} fontSize="9" fill="#64748b">{data[0].date}</text>
            {data.length > 1 && <text x={x(data.length - 1)} y={H - 4} textAnchor="end" fontSize="9" fill="#64748b">{data[data.length - 1].date}</text>}
        </svg>
    );
}

function PrintSec({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="lp-sec">
            <h3>{title}</h3>
            {children}
        </section>
    );
}

function PrintRow({ l, v, bold = false, note }: { l: string; v: string; bold?: boolean; note?: string }) {
    return (
        <div className={`lp-row${bold ? ' lp-bold' : ''}`}>
            <span>{l}{note ? <small> {note}</small> : null}</span>
            <span>{v}</span>
        </div>
    );
}

/** Lembar khusus cetak (satu halaman): dipasang di body, tersembunyi di layar, satu-satunya yang tampil saat cetak. */
function PrintSheet({ p, stats, orient, title }: { p: Props; stats: { label: string; value: string }[]; orient: 'portrait' | 'landscape'; title: string }) {
    const { isParent, summary: s, types, cats, period, attendance, finance = null } = p;
    const series = p.series ?? [];
    const pay = p.payment ?? { lunas: s.lunas, menunggu: s.menunggu, batal: s.batal };
    const fx = finance as (typeof finance & { sales?: number; share?: number; share_percent?: number; direct?: number; income?: number; shared_sources?: string[] }) | null;
    const sharePct = fx?.share_percent ?? 0;
    const net = fx?.income ?? finance?.gross ?? s.revenue;
    const cols = orient === 'landscape' ? 3 : 2;
    const periode = [period?.label, period?.from && period?.to ? `${period.from} s/d ${period.to}` : null].filter(Boolean).join(' · ');
    const printed = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });

    return (
        <div id="lap-print-root">
            <style>{`
                #lap-print-root { display: none; }
                @page { size: A4 ${orient}; margin: 10mm; }
                @media print {
                    html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
                    body > *:not(#lap-print-root) { display: none !important; }
                    #lap-print-root { display: block !important; color: #0f172a; font-size: 9pt; line-height: 1.35; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    #lap-print-root h1 { margin: 0; font-size: 15pt; color: ${NAVY}; }
                    #lap-print-root h3 { margin: 0 0 4px; font-size: 9.5pt; color: ${NAVY}; }
                    #lap-print-root .lp-kop { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid ${NAVY}; padding-bottom: 6px; margin-bottom: 8px; }
                    #lap-print-root .lp-kop small { display: block; color: #475569; font-size: 8.5pt; }
                    #lap-print-root .lp-cards { display: grid; grid-template-columns: repeat(${orient === 'landscape' ? 7 : 4}, 1fr); gap: 6px; margin-bottom: 8px; }
                    #lap-print-root .lp-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 7px; }
                    #lap-print-root .lp-card b { display: block; font-size: 12pt; color: ${NAVY}; }
                    #lap-print-root .lp-card span { font-size: 7.5pt; color: #475569; }
                    #lap-print-root .lp-grid { display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 8px; margin-bottom: 8px; }
                    #lap-print-root .lp-sec { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; break-inside: avoid; }
                    #lap-print-root .lp-row { display: flex; justify-content: space-between; gap: 8px; padding: 1.5px 0; border-bottom: 1px dotted #e2e8f0; }
                    #lap-print-root .lp-row small { color: #64748b; font-size: 7.5pt; }
                    #lap-print-root .lp-bold { font-weight: 800; }
                    #lap-print-root table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
                    #lap-print-root th { background: #f1f5f9; text-align: left; }
                    #lap-print-root th, #lap-print-root td { border: 1px solid #cbd5e1; padding: 2px 5px; }
                    #lap-print-root td.r, #lap-print-root th.r { text-align: right; }
                    #lap-print-root .lp-foot { margin-top: 6px; font-size: 7.5pt; color: #64748b; }
                }
            `}</style>

            <div className="lp-kop">
                <div>
                    <h1>{isParent ? 'Laporan gabungan' : 'Laporan event'}</h1>
                    {title ? <small>{title}</small> : null}
                </div>
                <div style={{ textAlign: 'right' }}>
                    <small>{periode}</small>
                    <small>Dicetak {printed}</small>
                </div>
            </div>

            <div className="lp-cards">
                {stats.map((c) => (
                    <div key={c.label} className="lp-card"><span>{c.label}</span><b>{c.value}</b></div>
                ))}
            </div>

            <div className="lp-grid">
                <PrintSec title="Rekap keuangan">
                    {finance ? (
                        <>
                            <PrintRow l="Penjualan" v={rp(fx?.sales ?? finance.gross)} note="tiket + voting" />
                            {sharePct > 0 && <PrintRow l={`Bagi hasil ${sharePct}%`} v={`− ${rp(fx?.share ?? 0)}`} />}
                            {(fx?.direct ?? 0) > 0 && <PrintRow l="Pemasukan langsung" v={rp(fx?.direct ?? 0)} note="transfer" />}
                            <PrintRow l="Pendapatan bersih" v={rp(net)} bold />
                            <PrintRow l="Biaya layanan" v={rp(finance.service_fee)} note="dibayar pembeli" />
                            <PrintRow l="Pengeluaran" v={rp(finance.expense)} />
                            <PrintRow l="Saldo" v={rp(finance.balance)} bold />
                            {([['transfer', 'Transfer pendaftaran'], ['tiket', 'Penjualan tiket'], ['voting', 'Voting']] as [string, string][]).map(([k, label]) => (
                                <PrintRow key={k} l={`${label} (${finance.bySource[k]?.n ?? 0})`} v={rp(finance.bySource[k]?.gross ?? 0)} />
                            ))}
                        </>
                    ) : (
                        <PrintRow l="Pendapatan bersih" v={rp(s.revenue)} bold />
                    )}
                </PrintSec>

                <PrintSec title="Tren pendaftaran"><PrintLine color={TEAL} data={series.map((x) => ({ date: x.date, v: x.n }))} /></PrintSec>
                <PrintSec title="Tren pendapatan bersih"><PrintLine color={NAVY} data={series.map((x) => ({ date: x.date, v: x.revenue }))} /></PrintSec>

                <PrintSec title="Peserta per kategori">
                    {cats.length === 0 ? <div style={{ color: '#64748b' }}>Belum ada peserta berkategori.</div> : cats.map((c) => <PrintRow key={c.name} l={c.name} v={String(c.n)} />)}
                </PrintSec>

                <PrintSec title="Kehadiran dan pembayaran">
                    <PrintRow l="Hadir" v={`${attendance?.hadir ?? 0} dari ${attendance?.total ?? 0}${attendance?.pct != null ? ` (${attendance.pct}%)` : ''}`} />
                    <PrintRow l="Lunas / terverifikasi" v={String(pay.lunas)} />
                    <PrintRow l="Menunggu" v={String(pay.menunggu)} />
                    <PrintRow l="Batal / kedaluwarsa" v={String(pay.batal)} />
                </PrintSec>
            </div>

            {types.length > 0 && (
                <PrintSec title="Rincian per jenis tiket">
                    <table>
                        <thead>
                            <tr>
                                {isParent && <th>Sub-event</th>}
                                <th>Jenis tiket</th><th className="r">Harga</th><th className="r">Kuota</th><th className="r">Terjual</th><th className="r">Hadir</th><th className="r">Pendapatan bersih</th>
                            </tr>
                        </thead>
                        <tbody>
                            {types.map((t, i) => (
                                <tr key={i}>
                                    {isParent && <td>{t.sub}</td>}
                                    <td>{t.name}</td><td className="r">{rp(t.price)}</td><td className="r">{t.quota > 0 ? t.quota : '-'}</td><td className="r">{t.sold}</td><td className="r">{t.hadir}</td><td className="r">{rp(t.revenue)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </PrintSec>
            )}

            <div className="lp-foot">Pendapatan di laporan ini adalah pendapatan bersih: penjualan dikurangi bagi hasil (bila ada) ditambah pemasukan langsung.</div>
        </div>
    );
}

export default function Laporan(p: Props) {
    const unitMode: string = (p as any).unitMode ?? 'orang';
    const { isParent, summary: s, subs, types, cats, payment, period, prev, attendance, prevAttendance, activity = [], tabs = ['ringkasan'], finance = null } = p;
    const fx = finance as (typeof finance & { sales?: number; share?: number; share_percent?: number; direct?: number; income?: number; shared_sources?: string[] }) | null;
    const url = usePage().url.split('?')[0];
    const [tab, setTab] = useState(tabs[0] ?? 'ringkasan');
    const [orient, setOrient] = useState<'portrait' | 'landscape'>('portrait');
    const [printMenu, setPrintMenu] = useState(false);
    const pageProps = usePage().props as unknown as { event?: { title?: string; name?: string } };
    const eventTitle = pageProps.event?.title ?? pageProps.event?.name ?? '';
    const doPrint = (o: 'portrait' | 'landscape') => {
        setOrient(o);
        setPrintMenu(false);
        setTimeout(() => window.print(), 150);
    };
    const series = p.series ?? [];
    const days = period?.days ?? 0;
    const pct = attendance?.pct ?? null;

    const setPeriod = (v: number) => router.get(url, v ? { periode: v } : {}, { preserveScroll: true, preserveState: true });

    const stats: { label: string; value: string; Icon: LucideIcon; tone: string; d: React.ReactNode }[] = [
        { label: unitMode === 'tim' ? 'Total tim' : unitMode === 'campur' ? 'Total pendaftar' : 'Total peserta', value: unitMode === 'campur' ? `${(s as any).teams.total} tim · ${(s as any).solo.total} orang` : s.total.toLocaleString('id-ID'), Icon: Users, tone: 'bg-indigo-50 text-indigo-600', d: <Delta cur={s.total} prev={prev?.total} /> },
        { label: unitMode === 'tim' ? 'Tim terverifikasi' : unitMode === 'campur' ? 'Terverifikasi' : 'Peserta terverifikasi', value: unitMode === 'campur' ? `${(s as any).teams.lunas} tim · ${(s as any).solo.lunas} orang` : s.lunas.toLocaleString('id-ID'), Icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600', d: <Delta cur={s.lunas} prev={prev?.lunas} /> },
        { label: 'Menunggu', value: s.menunggu.toLocaleString('id-ID'), Icon: Clock, tone: 'bg-amber-50 text-amber-600', d: <Delta cur={s.menunggu} prev={prev?.menunggu} upGood={false} /> },
        { label: 'Batal / kedaluwarsa', value: s.batal.toLocaleString('id-ID'), Icon: UserX, tone: 'bg-rose-50 text-rose-600', d: <Delta cur={s.batal} prev={prev?.batal} upGood={false} /> },
        { label: 'Total pengunjung', value: ((s as { visitors?: number }).visitors ?? 0).toLocaleString('id-ID'), Icon: Users, tone: 'bg-violet-50 text-violet-600', d: <Delta cur={(s as { visitors?: number }).visitors ?? 0} prev={(prev as { visitors?: number } | null)?.visitors} /> },
        { label: 'Pendapatan bersih', value: rp(s.revenue), Icon: Wallet, tone: 'bg-teal-50 text-teal-600', d: <Delta cur={s.revenue} prev={prev?.revenue} /> },
        {
            label: 'Tingkat kehadiran', value: pct === null ? '-' : `${pct}%`, Icon: ScanLine, tone: 'bg-sky-50 text-sky-600',
            d: pct !== null && prevAttendance?.pct != null
                ? <div className={`mt-2 text-[11px] font-semibold ${pct >= prevAttendance.pct ? 'text-emerald-600' : 'text-rose-600'}`}>{pct >= prevAttendance.pct ? '↑ +' : '↓ '}{pct - prevAttendance.pct} poin dari periode lalu</div>
                : <div className="mt-2 h-4" />,
        },
    ];

    const pay = payment ?? { lunas: s.lunas, menunggu: s.menunggu, batal: s.batal };

    return (
        <PanelLayout title="Laporan">
            {typeof document !== 'undefined' && createPortal(<PrintSheet p={p} stats={stats} orient={orient} title={eventTitle} />, document.body)}
            <div className="space-y-4 pb-24 md:space-y-5 md:pb-0">
                <header className={`${card} flex flex-wrap items-center gap-4 p-4 md:p-5`}>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: NAVY }}><BarChart3 className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-bold md:text-xl" style={{ color: NAVY }}><span className="dark:text-white">{isParent ? 'Laporan gabungan' : 'Laporan event'}</span></h2>
                        <p className="text-[13px] text-slate-500">{isParent ? 'Angka dijumlahkan dari semua sub-event.' : 'Ringkasan performa dan aktivitas event.'}</p>
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center print:hidden">
                        <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white pl-3 sm:w-auto dark:border-white/10 dark:bg-white/5">
                            <Calendar className="size-4 shrink-0 text-slate-400" />
                            <select value={days} onChange={(e) => setPeriod(Number(e.target.value))} aria-label="Periode laporan" style={{ border: 0, background: 'transparent', height: '100%', paddingLeft: 0, outline: 'none' }} className="min-w-0 flex-1 pr-8 text-sm font-semibold">
                                {PERIODS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                            </select>
                        </label>
                        <div className="relative w-full sm:w-auto">
                            <button type="button" onClick={() => setPrintMenu((v) => !v)} aria-haspopup="menu" aria-expanded={printMenu} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold sm:w-auto" style={{ borderColor: TEAL, color: TEAL }}><Printer className="size-4" /> Cetak</button>
                            {printMenu && (
                                <div role="menu" className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-slate-900">
                                    {([['portrait', 'Potret (tegak)'], ['landscape', 'Lanskap (mendatar)']] as ['portrait' | 'landscape', string][]).map(([o, l]) => (
                                        <button key={o} type="button" role="menuitem" onClick={() => doPrint(o)} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/10">{l}</button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <nav className="flex snap-x gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl border border-white/70 bg-white/80 p-2 shadow-sm backdrop-blur print:hidden dark:border-white/10 dark:bg-white/5" aria-label="Tab laporan">
                    {tabs.map((k) => {
                        const t = TAB_LABEL[k];
                        if (!t) return null;
                        const on = tab === k;
                        return (
                            <button key={k} type="button" onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }} aria-current={on ? 'page' : undefined}
                                className={`inline-flex h-11 shrink-0 snap-start items-center gap-2 rounded-xl px-4 md:px-5 text-sm font-bold transition ${on ? 'text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10'}`}
                                style={on ? { background: NAVY } : undefined}>
                                <t.Icon className="size-4" /> {t.label}
                            </button>
                        );
                    })}
                </nav>

                <div className="grid grid-flow-col auto-cols-[minmax(9.25rem,1fr)] gap-3 overflow-x-auto pb-1">
                    {stats.map(({ label, value, Icon, tone, d }) => (
                        <div key={label} className={`${card} flex min-w-0 flex-col p-3.5`}>
                            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="size-4" /></span>
                            <div className="mt-2.5 min-h-[2rem] text-[11.5px] font-semibold leading-tight text-slate-500">{label}</div>
                            <div className="mt-1 truncate text-lg font-extrabold tabular-nums xl:text-xl" style={{ color: NAVY }} title={value}><span className="dark:text-white">{value}</span></div>
                            {d}
                        </div>
                    ))}
                </div>

                {tab === 'ringkasan' && (
                    <>
                        <div className="grid gap-4 lg:grid-cols-2">
                            <Panel title="Tren pendaftaran" Icon={BarChart3}>
                                <LineChart label="Tren pendaftaran" color={TEAL} fmt={(n) => String(n)} data={series.map((x) => ({ date: x.date, v: x.n }))} />
                            </Panel>
                            <Panel title="Tren pendapatan" Icon={Wallet}>
                                <LineChart label="Tren pendapatan" color={NAVY} fmt={(n) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : String(n))} data={series.map((x) => ({ date: x.date, v: x.revenue }))} />
                            </Panel>
                        </div>
                        <div className="grid gap-4 lg:grid-cols-3">
                            <Panel title="Status pembayaran" Icon={Wallet}>
                                <Donut parts={[{ label: 'Berhasil', v: pay.lunas, color: TEAL }, { label: 'Menunggu', v: pay.menunggu, color: '#3b5bdb' }, { label: 'Batal', v: pay.batal, color: '#f59e0b' }]} />
                            </Panel>
                            <Panel title="Kehadiran peserta" Icon={ScanLine}><Ring att={attendance} /></Panel>
                            <Panel title="Aktivitas terbaru" Icon={Activity}>
                                <Activities items={activity.slice(0, 5)} />
                                {activity.length > 5 && tabs.includes('aktivitas') && <button type="button" onClick={() => setTab('aktivitas')} className="mt-3 text-xs font-bold print:hidden" style={{ color: TEAL }}>Lihat semua →</button>}
                            </Panel>
                        </div>
                    </>
                )}

                {tab === 'peserta' && (
                    <>
                        {isParent && <Panel title="Perbandingan per sub-event" Icon={Layers}><SubsTable subs={subs} /></Panel>}
                        <Panel title={unitMode === 'tim' ? 'Tim per kategori' : unitMode === 'campur' ? 'Pendaftar per kategori' : 'Peserta per kategori'} Icon={Users}>
                            {cats.length === 0 ? <Empty text="Belum ada peserta berkategori." /> : (
                                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                    {cats.map((c) => (
                                        <li key={c.name} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-white/10">
                                            <span className="font-semibold">{c.name}</span><span className="font-extrabold tabular-nums" style={{ color: TEAL }}>{c.n}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Panel>
                    </>
                )}

                {tab === 'keuangan' && (
                    <>
                        {finance && (
                            <Panel title="Rekap keuangan" Icon={Wallet}>
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    {([
                                        ['Penjualan', rp(fx?.sales ?? finance.gross), 'tiket + voting, tanpa biaya layanan'],
                                        ...((fx?.share_percent ?? 0) > 0 ? ([['Bagi hasil ' + fx?.share_percent + '%', '− ' + rp(fx?.share ?? 0), 'dipotong dari penjualan tiket dan voting']] as [string, string, string][]) : []),
                                        ...((fx?.direct ?? 0) > 0 ? ([['Pemasukan langsung', rp(fx?.direct ?? 0), 'transfer pendaftaran, masuk penuh']] as [string, string, string][]) : []),
                                        ['Pendapatan bersih', rp(fx?.income ?? finance.gross), 'penjualan − bagi hasil + pemasukan langsung'],
                                        ['Biaya layanan', rp(finance.service_fee), 'dibayar pembeli, tidak mengurangi saldo'],
                                        ['Pengeluaran', rp(finance.expense), 'dicatat panitia'],
                                        ['Saldo', rp(finance.balance), 'pendapatan bersih dikurangi pengeluaran'],
                                    ] as [string, string, string][]).map(([t, v, sub]) => (
                                        <div key={t} className="rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                                            <div className="text-xs font-bold text-slate-500">{t}</div>
                                            <div className="mt-1 text-xl font-extrabold tabular-nums">{v}</div>
                                            <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
                                        </div>
                                    ))}
                                </div>
                                <ul className="mt-4 space-y-2">
                                    {([['transfer', 'Transfer pendaftaran'], ['tiket', 'Penjualan tiket'], ['voting', 'Voting']] as [string, string][]).map(([k, label]) => (
                                        <li key={k} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-white/10">
                                            <span className="font-semibold">{label} <span className="text-xs font-normal text-slate-500">({finance.bySource[k]?.n ?? 0} transaksi)</span></span>
                                            <span className="text-right"><span className="font-extrabold tabular-nums">{rp(finance.bySource[k]?.gross ?? 0)}</span>{(fx?.share_percent ?? 0) > 0 && fx?.shared_sources?.includes(k) && <span className="block text-[11px] font-normal text-slate-500">bagi hasil {fx?.share_percent}% = {rp(Math.round((finance.bySource[k]?.gross ?? 0) * (fx?.share_percent ?? 0) / 100))}</span>}</span>
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}
                        <Panel title="Tren pendapatan" Icon={Wallet}>
                            <LineChart label="Tren pendapatan" color={NAVY} fmt={(n) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : String(n))} data={series.map((x) => ({ date: x.date, v: x.revenue }))} />
                        </Panel>
                        <Panel title="Pendapatan per jenis tiket" Icon={Ticket}><TypesTable types={types} isParent={isParent} /></Panel>
                    </>
                )}

                {(tab === 'tiket' || tab === 'kehadiran') && (
                    <div className="grid gap-4 lg:grid-cols-3">
                        <Panel title="Kehadiran peserta" Icon={ScanLine}><Ring att={attendance} /></Panel>
                        <Panel title="Rincian per jenis tiket" Icon={Ticket} className="lg:col-span-2"><TypesTable types={types} isParent={isParent} /></Panel>
                    </div>
                )}

                {tab === 'penilaian' && (
                    <Panel title="Penilaian" Icon={Gavel}>
                        <p className="text-sm text-slate-600 dark:text-slate-300">Rekap nilai juri, penalti, dan penetapan hasil dikelola di menu Penilaian.</p>
                        <Link href={url.replace(/\/laporan$/, '/penilaian')} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold text-white" style={{ background: NAVY }}>Buka Penilaian<ChevronRight className="size-4" /></Link>
                    </Panel>
                )}

                {tab === 'aktivitas' && <Panel title="Aktivitas terbaru" Icon={History}><PagedActivities items={activity} /></Panel>}
            </div>
        </PanelLayout>
    );
}

function PagedActivities({ items, per = 10 }: { items: Act[]; per?: number }) {
    const [page, setPage] = useState(0);
    const pages = Math.max(1, Math.ceil(items.length / per));
    const cur = Math.min(page, pages - 1);
    const btn = 'rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40 dark:border-white/15 dark:text-slate-300 print:hidden';
    return (
        <div>
            <Activities items={items.slice(cur * per, cur * per + per)} />
            {pages > 1 && (
                <div className="mt-4 flex items-center justify-between print:hidden">
                    <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} className={btn}>Sebelumnya</button>
                    <span className="text-xs font-bold text-slate-500">{cur + 1}/{pages} · {items.length} aktivitas</span>
                    <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className={btn}>Berikutnya</button>
                </div>
            )}
        </div>
    );
}
