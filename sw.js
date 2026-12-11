'use strict';
const CACHE_PREFIX = 'rafeeq-alqiraa-offline-';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const ROOT = new URL('./', self.location.href);
const KEY = new URL('index.html', ROOT).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.add(new Request(KEY, { cache: 'reload' }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'rafeeq-check-offline' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const page = await cache.match(KEY);
    event.ports[0].postMessage({ cached: !!page });
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin || (url.pathname !== ROOT.pathname && url.pathname !== ROOT.pathname + 'index.html')) return;
  event.respondWith((async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch(request, { signal: controller.signal });
      if (response.ok && new URL(response.url).origin === ROOT.origin && (response.headers.get('Content-Type') || '').includes('text/html')) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(KEY, response.clone());
        } catch (_) {}
        return response;
      }
      if (response.status < 500) return response;
    } catch (_) {
      // A disconnected or slow network falls back to the locally cached app.
    } finally {
      clearTimeout(timeout);
    }
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(KEY)) || new Response('افتح رفيق القراءة مرة واحدة بالإنترنت أولًا.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  })());
});
