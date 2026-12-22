// Service worker Kopi Pia (PWA).
// - Halaman & file aplikasi: ambil dari internet dulu (selalu versi terbaru), pakai simpanan hanya saat offline.
// - vendor/, ikon, gambar lokal: pakai simpanan dulu (jarang berubah), perbarui di latar belakang.
// - Data Supabase (menu, harga, outlet, pesanan) dan domain lain TIDAK pernah disimpan di sini.
const VERSION = 'kopipia-v1';
const SHELL = ['/', '/tailwind.css', '/style.css', '/data.js', '/app.js', '/logo.svg',
    '/vendor/supabase/supabase.js?v=2', '/vendor/fontawesome/css/all.min.css', '/offline', '/icons/icon-192.png'];   // tanpa .html: Vercel cleanUrls

self.addEventListener('install', e => {
    e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

const put = (req, res) => { if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
    const req = e.request, url = new URL(req.url);
    if (req.method !== 'GET' || url.origin !== location.origin) return;   // Supabase, foto brand, Google Fonts → biarkan browser
    if (url.searchParams.has('admin')) return;

    if (req.mode === 'navigate') {
        const key = url.pathname === '/' ? '/' : req;     // beranda disimpan satu kunci, apa pun query-nya
        e.respondWith(fetch(req).then(r => put(key, r)).catch(async () =>
            (await caches.match(key)) || (await caches.match('/offline'))));
        return;
    }
    if (/^\/(vendor|icons)\/|\.(png|jpe?g|svg|webp|woff2?)$/.test(url.pathname)) {
        e.respondWith(caches.match(req).then(hit => {
            const net = fetch(req).then(r => put(req, r)).catch(() => hit);
            return hit || net;
        }));
        return;
    }
    e.respondWith(fetch(req).then(r => put(req, r)).catch(() => caches.match(req)));
});
