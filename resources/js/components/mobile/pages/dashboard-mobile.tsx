import { Link, router } from '@inertiajs/react';
import { QRCodeSVG } from 'qrcode.react';
import { Bell, Cake, CalendarCheck, CalendarDays, Check, ChevronRight, Copy, Gavel, History, Mail, MapPin, Pencil, Phone, QrCode, ScanLine, Sparkles, UserPlus, Users } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Pager } from '@/lib/pager';
import { SocialChips } from '@/lib/socials';
import Button from '../kit/button';
import EmptyState from '../kit/empty-state';
import Segmented from '../kit/segmented';
import Sheet from '../kit/sheet';
import { Row, Section } from '../kit/section';
import { CARD, MUTED } from '../kit/soft';

type Tab = 'riwayat' | 'teman' | 'mengikuti' | 'undangan';
type Role = 'peserta' | 'penyelenggara' | 'juri';

const ROLE = {
    peserta: { label: 'Peserta', icon: CalendarCheck, tint: '#E11D48' },
    penyelenggara: { label: 'Penyelenggara', icon: CalendarDays, tint: '#4F46E5' },
    juri: { label: 'Juri', icon: Gavel, tint: '#D97706' },
} as const;

const INFO_TINT: Record<string, string> = { Email: '#4F46E5', Telepon: '#059669', Kota: '#DC2626', Lahir: '#D97706' };
const KINDS: Record<string, string> = { juri: 'Undangan menjadi juri', event: 'Undangan event', teman: 'Pengikut baru', lembaga: 'Undangan bergabung ke lembaga' };
const KIND_ICON: Record<string, typeof Bell> = { juri: Gavel, teman: UserPlus, event: CalendarDays, lembaga: CalendarDays };
const KIND_TINT: Record<string, string> = { juri: '#D97706', teman: '#059669', event: '#4F46E5', lembaga: '#4F46E5' };

function Avatar({ name, src, size }: { name: string; src?: string | null; size: number }) {
    const ini = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    const style = { width: size, height: size };
    return src ? (
        <img src={src} alt={name} style={style} className="shrink-0 rounded-full object-cover" />
    ) : (
        <span style={{ ...style, fontSize: size * 0.38 }} className="flex shrink-0 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white">
            {ini}
        </span>
    );
}

import { Building2 as LembagaIcon } from 'lucide-react';

