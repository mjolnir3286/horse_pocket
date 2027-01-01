/*
 * Loft's service worker (from the app template). PREFIX must match APP_ID in src/config/site.ts.
 *   - app shell precached; HTML network-first with a cached fallback (works offline)
 *   - hashed /assets/ files cache-first
 *   - the daily lists from the relay are network-first in their own cache, with the
 *     last successful response as the offline fallback
 * Bump the shell and asset suffixes when those shipped files change.
 * The lists JSON changes with every refresh; it has its own cache and does not need a shell bump.
 * Only this app's caches (prefix `<PREFIX>-`) are ever deleted.
 */
const PREFIX = 'loft';
const SHELL_CACHE = `${PREFIX}-shell-v41`;
const ASSET_CACHE = `${PREFIX}-assets-v2`;
const LISTS_CACHE = `${PREFIX}-lists-v1`;
const ASSET_MAX = 60;
const BASE = self.registration.scope;

const SHELL_ASSETS = [
  BASE,
  `${BASE}index.html`,
  `${BASE}manifest.webmanifest`,
  `${BASE}favicon.svg`,
  `${BASE}icons/icon-192.png`,
  `${BASE}icons/icon-512.png`,
  `${BASE}icons/icon-192-maskable.png`,
  `${BASE}icons/icon-512-maskable.png`,
  `${BASE}icons/apple-touch-icon.png`,
];

/** Stores each shell file once, skipping anything that came back through a redirect. */
async function precache(cache) {
  await Promise.all(
    SHELL_ASSETS.map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (res.ok && !res.redirected) await cache.put(url, res);
      } catch {
        // offline during install: the next visit caches it
      }
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then(precache).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, ASSET_CACHE, LISTS_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(`${PREFIX}-`) && !keep.has(k)).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

const sameOrigin = (url) => url.origin === self.location.origin && url.href.startsWith(BASE);
const isHtml = (req, url) => req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
const isAsset = (url) => url.pathname.includes('/assets/');
const isLists = (url) => url.href === 'https://relay.horsepocket.com/data/loft/open-library-lists.json';

async function cacheFirst(event, cacheName, maxEntries) {
  const cached = await caches.match(event.request);
  if (cached) return cached;
  const res = await fetch(event.request);
  if (res && res.ok) {
    const copy = res.clone();
    event.waitUntil(
      caches.open(cacheName).then(async (cache) => {
        await cache.put(event.request, copy);
        const keys = await cache.keys();
        if (keys.length > maxEntries) await cache.delete(keys[0]);
      })
    );
  }
  return res;
}

async function networkFirstLists(event, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(event.request);
    if (res && res.ok) {
      event.waitUntil(cache.put(event.request.url, res.clone()));
      return res;
    }
    return (await cache.match(event.request.url)) || res;
  } catch (err) {
    const cached = await cache.match(event.request.url);
    if (cached) return cached;
    throw err;
  }
}

async function networkFirstHtml(event) {
  try {
    // Pages revalidate every time, so a redirect the browser's HTTP cache kept can't stick (#162).
    const res = await fetch(event.request, { cache: 'no-cache' });
    if (res && res.ok && !res.redirected) {
      const copy = res.clone();
      event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.put(`${BASE}index.html`, copy)));
    }
    return res;
  } catch {
    return (await caches.match(`${BASE}index.html`)) || (await caches.match(BASE)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isLists(url)) {
    event.respondWith(networkFirstLists(event, LISTS_CACHE));
    return;
  }
  if (!sameOrigin(url)) return;
  if (isHtml(req, url)) {
    event.respondWith(networkFirstHtml(event));
  } else if (isAsset(url)) {
    event.respondWith(cacheFirst(event, ASSET_CACHE, ASSET_MAX));
  } else {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
