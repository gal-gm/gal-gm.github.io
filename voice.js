/* ============================================================
   בחירת קול ל-TTS (voice.html). רק מי ש-GalGM נתן לו גישה רואה את הקולות.
   כל קול: שם, כפתור "לשמוע דוגמה" וכפתור בחירה. הבחירה נשמרת על חשבון הקיק בשרת.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/tts';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) });
  }
  // ציור גלים לכל קול. נוצר מהשם של הקול, אז אותו קול נראה תמיד אותו דבר
  function print(id) {
    var h = 2166136261, i, v, out = '', N = 30; for (i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    function r() { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; } r(); r();
    var a = 1 + r() * 2.4, b = 3 + r() * 5, c = r() * 6.3, d = r() * 6.3;
    for (i = 0; i < N; i++) {
      v = 0.5 + 0.3 * Math.sin(i / N * a * 6.283 + c) + 0.24 * Math.sin(i / N * b * 6.283 + d); v = (0.14 + 0.92 * v * (0.5 + 0.5 * r())) * Math.pow(Math.sin((i + 0.8) / (N + 0.6) * Math.PI), 0.6);
      out += '<i style="--h:' + Math.max(9, Math.min(100, Math.round(v * 118))) + '%;--t:' + (i * 5 % 11) + '"></i>';
    }
    return '<div class="vp" aria-hidden="true">' + out + '</div>';
  }
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>';
  var state = null, audio = null, playing = '';

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) { $('#how').hidden = true; $('#voices').innerHTML = ''; note(''); return; }          // המשפט ליד הכפתור כבר אומר את זה
    var src = GMAuth.pic(u.pic), pic = src ? ' style="background-image:url(\'' + src + '\')"' : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">TTS</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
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
      return '<div class="vcard' + (on ? ' is-on' : '') + (playing === v.id ? ' is-playing' : '') + '" style="--d:' + (i * 70) + '">' +
        '<div class="vc-top"><span class="vc-idx">' + String(i + 1).padStart(2, '0') + '</span>' + (on ? '<span class="vc-mine">YOUR VOICE</span>' : v.mine ? '<span class="vc-mine">ONLY YOU</span>' : '') + '</div>' +
        print(String(v.id)) +
        '<div class="vc-name">' + esc(v.label) + '</div>' +
        '<div class="vc-btns">' + (v.local && !v.stock ? '' : '<button class="vc-play" type="button" data-play="' + esc(v.id) + '" aria-label="לשמוע דוגמה של ' + esc(v.label) + '">' + (playing === v.id ? STOP : PLAY) + '</button>') +
        (on ? '<span class="vc-sel is-on">נבחר</span>' : '<button class="vc-sel" type="button" data-pick="' + esc(v.id) + '">לבחור</button>') + '</div></div>';
    }).join('');
  }
  function load() {
    if (!GMAuth.session()) { state = null; return; }
    call('/me').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.error === 'login') { GMAuth.logout(); return; }
      if (j && j.ok) { state = j; render(); }
    }).catch(function () { note('אין חיבור לשרת. נסו שוב עוד רגע.'); });
  }

  function stop() { if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); audio = null; } playing = ''; render(); }
  document.addEventListener('gm:logout', function () { stop(); state = null; paintUser(null); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button');
    if (!t) return;
    if (t.id === 'loginBtn') { t.disabled = true; t.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); }
    if (t.id === 'logoutBtn') GMAuth.logout();
    var pick = t.getAttribute('data-pick');
    if (pick) {
      t.disabled = true;
      call('/voice', { voice: pick }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw 0; state.voice = pick; render(); })
        .catch(function () { t.disabled = false; note('הבחירה לא נשמרה. נסו שוב.'); });
    }
    var play = t.getAttribute('data-play');
    if (play) {
      if (playing === play) { stop(); return; }
      stop(); playing = play; render();
      // קול מובנה: דוגמה שמורה באתר. אחרת: השרת מייצר דוגמה.
      var file = play.indexOf('local:stock-') === 0 ? 'tts-voices/' + encodeURIComponent(play.slice(6)) + '.mp3' : null;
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
