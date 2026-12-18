/* HSIM CRM new design: CORE script (CORE agent owns this file). 11 Dec 2026. Plain JS, no build.
   Adds to window.HSIM: icon(), hydrate(), esc/qs/qsa/on/emit/ready/store, isPhone/isTablet/isLaptop + 'hsim:bp',
   toast(msg,{undo,type,action,duration}), tip (tooltips for [data-tip]), tabs(el), press(el), busy(btn), fmt.*,
   fadeEdges(el) / showCurrent(strip) (edge fade for sideways .strip-fade strips).
   Never depends on shell.js or parts.js. See SYSTEM-core.md. */
(function () {
  'use strict';
  var H = (window.HSIM = window.HSIM || {});
  if (H.__core) return; H.__core = true;
  var doc = document;

  /* ------------------------------------------------------------------ small helpers */
  H.qs = function (s, r) { return (r || doc).querySelector(s); };
  H.qsa = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  H.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  H.emit = function (el, name, detail) { var e = new CustomEvent(name, { bubbles: true, detail: detail || {} }); (el || doc).dispatchEvent(e); return e; };
  /* delegated listener: HSIM.on('click', '[data-x]', fn(e, matchedEl)) */
  H.on = function (type, sel, fn, rootEl) {
    (rootEl || doc).addEventListener(type, function (e) { var t = e.target && e.target.closest ? e.target.closest(sel) : null; if (t) fn(e, t); });
  };
  H.ready = function (fn) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', fn); else fn(); };
  H.store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage off */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* storage off */ } }
  };
  H.params = new URLSearchParams(location.search);

  /* ------------------------------------------------------------------ breakpoints: phone < 768, tablet 768-1023, laptop >= 1024 */
  var mqPhone = window.matchMedia('(max-width: 767.98px)');
  var mqLaptop = window.matchMedia('(min-width: 1024px)');
  H.isPhone = function () { return mqPhone.matches; };
  H.isLaptop = function () { return mqLaptop.matches; };
  H.isTablet = function () { return !mqPhone.matches && !mqLaptop.matches; };
  H.bp = function () { return H.isPhone() ? 'phone' : H.isLaptop() ? 'laptop' : 'tablet'; };
  function bpChange() { doc.documentElement.setAttribute('data-bp', H.bp()); H.emit(doc, 'hsim:bp', { bp: H.bp() }); }
  [mqPhone, mqLaptop].forEach(function (m) { if (m.addEventListener) m.addEventListener('change', bpChange); else m.addListener(bpChange); });
  doc.documentElement.setAttribute('data-bp', H.bp());

  /* ------------------------------------------------------------------ icons (24px line icons, stroke = currentColor) */
  var I = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    followups: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/><path d="m8.5 15 2.5 2.5 4.5-4.5"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"/>',
    phone: '<path d="M5 3.5h3.2l1.6 4.2-2.1 1.4a11.5 11.5 0 0 0 7.2 7.2l1.4-2.1 4.2 1.6V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z"/>',
    'phone-out': '<path d="M5 3.5h3.2l1.6 4.2-2.1 1.4a11.5 11.5 0 0 0 7.2 7.2l1.4-2.1 4.2 1.6V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z"/><path d="M15 3h6v6M21 3l-6 6"/>',
    'phone-off': '<path d="M5 3.5h3.2l1.6 4.2-2.1 1.4a11.5 11.5 0 0 0 7.2 7.2l1.4-2.1 4.2 1.6V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z"/><path d="m15 3 6 6M21 3l-6 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'user-plus': '<circle cx="10" cy="8" r="4"/><path d="M2.5 21a7.5 7.5 0 0 1 12.5-5.6M19 14v6M16 17h6"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2.5h-15Z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    'chevron-right': '<path d="m9 5 7 7-7 7"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m6 15 6-6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16 9.7"/>',
    'x-circle': '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    snooze: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.2 1.6M4 4.5l2.5-2M20 4.5l-2.5-2"/>',
    whatsapp: '<path d="M4 20.5l1.4-4.1A8.6 8.6 0 1 1 8.6 19.4Z"/><path d="M9 8.3c0 3.3 3.3 6.6 6.6 6.6l.9-1.6-2-.9-.9.8a4.6 4.6 0 0 1-2.4-2.4l.8-.9-.9-2Z"/>',
    message: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-5 4Z"/>',
    note: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    filter: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    sort: '<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 3.5v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5M20 20.5v-4h-4"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/>',
    'plus-square': '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z"/>',
    dots: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    'dots-v': '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    chart: '<path d="M3 21h18M6 17v-6M11 17V6M16 17v-4M21 17V8"/>',
    pie: '<path d="M12 3a9 9 0 1 0 9 9h-9Z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15Z"/>',
    funnel: '<path d="M3.5 5h17l-6.5 8v6l-4 2v-8Z"/>',
    rupee: '<path d="M7 4h11M7 9h11M7 4h3.5a4.5 4.5 0 0 1 0 9H7l8 8"/>',
    megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l9 5V4L7 9H4a1 1 0 0 0-1 1Z"/><path d="M19.5 9a4 4 0 0 1 0 6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    import: '<path d="M7 18a4.5 4.5 0 1 1 .9-8.9A6 6 0 0 1 19 10.5a3.8 3.8 0 0 1-1 7.5"/><path d="M12 12v9M8.5 15.5 12 12l3.5 3.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    kanban: '<rect x="3" y="3.5" width="5" height="17" rx="1.5"/><rect x="9.5" y="3.5" width="5" height="11" rx="1.5"/><rect x="16" y="3.5" width="5" height="7" rx="1.5"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    live: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    'map-pin': '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
    'wifi-off': '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.4M19 12.5a10 10 0 0 0-2.6-1.8M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5M12 20h.01"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M2 8.8a15 15 0 0 1 20 0M8.5 16.5a5 5 0 0 1 7 0M12 20h.01"/>',
    alert: '<path d="M10.3 4 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z"/>',
    external: '<path d="M7 17 17 7M8 7h9v9"/>',
    'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
    'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6A16.6 16.6 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    verified: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6Z"/><path d="m8.8 12 2.2 2.2 4.2-4.2"/>',
    cap: '<path d="M2.75 9.25 12 5l9.25 4.25L12 13.5z"/><path d="M6.5 11.1v4.4c1.4 1.4 3.3 2.1 5.5 2.1s4.1-.7 5.5-2.1v-4.4M21.25 9.25v4.75"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8.2"/><path d="M3 3.5v4.7h4.7M12 7v5l3 2"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    smartphone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    'monitor-play': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M10.5 7.8v4.4L14 10Z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    layers: '<path d="M12 3 2.5 8 12 13l9.5-5Z"/><path d="m2.5 12.5 9.5 5 9.5-5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5"/>',
    activity: '<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/><path d="M18 14.6V16l.9.8"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.9M12 17h.01"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'trend-up': '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    'trend-down': '<path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/>'
  };
  /* the names parts.js uses for the same glyphs, so either name works anywhere */
  I.plusSq = I['plus-square']; I.arrowR = I['arrow-right']; I.dotsV = I['dots-v']; I.wifiOff = I['wifi-off']; I.x = I.close; I.more = I['dots-v'];
  H.ICONS = I;
  /* HSIM.icon('phone') → '<svg class="ic">…</svg>'; extra classes as 2nd arg. Unknown names fall back to 'info'. */
  H.icon = function (name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (I[name] || I.info) + '</svg>';
  };
  /* fills every <i data-i="name"> inside rootEl (runs on load and after HSIM.hydrate(el) for new content) */
  H.hydrate = function (rootEl) {
    H.qsa('i[data-i]', rootEl).forEach(function (el) {
      if (el.firstElementChild && el.firstElementChild.nodeName.toLowerCase() === 'svg') return;
      el.innerHTML = H.icon(el.getAttribute('data-i'), el.getAttribute('data-i-class') || '');
      el.setAttribute('aria-hidden', 'true');
    });
    /* a .stretch link's tap target is its whole tile/card (its ::after covers the positioned parent), which the
       layout gate cannot see from the link's own box: mark it as the documented exception */
    H.qsa('.stretch', rootEl).forEach(function (el) { if (!el.hasAttribute('data-lc-ok')) el.setAttribute('data-lc-ok', 'stretch link: the whole tile or card is the tap target'); });
    /* a filter chip's remove (x) needs no mark: it is drawn 28 px and tapped through a 44 px ::before (core.css
       .chip__x), and layoutcheck and phonecheck count that ::before themselves. data-lc-ok would switch off every
       other check on it too (overlap, cut off, clipped), so it is not set here. */
    H.tabs.init(rootEl); H.press.init(rootEl);
    H.qsa('.strip-fade', rootEl).forEach(function (s) { H.fadeEdges(s); });
  };

  /* ------------------------------------------------------------------ formatting (fake data, India, 12-hour times) */
  var nf = new Intl.NumberFormat('en-IN');
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function toDate(d) { return d instanceof Date ? d : new Date(d); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  H.fmt = {
    /* 123456 → "1,23,456" */
    num: function (n) { return n == null || isNaN(n) ? '–' : nf.format(n); },
    /* 123456 → "₹1,23,456"; {short:true} → "₹1.2 L" / "₹3.4 Cr" */
    money: function (n, o) {
      if (n == null || isNaN(n)) return '–';
      if (o && o.short) { var a = Math.abs(n); if (a >= 1e7) return '₹' + (n / 1e7).toFixed(1).replace(/\.0$/, '') + ' Cr'; if (a >= 1e5) return '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + ' L'; if (a >= 1e3) return '₹' + (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k'; }
      return '₹' + nf.format(Math.round(n));
    },
    pct: function (n, digits) { return n == null || isNaN(n) ? '–' : (+n).toFixed(digits == null ? 0 : digits) + '%'; },
    /* Date → "4:30 PM" (always 12-hour) */
    time: function (d) { d = toDate(d); var h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM'); },
    /* Date → "11 Dec" (adds the year when not this year) */
    date: function (d) { d = toDate(d); var s = d.getDate() + ' ' + MON[d.getMonth()]; return d.getFullYear() === new Date().getFullYear() ? s : s + ' ' + d.getFullYear(); },
    /* Date → "Today, 4:30 PM" / "Yesterday, 9:05 AM" / "Tomorrow, 11:00 AM" / "Mon 15 Dec, 4:30 PM" */
    when: function (d) {
      d = toDate(d); var now = new Date(); var a = new Date(now.getFullYear(), now.getMonth(), now.getDate()); var b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      var diff = Math.round((b - a) / 864e5); var day = diff === 0 ? 'Today' : diff === -1 ? 'Yesterday' : diff === 1 ? 'Tomorrow' : DAY[d.getDay()] + ' ' + H.fmt.date(d);
      return day + ', ' + H.fmt.time(d);
    },
    /* Date → "just now" / "5 min ago" / "2 h ago" / "3 days ago" */
    ago: function (d) {
      var s = Math.round((Date.now() - toDate(d)) / 1000); if (s < 45) return 'just now';
      var m = Math.round(s / 60); if (m < 60) return m + ' min ago'; var h = Math.round(m / 60); if (h < 24) return h + ' h ago'; return plural(Math.round(h / 24), 'day') + ' ago';
    },
    /* ms or Date → time left: "2 h 10 min left" / "15 min left" / "overdue by 40 min" */
    left: function (x) {
      var ms = x instanceof Date ? x - Date.now() : x; var late = ms < 0; var m = Math.round(Math.abs(ms) / 60000); var h = Math.floor(m / 60), r = m % 60;
      var t = h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; return late ? 'overdue by ' + t : t + ' left';
    },
    /* "+919000012345" / "9000012345" → "+91 90000 12345" (shown in full, never masked) */
    phone: function (p) { var d = String(p || '').replace(/\D/g, ''); if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2); if (d.length !== 10) return String(p || ''); return '+91 ' + d.slice(0, 5) + ' ' + d.slice(5); },
    /* "Riya Sharma" → "RS" */
    initials: function (name) { return String(name || '').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(''); },
    plural: plural
  };

  /* ------------------------------------------------------------------ toast: one at a time, Undo, polite live region */
  var host = null, timer = null, current = null;
  function toastHost() {
    if (!host) { host = doc.createElement('div'); host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); doc.body.appendChild(host); }
    return host;
  }
  /* HSIM.toast('Saved') · HSIM.toast('Follow-up done', { undo: fn }) · { type: 'success'|'info'|'warn'|'error', action: {label, fn}, duration: ms (0 = stay) }
     Returns { dismiss }. Undo runs fn, then shows "Undone". */
  H.toast = function (msg, o) {
    o = o || {}; var type = o.type || 'success';
    var ICON = { success: 'check', info: 'info', warn: 'alert', error: 'alert' };
    var h = toastHost(); clearTimeout(timer); if (current) current.remove();
    var t = doc.createElement('div'); t.className = 'toast toast--' + type;
    t.innerHTML = '<span class="toast__ic">' + H.icon(ICON[type] || 'check') + '</span><span class="toast__msg">' + H.esc(msg) + '</span>' +
      (o.undo ? '<button class="toast__act" type="button" data-t="undo">Undo</button>' : '') +
      (o.action ? '<button class="toast__act" type="button" data-t="act">' + H.esc(o.action.label) + '</button>' : '') +
      '<button class="toast__x" type="button" data-t="x" aria-label="Close message">' + H.icon('close', 'ic--sm') + '</button>';
    h.appendChild(t); current = t; t._sticky = o.duration === 0; placeToasts();
    function dismiss() { if (!t.parentNode) return; t.classList.add('is-out'); setTimeout(function () { t.remove(); if (current === t) current = null; }, 180); }
    t.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var k = b.getAttribute('data-t');
      clearTimeout(timer); dismiss();
      if (k === 'undo') { try { o.undo(); } finally { H.toast('Undone', { type: 'info' }); } }
      if (k === 'act' && o.action.fn) o.action.fn();
    });
    t.addEventListener('mouseenter', function () { clearTimeout(timer); });
    t.addEventListener('mouseleave', function () { if (o.duration !== 0) timer = setTimeout(dismiss, 2500); });
    if (o.duration !== 0) timer = setTimeout(dismiss, o.duration || (o.undo || o.action ? 6000 : 3200));
    return { dismiss: dismiss, el: t };
  };

  /* Phone, with a sheet open: the tab bar is hidden under it, so a toast sits just above the sheet's footer (never on
     its buttons or fields' bottom edge). A short toast left over from the last action is closed when a sheet opens, so
     it never lands on the new sheet's content; a toast that stays (duration 0, e.g. "New version") moves instead. */
  function placeToasts() {
    var r = doc.documentElement;
    if (!H.isPhone() || !r.classList.contains('sheet-lock')) { r.style.removeProperty('--toast-sheet-bottom'); return; }
    var roots = H.qsa('.sheet-root.is-open'), top = roots[roots.length - 1], foot = top && top.querySelector('.sheet-panel > .sheet-foot');
    if (foot) r.style.setProperty('--toast-sheet-bottom', (foot.offsetHeight + 12) + 'px'); else r.style.removeProperty('--toast-sheet-bottom');
  }
  doc.addEventListener('hsim:sheet-open', function () {
    if (H.isPhone() && current && !current._sticky) { clearTimeout(timer); var c = current; current = null; c.remove(); }
    setTimeout(placeToasts, 30);
  });
  doc.addEventListener('hsim:sheet-close', function () { setTimeout(placeToasts, 30); });

  /* ------------------------------------------------------------------ tooltips for [data-tip] (hover, keyboard focus, tap on the (i)) */
  var box = null, owner = null, tipSeq = 0;
  function tipBox() { if (!box) { box = doc.createElement('div'); box.className = 'tipbox'; box.id = 'hsim-tip'; box.setAttribute('role', 'tooltip'); doc.body.appendChild(box); } return box; }
  function place(el) {
    var b = tipBox(); var r = el.getBoundingClientRect(); var vw = doc.documentElement.clientWidth, vh = window.innerHeight;
    b.style.left = '0px'; b.style.top = '0px'; var bw = b.offsetWidth, bh = b.offsetHeight; var gap = 8;
    var below = r.top - bh - gap < 8 || el.getAttribute('data-tip-pos') === 'below';
    var top = below ? r.bottom + gap : r.top - bh - gap; if (below && top + bh > vh - 8) top = Math.max(8, r.top - bh - gap);
    var left = r.left + r.width / 2 - bw / 2; left = Math.max(12, Math.min(left, vw - bw - 12));
    if (el.getAttribute('data-tip-pos') === 'right') { left = Math.min(r.right + gap, vw - bw - 12); top = r.top + r.height / 2 - bh / 2; below = false; }
    b.style.left = Math.round(left) + 'px'; b.style.top = Math.round(top) + 'px'; b.classList.toggle('is-below', below);
  }
  H.tip = {
    show: function (el) {
      var text = el.getAttribute('data-tip'); if (!text) return; var b = tipBox();
      if (owner && owner !== el) H.tip.hide();
      owner = el; b.textContent = text; place(el); b.classList.add('is-in');
      if (!el.hasAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', text);
      el.setAttribute('aria-describedby', 'hsim-tip');
      if (el.classList.contains('tip')) el.setAttribute('aria-expanded', 'true');
    },
    hide: function () {
      if (!owner) return; if (box) box.classList.remove('is-in');
      if (owner.getAttribute('aria-describedby') === 'hsim-tip') owner.removeAttribute('aria-describedby');
      if (owner.classList.contains('tip')) owner.setAttribute('aria-expanded', 'false');
      owner = null;
    },
    /* (i) button markup: HSIM.tip.button('Counts every logged call'). Drawn 22 px, tapped through a 44 px ::before
       (core.css .tip::before); layoutcheck and phonecheck count that ::before, so no data-lc-ok (it would hide the
       button from every other check as well) */
    button: function (text, label) { tipSeq++; return '<button class="tip" type="button" data-tip="' + H.esc(text) + '" aria-label="' + H.esc(label || 'More info') + '" aria-expanded="false">' + H.icon('info') + '</button>'; }
  };
  var touchTime = 0;
  doc.addEventListener('touchstart', function () { touchTime = Date.now(); }, { passive: true, capture: true });
  doc.addEventListener('mouseover', function (e) {
    if (Date.now() - touchTime < 800) return;
    var el = e.target.closest && e.target.closest('[data-tip]'); if (el && el !== owner) H.tip.show(el);
  });
  doc.addEventListener('mouseout', function (e) {
    if (!owner) return; var to = e.relatedTarget; if (to && owner.contains(to)) return;
    var from = e.target.closest && e.target.closest('[data-tip]'); if (from === owner && !owner.contains(doc.activeElement)) H.tip.hide();
  });
  doc.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-tip]'); if (el && el.matches(':focus-visible')) H.tip.show(el); else if (owner && !owner.contains(e.target)) H.tip.hide(); });
  doc.addEventListener('focusout', function (e) { if (owner && owner.contains(e.target)) H.tip.hide(); });
  /* tap on an (i) toggles it on touch screens; a tap anywhere else closes it */
  doc.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.tip[data-tip]');
    if (el) { e.preventDefault(); if (owner === el && Date.now() - touchTime < 800) H.tip.hide(); else H.tip.show(el); return; }
    if (owner && Date.now() - touchTime < 800) H.tip.hide();
  });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && owner) H.tip.hide(); });
  window.addEventListener('scroll', function () { if (owner) H.tip.hide(); }, true);
  window.addEventListener('resize', function () { if (owner) H.tip.hide(); });

  /* ------------------------------------------------------------------ tabs: HSIM.tabs(el) or <div class="tabs|seg" role="tablist" data-tabs="key">
     Each tab: <button role="tab" aria-controls="panelId">. Panels: <div role="tabpanel" id="panelId">.
     Arrow keys / Home / End move; the selected tab scrolls into view; ?tab=panelId or data-tabs="key" (remembered per page) restores.
     Fires 'hsim:tab' on the list: detail { tab, panel, id }. */
  function tabsOf(list) { return H.qsa('[role="tab"]', list).filter(function (t) { return t.closest('[role="tablist"]') === list; }); }
  function selectTab(list, tab, focus, quiet) {
    var tabs = tabsOf(list);
    tabs.forEach(function (t) {
      var on = t === tab; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      var p = t.getAttribute('aria-controls') && doc.getElementById(t.getAttribute('aria-controls'));
      if (p) { p.hidden = !on; if (on && !quiet) { p.classList.remove('tabpanel-in'); void p.offsetWidth; p.classList.add('tabpanel-in'); } }
    });
    if (focus) tab.focus();
    if (list.scrollWidth > list.clientWidth + 2) {
      var lr = list.getBoundingClientRect(), tr = tab.getBoundingClientRect();
      if (tr.left < lr.left + 8 || tr.right > lr.right - 8) list.scrollLeft += (tr.left - lr.left) - (lr.width - tr.width) / 2;
    }
    var key = list.getAttribute('data-tabs'); if (key && !quiet) H.store.set('hsim.tab.' + location.pathname + '.' + key, tab.getAttribute('aria-controls') || '');
    if (!quiet) H.emit(list, 'hsim:tab', { tab: tab, id: tab.getAttribute('aria-controls'), panel: doc.getElementById(tab.getAttribute('aria-controls') || '') });
  }
  H.tabs = function (list, opts) {
    if (!list || list.__hsimTabs) return list; list.__hsimTabs = true;
    list.setAttribute('role', 'tablist');
    H.qsa(':scope > button, :scope > a', list).forEach(function (t) { if (!t.hasAttribute('role')) t.setAttribute('role', 'tab'); if (t.tagName === 'BUTTON' && !t.hasAttribute('type')) t.type = 'button'; });
    var tabs = tabsOf(list); if (!tabs.length) return list;
    tabs.forEach(function (t) { var p = t.getAttribute('aria-controls') && doc.getElementById(t.getAttribute('aria-controls')); if (p) { p.setAttribute('role', 'tabpanel'); if (t.id) p.setAttribute('aria-labelledby', t.id); if (!p.hasAttribute('tabindex')) p.tabIndex = 0; } });
    var key = list.getAttribute('data-tabs'); var want = H.params.get('tab') || (key ? H.store.get('hsim.tab.' + location.pathname + '.' + key) : null) || (opts && opts.selected);
    var sel = (want && tabs.filter(function (t) { return t.getAttribute('aria-controls') === want; })[0]) || tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
    selectTab(list, sel, false, true);
    list.addEventListener('click', function (e) { var t = e.target.closest('[role="tab"]'); if (t && list.contains(t)) { if (t.tagName === 'A') e.preventDefault(); selectTab(list, t, false); } });
    list.addEventListener('keydown', function (e) {
      var ts = tabsOf(list); var i = ts.indexOf(doc.activeElement); if (i < 0) return; var n = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = ts[(i + 1) % ts.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = ts[(i - 1 + ts.length) % ts.length];
      else if (e.key === 'Home') n = ts[0]; else if (e.key === 'End') n = ts[ts.length - 1];
      if (n) { e.preventDefault(); selectTab(list, n, true); }
    });
    return list;
  };
  H.tabs.select = function (tab) { var list = tab && tab.closest('[role="tablist"]'); if (list) selectTab(list, tab, false); };
  H.tabs.init = function (rootEl) { H.qsa('[data-tabs]', rootEl).forEach(function (l) { H.tabs(l); }); };

  /* ------------------------------------------------------------------ press groups: chips / pills / seg buttons that toggle aria-pressed
     <div class="chips" data-press="one">…</div> (single choice) or data-press="many" (multi). Fires 'hsim:press' { el, value, values }. */
  H.press = function (group) {
    if (!group || group.__hsimPress) return group; group.__hsimPress = true;
    var many = group.getAttribute('data-press') === 'many';
    H.qsa('button', group).forEach(function (b) { if (!b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', 'false'); if (!b.hasAttribute('type')) b.type = 'button'; });
    group.addEventListener('click', function (e) {
      var b = e.target.closest('button[aria-pressed]'); if (!b || !group.contains(b) || b.disabled) return;
      if (many) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      else H.qsa('button[aria-pressed]', group).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var values = H.qsa('button[aria-pressed="true"]', group).map(function (x) { return x.getAttribute('data-value') || x.textContent.trim(); });
      H.emit(group, 'hsim:press', { el: b, value: b.getAttribute('data-value') || b.textContent.trim(), values: values });
    });
    return group;
  };
  H.press.init = function (rootEl) { H.qsa('[data-press]', rootEl).forEach(function (g) { H.press(g); }); };

  /* ------------------------------------------------------------------ edge fade for sideways strips: <nav class="tabs strip-fade">
     A .strip-fade gets .is-more while some of it waits past its end edge and .is-less while some is scrolled past its
     start, so a tab or chip cut by the edge reads as "scroll for more" (the 40 px masks are in core.css). Kept in step on
     its own scroll, on window resize (debounced), once the web font has loaded and by hydrate; a page that re-renders a
     strip's content calls HSIM.fadeEdges(el), or HSIM.fadeEdges() for every strip.
     HSIM.showCurrent(strip [, selector]) puts the strip's current item ([aria-current], [aria-selected="true"],
     [aria-pressed="true"]) in view at once (a jump, not a smooth scroll): 44 px in from the start, clear of the fade; if its
     end would sit under the end fade the strip scrolls further, and the last item scrolls it to its end. After the web
     font widens the items it lines the strip up again, unless the reader has moved it. */
  H.fadeEdges = function (el) {
    if (!el) { H.qsa('.strip-fade').forEach(function (s) { H.fadeEdges(s); }); return; }
    var more = el.scrollWidth > el.clientWidth + 1, left = el.scrollLeft;
    el.classList.toggle('is-more', more && left + el.clientWidth < el.scrollWidth - 2);
    el.classList.toggle('is-less', more && left > 2);
  };
  var CURRENT = '[aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-pressed="true"]';
  H.showCurrent = function (strip, sel) {
    if (!strip) return;
    var t = strip.querySelector(sel || CURRENT), cw = strip.clientWidth, max = strip.scrollWidth - cw;
    if (t && max > 1) {
      var sr = strip.getBoundingClientRect(), r = t.getBoundingClientRect();
      var tl = r.left - sr.left - strip.clientLeft + strip.scrollLeft, tr = tl + r.width, x = tl - 44;
      if (tr + 44 - cw > x) x = Math.min(tr + 44 - cw, tl);
      if (t === strip.firstElementChild) x = 0; else if (t === strip.lastElementChild) x = max;
      strip.scrollTo({ left: Math.max(0, Math.min(max, x)), behavior: 'instant' });
    }
    strip._hsimAuto = strip.scrollLeft;
    H.fadeEdges(strip);
  };
  doc.addEventListener('scroll', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('strip-fade')) H.fadeEdges(t); }, { capture: true, passive: true });
  var fadeT = null;
  window.addEventListener('resize', function () { clearTimeout(fadeT); fadeT = setTimeout(function () { H.fadeEdges(); }, 120); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () {
    H.qsa('.strip-fade').forEach(function (s) { if (s._hsimAuto != null && Math.abs(s.scrollLeft - s._hsimAuto) < 2) H.showCurrent(s); else H.fadeEdges(s); });
  });

  /* ------------------------------------------------------------------ busy button: HSIM.busy(btn, ms, done) shows the spinner, keeps width */
  H.busy = function (btn, ms, done) {
    if (!btn) return; btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true');
    setTimeout(function () { btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy'); if (done) done(); }, ms == null ? 700 : ms);
  };

  H.ready(function () { H.hydrate(doc); });
})();
