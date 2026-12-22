/**
 * FIT-ARCADE Service Worker — lightweight PWA cache.
 * Uses network-first for HTML/JS/CSS (so updates appear immediately) and
 * stale-while-revalidate for static assets & CDN engines (Phaser, Three.js, MediaPipe)
 * so repeat visits boot fast and stay resilient on flaky Wi-Fi.
 */
const CACHE_NAME = 'fit-arcade-v10';

const CORE_SHELL = [
    './',
    './index.html',
    './css/style.css',
    './css/game-frame.css',
    './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_SHELL))
            .then(() => self.skipWaiting())
            .catch(() => {})
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    // Let browser handle HTTP Range requests (MP4/MP3 streaming) directly
    if (req.headers.has('range')) return;

    const url = new URL(req.url);
    const isCode = /\.(html|js|css|json)$/.test(url.pathname) || url.pathname.endsWith('/');
    const isCdnEngine = url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'storage.googleapis.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
    const isSameOrigin = url.origin === self.location.origin;

    if (!isSameOrigin && !isCdnEngine) return;

    if (isCode && isSameOrigin) {
        // Network-first for app code so pushes to GitHub Pages show up right away
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => caches.match(req))
        );
        return;
    }

    // Stale-while-revalidate for sprites, GIFs, audio, and CDN libraries
    event.respondWith(
        caches.match(req).then((cached) => {
            const net = fetch(req)
                .then((res) => {
                    if (res && (res.ok || res.type === 'opaque')) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => cached);
            return cached || net;
        })
    );
});
