// Jeev service worker: makes the installed app open and work offline.
// Bump VERSION to drop old caches when the caching rules change.
const VERSION = 'v7';
const PAGES = `jeev-pages-${VERSION}`;
const ASSETS = `jeev-assets-${VERSION}`;
const LOGOS = `jeev-logos-${VERSION}`;

// Every screen is a static shell that renders from data in the browser, so caching them is enough to open offline.
const APP_SHELL = ['/', '/activity', '/budgets', '/insights', '/insights/spending', '/insights/trip', '/insights/trip/add', '/settings', '/settings/backup', '/settings/lock', '/accounts', '/transaction/new'];

// Bundled bank artwork. The cards request these only once they render, so they're cached up front to show offline.
const BANK_IMAGES = [
  '/banks/combank-icon.png', '/banks/hnb.png', '/banks/visa.svg', '/banks/mastercard.svg',
  ...['boc.svg', 'cargillsbank.png', 'combank.svg', 'dfcc.svg', 'hnb-new.png', 'hsbc.svg', 'nsb.png', 'ntb.png',
    'panasia.jpg', 'peoples.png', 'sampath.png', 'sanasa.jpg', 'seylan.png', 'standardchartered.svg', 'unionbank.png']
    .map(file => `/banks/wordmarks/${file}`),
];

/**
 * Caches a page plus every build file its HTML references (scripts, styles, fonts). Without this, the first visit's
 * files are fetched before the worker takes control and never get cached, so the app would open unstyled offline.
 */
async function precachePage(url, pages, assets) {
  const response = await fetch(new Request(url, { cache: 'reload' }));
  if (!response.ok) return;
  await pages.put(url, response.clone());
  const html = await response.text();
  const files = new Set([...html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)].map(match => match[0]));
  await Promise.allSettled([...files].map(file => assets.add(file)));
}

self.addEventListener('install', event => {
  event.waitUntil(
    Promise.all([caches.open(PAGES), caches.open(ASSETS)])
      // allSettled: one page failing to precache shouldn't block installing the rest.
      .then(([pages, assets]) => Promise.allSettled([
        ...APP_SHELL.map(url => precachePage(url, pages, assets)),
        ...BANK_IMAGES.map(url => assets.add(url)),
        pages.add('/icon.svg'), // shown on the lock screen
      ]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  const keep = new Set([PAGES, ASSETS, LOGOS]);
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(name => name.startsWith('jeev-') && !keep.has(name)).map(name => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** Network first so pages stay current; the cached copy is the offline fallback. */
async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await cache.match(fallbackUrl);
      if (fallback) return fallback;
    }
    throw error;
  }
}

/** Cache first for files whose URL changes when their content does (hashed build output, bundled images). */
async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

/** Serve the cached logo instantly and refresh it in the background. */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(LOGOS);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then(response => { if (response.ok) cache.put(request, response.clone()); return response; })
    .catch(() => cached);
  return cached ?? refresh;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Only this site. Anything else (and future APIs holding personal data) goes straight to the network.
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/api/logo/')) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, PAGES, '/'));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/banks/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // Client-side navigation payloads (React Server Component data) and other same-origin GETs.
  event.respondWith(networkFirst(request, PAGES));
});
