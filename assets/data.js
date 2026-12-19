/* =============================================================================
   HSIM CRM prototype (direction B, app-11dec) · ONE shared fake world: window.HSIM_DATA
   Owner: the data agent (nobody else edits this file). API and story: ../DATA.md.

   Why one module: every page reads its names and numbers from here, so Home, Follow-ups, Leads, Reports,
   Team live, Ad Spend, Live Feed, Activity log and the lead page always agree. Nothing derived is typed twice:
   the lead rows below hold only what a person did (calls, stage moves, notes, WhatsApp, reassigns), and every
   count (follow-ups due/overdue/done, Not initiated, calls by person and hour, the Reports tiles and tables,
   spend per lead, the feed, the activity log, the bell) is computed from them by the functions further down.

   The demo clock is fixed: today is Friday 11 December 2026 and it is 4:10 PM (NOW), so every page reads the
   same on every visit. Fake data only: Indian names, phones +91 90000 1xxxx, example.in emails, no URLs.
   Rules copied from live main f4deaef (rw-x-smfix, read-only): stage order since 068, follow-up buckets
   (followupRepo bucketWhere), "Not initiated – leads today" (notInitiatedWhere), the next-call rule (6 Oct),
   missed calls since the last Connected (activityRepo MISSED_CALLS_SQL), the Reports tiles and the 10 Dec
   ruling (Sources/Courses/Funnel stage columns equal the tiles; Conversion = arrivals admitted ÷ Leads),
   role defaults (permissions.js ROLE_DEFAULTS), money only for owner/admin with Ad Spend (seesAdMoney),
   Team live words (teamWords.statusWords), the activity-log groups (streamRepo ACTIVITY_KIND).
   ============================================================================= */
