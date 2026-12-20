// Bump the version when a deploy must replace what old browsers cached
const CACHE_NAME = 'astrovastu-v2';
const urlsToCache = [
  '.',
  './index.html',
  './static/js/main.js',
  './static/css/main.css',
  './logo192.png',
  './logo512.png',
  './favicon.ico',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Only cache GET requests, skip Firebase/API calls
  if (event.request.method !== 'GET') return;
  const url = event.request.url;
  if (url.includes('firestore') || url.includes('firebase') || url.includes('msg91') || url.includes('googleapis')) return;

  // Page loads: network first, so a new deploy is picked up immediately
  // (falls back to the cached page when offline)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Static files have hashed names, so cache-first is safe for them
  event.respondWith(
    caches.match(event.request).then((response) => response || fetch(event.request))
  );
});
