/* HSIM CRM, direction B "Focus workspace": SHELL (shell.js). app-11dec, 11 Dec 2026. Owner: SHELL + SYSTEM agent.
   Loaded by app.js after core.js, parts.js and data.js. One call per page:
     HSIM.mountShell({ active: 'home'|'followups'|'leads'|'reports'|'more', title, back, crumbs, tabs, page })
   Builds the laptop/tablet chrome (floating glass dock, top bar with the Cmd/Ctrl K jump pill, Preview as, bell,
   Start calling), the phone chrome (app bar with back, bottom tab bar Home · Follow-ups · Call · Leads · More),
   the command palette (every page of the final set per role, saved views, Reports tabs, leads from HSIM_DATA, actions),
   the grouped More sheet, the account menu (Profile / Install app / Log out) and the Preview-as role switch.
   Role rules mirror live web/src/components/Sidebar.tsx (can(module) && (!adminOnly || isAdmin)) with the role
   defaults of web/src/lib/auth.tsx. Fake data only (window.HSIM_DATA); 12-hour times. See SYSTEM.md. */
(function () {
  'use strict';
  var H = window.HSIM = window.HSIM || {};
  if (H.mountShell && H.shell && H.shell.__v === 'b1') return;
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ic = function (n, c) { return H.icon ? H.icon(n, c) : ''; };
  var isPhone = function () { return H.isPhone ? H.isPhone() : window.matchMedia('(max-width: 767.98px)').matches; };
  var emit = function (el, n, d) { var e; try { e = new CustomEvent(n, { bubbles: true, detail: d }); } catch (x) { e = doc.createEvent('CustomEvent'); e.initCustomEvent(n, true, false, d); } el.dispatchEvent(e); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage off */ } }
  };
  var params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } })();
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var KBD = isMac ? '⌘K' : 'Ctrl K';
  var digits = function (s) { var d = String(s == null ? '' : s).replace(/\D/g, ''); if (d.length > 10 && d.indexOf('91') === 0) d = d.slice(2); return d; };
  var fmtPhone = function (s) { var d = digits(s); return H.fmt && H.fmt.phone ? H.fmt.phone(d) : (d.length === 10 ? '+91 ' + d.slice(0, 5) + ' ' + d.slice(5) : s); };
  var installed = function () { return !!((H.install && H.install.standalone) || root.classList.contains('is-standalone')); };
  var openInstall = function () { if (H.install && H.install.open) H.install.open(); else location.href = 'install.html'; };
  var initials = function (n) { return H.fmt && H.fmt.initials ? H.fmt.initials(n) : String(n || '').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); };

  /* ================================================================== roles (live rules) */
  var ROLES = ['owner', 'admin', 'counsellor'];
  /* live ROLE_DEFAULT_PERMISSIONS (auth.tsx): owner = every module; admin = every module except team (Team live is
     the owner's to tick); counsellor = dashboard, leads, pipeline, demo, followups, reports only. */
  var MODULES = {
    owner: null,
    admin: { dashboard: 1, leads: 1, pipeline: 1, demo: 1, followups: 1, reports: 1, adspend: 1, import: 1, live: 1, users: 1, settings: 1, emailtemplates: 1, audit: 1, team: 0 },
    counsellor: { dashboard: 1, leads: 1, pipeline: 1, demo: 1, followups: 1, reports: 1, adspend: 0, import: 0, live: 0, users: 0, settings: 0, emailtemplates: 0, audit: 0, team: 0 }
  };
  var DEFAULT_PEOPLE = {
    owner: { name: 'Vikram Malhotra', first: 'Vikram', label: 'Owner' },
    admin: { name: 'Neha Kapoor', first: 'Neha', label: 'Admin' },
    counsellor: { name: 'Kavya Arora', first: 'Kavya', label: 'Counsellor' }
  };

  /* ================================================================== every page of the final set
     dest = which of the 5 destinations lights up (dock / phone tab bar). module + adminOnly = live gate. */
  var VIEWS = [
    { k: 'online-batch', label: 'Online Batch', icon: 'monitor', module: 'leads', desc: 'Leads who said yes to the online batch', alias: 'online' },
    { k: 'visit-booked', label: 'Visit Booked', icon: 'map-pin', module: 'leads', desc: 'Waiting list of booked campus visits', alias: 'visits campus' },
    { k: 'demo', label: 'Demo', icon: 'monitor-play', module: 'demo', desc: 'Demo classes booked and pending', alias: 'demos class' },
    { k: 'admissions', label: 'Admissions', icon: 'cap', module: 'leads', desc: 'Leads who took admission', alias: 'won admitted' },
    { k: 'lost', label: 'Lost', icon: 'x-circle', module: 'leads', desc: 'Closed as lost, with the reason', alias: 'closed' }
  ];
  var REPORT_TABS = [
    { k: 'overview', label: 'Overview', desc: 'Headline figures for the dates' },
    { k: 'team', label: 'Team', desc: 'Calls, follow-ups and admissions per person' },
    { k: 'funnel', label: 'Funnel', desc: 'How leads move through the stages' },
    { k: 'sources', label: 'Sources', desc: 'Platform, campaign, ad and tier' },
    { k: 'courses', label: 'Courses', desc: 'Leads and admissions per course' }
  ];
  var PAGES = [
    { key: 'home', file: 'home.html', label: 'Home', live: 'Dashboard', icon: 'home', dest: 'home', module: 'dashboard', desc: 'Your next lead, the queue and today’s numbers', alias: 'dashboard today' },
    { key: 'followups', file: 'followups.html', label: 'Follow-ups', icon: 'followups', dest: 'followups', module: 'followups', desc: 'Due today, overdue, upcoming and done', alias: 'due overdue snooze not initiated board' },
    { key: 'leads', file: 'leads.html', label: 'Leads', icon: 'users', dest: 'leads', module: 'leads', desc: 'Every lead, with search, filters and saved views', alias: 'all leads search filter' }
  ].concat(VIEWS.map(function (v) {
    return { key: v.k, file: 'leads.html?view=' + v.k, label: v.label, icon: v.icon, dest: 'leads', module: v.module, group: 'lists', view: v.k, desc: v.desc, alias: v.alias + ' saved view list' };
  })).concat([
    { key: 'pipeline', file: 'leads-board.html', label: 'Pipeline', icon: 'kanban', dest: 'leads', module: 'pipeline', group: 'lists', desc: 'Board of leads by stage (Leads › Board)', alias: 'board kanban stages' },
    { key: 'lead', file: 'lead.html', label: 'Lead', icon: 'user', dest: 'leads', module: 'leads', hidden: true, desc: 'One lead: Overview, Timeline, Details' },
    { key: 'lead-new', file: 'lead-new.html', label: 'New lead', icon: 'user-plus', dest: 'leads', module: 'leads', hidden: true, desc: 'Short form with a duplicate check' },
    { key: 'calling', file: 'calling.html', label: 'Calling queue', icon: 'phone', dest: 'call', module: 'leads', group: 'you', desc: 'Call your leads one after another', alias: 'start calling dialer queue' },
    { key: 'reports', file: 'reports.html', label: 'Reports', icon: 'chart', dest: 'reports', module: 'reports', group: 'numbers', desc: 'Team, funnel, sources and courses by date', alias: 'analytics numbers' },
    { key: 'team', file: 'team-live.html', label: 'Team live', icon: 'pulse', dest: 'more', module: 'team', adminOnly: true, group: 'team', desc: 'Who is working now, working time, who can give Team live', alias: 'working time staff active idle live tracking givers' },
    { key: 'live', file: 'live-feed.html', label: 'Live Feed', icon: 'live', dest: 'more', module: 'live', group: 'team', desc: 'New leads from each channel, and each connection’s health', alias: 'feed stream' },
    { key: 'ad-spend', file: 'ad-spend.html', label: 'Ad Spend', icon: 'rupee', dest: 'more', module: 'adspend', adminOnly: true, group: 'team', desc: 'What Meta spent per day and month, per page, campaign and ad', alias: 'money facebook meta ads kharcha' },
    { key: 'audit', file: 'activity-log.html', label: 'Activity log', icon: 'history', dest: 'more', module: 'audit', adminOnly: true, group: 'team', desc: 'Who changed what, and when', alias: 'audit history changes' },
    { key: 'users', file: 'users.html', label: 'Users', icon: 'key', dest: 'more', module: 'users', adminOnly: true, group: 'team', desc: 'Staff accounts, roles and page access', alias: 'staff add user edit user roles permissions' },
    { key: 'import', file: 'import.html', label: 'Import', icon: 'import', dest: 'more', module: 'import', group: 'setup', desc: 'Bring leads in from a CSV file', alias: 'csv upload sheet' },
    { key: 'email-templates', file: 'email-templates.html', label: 'Email Templates', icon: 'mail', dest: 'more', module: 'emailtemplates', adminOnly: true, group: 'setup', desc: 'Emails sent to students automatically, each with its own switch', alias: 'email mail template' },
    { key: 'settings', file: 'settings.html', label: 'Settings', icon: 'settings', dest: 'more', module: 'settings', group: 'setup', desc: 'Facebook pages, WhatsApp, ad accounts, stages', alias: 'facebook whatsapp ad account stages verified sms' },
    { key: 'profile', file: 'profile.html', label: 'Profile', icon: 'user', dest: 'more', always: true, group: 'you', desc: 'Your name, password and sign-in', alias: 'account password' },
    { key: 'install', file: 'install.html', label: 'Install screen', icon: 'download', dest: 'more', always: true, group: 'app', desc: 'How installing HSIM looks on a phone or laptop', alias: 'install app pwa add to home screen' },
    { key: 'offline', file: 'offline.html', label: 'Offline screen', icon: 'wifi-off', dest: 'more', always: true, group: 'app', desc: 'What staff see with no internet', alias: 'no internet' },
    { key: 'login', file: 'login.html', label: 'Sign-in screen', icon: 'lock', dest: 'more', always: true, group: 'app', desc: 'The sign-in page', alias: 'login sign in' },
    { key: 'index', file: 'index.html', label: 'All screens', icon: 'grid', dest: 'more', always: true, group: 'app', desc: 'Prototype index of every page', alias: 'index prototype' }
  ]);
  var BYKEY = {}; PAGES.forEach(function (p) { BYKEY[p.key] = p; });
  var GROUPS = [
    { key: 'numbers', title: 'Numbers', phoneOnly: true },
    { key: 'lists', title: 'Lead lists', sub: 'Saved views of Leads' },
    { key: 'team', title: 'Team and money' },
    { key: 'setup', title: 'Setup' },
    { key: 'you', title: 'You' }
  ];
  var DOCK = [
    { key: 'home', label: 'Home', icon: 'home' },
    { key: 'followups', label: 'Follow-ups', icon: 'followups', badge: true },
    { key: 'leads', label: 'Leads', icon: 'users' },
    { key: 'reports', label: 'Reports', icon: 'chart' }
  ];
  var DESTS = { home: 1, followups: 1, leads: 1, reports: 1, more: 1, call: 1 };

  /* ================================================================== data (one shared fake data module: window.HSIM_DATA) */
  function DATA() { return window.HSIM_DATA || {}; }
  function rawPerson(r) {
    var d = DATA(), src = null;
    if (d.personas && d.personas[r]) src = d.personas[r];
    else if (d.people && !Array.isArray(d.people) && d.people[r]) src = d.people[r];
    else if (d.me && d.me[r]) src = d.me[r];
    return src || {};
  }
  function person(r) {
    r = r || role;
    var dp = DEFAULT_PEOPLE[r] || DEFAULT_PEOPLE.owner, s = rawPerson(r);
    var name = s.name || dp.name;
    var owed = s.owed != null ? s.owed : s.due != null ? s.due : null;
    var uidv = s.userId != null ? s.userId : s.id != null ? s.id : null;
    return { role: r, id: uidv, name: name, first: s.first || name.split(' ')[0], label: dp.label, av: s.initials || s.av || initials(name), email: s.email || '', owed: owed };
  }
  function leadsFor(r) {
    var d = DATA(), p = person(r), list;
    /* data.js's own scope rule when it has one (visibleTo: a counsellor reads her own leads + those shared with her) */
    if (typeof d.visibleTo === 'function' && p.id != null) { try { list = d.visibleTo(p.id); } catch (e) { list = null; } }
    var scoped = Array.isArray(list);
    if (!scoped) list = Array.isArray(d.leads) ? d.leads : [];
    return list.map(function (l) {
      var shared = [].concat(l.sharedWith || l.shared || []).map(function (x) { return x && typeof x === 'object' ? x.name : x; });
      return { id: l.id, name: l.name || '', phone: digits(l.phone || l.mobile || ''), stage: l.stage || '', course: l.courseShort || l.course || '',
        owner: l.owner || l.counsellor || l.assignedTo || '', ownerId: l.ownerId, shared: shared, sharedIds: [].concat(l.sharedWithIds || []) };
    }).filter(function (l) {
      if (!l.name) return false;
      if (scoped || r !== 'counsellor') return true;
      if (p.id != null && l.ownerId != null) return l.ownerId === p.id || l.sharedIds.indexOf(p.id) >= 0;
      return !l.owner || l.owner === p.name || l.shared.indexOf(p.name) >= 0;
    });
  }

  /* ================================================================== role state (prototype "Preview as") */
  var role = params.get('as') || store.get('hsim.viewAs', 'owner');
  if (ROLES.indexOf(role) < 0) role = 'owner';
  function canOpen(key, r) {
    r = r || role; var p = BYKEY[key]; if (!p) return false; if (p.always) return true;
    if (p.adminOnly && r === 'counsellor') return false;
    var m = MODULES[r]; return !m || !!m[p.module];
  }
  H.role = function () { return role; };
  H.person = person;
  H.canOpen = canOpen;
  H.pages = PAGES;
  H.nav = PAGES;

  /* ================================================================== state of this page */
  var S = { mounted: false, opts: {}, page: null, dest: 'home', badge: null };
  function fileName() { var f = (location.pathname.split('/').pop() || 'index.html'); return f || 'index.html'; }
  function pageFromUrl() {
    var f = fileName();
    if (f === 'leads.html') { var v = params.get('view'); return v && BYKEY[v] && BYKEY[v].view ? v : 'leads'; }
    for (var i = 0; i < PAGES.length; i++) if (PAGES[i].file === f) return PAGES[i].key;
    return null;
  }
  function href(file) { return file; }   /* every page sits in the same folder as the others */

  /* ================================================================== markup */
  function dockHTML() {
    var p = person();
    return '<nav class="b-dock" aria-label="Main">' +
      '<div class="b-dock__group">' + DOCK.map(function (d) {
        return '<a class="b-dock__btn" href="' + href(BYKEY[d.key].file) + '" data-dest="' + d.key + '" aria-label="' + esc(d.label) + '" data-tip="' + esc(d.label) + '" data-tip-pos="right">' +
          ic(d.icon) + (d.badge ? '<span class="b-badge" data-badge="followups" hidden></span>' : '') + '</a>';
      }).join('') +
      '<span class="b-dock__sep" aria-hidden="true"></span>' +
      '<button class="b-dock__btn" type="button" data-open-more data-dest="more" aria-haspopup="dialog" aria-label="More pages" data-tip="More pages" data-tip-pos="right">' + ic('grid') + '</button>' +
      '</div>' +
      '<button class="b-av" type="button" data-open-account aria-haspopup="menu" aria-expanded="false" aria-label="Account: ' + esc(p.name) + ', ' + esc(p.label) + '" data-tip="' + esc(p.name) + ' · ' + esc(p.label) + '" data-tip-pos="right"><span data-av>' + esc(p.av) + '</span></button>' +
      '</nav>';
  }
  function topHTML() {
    return '<header class="b-top"><div class="b-top__in">' +
      '<div class="b-top__start"><a class="b-logo" href="' + href('home.html') + '" aria-label="HSIM CRM, go to Home"><span class="b-logo__mark" aria-hidden="true">H</span><span class="b-logo__word">HSIM</span></a></div>' +
      '<button class="b-jump" type="button" data-open-palette aria-haspopup="dialog" aria-expanded="false" aria-keyshortcuts="' + (isMac ? 'Meta+K' : 'Control+K') + '">' + ic('search') + '<span class="b-jump__t">Jump to a page, lead or action…</span><kbd class="kbd b-jump__k" aria-hidden="true">' + KBD + '</kbd></button>' +
      '<div class="b-top__end">' +
        '<button class="b-viewas" type="button" data-open-viewas aria-haspopup="menu" aria-expanded="false" data-tip="Prototype only: see the app as each role sees it" data-tip-pos="below">' + ic('eye') + '<span><span class="b-viewas__pre">Preview as </span><b data-role-label>' + esc(person().label) + '</b></span>' + ic('chevron-down', 'ic--sm') + '</button>' +
        '<button class="b-circle" type="button" data-open-bell aria-label="Notifications" data-tip="Notifications" data-tip-pos="below">' + ic('bell') + '<span class="b-dot" data-bell-dot aria-hidden="true" hidden></span></button>' +
        '<a class="btn btn--black b-startcall" href="' + href('calling.html') + '" data-start-calling aria-label="Start calling">' + ic('phone') + '<span>Start calling</span></a>' +
      '</div></div></header>';
  }
  function appbarHTML(o) {
    var p = person();
    return '<header class="b-appbar">' +
      (o.back ? '<button class="b-circle b-appbar__back" type="button" data-back aria-label="Back">' + ic('arrow-left') + '</button>'
        : '<a class="b-logo b-logo--sm" href="' + href('home.html') + '" aria-label="HSIM CRM, go to Home"><span class="b-logo__mark" aria-hidden="true">H</span></a>') +
      '<p class="b-appbar__title" data-apptitle></p>' +
      '<button class="b-circle" type="button" data-open-palette aria-haspopup="dialog" aria-expanded="false" aria-label="Search leads and pages">' + ic('search') + '</button>' +
      '<button class="b-av" type="button" data-open-account aria-haspopup="dialog" aria-label="Account: ' + esc(p.name) + ', previewing as ' + esc(p.label) + '"><span data-av>' + esc(p.av) + '</span></button>' +
      '</header>';
  }
  function tabbarHTML() {
    var t = function (k, label) { return '<a class="b-tab" href="' + href(BYKEY[k].file) + '" data-dest="' + k + '"><span class="b-tab__ic">' + ic(BYKEY[k].icon) + (k === 'followups' ? '<span class="b-badge" data-badge="followups" hidden></span>' : '') + '</span><span class="b-tab__l">' + label + '</span></a>'; };
    return '<nav class="b-tabbar" aria-label="Main">' + t('home', 'Home') + t('followups', 'Follow-ups') +
      '<a class="b-tab b-tab--call" href="' + href('calling.html') + '" data-dest="call" aria-label="Call: start calling"><span class="b-tab__fab">' + ic('phone') + '</span><span class="b-tab__l" aria-hidden="true">Call</span></a>' +
      t('leads', 'Leads') +
      '<button class="b-tab" type="button" data-open-more data-dest="more" aria-haspopup="dialog"><span class="b-tab__ic">' + ic('grid') + '</span><span class="b-tab__l">More</span></button>' +
      '</nav>';
  }
  function crumbsHTML(o) {
    var c = o.crumbs;
    if (!c && o.back) c = [{ label: o.backLabel || 'Back', href: o.back }, { label: o.title }];
    if (!c || !c.length) return '';
    return '<nav class="b-crumbs" aria-label="Breadcrumb">' + c.map(function (x, i) {
      var last = i === c.length - 1;
      if (last || !x.href) return '<span class="b-crumbs__cur" aria-current="page" title="' + esc(x.label) + '">' + esc(x.label) + '</span>';
      return '<a href="' + esc(x.href) + '">' + (i === 0 ? ic('arrow-left') : '') + esc(x.label) + '</a><span class="b-crumbs__sep" aria-hidden="true">/</span>';
    }).join('') + '</nav>';
  }

  /* ================================================================== mount */
  H.mountShell = function (opts) {
    if (S.mounted) return;
    if (!doc.body) { doc.addEventListener('DOMContentLoaded', function () { H.mountShell(opts); }); return; }
    S.mounted = true;
    var o = S.opts = Object.assign({}, opts || {});
    /* back may be a URL string, or { label, href } (as the page specs write it) */
    if (o.back && typeof o.back === 'object') { o.backLabel = o.backLabel || o.back.label; o.back = o.back.href || null; }
    S.page = o.page || pageFromUrl() || (o.active && BYKEY[o.active] ? o.active : null);
    var act = o.active || (S.page && BYKEY[S.page] ? BYKEY[S.page].dest : 'home');
    if (!DESTS[act]) act = BYKEY[act] ? BYKEY[act].dest : 'more';
    S.dest = act;
    if (o.tabs === false) root.classList.add('b-notabs');

    /* the page's content: its <main>, else every body child that is not a script/template */
    var main = $('main', doc.body);
    if (!main) {
      main = doc.createElement('main');
      $$(':scope > *', doc.body).forEach(function (n) { if (!/^(SCRIPT|TEMPLATE|NOSCRIPT)$/.test(n.tagName)) main.appendChild(n); });
      doc.body.appendChild(main);
    }
    var view = doc.createElement('div'); view.className = 'b-view';
    while (main.firstChild) view.appendChild(main.firstChild);
    main.appendChild(view);
    if (!main.id) main.id = 'main';
    main.classList.add('b-main'); main.tabIndex = -1;
    var canvas = doc.createElement('div'); canvas.className = 'b-canvas';
    main.parentNode.insertBefore(canvas, main); canvas.appendChild(main);
    var cr = crumbsHTML(o); if (cr) view.insertAdjacentHTML('afterbegin', cr);

    var wrap = doc.createElement('div');
    wrap.innerHTML = '<a class="skip" href="#' + main.id + '">Skip to content</a>' + topHTML() + appbarHTML(o) + dockHTML() + tabbarHTML();
    var frag = doc.createDocumentFragment(); while (wrap.firstChild) frag.appendChild(wrap.firstChild);
    doc.body.insertBefore(frag, doc.body.firstChild);
    root.classList.add('b-shell'); doc.body.classList.add('b-app');   /* shell markup carries its own svgs: no hydrate of the page */

    var title = o.title || (S.page && BYKEY[S.page] ? BYKEY[S.page].label : 'HSIM CRM');
    var at = $('[data-apptitle]'); if (at) { at.textContent = title; at.title = title; }
    if (!o.keepDocTitle) doc.title = title + ' · HSIM CRM';
    lightDest();
    setBadge(null);
    bellDot();
    roleNote();
    onScroll();
    emit(doc, 'hsim:shell', { active: S.dest, page: S.page });
    var op = params.get('open');
    if (op) setTimeout(function () {
      if (op === 'more') openMore(); else if (op === 'search' || op === 'palette') openPal(); else if (op === 'bell') openBell();
      else if (op === 'acct') openAccount($(isPhone() ? '.b-appbar [data-open-account]' : '.b-dock [data-open-account]'));
      else if (op === 'viewas') openViewAs($(isPhone() ? '.b-appbar [data-open-account]' : '.b-top [data-open-viewas]'));
    }, 60);
  };
  function lightDest() {
    $$('[data-dest]').forEach(function (el) {
      var d = el.getAttribute('data-dest');
      var on = d === S.dest || (d === 'more' && S.dest === 'reports' && !!el.closest('.b-tabbar'));   /* phone: Reports lives in More */
      if (el.tagName === 'A') { if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); }
      else el.classList.toggle('is-current', on);
    });
    $$('[data-start-calling]').forEach(function (a) { if (S.dest === 'call') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  function roleNote() {
    var old = $('.b-rolenote'); if (old) old.remove();
    if (!S.page || canOpen(S.page)) return;
    var p = BYKEY[S.page], view = $('.b-view'); if (!view) return;
    var el = doc.createElement('div'); el.className = 'b-rolenote'; el.setAttribute('role', 'status');
    el.innerHTML = ic('lock') + '<span><b>' + esc(person().label) + 's do not have ' + esc(p.label) + ' on live.</b> It is shown here only because this is a preview.</span>' +
      '<a class="btn btn--sm" href="' + href('home.html') + '">' + ic('home') + 'Go to Home</a>';
    var after = $('.b-crumbs', view);
    if (after) after.insertAdjacentElement('afterend', el); else view.insertBefore(el, view.firstChild);
  }
  function onScroll() { root.classList.toggle('b-scrolled', (window.scrollY || window.pageYOffset || 0) > 2); }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ================================================================== badge, bell */
  function setBadge(n) {
    if (n == null) n = S.badge != null ? S.badge : person().owed;
    $$('[data-badge="followups"]').forEach(function (b) { b.textContent = n > 99 ? '99+' : (n || ''); b.hidden = !n; });
    $$('[data-dest="followups"]').forEach(function (a) {
      var label = 'Follow-ups' + (n ? ', ' + n + ' due' : '');
      a.setAttribute('aria-label', label); if (a.hasAttribute('data-tip')) a.setAttribute('data-tip', label);
    });
  }
  var NOTE_TYPE = { new_lead: ['user-plus', 'blue'], overdue: ['clock', 'bad'], share: ['users', 'orange'], spend_alert: ['rupee', 'warn'], source_error: ['alert', 'bad'], admission: ['cap', 'good'] };
  function notes() {
    var d = DATA(), list = d.notifications, p = person(role);
    /* data.js: notifications(userId) → { items: [{ type, title, body, link, created_at, read_at }] }; a plain array also works */
    if (typeof list === 'function') { try { list = p.id != null ? list(p.id) : []; } catch (e) { list = []; } }
    if (list && !Array.isArray(list) && Array.isArray(list.items)) list = list.items;
    if (!Array.isArray(list)) list = [];
    list = list.map(function (n) {
      var t = NOTE_TYPE[n.type] || [];
      return { icon: n.icon || t[0], tone: n.tone || t[1], title: n.title, sub: n.sub || n.body || '', href: n.href || n.link || '', page: n.page, roles: n.roles,
        read: n.read != null ? n.read : !!n.read_at, at: n.created_at || '' };
    });
    return list.filter(function (n) {
      if (n.roles && n.roles.indexOf(role) < 0) return false;
      if (n.page && BYKEY[n.page] && !canOpen(n.page)) return false;
      return true;
    });
  }
  function bellDot() {
    var n = notes().filter(function (x) { return !x.read; }).length;
    $$('[data-bell-dot]').forEach(function (d) { d.hidden = !n; });
    $$('[data-open-bell]').forEach(function (b) { b.setAttribute('aria-label', 'Notifications' + (n ? ', ' + n + ' new' : '')); });
  }

  /* ================================================================== popover menu (laptop) / sheet menu (phone) */
  var menu = null;
  function closeMenu(refocus) {
    if (!menu) return; var m = menu; menu = null;
    m.el.remove(); m.opener.setAttribute('aria-expanded', 'false');
    doc.removeEventListener('mousedown', m.outside, true);
    if (refocus !== false) try { m.opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  function itemHTML(it, i) {
    var radio = it.checked != null;
    return '<button class="b-mi' + (it.tone ? ' b-mi--' + it.tone : '') + '" type="button" role="' + (radio ? 'menuitemradio' : 'menuitem') + '"' + (radio ? ' aria-checked="' + !!it.checked + '"' : '') + ' data-mi="' + i + '">' +
      '<span class="b-mi__ic">' + ic(it.icon || 'arrow-right') + '</span><span class="b-mi__t">' + esc(it.label) + (it.sub ? '<span class="b-mi__s">' + esc(it.sub) + '</span>' : '') + '</span>' +
      (radio ? '<span class="b-mi__check">' + (it.checked ? ic('check') : '') + '</span>' : '') + '</button>';
  }
  function openMenu(opener, title, items, place) {
    if (menu && menu.opener === opener) { closeMenu(); return; }
    closeMenu(false);
    if (H.tip && H.tip.hide) H.tip.hide();
    if (isPhone() || !opener) {
      var api = H.sheet({ title: title, size: 'sm', body: '<div class="b-menu b-menu--sheet" role="menu" aria-label="' + esc(title) + '">' + items.map(itemHTML).join('') + '</div>' });
      api.el.addEventListener('click', function (e) { var b = e.target.closest('[data-mi]'); if (!b) return; var it = items[+b.getAttribute('data-mi')]; api.close('action'); setTimeout(function () { it.fn(); }, 180); });
      return;
    }
    var el = doc.createElement('div'); el.className = 'b-menu b-menu--pop'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', title);
    el.innerHTML = '<p class="b-menu__h" aria-hidden="true">' + esc(title) + '</p>' + items.map(itemHTML).join('');
    doc.body.appendChild(el);
    var r = opener.getBoundingClientRect(), w = el.offsetWidth, hgt = el.offsetHeight, vw = root.clientWidth, vh = window.innerHeight;
    var left, top;
    if (place === 'right') { left = r.right + 14; top = Math.min(r.bottom - hgt, vh - hgt - 12); }
    else { left = Math.min(Math.max(12, r.right - w), vw - w - 12); top = r.bottom + 8; }
    el.style.left = Math.round(Math.max(12, left)) + 'px'; el.style.top = Math.round(Math.max(12, top)) + 'px';
    opener.setAttribute('aria-expanded', 'true');
    var btns = $$('.b-mi', el);
    btns.forEach(function (b) { b.tabIndex = -1; });
    var focusAt = function (i) { btns[(i + btns.length) % btns.length].focus(); };
    var sel = btns.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; })[0];
    (sel || btns[0]).focus();
    el.addEventListener('keydown', function (e) {
      var i = btns.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(i - 1); }
      else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
      else if (e.key === 'End') { e.preventDefault(); focusAt(-1); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
      else if (e.key === 'Tab') { closeMenu(false); }
    });
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-mi]'); if (!b) return; var it = items[+b.getAttribute('data-mi')]; closeMenu(); it.fn(); });
    var outside = function (e) { if (!el.contains(e.target) && !opener.contains(e.target)) closeMenu(false); };
    doc.addEventListener('mousedown', outside, true);
    menu = { el: el, opener: opener, outside: outside };
  }
  window.addEventListener('resize', function () { closeMenu(false); });
  window.addEventListener('scroll', function () { if (menu) closeMenu(false); }, { passive: true });

  /* ================================================================== Preview as (prototype only) */
  H.setRole = function (r, o) {
    if (ROLES.indexOf(r) < 0 || r === role) return;
    role = r; store.set('hsim.viewAs', r);
    var p = person();
    $$('[data-role-label]').forEach(function (e) { e.textContent = p.label; });
    $$('[data-av]').forEach(function (e) { e.textContent = p.av; });
    $$('.b-dock [data-open-account]').forEach(function (e) { e.setAttribute('aria-label', 'Account: ' + p.name + ', ' + p.label); e.setAttribute('data-tip', p.name + ' · ' + p.label); });
    $$('.b-appbar [data-open-account]').forEach(function (e) { e.setAttribute('aria-label', 'Account: ' + p.name + ', previewing as ' + p.label); });
    S.badge = null; setBadge(null); bellDot(); roleNote();
    emit(doc, 'hsim:role', { role: r, person: p });
    if (!(o && o.silent) && H.toast) H.toast('Previewing as ' + p.label + ' (' + p.name + ')', { type: 'info' });
  };
  function roleItems() {
    return ROLES.map(function (k) {
      var p = person(k);
      return { label: p.label + ' · ' + p.name, sub: k === 'owner' ? 'Every page' : k === 'admin' ? 'Every page except Team live' : 'Her own leads; no admin pages', icon: k === 'counsellor' ? 'user' : 'users', checked: k === role, fn: function () { H.setRole(k); } };
    });
  }
  function openViewAs(opener) { openMenu(opener, 'Preview as', roleItems()); }

  /* ================================================================== account menu */
  function signOut() {
    /* live: sign-out empties the app caches first (pwa.js HSIM_PWA.signOut clears, then opens the sign-in page) */
    var go = function () { if (window.HSIM_PWA && typeof window.HSIM_PWA.signOut === 'function') window.HSIM_PWA.signOut(href('login.html')); else location.href = href('login.html'); };
    if (!H.confirm) { go(); return; }
    H.confirm({ title: 'Log out of HSIM?', text: 'This device forgets your session. Leads are never kept offline after you log out.', ok: 'Log out' }).then(function (y) { if (y) go(); });
  }
  function openAccount(opener) {
    var p = person();
    var items = [{ label: 'Profile', sub: 'Name, password, sign-in', icon: 'user', fn: function () { location.href = href('profile.html'); } }];
    if (!installed()) items.push({ label: 'Install app', sub: 'Open HSIM from its own icon', icon: 'download', fn: openInstall });
    if (isPhone()) items.push({ label: 'Preview as: ' + p.label, sub: 'Prototype only: switch Owner / Admin / Counsellor', icon: 'eye', fn: function () { openViewAs(null); } });
    items.push({ label: 'Log out', icon: 'logout', tone: 'bad', fn: signOut });
    openMenu(isPhone() ? null : opener, p.name + ' · ' + p.label, items, opener && opener.closest('.b-dock') ? 'right' : '');
  }

  /* ================================================================== notifications */
  function noteTime(at) {   /* 'YYYY-MM-DD HH:MM' → '3:50 PM' (12-hour, the owner's rule) */
    var m = /(\d{2}):(\d{2})$/.exec(at || ''); if (!m) return '';
    var h = +m[1]; return ((h % 12) || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM');
  }
  function openBell() {
    var list = notes().slice(0, 30);
    var body = list.length ? '<div class="b-notes">' + list.map(function (n) {
      var tone = /^(bad|good|warn|orange|blue)$/.test(n.tone || '') ? n.tone : 'grey';
      var when = noteTime(n.at), sub = [n.sub, when].filter(Boolean).join(' · ');
      return '<a class="b-note' + (n.read ? '' : ' is-new') + '" href="' + esc(n.href || (n.page && BYKEY[n.page] ? BYKEY[n.page].file : 'home.html')) + '"><span class="icsq icsq--sm icsq--' + tone + '">' + ic(n.icon || 'bell') + '</span><span class="b-note__t"><b>' + esc(n.title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</span>' + ic('chevron-right', 'ic--sm') + '</a>';
    }).join('') + '</div>'
      : '<div class="state-block state-block--empty"><div class="state-ic">' + ic('check', 'state-ic-svg') + '</div><p class="state-title">No new notifications</p><p class="state-text">New leads, overdue follow-ups and admissions show up here.</p></div>';
    H.panel({ title: 'Notifications', sub: list.length ? 'Today' : '', body: body });
  }

  /* ================================================================== More: grouped sheet of every page outside the 4 main ones */
  function openMore() {
    var phone = isPhone();
    var body = GROUPS.map(function (g) {
      if (g.phoneOnly && !phone) return '';
      var ps = PAGES.filter(function (p) { return p.group === g.key && !p.hidden && canOpen(p.key); });
      if (!ps.length) return '';
      return '<section class="b-more__g"><h3 class="b-more__h">' + esc(g.title) + (g.sub ? '<span>' + esc(g.sub) + '</span>' : '') + '</h3><div class="b-more__grid">' + ps.map(function (p) {
        var cur = p.key === S.page;
        var tone = g.key === 'team' ? ' icsq--orange' : g.key === 'setup' ? ' icsq--grey' : g.key === 'you' ? ' icsq--good' : '';
        return '<a class="b-more__item" href="' + href(p.file) + '"' + (cur ? ' aria-current="page"' : '') + '><span class="icsq icsq--sm' + tone + '">' + ic(p.icon) + '</span><span class="b-more__t"><b>' + esc(p.label) + '</b><span>' + esc(p.desc) + '</span></span>' + ic('chevron-right', 'ic--sm b-more__chev') + '</a>';
      }).join('') + '</div></section>';
    }).join('');
    var acct = '<section class="b-more__g"><h3 class="b-more__h">Account</h3><div class="b-more__grid">' +
      (installed() ? '' : '<button class="b-more__item" type="button" data-more-fn="install"><span class="icsq icsq--sm icsq--good">' + ic('download') + '</span><span class="b-more__t"><b>Install app</b><span>Open HSIM from its own icon</span></span>' + ic('chevron-right', 'ic--sm b-more__chev') + '</button>') +
      (phone ? '<button class="b-more__item" type="button" data-more-fn="bell"><span class="icsq icsq--sm icsq--grey">' + ic('bell') + '</span><span class="b-more__t"><b>Notifications</b><span>New leads, overdue calls, admissions</span></span>' + ic('chevron-right', 'ic--sm b-more__chev') + '</button>' : '') +
      '<button class="b-more__item" type="button" data-more-fn="logout"><span class="icsq icsq--sm icsq--bad">' + ic('logout') + '</span><span class="b-more__t"><b>Log out</b><span>' + esc(person().name) + '</span></span>' + ic('chevron-right', 'ic--sm b-more__chev') + '</button>' +
      '</div></section>';
    var rolebox = '<section class="b-more__role" aria-labelledby="b-more-role-h"><h3 class="b-more__h" id="b-more-role-h">Preview as<span>Prototype only</span></h3>' +
      '<div class="seg" role="group" aria-labelledby="b-more-role-h">' + ROLES.map(function (k) { return '<button type="button" data-role="' + k + '" aria-pressed="' + (k === role) + '">' + esc(person(k).label) + '</button>'; }).join('') + '</div>' +
      '<p>See exactly the pages each role has on live.</p></section>';
    var api = H.sheet({ title: 'More', sub: 'Every other page you can open as ' + person().label, size: 'lg', id: 'b-more', body: '<div class="b-more">' + body + acct + rolebox + '</div>' });
    $$('[data-open-more]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var done = function () { $$('[data-open-more]').forEach(function (b) { b.removeAttribute('aria-expanded'); }); doc.removeEventListener('hsim:sheet-close', done); };
    doc.addEventListener('hsim:sheet-close', done);
    api.el.addEventListener('click', function (e) {
      var r = e.target.closest('[data-role]'); if (r) { api.close('action'); setTimeout(function () { H.setRole(r.getAttribute('data-role')); }, 120); return; }
      var f = e.target.closest('[data-more-fn]'); if (!f) return;
      var k = f.getAttribute('data-more-fn'); api.close('action');
      setTimeout(function () { if (k === 'install') openInstall(); else if (k === 'bell') openBell(); else if (k === 'logout') signOut(); }, 180);
    });
  }

  /* ================================================================== Log call (from anywhere) */
  function logCall() {
    if (typeof H.shell.onLogCall === 'function') { H.shell.onLogCall(); return; }
    openPal(null, 'log');
  }

  /* ================================================================== command palette */
  var pal = null;
  function palItems(q, mode) {
    q = (q || '').trim().toLowerCase(); var qd = q.replace(/\D/g, '');
    var leads = leadsFor(role).map(function (l) {
      return { kind: mode === 'log' ? 'Log a call for' : 'Leads', lead: l, label: l.name, sub: fmtPhone(l.phone) + (l.stage ? ' · ' + l.stage : '') + (l.course ? ' · ' + l.course : '') + (role !== 'counsellor' && l.owner ? ' · ' + l.owner : ''),
        go: href('lead.html?id=' + encodeURIComponent(l.id) + (mode === 'log' ? '&log=1' : '')) };
    });
    var hit = function (x) { var hay = (x.label + ' ' + (x.sub || '') + ' ' + (x.alias || '')).toLowerCase(); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); };
    var leadHit = function (x) { return (qd.length >= 3 && x.lead.phone.indexOf(qd) >= 0) || hit(x); };
    if (mode === 'log') return (q ? leads.filter(leadHit) : leads).slice(0, 30);
    var acts = [];
    if (canOpen('calling')) acts.push({ kind: 'Actions', icon: 'phone', label: 'Start calling', sub: 'Call your queue one after another', go: href('calling.html') });
    if (canOpen('lead-new')) acts.push({ kind: 'Actions', icon: 'user-plus', label: 'New lead', sub: 'Short form, duplicate check as you type', go: href('lead-new.html') });
    if (canOpen('lead')) acts.push({ kind: 'Actions', icon: 'note', label: 'Log call', sub: typeof H.shell.onLogCall === 'function' ? 'For the lead on this page' : 'Pick the lead, then log the call', run: logCall, keep: typeof H.shell.onLogCall !== 'function' });
    if (!installed()) acts.push({ kind: 'Actions', icon: 'download', label: 'Install app', sub: 'Open HSIM from its own icon', run: openInstall, alias: 'pwa' });
    acts.push({ kind: 'Actions', icon: 'eye', label: 'Preview as another role', sub: 'Prototype only: Owner, Admin or Counsellor', run: function () { openViewAs(isPhone() ? null : $('.b-top [data-open-viewas]')); } });
    var pages = [];
    PAGES.forEach(function (p) {
      if (p.hidden || !canOpen(p.key)) return;
      pages.push({ kind: p.group === 'app' ? 'App screens' : 'Pages', icon: p.icon, label: p.label, sub: p.desc + (p.live ? ' (was ' + p.live + ')' : ''), alias: (p.alias || '') + ' ' + p.key, go: href(p.file), cur: p.key === S.page });
      if (p.key === 'reports') REPORT_TABS.forEach(function (t) {
        pages.push({ kind: 'Pages', icon: 'chart', label: 'Reports · ' + t.label, sub: t.desc, alias: 'report tab ' + t.k, go: href('reports.html#' + t.k) });
      });
    });
    if (!q) {
      var main = pages.filter(function (x) { return x.kind === 'Pages' && x.label.indexOf('Reports · ') !== 0; });
      return acts.slice(0, 3).concat(main).concat(pages.filter(function (x) { return x.kind === 'App screens'; })).concat(leads.slice(0, 4).map(function (x) { x.kind = 'Leads'; return x; }));
    }
    var starts = function (x) { return x.label.toLowerCase().indexOf(q) === 0 ? 0 : 1; };
    return acts.filter(hit).concat(pages.filter(hit).sort(function (a, b) { return starts(a) - starts(b); })).concat(leads.filter(leadHit).slice(0, 8));
  }
  function buildPal() {
    var el = doc.createElement('div'); el.className = 'b-pal'; el.hidden = true;
    el.innerHTML = '<div class="b-pal__scrim" data-pal-close></div>' +
      '<div class="b-pal__panel" role="dialog" aria-modal="true" aria-label="Jump to a page, lead or action">' +
        '<div class="b-pal__bar"><button class="b-circle b-pal__back" type="button" data-pal-close aria-label="Close search">' + ic('arrow-left') + '</button>' +
          '<span class="b-pal__ic" aria-hidden="true">' + ic('search') + '</span>' +
          '<span class="b-pal__mode" data-pal-mode hidden>Log call<button type="button" data-pal-unmode aria-label="Back to everything">' + ic('close') + '</button></span>' +
          '<input class="b-pal__input" type="text" role="combobox" aria-expanded="true" aria-controls="b-pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="go" aria-label="Jump to a page, lead or action">' +
          '<button class="b-pal__esc" type="button" data-pal-close aria-label="Close">Esc</button></div>' +
        '<div class="b-pal__list" id="b-pal-list" role="listbox" aria-label="Results"></div>' +
        '<div class="b-pal__foot" aria-hidden="true"><span><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> move</span><span><kbd class="kbd">↵</kbd> open</span><span><kbd class="kbd">Esc</kbd> close</span><span class="b-pal__count" data-pal-count></span></div>' +
      '</div>';
    doc.body.appendChild(el);
    pal = { el: el, input: $('.b-pal__input', el), list: $('.b-pal__list', el), items: [], active: 0, ret: null, pushed: false, mode: '' };
    pal.input.addEventListener('input', function () { palRender(); });
    pal.input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palMove(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palMove(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); palRun(pal.active); }
      else if (e.key === 'Backspace' && !pal.input.value && pal.mode) { e.preventDefault(); setMode(''); }
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (pal.mode) setMode(''); else closePal(); }
      else if (e.key === 'Tab') {
        var f = $$('button, input', $('.b-pal__bar', el)).filter(function (n) { return n.offsetParent !== null; });
        var i = f.indexOf(doc.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-pal-unmode]')) { setMode(''); return; }
      if (e.target.closest('[data-pal-close]')) { closePal(); return; }
      var o = e.target.closest('[data-pi]'); if (o) { e.preventDefault(); palRun(+o.getAttribute('data-pi')); }
    });
    el.addEventListener('mousemove', function (e) { var o = e.target.closest('[data-pi]'); if (o && +o.getAttribute('data-pi') !== pal.active) palSet(+o.getAttribute('data-pi'), true); });
  }
  function setMode(m) {
    pal.mode = m || '';
    $('[data-pal-mode]', pal.el).hidden = !pal.mode;
    pal.input.placeholder = pal.mode === 'log' ? 'Type the lead’s name or phone…' : 'Jump to a page, lead or action…';
    pal.input.value = ''; palRender(); pal.input.focus();
  }
  function hl(text, q) {
    var t = esc(text); q = (q || '').trim(); if (!q || q.length < 2) return t;
    var i = text.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return t;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function palRender() {
    var q = pal.input.value; pal.items = palItems(q, pal.mode); pal.active = 0;
    var last = '', html = '';
    pal.items.forEach(function (x, i) {
      if (x.kind !== last) { html += '<p class="b-pal__grp" role="presentation">' + esc(x.kind) + '</p>'; last = x.kind; }
      var inner = '<span class="b-pal__oic' + (x.lead ? ' b-pal__oic--av' : '') + '" aria-hidden="true">' + (x.lead ? esc(initials(x.label)) : ic(x.icon)) + '</span>' +
        '<span class="b-pal__ot"><b>' + hl(x.label, q) + (x.cur ? ' <span class="badge badge--outline">This page</span>' : '') + '</b><span>' + hl(x.sub || '', q) + '</span></span>' +
        '<span class="b-pal__go" aria-hidden="true">' + ic('arrow-right', 'ic--sm') + '</span>';
      html += x.go ? '<a class="b-pal__opt" role="option" id="b-pal-o' + i + '" data-pi="' + i + '" aria-selected="false" href="' + esc(x.go) + '" tabindex="-1">' + inner + '</a>'
        : '<div class="b-pal__opt" role="option" id="b-pal-o' + i + '" data-pi="' + i + '" aria-selected="false">' + inner + '</div>';
    });
    if (!pal.items.length) {
      var dq = q.replace(/\D/g, '');
      html = '<div class="b-pal__empty"><b>Nothing found for “' + esc(q) + '”</b><span>Try a name, a phone number or a page.</span>' +
        (canOpen('lead-new') && q.trim() ? '<a class="btn btn--soft btn--sm" href="' + href('lead-new.html?' + (dq.length >= 6 ? 'phone=' + encodeURIComponent(dq) : 'name=' + encodeURIComponent(q.trim()))) + '">' + ic('plus') + 'Add “' + esc(q.trim()) + '” as a new lead</a>' : '') + '</div>';
    }
    pal.list.innerHTML = html;
    var c = $('[data-pal-count]', pal.el); if (c) c.textContent = pal.items.length ? pal.items.length + ' results' : '';
    if (pal.items.length) palSet(0); else pal.input.removeAttribute('aria-activedescendant');
  }
  function palSet(i, mouse) {
    var opts = $$('.b-pal__opt', pal.list); if (!opts.length) return;
    pal.active = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) { o.setAttribute('aria-selected', k === pal.active ? 'true' : 'false'); });
    pal.input.setAttribute('aria-activedescendant', opts[pal.active].id);
    if (!mouse) { var o = opts[pal.active], lr = pal.list.getBoundingClientRect(), or = o.getBoundingClientRect(); if (or.top < lr.top + 28) pal.list.scrollTop -= (lr.top + 28 - or.top); else if (or.bottom > lr.bottom - 4) pal.list.scrollTop += or.bottom - lr.bottom + 4; }
  }
  function palMove(d) { palSet(pal.active + d); }
  function palRun(i) {
    var x = pal.items[i]; if (!x) return;
    if (x.keep) { x.run(); return; }      /* stays open (e.g. Log call switches the palette to "pick the lead") */
    closePal(true);
    if (x.go) { location.href = x.go; return; }
    setTimeout(function () { x.run(); }, isPhone() ? 180 : 0);
  }
  function openPal(opener, mode) {
    if (!pal) buildPal();
    if (!pal.el.hidden) { if (mode) setMode(mode); pal.input.focus(); return; }
    closeMenu(false);
    if (H.tip && H.tip.hide) H.tip.hide();
    pal.ret = opener || doc.activeElement;
    pal.mode = mode || ''; $('[data-pal-mode]', pal.el).hidden = !pal.mode;
    pal.input.placeholder = pal.mode === 'log' ? 'Type the lead’s name or phone…' : 'Jump to a page, lead or action…';
    pal.input.value = ''; palRender();
    pal.el.hidden = false; void pal.el.offsetWidth; pal.el.classList.add('is-open');
    pal.inerted = $$(':scope > *', doc.body).filter(function (n) { return n !== pal.el && !n.inert && !/^(SCRIPT|TEMPLATE)$/.test(n.tagName) && !n.classList.contains('toasts') && !n.classList.contains('tipbox'); });
    pal.inerted.forEach(function (n) { n.inert = true; });   /* modal: keyboard and screen readers stay inside the palette */
    root.classList.add('b-pal-lock');
    if (isPhone()) { try { history.pushState({ bPal: 1 }, ''); pal.pushed = true; } catch (e) { pal.pushed = false; } }
    setTimeout(function () { pal.input.focus(); }, 30);
    $$('[data-open-palette]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
  }
  var palIgnorePop = 0;
  function closePal(fromRun, fromPop) {
    if (!pal || pal.el.hidden) return;
    pal.el.classList.remove('is-open'); pal.el.hidden = true;
    (pal.inerted || []).forEach(function (n) { n.inert = false; }); pal.inerted = [];
    root.classList.remove('b-pal-lock');
    if (pal.pushed && !fromPop) { pal.pushed = false; palIgnorePop++; try { history.back(); } catch (e) { palIgnorePop--; } }
    pal.pushed = false;
    $$('[data-open-palette]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (!fromRun && pal.ret && pal.ret.focus && doc.contains(pal.ret)) try { pal.ret.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  window.addEventListener('popstate', function () { if (palIgnorePop) { palIgnorePop--; return; } if (pal && !pal.el.hidden) closePal(false, true); });

  /* ================================================================== back (phone app bar) */
  function goBack() {
    var b = S.opts.back; if (!b) return;
    var target; try { target = new window.URL (b, location.href); } catch (e) { location.href = b; return; }
    var ref = null; try { ref = doc.referrer ? new window.URL (doc.referrer) : null; } catch (e) { ref = null; }
    if (ref && ref.origin === location.origin && ref.pathname === target.pathname && history.length > 1) history.back();
    else location.href = target.href;
  }

  /* ================================================================== global wiring */
  doc.addEventListener('click', function (e) {
    var t = e.target, el;
    if (!t.closest) return;
    if ((el = t.closest('[data-open-palette]'))) { e.preventDefault(); openPal(el); return; }
    if ((el = t.closest('[data-open-more]'))) { e.preventDefault(); openMore(); return; }
    if ((el = t.closest('[data-open-viewas]'))) { e.preventDefault(); openViewAs(el); return; }
    if ((el = t.closest('[data-open-account]'))) { e.preventDefault(); openAccount(el); return; }
    if ((el = t.closest('[data-open-bell]'))) { e.preventDefault(); openBell(); return; }
    if ((el = t.closest('[data-back]'))) { e.preventDefault(); goBack(); return; }
    if ((el = t.closest('[data-log-call]')) && !el.hasAttribute('data-sheet')) { e.preventDefault(); logCall(); return; }
  });
  doc.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (pal && !pal.el.hidden) closePal(); else openPal(doc.activeElement); return; }
    var tg = e.target, typing = tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName));
    if (typing || e.metaKey || e.ctrlKey || e.altKey || overlayOpen()) return;
    if (e.key === '/') { e.preventDefault(); openPal(doc.activeElement); }
  });
  function overlayOpen() { return !!(pal && !pal.el.hidden) || !!menu || !!(H.sheetsOpen && H.sheetsOpen() > 0); }
  doc.addEventListener('hsim:bp', function () { closeMenu(false); });

  /* ================================================================== public API */
  H.shell = {
    __v: 'b1',
    pages: PAGES, views: VIEWS, reportTabs: REPORT_TABS, kbd: KBD,
    page: function () { return S.page; },
    setBadge: function (k, n) { if (k !== 'followups') return; S.badge = n; setBadge(n); },
    openMore: openMore, openPalette: function (mode) { openPal(null, mode); }, closePalette: function () { closePal(); },
    openBell: openBell, openAccount: function () { openAccount($(isPhone() ? '.b-appbar [data-open-account]' : '.b-dock [data-open-account]')); },
    openViewAs: function () { openViewAs(isPhone() ? null : $('.b-top [data-open-viewas]')); },
    logCall: logCall,
    onLogCall: null,               /* a page with a current lead sets this to open its own Log call sheet */
    overlayOpen: overlayOpen,
    close: function () { closeMenu(false); closePal(); if (H.sheetsOpen && H.sheetsOpen()) H.closeSheet(); }
  };

  /* no-script mount: <body data-shell-active="followups" data-shell-title="Follow-ups" data-shell-back="home.html" data-shell-tabs="off"> */
  function auto() {
    var b = doc.body; if (S.mounted || !b || !b.hasAttribute('data-shell-active')) return;
    H.mountShell({ active: b.getAttribute('data-shell-active'), title: b.getAttribute('data-shell-title') || undefined, back: b.getAttribute('data-shell-back') || null, tabs: b.getAttribute('data-shell-tabs') !== 'off' });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', auto); else auto();
})();
