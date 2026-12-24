// Jeev service worker: makes the installed app open and work offline.
// Bump VERSION to drop old caches when the caching rules change.
const VERSION = 'v8';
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
 * Saves one file. Not `cache.add`: that leaves the body of a "not found" answer unread, which keeps its connection busy. The bank
 * artwork is optional, so without it those answers used up every connection and the install never finished.
 */
async function saveFile(cache, url) {
  const response = await fetch(url);
  if (response.ok) await cache.put(url, response);
  else await response.body?.cancel();
}

const filesIn = html => new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g));

/**
 * Saves every page plus the build files their HTML references (scripts, styles, fonts). Without those, the first visit's files are
 * fetched before the worker takes control and never get cached, so the app would open unstyled offline. The pages share most of
 * their files, so each is fetched once.
 */
async function saveShell() {
  const [pages, assets] = await Promise.all([caches.open(PAGES), caches.open(ASSETS)]);
  const files = new Set();
  // allSettled: one page or file failing to save shouldn't stop the rest.
  await Promise.allSettled(APP_SHELL.map(async url => {
    const response = await fetch(new Request(url, { cache: 'reload' }));
    // Signed out, every page leads to signing in, which must not be saved as the page itself.
    if (!response.ok || response.redirected) return void response.body?.cancel();
    const html = await response.text();
    for (const file of filesIn(html)) files.add(file);
    await pages.put(url, new Response(html, { headers: response.headers }));
  }));
  await Promise.allSettled([...files].map(async file => { if (!(await assets.match(file))) await saveFile(assets, file); }));
}

self.addEventListener('install', event => {
  event.waitUntil(
    Promise.allSettled([
      saveShell(),
      caches.open(ASSETS).then(assets => Promise.allSettled(BANK_IMAGES.map(url => saveFile(assets, url)))),
      caches.open(PAGES).then(pages => saveFile(pages, '/icon.svg')), // shown on the lock screen
    ])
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

const buildFiles = html => [...filesIn(html)].sort().join();

/**
 * Checks a page that was just opened from its saved copy. When a new version of the app is out, the whole set is saved again so that
 * the next launch has all of it. When the session has ended, the saved pages go, so the next launch asks the server.
 */
async function refreshShell(url, saved) {
  const response = await fetch(new Request(url, { cache: 'no-cache' })).catch(() => null);
  if (!response) return;
  const pages = await caches.open(PAGES);
  if (response.redirected) { void response.body?.cancel(); await Promise.all(APP_SHELL.map(path => pages.delete(path))); return; }
  if (!response.ok || buildFiles(await response.text()) === buildFiles(await saved.text())) return;
  await saveShell();
}

/** Opens at once from the phone, as an app does, instead of waiting for the network to answer first. */
async function openPage(event, path) {
  const saved = APP_SHELL.includes(path) ? await (await caches.open(PAGES)).match(path) : undefined;
  if (!saved) return networkFirst(event.request, PAGES, '/');
  event.waitUntil(refreshShell(path, saved.clone()));
  return saved;
}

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
    event.respondWith(openPage(event, url.pathname));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/banks/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // Client-side navigation payloads (React Server Component data) and other same-origin GETs.
  event.respondWith(networkFirst(request, PAGES));
});
