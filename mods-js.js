/* ============================================================
   Jumpscare בדף המודים: עוצמה ומי קנה לאחרונה.
   GalGM (בעלים) גם בודק ב-OBS, יוצר את הפריט בחנות של קיק, קובע מחיר ומשהה מכירה.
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
  var ERR = { kick: 'קיק לא ענה או סירב. נסו שוב עוד רגע.', 'store-not-connected': 'קודם מחברים את החנות של קיק (בכרטיס של השירים).', 'bad-cost': 'מחיר לא תקין.', 'slow-down': 'לאט יותר, נסו שוב עוד רגע.' };
  var st = null, volT = 0, busy = false;

  function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'עכשיו' : m < 60 ? 'לפני ' + m + ' דק׳' : 'לפני ' + Math.round(m / 60) + ' שע׳'; }
  function label(id) { var x = (st.sounds || []).filter(function (s) { return s.id === id; })[0]; return x ? x.label : id; }

  function render() {
    var h = '';
    if (st.owner) {
      var rw = st.reward;
      if (!st.connected) h += '<p class="muted small">קודם מחברים את החנות של קיק בכרטיס של השירים.</p>';
      else if (!rw || rw.missing) h += '<div class="store-row"><label class="muted">מחיר בנקודות</label><input class="input" id="jsCost" type="number" min="1" step="1" value="2000"><button class="btn" type="button" id="jsCreate">יצירת "Jumpscare" בחנות</button></div>' +
        (rw && rw.missing ? '<p class="muted small">הפריט נמחק בקיק. אפשר ליצור אותו מחדש.</p>' : '');
      else if (rw.error) h += '<p class="small"><span class="tag is-no">שגיאה מקיק</span> <span class="muted">' + esc(rw.error) + '</span></p>';
      else h += '<div class="store-row"><label class="muted">מחיר</label><input class="input" id="jsCost" type="number" min="1" step="1" value="' + (+rw.cost || 1) + '"><button class="btn is-ghost is-sm" type="button" id="jsSaveCost">שמירה</button>' +
        '<button class="btn is-sm ' + (rw.paused ? 'is-good' : 'is-ghost') + '" type="button" id="jsPause">' + (rw.paused ? 'להמשיך מכירה' : 'להשהות מכירה') + '</button>' +
        (rw.paused ? '<span class="tag is-no">מושהה</span>' : '<span class="tag is-good">נמכר עכשיו</span>') + '</div>';
    }
    h += '<div class="switches" style="margin-top:12px"><label class="vol">עוצמה <input type="range" id="jsVol" min="0" max="100" step="1" value="' + st.vol + '"><output id="jsVolOut">' + st.vol + '</output></label></div>';
    if (st.owner) h += '<p class="muted small" style="margin:14px 0 6px">בדיקה בסטרים (בלי קנייה, רק לך):</p><div class="switches">' +
      '<button class="btn is-ghost is-sm" type="button" data-test="random">אקראי</button>' +
      st.sounds.map(function (s) { return '<button class="btn is-ghost is-sm" type="button" data-test="' + esc(s.id) + '">' + esc(s.label) + '</button>'; }).join('') + '</div>';
    h += '<p class="muted small" style="margin:14px 0 6px">קנו לאחרונה:</p>' + (st.recent.length ? '<ul class="js-list">' + st.recent.map(function (r) {
      return '<li><b>' + esc(r.name) + '</b> <span class="muted">' + esc(label(r.sound)) + ' · ' + ago(r.at) + '</span></li>';
    }).join('') + '</ul>' : '<p class="empty">עוד אף אחד לא קנה.</p>');
    $('#jsBody').innerHTML = h;
  }
  function load() {
    if (busy || !GMAuth.session() || $('#panel').hidden || document.activeElement && document.activeElement.id === 'jsCost') return;
    busy = true;
    call('/staff/js/state').then(function (j) { busy = false; if (j && j.ok) { st = j; render(); } }).catch(function () { busy = false; });
  }
  function act(path, body, okText) {
    call(path, body).then(function (j) { toast(j.ok ? okText : (ERR[j.error] || 'לא הצליח')); load(); });
  }
  $('#jsBody').addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.id === 'jsCreate') { t.disabled = true; act('/owner/js/create', { cost: +$('#jsCost').value }, 'Jumpscare נוצר בחנות של קיק'); }
    else if (t.id === 'jsSaveCost') act('/owner/js/update', { cost: +$('#jsCost').value }, 'המחיר עודכן בקיק');
    else if (t.id === 'jsPause') act('/owner/js/update', { paused: !st.reward.paused }, 'עודכן בקיק');
    else if (t.dataset.test) act('/staff/js/test', { sound: t.dataset.test }, 'מתנגן בסטרים');
  });
  $('#jsBody').addEventListener('input', function (e) {
    if (e.target.id !== 'jsVol') return;
    var v = +e.target.value; $('#jsVolOut').textContent = v; st.vol = v;
    clearTimeout(volT); volT = setTimeout(function () { call('/staff/js/vol', { vol: v }); }, 300);
  });
  $('#jsCard').addEventListener('toggle', load);
  setInterval(function () { if ($('#jsCard').open && !(document.activeElement && document.activeElement.id === 'jsVol')) load(); }, 10000);
  setTimeout(load, 1500);
})();
