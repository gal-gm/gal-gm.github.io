/* ============================================================
   1v1 בדף המודים: מה קורה עכשיו (קרבות שמחכים/משחקים), אילו משחקים בגלגל.
   GalGM (בעלים) גם יוצר את הפריט בחנות של קיק (נוצר כבוי), קובע מחיר, מדליק/מכבה ומשהה.
   את הקרבות עצמם (אישור, גלגל, משחק) GalGM מנהל בדף duel.html או בחלונית במחשב.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { var el = $('#toast'); if (!el) return; el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2200); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var ERR = { kick: 'קיק לא ענה או סירב. נסו שוב עוד רגע.', 'store-not-connected': 'קודם מחברים את החנות של קיק (בכרטיס של השירים).', 'bad-cost': 'מחיר לא תקין.', 'owner-only': 'רק GalGM.' };
  var STATE = { review: 'מחכה לאישור של מוד', pending: 'קפץ ל-GalGM, מחכה לתשובה', accepted: 'אושר, מחכים לצופה', ready: 'מוכן לגלגל', spun: 'בגלגל', playing: 'משחקים' };
  var st = null, busy = false;

  function render() {
    var h = '';
    if (st.owner) {
      var rw = st.reward;
      if (!st.connected) h += '<p class="muted small">קודם מחברים את החנות של קיק בכרטיס של השירים.</p>';
      else if (!rw || rw.missing) h += '<div class="store-row"><label class="muted">מחיר בנקודות</label><input class="input" id="duCost" type="number" min="1" step="1" value="5000"><button class="btn" type="button" id="duCreate">יצירת "1v1" בחנות (כבוי)</button></div>' +
        '<p class="muted small">הפריט נוצר כבוי. מדליקים אותו כאן כשרוצים להתחיל.</p>';
      else if (rw.error) h += '<p class="small"><span class="tag is-no">שגיאה מקיק</span> <span class="muted">' + esc(rw.error) + '</span></p>';
      else h += '<div class="store-row"><label class="muted">מחיר</label><input class="input" id="duCost" type="number" min="1" step="1" value="' + (+rw.cost || 1) + '"><button class="btn is-ghost is-sm" type="button" id="duSaveCost">שמירה</button>' +
        '<button class="btn is-sm ' + (rw.enabled ? 'is-ghost' : 'is-good') + '" type="button" id="duOn">' + (rw.enabled ? 'לכבות' : 'להדליק בחנות') + '</button>' +
        (rw.enabled ? '<button class="btn is-sm is-ghost" type="button" id="duPause">' + (rw.paused ? 'להמשיך מכירה' : 'להשהות') + '</button>' : '') +
        (!rw.enabled ? '<span class="tag is-no">כבוי</span>' : rw.paused ? '<span class="tag is-no">מושהה</span>' : '<span class="tag is-good">נמכר עכשיו</span>') + '</div>';
    }
    // מצב "מודים מאשרים קודם": GalGM מדליק. מוד שואל את GalGM, ורק אחרי אישור הקרב קופץ לו על המסך
    h += '<div class="store-row" style="margin-top:12px"><label class="sw"><input type="checkbox" id="duModok"' + (st.modok ? ' checked' : '') + (st.owner ? '' : ' disabled') + '> מודים מאשרים קודם</label>' +
      '<span class="tag ' + (st.modok ? 'is-good' : '') + '">' + (st.modok ? 'דלוק' : 'כבוי') + '</span></div>' +
      '<p class="muted small">' + (st.modok ? 'קנייה חדשה מחכה כאן. שואלים את GalGM, ורק אחרי "לאשר" היא קופצת לו על המסך. "לבטל" מחזיר לצופה את הנקודות.' : 'קנייה חדשה קופצת ישר ל-GalGM.') + (st.owner ? '' : ' (רק GalGM מדליק ומכבה)') + '</p>';
    var rv = st.active.filter(function (m) { return m.state === 'review'; });
    if (rv.length) h += '<p class="small" style="margin:14px 0 6px"><b>מחכים לאישור שלכם:</b></p><ul class="js-list">' + rv.map(function (m) {
      return '<li><b>' + esc(m.name) + '</b> <span class="muted">רוצה 1v1 נגד GalGM</span> <button class="btn is-sm is-good" type="button" data-approve="' + m.id + '">לאשר</button> <button class="btn is-sm is-ghost" type="button" data-reject="' + m.id + '">לבטל</button></li>';
    }).join('') + '</ul>';
    h += '<p class="muted small" style="margin:14px 0 6px">משחקים בגלגל' + (st.owner ? '' : ' (רק GalGM משנה)') + ':</p><div class="switches">' + st.games.map(function (g) {
      if (!g.built) return '<span class="tag">' + esc(g.label) + ' · בקרוב</span>';
      return '<label class="sw"><input type="checkbox" data-game="' + esc(g.id) + '"' + (g.on ? ' checked' : '') + (st.owner ? '' : ' disabled') + '> ' + esc(g.label) + (g.phone ? '' : ' <span class="muted">(רק מחשב)</span>') + '</label>';
    }).join('') + '</div>';
    h += '<p class="muted small" style="margin:14px 0 6px">עכשיו:</p>' + (st.active.length ? '<ul class="js-list">' + st.active.map(function (m) {
      return '<li><b>' + esc(m.name) + '</b> <span class="muted">' + (STATE[m.state] || m.state) + (m.game ? ' · ' + esc(Duel.labels[m.game] || m.game) : '') + (m.device ? ' · ' + (m.device === 'phone' ? 'טלפון' : 'מחשב') : '') + '</span></li>';
    }).join('') + '</ul>' : '<p class="empty">אין קרבות כרגע.</p>');
    if (st.cool && st.cool.length) h += '<p class="muted small" style="margin:14px 0 6px">GalGM סירב להם, הם לא יכולים להזמין שוב עד:</p><ul class="js-list">' + st.cool.map(function (c) {
      return '<li><b>' + esc(c.name) + '</b> <span class="muted">' + new Date(c.until - st.now + Date.now()).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + '</span> <button class="btn is-sm is-ghost" type="button" data-uncool="' + (+c.kick_id) + '">לבטל המתנה</button></li>';
    }).join('') + '</ul>';
    h += '<p class="muted small" style="margin:14px 0 0">' + (st.owner ? 'מאשרים ומשחקים בדף <a href="duel.html">duel</a> או בחלונית GalGM-1v1 במחשב.' : 'GalGM מנהל את הקרבות בעצמו.') + ' <a href="arcade.html">לארקייד</a></p>';
    $('#duBody').innerHTML = h;
  }
  function load() {
    if (busy || !GMAuth.session() || $('#panel').hidden || document.activeElement && document.activeElement.id === 'duCost') return;
    busy = true;
    call('/staff/duel/state').then(function (j) { busy = false; if (j && j.ok) { st = j; render(); } }).catch(function () { busy = false; });
  }
  function act(path, body, okText) {
    call(path, body).then(function (j) { toast(j.ok ? okText : (ERR[j.error] || 'לא הצליח')); load(); });
  }
  $('#duBody').addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.dataset.approve) { t.disabled = true; act('/staff/duel/approve', { id: +t.dataset.approve }, 'אושר. קופץ עכשיו ל-GalGM'); }
    else if (t.dataset.reject) { t.disabled = true; act('/staff/duel/reject', { id: +t.dataset.reject }, 'בוטל. הנקודות חוזרות לצופה'); }
    else if (t.dataset.uncool) { t.disabled = true; act('/staff/duel/uncool', { kick_id: +t.dataset.uncool }, 'אפשר להזמין שוב'); }
    else if (t.id === 'duCreate') { t.disabled = true; act('/owner/duel/create', { cost: +$('#duCost').value }, '1v1 נוצר בחנות (כבוי)'); }
    else if (t.id === 'duSaveCost') act('/owner/duel/update', { cost: +$('#duCost').value }, 'המחיר עודכן בקיק');
    else if (t.id === 'duOn') act('/owner/duel/update', { enabled: !st.reward.enabled }, st.reward.enabled ? '1v1 כבוי בחנות' : '1v1 דולק בחנות');
    else if (t.id === 'duPause') act('/owner/duel/update', { paused: !st.reward.paused }, 'עודכן בקיק');
  });
  $('#duBody').addEventListener('change', function (e) {
    if (e.target.id === 'duModok') { act('/owner/duel/modok', { on: e.target.checked }, e.target.checked ? 'מעכשיו מודים מאשרים קודם' : 'מעכשיו קופץ ישר ל-GalGM'); return; }
    var g = e.target.dataset && e.target.dataset.game; if (!g) return;
    var games = {}; games[g] = e.target.checked;
    act('/owner/duel/games', { games: games }, e.target.checked ? 'נוסף לגלגל' : 'הוצא מהגלגל');
  });
  $('#duCard').addEventListener('toggle', load);
  setInterval(function () { if ($('#duCard').open) load(); }, 8000);
  setTimeout(load, 1700);
})();
