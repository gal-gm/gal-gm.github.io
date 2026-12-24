/* ============================================================
   גלגל המזל של GalGM: ציור על canvas + סיבוב. משותף לשכבה ב-OBS (wheel-overlay.js) ולדף המודים (mods-wheel.js).
   אותו סגנון כמו גלגל המשחקים (duel-wheel.js). הפנים עם השמות, המסגרת, המרכז והמחוג מצוירים פעם אחת, ואחר כך רק מסובבים ומניחים אותם.
   השרת מגריל את הזוכה (win) ואיפה בתוך הפלח המחוג עוצר (off). כל מסך מתחיל מהזווית שהוא נמצא בה ונוחת בדיוק שם.
   window.GMWheel = { create(canvas, { scale }) → view }
     view.set(items)              האפשרויות (מערך של טקסטים) כשאין סיבוב
     view.spin(spin, offset, ms)  סיבוב מהשרת: { id, at, items, win, off }. offset = זמן השרת פחות זמן המחשב
     view.idle(on)                סיבוב איטי כשמחכים
     view.run(on)                 כבוי = לא מצייר כלום (כשהגלגל לא על המסך)
     view.onTick(fn) / onDone(fn) כל פעם שהמחוג עובר פלח / כשנעצר (מקבל את הטקסט של הזוכה)
     view.current()               מה מתחת למחוג עכשיו
     view.destroy()
   ============================================================ */
