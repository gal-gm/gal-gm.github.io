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
  function font(px, w, fam) { return (w || 800) + ' ' + Math.round(px) + 'px ' + (fam || 'Heebo, sans-serif'); }
  function label(g, txt, x, y, px, col, w) { g.font = font(px, w); g.fillStyle = col || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y); }
  function isTouch() { return window.matchMedia('(pointer: coarse)').matches; }

  /* ───── תלת-ממד (Three.js, יושב באתר בתיקייה lib). נטען רק כשמשחק תלת-ממדי מתחיל ───── */
  var threeP = null;
  function loadThree() {
    if (!threeP) threeP = import(new URL('lib/three.module.js', document.baseURI).href).catch(function (e) { threeP = null; throw e; });
    return threeP;
  }
  // קנבס תלת-ממד מתחת לקנבס של המשחק (שנשאר למעלה בשביל כיתובים ומגע). מסתתר יחד איתו בזמן הגלגל
  function glLayer(T, cv) {
    var gl = document.createElement('canvas'); gl.className = 'dg-gl';
    cv.parentNode.insertBefore(gl, cv);
    var sync = function () { gl.hidden = cv.hidden; };
    var mo = new MutationObserver(sync); mo.observe(cv, { attributes: true, attributeFilter: ['hidden'] }); sync();
    var R = new T.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    var w0 = 0, h0 = 0;
    return {
      R: R, el: gl,
      size: function () {                                   // true כשהגודל השתנה
        var r = gl.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
        if (w === w0 && h === h0) return false; w0 = w; h0 = h; R.setSize(w, h, false); return true;
      },
      w: function () { return w0; }, h: function () { return h0; },
      destroy: function (scene) {
        mo.disconnect();
        if (scene) scene.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          if (o.material) [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); });
        });
        R.dispose(); try { R.forceContextLoss(); } catch (e) {} gl.remove();
      },
    };
  }
  // סביבה להשתקפויות (בלי זה מתכת ומבריק נראים שחורים): חדר קטן עם כמה לוחות אור
  function envMap(T, R) {
    var pm = new T.PMREMGenerator(R), es = new T.Scene(); es.background = new T.Color('#121219');
    function lite(c, x, y, z, w, h) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); }
    lite('#ffffff', 0, 10, 0, 14, 14); lite('#9a8fff', 10, 3, 2, 6, 10); lite('#ffffff', -9, 4, 6, 5, 9); lite('#ff6fb0', 2, 3, -10, 9, 4); lite('#5a6bff', -6, 1, -8, 6, 3);
    var tx = pm.fromScene(es, 0.04).texture; pm.dispose();
    es.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return tx;
  }
  function gradTex(T) {                                     // פס שקוף-צבע-שקוף, לזוהר על הרצפה
    var c = document.createElement('canvas'); c.width = 4; c.height = 64; var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64); return new T.CanvasTexture(c);
  }
  function radTex(T) {                                      // עיגול זוהר
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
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
     תלת-ממד: אופנועים זוהרים, קיר אור מאחורי כל אחד, מצלמה מלמעלה בזווית. אם אין WebGL, נשאר הציור השטוח. */
  var CY = { W: 50, H: 78, V0: 10.8, VMAX: 27.4, DRAIN: 0.55, FILL: 0.11 };
  function Cycles(ctx) {
    var st = null, at = 0, cv = ctx.canvas, flip = ctx.role === 'guest', down = false, sx = 0, sy = 0, deadAt = [0, 0], pid = -1, bpid = -1, hold = false, snd = null, lastHum = 0, wasOn = false;
    var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    cv.style.touchAction = 'none';
    function geo() { var f = fitCanvas(cv), s = Math.min(f.w / CY.W, f.h / CY.H) * 0.98; return { f: f, s: s, x0: (f.w - CY.W * s) / 2, y0: (f.h - CY.H * s) / 2 }; }
    function send(d) { if (ctx.role === 'spec' || ctx.phase() !== 'play') return; ctx.send({ t: 'd', d: d }); ctx.sfx('turn'); }
    function boost(on) { if (on === hold || ctx.role === 'spec') return; hold = on; ctx.send({ t: 'b', on: on ? 1 : 0 }); }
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
    function barOf(k) { var e = live() ? (ctx.now() - at) / 1000 : 0; return clamp(st.b[k][0] + (st.b[k][1] ? -CY.DRAIN : CY.FILL) * e, 0, 1); }
    function live() { return st && !st.n && ctx.now() >= st.w && ctx.phase() === 'play'; }
    function sound() {
      if (ctx.phase() === 'over' || !st) { if (snd) { snd.forEach(function (h) { h.stop(); }); snd = null; } return; }
      if (ctx.role === 'spec') return;
      if (!snd) snd = [ctx.loop('hum'), ctx.loop('hum'), ctx.loop('jet')];
      var me = flip ? 1 : 0, Hd = heads(), a = Hd[me], b = Hd[1 - me], on = live() && st.b[me][1], sg = flip ? -1 : 1, d = Math.hypot(a.x - b.x, a.y - b.y), r = function (k) { return clamp((st.v[k] - CY.V0) / (CY.VMAX - CY.V0), 0, 1.2); }, idle = live() ? 1 : 0.5;
      snd[0].set({ v: a.dead ? 0 : 0.15 * idle, r: idle < 1 ? 0 : 0.25 + r(me) });
      snd[1].set({ v: b.dead ? 0 : 0.13 * idle / (1 + Math.pow(d / 12, 1.6)), r: idle < 1 ? 0 : 0.32 + r(1 - me), pan: clamp((b.x - a.x) * sg / 14, -0.9, 0.9) });
      snd[2].set({ v: on && !a.dead ? 0.15 : 0 }); if (on && !wasOn) ctx.sfx('turbo', { n: 1, v: 0.7 }); wasOn = !!on;
    }
    // מיקום הראש עכשיו (כולל התקדמות חלקה בין צעדים)
    function heads() {
      var now = ctx.now(), moving = live();
      return [0, 1].map(function (k) {
        var pts = st[k ? 'g' : 'h'], d = st.d[k], hx = pts[pts.length - 2], hy = pts[pts.length - 1];
        // ממשיכים לנסוע ישר גם כשהעדכון מהשרת מאחר (עד 0.4 שנייה), כדי שהמשחק לא ייראה קפוא כשהאינטרנט מקרטע (למשל בזמן סטרים)
        var e = moving ? Math.min(5, st.f[k] + Math.min(0.4, (now - at) / 1000) * st.v[k]) : 0;
        if (!st.x[k] && e > 0) { hx = clamp(hx + DX[d] * e, -0.4, CY.W - 0.6); hy = clamp(hy + DY[d] * e, -0.4, CY.H - 0.6); }
        return { pts: pts, x: hx, y: hy, d: d, dead: st.x[k], moving: moving && !st.x[k] };
      });
    }

    /* ── תלת-ממד ── */
    var T = null, L = null, scene = null, cam = null, bikes = [], pools = [[], []], mats = [], unit = null, plane = null, fx = [], dead3 = [false, false], lastR = 0, gone = false;
    function wx(x) { return x + 0.5 - CY.W / 2; }
    function wz(y) { return y + 0.5 - CY.H / 2; }
    // אופנוע אור: גוף אחד ארוך ונמוך שמכסה את החלק העליון של שני הגלגלים, גלגלים עבים שזוהרים מבפנים עם מרכז ריק,
    // קו אור שמתעקל לאורך הגוף, ורוכב ששוכב כמעט שטוח על האופנוע
    function mkBike(col) {
      var g = new T.Group(), C = new T.Color(col), Y = new T.Vector3(0, 1, 0), light = C.clone().lerp(new T.Color('#ffffff'), 0.55);
      var shell = new T.MeshPhysicalMaterial({ color: '#06060a', roughness: 0.1, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06 });
      var tread = new T.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.7, metalness: 0.15 });
      var suit = new T.MeshPhysicalMaterial({ color: '#2a2a36', roughness: 0.3, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
      var helm = new T.MeshPhysicalMaterial({ color: '#0a0a0f', roughness: 0.08, metalness: 0.6, clearcoat: 1 });
      var neon = new T.MeshBasicMaterial({ color: C, toneMapped: false });
      var glowFace = new T.MeshBasicMaterial({ color: light, toneMapped: false, side: T.DoubleSide });
      var WX = 1.0, WY = 0.62, WR = 0.62;
      function limb(a, b, r, mat) {
        var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), d = B.clone().sub(A), len = d.length();
        var m = new T.Mesh(new T.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 6, 12), mat);
        m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.normalize()); g.add(m); return m;
      }
      // גלגלים עבים: צמיג כהה בחוץ, טבעת זוהרת רחבה בצדדים ובפנים, מרכז ריק
      var wheels = [];
      [WX, -WX].forEach(function (x) {
        var w = new T.Group(); w.position.set(x, WY, 0); g.add(w);
        var t = new T.Mesh(new T.TorusGeometry(0.53, 0.1, 18, 64), tread); t.scale.z = 2.1; w.add(t);
        var band = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.42, 56, 1, true), new T.MeshStandardMaterial({ color: '#0a0a10', roughness: 0.4, metalness: 0.6, side: T.DoubleSide })); band.rotation.x = Math.PI / 2; w.add(band);
        [-0.21, 0.21].forEach(function (z) {
          var face = new T.Mesh(new T.RingGeometry(0.36, 0.5, 64), glowFace); face.position.z = z; w.add(face);
          var edge = new T.Mesh(new T.TorusGeometry(0.5, 0.016, 8, 64), neon); edge.position.z = z; w.add(edge);
        });
        [-0.21, 0.21].forEach(function (z) { var e2 = new T.Mesh(new T.TorusGeometry(0.36, 0.014, 8, 56), neon); e2.position.z = z; w.add(e2); });
        var spin = new T.Group(); w.add(spin);
        wheels.push(spin);
      });
      // הגוף: צורה אחת מהזנב עד האף, עם קשתות מעל הגלגלים
      var sh = new T.Shape(), AR = WR + 0.05;
      sh.moveTo(1.74, WY);
      sh.quadraticCurveTo(1.8, 1.3, 1.22, 1.34); sh.quadraticCurveTo(0.7, 1.36, 0.4, 1.16);
      sh.quadraticCurveTo(0.0, 1.04, -0.45, 1.1); sh.quadraticCurveTo(-0.95, 1.3, -1.4, 1.28);
      sh.quadraticCurveTo(-1.8, 1.2, -1.74, WY);
      sh.lineTo(-WX - AR, WY); sh.absarc(-WX, WY, AR, Math.PI, 0, true);
      sh.lineTo(-WX + AR, 0.36); sh.lineTo(WX - AR, 0.36); sh.lineTo(WX - AR, WY);
      sh.absarc(WX, WY, AR, Math.PI, 0, true); sh.lineTo(1.74, WY);
      var body = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 6, curveSegments: 28 }), shell);
      body.position.z = -0.25; g.add(body);
      // קווי אור: קשת לאורך הקצה מעל כל גלגל, וקו אחד שמתעקל לאורך הצד
      [WX, -WX].forEach(function (x) {
        [-0.36, 0.36].forEach(function (z) { var l = new T.Mesh(new T.TorusGeometry(AR + 0.02, 0.022, 8, 48, Math.PI), neon); l.position.set(x, WY, z); g.add(l); });
      });
      var sweep = new T.CatmullRomCurve3([[-1.6, 1.08], [-1.05, 1.0], [-0.45, 0.66], [0.05, 0.52], [0.42, 0.74], [0.8, 1.14], [1.5, 1.2]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }));
      var sg = new T.TubeGeometry(sweep, 60, 0.028, 8, false);
      [-0.362, 0.362].forEach(function (z) { var m = new T.Mesh(sg, neon); m.position.z = z; g.add(m); });
      var spine = new T.CatmullRomCurve3([[-1.62, 1.18], [-1.2, 1.3], [-0.8, 1.24]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }));
      g.add(new T.Mesh(new T.TubeGeometry(spine, 24, 0.022, 8, false), neon));
      // ידיות
      var chrome = new T.MeshStandardMaterial({ color: '#c9ccd6', roughness: 0.3, metalness: 0.8 });
      [-1, 1].forEach(function (s) { limb([0.66, 1.06, s * 0.3], [0.84, 1.06, s * 0.36], 0.04, chrome); });
      // רוכב שוכב קדימה, ברכיים בצד האופנוע
      var hip = [-0.62, 1.4], sho = [0.34, 1.52];
      limb([hip[0], hip[1], 0], [sho[0], sho[1], 0], 0.2, suit);
      limb([hip[0] + 0.12, hip[1] + 0.2, 0], [sho[0] - 0.05, sho[1] + 0.2, 0], 0.024, neon);
      [-1, 1].forEach(function (s) { limb([hip[0] + 0.1, hip[1] + 0.12, s * 0.16], [sho[0] - 0.02, sho[1] + 0.13, s * 0.16], 0.018, neon); });           // פס על הגב
      [-1, 1].forEach(function (s) {
        limb([sho[0], sho[1] - 0.05, s * 0.2], [0.56, 1.22, s * 0.34], 0.065, suit);                  // זרוע
        limb([0.56, 1.22, s * 0.34], [0.8, 1.08, s * 0.36], 0.055, suit);                              // אמה
        limb([hip[0], hip[1] - 0.05, s * 0.2], [-0.12, 0.92, s * 0.44], 0.095, suit);                  // ירך
        limb([-0.12, 0.92, s * 0.44], [-0.72, 0.66, s * 0.44], 0.085, suit);                           // שוק
        limb([-0.72, 0.66, s * 0.44], [-0.9, 0.62, s * 0.44], 0.06, suit);                             // מגף
        limb([sho[0] + 0.03, sho[1] - 0.07, s * 0.275], [0.56, 1.26, s * 0.41], 0.02, neon);          // פס על הזרוע
        limb([hip[0] + 0.02, hip[1] - 0.04, s * 0.3], [-0.12, 0.98, s * 0.54], 0.02, neon);           // פס על הירך
        limb([-0.14, 0.86, s * 0.52], [-0.7, 0.6, s * 0.52], 0.018, neon);                              // פס על השוק
      });
      var head = new T.Mesh(new T.SphereGeometry(0.21, 28, 20), helm); head.scale.set(1.25, 0.95, 0.95); head.position.set(0.64, 1.64, 0); g.add(head);
      var ring = new T.Mesh(new T.TorusGeometry(0.205, 0.016, 6, 40), neon); ring.position.copy(head.position); ring.rotation.y = Math.PI / 2; ring.scale.set(0.95, 0.95, 1.25); g.add(ring);
      var visor = new T.Mesh(new T.SphereGeometry(0.213, 28, 10, Math.PI - 0.8, 1.6, 1.25, 0.45), new T.MeshBasicMaterial({ color: C, toneMapped: false, side: T.DoubleSide }));
      visor.scale.copy(head.scale); visor.position.copy(head.position); g.add(visor);
      // אורות קדמי ואחורי
      var lamp = new T.Mesh(new T.BoxGeometry(0.04, 0.05, 0.4), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); lamp.position.set(1.8, 0.9, 0); lamp.rotation.z = -1.0; g.add(lamp);
      var tl = new T.Mesh(new T.BoxGeometry(0.04, 0.05, 0.4), neon); tl.position.set(-1.8, 0.95, 0); tl.rotation.z = 1.0; g.add(tl);
      var glow = new T.Mesh(plane, new T.MeshBasicMaterial({ map: radTex(T), color: C, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; glow.scale.set(5, 2.6, 1); g.add(glow);
      var pl = new T.PointLight(C, 16, 10, 1.4); pl.position.set(0, 1.6, 0); g.add(pl);
      g.traverse(function (o) { if (o.isMesh && o !== glow) o.castShadow = true; });
      var jets = [['#ffffff', 2.6, 0.5], [col, 4.6, 1.1]].map(function (q) {
        var j = new T.Mesh(plane, new T.MeshBasicMaterial({ map: radTex(T), color: q[0], transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
        j.rotation.x = -Math.PI / 2; j.position.set(-1.7 - q[1] * 0.4, 0.9, 0); j.scale.set(q[1], q[2], 1); j.visible = false; g.add(j); return j;
      });
      g.rotation.order = 'YXZ'; g.scale.set(1.05, 1.05, 1.4); g.userData = { wheels: wheels, yaw: 0, jets: jets };
      return g;
    }
    function build(m) {
      T = m; L = glLayer(T, cv); var c = colors();
      scene = new T.Scene(); scene.background = new T.Color('#04040a'); scene.fog = new T.Fog('#04040a', 90, 220);
      scene.environment = envMap(T, L.R); scene.environmentIntensity = 0.75;
      cam = new T.PerspectiveCamera(40, 1, 0.5, 500);
      unit = new T.BoxGeometry(1, 1, 1); plane = new T.PlaneGeometry(1, 1);
      scene.add(new T.HemisphereLight('#7c82ff', '#08080f', 0.7));
      var sun = new T.DirectionalLight('#ffffff', 1.0); sun.position.set(-25, 70, 35); sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048); var sc = sun.shadow.camera;
      sc.left = -CY.W / 2 - 4; sc.right = CY.W / 2 + 4; sc.top = CY.H / 2 + 4; sc.bottom = -CY.H / 2 - 4; sc.far = 200; sc.updateProjectionMatrix();
      scene.add(sun);
      // רצפה עם רשת זוהרת
      var gc = document.createElement('canvas'); gc.width = gc.height = 256; var g2 = gc.getContext('2d');
      g2.fillStyle = '#000'; g2.fillRect(0, 0, 256, 256);
      g2.strokeStyle = 'rgba(255,255,255,0.16)'; g2.lineWidth = 2; g2.beginPath();
      for (var i = 1; i < 5; i++) { var p = i * 256 / 5; g2.moveTo(p, 0); g2.lineTo(p, 256); g2.moveTo(0, p); g2.lineTo(256, p); }
      g2.stroke(); g2.strokeStyle = 'rgba(255,255,255,0.75)'; g2.lineWidth = 5; g2.strokeRect(0, 0, 256, 256);
      var tex = new T.CanvasTexture(gc); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(CY.W / 5, CY.H / 5); tex.anisotropy = 8;
      var floor = new T.Mesh(new T.PlaneGeometry(CY.W, CY.H), new T.MeshStandardMaterial({ color: '#0c0c16', roughness: 0.35, metalness: 0.55, emissive: '#5a48b0', emissiveMap: tex, emissiveIntensity: 0.6, envMapIntensity: 0.12 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      var outer = new T.Mesh(new T.PlaneGeometry(800, 800), new T.MeshStandardMaterial({ color: '#030306', roughness: 1 }));
      outer.rotation.x = -Math.PI / 2; outer.position.y = -0.8; scene.add(outer);
      // קירות הזירה
      var wm = new T.MeshStandardMaterial({ color: '#1b1b28', roughness: 0.45, metalness: 0.5 }), em = new T.MeshBasicMaterial({ color: '#cfd2ff' });
      [[0, -CY.H / 2 - 0.35, CY.W + 1.4, 0.7], [0, CY.H / 2 + 0.35, CY.W + 1.4, 0.7], [-CY.W / 2 - 0.35, 0, 0.7, CY.H], [CY.W / 2 + 0.35, 0, 0.7, CY.H]].forEach(function (w) {
        var b = new T.Mesh(new T.BoxGeometry(w[2], 1.8, w[3]), wm); b.position.set(w[0], 0.1, w[1]); b.castShadow = b.receiveShadow = true; scene.add(b);
        var e = new T.Mesh(new T.BoxGeometry(w[2] + 0.02, 0.1, w[3] + 0.02), em); e.position.set(w[0], 1.02, w[1]); scene.add(e);
      });
      var gt = gradTex(T);
      [c.host, c.guest].forEach(function (col, k) {
        var C = new T.Color(col);
        mats[k] = {
          wall: new T.MeshBasicMaterial({ color: C, transparent: true, opacity: 0.86, side: T.DoubleSide, toneMapped: false }),
          top: new T.MeshBasicMaterial({ color: C.clone().lerp(new T.Color('#ffffff'), 0.72), toneMapped: false }),
          glow: new T.MeshBasicMaterial({ map: gt, color: C, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }),
        };
        bikes[k] = mkBike(col); if (ctx.role === 'spec') bikes[k].scale.set(1.55, 1.55, 2.05); scene.add(bikes[k]);
      });
    }
    function seg(k, i, x1, z1, x2, z2) {
      var P = pools[k], s = P[i];
      if (!s) {
        s = new T.Group();
        var w = new T.Mesh(unit, mats[k].wall); w.position.y = 0.6; w.scale.set(1, 1.2, 0.2);
        var t = new T.Mesh(unit, mats[k].top); t.position.y = 1.23; t.scale.set(1, 0.1, 0.3);
        var g = new T.Mesh(plane, mats[k].glow); g.rotation.x = -Math.PI / 2; g.position.y = 0.02; g.scale.set(1, 3.6, 1);
        s.add(w, t, g); scene.add(s); P[i] = s;
      }
      var len = Math.abs(x2 - x1) + Math.abs(z2 - z1);
      s.visible = len > 0.01;
      s.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      s.rotation.y = Math.abs(x2 - x1) >= Math.abs(z2 - z1) ? 0 : Math.PI / 2;
      s.children.forEach(function (o) { o.scale.x = len + 0.2; });
    }
    function boom(k, x, z) {
      var C = new T.Color(k ? colors().guest : colors().host), mat = new T.MeshBasicMaterial({ color: C, transparent: true });
      var ring = new T.Mesh(new T.RingGeometry(0.7, 1.1, 48), new T.MeshBasicMaterial({ color: C, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.05, z); scene.add(ring);
      var parts = [];
      for (var i = 0; i < 46; i++) {
        var m = new T.Mesh(unit, mat); m.scale.setScalar(0.1 + Math.random() * 0.2); m.position.set(x, 0.5, z);
        m.userData.v = new T.Vector3((Math.random() - 0.5) * 11, 3 + Math.random() * 8, (Math.random() - 0.5) * 11);
        m.userData.r = new T.Vector3(Math.random() * 9, Math.random() * 9, 0);
        scene.add(m); parts.push(m);
      }
      fx.push({ t: performance.now(), mat: mat, ring: ring, parts: parts });
    }
    function stepFx(dt) {
      var now = performance.now();
      fx = fx.filter(function (f) {
        var k = (now - f.t) / 1300;
        if (k >= 1) { f.parts.forEach(function (m) { scene.remove(m); }); scene.remove(f.ring); f.ring.geometry.dispose(); f.ring.material.dispose(); f.mat.dispose(); return false; }
        f.mat.opacity = 1 - k * k;
        f.ring.scale.setScalar(1 + k * 7); f.ring.material.opacity = 1 - k;
        f.parts.forEach(function (m) {
          var v = m.userData.v; v.y -= 22 * dt; m.position.addScaledVector(v, dt);
          if (m.position.y < 0.08) { m.position.y = 0.08; v.y *= -0.35; v.x *= 0.7; v.z *= 0.7; }
          m.rotation.x += m.userData.r.x * dt; m.rotation.y += m.userData.r.y * dt;
        });
        return true;
      });
    }
    var camInit = false, camTg = null, camPos = null, camWant = null;
    function moveCam(dt) {
      var sgn = flip ? -1 : 1, H = heads(), cx, cz, w, h;
      if (ctx.role === 'spec') {                  // צופים: שני האופנועים בתמונה
        var x0 = Math.min(H[0].x, H[1].x), x1 = Math.max(H[0].x, H[1].x), y0 = Math.min(H[0].y, H[1].y), y1 = Math.max(H[0].y, H[1].y);
        w = Math.min(CY.W + 2, Math.max(30, x1 - x0 + 22)); h = Math.min(CY.H + 2, Math.max(30, y1 - y0 + 22));
        cx = wx((x0 + x1) / 2); cz = wz((y0 + y1) / 2);
      } else {                                    // שחקן: המצלמה אחרי האופנוע שלו, קצת קדימה לכיוון הנסיעה
        var me = H[flip ? 1 : 0]; var bo = moveCam.b = (moveCam.b || 0) + ((live() && st.b[flip ? 1 : 0][1] ? 1 : 0) - (moveCam.b || 0)) * Math.min(1, dt * 4); w = 18 + bo * 4; h = 23 + bo * 5;
        cx = wx(me.x) + DX[me.d] * 5; cz = wz(me.y) + DY[me.d] * 5 - sgn * 3;
      }
      cx = Math.max(-CY.W / 2 + w / 2 - 3, Math.min(CY.W / 2 - w / 2 + 3, cx)); cz = Math.max(-CY.H / 2 + h / 2 - 3, Math.min(CY.H / 2 - h / 2 + 3, cz));
      if (!camWant) { camWant = new T.Vector3(); camTg = new T.Vector3(); }
      var tw = new T.Vector3(cx, 0, cz);
      fitBoard(T, cam, cx, cz, w, h, sgn, 0.88, 0.92, camWant);
      var k = camInit ? Math.min(1, dt * 3.2) : 1; camInit = true;
      cam.position.lerp(camWant, k); camTg.lerp(tw, k); if (k === 1) camTg.copy(tw);
      cam.lookAt(camTg.x, 0, camTg.z + sgn * h * 0.03);
      var mine = flip ? 1 : 0, sk = ctx.role === 'spec' ? 1 : (performance.now() - deadAt[mine]) / 450;
      if (sk < 1 && st.x[mine]) { var amp = 0.5 * (1 - sk); cam.position.x += (Math.random() - 0.5) * amp; cam.position.y += (Math.random() - 0.5) * amp; }
      cam.updateMatrixWorld();
    }
    function render3D(dt) {
      if (L.size()) { cam.aspect = L.w() / L.h(); cam.updateProjectionMatrix(); camInit = false; }
      if (st) moveCam(dt);
      if (st) {
        if (st.r !== lastR) { lastR = st.r; dead3 = [false, false]; }
        heads().forEach(function (H, k) {
          var a = H.pts.slice(0, -2).concat([H.x, H.y]), n = 0, i;
          for (i = 0; i + 3 < a.length; i += 2) seg(k, n++, wx(a[i]), wz(a[i + 1]), wx(a[i + 2]), wz(a[i + 3]));
          for (i = n; i < pools[k].length; i++) pools[k][i].visible = false;
          var b = bikes[k], u = b.userData, yaw = Math.atan2(-DY[H.d], DX[H.d]);
          if (st.r !== u.r) { u.r = st.r; u.yaw = yaw; }
          var diff = Math.atan2(Math.sin(yaw - u.yaw), Math.cos(yaw - u.yaw));
          u.yaw += diff * Math.min(1, dt * 16);
          b.position.set(wx(H.x), 0, wz(H.y));
          b.rotation.y = u.yaw; b.rotation.x = Math.max(-0.45, Math.min(0.45, -diff * 0.5));
          if (H.moving) u.wheels.forEach(function (w) { w.rotation.z -= st.v[k] * dt / 0.37; });
          var jet = H.moving && st.b[k][1]; u.jets.forEach(function (j, i) { j.visible = !!jet; if (jet) j.scale.x = (i ? 4.6 : 2.6) * (0.8 + Math.random() * 0.4); });
          if (H.dead && !dead3[k]) { dead3[k] = true; boom(k, b.position.x, b.position.z); }
          b.visible = !H.dead;
        });
      }
      stepFx(dt);
      L.R.render(scene, cam);
    }
    function boostHud(g, f) {
      if (ctx.role === 'spec') return;
      var k = flip ? 1 : 0, c = colors(), col = k ? c.guest : c.host, v = barOf(k), on = st.b[k][1], d = f.dpr;
      if (isTouch()) {
        var b = btn(f); g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fillStyle = on ? col : 'rgba(8,8,16,0.72)'; g.fill();
        g.lineWidth = 7 * d; g.strokeStyle = 'rgba(255,255,255,0.18)'; g.stroke(); g.beginPath(); g.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * v); g.strokeStyle = on ? '#fff' : col; g.stroke();
        label(g, 'בוסט', b.x, b.y + d, 17 * d, v > 0.12 || on ? '#fff' : 'rgba(255,255,255,0.45)', 900); return;
      }
      var w = Math.min(260 * d, f.w * 0.45), x = f.w / 2 - w / 2, y = f.h - 34 * d;
      rrect(g, x - 4 * d, y - 4 * d, w + 8 * d, 22 * d, 11 * d); g.fillStyle = 'rgba(6,6,12,0.78)'; g.fill();
      if (v > 0.02) { rrect(g, x, y, Math.max(14 * d, w * v), 14 * d, 7 * d); g.fillStyle = on ? '#fff' : col; g.globalAlpha = v < 0.12 && !on ? 0.4 : 1; g.fill(); g.globalAlpha = 1; }
      g.font = '800 ' + 13 * d + 'px Heebo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4 * d; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText('בוסט (רווח)', f.w / 2, y - 14 * d); g.fillStyle = '#fff'; g.fillText('בוסט (רווח)', f.w / 2, y - 14 * d);
    }
    function hud() {
      var f = fitCanvas(cv), g = cv.getContext('2d'), now = ctx.now(), v = new T.Vector3();
      g.clearRect(0, 0, f.w, f.h);
      if (!st) return;
      // מפה קטנה של כל הזירה
      var ms = Math.min(f.w * 0.26, f.h * 0.2 * CY.W / CY.H) / CY.W, mx = 10 * f.dpr, my = 10 * f.dpr, c = colors();
      rrect(g, mx - 3 * f.dpr, my - 3 * f.dpr, CY.W * ms + 6 * f.dpr, CY.H * ms + 6 * f.dpr, 6 * f.dpr); g.fillStyle = 'rgba(6,6,12,0.78)'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = f.dpr; g.stroke();
      var MX = function (x) { return mx + ((flip ? CY.W - 1 - x : x) + 0.5) * ms; }, MY = function (y) { return my + ((flip ? CY.H - 1 - y : y) + 0.5) * ms; };
      heads().forEach(function (H, k) {
        var col = k ? c.guest : c.host, a = H.pts.slice(0, -2).concat([H.x, H.y]);
        g.strokeStyle = col; g.lineWidth = Math.max(1.5 * f.dpr, ms * 0.8); g.lineJoin = 'round'; g.beginPath(); g.moveTo(MX(a[0]), MY(a[1]));
        for (var i = 2; i < a.length; i += 2) g.lineTo(MX(a[i]), MY(a[i + 1]));
        g.stroke(); g.fillStyle = H.dead ? col : '#fff'; g.beginPath(); g.arc(MX(H.x), MY(H.y), Math.max(2.5 * f.dpr, ms * 1.4), 0, TAU); g.fill();
      });
      boostHud(g, f);
      if (now < st.w && ctx.role !== 'spec') {
        var b = bikes[flip ? 1 : 0]; v.set(b.position.x, 2.6, b.position.z).project(cam);
        var x = (v.x + 1) / 2 * f.w, y = (1 - v.y) / 2 * f.h, s = 15 * f.dpr;
        label(g, 'אתה', x, y - s * 1.2, s * 1.3, '#fff', 900);
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - s * 0.45, y - s * 0.25); g.lineTo(x + s * 0.45, y - s * 0.25); g.lineTo(x, y + s * 0.3); g.closePath(); g.fill();
        if (st.r === 1) {
          var t = isTouch() ? 'מחליקים עם האצבע כדי לפנות · כפתור הבוסט בפינה' : 'חצים או WASD כדי לפנות · רווח = בוסט';
          g.font = '700 ' + (15 * f.dpr) + 'px Heebo, sans-serif'; var tw = g.measureText(t).width + 30 * f.dpr;
          rrect(g, f.w / 2 - tw / 2, f.h * 0.45 - 20 * f.dpr, tw, 40 * f.dpr, 20 * f.dpr); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill();
          label(g, t, f.w / 2, f.h * 0.45, 15 * f.dpr, '#fff', 700);
        }
      }
    }
    loadThree().then(function (m) {
      if (gone) return;
      try { build(m); } catch (e) { if (L) L.destroy(scene); T = null; L = null; scene = null; if (window.console) console.warn('cycles 3d off', e); }
    }).catch(function () {});

    /* ── הציור השטוח (גיבוי כשאין תלת-ממד) ── */
    function draw2D() {
      var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, now = ctx.now();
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
      heads().forEach(function (H, k) {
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
      if (now < st.w && ctx.role !== 'spec' && st.r === 1) label(g, isTouch() ? 'מחליקים עם האצבע כדי לפנות · כפתור הבוסט בפינה' : 'חצים או WASD כדי לפנות · רווח = בוסט', G.f.w / 2, G.y0 + CY.H * S * 0.5, S * 1.6, 'rgba(255,255,255,0.75)');
      boostHud(g, G.f);
    }

    return {
      state: function (s) {
        for (var k = 0; k < 2; k++) if (s.x[k] && !(st && st.x[k] && st.r === s.r)) { deadAt[k] = performance.now(); ctx.sfx('boom', { v: ctx.role === 'spec' || (k === 1) === flip ? 1 : 0.75 }); }
        if (st && s.sc[0] + s.sc[1] > st.sc[0] + st.sc[1] && Math.max(s.sc[0], s.sc[1]) < 3) ctx.sfx('point', { me: ctx.role === 'spec' || s.sc[flip ? 1 : 0] > st.sc[flip ? 1 : 0], at: 0.45 });
        st = s; at = ctx.now(); ctx.score(s.sc[0], s.sc[1]);
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        if (st.n) return st.x[0] && st.x[1] ? 'שניהם התרסקו' : ctx.names[st.x[0] ? 'host' : 'guest'] + ' התרסק';
        if (ctx.now() < st.w) return 'סיבוב ' + st.r + ' · ראשון ל-3';
        return 'סיבוב ' + st.r;
      },
      frame: function (dt) {
        if (st) sound();
        if (L) { render3D(Math.min(0.05, dt || 0.016)); hud(); } else draw2D();
      },
      destroy: function () {
        gone = true;
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); window.removeEventListener('blur', blur); window.removeEventListener('pointercancel', pu);
        cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu);
        if (L) { fx.forEach(function (f) { f.parts.forEach(function (m) { scene.remove(m); }); }); L.destroy(scene); L = null; }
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
    var my = guest ? 'g' : 'h', air = null, lastSc = null;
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
    C.state = function (s) {
      var t = performance.now() / 1000, p = C.st; C.st = s; if (!s.b) return;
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
        if (t - sentP > 0.03) { var key = w[0].toFixed(3) + w[1].toFixed(3); if (key !== sentKey || t - sentP > 0.12) { ctx.send({ t: 'p', v: 2, x: +(guest ? HK.W - w[0] : w[0]).toFixed(3), y: +(guest ? HK.H - w[1] : w[1]).toFixed(3) }); sentKey = key; sentP = t; } }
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
        var v = cur || tl[tl.length - 1]; own = { x: C.puck.x, y: guest ? Math.min(MID + 0.03, C.puck.y) : Math.max(MID - 0.03, C.puck.y), vx: v.vx, vy: v.vy }; slow = 0; inGoal = false; off = [0, 0]; rate = 1;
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
        if (z === me) return; var O = M[id], g = s[id], bi = baseAt(ud), A = tl[bi], B = tl[bi + 1], a = Math.min(1, dt * 32), ox = O.x, oy = O.y;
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
      var P = own || cur, q2 = { x: P.x + (own ? 0 : off[0]), y: P.y + (own ? 0 : off[1]), vx: 0, vy: 0 };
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
  var BK = { W: 7, H: 9, PR: 0.28, REACH: 1.05 };
  // הצלילים של המשחק: אזהרה, אריחים שנשברים, דחיפה, נפילה ונקודה
  function bkSounds(ctx, s, st) {
    if (!st) return; var w = 0, f = 0, spec = ctx.role === 'spec', my = ctx.role === 'guest' ? 1 : 0;
    if (s.r === st.r) for (var i = 0; i < s.t.length; i++) { if (s.t[i] === '#' && st.t[i] !== '#') f++; else if (s.t[i] !== '0' && st.t[i] === '0') w++; }
    if (w) ctx.sfx('warn', { v: 0.7 }); if (f) ctx.sfx('crumble', { v: Math.min(1, 0.55 + f * 0.12) });
    ['h', 'g'].forEach(function (k, j) {
      var o = k === 'h' ? 'g' : 'h', mine = spec || j === my;
      if (s[k][5] !== st[k][5]) ctx.sfx(s[o][2] !== st[o][2] ? 'punch' : 'whiff', { v: mine ? 1 : 0.75 });
      if (s[k][4] && !st[k][4]) ctx.sfx('fall', { v: mine ? 1 : 0.7 });
    });
    if (s.sc[0] + s.sc[1] > st.sc[0] + st.sc[1] && Math.max(s.sc[0], s.sc[1]) < 2) ctx.sfx('point', { me: spec || s.sc[my] > st.sc[my], at: 0.55 });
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
    var myK = role === 'guest' ? 'g' : 'h', opK = role === 'guest' ? 'h' : 'g', keys = {}, ver = -1, fix = -1, sentAt = 0, bufs = { h: [], g: [] }, lastSid = 0, stepD = 0, snd = null, fellSnd = false, wasWait = false;
    var me = { x: N / 2, y: N / 2, z: 0, a: 0, p: 0, vz: 0, g: true, vx: 0, vy: 0 };
    var C = { M: M, N: N, SN: SN, st: null, me: me, myK: myK, opK: opK, scoped: false, scopeAt: 0, kick: 0, moving: 0, speed: 0, bob: 0, flashAt: -1e9, hitAt: -1e9, landK: 0, fallAt: -1e9, bloom: 0.16 };
    var opp = { x: 0, y: 0, z: 0, d: 0, air: false, seen: false }, GROUND = { sun: 'sand', sky: 'stone', lava: 'stone', maze: 'metal' }[M.key] || 'stone';
    function now() { return ctx.now(); }
    function scope(on) { if (C.scoped === on) return; C.scoped = on; if (on) C.scopeAt = performance.now(); ctx.sfx('scope', { out: !on }); }
    var look = spec ? null : H.mouseLook(cv, {
      move: function (dx, dy) { var k = look.sens() * (C.scoped ? 0.0006 : 0.0023); me.a += dx * k; me.p = clamp(me.p - dy * k, -1.4, 1.4); },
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
      var b = bloomNow(), r = b * Math.sqrt(Math.random()), q = Math.random() * TAU, p = clamp((C.autoPitch ? C.autoPitch() : me.p) + Math.sin(q) * r, -1.45, 1.45), a = me.a + Math.cos(q) * r / Math.max(0.3, Math.cos(me.p));
      send(true); ctx.send({ t: 'shot', a: Math.round(a * 1e4) / 1e4, p: Math.round(p * 1e4) / 1e4 });
      C.flashAt = performance.now(); C.kick = 1; ctx.sfx('shot');
    }
    function send(force) { if (ctx.phase() !== 'play' || (!force && performance.now() - sentAt < 45)) return; sentAt = performance.now(); ctx.send({ t: 'pos', v: ver, f: fix, x: +me.x.toFixed(3), y: +me.y.toFixed(3), z: +me.z.toFixed(3), a: +me.a.toFixed(4), p: +me.p.toFixed(4) }); }
    C.posAt = function (k, t) {                                 // שחקן אחר באיחור קטן, כדי שהתנועה תהיה חלקה
      var b = bufs[k]; if (!b.length) return null; var tt = t - 110, d = function (a, c) { return Math.atan2(Math.sin(a - c), Math.cos(a - c)); };
      for (var i = b.length - 1; i > 0; i--) if (b[i - 1].t <= tt) { var p = b[i - 1], q = b[i], u = clamp((tt - p.t) / Math.max(1, q.t - p.t), 0, 1); return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u, a: p.a + d(q.a, p.a) * u, p: p.p + (q.p - p.p) * u }; }
      return b[0];
    };
    C.sees = function (o) {                                     // יש קו ראייה נקי מהעין שלי לאמצע הגוף שלו?
      var d = Math.hypot(o.x - me.x, o.y - me.y), z0 = me.z + SN.EYE; return [0.9, 0.45].some(function (h) { return S.snTrace(M, me.x, me.y, z0, Math.atan2(o.y - me.y, o.x - me.x), Math.atan2(o.z + h - z0, d), d).side === -1; });
    };
    function from(x, y, far) {                                  // איך נשמע משהו שקרה שם: עוצמה, צד ועמעום
      var dx = x - me.x, dy = y - me.y, d = Math.hypot(dx, dy); return { v: 1 / (1 + Math.pow(d / far, 1.7)), pan: d < 0.4 ? 0 : (-dx * Math.sin(me.a) + dy * Math.cos(me.a)) / d * 0.9, d: d };
    }
    C.frame = function (dt) {
      var s = C.st; C.kick = Math.max(0, C.kick - dt * 6); C.landK = Math.max(0, C.landK - dt * 5);
      if (spec || !s) return;
      var t = now(), play = ctx.phase() === 'play' && t >= s.w && alive(myK) && !held();
      if (keys.arrowleft) me.a -= 2.2 * dt; if (keys.arrowright) me.a += 2.2 * dt;
      if (wasWait && t >= s.w && ctx.phase() === 'play') { wasWait = false; ctx.sfx('tap'); }
      var f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), r = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), l = Math.hypot(f, r) || 1, sp = C.scoped ? SN.AIM : keys.shift ? SN.WALK : SN.RUN;
      if (!play) { f = r = 0; }
      var tx = (Math.cos(me.a) * f - Math.sin(me.a) * r) / l * sp, ty = (Math.sin(me.a) * f + Math.cos(me.a) * r) / l * sp, k = Math.min(1, dt * (me.g ? 15 : 3.5)); me.vx += (tx - me.vx) * k; me.vy += (ty - me.vy) * k;
      if (play) for (var n = Math.max(1, Math.ceil(dt / 0.012)), i = 0; i < n; i++) {
        var ox = me.x, oy = me.y, e = S.snStep(M, me, me.vx, me.vy, keys.space && i === 0, dt / n);
        if (me.x === ox) me.vx *= 0.6; if (me.y === oy) me.vy *= 0.6;
        if (e === 'jump') ctx.sfx('jump', { v: 0.6 }); if (e === 'land') { ctx.sfx('land', { v: 0.6 }); C.landK = 1; }
      }
      C.speed = play ? Math.hypot(me.vx, me.vy) : 0; var loud = C.speed > 2.2 && me.g;
      if (me.g) { C.bob += C.speed * dt * 3.4; stepD += C.speed * dt; }
      if (stepD > 1.12) { stepD = 0; if (loud) ctx.sfx('step', { v: 0.3, s: M.at(Math.floor(me.x), Math.floor(me.y)) === '=' ? 'metal' : GROUND, gap: 120 }); }
      C.moving += (clamp(me.g ? C.speed / SN.RUN : 0, 0, 1) - C.moving) * Math.min(1, dt * 9); C.bloom += (bloomNow() - C.bloom) * Math.min(1, dt * 14);
      if (me.z < -0.9 && !fellSnd) { fellSnd = true; C.fallAt = performance.now(); scope(false); ctx.sfx('fall'); if (M.key === 'sun') ctx.sfx('splash', { at: 0.12 }); }
      send(false); others(dt); ambient();
    };
    function others(dt) {                                       // הצעדים, הקפיצות והנחיתות של היריב: לפי מרחק, צד, ואם יש קיר בינינו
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
      if (s.v !== ver) { moved = true; ver = s.v; bufs.h = []; bufs.g = []; opp.on = false; me.p = 0; wasWait = true; C.newRound = true; }
      else if (P[4] !== fix) moved = true;
      if (moved && !spec) { me.x = P[0]; me.y = P[1]; me.z = P[6]; if (s.v !== (prev && prev.v) || (prev && P[8] !== prev[myK][8])) { me.a = P[2]; me.p = 0; } me.vz = me.vx = me.vy = 0; me.g = true; fellSnd = false; }
      fix = P[4]; if (moved && fx.spawn) fx.spawn();
      ['h', 'g'].forEach(function (k) { var O = s[k], b = bufs[k]; if (b.length && Math.hypot(b[b.length - 1].x - O[0], b[b.length - 1].y - O[1]) > 2.5) b.length = 0; b.push({ t: t, x: O[0], y: O[1], z: O[6], a: O[2], p: O[7] }); if (b.length > 20) b.shift(); });
      C.st = s; if (!spec && !alive(myK)) scope(false);
      (s.s || []).forEach(function (q) {
        if (q.i <= lastSid) return; lastSid = q.i; if (!prev) return; var mine = !spec && (q.w === 0) === (role !== 'guest'), far = from(q.x, q.y, 16), end = Math.max(s.sc[0], s.sc[1]) >= 3; if (fx.shot) fx.shot(q, mine);
        if (spec) { ctx.sfx('shot', { bolt: false }); return; }
        if (!mine) {
          ctx.sfx('shot', { v: 0.3 + far.v * 0.7, pan: far.pan, lp: clamp(16000 / (1 + far.d / 6), 1800, 16000), bolt: false, gap: 0 });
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
    var keys = {}, sentAt = 0, lastEv = 0, laps = 0, lapAt = -1e9, startAt = 0, over = false, N = ctx.phase;
    var C = { K: K, RC: RC, car: car, st: null, gloveAt: [0, 0], blockAt: [0, 0], myK: myK, opK: opK, myI: myI, boosting: false, sup: false, spWas: false };
    var snd = null, opp = { x: 0, y: 0, v: 0, n: 0 };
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
      var t = performance.now(), play = N() === 'play' && C.st;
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
          ctx.send({ t: 'pos', x: +car.x.toFixed(2), y: +car.y.toFixed(2), a: +car.a.toFixed(3), b: C.sup ? 2 : C.boosting ? 1 : 0, air: car.air > 0 ? 1 : 0, rs: car.back ? 1 : 0, dr: car.dr, tb: car.tb > 0 ? 1 : 0 });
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
      snd.op.set({ v: 0.07 / (1 + Math.pow(d / 9, 1.7)), r: Math.min(1.4, opp.v / RC.MAXV * 0.92) * 1.06, load: opp.v > 3 ? 0.8 : 0.1, pan: side * 0.85, lp: clamp(16000 / (1 + d / 8), 900, 16000) });
      var slide = ground ? clamp((Math.abs(car.lat) - 2.2) / 5, 0, 1) : 0, rough = ground && car.surf !== 'road' ? clamp(sp / 8, 0, 1) : 0;
      if (car.spin > 0) slide = Math.max(slide, 0.8);
      snd.tire.set({ v: (car.dr && ground ? Math.max(0.35, slide) : slide) * (car.surf === 'road' ? 0.08 : 0.03), p: clamp(sp / 15, 0, 1) });
      snd.wind.set({ v: clamp((sp - 7) / 16, 0, 1) * 0.13 + rough * 0.2, f: rough ? 260 + sp * 16 : 380 + sp * 45 });
      snd.jet.set({ v: C.sup ? 0.16 : C.boosting ? 0.1 : car.tb > 0 ? 0.07 : 0 });
    }
    C.onState = function (s, at) {                              // at(i) = איפה המכונית של שחקן i, בשביל טבעת המגן
      var t = performance.now(), prev = C.st;
      (s.ev || []).forEach(function (e) {
        if (e.i <= lastEv) return; lastEv = e.i; var mine = e.r === myI, v = spec || mine ? 1 : 0.6;
        if (e.k === 'glove') { C.gloveAt[e.r] = t; ctx.sfx(e.h ? 'punch' : 'whiff', { v: v }); }
        if (e.k === 'block') { C.blockAt[e.r] = t; ctx.sfx('block', { v: v }); if (at) at(e.r); }
        if (e.k === 'shield') ctx.sfx('shield', { v: v });
        if (e.k === 'spin') { ctx.sfx('spin', { v: v }); if (mine && !spec) { car.spin = 1; car.vx += e.kx || 0; car.vy += e.ky || 0; car.dr = 0; car.ch = 0; } }
      });
      if (prev && s[myK][3] > prev[myK][3] + 0.05) ctx.sfx('orb');
      C.st = s;
      var lp = Math.max(0, Math.floor(s[myK][7]));
      if (!spec && lp > laps) { laps = lp; if (lp < RC.LAPS) { lapAt = t; ctx.sfx('lap'); } }
      // השרת במקום אחר לגמרי (רשת שנתקעה): הוא קובע
      if (!spec && N() === 'play' && !car.rs) { var d = Math.hypot(s[myK][0] - car.x, s[myK][1] - car.y); C.off = d > 14 ? (C.off || 0) + 1 : 0; if (C.off > 45) { car.x = s[myK][0]; car.y = s[myK][1]; car.i = -1; C.off = 0; } }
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
      var empty = C.emptyAt && t - C.emptyAt < 1600;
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
      state: function (s) {
        C.onState(s);
        var O = s[opK];
        if (!oppView) oppView = { x: O[0], y: O[1], a: O[2] };
        oppView.tx = O[0]; oppView.ty = O[1]; oppView.ta = O[2];
        st = s; ctx.score(C.pct('h'), C.pct('g'));
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        return T.name + ' · ' + RC.LAPS + ' סיבובים';
      },
      frame: function (dt) {
        var f = fitCanvas(cv), g = cv.getContext('2d');
        C.step(dt, oppView || { x: 1e6, y: 1e6 });
        if (oppView && oppView.tx !== undefined) {
          var a = Math.min(1, dt * 12); oppView.x += (oppView.tx - oppView.x) * a; oppView.y += (oppView.ty - oppView.y) * a;
          oppView.a += Math.atan2(Math.sin(oppView.ta - oppView.a), Math.cos(oppView.ta - oppView.a)) * a;
        }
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

  /* ═════════════ שולחן תלת-ממד: הוקי ופונג ═════════════
     אותם חוקים ואותו שרת. הציור עבר לתלת-ממד, והעכבר/האצבע נמדדים על השולחן עצמו.
     אם אין WebGL או שהספרייה לא נטענה, חוזרים לגרסה השטוחה. */
  function hasGL() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function with3D(old, make) {
    return function (ctx) {
      if (!old) return make(ctx, function () {});
      if (!hasGL()) return old(ctx);
      var last = null, cur = null, dead = false, swapped = false;
      function fallback() {
        if (dead || swapped) return; swapped = true;
        try { if (cur) cur.destroy(); } catch (e) {}
        cur = old(ctx); if (last) cur.state(last);
      }
      cur = make(ctx, fallback);
      return {
        state: function (s) { last = s; cur.state(s); },
        status: function () { return cur.status ? cur.status() : ''; },
        frame: function (dt) { cur.frame(dt); },
        destroy: function () { dead = true; if (cur.destroy) cur.destroy(); },
      };
    };
  }
  var PG3 = { W: 1, H: 1.6, PW: 0.24, PT: 0.03, PY: 0.07, R: 0.022 };
  // שולחן משותף. מידות בשרת: רוחב o.W, אורך o.H. בעולם: פי 10. GalGM בצד z חיובי (למטה אצלו)
  // o.ice: שולחן הוקי בהיר עם פינות מעוגלות ושערים. בלי: שולחן ניאון כהה
  function tableKit(T, ctx, o) {
    var L = glLayer(T, ctx.canvas), K = 10, W = o.W * K, Hh = o.H * K, flip = ctx.role === 'guest', c = colors(), CR = (o.corner || 0) * K, ice = !!o.ice;
    var scene = new T.Scene(); scene.background = new T.Color('#07070f'); scene.fog = new T.Fog('#07070f', 50, 120);
    scene.environment = envMap(T, L.R); scene.environmentIntensity = ice ? 0.75 : 0.6;
    var cam = new T.PerspectiveCamera(36, 1, 0.1, 300);
    scene.add(new T.HemisphereLight(ice ? '#ffffff' : '#a3a8ff', ice ? '#5a6a99' : '#0a0a14', ice ? 1.5 : 0.8));
    var sun = new T.DirectionalLight('#ffffff', ice ? 1.7 : 1.25); sun.position.set(-4, 26, 5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); var sc = sun.shadow.camera; sc.left = -12; sc.right = 12; sc.top = 14; sc.bottom = -14; sc.far = 70; sc.updateProjectionMatrix();
    sun.shadow.bias = -0.0005; scene.add(sun);
    function round(w, h, r) { var s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); if (r) s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); if (r) s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); if (r) s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); if (r) s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; }
    // משטח עם קווים
    var tc = document.createElement('canvas'); tc.width = 1024; tc.height = Math.round(1024 * o.H / o.W); var g = tc.getContext('2d');
    o.lines(g, tc.width, tc.height, c);
    var tex = new T.CanvasTexture(tc); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    var topG = new T.PlaneGeometry(W, Hh);
    if (CR) { topG = new T.ShapeGeometry(round(W, Hh, CR), 24); var tp = topG.attributes.position, uv = []; for (var i = 0; i < tp.count; i++) uv.push(tp.getX(i) / W + 0.5, tp.getY(i) / Hh + 0.5); topG.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); }
    var top = new T.Mesh(topG, ice ? new T.MeshPhysicalMaterial({ map: tex, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.5 }) : new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.16, metalness: 0.35, envMapIntensity: 0.25 }));
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true; scene.add(top);
    var TH = 0.95;                                            // עובי המסגרת
    var body = new T.Mesh(new T.ExtrudeGeometry(round(W + TH * 2, Hh + TH * 2, CR ? CR + TH : 0.8), { depth: 1.7, bevelEnabled: false, curveSegments: 20 }), new T.MeshStandardMaterial({ color: ice ? '#1b2440' : '#0e0e17', roughness: 0.55, metalness: 0.3 }));
    body.rotation.x = -Math.PI / 2; body.position.y = -1.72; body.receiveShadow = true; scene.add(body);
    // הילה צבעונית על הרצפה מתחת לשולחן, לכל צד הצבע שלו
    var fl = document.createElement('canvas'); fl.width = fl.height = 256; var fg = fl.getContext('2d'); fg.fillStyle = '#07070f'; fg.fillRect(0, 0, 256, 256); fg.strokeStyle = 'rgba(140,130,255,0.35)'; fg.lineWidth = 3; fg.strokeRect(0, 0, 256, 256);
    var ft = new T.CanvasTexture(fl); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(60, 60); ft.anisotropy = 8; ft.colorSpace = T.SRGBColorSpace;
    var floor = new T.Mesh(new T.PlaneGeometry(300, 300), new T.MeshBasicMaterial({ map: ft, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -6; scene.add(floor);
    [[1, c.host], [-1, c.guest]].forEach(function (q) {
      var h = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: radTex(T), color: new T.Color(q[1]), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      h.rotation.x = -Math.PI / 2; h.position.set(0, -5.9, q[0] * Hh * 0.42); h.scale.set(46, 34, 1); scene.add(h);
    });
    // מסגרת: כל רבע בנפרד, עם פס אור בצבע של מי שיושב בצד הזה
    var rm = new T.MeshPhysicalMaterial({ color: ice ? '#f4f7ff' : '#1c1c2a', roughness: ice ? 0.35 : 0.5, metalness: ice ? 0.05 : 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    var gw = o.goal ? o.goal * K : 0, RH = 0.62, leds = [];
    [1, -1].forEach(function (sz) {
      var col = new T.Color(sz > 0 ? c.host : c.guest), lm = new T.MeshBasicMaterial({ color: col.clone().lerp(new T.Color('#ffffff'), 0.18), toneMapped: false }); leds.push(lm);
      [1, -1].forEach(function (sx) {
        var inn = [[W / 2, 0]], out = [], n, a; inn.push([W / 2, Hh / 2 - Math.max(CR, 0.01)]);
        if (CR) for (n = 1; n <= 14; n++) { a = n / 14 * Math.PI / 2; inn.push([W / 2 - CR + Math.cos(a) * CR, Hh / 2 - CR + Math.sin(a) * CR]); }
        if (gw) { inn.push([gw / 2, Hh / 2]); out.push([gw / 2, Hh / 2 + TH]); } else out.push([W / 2, Hh / 2 + TH]);
        var OR = CR ? CR + TH : 0.8; for (n = 0; n <= 10; n++) { a = Math.PI / 2 - n / 10 * Math.PI / 2; out.push([W / 2 + TH - OR + Math.cos(a) * OR, Hh / 2 + TH - OR + Math.sin(a) * OR]); }
        out.push([W / 2 + TH, 0]);
        var sh = new T.Shape(); inn.concat(out).forEach(function (p, i) { if (i) sh.lineTo(p[0] * sx, -p[1] * sz); else sh.moveTo(p[0] * sx, -p[1] * sz); });
        var m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: RH, bevelEnabled: false }), rm); m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true; scene.add(m);
        var led = function (pts, r, y, off) { var cu = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3((p[0] + off) * sx, y, p[1] * sz); }), false, 'centripetal'), t = new T.Mesh(new T.TubeGeometry(cu, 90, r, 8, false), lm); scene.add(t); };
        var dense = []; for (n = 0; n + 1 < inn.length; n++) { var p = inn[n], q = inn[n + 1], k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.8)); for (a = 0; a < k; a++) dense.push([p[0] + (q[0] - p[0]) * a / k, p[1] + (q[1] - p[1]) * a / k]); } dense.push(inn[inn.length - 1]);
        led(dense, 0.055, RH + 0.02, 0.12);
      });
    });
    // השער / הקו של כל שחקן זוהר בצבע שלו
    var gt = gradTex(T), goals = [];
    [[1, c.host], [-1, c.guest]].forEach(function (q) {
      var C = new T.Color(q[1]), gwid = gw || W, z = q[0] * Hh / 2;
      var gl = new T.Mesh(new T.PlaneGeometry(gwid, ice ? 1.1 : 1.8), new T.MeshBasicMaterial({ map: gt, color: C, transparent: true, opacity: 0.9, blending: ice ? T.NormalBlending : T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      gl.rotation.x = -Math.PI / 2; gl.position.set(0, 0.02, z); scene.add(gl);
      if (gw) {                                               // כיס כהה, ומעליו קורה בצבע השחקן
        var pk = new T.Mesh(new T.PlaneGeometry(gwid, TH + 0.02), new T.MeshBasicMaterial({ color: '#05050b' })); pk.rotation.x = -Math.PI / 2; pk.position.set(0, 0.012, z + q[0] * TH / 2); scene.add(pk);
        var hood = new T.Mesh(new T.BoxGeometry(gwid + 0.5, 0.2, 0.5), new T.MeshStandardMaterial({ color: C, roughness: 0.3, emissive: C, emissiveIntensity: 0.35 })); hood.position.set(0, RH + 0.1, z + q[0] * 0.7); hood.castShadow = true; scene.add(hood);
        [-1, 1].forEach(function (s) { var po = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, RH + 0.06, 18), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); po.position.set(s * gwid / 2, (RH + 0.06) / 2, z + q[0] * 0.1); scene.add(po); });
      } else { var bar = new T.Mesh(new T.BoxGeometry(gwid, 0.1, 0.16), new T.MeshBasicMaterial({ color: C, toneMapped: false })); bar.position.set(0, 0.06, z + q[0] * 0.07); scene.add(bar); }
      var pl = new T.PointLight(C, 0, 14, 1.4); pl.position.set(0, 1.8, z - q[0]); scene.add(pl);
      goals.push({ glow: gl, light: pl });
    });
    /* ── אפקטים: ניצוצות וטבעות ── */
    var bits = [], bi = 0, box = new T.BoxGeometry(1, 1, 1), rings = [], shake = 0;
    for (var b = 0; b < 150; b++) { var bm = new T.Mesh(box, new T.MeshBasicMaterial({ transparent: true, toneMapped: false })); bm.visible = false; bm.userData = {}; scene.add(bm); bits.push(bm); }
    function burst(x, y, z, col, n, v, size) {
      for (var i = 0; i < n; i++) {
        var m = bits[bi], u = m.userData, a = Math.random() * TAU, s = v * (0.4 + Math.random() * 0.6); bi = (bi + 1) % bits.length;
        m.material.color.set(Array.isArray(col) ? col[i % col.length] : col); m.position.set(x, y, z); m.visible = true; u.t = 0; u.l = 0.35 + Math.random() * 0.5; u.s = size * (0.5 + Math.random()); u.v = [Math.cos(a) * s, v * (0.3 + Math.random() * 0.8), Math.sin(a) * s]; u.r = Math.random() * 12;
      }
    }
    function ring(x, z, col, size, life) {
      var m = new T.Mesh(new T.RingGeometry(0.5, 0.66, 44), new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, blending: ice ? T.NormalBlending : T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z); scene.add(m); rings.push({ m: m, t: performance.now(), s: size || 3, l: life || 450 });
    }
    function step(dt) {
      var now = performance.now();
      bits.forEach(function (m) {
        if (!m.visible) return; var u = m.userData; u.t += dt; var k = u.t / u.l; if (k >= 1) { m.visible = false; return; }
        u.v[1] -= 17 * dt; m.position.x += u.v[0] * dt; m.position.y = Math.max(0.06, m.position.y + u.v[1] * dt); m.position.z += u.v[2] * dt; m.rotation.set(u.r * u.t, u.r * u.t * 1.3, 0); m.scale.setScalar(u.s * (1 - k * 0.6)); m.material.opacity = 1 - k * k;
      });
      for (var i = rings.length - 1; i >= 0; i--) { var r = rings[i], q = (now - r.t) / r.l; if (q >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); continue; } r.m.scale.setScalar(1 + q * r.s); r.m.material.opacity = 1 - q; }
      ft.offset.y = (now / 9000) % 1; shake *= Math.exp(-9 * dt);
    }
    var ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), -(o.pickY || 0)), hit = new T.Vector3(), ndc = new T.Vector2(), home = new T.Vector3();
    return {
      L: L, scene: scene, cam: cam, K: K, goals: goals, leds: leds, burst: burst, ring: ring, step: step, bump: function (k) { shake = Math.max(shake, k); },
      wx: function (x) { return (x - o.W / 2) * K; }, wz: function (y) { return (y - o.H / 2) * K; },
      fit: function () {
        if (L.size()) { cam.aspect = L.w() / L.h(); cam.updateProjectionMatrix(); fitBoard(T, cam, 0, 0, W + 2.2, Hh + 2.2, flip ? -1 : 1, o.tilt || 1.08, 0.98); home.copy(cam.position); }
        else cam.position.copy(home);
      },
      pick: function (e) {
        var r = L.el.getBoundingClientRect(); if (!r.width) return null;
        ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); cam.updateMatrixWorld();
        ray.setFromCamera(ndc, cam); if (!ray.ray.intersectPlane(plane, hit)) return null;
        return [hit.x / K + o.W / 2, hit.z / K + o.H / 2];
      },
      render: function () { if (shake > 0.004) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.z += (Math.random() - 0.5) * shake; } L.R.render(scene, cam); cam.position.copy(home); },      // הרעידה רק בציור: העכבר תמיד נמדד מהמצלמה היציבה
      destroy: function () { rings.forEach(function (r) { scene.remove(r.m); }); L.destroy(scene); },
    };
  }
  function puckGlow(T, col, s) {
    var m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: radTex(T), color: new T.Color(col), transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.scale.set(s, s, 1); return m;
  }
  // שובל רציף: סרט שנמשך אחרי הכדור ונעלם לאט. normal = בלי תוספת אור (לשולחן בהיר)
  function ribbonTrail(T, scene, n, y, normal) {
    var pos = new Float32Array(n * 6), col = new Float32Array(n * 8), ix = [], i, pts = [], g = new T.BufferGeometry(), C = new T.Color();
    for (i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(ix);
    var m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, blending: normal ? T.NormalBlending : T.AdditiveBlending })); m.frustumCulled = false; scene.add(m);
    return {
      clear: function () { pts = []; },
      step: function (x, z, w, color, op, life) {
        var now = performance.now(); pts.unshift([x, z, now]); while (pts.length > n || (pts.length > 2 && now - pts[pts.length - 1][2] > life)) pts.pop(); C.set(color);
        for (var i = 0; i < n; i++) {
          var p = pts[Math.min(i, pts.length - 1)], a = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)], b = pts[Math.min(i + 1, pts.length - 1)], dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || 1, k = i < pts.length ? Math.max(0, 1 - (now - p[2]) / life) : 0, hw = w * (0.25 + 0.75 * k);
          pos.set([p[0] - dz / l * hw, y, p[1] + dx / l * hw, p[0] + dz / l * hw, y, p[1] - dx / l * hw], i * 6); col.set([C.r, C.g, C.b, op * k * k, C.r, C.g, C.b, op * k * k], i * 8);
        }
        g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
      },
    };
  }

  // ── הוקי ──
  function hockeyLines(g, w, h, c, flip) {
    var s = w / HK.W, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e3edfb'); gr.addColorStop(0.5, '#f8fbff'); gr.addColorStop(1, '#e3edfb'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    [[0, c.guest], [h, c.host]].forEach(function (q) {        // חצי עיגול צבוע ליד כל שער
      var rg = g.createRadialGradient(w / 2, q[0], 0, w / 2, q[0], 0.72 * s); rg.addColorStop(0, q[1]); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 0.28; g.fillStyle = rg; g.fillRect(0, 0, w, h); g.globalAlpha = 0.3;
      g.fillStyle = q[1]; g.beginPath(); g.arc(w / 2, q[0], 0.26 * s, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = q[1]; g.lineWidth = 9; g.stroke();
    });
    g.fillStyle = 'rgba(70,100,160,0.2)';
    for (var y = 0.055; y < HK.H; y += 0.055) for (var x = 0.055; x < HK.W; x += 0.055) { g.beginPath(); g.arc(x * s, y * s, 2.6, 0, TAU); g.fill(); }
    g.strokeStyle = '#2f7de0'; g.lineWidth = 8; [0.31, 0.69].forEach(function (k) { g.globalAlpha = 0.55; g.beginPath(); g.moveTo(0, h * k); g.lineTo(w, h * k); g.stroke(); g.globalAlpha = 1; });
    g.strokeStyle = '#ff3f5e'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.fillStyle = '#f8fbff'; g.beginPath(); g.arc(w / 2, h / 2, 0.16 * s, 0, TAU); g.fill(); g.lineWidth = 9; g.stroke();
    g.fillStyle = '#ff3f5e'; g.font = '900 ' + Math.round(0.085 * s) + 'px Unbounded, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(w / 2, h / 2); if (flip) g.rotate(Math.PI); g.fillText('1V1', 0, 4); g.restore();      // השחקן הוורוד רואה את השולחן הפוך: הכיתוב מסתובב אליו
  }
  function Hockey3D(ctx, fail) {
    var cv = ctx.canvas, T = null, kit = null, mal = [], puck = null, trail = null, gone = false, goalAt = -1e9, scorer = 0, c = colors(), spec = ctx.role === 'spec';
    var C = hockeyCore(ctx, {
      hit: function (x, y, k, w) { if (!kit) return; kit.ring(kit.wx(x), kit.wz(y), w ? c.guest : c.host, 1.5 + k * 3.5); if (k > 0.25) kit.burst(kit.wx(x), 0.3, kit.wz(y), [w ? c.guest : c.host, '#ffffff', '#ff8a1f'], Math.round(5 + k * 14), 3 + k * 7, 0.13); kit.bump(k * 0.22); },
      rail: function (x, y, k) { if (kit && k > 0.2) kit.burst(kit.wx(x), 0.3, kit.wz(y), ['#ffb13d', '#ffffff'], Math.round(3 + k * 9), 2 + k * 5, 0.1); },
      goal: function (w) { goalAt = performance.now(); scorer = w; if (!kit) return; var z = kit.wz(w ? HK.H : 0); for (var i = 0; i < 3; i++) kit.burst((i - 1) * 1.3, 0.7, z, [w ? c.guest : c.host, '#ffffff', '#ffd23f'], 26, 9, 0.2); kit.ring(0, z, w ? c.guest : c.host, 12, 800); kit.bump(0.5); },
    });
    cv.style.touchAction = 'none';
    function onMove(e) { if (!kit) return; var p = kit.pick(e); if (!p) return; C.want = p; e.preventDefault(); }
    if (!spec) { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
    function mallet(col) {
      var g = new T.Group(), K = new T.Color(col), r = HK.M * 10;
      var shell = new T.MeshPhysicalMaterial({ color: K, roughness: 0.22, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, emissive: K, emissiveIntensity: 0.16 }), dark = new T.MeshStandardMaterial({ color: '#14141f', roughness: 0.5 });
      var prof = [[0, 0], [r, 0], [r, 0.2], [r * 0.95, 0.3], [r * 0.82, 0.32], [r * 0.74, 0.2], [r * 0.46, 0.2], [r * 0.4, 0.34], [r * 0.4, 0.62], [r * 0.46, 0.74], [r * 0.44, 0.88], [r * 0.3, 0.98], [0, 1.02]].map(function (p) { return new T.Vector2(p[0], p[1]); });
      var body = new T.Mesh(new T.LatheGeometry(prof, 56), shell); body.castShadow = true; g.add(body);
      var foot = new T.Mesh(new T.CylinderGeometry(r * 1.0, r * 1.0, 0.07, 48), dark); foot.position.y = 0.04; g.add(foot);
      var lip = new T.Mesh(new T.TorusGeometry(r * 0.6, 0.035, 10, 48), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); lip.rotation.x = Math.PI / 2; lip.position.y = 0.23; g.add(lip);
      return g;
    }
    loadThree().then(function (m) {
      if (gone) return;
      try {
        T = m; kit = tableKit(T, ctx, { W: HK.W, H: HK.H, goal: HK.GOAL, corner: HK.CR, ice: true, lines: function (g, w, h, cc) { hockeyLines(g, w, h, cc, ctx.role === 'guest'); }, pickY: 0.3 });
        mal = [mallet(c.host), mallet(c.guest)]; mal.forEach(function (x) { kit.scene.add(x); });
        puck = new T.Group(); var R = HK.R * 10;
        var pm = new T.Mesh(new T.CylinderGeometry(R, R, 0.16, 44), new T.MeshPhysicalMaterial({ color: '#15151f', roughness: 0.3, clearcoat: 1 })); pm.position.y = 0.09; pm.castShadow = true; puck.add(pm);
        var o1 = new T.MeshBasicMaterial({ color: '#ff7a1a', toneMapped: false });
        var pr = new T.Mesh(new T.TorusGeometry(R * 0.97, 0.045, 10, 44), o1); pr.rotation.x = Math.PI / 2; pr.position.y = 0.16; puck.add(pr);
        var pd = new T.Mesh(new T.RingGeometry(R * 0.36, R * 0.52, 36), o1); pd.rotation.x = -Math.PI / 2; pd.position.y = 0.175; puck.add(pd);
        kit.scene.add(puck); trail = ribbonTrail(T, kit.scene, 26, 0.035, true);
      } catch (e) { if (window.console) console.warn('hockey 3d off', e); try { if (kit) kit.destroy(); } catch (er) {} kit = null; fail(); }
    }).catch(function () { fail(); });
    var wasIn = false;
    return {
      state: C.state, status: C.status,
      frame: function (dt) {
        var f = fitCanvas(cv), g = cv.getContext('2d'); g.clearRect(0, 0, f.w, f.h);
        C.frame(dt); if (!kit) return;
        kit.fit();
        var st = C.st, gk = (performance.now() - goalAt) / 1300;
        if (st) {
          [C.mal.h, C.mal.g].forEach(function (p, i) { mal[i].position.set(kit.wx(p.x), 0, kit.wz(p.y)); });
          var P = C.puck, x = kit.wx(P.x), z = kit.wz(P.y), deep = Math.max(0, Math.abs(z) - HK.H * 5) , sp = Math.hypot(P.vx, P.vy);
          puck.position.set(x, -Math.min(0.5, Math.max(0, deep - 0.35) * 0.7), z); puck.rotation.y += sp * dt * 5; puck.visible = deep < 1.15;
          if (wasIn && !st.i) trail.clear(); wasIn = !!st.i;
          trail.step(x, z, HK.R * 8, sp > 2.4 ? '#ff3f3f' : '#ff9a3d', clamp(sp / 2.2, 0, 0.75), 230);
        }
        kit.goals.forEach(function (q, i) { q.light.intensity = gk < 1 && i !== scorer ? 60 * (1 - gk) * (0.6 + 0.4 * Math.sin(gk * 40)) : 0; });
        kit.step(dt); kit.render();
        C.banner(g, f, gk, scorer);
      },
      destroy: function () { gone = true; cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); if (kit) { kit.destroy(); kit = null; } },
    };
  }

  // ── פונג ──
  function pongLines(g, w, h, c) {
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a0b2c'); gr.addColorStop(0.5, '#0a0a1e'); gr.addColorStop(1, '#1c0f3c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    [[0, c.guest], [h, c.host]].forEach(function (q) { var rg = g.createLinearGradient(0, q[0], 0, q[0] ? h * 0.68 : h * 0.32); rg.addColorStop(0, q[1]); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.34; g.fillStyle = rg; g.fillRect(0, 0, w, h); g.globalAlpha = 1; });
    g.strokeStyle = 'rgba(150,150,255,0.17)'; g.lineWidth = 3;
    for (var i = 1; i < 10; i++) { g.beginPath(); g.moveTo(i * w / 10, 0); g.lineTo(i * w / 10, h); g.stroke(); }
    for (var j = 1; j < 16; j++) { g.beginPath(); g.moveTo(0, j * h / 16); g.lineTo(w, j * h / 16); g.stroke(); }
    g.shadowColor = '#9fb4ff'; g.shadowBlur = 26; g.strokeStyle = 'rgba(225,230,255,0.85)'; g.lineWidth = 9; g.setLineDash([44, 34]);
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.setLineDash([]); g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h / 2, w * 0.15, 0, TAU); g.stroke(); g.shadowBlur = 0;
  }
  function heat(k) { return k > 0.75 ? '#ff3b3b' : k > 0.5 ? '#ff7a2f' : k > 0.25 ? '#ffc93d' : '#9fe8ff'; }            // צבע הכדור לפי המהירות
  function Pong3D(ctx, fail) {
    var cv = ctx.canvas, flip = ctx.role === 'guest', spec = ctx.role === 'spec', T = null, kit = null, pads = [], ball = null, bm = null, bg = null, bl = null, trail = null, gone = false, ptAt = -1e9, who = 0, c = colors(), kick = [0, 0];
    var C = D.h.pongCore(ctx, {
      pad: function (x, y, k, w, pow) { kick[w] = 1; if (!kit) return; kit.ring(kit.wx(x), kit.wz(y), w ? c.guest : c.host, 2 + pow * 5, 420); kit.burst(kit.wx(x), 0.35, kit.wz(y), [w ? c.guest : c.host, '#ffffff', heat(k)], Math.round(7 + pow * 22 + k * 8), 4 + pow * 8, 0.13); kit.bump(0.05 + pow * 0.35 + k * 0.1); },
      wall: function (x, y, k) { if (kit) kit.burst(kit.wx(x), 0.35, kit.wz(y), ['#ffffff', heat(k)], 6, 3 + k * 4, 0.1); },
      point: function (w) { ptAt = performance.now(); who = w; if (!kit) return; var z = kit.wz(w ? PG3.H : 0), x = ball ? ball.position.x : 0; kit.burst(x, 0.5, z, [w ? c.guest : c.host, '#ffffff', '#ffd23f'], 60, 9, 0.2); kit.ring(x, z, w ? c.guest : c.host, 12, 800); kit.bump(0.45); trail.clear(); },
    });
    function onMove(e) { if (!kit) return; var p = kit.pick(e); if (!p) return; C.aim(p[0], flip ? p[1] : PG3.H - p[1]); e.preventDefault(); }
    if (!spec) { cv.style.touchAction = 'none'; cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
    function paddle(col) {
      var g = new T.Group(), K = new T.Color(col), len = PG3.PW * 10, r = 0.2;
      var shell = new T.Mesh(new T.CapsuleGeometry(r, len - 2 * r, 10, 24), new T.MeshPhysicalMaterial({ color: K, roughness: 0.2, clearcoat: 1, emissive: K, emissiveIntensity: 0.75 })); shell.rotation.z = Math.PI / 2; shell.position.y = 0.34; shell.castShadow = true; g.add(shell);
      var core = new T.Mesh(new T.CapsuleGeometry(0.07, len - 0.5, 6, 12), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); core.rotation.z = Math.PI / 2; core.position.y = 0.53; g.add(core);
      [-1, 1].forEach(function (s) { var e = new T.Mesh(new T.SphereGeometry(r * 1.18, 20, 14), new T.MeshStandardMaterial({ color: '#f2f2ff', roughness: 0.25, metalness: 0.4 })); e.position.set(s * (len / 2 - r * 0.9), 0.34, 0); g.add(e); });
      var gl = puckGlow(T, col, 1); gl.scale.set(len + 3, 2.8, 1); g.add(gl);
      var pl = new T.PointLight(K, 14, 8, 1.5); pl.position.y = 1; g.add(pl); return g;
    }
    loadThree().then(function (m) {
      if (gone) return;
      try {
        T = m; kit = tableKit(T, ctx, { W: PG3.W, H: PG3.H, goal: 0, lines: pongLines, pickY: 0.3, tilt: 1.06 });
        pads = [paddle(c.host), paddle(c.guest)]; pads.forEach(function (x) { kit.scene.add(x); });
        ball = new T.Group(); bm = new T.Mesh(new T.SphereGeometry(PG3.R * 10 * 1.12, 28, 18), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); bm.position.y = 0.32; bm.castShadow = true; ball.add(bm);
        bg = puckGlow(T, '#ffffff', 2.6); ball.add(bg); bl = new T.PointLight('#ffffff', 9, 6, 1.5); bl.position.y = 0.9; ball.add(bl); kit.scene.add(ball);
        trail = ribbonTrail(T, kit.scene, 34, 0.3, false);
      } catch (e) { if (window.console) console.warn('pong 3d off', e); try { if (kit) kit.destroy(); } catch (er) {} kit = null; fail(); }
    }).catch(function () { fail(); });
    return {
      state: function (s) { C.state(s); }, status: C.status,
      frame: function (dt) {
        var f = fitCanvas(cv), g = cv.getContext('2d'); g.clearRect(0, 0, f.w, f.h);
        C.frame(dt); if (!kit) return;
        kit.fit(); var st = C.st, pk = (performance.now() - ptAt) / 900;
        if (st) {
          [['h', PG3.H - PG3.PY, -1], ['g', PG3.PY, 1]].forEach(function (p, i) {
            kick[i] *= Math.exp(-11 * dt); var mine = !spec && (i === 1) === flip, th = mine ? C.thrust() : 0;
            pads[i].position.set(kit.wx(C.pad[p[0]]), 0, kit.wz(p[1]) + p[2] * (th * 0.55 - kick[i] * 0.28)); pads[i].rotation.y = clamp(C.pv[p[0]] * 0.05, -0.2, 0.2) * p[2];
          });
          var k = st.s || 0, hot = heat(Math.max(k, st.o > 0.5 ? 0.8 : 0)), B = C.ball, sp = Math.hypot(B.vx, B.vy);
          ball.position.set(kit.wx(B.x), 0, kit.wz(B.y)); bg.material.color.set(hot); bl.color.set(hot); bg.scale.setScalar(2.4 + k * 1.8);
          if (C.waiting()) { trail.clear(); bm.scale.setScalar(1 + 0.18 * Math.sin(performance.now() / 90)); } else bm.scale.setScalar(1);
          trail.step(ball.position.x, ball.position.z, PG3.R * 10, hot, clamp(sp / 2, 0.25, 0.9), 150 + k * 190);
        }
        kit.goals.forEach(function (q, i) { q.light.intensity = pk < 1 && i !== who ? 60 * (1 - pk) : 0; });
        kit.step(dt); kit.render(); C.hud(g, f, pk);
      },
      destroy: function () { gone = true; C.destroy(); cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); if (kit) { kit.destroy(); kit = null; } },
    };
  }

  // ── ארבע בשורה בתלת-ממד: לוח עם חורים, דסקיות נופלות וקופצות ──
  function C4_3D(ctx, fail) {
    var st = null, cv = ctx.canvas, hover = -1, T = null, L = null, scene = null, cam = null, discs = {}, ghost = null, colBar = null, gone = false;
    var ray = null, plane = null, ndc = null, hit = null, matH = null, matG = null, lastN = 0, pulse = 0;
    function cx(k) { return k - 3; }
    function cy(r) { return 1.2 + (5 - r); }
    function pickCol(e) {
      if (!L) return -1;
      var r = L.el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ndc, cam); if (!ray.ray.intersectPlane(plane, hit)) return -1;
      var k = Math.floor(hit.x + 3.5); return k >= 0 && k < 7 && hit.y > 0 && hit.y < 9.5 ? k : -1;
    }
    function onMove(e) { hover = pickCol(e); }
    function onDown(e) {
      if (!st || ctx.role === 'spec' || st.turn !== ctx.role || ctx.phase() !== 'play') return;
      var k = pickCol(e); if (k >= 0) { ctx.send({ t: 'drop', col: k }); ctx.sfx('tap'); }
    }
    if (ctx.role !== 'spec') { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); }
    function discMesh(mat) {
      var g = new T.Group();
      var d = new T.Mesh(new T.CylinderGeometry(0.43, 0.43, 0.34, 40), mat); d.rotation.x = Math.PI / 2; d.castShadow = true; g.add(d);
      [-0.18, 0.18].forEach(function (z) { var r = new T.Mesh(new T.TorusGeometry(0.28, 0.035, 8, 32), mat); r.position.z = z; g.add(r); });
      return g;
    }
    function build(m) {
      T = m; L = glLayer(T, cv); var c = colors();
      scene = new T.Scene(); scene.background = new T.Color('#05050a'); scene.fog = new T.Fog('#05050a', 30, 70);
      scene.environment = envMap(T, L.R); scene.environmentIntensity = 0.7;
      cam = new T.PerspectiveCamera(34, 1, 0.1, 200);
      ray = new T.Raycaster(); plane = new T.Plane(new T.Vector3(0, 0, 1), -0.4); ndc = new T.Vector2(); hit = new T.Vector3();
      scene.add(new T.HemisphereLight('#aab0ff', '#0b0b16', 0.9));
      var sun = new T.DirectionalLight('#ffffff', 1.6); sun.position.set(-5, 12, 14); sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024); var sc = sun.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 10; sc.bottom = -2; sc.far = 50; sc.updateProjectionMatrix(); scene.add(sun);
      var rim = new T.DirectionalLight('#8a7dff', 0.9); rim.position.set(6, 4, -8); scene.add(rim);
      // הלוח: לוח עבה עם 42 חורים
      var sh = new T.Shape(), w = 7.7, h = 6.7, x0 = -w / 2, y0 = 0.35;
      sh.moveTo(x0 + 0.4, y0); sh.lineTo(x0 + w - 0.4, y0); sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + 0.4); sh.lineTo(x0 + w, y0 + h - 0.4);
      sh.quadraticCurveTo(x0 + w, y0 + h, x0 + w - 0.4, y0 + h); sh.lineTo(x0 + 0.4, y0 + h); sh.quadraticCurveTo(x0, y0 + h, x0, y0 + h - 0.4); sh.lineTo(x0, y0 + 0.4); sh.quadraticCurveTo(x0, y0, x0 + 0.4, y0);
      for (var r = 0; r < 6; r++) for (var k = 0; k < 7; k++) { var hp = new T.Path(); hp.absarc(cx(k), cy(r), 0.43, 0, TAU, true); sh.holes.push(hp); }
      var bm = new T.MeshStandardMaterial({ color: '#2a2370', roughness: 0.28, metalness: 0.35 });
      var board = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.56, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 24 }), bm);
      board.position.z = -0.28; board.castShadow = board.receiveShadow = true; scene.add(board);
      var edge = new T.Mesh(new T.BoxGeometry(w + 0.1, 0.06, 0.7), new T.MeshBasicMaterial({ color: '#b9b2ff', toneMapped: false })); edge.position.set(0, y0 + h + 0.04, 0); scene.add(edge);
      // רגליים ורצפה
      var fm = new T.MeshStandardMaterial({ color: '#1a1a26', roughness: 0.4, metalness: 0.5 });
      [-1, 1].forEach(function (s) { var f = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 2.2), fm); f.position.set(s * (w / 2 - 0.2), 0.1, 0); f.castShadow = f.receiveShadow = true; scene.add(f); });
      var floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#0b0b14', roughness: 0.25, metalness: 0.5, envMapIntensity: 0.2 }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.15; floor.receiveShadow = true; scene.add(floor);
      var halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: radTex(T), color: new T.Color('#6a5cff'), transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      halo.rotation.x = -Math.PI / 2; halo.position.set(0, -0.13, 0.6); halo.scale.set(16, 7, 1); scene.add(halo);
      matH = new T.MeshStandardMaterial({ color: new T.Color(c.host), roughness: 0.3, metalness: 0.1, emissive: new T.Color(c.host), emissiveIntensity: 0.15 });
      matG = new T.MeshStandardMaterial({ color: new T.Color(c.guest), roughness: 0.3, metalness: 0.1, emissive: new T.Color(c.guest), emissiveIntensity: 0.15 });
      var gm = new T.MeshBasicMaterial({ color: new T.Color(ctx.role === 'guest' ? c.guest : c.host), transparent: true, opacity: 0.55, toneMapped: false });
      ghost = discMesh(gm); ghost.visible = false; scene.add(ghost);
      colBar = new T.Mesh(new T.PlaneGeometry(0.96, 6.1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, depthWrite: false, toneMapped: false }));
      colBar.position.z = 0.36; colBar.visible = false; scene.add(colBar);
    }
    function sync() {
      if (!st) return;
      var b = st.b, n = 0;
      for (var i = 0; i < 42; i++) {
        var v = b.charAt(i);
        if (v !== '1' && v !== '2') { if (discs[i]) { scene.remove(discs[i].g); delete discs[i]; } continue; }
        n++;
        if (!discs[i]) {
          var r = Math.floor(i / 7), k = i % 7, g = discMesh(v === '1' ? matH.clone() : matG.clone());
          var fresh = lastN > 0 && i === st.last;
          g.position.set(cx(k), fresh ? 8.4 : cy(r), 0); scene.add(g);
          discs[i] = { g: g, y: cy(r), t: fresh ? performance.now() : 0, from: 8.4 };
        }
      }
      lastN = 1;
    }
    function bounce(k) {                                       // נפילה עם קפיצה קטנה בסוף
      if (k < 0.62) return (k / 0.62) * (k / 0.62);
      k = (k - 0.62) / 0.38; return 1 - Math.sin(k * Math.PI) * 0.12 * (1 - k);
    }
    loadThree().then(function (m) {
      if (gone) return;
      try { build(m); sync(); } catch (e) { if (window.console) console.warn('c4 3d off', e); try { if (L) L.destroy(scene); } catch (er) {} L = null; fail(); }
    }).catch(function () { fail(); });
    return {
      state: function (s) {
        if (st && s.last !== st.last && s.last >= 0) ctx.sfx('drop', { fall: L ? (220 + (2.2 + Math.floor(s.last / 7)) * 55) * 0.00062 : 0.05 });
        if (st && s.line && !st.line) ctx.sfx('line', { at: 0.55 });
        st = s; if (L) sync();
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        var left = Math.max(0, Math.ceil((st.dl - ctx.now()) / 1000));
        if (ctx.role === 'spec') return 'התור של ' + ctx.names[st.turn] + ' · ' + left;
        return (st.turn === ctx.role ? 'התור שלך' : 'התור של ' + ctx.names[st.turn]) + ' · ' + left;
      },
      frame: function (dt) {
        var f = fitCanvas(cv), g2 = cv.getContext('2d');
        g2.clearRect(0, 0, f.w, f.h);
        if (!L) return;
        if (L.size()) {
          cam.aspect = L.w() / L.h(); cam.updateProjectionMatrix();
          var v = new T.Vector3(), tg = new T.Vector3(0, 4.1, 0), dir = new T.Vector3(0.12, 0.32, 1).normalize(), lo = 4, hi = 80;
          var pts = [[-4, 0.2], [4, 0.2], [-4, 9.3], [4, 9.3]];
          for (var it = 0; it < 28; it++) {
            var d = (lo + hi) / 2; cam.position.copy(tg).addScaledVector(dir, d); cam.lookAt(tg); cam.updateMatrixWorld();
            var ok = pts.every(function (q) { v.set(q[0], q[1], 0).project(cam); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; });
            if (ok) hi = d; else lo = d;
          }
          cam.position.copy(tg).addScaledVector(dir, hi); cam.lookAt(tg);
        }
        var now = performance.now(), line = st && st.line ? st.line : [];
        pulse += dt;
        Object.keys(discs).forEach(function (i) {
          var q = discs[i];
          if (q.t) { var k = Math.min(1, (now - q.t) / (220 + (q.from - q.y) * 55)); q.g.position.y = q.from + (q.y - q.from) * bounce(k); if (k >= 1) q.t = 0; }
          var win = line.indexOf(+i) >= 0, mat = q.g.children[0].material;
          mat.emissiveIntensity = win ? 0.5 + 0.45 * Math.sin(pulse * 8) : (+i === (st && st.last) ? 0.3 : 0.15);
        });
        var myTurn = st && st.turn === ctx.role && ctx.phase() === 'play' && ctx.role !== 'spec';
        ghost.visible = colBar.visible = myTurn && hover >= 0;
        if (ghost.visible) { ghost.position.set(cx(hover), 7.75 + Math.sin(pulse * 4) * 0.08, 0); colBar.position.set(cx(hover), 3.7, 0.36); }
        L.R.render(scene, cam);
      },
      destroy: function () {
        gone = true; cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onDown);
        if (L) { L.destroy(scene); L = null; }
      },
    };
  }

  D.games.sniper = Sniper;
  D.games.race = Race;

  D.three = { load: loadThree, raceCore: raceCore, bkSounds: bkSounds, snCore: snCore, envMap: envMap, glLayer: glLayer, gradTex: gradTex, radTex: radTex, fitBoard: fitBoard };   // כלים משותפים למשחקי תלת-ממד
  D.games.cycles = Cycles;
  D.games.hockey = with3D(Hockey, Hockey3D);
  D.games.pong = with3D(D.games.pong, Pong3D);
  D.games.c4 = with3D(D.games.c4, C4_3D);
  D.games.blocks = Blocks;
})();