/** Halaman profil peserta untuk HP: daftar bergrup native, tanpa banner dan kartu ala web. */
export default function DashboardMobile(p: any) {
    const [sheet, setSheet] = useState<null | 'qr' | 'scan'>(null);
    const [scanned, setScanned] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const { user, name, isJudge, judgeTasks, lembagaReady, shareUrl, joined, pct, info, tab, setTab, filter, setFilter, count, friendList, followingList, invites, years, hp, fp, ip, answer, fmt, renderScanner } = p;

    const closeSheet = () => {
        setSheet(null);
        setScanned(null);
    };
    const copy = () => {
        navigator.clipboard?.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const surface = 'rounded-3xl ' + CARD;
    const accent = 'text-indigo-700 dark:text-indigo-300';
    const muted = MUTED;

    const stats: { key: Role | 'teman' | 'mengikuti'; label: string; n: number }[] = [
        { key: 'peserta', label: 'Peserta', n: count('peserta') },
        { key: 'penyelenggara', label: 'Panitia', n: count('penyelenggara') },
        { key: 'juri', label: 'Juri', n: count('juri') },
        { key: 'teman', label: 'Pengikut', n: friendList.length },
        { key: 'mengikuti', label: 'Mengikuti', n: followingList.length },
    ];
    const pickStat = (k: Role | 'teman' | 'mengikuti') => {
        if (k === 'teman') return setTab('teman');
        if (k === 'mengikuti') return setTab('mengikuti');
        setTab('riwayat');
        setFilter(filter === k ? 'semua' : k);
    };

    return (
        <div className="space-y-6 pb-4">
            <div className="flex flex-col items-center text-center">
                <Avatar name={name} src={user.avatar} size={88} />
                <h1 className="mt-3 text-[22px] leading-tight font-semibold tracking-tight">{name}</h1>
                {user.username && <p className={`text-sm ${muted}`}>@{user.username}</p>}
                {user.bio ? (
                    <p className={`mt-2 max-w-xs text-[13px] leading-relaxed ${muted}`}>{user.bio}</p>
                ) : (
                    <Link href="/profil/edit" className={`mt-2 text-sm ${accent}`}>
                        Belum ada bio. Ceritakan siapa Anda
                    </Link>
                )}
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                    <SocialChips socials={user.socials} />
                </div>
                {joined && <p className={`mt-2 text-xs ${muted}`}>Bergabung {joined}</p>}
            </div>

            <div className={`grid grid-cols-5 py-3 ${surface}`}>
                {stats.map((s) => {
                    const on = tab === 'riwayat' && filter === s.key;
                    return (
                        <button key={s.key} type="button" onClick={() => pickStat(s.key)} className="flex flex-col items-center gap-0.5 active:opacity-60">
                            <span className={`text-[17px] font-semibold ${on ? accent : ''}`}>{s.n}</span>
                            <span className={`text-[12px] ${on ? accent : muted}`}>{s.label}</span>
                        </button>
                    );
                })}
            </div>

            <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                    <Link href="/profil/edit" className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-indigo-600 text-[13px] font-medium text-white shadow-sm active:opacity-80 dark:bg-indigo-500">
                        <Pencil className="size-5" strokeWidth={1.75} />
                        Edit profil
                    </Link>
                    <button type="button" onClick={() => setSheet('qr')} className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-indigo-50 text-[13px] font-medium text-indigo-700 active:opacity-70 dark:bg-white/10 dark:text-indigo-200">
                        <QrCode className="size-5" strokeWidth={1.75} />
                        Kartu QR
                    </button>
                    <button type="button" onClick={() => setSheet('scan')} className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-indigo-50 text-[13px] font-medium text-indigo-700 active:opacity-70 dark:bg-white/10 dark:text-indigo-200">
                        <ScanLine className="size-5" strokeWidth={1.75} />
                        Pindai
                    </button>
                </div>
                <Link
                    href={lembagaReady ? '/panel' : '/lembaga/daftar'}
                    className="flex items-center gap-3 rounded-3xl bg-gradient-to-r from-indigo-800 via-blue-600 to-violet-600 px-4 py-3 text-white shadow-md active:opacity-80"
                >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                        <LembagaIcon className="size-6" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-[17px] leading-tight font-semibold">Lembaga</span>
                        <span className="block truncate text-[13px] text-white/80">{lembagaReady ? 'Buka panel lembaga' : 'Daftarkan lembaga Anda'}</span>
                    </span>
                    <span className="flex h-8 shrink-0 items-center gap-0.5 rounded-full bg-white pr-2 pl-3 text-[13px] font-semibold text-indigo-700">
                        {lembagaReady ? 'Buka' : 'Daftar'}
                        <ChevronRight className="size-4" />
                    </span>
                </Link>
            </div>

            {isJudge && (
                <Section>
                    <Row icon={Gavel} tint="#D97706" label={judgeTasks > 0 ? 'Mulai menilai' : 'Panel juri'} sub={judgeTasks > 0 ? `${judgeTasks} tugas penilaian` : undefined} href="/juri-saya" badge={judgeTasks} />
                </Section>
            )}


            <Section title="Data diri" footer={pct < 100 ? (<span className="mt-0.5 flex items-center gap-3"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/15"><span className="block h-full rounded-full bg-indigo-600 dark:bg-indigo-400" style={{ width: `${Math.max(pct, 4)}%` }} /></span><span className="shrink-0 font-medium text-indigo-700 dark:text-indigo-300">{pct}% lengkap</span></span>) : undefined}>
                {info.map((i: any) => (
                    <Row key={i.label} icon={i.icon} tint={INFO_TINT[i.label] ?? '#64748B'} label={i.label} value={i.value || 'Tambah'} href={i.value ? undefined : '/profil/edit'} />
                ))}
            </Section>

            <div className="space-y-4">
                <Segmented<Tab>
                    value={tab}
                    onChange={setTab}
                    options={[
                        { value: 'riwayat', label: 'Riwayat' },
                        { value: 'teman', label: 'Pengikut' },
                        { value: 'mengikuti', label: 'Mengikuti' },
                        { value: 'undangan', label: 'Undangan', badge: invites.length },
                    ]}
                />

                {tab === 'riwayat' && (
                    <div className="space-y-5">
                        {filter !== 'semua' && (
                            <Section>
                                <Row icon={History} tint="#64748B" label={`Filter: ${ROLE[filter as Role].label}`} value="Hapus" onClick={() => setFilter('semua')} />
                            </Section>
                        )}
                        {hp.rows.length === 0 ? (
                            <EmptyState
                                icon={History}
                                title="Belum ada riwayat"
                                text="Event yang Anda ikuti, selenggarakan, atau nilai akan muncul di sini."
                                action={
                                    <Button variant="tonal" href={lembagaReady ? '/panel/ajukan' : '/lembaga/daftar'}>
                                        Ajukan event
                                    </Button>
                                }
                            />
                        ) : (
                            years.map((y: string) => (
                                <Section key={y} title={y}>
                                    {hp.rows
                                        .filter((i: any) => i.date.startsWith(y))
                                        .map((i: any) => {
                                            const r = ROLE[i.role as Role];
                                            return (
                                                <Row
                                                    key={`${i.role}-${i.id}`}
                                                    icon={r.icon}
                                                    tint={r.tint}
                                                    label={i.title}
                                                    sub={[i.subtitle, fmt(i.date)].filter(Boolean).join(' · ')}
                                                    value={i.status}
                                                    href={i.href}
                                                />
                                            );
                                        })}
                                </Section>
                            ))
                        )}
                        <Pager {...hp} />
                    </div>
                )}

                {(tab === 'teman' || tab === 'mengikuti') && (
                    <div className="space-y-4">
                        {fp.total === 0 ? (
                            <EmptyState icon={Users} title={tab === 'mengikuti' ? 'Belum mengikuti siapa pun' : 'Belum ada pengikut'} text={tab === 'mengikuti' ? 'Ikuti akun dari beranda, atau pindai QR pengguna lain.' : 'Pengikut muncul di sini setelah ada yang mengikuti Anda.'} />
                        ) : (
                            <Section>
                                {fp.rows.map((f: any) => (
                                    <Row
                                        key={f.id}
                                        leading={<Avatar name={f.name} src={f.avatar} size={40} />}
                                        label={f.name}
                                        sub={[f.username ? `@${f.username}` : null, f.city].filter(Boolean).join(' · ')}
                                        href={`/u/${f.username || f.id}`}
                                    />
                                ))}
                            </Section>
                        )}
                        <Pager {...fp} />
                    </div>
                )}

                {tab === 'undangan' && (
                    <div className="space-y-4">
                        {invites.length === 0 ? (
                            <EmptyState icon={Bell} title="Tidak ada undangan" text="Undangan juri, event, dan lembaga akan masuk ke sini." />
                        ) : (
                            ip.rows.map((i: any) => (
                                <Section key={i.id} title={KINDS[i.kind]}>
                                    <Row icon={KIND_ICON[i.kind] ?? CalendarDays} tint={KIND_TINT[i.kind] ?? '#4F46E5'} label={i.from} sub={[i.title, i.date ? fmt(i.date) : null].filter(Boolean).join(' · ')} />
                                    <div className="flex gap-2 p-3">
                                        <div className="flex-1">
                                            <Button full variant="tonal" onClick={() => answer(i, false)}>
                                                Tolak
                                            </Button>
                                        </div>
                                        <div className="flex-1">
                                            <Button full icon={Check} onClick={() => answer(i, true)}>
                                                Terima
                                            </Button>
                                        </div>
                                    </div>
                                </Section>
                            ))
                        )}
                        <Pager {...ip} />
                    </div>
                )}
            </div>

            <Section footer={<span className="block text-center text-balance">Daftarkan lembaga, ajukan event, tayang setelah diperiksa admin.</span>}>
                <Row icon={Sparkles} tint="#7C3AED" label="Punya acara? Buat event sendiri" value={undefined} href={lembagaReady ? '/panel' : '/lembaga/daftar'} sub={lembagaReady ? 'Buka panel lembaga' : 'Daftar lembaga'} />
            </Section>

            <Sheet open={sheet === 'qr'} onClose={closeSheet} title="Kartu QR saya">
                <div className="flex flex-col items-center gap-3 pb-2">
                    <Avatar name={name} src={user.avatar} size={56} />
                    <p className="text-[17px] font-semibold">{name}</p>
                    <div className="rounded-2xl bg-white p-4 shadow-sm">
                        <QRCodeSVG value={shareUrl} size={200} level="M" />
                    </div>
                    <p className={`text-center text-xs ${muted}`}>Minta orang lain memindai kode ini untuk mengikuti Anda.</p>
                    <div className="w-full">
                        <Button full variant="tonal" icon={copied ? Check : Copy} onClick={copy}>
                            {copied ? 'Tersalin' : 'Salin tautan profil'}
                        </Button>
                    </div>
                </div>
            </Sheet>

            <Sheet open={sheet === 'scan'} onClose={closeSheet} title="Pindai QR pengguna">
                {scanned ? (
                    <div className="space-y-4 text-center">
                        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
                            <Check className="size-6" />
                        </span>
                        <p className="font-semibold">Kode terbaca</p>
                        <p className={`break-all rounded-xl p-3 text-xs ${surface} ${muted}`}>{scanned}</p>
                        <div className="flex gap-2">
                            <div className="flex-1">
                                <Button full variant="tonal" onClick={() => setScanned(null)}>
                                    Ulang
                                </Button>
                            </div>
                            <div className="flex-1">
                                <Button full icon={UserPlus} onClick={() => router.post('/teman', { code: scanned }, { onSuccess: closeSheet })}>
                                    Tambah
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    (renderScanner(setScanned) as ReactNode)
                )}
            </Sheet>
        </div>
    );
}
