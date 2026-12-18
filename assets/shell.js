/* HSIM CRM, direction B "Focus workspace": SHELL (shell.js). app-11dec, 11 Dec 2026. Owner: SHELL + SYSTEM agent.
   Loaded by app.js after core.js, parts.js and data.js. One call per page:
     HSIM.mountShell({ active: 'home'|'followups'|'leads'|'reports'|'more', title, back, crumbs, tabs, page, actions, access })
   Builds the laptop/tablet chrome (floating glass dock, top bar with the Cmd/Ctrl K jump pill, the Demo control, bell,
   Start calling), the phone chrome (app bar with back and page actions, bottom tab bar Home · Follow-ups · Call · Leads ·
   More), the command palette (every page of the final set per role, saved views, Reports tabs, page entries, leads from
   HSIM_DATA, actions), the grouped More sheet, the account menu, the notification centre (§00z) and the ONE collapsed
   Demo control (§00y: role preview + each page's demo states; nothing prototype-only shows in page content).
   Role rules mirror live web/src/components/Sidebar.tsx (can(module) && (!adminOnly || isAdmin)) and the live router:
   a page the role cannot open sends it on (App.tsx RequireAdminModule / RequireModule), it never shows a note.
   Fake data only (window.HSIM_DATA); 12-hour times. See SYSTEM.md. */
