import { useSaved } from '@/lib/use-saved';
import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

export const DURATIONS = [10, 20, 30, 60];
type Active = { id: number; showResults: boolean; remaining: number | null } | null;

let audio: AudioContext | null = null;
function play(notes: number[], gap = 0.12) {
    if (!audio) return;
    notes.forEach((freq, i) => {
        const o = audio!.createOscillator();
        const g = audio!.createGain();
        const t = audio!.currentTime + i * gap;
        o.type = 'triangle';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(g).connect(audio!.destination);
        o.start(t);
        o.stop(t + 0.25);
    });
}

export function useAutopilot(base: string, active: Active, ids: number[], left: number | null) {
    const [secs, setSecs] = useSaved(`${base}:secs`, 30);
    const [auto, setAuto] = useSaved(`${base}:auto`, true);
    const [running, setRunning] = useState(false);
    const [ready, setReady] = useState<number | null>(null);
    const [timeUp, setTimeUp] = useState<number | null>(null);
    const [done, setDone] = useState(false);
    const armed = useRef<number | null>(null);

    const post = (path: string, data: Record<string, number> = {}, onSuccess?: () => void) =>
        router.post(`${base}/questions/${path}`, data, {
            preserveScroll: true,
            preserveState: true,
            onSuccess,
            onError: (e) => { setRunning(false); window.alert(Object.values(e).join('\n')); },
        });

    const reset = () => { armed.current = null; setReady(null); setTimeUp(null); setDone(false); };
    const start = () => {
        audio ??= new AudioContext();
        play([523, 659, 784, 1047]);
        reset();
        setRunning(auto);
        post(`${ids[0]}/show`);
    };
    const toggle = () => { audio ??= new AudioContext(); reset(); setRunning(!running); };

    // 1. Soal baru tampil: tutup hasil lama, lalu mulai hitung mundur.
    useEffect(() => {
        if (!running || !active || armed.current === active.id) return;
        const id = active.id;
        armed.current = id;
        setReady(null);
        setTimeUp(null);
        const timer = () => post(`${id}/timer`, { seconds: secs }, () => setReady(id));
        if (active.showResults) post(`${id}/results`, {}, timer);
        else timer();
    }, [running, active?.id]);

    useEffect(() => {
        if (ready === null) return;
        const t = setTimeout(() => setTimeUp(ready), secs * 1000 + 500);
        return () => clearTimeout(t);
    }, [ready]);

    const expired = running && !!active && ready === active.id && (timeUp === active.id || active.remaining === 0);

    // 2. Waktu habis: buka hasil. 3. Tunggu 7 detik, lalu soal berikutnya.
    useEffect(() => {
        if (!expired || !active) return;
        if (!active.showResults) { post(`${active.id}/results`); return; }
        play([784, 988, 1175], 0.15);
        const next = ids[ids.indexOf(active.id) + 1];
        const t = setTimeout(() => {
            if (next) post(`${next}/show`);
            else { setRunning(false); setDone(true); play([523, 659, 784, 1047, 784, 1047], 0.18); }
        }, next ? 7000 : 3000);
        return () => clearTimeout(t);
    }, [expired, active?.showResults]);

    useEffect(() => {
        if (left !== null && left > 0 && left <= 5) play([880]);
    }, [left]);

    return { secs, setSecs, auto, setAuto, running, start, toggle, done, setDone };
}
