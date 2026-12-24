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
  // ציור פשוט לכל סאונד. סאונד חדש בלי ציור מקבל גלים
  var DRAW = {
    scream: '<path d="M12 2.500c4.500 0 7 3.500 7 8.300 0 6-3 10.700-7 10.700s-7-4.700-7-10.700c0-4.800 2.500-8.300 7-8.300z"/><path d="M9.200 8.600v1.600M14.800 8.600v1.600"/><ellipse cx="12" cy="15.700" rx="2" ry="2.900"/>',
    fnaf: '<circle cx="6.300" cy="5.900" r="2.600"/><circle cx="17.700" cy="5.900" r="2.600"/><path d="M12 5.200c4.600 0 7.400 3.200 7.400 7.500S16.500 21 12 21s-7.400-4-7.400-8.300S7.400 5.200 12 5.200z"/><path d="M9.200 10.900v.9M14.800 10.900v.9M9.200 16.200c1 1.300 4.600 1.300 5.600 0"/><circle cx="12" cy="14" r=".7"/>',
    granny: '<path d="M2 12.500h4.300l2.600-7 4.200 13 3-9 1.700 3H22"/>',
    samsung: '<rect x="7.400" y="3" width="9.200" height="18" rx="2.200"/><path d="M10.900 17.900h2.200M4.200 8.500v7M19.800 8.500v7M1.700 10.300v3.400M22.300 10.300v3.400"/>',
    thomas: '<path d="M3 16.500V7h7v9.500M10 10.500h6.500a4 4 0 0 1 4 4v2H3M2 7h9M15 10.500V6h3v4.500"/><circle cx="7" cy="18.500" r="2.200"/><circle cx="16.500" cy="18.500" r="2.200"/>',
    undertale: '<path d="M12 20.500v-2h-2v-2H8v-2H6v-2H4v-6h2v-2h4v2h4v-2h4v2h2v6h-2v2h-2v2h-2v2h-2v2z"/>',
    truck: '<path d="M2 6h11.500v11H2zM13.500 9.700h4.300l4.200 4V17h-8.500"/><circle cx="6.700" cy="18" r="2.200"/><circle cx="17.300" cy="18" r="2.200"/>',
    random: '<rect x="3.500" y="3.500" width="17" height="17" rx="3.500"/><path d="M8.300 8.300h.01M15.700 8.300h.01M12 12h.01M8.300 15.700h.01M15.700 15.700h.01" stroke-width="2.800"/>'
  };
  function draw(id) { return DRAW[id] ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + DRAW[id] + '</svg>' : WAVE; }
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>';
  var state = null, audio = null, playing = '';

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) { $('#voices').innerHTML = ''; note(''); return; }          // המשפט ליד הכפתור כבר אומר את זה
    var src = GMAuth.pic(u.pic), pic = src ? ' style="background-image:url(\'' + src + '\')"' : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">JUMPSCARE</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }
  function note(t) { var n = $('#note'); n.hidden = !t; n.textContent = t || ''; }

  function card(i, id, label, icon, canPlay) {
    var on = state.pick === id;
    return '<div class="vcard' + (on ? ' is-on' : '') + (playing === id ? ' is-playing' : '') + '" style="--d:' + (i * 70) + '">' +
      '<div class="vc-top"><span class="vc-idx">' + String(i).padStart(2, '0') + '</span>' + (on ? '<span class="vc-mine">YOUR SOUND</span>' : '') + '</div>' +
      '<div class="vc-ghost" aria-hidden="true">' + icon + '</div><div class="vc-wave vc-ic">' + icon + '</div><div class="vc-name">' + esc(label) + '</div>' +
      '<div class="vc-btns">' + (canPlay ? '<button class="vc-play" type="button" data-play="' + esc(id) + '" aria-label="לשמוע את ' + esc(label) + '">' + (playing === id ? STOP : PLAY) + '</button>' : '') +
      (on ? '<span class="vc-sel is-on">נבחר</span>' : '<button class="vc-sel" type="button" data-pick="' + esc(id) + '">לבחור</button>') + '</div></div>';
  }
  function render() {
    if (!state) return;
    note(state.on ? 'אחרי שבחרתם, קונים "Jumpscare" בחנות של הערוץ בקיק. זהירות, זה חזק.' : 'ה-Jumpscare עוד לא פתוח בחנות. אפשר לבחור סאונד כבר עכשיו.');
    var h = card(0, 'random', 'אקראי', draw('random'), false);
    state.sounds.forEach(function (s, i) { h += card(i + 1, s.id, s.label, draw(s.id), true); });
    $('#voices').innerHTML = h;
  }
  function load() {
    if (!GMAuth.session()) { state = null; return; }
    call('/js/me').then(function (j) {
      if (j && j.error === 'login') { GMAuth.logout(); return; }
      if (j && j.ok) { state = j; render(); }
    }).catch(function () { note('אין חיבור לשרת. נסו שוב עוד רגע.'); });
  }

  function stop() { if (audio) { audio.pause(); audio = null; } playing = ''; render(); }
  document.addEventListener('gm:logout', function () { stop(); state = null; paintUser(null); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button');
    if (!t) return;
    if (t.id === 'loginBtn') { t.disabled = true; t.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); }
    if (t.id === 'logoutBtn') GMAuth.logout();
    var pick = t.getAttribute('data-pick');
    if (pick) {
      t.disabled = true;
      call('/js/pick', { sound: pick }).then(function (j) { if (!j.ok) throw 0; state.pick = j.pick; render(); })
        .catch(function () { t.disabled = false; note('הבחירה לא נשמרה. נסו שוב.'); });
    }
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
