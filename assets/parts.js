/* HSIM CRM new design: PARTS (PARTS agent owns this file). 11 Dec 2026.
   Loaded third by app.js (core.js, shell.js, parts.js). Adds to window.HSIM:
     HSIM.sheet({title, sub, body, footer, bar, size, id, onClose, from})  bottom sheet on phone, centred dialog on laptop
       bar (HTML or a node): a fixed strip (tabs, a toolbar) between the head and the scrolling body → api.bar; it gets
       .is-stuck while the body is scrolled. The body gets .sheet-body--more while more content waits below (scroll cue).
     HSIM.panel({...same})                                            right side panel on laptop, tall sheet on phone
     HSIM.actionSheet({title, actions:[{label, sub, icon, tone, href, fn}], anchor})  (laptop: a popover at its trigger)
     HSIM.confirm({title, text, ok, cancel, danger}) -> Promise<boolean>
     HSIM.closeSheet() closes the top sheet/panel
     HSIM.swipe(listEl, {onAction}) phone swipe rows (right = Done, left = Call / Snooze) + ⋯ button fallback
     HSIM.removeRow(rowEl, msg, {undo})
     HSIM.pullToRefresh(el, fn)  fn(done) or fn() returning a Promise
     HSIM.state(name?)  reads ?state=loading|empty|error|offline (or sets it) and shows the shared state blocks
     HSIM.cardList(tableEl)  table -> card list on phone (same table on laptop)
     HSIM.loadMore(listEl, {size})  paged list with a "Load more" button
     HSIM.actionbar(el)  sticky bottom action bar on phone (auto for every .row-actionbar)
     HSIM.install.open() / HSIM.install.pill()  install the app (beforeinstallprompt or the iPhone/Android how-to sheet)
   Declarative hooks (no JS needed in pages): [data-sheet="tplId"], [data-panel="tplId"], [data-sheet-close],
   ul[data-swipe], table[data-cards], [data-loadmore="10"], [data-ptr], [data-install], .row-actionbar. See SYSTEM-parts.md. */