(function () {
  'use strict';
  var H = window.HSIM = window.HSIM || {};
  if (H.mountShell && H.shell && H.shell.__v === 'b2') return;
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ic = function (n, c) { return H.icon ? H.icon(n, c) : ''; };
  var isPhone = function () { return H.isPhone ? H.isPhone() : window.matchMedia('(max-width: 767.98px)').matches; };
  var emit = function (el, n, d) { var e; try { e = new CustomEvent(n, { bubbles: true, detail: d }); } catch (x) { e = doc.createEvent('CustomEvent'); e.initCustomEvent(n, true, false, d); } el.dispatchEvent(e); };
  var mkStore = function (kind) {
    return {
      get: function (k, d) { try { var v = window[kind].getItem(k); return v == null ? d : v; } catch (e) { return d; } },
      set: function (k, v) { try { window[kind].setItem(k, v); } catch (e) { /* storage off */ } },
      del: function (k) { try { window[kind].removeItem(k); } catch (e) { /* storage off */ } }
    };
  };
  var store = mkStore('localStorage'), tabStore = mkStore('sessionStorage');
  var readJSON = function (st, k, d) { try { var v = JSON.parse(st.get(k, 'null')); return v == null ? d : v; } catch (e) { return d; } };
  var params = (function () { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } })();
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var KBD = isMac ? '⌘K' : 'Ctrl K';
  /* keyboard hints (⌘K on the search pill, ↑ ↓ ↵ Esc in the search) only where a mouse or trackpad is: a tablet or a
     phone in Chrome "Desktop site" is touch only, with no keyboard to press them on */
  var FINE = !window.matchMedia || window.matchMedia('(any-pointer: fine)').matches;
  var JUMP = 'Jump to a page, lead or action';
  var digits = function (s) { var d = String(s == null ? '' : s).replace(/\D/g, ''); if (d.length > 10 && d.indexOf('91') === 0) d = d.slice(2); return d; };
  var fmtPhone = function (s) { var d = digits(s); return H.fmt && H.fmt.phone ? H.fmt.phone(d) : (d.length === 10 ? '+91 ' + d.slice(0, 5) + ' ' + d.slice(5) : s); };
  var installed = function () { return !!((H.install && H.install.standalone) || root.classList.contains('is-standalone')); };
  var openInstall = function (o) { if (H.install && H.install.open) H.install.open(o); else location.href = 'install.html'; };
  var initials = function (n) { return H.fmt && H.fmt.initials ? H.fmt.initials(n) : String(n || '').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); };
  var t12 = function (hhmm) { var m = /(\d{1,2}):(\d{2})/.exec(hhmm || ''); if (!m) return ''; var h = +m[1]; return ((h % 12) || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); };
  /* self.URL under another name: tools/linkcheck.mjs reads any "url" + "(" in a .js file as a CSS reference */
  var Addr = window.URL;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ================================================================== roles (live rules) */
  /* Base roles are live's three. The Demo control can also preview a fourth person: an admin the owner gave Team live
     to (the "giver", data.js user 3, Manoj Bhatia). HSIM.role() always answers a base role; HSIM.viewAs() says which
     of the four is previewed, and HSIM.person() is that person. */
  var ROLES = ['owner', 'admin', 'counsellor'];
  var BASE = { owner: 'owner', admin: 'admin', giver: 'admin', counsellor: 'counsellor' };
  /* live ROLE_DEFAULT_PERMISSIONS (auth.tsx), used only when data.js is missing: owner = every module; admin = every
     module except team; counsellor = dashboard, leads, pipeline, demo, followups, reports. */
  var MODULES = {
    owner: null,
    admin: { dashboard: 1, leads: 1, pipeline: 1, demo: 1, followups: 1, reports: 1, adspend: 1, import: 1, live: 1, users: 1, settings: 1, emailtemplates: 1, audit: 1, team: 0 },
    counsellor: { dashboard: 1, leads: 1, pipeline: 1, demo: 1, followups: 1, reports: 1, adspend: 0, import: 0, live: 0, users: 0, settings: 0, emailtemplates: 0, audit: 0, team: 0 }
  };
  /* used only when data.js has no personas (the names agree with data.js and DATA.md) */
  var DEFAULT_PEOPLE = {
    owner: { name: 'Rajesh Malik', label: 'Owner' },
    admin: { name: 'Neha Kapoor', label: 'Admin' },
    giver: { name: 'Manoj Bhatia', label: 'Admin · Team live' },
    counsellor: { name: 'Priya Nair', label: 'Counsellor' }
  };

  /* ================================================================== every page of the final set
     dest = which of the 5 destinations lights up (dock / phone tab bar). module + adminOnly = live gate.
     fallback = where live sends someone who cannot open it (App.tsx roleFallback), when they can open that. */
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
    { key: 'followups', file: 'followups.html', label: 'Follow-ups', icon: 'followups', dest: 'followups', module: 'followups', desc: 'Not initiated, due today, overdue and upcoming', alias: 'due overdue snooze reschedule not initiated board' },
    { key: 'leads', file: 'leads.html', label: 'Leads', icon: 'users', dest: 'leads', module: 'leads', desc: 'Every lead, with search, filters and saved views', alias: 'all leads search filter' }
  ].concat(VIEWS.map(function (v) {
    return { key: v.k, file: 'leads.html?view=' + v.k, label: v.label, icon: v.icon, dest: 'leads', module: v.module, group: 'lists', view: v.k, desc: v.desc, alias: v.alias + ' saved view list' };
  })).concat([
    { key: 'pipeline', file: 'leads-board.html', label: 'Board', live: 'Pipeline', icon: 'kanban', dest: 'leads', module: 'pipeline', group: 'lists', desc: 'Leads by stage, as columns (Leads › Board)', alias: 'pipeline board kanban stages columns' },
    { key: 'lead', file: 'lead.html', label: 'Lead', icon: 'user', dest: 'leads', module: 'leads', hidden: true, desc: 'One lead: Overview, Timeline, Details' },
    { key: 'lead-new', file: 'lead-new.html', label: 'New lead', icon: 'user-plus', dest: 'leads', module: 'leads', hidden: true, desc: 'Short form with a duplicate check' },
    { key: 'calling', file: 'calling.html', label: 'Call queue', icon: 'phone', dest: 'call', module: 'leads', group: 'you', desc: 'Call your leads one after another', alias: 'calling queue start calling dialer' },
    { key: 'reports', file: 'reports.html', label: 'Reports', icon: 'chart', dest: 'reports', module: 'reports', group: 'numbers', desc: 'Team, funnel, sources and courses by date', alias: 'analytics numbers' },
    { key: 'team', file: 'team-live.html', label: 'Team live', icon: 'pulse', dest: 'more', module: 'team', adminOnly: true, group: 'team', desc: 'Who is working now, working time, who can give Team live', alias: 'working time staff active idle live tracking givers' },
    { key: 'live', file: 'live-feed.html', label: 'Live Feed', icon: 'live', dest: 'more', module: 'live', group: 'team', desc: 'New leads from each channel, and each connection’s health', alias: 'feed stream' },
    { key: 'ad-spend', file: 'ad-spend.html', label: 'Ad Spend', icon: 'rupee', dest: 'more', module: 'adspend', adminOnly: true, fallback: 'reports', group: 'team', desc: 'What Meta spent per day and month, per page, campaign and ad', alias: 'money facebook meta ads kharcha' },
    { key: 'audit', file: 'activity-log.html', label: 'Activity log', icon: 'history', dest: 'more', module: 'audit', adminOnly: true, group: 'team', desc: 'Who changed what, and when', alias: 'audit history changes' },
    { key: 'users', file: 'users.html', label: 'Users', icon: 'key', dest: 'more', module: 'users', adminOnly: true, group: 'team', desc: 'Staff accounts, roles and page access', alias: 'staff add user edit user roles permissions' },
    { key: 'import', file: 'import.html', label: 'Import', icon: 'import', dest: 'more', module: 'import', group: 'setup', desc: 'Bring leads in from a CSV file', alias: 'import leads csv upload sheet' },
    { key: 'email-templates', file: 'email-templates.html', label: 'Email Templates', icon: 'mail', dest: 'more', module: 'emailtemplates', adminOnly: true, fallback: 'settings', group: 'setup', desc: 'Emails sent to students automatically, each with its own switch', alias: 'email mail template' },
    { key: 'settings', file: 'settings.html', label: 'Settings', icon: 'settings', dest: 'more', module: 'settings', group: 'setup', desc: 'Facebook pages, ad accounts, WhatsApp, sheets, alerts', alias: 'facebook whatsapp ad account verified sms telegram sheet otp email zoho token template' },
    { key: 'profile', file: 'profile.html', label: 'Profile', icon: 'user', dest: 'more', always: true, group: 'you', desc: 'Your name, phone, password and notifications', alias: 'account phone password notifications' },
    { key: 'install', file: 'install.html', label: 'Install app', icon: 'download', dest: 'more', always: true, group: 'app', desc: 'Put HSIM on your phone or laptop, with its own icon', alias: 'install app pwa add to home screen' },
    { key: 'offline', file: 'offline.html', label: 'Offline screen', icon: 'wifi-off', dest: 'more', always: true, group: 'app', desc: 'What staff see with no internet', alias: 'no internet' },
    { key: 'login', file: 'login.html', label: 'Sign-in screen', icon: 'lock', dest: 'more', always: true, group: 'app', desc: 'The sign-in page', alias: 'login sign in' },
    { key: 'index', file: 'index.html', label: 'All screens', icon: 'grid', dest: 'more', always: true, group: 'app', desc: 'Every screen of the new design, for review', alias: 'index screens' }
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
    { key: 'leads', label: 'Leads', icon: 'users', badge: true },
    { key: 'reports', label: 'Reports', icon: 'chart' }
  ];
  var DESTS = { home: 1, followups: 1, leads: 1, reports: 1, more: 1, call: 1 };

  /* ================================================================== data (one shared fake data module: window.HSIM_DATA) */
  function DATA() { return window.HSIM_DATA || {}; }
  function giverUser() {
    var us = DATA().users; if (!Array.isArray(us)) return null;
    for (var i = 0; i < us.length; i++) { var u = us[i], e = u.effective_permissions || {}; if (u.role === 'admin' && u.is_active !== false && e.team) return u; }
    return null;
  }
  function viewsAs() { return giverUser() ? ['owner', 'admin', 'giver', 'counsellor'] : ROLES.slice(); }
  function validAs(v) { return viewsAs().indexOf(v) >= 0; }
  function rawPerson(v) {
    var d = DATA();
    if (v === 'giver') { var g = giverUser(); return g ? { id: g.id, name: g.name, first: g.first, initials: g.initials, email: g.email } : {}; }
    if (d.personas && d.personas[v]) return d.personas[v];
    if (d.people && !Array.isArray(d.people) && d.people[v]) return d.people[v];
    if (d.me && d.me[v]) return d.me[v];
    return {};
  }
  function seesAllOf(id, base) {
    var d = DATA();
    if (typeof d.seesAll === 'function' && id != null) { try { return !!d.seesAll(id); } catch (e) { /* fall through */ } }
    return base !== 'counsellor';
  }
  /* Owed now = overdue + due today, in the same scope as Home and Follow-ups: a counsellor's own leads plus the leads
     shared with her (live followupRepo leadScopeSql); the whole team for owner, admin and a Master counsellor. So the
     Follow-ups badge reads the same number on every page. */
  function owedOf(id, base, fallback) {
    var d = DATA();
    if (id != null && d.followups && typeof d.followups.counts === 'function') {
      try { var c = d.followups.counts(seesAllOf(id, base) ? {} : { user: id, withShared: true }); if (c && c.owed != null) return c.owed; } catch (e) { /* fall through */ }
    }
    return fallback;
  }
  /* the two counts in the menu (owner, 18 Dec), in the person's own scope: Follow-ups = due today, Leads = leads in the
     New stage */
  function menuCounts(id, base) {
    var d = DATA(), out = { due: null, fresh: null };
    if (id == null) return out;
    try { out.due = d.followups.counts(seesAllOf(id, base) ? {} : { user: id, withShared: true }).today; } catch (e) { /* no data on this page */ }
    try { out.fresh = d.visibleTo(id).filter(function (l) { return l.stage === 'New'; }).length; } catch (e) { /* same */ }
    return out;
  }
  function person(v) {
    v = v || viewAs; if (!BASE[v]) v = 'owner';
    var base = BASE[v], dp = DEFAULT_PEOPLE[v] || DEFAULT_PEOPLE.owner, s = rawPerson(v);
    var name = s.name || dp.name;
    var uidv = s.userId != null ? s.userId : s.id != null ? s.id : null;
    var fb = s.owed != null ? s.owed : s.due != null ? s.due : null;
    return { role: base, viewAs: v, id: uidv, name: name, first: s.first || name.split(' ')[0], label: dp.label, av: s.initials || s.av || initials(name), email: s.email || '', owed: owedOf(uidv, base, fb), giver: v === 'giver' };
  }
  function permsOf(v) {
    var base = BASE[v] || v, p = person(v), d = DATA();
    if (base === 'owner') return null;
    if (p.id != null && typeof d.access === 'function') { try { var e = d.access(p.id); if (e && Object.keys(e).length) return e; } catch (x) { /* fall through */ } }
    return MODULES[base] || MODULES.counsellor;
  }
  function leadsFor() {
    var d = DATA(), p = person(), r = BASE[viewAs], list;
    /* data.js's own scope rule when it has one (visibleTo: a counsellor reads her own leads + those shared with her) */
    if (typeof d.visibleTo === 'function' && p.id != null) { try { list = d.visibleTo(p.id); } catch (e) { list = null; } }
    var scoped = Array.isArray(list);
    if (!scoped) list = Array.isArray(d.leads) ? d.leads : [];
    return list.map(function (l) {
      var shared = [].concat(l.sharedWith || l.shared || []).map(function (x) { return x && typeof x === 'object' ? x.name : x; });
      return { id: l.id, name: l.name || '', phone: digits(l.phone || l.mobile || ''), stage: l.stage || '', course: l.courseShort || l.course || '',
        owner: l.owner || l.counsellor || l.assignedTo || '', ownerId: l.ownerId, shared: shared, sharedIds: [].concat(l.sharedWithIds || []),
        open: l.isOpen !== false && !l.is_terminal, due: l.follow_up_at || '', touched: l.last_activity_at || l.created_at || '' };
    }).filter(function (l) {
      if (!l.name) return false;
      if (scoped || r !== 'counsellor') return true;
      if (p.id != null && l.ownerId != null) return l.ownerId === p.id || l.sharedIds.indexOf(p.id) >= 0;
      return !l.owner || l.owner === p.name || l.shared.indexOf(p.name) >= 0;
    });
  }

  /* ================================================================== who is previewed (prototype Demo control)
     Order: ?as= (kept for this browser tab only, so links inside the tab keep it and other tabs are not touched),
     then the Demo control's choice on this device (localStorage hsim.viewAs, which login.html also writes), then owner.
     A tab choice is dropped once the device choice changes after it (a sign-in, or a pick in another tab). */
  function readViewAs() {
    var dev = store.get('hsim.viewAs', 'owner'), q = params.get('as');
    if (validAs(q)) { tabStore.set('hsim.viewAs.tab', JSON.stringify({ as: q, dev: dev })); return q; }
    var t = readJSON(tabStore, 'hsim.viewAs.tab', null);
    if (t && validAs(t.as) && t.dev === dev) return t.as;
    return validAs(dev) ? dev : 'owner';
  }
  var viewAs = readViewAs();
  function canOpen(key, r) {
    var v = r || viewAs, base = BASE[v] || v, p = BYKEY[key]; if (!p) return false; if (p.always) return true;
    if (p.adminOnly && base === 'counsellor') return false;
    if (base === 'owner') return true;
    var m = permsOf(v) || {};
    if (m[p.module] == null) { var dm = MODULES[base] || {}; return !!dm[p.module]; }
    return !!m[p.module];
  }
  H.role = function () { return BASE[viewAs]; };
  H.viewAs = function () { return viewAs; };
  H.person = person;
  H.canOpen = canOpen;
  H.pages = PAGES;
  H.nav = PAGES;

  /* ================================================================== state of this page */
  var S = { mounted: false, opts: {}, page: null, dest: 'home', badge: null, actions: [], backMore: false };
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
          ic(d.icon) + (d.badge ? '<span class="b-badge" data-badge="' + d.key + '" hidden></span>' : '') + '</a>';
      }).join('') +
      '<span class="b-dock__sep" aria-hidden="true"></span>' +
      '<button class="b-dock__btn" type="button" data-open-more data-dest="more" aria-haspopup="dialog" aria-label="More pages" data-tip="More pages" data-tip-pos="right">' + ic('grid') + '</button>' +
      '</div>' +
      '<button class="b-av" type="button" data-open-account aria-haspopup="menu" aria-expanded="false" aria-label="Account: ' + esc(p.name) + ', ' + esc(p.label) + '" data-tip="' + esc(p.name) + ' · ' + esc(p.label) + '" data-tip-pos="right"><span data-av>' + esc(p.av) + '</span></button>' +
      '</nav>';
  }
  function topHTML() {
    return '<header class="b-top"><div class="b-top__in">' +
      '<div class="b-top__start"><a class="b-logo" href="' + href('home.html') + '" aria-label="HSIM CRM, go to Home"><img class="b-logo__img" src="icons/hsim-logo.png" width="102" height="40" alt=""></a></div>' +
      /* the words can be cut on a narrow top bar (768 with a long Preview-as pill): the full words stay in the title */
      '<button class="b-jump" type="button" data-open-palette aria-haspopup="dialog" aria-expanded="false" aria-label="' + JUMP + '" title="' + JUMP + (FINE ? ' (' + KBD + ')' : '') + '" aria-keyshortcuts="' + (isMac ? 'Meta+K' : 'Control+K') + '">' + ic('search') + '<span class="b-jump__t">' + JUMP + '…</span>' + (FINE ? '<kbd class="kbd b-jump__k" aria-hidden="true">' + KBD + '</kbd>' : '') + '</button>' +
      '<div class="b-top__end">' +
        '<button class="b-viewas" type="button" data-open-viewas aria-haspopup="menu" aria-expanded="false" data-tip="Demo: preview the app as each person, or show this page’s other states" data-tip-pos="below">' + ic('eye') + '<span><span class="b-viewas__pre">Preview as </span><b data-role-label>' + esc(person().label) + '</b></span>' + ic('chevron-down', 'ic--sm') + '</button>' +
        '<button class="b-circle" type="button" data-open-bell aria-label="Notifications" data-tip="Notifications" data-tip-pos="below">' + ic('bell') + '<span class="b-badge b-badge--bad" data-bell-count aria-hidden="true" hidden></span></button>' +
        '<a class="btn btn--black b-startcall" href="' + href('calling.html') + '" data-start-calling aria-haspopup="menu" aria-expanded="false" aria-label="Start calling: pick a queue">' + ic('phone') + '<span data-startcall-l>Start calling</span>' + ic('chevron-down', 'ic--sm b-startcall__chev') + '</a>' +
      '</div></div></header>';
  }
  function actionsHTML() {
    return S.actions.map(function (a, i) {
      return '<button class="b-circle b-appbar__act" type="button" data-appact="' + i + '" aria-label="' + esc(a.label || 'More actions') + '"' + (a.haspopup !== false ? ' aria-haspopup="dialog"' : '') + (a.id ? ' id="' + esc(a.id) + '"' : '') + '>' + ic(a.icon || 'dots') + '</button>';
    }).join('');
  }
  function appbarHTML(o) {
    var p = person();
    return '<header class="b-appbar">' +
      (o.back ? '<button class="b-circle b-appbar__back" type="button" data-back aria-label="Back' + (o.backLabel ? ' to ' + esc(o.backLabel) : '') + '">' + ic('arrow-left') + '</button>'
        : '<a class="b-logo b-logo--sm" href="' + href('home.html') + '" aria-label="HSIM CRM, go to Home"><img class="b-logo__img" src="icons/hsim-logo.png" width="102" height="40" alt=""></a>') +
      '<p class="b-appbar__title" data-apptitle></p>' +
      '<span class="b-appbar__acts" data-appacts>' + actionsHTML() + '</span>' +
      '<button class="b-circle" type="button" data-open-palette aria-haspopup="dialog" aria-expanded="false" aria-label="Search leads and pages">' + ic('search') + '</button>' +
      '<button class="b-av" type="button" data-open-account aria-haspopup="dialog" aria-label="Account: ' + esc(p.name) + ', ' + esc(p.label) + '"><span data-av>' + esc(p.av) + '</span></button>' +
      '</header>';
  }
  function tabbarHTML() {
    var t = function (k, label) { return '<a class="b-tab" href="' + href(BYKEY[k].file) + '" data-dest="' + k + '"><span class="b-tab__ic">' + ic(BYKEY[k].icon) + (k === 'followups' || k === 'leads' ? '<span class="b-badge" data-badge="' + k + '" hidden></span>' : '') + '</span><span class="b-tab__l">' + label + '</span></a>'; };
    return '<nav class="b-tabbar" aria-label="Main">' + t('home', 'Home') + t('followups', 'Follow-ups') +
      '<a class="b-tab b-tab--call" href="' + href('calling.html') + '" data-dest="call" data-start-calling aria-haspopup="dialog" aria-label="Call: pick a queue"><span class="b-tab__fab">' + ic('phone') + '</span><span class="b-tab__l" aria-hidden="true">Call</span></a>' +
      t('leads', 'Leads') +
      '<button class="b-tab" type="button" data-open-more data-dest="more" aria-haspopup="dialog"><span class="b-tab__ic">' + ic('grid') + '<span class="b-dot" data-more-dot hidden></span></span><span class="b-tab__l">More</span></button>' +
      '</nav>';
  }
  function crumbsHTML(o) {
    var c = o.crumbs;
    if (!c && o.back) c = [{ label: o.backLabel || 'Back', href: S.backMore ? null : o.back, more: S.backMore }, { label: o.title }];
    if (!c || !c.length) return '';
    return '<nav class="b-crumbs" aria-label="Breadcrumb">' + c.map(function (x, i) {
      var last = i === c.length - 1, sep = '<span class="b-crumbs__sep" aria-hidden="true">/</span>';
      if (!last && x.more) return '<button class="b-crumbs__btn" type="button" data-open-more aria-haspopup="dialog">' + (i === 0 ? ic('arrow-left') : '') + esc(x.label) + '</button>' + sep;
      if (last || !x.href) return '<span class="b-crumbs__cur" aria-current="page" title="' + esc(x.label) + '">' + esc(x.label) + '</span>';
      return '<a href="' + esc(x.href) + '">' + (i === 0 ? ic('arrow-left') : '') + esc(x.label) + '</a>' + sep;
    }).join('') + '</nav>';
  }

  /* ================================================================== access (live router: a closed page sends you on) */
  function pageHandlesAccess() {
    if (S.opts.access === 'page' || (doc.body && doc.body.getAttribute('data-shell-access') === 'page')) return true;
    /* existing page previews of a counsellor who was given the tick in Users */
    if (S.page === 'settings' && params.get('readonly') === '1') return true;
    if (S.page === 'live' && params.get('live') === '1') return true;
    return false;
  }
  function accessTarget(key) {
    var p = BYKEY[key];
    if (p && p.fallback && canOpen(p.fallback)) return p.fallback;
    var order = ['home', 'leads', 'pipeline', 'demo', 'followups', 'reports', 'import', 'live', 'users', 'settings'];   /* live MODULE_HOME */
    for (var i = 0; i < order.length; i++) if (canOpen(order[i])) return order[i];
    return 'profile';
  }
  function leaveIfClosed() {
    if (!S.page || canOpen(S.page) || pageHandlesAccess()) return false;
    var to = accessTarget(S.page), p = person();
    tabStore.set('hsim.redirected', JSON.stringify({ who: p.name, page: BYKEY[S.page].label, to: BYKEY[to].label }));
    root.classList.add('b-leaving');
    var url = BYKEY[to].file; if (params.get('as')) url += (url.indexOf('?') < 0 ? '?' : '&') + 'as=' + encodeURIComponent(viewAs);
    location.replace(href(url));
    return true;
  }
  function arrivedNote() {
    var r = readJSON(tabStore, 'hsim.redirected', null); if (!r) return;
    tabStore.del('hsim.redirected');
    if (H.toast) setTimeout(function () { H.toast(r.who + ' does not have ' + r.page + ', so ' + r.to + ' opened instead.', { type: 'info' }); }, 250);
  }

  /* ================================================================== mount */
  H.mountShell = function (opts) {
    if (S.mounted) return;
    if (!doc.body) { doc.addEventListener('DOMContentLoaded', function () { H.mountShell(opts); }); return; }
    S.mounted = true;
    var o = S.opts = Object.assign({}, opts || {});
    /* a page that names a page of its own to go back to (Activity log for one lead → that lead) keeps it; Home and the
       More screen do not count, they fall under the More rule below */
    var ownBack = !!(o.back && typeof o.back === 'object' && o.back.href && !o.back.more && !/(^|\/)home\.html(\?open=more)?$/.test(String(o.back.href)));
    /* back may be a URL string, { label, href }, 'more' or { label, more: true } (back = the More sheet) */
    if (o.back && typeof o.back === 'object') { o.backLabel = o.backLabel || o.back.label; S.backMore = !!o.back.more; o.back = o.back.href || (S.backMore ? 'more' : null); }
    if (o.back === 'more' || /(^|\/)home\.html\?open=more$/.test(String(o.back || ''))) { S.backMore = true; o.backLabel = o.backLabel || 'More'; }
    S.actions = Array.isArray(o.actions) ? o.actions.slice() : [];
    S.page = o.page || pageFromUrl() || (o.active && BYKEY[o.active] ? o.active : null);
    /* one spelling per page: a title that differs from the registry name only in case uses the registry's. The registry
       names are spelled as each page's H1 and live (Sidebar.tsx / lib/pages.ts): 'Live Feed', 'Ad Spend',
       'Email Templates', 'Import', 'Activity log', 'Team live', and the rest. Two are deliberate redesign names, not
       live's (the entry's live: field keeps live's word, and the palette finds it): Home (live 'Dashboard') and Board
       (live 'Pipeline'; on a laptop its page H1 reads 'Leads' with a List | Board switch, on a phone the app bar says
       'Board'). Renaming either is the owner's call. */
    if (o.title && S.page && BYKEY[S.page] && String(o.title).toLowerCase() === BYKEY[S.page].label.toLowerCase()) o.title = BYKEY[S.page].label;
    var act = o.active || (S.page && BYKEY[S.page] ? BYKEY[S.page].dest : 'home');
    if (!DESTS[act]) act = BYKEY[act] ? BYKEY[act].dest : 'more';
    S.dest = act;
    /* one rule for every page reached from More: its first crumb (laptop) is "More" and opens the More panel in place, and
       the phone's back falls back to More when there is no earlier page of the app to return to */
    if (act === 'more' && o.back && !S.backMore && !ownBack) { S.backMore = true; o.backLabel = 'More'; o.back = 'more'; }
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
    onScroll();
    if (leaveIfClosed()) return;
    labelBack();
    settleTitle();
    arrivedNote();
    scheduleArrival();
    if (S.page === 'home' && isPhone()) { var hd = $('.b-view .b-head'); if (hd && hd.parentNode) nudge(hd.parentNode, hd.nextElementSibling); }
    if (typeof DATA().onChange === 'function') DATA().onChange(function () { setBadge(null); bellDot(); });
    emit(doc, 'hsim:shell', { active: S.dest, page: S.page });
    if (doc.readyState === 'complete') setTimeout(defaultStates, 0); else window.addEventListener('load', function () { setTimeout(defaultStates, 0); });
    var op = params.get('open');
    if (op) setTimeout(function () {
      if (op === 'more') openMore(); else if (op === 'search' || op === 'palette') openPal(); else if (op === 'bell') openBell();
      else if (op === 'acct') openAccount($(isPhone() ? '.b-appbar [data-open-account]' : '.b-dock [data-open-account]'));
      else if (op === 'viewas' || op === 'demo') openDemo($(isPhone() ? '.b-appbar [data-open-account]' : '.b-top [data-open-viewas]'));
      else if (op === 'notify') openTurnOn();
    }, 60);
  };
  function lightDest() {
    $$('[data-dest]').forEach(function (el) {
      var d = el.getAttribute('data-dest');
      var on = d === S.dest || (d === 'more' && S.dest === 'reports' && !!el.closest('.b-tabbar'));   /* phone: Reports lives in More */
      if (el.tagName === 'A') { if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); }
      else el.classList.toggle('is-current', on);
    });
    $$('.b-top [data-start-calling]').forEach(function (a) {
      var on = S.dest === 'call', l = $('[data-startcall-l]', a);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (l) l.textContent = on ? 'Calling' : 'Start calling';   /* "you are here", not a focus-like ring */
      a.setAttribute('aria-label', on ? 'Calling: switch queue' : 'Start calling: pick a queue');
    });
  }
  /* look only: html.b-scrolled (the top bar turns to glass, the first-row card glass fades out), and .is-stuck on a
     sticky .glass-bar--rest once it is stuck under the top/app bar (it is transparent at rest, parts.css) */
  function stuckBars() {
    var bars = document.querySelectorAll('.glass-bar--rest'); if (!bars.length) return;
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i], cs = window.getComputedStyle(b), top = parseFloat(cs.top);
      var on = cs.position === 'sticky' && !isNaN(top) && b.getBoundingClientRect().top <= top + 0.5 && (window.scrollY || 0) > 0;
      if (b.classList.contains('is-stuck') !== on) b.classList.toggle('is-stuck', on);
    }
  }
  function onScroll() { root.classList.toggle('b-scrolled', (window.scrollY || window.pageYOffset || 0) > 2); stuckBars(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', stuckBars, { passive: true });

  /* phone large title: while the page's own big title (.b-head__title) is on screen, the app bar leaves its small title
     out (no title said twice); it fades in once the big one scrolls under the bar (native large-title screens).
     A big title the page keeps for screen readers only (a 1 px off-screen h1, as Call queue and Board do on a phone)
     does not count: then the app bar keeps its small title, so every screen says what it is. */
  var titleObs = null;
  /* opacity is not asked: a page's entrance animation starts its title at opacity 0, and reading that as "no big
     title" showed the small one right above the big one (it stayed, as the observer never fired again) */
  function shownTitle() {
    var big = $('.b-view .b-head__title'); if (!big || big.closest('[hidden]')) return null;
    var r = big.getBoundingClientRect(), cs = window.getComputedStyle(big);
    if (r.width < 4 || r.height < 4 || cs.visibility === 'hidden' || cs.display === 'none') return null;
    if (r.right <= 0 || r.left >= (root.clientWidth || window.innerWidth)) return null;   /* parked off-screen (sr-only) */
    return big;
  }
  function watchTitle() {
    if (titleObs) { titleObs.disconnect(); titleObs = null; }
    var big = shownTitle();
    if (!big) { root.classList.remove('b-bigtitle'); return; }
    var top = function () { var b = $('.b-appbar'); return b ? Math.round(b.getBoundingClientRect().height) : 56; };
    /* the state right now, from where the title is (the observer's first answer can come late or be stale) */
    var br = big.getBoundingClientRect();
    root.classList.toggle('b-bigtitle', br.bottom > top() && br.top < window.innerHeight);
    if (!('IntersectionObserver' in window)) return;
    titleObs = new IntersectionObserver(function (es) {
      var e = es[es.length - 1];
      root.classList.toggle('b-bigtitle', !!e && e.isIntersecting && big.isConnected && shownTitle() === big);
    }, { rootMargin: '-' + top() + 'px 0px 0px 0px', threshold: 0 });
    titleObs.observe(big);
  }
  /* the page draws its head after mountShell (often in the same script, sometimes after fonts or data): look again then */
  function settleTitle() {
    watchTitle();
    setTimeout(watchTitle, 0); setTimeout(watchTitle, 400);
    if (doc.readyState !== 'complete') window.addEventListener('load', function () { watchTitle(); }, { once: true });
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(function () { watchTitle(); }, noop);
  }
  var titleTimer = null, titleW = window.innerWidth;   /* width changes only: a phone's address bar showing or hiding is not one */
  window.addEventListener('resize', function () { if (!S.mounted || window.innerWidth === titleW) return; titleW = window.innerWidth; clearTimeout(titleTimer); titleTimer = setTimeout(watchTitle, 150); });

  /* ================================================================== badge */
  function setBadge(n) {
    var p = person(), c = menuCounts(p.id, p.role), due = n != null ? n : S.badge != null ? S.badge : c.due;
    [['followups', 'Follow-ups', due, ' due today'], ['leads', 'Leads', c.fresh, ' new']].forEach(function (x) {
      var k = x[0], v = x[2];
      $$('[data-badge="' + k + '"]').forEach(function (b) { b.textContent = v > 99 ? '99+' : (v || ''); b.hidden = !v; });
      $$('[data-dest="' + k + '"]').forEach(function (a) {
        var label = x[1] + (v ? ', ' + v + x[3] : '');
        a.setAttribute('aria-label', label); if (a.hasAttribute('data-tip')) a.setAttribute('data-tip', label);
      });
    });
  }

  /* ================================================================== notifications (§00z): bell centre + toasts + Turn on
     NEW on the design (live has the in-app bell and BellToast only; no browser or phone notifications yet).
     The rows come from HSIM_DATA.notifications(userId), the same leads, follow-ups and times every page reads.
     Kind → [icon, tone, the Profile switch that governs it on this device (null = always)] */
  var NOTE_TYPE = {
    new_lead: ['user-plus', 'blue', 'lead'], assigned: ['user-plus', 'blue', 'lead'], re_enquiry: ['refresh', 'blue', 'lead'],   /* a lead coming back = blue (one colour per meaning; orange has none) */
    whatsapp_flow: ['whatsapp', 'good', 'lead'], due_soon: ['timer', 'warn', 'due'], overdue: ['clock', 'bad', 'overdue'],
    demo_soon: ['monitor-play', 'blue', 'visit'], visit_soon: ['map-pin', 'blue', 'visit'], admission: ['cap', 'good', 'admission'],
    import: ['import', 'grey', 'import'], share: ['users', 'blue', null], spend_alert: ['rupee', 'warn', null],
    source_error: ['alert', 'bad', null], test: ['bell', 'blue', null],
    /* the kinds live already sends to the bell (data.js notificationsFor uses live's type names) */
    followup_due: ['clock', 'warn', 'due'], daily_digest: ['calendar', 'blue', 'overdue'], untouched_summary: ['alert', 'warn', null],
    demo_today: ['monitor-play', 'blue', 'visit'], demo_slot_missed: ['monitor-play', 'bad', 'visit'], demo_stalled: ['monitor-play', 'warn', 'visit'],
    source_down: ['alert', 'bad', null], source_ok: ['check-circle', 'good', null], ad_spend_conflict: ['rupee', 'warn', null],
    email: ['mail', 'grey', null], phone: ['phone', 'grey', null]
  };
  var NOTE_MAX = 30;   /* live's feed limit (notificationRepo: 30 rows unless asked) */
  var noop = function () { /* nothing to do */ };
  function uidKey() { var p = person(); return String(p.id != null ? p.id : viewAs); }
  function readTo() { return store.get('hsim.notes.readTo.' + uidKey(), ''); }
  function readIds() { return readJSON(store, 'hsim.notes.readIds.' + uidKey(), []); }
  function pushed() { return readJSON(tabStore, 'hsim.notes.pushed.' + uidKey(), []); }
  function simKey() { return 'hsim.notes.sim.' + uidKey(); }
  function heldKey() { var s = readJSON(tabStore, simKey(), null); return s && !s.done && s.plan && s.plan.held ? s.plan.held : null; }
  function noteKey(n) { return n.id != null ? String(n.id) : (n.type || '') + '|' + (n.created_at || n.at || '') + '|' + (n.title || ''); }
  function noteLink(n) { return n.link || n.href || (n.page && BYKEY[n.page] ? BYKEY[n.page].file : 'home.html'); }
  /* every row this person has: the data rows plus any that arrived in this tab, newest first; held = the row the
     demo arrival is holding back (it "arrives" ~20 s after the first load of the session) */
  function notes(withHeld) {
    var d = DATA(), list = d.notifications, p = person();
    /* data.js: notifications(userId) → { items: [{ id, type, title, body, link, created_at, read_at }] }; a plain array also works */
    if (typeof list === 'function') { try { list = p.id != null ? list(p.id) : []; } catch (e) { list = []; } }
    if (list && !Array.isArray(list) && Array.isArray(list.items)) list = list.items;
    if (!Array.isArray(list)) list = [];
    var to = readTo(), ids = readIds(), held = withHeld ? null : heldKey();
    list = pushed().concat(list).map(function (n) {
      var t = NOTE_TYPE[n.type] || [], at = n.created_at || n.at || '', key = noteKey(n);
      var read = (n.read != null ? n.read : !!n.read_at) || (!!to && !!at && at <= to) || ids.indexOf(key) >= 0;
      return { key: key, type: n.type || 'test', icon: n.icon || t[0], tone: n.tone || t[1], title: n.title, sub: n.sub || n.body || '', href: noteLink(n), page: n.page, roles: n.roles, read: read, at: at };
    });
    return list.filter(function (n) {
      if (held && n.key === held) return false;
      if (n.roles && n.roles.indexOf(BASE[viewAs]) < 0) return false;
      if (n.page && BYKEY[n.page] && !canOpen(n.page)) return false;
      return true;
    }).sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
  }
  function unreadCount() { return notes().slice(0, NOTE_MAX).filter(function (x) { return !x.read; }).length; }
  function bellDot() {
    var n = unreadCount(), txt = n > 9 ? '9+' : String(n);
    $$('[data-bell-count]').forEach(function (d) { d.textContent = n ? txt : ''; d.hidden = !n; });
    $$('[data-more-dot]').forEach(function (d) { d.hidden = !n; });
    $$('[data-open-bell]').forEach(function (b) { b.setAttribute('aria-label', 'Notifications' + (n ? ', ' + n + ' new' : '')); if (b.hasAttribute('data-tip')) b.setAttribute('data-tip', 'Notifications' + (n ? ' · ' + n + ' new' : '')); });
    $$('.b-tabbar [data-open-more]').forEach(function (b) { b.setAttribute('aria-label', 'More' + (n ? ', ' + n + ' new notification' + (n === 1 ? '' : 's') : '')); });
    $$('[data-more-bellcount]').forEach(function (c) { c.textContent = n || ''; c.hidden = !n; });
  }
  function today() { return DATA().TODAY || ''; }
  function whenWords(at) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(at || ''); if (!m) return '';
    var day = m[1] + '-' + m[2] + '-' + m[3], tt = t12(m[4]);
    if (day === today()) return tt;
    var d = DATA(), y = d.util && d.util.addDays ? d.util.addDays(today(), -1) : '';
    if (day === y) return 'Yesterday, ' + tt;
    return (+m[3]) + ' ' + MON[+m[2] - 1] + ', ' + tt;
  }
  function markRead(keys) {
    var ids = readIds(); keys.forEach(function (k) { if (ids.indexOf(k) < 0) ids.push(k); });
    store.set('hsim.notes.readIds.' + uidKey(), JSON.stringify(ids.slice(-200))); bellDot();
  }
  function markAllRead() {
    var all = notes(), max = all.reduce(function (m, n) { return n.at > m ? n.at : m; }, readTo());
    store.set('hsim.notes.readTo.' + uidKey(), max); markRead(all.map(function (n) { return n.key; }));
  }
  function toneOf(n) { return /^(bad|good|warn|blue|teal|violet)$/.test(n.tone || '') ? n.tone : 'grey'; }
  function noteRow(n) {
    var when = whenWords(n.at);
    return '<a class="b-note' + (n.read ? '' : ' is-new') + '" href="' + esc(n.href) + '" data-note="' + esc(n.key) + '">' +
      '<span class="icsq icsq--sm icsq--' + toneOf(n) + '">' + ic(n.icon || 'bell') + '</span>' +
      '<span class="b-note__t"><span class="b-note__top"><b class="b-note__title">' + esc(n.title) + '</b>' +
      (when ? '<span class="b-note__when">' + esc(when) + '</span>' : '') + '</span>' +
      (n.sub ? '<span class="b-note__sub" title="' + esc(n.sub) + '">' + esc(n.sub) + '</span>' : '') + '</span>' +
      (n.read ? '' : '<span class="b-note__dot" aria-hidden="true"></span><span class="sr-only">Unread</span>') + '</a>';
  }
  function bellBody() {
    var list = notes().slice(0, NOTE_MAX), n = list.filter(function (x) { return !x.read; }).length, st = notifyStatus();
    var t = today(), todays = list.filter(function (x) { return x.at.slice(0, 10) === t; }), older = list.filter(function (x) { return x.at.slice(0, 10) !== t; });
    var head = '<div class="b-notes__bar"><span class="b-notes__count">' + (n ? n + ' new' : 'All caught up') + '</span>' +
      (n ? '<button class="btn btn--sm btn--ghost" type="button" data-notes-all>' + ic('check') + 'Mark all read</button>' : '') + '</div>';
    var turn = (st === 'default' || st === 'ios-install' || st === 'off') ?
      '<div class="b-notes__turn"><span class="icsq icsq--sm icsq--blue">' + ic('bell') + '</span><span class="b-note__t"><b>Get these on this device</b><span>Even when HSIM is closed. You choose which ones.</span></span><button class="btn btn--sm btn--soft" type="button" data-notes-turnon>Turn on</button></div>' : '';
    var grp = function (title, arr) { return arr.length ? '<section class="b-notes__g" aria-label="' + title + '"><h3 class="b-notes__h">' + title + '</h3><div class="b-notes">' + arr.map(noteRow).join('') + '</div></section>' : ''; };
    var body = list.length ? grp('Today', todays) + grp('Earlier', older)
      : '<div class="state-block state-block--empty"><div class="state-ic">' + ic('check', 'state-ic-svg') + '</div><p class="state-title">No notifications</p><p class="state-text">New leads, follow-ups due soon and overdue calls show up here.</p></div>';
    return (list.length ? head : '') + turn + body;
  }
  var bellApi = null;
  function refreshBell() { if (!bellApi || !bellApi.el.isConnected) return; var bb = $('[data-bell-body]', bellApi.el); if (bb) bb.innerHTML = bellBody(); }
  function openBell() {
    var api = bellApi = H.panel({ id: 'b-bell', title: 'Notifications', body: '<div class="b-bell" data-bell-body>' + bellBody() + '</div>',
      footer: '<a class="sheet-btn sheet-btn--ghost" href="' + href('profile.html#pf-notif') + '">' + ic('settings') + 'Notification settings</a>' });
    $$('[data-open-bell]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var done = function (e) { if (e.detail && e.detail.id !== 'b-bell') return; if (bellApi === api) bellApi = null; $$('[data-open-bell]').forEach(function (b) { b.removeAttribute('aria-expanded'); }); doc.removeEventListener('hsim:sheet-close', done); };
    doc.addEventListener('hsim:sheet-close', done);
    api.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-notes-all]')) { markAllRead(); refreshBell(); if (H.toast) H.toast('All notifications marked read', { type: 'info' }); var f = $('.b-note', api.el) || $('[data-notes-turnon]', api.el); if (f) f.focus(); return; }
      if (e.target.closest('[data-notes-turnon]')) { api.close('action'); setTimeout(function () { openTurnOn(); }, 200); return; }
      var a = e.target.closest('[data-note]'); if (a) markRead([a.getAttribute('data-note')]);
    });
    return api;
  }

  /* --- this person's notification choices (the same record Profile › My notifications writes) --- */
  var PREF_DEFAULT = { lead: true, due: true, dueMin: 10, overdue: true, overdueAt: '09:00', visit: true, admission: true, import: true, quiet: true, quietFrom: '22:00', quietTo: '08:00' };
  var HOUR_RE = /^([01]\d|2[0-3]):00$/;
  function prefsKey() { return 'hsim.notify.' + uidKey(); }
  function prefsGet() {
    var saved = readJSON(store, prefsKey(), null), p = {};
    Object.keys(PREF_DEFAULT).forEach(function (k) {
      var v = saved && typeof saved === 'object' ? saved[k] : undefined, d = PREF_DEFAULT[k];
      if (typeof d === 'boolean') p[k] = typeof v === 'boolean' ? v : d;
      else if (k === 'dueMin') p[k] = [5, 10, 15].indexOf(v) > -1 ? v : d;
      else p[k] = typeof v === 'string' && HOUR_RE.test(v) ? v : d;
    });
    return p;
  }
  /* only the choices the person made are stored: a choice never made keeps following the default */
  function prefsSet(patch) {
    var saved = readJSON(store, prefsKey(), null); if (!saved || typeof saved !== 'object') saved = {};
    Object.keys(patch || {}).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(PREF_DEFAULT, k)) saved[k] = patch[k]; });
    store.set(prefsKey(), JSON.stringify(saved));
    var out = prefsGet(); emit(doc, 'hsim:notify', { status: notifyStatus(), prefs: out }); return out;
  }
  /* the kinds this person can get (Profile shows the same list): [prefKey, icon, words] */
  function kindsFor() {
    var r = BASE[viewAs], boss = r === 'owner' || r === 'admin', p = prefsGet();
    var k = [['lead', 'user-plus', boss ? 'A new lead comes in' : 'A new lead is given to you'],
      ['due', 'timer', 'A follow-up is due in ' + p.dueMin + ' minutes'],
      ['overdue', 'clock', 'Overdue follow-ups, once a day at ' + t12(p.overdueAt)],
      ['visit', 'monitor-play', 'A demo or visit starts soon']];
    if (boss) k.push(['admission', 'cap', 'An admission is done']);
    if (boss && canOpen('import')) k.push(['import', 'import', 'A CSV import has finished']);
    return k;
  }
  /* quiet hours on the app's clock (data.js NOW) */
  function quietNow(p) {
    if (!p.quiet) return false;
    var now = String(DATA().NOW || '').slice(11, 16); if (!now) { var dt = new Date(); now = (dt.getHours() < 10 ? '0' : '') + dt.getHours() + ':00'; }
    return p.quietFrom <= p.quietTo ? now >= p.quietFrom && now < p.quietTo : now >= p.quietFrom || now < p.quietTo;
  }
  function deviceAllows(type) {
    if (notifyStatus() !== 'granted') return false;
    var p = prefsGet(), k = (NOTE_TYPE[type] || [])[2];
    return (!k || p[k] !== false) && !quietNow(p);
  }

  /* --- device notifications: the browser's own (Notification API + the service worker), no server push --- */
  function isIOS() { var ua = navigator.userAgent || ''; return !!(H.install && H.install.ios) || /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); }
  function notifyStatus() {
    var web = /^https?:$/.test(location.protocol) && (window.isSecureContext !== false);
    if (isIOS() && !installed()) return 'ios-install';
    if (!web || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
    if (Notification.permission === 'granted' && store.get('hsim.notify.device', 'on') === 'off') return 'off';
    return Notification.permission;   /* 'granted' | 'denied' | 'default' */
  }
  function state() {
    var st = notifyStatus(), perm = 'unsupported';
    try { if ('Notification' in window) perm = Notification.permission; } catch (e) { perm = 'unsupported'; }
    return { status: st, on: st === 'granted', permission: perm, supported: st !== 'unsupported', ios: isIOS(), installed: installed(),
      device: store.get('hsim.notify.device', 'on') === 'off' ? 'off' : 'on', unread: unreadCount(), prefs: prefsGet() };
  }
  function absLink(l) { try { return new Addr(l || 'home.html', location.href).href; } catch (e) { return l || 'home.html'; } }
  function showDevice(n) {
    var link = n.link || n.href || 'home.html';
    var opt = { body: n.body || n.sub || '', icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', tag: 'hsim-' + (n.type || 'test') + '-' + (n.id != null ? n.id : n.key || ''), data: { url: absLink(link), link: link } };
    if (!('serviceWorker' in navigator)) return Promise.reject(new Error('no worker'));
    return navigator.serviceWorker.getRegistration().then(function (reg) {
      if (reg && reg.showNotification) return reg.showNotification(n.title, opt);
      return new Promise(function (res, rej) { try { var x = new window.Notification(n.title, opt); x.onclick = function () { window.focus(); location.href = link; }; res(); } catch (e) { rej(e); } });
    });
  }
  /* a believable example of one kind for this person: their newest real row of that kind, else plain words */
  var TEST_WORDS = {
    new_lead: ['New lead', 'A new lead came in from your ads'], due_soon: ['Follow-up due soon', 'A call you planned is due in a few minutes'],
    overdue: ['Overdue follow-ups', 'Your overdue calls for today'], visit_soon: ['Visit soon', 'A campus visit starts in 30 minutes'],
    demo_soon: ['Demo soon', 'A demo class starts in 30 minutes'], admission: ['Admission done', 'A lead was moved to Admission'],
    import: ['CSV import complete', 'The rows you imported are in'], whatsapp_flow: ['WhatsApp Flow lead', 'A student filled the WhatsApp form']
  };
  function sample(kind) {
    var hit = kind ? notes(true).filter(function (n) { return n.type === kind; })[0] : null;
    if (hit) return { type: hit.type, key: hit.key, title: hit.title, body: hit.sub, link: hit.href };
    var w = TEST_WORDS[kind];
    if (w) return { type: kind, title: w[0], body: w[1], link: 'home.html' };
    return { type: 'test', title: 'HSIM CRM', body: 'Notifications are on. New leads and reminders look like this.', link: 'home.html' };
  }
  /* test(kind): a REAL device notification when this device allows them; otherwise the in-app toast */
  function test(kind) {
    var n = sample(typeof kind === 'string' ? kind : null);
    var fin = function (how) { emit(doc, 'hsim:notify-test', { how: how, item: n }); return how; };
    /* the in-app stand-in waits while a sheet or the search is open (banner's own rule), so it never lands on a sheet's
       title or close button; the page that asked (Profile) says what happened in its own line meanwhile */
    if (notifyStatus() !== 'granted') { banner(n); return Promise.resolve(fin('toast')); }
    return showDevice(n).then(function () {
      if (H.toast) H.toast('Test sent. Look for it in this device’s notifications.', { type: 'info' });
      return fin('device');
    }, function () { banner(n); return fin('toast'); });
  }
  function setDevice(on) { store.set('hsim.notify.device', on ? 'on' : 'off'); bellDot(); emit(doc, 'hsim:notify', { status: notifyStatus() }); }

  /* --- the calm explainer: what you will get, then the browser's own question --- */
  function openTurnOn(opts) {
    opts = opts || {};
    var st = notifyStatus(), p = prefsGet(), ks = kindsFor(), on = ks.filter(function (k) { return p[k[0]]; });
    if (!on.length) on = ks;
    var finish = function () { if (typeof opts.onDone === 'function') try { opts.onDone(notifyStatus()); } catch (e) { /* page callback */ } };
    var list = '<ul class="b-kinds">' + on.map(function (k) { return '<li><span class="icsq icsq--sm icsq--blue">' + ic(k[1]) + '</span><span>' + esc(k[2]) + '</span></li>'; }).join('') + '</ul>';
    var note = function (icon, tone, text) { return '<div class="b-notify-note b-notify-note--' + tone + '">' + ic(icon) + '<span>' + text + '</span></div>'; };
    var body, foot;
    if (st === 'granted') { body = note('check-circle', 'good', 'Notifications are on for this device.') + list; foot = '<button class="sheet-btn sheet-btn--ghost" type="button" data-sheet-close>Done</button><button class="sheet-btn sheet-btn--primary" type="button" data-nt="test">' + ic('bell') + 'Send a test</button>'; }
    else if (st === 'denied') { body = note('alert', 'warn', 'This browser has blocked notifications for HSIM. Open the site settings (the icon left of the web address), allow <b>Notifications</b>, then come back here.') + list; foot = '<button class="sheet-btn sheet-btn--primary sheet-btn--block" type="button" data-sheet-close>Got it</button>'; }
    else if (st === 'unsupported') { body = note('info', 'info', 'This browser cannot show notifications. Open HSIM in Chrome, Edge or Safari, or install it from its own icon.'); foot = '<button class="sheet-btn sheet-btn--primary sheet-btn--block" type="button" data-sheet-close>Got it</button>'; }
    else if (st === 'ios-install') { body = note('smartphone', 'info', 'On iPhone, notifications work only in the installed app (iOS 16.4 or later). Add HSIM to your Home Screen first, open it from its icon, then turn them on.') + list; foot = '<button class="sheet-btn sheet-btn--ghost" type="button" data-sheet-close>Not now</button><button class="sheet-btn sheet-btn--primary" type="button" data-nt="install">' + ic('download') + 'How to add</button>'; }
    else if (st === 'off') { body = note('info', 'info', 'Notifications are off on this device. Turn them back on to get these:') + list; foot = '<button class="sheet-btn sheet-btn--ghost" type="button" data-sheet-close>Not now</button><button class="sheet-btn sheet-btn--primary" type="button" data-nt="on">Turn on</button>'; }
    else { body = '<p class="b-notify-lead">HSIM can ping this device, even when the app is closed, for:</p>' + list + '<p class="b-notify-small">Next, your browser asks you to allow them. You can change them or turn them off any time in Profile.</p>'; foot = '<button class="sheet-btn sheet-btn--ghost" type="button" data-sheet-close>Not now</button><button class="sheet-btn sheet-btn--primary" type="button" data-nt="allow">Allow notifications</button>'; }
    var acted = false;
    var api = H.sheet({ id: 'b-notify', title: st === 'granted' ? 'Notifications are on' : 'Turn on notifications', size: 'sm', body: '<div class="b-notify">' + body + '</div>', footer: foot,
      onClose: function () { if (!acted) finish(); } });
    api.el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-nt]'); if (!b) return;
      var k = b.getAttribute('data-nt');
      if (k === 'test') { test(); return; }
      if (k === 'install') { acted = true; api.close('action'); setTimeout(function () { openInstall({ steps: 'ios' }); finish(); }, 200); return; }
      if (k === 'on') { acted = true; setDevice(true); api.close('action'); setTimeout(function () { openTurnOn(opts); }, 220); return; }
      if (k === 'allow') {
        if (b.getAttribute('aria-busy') === 'true') return;
        api.setBusy(b, true);   /* the browser's own question is up; a second tap does nothing */
        var settled = false;
        var after = function (res) {
          if (settled) return; settled = true;
          res = res || (('Notification' in window) ? Notification.permission : 'default');
          acted = true;
          if (res === 'granted') store.set('hsim.notify.device', 'on');
          api.close('action');
          emit(doc, 'hsim:notify', { status: notifyStatus() });
          bellDot(); refreshBell();
          if (res === 'granted') { test(); dropNudges(); finish(); }
          else setTimeout(function () { openTurnOn(opts); }, 220);   /* blocked or dismissed: the sheet says what to do */
        };
        /* requestPermission must run inside this tap; old Safari answers through the callback only */
        try { var pr = Notification.requestPermission(after); if (pr && pr.then) pr.then(after, function () { after(null); }); }
        catch (x) { after(null); }
      }
    });
    return api;
  }

  /* --- in-app arrival toast (live BellToast): a notification that comes in while HSIM is open ---
     Up to 3 stack, newest on top; more than that fold into one "+N more notifications" line that opens the bell
     (live Topbar MAX_TOASTS = 3). Each leaves after 8 s, held while the pointer or focus is on it. While a sheet, a
     dialog, a side panel or the search is open, a new one waits (the bell count updates at once) and shows once they
     close, so it never lands on a sheet's title, its close button or a half-filled form. */
  var NT_MAX = 3, NT_MS = 8000;
  var ntHost = null, ntWait = [], ntExtra = 0;
  function ntRoot() {
    if (!ntHost || !ntHost.isConnected) {
      ntHost = doc.createElement('div'); ntHost.className = 'b-ntoasts'; ntHost.setAttribute('role', 'status'); ntHost.setAttribute('aria-live', 'polite');
      doc.body.appendChild(ntHost);
    }
    return ntHost;
  }
  function ntToasts() { return ntHost ? $$('.b-ntoast:not(.is-out)', ntHost) : []; }
  function ntMore() {
    if (!ntHost) return;
    var m = $('.b-ntoast-more', ntHost);
    if (!ntExtra) { if (m) m.parentNode.removeChild(m); return; }
    if (!m) {
      m = doc.createElement('button'); m.type = 'button'; m.className = 'b-ntoast-more'; ntHost.appendChild(m);
      m.addEventListener('click', function () { ntExtra = 0; ntToasts().forEach(dropToast); ntMore(); openBell(); });
    }
    m.textContent = '+' + ntExtra + ' more notification' + (ntExtra === 1 ? '' : 's');
  }
  function dropToast(t) {
    if (!t || t.classList.contains('is-out')) return;
    clearTimeout(t._timer); t.classList.add('is-out');
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); if (!ntToasts().length) { ntExtra = 0; ntMore(); } }, 180);
  }
  function closeBanner() { ntToasts().forEach(dropToast); ntExtra = 0; ntMore(); }
  function covered() { return !!(H.sheetsOpen && H.sheetsOpen() > 0) || !!(pal && !pal.el.hidden); }
  function banner(n, now) {
    if (!now && covered()) { ntWait.push(n); if (ntWait.length > 10) ntWait.shift(); return null; }
    var host = ntRoot();
    var t = NOTE_TYPE[n.type] || NOTE_TYPE.test, link = n.link || n.href || '', key = n.key || noteKey(n), sub = n.body || n.sub || '';
    var el = doc.createElement('div'); el.className = 'b-ntoast';
    el.innerHTML = '<span class="icsq icsq--sm icsq--' + toneOf({ tone: t[1] }) + '">' + ic(t[0]) + '</span>' +
      '<span class="b-ntoast__t"><b>' + esc(n.title) + '</b>' + (sub ? '<span title="' + esc(sub) + '">' + esc(sub) + '</span>' : '') + '</span>' +
      (link ? '<a class="btn btn--sm btn--soft b-ntoast__go" href="' + esc(link) + '" data-ntoast-open>Open</a>' : '') +
      '<button class="b-circle b-ntoast__x" type="button" aria-label="Close notification">' + ic('close') + '</button>';
    host.insertBefore(el, host.firstChild);   /* newest on top */
    var live = ntToasts();
    if (live.length > NT_MAX) live.slice(NT_MAX).forEach(function (o) { dropToast(o); ntExtra++; });
    ntMore();
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-ntoast-open]')) { markRead([key]); closeBanner(); return; }
      if (e.target.closest('.b-ntoast__x')) dropToast(el);
    });
    var arm = function () { clearTimeout(el._timer); el._timer = setTimeout(function () { dropToast(el); }, NT_MS); };
    el.addEventListener('mouseenter', function () { clearTimeout(el._timer); });
    el.addEventListener('mouseleave', arm);
    el.addEventListener('focusin', function () { clearTimeout(el._timer); });
    el.addEventListener('focusout', function (e) { if (!el.contains(e.relatedTarget)) arm(); });
    arm();
    return el;
  }
  /* the waiting ones come in once the last sheet or the search closes */
  function flushWaiting() {
    if (!ntWait.length || covered()) return;
    var list = ntWait; ntWait = [];
    list.forEach(function (n) { banner(n, true); });
  }
  doc.addEventListener('hsim:sheet-close', function () { setTimeout(flushWaiting, 320); });
  /* arrive: the bell catches up, then a toast (open tab) or a device notification (tab in the background) */
  function arrive(n) {
    bellDot(); refreshBell();
    if (doc.visibilityState === 'hidden' && deviceAllows(n.type)) showDevice(n).catch(noop);
    else if (!(bellApi && bellApi.el.isConnected)) banner(n);   /* the bell is open: the new row shows there */
    emit(doc, 'hsim:notification', { item: n });
  }
  /* push: a new notification while the app is open (kept for this tab) */
  function push(n) {
    n = Object.assign({ type: 'test', created_at: DATA().NOW || '', id: 'p' + Date.now() }, n || {});
    var list = pushed(); list.unshift(n); tabStore.set('hsim.notes.pushed.' + uidKey(), JSON.stringify(list.slice(0, 20)));
    arrive(n);
    return n;
  }
  /* the demo arrival (once per tab session, ~20 s after the first page load; brief §00z). It is always one of this
     person's real bell rows from today, held back until it "arrives", so the toast and the bell say the same words and
     time: a "due soon" reminder when there is one (data.js rings it 10 minutes before the follow-up), else the newest
     unread row. Scheduled roll-ups (the digest, the evening summary, money alerts) never "arrive". */
  var SIM_AFTER = 20000;
  var NOT_ARRIVALS = ['daily_digest', 'untouched_summary', 'ad_spend_conflict', 'spend_alert', 'overdue', 'source_ok'];
  function arrivalPlan() {
    if (person().id == null) return null;
    var t = today(), fresh = notes(true).filter(function (n) { return !n.read && n.at.slice(0, 10) === t && NOT_ARRIVALS.indexOf(n.type) < 0; });
    var lead = fresh.filter(function (n) { return n.type === 'due_soon'; })[0] || fresh[0];
    return lead ? { held: lead.key } : null;
  }
  function scheduleArrival() {
    var k = simKey(), st = readJSON(tabStore, k, null);
    if (st && st.done) return;
    if (!st) {
      var plan = arrivalPlan();
      if (!plan) { tabStore.set(k, JSON.stringify({ done: true })); return; }
      st = { start: Date.now(), plan: plan }; tabStore.set(k, JSON.stringify(st));
      bellDot();
    }
    var uid = uidKey();
    setTimeout(function () {
      if (uidKey() !== uid) return;   /* another person was picked in the Demo control meanwhile */
      var cur = readJSON(tabStore, k, null); if (!cur || cur.done) return;
      tabStore.set(k, JSON.stringify({ done: true }));
      if (cur.plan.item) { push(cur.plan.item); return; }
      var n = notes().filter(function (x) { return x.key === cur.plan.held; })[0];
      if (n) arrive({ key: n.key, type: n.type, title: n.title, body: n.sub, link: n.href });
    }, Math.max(1200, SIM_AFTER - (Date.now() - (st.start || Date.now()))));
  }
  /* Demo control: "Simulate a new notification" — the same facts, at once */
  function simulate() {
    var held = heldKey();
    if (held) { tabStore.set(simKey(), JSON.stringify({ done: true })); var h = notes().filter(function (x) { return x.key === held; })[0]; if (h) { arrive({ key: h.key, type: h.type, title: h.title, body: h.sub, link: h.href }); return h; } }
    var latest = notes().filter(function (n) { return n.type !== 'test'; })[0];
    if (latest) { arrive({ key: latest.key, type: latest.type, title: latest.title, body: latest.sub, link: latest.href }); return latest; }
    return push({ type: 'test', title: 'HSIM CRM', body: 'This is how a new notification arrives while HSIM is open.', link: 'home.html' });
  }
  /* the one-time nudge (phone Home): a small dismissible card, never a nag */
  function dropNudges() { $$('.b-nudge').forEach(function (n) { n.remove(); }); }
  function nudge(host, before) {
    var st = notifyStatus();
    if (!host || !isPhone() || store.get('hsim.notify.nudge', '') === 'done' || ['default', 'ios-install'].indexOf(st) < 0 || $('.b-nudge', host)) return null;
    var el = doc.createElement('div'); el.className = 'b-nudge'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Notifications');
    el.innerHTML = '<span class="icsq icsq--sm icsq--blue">' + ic('bell') + '</span><span class="b-nudge__t"><b>Get reminders on this phone</b><span>Follow-ups due soon and new leads, even when HSIM is closed.</span></span>' +
      '<button class="b-circle b-nudge__x" type="button" aria-label="Not now">' + ic('close') + '</button>' +
      '<button class="btn btn--sm btn--soft b-nudge__on" type="button">Turn on</button>';
    el.addEventListener('click', function (e) {
      if (e.target.closest('.b-nudge__x')) { store.set('hsim.notify.nudge', 'done'); el.remove(); return; }
      if (e.target.closest('.b-nudge__on')) { store.set('hsim.notify.nudge', 'done'); openTurnOn(); el.remove(); }
    });
    if (before === null && arguments.length > 1) host.appendChild(el); else host.insertBefore(el, before && before.parentNode === host ? before : host.firstChild);
    return el;
  }
  H.notify = {
    state: state, status: notifyStatus, turnOn: openTurnOn, test: test,
    prefs: { get: prefsGet, set: prefsSet, kinds: function () { return kindsFor().map(function (k) { return { key: k[0], icon: k[1], label: k[2] }; }); }, defaults: function () { return JSON.parse(JSON.stringify(PREF_DEFAULT)); } },
    push: push, simulate: simulate, nudge: nudge, setDevice: setDevice, list: function () { return notes().slice(0, NOTE_MAX); },
    unread: unreadCount, open: openBell, markAllRead: function () { markAllRead(); refreshBell(); }
  };

  /* ================================================================== popover menu (laptop) / sheet menu (phone)
     items: [{ label, sub, icon, tone, checked, fn }] and { heading: 'Title', sub } rows between groups. */
  var menu = null, menuScrollAt = 0;
  function closeMenu(refocus, why) {
    if (!menu) return; var m = menu; menu = null;
    m.el.remove(); m.opener.setAttribute('aria-expanded', 'false');
    doc.removeEventListener('mousedown', m.outside, true);
    if (refocus !== false) try { m.opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    if (typeof m.onClose === 'function') try { m.onClose(why || 'close'); } catch (e) { setTimeout(function () { throw e; }); }
  }
  /* 'Manoj Bhatia · Admin · Team live': the parts wrap as wholes, and a line never ends or starts on the dot (each part
     after the first carries its dot in a lead-in that the row clips at a line start) */
  var SEP = ' · ';
  function sepHTML(text) {
    var parts = String(text).split(SEP); if (parts.length < 2) return esc(text);
    return '<span style="display:block;clip-path:inset(0)"><span style="display:flex;flex-wrap:wrap;margin-left:-.9em">' + parts.map(function (p) {
      return '<span style="white-space:nowrap;min-width:0"><span aria-hidden="true" style="display:inline-block;width:.9em;text-align:center">·</span>' + esc(p) + '</span>';
    }).join('') + '</span></span>';
  }
  function itemHTML(it, i) {
    if (it.heading) return '<p class="b-menu__h b-menu__h--grp" role="presentation">' + esc(it.heading) + (it.sub ? '<span>' + esc(it.sub) + '</span>' : '') + '</p>';
    var radio = it.checked != null, split = String(it.label).indexOf(SEP) >= 0;
    return '<button class="b-mi' + (it.tone ? ' b-mi--' + it.tone : '') + '" type="button" role="' + (radio ? 'menuitemradio' : 'menuitem') + '"' + (radio ? ' aria-checked="' + !!it.checked + '"' : '') + (it.disabled ? ' disabled aria-disabled="true"' : '') + ' data-mi="' + i + '"' +
      (split ? ' aria-label="' + esc(it.label + (it.sub ? ', ' + it.sub : '')) + '"' : '') + '>' +
      '<span class="b-mi__ic">' + (it.svg || ic(it.icon || 'arrow-right')) + '</span><span class="b-mi__t">' + (split ? sepHTML(it.label) : esc(it.label)) + (it.sub ? '<span class="b-mi__s">' + esc(it.sub) + '</span>' : '') + '</span>' +
      (radio ? '<span class="b-mi__check">' + (it.checked ? ic('check') : '') + '</span>' : '') + '</button>';
  }
  function runItem(it) { if (typeof it.fn === 'function') it.fn(); else if (it.href) location.href = it.href; }
  /* a button in a fixed or sticky bar does not move when the page scrolls */
  function pinned(el) {
    for (var n = el; n && n !== doc.body; n = n.parentElement) { var p = window.getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return true; }
    return false;
  }
  /* sheetOpts: { title, sub, id } for the phone sheet; popSub = a line under the popover's title; onClose(why) when it
     closes in any way */
  function openMenu(opener, title, items, place, sheetOpts) {
    if (menu && menu.opener === opener) { closeMenu(); return null; }
    closeMenu(false);
    if (H.tip && H.tip.hide) H.tip.hide();
    var so = sheetOpts || {};
    if (isPhone() || !opener) {
      var api = H.sheet({ title: so.title || title, sub: so.sub, size: 'sm', id: so.id, onClose: so.onClose, body: '<div class="b-menu b-menu--sheet" role="menu" aria-label="' + esc(so.title || title) + '">' + items.map(itemHTML).join('') + '</div>' });
      api.el.addEventListener('click', function (e) { var b = e.target.closest('[data-mi]'); if (!b || b.disabled) return; var it = items[+b.getAttribute('data-mi')]; api.close('action'); setTimeout(function () { runItem(it); }, 180); });
      return api;
    }
    var el = doc.createElement('div'); el.className = 'b-menu b-menu--pop'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', title);
    el.innerHTML = (title ? '<p class="b-menu__h" aria-hidden="true">' + esc(title) + (so.popSub ? '<span>' + esc(so.popSub) + '</span>' : '') + '</p>' : '') + items.map(itemHTML).join('');
    el._opener = opener;   /* parts.js: an item that opens another menu opens it at this button */
    doc.body.appendChild(el);
    var r = opener.getBoundingClientRect(), w = el.offsetWidth, vw = root.clientWidth, vh = window.innerHeight;
    var left, top, hgt = el.offsetHeight;
    if (place !== 'right' && r.bottom + 8 + hgt > vh - 12 && r.top - 8 - hgt < 12) {
      /* it fits on neither side: scroll the page just enough for it to fit under the button, when the page can and the
         button stays clear of the top bar; else it opens on the roomier side and scrolls inside */
      var need = Math.ceil(r.bottom + 8 + hgt - (vh - 12)), se = doc.scrollingElement || root;
      var room = se.scrollHeight - vh - (window.scrollY || window.pageYOffset || 0), bar = $('.b-top'), barB = bar ? bar.getBoundingClientRect().bottom : 0;
      if (need > 0 && need <= room && r.top - need >= barB + 8 && !pinned(opener)) {
        menuScrollAt = Date.now();
        try { window.scrollTo({ top: (window.scrollY || window.pageYOffset || 0) + need, behavior: 'instant' }); } catch (e) { window.scrollBy(0, need); }
        r = opener.getBoundingClientRect();
      }
    }
    if (place === 'right') { left = r.right + 14; top = Math.min(r.bottom - hgt, vh - hgt - 12); }
    else if (place === 'left') { left = Math.min(Math.max(12, r.left), vw - w - 12); top = r.bottom + 8; }
    else { left = Math.min(Math.max(12, r.right - w), vw - w - 12); top = r.bottom + 8; }
    top = Math.max(12, top);
    if (place !== 'right' && top + hgt > vh - 12) {   /* not enough room below: above when it fits there, else the roomier side */
      var below = vh - 12 - (r.bottom + 8), above = r.top - 8 - 12;
      if (above >= hgt) top = r.top - 8 - hgt;
      else if (above > below) { el.style.maxHeight = above + 'px'; top = 12; }
      else el.style.maxHeight = below + 'px';
    }
    el.style.left = Math.round(Math.max(12, left)) + 'px'; el.style.top = Math.round(top) + 'px';
    opener.setAttribute('aria-expanded', 'true');
    var btns = $$('.b-mi:not([disabled])', el);
    btns.forEach(function (b) { b.tabIndex = -1; });
    var focusAt = function (i) { btns[(i + btns.length) % btns.length].focus(); };
    var sel = btns.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; })[0];
    if (btns.length) (sel || btns[0]).focus();
    el.addEventListener('keydown', function (e) {
      var i = btns.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(i - 1); }
      else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
      else if (e.key === 'End') { e.preventDefault(); focusAt(-1); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
      else if (e.key === 'Tab') { closeMenu(); }   /* focus goes back to the opener first, so Tab carries on from there */
    });
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-mi]'); if (!b || b.disabled) return; var it = items[+b.getAttribute('data-mi')]; closeMenu(true, 'action'); runItem(it); });
    var outside = function (e) { if (!el.contains(e.target) && !opener.contains(e.target)) closeMenu(false); };
    doc.addEventListener('mousedown', outside, true);
    menu = { el: el, opener: opener, outside: outside, onClose: so.onClose };
    return { el: el, close: function () { closeMenu(); } };
  }
  window.addEventListener('resize', function () { closeMenu(false); });
  window.addEventListener('scroll', function () { if (menu && Date.now() - menuScrollAt > 300) closeMenu(false); }, { passive: true });

  /* ================================================================== the Demo control (prototype only, §00y)
     ONE collapsed control: the "Preview as" pill on laptop, the account menu and More on phone. It holds the role
     preview and whatever demo states the page registers with HSIM.demo.add(). Nothing of it shows in page content. */
  var demoSecs = [];
  function refreshViewAs() {
    var p = person();
    $$('[data-role-label]').forEach(function (e) { e.textContent = p.label; });
    $$('[data-av]').forEach(function (e) { e.textContent = p.av; });
    $$('.b-dock [data-open-account]').forEach(function (e) { e.setAttribute('aria-label', 'Account: ' + p.name + ', ' + p.label); e.setAttribute('data-tip', p.name + ' · ' + p.label); });
    $$('.b-appbar [data-open-account]').forEach(function (e) { e.setAttribute('aria-label', 'Account: ' + p.name + ', ' + p.label); });
  }
  H.setRole = function (r, o) {
    if (!validAs(r) || r === viewAs) return;
    viewAs = r; store.set('hsim.viewAs', r); tabStore.set('hsim.viewAs.tab', JSON.stringify({ as: r, dev: r }));
    /* the address says who is previewed, so a reload or Back keeps this person (?as= wins over the saved choice) */
    if (params.get('as')) {
      try { var u = new Addr(location.href); u.searchParams.set('as', r); history.replaceState(history.state, '', u.pathname + u.search + u.hash); if (params.set) params.set('as', r); } catch (e) { /* old browser: the tab choice still holds */ }
    }
    var p = person();
    refreshViewAs();
    S.badge = null; setBadge(null); bellDot();
    if (leaveIfClosed()) return;
    emit(doc, 'hsim:role', { role: BASE[r], viewAs: r, person: p });
    if (!(o && o.silent) && H.toast) H.toast('Previewing as ' + p.name + ' (' + p.label + ')', { type: 'info' });
  };
  function offWords(v) {
    var off = PAGES.filter(function (p) { return !p.hidden && !p.view && !p.always && p.key !== 'calling' && !canOpen(p.key, v); }).map(function (p) { return p.label; });
    return off;
  }
  function roleItems() {
    return viewsAs().map(function (k) {
      var p = person(k), sub;
      if (k === 'owner') sub = 'Every page';
      else if (k === 'counsellor') sub = 'Her own leads and shared ones; no admin pages';
      else { var off = offWords(k); sub = off.length ? 'Every page except ' + off.join(', ') : 'Every page'; if (k === 'giver') sub = 'Has Team live and can give it; ' + (off.length ? 'no ' + off.join(', ') : 'every page'); }
      return { label: p.name + ' · ' + p.label, sub: sub, icon: k === 'counsellor' ? 'user' : k === 'giver' ? 'pulse' : 'users', checked: k === viewAs, fn: function () { H.setRole(k); } };
    });
  }
  function demoItems() {
    var items = [{ heading: 'Preview as' }].concat(roleItems());
    demoSecs.forEach(function (s) {
      if (!s.items || !s.items.length) return;
      items.push({ heading: s.title || 'This page', sub: s.sub });
      s.items.forEach(function (it) { items.push({ label: it.label, sub: it.sub, icon: it.icon || (it.checked != null ? 'layers' : 'arrow-right'), checked: it.checked, disabled: it.disabled, href: it.href, fn: it.fn }); });
    });
    items.push({ heading: 'Notifications', sub: 'Device notifications are new: not on the live CRM yet' });
    items.push({ label: 'Simulate a new notification', sub: 'Arrives as it would while HSIM is open', icon: 'bell', fn: function () { simulate(); } });
    items.push({ label: 'Turn on notifications', sub: 'The explainer staff see', icon: 'smartphone', fn: function () { openTurnOn(); } });
    return items;
  }
  function openDemo(opener) {
    var items = demoItems().slice(1);   /* the popover's own title is the first heading */
    return openMenu(isPhone() ? null : (opener || $('.b-top [data-open-viewas]')), 'Preview as', items, '', { title: 'Preview as', sub: 'Prototype only: see the app as another person, or this page’s other states.', id: 'b-demo' });
  }
  /* every shell page offers its loading, empty, error and offline states in the Demo control, unless the page registered
     its own (HSIM.demo.states or a section with an id starting "state-") or draws its own states (data-state-own).
     Forms and the review screens have none. */
  function defaultStates() {
    if (!S.page || ['login', 'index', 'install', 'offline', 'lead-new', 'profile'].indexOf(S.page) >= 0) return;
    if (demoSecs.some(function (x) { return /^state-/.test(x.id); })) return;
    if ($('main[data-state-own]') || (doc.body && doc.body.hasAttribute('data-state-own'))) return;
    H.demo.states(['loading', 'empty', 'error', 'offline']);
  }
  H.demo = {
    /* HSIM.demo.add({ id, title, sub, items: [{ label, sub, icon, checked, href, fn, disabled }] }) → { update(section), remove() } */
    add: function (sec) {
      if (!sec) return null; sec = Object.assign({}, sec); sec.id = sec.id || 'sec' + (demoSecs.length + 1);
      demoSecs = demoSecs.filter(function (s) { return s.id !== sec.id; }); demoSecs.push(sec);
      emit(doc, 'hsim:demo', { sections: demoSecs.slice() });
      var id = sec.id;
      return { update: function (n) { H.demo.add(Object.assign({}, n || {}, { id: id })); }, remove: function () { H.demo.remove(id); } };
    },
    remove: function (id) { demoSecs = demoSecs.filter(function (s) { return s.id !== id; }); emit(doc, 'hsim:demo', { sections: demoSecs.slice() }); },
    /* HSIM.demo.states(['loading','empty','error','offline'], { param: 'state', labels: {…}, title }) adds a "Page state"
       section whose items reload the page with ?state=<name> (Normal removes it) */
    states: function (names, o) {
      o = o || {}; var param = o.param || 'state', cur = params.get(param) || '';
      var LABEL = Object.assign({ '': 'Normal', loading: 'Loading', empty: 'Empty', error: 'Could not load', offline: 'No internet' }, o.labels || {});
      var toHref = function (v) { var u; try { u = new Addr(location.href); } catch (e) { return '?' + param + '=' + v; } if (v) u.searchParams.set(param, v); else u.searchParams.delete(param); return u.pathname.split('/').pop() + u.search + u.hash; };
      return H.demo.add({ id: o.id || 'state-' + param, title: o.title || 'Page state', items: [''].concat(names || ['loading', 'empty', 'error', 'offline']).map(function (v) { return { label: LABEL[v] || v, checked: cur === v, href: toHref(v) }; }) });
    },
    open: function () { return openDemo(); },
    sections: function () { return demoSecs.slice(); }
  };

  /* ================================================================== account menu */
  function signOut() {
    /* live: sign-out empties the app caches first (pwa.js HSIM_PWA.signOut clears, then opens the sign-in page) */
    var go = function () { if (window.HSIM_PWA && typeof window.HSIM_PWA.signOut === 'function') window.HSIM_PWA.signOut(href('login.html')); else location.href = href('login.html'); };
    if (!H.confirm) { go(); return; }
    /* danger: red like every button that opens it, and focus on Cancel (Profile's own Log out asks the same way) */
    H.confirm({ title: 'Log out of HSIM?', text: 'This device forgets your session. Leads are never kept offline after you log out.', ok: 'Log out', danger: true }).then(function (y) { if (y) go(); });
  }
  function openAccount(opener) {
    var p = person();
    var items = [{ label: 'Profile', sub: 'Name, phone, password, notifications', icon: 'user', fn: function () { location.href = href('profile.html'); } }];
    if (!installed()) items.push({ label: 'Install app', sub: 'Open HSIM from its own icon', icon: 'download', fn: function () { location.href = href('install.html'); } });
    if (isPhone()) items.push({ label: 'Preview as', sub: p.name + ' · roles and page states', icon: 'eye', fn: function () { openDemo(null); } });
    items.push({ label: 'Log out', icon: 'logout', tone: 'bad', fn: signOut });
    openMenu(isPhone() ? null : opener, p.name + ' · ' + p.label, items, opener && opener.closest('.b-dock') ? 'right' : '');
  }

  /* ================================================================== More: grouped sheet of every page outside the 4 main ones */
  function moreItem(inner, cur, attrs, cls) { cls = cls || 'b-more__item'; return attrs.indexOf('href=') === 0 ? '<a class="' + cls + '" ' + attrs + (cur ? ' aria-current="page"' : '') + '>' + inner + '</a>' : '<button class="' + cls + '" type="button" ' + attrs + '>' + inner + '</button>'; }
  function moreInner(icon, tone, title, sub, extra) { return '<span class="icsq icsq--sm' + tone + '">' + ic(icon) + '</span><span class="b-more__t"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' + (extra || '') + ic('chevron-right', 'ic--sm b-more__chev'); }
  /* phone: a compact tools grid (icon over the name, three across) so every page the person can open fits about one
     screen; laptop keeps the rows with a line saying what each page holds */
  function moreTile(icon, tone, title) { return '<span class="icsq icsq--sm' + tone + '">' + ic(icon) + '</span><span class="b-more__tl">' + esc(title) + '</span>'; }
  function openMore() {
    var phone = isPhone(), p0 = person();
    var gridCls = phone ? 'b-more__grid b-more__grid--tiles' : 'b-more__grid';
    var item = function (icon, tone, title, sub, cur, attrs, extra) {
      return phone ? moreItem(moreTile(icon, tone, title) + (extra || ''), cur, attrs + ' title="' + esc(sub) + '"', 'b-more__tile') : moreItem(moreInner(icon, tone, title, sub, extra), cur, attrs);
    };
    var acctItems = (installed() && S.page !== 'install' ? '' : item('download', ' icsq--good', BYKEY.install.label, BYKEY.install.desc, S.page === 'install', 'href="' + href('install.html') + '"')) +
      item('eye', ' icsq--grey', 'Preview as', p0.name + ' · roles and page states', false, 'data-more-fn="demo"') +
      item('logout', ' icsq--bad', 'Log out', p0.name, false, 'data-more-fn="logout"');
    var toneOfGroup = function (k) { return k === 'team' ? ' icsq--teal' : k === 'setup' ? ' icsq--grey' : k === 'you' ? ' icsq--grey' : ''; };
    /* phone groups are fewer, so the grid fits about one screen: Reports leads "Numbers and team", and the account
       actions join "You". Laptop keeps every group, with Account last. */
    var body = GROUPS.map(function (g) {
      if (g.phoneOnly) return '';
      var ps = PAGES.filter(function (p) { return p.group === g.key && !p.hidden && canOpen(p.key); });
      var title = g.title, tiles = ps.map(function (p) { return item(p.icon, toneOfGroup(g.key), p.label, p.desc, p.key === S.page, 'href="' + href(p.file) + '"'); }).join('');
      if (phone && g.key === 'team' && canOpen('reports')) {
        tiles = item(BYKEY.reports.icon, '', BYKEY.reports.label, BYKEY.reports.desc, S.page === 'reports', 'href="' + href(BYKEY.reports.file) + '"') + tiles;
        title = ps.length ? 'Numbers and team' : 'Numbers';
      }
      if (phone && g.key === 'you') tiles += acctItems;
      if (!tiles) return '';
      return '<section class="b-more__g"><h3 class="b-more__h">' + esc(title) + (g.sub && !phone ? '<span>' + esc(g.sub) + '</span>' : '') + '</h3><div class="' + gridCls + '">' + tiles + '</div></section>';
    }).join('');
    var n = unreadCount();
    /* phone: the bell lives here, first (the More tab's red dot points at it) */
    var bell = phone ? '<section class="b-more__g" aria-label="Notifications"><div class="b-more__grid">' +
      moreItem(moreInner('bell', n ? '' : ' icsq--grey', 'Notifications', n ? n + ' new' : 'New leads, follow-ups due soon, overdue calls', n ? '<span class="b-more__count">' + n + '</span>' : ''), false, 'data-more-fn="bell"') + '</div></section>' : '';
    var acct = phone ? '' : '<section class="b-more__g"><h3 class="b-more__h">Account</h3><div class="' + gridCls + '">' + acctItems + '</div></section>';
    var api = H.sheet({ title: 'More', sub: 'Every other page ' + p0.first + ' can open', size: 'lg', id: 'b-more', body: '<div class="b-more' + (phone ? ' b-more--tiles' : '') + '">' + bell + body + acct + '</div>' });
    $$('[data-open-more]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var done = function (e) { if (e.detail && e.detail.id !== 'b-more') return; $$('[data-open-more]').forEach(function (b) { b.removeAttribute('aria-expanded'); }); doc.removeEventListener('hsim:sheet-close', done); };
    doc.addEventListener('hsim:sheet-close', done);
    api.el.addEventListener('click', function (e) {
      var f = e.target.closest('[data-more-fn]'); if (!f) return;
      var k = f.getAttribute('data-more-fn'); api.close('action');
      setTimeout(function () { if (k === 'bell') openBell(); else if (k === 'demo') openDemo(null); else if (k === 'logout') signOut(); }, 180);
    });
    return api;
  }

  /* ================================================================== Log call (from anywhere) */
  function logCall() {
    if (typeof H.shell.onLogCall === 'function') { H.shell.onLogCall(); return; }
    openPal(null, 'log');
  }

  /* ================================================================== Start calling: which queue first (live Dashboard
     chooser; the words are live lib/callDecks CALL_DECKS). Laptop: a popover under the button. Phone: a sheet from the
     Call tab. On the Call queue itself it switches the deck in place. */
  var DECKS = [
    { key: 'followups', label: 'Today’s follow-ups', hint: 'The calls you promised for today', icon: 'calendar' },
    { key: 'hot', label: 'Hot leads', hint: 'Every workable lead, highest score first', icon: 'zap' }
  ];
  function curDeck() {
    if (S.page !== 'calling') return null;
    var b = $('[data-mode][aria-pressed="true"]'); if (b) return b.getAttribute('data-mode');
    return params.get('mode') || null;
  }
  function openCallChooser(opener) {
    var cur = curDeck();
    var items = DECKS.map(function (d) {
      return { label: d.label, sub: d.hint, icon: d.icon, checked: cur ? cur === d.key : undefined, fn: function () {
        var inPage = S.page === 'calling' && $('[data-mode="' + d.key + '"]');
        if (inPage) { if (cur !== d.key) inPage.click(); return; }
        location.href = href('calling.html?mode=' + d.key + (params.get('as') ? '&as=' + encodeURIComponent(viewAs) : ''));
      } };
    });
    return openMenu(isPhone() ? null : opener, 'Start calling', items, '', { title: S.page === 'calling' ? 'Switch queue' : 'Start calling', sub: 'Which calls first?', id: 'b-callpick' });
  }

  /* ================================================================== command palette */
  var pal = null, extraItems = [];
  /* the leads offered before anything is typed: open ones, today's follow-ups first (soonest first), then the most
     recently touched; never closed leads (Admission, Lost) */
  function suggestLeads(list) {
    var t = today();
    var open = list.filter(function (x) { return x.lead.open; });
    var dueToday = open.filter(function (x) { return x.lead.due && x.lead.due.slice(0, 10) === t; }).sort(function (a, b) { return a.lead.due < b.lead.due ? -1 : a.lead.due > b.lead.due ? 1 : 0; });
    var rest = open.filter(function (x) { return dueToday.indexOf(x) < 0; }).sort(function (a, b) { return a.lead.touched < b.lead.touched ? 1 : a.lead.touched > b.lead.touched ? -1 : 0; });
    return dueToday.concat(rest).slice(0, 4);
  }
  /* how well an item matches what was typed: 0 the whole label, 1 the label starts with it, 2 a word of the label starts
     with it, 3 the label contains it, 4 only its alias or its line underneath. Groups are ordered by their best item, so
     "leads" + Enter opens Leads and "follow" + Enter opens Follow-ups, never the Notifications action whose line mentions
     both. */
  function matchScore(x, q) {
    var l = String(x.label || '').toLowerCase();
    if (l === q) return 0;
    if (l.indexOf(q) === 0) return 1;
    if ((' ' + l.replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')).indexOf(' ' + q) >= 0) return 2;
    if (l.indexOf(q) >= 0) return 3;
    return 4;
  }
  function palItems(q, mode) {
    q = (q || '').trim().toLowerCase(); var qd = q.replace(/\D/g, '');
    var leads = leadsFor().map(function (l) {
      return { kind: mode === 'log' ? 'Log a call for' : 'Leads', lead: l, label: l.name, sub: fmtPhone(l.phone) + (l.stage ? ' · ' + l.stage : '') + (l.course ? ' · ' + l.course : '') + (BASE[viewAs] !== 'counsellor' && l.owner ? ' · ' + l.owner : ''),
        go: href('lead.html?id=' + encodeURIComponent(l.id) + (mode === 'log' ? '&log=1' : '')) };
    });
    var hit = function (x) { var hay = (x.label + ' ' + (x.sub || '') + ' ' + (x.alias || '')).toLowerCase(); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); };
    var leadHit = function (x) { return (qd.length >= 3 && x.lead.phone.indexOf(qd) >= 0) || hit(x); };
    if (mode === 'log') return (q ? leads.filter(leadHit) : suggestLeads(leads).concat(leads.filter(function (x) { return suggestLeads(leads).indexOf(x) < 0; }))).slice(0, 30);
    var acts = [];
    if (canOpen('calling')) acts.push({ kind: 'Actions', icon: 'phone', label: 'Start calling', sub: 'Today’s follow-ups or hot leads, one after another', run: function () { openCallChooser(null); }, alias: 'call queue dialer' });
    if (canOpen('lead-new')) acts.push({ kind: 'Actions', icon: 'user-plus', label: 'New lead', sub: 'Short form, duplicate check as you type', go: href('lead-new.html') });
    if (canOpen('lead')) acts.push({ kind: 'Actions', icon: 'note', label: 'Update lead', sub: typeof H.shell.onLogCall === 'function' ? 'For the lead on this page' : 'Pick the lead, then log the call', run: logCall, keep: typeof H.shell.onLogCall !== 'function' });
    acts.push({ kind: 'Actions', icon: 'bell', label: 'Notifications', sub: (unreadCount() ? unreadCount() + ' new · ' : '') + 'New leads, follow-ups due soon, overdue calls', run: openBell, alias: 'bell alerts' });
    if (!installed()) acts.push({ kind: 'Actions', icon: 'download', label: 'Install app', sub: 'Open HSIM from its own icon', run: function () { openInstall(); }, alias: 'pwa' });
    acts.push({ kind: 'Actions', icon: 'eye', label: 'Preview as someone else', sub: 'Prototype only: Owner, Admin, Counsellor, or this page’s states', run: function () { openDemo(isPhone() ? null : $('.b-top [data-open-viewas]')); }, alias: 'demo preview role prototype states' });
    var pages = [];
    PAGES.forEach(function (p) {
      if (p.hidden || !canOpen(p.key)) return;
      pages.push({ kind: p.group === 'app' ? 'App screens' : 'Pages', icon: p.icon, label: p.label, sub: p.desc + (p.live ? ' (was ' + p.live + ')' : ''), alias: (p.alias || '') + ' ' + p.key, go: href(p.file), cur: p.key === S.page });
      if (p.key === 'leads' && BASE[viewAs] !== 'counsellor') {
        /* live counts ?quick= for owner and admin only (Leads › ⋯ › Unassigned / Trash) */
        pages.push({ kind: 'Pages', icon: 'users', label: 'Leads · Unassigned', sub: 'Leads nobody owns yet', alias: 'nobody owns unassigned no owner quick', go: href('leads.html?quick=unassigned') });
        pages.push({ kind: 'Pages', icon: 'trash', label: 'Leads · Trash', sub: 'Deleted leads, to restore', alias: 'deleted restore bin trash quick', go: href('leads.html?quick=deleted') });
      }
      if (p.key === 'reports') REPORT_TABS.forEach(function (t) {
        pages.push({ kind: 'Pages', icon: 'chart', label: 'Reports · ' + t.label, sub: t.desc, alias: 'report tab ' + t.k, go: href('reports.html#' + t.k) });
      });
    });
    var extra = extraItems.filter(function (x) { return !x.page || canOpen(x.page); }).map(function (x) {
      return { kind: x.group || (S.page && BYKEY[S.page] ? BYKEY[S.page].label : 'This page'), icon: x.icon || 'arrow-right', label: x.label, sub: x.sub || x.desc || '', alias: x.alias || '', go: x.href || null, run: x.fn || null };
    });
    if (!q) {
      /* the review-only screens (Offline screen, Sign-in screen, All screens) are found when typed, never offered */
      var main = pages.filter(function (x) { return x.kind === 'Pages' && x.label.indexOf(' · ') < 0; });
      return acts.slice(0, 3).concat(main).concat(suggestLeads(leads).map(function (x) { x.kind = 'Leads'; return x; }));
    }
    var groups = [], byKind = {};
    acts.filter(hit).concat(extra.filter(hit)).concat(pages.filter(hit)).concat(leads.filter(leadHit).slice(0, 8)).forEach(function (x, i) {
      x.score = matchScore(x, q); x.order = i;
      if (!byKind[x.kind]) { byKind[x.kind] = { kind: x.kind, items: [], first: i }; groups.push(byKind[x.kind]); }
      byKind[x.kind].items.push(x);
    });
    groups.forEach(function (g) { g.items.sort(function (a, b) { return a.score - b.score || a.order - b.order; }); g.best = g.items[0].score; });
    groups.sort(function (a, b) { return a.best - b.best || a.first - b.first; });
    return groups.reduce(function (out, g) { return out.concat(g.items); }, []);
  }
  function buildPal() {
    var el = doc.createElement('div'); el.className = 'b-pal'; el.hidden = true;
    el.innerHTML = '<div class="b-pal__scrim" data-pal-close></div>' +
      '<div class="b-pal__panel" role="dialog" aria-modal="true" aria-label="Jump to a page, lead or action">' +
        '<div class="b-pal__bar"><button class="b-circle b-pal__back" type="button" data-pal-close aria-label="Close search">' + ic('arrow-left') + '</button>' +
          '<span class="b-pal__ic" aria-hidden="true">' + ic('search') + '</span>' +
          '<span class="b-pal__mode" data-pal-mode hidden>Update lead<button type="button" data-pal-unmode aria-label="Back to everything">' + ic('close') + '</button></span>' +
          '<input class="b-pal__input" type="text" role="combobox" aria-expanded="true" aria-controls="b-pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="go" aria-label="Jump to a page, lead or action">' +
          '<button class="b-pal__esc" type="button" data-pal-close aria-label="Close">Esc</button></div>' +
        '<div class="b-pal__list" id="b-pal-list" role="listbox" aria-label="Results"></div>' +
        '<div class="b-pal__foot" aria-hidden="true">' + (FINE ? '<span><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> move</span><span><kbd class="kbd">↵</kbd> open</span><span><kbd class="kbd">Esc</kbd> close</span>' : '') + '<span class="b-pal__count" data-pal-count></span></div>' +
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
  /* the longest placeholder that fits the input: on a 320-360 px phone the full one is cut mid-word */
  var PH = { '': [JUMP + '…', 'Search pages and leads…', 'Find a page or lead…', 'Search…'], log: ['Type the lead’s name or phone…', 'Lead’s name or phone…', 'Name or phone…'] };
  var measureCtx = null;
  function fitPlaceholder() {
    if (!pal) return;
    var list = PH[pal.mode] || PH[''], inp = pal.input, cs = window.getComputedStyle(inp);
    var avail = inp.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 2, pick = list[0];
    if (avail > 0) {
      try { measureCtx = measureCtx || doc.createElement('canvas').getContext('2d'); } catch (e) { measureCtx = null; }
      if (measureCtx) {
        measureCtx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        pick = list[list.length - 1];
        for (var i = 0; i < list.length; i++) if (measureCtx.measureText(list[i]).width <= avail) { pick = list[i]; break; }
      }
    }
    inp.placeholder = pick;
  }
  window.addEventListener('resize', function () { if (pal && !pal.el.hidden) fitPlaceholder(); });
  function setMode(m) {
    pal.mode = m || '';
    $('[data-pal-mode]', pal.el).hidden = !pal.mode;
    fitPlaceholder();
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
    var n = pal.items.length, c = $('[data-pal-count]', pal.el); if (c) c.textContent = n ? n + (n === 1 ? ' result' : ' results') : '';
    if (n) palSet(0); else pal.input.removeAttribute('aria-activedescendant');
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
  function palOpener() { return $(isPhone() ? '.b-appbar [data-open-palette]' : '.b-top [data-open-palette]'); }
  /* query (optional): words already typed in, e.g. HSIM.shell.openPalette('', 'install') from a "Show me" link */
  function openPal(opener, mode, query) {
    if (!pal) buildPal();
    if (!pal.el.hidden) { if (mode) setMode(mode); if (query) { pal.input.value = query; palRender(); } pal.input.focus(); return; }
    closeMenu(false);
    if (H.tip && H.tip.hide) H.tip.hide();
    var ret = opener || doc.activeElement;
    pal.ret = ret && ret !== doc.body && ret !== root ? ret : null;   /* ⌘K with nothing focused: focus goes back to the search pill */
    pal.mode = mode || ''; $('[data-pal-mode]', pal.el).hidden = !pal.mode;
    pal.input.value = query ? String(query) : ''; palRender();
    pal.el.hidden = false; void pal.el.offsetWidth; pal.el.classList.add('is-open');
    fitPlaceholder();   /* measured once the search is on screen */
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
    setTimeout(flushWaiting, 200);
    if (fromRun) return;
    var to = pal.ret && pal.ret.focus && doc.contains(pal.ret) && pal.ret.offsetParent !== null ? pal.ret : palOpener();
    if (to) try { to.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  window.addEventListener('popstate', function () { if (palIgnorePop) { palIgnorePop--; return; } if (pal && !pal.el.hidden) closePal(false, true); });

  /* ================================================================== back (phone app bar)
     Back returns to where the person came from, like a phone app: any earlier page of this app in this tab is one
     history step back (Follow-ups → lead → Back = Follow-ups, not Leads). Only with no earlier page of the app (a deep
     link, a fresh tab, a notification) does it go to the page's fixed parent, and then with location.replace so the
     phone's own Back never loops between the two. */
  function appDir() { return location.pathname.replace(/[^\/]*$/, ''); }
  function cameFrom() {
    var ref = null; try { ref = doc.referrer ? new Addr(doc.referrer) : null; } catch (e) { ref = null; }
    if (!ref || ref.origin !== location.origin || ref.pathname.indexOf(appDir()) !== 0) return null;   /* another site, or the other prototype on this origin */
    var f = ref.pathname.slice(appDir().length) || 'index.html';
    if (f === fileName() && ref.search === location.search) return null;   /* a reload of this page */
    if (f === 'login.html' || f === 'offline.html' || !/\.html$/.test(f)) return null;
    var key = null;
    if (f === 'leads.html') { var v = null; try { v = ref.searchParams.get('view'); } catch (e) { v = null; } key = v && BYKEY[v] && BYKEY[v].view ? v : 'leads'; }
    else for (var i = 0; i < PAGES.length; i++) if (PAGES[i].file === f) { key = PAGES[i].key; break; }
    return { file: f, key: key, label: key && BYKEY[key] ? BYKEY[key].label : null };
  }
  function goBack() {
    var from = cameFrom();
    if (from && history.length > 1) { history.back(); return; }
    if (S.backMore) { openMore(); return; }
    var b = S.opts.back; if (!b) return;
    var target; try { target = new Addr(b, location.href); } catch (e) { location.replace(b); return; }
    if (params.get('as') && !target.searchParams.get('as')) target.searchParams.set('as', viewAs);   /* keep the previewed person */
    location.replace(target.href);
  }
  /* the arrow says where it goes: "Back to Follow-ups" when it came from there */
  function labelBack() {
    var btn = $('.b-appbar [data-back]'); if (!btn) return;
    var from = cameFrom(), to = from && history.length > 1 ? from.label : (S.backMore ? 'More' : S.opts.backLabel);
    btn.setAttribute('aria-label', to ? 'Back to ' + to : 'Back');
  }

  /* ================================================================== page actions in the phone app bar */
  function setActions(list) {
    S.actions = Array.isArray(list) ? list.slice() : [];
    var slot = $('[data-appacts]'); if (slot) slot.innerHTML = actionsHTML();
  }

  /* ================================================================== global wiring */
  doc.addEventListener('click', function (e) {
    var t = e.target, el;
    if (!t.closest) return;
    if ((el = t.closest('[data-start-calling]')) && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) { e.preventDefault(); openCallChooser(el.closest('.b-tabbar') ? null : el); return; }
    if ((el = t.closest('[data-open-palette]'))) { e.preventDefault(); openPal(el); return; }
    if ((el = t.closest('[data-open-more]'))) { e.preventDefault(); openMore(); return; }
    if ((el = t.closest('[data-open-viewas]'))) { e.preventDefault(); openDemo(el); return; }
    if ((el = t.closest('[data-open-account]'))) { e.preventDefault(); openAccount(el); return; }
    if ((el = t.closest('[data-open-bell]'))) { e.preventDefault(); openBell(); return; }
    if ((el = t.closest('.b-appbar [data-back]'))) { e.preventDefault(); goBack(); return; }
    if ((el = t.closest('[data-appact]'))) { e.preventDefault(); var a = S.actions[+el.getAttribute('data-appact')]; if (a && typeof (a.fn || a.onClick) === 'function') (a.fn || a.onClick)(el); return; }
    if ((el = t.closest('[data-turn-on-notifications]'))) { e.preventDefault(); openTurnOn(); return; }
    if ((el = t.closest('[data-log-call]')) && !el.hasAttribute('data-sheet')) { e.preventDefault(); logCall(); return; }
  });
  doc.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (pal && !pal.el.hidden) closePal(); else openPal(doc.activeElement); return; }
    var tg = e.target, typing = tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName));
    if (typing || e.metaKey || e.ctrlKey || e.altKey || overlayOpen()) return;
    if (e.key === '/') { e.preventDefault(); openPal(doc.activeElement); }
  });
  function overlayOpen() { return !!(pal && !pal.el.hidden) || !!menu || !!(H.sheetsOpen && H.sheetsOpen() > 0); }
  doc.addEventListener('hsim:bp', function () { closeMenu(false); watchTitle(); });

  /* ================================================================== public API */
  H.shell = {
    __v: 'b2',
    pages: PAGES, views: VIEWS, reportTabs: REPORT_TABS, kbd: KBD,
    page: function () { return S.page; },
    setBadge: function (k, n) { if (k !== 'followups') return; S.badge = n; setBadge(n); },
    openMore: openMore, openPalette: function (mode, query) { openPal(null, mode, query); }, closePalette: function () { closePal(); },
    openBell: openBell, openAccount: function () { openAccount($(isPhone() ? '.b-appbar [data-open-account]' : '.b-dock [data-open-account]')); },
    openViewAs: function () { return openDemo(isPhone() ? null : $('.b-top [data-open-viewas]')); },
    openDemo: function () { return openDemo(isPhone() ? null : $('.b-top [data-open-viewas]')); },
    /* HSIM.shell.menu(opener, title, items) → glass popover under the opener on laptop, a sheet on phone */
    menu: function (opener, title, items, place, opts) { return openMenu(opener, title, items || [], place || '', opts); },
    /* HSIM.shell.addItems([{ label, sub, href, fn, icon, alias, group }]) → palette entries for this page (shown when searching) */
    addItems: function (list) { (Array.isArray(list) ? list : [list]).forEach(function (x) { if (x && x.label) extraItems.push(x); }); },
    setActions: setActions,
    setTitle: function (t) { var at = $('[data-apptitle]'); if (at) { at.textContent = t; at.title = t; } if (!S.opts.keepDocTitle) doc.title = t + ' · HSIM CRM'; },
    refreshTitle: watchTitle,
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
