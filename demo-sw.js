// Service worker untuk versi demo statis (GitHub Pages).
// Menyimpan tampilan di cache agar aplikasi bisa dibuka saat offline.
// Data demo tetap di localStorage browser.

const CACHE = 'away-fotocopy-demo-v1';
const BASE = self.registration.scope;
const INDEX_URL = new URL('index.html', BASE).href;
const SHELL = [
  '',
  'index.html',
  'public/css/style.css',
  'public/js/app.js',
  'public/js/store.js',
  'public/js/barcode.js',
  'demo/demo-runtime.js',
  'demo/demo-setup.js',
  'manifest.webmanifest',
  'public/icons/logo.png',
  'public/icons/icon-192.png',
  'public/icons/icon-512.png',
  'public/icons/icon-maskable-512.png',
  'public/icons/apple-touch-icon.png',
  'public/icons/favicon-48.png',
  'public/icons/favicon-32.png'
].map((p) => new URL(p, BASE).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith('away-fotocopy-demo-') && k !== CACHE)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Data demo dan login ditangani di halaman (localStorage), tidak lewat cache.
  if (url.pathname.indexOf('/api/') !== -1) return;

  // Halaman: coba jaringan dulu, jika putus pakai halaman tersimpan.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(INDEX_URL, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(INDEX_URL))
    );
    return;
  }

  // File statis: coba jaringan dulu, jika putus pakai salinan tersimpan.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