(function () {
  'use strict';
  var H = window.HSIM = window.HSIM || {};
  var doc = document, root = doc.documentElement;
  var qs = function (s, r) { return (r || doc).querySelector(s); };
  var qsa = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var phoneMQ = window.matchMedia ? matchMedia('(max-width: 767.98px)') : { matches: false };
  var isPhone = function () { return typeof H.isPhone === 'function' ? !!H.isPhone() : phoneMQ.matches; };
  var emit = function (el, name, detail) { var e; try { e = new CustomEvent(name, { bubbles: true, cancelable: true, detail: detail }); } catch (x) { e = doc.createEvent('CustomEvent'); e.initCustomEvent(name, true, true, detail); } return el.dispatchEvent(e); };
  var params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } })();

  /* ---------------------------------------------------------------- icons (private) */
  var I = {
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    phone: '<path d="M5 4h3.5l1.8 4.4-2.2 1.4a11 11 0 0 0 6.1 6.1l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4Z"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    more: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 3.5v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5M20 20.5v-4h-4"/>',
    wifiOff: '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.4M19 12.5a10 10 0 0 0-2.6-1.8M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5M12 20h.01"/>',
    alert: '<path d="M10.3 4 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4M12 17h.01"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/>',
    plusSq: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
    dotsV: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  /* a name parts does not draw itself (e.g. 'whatsapp', 'pulse', 'map-pin') comes from core.js's set, so pages can use
     either set's names; only a name neither has falls back to (i) */
  var ic = function (name, cls) { var g = I[name] || (H.ICONS && H.ICONS[name]) || I.info; return '<svg class="' + (cls || 'sheet-ic') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + g + '</svg>'; };
  H.partsIcon = ic;

  /* time in 12-hour style, e.g. 4:57 PM */
  var t12 = function (d) { d = d || new Date(); var h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM'); };

  /* toast: use core's HSIM.toast when present; tiny fallback otherwise */
  function toast(msg, o) {
    if (typeof H.toast === 'function' && !H.toast._partsFallback) return H.toast(msg, o);
    var t = doc.createElement('div');
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:calc(var(--bar-h,64px) + 24px);transform:translateX(-50%);z-index:80;background:#111827;color:#fff;padding:12px 16px;border-radius:14px;font:500 14px/1.3 var(--font-text);display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(17,24,39,.2)';
    t.textContent = msg;
    if (o && o.undo) { var b = doc.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.style.cssText = 'border:0;background:none;color:#9CC3FF;font:600 14px var(--font-text);min-height:32px;cursor:pointer'; b.onclick = function () { o.undo(); t.remove(); }; t.appendChild(b); }
    doc.body.appendChild(t); setTimeout(function () { t.remove(); }, 4500);
  }

  /* ================================================================ SHEETS / DIALOGS / PANELS */
  var stack = [];
  /* only the sheet on top is live glass; the ones under it turn solid (parts.css .is-under) */
  function markTop() { stack.forEach(function (s, i) { s.el.classList.toggle('is-under', i < stack.length - 1); }); }
  var ignorePop = 0;
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var uid = 0;

  function toNode(x) {
    if (x == null || x === '') return null;
    if (typeof x === 'string') { var d = doc.createElement('div'); d.innerHTML = x; var f = doc.createDocumentFragment(); while (d.firstChild) f.appendChild(d.firstChild); return f; }
    return x;
  }

  function build(o, kind) {
    var id = o.id || ('hsim-sheet-' + (++uid));
    var old = doc.getElementById(id); if (old) old.remove();
    var el = doc.createElement('div');
    el.id = id;
    el.className = 'sheet-root' + (kind === 'panel' ? ' panel-root' : '') + (o.size ? ' sheet-root--' + o.size : '') + (o.wide ? ' panel-root--wide' : '');
    el.hidden = true;
    var tid = id + '-t';
    el.innerHTML = '<div class="sheet-scrim" data-sheet-close></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="' + tid + '" tabindex="-1">' +
      '<div class="sheet-grab" aria-hidden="true"></div>' +
      '<div class="sheet-head"><div class="sheet-titles"><h2 class="sheet-title" id="' + tid + '">' + esc(o.title || '') + '</h2>' +
      (o.sub ? '<p class="sheet-sub">' + esc(o.sub) + '</p>' : '') + '</div>' +
      '<button class="sheet-x" type="button" data-sheet-close aria-label="Close">' + ic('x') + '</button></div>' +
      '<div class="sheet-body"></div></div>';
    var body = qs('.sheet-body', el); var bn = toNode(o.body); if (bn) body.appendChild(bn);
    var barN = toNode(o.bar);
    if (barN) { var bar = doc.createElement('div'); bar.className = 'sheet-bar'; bar.appendChild(barN); body.parentNode.insertBefore(bar, body); }
    var fn = toNode(o.footer);
    if (fn) { var foot = doc.createElement('div'); foot.className = 'sheet-foot'; foot.appendChild(fn); qs('.sheet-panel', el).appendChild(foot); }
    doc.body.appendChild(el);
    return el;
  }

  function fromTemplate(o) {
    var tpl = typeof o.from === 'string' ? doc.getElementById(o.from.replace(/^#/, '')) : o.from;
    if (!tpl) return o;
    var src = tpl.content ? tpl.content.cloneNode(true) : tpl.cloneNode(true);
    var holder = doc.createElement('div'); holder.appendChild(src);
    var foot = qs('[data-sheet-foot]', holder); if (foot) foot.parentNode.removeChild(foot);
    var out = {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
    out.title = o.title || tpl.getAttribute('data-title') || '';
    out.sub = o.sub || tpl.getAttribute('data-sub') || '';
    out.size = o.size || tpl.getAttribute('data-size') || '';
    out.body = holder.innerHTML ? holder : null;
    if (foot) { var f = doc.createDocumentFragment(); while (foot.firstChild) f.appendChild(foot.firstChild); out.footer = f; }
    if (holder.innerHTML) { var b = doc.createDocumentFragment(); while (holder.firstChild) b.appendChild(holder.firstChild); out.body = b; }
    return out;
  }

  function open(o, kind) {
    o = o || {};
    if (o.from) o = fromTemplate(o);
    var el = build(o, kind);
    var panel = qs('.sheet-panel', el);
    var api = {
      el: el, body: qs('.sheet-body', el), panel: panel, bar: qs('.sheet-bar', el),
      close: function (why) { closeEntry(entry, why); },
      setBusy: function (btn, on) { btn.classList.toggle('is-busy', on !== false); btn.setAttribute('aria-busy', on !== false ? 'true' : 'false'); },
      /* re-checks the scroll cue and the bar's hairline (pages call it after changing the body by script) */
      refresh: function () { cue(entry); }
    };
    var entry = { el: el, api: api, o: o, ret: doc.activeElement, pushed: false };
    stack.push(entry); markTop();
    root.classList.add('sheet-lock');
    el.hidden = false;
    // force layout so the transition runs
    void panel.offsetWidth;
    el.classList.add('is-open');
    /* phone: one history step per open sheet, so the phone's Back closes it. When a sheet was closed in this same tick
       its history.back() is still on its way; this push waits for that step to land (popstate), or the late back would
       undo this push and a later close would step off the page. */
    if (isPhone()) { if (ignorePop) waitPush.push(entry); else pushFor(entry); }
    setTimeout(function () {
      var f = qs('[autofocus]', el) || (isPhone() ? null : qs('.sheet-body ' + FOCUSABLE, el));
      try { (f || panel).focus({ preventScroll: true }); } catch (e) { (f || panel).focus(); }
    }, 40);
    if (isPhone()) dragToClose(entry);
    watchCue(entry);
    emit(el, 'hsim:sheet-open', { api: api });
    return api;
  }

  var waitPush = [];
  function pushFor(en) { try { history.pushState({ hsimSheet: stack.length }, ''); en.pushed = true; } catch (e) { /* ignore */ } }

  /* scroll cue: .sheet-body--more while content waits below the fold of the body; the bar's hairline once the body
     scrolls (.is-stuck). Re-checked on scroll, on resize, and when the body's content changes size (details opened,
     rows added). */
  function cue(entry) {
    var b = entry.api.body; if (!b || !b.isConnected) return;
    b.classList.toggle('sheet-body--more', b.scrollTop + b.clientHeight < b.scrollHeight - 2);
    if (entry.api.bar) entry.api.bar.classList.toggle('is-stuck', b.scrollTop > 0);
  }
  function watchCue(entry) {
    var b = entry.api.body; if (!b) return;
    var tm = 0, tick = function () { tm = 0; cue(entry); };
    var run = function () { if (!tm) tm = setTimeout(tick, 30); };   /* a timer, not a frame: frames never fire in a background tab */
    b.addEventListener('scroll', run, { passive: true });
    window.addEventListener('resize', run);
    var ro = null, mo = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(run); ro.observe(b);
      var kids = function () { Array.prototype.forEach.call(b.children, function (c) { ro.observe(c); }); };
      kids();
      if (window.MutationObserver) { mo = new MutationObserver(function () { kids(); run(); }); mo.observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class'] }); }
    }
    entry.unwatch = function () { b.removeEventListener('scroll', run); window.removeEventListener('resize', run); if (ro) ro.disconnect(); if (mo) mo.disconnect(); };
    run(); setTimeout(run, 280);   /* after the open transition */
  }

  function closeEntry(entry, why) {
    var i = stack.indexOf(entry); if (i < 0) return;
    stack.splice(i, 1); markTop();
    var el = entry.el;
    el.classList.remove('is-open');
    if (asking && el.contains(asking.el)) asking = null;   /* a question inside a sheet goes with the sheet */
    if (!stack.length) root.classList.remove('sheet-lock');
    var w = waitPush.indexOf(entry); if (w >= 0) waitPush.splice(w, 1);
    if (entry.unwatch) entry.unwatch();
    if (entry.pushed && why !== 'pop') { ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    var r = entry.ret; if (r && r.focus && doc.contains(r)) { try { r.focus({ preventScroll: true }); } catch (e) { r.focus(); } }
    if (entry.o.onClose) try { entry.o.onClose(why || 'close'); } catch (e) { setTimeout(function () { throw e; }); }
    emit(doc, 'hsim:sheet-close', { id: el.id, why: why || 'close' });
  }

  window.addEventListener('popstate', function () {
    if (ignorePop) {
      ignorePop--;
      /* the step back for a closed sheet has landed: a sheet opened meanwhile gets its own step now */
      if (!ignorePop) waitPush.splice(0).forEach(function (en) { if (stack.indexOf(en) >= 0) pushFor(en); });
      return;
    }
    var top = stack[stack.length - 1];
    if (top && top.pushed) closeEntry(top, 'pop');
  });

  doc.addEventListener('keydown', function (e) {
    var top = stack[stack.length - 1]; if (!top) return;
    if (e.key === 'Escape') { e.preventDefault(); closeEntry(top, 'esc'); return; }
    if (e.key !== 'Tab') return;
    var items = qsa(FOCUSABLE, top.el).filter(function (n) { return n.offsetParent !== null || n === doc.activeElement; });
    if (!items.length) { e.preventDefault(); qs('.sheet-panel', top.el).focus(); return; }
    var first = items[0], last = items[items.length - 1];
    if (!top.el.contains(doc.activeElement)) { e.preventDefault(); first.focus(); return; }
    if (e.shiftKey && (doc.activeElement === first || doc.activeElement === qs('.sheet-panel', top.el))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  doc.addEventListener('click', function (e) {
    var c = e.target.closest('[data-sheet-close]');
    if (c) { var r = c.closest('.sheet-root'); var en = stack.filter(function (s) { return s.el === r; })[0]; if (en) { e.preventDefault(); closeEntry(en, c.classList.contains('sheet-scrim') ? 'scrim' : 'close'); } return; }
    var opener = e.target.closest('[data-sheet],[data-panel]');
    if (opener) {
      e.preventDefault();
      var isPanel = opener.hasAttribute('data-panel');
      var tpl = opener.getAttribute(isPanel ? 'data-panel' : 'data-sheet');
      var api = (isPanel ? H.panel : H.sheet)({ from: tpl, opener: opener });
      emit(opener, 'hsim:sheet-ready', { api: api, opener: opener });
    }
  });

  function dragToClose(entry) {
    var el = entry.el, panel = qs('.sheet-panel', el), st = null;
    var handles = [qs('.sheet-grab', el), qs('.sheet-head', el)];
    handles.forEach(function (h) {
      h.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button')) return;
        st = { y0: e.clientY, dy: 0, id: e.pointerId };
        try { h.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
        el.classList.add('is-dragging');
      });
      h.addEventListener('pointermove', function (e) {
        if (!st || e.pointerId !== st.id) return;
        st.dy = Math.max(0, e.clientY - st.y0);
        panel.style.transform = 'translateY(' + st.dy + 'px)';
      });
      var end = function (e) {
        if (!st || e.pointerId !== st.id) return;
        var dy = st.dy; st = null; el.classList.remove('is-dragging'); panel.style.transform = '';
        if (dy > Math.min(140, panel.offsetHeight * 0.3)) closeEntry(entry, 'drag');
      };
      h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    });
  }

  H.sheet = function (o) { return open(o, 'sheet'); };
  H.panel = function (o) { return open(o, 'panel'); };
  H.closeSheet = function () { var top = stack[stack.length - 1]; if (top) closeEntry(top, 'close'); };
  H.sheetsOpen = function () { return stack.length; };

  /* HSIM.actionSheet({ title, sub, actions: [{ label, sub, icon, tone, href, fn, disabled }], anchor, onClose })
     anchor (an element): on laptop/tablet the actions open as a glass popover under that button (closes on outside
     click and Esc), not a centred dialog; the phone always gets the bottom sheet.
     No anchor given (the key left out): on laptop/tablet the popover opens at the button or link that was just
     clicked (like every other menu there), when that trigger is still on screen and not inside a dialog. anchor: null
     keeps the centred dialog. */
  var ICON_CORE = { arrowR: 'arrow-right', plusSq: 'plus-square', dotsV: 'dots-v', wifiOff: 'wifi-off', x: 'close', more: 'dots-v' };
  var lastTrig = null;
  doc.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('button, a[href], [role=button], [role=menuitem], [role=tab], summary') : null;
    if (!t) { lastTrig = null; return; }
    /* an item of a popover menu (removed as it runs): its menu's own button is the place to open the next one */
    var pop = t.closest('.b-menu--pop'); if (pop) t = pop._opener || null;
    lastTrig = t ? { el: t, at: Date.now() } : null;
  }, true);
  function autoAnchor() {
    var l = lastTrig; if (!l || Date.now() - l.at > 800) return null;
    var el = l.el; if (!el || !el.isConnected || !el.getClientRects().length) return null;
    if (el.closest('.sheet-root, .b-pal, [inert], [hidden]')) return null;   /* a popover sits under dialogs and the search */
    var r = el.getBoundingClientRect(); if (r.bottom <= 0 || r.top >= window.innerHeight) return null;
    return el;
  }
  /* A question inside the card it is about, instead of a popup (owner, 18 Dec: "popup ki jagah card ke andar hi").
     Takes the options of H.sheet (title, body, footer, onClose) and gives the same api (el, close), so a page only swaps
     the call. While it is open the host's own content steps aside (.is-asking), and so do the elements in o.hide.
     One at a time: H.leaveAsk() closes the open one with 'leave' (its onClose then does what closing the popup did).
     No host on screen: it falls back to the sheet, so a question is never lost. */
  var asking = null;
  H.askOpen = function () { return !!asking; };
  H.leaveAsk = function () { if (asking) asking.close('leave'); };
  H.inlineAsk = function (host, o) {
    H.leaveAsk();                                           /* may redraw the list, so a host given as a function is looked up after it */
    if (typeof host === 'function') host = host();
    if (!host || !host.isConnected || !host.getClientRects().length) return H.sheet(o);
    var el = doc.createElement('section'), tid = 'hsim-ask-' + (++uid), ret = doc.activeElement, hide = (o.hide || []).filter(Boolean);
    el.className = 'inask'; el.tabIndex = -1; el.setAttribute('role', 'group'); el.setAttribute('aria-labelledby', tid);
    el.innerHTML = '<div class="inask__head"><h3 class="inask__t" id="' + tid + '">' + esc(o.title || '') + '</h3><button class="inask__x" type="button" data-sheet-close aria-label="Close">' + ic('x') + '</button></div><div class="inask__b"></div>';
    var b = toNode(o.body); if (b) qs('.inask__b', el).appendChild(b);
    var f = toNode(o.footer); if (f) { var ft = doc.createElement('div'); ft.className = 'inask__f'; ft.appendChild(f); el.appendChild(ft); }
    var api = { el: el, body: qs('.inask__b', el), host: host, close: function (why) {
      if (asking !== api) return;
      asking = null; el.remove(); host.classList.remove('is-asking'); hide.forEach(function (h) { h.classList.remove('is-asked-away'); });
      if (ret && ret.isConnected && ret.getClientRects().length) ret.focus({ preventScroll: true });
      if (o.onClose) o.onClose(why || 'close');
    } };
    /* the page's own delegated clicks, the sheet's data-sheet-close and the row swipe must not see what happens in here.
       The page adds its listeners to api.el after this call, and same-element listeners still run. */
    ['click', 'pointerdown', 'touchstart', 'mousedown'].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation(); if (t === 'click' && e.target.closest('[data-sheet-close]')) api.close('close'); }, { passive: true });
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); api.close('close'); } });
    host.appendChild(el); host.classList.add('is-asking'); hide.forEach(function (h) { h.classList.add('is-asked-away'); });
    asking = api; if (H.hydrate) H.hydrate(el);
    var first = isPhone() ? el : qs('[autofocus]', el) || qs('.inask__b ' + FOCUSABLE, el) || qs('.inask__f ' + FOCUSABLE, el) || el;
    first.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' });
    return api;
  };
  /* the small colour mark on a call status or an outcome, the same on every form */
  var CALL_DOT = { 'Connected': 'good', 'Not Picked': 'warn', 'Busy': 'warn', 'Switched Off': 'warn', 'Wrong Number': 'bad', 'Interested - Callback': 'good', 'Rescheduled': 'info', 'Still Deciding': 'warn', 'Not Interested': 'bad', 'Unreachable': 'bad' };
  H.callDot = function (v) { return CALL_DOT[v] ? '<span class="dot dot--' + CALL_DOT[v] + '" aria-hidden="true"></span>' : ''; };
  /* the ten stages as glass buttons for every "Move stage" popup: HSIM.stageButtons({ now: 'Contacted' }) marks the passed
     ones and the one the lead is on; { off: { Lost: 'why' } } greys one out. Press = [data-pick]. Looks: core.css .stagebtn.
     For a lead past Follow-up that button says "Date only" (HSIM_DATA.dateOnly): it sets the next call, the stage stays. */
  H.NO_FOLLOWUP = 'A lead in a running demo takes no follow-up. Set one when the demo ends.';
  H.stageButtons = function (o) {
    o = o || {}; var D = window.HSIM_DATA, e = H.esc, st = D.lookups.stages, cur = o.now ? D.stageIndex(o.now) : -1, closed = !!o.now && D.isClosedStage(o.now);
    return '<div class="stagebtns" role="group" aria-label="Move to stage">' + st.map(function (s, i) {
      var now = s.name === o.now, done = !now && !s.terminal && (closed ? o.now === 'Admission' : i < cur), date = !!o.now && D.dateOnly(o.now, s.name), off = (o.off && o.off[s.name]) || (date && o.now === 'Demo Initiated' ? H.NO_FOLLOWUP : '');
      return '<button type="button" class="stagebtn' + (s.name === 'Admission' ? ' stagebtn--good' : s.name === 'Lost' ? ' stagebtn--bad' : '') + (now ? ' is-now' : done ? ' is-done' : '') + '" data-pick="' + e(s.name) + '"' +
        (now ? ' aria-current="true"' : '') + (o.choose ? ' aria-pressed="false"' : '') + (off ? ' aria-disabled="true" data-tip="' + e(off) + '"' : '') + '>' +
        (done ? '<span class="stagebtn__ic">' + H.icon('check') + '</span>' : '') + '<span>' + e(s.name).replace(/-/g, '\u2011') + '</span>' + (now ? '<span class="stagebtn__now">Now</span>' : date && !off ? '<span class="stagebtn__now stagebtn__now--date">Date only</span>' : '') + '</button>';
    }).join('') + '</div>';
  };
  H.actionSheet = function (o) {
    o = o || {};
    var anchor = o.anchor;
    if (anchor === undefined && !isPhone()) anchor = autoAnchor();
    if (anchor && !isPhone() && H.shell && typeof H.shell.menu === 'function') {
      var items = (o.actions || []).filter(Boolean).map(function (a) {
        /* the same glyph as the sheet would show (this file's icon set first, then core's), sized by the menu */
        return { label: a.label, sub: a.sub, icon: ICON_CORE[a.icon] || a.icon || 'arrow-right', svg: a.svg || ic(a.icon || 'arrowR', 'ic'), tone: a.tone === 'bad' ? 'bad' : '', disabled: !!a.disabled,
          fn: function () { if (a.fn) a.fn(); else if (a.href) location.href = a.href; } };
      });
      var m = H.shell.menu(anchor, o.title || 'Actions', items, o.place || '', { popSub: o.sub, onClose: o.onClose });
      return { el: m && m.el, close: function () { if (m && m.close) m.close(); }, popover: true };
    }
    var ul = '<ul class="sheet-actions">' + (o.actions || []).map(function (a, i) {
      var inner = '<span class="sheet-action__ic">' + (a.svg || ic(a.icon || 'arrowR')) + '</span><span>' + esc(a.label) + (a.sub ? '<span class="sheet-action__sub">' + esc(a.sub) + '</span>' : '') + '</span>';
      var cls = 'sheet-action' + (a.tone ? ' sheet-action--' + a.tone : '');
      var dis = a.disabled ? ' aria-disabled="true"' + (a.href ? ' tabindex="-1"' : ' disabled') : '';
      return '<li>' + (a.href ? '<a class="' + cls + '" href="' + esc(a.href) + '" data-i="' + i + '"' + dis + '>' + inner + '</a>' : '<button class="' + cls + '" type="button" data-i="' + i + '"' + dis + '>' + inner + '</button>') + '</li>';
    }).join('') + '</ul>';
    var api = H.sheet({ title: o.title || 'Actions', sub: o.sub, body: ul, size: 'sm', onClose: o.onClose });
    api.el.addEventListener('click', function (e) {
      var b = e.target.closest('.sheet-action'); if (!b) return;
      if (b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
      var a = o.actions[+b.getAttribute('data-i')];
      if (!a.href) e.preventDefault();
      api.close('action');
      if (a.fn) setTimeout(function () { a.fn(); }, 10);
    });
    return api;
  };

  H.confirm = function (o) {
    o = o || {};
    return new Promise(function (resolve) {
      var done = false;
      var api = H.sheet({
        title: o.title || 'Are you sure?', size: 'sm',
        body: o.text ? '<p style="margin:0">' + esc(o.text) + '</p>' : '',
        /* a destructive confirm puts focus on the safe button, so Esc-then-Enter never throws work away */
        footer: '<button class="sheet-btn sheet-btn--ghost" type="button" data-sheet-close' + (o.danger ? ' autofocus' : '') + '>' + esc(o.cancel || 'Cancel') + '</button>' +
          '<button class="sheet-btn ' + (o.danger ? 'sheet-btn--danger' : 'sheet-btn--primary') + '" type="button" data-yes' + (o.danger ? '' : ' autofocus') + '>' + esc(o.ok || 'Yes') + '</button>',
        onClose: function () { if (!done) resolve(false); }
      });
      qs('[data-yes]', api.el).addEventListener('click', function () { done = true; api.close('yes'); resolve(true); });
    });
  };

  /* ================================================================ LIST ROWS + SWIPE */
  var SW = { done: { label: 'Done', icon: 'check', side: 'start' }, call: { label: 'Call', icon: 'phone', side: 'end' }, snooze: { label: 'Snooze', icon: 'clock', side: 'end' } };
  /* other row actions pages use: their icon when the page's button draws none */
  var ACT_ICON = { wa: 'whatsapp', whatsapp: 'whatsapp', log: 'note', note: 'note', visit: 'check-circle', demo: 'monitor-play', board: 'kanban', sms: 'message', email: 'mail', edit: 'edit', open: 'arrowR' };
  /* the icon for a row action: the shared one for done/call/snooze, else the page button's own svg, else by name */
  function actIcon(btn, act, cls) {
    if (SW[act]) return ic(SW[act].icon, cls);
    var svg = btn && btn.querySelector('svg');
    if (svg) { var c = svg.cloneNode(true); c.setAttribute('class', cls); c.setAttribute('aria-hidden', 'true'); c.setAttribute('focusable', 'false'); return c.outerHTML; }
    return ic(ACT_ICON[act] || 'arrowR', cls);
  }
  /* the tone of a row action in the ⋯ sheet: a page's data-tone wins; Done is good, Snooze warn, Delete/Remove bad */
  var ACT_TONE = { done: 'good', snooze: 'warn', 'delete': 'bad', remove: 'bad', trash: 'bad' };
  function actTone(btn, act) { var t = btn && btn.getAttribute('data-tone'); return t != null ? t : (ACT_TONE[act] || ''); }
  var openRow = null;

  function rowName(row) { var t = qs('.row-title', row); return t ? t.textContent.trim() : 'this lead'; }

  var SWIPE_OK = 'swipe-open: the row slides aside to show its actions';
  function setRow(row, x, animate) {
    var m = qs('.row-main', row); if (!m) return;
    row.classList.toggle('is-dragging', !animate);
    m.style.transform = x ? 'translateX(' + x + 'px)' : '';
    row._x = x;
    var s = qs('.row-under--start', row), en = qs('.row-under--end', row);
    if (s) s.style.visibility = x > 0 ? 'visible' : 'hidden';
    if (en) en.style.visibility = x < 0 ? 'visible' : 'hidden';
    row.classList.toggle('is-open', !!x);
    /* the slid-aside .row-main is the designed state, not content cut off the screen (layout tools read data-lc-ok).
       Only the part that slides is marked: the action buttons it reveals (.row-under) stay under every check */
    if (x && !m.hasAttribute('data-lc-ok')) m.setAttribute('data-lc-ok', SWIPE_OK);
    else if (!x && m.getAttribute('data-lc-ok') === SWIPE_OK) m.removeAttribute('data-lc-ok');
    if (x) { if (openRow && openRow !== row) setRow(openRow, 0, true); openRow = row; } else if (openRow === row) openRow = null;
  }
  var widthOf = function (row, side) { var a = qs('.row-under--' + side, row); return a ? a.offsetWidth : 0; };

  function runAction(row, act, src) {
    var list = row.closest('.row-list') || row.parentNode;
    var opts = list && list._swipeOpts || {};
    var btn = qs('.row-acts [data-act="' + act + '"]', row);
    if (!emit(row, 'hsim:row-action', { act: act, row: row, source: src })) return;
    if (opts.onAction && opts.onAction(act, row, src) === false) return;
    if (btn && btn.tagName === 'A' && btn.getAttribute('href')) { if (src !== 'button') location.href = btn.getAttribute('href'); return; }
    if (act === 'done') H.removeRow(row, rowName(row) + ': marked done');
    else if (act === 'snooze') snoozeSheet(row);
    else if (act === 'call') toast('Calling ' + rowName(row) + '…');
  }

  function snoozeSheet(row) {
    var d1 = new Date(Date.now() + 3600e3), ev = new Date(); ev.setHours(18, 0, 0, 0);
    var tm = new Date(); tm.setDate(tm.getDate() + 1); tm.setHours(10, 0, 0, 0);
    var opts = [{ l: 'In 1 hour', s: t12(d1) }, { l: 'This evening', s: t12(ev) }, { l: 'Tomorrow morning', s: 'Tomorrow, ' + t12(tm) }];
    if (ev < new Date()) opts.splice(1, 1);
    H.actionSheet({
      title: 'Snooze ' + rowName(row), sub: 'It comes back on the list at the time you pick.',
      actions: opts.map(function (o) { return { label: o.l, sub: o.s, icon: 'clock', tone: 'warn', fn: function () { H.removeRow(row, 'Snoozed to ' + o.s); } }; })
    });
  }

  H.removeRow = function (row, msg, o) {
    var parent = row.parentNode, next = row.nextSibling;
    row.style.maxHeight = row.offsetHeight + 'px';
    void row.offsetHeight;
    row.classList.add('is-removing'); row.style.maxHeight = '0px';
    setTimeout(function () { if (row.parentNode) row.parentNode.removeChild(row); emit(parent, 'hsim:row-removed', { row: row }); }, 240);
    toast(msg || 'Done', { undo: function () {
      row.classList.remove('is-removing'); row.style.maxHeight = ''; setRow(row, 0, true);
      if (!row.parentNode) parent.insertBefore(row, next && next.parentNode === parent ? next : null);
      if (o && o.undo) o.undo(row);
      emit(parent, 'hsim:row-restored', { row: row });
    } });
  };

  /* Phone: the row's actions go behind the swipe and the ⋯ sheet, EXCEPT the ones a list keeps one tap away on the row
     (brief §00q: "Call a lead from the follow-up list: 1 tap"). Opt-in, as each list knows its own room:
     <ul class="row-list row-list--call"> keeps Call; HSIM.swipe(list, { keep: ['call', 'wa'] }) or
     <ul data-swipe data-keep="call done"> keeps those. A kept button gets .row-act--keep, its row .has-keep and --keep-n
     (how many) for the shared CSS to show them; when every action is kept the row has no ⋯ (.no-more). */
  function keepOf(listEl) {
    var k = listEl._swipeOpts && listEl._swipeOpts.keep;
    if (k == null) k = listEl.getAttribute('data-keep');
    if (k == null) return listEl.classList.contains('row-list--call') ? ['call'] : [];
    return (Array.isArray(k) ? k : String(k).split(/[\s,]+/)).filter(function (x) { return x && x !== 'none'; });
  }
  H.swipe = function (listEl, opts) {
    if (!listEl) return;
    listEl._swipeOpts = opts || listEl._swipeOpts || {};
    var keep = keepOf(listEl);
    qsa(':scope > .row', listEl).forEach(function (row) {
      if (row._sw) return; row._sw = true;
      var acts = qsa('.row-acts [data-act]', row);
      if (!acts.length) return;
      row.classList.add('is-swipe');
      var kept = acts.filter(function (b) { return keep.indexOf(b.getAttribute('data-act')) >= 0; });
      kept.forEach(function (b) { b.classList.add('row-act--keep'); });
      if (kept.length) { row.classList.add('has-keep'); row.style.setProperty('--keep-n', String(kept.length)); }
      var start = doc.createElement('div'); start.className = 'row-under row-under--start';
      var end = doc.createElement('div'); end.className = 'row-under row-under--end';
      acts.forEach(function (b) {
        var act = b.getAttribute('data-act'), def = SW[act] || { label: b.getAttribute('aria-label') || act, side: 'end' };
        var side = b.getAttribute('data-side') || def.side;
        var s = doc.createElement('button'); s.type = 'button'; s.className = 'row-swact row-swact--' + act; s.setAttribute('data-swact', act);
        s.tabIndex = -1; s.setAttribute('aria-hidden', 'true');
        s.innerHTML = actIcon(b, act, 'row-ic') + '<span>' + esc(b.getAttribute('data-label') || def.label) + '</span>';
        (side === 'start' ? start : end).appendChild(s);
      });
      if (start.children.length) row.insertBefore(start, row.firstChild);
      if (end.children.length) row.insertBefore(end, row.firstChild);
      /* the ⋯ sheet repeats the row's actions: not needed when every one of them is kept on the row */
      if (kept.length === acts.length) row.classList.add('no-more');
      else {
        var more = doc.createElement('button'); more.type = 'button'; more.className = 'row-more';
        more.setAttribute('aria-label', 'Actions for ' + rowName(row));
        more.innerHTML = ic('more', 'row-ic');
        row.appendChild(more);
      }
      setRow(row, 0, true);
    });
  };

  doc.addEventListener('click', function (e) {
    var b = e.target.closest('.row-acts [data-act]');
    if (b) { var row = b.closest('.row'); if (!(b.tagName === 'A' && b.getAttribute('href'))) e.preventDefault(); runAction(row, b.getAttribute('data-act'), 'button'); return; }
    var s = e.target.closest('[data-swact]');
    if (s) { var r2 = s.closest('.row'); setRow(r2, 0, true); runAction(r2, s.getAttribute('data-swact'), 'swipe'); return; }
    var m = e.target.closest('.row-more');
    if (m) {
      var r3 = m.closest('.row');
      H.actionSheet({
        title: rowName(r3),
        actions: qsa('.row-acts [data-act]', r3).map(function (bt) {
          var act = bt.getAttribute('data-act'), def = SW[act] || { label: bt.getAttribute('aria-label') || act };
          return { label: bt.getAttribute('data-label') || def.label, svg: actIcon(bt, act, 'sheet-ic'), tone: actTone(bt, act), fn: function () { runAction(r3, act, 'sheet'); } };
        })
      });
    }
  });

  (function swipeGestures() {
    var st = null;
    doc.addEventListener('pointerdown', function (e) {
      if (openRow && !openRow.contains(e.target)) setRow(openRow, 0, true);
      if (!isPhone() || e.button > 0) return;
      var m = e.target.closest('.row.is-swipe > .row-main'); if (!m) return;
      var row = m.parentNode;
      st = { row: row, m: m, x0: e.clientX, y0: e.clientY, base: row._x || 0, mode: 'pending', id: e.pointerId, sw: widthOf(row, 'start'), ew: widthOf(row, 'end'), w: row.offsetWidth };
    });
    doc.addEventListener('pointermove', function (e) {
      if (!st || e.pointerId !== st.id) return;
      var dx = e.clientX - st.x0, dy = e.clientY - st.y0;
      if (st.mode === 'pending') {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { st.mode = 'drag'; try { st.m.setPointerCapture(st.id); } catch (x) { /* ignore */ } }
        else if (Math.abs(dy) > 10) { st = null; return; } else return;
      }
      st.raw = st.base + dx;
      var x = st.base + dx, max = st.sw, min = -st.ew;
      if (x > max) x = max + (x - max) * (st.sw ? 0.55 : 0.12);
      if (x < min) x = min + (x - min) * (st.ew ? 0.55 : 0.12);
      setRow(st.row, x, false);
      e.preventDefault();
    }, { passive: false });
    var end = function (e) {
      if (!st || (e && e.pointerId !== st.id)) return;
      var s = st; st = null; if (s.mode !== 'drag') return;
      s.row._dragged = Date.now();
      var x = s.row._x || 0, raw = s.raw != null ? s.raw : x, full = s.w * 0.45;
      if (raw > full && s.sw) { setRow(s.row, 0, true); runAction(s.row, qs('.row-under--start [data-swact]', s.row).getAttribute('data-swact'), 'swipe'); return; }
      if (raw < -full && s.ew) { setRow(s.row, 0, true); var ends = qsa('.row-under--end [data-swact]', s.row), edge = ends[ends.length - 1]; runAction(s.row, edge.getAttribute('data-swact'), 'swipe'); return; }
      if (x > s.sw / 2 && s.sw) setRow(s.row, s.sw, true);
      else if (x < -s.ew / 2 && s.ew) setRow(s.row, -s.ew, true);
      else setRow(s.row, 0, true);
    };
    doc.addEventListener('pointerup', end); doc.addEventListener('pointercancel', end);
    doc.addEventListener('dragstart', function (e) { if (e.target.closest && e.target.closest('.row.is-swipe, .sheet-panel, .ptr-host')) e.preventDefault(); });
    doc.addEventListener('click', function (e) {
      var m = e.target.closest('.row.is-swipe > .row-main'); if (!m) return;
      var row = m.parentNode;
      if (row._dragged && Date.now() - row._dragged < 350) { e.preventDefault(); e.stopPropagation(); return; }
      if (row._x) { e.preventDefault(); e.stopPropagation(); setRow(row, 0, true); }
    }, true);
  })();

  /* ================================================================ LOAD MORE */
  H.loadMore = function (listEl, o) {
    if (listEl && listEl.tagName === 'TABLE') listEl = listEl.tBodies[0] || null;   /* a table pages its body rows */
    if (!listEl || listEl._paged) return; listEl._paged = true;
    var size = (o && o.size) || +listEl.getAttribute('data-loadmore') || +((listEl.closest('table') || listEl).getAttribute('data-loadmore')) || 10;
    var items = function () { return qsa(':scope > *', listEl).filter(function (n) { return !n.classList.contains('row-loadmore'); }); };
    var shown = size;
    var box = doc.createElement('div'); box.className = 'row-loadmore';
    box.innerHTML = '<span class="row-loadmore__count"></span><button class="sheet-btn" type="button">Load more</button>';
    /* a <tbody> cannot hold a <div>: the box goes after the table, or after the table's sideways SCROLLER, so it
       never scrolls with the columns. Only a real scroller is climbed: a clipping card (.card--flush is overflow
       hidden) is the table's home, and the box stays inside it */
    var anchor = listEl;
    if (/^(TBODY|THEAD|TFOOT|TR)$/.test(listEl.tagName)) {
      anchor = listEl.closest('table') || listEl;
      var wrap = anchor.parentElement;
      if (wrap && wrap !== doc.body && (wrap.classList.contains('row-tablewrap') || /(auto|scroll)/.test(getComputedStyle(wrap).overflowX))) anchor = wrap;
    }
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    var paint = function () {
      var all = items(); all.forEach(function (n, i) { n.classList.toggle('row-paged-off', i >= shown); });
      var vis = Math.min(shown, all.length);
      qs('.row-loadmore__count', box).textContent = 'Showing ' + vis + ' of ' + all.length;
      qs('button', box).hidden = vis >= all.length;
      box.hidden = all.length <= size;
    };
    qs('button', box).addEventListener('click', function () {
      var first = items()[shown];
      shown += size; paint();
      if (first) { var f = qs('a[href],button', first); if (f) f.focus({ preventScroll: false }); }
    });
    listEl.addEventListener('hsim:row-removed', paint);
    listEl.addEventListener('hsim:row-restored', paint);
    paint();
    return { refresh: paint };
  };

  /* ================================================================ TABLE -> CARD LIST */
  H.cardList = function (tableEl) {
    if (!tableEl || tableEl._cards) return; tableEl._cards = true;
    tableEl.classList.add('row-table');
    if (!tableEl.parentNode.classList.contains('row-tablewrap')) {
      var wrap = doc.createElement('div'); wrap.className = 'row-tablewrap';
      tableEl.parentNode.insertBefore(wrap, tableEl); wrap.appendChild(tableEl);
    }
    var heads = qsa('thead th', tableEl).map(function (th) { return (th.getAttribute('data-label') || th.textContent).trim(); });
    var primaryIdx = Math.max(0, qsa('thead th', tableEl).findIndex(function (th) { return th.hasAttribute('data-primary'); }));
    var hideIdx = qsa('thead th', tableEl).map(function (th, i) { return th.hasAttribute('data-hide-phone') ? i : -1; }).filter(function (i) { return i >= 0; });
    qsa('tbody tr', tableEl).forEach(function (tr) {
      qsa(':scope > td', tr).forEach(function (td, i) {
        if (!td.hasAttribute('data-label')) td.setAttribute('data-label', heads[i] || '');
        if (i === primaryIdx) td.classList.add('row-primary');
        if (hideIdx.indexOf(i) >= 0) td.classList.add('row-hide-phone');
      });
      var href = tr.getAttribute('data-href'), p = qs('td.row-primary', tr);
      if (p && !qs('a.row-cardlink', p)) {
        var a = qs('a[href]', p);
        if (a) a.classList.add('row-cardlink');
        else if (href) { var link = doc.createElement('a'); link.href = href; link.className = 'row-cardlink'; while (p.firstChild) link.appendChild(p.firstChild); p.appendChild(link); }
      }
      var cl = p && qs('a.row-cardlink', p); if (cl) cl.setAttribute('data-lc-ok', 'card link: on a phone the whole card is the tap target');
    });
    var sync = function () { var on = isPhone(); tableEl.classList.toggle('is-cards', on); tableEl.parentNode.classList.toggle('is-cards', on); };
    sync();
    if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', sync); else if (phoneMQ.addListener) phoneMQ.addListener(sync);
    return { refresh: sync };
  };

  /* ================================================================ PULL TO REFRESH (phone) */
  var ptrInd = null, refreshing = false;
  function ensureInd() {
    if (ptrInd) return ptrInd;
    ptrInd = doc.createElement('div'); ptrInd.className = 'ptr-ind'; ptrInd.setAttribute('aria-hidden', 'true');
    ptrInd.innerHTML = '<div class="ptr-ball">' + ic('refresh', 'ptr-ic') + '</div><div class="ptr-label">Pull to refresh</div>';
    doc.body.appendChild(ptrInd);
    return ptrInd;
  }
  function doRefresh(host, fn) {
    if (refreshing) return; refreshing = true;
    ensureInd(); ptrInd.classList.remove('is-pulling', 'is-ready'); ptrInd.classList.add('is-refreshing');
    qs('.ptr-ball', ptrInd).style.transform = '';
    qs('.ptr-label', ptrInd).textContent = 'Refreshing…';
    host.style.transform = 'translateY(56px)';
    qsa('[data-ptr-refresh]').forEach(function (b) { b.setAttribute('aria-busy', 'true'); });
    var finished = false;
    var done = function () {
      if (finished) return; finished = true; refreshing = false;
      ptrInd.classList.remove('is-refreshing'); host.style.transform = '';
      qsa('[data-ptr-refresh]').forEach(function (b) { b.removeAttribute('aria-busy'); });
      qsa('[data-updated]').forEach(function (t) { t.textContent = t12(); });
      if (root.classList.contains('is-offline')) toast('No internet. Showing what was loaded last.');
      emit(host, 'hsim:refreshed', {});
    };
    var r;
    try { r = fn ? fn(done) : null; } catch (e) { done(); throw e; }
    if (r && typeof r.then === 'function') r.then(done, done);
    else if (!fn || fn.length === 0) setTimeout(done, 900);
    setTimeout(done, 8000);
  }
  H.pullToRefresh = function (el, fn) {
    if (!el || el._ptr) return; el._ptr = { fn: fn };
    el.classList.add('ptr-host');
    var startY = null, startX = 0, pull = 0, mode = null, pid = null;
    var can = function (t) {
      return isPhone() && !stack.length && !refreshing && (window.scrollY || doc.documentElement.scrollTop) <= 0 &&
        !t.closest('.row.is-swipe, input, textarea, select, [data-no-ptr], [role=tablist], .sheet-root');
    };
    /* the ball comes down just above the refreshing list (under the app bar at the least), never over the page's head text */
    var placeInd = function () {
      ensureInd();
      var bar = qs('.b-appbar'), barB = bar ? bar.getBoundingClientRect().bottom : 56, hostT = el.getBoundingClientRect().top;
      ptrInd.style.top = Math.round(Math.max(barB + 6, hostT - 52)) + 'px';
    };
    var show = function (p) {
      if (!ptrInd || !ptrInd.classList.contains('is-pulling')) placeInd();
      ensureInd(); ptrInd.classList.add('is-pulling');
      var ready = p > 70; ptrInd.classList.toggle('is-ready', ready);
      qs('.ptr-label', ptrInd).textContent = ready ? 'Release to refresh' : 'Pull to refresh';
      qs('.ptr-ball', ptrInd).style.transform = 'translateY(' + (Math.min(p, 100) - 56) + 'px) rotate(' + p * 3 + 'deg) scale(' + Math.min(1, 0.6 + p / 175) + ')';
      el.classList.add('is-dragging'); el.style.transform = 'translateY(' + Math.min(p, 100) * 0.4 + 'px)';
    };
    var reset = function () { if (!ptrInd) return; ptrInd.classList.remove('is-pulling', 'is-ready'); qs('.ptr-ball', ptrInd).style.transform = ''; el.classList.remove('is-dragging'); el.style.transform = ''; };
    var release = function () { el.classList.remove('is-dragging'); if (pull > 70) doRefresh(el, el._ptr.fn); else reset(); pull = 0; };
    el.addEventListener('touchstart', function (e) { if (e.touches.length !== 1 || !can(e.target)) { startY = null; return; } startY = e.touches[0].clientY; startX = e.touches[0].clientX; pull = 0; mode = 'touch'; }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (startY === null || mode !== 'touch') return;
      var dy = e.touches[0].clientY - startY, dx = e.touches[0].clientX - startX;
      if (dy <= 0 || Math.abs(dx) > dy) { if (pull) reset(); pull = 0; return; }
      pull = dy * 0.5; show(pull); if (e.cancelable) e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchend', function () { if (mode !== 'touch' || startY === null) return; startY = null; mode = null; release(); });
    // mouse drag too, so the phone layout can be tried in a narrow desktop Chrome window
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !can(e.target) || e.target.closest('a,button,label,[role=tab]')) return;
      startY = e.clientY; startX = e.clientX; pull = 0; mode = 'mouse-pending'; pid = e.pointerId;
    });
    doc.addEventListener('pointermove', function (e) {
      if (!mode || mode.indexOf('mouse') !== 0 || e.pointerId !== pid) return;
      var dy = e.clientY - startY, dx = e.clientX - startX;
      if (mode === 'mouse-pending') { if (dy > 8 && dy > Math.abs(dx)) mode = 'mouse'; else if (Math.abs(dx) > 8 || dy < -8) { mode = null; return; } else return; }
      pull = Math.max(0, dy * 0.5); show(pull);
    });
    doc.addEventListener('pointerup', function (e) {
      if (!mode || mode.indexOf('mouse') !== 0 || e.pointerId !== pid) return;
      var was = mode; mode = null; if (was === 'mouse') release();
    });
    return { refresh: function () { doRefresh(el, el._ptr.fn); } };
  };
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ptr-refresh]'); if (!b) return;
    var host = qs('.ptr-host') || qs('[data-ptr]');
    if (host) { H.pullToRefresh(host, host._ptr && host._ptr.fn); doRefresh(host, host._ptr && host._ptr.fn); }
  });

  /* ================================================================ STATES */
  var STATES = ['loading', 'empty', 'error', 'offline'];
  /* where the ?state= blocks go: every [data-state-host], else <main>. A page that draws its own states puts
     data-state-own on <main> (or <body>) and gets none of them; the offline banner still shows. */
  function mainEl() { return qs('.shell-content') || qs('.shell-main') || qs('main'); }
  function ownStates() { var m = mainEl(); return !!((m && m.hasAttribute('data-state-own')) || (doc.body && doc.body.hasAttribute('data-state-own'))); }
  function hostsOf() {
    var h = qsa('[data-state-host]');
    if (!h.length && !ownStates()) { var m = mainEl(); if (m) h = [m]; }
    return h;
  }
  function bannerHost() {
    var h = qsa('[data-state-host]').filter(function (n) { return !n.hidden && n.offsetParent !== null; })[0];
    var m = mainEl(); if (!h && m) h = qs('.b-view', m) || m;
    return h || doc.body;
  }
  function offlineText() {
    var src = qs('[data-offline-text]');
    return (src && src.getAttribute('data-offline-text')) || 'No internet. A call you log is kept on this device and sent once you are back online.';
  }
  function skeleton(kind) {
    var line = function (w) { return '<div class="state-skel' + (w ? ' state-skel--' + w : '') + '"></div>'; };
    var row = '<div class="state-skel-row"><div class="state-skel state-skel--circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px">' + line('w60') + line('w40') + '</div></div>';
    var tiles = '<div class="state-skel-grid">' + new Array(7).join('<div class="state-skel state-skel--tile"></div>') + '</div>';
    if (kind === 'tiles') return '<div class="state-skel-card">' + '<div class="state-skel state-skel--title"></div>' + tiles + '</div>' + '<div class="state-skel-card">' + row + row + row + '</div>';
    if (kind === 'detail') return '<div class="state-skel-card">' + row + line('w80') + line('w60') + '</div><div class="state-skel-card">' + line() + line('w80') + line('w60') + line('w40') + '</div>';
    var list = '<div class="state-skel-card"><div class="state-skel state-skel--title"></div>' + row + row + row + row + row + '</div>';
    /* 'feed' (or 'list-rail'): a main list with a side rail (Live Feed, Reports). The rail shows from 1024 px; below
       that the shared CSS hides it, so a phone sees the plain list. */
    if (kind === 'feed' || kind === 'list-rail') return '<div class="state-skel-split"><div class="state-skel-split__main">' + list + '</div>' +
      '<div class="state-skel-split__rail"><div class="state-skel-card"><div class="state-skel state-skel--title"></div>' + line('w80') + line('w60') + line('w40') + '</div>' +
      '<div class="state-skel-card">' + row + row + '</div></div></div>';
    return list;
  }
  function block(kind, host) {
    var g = function (k, d) { return host.getAttribute('data-' + k) || d; };
    var map = {
      empty: { icon: 'inbox', title: g('empty-title', 'Nothing here yet'), text: g('empty-text', 'When there is something to show, it appears here.'), btn: g('empty-action', ''), href: g('empty-href', '') },
      error: { icon: 'alert', title: g('error-title', 'Could not load this page'), text: g('error-text', 'Something went wrong on our side or the internet dropped. Your saved work is safe.'), btn: g('error-action', 'Retry'), retry: true },
      offline: { icon: 'wifiOff', title: 'You are offline', text: g('offline-text', 'This page needs the internet to load. A call you log is kept on this device and sent once you are back online.'), btn: g('error-action', 'Retry'), retry: true }
    }[kind];
    var btn = '';
    if (map.btn) btn = map.retry ? '<button class="sheet-btn sheet-btn--primary" type="button" data-state-retry>' + ic('refresh') + esc(map.btn) + '</button>'
      : map.href ? '<a class="sheet-btn sheet-btn--primary" href="' + esc(map.href) + '">' + esc(map.btn) + '</a>' : '<button class="sheet-btn sheet-btn--primary" type="button" data-state-action>' + esc(map.btn) + '</button>';
    return '<div class="state-block state-block--' + kind + '" role="' + (kind === 'error' ? 'alert' : 'status') + '"><div class="state-ic">' + ic(map.icon, 'state-ic-svg') + '</div><h2 class="state-title">' + esc(map.title) + '</h2><p class="state-text">' + esc(map.text) + '</p>' + btn + '</div>';
  }
  var current = '';
  function setOffline(on) {
    root.classList.toggle('is-offline', !!on);
    var b = qs('#state-offline-banner');
    if (on && !b) {
      var host = bannerHost(), crumbs = qs(':scope > .b-crumbs', host);
      b = doc.createElement('div'); b.id = 'state-offline-banner'; b.className = 'state-banner'; b.setAttribute('role', 'status');
      b.innerHTML = ic('wifiOff', 'state-ic-svg') + '<span>' + esc(offlineText()) + '</span>';
      if (crumbs) crumbs.insertAdjacentElement('afterend', b); else host.insertBefore(b, host.firstChild);
    }
    if (b) b.hidden = !on;
    qsa('[data-online-only]').forEach(function (x) { x.setAttribute('aria-disabled', on ? 'true' : 'false'); if ('disabled' in x) x.disabled = !!on; });
  }
  H.state = function (name) {
    if (name === undefined) name = params.get('state') || '';
    if (STATES.indexOf(name) < 0) name = '';
    current = name;
    hostsOf().forEach(function (host) {
      qsa(':scope > .state-slot', host).forEach(function (n) { n.remove(); });
      qsa(':scope > .state-off', host).forEach(function (n) { n.classList.remove('state-off'); });
      if (!name || name === 'offline') return;
      Array.prototype.slice.call(host.children).forEach(function (c) { if (c.id !== 'state-offline-banner' && !c.hasAttribute('data-state-keep')) c.classList.add('state-off'); });
      var slot = doc.createElement('div'); slot.className = 'state-slot';
      if (name === 'loading') { slot.className += ' state-skel-wrap'; slot.setAttribute('aria-busy', 'true'); slot.setAttribute('aria-label', 'Loading'); slot.innerHTML = skeleton(host.getAttribute('data-skeleton') || 'list'); }
      else slot.innerHTML = block(name, host);
      host.appendChild(slot);
    });
    setOffline(name === 'offline' || (navigator.onLine === false));
    return current;
  };
  H.state.current = function () { return current; };
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-state-retry]'); if (!b) return;
    b.classList.add('is-busy'); b.setAttribute('aria-busy', 'true');
    setTimeout(function () {
      try { var u = new window.URL (location.href); u.searchParams.delete('state'); history.replaceState(history.state, '', u.toString()); } catch (x) { /* ignore */ }
      H.state('');
      toast('Loaded');
    }, 700);
  });
  window.addEventListener('offline', function () { setOffline(true); });
  window.addEventListener('online', function () { if (current !== 'offline') setOffline(false); toast('Back online'); });

  /* ================================================================ STICKY ACTION BAR (phone) */
  H.actionbar = function (el) {
    if (!el) return;
    if (!el._ab) {
      el._ab = true;
      var sp = doc.createElement('div'); sp.className = 'row-actionbar-spacer'; sp.setAttribute('aria-hidden', 'true');
      // the spacer goes at the very end of the page content, so the fixed bar never covers the last lines
      var host = el.closest('.shell-content') || el.closest('main') || doc.body;
      host.appendChild(sp); el._sp = sp;
      /* a page shows and hides its bar (hidden, a class): the shell's tab bar follows */
      if (window.MutationObserver) new MutationObserver(barState).observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'], childList: true });
    }
    barState();
    if (!isPhone()) return;
    el._sp.style.setProperty('--row-ab-space', (el.offsetHeight + 16) + 'px');
  };
  /* Phone: while a page's .row-actionbar is on screen, <html> carries .has-actionbar, so the shell's tab bar lowers its
     raised Call button instead of stacking it on the bar; .has-actionbar-call too when the bar has its own Call, so the
     tab bar can leave its Call tab out (one Call on screen, still one tap). The shared CSS does the rest. */
  var CALL_IN_BAR = '[data-act="call"], [data-go="call"], .row-ab-btn--call, a[href^="tel:"]';
  function barShown(el) {
    if (!el.isConnected || el.hidden || el.closest('[hidden]')) return false;
    var cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0;
  }
  function barState() {
    var on = isPhone() ? qsa('.row-actionbar').filter(barShown) : [];
    root.classList.toggle('has-actionbar', on.length > 0);
    root.classList.toggle('has-actionbar-call', on.some(function (b) { return !!qs(CALL_IN_BAR, b); }));
  }
  function syncBars() { qsa('.row-actionbar').forEach(H.actionbar); barState(); }
  window.addEventListener('resize', syncBars);
  if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', syncBars);
  doc.addEventListener('hsim:bp', barState);
  /* a page that REMOVES its bar (the Call queue's done and empty screens do b.remove()) is not a change to the bar
     itself, so the per-bar observer above never hears of it: one watcher on the page drops .has-actionbar(-call)
     as soon as a removed node is, or holds, a .row-actionbar (else the tab bar would come back without its Call) */
  function holdsBar(n) { return n.nodeType === 1 && (n.classList.contains('row-actionbar') || !!n.querySelector('.row-actionbar')); }
  if (!H._abBodyObs && window.MutationObserver) {
    H._abBodyObs = new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) if ([].some.call(ms[i].removedNodes, holdsBar)) { barState(); return; }
    });
    H._abBodyObs.observe(doc.body || root, { childList: true, subtree: true });
  }

  /* ================================================================ INSTALL (PWA) */
  var deferred = null;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var isIOS = params.get('ios') === '1' || /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (standalone) root.classList.add('is-standalone');
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', function () {
    deferred = null; root.classList.add('is-standalone');
    /* after Install, offer notifications once (§00z), never a nag */
    var canAsk = H.notify && typeof H.notify.status === 'function' && H.notify.status() === 'default';
    if (canAsk && typeof H.toast === 'function') H.toast('HSIM installed', { action: { label: 'Turn on notifications', fn: function () { H.notify.turnOn(); } } });
    else toast('HSIM installed');
  });
  H.install = {
    standalone: standalone, ios: isIOS,
    /* HSIM.install.open() runs the browser's own install prompt when it has one, else the how-to sheet.
       HSIM.install.open({ steps: 'ios' | 'and' | 'laptop' | 'auto' }) always shows the how-to sheet on that pane ('auto' = this device's). */
    open: function (opt) {
      opt = opt || {};
      /* the browser's own prompt runs only inside a real tap or click (Chrome refuses it otherwise with NotAllowedError).
         Without one (a script, a delayed call) the how-to sheet opens instead and the saved prompt stays for the next
         real tap; if the browser still refuses, the same happens. */
      var ua = navigator.userActivation;
      if (deferred && !opt.steps && (!ua || ua.isActive)) {
        var p = deferred, r = null, threw = false;
        try { r = p.prompt(); } catch (e) { threw = true; }
        if (!threw) {
          deferred = null;
          if (r && typeof r.then === 'function') r.then(null, function () { if (!deferred) deferred = p; H.install.open({ steps: 'auto' }); });
          (p.userChoice || Promise.resolve({})).then(function (c) { if (c && c.outcome === 'accepted') toast('Installing HSIM…'); }, function () { /* no answer */ });
          return;
        }
      }
      var http = /^https?:$/.test(location.protocol);
      var isAnd = /Android/.test(navigator.userAgent);
      var pick = opt.steps === 'ios' || opt.steps === 'and' || opt.steps === 'laptop' ? opt.steps : isIOS ? 'ios' : isAnd ? 'and' : (isPhone() ? 'and' : 'laptop');
      var ios = '<ol class="sheet-steps"><li><span>Tap <b>Share</b> ' + ic('share') + ' in Safari’s bottom bar.</span></li><li><span>Scroll and tap <b>Add to Home Screen</b> ' + ic('plusSq') + '.</span></li><li><span>Tap <b>Add</b>. HSIM opens from its own icon, full screen.</span></li></ol>';
      var and = '<ol class="sheet-steps"><li><span>Open the browser menu ' + ic('dotsV') + ' at the top right.</span></li><li><span>Tap <b>Install app</b> or <b>Add to Home screen</b>.</span></li><li><span>Tap <b>Install</b>. HSIM opens from its own icon, full screen.</span></li></ol>';
      var lap = '<ol class="sheet-steps"><li><span>In Chrome or Edge, click the install icon ' + ic('download') + ' at the right end of the address bar.</span></li><li><span>Click <b>Install</b>.</span></li><li><span>HSIM opens in its own window, and you can pin it to the taskbar or Dock.</span></li></ol>';
      var tab = function (k, label) { return '<button type="button" role="tab" data-k="' + k + '" aria-selected="' + (pick === k) + '">' + label + '</button>'; };
      var pane = function (k, html) { return '<div data-pane="' + k + '"' + (pick === k ? '' : ' hidden') + '>' + html + '</div>'; };
      var api = H.sheet({
        id: 'sheet-install', title: 'Install HSIM', size: 'sm',
        body: '<div class="sheet-app"><img class="sheet-app__img" src="icons/icon-192.png" width="52" height="52" alt=""><div><b>HSIM CRM</b><span>Opens full screen from its own icon. Same account, same data.</span></div></div>' +
          (http ? '' : '<div class="sheet-note">' + ic('info') + '<span>Install works from a web address (like http://localhost), not from a file.</span></div>') +
          /* the same order as the Install app page's tabs: Laptop, Android, iPhone */
          '<div class="sheet-seg" role="tablist" aria-label="Device">' + tab('laptop', 'Laptop') + tab('and', 'Android') + tab('ios', 'iPhone') + '</div>' +
          pane('laptop', lap) + pane('and', and) + pane('ios', ios),
        footer: '<button class="sheet-btn sheet-btn--primary sheet-btn--block" type="button" data-sheet-close>Got it</button>'
      });
      var seg = qs('.sheet-seg', api.el);
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('[role=tab]'); if (!b) return;
        qsa('[role=tab]', seg).forEach(function (t) { t.setAttribute('aria-selected', t === b ? 'true' : 'false'); });
        qsa('[data-pane]', api.el).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== b.getAttribute('data-k'); });
      });
      return api;
    },
    pill: function () {
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'sheet-install'; b.setAttribute('data-install', '');
      b.innerHTML = ic('download') + '<span>Install app</span>';
      if (standalone) b.hidden = true;
      return b;
    }
  };
  doc.addEventListener('click', function (e) { var b = e.target.closest('[data-install]'); if (b) { e.preventDefault(); H.install.open(); } });

  /* ================================================================ auto-init */
  function init() {
    qsa('.row-list[data-swipe], ul[data-swipe], ol[data-swipe]').forEach(function (l) { H.swipe(l); });
    qsa('[data-loadmore]').forEach(function (l) { H.loadMore(l); });
    qsa('table[data-cards]').forEach(function (t) { H.cardList(t); });
    qsa('[data-ptr]').forEach(function (el) { if (!el._ptr) H.pullToRefresh(el, null); });
    H.state();
    syncBars();
    setTimeout(syncBars, 300); // after the shell has painted its bottom bar
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
  doc.addEventListener('hsim:role', function () { setTimeout(syncBars, 50); });
  H.parts = { version: '12dec-1', time12: t12 };
})();
