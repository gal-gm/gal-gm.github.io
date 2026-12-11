/* ============================================================
   LIVE ZONE (zone.html): אזור הצופים. כרטיס חשבון קיק, ואריח לכל דבר שהצופים יכולים לעשות.
   כל אריח מראה מצב חי קטן מהשרת (מה מתנגן, השיא שלכם), והלחיצה מובילה לדף שלו.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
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
    var role = u.role === 'owner' ? 'מנהל' : u.role === 'mod' ? 'מוד' : 'צופה';
    who.innerHTML = '<span class="avatar"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span>' +
      '<span><span class="who-name">' + esc(u.name) + '</span><br><span class="who-sub">מחוברים עם קיק · ' + role + '</span></span>' +
      '<span class="who-btns">' + ((u.role === 'owner' || u.role === 'mod') ? '<a class="btn is-ghost is-sm" href="mods.html">דף המודים</a>' : '') +
      '<button class="btn is-ghost is-sm" type="button" id="logoutBtn">יציאה</button></span>';
  }
  $('#loginBtn').addEventListener('click', function () { this.disabled = true; this.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); });
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'logoutBtn') { GMAuth.logout(); paint(null); }
  });
  if (GMAuth.resultText()) { var lm = $('#loginMsg'); lm.hidden = false; lm.textContent = GMAuth.resultText(); }
  paint(GMAuth.session() ? GMAuth.cached() : null);
  GMAuth.me().then(paint);

  // ───── אריח: לבחור שיר ─────
  function songs() {
    get('/songs/status').then(function (s) {
      var el = $('#songLive');
      if (!s || !s.ok) { el.textContent = ''; return; }
      var parts = [];
      if (s.now) parts.push('<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span> מתנגן: <b>' + esc(s.now.title || 'שיר מיוטיוב') + '</b>');
      parts.push(s.open ? (s.queued ? s.queued + ' בתור' : 'התור ריק – זה הזמן') : 'הבקשות סגורות כרגע');
      el.innerHTML = parts.join(' · ');
    }).catch(function () { $('#songLive').textContent = ''; });
  }

  // ───── אריח: GALGAIM ─────
  function aim() {
    var name = '', best = {};
    try { name = (JSON.parse(localStorage.getItem('gmAimPlayer') || 'null') || {}).name || ''; } catch (e) {}
    ['fps', 'mouse', 'touch'].forEach(function (k) { best[k] = +localStorage.getItem('gmAimBest_' + k) || 0; });
    var mode = ['fps', 'mouse', 'touch'].reduce(function (a, k) { return best[k] > best[a] ? k : a; }, 'mouse');
    var el = $('#aimLive');
    if (!best[mode]) { el.textContent = 'עוד לא שיחקתם. כמה תעשו?'; return; }
    var label = { fps: 'FPS', mouse: 'עכבר', touch: 'מגע' }[mode];
    el.innerHTML = 'השיא שלכם (' + label + '): <b>' + fmt(best[mode]) + '</b>';
    get('/aim/top?input=' + mode).then(function (j) {
      var i = (j.top || []).findIndex(function (r) { return r.name === name && r.score === best[mode]; });
      if (i >= 0) el.innerHTML += ' · מקום <b>' + (i + 1) + '</b> בטבלה';
    }).catch(function () {});
  }

  songs(); aim();
  setInterval(function () { if (!document.hidden) songs(); }, 20000);
})();
