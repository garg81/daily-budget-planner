const CACHE_NAME = 'daily-budget-planner-v101';
const PRECACHE_URLS = [
  './',
  './index.html',
  './Daily%20Budget%20Planner.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js',
  'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRECACHE_URLS.map((u) => cache.add(u).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return;
  let hostname = '';
  try { hostname = new URL(url).hostname; } catch (e) { return; }
  if (
    hostname === 'accounts.google.com' ||
    hostname === 'www.googleapis.com' ||
    hostname.endsWith('.workers.dev') ||
    hostname === 'indicconverter-proxy.vercel.app'
  ) {
    return;
  }

  // Network-first for HTML navigations so users get updates on the very first reload
  if (event.request.mode === 'navigate') {
    event.respondWith((() => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      return fetch(event.request, { signal: controller.signal })
        .then((res) => {
          clearTimeout(timeoutId);
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => {
          clearTimeout(timeoutId);
          return caches.match(event.request)
            .then((cached) => cached || caches.match('./index.html'))
            .then((fallback) => fallback || caches.match('./Daily%20Budget%20Planner.html'))
            .then((finalRes) => finalRes || new Response('Offline', { status: 503, statusText: 'Offline' }));
        });
    })());
    return;
  }

  // Cache-first / stale-while-revalidate for static assets & CDN libraries
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => {
          if (cached) return cached;
          return new Response('', { status: 503, statusText: 'Offline' });
        });
      return cached || networkFetch;
    })
  );
});
