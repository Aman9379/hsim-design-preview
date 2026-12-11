/* HSIM CRM, direction B "Focus workspace": SHELL script (b-shell.js). 11 Dec 2026.
   Needs core.js and parts.js loaded first (HSIM.icon, toast, tip, tabs, press, sheet, panel, actionSheet, swipe, confirm, install).
   Builds: the floating dock (laptop/tablet), the top bar with the jump pill, the phone app bar + bottom tab bar (raised Call),
   the Cmd/Ctrl K command palette (full-screen search on a phone), the grouped More sheet, View-as preview (Owner/Admin/Counsellor),
   the account menu, notifications, Start calling, and the shared lead sheets (lead quick view, Log call, New lead).
   Routes live in the hash: #/ (Today), #/followups[/overdue|upcoming|done], #/leads[/online-batch|visit-booked|demo|admissions|lost|board],
   #/reports[/team|sources|courses|funnel|calls], #/p/<page> for every other live page. Fake data only, 12-hour times. */
(function () {
  'use strict';
  var H = window.HSIM = window.HSIM || {};
  var B = H.B = H.B || {};
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var esc = function (s) { return H.esc ? H.esc(s) : String(s == null ? '' : s); };
  var ic = function (n, c) { return H.icon(n, c); };
  var isPhone = function () { return H.isPhone ? H.isPhone() : window.matchMedia('(max-width: 767.98px)').matches; };
  var emit = function (el, n, d) { return H.emit ? H.emit(el, n, d) : null; };
  var t12 = function (d) { return H.fmt.time(d); };
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  B.kbd = isMac ? '⌘K' : 'Ctrl K';

  /* ================================================================== people, roles (live rules: Sidebar.tsx + auth.tsx defaults) */
  var PEOPLE = {
    owner: { name: 'Rajesh Malik', first: 'Rajesh', label: 'Owner', av: 'RM', sub: 'Owner · Karnal' },
    admin: { name: 'Neha Kapoor', first: 'Neha', label: 'Admin', av: 'NK', sub: 'Admin · Karnal' },
    counsellor: { name: 'Priya Nair', first: 'Priya', label: 'Counsellor', av: 'PN', sub: 'Counsellor · Karnal' }
  };
  /* owner: everything. admin: everything except Team live (team module is off by default; the owner can tick it).
     counsellor: dashboard, follow-ups, leads (+ saved views), demo, pipeline, reports. adminOnly pages never for a counsellor. */
  var MODULES = {
    owner: null,
    admin: { dashboard: 1, followups: 1, leads: 1, demo: 1, pipeline: 1, reports: 1, adspend: 1, import: 1, live: 1, users: 1, team: 0, emailtemplates: 1, audit: 1, settings: 1 },
    counsellor: { dashboard: 1, followups: 1, leads: 1, demo: 1, pipeline: 1, reports: 1, adspend: 0, import: 0, live: 0, users: 0, team: 0, emailtemplates: 0, audit: 0, settings: 0 }
  };
  /* Every live page (18 in Sidebar.tsx) + Profile + the Calling queue. live = the old menu name. */
  var PAGES = [
    { key: 'home', label: 'Today', live: 'Dashboard', icon: 'home', route: '#/', module: 'dashboard', desc: 'Your next lead, the queue and today’s numbers', alias: 'dashboard home today' },
    { key: 'followups', label: 'Follow-ups', icon: 'followups', route: '#/followups', module: 'followups', desc: 'Due, overdue, upcoming and done', alias: 'due overdue snooze' },
    { key: 'leads', label: 'Leads', icon: 'users', route: '#/leads', module: 'leads', desc: 'Every lead, with search, filters and saved views', alias: 'all leads search' },
    { key: 'online-batch', label: 'Online Batch', icon: 'monitor', route: '#/leads/online-batch', module: 'leads', group: 'lists', desc: 'Leads who want the online batch' },
    { key: 'visit-booked', label: 'Visit Booked', icon: 'map-pin', route: '#/leads/visit-booked', module: 'leads', group: 'lists', desc: 'Waiting list of booked campus visits', alias: 'visits' },
    { key: 'demo', label: 'Demo', icon: 'monitor-play', route: '#/leads/demo', module: 'demo', group: 'lists', desc: 'Demo classes booked and pending' },
    { key: 'admissions', label: 'Admissions', icon: 'cap', route: '#/leads/admissions', module: 'leads', group: 'lists', desc: 'Leads who took admission', alias: 'won' },
    { key: 'lost', label: 'Lost', icon: 'x-circle', route: '#/leads/lost', module: 'leads', group: 'lists', desc: 'Closed as lost, with the reason' },
    { key: 'pipeline', label: 'Pipeline', icon: 'kanban', route: '#/leads/board', module: 'pipeline', group: 'lists', desc: 'Board of leads by stage (Leads › Board)', alias: 'board kanban' },
    { key: 'reports', label: 'Reports', icon: 'chart', route: '#/reports', module: 'reports', desc: 'Team, sources, courses, funnel and calls by date', alias: 'analytics' },
    { key: 'team', label: 'Team live', icon: 'pulse', route: '#/p/team', module: 'team', adminOnly: true, group: 'team', desc: 'Who is calling, idle or offline right now' },
    { key: 'live', label: 'Live Feed', icon: 'live', route: '#/p/live', module: 'live', group: 'team', desc: 'Every new lead and call as it happens' },
    { key: 'ad-spend', label: 'Ad Spend', icon: 'rupee', route: '#/p/ad-spend', module: 'adspend', adminOnly: true, group: 'team', desc: 'Spend per page and ad account, cost per lead', alias: 'money facebook ads kharcha' },
    { key: 'audit', label: 'Activity log', icon: 'history', route: '#/p/audit', module: 'audit', adminOnly: true, group: 'team', desc: 'Who changed what, and when', alias: 'audit' },
    { key: 'users', label: 'Users', icon: 'key', route: '#/p/users', module: 'users', adminOnly: true, group: 'team', desc: 'Staff accounts, roles and page access', alias: 'staff' },
    { key: 'import', label: 'Import', icon: 'import', route: '#/p/import', module: 'import', group: 'setup', desc: 'Bring leads in from a CSV file or sheet', alias: 'csv upload' },
    { key: 'email-templates', label: 'Email Templates', icon: 'mail', route: '#/p/email-templates', module: 'emailtemplates', adminOnly: true, group: 'setup', desc: 'Saved emails you send to leads' },
    { key: 'settings', label: 'Settings', icon: 'settings', route: '#/p/settings', module: 'settings', group: 'setup', desc: 'Facebook pages, WhatsApp, ad accounts, stages' },
    { key: 'calling', label: 'Calling queue', icon: 'phone', route: '#/p/calling', always: true, group: 'you', desc: 'Call your leads one after another', alias: 'start calling dialer' },
    { key: 'profile', label: 'Profile', icon: 'user', route: '#/p/profile', always: true, group: 'you', desc: 'Your name, password and sign-in', alias: 'account password' }
  ];
  var BYKEY = {}; PAGES.forEach(function (p) { BYKEY[p.key] = p; });
  B.pages = PAGES; B.page = function (k) { return BYKEY[k]; };
  var GROUPS = [
    { key: 'lists', title: 'Lead lists', sub: 'Saved views of Leads' },
    { key: 'team', title: 'Team and money', sub: 'Owner and admin pages' },
    { key: 'setup', title: 'Setup', sub: 'Bring in leads, emails, settings' },
    { key: 'you', title: 'You', sub: '' }
  ];
  var DOCK = [
    { key: 'home', label: 'Today', tab: 'Home', icon: 'home' },
    { key: 'followups', label: 'Follow-ups', tab: 'Follow-ups', icon: 'followups', badge: true },
    { key: 'leads', label: 'Leads', tab: 'Leads', icon: 'users' },
    { key: 'reports', label: 'Reports', tab: 'Reports', icon: 'chart' }
  ];

  var role = (H.params && H.params.get('as')) || H.store.get('hsim.b.role', 'owner');
  if (!PEOPLE[role]) role = 'owner';
  B.role = function () { return role; };
  B.person = function () { return PEOPLE[role]; };
  B.isAdmin = function () { return role !== 'counsellor'; };
  B.can = function (key) {
    var p = BYKEY[key]; if (!p) return false; if (p.always) return true;
    if (p.adminOnly && role === 'counsellor') return false;
    var m = MODULES[role]; return !m || !!m[p.module];
  };

  /* ================================================================== fake data (shared by Home, palette and the stub pages) */
  function today(h, m) { var d = new Date(); d.setHours(h, m || 0, 0, 0); return d; }
  /* demo clock: the prototype's "now" is 4:10 PM today, so the queue reads the same every time */
  B.now = today(16, 10);
  var L = [
    // id, name, phone, course, stage, source, owner, due(h,m), why, note, noteBy, noteWhen, online
    [101, 'Riya Sharma', '9000010021', 'B.Sc Nursing', 'Follow-up', 'Facebook · Karnal', 'Priya Nair', [14, 0], 'overdue', 'Asked about hostel fees. Wants a call after 4 PM, her father will join.', 'Priya Nair', 'Yesterday, 5:40 PM', 0],
    [102, 'Harpreet Singh', '9000010052', 'GNM', 'New', 'Website', 'Priya Nair', [15, 32], 'new', 'Filled the website form: “Is there a morning batch?”', 'Website form', 'Today, 3:32 PM', 0],
    [103, 'Neha Gupta', '9000010068', 'Post Basic B.Sc', 'Visit Booked', 'Facebook · Chandigarh', 'Priya Nair', [16, 30], 'due', 'Visit on Saturday 11:00 AM with her mother. Confirm the day before.', 'Priya Nair', 'Tue, 12:15 PM', 0],
    [104, 'Rohit Yadav', '9000010073', 'GNM', 'Interested', 'WhatsApp', 'Priya Nair', [17, 0], 'due', 'Comparing with one more college. Send the fee plan.', 'Priya Nair', 'Wed, 4:05 PM', 1],
    [105, 'Simranjeet Kaur', '9000010089', 'ANM', 'Follow-up', 'Facebook · Karnal', 'Priya Nair', [17, 30], 'due', 'Switched off twice. Try in the evening.', 'Priya Nair', 'Yesterday, 6:20 PM', 0],
    [106, 'Vikas Chauhan', '9000010091', 'B.Sc Nursing', 'Demo', 'Walk-in', 'Priya Nair', [18, 0], 'due', 'Demo class done. Asked for the scholarship form.', 'Aman Verma', 'Mon, 11:40 AM', 0],
    [107, 'Anjali Rana', '9000010104', 'BPT', 'Follow-up', 'Referral', 'Priya Nair', null, 'upcoming', 'Wants to talk after her exam result on Monday.', 'Priya Nair', 'Thu, 1:10 PM', 1],
    [108, 'Mohit Saini', '9000010117', 'DMLT', 'New', 'Facebook · Karnal', 'Priya Nair', [15, 50], 'new', 'New Facebook lead. No call yet.', 'Facebook form', 'Today, 3:50 PM', 0],
    [109, 'Pooja Devi', '9000010125', 'GNM', 'Admission', 'Facebook · Karnal', 'Aman Verma', null, '', 'Fee paid, first instalment.', 'Aman Verma', 'Today, 1:05 PM', 0],
    [110, 'Karan Mehta', '9000010133', 'B.Sc Nursing', 'Lost', 'Website', 'Simran Kaur', null, '', 'Lost: joined another college.', 'Simran Kaur', 'Wed, 2:30 PM', 0],
    [111, 'Sakshi Arora', '9000010146', 'B.Sc Nursing', 'Interested', 'Facebook · Chandigarh', 'Kavita Joshi', [11, 0], 'due', 'Online batch only. Lives in Ambala.', 'Kavita Joshi', 'Yesterday, 3:15 PM', 1],
    [112, 'Gurpreet Kaur', '9000010158', 'ANM', 'Admission', 'Walk-in', 'Simran Kaur', null, '', 'Admission done with hostel.', 'Simran Kaur', 'Today, 11:20 AM', 0],
    [113, 'Deepak Kumar', '9000010162', 'DMLT', 'Demo', 'Facebook · Karnal', 'Aman Verma', [12, 0], 'due', 'Demo booked for Monday 10:00 AM.', 'Aman Verma', 'Thu, 5:45 PM', 0],
    [114, 'Ritu Bala', '9000010179', 'GNM', 'Visit Booked', 'Referral', 'Pooja Rani', [11, 30], 'due', 'Visit on Sunday with her brother.', 'Pooja Rani', 'Today, 10:40 AM', 0],
    [115, 'Amanpreet Gill', '9000010184', 'BPT', 'Lost', 'Facebook · Chandigarh', 'Rahul Sharma', null, '', 'Lost: fees too high.', 'Rahul Sharma', 'Tue, 4:50 PM', 0],
    [116, 'Nisha Thakur', '9000010197', 'Post Basic B.Sc', 'Follow-up', 'WhatsApp', 'Kavita Joshi', [12, 30], 'due', 'Asked for the online batch timings.', 'Kavita Joshi', 'Today, 9:55 AM', 1]
  ];
  B.leads = L.map(function (r) {
    return { id: r[0], name: r[1], phone: r[2], course: r[3], stage: r[4], source: r[5], owner: r[6], due: r[7] ? today(r[7][0], r[7][1]) : null,
      why: r[8], note: r[9], noteBy: r[10], noteWhen: r[11], online: !!r[12] };
  });
  B.lead = function (id) { id = +id; return B.leads.filter(function (l) { return l.id === id; })[0]; };
  B.STAGES = ['New', 'Follow-up', 'Interested', 'Visit Booked', 'Demo', 'Admission', 'Lost'];
  B.closed = function (stage) { return stage === 'Admission' || stage === 'Lost'; };
  B.tel = function (l) { return 'tel:+91' + l.phone; };
  B.phone = function (l) { return H.fmt.phone(l.phone); };
  B.stageTone = function (s) { return s === 'Admission' ? 'good' : s === 'Lost' ? 'bad' : s === 'New' ? 'blue' : (s === 'Visit Booked' || s === 'Demo') ? 'warn' : ''; };
  /* "why now" words for a lead, against the demo clock */
  B.whyNow = function (l) {
    if (l.why === 'new') { var m = Math.round((B.now - l.due) / 60000); return { tone: 'blue', icon: 'zap', text: 'New lead · not called yet · ' + m + ' min' }; }
    if (!l.due) return { tone: '', icon: 'info', text: l.stage };
    var ms = l.due - B.now;
    if (ms < 0) return { tone: 'bad', icon: 'alert', text: H.fmt.left(ms).replace(/^o/, 'O') };
    return { tone: 'warn', icon: 'clock', text: 'Due ' + t12(l.due) };
  };
  B.counsellors = [
    { name: 'Priya Nair', status: 'calling', since: '3 min', calls: 23, conn: 15 },
    { name: 'Simran Kaur', status: 'calling', since: '1 min', calls: 28, conn: 19 },
    { name: 'Kavita Joshi', status: 'calling', since: '6 min', calls: 26, conn: 16 },
    { name: 'Aman Verma', status: 'idle', since: '12 min', calls: 31, conn: 20 },
    { name: 'Pooja Rani', status: 'logging', since: '2 min', calls: 19, conn: 11 },
    { name: 'Rahul Sharma', status: 'offline', since: '2:10 PM', calls: 14, conn: 8 }
  ];

  /* ================================================================== shell markup */
  function dockHTML() {
    var p = B.person();
    return '<nav class="b-dock" aria-label="Main">' +
      '<div class="b-dock__group">' + DOCK.map(function (d) {
        return '<a class="b-dock__btn" href="' + BYKEY[d.key].route + '" data-dest="' + d.key + '" aria-label="' + esc(d.label) + '" data-tip="' + esc(d.label) + '" data-tip-pos="right">' +
          ic(BYKEY[d.key].icon) + (d.badge ? '<span class="b-badge" data-badge="followups">5</span>' : '') + '</a>';
      }).join('') +
      '<span class="b-dock__sep" aria-hidden="true"></span>' +
      '<button class="b-dock__btn" type="button" data-open-more data-dest="more" aria-haspopup="dialog" aria-label="More pages" data-tip="More pages" data-tip-pos="right">' + ic('grid') + '</button>' +
      '</div>' +
      '<button class="b-dock__av" type="button" data-open-account aria-haspopup="menu" aria-expanded="false" aria-label="Account: ' + esc(p.name) + '" data-tip="' + esc(p.name) + '" data-tip-pos="right"><span data-av>' + esc(p.av) + '</span></button>' +
      '</nav>';
  }
  function topHTML() {
    return '<header class="b-top">' +
      '<a class="b-logo" href="#/" aria-label="HSIM CRM, go to Today"><span class="b-logo__mark" aria-hidden="true">H</span><span class="b-logo__word">HSIM</span></a>' +
      '<button class="b-jump" type="button" data-open-palette aria-haspopup="dialog">' + ic('search') + '<span class="b-jump__t">Jump to a page, lead or action…</span><kbd class="kbd b-jump__k">' + B.kbd + '</kbd></button>' +
      '<div class="b-top__end">' +
        '<button class="b-viewas" type="button" data-open-viewas aria-haspopup="menu" aria-expanded="false">' + ic('eye') + '<span class="b-viewas__t"><span class="b-viewas__pre">Preview as </span><b data-role-label>' + B.person().label + '</b></span>' + ic('chevron-down', 'ic--sm') + '</button>' +
        '<button class="b-circle" type="button" data-open-bell aria-label="Notifications, 3 new" data-tip="Notifications">' + ic('bell') + '<span class="b-dot" aria-hidden="true"></span></button>' +
        '<button class="btn btn--black b-startcall" type="button" data-start-calling aria-label="Start calling">' + ic('phone') + '<span>Start calling</span></button>' +
      '</div></header>';
  }
  function appbarHTML() {
    return '<header class="b-appbar">' +
      '<button class="b-circle b-appbar__back" type="button" data-back aria-label="Back" hidden>' + ic('arrow-left') + '</button>' +
      '<a class="b-logo b-logo--sm" href="#/" aria-label="HSIM CRM, go to Today" data-applogo><span class="b-logo__mark" aria-hidden="true">H</span></a>' +
      '<p class="b-appbar__title" data-apptitle>Today</p>' +
      '<button class="b-circle" type="button" data-open-palette aria-label="Search leads and pages">' + ic('search') + '</button>' +
      '<button class="b-viewas b-viewas--sm" type="button" data-open-viewas aria-haspopup="menu" aria-label="Preview as ' + B.person().label + '">' + ic('eye') + '<b data-role-label>' + B.person().label + '</b></button>' +
      '<button class="b-circle b-appbar__av" type="button" data-open-account aria-label="Account: ' + esc(B.person().name) + '"><span data-av>' + esc(B.person().av) + '</span></button>' +
      '</header>';
  }
  function tabbarHTML() {
    var t = function (k) { var d = DOCK.filter(function (x) { return x.key === k; })[0]; return '<a class="b-tab" href="' + BYKEY[k].route + '" data-dest="' + k + '"><span class="b-tab__ic">' + ic(BYKEY[k].icon) + (d.badge ? '<span class="b-badge" data-badge="followups">5</span>' : '') + '</span><span class="b-tab__l">' + d.tab + '</span></a>'; };
    return '<nav class="b-tabbar" aria-label="Main">' + t('home') + t('followups') +
      '<button class="b-tab b-tab--call" type="button" data-start-calling aria-label="Start calling"><span class="b-tab__fab">' + ic('phone') + '</span><span class="b-tab__l">Call</span></button>' +
      t('leads') +
      '<button class="b-tab" type="button" data-open-more data-dest="more" aria-haspopup="dialog"><span class="b-tab__ic">' + ic('grid') + '</span><span class="b-tab__l">More</span></button>' +
      '</nav>';
  }

  /* ================================================================== router */
  var VIEWS = [{ k: 'all', l: 'All leads', page: 'leads' }, { k: 'online-batch', l: 'Online Batch', page: 'online-batch' }, { k: 'visit-booked', l: 'Visit Booked', page: 'visit-booked' },
    { k: 'demo', l: 'Demo', page: 'demo' }, { k: 'admissions', l: 'Admissions', page: 'admissions' }, { k: 'lost', l: 'Lost', page: 'lost' }, { k: 'board', l: 'Board', page: 'pipeline' }];
  var FU_TABS = [{ k: 'today', l: 'Due today' }, { k: 'overdue', l: 'Overdue' }, { k: 'upcoming', l: 'Upcoming' }, { k: 'done', l: 'Done' }];
  var REP_TABS = [{ k: 'overview', l: 'Overview' }, { k: 'team', l: 'Team' }, { k: 'sources', l: 'Sources' }, { k: 'courses', l: 'Courses' }, { k: 'funnel', l: 'Funnel' }, { k: 'calls', l: 'Calls' }];
  function parse() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    var a = h.split('/').filter(Boolean);
    if (!a.length) return { page: 'home', dest: 'home' };
    if (a[0] === 'followups') return { page: 'followups', dest: 'followups', sub: a[1] || 'today' };
    if (a[0] === 'leads') { var v = VIEWS.filter(function (x) { return x.k === (a[1] || 'all'); })[0] || VIEWS[0]; return { page: v.page, dest: 'leads', sub: v.k }; }
    if (a[0] === 'reports') return { page: 'reports', dest: 'reports', sub: a[1] || 'overview' };
    if (a[0] === 'p' && BYKEY[a[1]]) return { page: a[1], dest: 'more' };
    return { page: 'home', dest: 'home' };
  }
  B.route = parse();
  var firstRoute = true;
  B.go = function (hash) {
    var nav = function () { if (location.hash === hash || (hash === '#/' && !location.hash)) render(); else location.hash = hash; };
    if (H.sheetsOpen && H.sheetsOpen()) { H.closeSheet(); setTimeout(nav, isPhone() ? 160 : 0); }
    else nav();
  };
  function render() {
    var r = parse(); B.route = r;
    if (!B.can(r.page)) { if (r.page !== 'home') { H.toast(B.person().label + ' cannot open ' + BYKEY[r.page].label + ' (live rule)', { type: 'warn' }); location.replace('#/'); return; } }
    var home = $('#b-home'), page = $('#b-page');
    if (home && page) {
      home.hidden = r.page !== 'home';
      page.hidden = r.page === 'home';
      if (r.page !== 'home') renderPage(page, r);
    }
    $$('[data-dest]').forEach(function (el) {
      var d = el.getAttribute('data-dest'), on = d === r.dest || (d === 'more' && r.dest === 'reports' && !!el.closest('.b-tabbar'));
      if (el.tagName === 'A') { if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); }
      else el.classList.toggle('is-current', on);
    });
    var pg = BYKEY[r.page];
    doc.title = (r.page === 'home' ? 'Today' : pg.label) + ' · HSIM CRM';
    var t = $('[data-apptitle]'); if (t) t.textContent = r.page === 'home' ? 'Today' : (r.dest === 'leads' ? 'Leads' : pg.label);
    var inner = r.dest === 'more' || r.dest === 'reports';   /* on a phone Reports is opened from More, so it gets a back arrow */
    var back = $('[data-back]'); if (back) back.hidden = !inner;
    var lg = $('[data-applogo]'); if (lg) lg.hidden = r.page !== 'home';
    if (!firstRoute) { window.scrollTo(0, 0); var h1 = $(r.page === 'home' ? '#h-title' : '#b-page h1'); if (h1) { h1.tabIndex = -1; try { h1.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }
    firstRoute = false;
    emit(doc, 'hsim:b-route', r);
  }
  window.addEventListener('hashchange', render);

  /* ================================================================== stub destinations (Home is the sample; the rest show the nav model working) */
  function head(title, sub, tools) {
    return '<header class="b-head"><div class="b-head__text"><h1 class="b-head__title">' + esc(title) + '</h1>' + (sub ? '<p class="b-head__sub">' + sub + '</p>' : '') + '</div>' +
      (tools ? '<div class="b-head__tools">' + tools + '</div>' : '') + '</header>';
  }
  function tabsNav(list, base, cur, label, gate) {
    return '<nav class="tabs b-tabsnav" aria-label="' + esc(label) + '">' + list.filter(function (t) { return !gate || B.can(t.page); }).map(function (t) {
      return '<a href="' + base + (t.k === list[0].k ? '' : '/' + t.k) + '"' + (t.k === cur ? ' aria-current="page"' : '') + '>' + esc(t.l) + (t.n != null ? ' <span class="chip__count">' + t.n + '</span>' : '') + '</a>';
    }).join('') + '</nav>';
  }
  function leadRow(l, acts) {
    var w = B.whyNow(l);
    return '<li class="row" data-id="' + l.id + '"><a class="row-main" href="#/" data-open-lead="' + l.id + '">' +
      '<span class="row-avatar" aria-hidden="true">' + H.fmt.initials(l.name) + '</span>' +
      '<span class="row-text"><span class="row-title">' + esc(l.name) + '</span><span class="row-sub">' + B.phone(l) + ' · ' + esc(l.course) + ' · ' + esc(l.owner) + '</span></span>' +
      '<span class="row-meta' + (w.tone === 'bad' ? ' row-meta--bad' : '') + '"><span class="badge badge--' + (B.stageTone(l.stage) || 'outline') + '">' + esc(l.stage) + '</span>' + (l.due ? '<span class="b-rowtime">' + (w.tone === 'bad' ? 'Overdue · ' : '') + t12(l.due) + '</span>' : '') + '</span></a>' +
      '<div class="row-acts">' + (acts || '<a class="row-act" data-act="call" href="' + B.tel(l) + '" aria-label="Call ' + esc(l.name) + '" data-tip="Call">' + ic('phone', 'row-ic') + '</a>') + '</div></li>';
  }
  B.leadRow = leadRow;
  function emptyCard(title, text) {
    return '<div class="state-block state-block--empty"><div class="state-ic">' + ic('check', 'state-ic-svg') + '</div><p class="state-title">' + esc(title) + '</p><p class="state-text">' + esc(text) + '</p></div>';
  }
  function renderPage(el, r) {
    var pg = BYKEY[r.page], html = '';
    if (r.dest === 'leads') {
      var v = r.sub, rows = B.leads.filter(function (l) {
        return v === 'all' || v === 'board' ? true : v === 'online-batch' ? l.online : v === 'visit-booked' ? l.stage === 'Visit Booked' : v === 'demo' ? l.stage === 'Demo' : v === 'admissions' ? l.stage === 'Admission' : v === 'lost' ? l.stage === 'Lost' : true;
      });
      var title = v === 'all' ? 'Leads' : v === 'board' ? 'Pipeline' : pg.label;
      html = head(title, v === 'board' ? 'Every lead by stage. Click a card to open it.' : rows.length + ' leads · each saved view is a tab',
        '<button class="btn" type="button" data-b-filters>' + ic('filter') + 'Filters</button><button class="btn" type="button" data-b-export>' + ic('download') + 'Export</button><button class="btn btn--primary" type="button" data-new-lead>' + ic('plus') + 'New lead</button>') +
        tabsNav(VIEWS, '#/leads', v, 'Saved views', true);
      if (v === 'board') {
        html += '<div class="b-board" role="list" aria-label="Pipeline board">' + B.STAGES.map(function (s) {
          var ls = B.leads.filter(function (l) { return l.stage === s; });
          return '<section class="b-col" role="listitem" aria-label="' + s + ', ' + ls.length + ' leads"><h2 class="b-col__h"><span class="badge badge--' + (B.stageTone(s) || 'outline') + '">' + s + '</span><span class="b-col__n">' + ls.length + '</span></h2>' +
            ls.map(function (l) { return '<button class="b-mini" type="button" data-open-lead="' + l.id + '"><b>' + esc(l.name) + '</b><span>' + esc(l.course) + ' · ' + esc(l.owner) + '</span></button>'; }).join('') + '</section>';
        }).join('') + '</div>';
      } else {
        html += '<section class="card card--flush b-listcard">' + (rows.length ? '<ul class="row-list" data-swipe>' + rows.map(function (l) { return leadRow(l); }).join('') + '</ul>' : emptyCard('No leads in this view', 'Change the view or the filters.')) + '</section>';
      }
    } else if (r.page === 'followups') {
      var fu = B.leads.filter(function (l) { return l.due && !B.closed(l.stage); });
      var groups = { today: fu.filter(function (l) { return l.due >= B.now; }), overdue: fu.filter(function (l) { return l.due < B.now; }), upcoming: B.leads.filter(function (l) { return l.why === 'upcoming'; }), done: [] };
      html = head('Follow-ups', groups.today.length + ' due today · ' + groups.overdue.length + ' overdue', '<button class="btn btn--black" type="button" data-start-calling>' + ic('phone') + 'Start calling</button>') +
        tabsNav(FU_TABS.map(function (t) { return { k: t.k, l: t.l, n: (groups[t.k] || []).length }; }), '#/followups', r.sub, 'Follow-up lists') +
        '<section class="card card--flush b-listcard">' + ((groups[r.sub] || []).length ? '<p class="row-hint">Swipe right for Done, left for Call or Snooze.</p><ul class="row-list" data-swipe>' + groups[r.sub].map(function (l) {
          return leadRow(l, '<a class="row-act" data-act="call" href="' + B.tel(l) + '" aria-label="Call ' + esc(l.name) + '" data-tip="Call">' + ic('phone', 'row-ic') + '</a>' +
            '<button class="row-act" type="button" data-act="snooze" aria-label="Snooze ' + esc(l.name) + '" data-tip="Snooze">' + ic('clock', 'row-ic') + '</button>' +
            '<button class="row-act" type="button" data-act="done" aria-label="Mark ' + esc(l.name) + ' done" data-tip="Done">' + ic('check', 'row-ic') + '</button>');
        }).join('') + '</ul>' : emptyCard(r.sub === 'done' ? 'Nothing marked done yet today' : 'No follow-ups here', r.sub === 'upcoming' ? 'Tomorrow’s list opens at 12:00 AM.' : 'You are all caught up.')) + '</section>';
    } else if (r.page === 'reports') {
      html = head('Reports', 'Every figure opens the leads behind it', '<button class="btn" type="button" data-b-date>' + ic('calendar') + 'Today</button><button class="btn" type="button" data-b-export>' + ic('download') + 'Export</button>') +
        tabsNav(REP_TABS, '#/reports', r.sub, 'Report tabs') +
        '<section class="card b-stub"><div class="icsq">' + ic('chart') + '</div><div><h2 class="b-stub__t">' + esc(REP_TABS.filter(function (t) { return t.k === r.sub; })[0].l) + ' is drawn in the next round</h2>' +
        '<p class="b-stub__p">Direction B is shown on Today first. Reports keeps every live tab, filter (City, Staff, Platform, Stage, Outcome, Call status), the stage-move counts and the CSV that matches the screen.</p>' +
        '<a class="btn btn--soft" href="#/">' + ic('arrow-left') + 'Back to Today</a></div></section>';
    } else {
      html = head(pg.label, esc(pg.desc), pg.key === 'calling' ? '<button class="btn btn--black" type="button" data-start-calling>' + ic('phone') + 'Start calling</button>' : '') +
        '<section class="card b-stub"><div class="icsq">' + ic(pg.icon) + '</div><div><h2 class="b-stub__t">' + esc(pg.label) + ' is drawn in the next round</h2>' +
        '<p class="b-stub__p">This page is reachable from More and the ' + B.kbd + ' palette, with the same role rule as live' + (pg.adminOnly ? ' (owner and admin only)' : '') + '. Home (Today) is the sample for direction B.</p>' +
        '<a class="btn btn--soft" href="#/">' + ic('arrow-left') + 'Back to Today</a></div></section>';
    }
    el.innerHTML = html;
    H.hydrate(el);
    $$('ul[data-swipe]', el).forEach(function (u) { H.swipe(u); });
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
    return '<button class="b-mi' + (it.tone ? ' b-mi--' + it.tone : '') + '" type="button" role="' + (radio ? 'menuitemradio' : 'menuitem') + '"' + (radio ? ' aria-checked="' + !!it.checked + '"' : '') + ' data-mi="' + i + '" tabindex="-1">' +
      '<span class="b-mi__ic">' + ic(it.icon || 'arrow-right') + '</span><span class="b-mi__t">' + esc(it.label) + (it.sub ? '<span class="b-mi__s">' + esc(it.sub) + '</span>' : '') + '</span>' +
      (radio ? '<span class="b-mi__check">' + (it.checked ? ic('check') : '') + '</span>' : '') + '</button>';
  }
  function openMenu(opener, title, items, place) {
    if (menu && menu.opener === opener) { closeMenu(); return; }
    closeMenu(false);
    if (isPhone()) {
      var api = H.sheet({ title: title, size: 'sm', body: '<div class="b-menu b-menu--sheet" role="menu" aria-label="' + esc(title) + '">' + items.map(itemHTML).join('') + '</div>' });
      $$('.b-mi', api.el).forEach(function (b) { b.tabIndex = 0; });
      api.el.addEventListener('click', function (e) { var b = e.target.closest('[data-mi]'); if (!b) return; var it = items[+b.getAttribute('data-mi')]; api.close('action'); setTimeout(function () { it.fn(); }, 170); });
      return;
    }
    var el = doc.createElement('div'); el.className = 'b-menu b-menu--pop'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', title);
    el.innerHTML = '<p class="b-menu__h" aria-hidden="true">' + esc(title) + '</p>' + items.map(itemHTML).join('');
    doc.body.appendChild(el);
    var r = opener.getBoundingClientRect(), w = el.offsetWidth, hgt = el.offsetHeight, vw = root.clientWidth, vh = window.innerHeight;
    var left, top;
    if (place === 'right') { left = r.right + 12; top = Math.min(r.bottom - hgt, vh - hgt - 12); }
    else { left = Math.min(Math.max(12, r.right - w), vw - w - 12); top = r.bottom + 8; }
    el.style.left = Math.round(Math.max(12, left)) + 'px'; el.style.top = Math.round(Math.max(12, top)) + 'px';
    opener.setAttribute('aria-expanded', 'true');
    var btns = $$('.b-mi', el);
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

  /* ================================================================== View as (prototype preview of the three live roles) */
  function setRole(r, quiet) {
    if (!PEOPLE[r] || r === role) return;
    role = r; H.store.set('hsim.b.role', r);
    var p = B.person();
    $$('[data-role-label]').forEach(function (e) { e.textContent = p.label; });
    $$('[data-av]').forEach(function (e) { e.textContent = p.av; });
    $$('[data-open-account]').forEach(function (e) { e.setAttribute('aria-label', 'Account: ' + p.name); if (e.hasAttribute('data-tip')) e.setAttribute('data-tip', p.name); });
    $$('.b-viewas--sm').forEach(function (e) { e.setAttribute('aria-label', 'Preview as ' + p.label); });
    setBadge();
    emit(doc, 'hsim:b-role', { role: r }); emit(doc, 'hsim:role', { role: r });
    render();
    if (!quiet) H.toast('Previewing as ' + p.label + ' (' + p.name + ')', { type: 'info' });
  }
  B.setRole = setRole;
  function openViewAs(opener) {
    openMenu(opener, 'Preview as', ['owner', 'admin', 'counsellor'].map(function (k) {
      var p = PEOPLE[k];
      return { label: p.label + ' · ' + p.name, sub: k === 'owner' ? 'Every page, team numbers' : k === 'admin' ? 'Every page except Team live' : 'Her queue; no More pages', icon: k === 'counsellor' ? 'user' : 'users', checked: k === role, fn: function () { setRole(k); } };
    }));
  }
  function setBadge() {
    var n = role === 'counsellor' ? 5 : 5;
    $$('[data-badge="followups"]').forEach(function (b) { b.textContent = n; });
    $$('.b-dock__btn[data-dest="followups"], .b-tab[data-dest="followups"]').forEach(function (a) { a.setAttribute('aria-label', 'Follow-ups, ' + n + ' due'); });
  }

  /* ================================================================== account menu, notifications */
  function openAccount(opener) {
    var p = B.person();
    openMenu(opener, p.name + ' · ' + p.label, [
      { label: 'Profile', sub: 'Name, password, sign-in', icon: 'user', fn: function () { B.go('#/p/profile'); } },
      { label: 'Install app', sub: 'Open HSIM from its own icon', icon: 'download', fn: function () { H.install.open(); } },
      { label: 'Keyboard shortcuts', sub: B.kbd + ' jump · C call · L log call', icon: 'key', fn: shortcuts },
      { label: 'Sign out', icon: 'logout', tone: 'bad', fn: function () { H.confirm({ title: 'Sign out of HSIM?', text: 'Unsaved notes on this device are kept until you sign in again.', ok: 'Sign out' }).then(function (y) { if (y) H.toast('Signed out (prototype: nothing happens)', { type: 'info' }); }); } }
    ], opener.classList.contains('b-dock__av') ? 'right' : '');
  }
  function shortcuts() {
    var rows = [[B.kbd, 'Jump to a page, lead or action'], ['/', 'Search'], ['C', 'Call the next lead'], ['W', 'WhatsApp the next lead'], ['L', 'Log the call'], ['S', 'Skip to the next lead'], ['N', 'New lead'], ['Esc', 'Close any sheet or menu']];
    H.sheet({ title: 'Keyboard shortcuts', sub: 'On a laptop, on Today', size: 'sm', body: '<dl class="b-keys">' + rows.map(function (r) { return '<div><dt><kbd class="kbd">' + esc(r[0]) + '</kbd></dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>',
      footer: '<button class="btn btn--primary" type="button" data-sheet-close>Got it</button>' });
  }
  B.shortcuts = shortcuts;
  function openBell() {
    var items = [
      ['zap', 'blue', '3 new leads from Facebook · Karnal', 'Not called yet · oldest 38 min', '#/leads'],
      ['alert', 'bad', '12 follow-ups are overdue', 'Aman Verma has 7 of them', '#/followups/overdue'],
      ['cap', 'good', 'Pooja Devi took admission', 'GNM · Aman Verma · 1:05 PM', '#/leads/admissions'],
      ['rupee', 'warn', 'Ad spend crossed ₹4,000 today', 'Facebook · Karnal page', '#/p/ad-spend']
    ].filter(function (n) { return n[4] !== '#/p/ad-spend' || B.can('ad-spend'); });
    var api = H.panel({ title: 'Notifications', sub: 'Today · updated ' + t12(B.now), body: '<ul class="b-notes">' + items.map(function (n) {
      return '<li><a class="b-note" href="' + n[4] + '" data-sheet-close><span class="icsq icsq--sm icsq--' + (n[1] === 'blue' ? 'grey' : n[1]) + '">' + ic(n[0]) + '</span><span class="b-note__t"><b>' + esc(n[2]) + '</b><span>' + esc(n[3]) + '</span></span>' + ic('chevron-right', 'ic--sm') + '</a></li>';
    }).join('') + '</ul>' });
    api.el.addEventListener('click', function (e) { var a = e.target.closest('.b-note'); if (!a) return; e.preventDefault(); B.go(a.getAttribute('href')); });
  }

  /* ================================================================== More: grouped sheet of every other page */
  function openMore() {
    /* the phone tab bar has Call in the middle, so Reports lives at the top of More there */
    var groups = (isPhone() && B.can('reports') ? [{ key: 'numbers', title: 'Numbers', sub: 'Reports' }] : []).concat(GROUPS);
    var body = groups.map(function (g) {
      var ps = g.key === 'numbers' ? [BYKEY.reports] : PAGES.filter(function (p) { return p.group === g.key && B.can(p.key); });
      if (g.key === 'you') ps = ps.concat([{ key: '_install', label: 'Install app', icon: 'download', desc: 'Open HSIM from its own icon', fn: 'install' }, { key: '_bell', label: 'Notifications', icon: 'bell', desc: '3 new today', fn: 'bell' }]);
      if (!ps.length) return '';
      return '<section class="b-more__g"><h3 class="b-more__h">' + esc(g.title) + (g.sub ? '<span>' + esc(g.sub) + '</span>' : '') + '</h3><div class="b-more__grid">' + ps.map(function (p) {
        var inner = '<span class="icsq icsq--sm' + (g.key === 'team' ? ' icsq--orange' : g.key === 'setup' ? ' icsq--grey' : g.key === 'you' ? ' icsq--good' : '') + '">' + ic(p.icon) + '</span><span class="b-more__t"><b>' + esc(p.label) + '</b><span>' + esc(p.desc) + '</span></span>' + ic('chevron-right', 'ic--sm b-more__chev');
        return p.fn ? '<button class="b-more__item" type="button" data-more-fn="' + p.fn + '">' + inner + '</button>' : '<a class="b-more__item" href="' + p.route + '" data-more-go>' + inner + '</a>';
      }).join('') + '</div></section>';
    }).join('');
    var api = H.sheet({ title: 'More', sub: 'Every other page you can open as ' + B.person().label, size: 'lg', id: 'b-more', body: '<div class="b-more">' + body + '</div>' });
    api.el.addEventListener('click', function (e) {
      var a = e.target.closest('[data-more-go]'); if (a) { e.preventDefault(); B.go(a.getAttribute('href')); return; }
      var f = e.target.closest('[data-more-fn]'); if (f) { var k = f.getAttribute('data-more-fn'); api.close('action'); setTimeout(function () { if (k === 'install') H.install.open(); else openBell(); }, 170); }
    });
  }
  B.openMore = openMore;

  /* ================================================================== Start calling */
  function startCalling() {
    var fu = B.queueLeft ? B.queueLeft('followups') : 5, nw = B.queueLeft ? B.queueLeft('new') : 2;
    H.actionSheet({ title: 'Start calling', sub: 'Pick a queue. Each lead opens with Call, WhatsApp and Log call; the next one follows.', actions: [
      { label: 'Today’s follow-ups', sub: fu + ' left · overdue first', icon: 'phone', fn: function () { queuePick('followups'); } },
      { label: 'New leads, not called yet', sub: nw + ' waiting · oldest 38 min', icon: 'arrowR', fn: function () { queuePick('new'); } },
      { label: 'Hot, callable now', sub: '8 leads', icon: 'arrowR', tone: 'warn', fn: function () { queuePick('hot'); } }
    ] });
  }
  function queuePick(k) {
    emit(doc, 'hsim:b-queue', { queue: k });
    B.go('#/');
    setTimeout(function () { var c = $('#h-next'); if (c) { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); var call = $('[data-act-call]', c); if (call) call.focus({ preventScroll: true }); } }, 200);
    H.toast(k === 'new' ? 'Calling queue: new leads · 2 left' : k === 'hot' ? 'Calling queue: hot leads · 8 left' : 'Calling queue: today’s follow-ups', { type: 'info' });
  }
  B.startCalling = startCalling;

  /* ================================================================== shared lead sheets */
  function stageSheet(l, done) {
    H.actionSheet({ title: 'Change stage', sub: l.name + ' · now ' + l.stage, actions: B.STAGES.filter(function (s) { return s !== l.stage; }).map(function (s) {
      return { label: s, sub: B.closed(s) ? 'Closes the lead' : 'Next call rule still applies', icon: s === 'Admission' ? 'check' : s === 'Lost' ? 'x' : 'arrowR', tone: s === 'Admission' ? 'good' : s === 'Lost' ? 'bad' : '', fn: function () {
        var old = l.stage; l.stage = s; emit(doc, 'hsim:b-lead', { lead: l });
        H.toast(l.name + ': stage changed to ' + s, { undo: function () { l.stage = old; emit(doc, 'hsim:b-lead', { lead: l }); } });
        if (done) done(s);
      } };
    }) });
  }
  B.stageSheet = stageSheet;
  B.whatsapp = function (l) { H.toast('WhatsApp chat opened for ' + l.name + ' (' + B.phone(l) + ')', { type: 'info' }); };
  B.copyPhone = function (l) {
    var txt = '+91' + l.phone;
    try { if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(function () { /* blocked */ }); } catch (e) { /* ignore */ }
    H.toast('Copied ' + B.phone(l));
  };

  B.openLead = function (id) {
    var l = B.lead(id); if (!l) return;
    var w = B.whyNow(l);
    var body = '<div class="b-lead">' +
      '<div class="b-lead__chips"><button class="b-stagebtn" type="button" data-stage>' + esc(l.stage) + ic('chevron-down', 'ic--sm') + '</button>' + (l.due ? '<span class="badge badge--' + (w.tone || 'outline') + '">' + ic(w.icon) + esc(w.text) + '</span>' : '') + '</div>' +
      '<dl class="b-dl">' +
        '<div><dt>Phone</dt><dd><span class="tabnum">' + B.phone(l) + '</span><button class="b-circle b-circle--sm" type="button" data-copy aria-label="Copy phone number" data-tip="Copy">' + ic('copy') + '</button></dd></div>' +
        '<div><dt>Course</dt><dd>' + esc(l.course) + '</dd></div><div><dt>Source</dt><dd>' + esc(l.source) + '</dd></div>' +
        '<div><dt>Counsellor</dt><dd>' + esc(l.owner) + '</dd></div><div><dt>Online batch</dt><dd>' + (l.online ? 'Yes' : 'No') + '</dd></div>' +
      '</dl>' +
      '<figure class="b-quote"><blockquote>' + esc(l.note) + '</blockquote><figcaption>' + esc(l.noteBy) + ' · ' + esc(l.noteWhen) + '</figcaption></figure>' +
      '<h3 class="b-lead__h">Timeline</h3><ol class="b-tl"><li><b>Note added</b><span>' + esc(l.noteBy) + ' · ' + esc(l.noteWhen) + '</span></li><li><b>Call · not picked</b><span>Priya Nair · Wed, 11:05 AM</span></li><li><b>Lead created</b><span>' + esc(l.source) + ' · Mon, 9:12 AM</span></li></ol>' +
      '</div>';
    var api = H.panel({ title: l.name, sub: B.phone(l) + ' · ' + l.course, body: body,
      footer: '<button class="btn" type="button" data-wa>' + ic('whatsapp') + 'WhatsApp</button><button class="btn" type="button" data-log>' + ic('note') + 'Log call</button><a class="btn btn--primary" href="' + B.tel(l) + '" data-call>' + ic('phone') + 'Call</a>' });
    H.hydrate(api.el);
    api.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-stage]')) stageSheet(l, function () { var b = $('[data-stage]', api.el); if (b) b.firstChild.textContent = l.stage; });
      else if (e.target.closest('[data-copy]')) B.copyPhone(l);
      else if (e.target.closest('[data-wa]')) B.whatsapp(l);
      else if (e.target.closest('[data-log]')) B.logCall(l);
      else if (e.target.closest('[data-call]')) emit(doc, 'hsim:b-call', { lead: l });
    });
  };

  /* Log call: status, stage, the required next follow-up (live next-call rule), note. 12-hour picks. */
  function localVal(d) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  B.logCall = function (l, onSaved) {
    var in1 = new Date(B.now.getTime() + 3600e3), eve = today(18, 30), tom = today(10, 0); tom.setDate(tom.getDate() + 1); var d3 = today(11, 0); d3.setDate(d3.getDate() + 3);
    var picks = [['In 1 hour', in1], ['This evening', eve], ['Tomorrow', tom], ['In 3 days', d3]];
    var body = '<div class="field"><span class="field__label" id="lc-st-l">Call status</span><div class="chips" data-press="one" role="group" aria-labelledby="lc-st-l">' +
        ['Connected', 'Not picked', 'Busy', 'Switched off', 'Wrong number'].map(function (s, i) { return '<button class="chip" type="button" aria-pressed="' + (i === 0) + '" data-value="' + s + '">' + s + '</button>'; }).join('') + '</div></div>' +
      '<div class="field"><label class="field__label" for="lc-stage">Stage</label><select class="select" id="lc-stage">' + B.STAGES.map(function (s) { return '<option' + (s === l.stage ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="field" data-next><span class="field__label" id="lc-next-l">Next follow-up <span class="req" aria-hidden="true">*</span><span class="sr-only">(required)</span></span>' +
        '<div class="chips" data-press="one" role="group" aria-labelledby="lc-next-l">' + picks.map(function (p, i) { return '<button class="chip" type="button" aria-pressed="false" data-pick="' + i + '">' + p[0] + ' · ' + (i < 2 ? t12(p[1]) : H.fmt.date(p[1]) + ', ' + t12(p[1])) + '</button>'; }).join('') + '</div>' +
        '<input class="input" type="datetime-local" id="lc-when" aria-labelledby="lc-next-l" aria-describedby="lc-err" required>' +
        '<span class="field__err" id="lc-err" hidden>Pick the next follow-up. Every logged call of an open lead needs one.</span></div>' +
      '<div class="field"><label class="field__label" for="lc-note">Note</label><textarea class="textarea" id="lc-note" rows="3" placeholder="What did they say?"></textarea></div>';
    var api = H.sheet({ title: 'Log call', sub: l.name + ' · ' + B.phone(l), body: body, id: 'b-logcall',
      footer: '<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--primary" type="button" data-save>' + ic('check') + 'Save call</button>' });
    H.hydrate(api.el);
    var when = $('#lc-when', api.el), err = $('#lc-err', api.el), stage = $('#lc-stage', api.el), next = $('[data-next]', api.el);
    api.el.addEventListener('click', function (e) {
      var p = e.target.closest('[data-pick]'); if (p) { when.value = localVal(picks[+p.getAttribute('data-pick')][1]); err.hidden = true; when.removeAttribute('aria-invalid'); }
    });
    when.addEventListener('input', function () { $$('[data-pick]', api.el).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); err.hidden = true; when.removeAttribute('aria-invalid'); });
    stage.addEventListener('change', function () { next.hidden = B.closed(stage.value); });
    $('[data-save]', api.el).addEventListener('click', function () {
      var btn = this, closed = B.closed(stage.value);
      if (!closed && !when.value) { err.hidden = false; when.setAttribute('aria-invalid', 'true'); when.focus(); return; }
      var status = ($('[data-press] [aria-pressed="true"]', api.el) || {}).textContent || 'Connected';
      H.busy(btn, 450, function () {
        var nd = when.value ? new Date(when.value) : null;
        var oldStage = l.stage; l.stage = stage.value;
        api.close('saved');
        H.toast('Call saved' + (nd && !closed ? ' · next follow-up ' + H.fmt.when(nd) : ' · lead closed as ' + l.stage));
        emit(doc, 'hsim:b-logged', { lead: l, status: status, next: nd, oldStage: oldStage });
        if (onSaved) onSaved({ status: status, next: nd });
      });
    });
    return api;
  };

  /* New lead: short form, phone keyboard, inline duplicate warning */
  B.newLead = function () {
    var body = '<div class="field"><label class="field__label" for="nl-phone">Phone <span class="req" aria-hidden="true">*</span></label><input class="input" id="nl-phone" type="tel" inputmode="numeric" autocomplete="off" placeholder="10-digit mobile" maxlength="16" aria-describedby="nl-dup" autofocus>' +
        '<div class="b-dup" id="nl-dup" role="status" aria-live="polite"></div></div>' +
      '<div class="field"><label class="field__label" for="nl-name">Name <span class="req" aria-hidden="true">*</span></label><input class="input" id="nl-name" type="text" autocomplete="off" placeholder="Student’s name"></div>' +
      '<div class="b-2col"><div class="field"><label class="field__label" for="nl-course">Course</label><select class="select" id="nl-course"><option>B.Sc Nursing</option><option>GNM</option><option>ANM</option><option>Post Basic B.Sc</option><option>BPT</option><option>DMLT</option></select></div>' +
      '<div class="field"><label class="field__label" for="nl-src">Source</label><select class="select" id="nl-src"><option>Walk-in</option><option>Phone call</option><option>WhatsApp</option><option>Referral</option><option>Facebook · Karnal</option><option>Facebook · Chandigarh</option><option>Website</option></select></div></div>';
    var api = H.sheet({ title: 'New lead', sub: 'Phone first: we check for duplicates as you type', body: body, id: 'b-newlead',
      footer: '<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--primary" type="button" data-save>' + ic('plus') + 'Add lead</button>' });
    var ph = $('#nl-phone', api.el), nm = $('#nl-name', api.el), dup = $('#nl-dup', api.el);
    var digits = function () { var d = ph.value.replace(/\D/g, ''); if (d.length > 10 && d.indexOf('91') === 0) d = d.slice(2); return d; };
    ph.addEventListener('input', function () {
      var d = digits(), m = d.length === 10 && B.leads.filter(function (l) { return l.phone === d; })[0];
      ph.removeAttribute('aria-invalid');
      dup.innerHTML = m ? '<span class="b-dup__box">' + ic('alert') + '<span>Already in the CRM: <b>' + esc(m.name) + '</b> · ' + esc(m.stage) + ' · ' + esc(m.owner) + '</span><button class="btn btn--sm btn--soft" type="button" data-open-dup="' + m.id + '">Open</button></span>' : '';
    });
    api.el.addEventListener('click', function (e) { var o = e.target.closest('[data-open-dup]'); if (o) { api.close('dup'); setTimeout(function () { B.openLead(o.getAttribute('data-open-dup')); }, 170); } });
    $('[data-save]', api.el).addEventListener('click', function () {
      var d = digits();
      if (d.length !== 10) { ph.setAttribute('aria-invalid', 'true'); dup.innerHTML = '<span class="field__err">Enter a 10-digit mobile number.</span>'; ph.focus(); return; }
      if (!nm.value.trim()) { nm.setAttribute('aria-invalid', 'true'); nm.focus(); return; }
      var btn = this;
      H.busy(btn, 450, function () {
        var l = { id: 200 + B.leads.length, name: nm.value.trim(), phone: d, course: $('#nl-course', api.el).value, stage: 'New', source: $('#nl-src', api.el).value, owner: B.person().name, due: new Date(B.now), why: 'new', note: 'Added by hand.', noteBy: B.person().name, noteWhen: 'Today, ' + t12(B.now), online: false };
        B.leads.push(l); api.close('saved');
        H.toast(l.name + ' added as a new lead', { action: { label: 'Open', fn: function () { B.openLead(l.id); } } });
        emit(doc, 'hsim:b-newlead', { lead: l });
      });
    });
  };

  /* ================================================================== command palette */
  var pal = null;
  function palItems(q) {
    q = (q || '').trim().toLowerCase(); var qd = q.replace(/\D/g, '');
    var acts = [
      { kind: 'Actions', icon: 'phone', label: 'Start calling', sub: 'Call your queue one after another', run: startCalling, hint: '' },
      { kind: 'Actions', icon: 'user-plus', label: 'New lead', sub: 'Short form, duplicate check', run: B.newLead, hint: 'N' },
      { kind: 'Actions', icon: 'note', label: 'Log call', sub: 'For the lead on Today', run: function () { emit(doc, 'hsim:b-logcurrent', {}); }, hint: 'L' },
      { kind: 'Actions', icon: 'eye', label: 'Preview as another role', sub: 'Owner, Admin or Counsellor', run: function () { openViewAs($(isPhone() ? '.b-appbar [data-open-viewas]' : '.b-top [data-open-viewas]')); } },
      { kind: 'Actions', icon: 'download', label: 'Install app', sub: 'Open HSIM from its own icon', run: function () { H.install.open(); } },
      { kind: 'Actions', icon: 'key', label: 'Keyboard shortcuts', sub: '', run: shortcuts }
    ];
    var pages = PAGES.filter(function (p) { return B.can(p.key); }).map(function (p) {
      return { kind: 'Pages', icon: p.icon, label: p.label, sub: p.desc + (p.live && p.live !== p.label ? ' (was ' + p.live + ')' : ''), alias: p.alias || '', run: function () { B.go(p.route); } };
    });
    var leads = B.leads.map(function (l) { return { kind: 'Leads', icon: 'user', label: l.name, sub: B.phone(l) + ' · ' + l.stage + ' · ' + l.course, lead: l, run: function () { B.openLead(l.id); } }; });
    if (!q) return acts.slice(0, 3).concat(pages).concat(leads.slice(0, 3).map(function (x) { x.kind = 'Recent leads'; return x; }));
    var hit = function (x) { var hay = (x.label + ' ' + (x.sub || '') + ' ' + (x.alias || '')).toLowerCase(); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); };
    var lh = leads.filter(function (x) { return (qd.length >= 3 && x.lead.phone.indexOf(qd) >= 0) || hit(x); });
    var starts = function (x) { return x.label.toLowerCase().indexOf(q) === 0 ? 0 : 1; };
    return acts.filter(hit).concat(pages.filter(hit).sort(function (a, b) { return starts(a) - starts(b); })).concat(lh.slice(0, 8));
  }
  function buildPal() {
    var el = doc.createElement('div'); el.className = 'b-pal'; el.hidden = true;
    el.innerHTML = '<div class="b-pal__scrim" data-pal-close></div>' +
      '<div class="b-pal__panel" role="dialog" aria-modal="true" aria-label="Jump to a page, lead or action">' +
        '<div class="b-pal__bar"><button class="b-circle b-pal__back" type="button" data-pal-close aria-label="Close search">' + ic('arrow-left') + '</button>' +
          '<span class="b-pal__ic" aria-hidden="true">' + ic('search') + '</span>' +
          '<input class="b-pal__input" type="text" role="combobox" aria-expanded="true" aria-controls="b-pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="Jump to a page, lead or action…" aria-label="Jump to a page, lead or action">' +
          '<button class="b-pal__esc" type="button" data-pal-close aria-label="Close">Esc</button></div>' +
        '<div class="b-pal__list" id="b-pal-list" role="listbox" aria-label="Results"></div>' +
        '<div class="b-pal__foot" aria-hidden="true"><span><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> move</span><span><kbd class="kbd">↵</kbd> open</span><span><kbd class="kbd">Esc</kbd> close</span><span class="b-pal__count" data-pal-count></span></div>' +
      '</div>';
    doc.body.appendChild(el);
    pal = { el: el, input: $('.b-pal__input', el), list: $('.b-pal__list', el), items: [], active: 0, ret: null, pushed: false };
    pal.input.addEventListener('input', function () { palRender(); });
    pal.input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palMove(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palMove(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); palRun(pal.active); }
      else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); palSet(0); }
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePal(); }
      else if (e.key === 'Tab') {
        var f = $$('button:not([hidden]), input', $('.b-pal__bar', el)).filter(function (n) { return n.offsetParent !== null; });
        var i = f.indexOf(doc.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-pal-close]')) { closePal(); return; }
      var o = e.target.closest('[data-pi]'); if (o) palRun(+o.getAttribute('data-pi'));
    });
    el.addEventListener('mousemove', function (e) { var o = e.target.closest('[data-pi]'); if (o && +o.getAttribute('data-pi') !== pal.active) palSet(+o.getAttribute('data-pi'), true); });
  }
  function hl(text, q) {
    var t = esc(text); q = (q || '').trim(); if (!q || q.length < 2) return t;
    var i = text.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return t;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function palRender() {
    var q = pal.input.value; pal.items = palItems(q); pal.active = 0;
    var last = '', html = '';
    pal.items.forEach(function (x, i) {
      if (x.kind !== last) { html += '<p class="b-pal__grp" role="presentation">' + esc(x.kind) + '</p>'; last = x.kind; }
      html += '<div class="b-pal__opt" role="option" id="b-pal-o' + i + '" data-pi="' + i + '" aria-selected="false">' +
        '<span class="b-pal__oic' + (x.lead ? ' b-pal__oic--av' : '') + '">' + (x.lead ? H.fmt.initials(x.label) : ic(x.icon)) + '</span>' +
        '<span class="b-pal__ot"><b>' + hl(x.label, q) + '</b><span>' + hl(x.sub || '', q) + '</span></span>' +
        (x.hint ? '<kbd class="kbd b-pal__hint">' + esc(x.hint) + '</kbd>' : '') + '<span class="b-pal__go" aria-hidden="true">' + ic('arrow-right', 'ic--sm') + '</span></div>';
    });
    if (!pal.items.length) html = '<div class="b-pal__empty"><b>Nothing found for “' + esc(q) + '”</b><span>Try a name, a phone number or a page. ' + (q.replace(/\D/g, '').length >= 6 ? '' : '') + '</span><button class="btn btn--soft btn--sm" type="button" data-pal-new>' + ic('plus') + 'Add “' + esc(q) + '” as a new lead</button></div>';
    pal.list.innerHTML = html;
    var nb = $('[data-pal-new]', pal.list); if (nb) nb.addEventListener('click', function () { closePal(); setTimeout(function () { B.newLead(); var d = q.replace(/\D/g, ''); var f = $(d.length >= 6 ? '#nl-phone' : '#nl-name'); if (f) { f.value = d.length >= 6 ? d : q; f.dispatchEvent(new Event('input')); } }, 60); });
    $('[data-pal-count]', pal.el).textContent = pal.items.length ? pal.items.length + ' results' : '';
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
  function palRun(i) { var x = pal.items[i]; if (!x) return; closePal(true); setTimeout(function () { x.run(); }, isPhone() ? 170 : 0); }
  function openPal(opener) {
    if (!pal) buildPal();
    if (!pal.el.hidden) { pal.input.focus(); return; }
    closeMenu(false);
    if (H.tip) H.tip.hide();
    pal.ret = opener || doc.activeElement;
    pal.input.value = ''; palRender();
    pal.el.hidden = false; void pal.el.offsetWidth; pal.el.classList.add('is-open');
    root.classList.add('b-pal-lock');
    if (isPhone()) { try { history.pushState({ bPal: 1 }, ''); pal.pushed = true; } catch (e) { pal.pushed = false; } }
    setTimeout(function () { pal.input.focus(); }, 30);
    $$('[data-open-palette]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
  }
  var palIgnorePop = 0;
  function closePal(fromRun, fromPop) {
    if (!pal || pal.el.hidden) return;
    pal.el.classList.remove('is-open'); pal.el.hidden = true;
    root.classList.remove('b-pal-lock');
    if (pal.pushed && !fromPop) { pal.pushed = false; palIgnorePop++; try { history.back(); } catch (e) { palIgnorePop--; } }
    pal.pushed = false;
    $$('[data-open-palette]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (!fromRun && pal.ret && pal.ret.focus && doc.contains(pal.ret)) try { pal.ret.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  window.addEventListener('popstate', function () { if (palIgnorePop) { palIgnorePop--; return; } if (pal && !pal.el.hidden) closePal(false, true); });
  B.openPalette = openPal; B.closePalette = closePal;
  B.paletteOpen = function () { return !!(pal && !pal.el.hidden); };
  B.overlayOpen = function () { return B.paletteOpen() || !!menu || (H.sheetsOpen && H.sheetsOpen() > 0); };

  /* ================================================================== mount + global wiring */
  function mount() {
    var wrap = doc.createElement('div');
    wrap.innerHTML = '<a class="skip" href="#b-main">Skip to content</a>' + topHTML() + appbarHTML() + dockHTML() + tabbarHTML();
    var frag = doc.createDocumentFragment(); while (wrap.firstChild) frag.appendChild(wrap.firstChild);
    doc.body.insertBefore(frag, doc.body.firstChild);
    doc.body.classList.add('b-app');
    H.hydrate(doc.body);
    setBadge();
    render();
  }
  B.render = render;

  doc.addEventListener('click', function (e) {
    var t = e.target;
    var el;
    if ((el = t.closest('[data-open-palette]'))) { e.preventDefault(); openPal(el); return; }
    if ((el = t.closest('[data-open-more]'))) { e.preventDefault(); openMore(); return; }
    if ((el = t.closest('[data-open-viewas]'))) { e.preventDefault(); openViewAs(el); return; }
    if ((el = t.closest('[data-open-account]'))) { e.preventDefault(); openAccount(el); return; }
    if ((el = t.closest('[data-open-bell]'))) { e.preventDefault(); openBell(); return; }
    if ((el = t.closest('[data-start-calling]'))) { e.preventDefault(); startCalling(); return; }
    if ((el = t.closest('[data-new-lead]'))) { e.preventDefault(); B.newLead(); return; }
    if ((el = t.closest('[data-back]'))) { e.preventDefault(); if (history.length > 1) history.back(); else B.go('#/'); return; }
    if ((el = t.closest('[data-open-lead]'))) { e.preventDefault(); B.openLead(el.getAttribute('data-open-lead')); return; }
    if ((el = t.closest('[data-b-filters]'))) { H.panel({ title: 'Filters', sub: 'Stage, course, source, counsellor, dates', body: '<p class="b-stub__p">The full Leads filters panel comes with the Leads page. It keeps every live filter and the sticky choices.</p>', footer: '<button class="btn btn--primary" type="button" data-sheet-close>Done</button>' }); return; }
    if ((el = t.closest('[data-b-export]'))) { H.busy(el, 600, function () { H.toast('CSV ready (prototype: nothing is downloaded)', { type: 'info' }); }); return; }
    if ((el = t.closest('[data-b-date]'))) { H.actionSheet({ title: 'Date range', actions: ['Today', 'Yesterday', 'This week', 'This month', 'Last month', 'All time'].map(function (d) { return { label: d, icon: 'clock', fn: function () { el.lastChild.textContent = d; H.toast('Showing ' + d.toLowerCase(), { type: 'info' }); } }; }) }); return; }
  });

  doc.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (B.paletteOpen()) closePal(); else openPal(doc.activeElement); return; }
    var tg = e.target, typing = tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName));
    if (typing || e.metaKey || e.ctrlKey || e.altKey || B.overlayOpen()) return;
    if (e.key === '/') { e.preventDefault(); openPal(doc.activeElement); }
    else if ((e.key === 'n' || e.key === 'N') && B.route.page === 'home') { e.preventDefault(); B.newLead(); }
  });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount); else mount();
})();
