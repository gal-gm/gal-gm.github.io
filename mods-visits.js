/* ============================================================
   מונה הכניסות לאתר, רק ל-GalGM עצמו (השרת לא נותן לאף מוד או סופר מוד לראות).
   היום, השבוע (מיום ראשון), החודש וכל הזמנים, וגם כמה נכנסו ל-GALGAIM, ל-1V1 ול-LIVE ZONE. הספירה עצמה: visit.js והשרת.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var card = document.getElementById('visitCard'), box = document.getElementById('visitBody'), panel = document.getElementById('panel');
  var NAME = { aim: 'GALGAIM', duel: '1V1', zone: 'LIVE ZONE' };
  var COLS = [['today', 'היום'], ['week', 'השבוע'], ['month', 'החודש'], ['all', 'כל הזמנים']];
  function num(n) { return (+n || 0).toLocaleString('en-US'); }
  function date(d) { return d.split('-').reverse().map(Number).join('.'); }
  function render(j) {
    var all = j.pages.all || {}, h = '<div class="vis-tiles">' + COLS.map(function (c) {
      return '<div class="vis-tile"><span>' + c[1] + '</span><b>' + num((all[c[0]] || [])[0]) + '</b>' +
        '<small>' + (c[0] === 'today' ? 'אתמול ' + num((all.yest || [])[0]) : c[0] === 'week' ? 'מיום ראשון' : c[0] === 'month' ? 'מה-1 בחודש' : j.since ? 'מ-' + date(j.since) : 'מתחיל עכשיו') + '</small></div>';
    }).join('') + '</div>';
    h += '<table class="vis-table"><thead><tr><th scope="col">לפי קטגוריה</th>' + COLS.map(function (c) { return '<th scope="col">' + (c[0] === 'all' ? 'הכול' : c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      Object.keys(NAME).map(function (p) {
        return '<tr><th scope="row"><bdi>' + NAME[p] + '</bdi></th>' + COLS.map(function (c) { return '<td>' + num(((j.pages[p] || {})[c[0]] || [])[0]) + '</td>'; }).join('') + '</tr>';
      }).join('') +
      '<tr class="vis-sum"><th scope="row">כל הדפים שנפתחו</th>' + COLS.map(function (c) { return '<td>' + num((all[c[0]] || [])[1]) + '</td>'; }).join('') + '</tr></tbody></table>' +
      '<p class="muted small" style="margin:12px 0 0">כניסה = מישהו שפתח את האתר. רענון ומעבר בין דפים לא נספרים שוב, ואתה לא נספר. מי שנכנס לכמה מקומות נספר בכל אחד מהם. רק אתה רואה את זה.</p>';
    if (box._h !== h) { box._h = h; box.innerHTML = h; }
    card.hidden = false;
  }
  var off = false, busy = false, at = 0;
  function load() {
    if (off || busy || !window.GMAuth || !GMAuth.session() || panel.hidden || document.hidden || Date.now() - at < 5000) return;
    busy = true;
    fetch(API + '/staff/visits', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ session: GMAuth.session() }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        busy = false; at = Date.now();
        if (j && j.ok) render(j); else if (j && j.error === 'owner-only') { off = true; card.hidden = true; }
      }).catch(function () { busy = false; });
  }
  setInterval(load, 30000); setTimeout(load, 900); setTimeout(load, 2500);
  document.addEventListener('visibilitychange', load);
  document.addEventListener('gm:logout', function () { off = false; at = 0; card.hidden = true; box.innerHTML = ''; box._h = ''; });
})();
