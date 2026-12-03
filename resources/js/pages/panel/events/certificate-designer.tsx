import PanelLayout from '@/components/panel/panel-layout';
import { router } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, Check, Copy, Eye, Italic, LayoutTemplate, Minus, Plus, Redo2, Save, Settings, Shapes, Trash2, Type, Undo2, Upload, Square, Image as ImageIcon, PenLine, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as RPE, ReactNode, RefObject } from 'react';

type Orient = 'landscape' | 'portrait';
type Kind = 'logo' | 'background' | 'signature';
type El = {
    id: string;
    type: 'text' | 'image' | 'rect';
    x: number;
    y: number;
    w: number;
    h?: number;
    text?: string;
    size?: number;
    color?: string;
    bold?: boolean;
    italic?: boolean;
    align?: 'left' | 'center' | 'right';
    font?: 'sans' | 'serif';
    src?: 'logo' | 'signature';
    fill?: string | null;
    stroke?: string | null;
    sw?: number;
};
type Builtin = { key: string; name: string; designs: Record<Orient, El[]> };
type Saved = {
    id: number;
    name: string;
    orientation: Orient;
    design: El[];
    number_format: string;
    base_key: string | null;
    all_events: boolean;
    has_logo: boolean;
    has_background: boolean;
    signer: { name: string; position: string | null; has_signature: boolean } | null;
    v: number;
};
type Props = {
    eventId: number;
    builtins: Builtin[];
    templates: { id: number; name: string; orientation: Orient }[];
    current: Saved | null;
    variables: { key: string; label: string }[];
    sample: Record<string, string>;
    year: string;
    defaultSigner: { name: string; position: string | null } | null;
};
type Snap = { design: El[]; orientation: Orient; baseKey: string | null };
type Tab = 'gaya' | 'teks' | 'elemen' | 'unggah' | 'lainnya';

const PAGE: Record<Orient, [number, number]> = { landscape: [842, 595], portrait: [595, 842] };
const FONT_CSS = { sans: "'DejaVu Sans', Verdana, sans-serif", serif: "'DejaVu Serif', Georgia, serif" };
const COLORS = ['#111827', '#ffffff', '#b08d2e', '#1d4ed8', '#047857', '#b91c1c', '#6b7280'];
const KIND_LABEL: Record<Kind, string> = { signature: 'Tanda tangan', logo: 'Logo', background: 'Latar (opsional)' };

const card = 'rounded-3xl border border-white/70 bg-white/90 p-4 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5';
const title = 'text-sm font-bold text-slate-800 dark:text-slate-100';
const hint = 'text-xs text-slate-500';
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 dark:border-white/10 dark:bg-white/5';
const btn = 'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50';
const ghost = `${btn} cursor-pointer border border-slate-200 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-white/5`;
const primary = `${btn} bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow hover:opacity-90`;
const tool = 'grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-default disabled:opacity-40 dark:border-white/10 dark:bg-white/5';
const toolOn = '!border-blue-500 !bg-blue-50 !text-blue-700';
const small = '!px-3 !py-1.5';
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

function xsrf() {
    const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
}

function Stepper({ value, onChange, min, max, step = 1, unit = '' }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string }) {
    const set = (v: number) => onChange(r1(clamp(v, min, max)));
    return (
        <div className="inline-flex items-center gap-1">
            <button type="button" className={tool} onClick={() => set(value - step)} aria-label="Kurangi"><Minus size={15} /></button>
            <span className="min-w-12 text-center text-sm font-bold">{value}{unit}</span>
            <button type="button" className={tool} onClick={() => set(value + step)} aria-label="Tambah"><Plus size={15} /></button>
        </div>
    );
}

function Swatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
                <button key={c} type="button" onClick={() => onChange(c)} aria-label={`Warna ${c}`} className={`h-7 w-7 rounded-full border ${value.toLowerCase() === c ? 'ring-2 ring-blue-500 ring-offset-2' : 'border-slate-300'}`} style={{ background: c }} />
            ))}
            <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-slate-300" title="Warna lain" style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}>
                <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </label>
        </div>
    );
}

function Pop({ label, children }: { label: ReactNode; children: ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="relative">
            <button type="button" className={`${ghost} ${small}`} onClick={() => setOpen(!open)}>{label}</button>
            {open && (
                <>
                    <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
                    <div className="absolute left-0 top-full z-40 mt-2 w-64 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-white/10 dark:bg-slate-800">{children}</div>
                </>
            )}
        </div>
    );
}

function Dot({ c }: { c: string }) {
    return <span className="inline-block h-4 w-4 rounded-full border border-slate-300" style={{ background: c }} />;
}

function Mini({ els, w, h, fill }: { els: El[]; w: number; h: number; fill: (t: string) => string }) {
    return (
        <div className="relative w-full overflow-hidden border border-slate-200 bg-white" style={{ aspectRatio: `${w} / ${h}`, containerType: 'inline-size' }}>
            {els.map((e) => {
                if (e.type === 'rect') {
                    const sw = ((e.sw ?? 0) / w) * 100;
                    return <div key={e.id} style={{ position: 'absolute', boxSizing: 'border-box', left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, height: `${e.h ?? 0}%`, background: e.fill ?? 'transparent', border: e.stroke && sw > 0 ? `${sw}cqw solid ${e.stroke}` : 'none' }} />;
                }
                if (e.type === 'image') {
                    return <div key={e.id} style={{ position: 'absolute', left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, aspectRatio: '3 / 2', transform: 'translateX(-50%)', border: '1px dashed #94a3b8' }} />;
                }
                return (
                    <div key={e.id} style={{ position: 'absolute', left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, transform: 'translateX(-50%)', fontSize: `${((e.size ?? 16) / w) * 100}cqw`, lineHeight: 1.2, textAlign: e.align ?? 'center', color: e.color, fontWeight: e.bold ? 700 : 400, fontStyle: e.italic ? 'italic' : 'normal', fontFamily: FONT_CSS[e.font ?? 'sans'], overflow: 'hidden', whiteSpace: 'pre-wrap' }}>
                        {fill(e.text ?? '')}
                    </div>
                );
            })}
        </div>
    );
}

