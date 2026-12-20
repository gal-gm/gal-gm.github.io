/* ============================================================
   הסאונדים של משחקי ה-1v1. הכול נוצר כאן בקוד (Web Audio), בלי קבצים.
   DuelSound.play(שם, אפשרויות)  צליל חד-פעמי.   אפשרויות: v עוצמה, pan שמאל/ימין (-1..1), lp עמעום (הרץ), ועוד לפי הצליל
   DuelSound.loop(שם)            צליל שנמשך (מנוע, צמיגים, רוח). מחזיר { set({...}), stop() }
   DuelSound.Kit(ac)             אותו דבר על AudioContext אחר (לבדיקות)
   ============================================================ */
(function () {
  'use strict';
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }        // מספר תו (60 = דו אמצעי) להרץ

  function Kit(ac) {
    var master = ac.createGain(), comp = ac.createDynamicsCompressor(), wet = ac.createConvolver(), wetG = ac.createGain();
    master.gain.value = 0.62 * level(); masters.push(master);
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.18;
    master.connect(comp); comp.connect(ac.destination);
    // הדהוד: רעש שדועך
    (function () {
      var n = Math.floor(ac.sampleRate * 1.9), b = ac.createBuffer(2, n, ac.sampleRate);
      for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), lp = 0; for (var i = 0; i < n; i++) { var k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * k); d[i] = lp * Math.pow(1 - k, 2.6); } }
      wet.buffer = b; wetG.gain.value = 0.85; wet.connect(wetG); wetG.connect(master);
    })();
    var NB = (function () { var n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; })();
    // צליל המנוע: 48 פיצוצים של מנוע 4 צילינדרים (כל אחד קצת שונה), חוזר בלולאה בלי תפר
    var EB = null;
    function engineBuf() {
      var sr = ac.sampleRate, per = Math.round(sr / 40), P = 48, n = per * P, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), pat = [1, 0.84, 0.95, 0.8], L = Math.round(sr * 0.07), TAU = Math.PI * 2, nz = 0, mx = 0, mean = 0, i, k;
      for (k = 0; k < P; k++) {
        var A = pat[k % 4] * (0.9 + Math.random() * 0.2), j = Math.round((Math.random() - 0.5) * per * 0.05), f1 = 150 * (0.94 + Math.random() * 0.12), f2 = 62 * (0.97 + Math.random() * 0.06), ph = Math.random() * 0.5;
        for (i = 0; i < L; i++) {
          var t = i / sr, x = ((k * per + j + i) % n + n) % n; nz += (Math.random() * 2 - 1 - nz) * 0.16;
          d[x] += A * (Math.sin(TAU * f1 * t + ph) * Math.exp(-t / 0.011) * 0.75 + Math.sin(TAU * f2 * t) * Math.exp(-t / 0.024) * 0.5 + nz * Math.exp(-t / 0.005) * 1.1);
        }
      }
      for (i = 0; i < n; i++) mean += d[i] / n;
      for (i = 0; i < n; i++) { d[i] -= mean; mx = Math.max(mx, Math.abs(d[i])); }
      for (i = 0; i < n; i++) d[i] *= 0.9 / mx;
      return b;
    }
    var shaper = (function () { var n = 512, a = new Float32Array(n); for (var i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1; a[i] = Math.tanh(x * 2.6); } return a; })();

    // ערוץ אחד לכל צליל: עוצמה, עמעום, כיוון, וכמה הדהוד
    function chan(o) {
      var g = ac.createGain(), last = g; g.gain.value = o.v == null ? 1 : o.v;
      if (o.lp) { var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; last.connect(f); last = f; }
      if (o.pan && ac.createStereoPanner) { var p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); last.connect(p); last = p; }
      last.connect(master);
      // שני מסלולים: dry יבש בלבד, in יבש + הדהוד. out() בוחר לפי q.r
      var dry = ac.createGain(), rin = ac.createGain(), rs = ac.createGain(); dry.connect(g); rin.connect(g);
      rs.gain.value = (o.v == null ? 1 : o.v) * (o.rev == null ? 0.22 : o.rev); rin.connect(rs); rs.connect(wet);
      return { in: rin, dry: dry, t: ac.currentTime + 0.005 + (o.at || 0) };
    }
    function env(p, t, a, d, g) { p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(0.0002, g), t + a); p.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function out(c, node, q) {                                  // q.r = כמה הדהוד (0..1). בלי: יבש
      node.connect(q.r ? c.in : c.dry);
    }
    // גל: t התחלה, f תדר (f1 = לאן הוא מחליק), d אורך, a כניסה, g עוצמה, w סוג, lp/lp1 פילטר, vib [מהירות, עומק]
    function osc(c, q) {
      var o = ac.createOscillator(), g = ac.createGain(), t = c.t + (q.t || 0), a = q.a || 0.004, d = q.d || 0.1, last = o;
      o.type = q.w || 'sine'; o.frequency.setValueAtTime(q.f, t); if (q.f1) o.frequency.exponentialRampToValueAtTime(q.f1, t + (q.fd || a + d)); if (q.det) o.detune.value = q.det;
      if (q.vib) { var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = q.vib[0]; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(q.vib[1], t + (q.vib[2] || 0.01)); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + a + d + 0.05); }
      if (q.fm) { var m = ac.createOscillator(), mg = ac.createGain(); m.frequency.value = q.f * q.fm[0]; env(mg.gain, t, 0.002, d * 0.7, q.f * q.fm[1]); m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + a + d + 0.05); }
      if (q.lp) { var b = ac.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q.q || 0.8; b.frequency.setValueAtTime(q.lp, t); if (q.lp1) b.frequency.exponentialRampToValueAtTime(q.lp1, t + a + d); last.connect(b); last = b; }
      env(g.gain, t, a, d, q.g == null ? 0.3 : q.g); last.connect(g); out(c, g, q); o.start(t); o.stop(t + a + d + 0.05);
    }
    // רעש: אותם שמות. type = סוג הפילטר, f = התדר שלו
    function nz(c, q) {
      var s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = c.t + (q.t || 0), a = q.a || 0.002, d = q.d || 0.1;
      s.buffer = NB; s.loop = true; b.type = q.type || 'bandpass'; b.Q.value = q.q || 0.9; b.frequency.setValueAtTime(q.f, t); if (q.f1) b.frequency.exponentialRampToValueAtTime(q.f1, t + (q.fd || a + d));
      env(g.gain, t, a, d, q.g == null ? 0.3 : q.g); s.connect(b); b.connect(g); out(c, g, q); s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.05);
    }
    function bell(c, t, f, d, g, r) { osc(c, { t: t, f: f, d: d, g: g, fm: [3.5, 1.1], r: r }); osc(c, { t: t, f: f * 2.01, d: d * 0.5, g: g * 0.3, r: r }); }
    function brass(c, t, n, d, g, mute) {                       // כלי נשיפה: שלושה גלים קצת לא מכוונים, נפתח ונסגר
      [-7, 0, 8].forEach(function (det, i) { osc(c, { t: t, f: hz(n), d: d, a: 0.025, g: g * (i === 1 ? 1 : 0.7), w: 'sawtooth', det: det, lp: mute ? 900 : 3600, lp1: mute ? 380 : 900, q: mute ? 3 : 1, vib: d > 0.5 ? [5.5, hz(n) * 0.012, 0.35] : null, r: 1 }); });
    }
    function drum(c, t, f, d, g) { osc(c, { t: t, f: f * 1.8, f1: f, fd: 0.06, d: d, g: g, r: 1 }); nz(c, { t: t, type: 'lowpass', f: 700, f1: 120, d: 0.09, g: g * 0.5 }); }
    function crash(c, t, d, g) { nz(c, { t: t, type: 'highpass', f: 5200, d: d, g: g, r: 1 }); nz(c, { t: t, type: 'bandpass', f: 8200, q: 2, d: d * 0.6, g: g * 0.6, r: 1 }); }
    function crowd(c, t, d, g, sad) {                           // קהל: שכבות רעש בגובה של קול אנושי, עולות ויורדות
      for (var i = 0; i < 5; i++) { var f = sad ? rnd(260, 520) : rnd(700, 1900); nz(c, { t: t + rnd(0, 0.18), type: 'bandpass', f: f, f1: sad ? f * 0.62 : f * rnd(0.95, 1.2), q: sad ? 5 : 3.2, a: sad ? 0.12 : rnd(0.2, 0.5), d: d * rnd(0.7, 1), g: g, r: 1 }); }
      if (!sad) for (i = 0; i < 9; i++) { var w = rnd(850, 1500); osc(c, { t: t + rnd(0.15, d * 0.6), f: w, f1: w * rnd(1.15, 1.5), d: rnd(0.18, 0.5), a: 0.05, g: g * 0.12, w: 'triangle', vib: [7, 22], r: 1 }); }
    }
    function pop(c, t, g) { nz(c, { t: t, type: 'lowpass', f: 1600, f1: 200, d: 0.35, g: g, r: 1 }); for (var i = 0; i < 7; i++) nz(c, { t: t + 0.12 + rnd(0, 0.5), type: 'highpass', f: 4200, d: 0.03, g: g * 0.3, r: 1 }); }
    function click(c, t, f, g) { nz(c, { t: t, type: 'bandpass', f: f, q: 4, d: 0.022, g: g }); osc(c, { t: t, f: f * 0.6, d: 0.014, g: g * 0.3, w: 'square' }); }

    var S = {
      /* ── כללי ── */
      tap: function (c) { osc(c, { f: 760, f1: 460, d: 0.05, g: 0.2, w: 'triangle' }); nz(c, { type: 'highpass', f: 3500, d: 0.012, g: 0.1 }); },
      tick: function (c) { osc(c, { f: 392, d: 0.22, g: 0.4, w: 'triangle', r: 1 }); osc(c, { f: 784, d: 0.1, g: 0.14, r: 1 }); drum(c, 0, 74, 0.16, 0.4); },
      go: function (c) { [72, 76, 79, 84].forEach(function (n, i) { osc(c, { f: hz(n), d: 0.6, g: 0.2, w: i % 2 ? 'triangle' : 'sawtooth', lp: 3000, lp1: 700, r: 1 }); }); drum(c, 0, 64, 0.35, 0.7); nz(c, { type: 'bandpass', f: 600, f1: 4500, d: 0.3, g: 0.22, r: 1 }); },
      wheel: function (c) { click(c, 0, 2300, 0.28); osc(c, { f: 1250, f1: 800, d: 0.02, g: 0.12, w: 'triangle' }); },
      picked: function (c) { [67, 72, 76, 79].forEach(function (n, i) { bell(c, i * 0.075, hz(n), 0.5, 0.2, 1); }); crash(c, 0.22, 0.7, 0.07); },
      win: function (c) {                                       // תרועה, תוף, מצילה, קהל וזיקוקים
        [67, 67, 67].forEach(function (n, i) { brass(c, i * 0.13, n, 0.1, 0.16); brass(c, i * 0.13, n - 8, 0.1, 0.1); });
        brass(c, 0.4, 72, 0.4, 0.17); brass(c, 0.4, 64, 0.4, 0.11); drum(c, 0.4, 65, 0.4, 0.75);
        brass(c, 0.8, 70, 0.16, 0.14); brass(c, 0.8, 65, 0.16, 0.1); brass(c, 0.98, 74, 0.16, 0.14); brass(c, 0.98, 70, 0.16, 0.1);
        [60, 67, 72, 76, 79, 84].forEach(function (n, i) { brass(c, 1.18, n, 1.5, i > 3 ? 0.11 : 0.085); });
        osc(c, { t: 1.18, f: hz(36), d: 1.5, g: 0.34, w: 'triangle' }); drum(c, 1.18, 55, 0.7, 0.95); drum(c, 1.42, 65, 0.3, 0.4); drum(c, 1.54, 65, 0.3, 0.5); drum(c, 1.66, 55, 0.6, 0.8);
        crash(c, 1.18, 1.9, 0.17); crowd(c, 0.55, 3.2, 0.2);
        for (var i = 0; i < 16; i++) bell(c, 1.35 + i * 0.085, hz([84, 88, 91, 96][i % 4] + (i > 8 ? 0 : -12)), 0.45, 0.05, 1);
        pop(c, 1.3, 0.35); pop(c, 1.95, 0.26); pop(c, 2.5, 0.3);
      },
      lose: function (c) {                                      // ארבעה צלילים שיורדים, והאחרון נמרח
        drum(c, 0, 48, 0.6, 0.8);
        [58, 57, 56].forEach(function (n, i) { brass(c, 0.1 + i * 0.36, n, 0.3, 0.2, true); brass(c, 0.1 + i * 0.36, n - 4, 0.3, 0.12, true); });
        [-6, 0, 7].forEach(function (det) { osc(c, { t: 1.18, f: hz(55), f1: hz(51), d: 1.5, a: 0.04, g: 0.19, w: 'sawtooth', det: det, lp: 950, lp1: 200, q: 4, vib: [5, 9, 0.2], r: 1 }); });
        osc(c, { t: 1.18, f: hz(31), f1: hz(27), d: 1.5, g: 0.4, w: 'triangle' }); drum(c, 1.18, 42, 0.9, 0.8); crowd(c, 0.1, 1.5, 0.14, true);
      },
      draw: function (c) { [[0, 64], [0.22, 64], [0.44, 62]].forEach(function (q) { brass(c, q[0], q[1], 0.3, 0.14, true); bell(c, q[0], hz(q[1] + 12), 0.5, 0.1, 1); }); },
      point: function (c, o) {                                  // me: הנקודה שלי או של היריב
        if (o.me === false) { osc(c, { f: hz(57), f1: hz(56), d: 0.2, g: 0.28, w: 'sawtooth', lp: 900, lp1: 300, r: 1 }); osc(c, { t: 0.17, f: hz(52), f1: hz(50), d: 0.42, g: 0.32, w: 'sawtooth', lp: 800, lp1: 200, r: 1 }); drum(c, 0.17, 50, 0.3, 0.5); return; }
        [[0, 76], [0.08, 79], [0.16, 84], [0.25, 88]].forEach(function (q) { bell(c, q[0], hz(q[1]), 0.5, 0.22, 1); }); drum(c, 0, 70, 0.2, 0.5); crowd(c, 0.05, 0.9, 0.07);
      },
      /* ── ארבע בשורה ── */
      drop: function (c, o) { var t = o.fall == null ? 0.3 : o.fall; nz(c, { type: 'bandpass', f: 900, f1: 2200, q: 2, a: 0.02, d: t, g: 0.05 }); [[t, 1], [t + 0.13, 0.45], [t + 0.21, 0.2]].forEach(function (q) { osc(c, { t: q[0], f: 320, f1: 190, d: 0.07, g: 0.5 * q[1], w: 'triangle', r: 1 }); click(c, q[0], 1900, 0.4 * q[1]); }); },
      line: function (c) { [72, 76, 79, 84].forEach(function (n, i) { bell(c, i * 0.12, hz(n), 0.6, 0.28, 1); }); },
      /* ── GALGAIM ── */
      hit: function (c, o) { var f = 520 * Math.pow(2, Math.min(14, o.n || 0) / 12); osc(c, { f: f, f1: f * 1.7, d: 0.06, g: 0.34, w: 'triangle' }); nz(c, { type: 'bandpass', f: 2600, q: 1.2, d: 0.03, g: 0.3 }); bell(c, 0.012, f * 2, 0.16, 0.12, 1); },
      miss: function (c) { osc(c, { f: 170, f1: 95, d: 0.13, g: 0.32, w: 'square', lp: 620 }); nz(c, { type: 'lowpass', f: 500, d: 0.07, g: 0.3 }); },
      buzzer: function (c) { [196, 247, 294].forEach(function (f) { osc(c, { f: f, d: 0.55, a: 0.01, g: 0.16, w: 'sawtooth', lp: 2200, r: 1 }); }); },
      /* ── סנייפר ── */
      shot: function (c, o) {
        nz(c, { type: 'highpass', f: 1100, a: 0.001, d: 0.07, g: 1.1 }); nz(c, { type: 'lowpass', f: 3800, f1: 260, d: 0.36, g: 1.1, r: 1 }); osc(c, { f: 150, f1: 36, d: 0.34, g: 1.1 }); osc(c, { f: 1500, f1: 90, d: 0.035, g: 0.5, w: 'sawtooth' });
        nz(c, { t: 0.05, type: 'bandpass', f: 520, f1: 240, q: 0.6, a: 0.02, d: 1.5, g: 0.3, r: 1 });
        if (o.bolt !== false) { click(c, 0.42, 2600, 0.34); nz(c, { t: 0.46, type: 'bandpass', f: 1500, f1: 2600, q: 3, a: 0.02, d: 0.09, g: 0.14 }); click(c, 0.6, 1900, 0.4); click(c, 0.86, 2300, 0.3); nz(c, { t: 0.88, type: 'bandpass', f: 2600, f1: 1400, q: 3, a: 0.02, d: 0.08, g: 0.14 }); click(c, 1.02, 1600, 0.5); osc(c, { t: 0.72, f: 3100, d: 0.16, g: 0.05, fm: [1.7, 0.6], r: 1 }); }
      },
      hitmark: function (c) { nz(c, { type: 'bandpass', f: 1700, q: 2, d: 0.05, g: 0.75 }); osc(c, { f: 230, f1: 80, d: 0.14, g: 0.6 }); bell(c, 0.005, 2350, 0.3, 0.26, 1); bell(c, 0.11, hz(88), 0.4, 0.2, 1); bell(c, 0.2, hz(95), 0.6, 0.22, 1); },
      hurt: function (c) { nz(c, { type: 'lowpass', f: 1300, f1: 180, d: 0.3, g: 1.1 }); osc(c, { f: 190, f1: 38, d: 0.5, g: 1 }); osc(c, { t: 0.06, f: 3600, d: 1.7, a: 0.05, g: 0.05 }); [0.55, 0.74, 1.35, 1.54].forEach(function (t, i) { osc(c, { t: t, f: 72, f1: 42, d: 0.16, g: i % 2 ? 0.5 : 0.75 }); }); osc(c, { t: 0.1, f: hz(53), f1: hz(43), d: 1.1, a: 0.06, g: 0.2, w: 'sawtooth', lp: 700, lp1: 160, r: 1 }); },
      ricochet: function (c) { var f = rnd(2300, 3400); osc(c, { f: f, f1: f * 0.35, d: 0.3, g: 0.16, vib: [38, 120], r: 1 }); nz(c, { type: 'bandpass', f: 2400, q: 2, d: 0.05, g: 0.4, r: 1 }); },
      step: function (c, o) { var k = rnd(0.88, 1.14), s = o.s || 'stone'; osc(c, { f: 120 * k, f1: 62 * k, d: 0.06, g: 0.5 }); nz(c, { type: 'lowpass', f: 480 * k, d: 0.07, g: 0.55 }); nz(c, { t: 0.028, type: 'bandpass', f: (s === 'sand' ? 2600 : s === 'metal' ? 1500 : 1900) * k, q: s === 'metal' ? 5 : 1, d: s === 'sand' ? 0.085 : 0.04, g: s === 'sand' ? 0.22 : 0.3 }); },
      jump: function (c) { nz(c, { type: 'bandpass', f: 420, f1: 1100, d: 0.13, g: 0.34 }); osc(c, { f: 150, f1: 250, d: 0.09, g: 0.16, w: 'triangle' }); },
      land: function (c) { osc(c, { f: 130, f1: 48, d: 0.12, g: 0.75 }); nz(c, { type: 'lowpass', f: 700, f1: 160, d: 0.12, g: 0.6 }); },
      scope: function (c, o) { click(c, 0, o.out ? 2200 : 3100, 0.2); osc(c, { f: o.out ? 1900 : 1100, f1: o.out ? 1000 : 2100, d: 0.07, g: 0.05, w: 'triangle' }); click(c, 0.06, o.out ? 1700 : 3800, 0.14); },
      splash: function (c) { nz(c, { type: 'lowpass', f: 500, f1: 4200, fd: 0.09, d: 0.75, g: 0.85, r: 1 }); nz(c, { t: 0.1, type: 'bandpass', f: 2600, f1: 700, d: 0.8, g: 0.3, r: 1 }); for (var i = 0; i < 9; i++) { var f = rnd(240, 620); osc(c, { t: 0.2 + rnd(0, 0.6), f: f, f1: f * 2.1, d: 0.07, g: 0.13 }); } },
      fall: function (c) { osc(c, { f: 1300, f1: 190, d: 0.95, a: 0.03, g: 0.2, w: 'triangle', vib: [9, 26], r: 1 }); nz(c, { type: 'bandpass', f: 500, f1: 1700, a: 0.2, d: 0.8, g: 0.2 }); },
      /* ── מירוץ ── */
      bump: function (c) { osc(c, { f: 170, f1: 46, d: 0.2, g: 0.9 }); nz(c, { type: 'bandpass', f: 460, d: 0.14, g: 0.7 }); nz(c, { type: 'bandpass', f: 2300, q: 7, d: 0.16, g: 0.4, r: 1 }); },
      hop: function (c) { osc(c, { f: 230, f1: 420, d: 0.09, g: 0.2, w: 'triangle' }); nz(c, { t: 0.1, type: 'bandpass', f: 1500, q: 2, d: 0.08, g: 0.2 }); },
      charge: function (c, o) { bell(c, 0, o.n > 1 ? 1320 : 880, 0.16, 0.14, 1); osc(c, { f: o.n > 1 ? 660 : 440, f1: o.n > 1 ? 1760 : 1180, d: 0.1, g: 0.14, w: 'sawtooth', lp: 3000 }); },
      turbo: function (c, o) { var k = o.n > 1 ? 1.25 : 1; osc(c, { f: 120 * k, f1: 540 * k, d: 0.45, g: 0.34, w: 'sawtooth', lp: 500, lp1: 3600, q: 4 }); nz(c, { type: 'bandpass', f: 500, f1: 3600, q: 0.8, a: 0.02, d: 0.65 * k, g: 0.65, r: 1 }); osc(c, { f: 90, f1: 44, d: 0.26, g: 0.6 }); },
      ramp: function (c) { nz(c, { type: 'bandpass', f: 350, f1: 1900, a: 0.05, d: 0.55, g: 0.4, r: 1 }); osc(c, { f: 260, f1: 620, d: 0.32, g: 0.16, w: 'triangle', r: 1 }); },
      orb: function (c) { [79, 83, 86, 91].forEach(function (n, i) { bell(c, i * 0.045, hz(n), 0.28, 0.15, 1); }); },
      shield: function (c) { [69, 76, 81, 85].forEach(function (n, i) { osc(c, { t: i * 0.03, f: hz(n), d: 0.8, a: 0.06, g: 0.12, w: 'triangle', vib: [6, 5], r: 1 }); }); nz(c, { type: 'highpass', f: 5000, a: 0.1, d: 0.5, g: 0.07, r: 1 }); },
      block: function (c) { bell(c, 0, 1480, 0.7, 0.34, 1); bell(c, 0.02, 2217, 0.5, 0.2, 1); nz(c, { type: 'bandpass', f: 3000, q: 2, d: 0.05, g: 0.4 }); },
      punch: function (c) { nz(c, { type: 'lowpass', f: 2200, f1: 260, d: 0.11, g: 1 }); osc(c, { f: 250, f1: 52, d: 0.2, g: 0.9 }); osc(c, { t: 0.03, f: 150, f1: 240, d: 0.42, g: 0.22, w: 'triangle', vib: [24, 55] }); },
      whiff: function (c) { nz(c, { type: 'bandpass', f: 500, f1: 1900, q: 1.4, a: 0.03, d: 0.16, g: 0.45 }); osc(c, { t: 0.02, f: 170, f1: 260, d: 0.3, g: 0.14, w: 'triangle', vib: [24, 50] }); },
      spin: function (c) { osc(c, { f: 1250, f1: 260, d: 0.95, g: 0.22, w: 'triangle', vib: [11, 130], r: 1 }); nz(c, { type: 'bandpass', f: 1100, f1: 700, q: 5, a: 0.02, d: 0.8, g: 0.5 }); S.bump(c); },
      trap: function (c) { osc(c, { f: 620, f1: 150, d: 0.14, g: 0.34, w: 'triangle' }); osc(c, { t: 0.11, f: 210, f1: 330, d: 0.1, g: 0.18 }); },
      lap: function (c) { [0, 0.16, 0.32].forEach(function (t) { bell(c, t, hz(83), 0.55, 0.26, 1); bell(c, t, hz(90), 0.4, 0.12, 1); }); brass(c, 0.5, 72, 0.4, 0.12); brass(c, 0.5, 79, 0.4, 0.12); crowd(c, 0.3, 1.3, 0.09); },
      /* ── אופנועי אור ── */
      turn: function (c) { osc(c, { f: 420, f1: 980, d: 0.055, g: 0.2, w: 'sawtooth', lp: 2600 }); osc(c, { f: 1900, f1: 1300, d: 0.03, g: 0.07, w: 'square' }); },
      boom: function (c) { nz(c, { type: 'lowpass', f: 5200, f1: 120, d: 1.1, g: 1.3, r: 1 }); osc(c, { f: 130, f1: 27, d: 0.8, g: 1.2 }); osc(c, { f: 900, f1: 80, d: 0.3, g: 0.3, w: 'sawtooth', lp: 2400, r: 1 }); for (var i = 0; i < 12; i++) bell(c, 0.15 + rnd(0, 0.7), rnd(1500, 4200), 0.1, 0.07, 1); },
      /* ── בלוקים ── */
      warn: function (c) { osc(c, { f: 880, d: 0.05, g: 0.09, w: 'square', lp: 1900 }); osc(c, { t: 0.09, f: 880, d: 0.05, g: 0.07, w: 'square', lp: 1900 }); },
      crumble: function (c) { nz(c, { type: 'lowpass', f: 1500, f1: 180, d: 0.34, g: 0.55, r: 1 }); osc(c, { f: 150, f1: 44, d: 0.26, g: 0.5 }); for (var i = 0; i < 6; i++) click(c, rnd(0.02, 0.3), rnd(700, 1700), 0.2); },
      /* ── הוקי ── */
      puck: function (c, o) { var k = o.k == null ? 0.6 : o.k; osc(c, { f: 1500 + k * 500, f1: 900, d: 0.045, g: 0.2 + k * 0.4, w: 'triangle' }); osc(c, { f: 420, f1: 210, d: 0.07, g: 0.2 + k * 0.5 }); nz(c, { type: 'bandpass', f: 2900, q: 1.6, d: 0.03, g: 0.2 + k * 0.6, r: 1 }); if (k > 0.75) nz(c, { type: 'bandpass', f: 900, f1: 2800, a: 0.01, d: 0.2, g: 0.2, r: 1 }); },
      rail: function (c, o) { var k = o.k == null ? 0.5 : o.k; osc(c, { f: 640, f1: 350, d: 0.06, g: 0.12 + k * 0.35, w: 'triangle', r: 1 }); nz(c, { type: 'bandpass', f: 1300, q: 1.5, d: 0.035, g: 0.12 + k * 0.4, r: 1 }); },
      goal: function (c, o) {                                   // צופר של אצטדיון + קהל
        [220, 277.2, 329.6, 440].forEach(function (f, i) { osc(c, { t: 0.06, f: f * 0.985, f1: f, fd: 0.08, d: o.me === false ? 0.55 : 1.0, a: 0.03, g: o.me === false ? 0.08 : 0.15, w: 'sawtooth', det: i * 3, lp: 2300, lp1: 1200, r: 1 }); });
        drum(c, 0, 58, 0.4, 0.9); nz(c, { type: 'bandpass', f: 1500, q: 3, d: 0.1, g: 0.5, r: 1 });
        if (o.me === false) { crowd(c, 0.1, 1.1, 0.22, true); osc(c, { t: 0.5, f: hz(53), f1: hz(48), d: 0.7, g: 0.2, w: 'sawtooth', lp: 700, lp1: 200, r: 1 }); }
        else { crowd(c, 0.08, 2.1, 0.2); [72, 76, 79, 84].forEach(function (n, i) { bell(c, 0.25 + i * 0.09, hz(n), 0.6, 0.15, 1); }); }
      },
      /* ── פונג ── */
      pad: function (c, o) { var k = o.k || 0, f = 330 + k * 420; osc(c, { f: f, f1: f * 1.35, d: 0.09, g: 0.36, w: 'square', lp: 2600, lp1: 700 }); osc(c, { f: f / 2, f1: f / 3, d: 0.12, g: 0.5 }); nz(c, { type: 'bandpass', f: 2400, q: 1.4, d: 0.025, g: 0.3 }); if (o.smash > 0.3) { nz(c, { type: 'bandpass', f: 700, f1: 3800, a: 0.01, d: 0.26, g: 0.6 * o.smash, r: 1 }); osc(c, { f: 130, f1: 45, d: 0.2, g: 0.8 * o.smash }); bell(c, 0.01, f * 3, 0.25, 0.16 * o.smash, 1); } },
      wall: function (c, o) { var f = 240 + (o.k || 0) * 160; osc(c, { f: f, f1: f * 0.8, d: 0.07, g: 0.3, w: 'triangle', r: 1 }); nz(c, { type: 'bandpass', f: 1500, q: 2, d: 0.02, g: 0.16 }); },
    };
    S.crash = S.boom;
    // איזון: צלילים שיצאו חלשים מדי ליד האחרים
    var VOL = { step: 2.3, jump: 2.6, land: 1.5, hop: 2, hit: 2.6, scope: 2.4, ricochet: 2.4, rail: 1.9, wall: 2.1, charge: 2.2, warn: 1.5, tap: 1.6, wheel: 2, turn: 2, miss: 1.4, whiff: 1.5 };
    function play(kind, o) { var f = S[kind], q = {}, k; if (!f) return; for (k in o || {}) q[k] = o[k]; if (VOL[kind]) q.v = (q.v == null ? 1 : q.v) * VOL[kind]; f(chan(q), q); }

    /* ── צלילים שנמשכים ── */
    var loops = [];
    function src(buf) { var s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random()); return s; }
    function os(w, f) { var o = ac.createOscillator(); o.type = w; o.frequency.value = f; o.start(); return o; }
    function bq(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.8; return b; }
    function gn(v) { var g = ac.createGain(); g.gain.value = v; return g; }
    function to(p, v, k) { p.setTargetAtTime(v, ac.currentTime, k || 0.05); }
    var L = {
      engine: function (o) {                                    // מנוע אמיתי יותר: פיצוצים קטנים בצילינדרים (מוקלטים פעם אחת לבאפר) + תיבת הילוכים. r = מהירות 0..1.5, load = גז 0..1
        if (!EB) EB = engineBuf();
        var s1 = src(EB), s2 = src(EB), g2 = gn(0.32), lp = bq('lowpass', 900, 0.6), hp = bq('highpass', 30, 0.7), out = gn(0.8), st = { rpm: 0.3, gear: 0 };
        s2.playbackRate.value = 0.5; s1.connect(lp); s2.connect(g2); g2.connect(lp); lp.connect(hp); hp.connect(out); out.connect(o.out);
        var GR = [0, 0.3, 0.6, 0.92, 1.6];                     // איפה מחליפים הילוך (לפי מהירות)
        return { src: [s1, s2], set: function (q) {
          var r = Math.max(0, Math.min(1.55, q.r || 0)), ld = q.load || 0, g = 0;
          while (g < 3 && r > GR[g + 1]) g++;
          var w = (r - GR[g]) / (GR[g + 1] - GR[g]), rpm = q.rev ? r : 0.28 + w * 0.6 + g * 0.05;   // בתוך הילוך הסיבובים עולים, בהחלפה יורדים
          var k = g !== st.gear ? 0.09 : 0.14; st.gear = g; st.rpm = rpm;
          var rate = 0.8 + rpm * 1.9;
          to(s1.playbackRate, rate, k); to(s2.playbackRate, rate * 0.5, k);
          to(lp.frequency, 420 + ld * 650 + rpm * 900, 0.12); to(out.gain, 0.55 + ld * 0.35, 0.12);
        } };
      },
      tires: function (o) {                                     // חריקה: שתי רצועות רעש צרות שרועדות
        var n = src(NB), a = bq('bandpass', 980, 9), b = bq('bandpass', 1530, 12), m = gn(1), s = os('sawtooth', 705), sb = bq('bandpass', 1100, 3), sg = gn(0.1), l = os('sine', 13), lg = gn(38);
        n.connect(a); n.connect(b); a.connect(m); b.connect(m); s.connect(sb); sb.connect(sg); sg.connect(m); l.connect(lg); lg.connect(s.frequency); lg.connect(a.frequency); lg.connect(b.frequency); var k = gn(2.2); m.connect(k); k.connect(o.out);
        return { src: [n, s, l], set: function (q) { if (q.p != null) { to(a.frequency, 860 + q.p * 260, 0.08); to(s.frequency, 640 + q.p * 130, 0.08); } } };
      },
      wind: function (o) { var n = src(NB), b = bq('bandpass', 500, 0.6); n.connect(b); b.connect(o.out); return { src: [n], set: function (q) { if (q.f) to(b.frequency, q.f, 0.12); } }; },
      jet: function (o) { var n = src(NB), b = bq('bandpass', 1300, 0.7), s = os('sawtooth', 92), lp = bq('lowpass', 900, 3), sg = gn(0.35); n.connect(b); b.connect(o.out); s.connect(lp); lp.connect(sg); sg.connect(o.out); return { src: [n, s], set: function () {} }; },
      hum: function (o) {                                       // אופנוע אור: זמזום חשמלי. r = מהירות
        var a = os('sawtooth', 82), b = os('sawtooth', 82.7), c = os('square', 164), d = os('sine', 41), lp = bq('lowpass', 420, 5), l = os('sine', 6), lg = gn(70), dg = gn(0.9), cg = gn(0.25);
        a.connect(lp); b.connect(lp); c.connect(cg); cg.connect(lp); l.connect(lg); lg.connect(lp.frequency); lp.connect(o.out); d.connect(dg); dg.connect(o.out);
        return { src: [a, b, c, d, l], set: function (q) { var f = 70 + (q.r || 0) * 62; to(a.frequency, f, 0.09); to(b.frequency, f * 1.009, 0.09); to(c.frequency, f * 2, 0.09); to(d.frequency, f / 2, 0.09); to(lp.frequency, 320 + (q.r || 0) * 900, 0.09); } };
      },
      air: function (o) { var n = src(NB), b = bq('lowpass', 340, 0.5), s = src(NB), sb = bq('bandpass', 2100, 1.2), sg = gn(0); n.connect(b); b.connect(o.out); s.connect(sb); sb.connect(sg); sg.connect(o.out); return { src: [n, s], set: function (q) { if (q.s != null) { to(sg.gain, q.s, 0.05); to(sb.frequency, 1500 + q.s * 3000, 0.05); } } }; },
      sea: function (o) { var n = src(NB), b = bq('lowpass', 620, 0.4), g = gn(0.6), l = os('sine', 0.13), lg = gn(0.4); n.connect(b); b.connect(g); l.connect(lg); lg.connect(g.gain); g.connect(o.out); return { src: [n, l], set: function (q) { if (q.f) to(b.frequency, q.f, 0.2); } }; },
    };
    function loop(name) {
      var g = gn(0), p = ac.createStereoPanner ? ac.createStereoPanner() : gn(1), lp = bq('lowpass', 18000, 0.5), x = L[name]({ out: g }), dead = false;
      g.connect(lp); lp.connect(p); p.connect(master);
      var h = {
        set: function (q) { if (dead) return; if (q.v != null) to(g.gain, Math.max(0, q.v), q.k || 0.06); if (q.pan != null && p.pan) to(p.pan, Math.max(-1, Math.min(1, q.pan)), 0.06); if (q.lp) to(lp.frequency, q.lp, 0.08); x.set(q); },
        stop: function () { if (dead) return; dead = true; to(g.gain, 0, 0.12); var i = loops.indexOf(h); if (i >= 0) loops.splice(i, 1); setTimeout(function () { x.src.forEach(function (s) { try { s.stop(); } catch (e) {} }); p.disconnect(); }, 900); },
      };
      loops.push(h); return h;
    }
    return { play: play, loop: loop, names: Object.keys(S), stopLoops: function () { loops.slice().forEach(function (h) { h.stop(); }); } };
  }

  /* ── עוצמה והשתקה של השחקן (נשמר בדפדפן) ── */
  var masters = [], vol = 1, muted = false;
  try { var sv = JSON.parse(localStorage.getItem('gmDuelVol') || 'null'); if (sv) { vol = Math.max(0, Math.min(1, +sv.v || 0)); muted = !!sv.m; } } catch (e) {}
  function level() { return muted ? 0 : vol * vol; }          // בריבוע: הפס מרגיש טבעי לאוזן
  function setVolume(v, m) {
    if (v != null && isFinite(+v)) vol = Math.max(0, Math.min(1, +v));
    if (m != null) muted = !!m;
    try { localStorage.setItem('gmDuelVol', JSON.stringify({ v: vol, m: muted })); } catch (e) {}
    masters.forEach(function (g) { try { g.gain.setTargetAtTime(0.62 * level(), g.context.currentTime, 0.03); } catch (e) {} });
    return { v: vol, m: muted };
  }

  /* ── הקונטקסט של הדף. הדפדפן מפעיל אותו רק אחרי לחיצה ראשונה ── */
  var AC = null, K = null;
  function wake() {
    try {
      if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); K = Kit(AC); }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { return null; }
    return K;
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (n) { window.addEventListener(n, wake, { capture: true, passive: true }); });
  var last = {};
  var NONE = { set: function () {}, stop: function () {} };
  window.DuelSound = {
    play: function (kind, o) {
      try {
        if (!wake() || AC.state !== 'running') return;           // עוד לא הופעל: לא צוברים צלילים שיתפוצצו ביחד
        var t = performance.now(); if (last[kind] && t - last[kind] < (o && o.gap != null ? o.gap : 35)) return; last[kind] = t;
        K.play(kind, o);
      } catch (e) {}
    },
    loop: function (name) { try { if (!wake()) return NONE; return K.loop(name); } catch (e) { return NONE; } },
    stopLoops: function () { try { if (K) K.stopLoops(); } catch (e) {} },
    volume: setVolume,                                           // volume() = מה עכשיו, volume(0.5) / volume(null, true) = לשנות
    Kit: Kit,
  };
})();
