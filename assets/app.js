/* HSIM CRM new design (direction B), app-11dec: loader. Pages include app.css + app.js (in <head>) only.
   Loads, in this order, from this folder: core.js (HSIM base), parts.js (sheets, rows, states), data.js
   (window.HSIM_DATA, the ONE shared fake data module, owned by the data agent), shell.js (HSIM.mountShell).
   While the page is still parsing it uses document.write, so the four run in order before the page's own later
   scripts; if loaded late it appends ordered (async=false) script tags instead. See ../SYSTEM.md. */
(function () {
  'use strict';
  if (window.__hsimLoader) return; window.__hsimLoader = true;
  var me = document.currentScript || (function () { var s = document.getElementsByTagName('script'); return s[s.length - 1]; })();
  var base = (me && me.src) ? me.src.replace(/[^\/?#]*([?#].*)?$/, '') : '';
  var files = ['core.js', 'parts.js', 'data.js', 'shell.js'];
  if (document.readyState === 'loading') {
    for (var i = 0; i < files.length; i++) document.write('<script src="' + base + files[i] + '"><\/script>');
  } else {
    files.forEach(function (f) { var s = document.createElement('script'); s.src = base + f; s.async = false; document.head.appendChild(s); });
  }
})();