(function (root) {
  'use strict';

  /* ======================================================================== clock + small utils */
  var YEAR = 2026;
  var TODAY = '2026-12-11';
  var NOW = '2026-12-11 16:10';
  var FIRST_DAY = '2026-10-01';            /* the oldest lead in this world */
  var RULE_NEXT_CALL = '2026-10-06';       /* live: a logged call on an open lead needs a next follow-up date */
  var TRACKED_SINCE = '2026-12-09';        /* staff presence (064) went live on 9 Dec */

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  /* 'MM-DD HH:MM', 'MM-DD', 'YYYY-MM-DD[ HH:MM]' → canonical 'YYYY-MM-DD HH:MM' (or 'YYYY-MM-DD') */
  function full(s) {
    if (s == null || s === '') return null;
    s = String(s);
    if (/^\d{2}-\d{2}( \d{2}:\d{2})?$/.test(s)) s = YEAR + '-' + s;
    return s;
  }
  function dayOf(at) { return at ? String(at).slice(0, 10) : null; }
  function parse(at) { var d = String(at).split(/[- :]/); return new Date(+d[0], +d[1] - 1, +d[2], +(d[3] || 0), +(d[4] || 0), 0, 0); }
  function stamp(dt) { return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()) + ' ' + pad(dt.getHours()) + ':' + pad(dt.getMinutes()); }
  function addDays(day, n) { var d = parse(dayOf(day)); d.setDate(d.getDate() + n); return stamp(d).slice(0, 10); }
  function addMin(at, n) { var d = parse(at); d.setMinutes(d.getMinutes() + n); return stamp(d); }
  function minsBetween(a, b) { return Math.round((parse(b) - parse(a)) / 60000); }
  function daysBetween(a, b) { return Math.round((parse(dayOf(b)) - parse(dayOf(a))) / 86400000); }
  function hash01(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
  function sum(a, f) { var s = 0; for (var i = 0; i < a.length; i++) s += f ? f(a[i]) : a[i]; return s; }
  function by(key) { return function (a, b) { var x = typeof key === 'function' ? key(a) : a[key], y = typeof key === 'function' ? key(b) : b[key]; return x < y ? -1 : x > y ? 1 : 0; }; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ======================================================================== formatting (12-hour times, ₹ in Indian grouping) */
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function indian(n) {
    var neg = n < 0, s = String(Math.abs(Math.round(n)));
    if (s.length > 3) s = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
    return (neg ? '−' : '') + s;
  }
  var fmt = {
    /* '2026-12-11 16:10' → '4:10 PM' */
    time: function (at) { if (!at) return ''; var h = +String(at).slice(11, 13), m = String(at).slice(14, 16); return (h % 12 || 12) + ':' + m + '\u00a0' + (h >= 12 ? 'PM' : 'AM'); },
    /* 16 → '4 PM' */
    hour: function (h) { return (h % 12 || 12) + '\u00a0' + (h >= 12 ? 'PM' : 'AM'); },
    /* → 'Fri 11 Dec' ('Fri 11 Dec 2025' in another year) */
    day: function (d) { if (!d) return ''; var x = parse(dayOf(d)); return DOW[x.getDay()] + ' ' + x.getDate() + ' ' + MON[x.getMonth()] + (x.getFullYear() !== YEAR ? ' ' + x.getFullYear() : ''); },
    /* → 'Friday, 11 December' */
    dayLong: function (d) { var x = parse(dayOf(d)); return DOWL[x.getDay()] + ', ' + x.getDate() + ' ' + MONL[x.getMonth()]; },
    /* → '11 Dec' */
    dayShort: function (d) { var x = parse(dayOf(d)); return x.getDate() + ' ' + MON[x.getMonth()]; },
    /* '2026-12' → 'Dec 2026' / 'December 2026' */
    month: function (ym) { return MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); },
    monthLong: function (ym) { return MONL[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); },
    /* → 'Today, 4:10 PM' · 'Yesterday, 5:40 PM' · 'Tomorrow, 11:00 AM' · 'Wed 9 Dec, 4:05 PM' */
    when: function (at) {
      if (!at) return '';
      var d = dayOf(at), w = d === TODAY ? 'Today' : d === addDays(TODAY, -1) ? 'Yesterday' : d === addDays(TODAY, 1) ? 'Tomorrow' : fmt.day(d);
      return String(at).length > 10 ? w + ', ' + fmt.time(at) : w;
    },
    /* → 'Today' · 'Yesterday' · 'Tomorrow' · 'Wed 9 Dec' */
    whenDay: function (at) { var d = dayOf(at); return d === TODAY ? 'Today' : d === addDays(TODAY, -1) ? 'Yesterday' : d === addDays(TODAY, 1) ? 'Tomorrow' : fmt.day(d); },
    /* minutes as words: 38 → '38 min', 65 → '1 h 5 min', 3000 → '2 days' */
    mins: function (m) {
      m = Math.max(0, Math.round(m));
      if (m < 60) return m + ' min';
      if (m < 24 * 60) { var h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r + ' min' : ''); }
      var d = Math.floor(m / 1440); return d + (d === 1 ? ' day' : ' days');
    },
    /* a past moment against NOW: 'just now' · '12 min ago' · '2 h 5 min ago' · 'Yesterday' · '3 days ago' */
    ago: function (at) {
      var m = minsBetween(at, NOW);
      if (m < 1) return 'just now';
      if (dayOf(at) === TODAY) return fmt.mins(m) + ' ago';
      var d = daysBetween(at, TODAY); return d === 1 ? 'Yesterday' : d + ' days ago';
    },
    /* a due moment against NOW: 'in 20 min' · 'in 1 h 50 min' · '10 min late' · 'Overdue 2 days' · 'Tomorrow' · 'in 3 days' */
    rel: function (at) {
      var d = daysBetween(TODAY, at);
      if (d < 0) return 'Overdue ' + (-d) + (d === -1 ? ' day' : ' days');
      if (d === 0) { var m = minsBetween(NOW, at); return m >= 0 ? 'in ' + fmt.mins(m) : fmt.mins(-m) + ' late'; }
      if (d === 1) return 'Tomorrow';
      return 'in ' + d + ' days';
    },
    /* whole days a due date is late (date based, like live's Overdue column) */
    overdueDays: function (at) { return Math.max(0, daysBetween(at, TODAY)); },
    /* seconds → '5h 52m' · '41m' (Team live / Working time words) */
    dur: function (s) { var m = Math.round((s || 0) / 60), h = Math.floor(m / 60); return h ? h + 'h ' + (m % 60) + 'm' : (m % 60) + 'm'; },
    num: function (n) { return n == null ? '—' : indian(n); },
    /* ₹ in Indian grouping: 123456 → '₹1,23,456'; dec=true → '₹1,23,456.50' */
    inr: function (n, dec) {
      if (n == null) return '—';
      if (!dec) return '₹' + indian(n);
      var s = Math.abs(n).toFixed(2).split('.'); return (n < 0 ? '−' : '') + '₹' + indian(+s[0]) + '.' + s[1];
    },
    /* share as a whole %: (3, 4) → '75%'; nothing to divide by → '—' */
    pct: function (a, b) { return b ? Math.round(a / b * 100) + '%' : '—'; },
    pctNum: function (a, b) { return b ? Math.round(a / b * 1000) / 10 : null; },
    /* '9000012214' → '+91 90000 12214' (always in full, §00i) */
    phone: function (d) { d = String(d || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? '+91 ' + d.slice(0, 5) + ' ' + d.slice(5) : d; },
    phoneLocal: function (d) { d = String(d || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d.slice(0, 5) + ' ' + d.slice(5) : d; },
    tel: function (d) { return 'tel:+91' + String(d || '').replace(/\D/g, '').slice(-10); },
    initials: function (name) { var p = String(name || '').trim().split(/\s+/); return ((p[0] || '')[0] || '').toUpperCase() + ((p.length > 1 ? p[p.length - 1][0] : (p[0] || '')[1]) || '').toUpperCase(); },
    code: function (id) { return 'HSIM-' + ('000000' + id).slice(-6); },
    plural: function (n, one, many) { return n === 1 ? one : (many || one + 's'); },
    /* '↑ 12%' / '↓ 3%' / 'Same' against the period before; no base → '↑ 3' (a count) */
    delta: function (cur, prev) {
      if (prev == null) return { text: '', dir: 'flat' };
      if (cur === prev) return { text: 'Same', dir: 'flat' };
      var up = cur > prev, txt = prev ? Math.round(Math.abs(cur - prev) / prev * 100) + '%' : String(Math.abs(cur - prev));
      return { text: (up ? '↑ ' : '↓ ') + txt, dir: up ? 'up' : 'down' };
    },
    /* a range as words: 'Fri 11 Dec' · '5 – 11 Dec' · '12 Nov – 11 Dec'; a range in another year says it
       ('1 – 31 Mar 2025'), and one across years gives both ('12 Nov 2025 – 11 Jan 2026', '1 Jan 2020 – 11 Dec 2026') */
    range: function (R) {
      if (R.from === R.to) return fmt.day(R.from);
      var a = parse(R.from), b = parse(R.to), ya = a.getFullYear(), yb = b.getFullYear();
      if (ya !== yb) return fmt.dayShort(R.from) + ' ' + ya + ' – ' + fmt.dayShort(R.to) + ' ' + yb;
      return (a.getMonth() === b.getMonth() ? a.getDate() : fmt.dayShort(R.from)) + ' – ' + fmt.dayShort(R.to) + (yb !== YEAR ? ' ' + yb : '');
    }
  };

  /* ======================================================================== lookups (live seeds + migrations) */
  /* stage ids are the live seed ids; the ORDER is live's since 062 + 068 (Follow-up 2nd, visits before demos) */
  var STAGES = [
    { id: 1, name: 'New', tone: 'blue' },
    { id: 4, name: 'Follow-up', tone: '' },
    { id: 2, name: 'Contacted', tone: '' },
    { id: 3, name: 'Qualified', tone: '' },
    { id: 7, name: 'Visit Booked', tone: '' },     /* G5: a stage is not DUE: amber is only for due now / due today */
    { id: 8, name: 'Visit Done', tone: '' },
    { id: 5, name: 'Demo Booked', tone: '' },
    { id: 6, name: 'Demo Initiated', tone: '' },
    { id: 9, name: 'Admission', tone: 'good', terminal: true, won: true },
    { id: 10, name: 'Lost', tone: 'bad', terminal: true }
  ].map(function (s, i) { s.order = i + 1; s.terminal = !!s.terminal; s.won = !!s.won; return s; });
  var STAGE_IDX = {}; STAGES.forEach(function (s, i) { STAGE_IDX[s.name] = i; });
  /* "Reached for the first time" ladder: Follow-up … Demo Initiated (Reports row 2; Funnel rows) */
  var LADDER = STAGES.slice(1, 8).map(function (s) { return { name: s.name, id: s.id, tile: s.name === 'Follow-up' ? 'Follow-up stage' : s.name }; });

  var PLATFORMS = ['Facebook', 'Instagram', 'WhatsApp', 'WhatsApp Meta', 'Google Search', 'Referral', 'Walk-in', 'Website', 'Landing Pages', 'Other'];
  var CAMPAIGNS = ['Ads Campaign', 'Organic Post', 'Group Post', 'Old Query', 'Reference', 'Personal'];
  var COURSES = [
    { key: 'dmf', name: 'Digital Marketing – Full Course', short: 'DM – Full Course', fee: 45000 },
    { key: 'dmw', name: 'Digital Marketing – Weekend', short: 'DM – Weekend', fee: 32000 },
    { key: 'gd', name: 'Graphic Design', short: 'Graphic Design', fee: 28000 },
    { key: 'da', name: 'Data Analytics', short: 'Data Analytics', fee: 38000 },
    { key: 'smm', name: 'Social Media Marketing', short: 'Social Media Marketing', fee: 18000 }
  ];
  var COURSE = {}; COURSES.forEach(function (c) { COURSE[c.key] = c; });
  var LOST_REASONS = ['Unreachable', 'Not interested', "Can't afford fee", 'Doing job / no time', 'Wrong location', 'Went to competitor', 'Just enquiring', "I didn't put any enquiry"];
  var CALL_STATUSES = ['Connected', 'Not Picked', 'Switched Off', 'Busy', 'Wrong Number'];
  var ST = { C: 'Connected', NP: 'Not Picked', SO: 'Switched Off', B: 'Busy', WN: 'Wrong Number' };
  var OUTCOMES = ['Rescheduled', 'Interested - Callback', 'Still Deciding', 'Not Interested', 'Unreachable'];
  var OC = { R: 'Rescheduled', IC: 'Interested - Callback', SD: 'Still Deciding', NI: 'Not Interested', U: 'Unreachable' };
  /* live after migration 043: four imperatives (the three that named a destination were retired) */
  var NEXT_ACTIONS = ['Call again', 'Send details', 'Book visit', 'Confirm visit'];
  /* live metaService tiers */
  var TIERS = [{ value: 'A', label: 'A - City Students' }, { value: 'B', label: 'B - Village Students' }];
  var SOURCES = {
    facebook: 'Facebook Lead Ad', sheet: 'Website form', landing: 'Landing page', whatsapp: 'WhatsApp form',
    csv: 'CSV import', manual: 'Manual (+ New lead)', api: 'API', test: 'Test'
  };
  var CITIES = ['Karnal', 'Panipat', 'Kurukshetra', 'Kaithal', 'Yamunanagar', 'Ambala', 'Jind', 'Chandigarh', 'Mohali', 'Panchkula'];
  /* Reports "Outcome" cohorts (Reports.tsx OUTCOME_OPTIONS) */
  var COHORTS = [
    { value: 'admission', label: 'Converted to admission' },
    { value: 'demo_taken', label: 'Took a demo' },
    { value: 'visit_done', label: 'Visited the institute' },
    { value: 'in_progress', label: 'In progress' },
    { value: 'no_response', label: 'No response' },
    { value: 'lost', label: 'Lost' }
  ];
  var DUE_PARTS = [
    { key: 'on_day', words: 'done the same day', chip: 'On the day' },
    { key: 'late', words: 'done late', chip: 'Late' },
    { key: 'closed', words: 'closed, not done', chip: 'Closed, not done' },
    { key: 'overdue', words: 'overdue (due in these dates)', chip: 'Overdue' },
    { key: 'waiting', words: 'due today or later, not done yet', chip: 'Due today or later' }
  ];

  /* ======================================================================== people, roles, access (permissions.js) */
  var MODULES = [
    { id: 'dashboard', label: 'Dashboard' }, { id: 'leads', label: 'Leads' },
    { id: 'allteam', label: "All team's leads", hidden: true },
    { id: 'pipeline', label: 'Pipeline' }, { id: 'demo', label: 'Demo Tracker' }, { id: 'followups', label: 'Follow-ups' },
    { id: 'reports', label: 'Reports' }, { id: 'adspend', label: 'Ad Spend' }, { id: 'import', label: 'Import' },
    { id: 'live', label: 'Live Feed' }, { id: 'users', label: 'Users' }, { id: 'settings', label: 'Settings' },
    { id: 'emailtemplates', label: 'Email Templates' }, { id: 'audit', label: 'Activity log' },
    { id: 'team', label: 'Team live' }, { id: 'team_grant', label: 'Can give Team live to others', hidden: true }
  ];
  function mapOf(ids) { var m = {}; MODULES.forEach(function (x) { m[x.id] = ids.indexOf(x.id) >= 0; }); return m; }
  var ALL_IDS = MODULES.map(function (m) { return m.id; });
  var ROLE_DEFAULTS = {
    owner: mapOf(ALL_IDS),
    admin: mapOf(ALL_IDS.filter(function (id) { return id !== 'team' && id !== 'team_grant'; })),
    counsellor: mapOf(['dashboard', 'leads', 'pipeline', 'demo', 'followups', 'reports'])
  };
  var ROLE_LABEL = { owner: 'Owner', admin: 'Admin', counsellor: 'Counsellor' };

  /* id, name, role, email, phone, more. Counsellor phones/emails are staff contacts (fake). */
  var USERS_RAW = [
    [1, 'Rajesh Malik', 'owner', 'rajesh.malik@example.in', '9000019001', { created: '2025-04-01 10:00', telegram: true, lastLogin: '2026-12-08 09:52' }],
    [2, 'Neha Kapoor', 'admin', 'neha.kapoor@example.in', '9000019002', { created: '2025-06-12 11:00', telegram: true, lastLogin: '2026-12-11 09:31' }],
    [3, 'Manoj Bhatia', 'admin', 'manoj.bhatia@example.in', '9000019003', { created: '2026-02-03 10:30', telegram: false, lastLogin: '2026-12-10 10:30',
      perms: { settings: false, users: false, adspend: false, team: true, team_grant: true } }],
    [4, 'Priya Nair', 'counsellor', 'priya.nair@example.in', '9000019004', { created: '2025-09-01 10:00', telegram: true, lastLogin: '2026-12-01 09:20' }],
    [5, 'Simran Kaur', 'counsellor', 'simran.kaur@example.in', '9000019005', { created: '2025-11-17 10:00', telegram: true, lastLogin: '2026-12-11 09:40' }],
    [6, 'Kavita Joshi', 'counsellor', 'kavita.joshi@example.in', '9000019006', { created: '2025-05-05 10:00', telegram: true, lastLogin: '2026-12-04 09:15', perms: { allteam: true } }],
    [7, 'Aman Verma', 'counsellor', 'aman.verma@example.in', '9000019007', { created: '2026-01-12 10:00', telegram: true, lastLogin: '2026-12-11 09:55' }],
    [8, 'Pooja Rani', 'counsellor', 'pooja.rani@example.in', '9000019008', { created: '2026-04-20 10:00', telegram: false, lastLogin: '2026-12-07 10:12' }],
    [9, 'Rahul Sharma', 'counsellor', 'rahul.sharma@example.in', '9000019009', { created: '2026-07-01 10:00', telegram: true, lastLogin: '2026-12-11 09:30', paused: true }],
    [10, 'Sunil Dhiman', 'counsellor', 'sunil.dhiman@example.in', '9000019010', { created: '2026-06-15 10:00', telegram: false, lastLogin: '2026-11-19 18:02', inactive: true }],
    /* the accounts admin: every section and Team live (given by the owner on 10 Dec), so Users shows a Full access badge */
    [11, 'Anil Grewal', 'admin', 'anil.grewal@example.in', '9000019011', { created: '2025-08-20 10:00', telegram: false, lastLogin: '2026-12-09 10:40', perms: { team: true } }]
  ];
  var USERS = USERS_RAW.map(function (r) {
    var o = r[5] || {}, role = r[2], overrides = o.perms || null, eff = {};
    var base = ROLE_DEFAULTS[role];
    ALL_IDS.forEach(function (id) { eff[id] = role === 'owner' ? true : (overrides && id in overrides ? !!overrides[id] : base[id]); });
    var custom = role !== 'owner' && !!overrides && Object.keys(overrides).some(function (k) { return overrides[k] !== base[k]; });
    /* live permissions.hasFullAccess: an admin holding every VISIBLE section, Team live included (FULL_ACCESS_IDS) */
    var HID = {}; MODULES.forEach(function (m) { if (m.hidden) HID[m.id] = 1; });
    var visibleOverrides = overrides ? Object.keys(overrides).filter(function (k) { return !HID[k] && overrides[k] !== base[k]; }).length : 0;
    var allOn = role === 'admin' && MODULES.filter(function (m) { return !m.hidden; }).every(function (m) { return eff[m.id]; });
    return {
      id: r[0], name: r[1], first: r[1].split(' ')[0], initials: fmt.initials(r[1]), role: role,
      roleLabel: role === 'counsellor' && eff.allteam ? 'Master counsellor' : ROLE_LABEL[role],
      email: r[3], phone: r[4], is_active: !o.inactive, assignment_paused: !!o.paused, telegram: !!o.telegram,
      created_at: full(o.created), last_login_at: full(o.lastLogin), deleted_at: null,
      permissions: overrides, effective_permissions: eff, customAccess: custom, full_access: allOn,
      /* the Users row badge (live lib/fullAccess accessBadgeOf): 'full' green, 'custom' amber, else none */
      accessBadge: role === 'owner' ? null : allOn ? 'full' : visibleOverrides ? 'custom' : null,
      access: role === 'owner' ? 'Owner' : role === 'admin' ? (allOn ? 'Full access' : custom ? 'Custom access' : 'Default access') : (eff.allteam ? "All team's leads" : 'Own leads')
    };
  });
  var UBY = {}; USERS.forEach(function (u) { UBY[u.id] = u; });
  var OWNER_CODE = { P: 4, S: 5, K: 6, A: 7, O: 8, R: 9, U: 10, '': null };
  function seesAll(u) { u = typeof u === 'object' ? u : UBY[u]; return !!u && (u.role === 'owner' || u.role === 'admin' || !!u.effective_permissions.allteam); }
  function canSeeMoney(u) { u = typeof u === 'object' ? u : UBY[u]; return !!u && (u.role === 'owner' || u.role === 'admin') && !!u.effective_permissions.adspend; }
  /* giver = the admin Team live was given to (Team live + Can give it to others): Manoj Bhatia */
  var PERSONA_ID = { owner: 1, admin: 2, counsellor: 4, giver: 3 };

  /* ======================================================================== Meta: ad accounts, ads, SMS marks, spend */
  var ACCOUNTS = [
    { id: 'act_600000004821', name: 'HSIM Karnal Ads', page: 1, on: true, added: '2026-03-02', status: 'ok', currency: 'INR', timezone: 'Asia/Kolkata' },
    { id: 'act_600000007310', name: 'HSIM Chandigarh Ads', page: 2, on: true, added: '2026-11-06', status: 'ok', currency: 'INR', timezone: 'Asia/Kolkata' },
    { id: 'act_600000005532', name: 'HSIM Tricity Leads', page: 2, on: true, added: '2026-12-07', status: 'ok', currency: 'INR', timezone: 'Asia/Kolkata' },
    { id: 'act_600000001196', name: 'HSIM Old Promo Ads', page: 1, on: false, added: '2026-09-10', offSince: '2026-10-31', status: 'off', currency: 'INR', timezone: 'Asia/Kolkata' }
  ];
  ACCOUNTS.forEach(function (a) { a.masked = 'act_••••' + a.id.slice(-4); a.pageCity = a.page === 2 ? 'Chandigarh' : 'Karnal'; });
  var ACC = {}; ACCOUNTS.forEach(function (a) { ACC[a.id] = a; });
  /* key: account, Meta campaign, ad set, ad, lead form, platform, ₹ base per day, first and last day */
  var ADS = {
    kA: { acct: 'act_600000004821', campaign: 'Karnal Admissions 2026', adset: 'Karnal 18–24', name: 'Karnal Lead Form A', form: 'DM Full Course · lead form (Karnal)', platform: 'Facebook', base: 150, from: '2026-10-01' },
    kB: { acct: 'act_600000004821', campaign: 'Karnal Admissions 2026', adset: 'Karnal 25–34', name: 'Karnal Lead Form B', form: 'DM Quick Form', platform: 'Facebook', base: 90, from: '2026-12-01' },
    rl: { acct: 'act_600000004821', campaign: 'Instagram Reels', adset: 'Karnal Insta 18–30', name: 'Reel – Weekend batch', form: 'DM Weekend · Instagram form', platform: 'Instagram', base: 70, from: '2026-11-10' },
    gd: { acct: 'act_600000004821', campaign: 'Graphic Design Dec', adset: 'Karnal 18–24', name: 'GD portfolio carousel', form: 'Graphic Design · instant form (Karnal)', platform: 'Facebook', base: 60, from: '2026-12-01' },
    ch: { acct: 'act_600000007310', campaign: 'Chandigarh Admissions', adset: 'Chandigarh 18–30', name: 'Chandigarh Lead Form', form: 'DM Course · Chandigarh lead form', platform: 'Facebook', base: 120, from: '2026-11-06' },
    da: { acct: 'act_600000005532', campaign: 'Tricity Data Analytics', adset: 'Tricity 21–35', name: 'DA weekend video', form: 'Data Analytics · Tricity form', platform: 'Facebook', base: 80, from: '2026-12-07' },
    dw: { acct: 'act_600000001196', campaign: 'Diwali Offer', adset: 'Karnal 18–30', name: 'Diwali fee offer', form: 'DM Diwali offer form', platform: 'Facebook', base: 150, from: '2026-10-15', to: '2026-10-31' }
  };
  Object.keys(ADS).forEach(function (k) { var a = ADS[k]; a.key = k; a.page = ACC[a.acct].page; a.pageCity = ACC[a.acct].pageCity; a.accountName = ACC[a.acct].name; a.id = '238' + (hash01(k) * 1e9).toFixed(0); });
  /* SMS verified by ad (067): from this day the ad's leads are verified (on) or not verified (off); before it, not known */
  var SMS_MARKS = [
    { ad: 'kA', on: true, from: '2026-12-01', by: 1, at: '2026-12-01 10:00' },
    { ad: 'kB', on: false, from: '2026-12-01', by: 1, at: '2026-12-01 10:02' },
    { ad: 'ch', on: true, from: '2026-12-05', by: 1, at: '2026-12-05 10:00' }
  ];
  /* spend recorded by hand (not split by day; month figures only) */
  var HAND_SPEND = [
    { id: 101, month: '2026-12', campaign: 'Karnal Admissions 2026', ad: '', acct: null, amount: 600, by: 2, at: '2026-12-04 12:30' },
    { id: 102, month: '2026-11', campaign: 'Karnal Retarget', ad: '', acct: 'act_600000004821', amount: 1500, by: 1, at: '2026-11-30 18:20' },
    { id: 103, month: '2026-10', campaign: 'Karnal Walk-in Promo', ad: '', acct: null, amount: 2500, by: 1, at: '2026-10-31 17:50' },
    { id: 104, month: '2026-11', campaign: 'Pamphlets at Karnal colleges', ad: '', acct: null, amount: 1800, by: 2, at: '2026-11-28 16:10', notFacebook: true }
  ];
  /* live adSpendConflict (the 6 AM import after the 4 Dec typing): the hand-typed whole-campaign figure overlaps a campaign
     Facebook also reported ad by ad. Both forms, as live sends them; nothing is changed or deleted. */
  var SPEND_CONFLICTS = [{
    at: '2026-12-05 06:00', title: '1 ad spend campaign may be counted twice',
    money: '1 whole-campaign figure you typed covers a campaign Facebook also reported ad by ad — Reports would add both, counting that money twice. · Dec 2026 · Karnal Admissions 2026: whole-campaign ₹600.00 typed by hand, and Facebook also reported this campaign\'s ads · Open Ad Spend to compare them. Nothing was changed or deleted.',
    counts: '1 hand-typed whole-campaign figure covers a campaign Facebook also reported ad by ad — Reports would count that money twice. · Dec 2026: 1 whole-campaign figure would be counted twice · The owner or an admin with Ad Spend access can compare them on the Ad Spend page. Nothing was changed or deleted.'
  }];
  /* daily Facebook spend per ad: deterministic, ±25% around the ad's base; today counts till 4:10 PM */
  function adSpendOn(k, day) {
    var a = ADS[k], acct = ACC[a.acct];
    if (day < a.from || (a.to && day > a.to) || day > TODAY) return 0;
    if (acct.offSince && day > acct.offSince) return 0;
    var v = a.base * (0.75 + 0.5 * hash01(k + day));
    if (day === TODAY) v *= 0.62;
    return Math.round(v);
  }

  /* ======================================================================== the lead rows (the only hand-written history)
     L(name, created, owner, course, channel, opts, events)
       owner: P Priya · S Simran · K Kavita · A Aman · O Pooja · R Rahul · U Sunil (left; open leads moved to Aman 20 Nov) · '' none
       channel: an ad key above (Facebook/Instagram lead ad) · web Website form · lp landing page · wam WhatsApp Flow form ·
                wa WhatsApp chat (added by hand) · gs Google Search (called in) · ref Referral · walk Walk-in · csvwalk / csvoth CSV import
       opts: city, tier, email, alt, online, qa (form answers), touch (merged arrivals), share (user ids), referral, enq (enquiry day),
             by (created by), imp (import id), notes (Notes box)
     events (times are 'MM-DD HH:MM' in 2026, or a full 'YYYY-MM-DD HH:MM'; by = the owner at that time unless opts.by):
       [at,'c', status, outcome, note, next, toStage, opts]  a call · status C/NP/B/SO/WN · outcome IC/R/SD/NI/U · opts {by, demo, visit, lost}
       [at,'s', toStage, note, next, opts]                   a stage move without a call (visit done, demo started, admission)
       [at,'w', template, next]                              a WhatsApp the sender confirmed ('' = typed in the chat)
       [at,'o', template]                                    WhatsApp opened, not confirmed sent (a system row, live WhatsAppButton)
       [at,'n', text]                                         a note
       [at,'x']                                               the open follow-up cancelled (live cancel: no reason, no timeline row)
       [at,'d', next]  [at,'z', newDue, {reason}]            the Done button · a reschedule (chip or dialog)
       [at,'f', due, {reason}]                               + Add follow-up
       [at,'b', demoAt|null]                                 a demo booked, moved or cleared without a stage move
       [at,'a', toOwnerCode, opts{by}]                        reassigned
       [at,'r', source]                                       the same student enquired again (re-enquiry)
       [at,'e', fields] [at,'h', userIds]                    a Details edit · who it is shared with
     The engine below turns these into calls, follow-ups, stage history, the timeline and every count. The 70-odd leads
     written out here carry the story every page tells; generated() below adds the rest of the book (the leads that
     came in every day since 1 Oct), so a week or a month reads like a working CRM. */
  var RAW = [];
  function L(name, created, owner, course, ch, o, ev) { RAW.push({ name: name, created: full(created), owner: owner, course: course, ch: ch, o: o || {}, ev: ev || [] }); }

  /* ---------- October ---------- */
  L('Rakesh Yadav', '10-01 10:59', 'U', 'dmf', 'kA', { city: 'Karnal', tier: 'A',
    merged: [{ name: 'Rakesh Yadav', created: '10-01 10:40', source: 'sheet', at: '10-02 10:15', by: 2 }] }, [
    ['10-01 11:20', 'c', 'NP'], ['10-03 11:10', 'c', 'NP'],
    ['10-10 11:00', 'c', 'NP', '', 'Third day with no answer. Closing it.', '', 'Lost', { lost: 'Unreachable' }]]);
  L('Meenakshi Juneja', '10-02 13:26', 'U', 'gd', 'web', { city: 'Karnal', tier: 'A', email: true, referral: { name: 'Amit Kumar' } }, [
    ['10-02 14:20', 'c', 'C', 'IC', 'Wants graphic design. Will visit next week.', '', 'Qualified'],
    ['10-09 12:00', 's', 'Visit Done', 'Visited with her mother.', '10-14 12:00'],
    ['10-14 12:10', 'c', 'C', 'IC', 'Booked the demo class.', '10-19 10:00', 'Demo Booked', { demo: '10-19 10:00' }],
    ['10-19 10:20', 's', 'Demo Initiated', 'Demo day 1.'],
    ['10-21 17:10', 'c', 'C', 'IC', 'Will pay on 30 Oct.'],
    ['10-30 12:10', 's', 'Admission', 'Paid the full fee.']]);
  L('Naveen Rathi', '10-03 12:33', 'R', 'dmf', 'walk', { city: 'Karnal', tier: 'A' }, [
    ['10-03 13:10', 'c', 'C', 'SD', 'Walk-in. Asked about the course and the timings.', '', 'Contacted'],
    ['10-07 12:00', 'c', 'C', 'NI', 'Not interested any more.', '', 'Lost', { lost: 'Not interested' }]]);
  L('Kapil Rana', '10-05 11:00', 'R', 'dmw', 'csvwalk', { city: 'Karnal', tier: 'B', enq: '10-03', by: 2, imp: 1 }, [
    ['10-05 12:00', 'c', 'C', 'IC', 'From the walk-in register. Weekend batch.', '', 'Contacted'],
    ['10-20 12:00', 'c', 'C', 'R', 'Busy at work till December.', '12-11 13:30'],
    ['12-11 13:50', 'c', 'C', 'SD', 'Wants to start in February. Call again after Christmas.', '12-28 12:00']]);
  L('Komalpreet Kaur', '10-07 10:12', 'K', 'dmw', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['10-07 10:20', 'c', 'C', 'IC', 'Weekend batch.', '10-10 10:00', 'Contacted'],
    ['10-10 10:10', 'c', 'C', 'SD', 'Comparing two institutes.', '11-14 12:00', 'Qualified'],
    ['11-14 12:20', 'c', 'C', 'NI', 'Joined an institute in Kurukshetra.', '', 'Lost', { lost: 'Went to competitor' }]]);
  L('Bhavna Rawat', '10-08 10:18', 'R', 'smm', 'kA', { city: 'Karnal', tier: 'A', email: true }, [
    ['10-08 11:20', 'c', 'C', 'IC', 'Wants a social media course for her salon.', '10-12 11:00', 'Contacted'],
    ['10-12 11:10', 'c', 'C', 'IC', 'Visit next week.', '10-17 12:00', 'Visit Booked', { visit: '10-17 12:00' }],
    ['10-17 12:10', 's', 'Visit Done', 'Visited.', '10-20 12:00'],
    ['10-20 12:10', 'c', 'C', 'IC', 'Booked the demo class.', '10-26 10:00', 'Demo Booked', { demo: '10-26 10:00' }],
    ['10-26 10:20', 's', 'Demo Initiated', 'Demo day 1.'],
    ['10-28 17:10', 'c', 'C', 'SD', 'Will join the November batch.'],
    ['11-18 12:20', 's', 'Admission', 'Paid the full fee.']]);
  L('Rajat Goyal', '10-09 15:36', 'R', 'da', 'gs', { city: 'Panipat', tier: 'B' }, [
    ['10-09 16:10', 'c', 'C', 'SD', 'Called after a Google search. Only checking the fee.', '10-15 16:00', 'Contacted'],
    ['10-15 16:10', 'c', 'C', 'NI', 'Only wanted to know the fee.', '', 'Lost', { lost: 'Just enquiring' }]]);
  L('Sonia Rani', '10-10 12:14', 'R', 'dmw', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['10-10 12:20', 'c', 'C', 'IC', 'Weekend batch. Works in a boutique.', '10-14 12:00', 'Contacted'],
    ['10-14 12:10', 'c', 'C', 'R', 'Call after Diwali.', '11-10 12:00', 'Follow-up'],
    ['11-10 12:20', 'c', 'NP', '', '', '11-12 12:00'],
    ['11-12 12:10', 'c', 'C', 'R', 'Changing jobs. Call in December.', '12-11 12:30'],
    ['12-09 18:00', 'n', 'She asked us not to call till her exams end on 20 Dec.'], ['12-09 18:00', 'x']]);
  L('Payal Devi', '10-12 13:12', 'P', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true, referral: { name: 'Anjali Rana' },
    qa: [['What are you doing now?', 'Working · accounts assistant'], ['Preferred batch', 'Weekday evening']] }, [
    ['10-12 13:20', 'c', 'C', 'IC', 'Wants the full course. Visit on Saturday.', '10-17 11:00', 'Visit Booked', { visit: '10-17 11:00' }],
    ['10-17 11:30', 's', 'Visit Done', 'Visited with her parents. Liked the lab.', '10-20 12:00'],
    ['10-20 12:10', 'c', 'C', 'SD', 'The fee is the issue. Asked about instalments.', '11-02 12:00'],
    ['11-02 12:05', 'c', 'C', 'IC', 'Booked the demo class.', '11-09 10:00', 'Demo Booked', { demo: '11-09 10:00' }],
    ['11-09 10:10', 's', 'Demo Initiated', 'Demo day 1.'],
    ['11-11 17:10', 'c', 'C', 'IC', 'Demo over. Will pay after her Diwali bonus.'],
    ['12-02 12:30', 's', 'Admission', 'Fee paid, first instalment. Batch starts 4 Jan.']]);
  L('Gurleen Kaur', '10-14 12:34', 'S', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true }, [
    ['10-14 12:45', 'c', 'C', 'IC', 'Wants the full course. Has a laptop.', '10-17 12:00', 'Contacted'],
    ['10-17 12:20', 'c', 'C', 'IC', 'Fee is fine with her family. Visit next week.', '10-22 11:00', 'Qualified'],
    ['10-22 11:30', 's', 'Visit Done', 'Visited. Took the brochure.', '10-26 12:00'],
    ['10-26 12:10', 'c', 'C', 'SD', 'Waiting for her father to agree.', '11-16 12:00'],
    ['11-16 12:15', 'c', 'C', 'IC', 'Booked the demo class.', '11-23 10:00', 'Demo Booked', { demo: '11-23 10:00' }],
    ['11-23 10:20', 's', 'Demo Initiated', 'Demo day 1.'],
    ['11-25 17:20', 'c', 'C', 'IC', 'Liked the demo. Will pay in December.'],
    ['12-08 12:40', 's', 'Admission', 'Paid the full fee.']]);
  L('Sakshi Dhawan', '10-16 15:16', 'K', 'dmf', 'kA', { city: 'Ambala', tier: 'B', online: true }, [
    ['10-16 15:20', 'c', 'C', 'IC', 'Lives in Ambala. Online batch only.', '10-20 15:00', 'Contacted'],
    ['10-20 15:10', 'c', 'C', 'IC', 'Fits the online batch. Waiting for the January dates.', '11-25 15:00', 'Qualified'],
    ['11-25 15:20', 'c', 'C', 'SD', 'Asked again about the live class timings.', '12-11 11:00'],
    ['12-11 11:10', 'c', 'C', 'IC', 'Wants the evening online batch. Will pay the booking amount next week.', '12-17 11:00']]);
  L('Pawan Kumar', '10-20 11:23', 'U', 'da', 'dw', { city: 'Karnal', tier: 'A' }, [
    ['10-20 12:30', 'c', 'C', 'IC', 'Wants data analytics.', '10-24 12:00', 'Contacted'],
    ['10-24 12:10', 'c', 'C', 'SD', 'Will decide after Diwali.', '11-16 12:00'],
    ['11-16 11:40', 'z', '11-20 12:00', { reason: 'Asked on WhatsApp to call after the 20th, when his exams end.' }],
    ['11-20 10:00', 'a', 'A', { by: 2 }],
    ['11-20 12:30', 'c', 'C', 'SD', 'Still thinking. Call in December.', '12-07 12:00', 'Follow-up'],
    ['12-07 12:10', 'c', 'NP', '', '', '12-08 12:00']]);
  L('Amit Kumar', '10-28 13:28', 'U', 'dmf', 'ref', { city: 'Karnal', tier: 'A', email: true }, [
    ['10-28 14:10', 'c', 'C', 'IC', 'Referred by Meenakshi, our student. Wants the full course.', '10-31 12:00', 'Qualified'],
    ['10-31 12:30', 's', 'Visit Done', 'Visited.', '11-04 12:00'],
    ['11-04 12:10', 'c', 'C', 'IC', 'Booked the demo class.', '11-10 10:00', 'Demo Booked', { demo: '11-10 10:00' }],
    ['11-10 10:20', 's', 'Demo Initiated', 'Demo day 1.'],
    ['11-12 17:10', 'c', 'C', 'SD', 'Asked if the fee can be paid in instalments.'],
    ['11-20 10:00', 'a', 'A', { by: 2 }],
    ['11-21 12:00', 'c', 'C', 'IC', 'Instalments are fine. Will pay on 26 Nov.'],
    ['11-26 12:20', 's', 'Admission', 'Paid the first instalment.']]);
  /* ---------- November ---------- */
  L('Riya Sharma', '11-02 11:15', 'P', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true,
    qa: [['What are you doing now?', 'College student (final year)'], ['Preferred batch', 'Weekend'], ['Any questions for us?', 'Is there placement support after the course?']],
    touch: [{ at: '11-20 19:12', source: 'facebook', ad: 'rl' }] }, [
    ['11-02 11:40', 'c', 'C', 'IC', 'Asked about the fee and placement. Will talk to her father.', '11-05 17:00', 'Contacted'],
    ['11-05 17:05', 'c', 'C', 'SD', 'Her father wants to visit first. Not this week.', '11-16 16:00'],
    ['11-16 16:10', 'c', 'NP', '', '', '11-18 16:00'],
    ['11-18 16:20', 'c', 'C', 'R', 'Exams till 5 Dec. Call after that.', '12-07 16:30', 'Follow-up'],
    ['12-07 16:40', 'c', 'C', 'IC', 'Exams over. Wants the weekend fee plan. Her father will join the call.', '12-09 17:00'],
    ['12-09 17:10', 'c', 'B', '', '', '12-10 17:00']]);
  L('Ritu Sood', '11-03 11:17', 'O', 'smm', 'kA', { city: 'Karnal', tier: 'B' }, [
    ['11-03 12:20', 'c', 'C', 'IC', 'Freelancer. Wants social media marketing.', '11-07 12:00', 'Contacted'],
    ['11-07 12:10', 'c', 'C', 'R', 'Travelling. Call in December.', '12-07 12:00', 'Follow-up']]);
  L('Gagandeep Singh', '11-04 10:17', 'S', 'dmw', 'walk', { city: 'Karnal', tier: 'B' }, [
    ['11-04 11:05', 'c', 'C', 'IC', 'Walk-in. Weekend batch.', '11-10 12:00', 'Qualified'],
    ['11-10 12:10', 'c', 'C', 'SD', 'Comparing the fee with another institute.', '11-20 12:00'],
    ['11-20 12:20', 'c', 'C', 'NI', 'Joined another institute in Panipat.', '', 'Lost', { lost: 'Went to competitor' }]]);
  L('Lalit Yadav', '11-05 09:38', 'U', 'dmw', 'kA', { city: 'Karnal', tier: 'B' }, [
    ['11-05 10:20', 'c', 'C', 'IC', 'Weekend batch. Works at a petrol pump.', '11-09 10:00', 'Contacted'],
    ['11-09 10:15', 'c', 'C', 'IC', 'Visit booked for Saturday.', '11-14 11:00', 'Visit Booked', { visit: '11-14 11:00' }],
    ['11-14 11:30', 's', 'Visit Done', 'Visited.', '11-18 10:00'],
    ['11-20 10:00', 'a', 'A', { by: 2 }],
    ['11-20 11:00', 'c', 'NP', '', '', '11-22 11:00'],
    ['11-22 11:10', 'c', 'C', 'IC', 'Booked the demo for 3 Dec.', '12-03 10:00', 'Demo Booked', { demo: '12-03 10:00' }],
    ['11-28 21:10', 'r', 'facebook'],
    ['12-03 10:30', 'c', 'NP', '', 'Did not come for the demo.', '12-05 10:00'],
    ['12-05 10:20', 'c', 'SO', '', '', '12-07 10:00'],
    ['12-07 10:25', 'c', 'NP', '', '', '12-09 10:00'],
    ['12-05 10:24', 'e', { email: 'lalit.yadav@example.in', city: 'Panipat', referral_name: 'Ravi Yadav (cousin)', notes: 'Works night shifts at the petrol pump; call only between 10 and 11 in the morning' }]]);
  L('Mandeep Singh', '11-05 15:13', 'R', 'dmf', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['11-05 15:20', 'c', 'C', 'IC', 'Full course. Works part-time.', '11-09 15:00', 'Contacted'],
    ['11-09 15:10', 'c', 'C', 'IC', 'Fee is fine. Saving up for it.', '11-30 15:00', 'Qualified'],
    ['11-30 15:20', 'c', 'C', 'SD', 'Saving money for the fee.', '12-11 10:00'],
    ['12-11 10:20', 'c', 'C', 'SD', 'Can pay in January. Call on 24 Dec to fix the date.', '12-24 11:00']]);
  L('Rohit Yadav', '11-06 14:20', 'P', 'da', 'wa', { city: 'Kurukshetra', tier: 'B', online: true, email: true }, [
    ['11-06 14:30', 'c', 'C', 'IC', 'Messaged on WhatsApp first. Works in Delhi on weekdays. Online batch only.', '11-09 12:00', 'Contacted'],
    ['11-09 12:10', 'c', 'C', 'IC', 'Comparing with one more institute. Send the fee plan.', '11-12 12:00', 'Qualified'],
    ['11-09 12:12', 'w', 'Course details & fee'],
    ['11-12 12:05', 'c', 'NP', '', '', '11-14 12:00'],
    ['11-14 12:00', 'c', 'NP', '', '', '11-18 12:00', '', { logged: '11-14 18:30' }],
    ['11-18 12:30', 'c', 'C', 'SD', 'Waiting for his December salary. Call in December.', '12-08 12:00'],
    ['12-08 12:15', 'c', 'C', 'IC', 'Ready for the online batch from January. Send the joining form.', '12-11 12:00'],
    ['12-11 12:20', 'c', 'C', 'IC', 'Got the form. Will pay the first instalment on Monday.', '12-14 11:00']]);
  L('Nidhi Mehra', '11-07 13:12', 'K', 'dmf', 'web', { city: 'Karnal', tier: 'B', email: true }, [
    ['11-07 13:50', 'c', 'C', 'IC', 'Works in a bank. Weekend only.', '11-11 13:00', 'Contacted'],
    ['11-11 13:20', 'c', 'C', 'SD', 'Timing clashes with her work.', '12-07 13:00'],
    ['12-07 13:10', 'c', 'C', 'NI', 'No time this year. Close it.', '', 'Lost', { lost: 'Doing job / no time' }]]);
  L('Lakshay Bhatia', '11-08 12:29', 'O', 'da', 'web', { city: 'Panipat', tier: 'B' }, [
    ['11-09 10:20', 'c', 'NP', '', '', '11-10 13:00'],
    ['11-10 13:10', 'c', 'NP', '', '', '11-12 13:00'],
    ['11-12 13:20', 'c', 'SO', '', '', '11-16 13:00'],
    ['11-16 13:10', 'c', 'NP', '', '', '11-23 13:00'],
    ['11-23 13:30', 'w', 'Could not reach', '11-28 13:00'],
    ['11-28 13:10', 's', 'Lost', 'No reply on WhatsApp either. Closing it.', '', { lost: 'Unreachable' }]]);
  L('Ajay Rathee', '11-09 11:58', 'R', 'dmw', 'web', { city: 'Karnal', tier: 'A' }, [
    ['11-09 12:20', 'c', 'C', 'IC', 'Weekend batch.', '11-13 12:00', 'Contacted'],
    ['11-13 12:10', 'c', 'NP', '', '', '11-15 12:00'],
    ['11-15 12:20', 'c', 'C', 'R', 'Exams. Call on 11 Dec.', '12-11 11:30', 'Follow-up'],
    ['12-11 11:45', 'c', 'C', 'IC', 'Will visit next Saturday with his brother.', '12-19 11:00', 'Visit Booked', { visit: '12-19 11:00' }]]);
  L('Komal Verma', '11-10 15:19', 'S', 'gd', 'kA', { city: 'Karnal', tier: 'A', share: [{ user: 4, at: '12-09 18:20' }] }, [
    ['11-10 15:45', 'c', 'C', 'IC', 'Wants graphic design. Lives near the institute.', '11-14 16:00', 'Contacted'],
    ['11-14 16:10', 'c', 'B', '', '', '11-16 16:00'],
    ['11-16 16:20', 'c', 'C', 'R', 'Exams. Call after 5 Dec.', '12-07 18:00', 'Follow-up'],
    ['12-07 18:10', 'c', 'B', '', '', '12-09 18:00'],
    ['12-09 18:15', 'c', 'C', 'IC', 'Wants to visit on Sunday. Priya will show her the lab. Confirm on Friday evening.', '12-11 18:30']]);
  L('Nisha Garg', '11-11 10:41', 'K', 'da', 'kA', { city: 'Karnal', tier: 'A', email: true }, [
    ['11-11 11:20', 'c', 'C', 'IC', 'MBA. Wants data analytics.', '11-14 11:00', 'Contacted'],
    ['11-14 11:30', 'c', 'C', 'IC', 'Fee is fine. Will visit.', '11-21 12:00', 'Qualified'],
    ['11-21 12:10', 's', 'Visit Done', 'Visited with a friend.', '11-24 12:00'],
    ['11-24 12:20', 'c', 'C', 'SD', 'Wants to try a class first.', '12-08 12:00'],
    ['12-08 12:15', 'c', 'C', 'IC', 'Booked the demo for Saturday 12 Dec, 11 AM.', '12-11 17:00', 'Demo Booked', { demo: '12-12 11:00' }]]);
  L('Pallavi Mittal', '11-12 09:51', 'O', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true }, [
    ['11-12 10:20', 'c', 'C', 'IC', 'Graduate. Full course.', '11-14 12:00', 'Contacted'],
    ['11-14 12:10', 'c', 'C', 'IC', 'Visit on Saturday.', '11-21 11:00', 'Visit Booked', { visit: '11-21 11:00' }],
    ['11-21 11:20', 's', 'Visit Done', 'Visited.', '11-24 12:00'],
    ['11-24 12:10', 'c', 'C', 'IC', 'Booked the demo class.', '12-01 10:00', 'Demo Booked', { demo: '12-01 10:00' }],
    ['12-01 10:10', 's', 'Demo Initiated', 'Demo day 1.'],
    ['12-04 17:20', 'c', 'C', 'IC', 'Will pay on 10 Dec.'],
    ['12-10 12:30', 's', 'Admission', 'Paid the first instalment.']]);
  L('Ravi Kumar', '11-12 13:24', 'S', 'da', 'web', { city: 'Kaithal', tier: 'B', email: true }, [
    ['11-12 13:30', 'c', 'C', 'IC', 'BCA graduate. Wants data analytics.', '11-17 13:00', 'Contacted'],
    ['11-17 13:10', 'c', 'C', 'R', 'Has an interview. Call in December.', '12-11 10:00'],
    ['12-11 10:05', 'c', 'NP', '', '', '12-12 10:00'],
    ['12-11 14:30', 'c', 'C', 'SD', 'Got the job offer. Thinking of a weekend course instead.', '12-16 12:00']]);
  L('Sandeep Garg', '11-13 15:53', 'K', 'dmf', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['11-13 16:20', 'c', 'C', 'IC', 'Wants the full course, evening.', '11-17 16:00', 'Contacted'],
    ['11-17 16:30', 'c', 'C', 'IC', 'Visit booked for Saturday.', '11-21 11:00', 'Visit Booked', { visit: '11-21 11:00' }],
    ['11-21 11:40', 's', 'Visit Done', 'Visited.', '11-24 16:00'],
    ['11-24 16:10', 'c', 'NP', '', '', '11-26 16:00'],
    ['11-26 16:20', 'c', 'C', 'IC', 'Booked the demo for Monday 14 Dec.', '12-11 15:00', 'Demo Booked', { demo: '12-14 10:00' }],
    ['12-11 15:15', 'c', 'C', 'IC', 'Confirmed the Monday demo, 10 AM.', '12-13 17:00']]);
  L('Gaurav Sethi', '11-13 18:29', 'A', 'smm', 'rl', { city: 'Karnal', tier: 'B' }, [
    ['11-14 10:30', 'c', 'C', 'IC', 'Has a cafe. Wants social media marketing.', '11-18 10:00', 'Follow-up'],
    ['11-18 10:20', 'c', 'B', '', '', '11-20 10:00'],
    ['11-20 10:40', 'c', 'C', 'R', 'Busy with the cafe opening. Call on 10 Dec.', '12-10 10:00']]);
  L('Sahil Bansal', '11-14 11:22', 'P', 'dmw', 'web', { city: 'Karnal', tier: 'A', email: true }, [
    ['11-14 12:20', 'c', 'C', 'IC', 'Wants the weekend batch, starting January.', '11-18 12:00', 'Contacted'],
    ['11-18 12:10', 'c', 'C', 'IC', 'Fee is fine. Waiting for the January batch dates.', '12-01 12:00', 'Qualified'],
    ['12-01 12:30', 'c', 'C', 'SD', 'Still deciding between weekend and full course.', '12-11 10:30'],
    ['12-11 10:40', 'c', 'C', 'IC', 'Chose the weekend batch. Visit on Monday with his father.', '12-14 11:30', 'Visit Booked', { visit: '12-14 11:30' }]]);
  L('Kirti Grover', '11-16 10:03', 'S', 'gd', 'web', { city: 'Panipat', tier: 'B', email: true }, [
    ['11-16 10:50', 'c', 'C', 'SD', 'Wants the course in the evening. Works till 5 PM.', '11-20 18:00', 'Contacted'],
    ['11-20 18:10', 'c', 'NP', '', '', '11-22 18:00'],
    ['11-22 18:05', 'c', 'NP', '', '', '11-26 18:00'],
    ['11-26 18:10', 'c', 'C', 'NI', 'Not now. Maybe next year.', '12-26 12:00', 'Follow-up'],
    ['12-04 14:20', 'r', 'landing'],
    ['12-04 14:40', 'c', 'C', 'IC', 'Enquired again. Ready for the evening batch now.', '12-11 15:30'],
    ['12-11 15:40', 'c', 'C', 'IC', 'Asked for the evening batch fee. Sending it on WhatsApp.', '12-14 18:00'],
    ['12-11 15:42', 'w', 'Course details & fee']]);
  L('Tanvi Kalra', '11-17 11:49', 'O', 'gd', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['11-17 12:20', 'c', 'C', 'SD', 'Asked about the weekend design batch.', '11-21 12:00', 'Follow-up'],
    ['11-21 12:10', 'c', 'C', 'R', 'Exams. Call on 11 Dec.', '12-11 14:00'],
    ['12-11 14:15', 'c', 'NP', '', '', '12-12 14:00']]);
  L('Ankit Sharma', '11-19 11:30', 'P', 'gd', 'csvoth', { city: 'Kurukshetra', tier: 'B', enq: '11-14', by: 3, imp: 2 }, [
    ['11-19 12:00', 'c', 'C', 'SD', 'Met us at the college seminar. Asked for the syllabus on WhatsApp.', '11-23 12:00', 'Contacted'],
    ['11-19 12:02', 'w', 'Course details & fee'],
    ['11-23 12:10', 'c', 'NP', '', '', '11-25 12:00'],
    ['11-25 12:20', 'c', 'C', 'R', 'Travelling for a wedding. Call in December.', '12-11 09:30'],
    ['12-11 09:45', 'c', 'C', 'SD', 'Back home. Thinking about the January batch.', '12-16 11:00']]);
  L('Isha Jindal', '11-20 11:28', 'K', 'da', 'wa', { city: 'Ambala', tier: 'B', online: true }, [
    ['11-20 12:20', 'c', 'C', 'IC', 'Messaged on WhatsApp. Online data analytics.', '11-24 12:00', 'Follow-up'],
    ['11-24 12:10', 'c', 'C', 'R', 'Moving house. Call next month.', '12-11 09:30'],
    ['12-11 09:35', 'c', 'C', 'IC', 'Settled now. Wants a trial class of the online batch.', '12-15 10:00']]);
  L('Lovepreet Singh', '11-21 13:10', 'S', 'dmf', 'ch', { city: 'Chandigarh', tier: 'B',
    qa: [['What are you doing now?', 'Working (sales, 2 years)'], ['Preferred batch', 'Evening']] }, [
    ['11-21 13:30', 'c', 'C', 'IC', 'Wants the full course. Visit on 5 Dec.', '12-05 12:00', 'Visit Booked', { visit: '12-05 12:00' }],
    ['12-05 12:40', 's', 'Visit Done', 'Visited. Liked the placement record.', '12-08 13:00'],
    ['12-08 13:10', 'c', 'C', 'SD', 'Comparing with an institute in Chandigarh.', '12-11 13:00'],
    ['12-11 13:15', 'c', 'C', 'IC', 'Wants to see a demo class. Booked for Tuesday.', '12-15 11:00', 'Demo Booked', { demo: '12-15 11:00' }]]);
  L('Neeraj Kamboj', '11-23 11:49', 'A', 'dmw', 'ch', { city: 'Chandigarh', tier: 'B' }, [
    ['11-23 12:30', 'c', 'C', 'IC', 'Asked for a weekend batch in Chandigarh. Told him classes are in Karnal.', '11-27 12:00', 'Contacted'],
    ['11-27 12:10', 'c', 'C', 'SD', 'Will think about travelling.', '12-11 14:30', 'Follow-up'],
    ['12-11 14:40', 'c', 'NP', '', '', '12-12 14:30']]);
  L('Shivani Gupta', '11-24 10:05', 'P', 'dmf', 'ch', { city: 'Panchkula', tier: 'B', email: true }, [
    ['11-24 10:20', 'c', 'C', 'IC', 'Graduate, wants a job in digital marketing. Will visit with her mother.', '11-27 11:00', 'Contacted'],
    ['11-27 11:15', 'c', 'C', 'IC', 'Coming on Saturday 12 Dec at 11 AM with her mother. Confirm the day before.', '12-11 16:30', 'Visit Booked', { visit: '12-12 11:00' }]]);
  L('Harleen Kaur', '11-25 14:28', 'O', 'gd', 'ref', { city: 'Karnal', tier: 'A' }, [
    ['11-25 15:10', 'c', 'C', 'IC', 'Referred by her cousin, our student.', '11-28 15:00', 'Qualified'],
    ['11-28 15:10', 'c', 'C', 'SD', 'Will join in January. Call on 11 Dec.', '12-11 10:30'],
    ['12-11 10:45', 'c', 'C', 'IC', 'Visit on Saturday. Wants to see the design lab.', '12-12 11:30', 'Visit Booked', { visit: '12-12 11:30' }]]);
  L('Karan Mehta', '11-26 16:01', 'P', 'dmw', 'web', { city: 'Karnal', tier: 'A', email: 'karan.mehta@example.in' }, [
    ['11-26 16:20', 'c', 'C', 'IC', 'Wants the weekend batch. Will visit.', '11-30 12:00', 'Contacted'],
    ['11-30 12:10', 'c', 'C', 'IC', 'Visit fixed for 11 Dec, 1 PM.', '12-11 13:00', 'Visit Booked', { visit: '12-11 13:00' }],
    ['12-11 13:40', 's', 'Visit Done', 'Came with his cousin. Wants to see a demo class first.', '12-14 16:00']]);
  L('Abhishek Mehta', '11-26 17:42', 'O', 'dmw', 'rl', { city: 'Karnal', tier: 'B', email: 'karan.mehta@example.in' }, [
    ['11-27 10:15', 'c', 'C', 'IC', 'Weekend batch. Works in a bank.', '12-01 10:00', 'Contacted'],
    ['12-01 10:20', 'c', 'C', 'R', 'Year-end at the bank. Call on 11 Dec.', '12-11 11:00'],
    ['12-11 11:10', 'c', 'B', '', '', '12-11 15:30'],
    ['12-11 15:35', 'c', 'C', 'IC', 'Wants Sunday classes only. Sending the timetable.', '12-15 11:00'],
    ['12-11 15:37', 'w', 'Course details & fee']]);
  L('Arjun Sandhu', '11-27 14:03', 'K', 'dmf', 'rl', { city: 'Karnal', tier: 'A' }, [
    ['11-27 14:50', 'c', 'C', 'IC', 'Wants the full course. Saw the reel.', '12-01 12:00', 'Contacted'],
    ['12-01 12:10', 'c', 'C', 'IC', 'Booked the demo for 10 Dec.', '12-10 10:00', 'Demo Booked', { demo: '12-10 10:00' }],
    ['12-10 10:15', 's', 'Demo Initiated', 'Demo day 1. Came on time.']]);
  L('Rohit Jangra', '11-28 11:38', 'A', 'da', 'web', { city: 'Karnal', tier: 'A' }, [
    ['11-28 12:20', 'c', 'C', 'IC', 'Wants data analytics. Visit on Saturday 12 Dec. Confirm on the 10th.', '12-10 18:00', 'Visit Booked', { visit: '12-12 12:00' }]]);
  L('Simranjeet Kaur', '11-28 18:02', 'P', 'smm', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['11-30 10:15', 'c', 'C', 'IC', 'Runs a boutique. Wants to learn Instagram marketing for her shop.', '12-04 17:00', 'Follow-up'],
    ['12-04 17:10', 'c', 'SO', '', '', '12-07 17:00'],
    ['12-07 17:05', 'c', 'NP', '', '', '12-08 17:30'],
    ['12-08 17:35', 'c', 'SO', '', 'Switched off twice. Try in the evening.', '12-11 17:30']]);
  L('Manpreet Kaur', '11-29 11:21', 'S', 'gd', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['11-30 11:00', 'c', 'C', 'IC', '12th pass. Wants graphic design with a job.', '12-03 11:00', 'Contacted'],
    ['12-03 11:20', 'c', 'C', 'IC', 'The fee is fine with her family.', '12-11 11:30', 'Qualified'],
    ['12-11 11:40', 'c', 'NP', '', '', '12-12 11:30']]);
  L('Yash Chawla', '11-30 10:53', 'O', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true }, [
    ['11-30 11:20', 'c', 'C', 'IC', 'BBA student. Full course.', '12-02 12:00', 'Contacted'],
    ['12-02 12:10', 'c', 'C', 'IC', 'Visit on Saturday.', '12-05 12:00', 'Visit Booked', { visit: '12-05 12:00' }],
    ['12-05 12:30', 's', 'Visit Done', 'Visited with his father.', '12-09 12:00'],
    ['12-09 12:20', 'c', 'C', 'SD', 'His father wants to talk about the fee.', '12-11 16:30']]);
  /* ---------- December ---------- */
  L('Vikas Chauhan', '12-01 12:10', 'P', 'dmf', 'walk', { city: 'Karnal', tier: 'A', notes: 'Came with a friend who is in our weekend batch.' }, [
    ['12-01 12:15', 'c', 'C', 'IC', 'Walked in with a friend. Wants the full course.', '12-03 11:00', 'Qualified'],
    ['12-03 11:10', 'c', 'C', 'IC', 'Booked the free demo class for 10 Dec.', '12-10 10:00', 'Demo Booked', { demo: '12-10 10:00' }],
    ['12-10 10:05', 's', 'Demo Initiated', 'Demo day 1 done. Liked the SEO class.'],
    ['12-11 13:30', 'c', 'C', 'IC', 'Demo day 2. Asked for the scholarship form.', '12-12 17:00']]);
  L('Divya Yadav', '12-01 18:23', 'K', 'dmw', 'kA', { city: 'Karnal', tier: 'A', touch: [{ at: '12-03 20:10', source: 'sheet' }] }, [
    ['12-02 10:10', 'c', 'C', 'IC', 'Weekend batch. Visit on Saturday 12 Dec.', '12-11 18:00', 'Visit Booked', { visit: '12-12 11:00' }]]);
  L('Tanya Bhalla', '12-02 13:18', 'P', 'smm', 'rl', { city: 'Karnal', tier: 'A' }, [
    ['12-02 14:20', 'c', 'C', 'IC', 'Student, 2nd year. Wants a short social media course.', '12-05 14:00', 'Contacted'],
    ['12-05 14:10', 'c', 'C', 'SD', 'The fee is too high for her. Will ask her parents.', '12-10 14:00'],
    ['12-10 14:05', 'c', 'C', 'NI', 'Her parents said no for now.', '', 'Lost', { lost: "Can't afford fee" }]]);
  L('Manish Kadian', '12-03 10:10', 'A', 'gd', 'gd', { city: 'Karnal', tier: 'A' }, [
    ['12-03 10:30', 'c', 'C', 'IC', 'Wants graphic design. Visit next week.', '12-07 12:00', 'Contacted'],
    ['12-07 12:20', 'c', 'C', 'IC', 'Visit fixed for Saturday 12 Dec.', '12-11 11:00', 'Visit Booked', { visit: '12-12 12:00' }],
    ['12-11 11:20', 'c', 'C', 'IC', 'Confirmed the visit for tomorrow, 12 noon.', '12-12 12:00']]);
  L('Aakash Dahiya', '12-03 13:04', 'A', 'dmw', 'lp', { city: 'Karnal', tier: 'B', email: true }, [
    ['12-03 13:50', 'c', 'C', 'IC', 'Asked about the weekend batch.', '12-07 13:00', 'Contacted'],
    ['12-07 13:20', 'c', 'C', 'SD', 'Lives in Delhi now. May not travel.', '12-11 12:00'],
    ['12-11 12:10', 'c', 'C', 'NI', 'Moved to Delhi. Cannot come to Karnal.', '', 'Lost', { lost: 'Wrong location' }]]);
  L('Vivek Kumar', '12-03 17:45', 'S', 'dmw', 'ch', { city: 'Chandigarh', tier: 'B' }, [
    ['12-04 10:30', 'c', 'C', 'IC', 'Works in sales. Weekend only.', '12-07 11:00', 'Contacted'],
    ['12-07 11:10', 'c', 'B', '', '', '12-09 11:00']]);
  L('Anjali Rana', '12-04 16:40', 'P', 'gd', 'ref', { city: 'Karnal', tier: 'A', notes: 'Referred by Payal Devi (admitted in December).' }, [
    ['12-04 16:50', 'c', 'C', 'SD', 'Her exam result comes on Monday 14 Dec. Will decide after.', '12-14 13:00', 'Follow-up']]);
  L('Rohan Malhotra', '12-05 11:24', 'O', 'dmf', 'walk', { city: 'Karnal', tier: 'A', email: true, notes: 'Walked in with his elder brother after seeing our banner at the bus stand.' }, [
    ['12-05 11:40', 's', 'Visit Done', 'Walk-in. Saw the lab and the placement list with his brother.', '12-07 11:00'],
    ['12-07 11:15', 'c', 'C', 'IC', 'Wants the January batch. Booked the demo class for tomorrow, 10 AM.', '12-08 17:00', 'Demo Booked', { demo: '12-08 10:00' }],
    ['12-08 10:10', 's', 'Demo Initiated', 'Demo day 1. Came ten minutes early.'],
    ['12-10 12:20', 's', 'Admission', 'Paid the first instalment. Batch starts 4 Jan.']]);
  L('Muskan Batra', '12-05 11:20', 'K', 'gd', 'gd', { city: 'Karnal', tier: 'A' }, [
    ['12-05 11:40', 'c', 'C', 'IC', 'Wants a design course. 12th pass.', '12-08 11:00', 'Follow-up'],
    ['12-08 11:10', 'c', 'NP', '', '', '12-10 11:00'],
    ['12-10 11:20', 'c', 'C', 'SD', 'Asked if she needs her own laptop.', '12-11 12:00'],
    ['12-11 12:15', 'c', 'C', 'IC', 'Will visit on Saturday with her father.', '12-12 15:00', 'Visit Booked', { visit: '12-12 15:00' }]]);
  L('Mehak Arora', '12-05 18:10', 'P', 'gd', 'gd', { city: 'Karnal', tier: 'A' }, [
    ['12-07 11:00', 'c', 'NP', '', '', '12-08 11:00'],
    ['12-08 11:20', 'c', 'NP', '', '', '12-10 11:00'],
    ['12-10 11:10', 'c', 'B', '', '', '12-11 14:00'],
    ['12-11 14:10', 'c', 'NP', '', 'Fourth try. Sent nothing yet on WhatsApp.', '12-18 14:00']]);
  L('Parveen Kumar', '12-06 14:41', 'A', 'dmw', 'web', { city: 'Jind', tier: 'B' }, [
    ['12-07 10:00', 'c', 'NP', '', '', '12-08 10:00'],
    ['12-08 10:20', 'c', 'C', 'IC', 'Weekend batch. Lives in Jind, an hour away.', '12-11 10:00', 'Follow-up'],
    ['12-11 10:10', 'c', 'NP', '', '', '12-11 15:00'],
    ['12-11 15:10', 'c', 'C', 'SD', 'Asked about the bus timings from Jind. Will decide by Monday.', '12-14 11:00']]);
  L('Ishaan Chopra', '12-07 12:03', 'S', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true, touch: [{ at: '12-09 09:15', source: 'sheet' }],
    qa: [['What are you doing now?', 'College student (final year)'], ['Preferred batch', 'Weekday morning']] }, [
    ['12-07 12:50', 'c', 'C', 'IC', 'Final-year student. Wants the full course from January.', '12-09 12:00', 'Contacted'],
    ['12-09 12:10', 'c', 'C', 'SD', 'Filled the website form too. Asked about placement.', '12-11 12:00'],
    ['12-11 12:05', 'c', 'C', 'IC', 'Sent the placement list. Visit on Monday.', '12-14 12:00', 'Visit Booked', { visit: '12-14 12:00' }]]);
  L('Simarpreet Kaur', '12-07 12:47', 'K', 'gd', 'ref', { city: 'Karnal', tier: 'A', notes: 'Referred by Meenakshi Juneja, our graphic design student.' }, [
    ['12-07 12:55', 'c', 'C', 'IC', 'Referred by Meenakshi. Wants the graphic design course. Visit tomorrow with her mother.', '12-08 17:00', 'Visit Booked', { visit: '12-08 11:30' }],
    ['12-08 11:50', 's', 'Visit Done', 'Visited with her mother. Liked the student portfolios.', '12-09 10:30'],
    ['12-09 10:40', 'c', 'C', 'IC', 'Booked the demo class for today, 3 PM.', '12-09 17:30', 'Demo Booked', { demo: '12-09 15:00' }],
    ['12-09 15:05', 's', 'Demo Initiated', 'Demo day 1.'],
    ['12-10 15:30', 's', 'Admission', 'Paid the full fee after the second class. Joins the January batch.']]);
  L('Tarun Gill', '12-07 19:20', 'P', 'dmw', 'rl', { city: 'Karnal', tier: 'B' }, [
    ['12-08 10:10', 'c', 'NP', '', '', '12-09 10:00'],
    ['12-09 10:20', 'c', 'C', 'IC', 'Works in a mobile shop. Only Sundays free. Weekend batch.', '12-11 11:00', 'Contacted'],
    ['12-11 11:05', 'c', 'C', 'R', 'Busy at the shop today. Call on Saturday morning.', '12-12 10:30']]);
  L('Kajal Arya', '12-08 11:04', 'A', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true,
    qa: [['What are you doing now?', 'Graduate (B.Com)'], ['Preferred batch', 'Weekday morning']] }, [
    ['12-08 11:20', 'c', 'C', 'IC', 'Graduate. Wants the full course with placement.', '12-10 11:00', 'Contacted'],
    ['12-10 11:15', 'c', 'C', 'IC', 'The fee is fine. Will visit with her sister.', '12-11 13:00', 'Qualified'],
    ['12-11 13:10', 'c', 'C', 'IC', 'Visit on Monday at 12 noon.', '12-14 12:00', 'Visit Booked', { visit: '12-14 12:00' }]]);
  L('Kiran Bala', '12-08 15:10', 'P', 'dmf', 'lp', { city: 'Yamunanagar', tier: 'B', email: true }, [
    ['12-08 15:25', 'c', 'C', 'IC', 'BBA graduate. Wants placement help.', '12-10 15:00', 'Follow-up'],
    ['12-10 15:10', 'c', 'NP', '', '', '12-11 15:00'],
    ['12-11 15:20', 'c', 'NP', '', '', '12-13 15:00']]);
  L('Vishal Rana', '12-08 17:07', 'K', 'dmw', 'gs', { city: 'Karnal', tier: 'A' }, [
    ['12-08 17:35', 'c', 'C', 'IC', 'Called us after a Google search. Weekend batch.', '12-11 14:00', 'Contacted'],
    ['12-11 14:20', 'c', 'B', '', '', '12-12 14:00']]);
  L('Nisha Thakur', '12-09 09:55', 'P', 'dmw', 'wam', { city: 'Kaithal', tier: 'B', online: true,
    qa: [['Which course?', 'Digital Marketing – Weekend'], ['What are you doing now?', 'Working · office assistant'], ['Online or in class?', 'Online'], ['City', 'Kaithal']] }, [
    ['12-09 10:10', 'c', 'C', 'IC', 'Asked for the online batch timings.', '12-11 12:30', 'Follow-up'],
    ['12-11 12:35', 'c', 'C', 'SD', 'Will join if the online batch has evening classes. Checking with her office.', '12-15 12:30'],
    ['12-11 12:40', 'w', 'General']]);
  L('Jasleen Kaur', '12-09 16:20', 'S', 'smm', 'lp', { city: 'Karnal', tier: 'B', email: true }, [
    ['12-09 16:40', 'c', 'B', '', '', '12-10 16:00'],
    ['12-10 16:10', 'c', 'C', 'IC', 'Wants Instagram marketing for her bakery.', '12-11 16:00', 'Follow-up'],
    ['12-11 16:05', 'c', 'C', 'IC', 'Will visit on Monday with her husband.', '12-14 15:00', 'Visit Booked', { visit: '12-14 15:00' }]]);
  L('Varun Khanna', '12-10 09:56', 'A', 'dmf', 'kA', { city: 'Karnal', tier: 'A' }, [
    ['12-10 10:45', 'c', 'C', 'IC', 'Graduate. Wants the full course.', '12-11 11:30', 'Follow-up'],
    ['12-11 11:40', 'c', 'C', 'IC', 'Fee is fine. Will visit on Tuesday.', '12-15 11:00', 'Qualified']]);
  L('Deepak Rohilla', '12-10 17:20', '', 'dmw', 'walk', { city: 'Karnal', tier: 'A', by: 2, notes: 'Walked in at the front desk and asked for the weekend batch. Not given to anyone yet.' }, []);
  /* ---------- today, Fri 11 Dec ---------- */
  L('Ritika Bansal', '12-11 09:40', 'S', 'dmf', 'kA', { city: 'Karnal', tier: 'A', email: true,
    qa: [['What are you doing now?', 'B.Com final year'], ['Preferred batch', 'Weekday evening']] }, [
    ['12-11 09:52', 'c', 'C', 'IC', 'Final-year B.Com. Asked for the fee in two parts. Call after 5 PM.', '12-11 17:30', 'Contacted']]);
  L('Arjun Khurana', '12-11 10:55', 'K', 'gd', 'gd', { city: 'Karnal', tier: 'B' }, [
    ['12-11 11:10', 'c', 'NP', '', '', '12-11 15:00'],
    ['12-11 15:05', 'c', 'C', 'SD', 'Has a design job offer. Comparing our portfolio course. Sent the course details.', '12-14 12:00', 'Follow-up'],
    ['12-11 15:07', 'w', 'Course details & fee']]);
  L('Sneha Ahuja', '12-11 12:20', 'A', 'dmw', 'web', { city: 'Panipat', tier: 'B', email: true }, [
    ['12-11 12:41', 'c', 'B', '', '', '12-11 16:00']]);
  L('Nikhil Taneja', '12-11 13:45', 'O', 'da', 'wam', { city: 'Karnal', tier: 'B', email: true,
    qa: [['Which course?', 'Data Analytics'], ['What are you doing now?', 'Working · accounts'], ['Online or in class?', 'In class, weekend'], ['City', 'Karnal']] }, [
    ['12-11 13:58', 'c', 'C', 'IC', 'Works in accounts. Wants Data Analytics on weekends. Demo class on Saturday.', '12-12 11:00', 'Demo Booked', { demo: '12-12 11:00' }]]);
  L('Gurpreet Kaur', '12-11 15:05', 'S', 'dmf', 'ch', { city: 'Mohali', tier: 'B',
    qa: [['What are you doing now?', '12th pass'], ['Preferred batch', 'Weekend']] }, []);
  L('Harpreet Singh', '12-11 15:32', 'P', 'dmw', 'web', { city: 'Karnal', tier: 'A', email: true, notes: 'Website form: “Is there a morning batch?”' }, []);
  L('Mohit Saini', '12-11 15:50', 'P', 'dmf', 'kB', { city: 'Karnal', tier: 'A' }, []);

  /* channel → source, platform, CRM campaign */
  var CHANNELS = {
    web: { source: 'sheet', platform: 'Website', campaign: 'Organic Post' },
    lp: { source: 'landing', platform: 'Landing Pages', campaign: 'Ads Campaign' },
    wam: { source: 'whatsapp', platform: 'WhatsApp Meta', campaign: 'Organic Post' },
    wa: { source: 'manual', platform: 'WhatsApp', campaign: 'Personal' },
    gs: { source: 'manual', platform: 'Google Search', campaign: 'Organic Post' },
    ref: { source: 'manual', platform: 'Referral', campaign: 'Reference' },
    walk: { source: 'manual', platform: 'Walk-in', campaign: 'Personal' },
    csvwalk: { source: 'csv', platform: 'Walk-in', campaign: 'Personal' },
    csvoth: { source: 'csv', platform: 'Other', campaign: 'Group Post' }
  };
  Object.keys(ADS).forEach(function (k) { CHANNELS[k] = { source: 'facebook', platform: ADS[k].platform, campaign: 'Ads Campaign', ad: k }; });

  /* ======================================================================== the rest of the world (settings-type records) */
  var IMPORTS = [
    { id: 3, filename: 'old-tracker-check.csv', by: 1, at: '2026-11-02 17:30', total: 5, duplicates: 5, failed: 0, status: 'done', problems: [] },
    { id: 1, filename: 'walkins-karnal-oct.csv', by: 2, at: '2026-10-05 11:00', total: 3, duplicates: 2, failed: 0, status: 'done', problems: [] },
    { id: 2, filename: 'dav-seminar-nov.csv', by: 3, at: '2026-11-19 11:30', total: 3, duplicates: 1, failed: 1, status: 'done', problems: [{ sheet_row: 3, message: 'Name is required' }] }
  ];
  /* email templates (server/src/defaults/emailTemplates.js); the owner switched three on */
  var EMAIL_TEMPLATES = [
    { key: 'welcome', label: 'New enquiry', hint: 'When a new lead arrives from an ad, the website or a landing page', extras: [], enabled: true,
      subject: 'Thanks for reaching out to HSIM', body: 'Hi {name},\n\nThanks for your enquiry about {course}. A counsellor from HSIM will call you shortly.\n\nIf you would like to talk sooner, just reply to this email and we will get back to you.\n\nHSIM Institute' },
    { key: 'followup_scheduled', label: 'Call booked', hint: 'When a counsellor schedules a follow-up call with the student', extras: ['{date}'], enabled: false,
      subject: 'We will call you on {date}', body: 'Hi {name},\n\nThanks for your time today. We have noted a call for {date} to talk about {course}.\n\nIf that no longer suits you, reply to this email and we will move it.\n\nHSIM Institute' },
    { key: 'demo_booked', label: 'Demo booked', hint: 'When a demo class is booked for the student', extras: ['{date}'], enabled: true,
      subject: 'Your free demo class is booked for {date}', body: 'Hi {name},\n\nYour free demo class for {course} is booked for {date}.\n\nPlease reach ten minutes early and bring a notebook. Reply to this email if you need to change the day.\n\nHSIM Institute' },
    { key: 'admission', label: 'Admission confirmed', hint: 'When a lead is moved to the Admission stage', extras: [], enabled: true,
      subject: 'Welcome to HSIM — your admission is confirmed', body: 'Hi {name},\n\nCongratulations. Your admission for {course} at HSIM Institute is confirmed.\n\nYour counsellor will share the batch timing and the first class date shortly.\nYour reference number is {lead_id} — please keep it for any query.\n\nHSIM Institute' }
  ];
  var ET = {}; EMAIL_TEMPLATES.forEach(function (t) { ET[t.key] = t; });
  /* WhatsApp templates (server/src/defaults/whatsappTemplates.js) */
  var WA_TEMPLATES = [
    { name: 'General', text: 'Hello {name}, this is {counsellor} from HSIM Institute. Thank you for your interest in our {course}. May I share the details with you? Please let me know a good time to call.' },
    { name: 'First contact', text: 'Hello {name}, {counsellor} here from HSIM Institute. We received your enquiry about the {course}. I would like to explain the syllabus, timings and fee — is now a good time to talk?' },
    { name: 'Could not reach', text: 'Hello {name}, I tried calling you about the {course} at HSIM Institute but could not reach you. Please tell me a convenient time and I will call back. — {counsellor}' },
    { name: 'Demo class invite', text: 'Hello {name}, you can attend a free 3-day demo class for the {course} before deciding. Tell me which day suits you and I will book your seat. — {counsellor}, HSIM Institute' },
    { name: 'Demo reminder', text: 'Hello {name}, a reminder that your demo class at HSIM Institute is tomorrow. Please reach 10 minutes early and bring a notebook. See you there! — {counsellor}' },
    { name: 'Course details & fee', text: 'Hello {name}, here are the details for the {course} at HSIM Institute: complete syllabus, practical training on live projects, and placement help after the course. I can share the fee structure and instalment options — shall I send them?' },
    { name: 'Follow-up later', text: 'Hello {name}, {counsellor} from HSIM Institute. You had asked me to get in touch after some time regarding the {course}. Our next batch is starting soon — would you like me to hold a seat for you?' },
    { name: 'Admission confirmed', text: 'Congratulations {name}! Your admission for the {course} at HSIM Institute is confirmed. I will share the batch timing and the first class date shortly. — {counsellor}' }
  ];
  /* admin actions that are not on a lead (Activity log "System & admin"); bulk counts come from the lead rows.
     [at, by, action, entity, summary, edits]. The older rows keep this module's own action keys (pages map them);
     rows added on 11 Dec carry live's own entity/action pair in those two slots. Every row also gets live_entity /
     live_action / entity_id / subject (auditRepo's columns) from LIVE_AUDIT below. CSV imports write no audit row on
     live (import.routes has no auditRepo.log): they show only as the per-lead "Imported" activities. */
  var AUDIT_RAW = [
    ['10-31 17:50', 1, 'spend.add', 'Ad spend', 'Spend recorded · Oct 2026 · Karnal Walk-in Promo'],
    ['10-31 18:00', 1, 'adaccount.off', 'HSIM Old Promo Ads', 'Ad account turned off: HSIM Old Promo Ads', [{ field: 'on', from: true, to: false }]],
    ['11-20 09:55', 1, 'user.update', 'Sunil Dhiman', 'Sign-in turned off: Sunil Dhiman', [{ field: 'is_active', from: true, to: false }]],
    ['11-20 10:00', 2, 'lead.bulk_assign', 'Leads', null],
    ['11-30 18:20', 1, 'spend.add', 'Ad spend', 'Spend recorded · Nov 2026 · Karnal Retarget · HSIM Karnal Ads'],
    ['11-28 16:10', 2, 'spend.add', 'Ad spend', 'Spend recorded · Nov 2026 · Pamphlets at Karnal colleges (not Facebook)'],
    ['12-01 10:00', 1, 'settings.sms_ad', 'Karnal Lead Form A', 'SMS verified by ad: Karnal Lead Form A marked SMS on from 1 Dec'],
    ['12-01 10:02', 1, 'settings.sms_ad', 'Karnal Lead Form B', 'SMS verified by ad: Karnal Lead Form B marked not verified from 1 Dec'],
    ['12-01 10:15', 1, 'settings.form_owner', 'DM Course · Chandigarh lead form', 'Form owner set: DM Course · Chandigarh lead form → Simran Kaur'],
    ['12-02 11:00', 1, 'settings.sms_ad', 'GD portfolio carousel', 'SMS verified by ad: GD portfolio carousel marked SMS on from 1 Dec'],
    ['12-02 11:04', 1, 'remove', 'ad_sms_period', 'SMS verified by ad: mark removed for GD portfolio carousel (SMS on from 1 Dec)'],
    ['12-04 12:30', 2, 'spend.add', 'Ad spend', 'Spend recorded · Dec 2026 · Karnal Admissions 2026 (no account)'],
    ['12-04 12:45', 2, 'update', 'ad_spend', 'Spend changed: ₹500 → ₹600 · Dec 2026 · Karnal Admissions 2026 (no account)', [{ field: 'amount', from: 500, to: 600 }]],
    ['12-05 10:00', 1, 'settings.sms_ad', 'Chandigarh Lead Form', 'SMS verified by ad: Chandigarh Lead Form marked SMS on from 5 Dec'],
    ['12-07 11:30', 1, 'adaccount.add', 'HSIM Tricity Leads', 'Ad account added: HSIM Tricity Leads'],
    ['12-10 11:20', 1, 'user.team_access', 'Anil Grewal', 'Team live given to Anil Grewal', [{ field: 'team', from: false, to: true }]],
    ['12-09 17:40', 1, 'user.team_access', 'Manoj Bhatia', 'Team live given to Manoj Bhatia, who can give it to other admins', [{ field: 'team', from: false, to: true }, { field: 'team_grant', from: false, to: true }]],
    ['12-11 09:40', 2, 'user.update', 'Rahul Sharma', 'New leads paused for Rahul Sharma (half day)', [{ field: 'assignment_paused', from: false, to: true }]],
    ['12-11 14:15', 2, 'settings.whatsapp_template', 'Demo reminder', 'WhatsApp template edited: Demo reminder']
  ];
  /* this module's action key → live's audit_log (entity, action, entity_id). Activity log kind: lead rows are "Lead changes". */
  var LIVE_AUDIT = {
    'spend.add': ['ad_spend', 'create'], 'adaccount.off': ['fb_ad_account', 'turn_off'], 'adaccount.add': ['fb_ad_account', 'create'],
    'user.team_access': ['user', 'permissions'], 'settings.sms_ad': ['ad_sms_period', 'mark'],
    'settings.form_owner': ['settings', 'update', 'facebook'], 'settings.whatsapp_template': ['settings', 'update', 'whatsapp'],
    'lead.bulk_assign': ['lead', 'bulk_update']
  };
  /* Team live presence today (the CRM's own beats: can't be derived from the lead rows, so it is set here and
     checked against them by check()). minutes active / idle / outside CRM add up to the day: first → end, where end is
     NOW for anyone whose CRM still beats (open, idle or in a background tab) and the last counted beat for someone who
     closed it (live presenceRepo dayFigures: day_start .. day_end). Rahul left at 2:10 PM; his tab beat on till 2:50 PM. */
  var PRESENCE = {
    1: { status: 'active', page: 'home', first: '09:58', last: '16:10', a: 190, i: 37, o: 145 },
    2: { status: 'background', page: null, first: '09:31', last: '15:12', a: 236, i: 40, o: 123 },
    3: null,
    4: { status: 'active', page: 'followups', first: '09:24', last: '16:10', a: 318, i: 38, o: 50 },
    5: { status: 'active', page: 'lead', lead: 'Jasleen Kaur', first: '09:40', last: '16:10', a: 300, i: 45, o: 45 },
    6: { status: 'active', page: 'lead', lead: 'Nisha Garg', first: '09:20', last: '16:10', a: 290, i: 60, o: 60 },
    7: { status: 'idle', page: 'followups', first: '09:55', last: '15:58', a: 250, i: 70, o: 55 },
    8: { status: 'active', page: 'lead', lead: 'Yash Chawla', first: '10:20', last: '16:10', a: 260, i: 40, o: 50 },
    9: { status: 'offline', page: null, first: '09:30', last: '14:10', end: '14:50', a: 210, i: 30, o: 80 },
    10: null, 11: null
  };
  var LAST_SEEN_BEFORE = { 3: '2026-12-10 18:05', 10: '2026-11-19 18:02', 11: '2026-12-09 17:45' };
  /* working-time windows of the tracked days before today (first seen → last seen) */
  var WORKDAYS = {
    '2026-12-09': { 1: ['10:05', '18:40'], 2: ['09:28', '18:10'], 3: ['10:30', '18:20'], 11: ['10:40', '17:45'], 4: ['09:20', '18:45'], 5: ['09:35', '18:50'], 6: ['09:15', '18:30'], 7: ['10:02', '18:35'], 8: ['10:15', '18:40'], 9: ['09:30', '18:30'] },
    '2026-12-10': { 1: ['10:12', '18:20'], 2: ['09:35', '18:05'], 3: ['10:30', '18:05'], 4: ['09:22', '18:40'], 5: ['09:38', '18:30'], 6: ['09:18', '18:25'], 7: ['10:05', '18:30'], 8: ['10:10', '18:35'], 9: ['09:32', '18:15'] }
  };
  var PAGE_LABEL = { home: 'Home', followups: 'Follow-ups', leads: 'Leads', lead: 'Lead', calling: 'Calling queue', reports: 'Reports', 'ad-spend': 'Ad Spend', settings: 'Settings' };

  /* ======================================================================== the rest of the book (generated, deterministic)
     The hand-written leads above carry the story; these fill in the everyday work around them, so any past day shows
     what a working day at HSIM looks like (5–8 new leads, 30–45 calls) and a week or a month adds up. Rules they keep,
     so that every number about TODAY stays exactly the story's:
       - leads arrive 1 Oct – 10 Dec (none today), through channels that were running that day (no Tricity ad: it has
         spent and brought nothing; WhatsApp Flow from 24 Nov; Chandigarh from 6 Nov; Diwali offer 15–31 Oct);
       - calls only on working days (Mon–Sat), 10:00 AM – 6:00 PM (from 10:20 AM on the two tracked days, inside every
         counsellor's working window); nothing is logged today;
       - every follow-up that came due before today was worked, moved or closed; a lead still open ends with its next
         call booked for 12 Dec or later (a booked visit or demo, too, is in the future), never in a running demo;
       - no-answer retries follow the live ladder (+1, +2, +4, +7 days); Sunil's open leads went to Aman on 20 Nov at
         10:00 AM (Neha's bulk move), and he logged nothing after his last evening, 19 Nov. */
  function generated() {
    var seed = 20261211;
    function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    function chance(p) { return rnd() < p; }
    function between(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
    function wpick(w) { var k = Object.keys(w), t = 0, i; for (i = 0; i < k.length; i++) t += w[k[i]]; var x = rnd() * t; for (i = 0; i < k.length; i++) { x -= w[k[i]]; if (x < 0) return k[i]; } return k[k.length - 1]; }
    function p2(n) { return ('0' + n).slice(-2); }
    function stamp(day, m) { return day + ' ' + p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
    function mins(at) { return +at.slice(11, 13) * 60 + +at.slice(14, 16); }
    function dow(day) { return new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))).getUTCDay(); }
    var FIRST = '2026-10-01', LAST = addDays(TODAY, -1), FUTURE = addDays(TODAY, 1);
    var SUNIL_OUT = '2026-11-19 18:00', HANDOVER = '2026-11-20 10:00', OUTAGE = { from: '2026-12-04 12:00', to: '2026-12-05 11:20' };
    var TRACKED = {}; Object.keys(WORKDAYS).forEach(function (d) { TRACKED[d] = 1; });
    function open(day) { return TRACKED[day] ? 10 * 60 + 20 : 10 * 60; }
    var SHUT = 18 * 60;
    function workday(day) { return dow(day) !== 0; }
    /* the first working moment at or after t */
    function workFrom(t) {
      var d = dayOf(t), m = mins(t);
      for (var g = 0; g < 14; g++) {
        if (workday(d)) { if (m < open(d)) m = open(d) + between(0, 35); if (m <= SHUT - 10) return stamp(d, m); }
        d = addDays(d, 1); m = 0;
      }
      return stamp(d, open(d));
    }
    var SLOTS = [600, 630, 660, 690, 720, 750, 840, 870, 900, 930, 960, 990, 1020, 1050];
    /* a follow-up date n days on: never a Sunday, and never today (a date that would land today or later goes to the
       first working day after it, 12 Dec at the earliest) */
    function dueAfter(fromDay, n, slot) {
      var d = addDays(fromDay, n); if (d < FUTURE && d >= TODAY) d = FUTURE;
      if (!workday(d)) d = addDays(d, chance(0.5) ? 1 : 2);     /* nobody books a Sunday: Monday or Tuesday */
      return stamp(d, slot != null ? slot : pick(SLOTS));
    }
    function callAt(due) {
      var d = dayOf(due), m = Math.max(open(d), mins(due) + between(-10, 35));
      if (m > SHUT - 5) m = SHUT - between(5, 25);
      return stamp(d, m);
    }

    var F_NAMES = ['Aarti', 'Anjali', 'Ankita', 'Bhawna', 'Chanchal', 'Deepika', 'Diksha', 'Garima', 'Heena', 'Jyoti', 'Kanika', 'Khushi', 'Kritika',
      'Lavanya', 'Mansi', 'Meghna', 'Monika', 'Neelam', 'Neha', 'Nikita', 'Pooja', 'Prachi', 'Preeti', 'Rashmi', 'Ritika', 'Ruchi', 'Sakshi', 'Sapna',
      'Shalini', 'Shikha', 'Shruti', 'Sneha', 'Sonam', 'Suman', 'Swati', 'Tanisha', 'Tanu', 'Vandana', 'Vanshika', 'Yamini', 'Aditi', 'Ishita', 'Muskan',
      'Palak', 'Riddhi', 'Sanjana', 'Shreya', 'Tamanna', 'Urvashi', 'Kashish'];
    var M_NAMES = ['Aditya', 'Akash', 'Aman', 'Anuj', 'Arpit', 'Ashish', 'Deepak', 'Dev', 'Gaurav', 'Harsh', 'Hemant', 'Himanshu', 'Jatin', 'Kartik',
      'Kunal', 'Lakshya', 'Manish', 'Mayank', 'Mohit', 'Naman', 'Nitin', 'Pankaj', 'Prateek', 'Rahul', 'Rajat', 'Rohit', 'Sachin', 'Sagar', 'Sahil',
      'Saurabh', 'Shivam', 'Shubham', 'Sumit', 'Tushar', 'Vaibhav', 'Varun', 'Vikram', 'Vinay', 'Vivek', 'Yogesh', 'Abhay', 'Chirag', 'Dhruv', 'Ishant',
      'Karan', 'Nikhil', 'Parth', 'Ritesh', 'Tarun', 'Ujjwal'];
    var SURNAMES = ['Sharma', 'Verma', 'Gupta', 'Yadav', 'Saini', 'Chauhan', 'Rana', 'Malik', 'Dhull', 'Kamboj', 'Jangra', 'Bansal', 'Goyal', 'Mittal',
      'Arora', 'Sethi', 'Kalra', 'Grover', 'Khurana', 'Sachdeva', 'Ahuja', 'Taneja', 'Narang', 'Chawla', 'Mehta', 'Rathi', 'Dahiya', 'Hooda', 'Sangwan',
      'Panwar', 'Rawat', 'Negi', 'Thakur', 'Sood', 'Batra', 'Munjal', 'Wadhwa', 'Bajaj', 'Garg', 'Jindal', 'Aggarwal', 'Tyagi', 'Kashyap', 'Pahwa', 'Bhardwaj'];
    var SIKH_F = ['Harpreet', 'Gurpreet', 'Jaspreet', 'Navpreet', 'Amanpreet', 'Rajwinder', 'Sukhpreet', 'Prabhjot', 'Ravneet', 'Kirandeep'];
    var SIKH_M = ['Gurpreet', 'Jaskaran', 'Harmanpreet', 'Sukhwinder', 'Arshdeep', 'Navdeep', 'Prabhjot', 'Manjot', 'Gurtej', 'Karanveer'];
    var SIKH_SUR = ['Sandhu', 'Gill', 'Brar', 'Dhillon', 'Sidhu', 'Virk', 'Bajwa', 'Cheema'];
    var used = {};
    RAW.forEach(function (r) { used[r.name] = 1; (r.o.merged || []).forEach(function (m) { used[m.name] = 1; }); });
    USERS_RAW.forEach(function (u) { used[u[1]] = 1; });
    function personName() {
      for (var g = 0; g < 200; g++) {
        var f = chance(0.48), n;
        if (chance(0.16)) n = f ? pick(SIKH_F) + ' ' + (chance(0.7) ? 'Kaur' : pick(SIKH_SUR)) : pick(SIKH_M) + ' ' + (chance(0.6) ? 'Singh' : pick(SIKH_SUR));
        else n = (f ? pick(F_NAMES) : pick(M_NAMES)) + ' ' + pick(SURNAMES);
        if (!used[n]) { used[n] = 1; return n; }
      }
      throw new Error('generated(): ran out of names');
    }

    var NOTES = {
      first: ['Wants the fee details and batch timings. Sent them on WhatsApp.', 'Interested in the weekend batch. Will discuss with his parents.',
        'Final-year B.Com student. Asked about placements.', 'Works in a shop till 6 PM, wants evening classes.', 'Asked if there is an online option. Explained the classroom batch.',
        'Wants to start in January after her exams.', 'Asked about the instalment plan.', 'Wants to learn Instagram ads for his family business.',
        'BA second year. Wants to freelance alongside college.', 'Asked how long the course is and if there is a certificate.'],
      nudge: ['Still deciding. Comparing with an institute in Panipat.', 'Will talk to his father this weekend.', 'Exams going on, call after they end.',
        'Busy with the college fest this week.', 'Said the fee is a bit high. Explained the instalments.', 'Wants to bring a friend along. Will confirm.',
        'Asked again about the batch timings.', 'Thinking about the weekend batch instead.', 'Waiting for her semester result.'],
      later: ['Asked to call back in the evening.', 'In class, call tomorrow.', 'Driving, asked to call later.', 'At work, call after 4 PM.'],
      qualify: ['Very keen. Wants to see the campus first.', 'Fee is fine with the family. Wants to visit.', 'Ready to join if the timings suit him.'],
      visitBook: ['Booked a campus visit.', 'Coming to see the lab with a friend.', 'Will visit after college with her mother.', 'Booked the visit for the morning.'],
      visitDone: ['Visited the campus. Liked the lab and the placement wall.', 'Came with her father. Asked about paying in two instalments.',
        'Saw a live class. Wants the demo.', 'Visited with a friend. Both are interested.', 'Visited. Asked about the laptop requirement.'],
      noShow: ['Did not come for the visit. Says exams are on; call next week.', 'Missed the visit — a family function. Wants to come later.'],
      demoBook: ['Booked the demo class.', 'Wants to attend the demo before paying.', 'Booked the 3-day demo.'],
      demoMiss: ['Missed the demo — had a fever. Re-booked.', 'Could not come for the demo, college exam clashed. Re-booked.'],
      demoStart: ['Demo day 1.', 'Demo day 1. Came on time.', 'Demo day 1 done.'],
      admit: ['Paid the first instalment. Batch starts 4 Jan.', 'Paid the full fee. Joins the next batch.', 'Admission done. Batch starts next Monday.',
        'Paid the registration and the first instalment.'],
      demoLost: ['Liked the demo but the fee is too much for now.', 'Joined another institute closer to home after the demo.'],
      lostFirst: { 'Not interested': 'Not interested any more.', 'Just enquiring': 'Was only checking the fee. Not planning to join.',
        "I didn't put any enquiry": 'Says he never filled any form.', 'Wrong location': 'Lives in Hisar, too far to come daily.',
        "Can't afford fee": 'Cannot afford the fee this year.', 'Doing job / no time': 'Got a job, no time for classes now.' },
      lostLater: { "Can't afford fee": 'Family cannot manage the fee right now.', 'Went to competitor': 'Joined another institute in Karnal.',
        'Doing job / no time': 'Started a job. Will call us if he has time later.', 'Not interested': 'Not interested any more.' },
      zReason: ['Asked on WhatsApp to call after the weekend.', 'Exam tomorrow — asked for a call later in the week.', 'Out of town till then, said on WhatsApp.',
        'Asked to call after his salary day.'],
      fReason: ['Replied on WhatsApp: will decide after talking to her parents.', 'Replied on WhatsApp: wants the weekend batch timings again.'],
      note: ['Elder brother called on her behalf; asked about the course length.', 'Asked if the certificate is recognised. Shared the details.',
        'Will come with two friends if the fee can be adjusted.']
    };

    /* which channel a lead came in through, by what was running that day */
    function channelFor(day) {
      var w = { kA: 26, web: 14, lp: 5, walk: 4, ref: 3, gs: 3, wa: 3 };
      if (day >= '2026-10-15' && day <= '2026-10-31') w.dw = 18;
      if (day >= '2026-11-06') w.ch = 12;
      if (day >= '2026-11-10') w.rl = 9;
      if (day >= '2026-11-24') w.wam = 5;
      if (day >= '2026-12-01') { w.kB = 9; w.gd = 7; }
      if (!workday(day)) { delete w.walk; delete w.ref; delete w.gs; }
      return wpick(w);
    }
    function courseFor(ch) {
      if (ch === 'rl') return 'dmw';
      if (ch === 'gd') return 'gd';
      if (ADS[ch]) return wpick({ dmf: 70, dmw: 20, smm: 10 });
      return wpick({ dmf: 40, dmw: 20, gd: 15, da: 12, smm: 13 });
    }
    function cityFor(ch) {
      if (ch === 'ch') return wpick({ Chandigarh: 50, Mohali: 25, Panchkula: 25 });
      return wpick({ Karnal: 60, Panipat: 10, Kurukshetra: 10, Kaithal: 8, Yamunanagar: 7, Gharaunda: 5 });
    }
    var MANUAL = { walk: 1, ref: 1, gs: 1, wa: 1 };
    var rr = 0;
    function ownerFor(created) {
      var pool = ['P', 'S', 'K', 'A', 'O', 'R']; if (created < SUNIL_OUT) pool.push('U');
      return pool[rr++ % pool.length];
    }
    var storyDay = {}; RAW.forEach(function (r) { var d = dayOf(r.created); storyDay[d] = (storyDay[d] || 0) + 1; });

    for (var day = FIRST; day <= LAST; day = addDays(day, 1)) {
      var wd = dow(day), want = wd === 0 ? 3 : wd === 6 ? 5 : (day >= '2026-12-01' ? 7 : 6) - (chance(0.3) ? 1 : 0);
      var n = Math.max(wd === 0 ? 3 : 0, want - (storyDay[day] || 0)), times = [], picks = [], k;
      for (k = 0; k < n; k++) picks.push(channelFor(day));
      /* the ads bring in at least three a day, spread through the day the way a running campaign does, so the Facebook
         feed never goes six open hours without a lead — except on 4 Dec, when the Karnal page's token ran out at noon
         and nothing came until 11:20 AM the next day (the bell's source_down and source_ok) */
      for (k = 0; k < picks.length && picks.filter(function (c) { return ADS[c]; }).length < Math.min(3, n); k++) if (!ADS[picks[k]]) picks[k] = day >= '2026-11-06' && chance(0.3) ? 'ch' : 'kA';
      var ads = picks.filter(function (c) { return ADS[c]; }), lo = 8 * 60, hi = day === LAST ? 17 * 60 + 40 : 21 * 60;
      if (day === OUTAGE.from.slice(0, 10)) hi = mins(OUTAGE.from) - 15;
      if (day === OUTAGE.to.slice(0, 10)) lo = mins(OUTAGE.to) + 10;
      ads.forEach(function (c, i) {
        /* yesterday's last ad lead comes late in the afternoon, so the feed is not "quiet" when today's first one lands */
        var step = (hi - lo) / ads.length, m = Math.min(hi, Math.round(lo + (i + (day === LAST ? 1 : 0.5)) * step + (rnd() - 0.5) * Math.min(70, step / 2)));
        if (m % 5 === 0) m += 2;
        times.push([m, c]);
      });
      picks.filter(function (c) { return !ADS[c]; }).forEach(function (c) {
        var m = MANUAL[c] ? between(10 * 60 + 15, 17 * 60 + 30) : wpick({ a: 2, b: 6, c: 7, d: 4, e: 2 });
        if (!MANUAL[c]) m = { a: between(8 * 60, 9 * 60 + 59), b: between(10 * 60, 12 * 60 + 59), c: between(13 * 60, 16 * 60 + 59), d: between(17 * 60, 19 * 60 + 59), e: between(20 * 60, 22 * 60 + 30) }[m];
        if (day === LAST) m = Math.min(m, 16 * 60 + 50);
        if (m % 5 === 0) m += 2;
        times.push([m, c]);
      });
      times.sort(function (a, b) { return a[0] - b[0]; });
      times.forEach(function (x) { makeLead(stamp(day, x[0]), x[1]); });
    }

    function makeLead(created, ch) {
      var name = personName(), owner = ownerFor(created), course = courseFor(ch), city = cityFor(ch);
      var o = { city: city, tier: city === 'Karnal' || city === 'Chandigarh' || city === 'Mohali' || city === 'Panchkula' ? 'A' : 'B' };
      if (chance(0.4)) o.email = true;
      if (ch === 'ref') o.referral = { name: pick(['Meenakshi Juneja', 'Payal Devi', 'Rajat Goyal']) };
      var ev = [], S = { stage: 'New', missed: 0, owner: owner, due: null, done: false, rounds: 0, heat: wpick({ hot: 18, warm: 48, cold: 34 }) };
      /* Sunil's last evening: anything he would have done after it waits for Aman, who got the lead in Neha's bulk move */
      function when(t) {
        if (S.owner === 'U' && t >= SUNIL_OUT) {
          ev.push([HANDOVER, 'a', 'A', { by: 2 }]); S.owner = 'A';
          if (t < HANDOVER) t = workFrom(stamp(dayOf(HANDOVER), 10 * 60 + between(20, 90)));
        }
        return t;
      }
      function push(e) { e[0] = when(e[0]); ev.push(e); return e[0]; }
      function close() { S.done = true; S.due = null; }
      function lost(t, status, reason, note) { push([t, 'c', status, status === 'C' ? 'NI' : 'U', note, '', 'Lost', { lost: reason }]); close(); }
      function book(t, days, slot) { S.due = dueAfter(dayOf(t), days, slot); return S.due; }
      var MOVE = { Contacted: 1, 'Follow-up': 1, Qualified: 1 };
      function ladder() { return [1, 2, 4, 7][Math.min(3, S.missed)]; }
      function missedCall(t) {
        var st = wpick({ NP: 62, SO: 14, B: 24 });
        if (S.missed >= (S.heat === 'cold' ? 4 : 5) && chance(0.7)) { lost(t, st, 'Unreachable', 'No answer after ' + (S.missed + 1) + ' tries.'); return; }
        var next = book(t, ladder()); S.missed++;
        t = push([t, 'c', st, '', '', next]);
        if (S.missed === 2 && chance(0.55)) { if (chance(0.85)) push([addMin(t, 2), 'w', 'Could not reach']); else push([addMin(t, 2), 'o', 'Could not reach']); }
      }
      /* a connected call on an ordinary follow-up (or the first one) */
      function talk(t, first) {
        S.missed = 0;
        var heat = S.heat, r = rnd();
        if (first && (heat === 'cold' && r < 0.22 || r < 0.05)) {
          var why = wpick({ 'Not interested': 4, 'Just enquiring': 4, "I didn't put any enquiry": 2, 'Wrong location': 2, "Can't afford fee": 2, 'Doing job / no time': 1 });
          lost(t, 'C', why, NOTES.lostFirst[why]); return;
        }
        if (!first && heat === 'cold' && S.rounds >= 2 && chance(0.3) || !first && heat === 'warm' && S.rounds >= 4 && chance(0.15)) {
          var why2 = wpick({ "Can't afford fee": 3, 'Went to competitor': 3, 'Doing job / no time': 2, 'Not interested': 2 });
          lost(t, 'C', why2, NOTES.lostLater[why2]); return;
        }
        if (S.stage === 'Visit Done' && (heat === 'hot' || chance(0.35))) { bookDemo(t); return; }
        if (S.stage === 'Qualified' && (heat === 'hot' || chance(0.3))) { bookVisit(t); return; }
        var to = '', note, oc, days;
        if (first) { to = heat === 'hot' && chance(0.5) ? 'Qualified' : 'Contacted'; note = to === 'Qualified' ? pick(NOTES.qualify) : pick(NOTES.first); oc = 'IC'; days = heat === 'cold' ? between(3, 6) : between(1, 4); }
        else if (heat === 'hot' && MOVE[S.stage]) { to = 'Qualified'; note = pick(NOTES.qualify); oc = 'IC'; days = between(1, 3); }
        else if (chance(0.18)) { note = pick(NOTES.later); oc = 'R'; days = 1; }
        else { to = S.stage === 'Contacted' && chance(0.5) ? 'Follow-up' : ''; note = pick(NOTES.nudge); oc = 'SD'; days = heat === 'cold' ? between(5, 10) : between(2, 6); if (chance(0.08)) days = 12; }
        if (to === S.stage) to = '';
        var next = book(t, days);
        t = push([t, 'c', 'C', oc, note, next, to]);
        if (to) S.stage = to;
        if (first && chance(0.5)) push([addMin(t, between(2, 6)), 'w', 'Course details & fee']);
      }
      function bookVisit(t) {
        var v = dueAfter(dayOf(t), between(1, 4), pick([660, 690, 720, 900, 930, 960]));
        var next = stamp(dayOf(v), 17 * 60);
        t = push([t, 'c', 'C', 'IC', pick(NOTES.visitBook), next, 'Visit Booked', { visit: v }]);
        S.stage = 'Visit Booked'; S.due = next; S.visit = v;
      }
      function bookDemo(t) {
        var d = dueAfter(dayOf(t), between(1, 3), pick([600, 660, 900, 960]));
        if (dayOf(d) > addDays(LAST, -3) && dayOf(d) < FUTURE) d = dueAfter(FUTURE, 0, pick([600, 660, 900, 960]));
        var next = stamp(dayOf(d), 17 * 60);
        t = push([t, 'c', 'C', 'IC', pick(NOTES.demoBook), next, 'Demo Booked', { demo: d }]);
        S.stage = 'Demo Booked'; S.due = next; S.demo = d;
      }
      /* first touch: a few minutes after a daytime enquiry, else the next working morning */
      var t0 = workFrom(addMin(created, between(4, 70)));
      if (dayOf(t0) >= TODAY) t0 = addMin(created, between(3, 8));      /* a lead of yesterday evening is called before 6 PM */
      if (chance(0.74)) talk(t0, true); else missedCall(t0);
      for (var guard = 0; guard < 30 && !S.done && S.due && dayOf(S.due) < TODAY; guard++) {
        S.rounds++;
        if (S.stage === 'Visit Booked' && S.visit) {
          var v = S.visit; S.visit = null;
          if (chance(0.76)) { var vt = addMin(v, between(-5, 20)), nx = book(vt, between(1, 2)); push([vt, 's', 'Visit Done', pick(NOTES.visitDone), nx]); S.stage = 'Visit Done'; }
          else {
            var ct = callAt(S.due), r2 = rnd();
            if (r2 < 0.45) { var nx2 = book(ct, between(4, 7)); push([ct, 'c', 'C', 'SD', pick(NOTES.noShow), nx2, 'Follow-up']); S.stage = 'Follow-up'; }
            else if (r2 < 0.75) lost(ct, 'C', pick(['Not interested', 'Doing job / no time', "Can't afford fee"]), 'Did not come for the visit and is not interested now.');
            else missedCall(ct);
          }
          continue;
        }
        if (S.stage === 'Demo Booked' && S.demo) {
          var d0 = S.demo; S.demo = null;
          if (chance(0.86)) {
            var st0 = addMin(d0, between(3, 15)); push([st0, 's', 'Demo Initiated', pick(NOTES.demoStart)]); S.stage = 'Demo Initiated';
            var endDay = addDays(dayOf(d0), between(2, 3)); while (!workday(endDay)) endDay = addDays(endDay, 1);
            if (endDay > LAST) endDay = LAST;
            var et = stamp(endDay, between(11 * 60, 17 * 60 + 20));
            if (chance(0.55)) { push([et, 's', 'Admission', pick(NOTES.admit)]); close(); }
            else lost(et, 'C', pick(["Can't afford fee", 'Went to competitor']), pick(NOTES.demoLost));
          } else {
            var mt = callAt(S.due), nd = dueAfter(dayOf(mt), between(2, 4), pick([600, 660, 900, 960]));
            if (dayOf(nd) > addDays(LAST, -3) && dayOf(nd) < FUTURE) nd = dueAfter(FUTURE, 0, 660);
            S.due = stamp(dayOf(nd), 17 * 60);
            mt = push([mt, 'c', 'C', 'R', pick(NOTES.demoMiss), S.due]);
            push([addMin(mt, 1), 'b', nd]);
            S.demo = nd;
          }
          continue;
        }
        /* an ordinary follow-up: now and then moved first (a chip or the dialog), or closed with Done after a WhatsApp reply */
        if (chance(0.08)) {
          var zt = stamp(dayOf(S.due), between(open(dayOf(S.due)), open(dayOf(S.due)) + 50));
          if (zt < S.due && workday(dayOf(S.due))) { var nz = dueAfter(dayOf(S.due), between(1, 3)); S.due = nz; push([zt, 'z', nz, { reason: pick(NOTES.zReason) }]); continue; }
        }
        var t = callAt(S.due);
        if (chance(0.035) && S.stage !== 'New' && mins(t) < 16 * 60 + 30) {
          t = push([t, 'w', 'Course details & fee']); push([addMin(t, 30), 'd']);
          var nf = book(addMin(t, 32), between(2, 4)); push([addMin(t, 32), 'f', nf, { reason: pick(NOTES.fReason) }]); continue;
        }
        if (chance(0.02)) push([addMin(t, -3), 'n', pick(NOTES.note)]);
        if (chance(S.missed ? 0.45 : 0.2)) missedCall(t); else talk(t, S.stage === 'New');
      }
      L(name, created, owner, course, ch, o, ev);
      return name;
    }
  }
  generated();

  /* Follow-up comes BEFORE Contacted (stage order of 062), and a lead never falls back to it (owner, 18 Dec: "ek baar follow up
     stage se aage badh gaye, phir follow-up set kiya, to dubara Follow-up stage par nahi aana chahiye"): a next call can be set
     on any stage and never moves the stage. The rows above were written when Contacted came first, so their moves are put in
     today's order here: "Contacted, then Follow-up" becomes "Follow-up" (then Contacted, when the lead went further), and any
     other step back keeps the stage it was on. Dates, calls, notes and next calls stay as they are. */
  RAW.forEach(function (r) {
    var now = 'New', contacted = null;
    var moves = r.ev.map(function (e, i) { return { e: e, k: e[1] === 'c' ? 6 : 2, i: i, at: full(e[0]) }; })
      .filter(function (m) { return (m.e[1] === 'c' || m.e[1] === 's') && m.e[m.k]; })
      .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i; });
    moves.forEach(function (m, n) {
      var to = m.e[m.k];
      if (STAGE_IDX[to] < STAGE_IDX[now] && now !== 'Lost') {
        var on = to === 'Follow-up' && now === 'Contacted' && moves.slice(n + 1).some(function (x) { return x.e[x.k] !== 'Lost'; });
        if (to === 'Follow-up' && now === 'Contacted' && contacted) { contacted.e[contacted.k] = 'Follow-up'; now = 'Follow-up'; }
        to = m.e[m.k] = on ? 'Contacted' : '';
      }
      if (!to || to === now) return;
      if (to === 'Contacted') contacted = m;
      now = to;
    });
  });

  /* ======================================================================== the engine: rows → leads, calls, follow-ups, activities */
  var W = {};          /* the built world (replaced on every rebuild) */
  var listeners = [];

  function slug(name) { return name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.'); }
  function smsFor(adKey, created) {
    var m = null;
    SMS_MARKS.forEach(function (x) { if (x.ad === adKey && dayOf(created) >= x.from && (!m || x.from >= m.from)) m = x; });
    return m ? (m.on ? 'verified' : 'not_verified') : null;
  }
  function nextActionFor(stage) {
    if (stage === 'Visit Booked') return 'Confirm visit';
    if (stage === 'Qualified') return 'Book visit';
    return 'Call again';
  }
  /* live followupService.stageEndsChase: terminal (Admission, Lost) or a running demo (Demo Initiated). No next date is
     asked for there, and one sent with the save is dropped (leadService chaseEndedRule). */
  function endsChase(stage) { var s = STAGES[STAGE_IDX[stage]]; return !!s && (s.terminal || s.name === 'Demo Initiated'); }
  /* Follow-up picked for a lead already past it sets a date and nothing else: the lead never goes back to that stage (owner,
     18 Dec). Every stage picker asks this one rule, and the two savers below keep to it whatever a page sends. A closed lead
     (Admission, Lost) may still be reopened on any stage. */
  function dateOnly(from, to) { var s = STAGES[STAGE_IDX[from]]; return to === 'Follow-up' && !!s && !s.terminal && STAGE_IDX[from] > STAGE_IDX[to]; }
  /* the timeline notes live writes beside every follow-up it books, moves or closes (server/src/services/followupNotes.js).
     Live stores the raw 'YYYY-MM-DD HH:MM:SS'; the prototype writes the same sentence with the date in 12-hour words. */
  var NOTE = {
    CALL_CLOSE: 'Call logged — follow-up completed', DEMO_CLOSE: 'Demo started — follow-up completed',
    STAGE_CLOSE: 'Follow-up closed — lead moved to ', CALLED_LOST: 'Follow-up done — called, lead moved to ',
    DONE: 'Follow-up completed (was due ', SET: 'Follow-up set for ', RESCHEDULE: 'Follow-up rescheduled to ', MERGE: 'Merged duplicate HSIM-'
  };
  var ANCHOR = { name: 'Riya Sharma', id: 2214 };
  var CALLED_LOST_MIN = 2;          /* live CALLED_LOST_SECONDS = 120: a Lost within 2 min of her own call counts the follow-up done */
  function dueWords(at) { return fmt.day(at) + ', ' + fmt.time(at); }
  /* live demoService.schedule: every booking writes one system row (demoBasis reads these wordings) */
  var DEMO_NOTE = { SET: 'Demo scheduled for ', MOVED: 'Demo rescheduled to ', CLEARED: 'Demo slot cleared — no date booked' };
  /* live leadService.noteFollowupDropped: a date sent where the chase has ended is not kept, and the timeline says why */
  var DEMO_DROPPED_REASON = 'a lead in a running demo is chased by the demo alerts instead';
  function droppedReason(stage) { return stage === 'Demo Initiated' ? DEMO_DROPPED_REASON : stage + ' is a closed stage, and a closed lead is never reminded about a call'; }
  /* the save's own answer (live followup_notice), for a page's toast */
  var DROPPED_NOTICE = {
    demo: 'Saved — the next call was not set: a lead in a running demo is chased by the demo alerts. Set one when the demo ends.',
    closed: 'Saved — the next call was not set: a closed lead is never reminded about one. Reopen it if that call still has to happen.'
  };
  var TERMINAL_FOLLOWUP_MSG = 'This lead is closed (Admission / Lost) — move it back to an open stage before setting a follow-up';
  /* live WhatsAppButton: what the timeline says when WhatsApp is opened, and when the sender says it went */
  function waOpenedNote(t) { return t ? 'WhatsApp opened with the "' + t + '" template — not confirmed sent' : 'WhatsApp opened with no message ready — not confirmed sent'; }
  function waSentNote(t) { return t ? 'Template: ' + t + ' — confirmed sent' : 'Message typed in the chat — confirmed sent'; }
  /* live L1: the call's note is the follow-up's reason, cut honestly at 200 characters */
  function reasonOf(note) { if (note == null || note === '') return null; note = String(note); return note.length > 200 ? note.slice(0, 197) + '...' : note; }
  var TOUCH_PLATFORM = { facebook: 'Facebook', sheet: 'Website', landing: 'Landing Pages', whatsapp: 'WhatsApp Meta', csv: 'Other', manual: 'Other', api: 'Other', test: 'Other' };
  var EDITABLE = { name: 1, email: 1, alt_phone: 1, city: 1, tier: 1, online_batch: 1, notes: 1, referral_name: 1, campaign: 1, enquiry_date: 1, course: 1 };

  function build() {
    var rows = RAW.map(function (r, i) { return { r: r, i: i }; });
    rows.sort(function (a, b) { return a.r.created < b.r.created ? -1 : a.r.created > b.r.created ? 1 : a.i - b.i; });
    var leads = [], calls = [], fus = [], acts = [], feed = [], merged = {}, leadAudit = [];
    var ids = { call: 0, fu: 0, act: 0 };
    var BY_ID = {};
    /* ids in created order, a merged-away duplicate taking its own turn, counted so that the anchor lead keeps its id
       (lead.html opens Riya Sharma, 2214, when no id is given); a lead handed over from another page (session replay)
       keeps the id it was given there */
    var slots = [];
    rows.forEach(function (row, k) {
      slots.push({ at: row.r.created, k: k, row: row });
      (row.r.o.merged || []).forEach(function (m) { slots.push({ at: full(m.created), k: k - 0.5, merged: m }); });
    });
    slots.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.k - b.k; });
    var anchorAt = 0; slots.forEach(function (x, i) { if (x.row && x.row.r.name === ANCHOR.name && !x.row.r.fixedId) anchorAt = i; });
    var nextId = ANCHOR.id - anchorAt;
    slots.forEach(function (x) {
      var fixed = x.row && x.row.r.fixedId ? +x.row.r.fixedId : 0, nid = fixed && fixed >= nextId ? fixed : nextId;
      nextId = nid + 1;
      if (x.row) x.row.id = nid; else x.merged._id = nid;
    });

    rows.forEach(function (row) {
      var r = row.r, o = r.o, id = row.id, actStart = acts.length, fuStart = fus.length;
      var ch = CHANNELS[r.ch] || (r.platform ? { source: 'manual', platform: r.platform, campaign: 'Personal' } : CHANNELS.walk), ad = ch.ad ? ADS[ch.ad] : null;
      var crs = COURSE[r.course] || null;
      var created = r.created, initialOwner = OWNER_CODE[r.owner] != null ? OWNER_CODE[r.owner] : (typeof r.owner === 'number' ? r.owner : null);
      var createdBy = o.by || (ch.source === 'manual' ? initialOwner : null);
      var l = {
        id: id, code: fmt.code(id), name: r.name, name_display: r.name, first: r.name.split(' ')[0], initials: fmt.initials(r.name),
        phone: r.phone != null ? String(r.phone) : ('900001' + String(id).slice(-4)), alt_phone: o.alt ? ('900001' + String(id + 5000).slice(-4)) : (o.altPhone || null),
        email: o.email === true ? slug(r.name) + '@example.in' : (o.email || null),
        city: o.city || 'Karnal', tier: o.tier || null,
        courseKey: crs ? crs.key : null, course: crs ? crs.name : '', courseShort: crs ? crs.short : '', fee: crs ? crs.fee : null,
        platform: ch.platform, source: ch.source, sourceLabel: SOURCES[ch.source], campaign: o.campaign || ch.campaign,
        ad: ad ? { key: ad.key, id: ad.id, name: ad.name, campaign: ad.campaign, adset: ad.adset, form: ad.form, accountId: ad.acct, account: ad.accountName, page: ad.page, pageCity: ad.pageCity } : null,
        ad_name: ad ? ad.name : null, adset_name: ad ? ad.adset : null, ad_campaign_name: ad ? ad.campaign : null, form_name: ad ? ad.form : null,
        fb_page_slot: ad ? ad.page : null, pageCity: ad ? ad.pageCity : null,
        sms_verified: ad ? smsFor(ad.key, created) : null, sms_verified_basis: null,
        online_batch: o.online ? true : null, enquiry_date: o.enq ? full(o.enq) : dayOf(created),
        created_at: created, createdById: createdBy, createdBy: createdBy ? UBY[createdBy].name : null,
        importId: o.imp || null, notes: o.notes || null,
        referral_given: o.referral ? true : null, referral_name: o.referral ? o.referral.name : null,
        referral_contact: o.referral ? (o.referral.contact || null) : null, referral_email: o.referral ? (o.referral.email || null) : null,
        form: o.qa ? { form_name: ch.source === 'whatsapp' ? 'WhatsApp Flow · course enquiry' : (ad ? ad.form : 'Form'), submitted_at: created, questions: o.qa.map(function (q) { return { question: q[0], answer: q[1] }; }) } : null,
        shares: (o.share || []).map(function (s) { return { user_id: s.user, name: UBY[s.user].name, at: full(s.at) }; }),
        touches: [], re_enquiry_count: 0, forced: !!r.force, demoSlots: [],
        _row: r
      };
      l.sms_verified_basis = l.sms_verified ? 'ad_setting' : null;
      l.sms_verified_at = l.sms_verified ? created : null;

      var S = { stage: 'New', owner: initialOwner, fu: null, missed: 0, firstReach: {}, hist: [{ at: created, stage: 'New', by: createdBy }], calls: [], lastCallAt: null, lastCallBy: {} };
      function act(a) { a.id = ++ids.act; a.lead_id = id; a.lead = l; acts.push(a); return a; }
      /* end the open follow-up; a note writes live's followup_done timeline row beside it */
      function closeFu(at, status, byId, note) {
        if (!S.fu) return false;
        S.fu.status = status; S.fu.done_at = at; S.fu.closedById = byId || null; S.fu = null;
        if (note) act({ type: 'followup_done', at: at, byId: byId || null, note: note });
        return true;
      }
      /* live createLocked: picking a date ends the open follow-up as done (no row of its own) and books a new one */
      function newFu(at, due, byId, reason, opt) {
        opt = opt || {};
        if (S.fu) closeFu(at, 'done', byId);
        var f = { id: ++ids.fu, lead_id: id, lead: l, assigned_to: S.owner != null ? S.owner : (byId || null), due_at: full(due), status: 'pending', done_at: null,
          created_at: at, created_by: byId, reason: reason == null ? null : reason };
        fus.push(f); S.fu = f;
        act({ type: 'followup_set', at: at, byId: byId, due_at: f.due_at, auto: true, rescheduled: !!opt.rescheduled,
          note: (opt.rescheduled ? NOTE.RESCHEDULE : NOTE.SET) + dueWords(f.due_at) + (f.reason ? ' — ' + f.reason : '') });
        return f;
      }
      function email(key, at) {
        if (!l.email || !ET[key] || !ET[key].enabled) return;
        act({ type: 'email', at: addMin(at, 1), byId: null, template: ET[key].label, subject: ET[key].subject });
      }
      function moveStage(at, to, byId, note, opt) {
        var from = S.stage; if (to === from) return false;
        opt = opt || {};
        act({ type: 'status_change', at: at, byId: byId, from_stage: from, to_stage: to, note: note || null, lost_reason: to === 'Lost' ? (opt.lost || null) : null });
        S.stage = to; S.hist.push({ at: at, stage: to, by: byId });
        if (to === 'Lost') { l.lostAt = at; l.lost_reason = opt.lost || null; l.lostFrom = from; }
        else {
          var idx = STAGE_IDX[to];
          for (var q = 1; q <= Math.min(idx, 7); q++) { var nm = STAGES[q].name; if (!S.firstReach[nm]) S.firstReach[nm] = at; }
          if (to === 'Admission') l.wonAt = at;
          if (to === 'Visit Booked') { l.booked_at = at; l.bookedById = byId; l.visit_at = opt.visit ? full(opt.visit) : null; }
          if (to === 'Visit Done') l.visit_done_at = at;
          if (to === 'Demo Booked' && opt.demo) bookSlot(at, full(opt.demo), byId);
          if (to === 'Demo Initiated') l.demo_started_at = at;
          if (to === 'Admission') email('admission', at);
        }
        return true;
      }
      /* a stage move, and live closeForStage: Demo Initiated and Admission close the follow-up as done; Lost closes it as
         a stage closure (not counted), unless the same person has just called (then done, the owner's 30 Oct ruling) */
      function closeForStage(at, to, byId, withCall) {
        if (!endsChase(to) || !S.fu) return;
        if (to === 'Demo Initiated') closeFu(at, 'done', byId, NOTE.DEMO_CLOSE);
        else if (STAGES[STAGE_IDX[to]].won) closeFu(at, 'done', byId, NOTE.STAGE_CLOSE + to);
        else {
          var called = withCall || (S.lastCallBy[byId] && minsBetween(S.lastCallBy[byId], at) <= CALLED_LOST_MIN);
          closeFu(at, called ? 'done' : 'cancelled', byId, (called ? NOTE.CALLED_LOST : NOTE.STAGE_CLOSE) + to);
        }
      }
      function enterStage(at, to, byId, note, opt) { if (moveStage(at, to, byId, note, opt)) closeForStage(at, to, byId, false); }
      /* live demoService.schedule: the slot, its one timeline row, and the Demo booked email (sent on a move too, never on a
         clear); the same slot saved again changes nothing */
      function bookSlot(at, slot, byId) {
        var was = l.demo_at || null; if (was === slot) return;
        l.demo_at = slot; l.demoSlots.push({ at: at, slot: slot });
        act({ type: 'system', at: at, byId: byId, note: slot === null ? DEMO_NOTE.CLEARED : was ? DEMO_NOTE.MOVED + dueWords(slot) + ' (was ' + dueWords(was) + ')' : DEMO_NOTE.SET + dueWords(slot) });
        if (slot !== null) email('demo_booked', at);
      }
      function dropRow(at, due, byId) { act({ type: 'system', at: at, byId: byId, note: 'Next call for ' + dueWords(due) + ' was not set — ' + droppedReason(S.stage), dropped: true }); }

      /* arrival */
      act({ type: ch.source === 'csv' ? 'imported' : 'created', at: created, byId: createdBy, source: ch.source, platform: ch.platform, importId: l.importId });
      if (S.owner) act({ type: 'assigned', at: created, byId: createdBy, toId: S.owner, fromId: null, auto: !createdBy || createdBy !== S.owner });
      if (['facebook', 'sheet', 'landing', 'whatsapp'].indexOf(ch.source) >= 0) email('welcome', created);
      var imp = l.importId ? IMPORTS.filter(function (x) { return x.id === l.importId; })[0] : null;
      feed.push({ source: ch.source, status: ch.source === 'manual' ? null : 'processed', lead: l, at: created, kind: 'new', file: imp ? imp.filename : null });
      /* a later enquiry folded in by ingestion (phone match): a touch, one more on the xN count, and a re_enquiry row */
      (o.touch || []).forEach(function (t) {
        var ta = full(t.at), tad = t.ad ? ADS[t.ad] : null, tp = tad ? tad.platform : (TOUCH_PLATFORM[t.source] || 'Other');
        l.touches.push({ touched_at: ta, source: t.source, platform: tp, ad_name: tad ? tad.name : null, form_name: tad ? tad.form : null, campaign_name: tad ? tad.campaign : null, merged_lead_id: null });
        act({ type: 're_enquiry', at: ta, byId: null, source: t.source, platform: tp });
        feed.push({ source: t.source, status: 'duplicate', lead: l, at: ta, kind: 'touch', platform: tp, ad: tad });
      });
      /* a duplicate lead merged into this one with the Merge button (live leadService merge): its first enquiry becomes a
         touch that names it, its number is kept as this lead's alternate, and it is gone from every list */
      (o.merged || []).forEach(function (m) {
        var mid = m._id, mPhone = '900001' + String(mid).slice(-4), mAt = full(m.at);
        l.touches.push({ touched_at: full(m.created), source: m.source, platform: TOUCH_PLATFORM[m.source] || 'Other', ad_name: null, form_name: null, campaign_name: null, merged_lead_id: mid });
        if (!l.alt_phone) l.alt_phone = mPhone;
        act({ type: 'system', at: mAt, byId: m.by, note: NOTE.MERGE + ('000000' + mid).slice(-6) + ' (' + m.name + ', ' + SOURCES[m.source] + ') into this lead' });
        merged[mid] = { id: mid, code: fmt.code(mid), name: m.name, phone: mPhone, created_at: full(m.created), source: m.source,
          merged_into: { lead_id: id, lead_name: l.name, code: l.code }, merged_at: mAt, merged_by: UBY[m.by].name, merged_by_id: m.by };
        leadAudit.push({ at: mAt, byId: m.by, action: 'merge', entity: 'lead', live_entity: 'lead', live_action: 'merge', entity_id: id, subject: l.name, kind: 'lead',
          summary: 'Merged duplicate: ' + m.name + ' (' + fmt.code(mid) + ') → ' + l.name + ' (' + l.code + ')', edits: null, lead_id: id });
      });

      /* history */
      var evs = r.ev.map(function (e, i) { return { e: e, i: i, at: full(e[0]) }; });
      evs.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i; });
      evs.forEach(function (x) {
        var e = x.e, at = x.at, t = e[1], opt, byId;
        if (t === 'c') {
          /* live logActivity order: the stage move, the call row, the follow-up close (the stage closure, or a Connected call)
             and then the next follow-up */
          opt = e[7] || {}; byId = opt.by || S.owner;
          var status = ST[e[2]] || e[2], toStage = e[6] && e[6] !== S.stage ? e[6] : '', next = e[5] ? full(e[5]) : null;
          if (toStage) moveStage(at, toStage, byId, null, opt);
          var dropped = null;
          if (next && endsChase(S.stage)) { dropped = next; next = null; }
          var c = { id: ++ids.call, lead_id: id, lead: l, at: at, byId: byId, status: status, connected: status === 'Connected',
            outcome: e[3] ? (OC[e[3]] || e[3]) : null, note: e[4] || null, next: next, nextDropped: dropped, toStage: toStage || null, first: S.calls.length === 0,
            nextAction: opt.nextAction || (next ? nextActionFor(S.stage) : null), logged_at: opt.logged ? full(opt.logged) : at };
          calls.push(c); S.calls.push(c); S.lastCallAt = at; S.lastCallBy[byId] = at;
          act({ type: 'call', at: at, byId: byId, call_status: status, outcome: c.outcome, note: c.note, next_action: c.nextAction, callId: c.id, logged_at: c.logged_at });
          if (c.connected) S.missed = 0; else S.missed++;
          if (toStage && endsChase(S.stage)) closeForStage(at, S.stage, byId, true);
          else if (c.connected && S.fu) closeFu(at, 'done', byId, NOTE.CALL_CLOSE);
          if (dropped) dropRow(at, dropped, byId);
          if (next) newFu(at, next, byId, Object.prototype.hasOwnProperty.call(opt, 'reason') ? reasonOf(opt.reason) : reasonOf(c.note));
        } else if (t === 's') {
          opt = e[5] || {}; byId = opt.by || S.owner;
          var snext = e[4] ? full(e[4]) : null;
          enterStage(at, e[2], byId, e[3] || null, opt);
          if (snext && !endsChase(S.stage)) newFu(at, snext, byId, reasonOf(e[3]));
          else if (snext) dropRow(at, snext, byId);
        } else if (t === 'w') {
          byId = (e[4] || {}).by || S.owner;
          act({ type: 'whatsapp', at: at, byId: byId, template: e[2] || null, note: waSentNote(e[2] || '') });
          l.message_sent = true;
          if (e[3] && !endsChase(S.stage)) newFu(at, e[3], byId, null);
        } else if (t === 'o') {             /* WhatsApp opened; the sender has not said it went (live: a system row) */
          act({ type: 'system', at: at, byId: (e[3] || {}).by || S.owner, note: waOpenedNote(e[2] || ''), wa_opened: true, template: e[2] || null });
        } else if (t === 'n') {
          act({ type: 'note', at: at, byId: (e[3] || {}).by || S.owner, note: e[2] });
        } else if (t === 'x') {
          /* live followupService.cancel → endByButton(id, 'cancelled', null): status cancelled, done_at NULL, no reason
             asked and no timeline row (so it never reads as a stage closure, and never counts as fell due) */
          byId = (e[2] && e[2].by) || S.owner;
          if (S.fu) { S.fu.status = 'cancelled'; S.fu.done_at = null; S.fu.cancelled_at = at; S.fu.closedById = byId; S.fu = null; }
        } else if (t === 'd') {             /* the Done button (live markDone) */
          byId = (e[3] || {}).by || S.owner;
          if (S.fu) closeFu(at, 'done', byId, NOTE.DONE + dueWords(S.fu.due_at) + ')');
          if (e[2] && !endsChase(S.stage)) newFu(at, e[2], byId, null);
        } else if (t === 'z') {             /* rescheduled (live reschedule): the old date counts done, the new date is a new follow-up */
          opt = e[3] || {}; byId = opt.by || S.owner;
          if (S.fu && !endsChase(S.stage)) {
            var keep = S.fu.reason, why = Object.prototype.hasOwnProperty.call(opt, 'reason') ? reasonOf(opt.reason) : keep;
            newFu(at, e[2], byId, why, { rescheduled: true });
          }
        } else if (t === 'f') {             /* + Add follow-up / a re-enquiry's date (refused on a lead whose chase has ended) */
          opt = e[3] || {}; byId = opt.by || S.owner;
          if (!endsChase(S.stage)) newFu(at, e[2], byId, reasonOf(opt.reason));
        } else if (t === 'a') {
          opt = e[3] || {}; var toId = OWNER_CODE[e[2]] != null ? OWNER_CODE[e[2]] : +e[2];
          act({ type: 'assigned', at: at, byId: opt.by || null, toId: toId, fromId: S.owner, bulk: !!opt.by && opt.by !== toId });
          S.owner = toId; if (S.fu) S.fu.assigned_to = toId;
        } else if (t === 'r') {             /* the same student enquired again through a feed */
          var rp = TOUCH_PLATFORM[e[2]] || 'Other';
          l.touches.push({ touched_at: at, source: e[2], platform: rp, ad_name: null, form_name: null, campaign_name: null, merged_lead_id: null });
          act({ type: 're_enquiry', at: at, byId: null, source: e[2], platform: rp });
          feed.push({ source: e[2], status: 'duplicate', lead: l, at: at, kind: 'reenquiry', platform: rp });
        } else if (t === 'e') {             /* a Details edit (live PATCH /leads/{id}: an audit row with the fields changed) */
          opt = e[3] || {}; byId = opt.by || S.owner;
          var edits = [];
          Object.keys(e[2] || {}).forEach(function (k) {
            if (!EDITABLE[k]) return;
            var to = e[2][k];
            if (k === 'course') { var nc = COURSES.filter(function (cc) { return cc.key === to || cc.name === to; })[0]; if (!nc || nc.key === l.courseKey) return; edits.push({ field: 'course', from: l.course, to: nc.name }); l.courseKey = nc.key; l.course = nc.name; l.courseShort = nc.short; l.fee = nc.fee; return; }
            if (to === l[k]) return;
            edits.push({ field: k, from: l[k] == null ? null : l[k], to: to }); l[k] = to;
            if (k === 'name') { l.name_display = to; l.first = String(to).split(' ')[0]; l.initials = fmt.initials(to); }
          });
          if (edits.length) leadAudit.push({ at: at, byId: byId, action: 'update', entity: 'lead', live_entity: 'lead', live_action: 'update', entity_id: id, subject: l.name, kind: 'lead',
            summary: 'Lead edited: ' + l.name + ' · ' + edits.length + (edits.length === 1 ? ' field' : ' fields'), edits: edits, lead_id: id });
        } else if (t === 'h') {             /* who the lead is shared with (live PUT /leads/{id}/shares) */
          byId = (e[3] || {}).by || S.owner;
          var was = {}; l.shares.forEach(function (s) { was[s.user_id] = s.at; });
          l.shares = (e[2] || []).map(function (u) { u = +u; return { user_id: u, name: UBY[u].name, at: was[u] || at }; });
        } else if (t === 'b') {             /* a demo booked, moved or cleared where the stage stays (Visit Booked/Done, Demo Booked/Initiated) */
          bookSlot(at, e[2] ? full(e[2]) : null, (e[3] || {}).by || S.owner);
        }
      });

      /* derived fields */
      var stObj = STAGES[STAGE_IDX[S.stage]];
      l.stage = S.stage; l.stage_id = stObj.id; l.stageIdx = STAGE_IDX[S.stage]; l.stageTone = stObj.tone;
      l.is_terminal = stObj.terminal; l.is_won = stObj.won; l.isOpen = !stObj.terminal;
      l.ownerId = S.owner; l.owner = S.owner ? UBY[S.owner].name : ''; l.assigned_to = S.owner; l.assigned_name = S.owner ? UBY[S.owner].name : null;
      l.sharedWith = l.shares.map(function (s) { return s.name; });
      l.sharedWithIds = l.shares.map(function (s) { return s.user_id; });
      l.stageHistory = S.hist; l.firstReach = S.firstReach;
      l.stageSince = S.hist[S.hist.length - 1].at; l.days_in_stage = daysBetween(l.stageSince, TODAY);
      l.pendingFollowup = S.fu; l.follow_up_at = S.fu ? S.fu.due_at : null; l.follow_up_reason = S.fu ? S.fu.reason : null;
      l.missed_calls = S.missed; l.calls = S.calls; l.callCount = S.calls.length;
      var lastC = S.calls[S.calls.length - 1] || null;
      l.lastCall = lastC; l.last_call_status = lastC ? lastC.status : null; l.last_outcome = lastC ? lastC.outcome : null;
      l.last_call_at = lastC ? lastC.at : null;
      /* live leads.next_action (039): what the last call said to do next */
      l.next_action = lastC ? lastC.nextAction : null; l.last_next_action = l.next_action;
      var mine = acts.slice(actStart);
      var contact = mine.filter(function (a) { return a.type === 'call' || a.type === 'whatsapp'; });
      l.last_contacted_at = contact.length ? contact[contact.length - 1].at : null;
      var noted = mine.filter(function (a) { return a.note && (a.type === 'call' || a.type === 'note' || a.type === 'status_change'); });
      var ln = noted[noted.length - 1] || null;
      l.lastNote = ln ? { text: ln.note, at: ln.at, by: ln.byId ? UBY[ln.byId].name : 'System' } : (l.notes ? { text: l.notes, at: created, by: l.createdBy || l.sourceLabel } : null);
      var lastAny = mine.filter(function (a) { return a.byId && a.type !== 'followup_set' && a.type !== 'followup_done'; }).pop() || null;
      /* the last thing that touched the lead, any row but its arrival (live untouchedWhere: type NOT IN created, imported) */
      var touchedAt = null; mine.forEach(function (a) { if (a.type !== 'created' && a.type !== 'imported' && a.at <= NOW && (!touchedAt || a.at > touchedAt)) touchedAt = a.at; });
      l.last_touch_at = touchedAt;
      l.last_activity_at = lastAny ? lastAny.at : null; l.last_activity_type = lastAny ? lastAny.type : null;
      l.form_answers = l.form ? [{ submission_ref: 'sub-' + id, form_name: l.form.form_name, submitted_at: l.form.submitted_at, questions: l.form.questions.map(function (q) { return { label: q.question, answer: q.answer }; }) }] : [];
      l.follow_up_count = fus.length - fuStart;
      l.called = S.calls.length ? true : null;
      l.qualified = S.firstReach.Qualified ? true : (S.stage === 'Lost' && STAGE_IDX[l.lostFrom] < 3 ? false : null);
      l.message_sent = l.message_sent || null; l.replied = null;
      l.connectedEver = S.calls.some(function (c) { return c.connected; });
      l.touches.sort(function (a, b) { return a.touched_at < b.touched_at ? -1 : a.touched_at > b.touched_at ? 1 : 0; });
      /* live: every later enquiry folded in by ingestion is one more on the xN count; a merge's touch is not */
      l.re_enquiry_count = l.touches.filter(function (t) { return !t.merged_lead_id; }).length;
      l.merged = l.touches.length ? { label: 'Merged +' + l.touches.map(function (t) { return t.platform; }).join(' +'), enquiries: l.touches } : null;
      l.mergedAway = l.touches.filter(function (t) { return t.merged_lead_id; }).map(function (t) { return t.merged_lead_id; });
      /* a simple fake score: how far the lead has got (furthest stage), + warm recent talk, − calls not answered since */
      var far = 0; LADDER.forEach(function (s, q) { if (S.firstReach[s.name]) far = q + 1; });
      var base = l.stage === 'Admission' ? 100 : l.stage === 'Lost' ? 0 : [15, 30, 38, 50, 62, 68, 74, 80][far];
      var recent = lastC && lastC.connected && lastC.outcome === 'Interested - Callback' && daysBetween(lastC.at, TODAY) <= 7 ? 10 : 0;
      l.score = l.isOpen ? Math.max(0, Math.min(99, base + recent - 8 * Math.min(3, S.missed))) : base;
      /* live scoreService.band: hot ≥ 70, warm 40–69, cold < 40 */
      l.score_band = l.score >= 70 ? 'hot' : l.score >= 40 ? 'warm' : 'cold';
      l.days_waiting = l.stage === 'Visit Booked' && l.booked_at ? daysBetween(l.booked_at, TODAY) : null;
      l.booked_by_name = l.bookedById ? UBY[l.bookedById].name : null;
      l.demo_day = l.stage === 'Demo Initiated' && l.demo_started_at ? daysBetween(l.demo_started_at, TODAY) + 1 : null;
      leads.push(l); BY_ID[id] = l;
    });

    /* person-work flags (Not initiated, live notInitiatedWhere) */
    var WORK = { call: 1, note: 1, whatsapp: 1, email: 1, status_change: 1, followup_set: 1, followup_done: 1, system: 1 };
    leads.forEach(function (l) {
      var worked = dayOf(l.created_at) === TODAY && acts.some(function (a) { return a.lead_id === l.id && a.byId && WORK[a.type]; });
      l.notInitiated = dayOf(l.created_at) === TODAY && !!l.ownerId && l.isOpen && !worked && !l.called && !l.message_sent && !l.online_batch;
      l.sharedTo = l.sharedWithIds;
    });

    /* the feed: ids in arrival order + the two rows that failed (no lead). Leads typed in by hand never pass the feed. */
    feed.push({ source: 'landing', status: 'failed', lead: null, at: '2026-12-11 11:02', kind: 'failed', error: 'Phone number missing', summaryName: 'Landing page row 214' });
    feed.push({ source: 'sheet', status: 'failed', lead: null, at: '2026-12-10 20:15', kind: 'failed', error: 'Phone number has 9 digits', summaryName: 'Website form row 1882' });
    feed = feed.filter(function (f) { return f.status; });
    feed.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
    feed.forEach(function (f, i) { f.id = 5001 + i; });

    /* audit rows (bulk reassign counted from the lead rows), with live's audit_log columns beside this module's keys */
    var audit = AUDIT_RAW.map(function (a, i) {
      var at = full(a[0]), lv = LIVE_AUDIT[a[2]] || [a[3], a[2]];
      var row = { id: 'audit-' + (i + 1), src: 'audit', kind: a[2] === 'lead.bulk_assign' ? 'lead' : 'system', at: at, byId: a[1], action: a[2], entity: a[3], summary: a[4], edits: a[5] || null, bulk: null,
        live_entity: lv[0], live_action: lv[1], entity_id: lv[2] || null, subject: LIVE_AUDIT[a[2]] ? a[3] : null };
      if (a[2] === 'lead.bulk_assign') {
        var moved = acts.filter(function (x) { return x.type === 'assigned' && x.at === at && x.byId === a[1] && x.bulk; });
        var to = moved.length ? UBY[moved[0].toId].name : '', from = moved.length && moved[0].fromId ? UBY[moved[0].fromId].name : '';
        row.bulk = { count: moved.length, ids: moved.map(function (x) { return x.lead_id; }), target: to, skipped: 0, failed: 0 };
        row.summary = 'Bulk: ' + moved.length + ' leads reassigned · ' + from + ' → ' + to;
      }
      return row;
    });
    leadAudit.forEach(function (a, i) { audit.push(Object.assign({ id: 'audit-lead-' + (i + 1), src: 'audit', bulk: null }, a)); });
    /* the 6:00 AM Meta spend import: one System row per switched-on ad account per morning (live cronJobs importAudit;
       summary words from streamRepo: "cron · N updated" / "cron · nothing changed"). Only the last 14 mornings are drawn. */
    ACCOUNTS.forEach(function (acct) {
      if (!acct.on) return;
      var start = addDays(TODAY, -13), d0 = addDays(acct.added, 1) > start ? addDays(acct.added, 1) : start;
      for (var d = d0; d <= TODAY; d = addDays(d, 1)) {
        var y = addDays(d, -1), n = Object.keys(ADS).filter(function (k) { return ADS[k].acct === acct.id && adSpendOn(k, y) > 0; }).length;
        audit.push({ id: 'audit-spend-' + acct.id.slice(-4) + '-' + d, src: 'audit', kind: 'system', at: d + ' 06:00', byId: null, action: 'import', entity: 'ad_spend',
          summary: 'cron · ' + (n ? n + ' updated' : 'nothing changed'), edits: null, bulk: null,
          live_entity: 'ad_spend', live_action: 'import', entity_id: null, subject: acct.name, details: { trigger: 'cron', account_id: acct.id, inserted: 0, updated: n, unchanged: 0 } });
      }
    });
    audit.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });

    acts.forEach(function (a) { a.by = a.byId ? UBY[a.byId].name : null; });
    calls.forEach(function (c) { c.by = UBY[c.byId].name; });
    fus.forEach(function (f) { f.assignedName = f.assigned_to ? UBY[f.assigned_to].name : null; f.createdByName = f.created_by ? UBY[f.created_by].name : null; });

    W = { leads: leads, byId: BY_ID, calls: calls, fus: fus, acts: acts, feed: feed, audit: audit, merged: merged };
    publish();
  }

  /* ======================================================================== queries */
  function lead(id) { return W.byId[+id] || null; }
  function user(id) { return UBY[+id] || null; }
  function userBy(name) { for (var i = 0; i < USERS.length; i++) if (USERS[i].name === name) return USERS[i]; return null; }
  function leadBy(name) { for (var i = 0; i < W.leads.length; i++) if (W.leads[i].name === name) return W.leads[i]; return null; }
  function uid(x) { if (x == null || x === '') return null; if (typeof x === 'object') return x.id; if (PERSONA_ID[x]) return PERSONA_ID[x]; return +x; }
  /* the leads a person may work: everyone's for owner/admin/master counsellor; own + shared for a counsellor */
  function visibleTo(u) {
    u = user(uid(u)); if (!u || seesAll(u)) return W.leads.slice();
    return W.leads.filter(function (l) { return l.ownerId === u.id || l.sharedWithIds.indexOf(u.id) >= 0; });
  }
  function isOpenNow(l) { return l.isOpen; }

  /* ---------- ranges ---------- */
  function mkRange(from, to, label, key, cutoff) { var R = { key: key || 'custom', from: from, to: to, label: label || fmt.range({ from: from, to: to }), days: daysBetween(from, to) + 1 }; if (cutoff) R.cutoff = cutoff; return R; }
  var RANGE_KEYS = [
    { key: 'today', label: 'Today' }, { key: 'yesterday', label: 'Yesterday' }, { key: '7d', label: 'Last 7 days' },
    { key: '30d', label: 'Last 30 days' }, { key: 'month', label: 'This month' }, { key: 'lastmonth', label: 'Last month' }, { key: 'all', label: 'All time' }
  ];
  function range(r) {
    if (r && typeof r === 'object') return r.from ? mkRange(dayOf(r.from), dayOf(r.to || r.from), r.label, r.key, r.cutoff) : range('today');
    switch (r || 'today') {
      case 'yesterday': var y = addDays(TODAY, -1); return mkRange(y, y, 'Yesterday', 'yesterday');
      case '7d': return mkRange(addDays(TODAY, -6), TODAY, 'Last 7 days', '7d');
      case '30d': return mkRange(addDays(TODAY, -29), TODAY, 'Last 30 days', '30d');
      case 'month': return mkRange(TODAY.slice(0, 8) + '01', TODAY, 'This month', 'month');
      case 'lastmonth': return mkRange('2026-11-01', '2026-11-30', 'Last month', 'lastmonth');
      case 'all': return mkRange(FIRST_DAY, TODAY, 'All time', 'all');
      default: return mkRange(TODAY, TODAY, 'Today', 'today');
    }
  }
  function prevRange(r) { var R = range(r), to = addDays(R.from, -1), from = addDays(to, -(R.days - 1)); return mkRange(from, to, R.key === 'today' ? 'Yesterday' : 'The ' + R.days + ' days before', 'prev'); }
  /* the Compare window (live compareWindow.previousWindow): 1st → today compares 1st → the same date last month; a whole
     month the whole month before; anything else the same number of days just before. When the dates end today the
     window's last day stops at the clock (cutoff), so a part day is never set against a whole one. */
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
  function cmpWindowWords(from, to) {
    var yr = +TODAY.slice(0, 4), dw = function (d, y) { return +d.slice(8, 10) + ' ' + MON3[+d.slice(5, 7) - 1] + (+d.slice(0, 4) === y ? '' : ' ' + d.slice(0, 4)); };
    if (from === to) return from === addDays(TODAY, -1) ? 'yesterday' : dw(from, yr);
    if (from.slice(0, 7) === to.slice(0, 7)) return +from.slice(8, 10) + '–' + dw(to, yr);
    if (from.slice(0, 4) === to.slice(0, 4)) return +from.slice(8, 10) + ' ' + MON3[+from.slice(5, 7) - 1] + ' – ' + dw(to, yr);
    return dw(from, 0) + ' – ' + dw(to, 0);
  }
  function prevWindow(r) {
    var R = range(r), fy = +R.from.slice(0, 4), fm = +R.from.slice(5, 7), fd = +R.from.slice(8, 10), ty = +R.to.slice(0, 4), tm = +R.to.slice(5, 7), td = +R.to.slice(8, 10);
    var same = fy === ty && fm === tm, toToday = R.to === TODAY, rule, from, to;
    var py = fm === 1 ? fy - 1 : fy, pm = fm === 1 ? 12 : fm - 1, pmS = py + '-' + ('0' + pm).slice(-2) + '-';
    if (R.from !== R.to && fd === 1 && same && toToday) { rule = 'month_to_date'; from = pmS + '01'; to = pmS + ('0' + Math.min(td, daysInMonth(py, pm))).slice(-2); }
    else if (fd === 1 && same && td === daysInMonth(ty, tm)) { rule = 'month'; from = pmS + '01'; to = pmS + ('0' + daysInMonth(py, pm)).slice(-2); }
    else { rule = 'days'; to = addDays(R.from, -1); from = addDays(to, -(R.days - 1)); }
    var cutoff = toToday ? to + ' ' + NOW.slice(11, 16) : null;
    var words = 'vs ' + cmpWindowWords(from, to) + (cutoff ? ' till ' + fmt.time(cutoff).replace(' ', '\u00a0') : '');
    var P = mkRange(from, to, words.slice(3), 'prev', cutoff); P.rule = rule; P.words = words;
    return P;
  }
  function inR(at, R) { if (!at) return false; var d = dayOf(at); return d >= R.from && d <= R.to && at <= (R.cutoff || NOW); }
  function inDays(at, R) { if (!at) return false; var d = dayOf(at); return d >= R.from && d <= R.to; }

  /* ---------- filters (Reports pills: Staff, Platform, Page, Ad account, Stage, Outcome, Call status; + course, source) ---------- */
  function cohort(l, v) {
    switch (v) {
      case 'admission': return l.stage === 'Admission';
      case 'demo_taken': return !!l.firstReach['Demo Booked'];
      case 'visit_done': return !!l.firstReach['Visit Done'];
      case 'in_progress': return l.isOpen && (l.connectedEver || !!l.message_sent);
      case 'no_response': return !l.connectedEver && !l.message_sent;
      case 'lost': return l.stage === 'Lost';
      default: return true;
    }
  }
  /* R (the report's dates) turns Call status into live's cohort: the leads with at least one call of that status in the
     dates ('none' = a call saved with no status), and every block then counts just those leads (Reports.tsx: "Busy means
     every lead with at least one Busy call in these dates — the leads, not the calls"). With no dates (the Leads page)
     it is the lead's last call status. */
  function csMatch(c, v) { return v === 'none' || v === '__none' ? !c.status : c.status === v; }
  function leadOk(l, f, skipStaff, R) {
    if (!f) return true;
    if (!skipStaff && f.staff != null && f.staff !== '') { if (f.staff === 'none' ? l.ownerId !== null : l.ownerId !== uid(f.staff)) return false; }
    if (f.platform && l.platform !== f.platform) return false;
    if (f.page && String(l.pageCity || '').toLowerCase() !== String(f.page).toLowerCase()) return false;
    if (f.account && (!l.ad || l.ad.accountId !== f.account)) return false;
    if (f.ad && (!l.ad || (l.ad.key !== f.ad && l.ad.name !== f.ad))) return false;
    if (f.course && l.course !== f.course && l.courseKey !== f.course) return false;
    if (f.source && l.source !== f.source) return false;
    if (f.stage && l.stage !== f.stage) return false;
    if (f.reachedStage && !reachedStage(l, f.reachedStage)) return false;
    /* a later enquiry through another channel counts too (live leads filter "via a later channel") */
    if (f.anyChannel && l.platform !== f.anyChannel && !l.touches.some(function (t) { return t.platform === f.anyChannel; })) return false;
    if (f.outcome && !cohort(l, f.outcome)) return false;
    if (f.callStatus) {
      if (R) { if (!l.calls.some(function (c) { return inR(c.at, R) && csMatch(c, f.callStatus); })) return false; }
      else if (!skipStaff && (l.last_call_status || 'none') !== f.callStatus) return false;
    }
    if (f.sms && (l.sms_verified || 'unknown') !== f.sms) return false;
    return true;
  }
  /* the Reports Stage pill (live reportService stageFilterExpr): the arrival stage filters nothing; Lost (a terminal stage
     that is not won) is where the lead is now; every other stage is "got this far": now at it or past it, or ever moved
     to or past it, Lost never counting as past. Admission counts as past every stage. */
  function stageBasis(name) { var s = STAGES[STAGE_IDX[name]]; if (!s) return null; return s.order === 1 ? 'arrival' : s.terminal && !s.won ? 'current' : 'reached'; }
  function reachedStage(l, name) {
    var b = stageBasis(name); if (!b || b === 'arrival') return true;
    if (b === 'current') return l.stage === name;
    var q = STAGE_IDX[name], past = function (st) { return st !== 'Lost' && STAGE_IDX[st] >= q; };
    return past(l.stage) || l.stageHistory.some(function (h) { return past(h.stage); });
  }
  function stageOptions() {
    return STAGES.map(function (s) { var b = stageBasis(s.name); return { stage: s.name, id: s.id, basis: b, label: b === 'arrival' ? 'Any stage' : b === 'current' ? 'Now in ' + s.name : 'Reached ' + s.name }; });
  }
  function callOk(c, f, R) {
    if (!f) return true;
    if (!leadOk(c.lead, f, true, R)) return false;
    if (f.staff != null && f.staff !== '' && (f.staff === 'none' || c.byId !== uid(f.staff))) return false;
    if (f.callStatus && !R && !csMatch(c, f.callStatus)) return false;
    return true;
  }
  function fuOk(fu, f, R) {
    if (!f) return true;
    if (!leadOk(fu.lead, f, true, R)) return false;
    if (f.staff != null && f.staff !== '') { if (f.staff === 'none' ? fu.assigned_to !== null : fu.assigned_to !== uid(f.staff)) return false; }
    return true;
  }
  /* "fell due" (reportService DUE_PARTS / FELL_DUE_SQL): due in the dates, and either still pending on a live lead,
     or done/closed on or after its due day. Each such follow-up lands in exactly one of the five parts. */
  function duePart(fu) {
    if (fu.status === 'pending') return fu.lead.isOpen ? (dayOf(fu.due_at) < TODAY ? 'overdue' : 'waiting') : null;
    if (!fu.done_at || dayOf(fu.done_at) < dayOf(fu.due_at)) return null;
    if (fu.status === 'done') return dayOf(fu.done_at) === dayOf(fu.due_at) ? 'on_day' : 'late';
    return 'closed';
  }

  /* ======================================================================== Reports */
  function zeroReached() { var o = {}; LADDER.forEach(function (s) { o[s.name] = 0; }); return o; }
  function tilesOf(R, f, pick) {
    pick = pick || {};
    var Ls = W.leads.filter(function (l) { return leadOk(l, f, false, R); });
    var Cs = W.calls.filter(function (c) { return inR(c.at, R) && callOk(c, f, R); });
    var Fs = W.fus.filter(function (x) { return fuOk(x, f, R); });
    var t = { range: R, filters: f || {} };
    t.leads = Ls.filter(function (l) { return inR(l.created_at, R); }).length;
    t.calls = Cs.length;
    t.connected = Cs.filter(function (c) { return c.connected; }).length;
    t.notConnected = t.calls - t.connected;
    t.callsNew = Cs.filter(function (c) { return c.first; }).length;
    t.callsFollowup = t.calls - t.callsNew;
    t.connectPct = fmt.pctNum(t.connected, t.calls);
    t.whatsapp = W.acts.filter(function (a) { return a.type === 'whatsapp' && inR(a.at, R) && leadOk(a.lead, f, true, R) && (!f || f.staff == null || f.staff === '' || a.byId === uid(f.staff)); }).length;
    t.fuSet = Fs.filter(function (x) { return x.created_by && inR(x.created_at, R); }).length;
    t.fuDone = Fs.filter(function (x) { return x.status === 'done' && inR(x.done_at, R); }).length;
    var split = { on_day: 0, late: 0, closed: 0, overdue: 0, waiting: 0 }, cleared = 0;
    Fs.forEach(function (x) {
      if (!inDays(x.due_at, R)) return;
      var p = duePart(x); if (!p) return;
      split[p]++;
      if (x.status === 'done' && inR(x.done_at, R)) cleared++;
    });
    t.dueSplit = split; t.fuDue = sum([split.on_day, split.late, split.closed, split.overdue, split.waiting]);
    t.cleared = cleared; t.stillOpen = split.overdue + split.waiting; t.other = t.fuDue - t.cleared - t.stillOpen;
    t.lost = Ls.filter(function (l) { return l.stage === 'Lost' && inR(l.lostAt, R); }).length;
    t.admissions = Ls.filter(function (l) { return l.stage === 'Admission' && inR(l.wonAt, R); }).length;
    t.reached = zeroReached();
    Ls.forEach(function (l) { LADDER.forEach(function (s) { if (inR(l.firstReach[s.name], R)) t.reached[s.name]++; }); });
    t.arrivalsAdmitted = Ls.filter(function (l) { return inR(l.created_at, R) && l.stage === 'Admission'; }).length;
    t.conversionPct = fmt.pctNum(t.arrivalsAdmitted, t.leads);
    return t;
  }
  /* the leads/calls/follow-ups behind a figure ("Open the leads behind any number: 1 tap") */
  function listOf(kind, r, f) {
    var R = range(r);
    var Ls = W.leads.filter(function (l) { return leadOk(l, f, false, R); });
    var Cs = function () { return W.calls.filter(function (c) { return inR(c.at, R) && callOk(c, f, R); }); };
    var Fs = function () { return W.fus.filter(function (x) { return fuOk(x, f, R); }); };
    var m = /^reached:(.+)$/.exec(kind);
    if (m) return Ls.filter(function (l) { return inR(l.firstReach[m[1]], R); });
    switch (kind) {
      case 'leads': return Ls.filter(function (l) { return inR(l.created_at, R); });
      case 'calls': return Cs();
      case 'connected': return Cs().filter(function (c) { return c.connected; });
      case 'notConnected': return Cs().filter(function (c) { return !c.connected; });
      case 'callsNew': return Cs().filter(function (c) { return c.first; });
      case 'callsFollowup': return Cs().filter(function (c) { return !c.first; });
      case 'fuSet': return Fs().filter(function (x) { return x.created_by && inR(x.created_at, R); });
      case 'fuDone': return Fs().filter(function (x) { return x.status === 'done' && inR(x.done_at, R); });
      case 'fuDue': return Fs().filter(function (x) { return inDays(x.due_at, R) && duePart(x); });
      case 'lost': return Ls.filter(function (l) { return l.stage === 'Lost' && inR(l.lostAt, R); });
      case 'admissions': return Ls.filter(function (l) { return l.stage === 'Admission' && inR(l.wonAt, R); });
      case 'arrivalsAdmitted': return Ls.filter(function (l) { return inR(l.created_at, R) && l.stage === 'Admission'; });
      default:
        if (DUE_PARTS.some(function (p) { return p.key === kind; })) return Fs().filter(function (x) { return inDays(x.due_at, R) && duePart(x) === kind; });
        return [];
    }
  }
  var GROUPERS = {
    platform: function (l) { return l.platform; },
    campaign: function (l) { return l.campaign; },
    adCampaign: function (l) { return l.ad ? l.ad.campaign : 'Not from an ad'; },
    ad: function (l) { return l.ad ? l.ad.name : 'Not from an ad'; },
    account: function (l) { return l.ad ? l.ad.account : 'Not from an ad'; },
    page: function (l) { return l.pageCity || 'Not from Facebook'; },
    tier: function (l) { var t = l.tier ? TIERS.filter(function (x) { return x.value === l.tier || x.label === l.tier; })[0] : null; return t ? t.label : l.tier || 'Not set'; },
    source: function (l) { return l.sourceLabel; },
    course: function (l) { return l.course || 'Not set'; },
    owner: function (l) { return l.owner || 'Unassigned'; },
    city: function (l) { return l.city || 'Not set'; }
  };
  /* Sources / Courses: one row per value; every stage column is the tile's own count (10 Dec ruling) */
  function groupedOf(byKey, r, f) {
    var R = range(r), g = GROUPERS[byKey] || GROUPERS.platform, rows = {}, order = [];
    function row(k) { if (!rows[k]) { rows[k] = { key: k, label: k, leads: 0, reached: zeroReached(), admissions: 0, lost: 0, arrivalsAdmitted: 0, calls: 0 }; order.push(k); } return rows[k]; }
    W.leads.forEach(function (l) {
      if (!leadOk(l, f, false, R)) return;
      var k = g(l), touched = false, x;
      if (inR(l.created_at, R)) { x = row(k); x.leads++; touched = true; if (l.stage === 'Admission') x.arrivalsAdmitted++; }
      LADDER.forEach(function (s) { if (inR(l.firstReach[s.name], R)) { row(k).reached[s.name]++; } });
      if (l.stage === 'Admission' && inR(l.wonAt, R)) row(k).admissions++;
      if (l.stage === 'Lost' && inR(l.lostAt, R)) row(k).lost++;
    });
    W.calls.forEach(function (c) { if (inR(c.at, R) && callOk(c, f, R)) row(g(c.lead)).calls++; });
    var list = order.map(function (k) { var x = rows[k]; x.conversionPct = fmt.pctNum(x.arrivalsAdmitted, x.leads); return x; })
      .filter(function (x) { return x.leads || x.admissions || x.lost || x.calls || LADDER.some(function (s) { return x.reached[s.name]; }); });
    list.sort(function (a, b) { return b.leads - a.leads || b.admissions - a.admissions || (a.label < b.label ? -1 : 1); });
    var t = tilesOf(R, f);
    return { by: byKey, range: R, rows: list, totals: { leads: t.leads, reached: t.reached, admissions: t.admissions, lost: t.lost, arrivalsAdmitted: t.arrivalsAdmitted, conversionPct: t.conversionPct, calls: t.calls } };
  }
  /* Team tab: one row per person (and Unassigned); the rows add up to the tiles */
  function teamOf(r, f) {
    var R = range(r), ids = {}, rows = [];
    W.calls.forEach(function (c) { if (inR(c.at, R) && callOk(c, f, R)) ids[c.byId] = 1; });
    W.leads.forEach(function (l) { if (leadOk(l, f, false, R) && (inR(l.created_at, R) || inR(l.lostAt, R) || inR(l.wonAt, R))) ids[l.ownerId == null ? 'none' : l.ownerId] = 1; });
    W.fus.forEach(function (x) { if (fuOk(x, f, R) && (inR(x.created_at, R) || inR(x.done_at, R) || inDays(x.due_at, R))) ids[x.assigned_to == null ? 'none' : x.assigned_to] = 1; });
    USERS.filter(function (u) { return u.role === 'counsellor' && u.is_active; }).forEach(function (u) { if (!f || f.staff == null || f.staff === '' || uid(f.staff) === u.id) ids[u.id] = 1; });
    Object.keys(ids).forEach(function (k) {
      if (f && f.staff != null && f.staff !== '' && String(k) !== String(f.staff === 'none' ? 'none' : uid(f.staff))) return;
      var staff = k === 'none' ? 'none' : +k, ff = Object.assign({}, f || {}, { staff: staff });
      var t = tilesOf(R, ff), cs = listOf('calls', R, ff), u = staff === 'none' ? null : UBY[staff];
      var miss = {}; cs.forEach(function (c) { if (!c.connected) miss[c.status] = (miss[c.status] || 0) + 1; });
      t.userId = u ? u.id : null; t.name = u ? u.name : 'Unassigned'; t.is_active = u ? u.is_active : true;
      t.topMisses = Object.keys(miss).map(function (s) { return [s, miss[s]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 2);
      /* the earliest and the latest call in the dates, whatever order the list came in */
      var ats = cs.map(function (c) { return c.at; }).sort();
      t.firstCall = ats.length ? ats[0] : null; t.lastCall = ats.length ? ats[ats.length - 1] : null;
      rows.push(t);
    });
    rows.sort(function (a, b) { return (a.userId === null) - (b.userId === null) || b.calls - a.calls || b.leads - a.leads || (a.name < b.name ? -1 : 1); });
    return rows;
  }
  function funnelOf(r, f) {
    var t = tilesOf(range(r), f);
    return [{ key: 'leads', label: 'Leads', n: t.leads }].concat(LADDER.map(function (s) { return { key: 'reached:' + s.name, label: s.tile, stage: s.name, n: t.reached[s.name] }; }))
      .concat([{ key: 'admissions', label: 'Admission', stage: 'Admission', n: t.admissions }, { key: 'lost', label: 'Lost', stage: 'Lost', n: t.lost }]);
  }
  function lostOf(r, f) {
    var Ls = listOf('lost', r, f), byR = {}, byS = {};
    Ls.forEach(function (l) { var k = l.lost_reason || 'No reason'; byR[k] = (byR[k] || 0) + 1; byS[l.lostFrom] = (byS[l.lostFrom] || 0) + 1; });
    return {
      total: Ls.length,
      byReason: LOST_REASONS.concat(['No reason']).filter(function (k) { return byR[k]; }).map(function (k) { return { reason: k, n: byR[k] }; }),
      byStage: STAGES.filter(function (s) { return byS[s.name]; }).map(function (s) { return { stage: s.name, n: byS[s.name] }; }),
      leads: Ls
    };
  }
  function seriesOf(r, f) {
    var R = range(r), out = [];
    for (var d = R.from; d <= R.to; d = addDays(d, 1)) {
      var t = tilesOf(mkRange(d, d), f);
      out.push({ date: d, label: fmt.day(d), leads: t.leads, calls: t.calls, connected: t.connected, admissions: t.admissions, lost: t.lost, fuDone: t.fuDone });
    }
    return out;
  }
  function byHourOf(day, f) {
    day = day || TODAY;
    var cs = W.calls.filter(function (c) { return dayOf(c.at) === day && c.at <= NOW && callOk(c, f, mkRange(day, day)); });
    var lo = 9, hi = 19;
    cs.forEach(function (c) { var h = +c.at.slice(11, 13); lo = Math.min(lo, h); hi = Math.max(hi, h); });
    var out = [];
    for (var h = lo; h <= hi; h++) {
      var inH = cs.filter(function (c) { return +c.at.slice(11, 13) === h; });
      out.push({ hour: h, label: fmt.hour(h), calls: inH.length, connected: inH.filter(function (c) { return c.connected; }).length, future: day === TODAY && h > +NOW.slice(11, 13) });
    }
    return out;
  }
  function smsOf(r, f) {
    var R = range(r), rows = {};
    W.leads.forEach(function (l) {
      if (!l.ad || !inR(l.created_at, R) || !leadOk(l, f, false, R)) return;
      var k = l.ad.key, x = rows[k] || (rows[k] = { ad: l.ad.name, form: l.ad.form, page: l.ad.pageCity, mark: null, leads: 0, verified: 0, notVerified: 0, unknown: 0 });
      x.leads++; if (l.sms_verified === 'verified') x.verified++; else if (l.sms_verified === 'not_verified') x.notVerified++; else x.unknown++;
    });
    return Object.keys(rows).map(function (k) {
      var m = SMS_MARKS.filter(function (s) { return s.ad === k; })[0];
      rows[k].mark = m ? { on: m.on, from: m.from } : null; return rows[k];
    }).sort(function (a, b) { return b.leads - a.leads; });
  }
  /* Booked, not done (live bookingBasis, the literal-moves rule): a lead's booking is its LATEST move into the booked
     stage; it is PENDING when the lead is not won, not standing in the done stage, and no move into the done stage or a
     won stage comes after that booking (a lead standing in the booked stage with no recorded move into it is pending
     too, and has no booking date). Pending splits by where the lead stands now: waiting (still in the booked stage —
     the one list the Visit Booked page shows), lost_after (Lost), elsewhere. A range selects on the booking date, and
     booked = pending + done for any window. */
  var BOOK_PAIRS = { visit: ['Visit Booked', 'Visit Done'], demo: ['Demo Booked', 'Demo Initiated'] };
  function bookingOf(l, kind) {
    var p = BOOK_PAIRS[kind], h = l.stageHistory, at = null, k = -1;
    for (var i = 1; i < h.length; i++) if (h[i].stage === p[0]) { at = h[i].at; k = i; }
    if (k < 0) return l.stage === p[0] ? { at: null, pending: true, where: 'waiting' } : null;
    var after = h.slice(k + 1).some(function (x) { return x.stage === p[1] || (STAGES[STAGE_IDX[x.stage]] || {}).won; });
    var pending = !l.is_won && l.stage !== p[1] && !after;
    return { at: at, pending: pending, where: !pending ? null : l.stage === p[0] ? 'waiting' : l.stage === 'Lost' ? 'lost_after' : 'elsewhere' };
  }
  function pendingOf(kind, o) {
    o = o || {}; var R = o.range ? range(o.range) : null, base = o.user != null ? visibleTo(o.user) : W.leads, out = [];
    base.forEach(function (l) {
      if (!leadOk(l, o.filters, false, R)) return;
      var b = bookingOf(l, kind); if (!b || !b.pending) return;
      if (R && (!b.at || !inR(b.at, R))) return;
      if (o.where && b.where !== o.where) return;
      out.push({ lead: l, booked_at: b.at, where: b.where });
    });
    return out.sort(function (a, b) { var x = a.booked_at || '', y = b.booked_at || ''; return x < y ? 1 : x > y ? -1 : a.lead.id - b.lead.id; });
  }
  function bookedOf(f, r) {
    var R = r ? range(r) : null, ppl = {}, tot = { visit: 0, demo: 0 };
    var zero = function () { return { booked: 0, done: 0, pending: 0, waiting: 0, lost_after: 0, elsewhere: 0 }; };
    tot.visitSplit = zero(); tot.demoSplit = zero();
    W.leads.forEach(function (l) {
      if (!leadOk(l, f, false, R)) return;
      ['visit', 'demo'].forEach(function (kind) {
        var b = bookingOf(l, kind); if (!b) return;
        if (R && (!b.at || !inR(b.at, R))) return;
        var k = l.ownerId || 'none', p = ppl[k] || (ppl[k] = { userId: l.ownerId, name: l.owner || 'Unassigned', visit: 0, demo: 0, visitLeads: [], demoLeads: [], visitSplit: zero(), demoSplit: zero() });
        var sp = p[kind + 'Split'], ts = tot[kind + 'Split'];
        if (b.at) { sp.booked++; ts.booked++; }
        if (!b.pending) { sp.done++; ts.done++; return; }
        sp.pending++; ts.pending++; sp[b.where]++; ts[b.where]++;
        if (b.where === 'waiting') { p[kind]++; p[kind + 'Leads'].push(l); tot[kind]++; }
      });
    });
    return { rows: Object.keys(ppl).map(function (k) { return ppl[k]; }).filter(function (p) { return p.visitSplit.booked + p.visitSplit.pending + p.demoSplit.booked + p.demoSplit.pending > 0; }).sort(by('name')), total: tot };
  }
  /* "No next step" (live followupRepo.untouchedWhere, the ONE predicate behind the Dashboard tile, Reports' Needs attention,
     the 6 PM summary and the digest's count): an open lead (stage not terminal) that came in within the last 90 days and
     more than `hours` ago, with no pending follow-up and nothing logged on it for `hours` (its arrival rows aside). */
  var UNTOUCHED_WINDOW_DAYS = 90;
  function untouchedHours() { return (D.settings && D.settings.reminders && D.settings.reminders.untouchedHours) || 24; }
  function isUntouched(l, hours, at) {
    var h = hours || untouchedHours(), now = at || NOW, edge = addMin(now, -h * 60);
    return l.isOpen && !l.pendingFollowup && l.created_at <= edge && l.created_at >= addDays(dayOf(now), -UNTOUCHED_WINDOW_DAYS) + now.slice(10) &&
      (!l.last_touch_at || l.last_touch_at < edge);
  }
  /* o: { user } (that person's book: own + shared for a counsellor), { filters }, { hours } */
  function untouchedList(o) {
    o = o || {}; var base = o.user != null ? visibleTo(o.user) : W.leads;
    return base.filter(function (l) { return isUntouched(l, o.hours) && leadOk(l, o.filters); })
      .sort(function (a, b) { var x = a.last_touch_at || a.created_at, y = b.last_touch_at || b.created_at; return x < y ? -1 : x > y ? 1 : a.id - b.id; });
  }
  function attentionOf(f) {
    var ppl = {}, tot = { overdue: 0, noNextStep: 0, notInitiated: 0 };
    function p(id) { var k = id == null ? 'none' : id; return ppl[k] || (ppl[k] = { userId: id, name: id ? UBY[id].name : 'Unassigned', overdue: 0, oldestOverdueDays: 0, noNextStep: 0, notInitiated: 0 }); }
    W.fus.forEach(function (x) {
      if (x.status !== 'pending' || !x.lead.isOpen || dayOf(x.due_at) >= TODAY || !fuOk(x, f)) return;
      var q = p(x.assigned_to); q.overdue++; q.oldestOverdueDays = Math.max(q.oldestOverdueDays, fmt.overdueDays(x.due_at)); tot.overdue++;
    });
    W.leads.forEach(function (l) {
      if (!l.isOpen || !leadOk(l, f)) return;
      if (isUntouched(l)) { p(l.ownerId).noNextStep++; tot.noNextStep++; }
      if (l.notInitiated) { p(l.ownerId).notInitiated++; tot.notInitiated++; }
    });
    return { rows: Object.keys(ppl).map(function (k) { return ppl[k]; }).sort(function (a, b) { return b.overdue - a.overdue || (a.name < b.name ? -1 : 1); }), totals: tot };
  }

  /* ======================================================================== Ad spend */
  function spendRows(from, to, f) {
    var out = [];
    Object.keys(ADS).forEach(function (k) {
      var a = ADS[k];
      if (f && f.account && a.acct !== f.account) return;
      if (f && f.page && a.pageCity.toLowerCase() !== String(f.page).toLowerCase()) return;
      if (f && f.campaign && a.campaign !== f.campaign) return;
      if (f && f.ad && a.key !== f.ad && a.name !== f.ad) return;
      for (var d = from; d <= to; d = addDays(d, 1)) { var v = adSpendOn(k, d); if (v) out.push({ date: d, ad: a, amount: v }); }
    });
    return out;
  }
  function spendDay(day, f) {
    var rows = spendRows(day, day, f), camps = {};
    rows.forEach(function (x) {
      var c = camps[x.ad.campaign] || (camps[x.ad.campaign] = { campaign: x.ad.campaign, account: x.ad.accountName, amount: 0, ads: [] });
      c.amount += x.amount; c.ads.push({ ad: x.ad.name, adKey: x.ad.key, amount: x.amount, page: x.ad.pageCity });
    });
    return {
      date: day, all: sum(rows, function (x) { return x.amount; }),
      karnal: sum(rows.filter(function (x) { return x.ad.page === 1; }), function (x) { return x.amount; }),
      chandigarh: sum(rows.filter(function (x) { return x.ad.page === 2; }), function (x) { return x.amount; }),
      unknown: 0, partial: day === TODAY, asOf: day === TODAY ? '2026-12-11 16:00' : null,
      campaigns: Object.keys(camps).map(function (k) { return camps[k]; }).sort(function (a, b) { return b.amount - a.amount; })
    };
  }
  function adLeadsIn(R, f) { return W.leads.filter(function (l) { return l.ad && inR(l.created_at, R) && leadOk(l, f, false, R); }); }
  function spendMonth(ym, f) {
    var from = ym + '-01', last = addDays(addDays(from, 32).slice(0, 8) + '01', -1), to = last > TODAY ? TODAY : last;
    var R = mkRange(from, last > TODAY ? TODAY : last), byAd = {};
    spendRows(from, to, f).forEach(function (x) { var k = x.ad.key; (byAd[k] = byAd[k] || { src: 'fb', campaign: x.ad.campaign, ad: x.ad.name, adKey: k, account: x.ad.accountName, accountId: x.ad.acct, page: x.ad.pageCity, amount: 0 }).amount += x.amount; });
    var rows = Object.keys(byAd).map(function (k) {
      var r = byAd[k], ls = W.leads.filter(function (l) { return l.ad && l.ad.key === k && inR(l.created_at, R); });
      r.leads = ls.length; r.admissions = ls.filter(function (l) { return l.stage === 'Admission'; }).length;
      r.cpl = r.leads ? Math.round(r.amount / r.leads) : null; r.cpa = r.admissions ? Math.round(r.amount / r.admissions) : null;
      return r;
    });
    var hand = HAND_SPEND.filter(function (h) { return h.month === ym && (!f || !f.account || h.acct === f.account) && (!f || !f.page); }).map(function (h) {
      var dbl = !h.notFacebook && rows.some(function (r) { return r.campaign === h.campaign; });
      return { src: 'hand', id: h.id, notFacebook: !!h.notFacebook, campaign: h.campaign, ad: h.ad || null, account: h.acct ? ACC[h.acct].name : null, accountId: h.acct, amount: h.amount, by: UBY[h.by].name, at: full(h.at), mayDouble: dbl, leads: null, admissions: null, cpl: null, cpa: null };
    });
    rows.sort(function (a, b) { return a.campaign < b.campaign ? -1 : a.campaign > b.campaign ? 1 : b.amount - a.amount; });
    var fbTotal = sum(rows, function (r) { return r.amount; }), handTotal = sum(hand, function (r) { return r.amount; });
    var adLeads = adLeadsIn(R, f).length;
    return { month: ym, label: fmt.monthLong(ym), from: from, to: to, partial: to === TODAY, rows: rows, hand: hand, fbTotal: fbTotal, handTotal: handTotal, total: fbTotal + handTotal,
      noAccount: hand.filter(function (h) { return !h.accountId && !h.notFacebook; }).length, adLeads: adLeads, cpl: adLeads ? Math.round((fbTotal + handTotal) / adLeads) : null };
  }

  /* ======================================================================== follow-ups, Home */
  /* who a follow-up list is for. { user } is the viewer's own board (live leadScopeSql): everyone's for owner, admin and
     a Master counsellor; her own AND the leads shared with her for a counsellor (withShared: false leaves the shares out).
     { staff } is a staff filter: that person's own follow-ups, the shares only with withShared: true. */
  function scopeOf(o) {
    o = o || {}; var u = uid(o.user), uu = u ? UBY[u] : null;
    if (uu && !seesAll(uu)) return { own: u, shares: o.withShared !== false };
    return { own: o.staff != null && o.staff !== '' ? uid(o.staff) : null, shares: !!o.withShared };
  }
  function scopeFus(o) {
    var sc = scopeOf(o), own = sc.own;
    return W.fus.filter(function (x) {
      if (!x.lead.isOpen && x.status === 'pending') return false;
      if (own == null) return true;
      if (x.assigned_to === own) return true;
      return sc.shares && x.lead.sharedWithIds.indexOf(own) >= 0;
    }).map(function (x) { return { fu: x, shared: own != null && x.assigned_to !== own }; });
  }
  function fuItem(w) {
    var x = w.fu, l = x.lead;
    return { id: x.id, lead: l, due_at: x.due_at, status: x.status, done_at: x.done_at, assigned_to: x.assigned_to, assignedName: x.assignedName,
      created_at: x.created_at, createdBy: x.createdByName, reason: x.reason, shared: w.shared,
      overdueDays: x.status === 'pending' ? fmt.overdueDays(x.due_at) : 0, late: x.status === 'pending' && x.due_at < NOW };
  }
  function fuList(bucket, o) {
    o = o || {};
    if (bucket === 'notInitiated') {
      var sc = scopeOf(o), own = sc.own;
      return W.leads.filter(function (l) { return l.notInitiated && (own == null || l.ownerId === own || (sc.shares && l.sharedWithIds.indexOf(own) >= 0)); })
        .map(function (l) { return { lead: l, created_at: l.created_at, waitingMin: minsBetween(l.created_at, NOW) }; })
        .sort(by('created_at'));
    }
    var tomorrow = addDays(TODAY, 1), in14 = addMin(NOW, 14 * 1440);
    var all = scopeFus(o).filter(function (w) {
      var x = w.fu, d = dayOf(x.due_at);
      switch (bucket) {
        case 'overdue': return x.status === 'pending' && d < TODAY;
        case 'today': return x.status === 'pending' && d === TODAY;
        case 'todayAll': return d === TODAY && (x.status === 'pending' || (x.status === 'done' && dayOf(x.done_at) === TODAY));
        case 'upcoming': return x.status === 'pending' && d >= tomorrow && x.due_at <= in14;
        case 'later': return x.status === 'pending' && x.due_at > in14;
        case 'done': return x.status === 'done' && dayOf(x.done_at) === TODAY;
        default: return false;
      }
    }).map(fuItem);
    all.sort(bucket === 'done' ? function (a, b) { return a.done_at < b.done_at ? 1 : -1; } : by('due_at'));
    return all;
  }
  function fuCounts(o) {
    var c = {};
    ['overdue', 'today', 'todayAll', 'upcoming', 'done', 'notInitiated'].forEach(function (b) { c[b] = fuList(b, o).length; });
    c.todayDone = c.todayAll - c.today; c.owed = c.overdue + c.today;
    return c;
  }
  /* the Reports filter for "this person's own work" (calls she made, follow-ups assigned to her) */
  function personal(u) { return u && UBY[u] ? { staff: u } : null; }
  /* the leads a person's Home lists may show: null = everyone's (owner, admin, Master counsellor) */
  function homeScope(u) { var uu = UBY[u]; return uu && !seesAll(uu) ? { staff: u } : null; }
  /* My day (live dashboardService.myDay): personal for every role, owner and admin included. Her calls and the
     follow-ups that fell due to her today (Reports' own count); the board figures (overdue, due now, Not initiated,
     coming up) are her follow-up board, shares included. untouched = her open leads nobody has called or messaged. */
  function myDay(u) {
    u = uid(u);
    var t = tilesOf(range('today'), personal(u)), c = fuCounts({ user: u });
    var untouched = W.leads.filter(function (l) { return l.isOpen && l.ownerId === u && !l.last_contacted_at; }).length;
    return { dueToday: t.fuDue, clearedToday: t.cleared, pendingToday: c.today, overdue: c.overdue, notInitiated: c.notInitiated, owed: c.owed,
      calls: t.calls, connected: t.connected, connectPct: t.connectPct, doneToday: t.fuDone, untouched: untouched, upcoming: c.upcoming, personal: true };
  }
  /* the work queue: overdue (oldest first), then today's new leads nobody started, then today's still due (by time) */
  function queueOf(u) {
    u = uid(u); var o = { user: u }, out = [];
    fuList('overdue', o).forEach(function (x) { out.push({ kind: 'overdue', lead: x.lead, at: x.due_at, followup: x }); });
    fuList('notInitiated', o).forEach(function (x) { out.push({ kind: 'new', lead: x.lead, at: x.created_at }); });
    fuList('today', o).forEach(function (x) { out.push({ kind: 'due', lead: x.lead, at: x.due_at, followup: x }); });
    return out;
  }
  function whyNow(l) {
    if (l.notInitiated) return { tone: 'blue', icon: 'zap', text: 'New lead · not called yet · ' + fmt.mins(minsBetween(l.created_at, NOW)) };
    /* a running demo is chased by the demo itself, not by follow-ups (live chaseRule) */
    if (!l.follow_up_at && l.stage === 'Demo Initiated') return { tone: 'warn', icon: 'calendar', text: 'Demo running · day ' + (l.demo_day || 1) + ' · no follow-up needed' };
    if (!l.follow_up_at) return { tone: '', icon: 'info', text: l.isOpen ? 'No next call set' : l.stage };
    var d = daysBetween(TODAY, l.follow_up_at);
    if (d < 0) return { tone: 'bad', icon: 'alert', text: 'Overdue ' + (-d) + (d === -1 ? ' day' : ' days') + ' · was ' + fmt.when(l.follow_up_at) };
    if (d === 0) return l.follow_up_at < NOW ? { tone: 'warn', icon: 'clock', text: 'Due ' + fmt.time(l.follow_up_at) + ' · ' + fmt.mins(minsBetween(l.follow_up_at, NOW)) + ' late' } : { tone: 'warn', icon: 'clock', text: 'Due ' + fmt.time(l.follow_up_at) + ' · in ' + fmt.mins(minsBetween(NOW, l.follow_up_at)) };
    return { tone: '', icon: 'calendar', text: 'Next call ' + fmt.when(l.follow_up_at) };
  }
  function homeAttention(u) {
    u = uid(u); var f = homeScope(u), a = attentionOf(f), vis = {};
    visibleTo(u).forEach(function (l) { vis[l.id] = 1; });
    var over = fuList('overdue', { user: u }), ni = fuList('notInitiated', { user: u });
    var top = a.rows.filter(function (r) { return r.overdue; })[0] || null;
    var hot = W.leads.filter(function (l) { return l.isOpen && l.score_band === 'hot' && vis[l.id] && (!l.follow_up_at || l.follow_up_at <= NOW); });
    var stale = untouchedList({ user: u });
    return {
      overdue: { n: over.length, oldestDays: over.length ? Math.max.apply(null, over.map(function (x) { return x.overdueDays; })) : 0, top: top ? { name: top.name, n: top.overdue } : null, items: over },
      notCalled: { n: ni.length, oldestMin: ni.length ? ni[0].waitingMin : 0, items: ni },
      hot: { n: hot.length, items: hot },
      noNextStep: { n: stale.length, items: stale }
    };
  }
  function homeBand() {
    var t = tilesOf(range('today')), y = tilesOf(range('yesterday'));
    return { newLeads: t.leads, newLeadsYesterday: y.leads, calls: t.calls, connected: t.connected, callsYesterday: y.calls,
      fuDue: t.fuDue, fuCleared: t.cleared, admissions: t.admissions, admissionsYesterday: y.admissions };
  }
  function yesterdayOf(u) {
    u = uid(u); var f = personal(u), t = tilesOf(range('yesterday'), f);
    return { calls: t.calls, connected: t.connected, due: t.fuDue, cleared: t.cleared, still_pending: t.stillOpen, done: t.fuDone };
  }

  /* ======================================================================== Team live */
  /* her latest lead action (live presenceRepo ACTION_TYPES): only these timeline types, never an admin/audit row, a lead's
     arrival or a re-enquiry; two at the same minute go by the later-written row (id DESC), as live */
  var LIVE_ACTION_TYPES = { call: 1, note: 1, whatsapp: 1, email: 1, status_change: 1, followup_set: 1, followup_done: 1, assigned: 1, system: 1 };
  function lastActionOf(uidN, upTo) {
    var a = null; upTo = upTo || NOW;
    W.acts.forEach(function (x) { if (x.byId === uidN && x.at <= upTo && LIVE_ACTION_TYPES[x.type] && (!a || x.at > a.at || (x.at === a.at && x.id > a.id))) a = x; });
    return a;
  }
  var ACTION_WORDS = { call: 'Call', status_change: 'Stage change', note: 'Note', followup_set: 'Follow-up set', followup_done: 'Follow-up done', assigned: 'Assigned', whatsapp: 'WhatsApp', email: 'Email', re_enquiry: 'Re-enquiry', system: 'System', created: 'Lead created', imported: 'Imported' };
  function actionWords(a) {
    if (!a) return null;
    if (a.src === 'audit') return { at: a.at, when: fmt.when(a.at), type: 'system', label: a.summary, lead: null };
    var lbl = a.type === 'call' ? 'Call · ' + a.call_status : (ACTION_WORDS[a.type] || a.type);
    return { at: a.at, when: fmt.when(a.at), type: a.type, label: lbl, lead: a.lead, call_status: a.call_status || null, to_stage: a.to_stage || null,
      detail: a.type === 'status_change' ? 'Moved to ' + a.to_stage : null };
  }
  function statusWords(p, lastSeen) {
    if (!p) return { label: 'Not in today', color: 'gray', detail: lastSeen ? 'last active ' + fmt.when(lastSeen) : null };
    if (p.status === 'active') return { label: 'Active', color: 'green', detail: null };
    if (p.status === 'idle') return { label: 'Idle · ' + fmt.mins(minsBetween(TODAY + ' ' + p.last, NOW)), color: 'amber', detail: null };
    return { label: 'Outside CRM', color: 'gray', detail: 'last active ' + fmt.time(TODAY + ' ' + p.last) };
  }
  function teamLive() {
    var today = range('today');
    return {
      now: NOW, idle_after_min: 10, offline_after_min: 15,
      users: USERS.filter(function (u) { return u.is_active; }).map(function (u) {
        var p = PRESENCE[u.id], lastSeen = p ? TODAY + ' ' + p.last : (LAST_SEEN_BEFORE[u.id] || null);
        var cs = W.calls.filter(function (c) { return c.byId === u.id && inR(c.at, today); });
        var la = lastActionOf(u.id);
        return {
          user: u, user_id: u.id, name: u.name, role: u.role, status: p ? p.status : 'offline', in_today: !!p, words: statusWords(p, lastSeen),
          page_key: p && (p.status === 'active' || p.status === 'idle') ? p.page : null, page_label: p && (p.status === 'active' || p.status === 'idle') && p.page ? PAGE_LABEL[p.page] : null,
          lead: p && p.lead && (p.status === 'active' || p.status === 'idle') ? leadBy(p.lead) : null,
          last_seen_at: lastSeen, first_seen_today: p ? TODAY + ' ' + p.first : null,
          /* the day the minutes are counted over (live dayFigures): first beat → NOW while the CRM still beats, else its last beat */
          day_start_today: p ? TODAY + ' ' + p.first : null, day_end_today: p ? (p.end ? TODAY + ' ' + p.end : NOW) : null,
          active_s_today: p ? p.a * 60 : 0, idle_s_today: p ? p.i * 60 : 0, outside_s_today: p ? p.o * 60 : 0, span_s_today: p ? (p.a + p.i + p.o) * 60 : 0,
          callsToday: cs.length, connectedToday: cs.filter(function (c) { return c.connected; }).length,
          lastAction: actionWords(la)
        };
      /* live presenceRepo order: active, idle, in today but away (background tab or closed), not in today; then name, then id */
      }).sort(function (a, b) { var rk = function (x) { return !x.in_today ? 3 : x.status === 'active' ? 0 : x.status === 'idle' ? 1 : 2; }; return (rk(a) - rk(b)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || a.user_id - b.user_id; })
    };
  }
  function teamDays(r) {
    var R = range(r || '7d'), from = R.from < TRACKED_SINCE ? TRACKED_SINCE : R.from, rows = [];
    for (var d = from; d <= R.to; d = addDays(d, 1)) {
      USERS.filter(function (u) { return u.is_active; }).forEach(function (u) {
        var a, i, o, first, last, end;
        if (d === TODAY) { var p = PRESENCE[u.id]; if (!p) return; a = p.a; i = p.i; o = p.o; first = p.first; last = p.last; end = p.end ? TODAY + ' ' + p.end : NOW; }
        else { var w = (WORKDAYS[d] || {})[u.id]; if (!w) return; first = w[0]; last = w[1]; end = d + ' ' + last; var span = minsBetween(d + ' ' + first, d + ' ' + last); a = Math.round(span * (0.66 + 0.12 * hash01(u.id + d))); i = Math.round(span * 0.09); o = span - a - i; }
        rows.push({ date: d, user_id: u.id, name: u.name, first_seen_at: d + ' ' + first, last_seen_at: d + ' ' + last, day_start_at: d + ' ' + first, day_end_at: end, active_s: a * 60, idle_s: i * 60, outside_s: o * 60, span_s: (a + i + o) * 60,
          calls: W.calls.filter(function (c) { return c.byId === u.id && dayOf(c.at) === d; }).length });
      });
    }
    var totals = {};
    rows.forEach(function (x) { var t = totals[x.user_id] || (totals[x.user_id] = { user_id: x.user_id, name: x.name, days: 0, active_s: 0, idle_s: 0, outside_s: 0, calls: 0 }); t.days++; t.active_s += x.active_s; t.idle_s += x.idle_s; t.outside_s += x.outside_s; t.calls += x.calls; });
    return { from: from, to: R.to, tracked_since: TRACKED_SINCE, rows: rows, totals: Object.keys(totals).map(function (k) { return totals[k]; }).sort(by('name')) };
  }
  function teamAccess() {
    return { can_set_grant: true, admins: USERS.filter(function (u) { return u.role === 'admin' && u.is_active; }).map(function (u) {
      /* live: full_access = every visible section on, Team live included; gives_full_access = Team live is the only one missing */
      var e = u.effective_permissions, others = MODULES.filter(function (m) { return !m.hidden && m.id !== 'team'; }).every(function (m) { return e[m.id]; });
      return { user_id: u.id, name: u.name, team: !!e.team, team_grant: !!e.team_grant, full_access: u.full_access, gives_full_access: !e.team && others };
    }) };
  }

  /* ======================================================================== feed, activity log, bell */
  var FEED_WORDS = { facebook: 'Facebook', sheet: 'Website form', landing: 'Landing page', whatsapp: 'WhatsApp form', csv: 'CSV import' };
  function feedEvents(f) {
    f = f || {};
    return W.feed.filter(function (e) { return (!f.source || e.source === f.source) && (!f.status || e.status === f.status) && (!f.day || dayOf(e.at) === f.day); })
      .map(function (e) {
        var l = e.lead, summary;
        if (e.kind === 'failed') summary = 'Not added · ' + e.summaryName + ' · ' + e.error;
        else if (e.kind === 'new') summary = 'New lead · ' + l.name + (l.ad ? ' · ' + l.ad.pageCity + ' page · ' + l.ad.name : l.source === 'whatsapp' ? ' · WhatsApp Flow form' : e.file ? ' · ' + e.file : '') + (l.courseShort ? ' · ' + l.courseShort : '');
        else if (e.kind === 'touch') summary = 'Already in the CRM · ' + l.name + ' · came again via ' + e.platform + ' · merged';
        else summary = 'Already in the CRM · ' + l.name + ' · enquired again (re-enquiry counted)';
        return { id: e.id, source: e.source, sourceLabel: FEED_WORDS[e.source] || e.source, status: e.status, lead_id: l ? l.id : null, lead_name: l ? l.name : null, lead: l,
          /* live liveFeedService: every duplicate that found its lead names the lead it was folded into */
          merged_into: e.status === 'duplicate' && l ? { lead_id: l.id, lead_name: l.name } : null, file: e.file || null, error: e.error || null, received_at: e.at, processed_at: e.status === 'failed' ? null : e.at,
          summary: summary, fb_page_slot: l && l.ad ? l.ad.page : null, name: l ? l.name : null, phone: l ? l.phone : null,
          channel_label: l ? (l.ad ? l.ad.pageCity + ' page · ' + l.ad.form : l.sourceLabel) : (FEED_WORDS[e.source] || e.source) };
      }).reverse();
  }
  function feedSources() {
    var lastOf = function (src) { var x = null; W.feed.forEach(function (e) { if (e.source === src && e.status !== 'failed' && (!x || e.at > x)) x = e.at; }); return x; };
    var lastError = function (src) { var x = null; W.feed.forEach(function (e) { if (e.source === src && e.status === 'failed' && (!x || e.at > x.at)) x = e; }); return x ? x.error : null; };
    var failedToday = function (src) { return W.feed.filter(function (e) { return e.source === src && e.status === 'failed' && dayOf(e.at) === TODAY; }).length; };
    return [
      { source: 'facebook', label: 'Facebook (both pages)', status: 'ok', mode: 'webhook', last_success_at: lastOf('facebook'), message: null },
      { source: 'sheet', label: 'Website form', status: 'ok', mode: 'poll', last_success_at: lastOf('sheet'), message: null },
      /* live sourceHealth: landing pages post to the webhook; message = the last failure's own words */
      { source: 'landing', label: 'Landing pages', status: failedToday('landing') ? 'error' : 'ok', mode: 'webhook', last_success_at: lastOf('landing'), message: failedToday('landing') ? lastError('landing') : null, failed_today: failedToday('landing') },
      { source: 'whatsapp', label: 'WhatsApp form', status: 'ok', mode: 'webhook', last_success_at: lastOf('whatsapp'), message: null }
    ];
  }
  /* live liveFeedService counts: today = every event per source (added, duplicate, failed); last_hour = every event.
     newToday / newTotal keep the new-lead-only figures. */
  function feedCounts() {
    var c = {}, n = {}, lastHour = addMin(NOW, -60);
    W.feed.forEach(function (e) {
      if (dayOf(e.at) !== TODAY || e.at > NOW) return;
      c[e.source] = (c[e.source] || 0) + 1;
      if (e.kind === 'new') n[e.source] = (n[e.source] || 0) + 1;
    });
    var list = function (o) { return Object.keys(o).map(function (k) { return { source: k, label: FEED_WORDS[k] || k, count: o[k] }; }); };
    return { today: list(c), todayTotal: sum(Object.keys(c).map(function (k) { return c[k]; })), newToday: list(n), newTotal: sum(Object.keys(n).map(function (k) { return n[k]; })),
      last_hour: W.feed.filter(function (e) { return e.at > lastHour && e.at <= NOW; }).length };
  }
  var KINDS = [{ id: 'calls', label: 'Calls' }, { id: 'stage', label: 'Stage moves' }, { id: 'contact', label: 'Contact & notes' }, { id: 'lead', label: 'Lead changes' }, { id: 'system', label: 'System & admin' }];
  var ACT_KIND = { call: 'calls', status_change: 'stage', note: 'contact', whatsapp: 'contact', email: 'contact', re_enquiry: 'contact', created: 'lead', imported: 'lead', assigned: 'lead', followup_set: 'lead', followup_done: 'lead', system: 'lead' };
  function actSummary(a) {
    var l = a.lead;
    switch (a.type) {
      case 'call': return 'Call · ' + a.call_status + (a.outcome ? ' · ' + a.outcome : '');
      case 'status_change': return 'Moved ' + a.from_stage + ' → ' + a.to_stage + (a.lost_reason ? ' · ' + a.lost_reason : '');
      case 'note': return 'Note';
      case 'whatsapp': return 'WhatsApp sent' + (a.template ? ' · ' + a.template : '');
      case 'email': return 'Email sent · ' + a.template;
      case 're_enquiry': return 'Enquired again · ' + (a.platform || FEED_WORDS[a.source] || a.source);
      case 'created': return 'Lead created · ' + l.sourceLabel + (l.ad ? ' · ' + l.ad.pageCity + ' page' : '');
      case 'imported': return 'Imported from a CSV file';
      case 'assigned': return a.fromId ? 'Reassigned ' + UBY[a.fromId].name + ' → ' + UBY[a.toId].name : 'Assigned to ' + UBY[a.toId].name;
      case 'followup_set': return (a.rescheduled ? 'Follow-up rescheduled to ' : 'Follow-up set for ') + dueWords(a.due_at);
      case 'followup_done': return a.note || 'Follow-up completed';
      case 'system': return a.note || 'System';
      default: return a.type;
    }
  }
  function streamOf(f) {
    f = f || {};
    var u = uid(f.viewer), viewer = u ? UBY[u] : null, scoped = viewer && !seesAll(viewer);
    var rows = W.acts.map(function (a) {
      return { id: 'act-' + a.id, src: 'activity', kind: ACT_KIND[a.type] || 'lead', at: a.at, user_id: a.byId, user_name: a.by, lead_id: a.lead_id, lead_name: a.lead.name, lead: a.lead,
        type: a.type, call_status: a.call_status || null, from_stage: a.from_stage || null, to_stage: a.to_stage || null, note: a.note || null, summary: actSummary(a), edits: null, bulk: null, auto: !!a.auto,
        happened_at: a.at, logged_at: a.logged_at || a.at, back_dated: !!a.logged_at && a.logged_at !== a.at, user_email: a.byId ? UBY[a.byId].email : null, lead_deleted: false, money: false };
    });
    /* audit rows: user_id null = the app itself ('System'); live_entity / live_action / entity_id are live's audit_log columns */
    if (!scoped) rows = rows.concat(W.audit.map(function (a) {
      var ld = a.lead_id ? W.byId[a.lead_id] : null;
      return { id: a.id, src: 'audit', kind: a.kind || 'system', at: a.at, user_id: a.byId, user_name: a.byId ? UBY[a.byId].name : null, lead_id: ld ? ld.id : null, lead_name: ld ? ld.name : null, lead: ld,
        type: null, action: a.action, entity: a.entity, live_entity: a.live_entity, live_action: a.live_action, entity_id: a.entity_id, subject: a.subject || null, details: a.details || null,
        summary: a.summary, edits: a.edits, bulk: a.bulk, note: null, happened_at: a.happened_at || a.at, user_email: a.byId ? UBY[a.byId].email : null,
        money: a.live_entity === 'ad_spend' || a.action === 'spend.add' };
    }));
    rows = rows.filter(function (x) {
      if (scoped && (x.lead == null || (x.lead.ownerId !== u && x.lead.sharedWithIds.indexOf(u) < 0))) return false;
      if (f.kind && x.kind !== f.kind) return false;
      if (f.user != null && f.user !== '' && x.user_id !== uid(f.user)) return false;
      if (f.lead && x.lead_id !== +f.lead) return false;
      if (f.from && dayOf(x.at) < dayOf(f.from)) return false;
      if (f.to && dayOf(x.at) > dayOf(f.to)) return false;
      if (f.hideAuto && x.auto) return false;
      return x.at <= NOW;
    });
    rows.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
    return rows;
  }
  /* The bell (§00z). One row per thing that happened, built from the same leads, follow-ups, activity, imports and feed
     rows every other page reads, so the names, times and counts agree. Live kinds, with live's words and recipients
     (notificationService, cronJobs):
       new_lead / whatsapp_flow  the lead's counsellor + owner and admins ('<name> — <platform>')
       assigned                  the new holder of a reassigned lead (one row per bulk move)
       re_enquiry                the holder; owner + admins when the holder has left
       followup_due              the assignee (owner + admins when unassigned): at the minute a follow-up falls due, and
                                 an older one still open again at 8:00 AM each day
       daily_digest              every active user at 9:00 AM ("Aaj N · Overdue M", plus the no-next-step count for
                                 owner and admins)
       demo_today / demo_slot_missed / demo_stalled   the lead's counsellor (owner + admins when unassigned)
       untouched_summary         owner + admins at 6:00 PM when any lead has no next step
       source_down / source_ok   owner + admins, when a feed is silent for 6 open hours (8 AM–9 PM) and when it is back
       ad_spend_conflict         owner + admins at the 6 AM import (the money form to those who see money, counts to others)
       import                    owner + admins + whoever ran it
     NEW kinds (not on live yet, brief §00z): due_soon (10 min before one of my own follow-ups), demo_soon / visit_soon
     (30 min before a booked demo or visit of my lead), admission (owner + admin).
     Fixture window: a week of the daily kinds, a month of the rarer ones; follow-up rings for yesterday and today.
     Rows before 12:00 PM today count as read. */
  var NOTE_DUE_MIN = 10, NOTE_SOON_MIN = 30, ALERT_AT = '08:00', DIGEST_AT = '09:00', SUMMARY_AT = '18:00';
  /* live watches Facebook, the website sheet and landing pages. The sheet is polled, and every good poll keeps it healthy;
     landing pages bring a few leads a week here, so measured the live way they would read "stopped" nearly every day.
     The prototype therefore watches the Facebook feed only, which is where a real outage shows (4 Dec). */
  var WATCH = { open: 8 * 60, close: 21 * 60, hours: 6, sources: ['facebook'] };
  var SOURCE_ALERT_LABEL = { facebook: 'Facebook Lead Ads', sheet: 'Website form', landing: 'Landing page' };
  function durationWords(hours) {
    var t = Math.round(hours * 60), d = Math.floor(t / 1440), h = Math.floor((t % 1440) / 60), m = t % 60;
    return d > 0 ? (h > 0 ? d + 'd ' + h + 'h' : d + 'd') : h > 0 ? (m > 0 ? h + 'h ' + m + 'm' : h + 'h') : m + 'm';
  }
  /* minutes of open time (8 AM–9 PM) between two wall-clock stamps */
  function openMinutes(a, b) {
    if (b <= a) return 0;
    var tot = 0, d = dayOf(a);
    while (d <= dayOf(b)) {
      var lo = d === dayOf(a) ? Math.max(WATCH.open, hmMin(a)) : WATCH.open, hi = d === dayOf(b) ? Math.min(WATCH.close, hmMin(b)) : WATCH.close;
      if (hi > lo) tot += hi - lo; d = addDays(d, 1);
    }
    return tot;
  }
  function hmMin(at) { return +at.slice(11, 13) * 60 + +at.slice(14, 16); }
  /* the moment `mins` open minutes have passed after `from` */
  function afterOpen(from, mins) {
    var d = dayOf(from), t = Math.max(hmMin(from), WATCH.open);
    if (hmMin(from) >= WATCH.close) { d = addDays(d, 1); t = WATCH.open; }
    for (;;) {
      var room = WATCH.close - t;
      if (mins <= room) { var x = t + mins; return d + ' ' + ('0' + Math.floor(x / 60)).slice(-2) + ':' + ('0' + x % 60).slice(-2); }
      mins -= room; d = addDays(d, 1); t = WATCH.open;
    }
  }
  /* what a lead looked like at a moment: its stage, whether a follow-up was open, its last touch (for the 9 AM and 6 PM
     counts of earlier days) */
  function stageAt(l, at) { var st = 'New'; l.stageHistory.forEach(function (h) { if (h.at <= at) st = h.stage; }); return st; }
  function fuOpenAt(x, at) { var end = x.status === 'pending' ? null : (x.done_at || x.cancelled_at); return x.created_at <= at && (!end || end > at); }
  function actsByLead() {
    if (W._actsBy) return W._actsBy;
    var m = {}; W.acts.forEach(function (a) { (m[a.lead_id] = m[a.lead_id] || []).push(a); });
    var f = {}; W.fus.forEach(function (x) { (f[x.lead_id] = f[x.lead_id] || []).push(x); });
    W._actsBy = { acts: m, fus: f }; return W._actsBy;
  }
  function untouchedAt(at, hours) {
    var ix = actsByLead(), edge = addMin(at, -hours * 60), from = addDays(dayOf(at), -UNTOUCHED_WINDOW_DAYS) + at.slice(10);
    return W.leads.filter(function (l) {
      if (l.created_at > edge || l.created_at < from) return false;
      var st = STAGES[STAGE_IDX[stageAt(l, at)]]; if (st.terminal) return false;
      if ((ix.fus[l.id] || []).some(function (x) { return fuOpenAt(x, at); })) return false;
      return !(ix.acts[l.id] || []).some(function (a) { return a.type !== 'created' && a.type !== 'imported' && a.at <= at && a.at >= edge; });
    });
  }
  function slotAt(l, at) { var s = null; l.demoSlots.forEach(function (x) { if (x.at <= at) s = x.slot; }); return s; }
  function demoHeldAt(l, at) { var st = stageAt(l, at); return (st === 'Demo Booked' || st === 'Visit Booked' || st === 'Visit Done') && !(l.demo_started_at && l.demo_started_at <= at); }
  function notificationsFor(u) {
    u = uid(u); var me = UBY[u], items = [], n = 0;
    if (!me) return { items: [], unread: 0 };
    var boss = me.role === 'owner' || me.role === 'admin';
    var week = addDays(TODAY, -6), month = addDays(TODAY, -30), yday = addDays(TODAY, -1);
    function add(at, type, title, body, link) {
      if (at > NOW) return;
      items.push({ id: ++n, type: type, title: title, body: body || null, link: link || null, created_at: at, read_at: at < TODAY + ' 12:00' ? at : null });
    }
    var mine = function (l) { return boss || l.ownerId === u; };   /* live notifyNewLead: the lead's counsellor + owner and admins */
    /* live notifyRecipients: the assignee, or every active owner and admin when there is none */
    var toMe = function (assignee) { return assignee != null ? assignee === u : boss; };
    var link = function (l) { return 'lead.html?id=' + l.id; };
    /* new leads (live notifyNewLead: '<name> — <platform>'; a WhatsApp Flow lead is the same row, typed whatsapp_flow) */
    W.leads.forEach(function (l) {
      if (dayOf(l.created_at) < week || !mine(l) || l.importId) return;
      add(l.created_at, l.source === 'whatsapp' ? 'whatsapp_flow' : 'new_lead', l.name + ' — ' + l.platform,
        [fmt.phone(l.phone), l.city, l.course].filter(Boolean).join(' · ') + ' · Source: ' + l.source, link(l));
    });
    /* reassigned to me (live lead_assigned): one row per lead, or one row per bulk move */
    var moves = {};
    W.acts.forEach(function (a) {
      if (a.type !== 'assigned' || a.fromId == null || a.toId !== u || a.byId === u || dayOf(a.at) < month || a.at > NOW) return;
      var k = a.at + '|' + (a.byId || 0); (moves[k] = moves[k] || []).push(a);
    });
    Object.keys(moves).forEach(function (k) {
      var g = moves[k], by = g[0].byId ? 'By ' + UBY[g[0].byId].name : 'Moved by the app';
      if (g.length === 1) add(g[0].at, 'assigned', 'Lead assigned to you: ' + g[0].lead.name, (g[0].fromId && UBY[g[0].fromId] ? 'From ' + UBY[g[0].fromId].name + ' · ' : '') + by, link(g[0].lead));
      else add(g[0].at, 'assigned', g.length + ' leads assigned to you', g.slice(0, 3).map(function (a) { return a.lead.name; }).join(', ') + (g.length > 3 ? ' +' + (g.length - 3) + ' more' : '') + ' · ' + by, 'leads.html?staff=' + u);
    });
    /* enquired again (live re_enquiry): the holder; owner + admins when the holder has left */
    W.acts.forEach(function (a) {
      if (a.type !== 're_enquiry' || dayOf(a.at) < month || a.at > NOW) return;
      var l = a.lead, holder = l.ownerId != null ? UBY[l.ownerId] : null, mineNow = holder && holder.is_active ? l.ownerId === u : boss;
      if (!mineNow) return;
      var times = 1 + l.touches.filter(function (t) { return !t.merged_lead_id && t.touched_at <= a.at; }).length;
      add(a.at, 're_enquiry', 'Lead enquired again (x' + times + '): ' + l.name, 'Came back through ' + (a.platform || FEED_WORDS[a.source] || a.source), link(l));
    });
    /* follow-up due (live runFollowupAlerts): rings at its due minute; one from an earlier day still open rings again at
       8:00 AM; a lead closed by then (Admission / Lost) never rings. Yesterday's and today's rings. */
    var rung = {};
    W.fus.forEach(function (x) {
      var l = x.lead, who = x.assigned_to != null ? x.assigned_to : l.ownerId;
      if (!toMe(who)) return;
      var ring = function (at, today) {
        if (at > NOW || dayOf(at) < yday || !fuOpenAt(x, at) || STAGES[STAGE_IDX[stageAt(l, at)]].terminal) return;
        var key = l.id + '|' + at; if (rung[key]) return; rung[key] = 1;
        var reason = String(x.reason || '').trim();
        add(at, 'followup_due', 'Follow-up due: ' + l.name, (today ? 'Today ' + fmt.time(x.due_at) : 'Overdue — ' + fmt.dayShort(x.due_at) + ', ' + fmt.time(x.due_at)) + (reason ? ' — ' + reason : ''), link(l));
      };
      var due = x.due_at;
      ring(x.created_at > due ? x.created_at : due, true);
      [yday, TODAY].forEach(function (d) { if (dayOf(due) < d && addDays(d, -90) <= dayOf(due)) ring(d + ' ' + ALERT_AT, false); });
    });
    /* due soon (NEW): 10 min before each of my own follow-ups today that is still open */
    W.fus.forEach(function (x) {
      if (x.assigned_to !== u || x.status !== 'pending' || !x.lead.isOpen || dayOf(x.due_at) !== TODAY) return;
      var at = addMin(x.due_at, -NOTE_DUE_MIN); if (at > NOW) return;
      add(at, 'due_soon', 'Call ' + x.lead.name + ' at ' + fmt.time(x.due_at), [x.lead.stage, x.lead.courseShort, x.reason].filter(Boolean).join(' · '), link(x.lead));
    });
    /* the 9:00 AM digest (live runDailyDigest + bellBody), one per day to every active user */
    var hrs = untouchedHours();
    for (var d = week; d <= TODAY; d = addDays(d, 1)) {
      var T = d + ' ' + DIGEST_AT; if (T > NOW || !me.is_active || me.created_at > T) continue;
      var dueToday = 0, over = 0;
      W.fus.forEach(function (x) {
        var who = x.assigned_to != null ? x.assigned_to : x.lead.ownerId;
        if (who !== u || !fuOpenAt(x, T) || STAGES[STAGE_IDX[stageAt(x.lead, T)]].terminal) return;
        if (dayOf(x.due_at) === d) dueToday++; else if (x.due_at < T && dayOf(x.due_at) >= addDays(d, -UNTOUCHED_WINDOW_DAYS)) over++;
      });
      add(T, 'daily_digest', 'Daily digest', 'Aaj ' + dueToday + ' · Overdue ' + over + (boss ? ' · Next date bina leads (' + hrs + 'h+): ' + untouchedAt(T, hrs).length : ''), 'followups.html');
    }
    /* the 6:00 PM no-next-step summary (live runUntouchedAlerts), owner + admins */
    if (boss) for (var d2 = week; d2 <= TODAY; d2 = addDays(d2, 1)) {
      var T2 = d2 + ' ' + SUMMARY_AT; if (T2 > NOW) continue;
      var cnt = untouchedAt(T2, hrs).length; if (!cnt) continue;
      add(T2, 'untouched_summary', cnt + ' leads with no next step (' + hrs + 'h+)', 'These leads have no follow-up booked and nothing logged for ' + hrs + 'h+. Give them a next step!', 'leads.html');
    }
    /* demo alerts (live runDemoAlerts) to the lead's counsellor, owner + admins when unassigned */
    W.leads.forEach(function (l) {
      if (!toMe(l.ownerId)) return;
      /* demo today: held to 8:00 AM, or the booking itself when made later that day, while the slot is still ahead */
      l.demoSlots.forEach(function (b) {
        if (!b.slot) return;
        var d = dayOf(b.slot), at = b.at > d + ' ' + ALERT_AT ? b.at : d + ' ' + ALERT_AT;
        if (dayOf(at) !== d || at >= b.slot || d < week || slotAt(l, at) !== b.slot || !demoHeldAt(l, at)) return;
        if (l.demoSlots.some(function (o) { return o !== b && o.slot === b.slot && o.at < b.at; })) return;
        add(at, 'demo_today', 'Demo today: ' + l.name, 'Demo class today at ' + fmt.time(b.slot), link(l));
      });
      /* demo slot passed, never started: the minute after, then 8:00 AM each later day while it stays so */
      var last = l.demoSlots.length ? l.demoSlots[l.demoSlots.length - 1] : null;
      if (last && last.slot) {
        var miss = addMin(last.slot, 1), when = [miss];
        [yday, TODAY].forEach(function (d) { if (d > dayOf(last.slot)) when.push(d + ' ' + ALERT_AT); });
        when.forEach(function (at) {
          if (at > NOW || dayOf(at) < yday || slotAt(l, at) !== last.slot || !demoHeldAt(l, at)) return;
          add(at, 'demo_slot_missed', 'Demo slot passed: ' + l.name, 'Booked ' + fmt.dayShort(last.slot) + ', ' + fmt.time(last.slot) + ' — never marked started. Start it, or re-book the slot.', link(l));
        });
      }
      /* a 3-day demo still running on its 5th day or later: once a day, yesterday and today */
      if (l.demo_started_at) [yday, TODAY].forEach(function (d) {
        var at = d + ' ' + ALERT_AT, day = daysBetween(dayOf(l.demo_started_at), d) + 1;
        if (at > NOW || stageAt(l, at) !== 'Demo Initiated' || daysBetween(dayOf(l.demo_started_at), d) <= 3) return;
        add(at, 'demo_stalled', 'Demo still running: ' + l.name, 'Day ' + day + ' of a 3-day demo (started ' + fmt.dayShort(l.demo_started_at) + ', ' + fmt.time(l.demo_started_at) + ') — close it: Admission or Lost.', link(l));
      });
    });
    /* a booked demo or visit of my lead starts in 30 min (NEW) */
    W.leads.forEach(function (l) {
      if (l.ownerId !== u) return;
      [['visit_soon', l.visit_at, 'Visit'], ['demo_soon', l.demo_at, 'Demo']].forEach(function (v) {
        if (!v[1] || dayOf(v[1]) < month) return;
        var at = addMin(v[1], -NOTE_SOON_MIN); if (at > NOW) return;
        add(at, v[0], v[2] + ' at ' + fmt.time(v[1]) + ': ' + l.name, (v[2] === 'Visit' ? 'Campus visit' : 'Demo class') + ' in 30 min · ' + l.courseShort, link(l));
      });
    });
    /* admissions (NEW, owner + admin) */
    if (boss) W.leads.forEach(function (l) {
      if (l.stage !== 'Admission' || !l.wonAt || dayOf(l.wonAt) < month || l.wonAt > NOW) return;
      add(l.wonAt, 'admission', 'Admission: ' + l.name, l.course + ' · ' + (l.owner || 'Unassigned'), link(l));
    });
    /* a feed that went quiet (live runSourceHealthWatch): six open hours without a lead, then back */
    if (boss) sourceIncidents().forEach(function (x) {
      if (dayOf(x.down_at) >= month) add(x.down_at, 'source_down', x.label + ' has stopped sending leads', 'No leads for ' + durationWords(x.age) + ' of open hours (alert after ' + WATCH.hours + 'h) · Last lead: ' + fmt.dayShort(x.last) + ', ' + fmt.time(x.last) + '.', 'live-feed.html');
      if (x.ok_at && dayOf(x.ok_at) >= month) add(x.ok_at, 'source_ok', x.label + ' is working again', x.label + ' is sending leads again after ' + durationWords(minsBetween(x.down_at, x.ok_at) / 60) + '.', 'live-feed.html');
    });
    /* ad spend counted twice (live adSpendConflict at the 6 AM import): money words to those who see money */
    if (boss) SPEND_CONFLICTS.forEach(function (c) {
      if (dayOf(c.at) < month) return;
      add(c.at, 'ad_spend_conflict', c.title, canSeeMoney(me) ? c.money : c.counts, 'ad-spend.html');
    });
    /* CSV import finished (live import_done): owner + admins, and the person who ran it */
    IMPORTS.forEach(function (im) {
      if (dayOf(im.at) < month || !(boss || im.by === u)) return;
      var ins = W.leads.filter(function (l) { return l.importId === im.id; }).length;
      var parts = [ins + ' added', im.duplicates + ' already in the CRM']; if (im.failed) parts.push(im.failed + ' failed');
      add(im.at, 'import', 'CSV import complete', im.filename + ': ' + parts.join(', ') + ' · By ' + UBY[im.by].name, 'import.html');
    });
    items.sort(function (a, b) { return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id; });
    return { items: items, unread: items.filter(function (x) { return !x.read_at; }).length };
  }
  /* quiet spells of the watched webhook feeds, from the feed rows themselves (a lead arriving is the feed's success) */
  function sourceIncidents() {
    if (W._incidents) return W._incidents;
    var out = [], lim = WATCH.hours * 60;
    WATCH.sources.forEach(function (src) {
      var times = W.feed.filter(function (e) { return e.source === src && e.status !== 'failed' && e.at <= NOW; }).map(function (e) { return e.at; }).sort();
      for (var i = 0; i < times.length; i++) {
        var a = times[i], b = i + 1 < times.length ? times[i + 1] : NOW;
        if (openMinutes(a, b) <= lim) continue;
        var down = afterOpen(a, lim + 1);
        if (down > NOW) continue;
        out.push({ source: src, label: SOURCE_ALERT_LABEL[src], last: a, down_at: down, age: (lim + 1) / 60, ok_at: i + 1 < times.length ? b : null });
      }
    });
    W._incidents = out; return out;
  }
  /* ======================================================================== settings, templates, imports (page data) */
  function settingsOf() {
    var lastLead = function (pred) { var x = null; W.leads.forEach(function (l) { if (pred(l) && (!x || l.created_at > x)) x = l.created_at; }); return x; };
    var tri = ACCOUNTS[2], triLeads = W.leads.filter(function (l) { return l.ad && l.ad.accountId === tri.id; }).length;
    var landingFailed = W.feed.filter(function (e) { return e.source === 'landing' && e.status === 'failed' && dayOf(e.at) === TODAY; }).length;
    var s = {
      facebook: {
        pages: [
          { slot: 1, city: 'Karnal', name: 'HSIM Karnal', pageId: '100000000000001', connected: true, since: '2026-03-02', lastLeadAt: lastLead(function (l) { return l.ad && l.ad.page === 1; }) },
          { slot: 2, city: 'Chandigarh', name: 'HSIM Chandigarh', pageId: '100000000000002', connected: true, since: '2026-11-06', lastLeadAt: lastLead(function (l) { return l.ad && l.ad.page === 2; }) }
        ],
        forms: Object.keys(ADS).map(function (k) { var a = ADS[k]; return { form: a.form, ad: a.name, page: a.pageCity, account: a.accountName, leads: W.leads.filter(function (l) { return l.ad && l.ad.key === k; }).length }; })
      },
      smsByAd: SMS_MARKS.map(function (m) { return { ad: ADS[m.ad].name, form: ADS[m.ad].form, on: m.on, from: m.from, by: UBY[m.by].name, at: m.at }; }),
      whatsapp: { connected: true, number: '9000019100', flowName: 'Course enquiry (WhatsApp Flow)', helloReply: true, thankYou: true, lastLeadAt: lastLead(function (l) { return l.source === 'whatsapp'; }) },
      websiteSheet: { status: 'ok', lastRowAt: lastLead(function (l) { return l.source === 'sheet'; }) },
      landingSheet: { status: landingFailed ? 'warn' : 'ok', lastRowAt: lastLead(function (l) { return l.source === 'landing'; }), failedToday: landingFailed },
      trackerPush: { cadence: 'Every hour', lastPushAt: '2026-12-11 16:00', rows: W.leads.length },
      assignment: { rule: 'Round robin', pool: USERS.filter(function (u) { return u.role === 'counsellor' && u.is_active && !u.assignment_paused; }).map(function (u) { return u.name; }),
        paused: USERS.filter(function (u) { return u.assignment_paused && u.is_active; }).map(function (u) { return u.name; }) },
      formOwners: [{ form: 'DM Course · Chandigarh lead form', owner: 'Simran Kaur', since: '2026-12-01' }, { form: 'Data Analytics · Tricity form', owner: 'Kavita Joshi', since: '2026-12-07' }],
      franchise: { on: true, sendTo: 'Rajesh Malik', count: 0 },
      telegram: { group: 'HSIM Leads', connected: true, instantNewLead: true },
      reminders: { digestTime: '09:00', digestWords: '9:00 AM', untouchedHours: 24 },
      teamLive: { on: true, idleAfterMin: 10, offlineAfterMin: 15, trackedSince: TRACKED_SINCE },
      zoho: { connected: true, from: 'admissions@example.in', dc: 'India · zoho.in' },
      adAccounts: ACCOUNTS.map(function (a) { return { id: a.id, masked: a.masked, name: a.name, page: a.pageCity, on: a.on, status: a.status, added: a.added, offSince: a.offSince || null, lastFetch: a.on ? '2026-12-11 16:00' : null }; }),
      sharedToken: { set: true, expiresOn: '2027-02-01' },
      otp: { on: true, sentTo: 'raj***@example.in' },
      passwords: { minLength: 8 }
    };
    s.connections = [
      { key: 'fb1', label: 'Facebook · Karnal page', status: 'ok', detail: 'Last lead ' + fmt.when(s.facebook.pages[0].lastLeadAt) },
      { key: 'fb2', label: 'Facebook · Chandigarh page', status: 'ok', detail: 'Last lead ' + fmt.when(s.facebook.pages[1].lastLeadAt) },
      { key: 'wa', label: 'WhatsApp form', status: 'ok', detail: 'Last lead ' + fmt.when(s.whatsapp.lastLeadAt) },
      { key: 'web', label: 'Website form sheet', status: 'ok', detail: 'Last row ' + fmt.when(s.websiteSheet.lastRowAt) },
      { key: 'landing', label: 'Landing pages sheet', status: s.landingSheet.status, detail: landingFailed ? landingFailed + ' row failed today (phone number missing)' : 'Last row ' + fmt.when(s.landingSheet.lastRowAt) },
      { key: 'tracker', label: 'Tracker sheet push', status: 'ok', detail: 'Every hour · last ' + fmt.time(s.trackerPush.lastPushAt) },
      { key: 'tricity', label: 'Ad account · ' + tri.name, status: triLeads ? 'ok' : 'warn', detail: triLeads ? 'Leads coming in' : 'Spending since ' + fmt.dayShort(tri.added) + ', no lead yet' },
      { key: 'telegram', label: 'Telegram group', status: 'ok', detail: 'New-lead alerts on' },
      { key: 'zoho', label: 'Email sending (Zoho)', status: 'ok', detail: s.zoho.from }
    ];
    s.needsLook = s.connections.filter(function (c) { return c.status !== 'ok'; });
    return s;
  }
  function emailTemplatesOf() {
    return EMAIL_TEMPLATES.map(function (t) {
      var sent = W.acts.filter(function (a) { return a.type === 'email' && a.template === t.label; });
      return Object.assign(clone(t), { sent: sent.length, sent30: sent.filter(function (a) { return inR(a.at, range('30d')); }).length, lastSentAt: sent.length ? sent[sent.length - 1].at : null });
    });
  }
  function waTemplatesOf() {
    return WA_TEMPLATES.map(function (t) {
      var used = W.acts.filter(function (a) { return a.type === 'whatsapp' && a.template === t.name; });
      return { name: t.name, text: t.text, used: used.length, lastUsedAt: used.length ? used[used.length - 1].at : null };
    });
  }
  function importsOf() {
    return IMPORTS.map(function (im) {
      var ins = W.leads.filter(function (l) { return l.importId === im.id; });
      return { id: im.id, filename: im.filename, user_name: UBY[im.by].name, total_rows: im.total, inserted: ins.length, duplicates: im.duplicates, failed: im.failed, status: im.status, created_at: im.at, problems: im.problems, leads: ins };
    }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
  }

  /* ======================================================================== leads lists, search, board */
  var VIEWS = [
    { key: 'all', label: 'All leads', test: function () { return true; } },
    { key: 'online-batch', label: 'Online Batch', test: function (l) { return !!l.online_batch; } },
    { key: 'visit-booked', label: 'Visit Booked', test: function (l) { return l.stage === 'Visit Booked'; } },
    { key: 'demo', label: 'Demo', test: function (l) { return l.stage === 'Demo Booked' || l.stage === 'Demo Initiated'; } },
    { key: 'admissions', label: 'Admissions', test: function (l) { return l.stage === 'Admission'; } },
    { key: 'lost', label: 'Lost', test: function (l) { return l.stage === 'Lost'; } }
  ];
  var SORTS = {
    newest: function (a, b) { return a.created_at < b.created_at ? 1 : -1; },
    oldest: function (a, b) { return a.created_at < b.created_at ? -1 : 1; },
    next: function (a, b) { return (a.follow_up_at || '9') < (b.follow_up_at || '9') ? -1 : (a.follow_up_at || '9') > (b.follow_up_at || '9') ? 1 : 0; },
    name: function (a, b) { return a.name < b.name ? -1 : 1; },
    stage: function (a, b) { return a.stageIdx - b.stageIdx || (a.name < b.name ? -1 : 1); },
    score: function (a, b) { return b.score - a.score; },
    waiting: function (a, b) { return (b.days_waiting || 0) - (a.days_waiting || 0); }
  };
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function leadList(o) {
    o = o || {};
    var v = VIEWS.filter(function (x) { return x.key === (o.view || 'all'); })[0] || VIEWS[0];
    var out = (o.user != null ? visibleTo(o.user) : W.leads.slice()).filter(function (l) { return v.test(l) && leadOk(l, o.filters); });
    if (o.q) { var q = String(o.q).toLowerCase().trim(), d = digits(o.q); out = out.filter(function (l) { return l.name.toLowerCase().indexOf(q) >= 0 || (d.length >= 3 && (l.phone.indexOf(d) >= 0 || (l.alt_phone || '').indexOf(d) >= 0)) || l.code.toLowerCase() === q; }); }
    out.sort(SORTS[o.sort || (v.key === 'visit-booked' ? 'waiting' : 'newest')] || SORTS.newest);
    return out;
  }
  function boardOf(o) {
    var ls = leadList(o);
    return STAGES.map(function (s) { var x = ls.filter(function (l) { return l.stage === s.name; }); return { stage: s.name, id: s.id, tone: s.tone, count: x.length, leads: x }; });
  }
  function timelineOf(id, o) {
    o = o || {};
    return W.acts.filter(function (a) { return a.lead_id === +id && (!o.hideAuto || !a.auto) && (!o.type || a.type === o.type); })
      .map(function (a) { return Object.assign({}, a, { summary: actSummary(a), lead: undefined }); })
      .sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : b.id - a.id; });
  }
  /* live duplicateService: the same phone (main or alternate, a merged-away lead's number included) or the same email.
     Never the name: two students called Rahul Sharma are two students. */
  function duplicatesOf(o, exceptId) {
    o = o || {}; var d = digits(o.phone).slice(-10), em = String(o.email || '').trim().toLowerCase(), out = [], seen = {};
    function add(l, match) { if (!l || l.id === exceptId || seen[l.id]) return; seen[l.id] = 1; out.push({ lead: l, id: l.id, name: l.name, code: l.code, stage: l.stage, owner: l.owner, match: match }); }
    if (d.length === 10) W.leads.forEach(function (l) { if (l.phone === d) add(l, 'phone'); else if (l.alt_phone === d) add(l, l.mergedAway.some(function (m) { return W.merged[m] && W.merged[m].phone === d; }) ? 'merged' : 'alt_phone'); });
    if (em) W.leads.forEach(function (l) { if (l.email && l.email.toLowerCase() === em) add(l, 'email'); });
    return out;
  }
  function duplicateOf(phone) { var x = duplicatesOf({ phone: phone }).filter(function (m) { return m.match !== 'email'; })[0]; return x ? x.lead : null; }

  /* ======================================================================== mutations (prototype interactions; last until reload) */
  function rowOf(id) { var l = lead(id); return l ? l._row : null; }
  function done(l, extra) { build(); return Object.assign({ ok: true, lead: lead(l.id) }, extra || {}); }
  var CHASE_ENDED = 'This lead is not being chased any more (Demo Initiated, Admission or Lost), so it takes no follow-up';
  var KEEPS_STAGE_ON_DEMO = { 'Visit Booked': 1, 'Visit Done': 1, 'Demo Booked': 1, 'Demo Initiated': 1 };
  function droppedAnswer(stage, next) { return { dropped: full(next), notice: stage === 'Demo Initiated' ? DROPPED_NOTICE.demo : DROPPED_NOTICE.closed }; }
  function needNext(stage) { return 'Pick the next call — a lead in ' + stage + ' is still being chased, so a logged call or a stage move has to say when to call next, even when a call is already booked. Move it to Admission, Lost or Demo Initiated if it should stop being chased.'; }
  var PHONE_OK = /^[0-9+\-(). ]{7,20}$/;
  var mutate = {
    /* log a call (live logActivity). While the lead is still chased after the call, a next date on THIS save is required
       (a booked one does not count); on Demo Initiated, Admission and Lost no date is asked and one sent is dropped
       (returned as dropped). o.nextAction (one of lookups.nextActions) is kept on the call; the note becomes the new
       follow-up's reason unless o.reason is given ('' = none). */
    logCall: function (id, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      var stage = o.stage && o.stage !== l.stage && !dateOnly(l.stage, o.stage) ? o.stage : '', after = stage || l.stage, ends = endsChase(after);
      if (!ends && !o.next) return { ok: false, error: needNext(after) };
      /* live chaseEndedRule: a lead already closed refuses a date (only a save that closes it drops one) */
      if (o.next && l.is_terminal && !stage) return { ok: false, error: TERMINAL_FOLLOWUP_MSG };
      if (stage === 'Lost' && !o.lostReason) return { ok: false, error: 'Pick why the lead was lost' };
      var code = Object.keys(ST).filter(function (k) { return ST[k] === o.status; })[0] || o.status || 'C';
      var na = o.nextAction || o.next_action || null;
      var opt = { by: uid(o.by) || l.ownerId || 4, lost: o.lostReason, demo: o.demo, visit: o.visit };
      if (na) opt.nextAction = na;
      if (o.reason !== undefined) opt.reason = o.reason;
      rowOf(id).ev.push([o.at || NOW, 'c', code, o.outcome || '', o.note || '', o.next || '', stage, opt]);
      return done(l, ends && o.next ? droppedAnswer(after, o.next) : null);
    },
    /* move a stage (the Pipeline board / bulk move: live update() and bulkUpdate). A booked follow-up stands in for the
       date there (bulkUpdate refuses only the leads with nothing booked); pass strict: true for live logActivity's rule,
       where a stage move must carry its own date. Demo Initiated, Admission and Lost take none and drop one sent. */
    setStage: function (id, stage, o) {
      o = o || {}; var l = lead(id); if (!l || stage === l.stage) return { ok: false, error: 'Nothing to change' };
      if (STAGE_IDX[stage] == null) return { ok: false, error: 'No such stage' };
      if (dateOnly(l.stage, stage)) {      /* the date (and the note) are saved, the stage stays: kept names it */
        if (endsChase(l.stage)) return { ok: false, error: CHASE_ENDED };
        if (!o.next) return { ok: false, kept: l.stage, error: 'Pick the next call. ' + l.name + ' stays in ' + l.stage + '.' };
        if (o.note) rowOf(id).ev.push([o.at || NOW, 'n', o.note, { by: uid(o.by) || undefined }]);
        rowOf(id).ev.push([o.at || NOW, 'f', o.next, { by: uid(o.by) || undefined, reason: o.note || null }]);
        return done(l, { kept: l.stage });
      }
      var ends = endsChase(stage);
      if (!ends && !o.next && (o.strict || !l.pendingFollowup)) return { ok: false, error: needNext(stage) };
      if (stage === 'Lost' && !o.lostReason) return { ok: false, error: 'Pick why the lead was lost' };
      rowOf(id).ev.push([o.at || NOW, 's', stage, o.note || '', o.next || '', { by: uid(o.by) || l.ownerId || 4, lost: o.lostReason, demo: o.demo, visit: o.visit }]);
      return done(l, ends && o.next ? droppedAnswer(stage, o.next) : null);
    },
    /* the Done button (live markDone): writes "Follow-up completed (was due …)"; next books the following one */
    markDone: function (id, o) {
      o = o || {}; var l = lead(id); if (!l || !l.pendingFollowup) return { ok: false, error: 'No open follow-up' };
      rowOf(id).ev.push([o.at || NOW, 'd', endsChase(l.stage) ? '' : (o.next || ''), { by: uid(o.by) }]);
      return done(l);
    },
    /* reschedule (live reschedule): the old date counts done, the new one is a new follow-up. reason: undefined keeps
       the old reason, '' clears it, text replaces it. A third argument may also be { reason, by }. */
    snooze: function (id, at, reason) {
      var l = lead(id); if (!l || !l.pendingFollowup) return { ok: false, error: 'No open follow-up' };
      if (!at) return { ok: false, error: 'Pick the new date and time' };
      var o = reason && typeof reason === 'object' ? reason : { reason: reason }, opt = { by: uid(o.by) || undefined };
      if (o.reason !== undefined) opt.reason = o.reason;
      rowOf(id).ev.push([NOW, 'z', at, opt]);
      return done(l);
    },
    /* Cancel (live cancel): no reason is asked or kept, and nothing is written on the timeline. A second argument is
       accepted and ignored, so older callers keep working; { by } may be passed as the third. */
    cancelFollowup: function (id, reason, o) { var l = lead(id); if (!l || !l.pendingFollowup) return { ok: false, error: 'No open follow-up' }; rowOf(id).ev.push([NOW, 'x', { by: uid((o || {}).by) || undefined }]); return done(l); },
    /* + Add follow-up (and a re-enquiry's date): refused once the chase has ended */
    addFollowup: function (id, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      if (!o.at) return { ok: false, error: 'Pick the date and time' };
      if (endsChase(l.stage)) return { ok: false, error: CHASE_ENDED };
      rowOf(id).ev.push([NOW, 'f', o.at, { by: uid(o.by) || undefined, reason: o.reason || null }]);
      return done(l);
    },
    /* book a demo (live demoService.schedule, held-demo rule since 068): a lead on Visit Booked, Visit Done, Demo Booked or
       Demo Initiated keeps its stage; any other lead, Admission and Lost included (owner ruling of 15 Oct), moves to Demo
       Booked. Every booking writes "Demo scheduled for …" (or "Demo rescheduled to … (was …)"); the same slot again
       changes nothing. No follow-up is touched: the demo has its own date. clearDemo empties the slot. */
    bookDemo: function (id, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      if (!o.at) return { ok: false, error: 'Pick the demo date and time' };
      if (full(o.at) === l.demo_at) return { ok: true, lead: l, unchanged: true };
      var by = uid(o.by) || l.ownerId || 4;
      if (KEEPS_STAGE_ON_DEMO[l.stage]) rowOf(id).ev.push([NOW, 'b', o.at, { by: by }]);
      else rowOf(id).ev.push([NOW, 's', 'Demo Booked', o.note || '', '', { by: by, demo: o.at, lost: null }]);
      return done(l);
    },
    clearDemo: function (id, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      if (!l.demo_at) return { ok: false, error: 'No demo booked' };
      rowOf(id).ev.push([NOW, 'b', null, { by: uid(o.by) || l.ownerId || 4 }]);
      return done(l);
    },
    /* Details edit (live PATCH /leads/{id}): name, email, alt_phone, city, tier, online_batch, notes, referral_name,
       campaign, enquiry_date, course. Writes a lead/update audit row listing the fields changed. */
    editLead: function (id, fields, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      var f = {}; Object.keys(fields || {}).forEach(function (k) { if (EDITABLE[k]) f[k] = fields[k]; });
      if (!Object.keys(f).length) return { ok: false, error: 'Nothing to change' };
      if (f.name !== undefined && !String(f.name).trim()) return { ok: false, error: 'Name is required' };
      rowOf(id).ev.push([NOW, 'e', f, { by: uid(o.by) || undefined }]);
      return done(l);
    },
    /* who else may work the lead (live PUT /leads/{id}/shares): the whole list, replacing the old one */
    share: function (id, userIds, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      var ids = (userIds || []).map(function (u) { return uid(u); }).filter(function (u) { return UBY[u] && UBY[u].is_active && u !== l.ownerId; });
      rowOf(id).ev.push([NOW, 'h', ids, { by: uid(o.by) || undefined }]);
      return done(l);
    },
    /* a note (live logActivity type note). o.next books the next follow-up with it, as live posts follow_up_at with the
       note (refused once the chase has ended); o.by is who wrote it. */
    note: function (id, text, o) {
      o = o || {}; var l = lead(id); if (!l) return { ok: false, error: 'No such lead' };
      if (o.next && endsChase(l.stage)) return { ok: false, error: l.is_terminal ? TERMINAL_FOLLOWUP_MSG : CHASE_ENDED };
      var by = uid(o.by) || undefined;
      rowOf(id).ev.push([NOW, 'n', text, { by: by }]);
      if (o.next) rowOf(id).ev.push([NOW, 'f', o.next, { by: by, reason: text || null }]);
      return done(l);
    },
    /* WhatsApp (live WhatsAppButton): whatsappOpened writes the system row on every open ("… — not confirmed sent");
       whatsapp is the sender's Yes, a whatsapp row with "Template: X — confirmed sent". A No writes nothing more. */
    whatsappOpened: function (id, template, o) { var l = lead(id); if (!l) return { ok: false, error: 'No such lead' }; rowOf(id).ev.push([NOW, 'o', template || '', { by: uid((o || {}).by) || undefined }]); return done(l); },
    whatsapp: function (id, template, next) { var l = lead(id); if (!l) return { ok: false, error: 'No such lead' }; rowOf(id).ev.push([NOW, 'w', template || '', next || '']); return done(l); },
    reassign: function (id, toUser, byUser) { var l = lead(id); if (!l) return { ok: false }; rowOf(id).ev.push([NOW, 'a', String(uid(toUser)), { by: uid(byUser) || 1 }]); return done(l); },
    /* + New lead (live POST /leads): name required; phone optional (7–20 of digits + - ( ) . space); a phone or email
       already in the CRM returns { ok:false, duplicate, duplicates } unless force: true. Keeps campaign, enquiry_date,
       follow_up_at (books the first follow-up), the referral fields, and id when a page hands one over. */
    addLead: function (o) {
      o = o || {};
      var name = String(o.name || '').trim(); if (!name) return { ok: false, error: 'Name is required' };
      var raw = String(o.phone == null ? '' : o.phone).trim();
      if (raw && !PHONE_OK.test(raw)) return { ok: false, error: 'Phone: 7 to 20 characters, digits and + - ( ) . only' };
      var dg = digits(raw), d = dg.length >= 10 ? dg.slice(-10) : dg;
      var dups = duplicatesOf({ phone: d, email: o.email });
      if (dups.length && !o.force) return { ok: false, duplicate: dups[0].lead, duplicates: dups, error: 'Already in the CRM: ' + dups[0].name };
      if (o.id != null && lead(o.id)) return { ok: false, error: 'That id is taken' };
      var ck = COURSES.filter(function (c) { return c.key === o.course || c.name === o.course; })[0] || null;
      var chKey = { Website: 'web', WhatsApp: 'wa', 'Google Search': 'gs', Referral: 'ref', 'Walk-in': 'walk' }[o.platform] || null;
      var owner = uid(o.owner) || null, by = uid(o.by) || owner || 1, at = full(o.at) || NOW;
      var opts = { city: o.city || 'Karnal', tier: o.tier || null, email: o.email || null, by: by, notes: o.notes || null };
      if (o.campaign) opts.campaign = o.campaign;
      if (o.enquiry_date) opts.enq = String(o.enquiry_date).slice(0, 10);
      if (o.referral_name) opts.referral = { name: o.referral_name, contact: o.referral_contact || null, email: o.referral_email || null };
      var ev = [];
      if (o.follow_up_at && full(o.follow_up_at) > at) ev.push([at, 'f', full(o.follow_up_at), { by: by }]);
      RAW.push({ name: name, created: at, owner: owner, course: ck ? ck.key : null, ch: chKey, platform: chKey ? null : (o.platform || 'Walk-in'), phone: d, o: opts, ev: ev,
        fixedId: o.id != null ? +o.id : null, force: !!(o.force && dups.length) });
      build();
      var nl = o.id != null && lead(o.id) ? lead(o.id) : W.leads.filter(function (l) { return l._row === RAW[RAW.length - 1]; })[0];
      return { ok: true, lead: nl, forced: !!(o.force && dups.length) };
    }
  };

  /* lead-new.html hands each save to the next page through sessionStorage 'hsim.added' ({ kind: 'created' | 'reenquiry',
     data }); replaying it here makes the new lead (or the re-enquiry note and date) real on every page of this tab */
  function replaySession(given) {
    var list = [];
    if (given) list = given;
    else try { list = JSON.parse((root.sessionStorage && root.sessionStorage.getItem('hsim.added')) || '[]') || []; } catch (e) { list = []; }
    list.forEach(function (x) {
      try {
        var d = x && x.data; if (!d) return;
        if (x.kind === 'created') {
          if (d.id != null && lead(d.id)) return;
          mutate.addLead({ id: d.id, name: d.name, phone: d.phone, email: d.email, course: d.course, platform: d.platform, campaign: d.campaign, tier: d.tier, city: d.city,
            owner: d.owner, by: d.by, notes: d.notes, enquiry_date: d.enquiry_date, follow_up_at: d.follow_up_at, referral_name: d.referral_name,
            referral_contact: d.referral_contact, referral_email: d.referral_email, force: true, at: d.at });
        } else if (x.kind === 'reenquiry' && lead(d.id)) {
          var row = rowOf(d.id), at = full(d.at) || NOW;
          if (d.note) row.ev.push([at, 'n', d.note, { by: uid(d.by) || undefined }]);
          if (d.follow_up_at && !endsChase(lead(d.id).stage)) row.ev.push([at, 'f', full(d.follow_up_at), { by: uid(d.by) || undefined }]);
          build();
        }
      } catch (e) { /* a broken hand-off must never stop the page */ }
    });
    return list.length;
  }

  /* ======================================================================== self-check (used by _test-data.html) */
  function check() {
    var P = [];
    var phones = {};
    W.leads.forEach(function (l, i) {
      if (i && W.leads[i - 1].created_at > l.created_at) P.push('ids out of created order at ' + l.code);
      if (l.phone && !l.forced) { if (phones[l.phone]) P.push('duplicate phone ' + l.phone); phones[l.phone] = 1; }
      var pend = W.fus.filter(function (f) { return f.lead_id === l.id && f.status === 'pending'; });
      if (pend.length > 1) P.push(l.name + ': ' + pend.length + ' open follow-ups');
      if (!l.isOpen && pend.length) P.push(l.name + ': closed lead with an open follow-up');
      if (l.stage === 'Lost' && !l.lost_reason) P.push(l.name + ': Lost without a reason');
      if (l.ad && (dayOf(l.created_at) < ADS[l.ad.key].from || (ADS[l.ad.key].to && dayOf(l.created_at) > ADS[l.ad.key].to))) P.push(l.name + ': lead outside its ad dates');
      if (l.pageCity === 'Chandigarh' && dayOf(l.created_at) < '2026-11-06') P.push(l.name + ': Chandigarh page before 6 Nov');
      if (l.created_at > NOW) P.push(l.name + ': created in the future');
    });
    W.calls.forEach(function (c) {
      /* the next-call rule asks for a date only while the chase runs (live chaseRule: not on Demo Initiated, Admission, Lost) */
      var after = c.lead.stageHistory.filter(function (h) { return h.at <= c.at; }).pop(), chased = !endsChase(after.stage);
      if (chased && dayOf(c.at) >= RULE_NEXT_CALL && !c.next) P.push(c.lead.name + ' ' + c.at + ': call on an open lead with no next follow-up');
      if (!chased && c.next) P.push(c.lead.name + ' ' + c.at + ': a next follow-up on a lead whose chase has ended');
      if (c.next && c.next <= c.at) P.push(c.lead.name + ' ' + c.at + ': next follow-up not after the call');
      if (c.at > NOW) P.push(c.lead.name + ': call in the future');
      var h = +c.at.slice(11, 13); if (h < 9 || h > 19) P.push(c.lead.name + ' ' + c.at + ': call outside 9 AM–8 PM');
      if (!UBY[c.byId].is_active && c.at > '2026-11-20 09:55') P.push(c.lead.name + ': call by an inactive user');
    });
    /* presence windows hold every action of that person on the tracked days */
    W.acts.concat(W.audit).forEach(function (a) {
      if (!a.byId || dayOf(a.at) < TRACKED_SINCE) return;
      var d = dayOf(a.at), t = a.at.slice(11, 16), win = d === TODAY ? (PRESENCE[a.byId] ? [PRESENCE[a.byId].first, PRESENCE[a.byId].last] : null) : (WORKDAYS[d] || {})[a.byId];
      if (!win) P.push(UBY[a.byId].name + ' acted at ' + a.at + ' but was not in that day');
      else if (t < win[0] || t > win[1]) P.push(UBY[a.byId].name + ' acted at ' + a.at + ' outside ' + win[0] + '–' + win[1]);
    });
    Object.keys(PRESENCE).forEach(function (k) { var p = PRESENCE[k]; if (p && p.a + p.i + p.o !== minsBetween(TODAY + ' ' + p.first, p.end ? TODAY + ' ' + p.end : NOW)) P.push(UBY[k].name + ': presence minutes do not add up'); });
    W.fus.forEach(function (f) { if (f.status === 'pending' && endsChase(f.lead.stage)) P.push(f.lead.name + ': a pending follow-up on a lead whose chase has ended'); });
    W.leads.forEach(function (l) { if (l.re_enquiry_count !== l.touches.filter(function (t) { return !t.merged_lead_id; }).length) P.push(l.name + ': xN count is not the touches'); });
    IMPORTS.forEach(function (im) { var ins = W.leads.filter(function (l) { return l.importId === im.id; }).length; if (ins + im.duplicates + im.failed !== im.total) P.push(im.filename + ': rows do not add up'); });
    return P;
  }

  /* ======================================================================== Users page helpers */
  /* a removed account keeps its own id: no live user has 12 (11 is Anil Grewal, the accounts admin) */
  var DELETED_USERS = [
    { id: 12, name: 'Harish Lamba', role: 'counsellor', email: 'harish.lamba@example.in', deleted_at: '2026-08-14 12:00' }
  ];
  function lastActiveOf(u) {
    var p = PRESENCE[u.id];
    if (p) return { at: TODAY + ' ' + p.last, source: p.status === 'active' || p.status === 'idle' ? 'crm' : 'crm', now: p.status === 'active' };
    return LAST_SEEN_BEFORE[u.id] ? { at: LAST_SEEN_BEFORE[u.id], source: 'crm', now: false } : { at: u.last_login_at, source: 'login', now: false };
  }
  /* what a person would hand over (Users → turn sign-in off / delete) */
  function handoverOf(id) {
    id = uid(id);
    var open = W.leads.filter(function (l) { return l.ownerId === id && l.isOpen; });
    var pend = W.fus.filter(function (f) { return f.assigned_to === id && f.status === 'pending' && f.lead.isOpen; });
    return { open_leads: open.length, pending_followups: pend.length, leads: open,
      candidates: USERS.filter(function (u) { return u.id !== id && u.is_active && u.role === 'counsellor'; }).map(function (u) { return { id: u.id, name: u.name, paused: u.assignment_paused }; }) };
  }
  /* everything the lead page needs in one object */
  function leadDetail(id) {
    var l = lead(id); if (!l) return null;
    var dups = duplicatesOf({ phone: l.phone, email: l.email }, l.id).concat(l.alt_phone ? duplicatesOf({ phone: l.alt_phone }, l.id) : [])
      .filter(function (m, i, a) { return a.findIndex(function (x) { return x.id === m.id; }) === i; });
    return {
      lead: l, activities: timelineOf(l.id), followups: W.fus.filter(function (f) { return f.lead_id === l.id; }).slice().reverse(), calls: W.calls.filter(function (c) { return c.lead_id === l.id; }).slice().reverse(),
      shares: l.shares, form_answers: l.form_answers, touches: l.touches, duplicates: dups,
      sms_by_ad: l.ad ? (function () { var m = SMS_MARKS.filter(function (x) { return x.ad === l.ad.key; })[0]; return m ? { state: m.on ? 'on' : 'off', run_from: m.from } : { state: 'unknown', run_from: null }; })() : null,
      sms_has_ad: !!l.ad,
      demo: l.demo_at || l.demo_started_at ? { demo_at: l.demo_at || null, started_at: l.demo_started_at || null, days_in_demo: l.demo_started_at && l.stage === 'Demo Initiated' ? daysBetween(l.demo_started_at, TODAY) + 1 : null } : null,
      whyNow: whyNow(l), retry: retryOf(l)
    };
  }
  /* no-answer retry (noAnswer.ts → reschedChips.chipDueAt): 0→+1, 1→+2, 2→+4, 3+→+7 days, counted from the later of today
     and the booked date, at the booked time, else 10:00 AM */
  function retryOf(l) {
    var days = [1, 2, 4, 7][Math.min(3, l.missed_calls)], due = l.follow_up_at || null, t = due ? due.slice(11, 16) : '10:00';
    var from = due && dayOf(due) > TODAY ? dayOf(due) : TODAY;
    return { days: days, at: addDays(from, days) + ' ' + t, givenUp: l.missed_calls >= 3, words: l.missed_calls ? l.missed_calls + (l.missed_calls === 1 ? ' try' : ' tries') + ', no answer' : null,
      nudge: l.missed_calls >= 3 ? 'Not picking up — try WhatsApp instead' : null };
  }
  function facetsOf(f) {
    var rows = streamOf(Object.assign({}, f || {}, { kind: null, user: null })), cnt = {}, sts = {};
    rows.forEach(function (r) { var k = r.user_id == null ? 'system' : r.user_id; cnt[k] = (cnt[k] || 0) + 1; if (r.call_status) sts[r.call_status] = 1; });
    var kinds = {}; KINDS.forEach(function (k) { kinds[k.id] = rows.filter(function (r) { return r.kind === k.id; }).length; });
    return { total: rows.length, kinds: kinds,
      users: Object.keys(cnt).filter(function (k) { return k !== 'system'; }).map(function (k) { return { id: +k, name: UBY[k].name, count: cnt[k] }; }).sort(function (a, b) { return b.count - a.count; }),
      has_system_actor: !!cnt.system, stages: STAGES.map(function (s) { return s.name; }), call_statuses: CALL_STATUSES.filter(function (s) { return sts[s]; }) };
  }

  /* ======================================================================== publish */
  var D = {
    version: '11dec-3',
    TODAY: TODAY, NOW: NOW, YEAR: YEAR, FIRST_DAY: FIRST_DAY, TRACKED_SINCE: TRACKED_SINCE,
    nowDate: function () { return parse(NOW); },
    fmt: fmt,
    util: { full: full, dayOf: dayOf, parse: parse, addDays: addDays, addMin: addMin, minsBetween: minsBetween, daysBetween: daysBetween },
    lookups: { stages: STAGES, ladder: LADDER, platforms: PLATFORMS, campaigns: CAMPAIGNS, courses: COURSES, lostReasons: LOST_REASONS, callStatuses: CALL_STATUSES,
      outcomes: OUTCOMES, nextActions: NEXT_ACTIONS, tiers: TIERS, sources: SOURCES, cities: CITIES, cohorts: COHORTS, dueParts: DUE_PARTS, rangeKeys: RANGE_KEYS, views: VIEWS.map(function (v) { return { key: v.key, label: v.label }; }) },
    stageTone: function (s) { var x = STAGES[STAGE_IDX[s]]; return x ? x.tone : ''; },
    stageIndex: function (s) { return STAGE_IDX[s]; },
    dateOnly: dateOnly,
    isClosedStage: function (s) { var x = STAGES[STAGE_IDX[s]]; return !!x && x.terminal; },
    /* live chaseRule.endsChase: Demo Initiated, Admission, Lost take no next follow-up */
    endsChase: endsChase,

    /* people */
    users: USERS, user: user, userBy: userBy, modules: MODULES, roleDefaults: ROLE_DEFAULTS,
    counsellors: function (o) { return USERS.filter(function (u) { return u.role === 'counsellor' && (o && o.all ? true : u.is_active); }); },
    staffOptions: function () { return [{ value: '', label: 'Everyone' }].concat(USERS.filter(function (u) { return u.role === 'counsellor'; }).map(function (u) { return { value: u.id, label: u.name + (u.is_active ? '' : ' (left)') }; })).concat([{ value: 'none', label: 'Unassigned' }]); },
    personas: {},
    persona: function (role) { return UBY[PERSONA_ID[role] || 1]; },
    access: function (u) { var x = user(uid(u)); return x ? x.effective_permissions : {}; },
    can: function (u, module) { var x = user(uid(u)); return !!x && !!x.effective_permissions[module]; },
    canSeeMoney: function (u) { return canSeeMoney(uid(u)); },
    seesAll: function (u) { return seesAll(uid(u)); },
    scopeFor: function (u) { var x = user(uid(u)); return x && !seesAll(x) ? x.id : null; },

    /* leads */
    leads: [],
    lead: lead, leadBy: leadBy, leadList: leadList, visibleTo: visibleTo,
    /* the demo leads by role, so a page never types an id (ids follow created order; only Riya Sharma's 2214 is fixed) */
    examples: function () {
      var id = function (n) { var l = leadBy(n); return l ? l.id : null; }, rk = leadBy('Rakesh Yadav');
      return { followUp: id('Riya Sharma'), duplicate: id('Karan Mehta'), notPicking: id('Mehak Arora'), demoRunning: id('Arjun Sandhu'),
        admission: id('Meenakshi Juneja'), lostMerged: rk ? rk.id : null, mergedAway: rk && rk.mergedAway && rk.mergedAway.length ? rk.mergedAway[0] : null,
        mergedTouch: id('Ishaan Chopra'), shared: id('Komal Verma'), cancelled: id('Sonia Rani'), unassigned: id('Deepak Rohilla'), threeMisses: id('Simranjeet Kaur') };
    },
    search: function (q, o) { return leadList(Object.assign({}, o || {}, { q: q })); },
    board: boardOf, timeline: timelineOf, duplicate: duplicateOf, duplicates: duplicatesOf, whyNow: whyNow,
    callsOf: function (id) { return W.calls.filter(function (c) { return c.lead_id === +id; }).slice().reverse(); },
    followupsOf: function (id) { return W.fus.filter(function (f) { return f.lead_id === +id; }).slice().reverse(); },
    calls: function (o) { o = o || {}; var R = o.range ? range(o.range) : null; return W.calls.filter(function (c) { return (!R || inR(c.at, R)) && callOk(c, o.filters, R); }); },
    allFollowups: function () { return W.fus.slice(); },
    viewCounts: function (u) { var ls = u != null ? visibleTo(u) : W.leads; var o = {}; VIEWS.forEach(function (v) { o[v.key] = ls.filter(v.test).length; }); return o; },
    lists: {
      visitBooked: function (o) { return leadList(Object.assign({}, o || {}, { view: 'visit-booked' })); },
      demo: function (o) { return leadList(Object.assign({}, o || {}, { view: 'demo', sort: 'stage' })); },
      onlineBatch: function (o) { return leadList(Object.assign({}, o || {}, { view: 'online-batch' })); },
      admissions: function (o) { return leadList(Object.assign({}, o || {}, { view: 'admissions' })).sort(function (a, b) { return a.wonAt < b.wonAt ? 1 : -1; }); },
      lost: function (o) { return leadList(Object.assign({}, o || {}, { view: 'lost' })).sort(function (a, b) { return a.lostAt < b.lostAt ? 1 : -1; }); }
    },

    followups: {
      list: fuList, counts: fuCounts,
      overdue: function (o) { return fuList('overdue', o); }, today: function (o) { return fuList('today', o); }, todayAll: function (o) { return fuList('todayAll', o); },
      upcoming: function (o) { return fuList('upcoming', o); }, doneToday: function (o) { return fuList('done', o); }, notInitiated: function (o) { return fuList('notInitiated', o); }
    },
    home: { band: homeBand, attention: homeAttention, myDay: myDay, queue: queueOf, yesterday: yesterdayOf },
    /* the one "no next step" rule (live untouchedWhere): D.untouched({ user, filters, hours }) → leads, quietest first */
    untouched: untouchedList, isUntouched: function (l, hours) { return isUntouched(typeof l === 'object' ? l : lead(l), hours); },
    reports: {
      range: range, prev: prevRange, rangeKeys: RANGE_KEYS,
      tiles: function (r, f) { return tilesOf(range(r), f); },
      compare: function (r, f) { var a = tilesOf(range(r), f), b = tilesOf(prevRange(r), f); return { cur: a, prev: b, delta: function (k) { return fmt.delta(a[k], b[k]); } }; },
      list: listOf, team: teamOf, funnel: funnelOf, lostReasons: lostOf, series: seriesOf, callsByHour: byHourOf, smsByAd: smsOf,
      sources: function (byKey, r, f) { return groupedOf(byKey || 'platform', r, f); },
      courses: function (r, f) { return groupedOf('course', r, f); },
      bookedNotDone: bookedOf, attention: attentionOf, pending: pendingOf, untouched: function (f, hours) { return untouchedList({ filters: f, hours: hours }); },
      prevWindow: prevWindow, stageOptions: stageOptions,
      compareWindow: function (r, f) { var a = tilesOf(range(r), f), P = prevWindow(r), b = tilesOf(P, f); return { cur: a, prev: b, window: P, words: P.words, delta: function (k) { return fmt.delta(a[k], b[k]); } }; },
      /* Money (live reportService adPerformance): the Ad Spend ledger, read for every calendar month the dates touch, so
         the figure is the Ad Spend page's month total (Facebook + recorded by hand + paid outside Meta). Cost per lead
         divides it by the ad leads in the dates. fbDaily keeps the old Facebook-by-day figure for the dates alone. */
      money: function (r, f) {
        var R = range(r), months = [];
        for (var m = R.from.slice(0, 7); m <= R.to.slice(0, 7) && m <= TODAY.slice(0, 7); m = addDays(m + '-01', 32).slice(0, 7)) months.push(m);
        var ms = months.map(function (x) { return spendMonth(x, f); }), sp = sum(ms, function (x) { return x.total; });
        var fbDaily = sum(spendRows(R.from, R.to > TODAY ? TODAY : R.to, f), function (x) { return x.amount; }), al = adLeadsIn(R, f);
        var adm = W.leads.filter(function (l) { return l.ad && l.stage === 'Admission' && inR(l.wonAt, R) && leadOk(l, f, false, R); }).length;
        var ml = function (x) { return MON3[+x.slice(5, 7) - 1] + ' ' + x.slice(0, 4); };
        var label = !months.length ? '' : months.length === 1 ? ml(months[0]) : (months[0].slice(0, 4) === months[months.length - 1].slice(0, 4) ? MON3[+months[0].slice(5, 7) - 1] : ml(months[0])) + ' – ' + ml(months[months.length - 1]);
        return { range: R, spend: sp, months: months, monthsLabel: label, byMonth: ms.map(function (x) { return { month: x.month, label: ml(x.month), total: x.total, fbTotal: x.fbTotal, handTotal: x.handTotal }; }),
          fbDaily: fbDaily, adLeads: al.length, cpl: al.length ? Math.round(sp / al.length) : null, adAdmissions: adm, cpa: adm ? Math.round(sp / adm) : null,
          note: 'Ad Spend ledger for ' + label + ' (whole months, as the Ad Spend page)' };
      }
    },
    team: { live: teamLive, days: teamDays, access: teamAccess, lastAction: function (u) { return actionWords(lastActionOf(uid(u))); } },
    spend: {
      accounts: ACCOUNTS, ads: Object.keys(ADS).map(function (k) { return ADS[k]; }), smsMarks: SMS_MARKS,
      day: spendDay,
      days: function (from, to, f) { var out = []; for (var d = dayOf(from); d <= dayOf(to); d = addDays(d, 1)) out.push(spendDay(d, f)); return out; },
      total: function (r, f) { var R = range(r); return sum(spendRows(R.from, R.to > TODAY ? TODAY : R.to, f), function (x) { return x.amount; }); },
      month: spendMonth,
      months: function () { return ['2026-12', '2026-11', '2026-10'].map(function (m) { return { month: m, label: fmt.monthLong(m), total: spendMonth(m).total }; }); },
      byAccount: function (ym) {
        var m = spendMonth(ym);
        return ACCOUNTS.map(function (a) { return { id: a.id, masked: a.masked, name: a.name, page: a.pageCity, on: a.on, status: a.status, amount: sum(m.rows.filter(function (r) { return r.accountId === a.id; }), function (r) { return r.amount; }) + sum(m.hand.filter(function (h) { return h.accountId === a.id; }), function (h) { return h.amount; }) }; })
          .concat([{ id: null, masked: null, name: 'No account set', page: null, on: null, status: null, amount: sum(m.hand.filter(function (h) { return !h.accountId && !h.notFacebook; }), function (h) { return h.amount; }) },
            { id: null, masked: null, name: 'Not Facebook (paid outside Meta)', page: null, on: null, status: null, notFacebook: true, amount: sum(m.hand.filter(function (h) { return h.notFacebook; }), function (h) { return h.amount; }) }]);
      },
      entries: function (ym) { var m = spendMonth(ym); return m.rows.concat(m.hand); },
      /* one row per day × ad: { date, account_id, account, campaign, ad, adKey, page 'karnal'|'chandigarh', amount } */
      daily: function (from, to, f) { return spendRows(dayOf(from), dayOf(to) > TODAY ? TODAY : dayOf(to), f).map(function (x) { return { date: x.date, account_id: x.ad.acct, account: x.ad.accountName, campaign: x.ad.campaign, ad: x.ad.name, adKey: x.ad.key, page: x.ad.pageCity.toLowerCase(), amount: x.amount }; }); }
    },
    feed: { events: feedEvents, sources: feedSources, counts: feedCounts },
    leadDetail: leadDetail, retry: retryOf, handover: handoverOf, deletedUsers: DELETED_USERS,
    lastActive: function (u) { var x = user(uid(u)); return x ? lastActiveOf(x) : null; },
    mailReady: null,           /* set by publish(): Settings → Email sending (Zoho) connected */
    activity: { stream: streamOf, kinds: KINDS, facets: facetsOf },
    notifications: notificationsFor,
    settings: null, emailTemplates: null, waTemplates: null, imports: null,
    mutate: mutate,
    onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    check: check
  };

  function publish() {
    D.leads = W.leads;
    D.settings = settingsOf();
    D.emailTemplates = emailTemplatesOf();
    D.waTemplates = waTemplatesOf();
    D.imports = importsOf();
    D.mailReady = !!(D.settings.zoho && D.settings.zoho.connected);
    D.mergedLead = function (id) { return W.merged[+id] || null; };
    /* giver: the admin given Team live with the right to pass it on (role 'admin'; shell may offer ?as=giver) */
    ['owner', 'admin', 'counsellor', 'giver'].forEach(function (r) {
      var u = UBY[PERSONA_ID[r]], owed = fuCounts({ user: u.id }).owed, p = D.personas[r] || (D.personas[r] = {});
      p.role = r === 'giver' ? 'admin' : r; p.persona = r; p.userId = u.id; p.id = u.id; p.name = u.name; p.first = u.first; p.initials = u.initials; p.email = u.email;
      p.label = r === 'giver' ? 'Admin with Team live' : ROLE_LABEL[r]; p.roleLabel = u.roleLabel;
      p.owed = owed; p.due = owed; p.seesAll = seesAll(u); p.money = canSeeMoney(u);
    });
    listeners.forEach(function (fn) { try { fn(D); } catch (e) { /* a page listener must not break the data */ } });
  }

  /* the untouched world, so a page (or the self-test) can undo the prototype's mutations */
  var RAW_SNAPSHOT = JSON.stringify(RAW);
  D.reset = function () { RAW.length = 0; JSON.parse(RAW_SNAPSHOT).forEach(function (r) { RAW.push(r); }); build(); return D; };

  build();
  /* this tab's hand-offs from + New lead (lead-new.html), replayed on load; D.reset() leaves them out */
  D.replay = function (list) { return replaySession(list || null); };
  D.sessionReplayed = replaySession();
  D.sessionAdds = true;
  root.HSIM_DATA = D;
})(typeof window !== 'undefined' ? window : globalThis);
