/* ============================================================
   בחירת קול ל-TTS (voice.html). רק מי ש-GalGM נתן לו גישה רואה את הקולות.
   כל קול: שם, כפתור "לשמוע דוגמה" וכפתור בחירה. הבחירה נשמרת על חשבון הקיק בשרת.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/tts';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) });
  }
  var WAVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M7 6v12M11 3v18M15 7v10M19 10v4"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>';
  var state = null, audio = null, playing = '';

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) { $('#how').hidden = true; $('#voices').innerHTML = ''; note('מתחברים עם קיק כדי לראות את הקולות.'); return; }
    var pic = /^https:\/\//.test(u.pic || '') ? ' style="background-image:url(\'' + esc(u.pic) + '\')"' : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">TTS</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
    $('#howName').textContent = u.name;
  }
  function note(t) { var n = $('#note'); n.hidden = !t; n.textContent = t || ''; }

  function render() {
    var s = state;
    if (!s) return;
    if (!s.access) { $('#how').hidden = true; $('#voices').innerHTML = ''; note('אין לחשבון הזה גישה ל-TTS. את הגישה נותן GalGM.'); return; }
    $('#how').hidden = false; $('#howMax').textContent = s.max; $('#howGap').textContent = s.gap;
    note(!s.voices.length ? 'עוד אין קולות. GalGM מוסיף אותם בקרוב.' : s.on ? '' : 'ה-TTS כבוי כרגע בסטרים. אפשר לבחור קול כבר עכשיו.');
    $('#voices').innerHTML = s.voices.map(function (v, i) {
      var on = v.id === s.voice;
      return '<div class="vcard' + (on ? ' is-on' : '') + '" style="--d:' + (i * 70) + '">' +
        '<div class="vc-top"><span class="vc-idx">' + String(i + 1).padStart(2, '0') + '</span>' + (on ? '<span class="vc-mine">YOUR VOICE</span>' : v.mine ? '<span class="vc-mine">ONLY YOU</span>' : '') + '</div>' +
        '<div class="vc-wave">' + WAVE + '</div>' +
        '<div class="vc-name">' + esc(v.label) + '</div>' +
        '<div class="vc-btns">' + (v.local && !v.stock ? '' : '<button class="vc-play" type="button" data-play="' + esc(v.id) + '" aria-label="לשמוע דוגמה של ' + esc(v.label) + '">' + (playing === v.id ? STOP : PLAY) + '</button>') +
        (on ? '<span class="vc-sel is-on">נבחר</span>' : '<button class="vc-sel" type="button" data-pick="' + esc(v.id) + '">לבחור</button>') + '</div></div>';
    }).join('');
  }
  function load() {
    if (!GMAuth.session()) { state = null; return; }
    call('/me').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.error === 'login') { GMAuth.logout(); paintUser(null); return; }
      if (j && j.ok) { state = j; render(); }
    }).catch(function () { note('אין חיבור לשרת. נסו שוב עוד רגע.'); });
  }

  function stop() { if (audio) { audio.pause(); audio = null; } playing = ''; render(); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button');
    if (!t) return;
    if (t.id === 'loginBtn') { t.disabled = true; t.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); }
    if (t.id === 'logoutBtn') { stop(); GMAuth.logout(); state = null; paintUser(null); }
    var pick = t.getAttribute('data-pick');
    if (pick) { t.disabled = true; call('/voice', { voice: pick }).then(function (r) { return r.json(); }).then(function (j) { if (j.ok) { state.voice = pick; render(); } else note('הבחירה לא נשמרה. נסו שוב.'); }); }
    var play = t.getAttribute('data-play');
    if (play) {
      if (playing === play) { stop(); return; }
      stop(); playing = play; render();
      // קול מובנה: דוגמה שמורה באתר. אחרת: השרת מייצר דוגמה.
      var file = play.indexOf('local:stock-') === 0 ? 'tts-voices/' + play.slice(6) + '.mp3' : null;
      (file ? fetch(file) : call('/preview', { voice: play })).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
        if (playing !== play) return;
        audio = new Audio(URL.createObjectURL(b));
        audio.onended = function () { if (playing === play) stop(); };
        audio.play().catch(function (e) { stop(); note('הדפדפן לא נתן להשמיע (' + (e && e.name || 'שגיאה') + '). נסו ללחוץ שוב.'); });
      }).catch(function (e) { if (playing === play) { stop(); note(String(e && e.message) === '409' ? 'לקול הזה אין דוגמה באתר. הוא נוצר על המחשב של GalGM, ושומעים אותו בסטרים.' : 'לא הצלחנו להשמיע דוגמה כרגע.'); } });
    }
  });

  if (GMAuth.resultText()) $('#loginMsg').textContent = GMAuth.resultText();
  paintUser(GMAuth.session() ? GMAuth.cached() : null);
  GMAuth.me().then(function (u) { paintUser(u); if (u) load(); });
})();
