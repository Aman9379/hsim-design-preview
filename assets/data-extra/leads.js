/* data-extra/leads.js — owned by the leads.html page agent (11 Dec 2026). Loaded after app.js, only by leads.html.
   Adds HSIM_DATA.trash: the deleted leads behind Leads › Trash (live: deleted_at set, the row kept, restorable).
   Deleted leads are outside every list, count and report on live, so nothing here changes a number on another page.
   Each row borrows its people from D.users and, where the story needs it, a live lead from D.leads:
     - Mohit Sharma was deleted as a duplicate: his phone is the same as live lead Mohit Saini's (the restore clash alert).
     - Sakshi Jain was merged into live lead Sakshi Dhawan before she was deleted (the "part of a merge stays" note).
     - Ajay Kumar was Sunil Dhiman's (Sunil left on 20 Nov); his restore shows the "stopped part way" state. */
(function () {
  'use strict';
  var D = window.HSIM_DATA; if (!D || D.trash) return;
  function u(name) { var x = D.userBy(name); return x ? { id: x.id, name: x.name } : { id: null, name: name }; }
  var clashWith = D.leadBy('Mohit Saini'), mergedInto = D.leadBy('Sakshi Dhawan');
  var rows = [
    { id: 2190, name: 'Mohit Sharma', phone: clashWith ? clashWith.phone : '9000012190', course: 'Data Analytics', courseShort: 'Data Analytics', stage: 'New',
      created_at: '2026-09-28 12:40', deleted_at: '2026-12-11 11:20', deleted_by: u('Neha Kapoor'), was_with: u('Priya Nair'),
      restore: clashWith ? { kind: 'clash', with: [clashWith.id] } : null },
    { id: 2186, name: 'Sakshi Jain', phone: '9000012186', course: 'Graphic Design', courseShort: 'Graphic Design', stage: 'Contacted',
      created_at: '2026-09-24 16:05', deleted_at: '2026-12-09 10:35', deleted_by: u('Rajesh Malik'), was_with: u('Simran Kaur'),
      restore: mergedInto ? { kind: 'kept', into: mergedInto.id, calls: 2 } : null },
    { id: 2181, name: 'Ajay Kumar', phone: '9000012181', course: 'Digital Marketing – Weekend', courseShort: 'DM – Weekend', stage: 'Follow-up',
      created_at: '2026-09-19 11:15', deleted_at: '2026-12-02 15:50', deleted_by: u('Neha Kapoor'), was_with: u('Sunil Dhiman'),
      restore: { kind: 'partial' } }
  ];
  rows.forEach(function (r) { r.code = D.fmt.code(r.id); r.initials = D.fmt.initials(r.name); r.deleted = true; });
  D.trash = rows;
})();
