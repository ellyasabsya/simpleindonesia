import { Check, Copy, Send } from 'lucide-react';
import { useState } from 'react';

export function Share({ link, title }: { link: string; title: string }) {
    const [copied, setCopied] = useState(false);
    const text = encodeURIComponent(`Ayo ikut game di ${title}: ${link}`);
    const copy = () => {
        if (!navigator.clipboard) return void window.prompt('Salin tautan ini', link);
        navigator.clipboard.writeText(link).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        });
    };
    const btn = 'inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold';

    return (
        <div className="flex flex-wrap justify-center gap-2">
            <a href={`https://wa.me/?text=${text}`} target="_blank" rel="noreferrer" className={`${btn} bg-emerald-500`}><Send className="h-4 w-4" /> Bagikan ke WhatsApp</a>
            <button type="button" onClick={copy} className={`${btn} bg-white/20`}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Tersalin' : 'Salin tautan'}</button>
        </div>
    );
}
