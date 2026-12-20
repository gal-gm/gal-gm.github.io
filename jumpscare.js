/* ============================================================
   Jumpscare (jumpscare.html): הצופה בוחר סאונד לפני שהוא קונה Jumpscare בחנות של קיק.
   הבחירה נשמרת על חשבון הקיק בשרת. בלי בחירה = אקראי. הקבצים: sfx/jumpscare/<id>.mp3
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var WAVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M7 6v12M11 3v18M15 7v10M19 10v4"/></svg>';
  var DICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm8 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm8 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>';
  var state = null, audio = null, playing = '';

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) { $('#voices').innerHTML = ''; note('מתחברים עם קיק כדי לבחור סאונד.'); return; }
    var pic = /^https:\/\//.test(u.pic || '') ? ' style="background-image:url(\'' + esc(u.pic) + '\')"' : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">JUMPSCARE</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }
  function note(t) { var n = $('#note'); n.hidden = !t; n.textContent = t || ''; }

  function card(i, id, label, icon, canPlay) {
    var on = state.pick === id;
    return '<div class="vcard' + (on ? ' is-on' : '') + '" style="--d:' + (i * 70) + '">' +
      '<div class="vc-top"><span class="vc-idx">' + String(i).padStart(2, '0') + '</span>' + (on ? '<span class="vc-mine">YOUR SOUND</span>' : '') + '</div>' +
      '<div class="vc-wave">' + icon + '</div><div class="vc-name">' + esc(label) + '</div>' +
      '<div class="vc-btns">' + (canPlay ? '<button class="vc-play" type="button" data-play="' + esc(id) + '" aria-label="לשמוע את ' + esc(label) + '">' + (playing === id ? STOP : PLAY) + '</button>' : '') +
      (on ? '<span class="vc-sel is-on">נבחר</span>' : '<button class="vc-sel" type="button" data-pick="' + esc(id) + '">לבחור</button>') + '</div></div>';
  }
  function render() {
    if (!state) return;
    note(state.on ? 'אחרי שבחרתם, קונים "Jumpscare" בחנות של הערוץ בקיק. זהירות, זה חזק.' : 'ה-Jumpscare עוד לא פתוח בחנות. אפשר לבחור סאונד כבר עכשיו.');
    var h = card(0, 'random', 'אקראי', DICE, false);
    state.sounds.forEach(function (s, i) { h += card(i + 1, s.id, s.label, WAVE, true); });
    $('#voices').innerHTML = h;
  }
  function load() {
    if (!GMAuth.session()) { state = null; return; }
    call('/js/me').then(function (j) {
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
    if (pick) { t.disabled = true; call('/js/pick', { sound: pick }).then(function (j) { if (j.ok) { state.pick = j.pick; render(); } else { t.disabled = false; note('הבחירה לא נשמרה. נסו שוב.'); } }); }
    var play = t.getAttribute('data-play');
    if (play) {
      if (playing === play) { stop(); return; }
      stop(); playing = play; render();
      audio = new Audio('sfx/jumpscare/' + encodeURIComponent(play) + '.mp3?v=2'); audio.volume = 0.5;
      audio.onended = function () { if (playing === play) stop(); };
      audio.play().catch(function () { stop(); note('הדפדפן לא נתן להשמיע. נסו ללחוץ שוב.'); });
    }
  });

  if (GMAuth.resultText()) $('#loginMsg').textContent = GMAuth.resultText();
  paintUser(GMAuth.session() ? GMAuth.cached() : null);
  GMAuth.me().then(function (u) { paintUser(u); if (u) load(); });
})();
