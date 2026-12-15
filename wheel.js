/* ============================================================
   גלגל המזל של GalGM: ציור על canvas + סיבוב. משותף לשכבה ב-OBS (wheel-overlay.js) ולדף המודים (mods-wheel.js).
   השרת מגריל את הזוכה (win) ואיפה בתוך הפלח המחוג עוצר (off). כל מסך מתחיל מהזווית שהוא נמצא בה ונוחת בדיוק שם.
   window.GMWheel = { create(canvas) → view }
     view.set(items)              האפשרויות (מערך של טקסטים) כשאין סיבוב
     view.spin(spin, offset, ms)  סיבוב מהשרת: { id, at, items, win, off }. offset = זמן השרת פחות זמן המחשב
     view.idle(on)                סיבוב איטי כשמחכים
     view.onTick(fn) / onDone(fn) כל פעם שהמחוג עובר פלח / כשנעצר (מקבל את הטקסט של הזוכה)
     view.current()               מה מתחת למחוג עכשיו
     view.destroy()
   ============================================================ */
(function () {
  'use strict';
  var TAU = Math.PI * 2;
  var LOGO = 'M9 0H73L93 30L113 0H126V55L117 64H113V24L93 54L73 24V64H60V13H13V51H39V40H26V27H52V64H0V9Z';
  // צבעים חזקים על רקע כהה, ושכנים תמיד שונים
  var PAL = [['#7c3aed', '#a78bfa'], ['#db2777', '#f472b6'], ['#4f46e5', '#818cf8'], ['#c026d3', '#e879f9'], ['#6d28d9', '#c4b5fd'], ['#e11d48', '#fb7185'], ['#2563eb', '#60a5fa'], ['#9333ea', '#d8b4fe']];
  function colorsFor(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(PAL[i % PAL.length]);
    if (n > 1 && n % PAL.length === 1) out[n - 1] = PAL[3];          // האחרון לא באותו צבע כמו הראשון
    return out;
  }
  var easeOut = function (p) { return 1 - Math.pow(1 - p, 4); };
  function mod(a, m) { return ((a % m) + m) % m; }

  function create(cv) {
    var ctx = cv.getContext('2d');
    var items = [], angle = 0, idleOn = false, sp = null, last = performance.now(), raf = 0, dead = false;
    var tickFn = null, doneFn = null, lastIdx = -1, kickAt = 0, winAt = 0, winIdx = -1, sparks = [];
    var logo = typeof Path2D !== 'undefined' ? new Path2D(LOGO) : null;
    var labelCache = {};

    function seg() { return TAU / Math.max(1, list().length); }
    function list() { return sp ? sp.items : items; }
    function idxAt(a) { var n = list().length; return n ? Math.floor(mod(-a, TAU) / seg()) % n : -1; }

    function size() {
      var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      var w = Math.max(50, Math.round((r.width || cv.width) * d));
      if (cv.width !== w || cv.height !== w) { cv.width = w; cv.height = w; labelCache = {}; }
      return w;
    }

    function fitText(t, max, fs) {
      var k = t + '|' + max + '|' + fs;
      if (labelCache[k]) return labelCache[k];
      var s = t;
      if (ctx.measureText(s).width > max) {
        while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
        s += '…';
      }
      labelCache[k] = s; return s;
    }

    function draw(now) {
      var S = size(), c = S / 2, R = S * 0.415, L = list(), n = L.length, sg = seg();
      var cols = colorsFor(n), hi = winIdx, glow = hi >= 0 ? Math.min(1, (now - winAt) / 500) : 0;
      ctx.clearRect(0, 0, S, S);
      ctx.save();
      // הילה מאחורה
      var halo = ctx.createRadialGradient(c, c, R * 0.6, c, c, R * 1.28);
      halo.addColorStop(0, 'rgba(124,58,237,0.55)'); halo.addColorStop(1, 'rgba(124,58,237,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(c, c, R * 1.28, 0, TAU); ctx.fill();
      // מסגרת מתכת
      var rim = ctx.createLinearGradient(0, c - R * 1.12, 0, c + R * 1.12);
      rim.addColorStop(0, '#3a2d66'); rim.addColorStop(0.5, '#151024'); rim.addColorStop(1, '#2a2050');
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(c, c, R * 1.12, 0, TAU); ctx.fill();
      ctx.lineWidth = S * 0.006; ctx.strokeStyle = 'rgba(200,170,255,0.55)'; ctx.beginPath(); ctx.arc(c, c, R * 1.115, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(c, c, R * 1.005, 0, TAU); ctx.stroke();
      // נורות סביב
      var B = 28, ph = Math.floor(now / (sp && now < sp.end ? 90 : 420));
      for (var b = 0; b < B; b++) {
        var ba = b / B * TAU, bx = c + Math.cos(ba) * R * 1.06, by = c + Math.sin(ba) * R * 1.06;
        var on = hi >= 0 ? Math.floor(now / 160) % 2 === 0 : (b + ph) % 2 === 0;
        ctx.beginPath(); ctx.arc(bx, by, S * 0.0095, 0, TAU);
        if (on) { ctx.shadowColor = hi >= 0 ? '#ffd23f' : '#e9d5ff'; ctx.shadowBlur = S * 0.02; ctx.fillStyle = hi >= 0 ? '#fff3c4' : '#ffffff'; }
        else { ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(190,160,255,0.28)'; }
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      // הפלחים
      ctx.save(); ctx.translate(c, c); ctx.rotate(-Math.PI / 2 + angle);
      if (!n) {
        ctx.fillStyle = '#1d1736'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      }
      for (var i = 0; i < n; i++) {
        var a0 = i * sg, a1 = a0 + sg;
        var g = ctx.createRadialGradient(0, 0, R * 0.18, 0, 0, R);
        g.addColorStop(0, cols[i][0]); g.addColorStop(1, cols[i][1]);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a1); ctx.closePath(); ctx.fill();
        if (glow && i !== hi) { ctx.fillStyle = 'rgba(6,4,14,' + (0.55 * glow) + ')'; ctx.fill(); }
        if (glow && i === hi) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,230,160,' + (0.16 + 0.12 * Math.sin(now / 160)) * glow + ')'; ctx.fill(); ctx.restore();
        }
      }
      // קווים בין הפלחים
      if (n > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1, S * (n > 60 ? 0.0015 : 0.003));
        for (i = 0; i < n; i++) { var la = i * sg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(la) * R, Math.sin(la) * R); ctx.stroke(); }
      }
      // הטקסטים
      if (n && n <= 80) {
        var fs = Math.max(S * 0.018, Math.min(S * 0.05, sg * R * 0.5));
        ctx.font = '800 ' + Math.round(fs) + "px Heebo, 'Segoe UI', sans-serif";
        ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
        for (i = 0; i < n; i++) {
          ctx.save(); ctx.rotate(i * sg + sg / 2);
          var dim = glow && i !== hi;
          ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = S * 0.008; ctx.shadowOffsetY = S * 0.002;
          ctx.fillStyle = dim ? 'rgba(255,255,255,0.35)' : '#ffffff';
          ctx.fillText(fitText(L[i], R * 0.66, Math.round(fs)), R * 0.92, 0);
          ctx.restore();
        }
      }
      ctx.restore();
      var sh = ctx.createRadialGradient(c - R * 0.3, c - R * 0.4, 0, c, c, R);       // ברק עדין על כל הגלגל
      sh.addColorStop(0, 'rgba(255,255,255,0.12)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.fill();
      // הטבעת הפנימית והמרכז
      ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.lineWidth = S * 0.008; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
      var hub = ctx.createRadialGradient(c - R * 0.05, c - R * 0.06, 0, c, c, R * 0.2);
      hub.addColorStop(0, '#2b2148'); hub.addColorStop(1, '#0b0814');
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = S * 0.03;
      ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(c, c, R * 0.19, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      ctx.lineWidth = S * 0.007; ctx.strokeStyle = hi >= 0 ? '#ffd23f' : '#a877ff'; ctx.stroke();
      if (logo) {
        ctx.save(); var lw = R * 0.24; ctx.translate(c - lw / 2, c - lw * 64 / 126 / 2); ctx.scale(lw / 126, lw / 126);
        ctx.fillStyle = '#ffffff'; ctx.fill(logo); ctx.restore();
      }
      // המחוג למעלה (קופץ קצת כשעובר קו)
      var k = Math.max(0, 1 - (now - kickAt) / 140), kick = -0.32 * k;
      ctx.save(); ctx.translate(c, c - R * 1.1); ctx.rotate(kick);
      var pw = S * 0.05, phh = S * 0.085;
      ctx.shadowColor = hi >= 0 ? 'rgba(255,210,63,0.9)' : 'rgba(168,119,255,0.9)'; ctx.shadowBlur = S * 0.03;
      var pg = ctx.createLinearGradient(0, -phh * 0.3, 0, phh);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, hi >= 0 ? '#ffd23f' : '#c4b5fd');
      ctx.fillStyle = pg; ctx.beginPath();
      ctx.moveTo(-pw, -phh * 0.25); ctx.quadraticCurveTo(0, -phh * 0.55, pw, -phh * 0.25); ctx.lineTo(0, phh); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.lineWidth = S * 0.004; ctx.strokeStyle = 'rgba(40,20,80,0.8)'; ctx.stroke();
      ctx.fillStyle = '#1a1230'; ctx.beginPath(); ctx.arc(0, 0, S * 0.012, 0, TAU); ctx.fill();
      ctx.restore();
      // ניצוצות לזוכה
      if (sparks.length) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        sparks = sparks.filter(function (p) {
          var t = (now - p.t0) / 1000; if (t > p.life) return false;
          var x = c + p.x + p.vx * t, y = c + p.y + p.vy * t + 900 * t * t * S / 1000;
          ctx.globalAlpha = 1 - t / p.life; ctx.fillStyle = p.col;
          ctx.save(); ctx.translate(x, y); ctx.rotate(p.r + t * p.vr); ctx.fillRect(-p.s, -p.s * 0.4, p.s * 2, p.s * 0.8); ctx.restore();
          return true;
        });
        ctx.restore();
      }
      ctx.restore();
    }

    function burst(now) {
      var S = cv.width, cs = ['#ffd23f', '#ffffff', '#f472b6', '#a78bfa', '#60a5fa'];
      for (var i = 0; i < 90; i++) {
        var a = Math.random() * TAU, v = S * (0.25 + Math.random() * 0.6);
        sparks.push({ t0: now, x: 0, y: -S * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - S * 0.35, s: S * (0.004 + Math.random() * 0.006), col: cs[i % cs.length], r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: 1.4 + Math.random() * 0.9 });
      }
    }

    function frame() {
      if (dead) return;
      var now = performance.now(), dt = Math.min(100, now - last); last = now;
      if (sp) {
        var t = Date.now() + sp.offset - sp.at;
        if (t < 0) angle = sp.from;
        else if (t < sp.ms) angle = sp.from + sp.delta * easeOut(t / sp.ms);
        else {
          angle = sp.from + sp.delta;
          if (winIdx < 0) { winIdx = sp.win; winAt = now; burst(now); if (doneFn) doneFn(sp.items[sp.win], sp); }
        }
        sp.end = now + Math.max(0, sp.ms - t);
      } else if (idleOn) angle += dt * 0.00018;
      var ix = idxAt(angle);
      if (ix !== lastIdx) { if (lastIdx >= 0 && (sp || idleOn)) { kickAt = now; if (tickFn) tickFn(list()[ix]); } lastIdx = ix; }
      draw(now);
      raf = requestAnimationFrame(frame);
    }

    var view = {
      set: function (arr) {
        arr = (arr || []).slice(0, 300);
        if (sp) return view;                      // בזמן סיבוב/הכרזה מציירים את הרשימה של הסיבוב
        if (arr.join('\n') !== items.join('\n')) { items = arr; labelCache = {}; }
        return view;
      },
      // סיבוב: מתחילים מהזווית הנוכחית ונוחתים על (win + off) של הפלח
      spin: function (s, offset, ms) {
        var n = s.items.length, sg2 = TAU / n, target = TAU - (s.win + s.off) * sg2;
        var from = mod(angle, TAU);
        var delta = TAU * 8 + mod(target - from, TAU);
        sp = { id: s.id, at: s.at, items: s.items.slice(), win: s.win, from: from, delta: delta, ms: ms || 9000, offset: offset || 0, end: 0 };
        angle = from; winIdx = -1; sparks = []; labelCache = {};
        if (Date.now() + sp.offset - sp.at > sp.ms) { angle = from + delta; winIdx = s.win; winAt = performance.now() - 1000; }   // נכנסנו אחרי שנגמר: ישר לתוצאה
        return view;
      },
      release: function () {                     // אחרי ההכרזה: חוזרים לרשימה הרגילה (באותה זווית)
        if (!sp) return view;
        items = sp.items; sp = null; winIdx = -1; return view;
      },
      spinning: function () { return !!sp && winIdx < 0; },
      idle: function (on) { idleOn = !!on; return view; },
      onTick: function (fn) { tickFn = fn; return view; },
      onDone: function (fn) { doneFn = fn; return view; },
      current: function () { var i = idxAt(angle); return i >= 0 ? list()[i] : ''; },
      destroy: function () { dead = true; cancelAnimationFrame(raf); },
    };
    raf = requestAnimationFrame(frame);
    return view;
  }
  window.GMWheel = { create: create, colors: colorsFor };
})();
