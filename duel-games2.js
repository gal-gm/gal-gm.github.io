/* ============================================================
   1v1, עוד משחקים: אופנועי אור, הוקי אוויר, בלוקים נופלים, סנייפר, מירוץ.
   נטען אחרי duel-games.js ו-duel-shared.js. כל משחק נרשם ב-Duel.games.
   השרת (_arena/core.js) מריץ את המשחק. כאן מציירים ושולחים את הלחיצות.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D) return;
  var H = D.h, fitCanvas = H.fitCanvas, rrect = H.rrect, colors = H.colors;
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function font(px, w, fam) { return (w || 800) + ' ' + Math.round(px) + 'px ' + (fam || 'Heebo, Arial, sans-serif'); }
  function label(g, txt, x, y, px, col, w) { g.font = font(px, w); g.fillStyle = col || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y); }
  function isTouch() { return window.matchMedia('(pointer: coarse)').matches; }

  /* ───── תלת-ממד (Three.js, יושב באתר בתיקייה lib). נטען רק כשמשחק תלת-ממדי מתחיל ───── */
  var threeP = null;
  function loadThree() {
    if (!threeP) threeP = import(new URL('lib/three.module.js', document.baseURI).href).catch(function (e) { threeP = null; throw e; });
    return threeP;
  }
  // מצלמה בזווית שמכניסה את כל הלוח למסך. sgn = -1 מסובב 180 (האורח רואה את עצמו למטה)
  function fitBoard(T, cam, cx, cz, W, H, sgn, tilt, pad, out) {
    var dir = new T.Vector3(0, Math.sin(tilt), Math.cos(tilt) * sgn), tg = new T.Vector3(cx, 0, cz + sgn * H * 0.03), v = new T.Vector3();
    var cs = [[cx - W / 2, cz - H / 2], [cx + W / 2, cz - H / 2], [cx - W / 2, cz + H / 2], [cx + W / 2, cz + H / 2]], lo = 2, hi = 600;
    var p0 = cam.position.clone(), q0 = cam.quaternion.clone();
    for (var it = 0; it < 30; it++) {
      var d = (lo + hi) / 2; cam.position.copy(tg).addScaledVector(dir, d); cam.lookAt(tg); cam.updateMatrixWorld();
      var ok = cs.every(function (q) { v.set(q[0], 1, q[1]).project(cam); return Math.abs(v.x) < pad && Math.abs(v.y) < pad; });
      if (ok) hi = d; else lo = d;
    }
    if (out) { out.copy(tg).addScaledVector(dir, hi); cam.position.copy(p0); cam.quaternion.copy(q0); return out; }
    cam.position.copy(tg).addScaledVector(dir, hi); cam.lookAt(tg); cam.updateMatrixWorld();
  }

  /* ═════════════ אופנועי אור ═════════════
     מקלדת: חצים / WASD, ורווח או Shift לבוסט. טלפון: מחליקים לכיוון, וכפתור בוסט בפינה. כל שחקן רואה את עצמו למטה.
     cyclesCore = הכול חוץ מהציור. הציור עצמו ב-duel-cycles.js, וכאן נשאר ציור שטוח למי שאין לו תלת-ממד. */
  var CY = { W: 50, H: 78, V0: 10.8, V1: 17.1, RAMP: 25000, BOOST: 1.6, VMAX: 27.4, DRAIN: 0.55, FILL: 0.11 };
  /* איך זה נשאר חלק כשהשרת רחוק: כל אופנוע מצויר משבצת אחת מאחורי מה שכבר נקבע, אז תמיד ידוע לאן הוא פונה בפינה הבאה.
     האופנוע שלי מצויר קצת לפני השרת, בדיוק הזמן שלוקח ללחיצה להגיע אליו, ופונה מיד במשבצת הבאה. מספר המשבצת נשלח לשרת, והוא פונה באותו מקום בדיוק.
     מסלול = [פינה, פינה, ..., המשבצת האחרונה], n = כמה משבצות הוא באורך, S = איפה האופנוע מצויר עליו */
  function cyclesCore(ctx) {
    var st = null, at = 0, cv = ctx.canvas, flip = ctx.role === 'guest', spec = ctx.role === 'spec', my = flip ? 1 : 0, down = false, sx = 0, sy = 0, deadAt = [0, 0], pid = -1, bpid = -1, hold = false, snd = null, wasOn = false;
    var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], B = null, me = null, turns = [], full = new Uint8Array(CY.W * CY.H), off = [[0, 0, 0, 60], [0, 0, 0, 60]], shown = [null, null], rev = [0, 0], lead = 80, hc = null, hcT = -9, told = false;
    cv.style.touchAction = 'none';
    // d = לאן, על המסך שלי. פונים במשבצת שהאופנוע נכנס אליה עכשיו, ואם לחצו מהר פעמיים, השנייה במשבצת שאחריה
    function send(d) {
      if (spec || ctx.phase() !== 'play' || !st || st.n || st.x[my]) return; heads(); var w = flip ? (d + 2) & 3 : d, q = turns[turns.length - 1], n0 = me ? me.n : B[my].n, d0 = me ? me.d : B[my].d, n = n0;
      if (q && q.n >= n0) { d0 = q.d; n = q.n + 1; } if (w === d0 || w === ((d0 + 2) & 3) || n - n0 > 2 || (me && me.done)) return;
      turns.push({ n: n, d: w, t: performance.now() }); ctx.send({ t: 'd', d: d, n: n, r: st.r }); ctx.sfx('turn');
    }
    function boost(on) { if (on === hold || spec) return; hold = on; ctx.send({ t: 'b', on: on ? 1 : 0 }); }
    if (ctx.again && !spec) ctx.again(function () { ctx.send({ t: 'b', on: hold ? 1 : 0 }); });
    function kd(e) {
      var c = H.key(e), k = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 }[c];
      if (c === 'space' || c === 'shift') { e.preventDefault(); if (!e.repeat) boost(e.type === 'keydown'); return; }
      if (k === undefined) return; e.preventDefault(); if (e.type === 'keydown' && !e.repeat) send(k);
    }
    function blur() { boost(false); }
    function btn(f) { var r = 40 * f.dpr; return { x: f.w - r - 16 * f.dpr, y: f.h - r - 16 * f.dpr, r: r }; }        // כפתור הבוסט בטלפון
    function pd(e) {
      e.preventDefault(); var f = fitCanvas(cv), q = cv.getBoundingClientRect(), b = btn(f);
      if (isTouch() && Math.hypot((e.clientX - q.left) * f.dpr - b.x, (e.clientY - q.top) * f.dpr - b.y) < b.r * 1.35) { bpid = e.pointerId; boost(true); return; }
      down = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY;
    }
    function pm(e) {
      if (!down || e.pointerId !== pid) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      send(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
      sx = e.clientX; sy = e.clientY;
    }
    function pu(e) { if (e.pointerId === bpid) { bpid = -1; boost(false); } if (e.pointerId === pid) down = false; }
    if (ctx.role !== 'spec') {
      window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); window.addEventListener('blur', blur);
      cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
    }
    function barOf(k) { if (k === my && me) return me.bar; var e = live() ? (ctx.now() - at) / 1000 : 0; return clamp(st.b[k][0] + (st.b[k][1] ? -CY.DRAIN : CY.FILL) * e, 0, 1); }
    function live() { return st && !st.n && ctx.now() >= st.w && ctx.phase() === 'play'; }
    function sound() {
      if (ctx.phase() === 'over' || !st) { if (snd) { snd.forEach(function (h) { h.stop(); }); snd = null; } return; }
      if (spec) return;
      if (!snd) snd = [ctx.loop('hum'), ctx.loop('hum'), ctx.loop('jet')];
      var Hd = heads(), a = Hd[my], b = Hd[1 - my], on = a.on, sg = flip ? -1 : 1, d = Math.hypot(a.x - b.x, a.y - b.y), r = function (q) { return clamp((q.v - CY.V0) / (CY.VMAX - CY.V0), 0, 1.2); }, idle = live() ? 1 : 0.5;
      snd[0].set({ v: a.dead ? 0 : 0.15 * idle, r: idle < 1 ? 0 : 0.25 + r(a) });
      snd[1].set({ v: b.dead ? 0 : 0.13 * idle / (1 + Math.pow(d / 12, 1.6)), r: idle < 1 ? 0 : 0.32 + r(b), pan: clamp((b.x - a.x) * sg / 14, -0.9, 0.9) });
      snd[2].set({ v: on && !a.dead ? 0.15 : 0 }); if (on && !wasOn) ctx.sfx('turbo', { n: 1, v: 0.7 }); wasOn = !!on;
    }
    function steps(p) { for (var n = 0, i = 2; i < p.length; i += 2) n += Math.abs(p[i] - p[i - 2]) + Math.abs(p[i + 1] - p[i - 1]); return n; }
    function wall(x, y) { return x < 0 || y < 0 || x >= CY.W || y >= CY.H || full[y * CY.W + x] > 0; }
    function fill(p) { for (var i = 0, x = p[0], y = p[1]; ; ) { full[y * CY.W + x] = 1; while (i < p.length && x === p[i] && y === p[i + 1]) i += 2; if (i >= p.length) return; if (x !== p[i] && y !== p[i + 1]) return; x += Math.sign(p[i] - x); y += Math.sign(p[i + 1] - y); } }
    // המסלול עד S משבצות: כל הפינות עד שם, המשבצת האחרונה שעברנו, והנקודה המדויקת
    function cut(p, n, S, d) {
      var i = p.length - 2, back = Math.max(0, n - Math.max(0, S)), l = 0, dx, dy, m, q;
      for (; i >= 2; i -= 2) { l = Math.abs(p[i] - p[i - 2]) + Math.abs(p[i + 1] - p[i - 1]); if (l > back) break; back -= l; }
      if (i < 2) { for (i = 2; i < p.length; i += 2) if (p[i] !== p[0] || p[i + 1] !== p[1]) { d = p[i] > p[0] ? 1 : p[i] < p[0] ? 3 : p[i + 1] > p[1] ? 2 : 0; break; } return { pts: [p[0], p[1], p[0], p[1]], x: p[0], y: p[1], d: d }; }
      dx = Math.sign(p[i] - p[i - 2]); dy = Math.sign(p[i + 1] - p[i - 1]); m = l - back; q = p.slice(0, i); q.push(p[i - 2] + dx * Math.floor(m + 1e-6), p[i - 1] + dy * Math.floor(m + 1e-6));
      return { pts: q, x: p[i - 2] + dx * m, y: p[i - 1] + dy * m, d: dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3 };
    }
    // האופנוע שלי נוסע עד הרגע t (שעון השרת): אותה מהירות, אותו בוסט ואותן פניות כמו שיהיו בשרת
    function drive(t) {
      if (!me) { var b0 = B[my]; if (t < st.w || t < b0.t) return; me = { p: b0.p.slice(), n: b0.n, x: b0.p[b0.p.length - 2], y: b0.p[b0.p.length - 1], d: b0.d, S: b0.n + b0.f - 1, t: Math.max(b0.t, st.w), bar: b0.bar, on: b0.on, v: b0.v, cor: 0, H: [], done: false }; if (hold) ctx.send({ t: 'b', on: 1 }); }      // מחזיקים בוסט מהסיבוב הקודם: שגם השרת ידע
      for (var dt = clamp(t - me.t, 0, 600) / 1000; dt > 0; dt -= 0.02) {
        var h = Math.min(dt, 0.02), go, c; me.t += h * 1000; me.on = hold && me.bar > (me.on ? 0 : 0.12); me.bar = clamp(me.bar + (me.on ? -CY.DRAIN : CY.FILL) * h, 0, 1);
        me.v = (CY.V0 + (CY.V1 - CY.V0) * clamp((me.t - st.w) / CY.RAMP, 0, 1)) * (me.on ? CY.BOOST : 1); go = me.v * h; c = clamp(me.cor * (1 - Math.exp(-6 * h)), -go * 0.6, go * 1.5); me.cor -= c; me.S += go + c;
        while (me.S > me.n) {
          var q = null; turns.forEach(function (x) { if (x.n === me.n) q = x; }); if (q && !q.done && q.d !== me.d && q.d !== ((me.d + 2) & 3)) { me.p.push(me.x, me.y); me.d = q.d; } if (q) q.done = true;
          var nx = me.x + DX[me.d], ny = me.y + DY[me.d]; if (wall(nx, ny)) { me.S = me.n; if (!me.done) { me.done = true; ctx.send({ t: 'c', n: me.n, r: st.r }); } break; }      // קיר: עוצרים, והשרת מחליט
          me.x = nx; me.y = ny; me.n++; me.p[me.p.length - 2] = nx; me.p[me.p.length - 1] = ny; full[ny * CY.W + nx] = 1;
        }
      }
      me.t = Math.max(me.t, t); me.H.push([t, me.S]); if (me.H.length > 60) me.H.shift();
    }
    // השרת שלח מצב: אותו מסלול כמו אצלי? אם לא (פנייה שלא הספיקה להגיע), עוברים למסלול שלו
    function check(b) {
      if (!me) return; if (st.n || st.x[my]) { me = null; return; }
      var c = b.n <= me.n ? cut(me.p, me.n, b.n, me.d) : null, bx = b.p[b.p.length - 2], by = b.p[b.p.length - 1], now = performance.now(), i, a, z, u, s;
      if (!c || Math.abs(c.x - bx) + Math.abs(c.y - by) > 0.01) {
        if (c && turns.some(function (x) { return x.done && x.n < b.n && now - x.t < ctx.rtt() + 260; })) return;      // הפנייה שלי עוד בדרך אליו
        me.p = b.p.slice(); me.n = b.n; me.x = bx; me.y = by; me.d = b.d; me.done = false; me.cor = 0; turns = turns.filter(function (x) { x.done = false; return x.n >= b.n; }); rev[my]++;
        s = b.n + b.f - 1; if (Math.abs(me.S - s) > 4 || me.S < s) me.S = s; me.H = []; return;
      }
      turns = turns.filter(function (x) { return x.n >= b.n - 1; });
      // היריב כבר עבר במשבצת שבדרך שלי: אעצר בה, כמו שיקרה בשרת
      full.fill(0); fill(B[1 - my].p); for (i = b.n + 1; i <= me.n; i++) { c = cut(me.p, me.n, i, me.d); if (!wall(c.x, c.y)) continue; c = cut(me.p, me.n, i - 1, me.d); me.p = c.pts; me.n = i - 1; me.x = c.x; me.y = c.y; me.d = c.d; if (me.S > me.n) { me.S = me.n; rev[my]++; } me.done = true; return; }
      for (i = me.H.length - 1; i > 0 && me.H[i][0] > b.t; i--); a = me.H[i]; z = me.H[i + 1]; if (!a || a[0] > b.t || !z || me.done) return;
      u = (b.t - a[0]) / Math.max(0.1, z[0] - a[0]); me.cor = clamp(b.n + b.f - 1 - a[1] - (z[1] - a[1]) * u, -2, 2) * 0.6;
    }
    function heads() {
      var pn = performance.now(); if (hc && pn - hcT < 1.2) return hc; hcT = pn; var T = ctx.now(), on = live(); lead += ((ctx.rtt() || 60) + 4 + Math.min(40, ctx.jit() * 1.2) - lead) * 0.02; lead = Math.min(lead, 170);
      if (!spec && !st.n && !st.x[my] && ctx.phase() === 'play') drive(T + lead);
      return hc = [0, 1].map(function (k) {
        var b = B[k], q, S, e = 0, v = st.v[k], go = on, bo = !!st.b[k][1], o = off[k], z;
        if (k === my && me) { q = cut(me.p, me.n, me.S, me.d); v = me.v; go = true; bo = me.on; }
        else {
          S = b.n + b.f - 1 + (on && !b.dead ? Math.min(0.4, Math.max(0, T - b.t) / 1000) * b.v : 0); if (b.dead) S = Math.min(S, b.n);
          q = cut(b.p, b.n, S, b.d); if (S > b.n) { for (; e < S - b.n; e++) if (wall(q.x + DX[b.d] * (Math.floor(e) + 1), q.y + DY[b.d] * (Math.floor(e) + 1))) break; e = Math.min(e, S - b.n); q.d = b.d; q.x += DX[b.d] * e; q.y += DY[b.d] * e; }      // עוד לא ידוע אם הוא פנה: ממשיכים ישר
        }
        // קפיצה קטנה (הוא פנה ועוד לא ידעתי): האופנוע גולש למקום הנכון
        z = shown[k]; if (z && z.src !== (k === my && me ? 'me' + rev[k] : st) && !b.dead && z.r === st.r) { var g = Math.exp(-(pn - o[2]) / o[3]), dt = Math.min(60, pn - z.t) / 1000 * v; o[0] = z.x + DX[z.d] * dt - q.x + 0 * g; o[1] = z.y + DY[z.d] * dt - q.y; if (Math.hypot(o[0], o[1]) < 0.02 || Math.hypot(o[0], o[1]) > 6) o[0] = o[1] = 0; o[2] = pn; o[3] = st.n ? 130 : 60; }
        z = Math.exp(-(pn - o[2]) / o[3]); q.ox = b.dead ? 0 : o[0] * z; q.oy = b.dead ? 0 : o[1] * z; q.dead = st.x[k]; q.moving = go && !st.x[k]; q.v = v; q.on = q.moving && bo; q.rev = rev[k];
        shown[k] = { x: q.x + q.ox, y: q.y + q.oy, d: q.d, t: pn, r: st.r, src: k === my && me ? 'me' + rev[k] : st }; return q;
      });
    }
    var C = {
      st: null, flip: flip, deadAt: deadAt, touch: isTouch, heads: heads, barOf: barOf, on: function (k) { return !!st && heads()[k].on; }, live: live, btn: btn, sound: sound,
      hint: function () { return isTouch() ? 'מחליקים עם האצבע כדי לפנות · כפתור הבוסט בפינה' : 'חצים או WASD כדי לפנות · רווח = בוסט'; },
      state: function (s, ts) {
        for (var k = 0; k < 2; k++) if (s.x[k] && !(st && st.x[k] && st.r === s.r)) { deadAt[k] = performance.now(); ctx.sfx('boom', { v: ctx.role === 'spec' || (k === 1) === flip ? 1 : 0.75 }); }
        if (st && s.sc[0] + s.sc[1] > st.sc[0] + st.sc[1] && Math.max(s.sc[0], s.sc[1]) < 3) ctx.sfx('point', { me: ctx.role === 'spec' || s.sc[flip ? 1 : 0] > st.sc[flip ? 1 : 0], at: 0.45 });
        if (st && st.r !== s.r) { me = null; turns = []; shown = [null, null]; off = [[0, 0, 0, 60], [0, 0, 0, 60]]; rev = [rev[0] + 1, rev[1] + 1]; }
        C.st = st = s; at = s.t || ts || ctx.now(); hc = null; ctx.score(s.sc[0], s.sc[1]); if (!told && !spec) { told = true; ctx.send({ t: 'c', n: -1, r: s.r }); }
        B = [0, 1].map(function (j) { var p = s[j ? 'g' : 'h']; return { p: p, n: steps(p), d: s.d[j], f: s.f[j], v: s.v[j], t: at, dead: !!s.x[j], bar: s.b[j][0], on: !!s.b[j][1] }; }); check(B[my]);
        full.fill(0); fill(me ? me.p : B[my].p); fill(B[1 - my].p);
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        if (st.n) return st.x[0] && st.x[1] ? 'שניהם התרסקו' : '\u2068' + ctx.names[st.x[0] ? 'host' : 'guest'] + '\u2069 התרסק';
        if (ctx.now() < st.w) return 'סיבוב ' + st.r + ' · ראשון ל-3';
        return 'סיבוב ' + st.r;
      },
      destroy: function () {
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); window.removeEventListener('blur', blur); window.removeEventListener('pointercancel', pu);
        cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu);
      },
    };
    return C;
  }

  /* הציור השטוח */
  function Cycles(ctx) {
    var C = cyclesCore(ctx), cv = ctx.canvas, flip = C.flip, deadAt = C.deadAt;
    function geo() { var f = fitCanvas(cv), s = Math.min(f.w / CY.W, f.h / CY.H) * 0.98; return { f: f, s: s, x0: (f.w - CY.W * s) / 2, y0: (f.h - CY.H * s) / 2 }; }
    function boostHud(g, f, st) {
      if (ctx.role === 'spec') return;
      var k = flip ? 1 : 0, c = colors(), col = k ? c.guest : c.host, v = C.barOf(k), on = C.on(k), d = f.dpr;
      if (isTouch()) {
        var b = C.btn(f); g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fillStyle = on ? col : 'rgba(8,8,16,0.72)'; g.fill();
        g.lineWidth = 7 * d; g.strokeStyle = 'rgba(255,255,255,0.18)'; g.stroke(); g.beginPath(); g.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * v); g.strokeStyle = on ? '#fff' : col; g.stroke();
        label(g, 'בוסט', b.x, b.y + d, 17 * d, v > 0.12 || on ? '#fff' : 'rgba(255,255,255,0.45)', 900); return;
      }
      var w = Math.min(260 * d, f.w * 0.45), x = f.w / 2 - w / 2, y = f.h - 34 * d;
      rrect(g, x - 4 * d, y - 4 * d, w + 8 * d, 22 * d, 11 * d); g.fillStyle = 'rgba(6,6,12,0.78)'; g.fill();
      if (v > 0.02) { rrect(g, x, y, Math.max(14 * d, w * v), 14 * d, 7 * d); g.fillStyle = on ? '#fff' : col; g.globalAlpha = v < 0.12 && !on ? 0.4 : 1; g.fill(); g.globalAlpha = 1; }
      g.font = '800 ' + 13 * d + 'px Heebo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4 * d; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText('בוסט (רווח)', f.w / 2, y - 14 * d); g.fillStyle = '#fff'; g.fillText('בוסט (רווח)', f.w / 2, y - 14 * d);
    }
    return {
      state: C.state, status: C.status, destroy: C.destroy,
      frame: function () {
        var st = C.st, G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, now = ctx.now(); if (st) C.sound();
        g.clearRect(0, 0, G.f.w, G.f.h);
        rrect(g, G.x0, G.y0, CY.W * S, CY.H * S, 12 * G.f.dpr); g.fillStyle = '#08080c'; g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 1;
        g.beginPath();
        for (var gx = 5; gx < CY.W; gx += 5) { g.moveTo(G.x0 + gx * S, G.y0); g.lineTo(G.x0 + gx * S, G.y0 + CY.H * S); }
        for (var gy = 5; gy < CY.H; gy += 5) { g.moveTo(G.x0, G.y0 + gy * S); g.lineTo(G.x0 + CY.W * S, G.y0 + gy * S); }
        g.stroke();
        rrect(g, G.x0, G.y0, CY.W * S, CY.H * S, 12 * G.f.dpr); g.strokeStyle = c.line; g.lineWidth = 2; g.stroke();
        if (!st) return;
        var X = function (x) { return G.x0 + ((flip ? CY.W - 1 - x : x) + 0.5) * S; }, Y = function (y) { return G.y0 + ((flip ? CY.H - 1 - y : y) + 0.5) * S; };
        C.heads().forEach(function (H, k) {
          var col = k ? c.guest : c.host, pts = H.pts, i;
          g.lineJoin = 'round'; g.lineCap = 'round';
          g.beginPath(); g.moveTo(X(pts[0]), Y(pts[1]));
          for (i = 2; i < pts.length - 2; i += 2) g.lineTo(X(pts[i]), Y(pts[i + 1]));
          g.lineTo(X(H.x), Y(H.y));
          g.strokeStyle = col; g.globalAlpha = 0.4; g.lineWidth = S * 1.6; g.stroke();
          g.globalAlpha = 1; g.lineWidth = S * 0.75; g.shadowColor = col; g.shadowBlur = S * 1.4; g.stroke(); g.shadowBlur = 0;
          g.fillStyle = H.dead ? col : '#fff'; g.beginPath(); g.arc(X(H.x), Y(H.y), S * 0.55, 0, TAU); g.fill();
          if (H.dead) {
            var q = Math.min(1, (performance.now() - deadAt[k]) / 700);
            g.globalAlpha = 1 - q; g.strokeStyle = col; g.lineWidth = S * 0.4;
            g.beginPath(); g.arc(X(H.x), Y(H.y), S * (1 + q * 5), 0, TAU); g.stroke(); g.globalAlpha = 1;
          }
          if (now < st.w && ctx.role === (k ? 'guest' : 'host')) label(g, 'אתה', X(H.x), Y(H.y) + S * 2.4, S * 1.6, '#fff');
        });
        if (now < st.w && ctx.role !== 'spec' && st.r === 1) label(g, C.hint(), G.f.w / 2, G.y0 + CY.H * S * 0.5, S * 1.6, 'rgba(255,255,255,0.75)');
        boostHud(g, G.f, st);
      },
    };
  }

  /* ═════════════ הוקי אוויר ═════════════
     מזיזים את המחבט עם העכבר / האצבע בחצי שלך. ראשון ל-5. */
  var HK = window.DuelShared.HK;
  /* הדיסקית בחצי שלי: אני מזיז אותה כאן, בלי השהיה (own), ושולח לשרת. עברה את קו האמצע: נמסרת לשני מאותה נקודה ובאותה מהירות.
     הדיסקית בחצי של היריב: מנגנים את מה שהוא שלח, לפי "זמן הדיסקית" (ud). מה שהוא עושה מגיע באיחור, אז אחרי שהיא עוברת אליו
     היא מאטה קצת בדרך למחבט שלו ומשלימה את האיחור, במקום לנחש ולקפוץ. כל המיקומים במידות של השרת. fx = { hit, rail, goal } */
  function hockeyCore(ctx, fx) {
    var S = window.DuelShared, guest = ctx.role === 'guest', spec = ctx.role === 'spec', me = spec ? -1 : guest ? 1 : 0, MID = HK.H / 2, D0 = HK.R + HK.M, MARGIN = 0.03;
    var C = { st: null, want: [HK.W / 2, guest ? 0.22 : HK.H - 0.22], puck: { x: HK.W / 2, y: MID, vx: 0, vy: 0 }, mal: { h: { x: HK.W / 2, y: HK.H - 0.22, vx: 0, vy: 0 }, g: { x: HK.W / 2, y: 0.22, vx: 0, vy: 0 } } };
    var my = guest ? 'g' : 'h', air = null, lastSc = null, TR = H.trail ? { h: H.trail(ctx, { jump: 1, soft: 60 }), g: H.trail(ctx, { jump: 1, soft: 60 }) } : null;      // TR: התנועה של המחבט השני, חלקה. רק לציור
    var tl = [], pl = -1, seg = -1, owner = -1;          // tl: כל העדכונים של הדיסקית לפי הסדר { n, u, x, y, vx, vy, k, m, o }
    var own = null, inGoal = false, slow = 0, qk = 0, more = false, hand = [], free = null, freeAt = -9, sentQ = 0, sentP = 0, sentKey = '', hitAt = 0;
    var ud = 0, ur = 0, urN = -1, passT = 0, passU = 0, lag = 0.17, rate = 1, off = [0, 0], cur = null;      // ur: איפה היריב נמצא עכשיו בזמן הדיסקית (כפי שזה מגיע אליי)
    function panOf(x) { return (guest ? -1 : 1) * (x / HK.W * 2 - 1) * 0.6; }
    function rail(w, P) { var k = Math.min(1, w / 2.5); ctx.sfx('rail', { k: k, pan: panOf(P.x) }); if (fx.rail) fx.rail(P.x, P.y, k); }
    function hit(k, x, y, who) { var o = Math.min(1, k / 3); ctx.sfx('puck', { k: o, pan: panOf(x) }); if (fx.hit) fx.hit(x, y, o, who); }
    function baseAt(u) { var i = tl.length - 1; while (i > 0 && tl[i].u > u + 1e-6) i--; return i; }
    function at(u, from) {                               // איפה הדיסקית בזמן u. from: משמיעים מכות בקיר שקרו מאז
      var b = tl[baseAt(u)], P = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
      return S.hkFly(P, u - b.u, from === undefined ? null : function (w, dt, Q) { if (b.u + dt > from) rail(w, Q); });
    }
    function add(x) {
      var l = tl[tl.length - 1];
      if (l) { if (x.n < l.n || (x.n === l.n && x.u <= l.u + 1e-6)) return false; while (tl.length && tl[tl.length - 1].u > x.u) tl.pop(); }
      tl.push(x); if (tl.length > 60) tl.shift(); return true;
    }
    function heard(x, t) {                               // עדכון מהיריב: מעדכן את ur, ולומד כמה זמן לוקח עד שהוא עונה (lag)
      if (x.u <= 0) return;
      if (x.n !== urN) { if (passT && x.n === seg) lag = lag * 0.6 + clamp((t - passT) - (x.u - passU), 0.02, 0.45) * 0.4; urN = x.n; ur = x.u; } else ur = Math.max(ur, x.u);
    }
    C.state = function (s, n) {
      var t = performance.now() / 1000, p = C.st; C.st = s; if (TR && n > 0) { TR.h.add(n, s.h); TR.g.add(n, s.g); } if (!s.b) return;
      if (s.pl !== pl) { pl = s.pl; tl = []; own = null; inGoal = false; ud = ur = 0; urN = -1; passT = 0; rate = 1; off = [0, 0]; seg = s.n; owner = s.ow; qk = 0; }
      if (s.n > seg) { if (!own && owner !== me) { passT = t; passU = s.b[s.b.length - 1][1]; } seg = s.n; owner = s.ow; if (own) { own = null; inGoal = false; } }      // own: השרת לקח ממני (לא ענו לו הרבה זמן)
      var was = !own && tl.length ? at(ud) : null, neu = false;
      s.b.forEach(function (b) { var x = { n: b[0], u: b[1], x: b[2], y: b[3], vx: b[4], vy: b[5], k: b[6], m: b[7] === null ? null : [b[7], b[8]], o: b[9] }; if (add(x)) { neu = true; if (x.o !== me) heard(x, t); } });
      if (was && neu) { var now2 = at(ud); off[0] += was.x - now2.x; off[1] += was.y - now2.y; }      // התברר משהו על העבר: גולשים לשם, לא קופצים
      if (lastSc && (s.sc[0] !== lastSc[0] || s.sc[1] !== lastSc[1])) { var w = s.sc[0] > lastSc[0] ? 0 : 1; ctx.sfx('goal', { me: spec || (w === 1) === guest }); if (fx.goal) fx.goal(w); }
      lastSc = s.sc; ctx.score(s.sc[0], s.sc[1]);
    };
    function sendQ(e, u, t) {
      var m = C.mal[my], x = { n: seg, u: +u.toFixed(4), x: +own.x.toFixed(4), y: +own.y.toFixed(4), vx: +own.vx.toFixed(3), vy: +own.vy.toFixed(3), k: +qk.toFixed(2), m: [+m.x.toFixed(3), +m.y.toFixed(3)], o: me, f: 1 };
      add(x); ctx.send({ t: 'q', n: x.n, u: x.u, x: x.x, y: x.y, vx: x.vx, vy: x.vy, k: x.k, m: x.m, e: e }); sentQ = t; qk = 0; more = false;
    }
    C.frame = function (dt) {
      var s = C.st, now = ctx.now(), t = performance.now() / 1000, M = C.mal, m = M[my], play = !spec && ctx.phase() === 'play', rest = dt = Math.max(0.0005, dt), sx = 0, sy = 0, i;
      if (play) {
        var w = S.hkMallet(!guest, C.want[0], C.want[1]);
        if (t - sentP > 0.03) { var key = w[0].toFixed(3) + w[1].toFixed(3); if (key !== sentKey || t - sentP > 0.12) { ctx.send({ t: 'p', v: 2, e: Math.round(ctx.echo ? ctx.echo() : ctx.now()), x: +(guest ? HK.W - w[0] : w[0]).toFixed(3), y: +(guest ? HK.H - w[1] : w[1]).toFixed(3) }); sentKey = key; sentP = t; } }
        var dx = w[0] - m.x, dy = w[1] - m.y, d = Math.hypot(dx, dy), mx = HK.MS * dt; if (d > mx) { dx *= mx / d; dy *= mx / d; }
        sx = dx; sy = dy;
        // מהירות היד: על פני 30 מילישניות. בפריים אחד (360 בשנייה) העכבר זז פיקסל או כלום, והמכות יצאו אקראיות
        hand.push([t, w[0], w[1]]); while (hand.length > 2 && t - hand[1][0] >= 0.03) hand.shift();
        var h0 = hand[0], hd = Math.max(0.012, t - h0[0]); m.vx = (w[0] - h0[1]) / hd; m.vy = (w[1] - h0[2]) / hd;
        if (d > mx && d > 0.03 && !(ud - freeAt >= 0 && ud - freeAt < 0.3)) { var lg = 2.5 / HK.MS; if (Math.hypot(m.vx, m.vy) < 2.5) { m.vx = dx / dt * lg; m.vy = dy / dt * lg; } }      // המחבט עוד רודף אחרי העכבר: זו מכה, לא דחיפה
      }
      if (!s || !tl.length) { m.x += sx; m.y += sy; return; }
      var live = play && !s.i && now >= s.w;
      // הדיסקית הגיעה אליי: מכאן אני מזיז אותה, מאיפה שהיא מצוירת
      if (live && !own && owner === me && ud >= tl[tl.length - 1].u - 1e-4 && (guest ? C.puck.y < MID + 0.06 : C.puck.y > MID - 0.06)) {
        // המהירות: לפי הידיעה האחרונה מהיריב (גם אם היא הגיעה ממש עכשיו, יחד עם המסירה). המקום: איפה שהיא מצוירת, ואם זה רחוק מהאמת (אינטרנט גרוע) גולשים לאמת
        var v = at(ud), fx0 = Math.hypot(C.puck.x - v.x, C.puck.y - v.y) > 0.12, qx = fx0 ? v.x : C.puck.x, qy = fx0 ? v.y : C.puck.y; off = fx0 ? [C.puck.x - v.x, C.puck.y - v.y] : [0, 0];
        own = { x: qx, y: guest ? Math.min(MID + 0.03, qy) : Math.max(MID - 0.03, qy), vx: v.vx, vy: v.vy }; slow = 0; inGoal = false; rate = 1;
      }
      if (own && !live && !inGoal) own = null;
      if (own) {
        var nn = Math.max(1, Math.ceil(dt / 0.004)), h = dt / nn, f = Math.pow(0.74, h), hitSent = false; rest = 0;
        for (i = 0; i < nn; i++) {
          m.x += sx / nn; m.y += sy / nn; if (!own) { rest += h; continue; }
          if (inGoal) { S.hkFly(own, h); ud += h; continue; }
          own.x += own.vx * h; own.y += own.vy * h; var rk = S.hkWalls(own); if (rk > 0.25) rail(rk, own); own.vx *= f; own.vy *= f; ud += h;
          // הרגע נתתי מכה והיד ממשיכה קדימה: המחבט נשאר מאחורי הדיסקית במקום לתפוס אותה שוב, ואם היד עוד האיצה, המכה מתחזקת
          if (free) {
            freeAt = ud; var fa = ud - free.u, fs = Math.hypot(own.vx, own.vy);
            if (fa < 0 || fa > 0.16 || own.vx * free.x + own.vy * free.y < fs * 0.9) free = null;
            else {
              var hf = m.vx * free.x + m.vy * free.y, fp = fa < 0.07 && hf > 0 ? S.hkPower(hf) : 0; if (fp > fs) { own.vx *= fp / fs; own.vy *= fp / fs; more = true; }
              var gx = m.x - own.x, gy = m.y - own.y, gd = Math.hypot(gx, gy), need = D0 + Math.min(0.04, 0.004 + fa * 0.6); if (gd < need && gd > 1e-6) { m.x = own.x + gx / gd * need; m.y = own.y + gy / gd * need; }
            }
          }
          var k = S.hkPush(own, m, ud); S.hkCap(own);
          if (k > 0.1) { var fv = Math.hypot(own.vx, own.vy); free = fv > 0.2 && m.hold !== ud && m.vx * own.vx + m.vy * own.vy > 0 ? { u: ud, x: own.vx / fv, y: own.vy / fv } : null; }
          if (k > 0.02) { more = true; if (k > qk) qk = k; if (k > 0.15 && t - hitAt > 0.07) { hitAt = t; hit(k, own.x, own.y, me); } if (!hitSent && t - sentQ > 0.01) { sendQ(0, ud, t); hitSent = true; } }      // המכה נשלחת עם הרגע והמקום המדויקים שלה
          if (guest ? own.y < -HK.R * 0.4 : own.y > HK.H + HK.R * 0.4) { sendQ(2, ud, t); inGoal = true; continue; }
          if (guest ? own.y > MID && (own.vy > 0 || own.y > MID + 0.05) : own.y < MID && (own.vy < 0 || own.y < MID - 0.05)) {      // עברה את האמצע: עכשיו היריב מזיז
            sendQ(1, ud, t); ud = Math.max(ud, tl[tl.length - 1].u); passT = t; passU = ud; seg++; owner = 1 - me; urN = -1; rate = 1; off = [0, 0]; cur = { x: own.x, y: own.y, vx: own.vx, vy: own.vy }; own = null;
          }
        }
        if (own && !inGoal) {
          slow = Math.hypot(own.vx, own.vy) < 0.1 ? slow + dt : 0;          // נעצרה ליד קיר: האוויר של השולחן דוחף אותה לאט לאמצע
          if (slow > 1.6 && (own.x < 0.17 || own.x > HK.W - 0.17 || own.y < 0.17 || own.y > HK.H - 0.17)) { var ax = HK.W / 2 - own.x, ay = MID - own.y, ad = Math.hypot(ax, ay) || 1; own.vx = ax / ad * 0.45; own.vy = ay / ad * 0.45; slow = 0; }
          if (!hitSent && ((more && t - sentQ > 0.012) || t - sentQ > 0.033)) sendQ(0, ud, t);
        }
        if (own) cur = { x: own.x, y: own.y, vx: own.vx, vy: own.vy };
      } else { m.x += sx; m.y += sy; }
      // המחבט של היריב: כשהוא מזיז את הדיסקית, המקום שלו מגיע יחד איתה, אז הם תמיד מתאימים
      ['h', 'g'].forEach(function (id, z) {
        if (z === me) return; var sm = TR && TR[id].at(), O = M[id], g = sm || s[id], bi = baseAt(ud), A = tl[bi], B = tl[bi + 1], a = Math.min(1, dt * (sm ? 60 : 32)), ox = O.x, oy = O.y;
        if (!own && A.o === z && A.m) { g = A.m; if (B && B.o === z && B.m && B.u > A.u) { var q = clamp((ud - A.u) / (B.u - A.u), 0, 1); g = [A.m[0] + (B.m[0] - A.m[0]) * q, A.m[1] + (B.m[1] - A.m[1]) * q]; a = Math.min(1, dt * 60); } }
        O.x += (g[0] - O.x) * a; O.y += (g[1] - O.y) * a; O.vx = (O.x - ox) / dt; O.vy = (O.y - oy) / dt;
      });
      if (!own && rest > 0) {                             // מנגנים את מה שמגיע מהיריב
        var L = tl[tl.length - 1], mine = owner === me, tgt, r;
        ur += rest * 0.985;
        if (s.i) tgt = ud + rest;
        else if (mine || urN === seg) tgt = Math.min(ur, L.u + 0.13) - MARGIN;
        else tgt = passT ? passU + (t - passT) - lag - MARGIN : 0;
        var hold = !mine && urN !== seg && !passT;          // הונחה באמצע הסיבוב ועוד לא נגעו בה
        var gap = ud - tgt, Om = owner === 1 ? M.g : owner === 0 ? M.h : null;
        if (!mine && gap > 0.003) {                       // אני לפני מה שידוע: מאטים בדיוק כמה שצריך כדי שהידיעה תגיע לפני שהדיסקית מגיעה למחבט שלו
          var T = 0.3; cur = cur || at(ud);
          if (Om) { var up = owner === 1 ? -1 : 1, dist = (Om.y - cur.y) * up - D0, sp = cur.vy * up; if (sp > 0.05) T = dist > 0 ? dist / sp : 0.08; T = clamp(T, 0.05, 0.6); }
          r = clamp(T / (T + gap), 0.12, 1);
          if (Om && Math.hypot(cur.x - Om.x, cur.y - Om.y) < D0 + 0.01) r = 0;
          if (!spec && Math.hypot(cur.x - m.x, cur.y - m.y) < D0 + 0.02 && (cur.y - MID) * (guest ? -1 : 1) > -0.03) r = 0;      // הגיעה למחבט שלי לפני שהמסירה הגיעה: לא עוברת אותו
               // הגיעה למחבט שלו: מחכים לראות מה הוא עשה
        } else r = clamp(1 - gap / 0.12, 0, 1.3);
        rate = hold ? 0 : r === 0 ? 0 : rate + (r - rate) * Math.min(1, rest * 30);
        var nu = ud + rest * rate; if (mine) nu = Math.min(nu, L.u + 0.01); nu = Math.max(ud, nu);
        for (i = baseAt(ud) + 1; i < tl.length && tl[i].u <= nu + 1e-6; i++) {      // הפרש קטן בין הניחוש לעדכון הבא (למשל כשהוא דוחף אותה): גולשים
          if (tl[i].o === me) continue;                    // את שלי כבר ציירתי במקום המדויק
          var A0 = tl[i - 1], F = S.hkFly({ x: A0.x, y: A0.y, vx: A0.vx, vy: A0.vy }, tl[i].u - A0.u); off[0] += F.x - tl[i].x; off[1] += F.y - tl[i].y;
        }
        cur = at(nu, ud); ud = nu;
        for (i = Math.max(0, tl.length - 12); i < tl.length; i++) { var x = tl[i]; if (!x.f && x.u <= ud + 1e-6) { x.f = 1; if (x.k > 0.15 && t - hitAt > 0.05) { hitAt = t; hit(x.k, x.x, x.y, x.y > MID ? 0 : 1); } } }
      }
      var ol = Math.hypot(off[0], off[1]), dk = ol > 1e-4 ? Math.max(0, 1 - Math.min(ol * (1 - Math.exp(-dt / 0.06)), 4.5 * dt) / ol) : 0; off[0] *= dk; off[1] *= dk;      // תיקון גדול (אינטרנט גרוע): גלישה מהירה, לא קפיצה
      // הציור הסופי: לא בתוך קיר ולא מתחת למחבט
      var P = own || cur, q2 = { x: P.x + off[0], y: P.y + off[1], vx: 0, vy: 0 };
      var rests = owner === me && !live;                  // מונחת אצלי ומחכה: היא לא זזה, המחבט שלי נעצר עליה
      if (!own && !s.i && !spec && !rests) S.hkHit(q2, { x: m.x, y: m.y, vx: 0, vy: 0 });
      // לפני שהדיסקית שלי משתחררת: המחבט נשאר מאחוריה, כדי שלא אמצא את עצמי מכה אותה אחורה לשער שלי
      var late = rests && play && !s.i ? (guest ? m.y - (q2.y - D0) : q2.y + D0 - m.y) : 0; if (late > 0) m.y += (guest ? -1 : 1) * Math.min(late, 7 * dt);
      ['h', 'g'].forEach(function (id, z) {              // המחבט של היריב מצויר תמיד ליד הדיסקית ולא מעליה (הוא זז, לא היא)
        if ((z === me && (!rests || late > 0)) || s.i) return; var O = M[id], ex = O.x - q2.x, ey = O.y - q2.y, ed = Math.hypot(ex, ey); if (ed >= D0) return;
        if (ed < 1e-4) { ex = 0; ey = z ? -1 : 1; ed = 1; } O.x = q2.x + ex / ed * D0; O.y = q2.y + ey / ed * D0;
      });
      C.puck = { x: q2.x, y: q2.y, vx: P.vx, vy: P.vy };
      if (play) { if (!air) air = ctx.loop('air'); air.set({ v: 0.1, s: clamp(Math.hypot(P.vx, P.vy) / 3.4, 0, 1) * 0.5 }); }
    };
    C.status = function () {
      if (!C.st || ctx.phase() !== 'play') return '';
      var left = Math.max(0, Math.ceil((C.st.e - ctx.now()) / 1000));
      return Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) + ' · ראשון ל-5';
    };
    C.banner = function (g, f, k, who) {                        // "גול!" גדול בצבע של מי שהבקיע
      if (k < 0 || k >= 1) return; var c = colors(), z = k < 0.16 ? 1.9 - k / 0.16 * 0.9 : 1 + (k - 0.16) * 0.12, px = Math.min(f.w, f.h) * 0.17 * z;
      g.save(); g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.translate(f.w / 2, f.h / 2); g.rotate(-0.06); g.font = '900 ' + Math.round(px) + 'px Unbounded, Heebo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = px * 0.24; g.strokeStyle = '#0b0b14'; g.strokeText('גול!', 0, 0); g.lineWidth = px * 0.1; g.strokeStyle = who ? c.guest : c.host; g.strokeText('גול!', 0, 0); g.fillStyle = '#fff'; g.fillText('גול!', 0, 0); g.restore();
    };
    return C;
  }
  function Hockey(ctx) {
    var cv = ctx.canvas, flip = ctx.role === 'guest', goalAt = -1e9, scorer = 0, C = hockeyCore(ctx, { goal: function (w) { goalAt = performance.now(); scorer = w; } });
    cv.style.touchAction = 'none';
    function geo() { var f = fitCanvas(cv), s = Math.min(f.w / HK.W, f.h / HK.H) * 0.96; return { f: f, s: s, x0: (f.w - HK.W * s) / 2, y0: (f.h - HK.H * s) / 2 }; }
    function onMove(e) {
      var r = cv.getBoundingClientRect(), G = geo(), x = ((e.clientX - r.left) * G.f.dpr - G.x0) / G.s, y = ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s;
      C.want = flip ? [HK.W - x, HK.H - y] : [x, y]; e.preventDefault();
    }
    if (ctx.role !== 'spec') { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
    return {
      state: C.state, status: C.status,
      frame: function (dt) {
        C.frame(dt);
        var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, dpr = G.f.dpr, X = function (x) { return G.x0 + (flip ? HK.W - x : x) * S; }, Y = function (y) { return G.y0 + (flip ? HK.H - y : y) * S; };
        g.clearRect(0, 0, G.f.w, G.f.h);
        rrect(g, G.x0, G.y0, HK.W * S, HK.H * S, HK.CR * S); g.fillStyle = '#e9f1fc'; g.fill(); g.lineWidth = 5 * dpr; g.strokeStyle = '#8fa3cc'; g.stroke();
        g.strokeStyle = '#ff3f5e'; g.lineWidth = 3 * dpr; g.beginPath(); g.moveTo(X(0), Y(HK.H / 2)); g.lineTo(X(HK.W), Y(HK.H / 2)); g.stroke(); g.beginPath(); g.arc(X(HK.W / 2), Y(HK.H / 2), 0.16 * S, 0, TAU); g.stroke();
        [[0, c.guest], [HK.H, c.host]].forEach(function (q) { var w = HK.GOAL * S; g.fillStyle = q[1]; rrect(g, G.x0 + HK.W * S / 2 - w / 2, Y(q[0]) - 7 * dpr, w, 14 * dpr, 7 * dpr); g.fill(); });
        if (C.st) {
          var P = C.puck; g.beginPath(); g.arc(X(P.x), Y(P.y), HK.R * S, 0, TAU); g.fillStyle = '#15151f'; g.fill(); g.lineWidth = 3 * dpr; g.strokeStyle = '#ff7a1a'; g.stroke();
          [[C.mal.h, c.host], [C.mal.g, c.guest]].forEach(function (m) { g.beginPath(); g.arc(X(m[0].x), Y(m[0].y), HK.M * S, 0, TAU); g.fillStyle = m[1]; g.fill(); g.lineWidth = 2 * dpr; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(X(m[0].x), Y(m[0].y), HK.M * S * 0.45, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill(); });
        }
        C.banner(g, G.f, (performance.now() - goalAt) / 1300, scorer);
      },
      destroy: function () { cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); },
    };
  }

  /* ═════════════ בלוקים נופלים ═════════════
     זזים: חצים / WASD, או מחזיקים אצבע במקום שרוצים ללכת. דחיפה: E (או רווח), או הכפתור בפינה. */
  var BK = { W: 7, H: 9, PR: 0.28, REACH: 1.05, SPD: 2.7 };
  // הצלילים של המשחק: אזהרה, אריחים שנשברים, דחיפה, נפילה ונקודה
  function bkSounds(ctx, s, st, own) {                    // own = הדחיפה שלי כבר נשמעה כשלחצתי
    if (!st) return; var w = 0, f = 0, spec = ctx.role === 'spec', my = ctx.role === 'guest' ? 1 : 0;
    if (s.r === st.r) for (var i = 0; i < s.t.length; i++) { if (s.t[i] === '#' && st.t[i] !== '#') f++; else if (s.t[i] !== '0' && st.t[i] === '0') w++; }
    if (w) ctx.sfx('warn', { v: 0.7 }); if (f) ctx.sfx('crumble', { v: Math.min(1, 0.55 + f * 0.12) });
    ['h', 'g'].forEach(function (k, j) {
      var o = k === 'h' ? 'g' : 'h', mine = spec || j === my;
      if (s[k][5] !== st[k][5] && (s[o][2] !== st[o][2] || !own || j !== my)) ctx.sfx(s[o][2] !== st[o][2] ? 'punch' : 'whiff', { v: mine ? 1 : 0.75 });
      if (s[k][4] && !st[k][4]) ctx.sfx('fall', { v: mine ? 1 : 0.7 });
    });
    if (s.sc[0] + s.sc[1] > st.sc[0] + st.sc[1] && Math.max(s.sc[0], s.sc[1]) < 2) ctx.sfx('point', { me: spec || s.sc[my] > st.sc[my], at: 0.55 });
  }
  /* blocksCore = הכול חוץ מהציור: מקשים, מגע, ג'ויסטיק, רשת, צלילים וכיתוב. הציור ב-duel-blocks.js.
     view = { size(): [רוחב, גובה], unit(f): כמה פיקסלים משבצת, me(f): איפה השחקן שלי על המסך, push(): דחפתי עכשיו }
     הדמות שלי זזה מיד, לפי אותם חוקים כמו בשרת, ולא מחכה לו. השרת מחליט: אם הוא לא מסכים היא גולשת בעדינות למקום שלו.
     מישהו דחף אותי, נפלתי או שהסיבוב לא התחיל: מציירים אותי לפי השרת, כמו את היריב. */
  function blocksCore(ctx, view) {
    var cv = ctx.canvas, spec = ctx.role === 'spec', me = ctx.role === 'guest' ? 1 : 0, my = me ? 'g' : 'h', keys = {}, hold = null, joy = null, sent = '', sentAt = 0, lastF = null, TA = Math.PI * 2;
    var tr = [0, 1].map(function () { return H.trail(ctx, { jump: 1.6, soft: 120 }); }), P = null, HP = [], cor = [0, 0], shown = null, mode = '', sm = [0, 0], smT = 0, lastT = 0, cool = 0, pushT = 0, C = { st: null, live: false, me: me, my: my, spec: spec };
    cv.style.touchAction = 'none';
    function touch() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches; }
    function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
    C.touch = touch;
    // הפס הפנוי מתחת ללוח (בטלפון: ג'ויסטיק משמאל, דחיפה מימין)
    C.res = function () { var z = view.size(), w = z[0], h = z[1]; return !spec && w < h * 0.95 ? (touch() ? Math.min(h * 0.27, 190) : Math.min(h * 0.16, 96)) : 0; };
    function btnR(f) { var u = view.unit(f), d = f.dpr; return touch() ? cl(u * 0.95, 46 * d, 70 * d) : cl(u * 0.62, 28 * d, 46 * d); }
    C.btn = function (f) { var r = btnR(f), rs = C.res(); return { x: f.w - r - 16 * f.dpr, y: rs && touch() ? f.h - rs * f.dpr / 2 : f.h - r - 14 * f.dpr, r: r }; };
    C.joyPos = function (f) { var d = f.dpr, sh = C.res() * d, r = cl((sh || f.h * 0.22) * 0.36, 40 * d, 68 * d); return { x: 18 * d + r, y: sh ? f.h - sh / 2 : f.h - r - 18 * d, r: r }; };
    C.joy = function () { return joy; };
    function free(T) { var s = C.st, q = s && s[my]; return !spec && C.live && ctx.phase() === 'play' && T >= s.w && !s.n && !q[4] && q[2] <= T; }      // מותר לי לזוז עכשיו?
    C.cool = function () { return C.st ? Math.max(C.st[my][3], cool) : 0; };      // עד מתי אי אפשר לדחוף שוב
    function push() {
      if (spec || ctx.phase() !== 'play') return; var T = ctx.now(), o = C.at(1 - me); ctx.send({ t: 'push', e: Math.round(T), o: Math.round(o.t || T) });
      if (!free(T) || C.cool() > T) return; pushT = T; cool = T + ctx.rtt() + 2500; ctx.sfx('whiff', { v: 1 }); if (view.push) view.push();
    }
    function kd(e) {
      var k = H.key(e);
      if (k === 'e' || k === 'space' || k === 'enter') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) push(); return; }
      if (/^(arrowup|arrowdown|arrowleft|arrowright|w|a|s|d)$/.test(k)) { keys[k] = e.type === 'keydown'; e.preventDefault(); }
    }
    function blurKeys() { keys = {}; hold = null; joy = null; }
    function local(e) { var r = cv.getBoundingClientRect(), f = lastF || fitCanvas(cv); return { f: f, x: (e.clientX - r.left) * f.dpr, y: (e.clientY - r.top) * f.dpr }; }
    function pd(e) {
      var p = local(e), b = C.btn(p.f); e.preventDefault();
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.25) { push(); return; }
      if (e.button === 2) { push(); return; }
      if (touch()) { var j = C.joyPos(p.f), rs = C.res(); if (Math.hypot(p.x - j.x, p.y - j.y) < j.r * 1.7 || (rs && p.y > p.f.h - rs * p.f.dpr && p.x < b.x - b.r * 1.3)) { joy = { id: e.pointerId, x: p.x, y: p.y }; return; } }
      hold = { id: e.pointerId, x: p.x, y: p.y };
    }
    function pm(e) { var p; if (hold && e.pointerId === hold.id) { p = local(e); hold.x = p.x; hold.y = p.y; } if (joy && e.pointerId === joy.id) { p = local(e); joy.x = p.x; joy.y = p.y; } }
    function pu(e) { if (hold && e.pointerId === hold.id) hold = null; if (joy && e.pointerId === joy.id) joy = null; }
    function noMenu(e) { e.preventDefault(); }
    if (!spec) {
      window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); window.addEventListener('blur', blurKeys);
      cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
      cv.addEventListener('contextmenu', noMenu);
    }
    /* כל תמונה: לאן אני רוצה ללכת (על המסך: ימינה ולמטה חיובי). מחזיר את הכיוון גם לציור */
    C.dir = [0, 0];
    C.frame = function (f) {
      lastF = f; if (spec || !C.live || ctx.phase() !== 'play') { C.dir = [0, 0]; P = null; return; }
      var pn = performance.now(), vx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), vy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0), u = view.unit(f);
      if (hold) {
        var m = view.me(f), dx = hold.x - m[0], dy = hold.y - m[1], l = Math.hypot(dx, dy);
        if (l > u * 0.15) { vx = dx / l * Math.min(1, l / (u * 0.6)); vy = dy / l * Math.min(1, l / (u * 0.6)); } else { vx = 0; vy = 0; }
      }
      if (joy) {
        var J = C.joyPos(f), jx = joy.x - J.x, jy = joy.y - J.y, jl = Math.hypot(jx, jy);
        if (jl > J.r * 0.16) { var k = Math.min(1, jl / (J.r * 0.75)); vx = jx / jl * k; vy = jy / jl * k; } else { vx = 0; vy = 0; }
      }
      C.dir = [vx, vy];
      var key = vx.toFixed(2) + ',' + vy.toFixed(2);
      var T = ctx.now(); if (key !== sent || pn - sentAt > 400) { ctx.send({ t: 'v', x: +vx.toFixed(2), y: +vy.toFixed(2), e: Math.round(T) }); sent = key; sentAt = pn; }
      drive(T, Math.min(0.1, (pn - lastT) / 1000), vx, vy); lastT = pn;
    };
    function drive(T, dt, vx, vy) {
      if (!free(T)) { P = null; return; } if (!P) { var a = C.at(me); P = [a[0], a[1]]; HP = []; cor = [0, 0]; }
      var l = Math.max(1, Math.hypot(vx, vy)), sg = me ? -1 : 1, o = tr[1 - me].at(), dx, dy, d, w; P[2] = vx / l * sg * BK.SPD; P[3] = vy / l * sg * BK.SPD; P[0] += P[2] * dt; P[1] += P[3] * dt;
      if (o && !C.st[me ? 'h' : 'g'][4]) { dx = P[0] - o[0]; dy = P[1] - o[1]; d = Math.hypot(dx, dy); if (d < BK.PR * 2 && d > 1e-6) { w = (BK.PR * 2 - d) * (1 - Math.pow(0.5, dt / 0.033)) / d; P[0] += dx * w; P[1] += dy * w; } }
      w = 1 - Math.exp(-9 * dt); dx = cor[0] * w; dy = cor[1] * w; cor[0] -= dx; cor[1] -= dy; P[0] += dx; P[1] += dy; HP.forEach(function (h) { h[1] += dx; h[2] += dy; });
      P[0] = cl(P[0], 0.05, BK.W - 0.05); P[1] = cl(P[1], 0.05, BK.H - 0.05); HP.push([T, P[0], P[1]]); while (HP.length > 2 && T - HP[1][0] > 700) HP.shift();
    }
    // השרת אמר איפה הייתי ברגע ts. שם נמצאת התנועה שלי עד לפני הלוך-חזור אחד, אז משווים לאותו רגע אצלי ומתקנים קצת בכל פעם
    function fix(q, ts) {
      var t = ts - ctx.rtt() + 16, i = HP.length - 1, a, b, u, ex, ey, g; if (!P || !HP.length || HP[0][0] > t || q[2] > ts - 60) return; while (i > 0 && HP[i][0] > t) i--; a = HP[i]; b = HP[i + 1] || a; u = b[0] > a[0] ? cl((t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
      ex = q[0] - a[1] - (b[1] - a[1]) * u; ey = q[1] - a[2] - (b[2] - a[2]) * u; g = Math.hypot(ex, ey);
      if (g > 0.9) { var k = Math.exp(-(performance.now() - smT) / 90); sm = [sm[0] * k - ex, sm[1] * k - ey]; smT = performance.now(); P[0] += ex; P[1] += ey; HP.forEach(function (h) { h[1] += ex; h[2] += ey; }); cor = [0, 0]; }
      else { g = g < 0.045 && !P[2] && !P[3] ? 0 : 0.6; cor = [ex * g, ey * g]; }
    }
    /* מקומות השחקנים: השרת שולח 30 פעם בשנייה עם השעה שלו, וכאן ממלאים ביניהן. הודעה שמאחרת לא מקפיצה אף אחד */
    C.state = function (s) {
      var ts = s.ts || ctx.now(), old = C.live ? C.st : null, own = pushT && s[my][5] > pushT;
      if (old && s.r !== old.r) { tr[0].clear(); tr[1].clear(); P = shown = null; sm = [0, 0]; cool = pushT = 0; }
      tr[0].add(ts, [s.h[0], s.h[1]]); tr[1].add(ts, [s.g[0], s.g[1]]); if (own) pushT = 0; else if (pushT && ts > pushT + ctx.rtt() + 250) cool = pushT = 0;      // השרת לא קיבל את הדחיפה
      C.early = !!own; bkSounds(ctx, s, old, own); C.st = s; C.live = true; fix(s[my], ts); ctx.score(s.sc[0], s.sc[1]);
    };
    C.at = function (k) {
      var own = k === me && P, v = own ? null : tr[k].at(), r = own ? [P[0], P[1], P[2] || 0, P[3] || 0] : v ? [cl(v[0], -0.6, BK.W + 0.6), cl(v[1], -0.6, BK.H + 0.6), v.vx || 0, v.vy || 0] : [3.5, k ? 1.5 : 7.5, 0, 0], t, q;
      r.t = v ? v.t : ctx.now(); if (k !== me || spec) return r;
      // מעבר בין "אני מזיז" ל"השרת מזיז": בלי קפיצה
      t = performance.now(); if (mode !== (own ? 'me' : 'srv')) { mode = own ? 'me' : 'srv'; if (shown) { sm = [shown[0] - r[0], shown[1] - r[1]]; smT = t; } } q = Math.exp(-(t - smT) / 90); r[0] += sm[0] * q; r[1] += sm[1] * q; shown = [r[0], r[1]]; return r;
    };
    C.status = function () {
      var st = C.st; if (!C.live || ctx.phase() !== 'play') return '';
      var now = ctx.now();
      if (st.n) { var a = st.h[4], b = st.g[4]; return a && b ? 'שניהם נפלו' : a ? ctx.names.host + ' נפל' : b ? ctx.names.guest + ' נפל' : 'סיבוב נגמר'; }
      if (now < st.w) return 'סיבוב ' + st.r + ' · ראשון ל-2';
      if (spec) return 'סיבוב ' + st.r;
      var cd = C.cool() - now;
      return cd > 0 ? 'דחיפה בעוד ' + (cd / 1000).toFixed(1) : 'דחיפה מוכנה';
    };
    C.hint = function () { return touch() ? 'ג\'ויסטיק משמאל לזוז · דחיפה מימין' : 'חצים / WASD לזוז · E לדחוף'; };
    C.destroy = function () {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); window.removeEventListener('blur', blurKeys);
      cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu);
      cv.removeEventListener('contextmenu', noMenu);
    };
    return C;
  }
  function Blocks(ctx) {
    var st = null, cv = ctx.canvas, flip = ctx.role === 'guest', keys = {}, hold = null, sent = '', sentAt = 0, pos = { h: [3.5, 7.5], g: [3.5, 1.5] };
    var gone = {}, prevT = '', myIdx = ctx.role === 'guest' ? 'g' : 'h', lastPush = { h: 0, g: 0 };
    cv.style.touchAction = 'none';
    function geo() {
      var f = fitCanvas(cv), s = Math.min(f.w / (BK.W + 0.6), f.h / (BK.H + 1.6));
      return { f: f, s: s, x0: (f.w - BK.W * s) / 2, y0: (f.h - BK.H * s) / 2 - s * 0.3 };
    }
    var VX = function (x) { return flip ? BK.W - x : x; }, VY = function (y) { return flip ? BK.H - y : y; };
    function btn(G) { var r = G.s * 0.62; return { x: G.f.w - r - 14 * G.f.dpr, y: G.f.h - r - 14 * G.f.dpr, r: r }; }
    function push() { if (ctx.role !== 'spec' && ctx.phase() === 'play') ctx.send({ t: 'push' }); }
    function kd(e) {
      var k = H.key(e);
      if (k === 'e' || k === 'space' || k === 'enter') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) push(); return; }
      if (/^(arrowup|arrowdown|arrowleft|arrowright|w|a|s|d)$/.test(k)) { keys[k] = e.type === 'keydown'; e.preventDefault(); }
    }
    function local(e) { var r = cv.getBoundingClientRect(), G = geo(); return { G: G, x: (e.clientX - r.left) * G.f.dpr, y: (e.clientY - r.top) * G.f.dpr }; }
    function pd(e) {
      var p = local(e), b = btn(p.G); e.preventDefault();
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.25) { push(); return; }
      if (e.button === 2) { push(); return; }
      hold = { id: e.pointerId, x: p.x, y: p.y };
    }
    function pm(e) { if (hold && e.pointerId === hold.id) { var p = local(e); hold.x = p.x; hold.y = p.y; } }
    function pu(e) { if (hold && e.pointerId === hold.id) hold = null; }
    function noMenu(e) { e.preventDefault(); }
    if (ctx.role !== 'spec') {
      window.addEventListener('keydown', kd); window.addEventListener('keyup', kd);
      cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
      cv.addEventListener('contextmenu', noMenu);
    }
    function tile(g, x, y, s, top, side, a) {
      g.globalAlpha = a;
      g.fillStyle = side; rrect(g, x + s * 0.05, y + s * 0.12, s * 0.9, s * 0.9, s * 0.12); g.fill();
      g.fillStyle = top; rrect(g, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, s * 0.12); g.fill();
      g.globalAlpha = 1;
    }
    return {
      state: function (s) {
        var now = performance.now();
        if (prevT && s.t.length === prevT.length) for (var i = 0; i < s.t.length; i++) if (s.t[i] === '#' && prevT[i] !== '#') { gone[i] = now; }
        bkSounds(ctx, s, st);
        if (st && s.r !== st.r) gone = {};
        ['h', 'g'].forEach(function (k, j) { if (st && s[k][5] !== st[k][5]) lastPush[k] = now; });
        prevT = s.t; st = s; ctx.score(s.sc[0], s.sc[1]);
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        var now = ctx.now();
        if (st.n) { var a = st.h[4], b = st.g[4]; return a && b ? 'שניהם נפלו' : a ? ctx.names.host + ' נפל' : b ? ctx.names.guest + ' נפל' : 'סיבוב נגמר'; }
        if (now < st.w) return 'סיבוב ' + st.r + ' · ראשון ל-2';
        if (ctx.role === 'spec') return 'סיבוב ' + st.r;
        var cd = st[myIdx][3] - now;
        return cd > 0 ? 'דחיפה בעוד ' + (cd / 1000).toFixed(1) : 'דחיפה מוכנה';
      },
      frame: function (dt) {
        var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, now = ctx.now(), pnow = performance.now();
        // שליחת כיוון
        if (ctx.role !== 'spec' && st && ctx.phase() === 'play') {
          var vx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), vy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
          if (hold) {
            var m = pos[myIdx], mx = G.x0 + VX(m[0]) * S, my = G.y0 + VY(m[1]) * S, dx = hold.x - mx, dy = hold.y - my, l = Math.hypot(dx, dy);
            if (l > S * 0.15) { vx = dx / l * Math.min(1, l / (S * 0.6)); vy = dy / l * Math.min(1, l / (S * 0.6)); } else { vx = 0; vy = 0; }
          }
          var key = vx.toFixed(2) + ',' + vy.toFixed(2);
          if (key !== sent || pnow - sentAt > 400) { ctx.send({ t: 'v', x: +vx.toFixed(2), y: +vy.toFixed(2) }); sent = key; sentAt = pnow; }
        }
        g.clearRect(0, 0, G.f.w, G.f.h);
        if (!st) return;
        // האריחים
        for (var ty = 0; ty < BK.H; ty++) for (var tx = 0; tx < BK.W; tx++) {
          var i = ty * BK.W + tx, ch = st.t.charAt(i), vx0 = flip ? BK.W - 1 - tx : tx, vy0 = flip ? BK.H - 1 - ty : ty;
          var x = G.x0 + vx0 * S, y = G.y0 + vy0 * S;
          if (ch === '#') {
            var k = gone[i] ? (pnow - gone[i]) / 450 : 1;
            if (k < 1) { g.save(); g.translate(x + S / 2, y + S / 2 + k * S * 0.6); g.scale(1 - k * 0.5, 1 - k * 0.5); tile(g, -S / 2, -S / 2, S, '#ff6a3d', '#7a2412', 1 - k); g.restore(); }
            continue;
          }
          if (ch === '0') tile(g, x, y, S, (tx + ty) % 2 ? '#2b2d3a' : '#262835', '#15161e', 1);
          else {
            var n = +ch, blink = Math.sin(pnow / (40 + n * 18)) > 0;
            tile(g, x, y, S, blink ? '#ff6a3d' : '#ffb03d', '#7a2412', 1);
          }
        }
        // השחקנים
        var a = Math.min(1, dt * 16);
        ['h', 'g'].forEach(function (k) { pos[k] = [pos[k][0] + (st[k][0] - pos[k][0]) * a, pos[k][1] + (st[k][1] - pos[k][1]) * a]; });
        [['h', c.host, 'host'], ['g', c.guest, 'guest']].forEach(function (p) {
          var P = st[p[0]], x = G.x0 + VX(pos[p[0]][0]) * S, y = G.y0 + VY(pos[p[0]][1]) * S, R = BK.PR * S;
          var fell = P[4], downNow = P[2] > now;
          var sc = 1; if (fell) sc = Math.max(0, 1 - (now - fell) / 600);
          if (sc <= 0) return;
          var pk = (pnow - lastPush[p[0]]) / 350;
          if (pk < 1) { g.globalAlpha = 1 - pk; g.strokeStyle = p[1]; g.lineWidth = 4 * G.f.dpr; g.beginPath(); g.arc(x, y, R + pk * BK.REACH * S * 0.8, 0, TAU); g.stroke(); g.globalAlpha = 1; }
          g.save(); g.translate(x, y + (fell ? (1 - sc) * S * 0.5 : 0)); g.scale(sc, sc * (downNow ? 0.55 : 1));
          g.beginPath(); g.ellipse(0, R * 0.7, R * 0.9, R * 0.35, 0, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill();
          g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = p[1]; g.shadowColor = p[1]; g.shadowBlur = 14 * G.f.dpr; g.fill(); g.shadowBlur = 0;
          g.lineWidth = 3 * G.f.dpr; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke();
          g.restore();
          if (downNow && !fell) for (var j = 0; j < 3; j++) { var an = pnow / 200 + j * TAU / 3; label(g, '✦', x + Math.cos(an) * R * 1.2, y - R * 0.9 + Math.sin(an) * R * 0.35, R * 0.6, '#ffd23f'); }
          if (ctx.role === p[2] && now < st.w) label(g, 'אתה', x, y - R * 2, S * 0.3, '#fff');
        });
        // כפתור הדחיפה
        if (ctx.role !== 'spec') {
          var b = btn(G), cd = st[myIdx][3] - now, ready = cd <= 0;
          g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fillStyle = ready ? (ctx.role === 'guest' ? c.guest : c.host) : 'rgba(255,255,255,0.1)'; g.fill();
          if (!ready) { g.beginPath(); g.moveTo(b.x, b.y); g.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - cd / 2500)); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill(); }
          label(g, 'דחיפה', b.x, b.y, b.r * 0.42, ready ? '#060607' : 'rgba(255,255,255,0.7)', 900);
          if (now < st.w && st.r === 1) label(g, isTouch() ? 'מחזיקים אצבע איפה שרוצים ללכת' : 'חצים / WASD לזוז · E לדחוף', G.f.w / 2, G.y0 + BK.H * S + S * 0.45, S * 0.28, 'rgba(255,255,255,0.75)');
        }
      },
      destroy: function () {
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd);
        cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu);
        cv.removeEventListener('contextmenu', noMenu);
      },
    };
  }

  /* ═════════════ סנייפר (רק במחשב) ═════════════
     WASD ללכת, Shift ללכת לאט בלי רעש, רווח לקפוץ, עכבר להסתכל, ימני כוונת, שמאלי ירייה. פגיעה אחת = נקודה, ראשון ל-3. */
  /* ── השחקן: תנועה, קפיצה, כיוון, ירי, צעדים וכל הצלילים. משותף לתלת-ממד ולגרסה השטוחה.
     fx = { shot(ירייה, שלי?), spawn() } (לא חובה) ── */
  function snCore(ctx, fx) {
    var S = window.DuelShared, SN = S.SN, M = S.snBuild(S.SN_MAPS[(ctx.map | 0) % S.SN_MAPS.length]), N = M.N, role = ctx.role, spec = role === 'spec', cv = ctx.canvas; fx = fx || {};
    var myK = role === 'guest' ? 'g' : 'h', opK = role === 'guest' ? 'h' : 'g', keys = {}, ver = -1, fix = -1, sentAt = 0, T = { h: H.trail(ctx, { ang: [3], jump: 2.5 }), g: H.trail(ctx, { ang: [3], jump: 2.5 }) }, lastSid = 0, stepD = 0, snd = null, fellSnd = false, wasWait = false;
    var clk = 0, clkAt = 0, lastAu = 0, hid = { on: 0, x: 0, y: 0, t: 0 };      // clk = השעון של התנועה שלי (השרת בודק לפיו). hid = היריב מוסתר: השרת לא שולח איפה הוא, רק אם שומעים אותו
    var me = { x: N / 2, y: N / 2, z: 0, a: 0, p: 0, vz: 0, g: true, vx: 0, vy: 0 };
    var C = { M: M, N: N, SN: SN, st: null, me: me, myK: myK, opK: opK, scoped: false, scopeAt: 0, kick: 0, moving: 0, speed: 0, bob: 0, flashAt: -1e9, hitAt: -1e9, landK: 0, fallAt: -1e9, bloom: 0.16 };
    var opp = { x: 0, y: 0, z: 0, d: 0, air: false, seen: false }, GROUND = { sun: 'sand', sky: 'grass', lava: 'stone', maze: 'metal' }[M.key] || 'stone', PLANK = M.key === 'lava' || M.key === 'maze' ? 'metal' : 'wood', ENV = M.key;
    function now() { return ctx.now(); }
    function scope(on) { if (C.scoped === on) return; C.scoped = on; if (on) C.scopeAt = performance.now(); ctx.sfx('scope', { out: !on }); }
    var look = spec ? null : H.mouseLook(cv, {
      sens: H.snSens,      // הרגישות מהממיר (כמו ב-GALGAIM). עם הכוונת הסיבוב איטי באותו יחס כמו תמיד
      move: function (dx, dy) { var k = H.snSens.rad() * (C.scoped ? 0.0006 / 0.0023 : 1); me.a += dx * k; me.p = clamp(me.p - dy * k, -1.4, 1.4); },
      down: function (b) { if (b === 2) { if (alive(myK)) scope(true); } else if (b === 0) shoot(); },
      up: function (b) { if (b === 2) scope(false); }, lost: function () { scope(false); },
    });
    function kd(e) { var k = H.key(e); if (/^(w|a|s|d|space|shift|arrowup|arrowdown|arrowleft|arrowright)$/.test(k)) { keys[k] = e.type === 'keydown'; e.preventDefault(); } }
    function blur() { keys = {}; scope(false); }
    if (!spec) { window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); window.addEventListener('blur', blur); }
    function alive(k) { return !!(C.st && C.st[k][3]); }
    function held() { return C.st && now() < (C.st[myK][9] || 0); }
    C.alive = alive; C.held = held;
    C.ready = function () { var s = C.st; return s && now() >= s[myK][5] && now() >= s.w && alive(myK) && ctx.phase() === 'play' && !s.n && !held(); };
    C.zoomed = function () { return C.scoped && performance.now() - C.scopeAt > 120; };
    function bloomNow() {                                       // כמה הירייה יכולה לסטות (ברדיאנים). הכוונת על המסך מציירת בדיוק את זה
      var steady = C.scoped && performance.now() - C.scopeAt > 280, sp = C.speed;
      if (C.scoped) return !me.g ? 0.12 : (steady ? 0 : 0.06) + (sp > 0.5 ? 0.03 : 0);
      return !me.g ? 0.34 : 0.165 + 0.085 * clamp(sp / SN.RUN, 0, 1);
    }
    function shoot() {
      if (!C.ready()) return;
      // שולחים לאן הכוונת מצביעה. כמה הכדור סוטה קובע השרת (bloomNow רק מציירת את אותו עיגול על המסך)
      var a = me.a, p = C.autoPitch ? C.autoPitch() : me.p, o = drawnAt();
      if (!(ctx.srv >= 2)) { var r = bloomNow() * Math.sqrt(Math.random()), q = Math.random() * TAU; p = clamp(p + Math.sin(q) * r, -1.45, 1.45); a += Math.cos(q) * r / Math.max(0.3, Math.cos(me.p)); }
      send(true); ctx.send({ t: 'shot', k: +clk.toFixed(1), a: Math.round(a * 1e4) / 1e4, p: Math.round(p * 1e4) / 1e4, o: o });
      C.flashAt = performance.now(); C.kick = 1; ctx.sfx('shot', { env: ENV });
    }
    function send(force) {
      var t = performance.now(); if (ctx.phase() !== 'play') { if (!spec && t - clkAt > 400) { clkAt = t; ctx.send({ t: 'k', k: +clk.toFixed(1) }); } return; }      // עוד לפני ההתחלה: השרת לומד את השעון שלי
      if (!force && t - sentAt < 45) return; sentAt = t;
      ctx.send({ t: 'pos', k: +clk.toFixed(1), v: ver, f: fix, x: +me.x.toFixed(3), y: +me.y.toFixed(3), z: +me.z.toFixed(3), a: +me.a.toFixed(4), p: +me.p.toFixed(4), s: C.scoped ? Math.max(1, Math.round(t - C.scopeAt)) : 0, j: me.g ? 0 : 1, w: +C.speed.toFixed(2), o: drawnAt() });
    }
    function drawnAt() { var p = C.posAt(opK, performance.now()); return p && p.ts ? Math.round(p.ts) : 0; }      // מאיזה רגע (בשעון השרת) היריב שמצויר עכשיו על המסך
    C.posAt = function (k) { var v = T[k].at(); return v ? { ts: v.t, x: v[0], y: v[1], z: v[2], a: v[3], p: v[4] } : null; };      // שחקן אחר באיחור קטן, כדי שהתנועה תהיה חלקה
    C.sees = function (o) {                                     // יש קו ראייה נקי מהעין שלי לאמצע הגוף שלו?
      var d = Math.hypot(o.x - me.x, o.y - me.y), z0 = me.z + SN.EYE; return [0.9, 0.45].some(function (h) { return S.snTrace(M, me.x, me.y, z0, Math.atan2(o.y - me.y, o.x - me.x), Math.atan2(o.z + h - z0, d), d).side === -1; });
    };
    function from(x, y, far) {                                  // איך נשמע משהו שקרה שם: עוצמה, צד ועמעום
      var dx = x - me.x, dy = y - me.y, d = Math.hypot(dx, dy); return { v: 1 / (1 + Math.pow(d / far, 1.7)), pan: d < 0.4 ? 0 : (-dx * Math.sin(me.a) + dy * Math.cos(me.a)) / d * 0.9, d: d };
    }
    C.frame = function (dt) {
      var s = C.st; C.kick = Math.max(0, C.kick - dt * 6); C.landK = Math.max(0, C.landK - dt * 5); clk += dt * 1000;
      if (spec) return; if (!s) { send(false); return; }
      var t = now(), cut = ctx.quiet && ctx.quiet() > 1500, play = ctx.phase() === 'play' && t >= s.w && alive(myK) && !held() && !(cut && me.g);      // cut = החיבור נפל: נוחתים ועומדים במקום, כי השרת לא יקבל תנועה ישנה יותר
      if (keys.arrowleft) me.a -= 2.2 * dt; if (keys.arrowright) me.a += 2.2 * dt;
      if (wasWait && t >= s.w && ctx.phase() === 'play') { wasWait = false; ctx.sfx('tap'); }
      var f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), r = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), l = Math.hypot(f, r) || 1, sp = C.scoped ? SN.AIM : keys.shift ? SN.WALK : SN.RUN;
      if (!play) { f = r = 0; } if (cut) f = r = me.vx = me.vy = 0;
      var tx = (Math.cos(me.a) * f - Math.sin(me.a) * r) / l * sp, ty = (Math.sin(me.a) * f + Math.cos(me.a) * r) / l * sp, k = Math.min(1, dt * (me.g ? 15 : 3.5)); me.vx += (tx - me.vx) * k; me.vy += (ty - me.vy) * k;
      if (play) for (var n = Math.max(1, Math.ceil(dt / 0.012)), i = 0; i < n; i++) {
        var ox = me.x, oy = me.y, e = S.snStep(M, me, me.vx, me.vy, keys.space && i === 0 && !cut, dt / n);
        if (me.x === ox) me.vx *= 0.6; if (me.y === oy) me.vy *= 0.6;
        if (e === 'jump') ctx.sfx('jump', { v: 0.6 }); if (e === 'land') { ctx.sfx('land', { v: 0.6 }); C.landK = 1; }
      }
      C.speed = play ? Math.hypot(me.vx, me.vy) : 0; var loud = C.speed > 2.2 && me.g;
      if (me.g) { C.bob += C.speed * dt * 3.4; stepD += C.speed * dt; }
      if (stepD > 1.12) { stepD = 0; if (loud) ctx.sfx('step', { v: 0.3, s: M.at(Math.floor(me.x), Math.floor(me.y)) === '=' ? PLANK : GROUND, gap: 120 }); }
      C.moving += (clamp(me.g ? C.speed / SN.RUN : 0, 0, 1) - C.moving) * Math.min(1, dt * 9); C.bloom += (bloomNow() - C.bloom) * Math.min(1, dt * 14);
      if (me.z < -0.9 && !fellSnd) { fellSnd = true; C.fallAt = performance.now(); scope(false); ctx.sfx('fall'); if (M.key === 'sun') ctx.sfx('splash', { at: 0.12 }); }
      send(false); others(dt); ambient();
    };
    function others(dt) {                                       // הצעדים, הקפיצות והנחיתות של היריב: לפי מרחק, צד, ואם יש קיר בינינו
      if (hid.on) {                                             // מוסתר. אם הוא רץ קרוב, שומעים את הצעדים שלו מהכיוון הכללי
        opp.on = false; hid.t += dt; if (hid.on === 2 && alive(opK) && hid.t > 1.12 / SN.RUN) { hid.t = 0; var h = from(hid.x, hid.y, 4.2); ctx.sfx('step', { v: 1.15 * h.v, pan: h.pan, lp: 1500, s: GROUND, gap: 0 }); } return;
      }
      var o = C.posAt(opK, performance.now()); if (!o) return; if (!opp.on || !alive(opK)) { opp.on = true; opp.x = o.x; opp.y = o.y; opp.z = o.z; opp.d = 0; opp.v = 0; return; }
      var mv = Math.hypot(o.x - opp.x, o.y - opp.y), v = mv / Math.max(dt, 0.004); opp.v += (Math.min(6, v) - opp.v) * Math.min(1, dt * 12); if (mv < 1) opp.d += mv;
      var fl = S.snFloor(M, o.x, o.y, o.z), air = o.z > fl + 0.1, q = from(o.x, o.y, 4.2), lp = C.sees(o) ? 9000 : 1500;
      if (opp.v > 2.2 && !air && opp.d > 1.12) { opp.d = 0; ctx.sfx('step', { v: 1.15 * q.v, pan: q.pan, lp: lp, s: GROUND, gap: 0 }); } else if (opp.v <= 2.2) opp.d = Math.min(opp.d, 0.6);
      if (air && !opp.air && o.z > opp.z) ctx.sfx('jump', { v: 0.8 * q.v, pan: q.pan, lp: lp }); if (!air && opp.air) ctx.sfx('land', { v: q.v, pan: q.pan, lp: lp });
      opp.air = air; opp.x = o.x; opp.y = o.y; opp.z = o.z;
    }
    function ambient() {
      if (ctx.phase() === 'over') { if (snd) { snd.stop(); snd = null; } return; }
      // בלי רעש רקע (רוח/ים): GalGM שמע אותו כרעש סטטי
    }
    C.onState = function (s) {
      var t = performance.now(), prev = C.st, P = s[myK], moved = false;
      if (s.v !== ver) { moved = true; ver = s.v; T.h.clear(); T.g.clear(); opp.on = false; me.p = 0; wasWait = true; C.newRound = true; }
      else if (P[4] !== fix) moved = true;
      if (moved && !spec) { me.x = P[0]; me.y = P[1]; me.z = P[6]; if (s.v !== (prev && prev.v) || (prev && P[8] !== prev[myK][8])) { me.a = P[2]; me.p = 0; } me.vz = me.vx = me.vy = 0; me.g = true; fellSnd = false; }
      fix = P[4]; if (moved && fx.spawn) fx.spawn();
      var O2 = spec ? null : s[opK]; hid.on = O2 ? O2[10] || 0 : 0; if (hid.on) { hid.x = O2[0]; hid.y = O2[1]; }
      (s.au || []).forEach(function (q) { if (q[0] <= lastAu) return; lastAu = q[0]; if (!prev || !hid.on) return; var h = from(q[2], q[3], 4.2); ctx.sfx(q[1] === 'j' ? 'jump' : 'land', { v: (q[1] === 'j' ? 0.8 : 1) * h.v, pan: h.pan, lp: 1500 }); });
      ['h', 'g'].forEach(function (k) { var O = s[k]; if (k === opK && hid.on) T[k].clear(); else T[k].add((s.ts || now()) - (O[11] || 0), [O[0], O[1], O[6], O[2], O[7]]); });
      C.st = s; if (!spec && !alive(myK)) scope(false);
      (s.s || []).forEach(function (q) {
        if (q.i <= lastSid) return; lastSid = q.i; if (!prev) return; var mine = !spec && (q.w === 0) === (role !== 'guest'), far = from(q.x, q.y, 16), end = Math.max(s.sc[0], s.sc[1]) >= 3; if (fx.shot) fx.shot(q, mine);
        if (spec) { ctx.sfx('shot', { bolt: false, env: ENV }); return; }
        if (!mine) {
          ctx.sfx('shot', { v: 0.3 + far.v * 0.7, pan: far.pan, lp: clamp(16000 / (1 + far.d / 6), 1800, 16000), bolt: false, gap: 0, env: ENV });
          if (q.h) { ctx.sfx('hurt'); if (!end) ctx.sfx('point', { me: false, at: 0.5 }); }
          else { var e = from(q.x + Math.cos(q.a) * q.l, q.y + Math.sin(q.a) * q.l, 4); if (e.v > 0.12 && q.s >= 0) ctx.sfx('ricochet', { v: e.v, pan: e.pan }); }
        } else if (q.h) { C.hitAt = t; ctx.sfx('hitmark'); if (!end) ctx.sfx('point', { me: true, at: 0.28 }); }
        else if (q.s >= 0) { var m = from(q.x + Math.cos(q.a) * q.l, q.y + Math.sin(q.a) * q.l, 5); ctx.sfx('ricochet', { v: m.v * 0.7, pan: m.pan, at: 0.04 }); }
      });
      ctx.score(s.sc[0], s.sc[1]);
    };
    C.hint = function (g, W, Hh, dpr) { if (look) look.hint(g, W, Hh, dpr, 'לוחצים על המשחק כדי לשחק · WASD ללכת · Shift לאט ובשקט · רווח קפיצה · ימני כוונת · שמאלי ירייה', ctx.phase() === 'over' || ctx.phase() === 'wait'); };
    C.messages = function (g, W, Hh, dpr) {                     // "פגעת!", "נפגעת", "נפלת מהאי"
      var s = C.st, txt = '', col = '#fff', y = Hh * 0.34; if (!s) return;
      if (!alive(myK)) { g.fillStyle = 'rgba(170,0,20,0.3)'; g.fillRect(0, 0, W, Hh); txt = 'נפגעת'; } else if (s.n && !alive(opK)) { txt = 'פגעת!'; col = '#ffd23f'; }
      else if (held() || me.z < -0.9) { txt = 'נפלת מהאי'; col = '#7fe0ff'; } else if (now() < s.w && ctx.phase() === 'play') { txt = 'מוכנים…'; y = Hh * 0.28; }
      if (!txt) return; var px = Math.min(50 * dpr, W / 9); g.font = '900 ' + px + 'px Unbounded, Heebo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.24; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(txt, W / 2, y); g.fillStyle = col; g.fillText(txt, W / 2, y);
    };
    C.minimap = function (g, dpr, col) {
      var ms = 4.6 * dpr, mx = 12 * dpr, my = 12 * dpr, x, y; g.fillStyle = 'rgba(8,9,14,0.6)'; rrect(g, mx - 4 * dpr, my - 4 * dpr, N * ms + 8 * dpr, N * ms + 8 * dpr, 6 * dpr); g.fill();
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var ch = M.rows[y].charAt(x), f = ch === '~' ? null : ch === '#' ? 'rgba(225,230,245,0.85)' : ch === 'X' || ch === 'o' ? 'rgba(200,150,90,0.9)' : ch === '=' ? 'rgba(190,150,100,0.6)' : /[1-3]/.test(ch) ? 'rgba(130,190,255,0.6)' : /[\^v<>]/.test(ch) ? 'rgba(255,210,63,0.8)' : M.key === 'maze' ? null : 'rgba(255,255,255,0.22)';
        if (f) { g.fillStyle = f; g.fillRect(mx + x * ms, my + y * ms, ms + 0.5, ms + 0.5); }
      }
      var X = mx + me.x * ms, Y = my + me.y * ms; g.fillStyle = col; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, ms * 3.6, me.a - 0.5, me.a + 0.5); g.closePath(); g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.arc(X, Y, ms * 0.8, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = dpr; g.stroke();
    };
    C.status = function () { return C.st && ctx.phase() === 'play' ? 'מפה: ' + M.name + ' · ראשון ל-3' : ''; };
    C.destroy = function () { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); window.removeEventListener('blur', blur); if (look) look.destroy(); };
    return C;
  }
  /* הגרסה השטוחה (כשאין תלת-ממד): מבט מלמעלה. את היריב רואים רק כשיש אליו קו ראייה */
  function Sniper(ctx) {
    var tr = [], C = snCore(ctx, { shot: function (q) { tr.push({ q: q, t: performance.now() }); } }), M = C.M, N = C.N, cv = ctx.canvas, spec = ctx.role === 'spec', me = C.me, COL = null;
    C.autoPitch = function () { var o = C.posAt(C.opK, performance.now()); if (!o) return 0; return Math.atan2(o.z + 0.55 - (me.z + C.SN.EYE), Math.max(0.5, Math.hypot(o.x - me.x, o.y - me.y))); };
    function shade(x, y) { var ch = M.rows[y].charAt(x); return ch === '~' ? null : ch === '#' ? '#8d93a8' : ch === 'X' ? '#a3743f' : ch === 'o' ? '#7d6a48' : ch === '=' ? '#7a5b36' : ch === '1' ? '#3c4866' : ch === '2' ? '#4b5a80' : ch === '3' ? '#5b6d9b' : ch === '.' ? '#2c344b' : '#6b6436'; }
    return {
      state: C.onState, status: C.status,
      frame: function (dt) {
        C.frame(dt); var f = fitCanvas(cv), g = cv.getContext('2d'), c = colors(), pn = performance.now(), zoom = C.zoomed() ? 0.62 : 1, s = spec ? Math.min(f.w, f.h) / N : Math.min(f.w, f.h) / 13 * zoom, x, y; COL = { h: c.host, g: c.guest };
        g.fillStyle = '#0b1020'; g.fillRect(0, 0, f.w, f.h); g.save(); g.translate(f.w / 2, spec ? f.h / 2 : f.h * 0.66); g.scale(s, s); if (!spec) g.rotate(-me.a - Math.PI / 2); g.translate(spec ? -N / 2 : -me.x, spec ? -N / 2 : -me.y);
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var col = shade(x, y); if (col) { g.fillStyle = col; g.fillRect(x - 0.01, y - 0.01, 1.02, 1.02); } }
        tr = tr.filter(function (q) { return pn - q.t < 260; }); tr.forEach(function (w) { var q = w.q; g.globalAlpha = 1 - (pn - w.t) / 260; g.strokeStyle = q.h ? '#ff6b6b' : '#fff3b8'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + Math.cos(q.a) * q.l, q.y + Math.sin(q.a) * q.l); g.stroke(); g.globalAlpha = 1; });
        if (C.st) ['h', 'g'].forEach(function (k) {
          var mine = !spec && k === C.myK, o = mine ? me : C.posAt(k, pn); if (!o || !C.alive(k) || (!mine && !spec && !C.sees(o))) return;
          g.fillStyle = COL[k]; g.beginPath(); g.arc(o.x, o.y, 0.3, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.12; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + Math.cos(o.a) * 0.6, o.y + Math.sin(o.a) * 0.6); g.stroke();
          if (mine) { g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 0.04; [-C.bloom, C.bloom].forEach(function (b) { g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + Math.cos(o.a + b) * 12, o.y + Math.sin(o.a + b) * 12); g.stroke(); }); }
        });
        g.restore(); if (spec || !C.st) return; C.minimap(g, f.dpr, COL[C.myK]); C.messages(g, f.w, f.h, f.dpr); C.hint(g, f.w, f.h, f.dpr);
      },
      destroy: C.destroy,
    };
  }

  /* ───── מירוץ: הנהג. מקשים, פיזיקה (rcDrive ב-duel-shared.js), שליחה לשרת, סאונד וסיבובים.
     המשחק התלת-ממדי והשטוח משתמשים באותו נהג, ורק מציירים אחרת.
     fx = { splash(x, y), bump(עוצמה), spark(רמה), turbo(רמה) } (לא חובה) ───── */
  function raceCore(ctx, fx) {
    var S = window.DuelShared, RC = S.RC, K = S.rcTrack(ctx.map | 0), role = ctx.role, spec = role === 'spec'; fx = fx || {};
    var myK = role === 'guest' ? 'g' : 'h', opK = role === 'guest' ? 'h' : 'g', myI = role === 'guest' ? 1 : 0;
    var s0 = K.at(0.004, myI ? 2.6 : -2.6), car = { x: s0.x, y: s0.y, a: s0.a, vx: 0, vy: 0, i: -1, air: 0, spin: 0, rs: 0, dr: 0, ch: 0, tb: 0, steer: 0, fwd: 0, lat: 0, surf: 'road' };
    var keys = {}, sentAt = 0, lastEv = 0, laps = 0, lapAt = -1e9, startAt = 0, over = false, N = ctx.phase, clk = 0, clkAt = 0, fix = -1;      // clk = השעון של הנסיעה (השרת בודק לפיו), fix = כמה פעמים השרת הזיז אותי
    var C = { K: K, RC: RC, car: car, st: null, gloveAt: [0, 0], blockAt: [0, 0], myK: myK, opK: opK, myI: myI, boosting: false, sup: false, spWas: false };
    var snd = null, opp = { x: 0, y: 0, v: 0, n: 0 };
    // המכוניות של האחרים: לפי המקום, הכיוון והמהירות האחרונים שלהן, איפה הן עכשיו (מכונית לא מחליפה כיוון בבת אחת, אז זה מדויק)
    var T = [0, 1].map(function () { return H.trail(ctx, { ang: [2], ahead: spec ? 0 : 150, soft: 260, jump: 8 }); }); C.where = function (i) { return T[i].at(); };
    function kd(e) {
      var k = H.key(e); if (!/^(w|a|s|d|q|e|space|shift|arrowup|arrowdown|arrowleft|arrowright)$/.test(k)) return;
      var down = e.type === 'keydown'; e.preventDefault();
      if (down && !e.repeat && N() === 'play' && C.st) {
        if (k === 'e' && ctx.now() >= C.st[myK][8]) ctx.send({ t: 'glove' });
        if (k === 'q' && ctx.now() >= C.st[myK][9]) { ctx.send({ t: 'trap' }); ctx.sfx('trap'); }
      }
      keys[k] = down;
    }
    function blur() { keys = {}; }
    // קליק ימני בטעות: בלי תפריט של הדפדפן, ומשחררים את כל המקשים (אחרת התפריט "בולע" את שחרור המקש והמכונית ממשיכה לפנות)
    function noMenu(e) { e.preventDefault(); blur(); }
    function hide() { if (document.hidden) blur(); }
    if (!spec) { window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); window.addEventListener('blur', blur); document.addEventListener('contextmenu', noMenu); document.addEventListener('visibilitychange', hide); }
    function bar() { return C.st ? C.st[myK][3] : 0; }
    function onEv(e) {
      var k = e[0];
      if (k === 'splash') { ctx.sfx('splash'); if (e[3] === 'ice') ctx.sfx('wall'); if (fx.splash) fx.splash(e[1], e[2]); }
      if (k === 'bump') { ctx.sfx('bump', { v: clamp(e[1] / 11, 0.3, 1) }); if (fx.bump) fx.bump(e[1]); }
      if (k === 'ramp') ctx.sfx('ramp');
      if (k === 'land') ctx.sfx('land');
      if (k === 'hop') ctx.sfx('hop');
      if (k === 'charge') { ctx.sfx('charge', { n: e[1] }); if (fx.spark) fx.spark(e[1]); }
      if (k === 'turbo') { ctx.sfx('turbo', { n: e[1] }); if (fx.turbo) fx.turbo(e[1]); }
    }
    // o = היריב כמו שהוא מצויר אצלי { x, y }
    C.step = function (dt, o) {
      if (spec) return;
      var t = performance.now(), play = N() === 'play' && C.st && !(ctx.quiet && ctx.quiet() > 4500); clk += dt * 1000;
      if (N() !== 'play' && t - clkAt > 400) { clkAt = t; ctx.send({ t: 'k', k: +clk.toFixed(1) }); }      // עוד לפני ההתחלה: השרת לומד את השעון שלי
      C.boosting = !!(play && keys.space && bar() > 0.01 && !car.rs);
      if (play && keys.space && !C.spWas && !C.boosting && !car.rs) { C.emptyAt = t; ctx.sfx('miss', { v: 0.5 }); }      // לחץ על בוסט כשהמד ריק: מראים למה זה לא עובד
      if (C.boosting && !C.spWas && bar() >= 0.95 && !C.sup) { C.sup = true; ctx.sfx('turbo', { n: 2 }); if (fx.turbo) fx.turbo(3); }      // לחיצה על בוסט עם מד מלא = סופר בוסט
      if (!C.boosting) C.sup = false;
      C.spWas = !!keys.space;
      if (play) {
        if (!startAt) startAt = t;
        var q = { gas: keys.w || keys.arrowup, brake: keys.s || keys.arrowdown, steer: (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), drift: !!keys.shift, boost: C.boosting, sup: C.sup };
        C.gas = !!q.gas;
        for (var n = Math.max(1, Math.ceil(dt / 0.017)), i = 0; i < n; i++) S.rcDrive(K, car, q, dt / n).forEach(onEv);
        // לא נכנסים ביריב
        var dx = car.x - o.x, dy = car.y - o.y, d = Math.hypot(dx, dy);
        if (d < 2 && d > 0.01 && !car.rs) { car.x += dx / d * (2 - d) * 0.5; car.y += dy / d * (2 - d) * 0.5; var vn = (car.vx * dx + car.vy * dy) / d; if (vn < -3 && !car.bump) { car.bump = 0.4; ctx.sfx('bump', { v: 0.6 }); } }
        if (t - sentAt > 50) {
          ctx.send({ t: 'pos', k: +clk.toFixed(1), e: lastEv, f: Math.max(0, fix), x: +car.x.toFixed(2), y: +car.y.toFixed(2), a: +car.a.toFixed(3), b: C.sup ? 2 : C.boosting ? 1 : 0, air: car.air > 0 ? 1 : 0, rs: car.back ? 1 : 0, dr: car.dr, tb: car.tb > 0 ? 1 : 0 });
          sentAt = t; car.back = false;
        }
      } else { car.steer = 0; car.dr = 0; }
      sound(dt, o);
    };
    function sound(dt, o) {
      if (N() === 'over') { if (snd) { Object.keys(snd).forEach(function (k) { snd[k].stop(); }); snd = null; } return; }
      if (N() === 'wait') return;
      if (!snd) { snd = { me: ctx.loop('engine'), op: ctx.loop('engine'), tire: ctx.loop('tires'), wind: ctx.loop('wind'), jet: ctx.loop('jet') }; opp.x = o.x; opp.y = o.y; }
      var sp = Math.hypot(car.vx, car.vy), r = Math.min(1.45, sp / RC.MAXV * 0.92), rev = N() === 'count' && (keys.w || keys.arrowup), ground = !car.air && !car.rs;
      snd.me.set({ v: car.rs ? 0 : 0.09 + (C.gas || C.boosting || rev ? 0.03 : 0), rev: rev, r: rev ? 0.5 + Math.random() * 0.08 : car.air ? r * 1.12 : r, load: C.gas || C.boosting || rev ? 1 : 0.15, lp: car.air ? 2600 : 18000 });
      var ov = Math.min(40, Math.hypot(o.x - opp.x, o.y - opp.y) / Math.max(dt, 0.004)); opp.v += (ov - opp.v) * Math.min(1, dt * 6); opp.x = o.x; opp.y = o.y;
      var dx = o.x - car.x, dy = o.y - car.y, d = Math.hypot(dx, dy), side = (-dx * Math.sin(car.a) + dy * Math.cos(car.a)) / Math.max(d, 3);
      snd.op.set({ v: 0.07 / (1 + Math.pow(d / 9, 1.7)), r: Math.min(1.4, opp.v / RC.MAXV * 0.92) * 1.06, load: opp.v > 3 ? 0.8 : 0.1, pan: side * 0.85, lp: clamp(16000 / (1 + d / 8), 900, 16000), far: true });
      var slide = ground ? clamp((Math.abs(car.lat) - 2.2) / 5, 0, 1) : 0, rough = ground && car.surf !== 'road' ? clamp(sp / 8, 0, 1) : 0;
      if (car.spin > 0) slide = Math.max(slide, 0.8);
      snd.tire.set({ v: (car.dr && ground ? Math.max(0.35, slide) : slide) * (car.surf === 'road' ? 0.08 : 0.03), p: clamp(sp / 15, 0, 1) });
      snd.wind.set({ v: clamp((sp - 7) / 16, 0, 1) * 0.13 + rough * 0.2, f: rough ? 260 + sp * 16 : 380 + sp * 45 });
      snd.jet.set({ v: C.sup ? 0.16 : C.boosting ? 0.1 : car.tb > 0 ? 0.07 : 0 });
    }
    C.onState = function (s, at, ts) {                          // at(i) = איפה המכונית של שחקן i, בשביל טבעת המגן. ts = מאיזה רגע המצב הזה
      var t = performance.now(), prev = C.st; ['h', 'g'].forEach(function (k, i) { if (spec || i !== myI) T[i].add((ts || ctx.now()) - (s[k][15] || 0), [s[k][0], s[k][1], s[k][2]]); });
      (s.ev || []).forEach(function (e) {
        if (e.i <= lastEv) return; lastEv = e.i; var mine = e.r === myI, v = spec || mine ? 1 : 0.6;
        if (e.k === 'glove') { C.gloveAt[e.r] = t; ctx.sfx(e.h ? 'punch' : 'whiff', { v: v }); }
        if (e.k === 'block') { C.blockAt[e.r] = t; ctx.sfx('block', { v: v }); if (at) at(e.r); }
        if (e.k === 'shield') ctx.sfx('shield', { v: v });
        if (e.k === 'spin') { ctx.sfx('spin', { v: v }); if (mine && !spec) { car.spin = 1; car.vx += e.kx || 0; car.vy += e.ky || 0; car.dr = 0; car.ch = 0; } }
      });
      if (prev && s[myK][3] > prev[myK][3] + 0.05) ctx.sfx('orb');
      // חזרנו באמצע מירוץ (רענון, ניתוק, כרטיס מסך שנפל): ממשיכים מהמקום שהשרת זוכר
      if (!prev && !spec && N() === 'play' && Math.hypot(s[myK][0] - car.x, s[myK][1] - car.y) > 3) { car.x = s[myK][0]; car.y = s[myK][1]; car.a = s[myK][2]; car.vx = car.vy = 0; car.i = -1; startAt = -1e9; }
      // השרת הזיז אותי (הרשת נתקעה להרבה זמן): ממשיכים משם
      var fx2 = s[myK][14]; if (fx2 !== undefined && !spec) { if (fix >= 0 && fx2 !== fix) { car.x = s[myK][0]; car.y = s[myK][1]; car.i = -1; car.air = 0; } fix = fx2; }
      C.st = s;
      var lp = Math.max(0, Math.floor(s[myK][7]));
      if (!spec && lp > laps) { laps = lp; if (lp < RC.LAPS) { lapAt = t; ctx.sfx('lap'); } }
      // השרת במקום אחר לגמרי (רשת שנתקעה): הוא קובע
      if (!spec && fix < 0 && N() === 'play' && !car.rs) { var d = Math.hypot(s[myK][0] - car.x, s[myK][1] - car.y); C.off = d > 14 ? (C.off || 0) + 1 : 0; if (C.off > 45) { car.x = s[myK][0]; car.y = s[myK][1]; car.i = -1; C.off = 0; } }
    };
    C.keys = function () { return keys; };
    C.bar = bar;
    C.lapOf = function (k) { return C.st ? Math.min(RC.LAPS, Math.max(0, Math.floor(C.st[k][7])) + 1) : 1; };
    C.pct = function (k) { return C.st ? Math.round(clamp(C.st[k][7] / RC.LAPS, 0, 1) * 100) : 0; };
    C.lastLap = function () { return performance.now() - lapAt < 2000; };        // להציג "סיבוב אחרון!"
    C.tip = function () { return N() === 'count' || (N() === 'play' && performance.now() - startAt < 5000); };
    C.wrong = function () {                                     // נוסעים הפוך?
      if (N() !== 'play' || car.fwd < 5 || car.dr || car.spin > 0 || car.i < 0 || car.surf !== 'road') { C.wr = 0; return false; }
      var a = K.S[car.i], b = K.S[(car.i + 1) % K.N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; C.wr = (car.vx * (b[0] - a[0]) + car.vy * (b[1] - a[1])) / l < -4 ? (C.wr || 0) + 1 : 0; return C.wr > 35;
    };
    C.TIP = 'W גז · A/D הגה · Shift בפנייה = דריפט (ממלא בוסט) · רווח בוסט (מד מלא = סופר בוסט) · E אגרוף · Q מלכודת';
    C.destroy = function () { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); window.removeEventListener('blur', blur); document.removeEventListener('contextmenu', noMenu); document.removeEventListener('visibilitychange', hide); };
    return C;
  }

  /* ═════════════ מירוץ, שני סיבובים (רק במחשב) ═════════════
     W / חץ למעלה = גז, S = ברקס, A/D = הגה, Shift = דריפט, רווח = בוסט (מתמלא מהכדורים על הכביש),
     E = אגרוף על קפיץ (ליריב מקדימה), Q = מלכודת מאחוריך. מגן = הקופסה הנדירה. רמפות = קפיצה (מעל מים ומלכודות). */
  function Race(ctx) {
    var splash = [], C = raceCore(ctx, { splash: function (x, y) { splash.push({ x: x, y: y, t: performance.now() }); } });
    var S = window.DuelShared, RC = S.RC, K = C.K, T = K.T, cv = ctx.canvas, role = ctx.role, myK = C.myK, opK = C.opK, myI = C.myI, car = C.car, gloveAt = C.gloveAt, blockAt = C.blockAt;
    var st = null, oppView = null, specCam = null;
    var path = null, spath = null;
    function trackPath() {
      if (path) return;
      path = new Path2D(); K.S.forEach(function (p, i) { if (i) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]); }); path.closePath();
      spath = new Path2D(); spath.moveTo(K.SH[0][0], K.SH[0][1]); spath.lineTo(K.SH[K.SH.length - 1][0], K.SH[K.SH.length - 1][1]);
    }
    function drawCar(g, x, y, a, col, opts) {
      var t = performance.now();
      g.save(); g.translate(x, y);
      if (opts.air) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(1.2, 1.4, 1.4, 0.8, a, 0, TAU); g.fill(); g.scale(1.3, 1.3); }
      g.rotate(a);
      if (opts.drift) { g.fillStyle = opts.spark === 2 ? '#ff9a2f' : opts.spark ? '#4fb8ff' : 'rgba(230,230,235,0.7)'; for (var z = 0; z < 6; z++) { g.beginPath(); g.arc(-1.3 - Math.random() * 1.5, (z % 2 ? 0.6 : -0.6) + (Math.random() - 0.5) * 0.6, 0.12 + Math.random() * 0.16, 0, TAU); g.fill(); } }
      if (opts.boost) { g.fillStyle = 'rgba(255,190,60,' + (0.6 + Math.random() * 0.4) + ')'; g.beginPath(); g.moveTo(-1.2, -0.35); g.lineTo(-2.4 - Math.random(), 0); g.lineTo(-1.2, 0.35); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.4)'; rrect(g, -1.1, -0.62, 2.3, 1.24, 0.35); g.fill();
      g.fillStyle = col; rrect(g, -1.2, -0.6, 2.4, 1.2, 0.4); g.fill();
      g.fillStyle = 'rgba(10,14,24,0.85)'; rrect(g, 0.05, -0.45, 0.6, 0.9, 0.18); g.fill();
      g.fillStyle = '#fff'; g.fillRect(1.05, -0.5, 0.12, 0.25); g.fillRect(1.05, 0.25, 0.12, 0.25);
      var gk = (t - opts.glove) / 450;
      if (gk >= 0 && gk < 1) {                              // אגרוף על קפיץ
        var ext = Math.sin(gk * Math.PI) * 4.5, n = 8;
        g.strokeStyle = '#d8d8e0'; g.lineWidth = 0.12; g.beginPath(); g.moveTo(1.2, 0);
        for (var i = 1; i <= n; i++) g.lineTo(1.2 + ext * i / n, (i % 2 ? 0.3 : -0.3));
        g.stroke(); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(1.6 + ext, 0, 0.55, 0, TAU); g.fill();
      }
      g.restore();
      if (opts.shield) { g.strokeStyle = 'rgba(120,220,255,0.9)'; g.lineWidth = 0.18; g.beginPath(); g.arc(x, y, 1.9 + Math.sin(t / 150) * 0.1, 0, TAU); g.stroke(); g.fillStyle = 'rgba(120,220,255,0.12)'; g.fill(); }
      var bk = (t - opts.block) / 500;
      if (bk >= 0 && bk < 1) { g.globalAlpha = 1 - bk; g.strokeStyle = '#7fe0ff'; g.lineWidth = 0.3; g.beginPath(); g.arc(x, y, 2 + bk * 3, 0, TAU); g.stroke(); g.globalAlpha = 1; }
      if (opts.spin) { g.fillStyle = '#ffd23f'; for (var j = 0; j < 3; j++) { var an = t / 120 + j * 2.1; g.beginPath(); g.arc(x + Math.cos(an) * 1.6, y + Math.sin(an) * 1.6, 0.25, 0, TAU); g.fill(); } }
    }
    function ramp(g, r, w) {
      g.save(); g.translate(r.x, r.y); g.rotate(r.a);
      g.fillStyle = '#ffd23f'; g.fillRect(-1.2, -w / 2, 2.4, w);
      g.fillStyle = '#060607';
      for (var i = -w / 2; i < w / 2 - 0.4; i += 1.2) { g.beginPath(); g.moveTo(-0.8, i + 0.15); g.lineTo(0.4, i + 0.6); g.lineTo(-0.8, i + 1.05); g.fill(); }
      g.restore();
    }
    function world(g, W, Hh, cam, sc, dpr) {
      var th = T.theme, t = performance.now(), now = ctx.now(), c = colors();
      trackPath();
      g.fillStyle = th.bg; g.fillRect(0, 0, W, Hh);
      g.save(); g.translate(W / 2, Hh / 2); g.scale(sc, sc); g.translate(-cam.x, -cam.y);
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = th.grass; g.lineWidth = T.w + 6; g.stroke(path);
      g.lineWidth = T.short.w + 2.4; g.stroke(spath);
      g.strokeStyle = th.edge; g.lineWidth = T.w + 1.4; g.stroke(path);
      g.setLineDash([2, 2]); g.strokeStyle = th.edge2; g.stroke(path); g.setLineDash([]);
      g.strokeStyle = th.edge2; g.lineWidth = T.short.w + 0.8; g.stroke(spath);
      g.strokeStyle = th.road; g.lineWidth = T.w; g.stroke(path);
      g.strokeStyle = '#4a3b2a'; g.lineWidth = T.short.w; g.stroke(spath);
      g.setLineDash([3, 4]); g.strokeStyle = th.line; g.lineWidth = 0.25; g.stroke(path); g.setLineDash([]);
      // מים בקיצור הדרך
      var a0 = K.SH[Math.floor(K.w0 * (K.SH.length - 1))], a1 = K.SH[Math.ceil(K.w1 * (K.SH.length - 1))], wa = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
      g.save(); g.translate((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2); g.rotate(wa);
      g.fillStyle = th.water; g.fillRect(-RC.WATER_LEN / 2, -T.short.w * 1.4, RC.WATER_LEN, T.short.w * 2.8);
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.15;
      for (var k = 0; k < 4; k++) { var yy = -T.short.w + k * T.short.w * 0.66 + Math.sin(t / 400 + k) * 0.3; g.beginPath(); g.moveTo(-RC.WATER_LEN / 2 + 0.5, yy); g.lineTo(RC.WATER_LEN / 2 - 0.5, yy); g.stroke(); }
      g.restore();
      K.ramps.forEach(function (r) { ramp(g, r, r.w); }); ramp(g, K.sramp, T.short.w);
      // קו הזינוק
      var sl = K.at(0, 0); g.save(); g.translate(sl.x, sl.y); g.rotate(sl.a);
      for (var y = -T.w / 2, n = 0; y < T.w / 2; y += 1, n++) { g.fillStyle = n % 2 ? '#fff' : '#000'; g.fillRect(-0.5, y, 0.5, 1); g.fillStyle = n % 2 ? '#000' : '#fff'; g.fillRect(0, y, 0.5, 1); }
      g.restore();
      if (st) {
        T.orbs.forEach(function (o, i) {
          if (st.o.charAt(i) !== '1') return; var p = K.at(o[0], o[1]), r = 0.7 + Math.sin(t / 200 + i) * 0.1;
          g.fillStyle = '#2fd4ff'; g.shadowColor = '#2fd4ff'; g.shadowBlur = 14 * dpr; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); g.shadowBlur = 0;
        });
        T.boxes.forEach(function (o, i) {
          if (st.b.charAt(i) !== '1') return; var p = K.at(o[0], o[1]);
          g.save(); g.translate(p.x, p.y); g.rotate(t / 500); g.fillStyle = '#7fe0ff'; rrect(g, -0.9, -0.9, 1.8, 1.8, 0.3); g.fill();
          g.fillStyle = '#05243a'; g.beginPath(); g.moveTo(0, -0.6); g.lineTo(0.5, -0.3); g.lineTo(0.4, 0.3); g.lineTo(0, 0.6); g.lineTo(-0.4, 0.3); g.lineTo(-0.5, -0.3); g.closePath(); g.fill(); g.restore();
        });
        st.tr.forEach(function (q) {
          g.fillStyle = q[2] ? c.guest : c.host; g.beginPath();
          for (var i = 0; i < 12; i++) { var an = i / 12 * TAU + t / 600, rr = i % 2 ? 0.5 : 1.1; g.lineTo(q[0] + Math.cos(an) * rr, q[1] + Math.sin(an) * rr); }
          g.closePath(); g.fill();
        });
      }
      splash = splash.filter(function (q) { return t - q.t < 800; });
      splash.forEach(function (q) { g.globalAlpha = 1 - (t - q.t) / 800; g.strokeStyle = '#fff'; g.lineWidth = 0.2; g.beginPath(); g.arc(q.x, q.y, 1 + (t - q.t) / 200, 0, TAU); g.stroke(); g.globalAlpha = 1; });
      if (st) {
        var O = st[opK], oc = role === 'guest' ? c.host : c.guest;
        if (role === 'spec') {
          [['h', c.host, 0], ['g', c.guest, 1]].forEach(function (p) { var P = st[p[0]]; drawCar(g, P[0], P[1], P[2], p[1], { air: P[6], shield: P[4], spin: now < P[5], boost: P[10] || P[12], glove: gloveAt[p[2]], block: blockAt[p[2]] }); });
        } else {
          if (oppView) drawCar(g, oppView.x, oppView.y, oppView.a, oc, { air: O[6], shield: O[4], spin: now < O[5], boost: O[10] || O[12], glove: gloveAt[1 - myI], block: blockAt[1 - myI] });
          drawCar(g, car.x, car.y, car.a, role === 'guest' ? c.guest : c.host, { air: car.air > 0, shield: st[myK][4], spin: car.spin > 0, boost: C.boosting || car.tb > 0, spark: car.ch > RC.CH2 ? 2 : car.ch > RC.CH1 ? 1 : 0, drift: car.dr, glove: gloveAt[myI], block: blockAt[myI] });
        }
      }
      g.restore();
    }
    function hud(g, W, Hh, dpr) {
      if (!st) return;
      var c = colors(), now = ctx.now(), bar = C.bar;
      if (role === 'spec') return;
      label(g, 'סיבוב ' + C.lapOf(myK) + '/' + RC.LAPS, W / 2, 34 * dpr, 26 * dpr, '#fff', 900);
      if (C.lastLap()) label(g, 'סיבוב אחרון!', W / 2, Hh * 0.28, 40 * dpr, '#ffd23f', 900);
      else if (C.wrong()) label(g, 'זה הכיוון ההפוך', W / 2, Hh * 0.28, 30 * dpr, '#ff5d5d', 900);
      var mine = st[myK][7], his = st[opK][7];
      label(g, mine >= his ? 'מקום 1' : 'מקום 2', 70 * dpr, 34 * dpr, 20 * dpr, mine >= his ? '#ffd23f' : '#fff', 900);
      // בוסט
      var bw = Math.min(260 * dpr, W * 0.4), bx = W / 2 - bw / 2, by = Hh - 34 * dpr;
      rrect(g, bx, by, bw, 14 * dpr, 7 * dpr); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill();
      if (bar() > 0) { rrect(g, bx, by, Math.max(14 * dpr, bw * bar()), 14 * dpr, 7 * dpr); g.fillStyle = '#2fd4ff'; g.fill(); }
      var empty = C.emptyAt && performance.now() - C.emptyAt < 1600;
      label(g, empty ? 'הבוסט ריק · דריפט ממלא אותו' : 'בוסט (רווח)', W / 2, by - 12 * dpr, 13 * dpr, empty ? '#ff6b6b' : 'rgba(255,255,255,0.75)');
      // אגרוף ומלכודת
      [['E', 'אגרוף', 8, 5000], ['Q', 'מלכודת', 9, 7000]].forEach(function (b, i) {
        var x = 46 * dpr + i * 76 * dpr, y = Hh - 46 * dpr, r = 26 * dpr, cd = st[myK][b[2]] - now;
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = cd > 0 ? 'rgba(255,255,255,0.1)' : (role === 'guest' ? c.guest : c.host); g.fill();
        if (cd > 0) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - cd / b[3])); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fill(); }
        label(g, b[0], x, y - 4 * dpr, 16 * dpr, cd > 0 ? '#fff' : '#060607', 900); label(g, b[1], x, y + 12 * dpr, 10 * dpr, cd > 0 ? '#fff' : '#060607');
      });
      if (st[myK][4]) label(g, 'מגן', W - 50 * dpr, Hh - 46 * dpr, 16 * dpr, '#7fe0ff', 900);
      if (car.rs > 0) label(g, 'נפלת למים', W / 2, Hh * 0.35, 30 * dpr, '#7fe0ff', 900);
      if (C.tip()) label(g, C.TIP, W / 2, Hh * 0.82, 14 * dpr, 'rgba(255,255,255,0.8)');
      // מפה קטנה
      var mw = 150 * dpr, xs = K.S.map(function (p) { return p[0]; }), ys = K.S.map(function (p) { return p[1]; });
      var minx = Math.min.apply(0, xs), maxx = Math.max.apply(0, xs), miny = Math.min.apply(0, ys), maxy = Math.max.apply(0, ys), k = mw / Math.max(maxx - minx, maxy - miny);
      g.save(); g.translate(W - mw - 16 * dpr, 16 * dpr); g.scale(k, k); g.translate(-minx, -miny);
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 3 / k; g.stroke(path);
      [[[st[opK][0], st[opK][1]], role === 'guest' ? c.host : c.guest], [[car.x, car.y], role === 'guest' ? c.guest : c.host]].forEach(function (p) { g.fillStyle = p[1]; g.beginPath(); g.arc(p[0][0], p[0][1], 5 / k, 0, TAU); g.fill(); });
      g.restore();
    }
    return {
      state: function (s, n) {
        C.onState(s, null, n);
        var O = s[opK];
        if (!oppView) oppView = { x: O[0], y: O[1], a: O[2] };
        st = s; ctx.score(C.pct('h'), C.pct('g'));
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        return T.name + ' · ' + RC.LAPS + ' סיבובים';
      },
      frame: function (dt) {
        var f = fitCanvas(cv), g = cv.getContext('2d');
        C.step(dt, oppView || { x: 1e6, y: 1e6 });
        var w = oppView && C.where(1 - myI); if (w) { oppView.x = w[0]; oppView.y = w[1]; oppView.a = w[2]; }
        var cam, sc;
        if (role === 'spec') {
          if (!specCam) {
            var xs = K.S.map(function (p) { return p[0]; }), ys = K.S.map(function (p) { return p[1]; });
            var mnx = Math.min.apply(0, xs), mxx = Math.max.apply(0, xs), mny = Math.min.apply(0, ys), mxy = Math.max.apply(0, ys);
            specCam = { x: (mnx + mxx) / 2, y: (mny + mxy) / 2, w: mxx - mnx + 20, h: mxy - mny + 20 };
          }
          cam = specCam; sc = Math.min(f.w / specCam.w, f.h / specCam.h);
        } else {
          cam = { x: car.x + car.vx * 0.3, y: car.y + car.vy * 0.3 }; sc = Math.min(f.w, f.h) / 52;
        }
        world(g, f.w, f.h, cam, sc, f.dpr); hud(g, f.w, f.h, f.dpr);
      },
      destroy: C.destroy,
    };
  }

  D.games.sniper = Sniper;
  D.games.race = Race;

  D.three = { load: loadThree, raceCore: raceCore, cyclesCore: cyclesCore, hockeyCore: hockeyCore, bkSounds: bkSounds, blocksCore: blocksCore, snCore: snCore, fitBoard: fitBoard };   // כלים משותפים למשחקי תלת-ממד
  D.games.cycles = Cycles;
  D.games.hockey = Hockey;
  // הגרסאות השטוחות (גם פונג וארבע בשורה מ-duel-games.js) נשארות למי שאין לו תלת-ממד. הציור האמיתי: duel-hockey / cycles / pong / blocks / c4
  D.games.blocks = Blocks;
})();
