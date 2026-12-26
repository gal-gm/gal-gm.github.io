/* ============================================================
   מונה הכניסות לאתר, רק ל-GalGM עצמו (השרת לא נותן לאף מוד או סופר מוד לראות).
   היום, השבוע (מיום ראשון), החודש וכל הזמנים, וגם כמה נכנסו ל-GALGAIM, ל-1V1 ול-LIVE ZONE.
   "מי נכנס": השמות של מי שמחובר עם קיק או שיש לו שם ב-GALGAIM, היום ואתמול. הספירה עצמה: visit.js והשרת.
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
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hour(t) { return new Date(t).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }); }
  var day = 'today', last = null;                     // איזה יום מוצג ברשימת השמות
  function person(u) {
    var src = u.pic && GMAuth.pic(u.pic), first = Array.from(String(u.name))[0] || '?';
    return '<li><span class="vis-pic">' + (src ? '<img src="' + esc(src) + '" alt="" width="36" height="36" loading="lazy" referrerpolicy="no-referrer">' : esc(first.toUpperCase())) + '</span>' +
      '<span class="vis-who"><b><bdi>' + esc(u.name) + '</bdi></b><small>' + (u.kick ? 'קיק' : 'שם מ-<bdi>GALGAIM</bdi>') + (u.n > 1 ? ' · ' + num(u.n) + ' כניסות' : '') + '</small></span>' +
      '<span class="vis-in">' + (u.in || []).map(function (p) { return NAME[p] ? '<span class="tag"><bdi>' + NAME[p] + '</bdi></span>' : ''; }).join('') + '</span>' +
      '<time>' + hour(u.at) + '</time></li>';
  }
  function people(j) {
    var list = (j.who || {})[day] || [], all = ((j.pages.all || {})[day] || [])[0] || 0, named = list.reduce(function (a, u) { return a + u.n; }, 0), left = Math.max(0, all - named);
    return '<div class="vis-head"><h3>מי נכנס</h3><div class="vis-days">' + [['today', 'היום'], ['yest', 'אתמול']].map(function (d) {
      return '<button type="button" data-visday="' + d[0] + '" aria-pressed="' + (d[0] === day) + '">' + d[1] + '</button>'; }).join('') + '</div></div>' +
      (list.length ? '<ul class="vis-people">' + list.map(person).join('') + '</ul>' : '<p class="muted" style="margin:0">' + (day === 'today' ? 'עוד אין שמות היום.' : 'אין שמות מאתמול.') + '</p>') +
      (left ? '<p class="vis-left">' + (list.length ? 'ועוד ' : '') + (left === 1 ? 'כניסה אחת' : num(left) + ' כניסות') + ' בלי שם</p>' : '');
  }
  function render(j) {
    last = j;
    var all = j.pages.all || {}, h = '<div class="vis-tiles">' + COLS.map(function (c) {
      return '<div class="vis-tile"><span>' + c[1] + '</span><b>' + num((all[c[0]] || [])[0]) + '</b>' +
        '<small>' + (c[0] === 'today' ? 'אתמול ' + num((all.yest || [])[0]) : c[0] === 'week' ? 'מיום ראשון' : c[0] === 'month' ? 'מה-1 בחודש' : j.since ? 'מ-' + date(j.since) : 'מתחיל עכשיו') + '</small></div>';
    }).join('') + '</div>';
    h += people(j);
    h += '<table class="vis-table"><thead><tr><th scope="col">לפי קטגוריה</th>' + COLS.map(function (c) { return '<th scope="col">' + (c[0] === 'all' ? 'הכול' : c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      Object.keys(NAME).map(function (p) {
        return '<tr><th scope="row"><bdi>' + NAME[p] + '</bdi></th>' + COLS.map(function (c) { return '<td>' + num(((j.pages[p] || {})[c[0]] || [])[0]) + '</td>'; }).join('') + '</tr>';
      }).join('') +
      '<tr class="vis-sum"><th scope="row">כל הדפים שנפתחו</th>' + COLS.map(function (c) { return '<td>' + num((all[c[0]] || [])[1]) + '</td>'; }).join('') + '</tr></tbody></table>' +
      '<p class="muted small" style="margin:12px 0 0">כניסה = מישהו שפתח את האתר. רענון ומעבר בין דפים לא נספרים שוב, ואתה לא נספר. מי שנכנס לכמה מקומות נספר בכל אחד מהם. שם מופיע רק למי שהתחבר עם קיק או בחר שם ב-GALGAIM, ונמחק אחרי יומיים. רק אתה רואה את זה.</p>';
    if (box._h !== h) {
      var ul = box.querySelector('.vis-people'), top = ul ? ul.scrollTop : 0, f = document.activeElement && box.contains(document.activeElement) && document.activeElement.getAttribute('data-visday');
      box._h = h; box.innerHTML = h;
      if (top && (ul = box.querySelector('.vis-people'))) ul.scrollTop = top;
      if (f) box.querySelector('[data-visday="' + f + '"]').focus();
    }
    card.hidden = false;
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-visday]'); if (!b || !last || b.getAttribute('data-visday') === day) return;
    day = b.getAttribute('data-visday'); render(last); var ul = box.querySelector('.vis-people'); if (ul) ul.scrollTop = 0;
  });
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
  document.addEventListener('gm:logout', function () { off = false; at = 0; card.hidden = true; box.innerHTML = ''; box._h = ''; last = null; day = 'today'; });
})();
