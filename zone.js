/* ============================================================
   LIVE ZONE (zone.html): אזור הצופים. כרטיס חשבון קיק, ואריח לכל דבר שהצופים יכולים לעשות.
   כל אריח מראה מצב חי קטן מהשרת (מה מתנגן, השיא שלכם), והלחיצה מובילה לדף שלו.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var BASE = LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(path) { return fetch(BASE + path, { cache: 'no-store' }).then(function (r) { return r.json(); }); }
  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }

  // ───── החשבון ─────
  function paint(u) {
    $('#acctOut').hidden = !!u;
    var who = $('#who'); who.hidden = !u;
    if (!u) return;
    var pic = /^https:\/\//.test(u.pic || '') ? ' style="background-image:url(\'' + esc(u.pic) + '\')"' : '';
    var role = u.role === 'owner' ? 'OWNER' : u.role === 'mod' ? 'MOD' : 'VIEWER';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">' + role + '</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span>' +
      ((u.role === 'owner' || u.role === 'mod') ? '<a class="za-link" href="mods.html">דף המודים</a>' : '') +
      (u.dj || (u.role === 'owner' && !u.super) ? '<a class="za-link" href="dj.html">DJ PANEL</a>' : '') +   // רק BenM570 ו-GalGM
      '<button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }
  $('#loginBtn').addEventListener('click', function () { this.disabled = true; this.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); });
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'logoutBtn') { GMAuth.logout(); paint(null); }
  });
  if (GMAuth.resultText()) $('#loginMsg').textContent = GMAuth.resultText();
  paint(GMAuth.session() ? GMAuth.cached() : null);
  GMAuth.me().then(paint);

  // הצבע "נשפך" מהנקודה שבה העכבר נכנס לכרטיס, כמו בדף הבית
  Array.prototype.forEach.call(document.querySelectorAll('a.zt'), function (t) {
    t.addEventListener('pointerenter', function (e) {
      var r = t.getBoundingClientRect();
      t.style.setProperty('--fx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      t.style.setProperty('--fy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  });
  function state(el, on, text) { el.innerHTML = '<span class="zt-dot' + (on ? ' is-on' : '') + '"></span>' + text; }

  // ───── כרטיס: לבחור שיר ─────
  function songs() {
    get('/songs/status').then(function (s) {
      var el = $('#songLive'), st = $('#songState');
      if (!s || !s.ok) { el.textContent = ''; st.textContent = ''; return; }
      state(st, s.open, s.now ? 'NOW PLAYING' : s.open ? 'OPEN' : 'CLOSED');
      var parts = [];
      if (s.now) parts.push('<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span> <b>' + esc(s.now.title || 'שיר מיוטיוב') + '</b>');
      parts.push(s.open ? (s.queued ? s.queued + ' בתור' : 'התור ריק, זה הזמן') : 'הבקשות סגורות כרגע');
      el.innerHTML = parts.join(' · ');
    }).catch(function () {});
  }

  // ───── כרטיס: GALGAIM ─────
  function aim() {
    var name = '', best = {};
    try { name = (JSON.parse(localStorage.getItem('gmAimPlayer') || 'null') || {}).name || ''; } catch (e) {}
    ['fps', 'mouse', 'touch'].forEach(function (k) { best[k] = +localStorage.getItem('gmAimBest_' + k) || 0; });
    var mode = ['fps', 'mouse', 'touch'].reduce(function (a, k) { return best[k] > best[a] ? k : a; }, 'mouse');
    var el = $('#aimLive'), st = $('#aimState');
    if (!best[mode]) { el.textContent = 'עוד לא שיחקתם. כמה תעשו?'; return; }
    var label = { fps: 'FPS', mouse: 'עכבר', touch: 'מגע' }[mode];
    el.innerHTML = 'השיא שלכם ב-' + label + ': <b>' + fmt(best[mode]) + '</b>';
    get('/aim/top?input=' + mode).then(function (j) {
      var i = (j.top || []).findIndex(function (r) { return r.name === name && r.score === best[mode]; });
      if (i >= 0) state(st, true, 'RANK #' + (i + 1));
    }).catch(function () {});
  }

  // ───── כרטיס: TTS (רק מי שיש לו גישה רואה "הקול שלך") ─────
  function tts() {
    var el = $('#ttsLive'), st = $('#ttsState');
    if (!GMAuth.session()) { el.textContent = 'רק למי ש-GalGM נתן גישה.'; return; }
    fetch(BASE + '/tts/me', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ session: GMAuth.session() }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) return;
        if (!j.access) { el.textContent = 'רק למי ש-GalGM נתן גישה.'; return; }
        var v = (j.voices || []).find(function (x) { return x.id === j.voice; });
        state(st, j.on, j.on ? 'ON' : 'OFF');
        el.innerHTML = v ? 'הקול שלך: <b>' + esc(v.label) + '</b>' : 'עוד לא בחרתם קול';
      }).catch(function () {});
  }

  songs(); aim(); tts();
  setInterval(function () { if (!document.hidden) songs(); }, 20000);
})();