function Designer(props: Props) {
    const { eventId, builtins, templates, current: cur, variables, sample, year, defaultSigner } = props;
    const base = `/panel/event/${eventId}/sertifikat/desain`;

    const [orientation, setOrientation] = useState<Orient>(cur?.orientation ?? 'landscape');
    const [design, setDesign] = useState<El[]>(cur?.design ?? builtins[0].designs.landscape);
    const [baseKey, setBaseKey] = useState<string | null>(cur?.base_key ?? builtins[0].key);
    const [name, setName] = useState(cur?.name ?? 'Template baru');
    const [numberFormat, setNumberFormat] = useState(cur?.number_format ?? '{urut}/SERT/{tahun}');
    const [signer, setSigner] = useState({
        name: cur?.signer?.name ?? defaultSigner?.name ?? '',
        position: cur?.signer?.position ?? defaultSigner?.position ?? '',
    });
    const [allEvents, setAllEvents] = useState(cur?.all_events ?? false);
    const [files, setFiles] = useState<Partial<Record<Kind, File>>>({});
    const [removed, setRemoved] = useState<Record<Kind, boolean>>({ logo: false, background: false, signature: false });
    const [fileVer, setFileVer] = useState(0);
    const [sel, setSel] = useState<string | null>(null);
    const [editing, setEditing] = useState<string | null>(null);
    const [tab, setTab] = useState<Tab | null>('gaya');
    const [zoom, setZoom] = useState(75);
    const [guide, setGuide] = useState(false);
    const [busy, setBusy] = useState<'' | 'save' | 'preview'>('');
    const [err, setErr] = useState('');
    const [saved, setSaved] = useState<string | null>(null);

    const stage = useRef<HTMLDivElement>(null);
    const area = useRef<HTMLDivElement>(null);
    const drag = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
    const resize = useRef<{ id: string; corner: boolean } | null>(null);
    const failedSig = useRef<string | null>(null);
    const fileRefs: Record<Kind, RefObject<HTMLInputElement | null>> = {
        logo: useRef<HTMLInputElement>(null),
        background: useRef<HTMLInputElement>(null),
        signature: useRef<HTMLInputElement>(null),
    };
    const [pageW, pageH] = PAGE[orientation];

    /* riwayat undo / redo */
    const live = useRef<Snap>({ design, orientation, baseKey });
    live.current = { design, orientation, baseKey };
    const hist = useRef<{ past: Snap[]; future: Snap[]; key: string; t: number }>({ past: [], future: [], key: '', t: 0 });
    const [, bump] = useState(0);
    const pushHist = (key = '') => {
        const h = hist.current;
        const now = Date.now();
        if (key && key === h.key && now - h.t < 1000) { h.t = now; return; }
        h.key = key;
        h.t = now;
        h.past.push(live.current);
        if (h.past.length > 100) h.past.shift();
        h.future = [];
        bump((n) => n + 1);
    };
    const restore = (s: Snap) => { setDesign(s.design); setOrientation(s.orientation); setBaseKey(s.baseKey); setSel(null); setEditing(null); };
    const undo = () => {
        const h = hist.current;
        const s = h.past.pop();
        if (!s) return;
        h.future.push(live.current);
        h.key = '';
        restore(s);
        bump((n) => n + 1);
    };
    const redo = () => {
        const h = hist.current;
        const s = h.future.pop();
        if (!s) return;
        h.past.push(live.current);
        h.key = '';
        restore(s);
        bump((n) => n + 1);
    };

    /* tanda "ada perubahan" */
    const sig = JSON.stringify([name, orientation, design, numberFormat, signer, allEvents, fileVer, removed]);
    const first = useRef(sig);
    const baseline = saved ?? first.current;
    const dirty = sig !== baseline;

    /* gambar: unggahan baru (blob) > hapus > file tersimpan di server */
    const [blobs, setBlobs] = useState<Partial<Record<Kind, string>>>({});
    useEffect(() => {
        const next: Partial<Record<Kind, string>> = {};
        (Object.keys(files) as Kind[]).forEach((k) => {
            const f = files[k];
            if (f) next[k] = URL.createObjectURL(f);
        });
        setBlobs(next);
        return () => Object.values(next).forEach((u) => URL.revokeObjectURL(u));
    }, [files]);

    const hasSaved = (k: Kind) => !!cur && (k === 'logo' ? cur.has_logo : k === 'background' ? cur.has_background : !!cur.signer?.has_signature);
    const imgUrl = (k: Kind): string | null => {
        if (blobs[k]) return blobs[k]!;
        if (removed[k]) return null;
        return hasSaved(k) ? `${base}/aset/${cur!.id}/${k}?v=${cur!.v}` : null;
    };
    const pickFile = (k: Kind, f: File | undefined) => {
        if (!f) return;
        setFiles((o) => ({ ...o, [k]: f }));
        setRemoved((o) => ({ ...o, [k]: false }));
        setFileVer((v) => v + 1);
    };
    const clearImage = (k: Kind) => {
        setFiles((o) => { const n = { ...o }; delete n[k]; return n; });
        setRemoved((o) => ({ ...o, [k]: true }));
        setFileVer((v) => v + 1);
    };
    const bgUrl = imgUrl('background');
    const logoUrl = imgUrl('logo');
    const sigUrl = imgUrl('signature');

    /* variabel */
    const vars: Record<string, string> = {
        ...sample,
        nomor_sertifikat: numberFormat.replace('{urut}', '001').replace('{tahun}', year).replace('{event}', String(eventId)),
        nama_penandatangan: signer.name,
        jabatan_penandatangan: signer.position,
    };
    const fill = (t: string) => t.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k: string) => (k.toLowerCase() in vars ? vars[k.toLowerCase()] : m));
    const labelOf: Record<string, string> = Object.fromEntries(variables.map((v) => [v.key, v.label]));
    const friendly = (t: string) => t.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k: string) => labelOf[k.toLowerCase()] ?? m);

    /* elemen */
    const selected = design.find((e) => e.id === sel) ?? null;
    const patchRaw = (id: string, p: Partial<El>) => setDesign((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)));
    const patch = (id: string, p: Partial<El>) => { pushHist(`p-${id}-${Object.keys(p).join(',')}`); patchRaw(id, p); };
    const uid = (t: string) => `${t}-${Date.now().toString(36)}`;
    const add = (el: Omit<El, 'id'>) => {
        pushHist();
        const id = uid(el.type);
        setDesign((l) => [...l, { ...el, id }]);
        setSel(id);
    };
    const remove = (id: string) => { pushHist(); setDesign((l) => l.filter((e) => e.id !== id)); setSel(null); setEditing(null); };
    const duplicateEl = (e: El) => add({ ...e, x: clamp(e.x + 3, 0, 100), y: clamp(e.y + 3, 0, 100) });
    const move = (id: string, dir: -1 | 1) => {
        pushHist();
        setDesign((l) => {
            const i = l.findIndex((e) => e.id === id);
            const j = i + dir;
            if (i < 0 || j < 0 || j >= l.length) return l;
            const n = [...l];
            [n[i], n[j]] = [n[j], n[i]];
            return n;
        });
    };
    const addVar = (key: string) => {
        const tag = `{{${key}}}`;
        if (selected && selected.type === 'text') patch(selected.id, { text: `${selected.text ?? ''}${tag}` });
        else add({ type: 'text', x: 50, y: 50, w: 60, text: tag, size: 20, color: '#111827', bold: false, italic: false, align: 'center', font: 'sans' });
    };

    /* keyboard: panah menggeser, Delete menghapus, Ctrl+Z undo */
    useEffect(() => {
        const h = (ev: KeyboardEvent) => {
            const t = ev.target as HTMLElement;
            if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
            const mod = ev.ctrlKey || ev.metaKey;
            if (mod && ev.key.toLowerCase() === 'z') { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); return; }
            if (mod && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); return; }
            if (!sel) return;
            const el = design.find((x) => x.id === sel);
            if (!el) return;
            const s = ev.shiftKey ? 5 : 0.5;
            if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); remove(sel); }
            else if (ev.key === 'ArrowLeft') { ev.preventDefault(); patch(sel, { x: r1(clamp(el.x - s, 0, 100)) }); }
            else if (ev.key === 'ArrowRight') { ev.preventDefault(); patch(sel, { x: r1(clamp(el.x + s, 0, 100)) }); }
            else if (ev.key === 'ArrowUp') { ev.preventDefault(); patch(sel, { y: r1(clamp(el.y - s, 0, 100)) }); }
            else if (ev.key === 'ArrowDown') { ev.preventDefault(); patch(sel, { y: r1(clamp(el.y + s, 0, 100)) }); }
            else if (ev.key === 'Escape') setSel(null);
        };
        window.addEventListener('keydown', h);
        return () => window.removeEventListener('keydown', h);
    }, [sel, design]);

    const onDown = (ev: RPE, e: El) => {
        ev.stopPropagation();
        setSel(e.id);
        if (editing && editing !== e.id) setEditing(null);
        (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
        drag.current = { id: e.id, sx: ev.clientX, sy: ev.clientY, ox: e.x, oy: e.y, moved: false };
    };
    const onHandleDown = (ev: RPE, e: El, corner: boolean) => {
        ev.stopPropagation();
        (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
        pushHist();
        resize.current = { id: e.id, corner };
    };
    const onMove = (ev: RPE) => {
        const st = stage.current;
        if (!st) return;
        const r = st.getBoundingClientRect();
        const rz = resize.current;
        if (rz) {
            const el = design.find((x) => x.id === rz.id);
            if (!el) return;
            const px = ((ev.clientX - r.left) / r.width) * 100;
            const py = ((ev.clientY - r.top) / r.height) * 100;
            const w = el.type === 'rect' ? clamp(px - el.x, 0.5, 100) : clamp(Math.abs(px - el.x) * 2, 1, 100);
            const p: Partial<El> = { w: r1(w) };
            if (rz.corner && el.type === 'rect') p.h = r1(clamp(py - el.y, 0, 100));
            patchRaw(el.id, p);
            return;
        }
        const d = drag.current;
        if (!d) return;
        if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 3) {
            d.moved = true;
            pushHist();
        }
        if (!d.moved) return;
        const el = design.find((x) => x.id === d.id);
        if (!el) return;
        let nx = d.ox + ((ev.clientX - d.sx) / r.width) * 100;
        const cx = el.type === 'rect' ? nx + el.w / 2 : nx;
        if (Math.abs(cx - 50) < 1.2) { nx += 50 - cx; setGuide(true); } else setGuide(false);
        patchRaw(d.id, {
            x: r1(clamp(nx, 0, 100)),
            y: r1(clamp(d.oy + ((ev.clientY - d.sy) / r.height) * 100, 0, 100)),
        });
    };
    /* klik (tanpa geser) pada kotak gambar yang masih kosong: langsung buka pilihan file */
    const stopPointer = () => {
        const d = drag.current;
        if (d && !d.moved) {
            const el = design.find((x) => x.id === d.id);
            if (el && el.type === 'image' && el.src && !(el.src === 'signature' ? sigUrl : logoUrl)) {
                fileRefs[el.src].current?.click();
            }
        }
        drag.current = null;
        resize.current = null;
        setGuide(false);
    };

    /* zoom */
    const fit = () => {
        const a = area.current;
        if (!a) return;
        const z = Math.floor(Math.min((a.clientWidth - 64) / pageW, (a.clientHeight - 64) / pageH) * 100);
        setZoom(clamp(z, 25, 200));
    };
    useEffect(() => { fit(); }, [orientation]);

    /* gaya bawaan dan orientasi */
    const untouched = () => {
        const b = builtins.find((x) => x.key === baseKey);
        return !!b && JSON.stringify(b.designs[orientation]) === JSON.stringify(design);
    };
    const pickBuiltin = (b: Builtin) => {
        if (b.key === baseKey && untouched()) return;
        if (!untouched() && !window.confirm('Mengganti gaya akan menghapus perubahan pada kertas. Lanjutkan?')) return;
        pushHist();
        setDesign(b.designs[orientation]);
        setBaseKey(b.key);
        setSel(null);
        setEditing(null);
    };
    const changeOrientation = (o: Orient) => {
        if (o === orientation) return;
        pushHist();
        const b = builtins.find((x) => x.key === baseKey);
        if (b && untouched()) setDesign(b.designs[o]);
        setOrientation(o);
        setSel(null);
        setEditing(null);
    };

    /* kirim */
    const buildForm = (): FormData => {
        const fd = new FormData();
        fd.append('name', name.trim() || 'Template tanpa nama');
        fd.append('orientation', orientation);
        fd.append('design', JSON.stringify(design));
        fd.append('number_format', numberFormat);
        fd.append('base_key', baseKey ?? '');
        fd.append('all_events', allEvents ? '1' : '0');
        fd.append('signer_name', signer.name);
        fd.append('signer_position', signer.position);
        (['logo', 'background', 'signature'] as Kind[]).forEach((k) => {
            const f = files[k];
            if (f) fd.append(k, f);
            if (removed[k]) fd.append(`remove_${k}`, '1');
        });
        if (cur) fd.append('template_id', String(cur.id));
        return fd;
    };

    const preview = async () => {
        setErr('');
        const w = window.open('', '_blank');
        setBusy('preview');
        try {
            const res = await fetch(`${base}/pratinjau`, {
                method: 'POST',
                body: buildForm(),
                headers: { Accept: 'application/json', 'X-XSRF-TOKEN': xsrf(), 'X-Requested-With': 'XMLHttpRequest' },
            });
            if (!res.ok) {
                let msg = 'Pratinjau PDF gagal dibuat.';
                try {
                    const j = await res.json();
                    msg = (j.errors && (Object.values(j.errors)[0] as string[])[0]) || j.message || msg;
                } catch { /* abaikan */ }
                throw new Error(msg);
            }
            const url = URL.createObjectURL(await res.blob());
            if (w) w.location.href = url; else window.open(url, '_blank');
        } catch (e) {
            w?.close();
            setErr((e as Error).message);
        } finally {
            setBusy('');
        }
    };

    const save = (asNew = false) => {
        if (busy) return;
        setErr('');
        setBusy('save');
        const sent = sig;
        const sentFiles = files;
        const sentRemoved = removed;
        const data: Record<string, string | File | number> = {
            name: asNew && cur ? `${name.trim() || 'Template'} (salinan)` : name.trim() || 'Template tanpa nama',
            orientation,
            design: JSON.stringify(design),
            number_format: numberFormat,
            base_key: baseKey ?? '',
            all_events: allEvents ? 1 : 0,
            signer_name: signer.name,
            signer_position: signer.position,
        };
        (['logo', 'background', 'signature'] as Kind[]).forEach((k) => {
            const f = files[k];
            if (f) data[k] = f;
            if (removed[k]) data[`remove_${k}`] = 1;
        });
        let url = base;
        if (cur && !asNew) { url = `${base}/${cur.id}`; data._method = 'put'; }
        if (cur && asNew) data.copy_from = cur.id;
        router.post(url, data, {
            forceFormData: true,
            preserveScroll: true,
            preserveState: true,
            onError: (e) => { failedSig.current = sent; setErr((Object.values(e)[0] as string) ?? 'Template gagal disimpan.'); },
            onSuccess: () => {
                failedSig.current = null;
                if (!asNew) setSaved(sent);
                setFiles((f) => {
                    const n = { ...f };
                    (Object.keys(n) as Kind[]).forEach((k) => { if (n[k] === sentFiles[k]) delete n[k]; });
                    return n;
                });
                setRemoved((r) => ({ logo: r.logo && !sentRemoved.logo, background: r.background && !sentRemoved.background, signature: r.signature && !sentRemoved.signature }));
            },
            onFinish: () => setBusy(''),
        });
    };

    /* simpan otomatis: hanya untuk template yang sudah tersimpan */
    useEffect(() => {
        if (!cur || !dirty || busy || failedSig.current === sig) return;
        const t = setTimeout(() => save(false), 1500);
        return () => clearTimeout(t);
    }, [sig, dirty, busy, !!cur]);

    /* template baru yang belum disimpan: peringatkan sebelum menutup halaman */
    useEffect(() => {
        if (cur || !dirty) return;
        const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
        window.addEventListener('beforeunload', h);
        return () => window.removeEventListener('beforeunload', h);
    }, [cur, dirty]);

    const destroy = () => {
        if (!cur || !window.confirm(`Hapus template "${cur.name}"? Sertifikat yang sudah terbit tidak berubah.`)) return;
        router.delete(`${base}/${cur.id}`);
    };

    const openTemplate = (id: string) => {
        if (dirty && !window.confirm('Ada perubahan yang belum tersimpan dan akan hilang. Lanjutkan?')) return;
        router.visit(id ? `${base}?template=${id}` : base);
    };

    const ratio = useMemo(() => `${pageW} / ${pageH}`, [pageW, pageH]);
    const names = templates.map((t) => t.name);
    const optLabel = (t: { id: number; name: string }) => (names.filter((n) => n === t.name).length > 1 ? `${t.name} (#${t.id})` : t.name);
    const status = busy === 'save' ? 'Menyimpan…' : err ? '' : !cur ? (dirty ? 'Belum disimpan' : 'Template baru, belum disimpan') : dirty ? 'Menyimpan otomatis…' : 'Semua tersimpan';

    const renderEl = (e: El) => {
        const on = e.id === sel;
        const common: CSSProperties = { position: 'absolute', touchAction: 'none', cursor: 'move' };
        const ring: CSSProperties = on ? { outline: '2px solid #8b3dff', outlineOffset: 2 } : {};
        const dot = (extra: CSSProperties, corner: boolean) => (
            <span
                onPointerDown={(ev) => onHandleDown(ev, e, corner)}
                style={{ position: 'absolute', width: 14, height: 14, borderRadius: 999, background: '#fff', border: '2px solid #8b3dff', touchAction: 'none', ...extra }}
            />
        );
        const handles = on ? (
            e.type === 'rect' ? (
                <>
                    {dot({ right: -8, top: '50%', marginTop: -7, cursor: 'ew-resize' }, false)}
                    {dot({ right: -8, bottom: -8, cursor: 'nwse-resize' }, true)}
                </>
            ) : (
                <>
                    {dot({ right: -8, top: '50%', marginTop: -7, cursor: 'ew-resize' }, false)}
                    {dot({ left: -8, top: '50%', marginTop: -7, cursor: 'ew-resize' }, false)}
                </>
            )
        ) : null;

        if (e.type === 'rect') {
            const sw = ((e.sw ?? 0) / pageW) * 100;
            return (
                <div key={e.id} onPointerDown={(ev) => onDown(ev, e)} style={{ ...common, ...ring, left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, height: `${e.h ?? 0}%`, boxSizing: 'border-box', background: e.fill ?? 'transparent', border: e.stroke && sw > 0 ? `${sw}cqw solid ${e.stroke}` : 'none' }}>
                    {handles}
                </div>
            );
        }
        if (e.type === 'image') {
            const url = e.src === 'signature' ? sigUrl : logoUrl;
            return (
                <div key={e.id} onPointerDown={(ev) => onDown(ev, e)} style={{ ...common, ...ring, left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, transform: 'translateX(-50%)' }}>
                    {url ? (
                        <img src={url} alt="" draggable={false} className="pointer-events-none block w-full" />
                    ) : (
                        <div className="pointer-events-none grid aspect-[3/2] w-full place-items-center rounded border border-dashed border-violet-400 bg-violet-50/60 text-center text-[1.4cqw] leading-tight text-violet-700">
                            {e.src === 'signature' ? 'Tanda tangan' : 'Logo'}<br />klik untuk unggah
                        </div>
                    )}
                    {handles}
                </div>
            );
        }
        const textStyle: CSSProperties = {
            fontSize: `${((e.size ?? 16) / pageW) * 100}cqw`,
            lineHeight: 1.25,
            textAlign: e.align ?? 'center',
            color: e.color,
            fontWeight: e.bold ? 700 : 400,
            fontStyle: e.italic ? 'italic' : 'normal',
            fontFamily: FONT_CSS[e.font ?? 'sans'],
        };
        const isEditing = editing === e.id;
        return (
            <div
                key={e.id}
                onPointerDown={(ev) => { if (!isEditing) onDown(ev, e); else ev.stopPropagation(); }}
                onDoubleClick={() => { setSel(e.id); setEditing(e.id); }}
                style={{ ...common, ...ring, ...textStyle, left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, transform: 'translateX(-50%)', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', minHeight: '1.25em', cursor: isEditing ? 'text' : 'move' }}
            >
                {isEditing ? (
                    <textarea
                        autoFocus
                        value={e.text ?? ''}
                        maxLength={400}
                        onChange={(ev) => patch(e.id, { text: ev.target.value })}
                        onBlur={() => setEditing(null)}
                        onKeyDown={(ev) => { if (ev.key === 'Escape') setEditing(null); }}
                        onPointerDown={(ev) => ev.stopPropagation()}
                        style={{ ...textStyle, width: '100%', resize: 'none', background: 'rgba(255,255,255,.85)', border: 'none', outline: 'none', padding: 0, margin: 0, display: 'block', fieldSizing: 'content' } as CSSProperties}
                    />
                ) : (
                    fill(e.text ?? '') || '\u00a0'
                )}
                {!isEditing && handles}
            </div>
        );
    };

    const elName = (e: El) =>
        e.type === 'text' ? friendly((e.text ?? '').split('\n')[0]).slice(0, 32) || '(teks kosong)' : e.type === 'image' ? (e.src === 'signature' ? 'Gambar tanda tangan' : 'Logo') : 'Garis / kotak';
    const elKind = (e: El) => (e.type === 'text' ? 'Teks' : e.type === 'image' ? 'Gambar' : 'Bentuk');

    const imageRow = (k: Kind) => (
        <div key={k} className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
            <div className="flex items-center gap-2 text-sm font-semibold">
                {imgUrl(k) ? <Check size={15} className="text-emerald-600" /> : <span className="inline-block h-3.5 w-3.5 rounded-full border border-slate-300" />}
                {KIND_LABEL[k]}
            </div>
            <div className="mt-2 flex gap-2">
                <button type="button" className={`${ghost} ${small} flex-1`} onClick={() => fileRefs[k].current?.click()}>{imgUrl(k) ? 'Ganti gambar' : 'Pilih gambar'}</button>
                {imgUrl(k) && <button type="button" className={`${ghost} ${small} !text-red-600`} onClick={() => clearImage(k)}>Hapus</button>}
            </div>
        </div>
    );

    /* toolbar di atas kanvas: berubah sesuai bagian yang dipilih */
    const toolbar = () => {
        if (!selected) {
            return (
                <>
                    <span className="text-sm text-slate-500">Klik tulisan atau gambar di kertas untuk mengubahnya.</span>
                </>
            );
        }
        const s = selected;
        return (
            <>
                {s.type === 'text' && (
                    <>
                        <Stepper value={s.size ?? 16} min={6} max={100} step={2} onChange={(v) => patch(s.id, { size: v })} />
                        <button type="button" title="Tebal" className={`${tool} ${s.bold ? toolOn : ''}`} onClick={() => patch(s.id, { bold: !s.bold })}><Bold size={15} /></button>
                        <button type="button" title="Miring" className={`${tool} ${s.italic ? toolOn : ''}`} onClick={() => patch(s.id, { italic: !s.italic })}><Italic size={15} /></button>
                        {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([a, Icon]) => (
                            <button key={a} type="button" title={a === 'left' ? 'Rata kiri' : a === 'center' ? 'Tengah' : 'Rata kanan'} className={`${tool} ${(s.align ?? 'center') === a ? toolOn : ''}`} onClick={() => patch(s.id, { align: a })}><Icon size={15} /></button>
                        ))}
                        <button type="button" className={`${ghost} ${small} ${(s.font ?? 'sans') === 'sans' ? toolOn : ''}`} style={{ fontFamily: FONT_CSS.sans }} onClick={() => patch(s.id, { font: 'sans' })}>Polos</button>
                        <button type="button" className={`${ghost} ${small} ${s.font === 'serif' ? toolOn : ''}`} style={{ fontFamily: FONT_CSS.serif }} onClick={() => patch(s.id, { font: 'serif' })}>Klasik</button>
                        <Pop label={<><Dot c={s.color ?? '#111827'} /> Warna</>}>
                            <Swatches value={s.color ?? '#111827'} onChange={(c) => patch(s.id, { color: c })} />
                        </Pop>
                    </>
                )}
                {s.type === 'image' && (
                    <>
                        <span className="text-sm font-semibold">Ukuran</span>
                        <Stepper value={s.w} min={2} max={100} step={1} unit="%" onChange={(v) => patch(s.id, { w: v })} />
                        {s.src && (
                            <>
                                <button type="button" className={`${ghost} ${small}`} onClick={() => fileRefs[s.src!].current?.click()}><Upload size={15} /> {imgUrl(s.src) ? 'Ganti gambar' : 'Unggah gambar'}</button>
                                {imgUrl(s.src) && <button type="button" className={`${ghost} ${small} !text-red-600`} onClick={() => clearImage(s.src!)}>Hapus gambar</button>}
                            </>
                        )}
                    </>
                )}
                {s.type === 'rect' && (
                    <>
                        <span className="text-sm font-semibold">Tebal</span>
                        <Stepper value={s.h ?? 1} min={0} max={100} step={0.5} unit="%" onChange={(v) => patch(s.id, { h: v })} />
                        <Pop label={<><Dot c={s.fill ?? 'transparent'} /> Isi</>}>
                            <label className={`${title} flex items-center gap-2`}><input type="checkbox" checked={!!s.fill} onChange={(e) => patch(s.id, { fill: e.target.checked ? '#6b7280' : null })} /> Isi warna</label>
                            {s.fill && <Swatches value={s.fill} onChange={(c) => patch(s.id, { fill: c })} />}
                        </Pop>
                        <Pop label={<><Dot c={s.stroke ?? 'transparent'} /> Garis tepi</>}>
                            <label className={`${title} flex items-center gap-2`}><input type="checkbox" checked={!!s.stroke} onChange={(e) => patch(s.id, { stroke: e.target.checked ? '#6b7280' : null, sw: s.sw || 2 })} /> Garis tepi</label>
                            {s.stroke && (
                                <>
                                    <Swatches value={s.stroke} onChange={(c) => patch(s.id, { stroke: c })} />
                                    <Stepper value={s.sw ?? 1} min={0.5} max={20} step={0.5} unit=" pt" onChange={(v) => patch(s.id, { sw: v })} />
                                </>
                            )}
                        </Pop>
                    </>
                )}
                <Pop label="Posisi">
                    <div className="grid grid-cols-3 gap-2">
                        <label className={hint}>Kiri %<input type="number" step={0.5} min={0} max={100} className={input} value={s.x} onChange={(e) => patch(s.id, { x: clamp(Number(e.target.value), 0, 100) })} /></label>
                        <label className={hint}>Atas %<input type="number" step={0.5} min={0} max={100} className={input} value={s.y} onChange={(e) => patch(s.id, { y: clamp(Number(e.target.value), 0, 100) })} /></label>
                        <label className={hint}>Lebar %<input type="number" step={0.5} min={1} max={100} className={input} value={s.w} onChange={(e) => patch(s.id, { w: clamp(Number(e.target.value), 1, 100) })} /></label>
                    </div>
                </Pop>
                <div className="ml-auto flex gap-1">
                    <button type="button" title="Naikkan lapisan" className={tool} onClick={() => move(s.id, 1)}><ArrowUp size={15} /></button>
                    <button type="button" title="Turunkan lapisan" className={tool} onClick={() => move(s.id, -1)}><ArrowDown size={15} /></button>
                    <button type="button" title="Gandakan" className={tool} onClick={() => duplicateEl(s)}><Copy size={15} /></button>
                    <button type="button" title="Hapus (tombol Delete)" className={`${tool} !text-red-600`} onClick={() => remove(s.id)}><Trash2 size={15} /></button>
                </div>
            </>
        );
    };

    /* panel samping */
    const rail: { key: Tab; label: string; Icon: typeof Type }[] = [
        { key: 'gaya', label: 'Gaya', Icon: LayoutTemplate },
        { key: 'teks', label: 'Teks', Icon: Type },
        { key: 'elemen', label: 'Elemen', Icon: Shapes },
        { key: 'unggah', label: 'Unggahan', Icon: Upload },
        { key: 'lainnya', label: 'Lainnya', Icon: Settings },
    ];

    const lbl = 'text-xs font-bold uppercase tracking-wide text-slate-400';
    const tile = 'flex cursor-pointer flex-col items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-slate-200 bg-white px-2 py-3 text-xs font-semibold text-slate-700 transition hover:border-violet-300 hover:bg-violet-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200';
    const field = (label: string, node: ReactNode) => (
        <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
            {node}
        </label>
    );

    const sidePanel = () => {
        if (tab === 'gaya') {
            return (
                <>
                    <div className="space-y-2">
                        <p className={lbl}>Arah kertas</p>
                        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-white/10">
                            {(['landscape', 'portrait'] as Orient[]).map((o) => (
                                <button key={o} type="button" onClick={() => changeOrientation(o)} className={`rounded-xl px-2 py-2 text-sm font-semibold ${orientation === o ? 'bg-white text-violet-700 shadow dark:bg-white/20 dark:text-white' : 'text-slate-500'}`}>{o === 'landscape' ? 'A4 mendatar' : 'A4 tegak'}</button>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <p className={lbl}>Gaya bawaan</p>
                        <div className="grid grid-cols-2 gap-3">
                            {builtins.map((b) => (
                                <button key={b.key} type="button" onClick={() => pickBuiltin(b)} className={`rounded-2xl border p-2 text-left transition hover:bg-slate-50 ${baseKey === b.key ? 'border-violet-500 ring-2 ring-violet-500/30' : 'border-slate-200'}`}>
                                    <Mini els={b.designs[orientation]} w={pageW} h={pageH} fill={fill} />
                                    <span className="mt-2 block truncate px-0.5 text-xs font-semibold">{b.name}</span>
                                </button>
                            ))}
                        </div>
                        <p className={hint}>Memilih gaya mengganti isi kertas dengan susunan bawaan.</p>
                    </div>
                </>
            );
        }
        if (tab === 'teks') {
            const preset = (text: string, size: number, bold: boolean, font: 'sans' | 'serif') =>
                add({ type: 'text', x: 50, y: 50, w: 70, text, size, color: '#111827', bold, italic: false, align: 'center', font });
            return (
                <>
                    <div className="space-y-2">
                        <p className={lbl}>Tambah teks</p>
                        <button type="button" className={`${ghost} !justify-start !rounded-2xl !px-4 !py-3 w-full`} style={{ fontFamily: FONT_CSS.serif, fontSize: 22, fontWeight: 700 }} onClick={() => preset('Judul', 36, true, 'serif')}>Tambah judul</button>
                        <button type="button" className={`${ghost} !justify-start !rounded-2xl !px-4 !py-3 w-full`} style={{ fontSize: 16, fontWeight: 600 }} onClick={() => preset('Subjudul', 20, true, 'sans')}>Tambah subjudul</button>
                        <button type="button" className={`${ghost} !justify-start !rounded-2xl !px-4 !py-3 w-full`} style={{ fontSize: 13 }} onClick={() => preset('Teks isi', 14, false, 'sans')}>Tambah teks biasa</button>
                    </div>
                    {selected && selected.type === 'text' && (
                        <div className="space-y-2">
                            <p className={lbl}>Tulisan yang dipilih</p>
                            <textarea className={input} rows={3} value={selected.text ?? ''} maxLength={400} onChange={(e) => patch(selected.id, { text: e.target.value })} />
                        </div>
                    )}
                    <div className="space-y-2">
                        <p className={lbl}>Data otomatis</p>
                        <p className={hint}>{selected && selected.type === 'text' ? 'Klik untuk menyisipkan ke teks yang dipilih.' : 'Klik untuk menambah teks berisi data ini.'}</p>
                        <div className="flex flex-wrap gap-1.5">
                            {variables.map((v) => (
                                <button key={v.key} type="button" title={`{{${v.key}}}`} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium hover:border-violet-300 hover:bg-violet-50" onClick={() => addVar(v.key)}>+ {v.label}</button>
                            ))}
                        </div>
                    </div>
                </>
            );
        }
        if (tab === 'elemen') {
            const kindIcon = (e: El) => (e.type === 'text' ? <Type size={15} /> : e.type === 'image' ? <ImageIcon size={15} /> : <Square size={15} />);
            return (
                <>
                    <div className="space-y-2">
                        <p className={lbl}>Bentuk</p>
                        <div className="grid grid-cols-3 gap-2">
                            <button type="button" className={tile} onClick={() => add({ type: 'rect', x: 30, y: 50, w: 40, h: 0.5, fill: '#6b7280', stroke: null, sw: 0 })}><Minus size={20} />Garis</button>
                            <button type="button" className={tile} onClick={() => add({ type: 'rect', x: 30, y: 30, w: 40, h: 20, fill: null, stroke: '#6b7280', sw: 2 })}><Square size={20} />Kotak</button>
                            <button type="button" className={tile} onClick={() => add({ type: 'rect', x: 30, y: 30, w: 40, h: 20, fill: '#e5e7eb', stroke: null, sw: 0 })}><Square size={20} className="fill-slate-300" />Blok warna</button>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <p className={lbl}>Gambar</p>
                        <div className="grid grid-cols-2 gap-2">
                            <button type="button" className={tile} onClick={() => add({ type: 'image', src: 'logo', x: 50, y: 10, w: 12 })}><ImageIcon size={20} />Logo</button>
                            <button type="button" className={tile} onClick={() => add({ type: 'image', src: 'signature', x: 75, y: 72, w: 15 })}><PenLine size={20} />Tanda tangan</button>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <p className={lbl}>Bagian di kertas ({design.length})</p>
                        <ul className="space-y-1">
                            {[...design].reverse().map((e) => (
                                <li key={e.id}>
                                    <button type="button" onClick={() => setSel(e.id)} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-white/5 ${e.id === sel ? 'bg-violet-50 ring-1 ring-violet-300' : ''}`}>
                                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-white/10">{kindIcon(e)}</span>
                                        <span className="min-w-0">
                                            <span className="block truncate font-semibold">{elName(e)}</span>
                                            <span className="block text-xs text-slate-400">{elKind(e)}</span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </>
            );
        }
        if (tab === 'unggah') {
            return (
                <>
                    <div className="space-y-3">
                        <p className={lbl}>Penandatangan</p>
                        {field('Nama', <input className={input} placeholder="Nama penandatangan" value={signer.name} maxLength={120} onChange={(e) => setSigner({ ...signer, name: e.target.value })} />)}
                        {field('Jabatan', <input className={input} placeholder="Jabatan" value={signer.position} maxLength={120} onChange={(e) => setSigner({ ...signer, position: e.target.value })} />)}
                    </div>
                    <div className="space-y-2">
                        <p className={lbl}>Gambar</p>
                        {(['signature', 'logo', 'background'] as Kind[]).map(imageRow)}
                        <p className={hint}>JPG atau PNG. Latar sebaiknya berukuran A4 agar tidak melar. Agar logo dan tanda tangan tampil di kertas, tambahkan lewat tab Elemen.</p>
                    </div>
                </>
            );
        }
        if (tab === 'lainnya') {
            return (
                <>
                    <div className="space-y-2">
                        <p className={lbl}>Nomor sertifikat</p>
                        {field('Format nomor', <input className={input} value={numberFormat} maxLength={80} onChange={(e) => setNumberFormat(e.target.value)} />)}
                        <p className={hint}>Pakai {'{urut}'} {'{tahun}'} {'{event}'}. Contoh hasil: <b>{vars.nomor_sertifikat}</b></p>
                    </div>
                    <div className="space-y-2">
                        <p className={lbl}>Pemakaian</p>
                        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3 text-sm dark:border-white/10">
                            <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={allEvents} onChange={(e) => setAllEvents(e.target.checked)} />
                            <span>Pakai juga di event lain milik lembaga ini</span>
                        </label>
                    </div>
                    <div className="space-y-2">
                        <p className={lbl}>Pintasan keyboard</p>
                        <dl className="space-y-1.5 text-sm">
                            {([['Panah', 'Geser halus (Shift: lebih jauh)'], ['Delete', 'Hapus bagian terpilih'], ['Ctrl/Cmd + Z', 'Urungkan'], ['Ctrl/Cmd + Shift + Z', 'Ulangi'], ['Klik ganda teks', 'Ketik langsung di kertas']] as const).map(([k, v]) => (
                                <div key={k} className="flex items-start justify-between gap-3">
                                    <dt className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-200">{k}</dt>
                                    <dd className="text-right text-xs text-slate-500">{v}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </>
            );
        }
        return null;
    };

    // HP: panel tertutup saat dibuka, kertas dipas ke lebar layar.
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia('(max-width: 767px)').matches) return;
        setTab(null);
        const t = window.setTimeout(() => fit(), 60);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <PanelLayout title="Desain Sertifikat">
            <div className="mb-3">
                <a
                    href={window.location.pathname.replace(/\/desain\/?$/, '')}
                    onClick={(e) => { e.preventDefault(); router.visit(window.location.pathname.replace(/\/desain\/?$/, '')); }}
                    className="group inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white pl-2 pr-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 transition group-hover:-translate-x-0.5">
                        <ArrowLeft size={14} />
                    </span>
                    Kembali ke Sertifikat Digital
                </a>
            </div>
            <div className="space-y-3">
                {(['logo', 'background', 'signature'] as Kind[]).map((k) => (
                    <input key={k} ref={fileRefs[k]} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => { pickFile(k, e.target.files?.[0]); e.target.value = ''; }} />
                ))}

                {/* bilah atas */}
                <div className={`${card} flex flex-wrap items-center gap-2 !p-3 sm:gap-3`}>
                    <select className={`${input} basis-full sm:basis-auto sm:max-w-[13rem]`} value={cur ? String(cur.id) : ''} onChange={(e) => openTemplate(e.target.value)} aria-label="Pilih template">
                        <option value="">{cur ? '+ Template baru' : '(Template baru)'}</option>
                        {templates.map((t) => <option key={t.id} value={t.id}>{optLabel(t)}</option>)}
                    </select>
                    <input className={`${input} min-w-0 flex-1 sm:max-w-xs !font-semibold`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Nama template" aria-label="Nama template" />
                    <button type="button" title="Urungkan (Ctrl+Z)" className={tool} disabled={hist.current.past.length === 0} onClick={undo}><Undo2 size={16} /></button>
                    <button type="button" title="Ulangi (Ctrl+Shift+Z)" className={tool} disabled={hist.current.future.length === 0} onClick={redo}><Redo2 size={16} /></button>
                    <div className="flex w-full items-center justify-end gap-2 sm:ml-auto sm:w-auto sm:flex-wrap">
                        {status && <span className={`min-w-0 flex-1 truncate text-sm font-semibold sm:flex-none ${status === 'Semua tersimpan' ? 'text-emerald-600' : 'text-slate-500'}`}>{status}</span>}
                        {cur && <button type="button" title="Buat salinan template ini" className={ghost} disabled={busy !== ''} onClick={() => save(true)}><Copy size={15} /><span className="hidden sm:inline">Duplikat</span></button>}
                        {cur && <button type="button" title="Hapus template ini" className={`${ghost} !text-red-600`} disabled={busy !== ''} onClick={destroy}><Trash2 size={15} /></button>}
                        <button type="button" className={ghost} disabled={busy !== ''} onClick={preview} title="Lihat PDF" aria-label="Lihat PDF"><Eye size={15} /><span className="hidden sm:inline">{busy === 'preview' ? 'Membuat PDF…' : 'Lihat PDF'}</span></button>
                        <button type="button" className={primary} disabled={busy !== ''} onClick={() => save(false)}><Save size={15} /> {busy === 'save' ? 'Menyimpan…' : 'Simpan'}</button>
                    </div>
                </div>
                {err && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600">{err}</p>}

                {/* ruang kerja gaya Canva */}
                <div className="relative flex h-[78dvh] min-h-[30rem] flex-col-reverse overflow-hidden rounded-3xl md:h-[calc(100vh-14rem)] md:min-h-[34rem] md:flex-row border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
                    <nav className="flex w-full shrink-0 flex-row items-center justify-around gap-1 border-t border-slate-200 bg-slate-50 px-1 py-1.5 md:w-[4.5rem] md:flex-col md:justify-start md:border-t-0 md:border-r md:px-0 md:py-3 dark:border-white/10 dark:bg-white/5">
                        {rail.map(({ key, label, Icon }) => (
                            <button key={key} type="button" onClick={() => setTab(tab === key ? null : key)} className={`flex flex-1 flex-col md:w-16 md:flex-none items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold ${tab === key ? 'bg-violet-100 text-violet-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                                <Icon size={20} />
                                {label}
                            </button>
                        ))}
                    </nav>

                    {tab && (
                        <div className="absolute inset-x-0 bottom-[4.25rem] z-30 flex max-h-[62%] flex-col rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl md:static md:z-auto md:max-h-none md:w-80 md:shrink-0 md:rounded-none md:border-t-0 md:border-r md:shadow-none dark:border-white/10 dark:bg-slate-900">
                            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
                                <p className="text-base font-bold">{rail.find((r) => r.key === tab)?.label}</p>
                                <button type="button" className={tool} onClick={() => setTab(null)} aria-label="Tutup panel"><X size={15} /></button>
                            </div>
                            <div className="flex-1 space-y-6 overflow-y-auto p-4">{sidePanel()}</div>
                        </div>
                    )}

                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div className="flex min-h-[3.5rem] flex-nowrap items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible [&>*]:shrink-0 border-b border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-transparent">{toolbar()}</div>

                        <div ref={area} onPointerDown={() => { setSel(null); setEditing(null); }} className="flex-1 overflow-auto bg-slate-200 p-3 md:p-8 dark:bg-slate-950">
                            <div className="relative mx-auto" style={{ width: (pageW * zoom) / 100 }}>
                                <div
                                    ref={stage}
                                    onPointerMove={onMove}
                                    onPointerUp={stopPointer}
                                    onPointerCancel={() => { drag.current = null; resize.current = null; setGuide(false); }}
                                    className="relative w-full select-none overflow-hidden bg-white shadow-lg [&>*]:touch-none"
                                    style={{ aspectRatio: ratio, containerType: 'inline-size' }}
                                >
                                    {bgUrl && <img src={bgUrl} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full" />}
                                    {design.map(renderEl)}
                                    {guide && <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-fuchsia-500" />}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-center gap-3 border-t border-slate-200 bg-white px-3 py-2 text-sm sm:justify-between dark:border-white/10 dark:bg-transparent">
                            <span className={`${hint} hidden sm:inline`}>{orientation === 'landscape' ? 'A4 mendatar' : 'A4 tegak'} · {design.length} bagian</span>
                            <div className="flex items-center gap-2">
                                <button type="button" className={tool} onClick={() => setZoom((z) => clamp(z - 10, 25, 200))} aria-label="Perkecil"><Minus size={15} /></button>
                                <input type="range" min={25} max={200} step={5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="hidden w-32 accent-violet-600 sm:block" aria-label="Zoom" />
                                <button type="button" className={tool} onClick={() => setZoom((z) => clamp(z + 10, 25, 200))} aria-label="Perbesar"><Plus size={15} /></button>
                                <span className="w-12 text-center font-semibold">{zoom}%</span>
                                <button type="button" className={`${ghost} ${small}`} onClick={fit}>Pas</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </PanelLayout>
    );
}

export default function CertificateDesigner(props: Props) {
    return <Designer key={props.current?.id ?? 'new'} {...props} />;
}
