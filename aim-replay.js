/* ============================================================
   GALGAIM – צפייה בהקלטה של שיא מהטופ (aim.html)
   כל שיא שנכנס לטופ מאז ההגנה מרמאות (2026-12-22) נשמר בשרת עם ההקלטה שלו:
   המטרות (איפה ומתי הופיעו ונפגעו), כל לחיצה, ותנועת העכבר (במצב FPS: כיוון המבט).
   כאן מנגנים אותה מחדש על קנבס, עם עצירה, מהירות וקפיצה לכל רגע.
   פתיחה: GMReplay.open('mouse', 'NoamWorld'), או קישור לדף עם ‎#replay=mouse:NoamWorld
   ============================================================ */
(function () {
  'use strict';

  var API = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/aim';
  var RAD = Math.PI / 180, WALL_Z = 10, ROOM_X = 7, FLOOR_Y = -2.6, CEIL_Y = 3.4;
  var LABEL = { mouse: 'עכבר', touch: 'מסך מגע', fps: 'FPS' };

  var box = null, cv, ctx, el = {}, rp = null, t = 0, speed = 1, playing = false, last = 0, raf = 0, CW = 0, CH = 0, colors = {};
  var lastFocus = null, GX = null, gcv = null, DPR = 1;
  function gl() { return !!(GX && GX.ok); }

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function build() {
    box = h('div', 'rp-back'); box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'rpTitle');
    var card = h('div', 'rp-card');
    var head = h('div', 'rp-head');
    var tw = h('div', 'rp-titles');
    el.kicker = h('div', 'rp-kicker', 'הקלטת שיא');
    el.title = h('h2', 'rp-title'); el.title.id = 'rpTitle';
    tw.appendChild(el.kicker); tw.appendChild(el.title);
    el.close = h('button', 'aim-chip rp-close', 'סגירה'); el.close.type = 'button';
    head.appendChild(tw); head.appendChild(el.close);

    var stage = h('div', 'rp-stage');
    cv = h('canvas', 'rp-canvas'); ctx = cv.getContext('2d');
    // החדר והמטרות באותו ציור כמו במשחק (duel-aim.js), על קנבס שמאחורי הקנבס הזה. בלי WebGL2: הציור הישן
    if (window.GMAimGfx) {
      gcv = h('canvas', 'rp-canvas rp-gl'); GX = window.GMAimGfx.make(gcv, { alpha: false });
      if (GX) { stage.appendChild(gcv); GX.lost = function () { gcv.hidden = true; draw(); }; } else gcv = null;
    }
    var hud = h('div', 'rp-hud');
    el.time = h('b'); el.score = h('b'); el.acc = h('b');
    [['זמן', el.time], ['ניקוד', el.score], ['דיוק', el.acc]].forEach(function (p) {
      var it = h('div', 'rp-hud-item'); it.appendChild(h('span', null, p[0])); it.appendChild(p[1]); hud.appendChild(it);
    });
    el.msg = h('div', 'rp-msg');
    stage.appendChild(cv); stage.appendChild(el.msg);

    var ctr = h('div', 'rp-ctrl');
    el.play = h('button', 'aim-btn rp-play', 'נגן'); el.play.type = 'button';
    var speeds = h('div', 'rp-speeds');
    el.speeds = [0.25, 0.5, 1, 2].map(function (v) {
      var b = h('button', 'aim-chip rp-speed', (v === 0.25 ? '¼' : v === 0.5 ? '½' : v) + '×'); b.type = 'button';
      b.addEventListener('click', function () { speed = v; paintSpeed(); });
      speeds.appendChild(b); return b;
    });
    el.seek = h('input', 'rp-seek'); el.seek.type = 'range'; el.seek.min = 0; el.seek.max = 30000; el.seek.step = 10; el.seek.value = 0;
    el.seek.setAttribute('aria-label', 'מיקום בהקלטה');
    ctr.appendChild(el.play); ctr.appendChild(el.seek); ctr.appendChild(speeds);

    el.stats = h('div', 'rp-stats');
    el.note = h('p', 'rp-note');
    card.appendChild(head); card.appendChild(hud); card.appendChild(stage); card.appendChild(ctr); card.appendChild(el.stats); card.appendChild(el.note);
    box.appendChild(card);
    document.body.appendChild(box);

    el.close.addEventListener('click', close);
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    el.play.addEventListener('click', toggle);
    el.seek.addEventListener('input', function () { t = +el.seek.value; if (t >= 30000) playing = false; paintPlay(); draw(); });
    document.addEventListener('keydown', function (e) {
      if (!box || box.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); }
    });
    window.addEventListener('resize', function () { if (box && !box.hidden) { layout(); draw(); } });
  }

  function paintSpeed() { el.speeds.forEach(function (b, i) { b.classList.toggle('is-on', [0.25, 0.5, 1, 2][i] === speed); }); }
  function paintPlay() { el.play.textContent = playing ? 'עצור' : (t >= 30000 ? 'מההתחלה' : 'נגן'); }
  function toggle() {
    if (!rp) return;
    if (!playing && t >= 30000) t = 0;
    playing = !playing; last = performance.now(); paintPlay();
    if (playing) loop();
  }
  function loop() {
    cancelAnimationFrame(raf);
    if (!playing || box.hidden) return;
    var now = performance.now();
    t = Math.min(30000, t + (now - last) * speed); last = now;
    if (t >= 30000) { playing = false; paintPlay(); }
    el.seek.value = t;
    draw();
    if (playing) raf = requestAnimationFrame(loop);
  }

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    colors.acc = cs.getPropertyValue('--acc').trim() || '#a877ff';
    colors.fill = cs.getPropertyValue('--acc-fill').trim() || '#7c3aed';
    colors.acc2 = cs.getPropertyValue('--acc2').trim() || '#e879f9';
    colors.rgb = cs.getPropertyValue('--acc-rgb').trim() || '168, 119, 255';
    colors.glow = cs.getPropertyValue('--glow-rgb').trim() || '140, 70, 255';
  }

  // גודל הקנבס: במצב הסמן הרגיל לפי היחס של אזור המשחק של השחקן, ב-FPS ‏16:9
  var SW = 0, SH = 0;
  function layout() {
    var wrap = cv.parentNode, maxW = wrap.clientWidth, maxH = Math.max(200, window.innerHeight - 400);
    var ar = rp.input === 'fps' ? 16 / 9 : SW / SH;
    var w = maxW, hh = w / ar;
    if (hh > maxH) { hh = maxH; w = hh * ar; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    CW = w; CH = hh;
    cv.style.width = w + 'px'; cv.style.height = hh + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); DPR = dpr;
    if (gl()) {
      gcv.style.width = w + 'px'; gcv.style.height = hh + 'px'; gcv.style.left = cv.offsetLeft + 'px'; gcv.style.top = cv.offsetTop + 'px';
      GX.size(cv.width, cv.height, dpr); GX.colors({ acc: colors.acc, fill: colors.fill, acc2: colors.acc2, glow: colors.glow });
      if (rp.input === 'fps') { var p = GX.room3(); if (p) p.then(function () { GX.mix = 1; if (!playing) draw(); }); }
    }
  }

  // מיקום העכבר (או כיוון המבט) ברגע T, בין שתי דגימות
  function pathAt(T) {
    var p = rp.path, n = p.length / 3;
    if (!n || p[0] > T) return null;
    var lo = 0, hi = n - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (p[mid * 3] <= T) lo = mid; else hi = mid - 1; }
    var a = lo * 3;
    if (lo === n - 1) return [p[a + 1], p[a + 2]];
    var b = a + 3, span = p[b] - p[a], k = span > 0 ? (T - p[a]) / span : 0;
    if (span > 120 || (rp.input === 'fps' && Math.abs(p[b + 1] - p[a + 1]) > 18000)) return [p[a + 1], p[a + 2]];
    return [p[a + 1] + (p[b + 1] - p[a + 1]) * k, p[a + 2] + (p[b + 2] - p[a + 2]) * k];
  }

  function state(T) {   // ניקוד, פגיעות ופספוסים עד הרגע T
    var sc = 0, hits = 0, miss = 0;
    for (var i = 0; i < rp.marks.length; i++) { var m = rp.marks[i]; if (m[0] > T) break; sc = m[4]; if (m[3]) hits++; else miss++; }
    return { score: sc, hits: hits, miss: miss };
  }

  function bg() {
    if (gl()) { ctx.clearRect(0, 0, CW, CH); GX.begin(); GX.flat(null, { c0: '#0b0b10', c1: '#0b0b10', glow: colors.glow, glowK: 0.16, grid: 0.035, cell: 44 * CW / SW * DPR, edge: 0.9, corner: 0.8 }); return; }
    var g = ctx.createRadialGradient(CW / 2, CH / 2, 0, CW / 2, CH / 2, Math.max(CW, CH) * 0.7);
    g.addColorStop(0, '#15101f'); g.addColorStop(1, '#07070b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  }
  function ball(x, y, r, alpha) {
    if (gl()) { GX.ball(x * DPR, y * DPR, r * DPR, alpha, rp.input === 'fps' ? 0 : 2); return; }
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.shadowColor = colors.fill; ctx.shadowBlur = r * 0.9;
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, colors.acc2); g.addColorStop(0.75, colors.fill);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.lineWidth = Math.max(1.2, r * 0.09);
    ctx.beginPath(); ctx.arc(x, y, r * 0.44, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function popText(x, y, text, miss, k) {
    ctx.save(); ctx.globalAlpha = 1 - k;
    ctx.font = '800 ' + Math.max(12, Math.round(CH * 0.035)) + 'px Unbounded, Heebo, sans-serif';
    ctx.direction = 'ltr'; ctx.textAlign = 'center'; ctx.fillStyle = miss ? '#ff6b7f' : '#fff';
    ctx.fillText(text, x, y - 18 - k * 22);
    ctx.restore();
  }

  function drawClassic(T) {
    var s = CW / SW;
    bg();
    // מטרות
    rp.targets.forEach(function (tg) {
      var born = tg[3], end = tg[4];
      if (T < born) return;
      var x = tg[0] * s, y = tg[1] * s, r = tg[2] * s;
      if (end >= 0 && T >= end) {
        var k = (T - end) / 200; if (k >= 1) return;
        ball(x, y, r * (1 + k * 0.4), 1 - k); return;
      }
      var age = Math.min(1, (T - born) / 140);
      ball(x, y, r * (0.4 + 0.6 * age), age);
    });
    if (gl()) GX.end();
    // לחיצות
    var prevScore = 0;
    rp.marks.forEach(function (m) {
      var d = T - m[0], gain = m[4] - prevScore; prevScore = m[4];
      if (d < 0 || d > 450) return;
      var k = d / 450, x = m[1] * s, y = m[2] * s;
      if (m[3]) { ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6 + k * 20, 0, Math.PI * 2); ctx.stroke(); popText(x, y, '+' + gain, false, k); }
      else { ctx.strokeStyle = 'rgba(255,107,127,' + (1 - k).toFixed(3) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke(); popText(x, y, '-50', true, k); }
    });
    if (rp.input === 'touch') return;
    // שובל העכבר (300 אלפיות שנייה אחרונות) והסמן
    var p = rp.path, n = p.length / 3, i0 = 0;
    for (var i = 0; i < n; i++) if (p[i * 3] >= T - 300) { i0 = i; break; }
    ctx.lineCap = 'round';
    for (i = i0 + 1; i < n && p[i * 3] <= T; i++) {
      var a = (i - 1) * 3, b = i * 3, k2 = 1 - (T - p[b]) / 300;
      ctx.strokeStyle = 'rgba(' + colors.rgb + ',' + (0.85 * k2).toFixed(3) + ')'; ctx.lineWidth = 1 + 2.5 * k2;
      ctx.beginPath(); ctx.moveTo(p[a + 1] * s, p[a + 2] * s); ctx.lineTo(p[b + 1] * s, p[b + 2] * s); ctx.stroke();
    }
    var c = pathAt(T);
    if (c) {
      var cx = c[0] * s, cy = c[1] * s;
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#07070b'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(4.6, 12.6); ctx.lineTo(8, 19.6); ctx.lineTo(10.6, 18.4); ctx.lineTo(7.2, 11.6); ctx.lineTo(13, 11.6); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }

  function drawFps(T) {
    var c = pathAt(T) || [0, 0], yaw = c[0] / 100, pitch = c[1] / 100;
    var cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
    var focal = (CW / 2) / Math.tan(((rp.fov || 103) / 2) * RAD);
    function cam(x, y, z) { var x1 = x * cy - z * sy, z1 = x * sy + z * cy; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; }
    function scr(q) { return [CW / 2 + focal * q[0] / q[2], CH / 2 - focal * q[1] / q[2]]; }
    function line3(a, b) {
      var p = cam(a[0], a[1], a[2]), q = cam(b[0], b[1], b[2]), near = 0.15;
      if (p[2] < near && q[2] < near) return;
      if (p[2] < near || q[2] < near) { var u = (near - p[2]) / (q[2] - p[2]), m = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, near]; if (p[2] < near) p = m; else q = m; }
      var s1 = scr(p), s2 = scr(q); ctx.moveTo(s1[0], s1[1]); ctx.lineTo(s2[0], s2[1]);
    }
    var i;
    if (gl()) { ctx.clearRect(0, 0, CW, CH); GX.begin(); GX.room(yaw, pitch, focal * DPR); }
    else {
    bg();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(' + colors.rgb + ', 0.13)'; ctx.beginPath();
    for (i = -ROOM_X; i <= ROOM_X; i++) { line3([i, FLOOR_Y, 0.2], [i, FLOOR_Y, WALL_Z]); line3([i, CEIL_Y, 0.2], [i, CEIL_Y, WALL_Z]); }
    for (i = 1; i <= WALL_Z; i++) {
      line3([-ROOM_X, FLOOR_Y, i], [ROOM_X, FLOOR_Y, i]); line3([-ROOM_X, CEIL_Y, i], [ROOM_X, CEIL_Y, i]);
      line3([-ROOM_X, FLOOR_Y, i], [-ROOM_X, CEIL_Y, i]); line3([ROOM_X, FLOOR_Y, i], [ROOM_X, CEIL_Y, i]);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(' + colors.rgb + ', 0.2)'; ctx.beginPath();
    for (i = -ROOM_X; i <= ROOM_X; i++) line3([i, FLOOR_Y, WALL_Z], [i, CEIL_Y, WALL_Z]);
    for (i = 0; i <= 6; i++) line3([-ROOM_X, FLOOR_Y + i, WALL_Z], [ROOM_X, FLOOR_Y + i, WALL_Z]);
    ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(' + colors.rgb + ', 0.55)'; ctx.beginPath();
    line3([-ROOM_X, FLOOR_Y, WALL_Z], [ROOM_X, FLOOR_Y, WALL_Z]); line3([ROOM_X, FLOOR_Y, WALL_Z], [ROOM_X, CEIL_Y, WALL_Z]);
    line3([ROOM_X, CEIL_Y, WALL_Z], [-ROOM_X, CEIL_Y, WALL_Z]); line3([-ROOM_X, CEIL_Y, WALL_Z], [-ROOM_X, FLOOR_Y, WALL_Z]);
    ctx.stroke();
    }
    rp.targets.forEach(function (tg) {
      var born = tg[3], end = tg[4];
      if (T < born) return;
      var q = cam(tg[0], tg[1], WALL_Z - 0.7); if (q[2] < 0.3) return;
      var s = scr(q), r = focal * tg[2] / q[2];
      if (end >= 0 && T >= end) {
        var k = (T - end) / 260; if (k >= 1) return;
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k).toFixed(3) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s[0], s[1], r * (1 + k * 0.9), 0, Math.PI * 2); ctx.stroke(); return;
      }
      var age = Math.min(1, (T - born) / 140);
      ball(s[0], s[1], r * (0.4 + 0.6 * age), age);
    });
    if (gl()) GX.end();
    // כוונת, והבהוב בכל ירייה
    var flash = 0, prevScore = 0, lastMark = null;
    rp.marks.forEach(function (m) { var d = T - m[0]; if (d >= 0 && d < 450) lastMark = [m, d, m[4] - prevScore]; prevScore = m[4]; });
    if (lastMark && lastMark[1] < 120) flash = 1 - lastMark[1] / 120;
    var X = CW / 2, Y = CH / 2, g = 5 + flash * 4;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(X - g - 8, Y); ctx.lineTo(X - g, Y); ctx.moveTo(X + g, Y); ctx.lineTo(X + g + 8, Y);
    ctx.moveTo(X, Y - g - 8); ctx.lineTo(X, Y - g); ctx.moveTo(X, Y + g); ctx.lineTo(X, Y + g + 8); ctx.stroke();
    ctx.fillStyle = colors.acc; ctx.beginPath(); ctx.arc(X, Y, 1.8, 0, Math.PI * 2); ctx.fill();
    if (lastMark) popText(X, Y - 10, lastMark[0][3] ? '+' + lastMark[2] : '-50', !lastMark[0][3], lastMark[1] / 450);
  }

  function draw() {
    if (!rp) return;
    var T = Math.round(t);
    if (rp.input === 'fps') drawFps(T); else drawClassic(T);
    var st = state(T), n = st.hits + st.miss;
    el.time.textContent = (Math.max(0, 30000 - T) / 1000).toFixed(1);
    el.score.textContent = st.score;
    el.acc.textContent = (n ? Math.round(st.hits / n * 100) : 100) + '%';
  }

  function stat(v, k) { var d = h('div'); d.appendChild(h('b', null, v)); d.appendChild(h('span', null, k)); return d; }
  function fmtDate(ms) {
    try { return new Date(ms).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  function show(r) {
    rp = r;
    var sizes = [rp.size || [800, 450]].concat((rp.zs || []).map(function (z) { return [z[1], z[2]]; }));
    SW = Math.max.apply(null, sizes.map(function (z) { return z[0]; })); SH = Math.max.apply(null, sizes.map(function (z) { return z[1]; }));
    el.kicker.textContent = 'הקלטת שיא · ' + (LABEL[rp.input] || rp.input);
    el.title.textContent = rp.name + ' · ' + Number(rp.score).toLocaleString('en-US');
    el.stats.innerHTML = '';
    [[rp.score.toLocaleString('en-US'), 'ניקוד'], [rp.hits, 'פגיעות'], [rp.misses, 'פספוסים'], [rp.acc + '%', 'דיוק'],
     [rp.react + ' ms', 'זמן ממוצע לפגיעה'], [rp.combo, 'הרצף הכי ארוך']].forEach(function (p) { el.stats.appendChild(stat(String(p[0]), p[1])); });
    el.note.textContent = 'הוקלט ב-' + fmtDate(rp.at) + '. ' + (rp.input === 'fps' ? 'מוצג מה שהשחקן ראה: כיוון המבט, המטרות וכל ירייה.' :
      rp.input === 'touch' ? 'במסך מגע אין תנועת סמן, אז מוצגות רק הנגיעות.' : 'מוצגים תנועת העכבר, המטרות וכל לחיצה.');
    el.msg.textContent = '';
    t = 0; speed = 1; playing = false; paintSpeed();
    el.seek.value = 0;
    layout(); draw();
    toggle();
  }

  // load = הקלטה ממקום אחר (מקרה חשוד), במקום מהטבלה
  function open(input, name, load) {
    if (!box) build();
    readColors();
    lastFocus = document.activeElement;
    box.hidden = false; document.documentElement.classList.add('rp-open');
    rp = null; playing = false; paintPlay();
    el.kicker.textContent = 'הקלטת שיא · ' + (LABEL[input] || input);
    el.title.textContent = name;
    el.stats.innerHTML = ''; el.note.textContent = '';
    el.msg.textContent = 'טוען…';
    ctx.clearRect(0, 0, cv.width, cv.height);
    el.close.focus();
    (load || fetch(API + '/replay?input=' + encodeURIComponent(input) + '&name=' + encodeURIComponent(name)).then(function (r) { return r.json(); }))
      .then(function (j) {
        if (box.hidden) return;
        if (j && j.ok && j.replay) show(j.replay);
        else el.msg.textContent = load ? 'רק GalGM יכול לראות את ההקלטה הזאת, אחרי התחברות עם קיק.' : 'אין הקלטה לשיא הזה. שיאים מלפני 22.12.2026 נשמרו בלי הקלטה.';
      })
      .catch(function () { el.msg.textContent = 'אין חיבור לשרת. נסו שוב עוד רגע.'; });
  }
  function close() {
    if (!box) return;
    playing = false; cancelAnimationFrame(raf);
    box.hidden = true; document.documentElement.classList.remove('rp-open');
    if (/^#(replay|suspect)=/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }

  window.GMReplay = { open: open, close: close };

  // קישור ישיר: aim.html#replay=mouse:NoamWorld
  var m = /^#replay=(mouse|touch|fps):(.{2,25})$/.exec(location.hash);
  if (m) { var nm = ''; try { nm = decodeURIComponent(m[2]); } catch (e) {} if (nm) open(m[1], nm); }

  // מקרה חשוד מדף המודים: aim.html#suspect=12. השרת נותן את ההקלטה רק ל-GalGM עצמו
  var sm = /^#suspect=(\d+)$/.exec(location.hash);
  if (sm && window.GMAuth) open('fps', 'מקרה חשוד', fetch(API.replace(/\/aim$/, '/songs') + '/staff/suspect/rec', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ session: GMAuth.session(), id: +sm[1] }) })
    .then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok || !j.rec) return j;
      var b = Uint8Array.from(atob(j.rec), function (c) { return c.charCodeAt(0); });
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(function (t) { var r = JSON.parse(t); r.name = j.who; r.at = r.at || j.at; return { ok: true, replay: r }; });
    }));
})();