(function () {
  'use strict';
  // המידות כחלק מרוחב הקנבס: R = רדיוס הפנים, RO = המסגרת, DY = כמה המרכז נמוך מהאמצע (מקום למחוג)
  var TAU = Math.PI * 2, R = 0.386, RO = 0.437, DY = 0.021, NB = 28;
  var LOGO = 'M9 0H73L93 30L113 0H126V55L117 64H113V24L93 54L73 24V64H60V13H13V51H39V40H26V27H52V64H0V9Z';
  // [כהה ליד המרכז, חזק ליד השפה, בהיר לקו שבשפה]. שכנים תמיד שונים
  var PAL = [['#2b0f66', '#8b4dff', '#d3b8ff'], ['#5e0a38', '#ea2f7f', '#ffb0d0'], ['#1f1a63', '#5b56ee', '#c3c5ff'], ['#480d5c', '#c03adf', '#f0b8ff'], ['#24104f', '#6d35d9', '#c9b0ff'], ['#5c0a1e', '#e2355a', '#ffb3c0'], ['#10205e', '#2f6bff', '#9cc0ff'], ['#3a1266', '#a04bf0', '#e0c0ff']];
  var FONT = "Heebo, 'Segoe UI', sans-serif";
  function colorsFor(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(PAL[i % PAL.length]);
    if (n > 1 && n % PAL.length === 1) out[n - 1] = PAL[3];          // האחרון לא באותו צבע כמו הראשון
    return out;
  }
  var easeOut = function (p) { return 1 - Math.pow(1 - p, 4); };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mod(a, m) { return ((a % m) + m) % m; }
  function back(k) { k = clamp(k, 0, 1) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; }
  // תמונות עזר מצוירות במעבד (willReadFrequently): ציור חד-פעמי בכרטיס המסך היה תוקע חצי שנייה בפעם הראשונה
  function pen(c) { return c.getContext('2d', { willReadFrequently: true }); }
  function layer(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h || w)); return c; }

  function create(cv, opts) {
    opts = opts || {};
    var ctx = cv.getContext('2d');
    var items = [], angle = 0, idleOn = false, sp = null, last = performance.now(), raf = 0, dead = false, off = false, seen = true;
    var tickFn = null, doneFn = null, lastIdx = -1, winAt = 0, winIdx = -1, bits = [], bend = 0, vel = 0, lastPeg = 0, run = 0;
    var S = 0, face = null, faceKey = '', parts = null, dirty = true;

    function list() { return sp ? sp.items : items; }
    function seg() { return TAU / Math.max(1, list().length); }
    function idxAt(a) { var n = list().length; return n ? Math.floor(mod(-a, TAU) / seg()) % n : -1; }
    function pegs(n) { return n > 48 ? 48 : Math.max(1, n) * Math.max(1, Math.ceil(16 / Math.max(1, n))); }

    function size() {
      if (!dirty) return; dirty = false;
      var w = clamp(Math.round((cv.offsetWidth || cv.width) * Math.min(2, window.devicePixelRatio || 1) * (opts.scale ? opts.scale() : 1)), 50, 1600);
      if (Math.abs(w - S) < 2 && S) return; S = w; cv.width = cv.height = S; face = null; parts = null;
    }

    function grad(g, r0, r1, a) { var z = g.createRadialGradient(0, 0, r0, 0, 0, r1); a.forEach(function (q) { z.addColorStop(q[0], q[1]); }); return z; }
    function lin(g, y0, y1, a) { var z = g.createLinearGradient(0, y0, 0, y1); a.forEach(function (q) { z.addColorStop(q[0], q[1]); }); return z; }

    /* ── הפנים: הפלחים והשמות. מצוירים פעם אחת ── */
    function paint(L) {
      var n = L.length, r = R * S, D = Math.ceil(r * 2) + 2, c = layer(D), g = pen(c), sg = TAU / Math.max(1, n), cols = colorsFor(n), i, a; g.translate(D / 2, D / 2);
      if (!n) { g.fillStyle = grad(g, 0, r, [[0, '#120c26'], [1, '#2a1c55']]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
      var gr = PAL.map(function (q) { return grad(g, r * 0.12, r, [[0, q[0]], [0.24, q[0]], [0.86, q[1]], [1, q[1]]]); });
      for (i = 0; i < n; i++) { a = i * sg; g.beginPath(); if (n > 1) g.moveTo(0, 0); g.arc(0, 0, r, a, a + sg + (n > 1 ? 0.002 : 0)); g.closePath(); g.fillStyle = gr[PAL.indexOf(cols[i])]; g.fill(); }
      g.lineWidth = r * 0.02; for (i = 0; i < n; i++) { g.strokeStyle = cols[i][2]; g.globalAlpha = 0.55; g.beginPath(); g.arc(0, 0, r * 0.985, i * sg, (i + 1) * sg); g.stroke(); } g.globalAlpha = 1;
      if (n > 1) { g.beginPath(); for (i = 0; i < n; i++) { a = i * sg; g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.lineWidth = Math.max(0.7, r * (n <= 24 ? 0.016 : n <= 60 ? 0.38 / n : 0.005)); g.strokeStyle = 'rgba(8,4,20,0.6)'; g.stroke(); }
      if (n && n <= 90) {                                                                                 // השמות
        var hi = r * 0.9, lo = r * 0.25, max = hi - lo, fs = clamp(sg * 0.36, 0.032, 0.125) * r; g.textBaseline = 'middle'; g.textAlign = 'right'; g.lineJoin = 'round';
        for (i = 0; i < n; i++) {
          var t = String(L[i]), f = fs, m; g.direction = /[\u0590-\u05ff]/.test(t) ? 'rtl' : 'ltr'; g.font = '800 ' + f.toFixed(1) + 'px ' + FONT; m = g.measureText(t).width;
          if (m > max) { f = Math.min(fs, Math.max(fs * 0.5, r * 0.05, f * max / m * 0.98)); g.font = '800 ' + f.toFixed(1) + 'px ' + FONT; if (g.measureText(t).width > max) { while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; } }
          g.save(); g.rotate(i * sg + sg / 2); g.lineWidth = f * 0.17; g.strokeStyle = 'rgba(8,3,22,0.5)'; g.strokeText(t, hi, f * 0.06); g.fillStyle = '#ffffff'; g.fillText(t, hi, f * 0.04); g.restore();
        }
      }
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = grad(g, r * 0.9, r, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.42)']]); g.fill();      // המסגרת מצלה פנימה
      return c;
    }

    /* ── החלקים הקבועים, כדי שכל פריים יהיה העתקה פשוטה ── */
    function part(w, fn) { var c = layer(w * S), g = pen(c); g.translate(c.width / 2, c.height / 2); fn(g); return c; }
    function put(c, x, y) { ctx.drawImage(c, x - c.width / 2, y - c.height / 2); }
    function prepare() {
      var ro = RO * S, r = R * S, hr = r * 0.2, pw = S * 0.032, pl = S * 0.086;
      function ring(edge, glow) { return part(1, function (g) {
        g.fillStyle = grad(g, ro * 0.96, S * 0.478, [[0, 'rgba(' + glow + ',0.85)'], [1, 'rgba(' + glow + ',0)']]); g.beginPath(); g.arc(0, 0, S * 0.478, 0, TAU); g.fill();
        g.beginPath(); g.arc(0, 0, ro, 0, TAU); g.arc(0, 0, r * 0.97, 0, TAU, true); g.fillStyle = lin(g, -ro, ro, [[0, '#4a3b78'], [0.28, '#241a45'], [0.72, '#150e2c'], [1, '#372a60']]); g.fill();
        g.lineWidth = S * 0.0055; g.strokeStyle = edge; g.beginPath(); g.arc(0, 0, ro, 0, TAU); g.stroke(); g.lineWidth = S * 0.007; g.beginPath(); g.arc(0, 0, r + S * 0.002, 0, TAU); g.stroke();
      }); }
      function bulb(c) { return part(0.05, function (g) { var q = S * 0.0165; g.fillStyle = grad(g, 0, q * 1.4, [[0, c + '0.75)'], [0.55, c + '0.3)'], [1, c + '0)']]); g.beginPath(); g.arc(0, 0, q * 1.4, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, S * 0.0068, 0, TAU); g.fill(); }); }
      function hub(edge) { return part(R * 0.2 * 2.9, function (g) {
        g.fillStyle = grad(g, hr, hr * 1.36, [[0, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(0, 0, hr * 1.36, 0, TAU); g.fill(); g.fillStyle = '#0d0a16'; g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fill();
        g.lineWidth = hr * 0.11; g.strokeStyle = lin(g, -hr, hr, [[0, '#ffffff'], [0.4, edge], [1, edge]]); g.stroke(); var k = hr * 1.12 / 126; g.scale(k, k); g.translate(-63, -32); g.fillStyle = '#fff'; g.fill(new Path2D(LOGO));
      }); }
      return { ring: ring('#a877ff', '139,77,255'), ringW: ring('#ffe9a8', '255,190,60'), bulb: bulb('rgba(168,119,255,'), bulbW: bulb('rgba(255,210,63,'), hub: hub('#a877ff'), hubW: hub('#ffd23f'),
        ptr: part(0.3, function (g) {                                                                     // המחוג. הציר שלו באמצע התמונה
          function shape(dy) { g.beginPath(); g.moveTo(-pw, dy - S * 0.012); g.arc(0, dy - S * 0.012, pw, Math.PI, 0); g.quadraticCurveTo(pw * 0.7, dy + pl * 0.45, 0, dy + pl); g.quadraticCurveTo(-pw * 0.7, dy + pl * 0.45, -pw, dy - S * 0.012); g.closePath(); }
          shape(S * 0.007); g.fillStyle = 'rgba(0,0,0,0.42)'; g.fill(); shape(0); g.fillStyle = lin(g, -pw, pl, [[0, '#fff3c4'], [0.35, '#ffd23f'], [1, '#e08a0c']]); g.fill(); g.lineWidth = S * 0.005; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#5b3a00'; g.beginPath(); g.arc(0, -S * 0.012, pw * 0.36, 0, TAU); g.fill();
        }) };
    }

    function slice(i, sg) { ctx.beginPath(); if (sg < TAU) ctx.moveTo(0, 0); ctx.arc(0, 0, R * S, i * sg, (i + 1) * sg); ctx.closePath(); }
    function flat() { ctx.setTransform(1, 0, 0, 1, S / 2, S / 2 + DY * S); }
    function plane() { flat(); ctx.rotate(-Math.PI / 2 + angle); }

    function draw(now, dt) {
      size(); var L = list(), n = L.length, sg = seg(), hi = winIdx, u = hi >= 0 ? (now - winAt) / 1000 : 0, i, a, k, key = S + '|' + (document.fonts && document.fonts.status) + '|' + L.join('\n');
      if (!face || faceKey !== key) { face = paint(L); faceKey = key; } if (!parts) parts = prepare();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, S, S);

      // המסגרת ואז הפנים. בסיבוב מהיר: כמה ציורים מוסטים זה על זה = טשטוש תנועה, כמו במצלמה
      flat(); put(parts.ring, 0, 0); if (hi >= 0) { ctx.globalAlpha = clamp(u * 4, 0, 1); put(parts.ringW, 0, 0); ctx.globalAlpha = 1; }
      var h = face.width / 2, av = Math.abs(vel), wide = clamp((av - 2) / 5, 0, 1) * av * 0.0085, m = wide > 0.003 ? Math.min(10, 2 + Math.ceil(wide * R * S / 4)) : 1; plane();
      if (m > 1) { ctx.rotate(-wide / 2); for (i = 0; i < m; i++) { ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(face, -h, -h); ctx.rotate(wide / (m - 1)); } ctx.globalAlpha = 1; } else ctx.drawImage(face, -h, -h);

      // הפלח שיצא: כולם מחשיכים, והוא גדל החוצה
      if (hi >= 0 && n) {
        k = clamp(u / 0.35, 0, 1); plane(); ctx.fillStyle = 'rgba(6,4,14,' + 0.74 * k + ')'; ctx.beginPath(); ctx.arc(0, 0, R * S, 0, TAU); ctx.fill();
        if (n > 1) { var z = 1 + 0.055 * back(u / 0.45); ctx.scale(z, z); ctx.lineJoin = 'round'; ctx.save(); slice(hi, sg); ctx.clip(); ctx.drawImage(face, -h, -h); ctx.fillStyle = 'rgba(255,240,190,' + (0.1 + 0.05 * Math.sin(u * 5.5)) * k + ')'; ctx.fill(); ctx.restore(); slice(hi, sg); ctx.lineWidth = 0.008 * S; ctx.strokeStyle = '#ffffff'; ctx.stroke(); } else ctx.drawImage(face, -h, -h);
      }

      // נורות על המסגרת, יתדות על השפה, המרכז והמחוג
      var P = pegs(n), ps = TAU / P, w = hi >= 0 ? parts.bulbW : parts.bulb, r = (R + RO) / 2 * S; flat(); run += dt * (hi >= 0 ? 0 : 3 + Math.min(20, Math.abs(vel) * 2.4));
      for (i = 0; i < NB; i++) { a = i / NB * TAU; ctx.globalAlpha = hi >= 0 ? ((i + Math.floor(u * 7)) % 2 ? 1 : 0.2) : 0.22 + 0.78 * Math.max(0, 1 - mod(i - run, 7) / 4); put(w, Math.cos(a) * r, Math.sin(a) * r); }
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); r = R * S * 0.985; for (i = 0; i < P; i++) { a = i * ps - Math.PI / 2 + angle; k = 0.0056 * S; ctx.moveTo(Math.cos(a) * r + k, Math.sin(a) * r); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, k, 0, TAU); } ctx.fill();
      put(hi >= 0 ? parts.hubW : parts.hub, 0, 0); ctx.save(); ctx.translate(0, -(RO + 0.006) * S); ctx.rotate(-bend); put(parts.ptr, 0, 0); ctx.restore();

      // הבזק וגל כשנעצר, ניצוצות מהמחוג וקונפטי
      if (hi >= 0 && u < 0.7) { k = 1 - Math.pow(1 - u / 0.7, 3); ctx.globalAlpha = 1 - k; ctx.lineWidth = 0.04 * S * (1 - k) + 1; ctx.strokeStyle = '#fff4cf'; ctx.beginPath(); ctx.arc(0, 0, (R + (0.478 - R) * k) * S, 0, TAU); ctx.stroke(); if (u < 0.22) { ctx.globalAlpha = (1 - u / 0.22) * 0.5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R * S, 0, TAU); ctx.fill(); } }
      var U = S / 12; for (i = bits.length - 1; i >= 0; i--) {
        var b = bits[i]; b.t += dt; if (b.t > b.l) { bits.splice(i, 1); continue; } var dr = Math.exp(-dt * b.d); b.vx *= dr; b.vy = b.vy * dr + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 3.5);
        if (b.k) { ctx.lineWidth = 0.035 * U; ctx.strokeStyle = b.c; ctx.beginPath(); ctx.moveTo(b.x * U, b.y * U); ctx.lineTo((b.x - b.vx * 0.022) * U, (b.y - b.vy * 0.022) * U); ctx.stroke(); }
        else { ctx.save(); ctx.translate(b.x * U, b.y * U); ctx.rotate(b.f + b.t * b.r); ctx.scale(1, Math.cos(b.t * b.q + b.f)); ctx.fillStyle = b.c; ctx.fillRect(-b.z * U, -b.z * 0.6 * U, b.z * 2 * U, b.z * 1.2 * U); ctx.restore(); }
      }
      ctx.globalAlpha = 1;
    }

    function burst() {
      var cs = ['#ffd23f', '#ffffff', '#ff4d8d', '#a877ff', '#7fe9ff', '#ffb020'], i, a, v;
      for (i = 0; i < 110; i++) { a = Math.random() * TAU; v = 4 + Math.random() * 11; bits.push({ x: Math.cos(a) * 0.8, y: -2.2 + Math.sin(a) * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, g: 9, d: 1.7, z: 0.05 + Math.random() * 0.06, c: cs[i % cs.length], f: Math.random() * 6, r: (Math.random() - 0.5) * 12, q: 4 + Math.random() * 9, l: 1.5 + Math.random() * 1.3, t: 0 }); }
    }

    function frame(now) {
      raf = 0; if (dead || off || !seen) return; raf = requestAnimationFrame(frame);
      var dt = clamp((now - last) / 1000, 0.0001, 0.1), was = angle; last = now;
      if (sp) {
        var t = Date.now() + sp.offset - sp.at, W = 380, wind = 0.15;                                      // מתיחה קטנה לאחור, ואז סיבוב ארוך שנרגע
        if (t < 0) angle = sp.from;
        else if (t < sp.ms) { var p = clamp((t - W) / (sp.ms - W), 0, 1); angle = sp.from + (sp.delta + wind) * easeOut(p) - wind * Math.sin(clamp(t / W, 0, 1) * Math.PI / 2); }
        else {
          angle = sp.from + sp.delta;
          if (winIdx < 0) { winIdx = sp.win; winAt = now; burst(); if (doneFn) doneFn(sp.items[sp.win], sp); }
        }
      } else if (idleOn) angle += dt * 0.18;
      vel = (angle - was) / dt;
      // המחוג נתקע ביתדות: כל יתד דוחפת אותו, ובמהירות הוא רועד
      var ps = TAU / pegs(list().length), fr = mod(angle / ps, 1), av = Math.abs(vel), hit = Math.floor(angle / ps), want = av > 5 ? 0.33 + Math.sin(now * 0.09) * 0.07 : av < 0.02 ? 0 : Math.max(0, 1 - fr / 0.42) * 0.36 * Math.min(1, 0.4 + av * 0.5);
      bend += (want - bend) * (1 - Math.exp(-dt * 42));
      if (hit !== lastPeg) { if (av > 1.2 && sp && bits.length < 70) bits.push({ k: 1, x: 0.08, y: -4.55, vx: 2 + Math.random() * 6, vy: -1 - Math.random() * 3.5, g: 15, d: 1.2, c: Math.random() < 0.5 ? '#ffe9a0' : '#ffb84a', l: 0.25 + Math.random() * 0.3, t: 0 }); lastPeg = hit; }
      var ix = idxAt(angle);
      if (ix !== lastIdx) { if (lastIdx >= 0 && (sp || idleOn) && tickFn) tickFn(list()[ix]); lastIdx = ix; }
      draw(now, dt);
    }
    function wake() { if (!raf && !dead && !off && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    var view = {
      set: function (arr) {
        arr = (arr || []).slice(0, 300);
        if (sp) return view;                      // בזמן סיבוב/הכרזה מציירים את הרשימה של הסיבוב
        if (arr.join('\n') !== items.join('\n')) items = arr;
        return view;
      },
      // סיבוב: מתחילים מהזווית הנוכחית ונוחתים על (win + off) של הפלח
      spin: function (s, offset, ms) {
        var n = s.items.length, sg2 = TAU / n, target = TAU - (s.win + s.off) * sg2;
        var from = mod(angle, TAU);
        var delta = TAU * 8 + mod(target - from, TAU);
        sp = { id: s.id, at: s.at, items: s.items.slice(), win: s.win, from: from, delta: delta, ms: ms || 9000, offset: offset || 0 };
        angle = from; winIdx = -1; bits = [];
        if (Date.now() + sp.offset - sp.at > sp.ms) { angle = from + delta; winIdx = s.win; winAt = performance.now() - 1000; }   // נכנסנו אחרי שנגמר: ישר לתוצאה
        return view;
      },
      release: function () {                     // אחרי ההכרזה: חוזרים לרשימה הרגילה (באותה זווית)
        if (!sp) return view;
        items = sp.items; sp = null; winIdx = -1; return view;
      },
      spinning: function () { return !!sp && winIdx < 0; },
      idle: function (on) { idleOn = !!on; return view; },
      run: function (on) { off = !on; if (on) wake(); return view; },
      fit: function () { dirty = true; return view; },
      // ציור אחד של כל מה שיכול לקרות, כשהגלגל עוד לא על המסך, כדי שההופעה הראשונה תהיה חלקה
      warm: function () {
        if (sp || raf || dead) return view; var keep = items, n = performance.now(); items = ['GalGM', 'גלגל', 'GM', '1', '2', '3']; vel = 20; draw(n, 0.016); winIdx = 1; winAt = n - 120; burst(); bits.push({ k: 1, x: 0, y: -4, vx: 3, vy: -2, g: 9, d: 1, c: '#fff', l: 1, t: 0 }); draw(n, 0.016); items = keep; winIdx = -1; vel = 0; bits = []; face = null;
        if (window.createImageBitmap) createImageBitmap(cv).then(function (b) { b.close(); }, function () {}); return view;
      },
      onTick: function (fn) { tickFn = fn; return view; },
      onDone: function (fn) { doneFn = fn; return view; },
      current: function () { var i = idxAt(angle); return i >= 0 ? list()[i] : ''; },
      destroy: function () { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); },
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { face = null; });
    var ro = window.ResizeObserver ? new ResizeObserver(function () { dirty = true; }) : null, io = window.IntersectionObserver ? new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }) : null;      // לא מציירים כשלא רואים
    if (ro) ro.observe(cv); if (io) io.observe(cv); wake();
    return view;
  }
  window.GMWheel = { create: create, colors: colorsFor };
})();
