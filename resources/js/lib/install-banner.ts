type InstallEvent = Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const ID = 'pasang-aplikasi-banner';
let deferred: InstallEvent | null = null;
let closed = false;

const ua = () => navigator.userAgent;
const isIos = () => /iPhone|iPad|iPod/i.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isMobile = () => isIos() || /Android/i.test(ua());
const isInstalled = () =>
    ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

const remove = () => document.getElementById(ID)?.remove();

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text?: string) => {
    const el = document.createElement(tag);
    el.style.cssText = css;
    if (text) el.textContent = text;
    return el;
};

function render() {
    remove();
    if (closed || !isMobile() || isInstalled()) return;

    const box = make(
        'div',
        'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:2147483000;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:20px;background:#0f172a;color:#fff;box-shadow:0 12px 32px rgba(0,0,0,.35);font:600 13px/1.35 system-ui,-apple-system,sans-serif;',
    );
    box.id = ID;

    const icon = make('img', 'width:44px;height:44px;border-radius:12px;flex:none;background:#fff;');
    icon.src = '/icons/icon-192.png';
    icon.alt = '';

    const info = make('div', 'min-width:0;flex:1;');
    info.appendChild(make('div', 'font-size:14px;font-weight:800;', 'Pasang aplikasi SIMPLE'));

    let hint: string;
    if (deferred) hint = 'Akses lebih cepat dari layar utama, tanpa buka browser.';
    else if (isIos()) hint = 'Ketuk tombol Bagikan di Safari, lalu pilih "Tambah ke Layar Utama".';
    else hint = 'Buka menu browser (⋮), lalu pilih "Pasang aplikasi" atau "Tambahkan ke layar utama".';
    info.appendChild(make('div', 'margin-top:2px;font-weight:500;opacity:.8;', hint));

    box.append(icon, info);

    if (deferred) {
        const btn = make('button', 'flex:none;border:0;border-radius:999px;background:#4f46e5;color:#fff;padding:9px 16px;font:800 13px system-ui,sans-serif;', 'Pasang');
        btn.type = 'button';
        btn.onclick = async () => {
            const ev = deferred;
            if (!ev) return;
            deferred = null;
            try {
                await ev.prompt();
                const { outcome } = await ev.userChoice;
                if (outcome === 'accepted') {
                    remove();
                    return;
                }
            } catch {
                /* diabaikan */
            }
            render();
        };
        box.appendChild(btn);
    }

    const x = make('button', 'flex:none;border:0;background:transparent;color:#fff;opacity:.7;font:400 22px/1 system-ui,sans-serif;padding:4px 6px;', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Tutup');
    x.onclick = () => {
        closed = true;
        remove();
    };
    box.appendChild(x);

    document.body.appendChild(box);
}

export function setupInstallBanner() {
    if (typeof window === 'undefined' || !isMobile() || isInstalled()) return;

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferred = e as InstallEvent;
        render();
    });
    window.addEventListener('appinstalled', () => {
        closed = true;
        deferred = null;
        remove();
    });

    const start = () => window.setTimeout(render, isIos() ? 600 : 2500);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
}
