/* ============================================================
   גלגל מזל בדף המודים: מכניסים אפשרויות, או פותחים הודעה על המסך שבה הצופים כותבים מילה בצ'אט ונכנסים בשם שלהם.
   "סיבוב" = השרת מגריל, והגלגל מסתובב גם כאן וגם בסטרים (overlay.html) ונוחת על אותו זוכה.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { var el = $('#toast'); if (!el) return; el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2400); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var ERR = { few: 'צריך לפחות 2 אפשרויות בגלגל.', spinning: 'הגלגל כבר מסתובב.', 'wheel-full': 'הגלגל מלא (עד 300).', empty: 'לא כתבתם כלום.', 'not-found': 'אין זוכה להוציא.', 'slow-down': 'לאט יותר, נסו שוב עוד רגע.' };
  var I = {
    spin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 0 1 7.75 6H22l-3.5 4-3.5-4h2.67A6 6 0 1 0 18 14.5l1.73 1A8 8 0 1 1 12 4z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4z"/></svg>',
  };
  var st = null, view = null, built = false, busy = false, lastSpin = null, first = true, mode = '', sure = {}, offset = 0;

  function build() {
    $('#whBody').innerHTML =
      '<div class="wh-grid">' +
        '<div class="wh-stage"><canvas class="wh-cv" id="whCv" width="760" height="760"></canvas><div class="wh-cur" id="whCur"></div></div>' +
        '<div class="wh-side">' +
          '<div class="wh-top"><button class="btn is-big wh-spin" type="button" id="whSpin">' + I.spin + 'סיבוב</button>' +
            '<label class="switch"><input type="checkbox" id="whShow">מוצג על המסך</label></div>' +
          '<div class="wh-after" id="whAfter" hidden></div>' +
          '<label class="field" style="margin:14px 0 0"><span>כותרת מעל הגלגל (לא חובה)</span><input class="input" id="whTitle" maxlength="60" placeholder="למשל: מי משחק איתי עכשיו?"></label>' +
          '<div class="wh-box" id="whJoin"></div>' +
          '<div class="wh-box"><h3 class="sub-h" style="margin-top:0">אפשרויות</h3>' +
            '<textarea class="input wh-ta" id="whAdd" rows="3" maxlength="2500" placeholder="כל שורה = אפשרות אחת"></textarea>' +
            '<div class="row" style="margin-top:8px"><button class="btn" type="button" id="whAddBtn">הוספה לגלגל</button></div>' +
            '<div class="wh-listhead"><b>בגלגל עכשיו <span class="count" id="whCount">0</span></b><span class="row small" id="whClears"></span></div>' +
            '<div class="wh-chips" id="whList"></div></div>' +
        '</div>' +
      '</div>';
    view = window.GMWheel.create($('#whCv'));
    view.onTick(function (t) { if (view.spinning()) $('#whCur').innerHTML = '<span class="wh-pill">' + esc(t) + '</span>'; });
    view.onDone(function (t) { $('#whCur').innerHTML = '<span class="wh-pill is-win"><small>הזוכה</small>' + esc(t) + '</span>'; });
    built = true;
  }

  function two(key, label, sureLabel, cls) {
    var on = sure[key] && Date.now() - sure[key] < 5000;
    return '<button class="btn is-sm ' + (on ? 'is-bad' : 'is-ghost') + ' ' + (cls || '') + '" type="button" data-two="' + key + '">' + (on ? sureLabel : label) + '</button>';
  }

  function render() {
    if (!st) return;
    if (!built) build();
    var items = st.items || [], chatN = items.filter(function (i) { return i.kind === 'chat'; }).length;
    $('#whShow').checked = st.show;
    if (document.activeElement !== $('#whTitle')) $('#whTitle').value = st.title || '';
    // ההצטרפות מהצ'אט
    var jh = st.word
      ? '<div class="wh-live"><span class="tag is-good">על המסך</span> הצופים כותבים בצ\'אט: <b class="wh-word">' + esc(st.word) + '</b></div>' +
        '<p class="muted small" style="margin:6px 0 10px">' + chatN + ' נכנסו מהצ\'אט. "סיבוב" סוגר את ההודעה לבד.</p>' +
        '<button class="btn is-ghost is-sm" type="button" id="whJoinOff">סגירת ההודעה</button>'
      : '<h3 class="sub-h" style="margin-top:0">הצטרפות מהצ\'אט</h3><p class="muted small" style="margin-top:0">מופיעה הודעה על המסך, ומי שכותב בצ\'אט בדיוק את המילה נכנס לגלגל בשם שלו בקיק (פעם אחת לכל אחד).</p>' +
        '<div class="row"><input class="input" id="whWord" maxlength="40" placeholder="מילה, אות או משפט. למשל: !גלגל" autocomplete="off">' +
        '<button class="btn" type="button" id="whJoinOn">' + I.chat + 'פתיחת ההודעה על המסך</button></div>';
    var jEl = $('#whJoin');
    var keepWord = $('#whWord') ? $('#whWord').value : '';
    var focus = document.activeElement && document.activeElement.id === 'whWord';
    if (jEl.__h !== jh) { jEl.__h = jh; jEl.innerHTML = jh; if ($('#whWord')) { $('#whWord').value = keepWord; if (focus) $('#whWord').focus(); } }
    // הרשימה
    $('#whCount').textContent = items.length;
    var lh = items.length ? items.map(function (i) {
      return '<span class="wh-chip' + (i.kind === 'chat' ? ' is-chat' : '') + '">' + (i.kind === 'chat' ? I.chat : '') + '<span>' + esc(i.t) + '</span>' +
        '<button type="button" data-rm="' + i.id + '" aria-label="הוצאה">' + I.x + '</button></span>';
    }).join('') : '<p class="empty">הגלגל ריק. מוסיפים אפשרויות או פותחים הצטרפות מהצ\'אט.</p>';
    var list = $('#whList'); if (list.__h !== lh) { list.__h = lh; list.innerHTML = lh; }
    var ch = (chatN ? two('clear-chat', 'ניקוי השמות מהצ\'אט', 'בטוח?') : '') + (items.length ? two('clear-all', 'ניקוי הכל', 'בטוח? הכל יימחק') : '');
    var ce = $('#whClears'); if (ce.__h !== ch) { ce.__h = ch; ce.innerHTML = ch; }
    // אחרי סיבוב
    var sp = st.spin, now = st.now;
    var after = sp && sp.items && now - sp.at > st.spin_ms && now - sp.at < st.spin_ms + 10 * 60000;
    var stillIn = after && items.some(function (i) { return i.id === sp.item; });
    $('#whAfter').hidden = !stillIn;
    if (stillIn) {
      var ah = 'זכה: <b>' + esc(sp.items[sp.win]) + '</b> ' + two('drop', 'להוציא אותו מהגלגל', 'בטוח?');
      if ($('#whAfter').__h !== ah) { $('#whAfter').__h = ah; $('#whAfter').innerHTML = ah; }
    }
    $('#whSpin').disabled = items.length < 2 || view.spinning();
    // הגלגל עצמו
    if (first) { first = false; if (sp && sp.id && !(sp.items && now - sp.at < st.spin_ms)) lastSpin = sp.id; }
    if (sp && sp.id !== lastSpin && sp.items && now - sp.at < st.spin_ms + st.after_ms) {
      lastSpin = sp.id; view.spin(sp, offset, st.spin_ms); mode = 'spin'; $('#whCur').innerHTML = '';
    } else if (mode === 'spin' && !(sp && now - sp.at < st.spin_ms + st.after_ms)) { view.release(); mode = ''; $('#whCur').innerHTML = ''; }
    if (mode !== 'spin') view.set(items.map(function (i) { return i.t; })).idle(st.show || !!st.word);
  }

  function got(j) {
    if (!j) return;
    if (!j.ok) { toast(ERR[j.error] || 'לא הצליח'); return; }
    offset = j.now - Date.now(); st = j; render();
  }
  function load() {
    if (busy || !GMAuth.session() || $('#panel').hidden || !$('#whCard').open) return;
    busy = true;
    call('/staff/wheel/state').then(function (j) { busy = false; got(j); }).catch(function () { busy = false; });
  }
  function act(path, body, okText) {
    return call(path, body).then(function (j) { if (j && j.ok && okText) toast(okText); got(j); return j; }).catch(function () { toast('אין חיבור לשרת.'); });
  }

  $('#whBody').addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.id === 'whSpin') { t.disabled = true; act('/staff/wheel/spin', {}, 'מסתובב!'); }
    else if (t.id === 'whAddBtn') {
      var v = $('#whAdd').value;
      act('/staff/wheel/add', { text: v }).then(function (j) { if (j && j.ok) { $('#whAdd').value = ''; toast('נוסף לגלגל'); } });
    } else if (t.id === 'whJoinOn') act('/staff/wheel/join', { word: ($('#whWord') || {}).value || '' }, 'ההודעה על המסך');
    else if (t.id === 'whJoinOff') act('/staff/wheel/join', { off: true }, 'ההודעה נסגרה');
    else if (t.dataset.rm) act('/staff/wheel/remove', { id: +t.dataset.rm });
    else if (t.dataset.two) {
      var k = t.dataset.two;
      if (!(sure[k] && Date.now() - sure[k] < 5000)) { sure[k] = Date.now(); $('#whClears').__h = $('#whAfter').__h = null; render(); setTimeout(function () { $('#whClears').__h = $('#whAfter').__h = null; render(); }, 5100); return; }
      sure[k] = 0;
      if (k === 'clear-chat') act('/staff/wheel/clear', { kind: 'chat' }, 'השמות מהצ\'אט נמחקו');
      else if (k === 'clear-all') act('/staff/wheel/clear', {}, 'הגלגל נוקה');
      else if (k === 'drop') act('/staff/wheel/drop-winner', {}, 'הזוכה יצא מהגלגל');
    }
  });
  $('#whBody').addEventListener('change', function (e) {
    if (e.target.id === 'whShow') act('/staff/wheel/show', { on: e.target.checked }, e.target.checked ? 'הגלגל מוצג על המסך' : 'הגלגל הוסתר');
    else if (e.target.id === 'whTitle') act('/staff/wheel/title', { title: e.target.value }, 'הכותרת נשמרה');
  });
  $('#whBody').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'whWord') { e.preventDefault(); $('#whJoinOn').click(); }
    else if (e.target.id === 'whTitle') { e.preventDefault(); e.target.blur(); }
  });
  $('#whCard').addEventListener('toggle', load);
  setInterval(load, 2500);
  setTimeout(load, 1200);
})();
