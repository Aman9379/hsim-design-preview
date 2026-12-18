/*
 * HSIM CRM · new design (direction B, 11 Dec 2026) · service worker. Brief §00m: "it should be a
 * installable web app also". Ported from app-10dec/sw.js (built and reviewed 11 Dec) and the LIVE
 * worker's rules (web/public/sw.js, web/src/lib/pwa.ts on main).
 *
 * 1. HARD RULE: ANY PATH WITH /api/ IN IT IS NEVER TOUCHED. It is the first test in the fetch
 *    handler: no respondWith, no clone, no cache entry. These are shared phones and laptops; a cached
 *    lead book must not outlive a sign-out. That is why the old live PWA was pulled once.
 *    assets/data.js is the prototype's stand-in for /api/ (the fake lead book), so it is never kept either.
 * 2. PAGES ARE NEVER CACHED. A navigation always goes to the network. With no network the user gets
 *    offline.html ("No internet"), never a stale copy of a page with somebody's leads on it.
 * 3. ONLY STATIC FILES are kept: assets/ (CSS, JS, assets/fonts), icons/, the manifest and
 *    offline.html. They hold no data. NETWORK FIRST: every static file is asked from the server
 *    (revalidated, so a 304 costs nothing) and the cached copy is used only when the network fails.
 *    The prototype's file names carry no content hash and the files change all day, so a cache-first
 *    or stale-while-revalidate worker would show the owner, and the check tools, yesterday's CSS
 *    after an edit. (The real app's Vite assets are hashed; live keeps its own rule for those.)
 *    Anything that answers as HTML under an asset address (a server's catch-all page) is never kept.
 * 4. VERSIONED CACHE, ONLY "hsim-" NAMES. This app's caches are "hsim-b-static-<VERSION>". On
 *    activate it deletes its own older versions and any "hsim-api-*" (the removed PWA's data cache,
 *    which must never exist). It leaves other "hsim-" caches alone: on http://localhost:8765 the old
 *    prototype (app-10dec, scope /) shares this origin and keeps its own cache. Never a non-hsim cache.
 *    Bump VERSION when the caching rules or the icons change.
 * 5. SIGN-OUT: the page posts {type: 'hsim-clear-caches'} (assets/pwa.js does it on Sign out) and
 *    every "hsim-" cache on the origin is deleted, as on live. The worker answers on the message port
 *    once the delete is done, then puts back ONLY THE OFFLINE KIT (offline.html and the static files
 *    it links to: no page, no data), so "No internet" still works on a shared phone after Sign out.
 *    If the kit is ever missing (cleared by hand, an install fetch failed), activate and the next
 *    online page load put it back, at most one try a minute. While online it is refreshed from the
 *    server at most every 10 minutes, so an edited offline.html is picked up without a VERSION bump.
 * 6. THE OFFLINE KIT IS READ FROM offline.html ITSELF: the worker fetches it, collects the same-scope
 *    static files it links to (link href, script src, img src, and CSS url/@import, followed into the
 *    linked CSS files), and caches exactly those. So the kit always matches whatever the page agent
 *    put in offline.html; nothing here has to be kept in step by hand.
 * 7. UPDATES: the very first install takes over at once. A LATER version waits, so the page can show
 *    "New version available · Refresh"; Refresh posts {type: 'hsim-skip-waiting'}, the new worker
 *    takes over, and pwa.js reloads the page once.
 */

/* self.URL under another name: the folder link checker (tools/linkcheck.mjs) reads any "url" + "(" in a
   .js file as a CSS reference, so the constructor is never written that way in this file. */
const Address = self.URL;

const VERSION = 'b-4';                         // b-4: the real HSIM logo and icons; b-3: notification data.url (b-2: data-extra never kept; notification clicks open the app; b-1: first 11 Dec build)
const FAMILY = 'hsim-b-';                      // this app's caches (all start with "hsim-")
const CACHE = FAMILY + 'static-' + VERSION;
const SCOPE = new Address(self.registration.scope).pathname;   // e.g. "/new/" on 8765, "/" on live

/* What may be cached: static folders and two named files, all inside the scope. */
const STATIC_DIRS = ['assets/', 'icons/'];             // the fonts sit in assets/fonts/
const STATIC_FILES = ['manifest.webmanifest', 'offline.html'];
/* Never kept, even inside a static folder: the fake data modules stand in for /api/ (data.js and every
   file under assets/data-extra/), so they must never be served from a cache. */
