/* Settings page extras (owner: the settings page agent). Extends window.HSIM_DATA with the saved Settings values that
   data.js does not hold (live GET /api/settings, /api/ad-accounts, /api/sms-ads, /api/settings/status). Everything that
   names a lead, an ad, an account, a form or a person is DERIVED from HSIM_DATA, so it agrees with Leads, Reports and
   Ad Spend. No secrets (only "is set" flags and the grey hint of the last characters), no ₹, no external addresses. */
(function () {
  'use strict';
  var D = window.HSIM_DATA; if (!D || D.settingsPage) return;
  var fmt = D.fmt, S = D.settings || {};
  /* fmt.when() starts with a capital ("Today, 4:10 PM"); inside a sentence it reads lower case */
  var when = function (at) { var w = fmt.when(at); return /^(Today|Yesterday)/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w; };
  var ads = (D.spend && D.spend.ads) || [];
  var accts = (D.spend && D.spend.accounts) || [];
  var marks = (D.spend && D.spend.smsMarks) || [];
  var userName = function (id) { var u = D.user(id); return u ? u.name : ''; };
  var owner = D.users.filter(function (u) { return u.role === 'owner' && u.is_active; });

  /* ---- Facebook lead forms: one per form an ad uses (data.js ADS), on the ad's page, plus the two franchise forms
     (no ad, no leads: franchise enquiries go to the owner and data.js has franchise.count 0). The Diwali form belongs
     to the Old Promo account, off since 31 Oct, so it is ARCHIVED on Facebook and not ticked. */
  var seen = {}, forms = [];
  ads.forEach(function (a) {
    if (seen[a.form]) return; seen[a.form] = 1;
    var leads = D.leads.filter(function (l) { return l.ad && l.ad.form === a.form; }).length;
    forms.push({ id: '9' + String(a.id).slice(3, 14), name: a.form, slot: a.page, status: a.to ? 'ARCHIVED' : 'ACTIVE', ticked: !a.to, franchise: false, leads: leads });
  });
  forms.push({ id: '90417700112', name: 'Franchise high-intent form', slot: 1, status: 'ACTIVE', ticked: true, franchise: true, leads: 0 });
  forms.push({ id: '90417700245', name: 'Franchise enquiry · Tricity', slot: 2, status: 'ACTIVE', ticked: true, franchise: true, leads: 0 });

  /* ---- form routing (Forms and the people on them), from D.settings.formOwners */
  var routing = {};
  (S.formOwners || []).forEach(function (fo) {
    var f = forms.filter(function (x) { return x.name === fo.form; })[0]; var u = D.userBy(fo.owner);
    if (!f || !u) return;
    var people = [u.id];
    /* the Chandigarh form is shared with Priya too: Simran owns each lead, Priya can open it (lead_shares) */
    if (/Chandigarh lead form/.test(fo.form)) people.push(D.userBy('Priya Nair').id);
    routing[f.id] = { users: people.sort(function (x, y) { return x - y; }), owner: u.id };   /* stored in id order, as live's picker saves them */
  });

  /* ---- SMS verification by ad: every ad a Facebook lead came from, newest lead first, with its marks (067) */
  var smsAds = ads.map(function (a) {
    var ls = D.leads.filter(function (l) { return l.ad && l.ad.key === a.key; });
    var newest = ls.reduce(function (m, l) { return !m || l.created_at > m ? l.created_at : m; }, null);
    var hist = marks.filter(function (m) { return m.ad === a.key; }).map(function (m, i) {
      return { id: a.key + '-' + i, on: m.on, from: m.from, note: '', by: userName(m.by), at: m.at, removed: false };
    });
    return { ad_id: a.id, ad_name: a.name, page: a.pageCity, leads: ls.length, newest: newest, history: hist, pending: false };
  }).filter(function (r) { return r.leads > 0; }).sort(function (x, y) { return x.newest < y.newest ? 1 : -1; });

  /* ---- ad accounts (the four in data.js), with the Settings-only lines (live lib/adAccounts.ts catchupLine, runLine).
     The past-months catch-up follows the server's catchupProgress (services/adAccounts.js): the walk runs from the month
     the row was made down to 35 months back (CATCHUP_BACK); a month on or after Count from is a money step, an older one
     a lead-link step. HSIM Tricity Leads (added 7 Dec, counting from Jan 2026) is part way: money 4 of 12, the same
     "4 of 12" Ad Spend shows. The legacy account (the one imported before multi-account, 9 Dec) has only lead-link steps
     (Oct 2026 down to Jan 2024 = 34), all done. The monthly import runs every day, so an account that is on was imported
     today; the one turned off on 31 Oct was last imported that morning. */
  var CATCHUP = { 'act_600000005532': { count_from: '2026-01', money_done: 4, money_total: 12, links_done: 0, links_total: 24, next_at: '2026-12-11 16:15' } };
  var adAccounts = accts.map(function (a, i) {
    var legacy = i === 0, cu = CATCHUP[a.id] || null;
    var past = legacy ? { legacy: true, links_done: 34, links_total: 34 }
      : cu ? { money_done: cu.money_done, money_total: cu.money_total, links_done: cu.links_done, links_total: cu.links_total, next_at: cu.next_at }
        : { done_at: a.added + ' 18:10' };
    return {
      account_id: a.id, label: a.name, page: a.pageCity, enabled: !!a.on, added: a.added, offSince: a.offSince || null,
      legacy: legacy,                                   /* the account the CRM imported before multi-account (089) */
      count_from: legacy ? null : cu ? cu.count_from : a.added.slice(0, 7),
      token_source: 'shared', token_kind: 'SYSTEM_USER', token_expires_at: null, ads_read: true, spend_ok: true,
      meta_status: a.on ? 'Active' : 'Closed', currency: a.currency, timezone: a.timezone, business: 'HSIM Institute',
      checked_at: a.on ? '2026-12-11 09:00' : '2026-10-31 18:00', check_error: null,
      day_ok_at: a.on ? '2026-12-11 16:00' : '2026-10-31 23:30',
      monthly_ok_at: a.on ? '2026-12-11 06:20' : '2026-10-31 06:20',
      past: past,
      tier: 'standard_access'
    };
  });

  var lastWeb = (S.websiteSheet || {}).lastRowAt, lastLp = (S.landingSheet || {}).lastRowAt;
  var waLast = (S.whatsapp || {}).lastLeadAt;
  /* Reply to Hi (live whatsappReply.js whatsappReplyStatus): "Last form sent … (delivered) · N this month". HSIM_DATA
     keeps no reply log, so it is derived from the Flow leads: each one was answered with the form before it was sent
     back, so the newest Flow lead's time stands for the last form sent and this month's Flow leads for the count. */
  var waLeads = D.leads.filter(function (l) { return l.source === 'whatsapp'; });
  var waMonth = waLeads.filter(function (l) { return (l.created_at || '').slice(0, 7) === D.TODAY.slice(0, 7); }).length;
  var page2Forms = forms.filter(function (f) { return f.slot === 2; }).length;

  D.settingsPage = {
    ownerIds: owner.map(function (u) { return u.id; }),
    security: { otp: !!(S.otp && S.otp.on) },
    telegram: { tokenSet: true, tokenHint: '…Qe4w', chatId: '-1002233445566', groupName: (S.telegram || {}).group || 'HSIM Leads',
      found: [{ id: '-1002233445566', title: (S.telegram || {}).group || 'HSIM Leads' }, { id: '-1009988776655', title: 'HSIM Admin' }] },
    pages: [
      { slot: 1, city: 'Karnal', title: 'Facebook Leads Karnal', pageName: S.facebook.pages[0].name, pageId: S.facebook.pages[0].pageId, tokenSet: true, tokenHint: '…a91F',
        verifyToken: 'hsim-karnal-verify-7Q2m', appSecretSet: true, paused: false, delivery: 'subscribed', appName: 'HSIM CRM Leads' },
      { slot: 2, city: 'Chandigarh', title: 'Facebook Leads Chandigarh', pageName: S.facebook.pages[1].name, pageId: S.facebook.pages[1].pageId, tokenSet: true, tokenHint: '…c03K',
        delivery: 'not_subscribed', appName: 'HSIM CRM Leads' }
    ],
    forms: forms,
    routing: routing,
    adToken: { set: !!(S.sharedToken && S.sharedToken.set), hint: '…ads7' },
    adAccounts: adAccounts,
    smsAds: smsAds,
    sheets: {
      sheet: { mode: 'webhook', url: '', secretSet: true, secretHint: '…web9', paused: false },
      landing: { mode: 'webhook', url: '', secretSet: true, secretHint: '…lp42', paused: false }
    },
    whatsapp: { paused: false, verifyToken: '', appSecretSet: false, accessTokenSet: true, accessHint: '…WA5t', flowId: '1180042233901457', helloReply: !!(S.whatsapp && S.whatsapp.helloReply) },
    leads: { mode: 'round_robin', fixedTo: null },
    sheetpush: { sheetUrl: 'https://docs.google.com/spreadsheets/d/1HsimTrackerSheet/edit', scriptUrl: 'https://script.google.com/macros/s/AKfycbHsimTrackerPush/exec', secretSet: true, secretHint: '…trk1', instant: true, rows: (S.trackerPush || {}).rows || D.leads.length,
      lastSync: (S.trackerPush || {}).lastPushAt || null, scriptSet: true },
    zoho: { scopes: 'ZohoMail.messages.CREATE,ZohoMail.accounts.READ', dc: 'in', clientIdSet: true, clientIdHint: '…8H2Q', clientSecretSet: true, refreshSet: true, from: (S.zoho || {}).from || '', senderName: 'HSIM Institute', accountId: '6000000012345' },
    alerts: { untouchedHours: (S.reminders || {}).untouchedHours || 24, digestTime: (S.reminders || {}).digestTime || '09:00', instant: !!(S.telegram && S.telegram.instantNewLead) },
    templates: (D.waTemplates || []).map(function (t) { return { name: t.name, text: t.text }; }),
    /* live GET /settings/status messages (settings.routes.js, telegramService.checkConnection, zohoMailService.check),
       with the server's timestamps said in 12-hour words */
    status: {
      telegram: { state: 'ok', message: '@hsim_leads_bot \u2192 ' + ((S.telegram || {}).group || 'HSIM Leads') },
      fb1: { state: 'ok', message: 'Connected to page: ' + S.facebook.pages[0].name + ' \u00b7 token never expires' },
      fb2: { state: 'ok', message: 'Connected to ' + S.facebook.pages[1].name + ' \u00b7 ' + (page2Forms === 1 ? '1 lead form' : page2Forms + ' lead forms') },
      sheet: { state: 'ok', message: 'Last row received ' + when(lastWeb) },
      landing: { state: 'ok', message: 'Last row received ' + when(lastLp) },
      whatsapp: { state: 'ok', message: 'Last form received ' + when(waLast) },
      zoho: { state: 'ok', message: 'Zoho IN connected as ' + ((S.zoho || {}).from || '') }
    },
    reply: { lastSentAt: waLast, delivered: true, month: waMonth }
  };
})();
