/* ============================================================
   משחקי ה-1v1 (duel.html, השכבה ב-OBS): הגלגל, החיבור לחדר המשחק, וכל משחק.
   השרת (galgm-arena) מריץ את המשחק. הדפדפן רק מצייר את מה שהשרת שולח ושולח את הלחיצות.
   GalGM = host (הצבע של האתר), הצופה = guest (ורוד). כל שחקן רואה את עצמו למטה. צופים רואים את GalGM למטה.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var ARENA = LOCAL ? 'ws://' + location.host + '/arena' : 'wss://galgm-arena.gal-m1521.workers.dev';
  var WHEEL_MS = 8200, AIM_MS = 15000;
  var LABELS = { c4: 'ארבע בשורה', aim: 'GALGAIM 15', pong: 'פונג', cycles: 'אופנועי אור', hockey: 'הוקי אוויר', blocks: 'בלוקים נופלים', sniper: 'סנייפר', race: 'מירוץ' };
  var GUEST = '#ff4d8d';

  function css(name, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }
  function colors() { return { host: css('--acc', '#a877ff'), guest: GUEST, ink: '#f5f5f0', mute: 'rgba(245,245,240,0.55)', line: 'rgba(255,255,255,0.12)', bg: '#0b0b0f' }; }
  function rng(seed) {                         // אותו רצף כמו בשרת (_arena/core.js)
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fitCanvas(cv) {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: w, h: h, dpr: dpr };
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // המקש לפי המקום שלו במקלדת, לא לפי האות: ככה WASD עובד גם כשהמקלדת בעברית
  function key(e) {
    var c = e.code || '', m = /^(?:Key|Digit|Numpad)([A-Z0-9])$/.exec(c);
    if (m) return m[1].toLowerCase();
    if (c === 'Space') return 'space';
    if (/^Shift/.test(c)) return 'shift';
    if (/^(Arrow|Enter|Minus|Equal|Bracket|NumpadAdd|NumpadSubtract)/.test(c)) return c.toLowerCase();
    var k = String(e.key || '').toLowerCase(); return k === ' ' ? 'space' : k;
  }
  /* עכבר של משחק יריות: לחיצה נועלת אותו, ואחר כך cb.move(dx, dy) / cb.down(כפתור) / cb.up(כפתור).
     הדפדפן לא מרשה לנעול? מכוונים בהזזת העכבר מעל המשחק. מקשי - ו-+ משנים רגישות (נשמר). */
  function mouseLook(cv, cb) {
    var locked = false, free = false, skip = 0, k = 1, msgAt = -1e9;
    try { var v = parseFloat(localStorage.getItem('gmDuelSens')); if (v >= 0.1 && v <= 10) k = v; } catch (e) {}
    function change() { var was = locked; locked = document.pointerLockElement === cv; if (was && !locked && cb.lost) cb.lost(); skip = 2; }
    function ask(raw) {
      try {
        var p = raw ? cv.requestPointerLock({ unadjustedMovement: true }) : cv.requestPointerLock();
        if (p && p.catch) p.catch(function (e) { if (raw && e && e.name === 'NotSupportedError') ask(false); else if (e && e.name !== 'SecurityError') setTimeout(function () { if (!locked) free = true; }, 300); });
      } catch (e) { free = true; }
    }
    function move(e) {
      if (!locked && !(free && e.target === cv)) return;
      if (skip > 0) { skip--; return; }
      if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) cb.move(e.movementX, e.movementY);      // קפיצות ענק: באג ידוע של הדפדפן
    }
    function down(e) { e.preventDefault(); if (!locked && !free) { if (cv.requestPointerLock) ask(true); else free = true; return; } cb.down(e.button); }
    function up(e) { if (cb.up) cb.up(e.button); }
    function menu(e) { e.preventDefault(); }
    function keys(e) {
      var c = key(e), d = /^(equal|numpadadd|bracketright)$/.test(c) ? 1.1 : /^(minus|numpadsubtract|bracketleft)$/.test(c) ? 1 / 1.1 : 0; if (!d || e.ctrlKey || e.metaKey) return;
      k = Math.max(0.1, Math.min(10, k * d)); msgAt = performance.now(); try { localStorage.setItem('gmDuelSens', k.toFixed(3)); } catch (er) {}
    }
    document.addEventListener('pointerlockchange', change); document.addEventListener('mousemove', move); cv.addEventListener('mousedown', down);
    window.addEventListener('mouseup', up); cv.addEventListener('contextmenu', menu); window.addEventListener('keydown', keys);
    return {
      on: function () { return locked || free; }, sens: function () { return k; },
      hint: function (g, W, H, dpr, txt, off) {                 // "לוחצים כדי לנעול", והודעה קצרה כשמשנים רגישות
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (!off && !locked && !free) {
          g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, H * 0.62, W, 78 * dpr); g.fillStyle = '#fff';
          var px = 17 * dpr; g.font = '800 ' + px + 'px Heebo, sans-serif'; while (g.measureText(txt).width > W * 0.94 && px > 8) { px *= 0.93; g.font = '800 ' + px + 'px Heebo, sans-serif'; }
          g.fillText(txt, W / 2, H * 0.62 + 28 * dpr); g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 ' + px * 0.8 + 'px Heebo, sans-serif'; g.fillText('מקשי - ו-+ משנים את הרגישות', W / 2, H * 0.62 + 54 * dpr);
        }
        var a = 1 - (performance.now() - msgAt - 900) / 400; if (a <= 0) return;
        g.globalAlpha = Math.min(1, a); g.font = '800 ' + 18 * dpr + 'px Heebo, sans-serif'; g.fillStyle = 'rgba(0,0,0,0.7)'; rrect(g, W / 2 - 80 * dpr, H * 0.2, 160 * dpr, 38 * dpr, 19 * dpr); g.fill();
        g.fillStyle = '#fff'; g.fillText('רגישות ' + k.toFixed(2), W / 2, H * 0.2 + 19 * dpr); g.globalAlpha = 1;
      },
      destroy: function () {
        document.removeEventListener('pointerlockchange', change); document.removeEventListener('mousemove', move); cv.removeEventListener('mousedown', down);
        window.removeEventListener('mouseup', up); cv.removeEventListener('contextmenu', menu); window.removeEventListener('keydown', keys);
        if (document.pointerLockElement === cv && document.exitPointerLock) document.exitPointerLock();
      },
    };
  }

  /* ───────── ארבע בשורה ───────── */
  function C4(ctx) {
    var st = null, hover = -1, cv = ctx.canvas;
    function geo() {
      var f = fitCanvas(cv), cell = Math.min(f.w / 7.4, (f.h - 40 * f.dpr) / 6.6);
      return { f: f, cell: cell, x0: (f.w - cell * 7) / 2, y0: (f.h - cell * 6) / 2 + 14 * f.dpr };
    }
    function col(e) { var r = cv.getBoundingClientRect(), G = geo(), x = (e.clientX - r.left) * G.f.dpr; var c = Math.floor((x - G.x0) / G.cell); return c >= 0 && c < 7 ? c : -1; }
    function onMove(e) { hover = col(e); }
    function onDown(e) {
      if (!st || ctx.role === 'spec' || st.turn !== ctx.role || ctx.phase() !== 'play') return;
      var c = col(e); if (c >= 0) { ctx.send({ t: 'drop', col: c }); ctx.sfx('tap'); }
    }
    if (ctx.role !== 'spec') { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); }
    return {
      state: function (s) { if (st && s.last !== st.last && s.last >= 0) ctx.sfx('drop', { fall: 0.05 }); if (st && s.line && !st.line) ctx.sfx('line', { at: 0.4 }); st = s; },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        var left = Math.max(0, Math.ceil((st.dl - ctx.now()) / 1000));
        if (ctx.role === 'spec') return 'התור של ' + ctx.names[st.turn] + ' · ' + left;
        return (st.turn === ctx.role ? 'התור שלך' : 'התור של ' + ctx.names[st.turn]) + ' · ' + left;
      },
      frame: function () {
        var G = geo(), g = cv.getContext('2d'), c = colors(), cell = G.cell;
        g.clearRect(0, 0, G.f.w, G.f.h);
        rrect(g, G.x0 - 8, G.y0 - 8, cell * 7 + 16, cell * 6 + 16, 18 * G.f.dpr); g.fillStyle = '#121218'; g.fill();
        g.strokeStyle = c.line; g.lineWidth = 2; g.stroke();
        var myTurn = st && st.turn === ctx.role && ctx.phase() === 'play';
        if (myTurn && hover >= 0) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(G.x0 + hover * cell, G.y0, cell, cell * 6); }
        var b = st ? st.b : '', line = st && st.line ? st.line : [];
        for (var r = 0; r < 6; r++) for (var k = 0; k < 7; k++) {
          var i = r * 7 + k, v = b.charAt(i), x = G.x0 + k * cell + cell / 2, y = G.y0 + r * cell + cell / 2;
          g.beginPath(); g.arc(x, y, cell * 0.38, 0, Math.PI * 2);
          g.fillStyle = v === '1' ? c.host : v === '2' ? c.guest : '#07070a'; g.fill();
          if (line.indexOf(i) >= 0) { g.lineWidth = 4 * G.f.dpr; g.strokeStyle = '#fff'; g.stroke(); }
          else if (st && i === st.last) { g.lineWidth = 2 * G.f.dpr; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke(); }
        }
        if (myTurn && hover >= 0) { g.beginPath(); g.arc(G.x0 + hover * cell + cell / 2, G.y0 - cell * 0.32, cell * 0.2, 0, Math.PI * 2); g.fillStyle = ctx.role === 'host' ? c.host : c.guest; g.fill(); }
      },
      destroy: function () { cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onDown); },
    };
  }

  /* ───────── פונג ───────── */
  var PG = { W: 1, H: 1.6, PW: 0.24, PT: 0.03, PY: 0.07, R: 0.022 };
  /* הצד של השחקן, משותף לגרסה השטוחה ולתלת-ממד: תנועה, עוצמת המכה, צלילים, ואיפה הכדור עכשיו (גם בין העדכונים מהשרת).
     מכה חזקה: תנועה מהירה קדימה (או W / חץ למעלה / רווח) בזמן הפגיעה. תנועה הצידה מסובבת את הכדור. fx = { pad, wall, point } */
  function pongCore(ctx, fx) {
    var flip = ctx.role === 'guest', spec = ctx.role === 'spec', my = flip ? 'g' : 'h', at = 0, want = 0.5, keys = {}, sentX = -1, sentF = 0, sentAt = 0, push = 0, lastY = null, lastT = 0, smashAt = -1e9, off = [0, 0], offAt = 0, lastSc = null;
    var C = { st: null, pad: { h: 0.5, g: 0.5 }, pv: { h: 0, g: 0 }, ball: { x: 0.5, y: PG.H / 2, vx: 0, vy: 0 } }, lim = function (v) { return Math.max(PG.PW / 2, Math.min(1 - PG.PW / 2, v)); };
    function kd(e) {
      var k = key(e); if (!/^(arrowleft|arrowright|a|d|w|arrowup|space)$/.test(k)) return; e.preventDefault(); var dn = e.type === 'keydown';
      if (/^(w|arrowup|space)$/.test(k)) { if (dn && !e.repeat && performance.now() - smashAt > 450) smashAt = performance.now(); } else keys[k] = dn;
    }
    if (!spec) { window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); }
    C.aim = function (x, fwd) {                                 // x על השולחן, fwd = כמה קדימה (לכיוון היריב) היד נמצאת
      want = Math.max(0, Math.min(1, x)); var t = performance.now();
      if (lastY !== null && t > lastT && t - lastT < 120) { var v = (fwd - lastY) / Math.max(8, t - lastT) * 1000; push = Math.max(push, Math.max(0, Math.min(1, (v - 0.7) / 3))); }
      lastY = fwd; lastT = t;
    };
    C.thrust = function () { var k = (performance.now() - smashAt) / 170; return Math.max(push, k >= 0 && k < 1 ? Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (k > 0.7 ? (1 - k) / 0.3 : 1) : 0); };
    C.waiting = function () { return !C.st || ctx.now() < C.st.w; };
    function predict(e) {
      var s = C.st, b = { x: s.b[0], y: s.b[1], vx: s.b[2], vy: s.b[3] }; if (C.waiting()) return b;
      var n = Math.max(1, Math.ceil(e / 0.004)), h = e / n, y0 = PG.PY + PG.PT / 2 + PG.R, y1 = PG.H - y0, r = PG.PW / 2 + PG.R;
      for (var i = 0; i < n; i++) {
        var oy = b.y; b.x += b.vx * h; b.y += b.vy * h;
        if (b.x < PG.R) { b.x = PG.R; b.vx = Math.abs(b.vx); } if (b.x > 1 - PG.R) { b.x = 1 - PG.R; b.vx = -Math.abs(b.vx); }
        if (b.vy > 0 && b.y >= y1 && oy < y1 + 0.03 && Math.abs(b.x - C.pad.h) < r) { b.y = y1; b.vy = -b.vy; }
        if (b.vy < 0 && b.y <= y0 && oy > y0 - 0.03 && Math.abs(b.x - C.pad.g) < r) { b.y = y0; b.vy = -b.vy; }
      }
      return b;
    }
    C.state = function (s) {
      var p = C.st, old = C.ball; C.st = s; at = ctx.now(); var b = predict(0); off = [old.x - b.x, old.y - b.y]; offAt = performance.now();
      var pan = (flip ? -1 : 1) * (s.b[0] * 2 - 1) * 0.6, k = s.s || 0;
      if (lastSc && (s.sc[0] !== lastSc[0] || s.sc[1] !== lastSc[1])) { var w = s.sc[0] !== lastSc[0] ? 0 : 1; off = [0, 0]; ctx.sfx('point', { me: spec || (w === 1) === flip }); if (fx.point) fx.point(w); }
      else {
        if (p && s.k !== p.k) { var who = s.b[3] < 0 ? 0 : 1; ctx.sfx('pad', { k: k, smash: s.o > 0.45, pan: pan }); if (fx.pad) fx.pad(s.b[0], who ? PG.PY + 0.03 : PG.H - PG.PY - 0.03, k, who, s.o || 0); }
        if (p && s.q !== p.q) { ctx.sfx('wall', { k: k, pan: pan }); if (fx.wall) fx.wall(s.b[0] < 0.5 ? 0 : 1, s.b[1], k); }
      }
      if (Math.hypot(off[0], off[1]) > 0.35) off = [0, 0];
      lastSc = s.sc; ctx.score(s.sc[0], s.sc[1]);
    };
    C.frame = function (dt) {
      var t = performance.now(), s = C.st; dt = Math.max(0.001, dt); push *= Math.exp(-dt * 11);
      if (!spec) {
        var k = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0); if (k) want = Math.max(0, Math.min(1, want + k * (flip ? -1 : 1) * 1.9 * dt));
        var f = Math.round(Math.min(1, C.thrust()) * 20) / 20;
        if (ctx.phase() === 'play' && t - sentAt > 30 && (Math.abs(want - sentX) > 0.002 || Math.abs(f - sentF) > 0.04 || (f === 0 && sentF))) { ctx.send({ t: 'x', x: Math.round((flip ? 1 - want : want) * 1000) / 1000, f: f }); sentX = want; sentF = f; sentAt = t; }
      }
      if (!s) return;
      ['h', 'g'].forEach(function (k) { var old = C.pad[k]; if (k === my && !spec) C.pad[k] += (lim(want) - C.pad[k]) * Math.min(1, dt * 45); else C.pad[k] += (s[k] - C.pad[k]) * Math.min(1, dt * 24); C.pv[k] += ((C.pad[k] - old) / dt - C.pv[k]) * Math.min(1, dt * 14); });
      var b = predict(Math.max(0, Math.min(0.12, (ctx.now() - at) / 1000))), q = Math.exp(-(t - offAt) / 45); b.x = Math.max(PG.R, Math.min(1 - PG.R, b.x + off[0] * q)); b.y += off[1] * q; C.ball = b;
    };
    C.status = function () { return C.st && ctx.phase() === 'play' ? 'ראשון ל-5' : ''; };
    C.hud = function (g, f, pk) {
      var s = C.st, dpr = f.dpr; if (!s) return;
      if (!spec && (ctx.phase() === 'count' || (ctx.phase() === 'play' && !(s.sc[0] + s.sc[1]) && s.k < 2))) {
        var txt = window.matchMedia('(pointer: coarse)').matches ? 'מזיזים עם האצבע · דחיפה מהירה קדימה = מכה חזקה' : 'מזיזים עם העכבר · דחיפה קדימה (או רווח) = מכה חזקה', px = 15 * dpr;
        g.font = '800 ' + px + 'px Heebo, sans-serif'; while (g.measureText(txt).width > f.w * 0.88 && px > 7) { px *= 0.94; g.font = '800 ' + px + 'px Heebo, sans-serif'; }
        var w = g.measureText(txt).width + 30 * dpr; rrect(g, f.w / 2 - w / 2, f.h * 0.63 - 19 * dpr, w, 38 * dpr, 19 * dpr); g.fillStyle = 'rgba(5,5,12,0.75)'; g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, f.w / 2, f.h * 0.63 + dpr);
      }
      if (pk < 1 && pk >= 0 && Math.max(s.sc[0], s.sc[1]) < 5) {  // התוצאה באמצע אחרי כל נקודה
        g.save(); g.globalAlpha = pk > 0.7 ? (1 - pk) / 0.3 : 1; g.direction = 'ltr'; var a = flip ? s.sc[1] : s.sc[0], b = flip ? s.sc[0] : s.sc[1], p2 = Math.min(f.w, f.h) * 0.15 * (pk < 0.15 ? 1.6 - pk * 4 : 1);
        g.font = '900 ' + Math.round(p2) + 'px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = p2 * 0.2; g.strokeStyle = 'rgba(5,5,12,0.85)'; g.strokeText(a + ' : ' + b, f.w / 2, f.h / 2); g.fillStyle = '#fff'; g.fillText(a + ' : ' + b, f.w / 2, f.h / 2); g.restore();
      }
    };
    C.destroy = function () { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); };
    return C;
  }
  function Pong(ctx) {
    var cv = ctx.canvas, flip = ctx.role === 'guest', ptAt = -1e9, C = pongCore(ctx, { point: function () { ptAt = performance.now(); } });
    function geo() {
      var f = fitCanvas(cv), s = Math.min(f.w / PG.W, f.h / PG.H) * 0.98;
      return { f: f, s: s, x0: (f.w - PG.W * s) / 2, y0: (f.h - PG.H * s) / 2 };
    }
    function onMove(e) { var r = cv.getBoundingClientRect(), G = geo(), x = ((e.clientX - r.left) * G.f.dpr - G.x0) / (PG.W * G.s), y = ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s; C.aim(flip ? 1 - x : x, PG.H - y); e.preventDefault(); }
    if (ctx.role !== 'spec') { cv.style.touchAction = 'none'; cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
    return {
      state: C.state, status: C.status,
      frame: function (dt) {
        C.frame(dt);
        var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, st = C.st;
        g.clearRect(0, 0, G.f.w, G.f.h);
        rrect(g, G.x0, G.y0, PG.W * S, PG.H * S, 16 * G.f.dpr); g.fillStyle = '#0e0e1c'; g.fill(); g.strokeStyle = c.line; g.lineWidth = 2; g.stroke();
        g.setLineDash([10 * G.f.dpr, 10 * G.f.dpr]); g.beginPath(); g.moveTo(G.x0, G.y0 + PG.H * S / 2); g.lineTo(G.x0 + PG.W * S, G.y0 + PG.H * S / 2); g.strokeStyle = c.line; g.stroke(); g.setLineDash([]);
        if (!st) return;
        var X = function (x) { return G.x0 + (flip ? PG.W - x : x) * S; }, Y = function (y) { return G.y0 + (flip ? PG.H - y : y) * S; };
        [['h', PG.H - PG.PY, c.host], ['g', PG.PY, c.guest]].forEach(function (p) {
          var cx = X(C.pad[p[0]]), cy = Y(p[1]), w = PG.PW * S, t = PG.PT * S;
          rrect(g, cx - w / 2, cy - t / 2, w, t, t / 2); g.fillStyle = p[2]; g.shadowColor = p[2]; g.shadowBlur = 16 * G.f.dpr; g.fill(); g.shadowBlur = 0;
        });
        var k = st.s || 0, col = k > 0.75 ? '#ff5050' : k > 0.5 ? '#ff8a3f' : k > 0.25 ? '#ffd24d' : '#fff';
        g.beginPath(); g.arc(X(C.ball.x), Y(C.ball.y), PG.R * S, 0, Math.PI * 2); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 14 * G.f.dpr; g.fill(); g.shadowBlur = 0;
        C.hud(g, G.f, (performance.now() - ptAt) / 900);
      },
      destroy: function () { C.destroy(); cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); },
    };
  }

  /* ───────── GALGAIM 15 ─────────
     כל שחקן משחק אצלו עם אותן מטרות (לפי ה-seed). הניקוד נשלח לשרת תוך כדי. צופים רואים את הניקוד של שניהם.
     שני השחקנים במחשב: ה-seed מגריל אם משחקים עם סמן רגיל או ב-FPS (עכבר נעול וכוונת באמצע, כמו בדף GALGAIM). בטלפון: תמיד נגיעה. */
  function aimFps(seed, device) { return device !== 'phone' && ((seed >>> 4) & 1) === 1; }
  function Aim(ctx) {
    var cv = ctx.canvas, portrait = ctx.device === 'phone', FPS = aimFps(ctx.seed, ctx.device) && ctx.role !== 'spec';
    var AW = portrait ? 750 : 1000, AH = portrait ? 1000 : 750, TR = 45;
    var rand = rng(ctx.seed), bits = [], booms = [], shown = 0, targets = [], score = 0, hits = 0, misses = 0, combo = 0, lastHit = 0, st = null, fin = false, sentAt = 0, pops = [];
    var cur = [AW / 2, AH / 2], lastEv = null, vAt = 0, vSent = '', SP = { h: null, g: null };   // הכוונת והפגיעה האחרונה: נשלחות לצופים
    // ב-FPS כל מטרה יושבת על קיר במרחק 10, כמו בדף GALGAIM
    var WZ = 10, RX = 7, FY = -2.6, CY = 3.4, FR = 0.6, RAD = Math.PI / 180, yaw = 0, pitch = 0, recoil = 0, beeped = 99;
    var cfg = { deg: 0.028, fov: 103 };
    try {
      var sv = JSON.parse(localStorage.getItem('gmAimFps') || 'null'), YAW = { valorant: 0.07, cs2: 0.022, fortnite: 0.005555, overwatch: 0.0066, apex: 0.022, r6: 0.00572958, deadlock: 0.044 };
      if (sv && sv.sens > 0 && YAW[sv.game]) { cfg.deg = sv.sens * YAW[sv.game]; if (sv.fov >= 60 && sv.fov <= 130) cfg.fov = sv.fov; }
    } catch (e) {}
    function wpos(t) { return { x: (t.x / AW - 0.5) * 9.2, y: 0.4 - (t.y / AH - 0.5) * 4.6 }; }
    function spawn() {
      for (var k = 0; k < 40; k++) {
        var x = TR + 10 + rand() * (AW - 2 * TR - 20), y = TR + 10 + rand() * (AH - 2 * TR - 20), ok = true;
        for (var i = 0; i < targets.length; i++) if (Math.hypot(targets[i].x - x, targets[i].y - y) < TR * (FPS ? 4 : 2.6)) ok = false;
        if (ok || k === 39) { targets.push({ x: x, y: y, born: performance.now() }); return; }
      }
    }
    for (var i = 0; i < 3; i++) spawn();
    function geo() { var f = fitCanvas(cv), s = Math.min(f.w / AW, f.h / AH); return { f: f, s: s, x0: (f.w - AW * s) / 2, y0: (f.h - AH * s) / 2 }; }
    function report(final) {
      if (fin) return;
      if (final) { fin = true; ctx.sfx('buzzer'); }
      var tg = []; targets.forEach(function (t) { tg.push(Math.round(t.x), Math.round(t.y)); });
      if (FPS) cur = aimedAt();
      ctx.send({ t: final ? 'fin' : 'sc', s: score, h: hits, m: misses, tg: tg, c: [Math.round(cur[0]), Math.round(cur[1])], e: lastEv }); sentAt = performance.now();
    }
    function take(i, x, y) {
      var now = performance.now(), speed = lastHit ? Math.max(0, Math.round(100 - (now - lastHit) / 6)) : 50;
      combo++; hits++; lastHit = now; lastEv = [Math.round(x), Math.round(y)];
      var pts = 100 + speed + Math.min(10, combo - 1) * 5;
      score += pts; pops.push({ x: x, y: y, t: now, v: '+' + pts });
      for (var q = 0; q < 14; q++) { var an = q / 14 * Math.PI * 2 + Math.random() * 0.3, sp = 260 + Math.random() * 260; bits.push({ x: x, y: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, t: now }); }
      booms.push({ x: x, y: y, t: now });
      targets.splice(i, 1); spawn(); ctx.sfx('hit', { n: combo - 1 }); report(false);
    }
    function lose(x, y) { lastEv = [Math.round(x), Math.round(y)]; misses++; combo = 0; score = Math.max(0, score - 50); pops.push({ x: x, y: y, t: performance.now(), v: '-50', miss: true }); ctx.sfx('miss'); report(false); }
    var look = FPS ? mouseLook(cv, {
      move: function (dx, dy) { if (fin) return; var k = cfg.deg * look.sens(); yaw = Math.max(-80, Math.min(80, yaw + dx * k)); pitch = Math.max(-50, Math.min(50, pitch - dy * k)); },
      down: function (b) { if (b === 0) fire(); },
    }) : null;
    function toCam(x, y, z) {
      var cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD), x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    }
    function aimedAt() {                                        // איפה הכוונת על הקיר, במידות של הלוח השטוח
      var x = Math.tan(yaw * RAD) * WZ, y = Math.tan(pitch * RAD) * WZ / Math.cos(yaw * RAD);
      return [(x / 9.2 + 0.5) * AW, (0.5 - (y - 0.4) / 4.6) * AH];
    }
    function fire() {
      if (ctx.phase() !== 'play' || fin) return;
      recoil = 1; var best = -1, bd = 9;
      targets.forEach(function (t, i) { var w = wpos(t), c = toCam(w.x, w.y, WZ); if (c[2] < 0.3) return; var d = Math.hypot(c[0], c[1]) / c[2] * WZ; if (d < FR * 1.05 && d < bd) { bd = d; best = i; } });
      var p = aimedAt(); if (best >= 0) take(best, targets[best].x, targets[best].y); else lose(p[0], p[1]);
    }
    function onDown(e) {
      if (ctx.role === 'spec' || ctx.phase() !== 'play' || fin) return;
      e.preventDefault();
      var r = cv.getBoundingClientRect(), G = geo();
      var x = ((e.clientX - r.left) * G.f.dpr - G.x0) / G.s, y = ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s; cur = [x, y];
      for (var i = 0; i < targets.length; i++) { var t = targets[i]; if (Math.hypot(t.x - x, t.y - y) <= TR * 1.08) { take(i, t.x, t.y); return; } }
      lose(x, y);
    }
    function onMove(e) { var r = cv.getBoundingClientRect(), G = geo(); cur = [((e.clientX - r.left) * G.f.dpr - G.x0) / G.s, ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s]; }
    if (ctx.role !== 'spec' && !FPS) { cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); }

    /* ── צופים: רואים את הלוח של כל שחקן: המטרות, הכוונת, פגיעות והחטאות ── */
    function specSide(k, s, v) {
      var o = SP[k] || (SP[k] = { tg: [], c: null, cs: null, h: 0, m: 0, sc: 0, fx: [], born: {} });
      if (s) { var dh = s[1] - o.h, dm = s[2] - o.m, ds = s[0] - o.sc, e = v && v[2] >= 0 ? [v[2], v[3]] : o.c;
        if (e && (dh > 0 || dm > 0)) o.fx.push({ x: e[0], y: e[1], t: performance.now(), hit: dh > 0, v: dh > 0 ? '+' + Math.max(0, ds) : '-50' });
        o.h = s[1]; o.m = s[2]; o.sc = s[0]; }
      if (v) { o.c = [v[0], v[1]]; if (!o.cs) o.cs = o.c.slice(); var tg = [], nb = {};
        for (var i = 4; i + 1 < v.length; i += 2) { var key = v[i] + ',' + v[i + 1]; tg.push({ x: v[i], y: v[i + 1], born: o.born[key] || performance.now() }); nb[key] = tg[tg.length - 1].born; }
        o.tg = tg; o.born = nb; }
    }
    function specBoard(g, k, name, col, bx, by, bw, bh, hh, dpr, now, c) {
      var o = SP[k] || { tg: [], fx: [], h: 0, m: 0, sc: 0 }, S = Math.min(bw / AW, bh / AH), x0 = bx + (bw - AW * S) / 2, y0 = by + (bh - AH * S) / 2, s = st && st[k === 'h' ? 'h' : 'g'];
      // כותרת: שם, ניקוד, פגיעות והחטאות
      var hy = y0 - hh * 0.55, fs = Math.round(hh * 0.5);
      g.textBaseline = 'middle'; g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = '800 ' + fs + 'px Heebo, sans-serif';
      g.fillText(name, x0 + AW * S, hy);
      g.direction = 'ltr'; g.textAlign = 'left'; g.fillStyle = col; g.font = '900 ' + Math.round(fs * 1.15) + 'px Unbounded, sans-serif';
      var scT = String(s ? s[0] : 0); g.fillText(scT, x0, hy); var sw = g.measureText(scT).width;
      g.fillStyle = 'rgba(245,245,240,0.6)'; g.font = '700 ' + Math.round(fs * 0.62) + 'px Heebo, sans-serif'; g.direction = 'rtl'; g.textAlign = 'left';
      g.fillText((s ? s[1] : 0) + ' פגיעות · ' + (s ? s[2] : 0) + ' החטאות', x0 + sw + 14 * dpr, hy + dpr);
      g.direction = 'inherit';
      // הלוח
      g.save(); rrect(g, x0, y0, AW * S, AH * S, 14 * dpr);
      var bg = g.createRadialGradient(x0 + AW * S / 2, y0 + AH * S / 2, 0, x0 + AW * S / 2, y0 + AH * S / 2, Math.max(AW, AH) * S * 0.7);
      bg.addColorStop(0, '#161624'); bg.addColorStop(1, '#0a0a10'); g.fillStyle = bg; g.fill(); g.clip();
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1; g.beginPath();
      for (var gx = 50; gx < AW; gx += 50) { g.moveTo(x0 + gx * S, y0); g.lineTo(x0 + gx * S, y0 + AH * S); }
      for (var gy = 50; gy < AH; gy += 50) { g.moveTo(x0, y0 + gy * S); g.lineTo(x0 + AW * S, y0 + gy * S); }
      g.stroke();
      var live = ctx.phase() === 'play' && !(s && s[3]);
      if (live) o.tg.forEach(function (t) { ball(g, x0 + t.x * S, y0 + t.y * S, TR * S * popK(t, now), col, dpr); });
      o.fx = o.fx.filter(function (f) { return now - f.t < 700; });
      o.fx.forEach(function (f) {
        var kk = (now - f.t) / 700, X = x0 + f.x * S, Y = y0 + f.y * S; g.globalAlpha = 1 - kk;
        if (f.hit) { g.strokeStyle = col; g.lineWidth = (8 - 6 * kk) * dpr; g.beginPath(); g.arc(X, Y, TR * S * (1 + kk * 1.6), 0, Math.PI * 2); g.stroke(); }
        else { var q = 14 * S; g.strokeStyle = '#ff5d5d'; g.lineWidth = 4 * dpr; g.beginPath(); g.moveTo(X - q, Y - q); g.lineTo(X + q, Y + q); g.moveTo(X + q, Y - q); g.lineTo(X - q, Y + q); g.stroke(); }
        g.fillStyle = f.hit ? '#fff' : '#ff5d5d'; g.font = '900 ' + Math.round(28 * S) + 'px Unbounded, sans-serif'; g.textAlign = 'center'; g.direction = 'ltr';
        g.fillText(f.v, X, Y - (34 + 60 * kk) * S); g.direction = 'inherit'; g.globalAlpha = 1;
      });
      if (live && o.cs) {                                  // הכוונת של השחקן
        o.cs[0] += (o.c[0] - o.cs[0]) * 0.35; o.cs[1] += (o.c[1] - o.cs[1]) * 0.35;
        var X = x0 + o.cs[0] * S, Y = y0 + o.cs[1] * S, gp = 6 * dpr, ln = 12 * dpr;
        [['rgba(0,0,0,0.7)', 5], [col, 2.6]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1] * dpr; g.beginPath(); g.moveTo(X - gp - ln, Y); g.lineTo(X - gp, Y); g.moveTo(X + gp, Y); g.lineTo(X + gp + ln, Y); g.moveTo(X, Y - gp - ln); g.lineTo(X, Y - gp); g.moveTo(X, Y + gp); g.lineTo(X, Y + gp + ln); g.stroke(); });
        g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, 2 * dpr, 0, Math.PI * 2); g.fill();
      }
      if (st && ctx.phase() === 'play') { var left = Math.max(0, Math.min(1, (st.end - ctx.now()) / 15000)); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x0, y0, AW * S, 5 * dpr); g.fillStyle = left < 0.2 ? '#ff5d5d' : col; g.fillRect(x0, y0, AW * S * left, 5 * dpr); }
      if (s && s[3] && ctx.phase() === 'play') { g.fillStyle = 'rgba(8,8,14,0.55)'; g.fillRect(x0, y0, AW * S, AH * S); g.fillStyle = c.mute; g.textAlign = 'center'; g.font = '800 ' + Math.round(30 * S) + 'px Heebo, sans-serif'; g.fillText('סיים', x0 + AW * S / 2, y0 + AH * S / 2); }
      g.restore();
      rrect(g, x0, y0, AW * S, AH * S, 14 * dpr); g.strokeStyle = col; g.globalAlpha = 0.55; g.lineWidth = 2 * dpr; g.stroke(); g.globalAlpha = 1;
    }
    function specFrame(g, f, c, now) {
      var who = ctx.pov === 'host' ? ['h'] : ctx.pov === 'guest' ? ['g'] : ['h', 'g'], dpr = f.dpr, pad = 14 * dpr, hh = Math.max(30 * dpr, Math.min(f.w, f.h) * 0.07), n = who.length;
      if (ctx.pick) f = { w: f.w, h: f.h - 48 * dpr, dpr: dpr };          // מקום לכפתורים למטה
      // שני לוחות: זה ליד זה או אחד מעל השני, לפי מה שנותן לוח גדול יותר
      var sideS = Math.min((f.w - pad * (n + 1)) / n / AW, (f.h - pad * 2 - hh) / AH), stackS = Math.min((f.w - pad * 2) / AW, (f.h - pad * (n + 1) - hh * n) / n / AH), side = n === 1 || sideS >= stackS;
      who.forEach(function (k, i) {
        var col = k === 'h' ? c.host : c.guest, name = ctx.names[k === 'h' ? 'host' : 'guest'], j = n === 2 ? 1 - i : 0;     // GalGM/המזמין מימין
        if (side) { var cw = (f.w - pad * (n + 1)) / n; specBoard(g, k, name, col, pad + j * (cw + pad), pad + hh, cw, f.h - pad * 2 - hh, hh, dpr, now, c); }
        else { var ch = (f.h - pad * (n + 1)) / n - hh; specBoard(g, k, name, col, pad, pad + hh + i * (ch + hh + pad), f.w - pad * 2, ch, hh, dpr, now, c); }
      });
    }

    function ball(g, X, Y, RR, col, dpr) {                      // מטרה: כדור עם עומק
      if (RR <= 0) return;
      g.shadowColor = col; g.shadowBlur = 26 * dpr;
      var gr = g.createRadialGradient(X - RR * 0.3, Y - RR * 0.35, RR * 0.1, X, Y, RR);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, col);
      g.beginPath(); g.arc(X, Y, RR, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.shadowBlur = 0;
      g.beginPath(); g.arc(X, Y, RR * 0.66, 0, Math.PI * 2); g.fillStyle = '#0c0c14'; g.fill();
      g.beginPath(); g.arc(X, Y, RR * 0.46, 0, Math.PI * 2); g.fillStyle = col; g.fill();
      g.beginPath(); g.arc(X, Y, RR * 0.2, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
      g.beginPath(); g.arc(X, Y, RR, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2 * dpr; g.stroke();
    }
    function popK(t, now) { var k = Math.min(1, (now - t.born) / 160); return k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.18 * Math.sin(k * Math.PI)) : 1; }
    // מה שקורה אחרי פגיעה / החטאה. at(x, y) = איפה נקודה של הלוח נמצאת במסך, u = גודל יחידה
    function effects(g, now, at, u, col, dpr) {
      booms = booms.filter(function (b) { return now - b.t < 420; });
      booms.forEach(function (b) { var k = (now - b.t) / 420, p = at(b.x, b.y); if (!p) return; g.globalAlpha = 1 - k; g.strokeStyle = col; g.lineWidth = (8 - 6 * k) * dpr; g.beginPath(); g.arc(p[0], p[1], TR * u * (1 + k * 1.4), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; });
      bits = bits.filter(function (b) { return now - b.t < 500; });
      bits.forEach(function (b) { var k = (now - b.t) / 1000, p = at(b.x + b.vx * k, b.y + b.vy * k + 400 * k * k); if (!p) return; g.globalAlpha = Math.max(0, 1 - k * 2); g.fillStyle = col; g.fillRect(p[0] - 4 * u, p[1] - 4 * u, 8 * u, 8 * u); g.globalAlpha = 1; });
      g.direction = 'ltr';
      pops = pops.filter(function (p) { return now - p.t < 650; });
      pops.forEach(function (p) {
        var k = (now - p.t) / 650, q = at(p.x, p.y); if (!q) return; g.globalAlpha = 1 - k * k; g.fillStyle = p.miss ? '#ff5d5d' : '#fff';
        g.font = '900 ' + Math.round((p.miss ? 26 : 30) * u) + 'px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        if (p.miss) { var q2 = 12 * u; g.strokeStyle = '#ff5d5d'; g.lineWidth = 4 * dpr; g.beginPath(); g.moveTo(q[0] - q2, q[1] - q2); g.lineTo(q[0] + q2, q[1] + q2); g.moveTo(q[0] + q2, q[1] - q2); g.lineTo(q[0] - q2, q[1] + q2); g.stroke(); }
        g.fillText(p.v, q[0], q[1] - (30 + 60 * k) * u); g.globalAlpha = 1;
      });
      g.direction = 'inherit';
    }
    function drawFps(g, f, col, now) {
      var W = f.w, Hh = f.h, dpr = f.dpr, focal = Math.max(W, Hh * 1.4) / 2 / Math.tan(cfg.fov / 2 * RAD), i;
      var bg = g.createRadialGradient(W / 2, Hh / 2, 0, W / 2, Hh / 2, Math.max(W, Hh) * 0.7); bg.addColorStop(0, '#181328'); bg.addColorStop(1, '#07070b'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
      function scr(c) { return [W / 2 + focal * c[0] / c[2], Hh / 2 - focal * c[1] / c[2]]; }
      function line(a, b) {
        var p = toCam(a[0], a[1], a[2]), q = toCam(b[0], b[1], b[2]), near = 0.15; if (p[2] < near && q[2] < near) return;
        if (p[2] < near || q[2] < near) { var t = (near - p[2]) / (q[2] - p[2]), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, near]; if (p[2] < near) p = m; else q = m; }
        var s1 = scr(p), s2 = scr(q); g.moveTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]);
      }
      g.strokeStyle = col; g.lineWidth = dpr; g.globalAlpha = 0.14; g.beginPath();
      for (i = -RX; i <= RX; i++) { line([i, FY, 0.2], [i, FY, WZ]); line([i, CY, 0.2], [i, CY, WZ]); }
      for (i = 1; i <= WZ; i++) { line([-RX, FY, i], [RX, FY, i]); line([-RX, CY, i], [RX, CY, i]); line([-RX, FY, i], [-RX, CY, i]); line([RX, FY, i], [RX, CY, i]); }
      g.stroke(); g.globalAlpha = 0.22; g.beginPath();
      for (i = -RX; i <= RX; i++) line([i, FY, WZ], [i, CY, WZ]);
      for (i = 0; i <= 6; i++) line([-RX, FY + i, WZ], [RX, FY + i, WZ]);
      g.stroke(); g.globalAlpha = 0.6; g.lineWidth = 2 * dpr; g.beginPath();
      line([-RX, FY, WZ], [RX, FY, WZ]); line([RX, FY, WZ], [RX, CY, WZ]); line([RX, CY, WZ], [-RX, CY, WZ]); line([-RX, CY, WZ], [-RX, FY, WZ]); g.stroke(); g.globalAlpha = 1;
      var at = function (x, y) { var w = wpos({ x: x, y: y }), c = toCam(w.x, w.y, WZ); return c[2] < 0.3 ? null : scr(c); }, u = focal * FR / WZ / TR;
      if (ctx.phase() === 'play' && !fin) targets.forEach(function (t) { var w = wpos(t), c = toCam(w.x, w.y, WZ); if (c[2] < 0.3) return; var s = scr(c); ball(g, s[0], s[1], focal * FR / c[2] * popK(t, now), col, dpr); });
      effects(g, now, at, u, col, dpr);
      var gap = (5 + recoil * 8) * dpr, ln = 9 * dpr, X = W / 2, Y = Hh / 2; recoil *= 0.82;                                        // כוונת
      [['rgba(0,0,0,0.6)', 5], ['#fff', 2.4]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1] * dpr; g.beginPath(); g.moveTo(X - gap - ln, Y); g.lineTo(X - gap, Y); g.moveTo(X + gap, Y); g.lineTo(X + gap + ln, Y); g.moveTo(X, Y - gap - ln); g.lineTo(X, Y - gap); g.moveTo(X, Y + gap); g.lineTo(X, Y + gap + ln); g.stroke(); });
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, 1.8 * dpr, 0, Math.PI * 2); g.fill();
      look.hint(g, W, Hh, dpr, 'מצב FPS: לוחצים כדי לנעול את העכבר · קליק שמאלי יורה', ctx.phase() === 'over' || fin);
    }
    return {
      state: function (s) { st = s; ctx.score(s.h[0], s.g[0]); if (ctx.role === 'spec') { specSide('h', s.h, s.hv); specSide('g', s.g, s.gv); } },
      status: function () {
        if (ctx.phase() !== 'play' || !st) return '';
        return (FPS ? 'מצב FPS · ' : '') + Math.max(0, Math.ceil((st.end - ctx.now()) / 1000)) + ' שניות';
      },
      frame: function () {
        var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, now = performance.now(), dpr = G.f.dpr;
        g.clearRect(0, 0, G.f.w, G.f.h);
        if (ctx.role !== 'spec' && st && ctx.phase() === 'play' && ctx.now() >= st.end && !fin) report(true);
        if (ctx.role !== 'spec' && !fin && now - sentAt > 1000 && ctx.phase() === 'play') report(false);
        if (ctx.role !== 'spec' && !fin && ctx.phase() === 'play' && now - vAt > 70) {          // הכוונת לצופים
          var cc = FPS ? aimedAt() : cur, ck = Math.round(cc[0]) + ',' + Math.round(cc[1]);
          if (ck !== vSent) { vSent = ck; vAt = now; ctx.send({ t: 'v', c: [Math.round(cc[0]), Math.round(cc[1])] }); }
        }
        if (ctx.role !== 'spec' && st && ctx.phase() === 'play' && !fin) { var sl = Math.ceil((st.end - ctx.now()) / 1000); if (sl <= 3 && sl > 0 && sl < beeped) { beeped = sl; ctx.sfx('tick'); } }
        if (ctx.role === 'spec' && st && (SP.h || SP.g) && (st.hv || st.gv)) { specFrame(g, G.f, c, now); return; }
        if (ctx.role === 'spec') {                // צופים (שרת ישן): שני פסי ניקוד
          var a = st ? st.h[0] : 0, b = st ? st.g[0] : 0, mx = Math.max(1000, a, b) * 1.1;
          [[ctx.names.host, a, c.host, st ? st.h[1] : 0, 0.3], [ctx.names.guest, b, c.guest, st ? st.g[1] : 0, 0.62]].forEach(function (r) {
            var y = G.f.h * r[4], w = G.f.w * 0.84, x = G.f.w * 0.08, hgt = G.f.h * 0.14;
            rrect(g, x, y, w, hgt, hgt / 2); g.fillStyle = '#14141a'; g.fill();
            rrect(g, x, y, Math.max(hgt, w * r[1] / mx), hgt, hgt / 2); g.fillStyle = r[2]; g.fill();
            g.fillStyle = '#fff'; g.font = '900 ' + Math.round(hgt * 0.42) + 'px Unbounded, Heebo, sans-serif'; g.textBaseline = 'middle';
            g.textAlign = 'left'; g.fillText(String(r[1]), x + hgt * 0.4, y + hgt / 2);
            g.textAlign = 'right'; g.font = '800 ' + Math.round(hgt * 0.36) + 'px Heebo, sans-serif'; g.fillText(r[0] + ' · ' + r[3] + ' פגיעות', x + w - hgt * 0.4, y + hgt / 2);
          });
          return;
        }
        var col = ctx.role === 'host' ? c.host : c.guest, bx = G.x0, by = G.y0, bw = AW * S, bh = AH * S;
        g.save();
        if (FPS) { bx = by = 0; bw = G.f.w; bh = G.f.h; drawFps(g, G.f, col, now); }
        else {
          // רקע: לוח כהה עם רשת עדינה ותאורה מהמרכז
          rrect(g, bx, by, bw, bh, 18 * dpr);
          var bg = g.createRadialGradient(bx + bw / 2, by + bh / 2, 0, bx + bw / 2, by + bh / 2, Math.max(AW, AH) * S * 0.7);
          bg.addColorStop(0, '#161624'); bg.addColorStop(1, '#0a0a10'); g.fillStyle = bg; g.fill(); g.clip();
          g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1; g.beginPath();
          for (var gx = 50; gx < AW; gx += 50) { g.moveTo(bx + gx * S, by); g.lineTo(bx + gx * S, by + bh); }
          for (var gy = 50; gy < AH; gy += 50) { g.moveTo(bx, by + gy * S); g.lineTo(bx + bw, by + gy * S); }
          g.stroke();
          if (ctx.phase() === 'play' && !fin) targets.forEach(function (t) { ball(g, bx + t.x * S, by + t.y * S, TR * S * popK(t, now), col, dpr); });
          effects(g, now, function (x, y) { return [bx + x * S, by + y * S]; }, S, col, dpr);
        }
        if (st && ctx.phase() === 'play') {                     // הזמן שנשאר: פס דק למעלה
          var left = Math.max(0, Math.min(1, (st.end - ctx.now()) / 15000));
          g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(bx, by, bw, 6 * dpr); g.fillStyle = left < 0.2 ? '#ff5d5d' : col; g.fillRect(bx, by, bw * left, 6 * dpr);
        }
        g.restore();
        if (!FPS) { rrect(g, bx, by, bw, bh, 18 * dpr); g.strokeStyle = c.line; g.lineWidth = 2; g.stroke(); }
        // ניקוד (עולה בהדרגה) וקומבו
        shown += (score - shown) * 0.2; if (Math.abs(score - shown) < 1) shown = score;
        g.direction = 'ltr'; g.fillStyle = '#fff'; g.font = '900 ' + Math.round(40 * S) + 'px Unbounded, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(String(Math.round(shown)), bx + 22 * S, by + 22 * S);
        if (combo > 1) {
          var ck = Math.min(1, (now - lastHit) / 200), cs = 1 + 0.35 * (1 - ck);
          g.font = '900 ' + Math.round(24 * S * cs) + 'px Unbounded, sans-serif'; g.fillStyle = col; g.fillText('x' + combo, bx + 22 * S, by + 72 * S);
        }
        g.direction = 'inherit';
        if (fin && ctx.phase() !== 'over') { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.mute; g.font = '800 ' + Math.round(30 * S) + 'px Heebo, sans-serif'; g.fillText('מחכים ליריב…', bx + bw / 2, by + bh / 2); }
      },
      destroy: function () { cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove); if (look) look.destroy(); },
    };
  }

  var GAMES = { c4: C4, pong: Pong, aim: Aim };

  /* ───────── צלילים (duel-sound.js) ───────── */
  function sfx(kind, o) { if (window.DuelSound) window.DuelSound.play(kind, o); }
  var NOLOOP = { set: function () {}, stop: function () {} };

  /* ───────── חגיגה על המסך: קונפטי וזיקוקים לניצחון, גשם אפור להפסד ───────── */
  function Party(cv, kind, cols) {
    var t0 = performance.now(), bits = [], sparks = [], rain = [], shots = [], fed = false, i;
    if (kind === 'lose') for (i = 0; i < 70; i++) rain.push({ x: Math.random(), y: Math.random(), l: 0.04 + Math.random() * 0.07, v: 0.7 + Math.random() * 0.6 });
    else for (i = 0; i < 9; i++) shots.push(0.15 + i * 0.62 + Math.random() * 0.3);
    function paper(x, y, vx, vy) { bits.push({ x: x, y: y, vx: vx, vy: vy, a: Math.random() * 6.3, w: 3 + Math.random() * 9, s: 0.008 + Math.random() * 0.009, r: 0.45 + Math.random() * 0.6, c: cols[Math.floor(Math.random() * cols.length)], p: Math.random() * 6.3, round: Math.random() < 0.25 }); }
    return function (dt) {
      var f = fitCanvas(cv), g = cv.getContext('2d'), t = (performance.now() - t0) / 1000, U = Math.min(f.w, f.h), W = f.w / U, H = f.h / U, i;
      g.clearRect(0, 0, f.w, f.h);
      dt = Math.min(0.05, dt);
      if (kind === 'lose') {
        g.strokeStyle = 'rgba(170,185,215,0.3)'; g.lineWidth = 1.5 * f.dpr; g.beginPath();
        rain.forEach(function (d) { d.y += d.v * dt; if (d.y > 1.1) { d.y = -0.1; d.x = Math.random(); } var x = d.x * f.w, y = d.y * f.h; g.moveTo(x, y); g.lineTo(x - d.l * U * 0.12, y + d.l * U); });
        g.stroke(); return;
      }
      // שני תותחים מהצדדים, ואחר כך קונפטי שיורד מלמעלה
      if (!fed) { fed = true; for (i = 0; i < 90; i++) { var s = i % 2 ? 1 : -1, sp = 0.9 + Math.random() * 1.5, an = 0.75 + Math.random() * 0.6; paper(s > 0 ? -0.02 : W + 0.02, H * 0.95, Math.cos(an) * sp * s, -Math.sin(an) * sp); } }
      if (t < 7 && Math.random() < dt * 34) paper(Math.random() * W, -0.04, (Math.random() - 0.5) * 0.2, 0.1);
      while (shots.length && t > shots[0]) {
        shots.shift(); var cx = W * (0.14 + Math.random() * 0.72), cy = H * (0.12 + Math.random() * 0.4), col = cols[Math.floor(Math.random() * cols.length)], n = 46;
        for (i = 0; i < n; i++) { var q = i / n * 6.283, v = (0.36 + Math.random() * 0.1) * (i % 3 ? 1 : 0.55); sparks.push({ x: cx, y: cy, vx: Math.cos(q) * v, vy: Math.sin(q) * v, t: 0, l: 0.8 + Math.random() * 0.5, c: i % 3 ? col : '#ffffff' }); }
      }
      g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
      sparks = sparks.filter(function (p) { p.t += dt; return p.t < p.l; });
      sparks.forEach(function (p) {
        var d = Math.exp(-2.2 * dt); p.vx *= d; p.vy = p.vy * d + 0.22 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = 1 - p.t / p.l; g.strokeStyle = p.c; g.lineWidth = 0.006 * U; g.beginPath(); g.moveTo(p.x * U, p.y * U); g.lineTo((p.x - p.vx * 0.05) * U, (p.y - p.vy * 0.05) * U); g.stroke();
      });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      bits = bits.filter(function (p) { return p.y < H + 0.1; });
      bits.forEach(function (p) {
        var d = Math.exp(-1.7 * dt); p.vx *= d; p.vy = p.vy * d + 0.62 * dt; p.a += p.w * dt; p.p += dt * 3; p.x += (p.vx + Math.sin(p.p) * 0.09) * dt; p.y += p.vy * dt;
        g.save(); g.translate(p.x * U, p.y * U); g.rotate(p.a * 0.4); g.scale(1, Math.cos(p.a)); g.fillStyle = p.c; var s = p.s * U;
        if (p.round) { g.beginPath(); g.arc(0, 0, s, 0, 6.3); g.fill(); } else g.fillRect(-s, -s * p.r, s * 2, s * 2 * p.r);
        g.restore();
      });
    };
  }
  var TROPHY = '<svg class="dg-cup" viewBox="0 0 120 120" aria-hidden="true"><path class="h" d="M30 24H12c0 24 8 38 26 42l-3-9c-9-3-14-11-15-24h11zM90 24h18c0 24-8 38-26 42l3-9c9-3 14-11 15-24H89z"/>' +
    '<path class="b" d="M28 14h64c0 34-4 58-26 64v12h14v10H40V90h14V78C32 72 28 48 28 14z"/><path class="s" d="M38 20h9c0 22 2 38 9 48-13-6-18-22-18-48z"/><path class="b" d="M32 100h56v10H32z"/><path class="t" d="M60 27l5.3 10.8 11.9 1.7-8.6 8.4 2 11.800L60 54.100l-10.6 5.6 2-11.8-8.6-8.4 11.9-1.700z"/></svg>';
  var ICON_VOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5h4l5-4.5v14l-5-4.5H3z"/><path class="w1" d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4l-1.4-1.4a2.5 2.5 0 0 0 0-3.6z"/><path class="w2" d="M18.3 6a8.5 8.5 0 0 1 0 12l-1.4-1.4a6.5 6.5 0 0 0 0-9.2z"/><path class="x" d="M15 9.4l1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1z"/></svg>';
  var ICON_FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v2.5H6.5V10H4zM14 4h6v6h-2.5V6.5H14zM4 14h2.5v3.5H10V20H4zM17.5 14H20v6h-6v-2.5h3.5z"/></svg>';
  var ICON_SMALL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4H10v6H4V7.5h3.5zM14 4h2.5v3.5H20V10h-6zM4 14h6v6H7.500v-3.500H4zM14 14h6v2.500h-3.500V20H14z"/></svg>';

  /* ───────── הקרב עצמו: הגלגל, החיבור, הספירה, המשחק והתוצאה ─────────
     opts: { el, match, role: 'host'|'guest'|'spec', tok, names: {host, guest}, offset (ms: זמן השרת פחות הזמן כאן), mute, onEnd(result) } */
  function mount(opts) {
    var el = opts.el, m = opts.match, role = opts.role || 'spec';
    var names = opts.names || { host: 'GalGM', guest: m.name || 'צופה' };
    var offset = opts.offset || 0, phase = 'wait', phaseAt = 0, info = null, ws = null, closed = false, game = null, lastCount = -1, retry = 0, askOn = false;
    var loops = [], party = null, overAt = 0, shownRes = false;
    el.innerHTML =
      '<div class="dg' + (role === 'spec' ? ' is-spec' : '') + '"><div class="dg-top"><div class="dg-p is-host"><span class="dg-n">' + esc(names.host) + '</span><b class="dg-s" data-s="h">0</b></div>' +
      '<div class="dg-mid"><span class="dg-game"></span><span class="dg-status"></span></div>' +
      '<div class="dg-p is-guest"><b class="dg-s" data-s="g">0</b><span class="dg-n">' + esc(names.guest) + '</span></div>' + (role === 'spec' ? '' : '<button class="dg-full" type="button" aria-label="מסך מלא" title="מסך מלא (F)">' + ICON_FULL + '</button>') +
      (opts.mute || !window.DuelSound || !window.DuelSound.volume ? '' : '<div class="dg-vol"><button class="dg-vb" type="button" aria-label="עוצמת הקול" title="עוצמת הקול" aria-expanded="false">' + ICON_VOL + '</button>' +
        '<div class="dg-vp" hidden><input class="dg-vr" type="range" min="0" max="100" step="1" aria-label="עוצמת הקול של המשחק"><button class="dg-vm" type="button"></button></div></div>') + '</div>' +
      '<div class="dg-stage"><canvas class="dg-wheel"></canvas><canvas class="dg-cv"></canvas><div class="dg-over" hidden></div><canvas class="dg-fx" hidden></canvas>' + '</div></div>';
    var q = function (s) { return el.querySelector(s); };
    if (m.game === 'c4') [].forEach.call(el.querySelectorAll('.dg-s'), function (x) { x.hidden = true; });
    var box = q('.dg'), wheel = q('.dg-wheel'), cv = q('.dg-cv'), over = q('.dg-over'), fxcv = q('.dg-fx'), statusEl = q('.dg-status'), gameEl = q('.dg-game'), fullB = q('.dg-full'), unit = m.game === 'race' ? '%' : '';
    if (role !== 'spec') box.addEventListener('contextmenu', function (e) { e.preventDefault(); });      // קליק ימני בטעות באמצע משחק: בלי תפריט של הדפדפן
    var now = function () { return Date.now() + offset; };
    var ctx = {
      canvas: cv, role: role, pov: role === 'spec' ? opts.pov || null : null, seed: m.seed >>> 0, map: m.map | 0, device: m.device, names: names, now: now,
      phase: function () { return phase; },
      send: function (o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); },
      score: function (a, b) { q('[data-s="h"]').textContent = a + unit; q('[data-s="g"]').textContent = b + unit; },
      sfx: function (k, o) { if (!opts.mute) sfx(k, o); },
      loop: function (k) { if (opts.mute || role === 'spec' || !window.DuelSound || phase === 'over') return NOLOOP; var h = window.DuelSound.loop(k); loops.push(h); return h; },
    };
    if (GAMES[m.game]) game = GAMES[m.game](ctx);
    /* ── עוצמת הקול: כפתור רמקול למעלה, פס להנמכה וכפתור השתקה ── */
    var volBox = q('.dg-vol');
    if (volBox) {
      box.classList.add('has-vol');
      var vb = q('.dg-vb'), vp = q('.dg-vp'), vr = q('.dg-vr'), vm = q('.dg-vm');
      var volShow = function () {
        var o = window.DuelSound.volume(), off = o.m || o.v === 0;
        vr.value = Math.round(o.v * 100); vr.style.setProperty('--p', Math.round(o.v * 100) + '%');
        vb.classList.toggle('is-off', off); vb.classList.toggle('is-low', !off && o.v < 0.5);
        vm.textContent = o.m ? 'להחזיר את הקול' : 'השתקה'; vm.setAttribute('aria-pressed', o.m ? 'true' : 'false');
        vb.setAttribute('aria-label', off ? 'הקול מושתק' : 'עוצמת הקול');
      };
      var volOpen = function (on) { vp.hidden = !on; vb.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      vb.addEventListener('click', function (e) { e.stopPropagation(); volOpen(vp.hidden); });
      vr.addEventListener('input', function () { window.DuelSound.volume(vr.value / 100, false); volShow(); });
      vm.addEventListener('click', function () { var o = window.DuelSound.volume(); window.DuelSound.volume(o.m && o.v === 0 ? 0.6 : null, !o.m); volShow(); });
      var volAway = function (e) { if (!vp.hidden && !volBox.contains(e.target)) volOpen(false); };
      document.addEventListener('pointerdown', volAway, true);
      volBox.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { volOpen(false); vb.focus(); } });
      volShow();
    }
    /* ── צופים באתר: כפתורים לבחור על מי מסתכלים (opts.pick) ── */
    var POVS = { sniper: [['host'], ['guest'], ['', 'מבט על']], race: [['', 'שניהם'], ['host'], ['guest'], ['top', 'מבט על']], aim: [['', 'שניהם'], ['host'], ['guest']] }[m.game];
    var povBar = null;
    if (role === 'spec' && opts.pick && POVS) {
      ctx.pick = true; povBar = document.createElement('div'); povBar.className = 'dg-pov'; povBar.setAttribute('role', 'group'); povBar.setAttribute('aria-label', 'על מי מסתכלים');
      povBar.innerHTML = POVS.map(function (p) { return '<button type="button" data-pov="' + p[0] + '" class="is-' + (p[0] || 'all') + '"' + ((ctx.pov || '') === p[0] ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(p[1] || names[p[0]]) + '</button>'; }).join('');
      q('.dg-stage').appendChild(povBar);
      povBar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        ctx.pov = b.dataset.pov || null;
        [].forEach.call(povBar.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        b.blur();
      });
    }
    function quiet() { loops.forEach(function (h) { h.stop(); }); loops = []; }

    /* ── מסך מלא: באייפון אין מסך מלא אמיתי, אז המשחק פשוט תופס את כל הדף ── */
    var wide = false;
    function setWide(on) {
      wide = on; box.classList.toggle('is-full', on); document.documentElement.classList.toggle('dg-lock', on);
      fullB.innerHTML = on ? ICON_SMALL : ICON_FULL; fullB.setAttribute('aria-label', on ? 'יציאה ממסך מלא' : 'מסך מלא'); fullB.title = (on ? 'יציאה ממסך מלא' : 'מסך מלא') + ' (F)';
    }
    function toggleFull() {
      if (wide) { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); setWide(false); return; }
      setWide(true);
      try { var p = box.requestFullscreen && box.requestFullscreen(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    function fsChange() { if (!document.fullscreenElement && wide) setWide(false); }
    function fsKey(e) { if (key(e) === 'f' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) { e.preventDefault(); toggleFull(); } }
    function sayGo() { if (role === 'host' && phase === 'ask' && ws && ws.readyState === 1) { ws.send(JSON.stringify({ t: 'go' })); ctx.sfx('tap'); } }
    function goKey(e) { if (role === 'host' && phase === 'ask' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); sayGo(); } }
    over.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.dg-ask-b')) sayGo(); });
    window.addEventListener('keydown', goKey);
    if (fullB) { fullB.addEventListener('click', function () { toggleFull(); fullB.blur(); }); document.addEventListener('fullscreenchange', fsChange); window.addEventListener('keydown', fsKey); }

    function showOver(html) { over.hidden = !html; over.innerHTML = html || ''; }
    function resultHtml(r) {
      var me = role === 'spec' ? null : role, txt, cls, win = r.winner !== 'draw' && (!me || r.winner === me);
      if (r.winner === 'draw') { txt = 'תיקו'; cls = 'is-draw'; }
      else if (!me) { txt = esc(names[r.winner]) + ' ניצח'; cls = 'is-win is-' + r.winner; }
      else { txt = win ? 'ניצחת!' : 'הפסדת'; cls = (win ? 'is-win' : 'is-lose') + ' is-' + r.winner; }
      var note = r.forfeit ? '<p class="dg-note">' + esc(names[r.forfeit]) + ' התנתק</p>' : '';
      var side = function (k, v) { return '<span class="dg-fs is-' + k + (r.winner === k ? ' is-first' : '') + '"><i>' + esc(names[k]) + '</i>' + (m.game === 'c4' ? '' : '<b>' + v + unit + '</b>') + '</span>'; };
      return '<div class="dg-res ' + cls + '">' + (win ? '<div class="dg-rays"></div>' + TROPHY : '') + '<span class="dg-res-t">' + txt + '</span><div class="dg-final">' + side('host', r.sh) + '<em></em>' + side('guest', r.sg) + '</div>' + note + '</div>';
    }
    /* ── הגרלת המפה: התמונות של כל המפות, הסימון קופץ ביניהן ונעצר על המפה שיצאה (m.map, מהשרת). אותו דבר אצל שניהם ובשידור ── */
    var DS = window.DuelShared || {}, maps = DS.mapNames && DS.mapNames[m.game], mapT = maps ? DS.mapMs(m.game) : 0, ROLL = 3300, mapOn = false, mapCards = null, hop = -1, mapDone = false;
    var mapPics = (maps || []).map(function (n, i) { var im = new Image(); im.src = new URL('maps/' + m.game + '-' + i + '.webp', document.baseURI).href; return im.src; });
    function mapScreen(t, left) {                               // t = כמה זמן עבר מאז שהגלגל נגמר, left = מספר בספירה (או 0)
      var win = (m.map | 0) % maps.length;
      if (!mapOn) {
        mapOn = true; showOver('<div class="dg-maps n' + maps.length + '"><div class="dg-mrow">' + maps.map(function (n, i) { return '<figure class="dg-map"><span class="dg-mpic"><img src="' + esc(mapPics[i]) + '" alt=""></span><figcaption>' + esc(n) + '</figcaption></figure>'; }).join('') + '</div><div class="dg-mtxt"><span>מגרילים מפה…</span><b></b></div></div>');
        over.classList.add('is-maps'); mapCards = over.querySelectorAll('.dg-map'); hop = -1; mapDone = false;
      }
      fitRes();
      var k = clamp01(t / ROLL), H = maps.length * Math.ceil(20 / maps.length) + win, at = Math.min(H, Math.floor((H + 1) * (1 - Math.pow(1 - k, 2.5))));
      if (at !== hop) { hop = at; [].forEach.call(mapCards, function (c, i) { c.classList.toggle('is-at', i === at % maps.length); }); if (t < ROLL) ctx.sfx('wheel', { v: 1.6, gap: 45 }); }
      if (t >= ROLL + 150 && !mapDone) {
        mapDone = true; over.querySelector('.dg-maps').classList.add('is-done'); mapCards[win].classList.add('is-win');
        over.querySelector('.dg-mtxt').innerHTML = '<span>המפה שתשוחק היא</span><b>' + esc(maps[win]) + '</b>'; if (t < ROLL + 1500) ctx.sfx('picked');
      }
      if (left && left !== lastCount) {
        lastCount = left; ctx.sfx('tick'); var o = mapCards[win].querySelector('.dg-mnum'); if (o) o.remove();
        mapCards[win].querySelector('.dg-mpic').insertAdjacentHTML('afterend', '<i class="dg-mnum">' + left + '</i>'); over.classList.toggle('is-out', left === 1);      // ב-1 המסך נמס והמשחק נחשף
      }
    }
    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function mapsOff() { if (mapOn) { mapOn = false; over.classList.remove('is-maps', 'is-out'); showOver(''); } }
    function fitRes() { var b = over.getBoundingClientRect(); over.style.setProperty('--u', Math.min(b.width, b.height * 1.15) / 100 + 'px'); }
    function reveal(r) {
      shownRes = true; showOver(resultHtml(r)); over.classList.add('is-res');
      var won = r.winner === role, c = colors(), wc = r.winner === 'host' ? c.host : c.guest;
      if (role !== 'spec') ctx.sfx(r.winner === 'draw' ? 'draw' : won ? 'win' : 'lose');
      if (r.winner !== 'draw') { fxcv.hidden = false; party = Party(fxcv, role !== 'spec' && !won ? 'lose' : 'win', [wc, '#ffd23f', '#ffffff', '#2fd4ff', wc, '#5ee08a']); }
    }
    function onInfo(i) {
      info = i;
      var prev = phase; phase = i.phase; phaseAt = i.at;
      if (phase !== 'ask' && askOn) { askOn = false; over.classList.remove('is-ask'); showOver(''); }
      if (phase === 'over' && prev !== 'over' && i.result) {
        overAt = performance.now() + (i.result.forfeit || m.game === 'aim' ? 250 : m.game === 'c4' ? 1500 : 1000);      // רגע לראות את הסוף לפני התוצאה
        quiet();
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        if (opts.onEnd) opts.onEnd(i.result);
      }
      if (phase === 'play' && prev !== 'play') ctx.sfx('go');
    }
    function connect() {
      if (closed) return;
      ws = new WebSocket(ARENA + '/room/' + m.id + (opts.tok ? '?t=' + opts.tok : ''));
      ws.onmessage = function (e) {
        var x; try { x = JSON.parse(e.data); } catch (er) { return; }
        if (x.now) offset = x.now - Date.now();
        if (x.t === 'info') onInfo(x);
        else if (x.t === 's' && game) game.state(x.s);
      };
      ws.onopen = function () { retry = 0; };
      ws.onclose = function () { if (!closed && phase !== 'over') setTimeout(connect, Math.min(5000, 500 * Math.pow(2, retry++))); };
    }
    // מתחברים לחדר רק כשהגלגל כמעט נעצר (צופים ב-OBS מתחברים רק לקרב שמתנהל)
    var connectAt = (m.spin_at || 0) + (opts.noWheel ? 0 : WHEEL_MS + mapT - 2500);
    var last = performance.now(), raf = 0, peg = -1, picked = false;
    function frame(t) {
      var dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); last = t;
      var n = now(), sinceSpin = n - (m.spin_at || 0);
      var showWheel = sinceSpin < WHEEL_MS && phase === 'wait' && !opts.noWheel, showMaps = maps && ((phase === 'wait' && sinceSpin >= WHEEL_MS && sinceSpin < WHEEL_MS + mapT) || (phase === 'count' && (mapOn || sinceSpin < WHEEL_MS + mapT + 5000)));
      if (!showMaps) mapsOff();
      wheel.hidden = !showWheel; cv.hidden = showWheel;
      if (povBar) povBar.hidden = phase !== 'play';          // הכפתורים רק בזמן המשחק (לא על הגרלת המפה והתוצאה)
      if (showWheel) {
        var pg = window.DuelWheel.draw(wheel, m.wheel && m.wheel.length ? m.wheel : [m.game], m.game, m.seed >>> 0, sinceSpin, LABELS), landed = sinceSpin > window.DuelWheel.SPIN_MS;
        if (role !== 'spec') { if (pg !== peg && peg >= 0 && !landed) ctx.sfx('wheel', { gap: 45 }); if (landed && !picked) { picked = true; ctx.sfx('picked'); } }
        peg = pg;
        gameEl.textContent = landed ? (LABELS[m.game] || m.game) : '1V1';
        statusEl.textContent = landed ? 'יצא: ' + (LABELS[m.game] || m.game) : 'מגרילים משחק…';
        if (!over.hidden) showOver('');
      } else {
        if (!ws && !opts.noNet && n >= connectAt) connect();
        gameEl.textContent = LABELS[m.game] || m.game;
        if (game) game.frame(dt);
        if (showMaps) {
          var mleft = phase === 'count' ? Math.max(1, Math.ceil((phaseAt - n) / 1000)) : 0;
          mapScreen(sinceSpin - WHEEL_MS, mleft); statusEl.textContent = mleft ? 'מתחילים' : mapDone ? 'מפה: ' + maps[(m.map | 0) % maps.length] : 'מגרילים מפה…';
        } else if (phase === 'wait') {
          var here = info ? info.here : { host: false, guest: false };
          var who = !here.host ? names.host : !here.guest ? names.guest : '';
          statusEl.textContent = who ? 'מחכים ל-' + who + '…' : 'מתחילים…';
          showOver(who ? '<div class="dg-wait"><span class="dg-spin"></span>מחכים ל-' + esc(who) + '</div>' : '');
        } else if (phase === 'ask') {                         // הגלגל נגמר: המשחק מתחיל רק כש-GalGM לוחץ "אני מוכן"
          statusEl.textContent = role === 'host' ? 'מוכן?' : 'מחכים ש-' + names.host + ' יהיה מוכן';
          if (!askOn) {
            askOn = true; lastCount = -1;
            var mp = maps ? '<span class="dg-ask-m">מפה: ' + esc(maps[(m.map | 0) % maps.length]) + '</span>' : '';
            showOver(role === 'host' ?
              '<div class="dg-ask"><span class="dg-ask-g">' + esc(LABELS[m.game] || m.game) + '</span>' + mp + '<button class="dg-ask-b" type="button">אני מוכן</button><span class="dg-ask-k">או מקש רווח</span></div>' :
              '<div class="dg-ask"><span class="dg-ask-g">' + esc(LABELS[m.game] || m.game) + '</span>' + mp + '<div class="dg-wait"><span class="dg-spin"></span>מחכים ש-' + esc(names.host) + ' יהיה מוכן</div></div>');
            over.classList.add('is-ask');
          }
        } else if (phase === 'count') {
          var left = Math.max(1, Math.ceil((phaseAt - n) / 1000));
          if (left !== lastCount) { lastCount = left; ctx.sfx('tick'); showOver('<div class="dg-count">' + left + '</div>'); }
          statusEl.textContent = 'מתחילים';
        } else if (phase === 'play') {
          statusEl.textContent = game && game.status ? game.status() : '';
          if (!over.hidden) showOver('');
        } else if (phase === 'over' && info && info.result) {
          statusEl.textContent = 'נגמר';
          if (!shownRes) { if (!over.hidden) showOver(''); if (performance.now() >= overAt) reveal(info.result); }
          if (shownRes) fitRes();
          if (party) party(dt);
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    // החיבור לא תלוי בציור (לשונית ברקע עוצרת את הציור, אבל השחקן עדיין צריך להיות מחובר)
    var poke = setInterval(function () { if (!ws && !opts.noNet && now() >= connectAt) connect(); }, 500);
    return {
      destroy: function () {
        closed = true; clearInterval(poke); cancelAnimationFrame(raf); if (ws) try { ws.close(); } catch (e) {} if (game && game.destroy) game.destroy(); quiet();
        if (wide) toggleFull();
        if (volBox) document.removeEventListener('pointerdown', volAway, true);
        document.removeEventListener('fullscreenchange', fsChange); window.removeEventListener('keydown', fsKey); window.removeEventListener('keydown', goKey); el.innerHTML = '';
      },
      phase: function () { return phase; },
    };
  }

  // המשחקים בקובץ השני (duel-games2.js) נרשמים כאן
  window.Duel = { mount: mount, labels: LABELS, WHEEL_MS: WHEEL_MS, arena: ARENA, sfx: sfx, games: GAMES,
    h: { fitCanvas: fitCanvas, rrect: rrect, colors: colors, rng: rng, esc: esc, key: key, mouseLook: mouseLook, pongCore: pongCore } };
})();