const NEVER = ['assets/data.js'];
const NEVER_DIRS = ['assets/data-extra/'];

/* Precached at install, next to the offline kit. Missing files are skipped, never fatal. */
const CORE = [
  'manifest.webmanifest',
  'assets/pwa.js',
  'icons/icon-192.png',
  'icons/hsim-logo.png',
  'icons/favicon-32.png',
];

function relPath(pathname) { return pathname.startsWith(SCOPE) ? pathname.slice(SCOPE.length) : null; }
function isStaticPath(pathname) {
  const r = relPath(pathname);
  if (r === null || r === '' || NEVER.indexOf(r) > -1 || NEVER_DIRS.some((d) => r.startsWith(d))) return false;
  if (r.indexOf('/api/') > -1 || r.indexOf('api/') === 0) return false;
  return STATIC_DIRS.some((d) => r.startsWith(d)) || STATIC_FILES.indexOf(r) > -1;
}
function isHtml(res) { return (res.headers.get('content-type') || '').toLowerCase().indexOf('text/html') > -1; }
function isKeepable(url, res) {
  if (!res || !res.ok || res.type === 'opaque') return false;
  return relPath(url.pathname) === 'offline.html' || !isHtml(res);
}
const BY_URL = { ignoreVary: true };

async function putIfKeepable(cache, path) {
  const req = new Request(SCOPE + path, { cache: 'reload' });   // straight from the server
  const res = await fetch(req);
  if (isKeepable(new Address(req.url), res)) await cache.put(req, res.clone());
  return res;
}
async function addAll(paths) {
  const cache = await caches.open(CACHE);
  /* allSettled: one missing file must not stop the rest. */
  await Promise.allSettled(paths.map((p) => putIfKeepable(cache, p)));
}

/* ---- the offline kit, discovered from offline.html ---- */
const REF_ATTR = /<(?:link|script|img|source)\b[^>]*?\s(?:href|src)\s*=\s*["']([^"'#]+)["']/gi;
const REF_CSS = /url\(\s*["']?([^"')#]+)["']?\s*\)|@import\s+["']([^"']+)["']/gi;
function staticRefs(text, baseUrl, isCss) {
  const out = [];
  const add = (v) => {
    if (!v || /^(data|blob|mailto|tel|javascript):/i.test(v)) return;
    let u;
    try { u = new Address(v.trim(), baseUrl); } catch (e) { return; }
    if (u.origin !== self.location.origin || !isStaticPath(u.pathname)) return;
    const r = relPath(u.pathname) + u.search;
    if (/\.html?$/i.test(u.pathname)) return;                 // pages are never kept
    if (out.indexOf(r) < 0) out.push(r);
  };
  let m;
  if (!isCss) { REF_ATTR.lastIndex = 0; while ((m = REF_ATTR.exec(text))) add(m[1]); }
  REF_CSS.lastIndex = 0;                                       // inline <style> in the page, or a CSS file
  while ((m = REF_CSS.exec(text))) add(m[1] || m[2]);
  return out;
}
async function cacheOfflineKit() {
  const cache = await caches.open(CACHE);
  const offline = await putIfKeepable(cache, 'offline.html').catch(() => null);
  if (!offline || !offline.ok) return;
  const html = await offline.clone().text();
  const seen = new Set();
  let queue = staticRefs(html, offline.url || self.location.origin + SCOPE + 'offline.html', false);
  /* Follow linked CSS (e.g. app.css → fonts.css → the font files), at most 3 levels and 60 files. */
  for (let depth = 0; depth < 4 && queue.length && seen.size < 60; depth++) {
    const next = [];
    await Promise.allSettled(queue.filter((p) => !seen.has(p)).map(async (p) => {
      seen.add(p);
      const res = await putIfKeepable(cache, p);
      if (depth < 3 && res.ok && /\.css(\?|$)/i.test(p)) {
        staticRefs(await res.clone().text(), self.location.origin + SCOPE + p, true).forEach((r) => next.push(r));
      }
    }));
    queue = next;
  }
}
/* Missing kit: put it back, at most one try a minute (a server without offline.html is not asked on
   every page). Present kit: refreshed from the server at most every 10 minutes while online, so an
   edited offline.html (or a CSS file it links) reaches the cache without a VERSION bump. */
