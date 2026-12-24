/* ============================================================
   GalGM · overlay-vs.js – מסך "מול" של ה-1v1 בשכבה של OBS, מהרגע ש-GalGM מאשר ועד שהגלגל מסתובב.
   שני חצאים נסגרים אחד על השני באלכסון, והשמות גדולים. כשהגלגל מוכן הם נפתחים כמו דלתות והגלגל מאחור.
   כל התנועה ב-overlay.css (.vs). כאן רק מחליפים מצב.
   GMVs.show(שם, מוכן?)  ·  GMVs.open()  ·  GMVs.hide()
   ============================================================ */
(function () {
  'use strict';
  var on = false, opening = false, ready = false, hitT = 0, endT = 0, kickT = 0;
  function $(id) { return document.getElementById(id); }
  function fitName(el, max) { el.style.fontSize = max + 'px'; var w = el.clientWidth - 180, t = el.scrollWidth - 180; if (t > w + 1) el.style.fontSize = Math.max(40, Math.floor(max * w / t * 0.98)) + 'px'; }      // 180 = השוליים של ההילה
  function status(name, r) {
    var e = $('vsSt'), q = $('duelWait'), b = document.createElement('bdi'); b.textContent = name; q.classList.toggle('is-ready', r); e.textContent = ''; if (r) e.append(b, ' מוכן · הגלגל עוד רגע'); else e.append('מחכים ש-', b, ' יהיה מוכן');
    if (r && !ready && q.classList.contains('is-hit')) { q.classList.add('is-kick'); clearTimeout(kickT); kickT = setTimeout(function () { q.classList.remove('is-kick'); }, 520); } ready = r;
  }
  function show(name, r) {
    var el = $('duelWait'), g = $('duelWaitName'), fresh = !on || opening; name = String(name || ''); if (g.textContent !== name) { g.textContent = name; if (!fresh) fitName(g, 150); } status(name, !!r); if (!fresh) return;
    clearTimeout(endT); clearTimeout(hitT); on = true; opening = false; el.classList.remove('is-in', 'is-hit', 'is-open', 'is-kick'); el.classList.add('on'); fitName(g, 150); fitName($('vsHostName'), 150); void el.offsetWidth;
    el.classList.add('is-in'); hitT = setTimeout(function () { el.classList.add('is-hit'); }, 490);
  }
  function open(done) {
    if (!on || opening) return; opening = true; clearTimeout(hitT); var el = $('duelWait'); el.classList.add('is-hit', 'is-open'); el.classList.remove('is-in', 'is-kick'); clearTimeout(endT); endT = setTimeout(function () { hide(); if (done) done(); }, 820);
  }
  function hide() { on = opening = ready = false; clearTimeout(hitT); clearTimeout(endT); clearTimeout(kickT); $('duelWait').classList.remove('on', 'is-in', 'is-hit', 'is-open', 'is-ready', 'is-kick'); }
  window.GMVs = { show: show, open: open, hide: hide, isOn: function () { return on; } };
})();
