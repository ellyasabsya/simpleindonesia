import { Link } from '@inertiajs/react';
import { ArrowLeft, Maximize, Play, Settings } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

type Props = { eventId: number; eventTitle: string; link: string; names: string[]; onStart: () => void; onPanel: () => void };

const btn = 'inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-3 font-bold hover:bg-white/25';

export function SpinLobby({ eventId, eventTitle, link, names, onStart, onPanel }: Props) {
    return (
        <div className="fixed inset-0 z-[25] flex flex-col items-center gap-5 overflow-y-auto bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 p-5">
            <header className="flex w-full justify-between gap-2">
                <Link href={`/panel/event/${eventId}/games`} className={btn} aria-label="Keluar"><ArrowLeft className="h-5 w-5" /></Link>
                <div className="flex gap-2">
                    <button type="button" className={btn} aria-label="Layar penuh" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Maximize className="h-5 w-5" /></button>
                    <button type="button" className={btn} aria-label="Pengaturan" title="Pengaturan" onClick={onPanel}><Settings className="h-5 w-5" /></button>
                </div>
            </header>
            <div className="my-auto flex w-full max-w-4xl flex-col items-center gap-5">
                <div className="text-center">
                    <h1 className="text-4xl font-black drop-shadow-[0_5px_0_rgba(0,0,0,0.3)] md:text-6xl">Roda Keberuntungan</h1>
                    <p className="mt-2 text-2xl font-bold text-amber-300">{eventTitle}</p>
                </div>
                <div className="w-full overflow-hidden rounded-[2.5rem] border border-white/20 bg-white/10 shadow-2xl">
                    <div className="flex flex-col items-center justify-center gap-8 p-8 md:flex-row md:gap-12">
                        <div className="shrink-0 rounded-3xl bg-white p-5 shadow-xl">
                            <QRCodeSVG value={link} size={420} className="h-[min(38vh,420px)] w-[min(38vh,420px)]" />
                        </div>
                        <div className="max-w-sm space-y-4 text-center md:text-left">
                            <p className="text-3xl font-black">Pindai untuk ikut undian<span className="mt-1 block text-sm font-normal break-all text-white/70">{link}</span></p>
                            <ol className="list-inside list-decimal text-lg font-bold">
                                <li>Buka kamera HP</li>
                                <li>Arahkan ke kode QR</li>
                                <li>Masuk dengan akun peserta terdaftar</li>
                            </ol>
                            <div className="flex max-h-[14vh] flex-wrap justify-center gap-2 overflow-y-auto md:justify-start">
                                {names.slice(0, 20).map((n, i) => <span key={i} className="rounded-full bg-white px-3 py-1 text-sm font-bold text-indigo-800">{n}</span>)}
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-black/25 px-8 py-4">
                        <p className="text-xl font-black">{names.length} peserta bergabung</p>
                        <button type="button" onClick={onStart} className="inline-flex items-center gap-3 rounded-full bg-amber-400 px-10 py-3 text-2xl font-black text-slate-900 shadow-[0_5px_0_rgba(0,0,0,0.3)]">
                            <Play className="h-6 w-6 fill-slate-900" /> Buka roda
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