let kitTry = 0;
async function ensureOfflineKit() {
  const cache = await caches.open(CACHE);
  const have = await cache.match(SCOPE + 'offline.html', BY_URL);
  if (Date.now() - kitTry < (have ? 10 * 60 * 1000 : 60 * 1000)) return;
  kitTry = Date.now();
  await cacheOfflineKit();
}
async function deleteAllHsim() {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.indexOf('hsim-') === 0).map((n) => caches.delete(n)));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await Promise.allSettled([addAll(CORE), cacheOfflineKit()]);
    /* First install: nothing to wait for. An update waits for the page's Refresh. */
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((n) => (n.indexOf(FAMILY) === 0 && n !== CACHE) || n.indexOf('hsim-api') === 0)
      .map((n) => caches.delete(n)));
    await self.clients.claim();
    await ensureOfflineKit().catch(() => undefined);
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;                       // writes always go to the network
  const url = new Address(request.url);
  if (url.origin !== self.location.origin) return;            // another origin's business

  /* THE API, UNTOUCHED. First test, no exceptions. */
  if (url.pathname.indexOf('/api/') > -1) return;

  /* PAGES: network only; offline.html when there is no network. Never a cached page. */
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(request);
        event.waitUntil(ensureOfflineKit().catch(() => undefined));   // online: keep "No internet" ready
        return res;
      } catch (err) {
        const off = await caches.match(SCOPE + 'offline.html', BY_URL);
        return off || Response.error();
      }
    })());
    return;
  }

  if (!isStaticPath(url.pathname) || request.headers.has('range')) return;   // anything else: network, untouched

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let fresh = null;
    try {
      let req = request;
      /* revalidate with the server (If-Modified-Since), whatever the page's own cache mode was */
      if (request.cache === 'default' || request.cache === 'force-cache') {
        try { req = new Request(request, { cache: 'no-cache' }); } catch (e) { req = request; }
      }
      fresh = await fetch(req);
    } catch (err) {
      fresh = null;                                            // offline: the cached copy below
    }
    if (fresh) {
      if (isKeepable(url, fresh)) event.waitUntil(cache.put(request, fresh.clone()).catch(() => undefined));
      return fresh;
    }
    const hit = await cache.match(request, BY_URL);
    return hit || Response.error();
  })());
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'hsim-skip-waiting') { self.skipWaiting(); return; }
  if (type === 'hsim-clear-caches') {
    const port = event.ports && event.ports[0];
    event.waitUntil((async () => {
      try { await deleteAllHsim(); } finally { if (port) port.postMessage({ type: 'hsim-caches-cleared' }); }
      /* Back in at once: the offline kit only (no page, no data, nothing from /api/). */
      kitTry = Date.now();
      await cacheOfflineKit().catch(() => undefined);
    })());
  }
});

/* A tap on a device notification (shown by the page through registration.showNotification, §00z) opens the
   address it carries (data.url, absolute; data.link, relative to the app, is the older name): an open HSIM window
   is focused and sent there, else a new window opens. Only addresses inside this app's scope are followed;
   anything else opens Home. No push event: the prototype has no server push (the real build adds web-push). */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  const raw = d.url || d.link || 'home.html';
  let target;
  try { target = new Address(raw, self.registration.scope); } catch (e) { target = new Address('home.html', self.registration.scope); }
  if (target.origin !== self.location.origin || !target.pathname.startsWith(SCOPE)) target = new Address('home.html', self.registration.scope);
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const mine = wins.filter((c) => { try { return new Address(c.url).pathname.startsWith(SCOPE); } catch (e) { return false; } });
    const w = mine.find((c) => c.focused) || mine[0];
    if (w) {
      try { await w.focus(); } catch (e) { /* focus may be refused; still navigate */ }
      if ('navigate' in w) { try { await w.navigate(target.href); return; } catch (e) { /* not controlled: fall through */ } }
      w.postMessage({ type: 'hsim-open', link: target.href });
      return;
    }
    if (self.clients.openWindow) await self.clients.openWindow(target.href);
  })());
});
