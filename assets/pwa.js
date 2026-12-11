/* =============================================================================
   HSIM CRM · new design (direction B, 11 Dec 2026) · assets/pwa.js: the installable web app,
   from the page's side. Brief §00m: "it should be a installable web app also".
   Ported from app-10dec/pwa.js (built and reviewed 11 Dec) and live web/src/lib/pwa.ts.
   -----------------------------------------------------------------------------
   Load it LAST in <body>, after assets/app.js:   <script src="assets/pwa.js"></script>
   (PWA.md has the head lines that go with it.)

   WHAT IT DOES, over http(s) only (http://localhost is enough):
   - adds <link rel="manifest"> if the page has none;
   - registers ../sw.js (scope = the app folder, updateViaCache 'none', after "load" so the first
     paint never waits for it);
   - "New version available" toast with a Refresh button (the shared HSIM.toast) when a new sw.js is
     waiting, or when the page's <meta name="hsim-build"> differs from the server's copy (checked when
     the tab comes back, at most every 15 minutes). Refresh hands over to the new worker and reloads ONCE;
   - SIGN OUT clears every "hsim-" cache here AND tells the worker to do the same, then goes on to the
     sign-in page. Triggers: HSIM_PWA.signOut(href), a 'hsim:signout' event on document
     (detail.href), a click on any [data-signout], or a link to login.html whose text is Sign out / Log out;
   - installed (standalone): html.is-standalone (parts.css then hides every [data-install]).

   WHAT IT DOES NOT DO: the Install sheet and the beforeinstallprompt are HSIM.install in parts.js
   (one owner, so the prompt is never kept twice). No styles, no markup of its own: nothing it adds
   can slip a layout or a hover. Safe-area padding is in tokens.css (--safe-t, --safe-b) and the shell.

   ON file:// IT DOES NOTHING except define HSIM_PWA (no worker, no manifest link, no interception).

   HARD RULE (live web/src/lib/pwa.ts and web/public/sw.js): the worker never caches /api/ and never
   caches a page; caches are cleared on sign-out.

   API: HSIM_PWA.signOut([href]) · HSIM_PWA.clearCaches() -> Promise · HSIM_PWA.showUpdateToast()
        HSIM_PWA.isStandalone() · HSIM_PWA.platform() -> 'ios'|'android'|'laptop' · HSIM_PWA.web
   ============================================================================= */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  /* self.URL under another name: tools/linkcheck.mjs reads any "url" + "(" in a .js file as a CSS
     reference, so the constructor is never written that way in this file. */
  var Address = window.URL;
  var here = (doc.currentScript && doc.currentScript.src) || new Address('assets/pwa.js', location.href).href;
  var APP = new Address('../', here).href;                    // the app folder (pwa.js lives in assets/)
  var web = location.protocol === 'http:' || location.protocol === 'https:';
  var waiting = null;          // a sw.js that is installed and waiting
  var wantReload = false;      // reload only after OUR Refresh, never on the first install's claim
  var updateToast = null;
  function noop() {}
  function H() { return window.HSIM || null; }

  /* ------------------------------------------------------------ device */
  function isStandalone() {
    try { if (window.matchMedia('(display-mode: standalone)').matches) return true; } catch (e) { /* old browser */ }
    return window.navigator.standalone === true;
  }
  function platform() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/.test(ua)) return 'android';
    return 'laptop';
  }
  function syncStandalone() { root.classList.toggle('is-standalone', isStandalone()); }

  /* ------------------------------------------------------------ the update toast (the shared toast look) */
  function showUpdateToast() {
    var h = H();
    if (!h || typeof h.toast !== 'function') return null;     // a bare page (offline.html): no toast
    if (updateToast && updateToast.el && updateToast.el.isConnected) return updateToast;
    updateToast = h.toast('New version available. Save your work, then refresh.', {
      type: 'info', duration: 0, action: { label: 'Refresh', fn: refreshNow }
    });
    return updateToast;
  }
  function refreshNow() {
    if (waiting && web && 'serviceWorker' in navigator) {
      wantReload = true;
      waiting.postMessage({ type: 'hsim-skip-waiting' });
      setTimeout(function () { location.reload(); }, 3000);   // safety net if controllerchange never comes
    } else {
      location.reload();
    }
  }

  /* ------------------------------------------------------------ caches (sign-out) */
  /* In order: delete here, THEN tell the worker. The worker deletes again, answers, and then puts back
     only the offline kit (offline.html and its static files, no data), so "No internet" still works
     after Sign out. Run side by side, the page's delete could land after the worker's re-add. */
  function clearCaches() {
    var local = ('caches' in window) ? caches.keys().then(function (names) {
      return Promise.all(names.filter(function (n) { return n.indexOf('hsim-') === 0; }).map(function (n) { return caches.delete(n); }));
    }).catch(noop) : Promise.resolve();
    return local.then(function () {
      if (!web || !('serviceWorker' in navigator)) return;
      return navigator.serviceWorker.getRegistration(APP).then(function (reg) {
        if (!reg || !reg.active) return;
        return new Promise(function (done) {
          var ch = new MessageChannel();
          ch.port1.onmessage = function () { done(); };   // the worker answers once its delete is done
          setTimeout(done, 700);                           // an old worker that never answers
          reg.active.postMessage({ type: 'hsim-clear-caches' }, [ch.port2]);
        });
      }).catch(noop);
    });
  }
  var leaving = false;
  function signOut(href) {
    var to = new Address(href || 'login.html', href ? location.href : APP).href;
    if (leaving) return Promise.resolve();
    leaving = true;
    /* never more than 0.8 s between the tap and the sign-in page */
    return Promise.race([clearCaches(), new Promise(function (r) { setTimeout(r, 800); })]).then(function () { location.href = to; });
  }

  /* ------------------------------------------------------------ the manifest link (if the page has none) */
  function addManifest() {
    if (!web || doc.querySelector('link[rel="manifest"]')) return;
    var l = doc.createElement('link');
    l.rel = 'manifest';
    l.href = new Address('manifest.webmanifest', APP).href;
    (doc.head || root).appendChild(l);
  }

  /* ------------------------------------------------------------ boot */
  window.HSIM_PWA = {
    signOut: signOut, clearCaches: clearCaches, showUpdateToast: showUpdateToast,
    isStandalone: isStandalone, platform: platform, web: web
  };
  if (window.HSIM) window.HSIM.pwa = window.HSIM_PWA;
  syncStandalone();
  if (!web) return;                                   // file:// : nothing else

  addManifest();
  try { window.matchMedia('(display-mode: standalone)').addEventListener('change', syncStandalone); } catch (e) { /* old browser */ }

  /* Sign out: [data-signout] (its href or value is where to go), or a login.html link that says Sign out / Log out. */
  doc.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-signout], a[href]');
    if (!el) return;
    var isSo = el.hasAttribute('data-signout') ||
      (/(^|\/)login\.html(\?|#|$)/.test(el.getAttribute('href') || '') && /\b(sign|log)\s?out\b/i.test(el.textContent || ''));
    if (!isSo) return;
    var href = el.getAttribute('data-signout') || el.getAttribute('href') || '';
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) { clearCaches(); return; }   // new tab: clear, let it open
    e.preventDefault();
    signOut(href);
  }, true);
  doc.addEventListener('hsim:signout', function (e) { signOut(e.detail && e.detail.href); });

  /* the worker */
  if ('serviceWorker' in navigator) {
    var onWaiting = function (w) { waiting = w; showUpdateToast(); };
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!wantReload) return;
      wantReload = false;
      location.reload();
    });
    /* the worker's notificationclick asks an open window that it cannot steer to go to the notification's link */
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type !== 'hsim-open' || !d.link) return;
      try { if (new Address(d.link, location.href).origin === location.origin) location.href = d.link; } catch (x) { noop(); }
    });
    var register = function () {
      navigator.serviceWorker.register(new Address('sw.js', APP).href, { scope: APP, updateViaCache: 'none' }).then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) onWaiting(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed' && navigator.serviceWorker.controller) onWaiting(w);
          });
        });
        var lastCheck = Date.now();
        doc.addEventListener('visibilitychange', function () {
          if (doc.visibilityState !== 'visible' || Date.now() - lastCheck < 15 * 60 * 1000) return;
          lastCheck = Date.now();
          reg.update().catch(noop);
          checkBuild();
        });
      }).catch(noop);                                 // no worker = no PWA; never an error in front of staff
    };
    if (doc.readyState === 'complete') register(); else window.addEventListener('load', register);
  }

  /* A deploy that does not change sw.js (the usual case on live: hashed asset names) is caught by the
     page's build id, <meta name="hsim-build" content="...">, which Vite writes into index.html. */
  function checkBuild() {
    var meta = doc.querySelector('meta[name="hsim-build"]');
    if (!meta) return;
    fetch(location.href, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
      var m = /<meta\s+name="hsim-build"\s+content="([^"]*)"/i.exec(html);
      if (m && m[1] !== meta.getAttribute('content')) showUpdateToast();
    }).catch(noop);
  }
})();
