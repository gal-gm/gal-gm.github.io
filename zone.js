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
    var src = GMAuth.pic(u.pic), pic = src ? ' style="background-image:url(\'' + src + '\')"' : '';
    var role = u.role === 'owner' ? 'OWNER' : u.role === 'mod' ? 'MOD' : 'VIEWER';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">' + role + '</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span>' +
      ((u.role === 'owner' || u.role === 'mod') ? '<a class="za-link" href="mods.html">דף המודים</a>' : '') +
      (u.dj || (u.role === 'owner' && !u.super) ? '<a class="za-link" href="dj.html">DJ PANEL</a>' : '') +   // רק BenM570 ו-GalGM
      '<button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }
  $('#loginBtn').addEventListener('click', function () { this.disabled = true; this.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); });
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'logoutBtn') GMAuth.logout();
  });
  document.addEventListener('gm:logout', function () { paint(null); tts(); });
  if (GMAuth.resultText()) $('#loginMsg').textContent = GMAuth.resultText();
  paint(GMAuth.session() ? GMAuth.cached() : null);
  GMAuth.me().then(paint);

  function state(el, on, text) { el.innerHTML = '<span class="zt-dot' + (on ? ' is-on' : '') + '"></span>' + text; }

  // ───── כרטיס: לבחור שיר ─────
  function songs() {
    get('/songs/status').then(function (s) {
      var el = $('#songLive'), st = $('#songState');
      if (!s || !s.ok) { el.textContent = ''; st.textContent = ''; return; }
      document.dispatchEvent(new CustomEvent('gm:song', { detail: !!s.now }));
      state(st, s.open, s.now ? 'NOW PLAYING' : s.open ? 'OPEN' : 'CLOSED');
      var parts = [];
      if (s.now) parts.push('<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span> <b><bdi>' + esc(s.now.title || 'שיר מיוטיוב') + '</bdi></b>');
      parts.push(s.open ? (s.queued ? s.queued + ' בתור' : 'התור ריק, זה הזמן') : 'הבקשות סגורות כרגע');
      el.innerHTML = parts.join(' · ');
    }).catch(function () {});
  }

  // ───── כרטיס: GALGAIM ─────
  function aim() {
    var name = '', best = {};
    try { name = (JSON.parse(localStorage.getItem('gmAimPlayer') || 'null') || {}).name || ''; } catch (e) {}
    ['fps', 'mouse', 'touch'].forEach(function (k) { try { best[k] = +localStorage.getItem('gmAimBest_' + k) || 0; } catch (e) { best[k] = 0; } });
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

  // ───── כרטיס: TOP CHAT. מי מוביל השבוע ─────
  function chat() {
    get('/chat/top?range=week').then(function (j) {
      var p = j && j.ok && j.top && j.top[0]; if (!p) return;
      $('#chatLive').innerHTML = 'מוביל השבוע: <b><bdi>' + esc(p.name) + '</bdi></b> · ' + fmt(p.n) + ' הודעות';
    }).catch(function () {});
  }

  // ───── כרטיס: 1V1. התוצאה הכללית, GalGM נגד הצופים ─────
  function duel() {
    get('/songs/duel/arcade').then(function (j) {
      var g = j && j.ok && j.galgm; if (!g || !(g.w + g.l + g.d)) return;
      $('#duelLive').innerHTML = '<bdi>GalGM</bdi> <b>' + fmt(g.w) + '</b> · צופים <b>' + fmt(g.l) + '</b>';
    }).catch(function () {});
  }

  /* ───── הציורים בכפתורים ─────
     is-go = הציור ער: כשהעכבר (או המקלדת) על הכפתור. בטלפון אין עכבר, אז כל ציור מתעורר פעם אחת כשהכפתור מגיע לאמצע המסך, ובכל נגיעה. */
  (function scenes() {
    var root = document.documentElement, grid = $('#zgrid'), tiles = [].slice.call(grid.querySelectorAll('.zt')), touch = matchMedia('(hover: none)').matches, on = {};
    var R = function (a, b) { return a + Math.random() * (b - a); }, still = function () { return root.classList.contains('still'); };
    var eq = grid.querySelector('.zv-eq'), h = ''; for (var i = 0; i < 26; i++) h += '<i style="--t:' + R(0.26, 0.62).toFixed(2) + 's;--h:' + (0.32 + 0.62 * Math.pow(Math.sin((i + 1.5) / 28 * Math.PI), 1.4) * R(0.55, 1)).toFixed(2) + ';--w:-' + R(0, 1).toFixed(2) + 's"></i>'; eq.innerHTML = h;

    // התקליט: מאיץ ומאט כמו פטיפון. כשבאמת מתנגן שיר בסטרים הוא מסתובב לבד
    var label = grid.querySelector('.zv-label'), spin = null, want = 0, rate = 0, busy = false;
    function turn() {
      if (!label.animate || still()) return;
      if (!spin) { spin = label.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 2100, iterations: Infinity }); spin.playbackRate = 0; }
      want = Math.max(on.song ? 1 : 0, live ? 0.45 : 0); if (busy) return; busy = true; var last = performance.now();
      (function step(t) { var dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; rate += (want - rate) * (1 - Math.exp(-5 * dt)); if (Math.abs(want - rate) < 0.004) { rate = want; busy = false; } spin.playbackRate = rate; if (busy) requestAnimationFrame(step); else if (!rate) spin.pause(); else spin.play(); })(last);
      spin.play();
    }
    var live = false; document.addEventListener('gm:song', function (e) { if (live !== !!e.detail) { live = !!e.detail; turn(); } });

    // GALGAIM: הולכים למטרה, יורים, והיא קופצת למקום אחר
    var aimBox = grid.querySelector('.zs-aim'), xh = aimBox.querySelector('.xh'), tg = [].slice.call(aimBox.querySelectorAll('.tg')), home = [[26, 38], [72, 30], [60, 76]], pos = home.map(function (p) { return p.slice(); }), aimT = 0, at = 0;
    function aimTo(p) { xh.style.transform = 'translate(' + (aimBox.clientWidth * p[0] / 100).toFixed(1) + 'px,' + (aimBox.clientHeight * p[1] / 100).toFixed(1) + 'px)'; }
    function put(k, p) { pos[k] = p; tg[k].style.setProperty('--x', p[0] + '%'); tg[k].style.setProperty('--y', p[1] + '%'); }
    function free(k) { for (var n = 0; n < 40; n++) { var p = [Math.round(R(16, 82)), Math.round(R(20, 82))]; if (p[0] < 34 && p[1] < 34) continue; if (pos.every(function (q, j) { return Math.hypot((q[0] - p[0]) * 1.05, q[1] - p[1]) > (j === k ? 24 : 33); })) return p; } return home[k].slice(); }
    function aimRun() {
      clearTimeout(aimT); if (!on.aim) { aimTo([49, 54]); return; } var k = at; at = (at + 1 + Math.floor(R(0, 1.99))) % 3; if (at === k) at = (k + 1) % 3; aimTo(pos[k]);
      aimT = setTimeout(function () {
        if (!on.aim) return aimRun(); var r = document.createElement('i'); r.className = 'tg-r'; r.style.setProperty('--x', pos[k][0] + '%'); r.style.setProperty('--y', pos[k][1] + '%'); aimBox.insertBefore(r, xh); setTimeout(function () { r.remove(); }, 340);
        tg[k].classList.add('is-off'); aimBox.classList.remove('is-shot'); void aimBox.offsetWidth; aimBox.classList.add('is-shot');
        aimT = setTimeout(function () { put(k, free(k)); void tg[k].offsetWidth; tg[k].classList.remove('is-off'); aimT = setTimeout(aimRun, 150); }, 110);
      }, 285);
    }
    aimTo([49, 54]); window.addEventListener('resize', function () { if (!on.aim) aimTo([49, 54]); });

    // 1V1: ההגרלה רצה, מאטה, ונעצרת על משחק אחר בכל פעם
    var reel = grid.querySelector('.zs-duel'), games = [].slice.call(reel.children), last = -1, runT = 0;
    function clear() { clearTimeout(runT); reel.classList.remove('is-run'); games.forEach(function (g) { g.classList.remove('is-at', 'is-win'); }); }
    function draw() {
      clear(); if (!on.duel) return; var g = games.filter(function (x) { return x.offsetWidth; }), n = g.length, win; do win = Math.floor(R(0, n)); while (n > 1 && win === last); last = win;
      var total = n + ((win - Math.floor(R(0, 1)) + n) % n) + (n < 7 ? n : 0), k = 0; reel.classList.add('is-run');
      (function hop() { g.forEach(function (x, j) { x.classList.toggle('is-at', j === k % n); }); if (k >= total) { reel.classList.remove('is-run'); g[k % n].classList.add('is-win'); runT = setTimeout(draw, 3400); return; } var u = k / total; k++; runT = setTimeout(hop, 46 + 190 * u * u * u); })();
    }

    // הרוח מסתכלת על העכבר וממצמצת
    var eyes = grid.querySelector('.gh-eyes'), ghost = grid.querySelector('.gh');
    function blink() { if (!on.boo && !document.hidden && !still()) { eyes.classList.add('is-blink'); setTimeout(function () { eyes.classList.remove('is-blink'); }, 120); } setTimeout(blink, R(2200, 5200)); } setTimeout(blink, 2500);
    var mv = null; function track() { var e = mv, r = ghost.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.4), l = Math.hypot(dx, dy) || 1, q = Math.min(1, l / 160); eyes.style.setProperty('--ex', (dx / l * 7 * q).toFixed(1) + 'px'); eyes.style.setProperty('--ey', (dy / l * 6 * q).toFixed(1) + 'px'); var t = e.target.closest && e.target.closest('.zt'); if (t) { r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px'); t.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px'); } mv = null; }
    if (!touch) document.addEventListener('pointermove', function (e) { if (!mv) requestAnimationFrame(track); mv = e; }, { passive: true });

    function wake(t, y) {
      var z = t.getAttribute('data-z'); if (y && still()) return; if (!!on[z] === y) return; on[z] = y; t.classList.toggle('is-go', y);
      if (z === 'song') turn(); if (z === 'aim') aimRun(); if (z === 'duel') draw();
    }
    tiles.forEach(function (t) {
      var off = 0; function brief(ms) { clearTimeout(off); wake(t, true); off = setTimeout(function () { wake(t, false); }, ms); } t._z = brief;
      t.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { clearTimeout(off); wake(t, true); } }); t.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') wake(t, false); });
      t.addEventListener('focus', function () { if (t.matches(':focus-visible')) wake(t, true); }); t.addEventListener('blur', function () { wake(t, false); });
      t.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') brief(2600); }, { passive: true });
    });
    if (touch && window.IntersectionObserver) { var io = new IntersectionObserver(function (L) { L.forEach(function (x) { if (x.isIntersecting) x.target._z(x.target.getAttribute('data-z') === 'duel' ? 4200 : 3000); }); }, { rootMargin: '-38% 0px -38% 0px' }); setTimeout(function () { tiles.forEach(function (t) { io.observe(t); }); }, 900); }
    window.addEventListener('pageshow', function (e) { if (e.persisted) tiles.forEach(function (t) { if (!t.matches(':hover')) wake(t, false); }); });
  })();

  songs(); aim(); tts(); chat(); duel();
  setInterval(function () { if (!document.hidden) songs(); }, 20000);
})();
