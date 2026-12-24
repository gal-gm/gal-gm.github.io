/* ============================================================
   1v1 מירוץ: מה שרואים. עולם (duel-race-world.js והמפות), מכוניות (duel-race-car.js), מצלמה, אפקטים וכיתובים.
   החוקים, הפיזיקה והשליטה ב-duel-shared.js וב-raceCore (duel-games2.js), בלי שינוי. אם אין WebGL נשאר המשחק השטוח.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.raceWorld || !D.games) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, clamp = G.clamp, mix = G.mix, smooth = G.smooth, exp = Math.exp, sin = Math.sin, cos = Math.cos, hypot = Math.hypot;
  function angd(a, b) { return Math.atan2(sin(a - b), cos(a - b)); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }

  function canvasTex(T, w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
  function radial(T, stops) { return canvasTex(T, 128, 128, function (g) { var r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(function (s) { r.addColorStop(s[0], s[1]); }); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); }

  G.game('race', function (ctx, T, ready, fail) {
    var S = window.DuelShared, RC = S.RC, TK = S.rcTrack(ctx.map | 0), K = G.kit(T), c = H.colors(), cv = ctx.canvas, role = ctx.role, spec = role === 'spec', myI = role === 'guest' ? 1 : 0, myK = myI ? 'g' : 'h', opK = myI ? 'h' : 'g', N = TK.N;
    var th = G.raceMaps[TK.id].th, V = G.view(T, cv, { ao: 0.9, aoFar: 60, look: th.look }), scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, 0.3, 1600), dead = false, W, cars, cols = [c.host, c.guest], build;
    function drop() { dead = true; if (build) build.stop(); if (W && W.freeRf) W.freeRf(); V.destroy(scene); }
    var A = {}, FX = {}, steps = [];
    steps.push(function () {
      scene.fog = new T.Fog(th.fog.c, th.fog.near, th.fog.far); G.air(V, { sun: new T.Vector3().fromArray(th.sun).normalize().toArray(), glow: th.fog.glow, fall: th.fog.fall });
      A.sky = G.sky(V, th.sky); A.sky.mesh.layers.enable(1); scene.add(A.sky.mesh); scene.environmentIntensity = th.envK;
      var hm = new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]); hm.layers.enable(1); scene.add(hm);
      W = G.raceWorld({ T: T, V: V, K: K, trk: TK, S: S, RC: RC, scene: scene }); W.sunSetup(); W.sun.layers.enable(1); W.steps.forEach(function (f) { steps.push(f); }); steps.push(makeCars, makeTraps, makeFx);
    });
    function makeCars() {
      A.halo = radial(T, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]); A.blob = radial(T, [[0, 'rgba(0,0,0,0.85)'], [0.5, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]);
      A.mat = G.propMat(V, { key: 'carp', u: W.lmU, fp: W.lmGL, emis: W.lit.emis, grime: 0.10 });
      cars = [0, 1].map(function (i) { var g = G.raceCar({ T: T, V: V, K: K, mat: A.mat, col: cols[i], num: String(i + 1), halo: A.halo, blob: A.blob, glow: th.wet ? 0.55 : 0, lm: W, wet: !!th.wet }); g.traverse(function (o) { o.layers.enable(1); }); scene.add(g); return g; });
      A.trapM = cols.map(function (q) { return G.propMat(V, { key: 'trap', u: { tc: { value: new T.Color(q) } }, fp: 'uniform vec3 tc;', map: 'if(vM.z>1.)diffuseColor.rgb=tc;', emis: 'if(vM.z>1.)totalEmissiveRadiance+=tc*(2.2+1.8*sin(uT*9.))-vColor.rgb*vM.z;' }); });
    }
    function makeFx() {
      FX.add = G.particles(V, 1500, true); FX.nor = G.particles(V, 900, false); scene.add(FX.add.mesh, FX.nor.mesh); FX.add.mesh.layers.enable(1);
      var sc = W.sun.color.clone().multiplyScalar(th.sunK * 0.28); FX.nor.mat.uniforms.lit.value.copy(sc); FX.nor.mat.uniforms.amb.value.set(th.hemi[0]).multiplyScalar(th.hemi[2] * 0.7);
      // סימני צמיגים: טבעת של ריבועים על הכביש
      var n = 640, pos = new Float32Array(n * 12), al = new Float32Array(n * 4), g = new T.BufferGeometry(), ix = new Uint16Array(n * 6), at = 0, last = [null, null, null, null]; for (var i = 0; i < n; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
      g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aA', new T.BufferAttribute(al, 1).setUsage(T.DynamicDrawUsage)); g.setIndex(new T.BufferAttribute(ix, 1));
      var m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { c: { value: new T.Color(th.skidC || '#050507') } }, vertexShader: 'attribute float aA;varying float a;void main(){a=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;uniform vec3 c;void main(){gl_FragColor=vec4(c,a);}' })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
      FX.skid = function (i, x, y, on, k) {
        var q = last[i]; if (!on) { last[i] = null; return; } if (!q) { last[i] = [x, y, null, k]; return; } var dx = x - q[0], dy = y - q[1], l = hypot(dx, dy); if (l < 0.3) return; if (l > 4) { last[i] = [x, y, null, k]; return; }
        var nx = -dy / l * 0.15, ny = dx / l * 0.15, Y = 0.112, o = at * 12, p = q[2] || [q[0] + nx, q[1] + ny, q[0] - nx, q[1] - ny], r = [x + nx, y + ny, x - nx, y - ny]; pos.set([p[0], Y, p[1], p[2], Y, p[3], r[0], Y, r[1], r[2], Y, r[3]], o); var a0 = q[3] * (th.skid || 0.6), a1 = k * (th.skid || 0.6); al.set([a0, a0, a1, a1], at * 4);
        var P2 = g.attributes.position, L2 = g.attributes.aA; P2.clearUpdateRanges(); L2.clearUpdateRanges(); P2.addUpdateRange(o, 12); L2.addUpdateRange(at * 4, 4); P2.needsUpdate = L2.needsUpdate = true; at = (at + 1) % n; last[i] = [x, y, r, k];
      };
      // שובל אור מאחורי הפנסים בבוסט
      FX.trails = [0, 1, 2, 3].map(function (j) {
        var M = 34, P = new Float32Array(M * 6), I = [], g2 = new T.BufferGeometry(), A2 = new Float32Array(M * 2), pts = []; for (var i = 0; i < M; i++) { A2[i * 2] = A2[i * 2 + 1] = 1 - i / (M - 1); if (i < M - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
        g2.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); g2.setAttribute('aA', new T.BufferAttribute(A2, 1)); g2.setIndex(I);
        var u = { c: { value: new T.Color('#ff2a4a') }, k: { value: 0 } }, m2 = new T.Mesh(g2, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'attribute float aA;varying float a;void main(){a=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(c*a*a*k*2.4,1.);}' })); m2.frustumCulled = false; m2.renderOrder = 59; m2.visible = false; m2.layers.enable(1); scene.add(m2);
        return { u: u, m: m2, k: 0, push: function (x, y, z, on, dt, col) {
          this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * (on ? 12 : 4)); u.k.value = this.k; m2.visible = this.k > 0.02; if (!m2.visible) { pts.length = 0; return; } if (col) u.c.value.copy(col);
          var q = pts[0]; if (!q || hypot(x - q[0], z - q[2]) > 0.45) { if (q && hypot(x - q[0], z - q[2]) > 6) pts.length = 0; pts.unshift([x, y, z]); if (pts.length > M) pts.pop(); }
          for (var i = 0; i < M; i++) { var p = i ? pts[Math.min(i, pts.length - 1)] : [x, y, z], o = i * 6, w = 0.055 * (1 - i / M); P[o] = p[0]; P[o + 1] = p[1] + w; P[o + 2] = p[2]; P[o + 3] = p[0]; P[o + 4] = p[1] - w; P[o + 5] = p[2]; } g2.attributes.position.needsUpdate = true;
        } };
      });
    }

    /* ══════════ המשחק עצמו (אחרי שהעולם מוכן) ══════════ */
    /* שתי מלכודות מוכנות מראש, כדי שהמלכודת הראשונה לא תעצור את התמונה */
    function newTrap(k) { var m = new T.Mesh(W.trapG, A.trapM[k]); m.castShadow = true; m.layers.enable(1); m.visible = false; scene.add(m); A.traps.push(m); return m; }
    function makeTraps() { A.traps = []; newTrap(0); newTrap(1); }
    function start() {
      var C = D.three.raceCore(ctx, { bump: function (k) { shake = Math.max(shake, clamp(k / 18, 0.12, 0.6)); hitFx(k); }, spark: function () { sparkAt = performance.now(); }, turbo: function (n) { turboAt = performance.now(); turboN = n; burst(myI, n); }, splash: function (x, y) { fall(myI, x, y); } });
      var car = C.car, st = null, shake = 0, sparkAt = -1e9, turboAt = -1e9, turboN = 0, overT = 0, t0 = performance.now(), traps = A.traps, trapWas = [], look = V.look, bb = W.bb, flash = 0, flashC = '#ffffff', fade = 0, wasPhase = '', wk = 0, donut = 0;
      var view = [0, 1].map(function (i) { var p = TK.at(0.004, i ? 2.6 : -2.6); return { x: p.x, y: p.y, a: p.a, tx: p.x, ty: p.y, ta: p.a, px: p.x, py: p.y, pa: p.a, v: 0, lat: 0, steer: 0, air: false, shield: false, spin: false, boost: false, pv: 0, fall: 0 }; });
      // צללים מצוירים פעם אחת בכל תמונה. במחשב חלש: בלי צללים של עצים, סלעים וקהל, ומפת צל קטנה
      V.R.shadowMap.autoUpdate = false; V.R.shadowMap.needsUpdate = true;
      V.onLevel = function (q) {
        var h = W.sun.shadow; if (h.mapSize.x !== q.shadow) { h.mapSize.set(q.shadow, q.shadow); h.radius = q.shadow > 2000 ? 1.6 : 1.1; if (h.map) { h.map.dispose(); h.map = null; } }
        scene.traverse(function (n) { if (n.isInstancedMesh) { if (n.userData.cs === undefined) n.userData.cs = n.castShadow; n.castShadow = n.userData.cs && V.lvl >= 2; } });
      }; V.onLevel(V.q);
      var P1 = FX.add, P2 = FX.nor, v3 = new T.Vector3(), wet = !!th.wet, cA = [new T.Color(cols[0]), new T.Color(cols[1])];
      function R(a, b) { return a + Math.random() * (b - a); }

      /* ── אפקטים ── */
      function ring(x, y, z, col, r, life, glow) { P1.emit({ x: x, y: y, z: z, life: life || 0.5, c: col, glow: glow || 2, kind: 4, s0: 0.3, s1: r }); }
      function spray(x, y, z, n, col, o) { for (var i = 0; i < n; i++) { var a = R(0, TAU), s = R(o.v0, o.v1); P1.emit({ x: x, y: y, z: z, vx: cos(a) * s + (o.vx || 0), vy: R(o.u0, o.u1), vz: sin(a) * s + (o.vz || 0), life: R(o.l0, o.l1), c: col, glow: o.glow || 3, kind: o.kind === undefined ? 2 : o.kind, s0: o.s || 0.05, s1: o.s1 || 0.02, g: o.g === undefined ? 9 : o.g, drag: o.drag || 0.6, rot: o.st || 0.10, floor: o.floor === undefined ? 0.12 : o.floor }); } }
      function burst(k, n) { var o = view[k], bx = o.x - cos(o.a) * 1.7, by = o.y - sin(o.a) * 1.7, col = n > 2 ? '#7fe6ff' : n > 1 ? '#ff9a2f' : '#5ab8ff'; ring(bx, 0.7, by, col, 3.4, 0.38, 3); spray(bx, 0.6, by, 26, col, { v0: 1, v1: 7, u0: 0.5, u1: 5, l0: 0.25, l1: 0.6, vx: -cos(o.a) * 7, vz: -sin(o.a) * 7 }); if (k === myI && !spec) { flash = Math.max(flash, n > 2 ? 0.20 : 0.09); flashC = col; shake = Math.max(shake, n > 2 ? 0.28 : 0.12); } }
      function hitFx(k) { var o = view[myI], pr = S.rcProject(TK, car.x, car.y, car.i), dx = car.x - pr.px, dy = car.y - pr.py, l = hypot(dx, dy) || 1, x = car.x + dx / l * 0.9, y = car.y + dy / l * 0.9; spray(x, 0.6, y, Math.round(10 + k * 2), '#ffc46b', { v0: 1, v1: 6, u0: 1, u1: 5.5, l0: 0.2, l1: 0.7, vx: o.v * cos(o.a) * 0.5, vz: o.v * sin(o.a) * 0.5 }); for (var i = 0; i < 6; i++) P2.emit({ x: x, y: 0.7, z: y, vx: R(-4, 4) + car.vx * 0.3, vy: R(2, 6), vz: R(-4, 4) + car.vy * 0.3, life: 0.9, c: cols[myI], kind: 3, s0: 0.07, s1: 0.05, g: 12, spin: R(-9, 9), floor: 0.14 }); }
      function splash(x, y) {
        if (W.breakIce) W.breakIce(x, y);
        var wy = W.waterY === undefined ? 0.1 : W.waterY, ice = TK.kind === 'ice', col = ice ? '#dff4ff' : wet ? '#8fc4ff' : '#dff2ff'; for (var i = 0; i < 46; i++) { var a = R(0, TAU), s = R(0.6, 4.6); P2.emit({ x: x + cos(a) * 0.6, y: wy + 0.1, z: y + sin(a) * 0.6, vx: cos(a) * s, vy: R(4, 10.5), vz: sin(a) * s, life: R(0.7, 1.3), c: col, a: 0.75, kind: i % 3 ? 1 : 0, s0: R(0.16, 0.4), s1: R(0.6, 1.5), g: 11, drag: 0.5, floor: wy }); }
        for (i = 0; i < 3; i++) P1.emit({ x: x, y: wy + 0.12, z: y, life: 0.9 + i * 0.25, wait: i * 0.13, c: col, glow: 0.8, kind: 7, s0: 0.5, s1: 4 + i * 1.6 }); if (ice) for (i = 0; i < 26; i++) P2.emit({ x: x, y: 0.2, z: y, vx: R(-6, 6), vy: R(3, 9), vz: R(-6, 6), life: 1.4, c: i % 2 ? '#e9f8ff' : '#9fd8f4', kind: 3, s0: R(0.08, 0.28), g: 13, spin: R(-7, 7), floor: 0.12 });
      }
      // נפל למים: רואים את המכונית שוקעת, ורק אז היא חוזרת לכביש (הזמן הזה כבר חלק מהחוקים, 1.2 שניות)
      // עשן מארובות, אדים מהביוב: רק מה שקרוב למצלמה
      function puffs(cam, dt) { if (!W.puffs) return; for (var i = 0; i < W.puffs.length; i++) { var p = W.puffs[i], dx = p[0] - cam.position.x, dz = p[2] - cam.position.z; if (dx * dx + dz * dz > 14400) continue; p[7] = (p[7] || Math.random()) - dt; if (p[7] > 0) continue; p[7] = p[3] * R(0.8, 1.3); P2.emit({ x: p[0] + R(-0.12, 0.12), y: p[1], z: p[2] + R(-0.12, 0.12), vx: R(0.1, 0.5), vy: p[6] * R(0.8, 1.2), vz: R(-0.3, 0), life: R(1.8, 2.8), c: p[5], a: 0.42, kind: 1, s0: p[4] * 0.6, s1: p[4] * 3.4, drag: 0.35, g: -0.1 }); } }
      function fall(k, x, y) { var o = view[k]; o.fall = 0.62; o.fx = x; o.fy = y; o.fa = o.a; o.fv = clamp(o.v, 4, 20); o.splashed = false; o.back = false; }
      function boom(x, y, col) { ring(x, 0.6, y, col, 5, 0.45, 4); ring(x, 0.3, y, '#ffffff', 3, 0.25, 4); spray(x, 0.6, y, 40, col, { v0: 2, v1: 11, u0: 1, u1: 8, l0: 0.3, l1: 0.8, glow: 4 }); for (var i = 0; i < 14; i++) P2.emit({ x: x, y: 0.6, z: y, vx: R(-3, 3), vy: R(1, 4), vz: R(-3, 3), life: R(0.6, 1.2), c: '#5a5c6e', a: 0.6, kind: 1, s0: 0.5, s1: 2.2, drag: 1.5, g: -0.6 }); }
      function pickFx(x, y, h, col) { ring(x, h, y, col, 2.6, 0.45, 3); for (var i = 0; i < 16; i++) { var a = i / 16 * TAU; P1.emit({ x: x + cos(a) * 0.5, y: h + R(-0.4, 0.4), z: y + sin(a) * 0.5, vx: cos(a) * 3, vy: R(0, 3.4), vz: sin(a) * 3, life: R(0.35, 0.7), c: col, glow: 2.5, kind: 6, s0: R(0.16, 0.34), s1: 0.05, drag: 2 }); } }

      /* ── כל מכונית ── */
      var emitAt = [0, 0], up3 = new T.Vector3(0, 1, 0);
      function drawCar(k, dt, t) {
        var g = cars[k], u = g.userData, o = view[k], idt = 1 / Math.max(dt, 0.001), mv = hypot(o.x - o.px, o.y - o.py) * idt, hx = cos(o.a), hy = sin(o.a), fw = ((o.x - o.px) * hx + (o.y - o.py) * hy) * idt, lt = (-(o.x - o.px) * hy + (o.y - o.py) * hx) * idt, mine = !spec && k === myI;
        if (mv > 60) { fw = 0; lt = 0; } o.v += (fw - o.v) * Math.min(1, dt * 10); o.lat += (lt - o.lat) * Math.min(1, dt * 10); var acc = (o.v - o.pv) * idt; o.pv = o.v; o.acc = (o.acc || 0) + (clamp(acc, -40, 40) - (o.acc || 0)) * Math.min(1, dt * 6);
        var turn = angd(o.a, o.pa) * idt; if (!mine) o.steer += (clamp(turn / RC.TURN, -1, 1) - o.steer) * Math.min(1, dt * 8); o.px = o.x; o.py = o.y; o.pa = o.a;
        o.slip = (o.slip || 0) + ((o.dr || 0) * 0.22 - (o.slip || 0)) * Math.min(1, dt * 9); if (o.dr && !u.dr) u.hopT = t; u.dr = o.dr; var hop = clamp((t - (u.hopT || -1e9)) / 210, 0, 1); hop = sin(hop * Math.PI) * 0.32;
        var X = o.x, Z = o.y, An = o.a, rp = W.rampAt(X, Z), gy = rp ? rp.h : 0, pitch = 0, sink = 0;
        if (o.fall > 0) {                                     // שוקע במים
          o.fall -= dt; var q = 0.62 - o.fall; X = o.fx + cos(o.fa) * o.fv * q * (1 - q * 0.6); Z = o.fy + sin(o.fa) * o.fv * q * (1 - q * 0.6); An = o.fa; sink = (W.waterY || 0) - 0.1; u.y = 0; gy = 0; var fy = Math.max(sink - 0.9, 0.25 - 9 * q * q); pitch = -0.5 * clamp(q / 0.4, 0, 1); if (!o.splashed && fy < sink + 0.3) { o.splashed = true; splash(X, Z); if (k === myI) shake = 0.4; } sink = fy; if (o.fall <= 0) { o.fall = 0; o.back = true; u.drop = 1; P1.emit({ x: o.x, y: 1, z: o.y, life: 0.5, c: cols[k], glow: 3, kind: 4, s0: 0.3, s1: 4 }); }
        }
        if (o.air && !u.air) { u.airT = t; u.airY = Math.max(u.y, G.RAMP_H * 0.9); u.airK = o.airK || clamp(Math.abs(o.v) / RC.MAXV, 1, RC.AIRMAX); } if (!o.air && u.air) { u.suspV -= 5.5 * (u.airK || 1); landFx(k); } u.air = o.air;
        var ak = (t - u.airT) / (RC.AIR * (u.airK || 1) * 1000);
        if (o.air && ak < 1.2 && !o.fall) { ak = Math.min(1, ak); u.y = u.airY * (1 - ak) + 4 * 1.9 * (u.airK || 1) * ak * (1 - ak); pitch = 0.3 * (1 - 2 * ak); } else if (!o.fall) { u.y += (gy - u.y) * Math.min(1, dt * (gy > u.y ? 30 : 11)); if (rp) pitch = rp.slope * cos(rp.a - o.a); }
        // קפיצים: הגוף שוקע בנחיתה, מרים אף בהאצה ונשכב בפנייה
        u.suspV += (-u.susp * 190 - u.suspV * 15) * dt; u.susp = clamp(u.susp + u.suspV * dt, -0.13, 0.1); var rough = o.surf === 'grass' || o.surf === 'short' || o.surf === 'sand'; if (rough && !u.air && Math.abs(o.v) > 3) u.susp += (Math.random() - 0.5) * 0.02 * Math.min(1, Math.abs(o.v) / 10);
        u.pitch += (pitch - u.pitch) * Math.min(1, dt * 12); u.squat += (clamp(o.acc * 0.0022, -0.05, 0.05) - u.squat) * Math.min(1, dt * 9); var roll = clamp(o.steer * Math.min(1, Math.abs(o.v) / 12) * 0.06 + clamp(o.lat / 9, -1, 1) * 0.09, -0.16, 0.16); u.roll += (roll - u.roll) * Math.min(1, dt * 8);
        if (u.drop) { u.drop = Math.max(0, u.drop - dt * 2.2); } var dy = u.drop ? u.drop * u.drop * 1.6 : 0, lift = u.air || o.fall || u.drop, groundY = o.surf === 'grass' && !rp ? 0.03 : 0.1; u.gy = (u.gy === undefined ? 0.1 : u.gy) + (groundY - (u.gy || 0)) * Math.min(1, dt * 16);
        g.position.set(X, u.gy + sink, Z); g.rotation.y = -(An + o.slip); u.body.position.y = u.y + hop + dy + u.susp; u.body.rotation.z = u.pitch + u.squat; u.body.rotation.x = u.roll; o.h = u.y + hop + dy;
        u.wheels.forEach(function (w) { w.spin.rotation.z -= (o.v * dt / w.r + (o.boost && Math.abs(o.v) < 8 ? dt * 22 : 0)) * w.side; w.hub.position.y = w.y + u.y + hop + dy + (lift ? -0.06 : clamp(-u.roll * w.side * 0.35, -0.05, 0.05)); w.hub.rotation.y = (w.front ? -o.steer * 0.42 - o.slip * 0.8 : 0); w.hub.rotation.z = u.pitch; });
        u.head.rotation.y = -o.steer * 0.4 - o.slip * 0.5; u.head.rotation.z = -clamp(o.acc * 0.004, -0.12, 0.12); u.driver.rotation.x = u.roll * 1.2;
        var br = o.acc < -7 || (mine && C.keys().s) || ctx.phase() === 'count' ? 1 : 0; u.br = (u.br || 0) + (br - (u.br || 0)) * Math.min(1, dt * 14); u.tail.color.setRGB(2.0 + u.br * 6.5, 0.05 + u.br * 0.25, 0.09 + u.br * 0.22);
        var fire = o.boost || o.turbo; u.fire.value += ((fire ? (o.sup ? 1.55 : 1) : 0) - u.fire.value) * Math.min(1, dt * (fire ? 18 : 9)); var on = u.fire.value > 0.03; u.flames[0].visible = u.flames[1].visible = on; if (on) { u.fcA.value.set(o.sup ? '#1a6dff' : '#ff6a14'); u.fcB.value.set(o.sup ? '#d9f4ff' : '#ffe9a0'); }
        var gk = (t - C.gloveAt[k]) / 450; u.glove.visible = gk >= 0 && gk < 1; if (u.glove.visible) { var ext = sin(gk * Math.PI) * 4.5; u.spring.scale.x = Math.max(0.05, ext); u.fist.position.x = ext + 0.75; u.fist.rotation.x = gk * 5; if (!u.gl0) { u.gl0 = 1; ring(X + hx * 2.4, 0.8, Z + hy * 2.4, '#ff6a6a', 2.2, 0.3, 2); } } else u.gl0 = 0;
        u.shK.value += ((o.shield ? 1 : 0) - u.shK.value) * Math.min(1, dt * 9); u.shield.visible = u.shK.value > 0.02; if (u.shield.visible) { u.shield.position.y = 0.75 + u.y; var ss = 1 + (1 - u.shK.value) * 0.5; u.shield.scale.set(1.12 * ss, 0.82 * ss, 0.86 * ss); }
        u.stars.forEach(function (s, i) { s.visible = !!o.spin; if (o.spin) { var an = t / 130 + i * TAU / 4; s.position.set(cos(an) * 1.15, 1.95 + u.y + sin(t / 90 + i) * 0.12, sin(an) * 1.15); s.rotation.y = an * 2; } });
        u.blob.material.opacity = 0.85 * clamp(1 - o.h * 0.35, 0.2, 1); u.blob.visible = !o.fall; u.under.position.y = 0.035; if (u.under.visible) u.under.material.color.copy(cA[k]).multiplyScalar(clamp(1 - o.h * 0.4, 0, 1) * (o.fall ? 0 : 0.55 + (fire ? 0.5 : 0)));
        W.cars[k].value.set(X, Z, cos(An + o.slip), sin(An + o.slip));
        fxCar(k, dt, t, mine, fire, mv);
      }
      function landFx(k) { var o = view[k]; for (var i = 0; i < 14; i++) { var a = i / 14 * TAU; dust(o.x + cos(a) * 0.9, o.y + sin(a) * 0.9, cos(a) * 3.2 + o.v * cos(o.a) * 0.3, R(0.4, 1.4), sin(a) * 3.2 + o.v * sin(o.a) * 0.3, 0.5, 0.35, 1.5); } if (k === myI && !spec) shake = Math.max(shake, 0.22); }
      function dust(x, y, vx, vy, vz, life, s0, s1, col, al) { P2.emit({ x: x, y: 0.28, z: y, vx: vx, vy: vy, vz: vz, life: life, c: col || th.dust, a: al || 0.42, kind: 1, s0: s0, s1: s1, drag: 1.6, g: -0.25 }); }
      function fxCar(k, dt, t, mine, fire, mv) {
        var o = view[k], u = cars[k].userData, low = u.y < 0.2 && !o.fall && !u.drop, pr = S.rcProject(TK, o.x, o.y, u.pi), sf = S.rcSurface(TK, pr); u.pi = pr.i; o.surf = sf; var ya = o.a + (o.slip || 0), hx = cos(ya), hy = sin(ya), slide = Math.abs(o.lat) > 3.2 || !!o.dr, dusty = (sf === 'grass' || sf === 'short' || sf === 'sand') && Math.abs(o.v) > 4, j, sd, bx, by;
        for (j = 0; j < 2; j++) { sd = j ? 0.71 : -0.71; FX.skid(k * 2 + j, o.x - hx * 0.9 - hy * sd, o.y - hy * 0.9 + hx * sd, low && slide && sf === 'road' && mv < 60, clamp(Math.abs(o.lat) / 7, 0.3, 1)); }
        // שובלי אור מהפנסים האחוריים
        for (j = 0; j < 2; j++) { sd = j ? 0.62 : -0.62; FX.trails[k * 2 + j].push(o.x - hx * 1.55 - hy * sd, 0.76 + o.h, o.y - hy * 1.55 + hx * sd, fire && !o.fall && mv < 60 && o.v > 12, dt, o.sup ? cBlue : cRed); }
        if (t - emitAt[k] < 22 || !low || mv > 60) return; emitAt[k] = t; var sp = Math.abs(o.v), ph = ctx.phase() !== 'over';
        for (j = 0; j < 2; j++) {
          sd = j ? 0.70 : -0.70; bx = o.x - hx * 1.05 - hy * sd; by = o.y - hy * 1.05 + hx * sd;
          if (slide && ph) dust(bx + R(-0.1, 0.1), by + R(-0.1, 0.1), -hx * 1.2 + R(-0.8, 0.8), R(0.5, 1.3), -hy * 1.2 + R(-0.8, 0.8), R(0.5, 0.9), 0.4, R(1.5, 2.4), th.smoke || '#d7dae6', wet ? 0.26 : 0.4);
          if (dusty) dust(bx, by, -hx * 2.4 + R(-1, 1), R(0.8, 2.2), -hy * 2.4 + R(-1, 1), R(0.5, 0.95), 0.4, R(1.4, 2.6));
          if (wet && sp > 9 && sf === 'road') for (var q = 0; q < 2; q++) P2.emit({ x: bx, y: 0.14, z: by, vx: hx * sp * 0.35 + R(-1, 1) - hy * sd * 1.6, vy: R(1, 2.8), vz: hy * sp * 0.35 + R(-1, 1) + hx * sd * 1.6, life: R(0.22, 0.42), c: '#aebcff', a: 0.22 * Math.min(1, sp / 24), kind: 1, s0: 0.12, s1: 0.65, g: 6, drag: 1 });      // המים מהגלגלים
          if (o.dr && o.spark) for (q = 0; q < 3; q++) P1.emit({ x: bx, y: 0.2, z: by, vx: -hx * R(3, 8) + R(-3, 3), vy: R(1.5, 5), vz: -hy * R(3, 8) + R(-3, 3), life: R(0.2, 0.42), c: o.spark === 2 ? '#ff9a2f' : '#3fb4ff', glow: 4, kind: 2, s0: 0.045, s1: 0.02, rot: 0.09, g: 10, floor: 0.12 });
        }
        if (o.dr) P1.emit({ x: o.x - hx * 1.05, y: 0.3, z: o.y - hy * 1.05, life: 0.12, c: o.spark === 2 ? '#ff9a2f' : o.spark ? '#3fb4ff' : '#8f96b8', glow: o.spark ? 1.1 : 0.25, kind: 0, s0: 1.5, s1: 1.2 });
        if (fire) { P1.emit({ x: o.x - hx * 1.9, y: 0.5 + o.h, z: o.y - hy * 1.9, vx: hx * sp * 0.97, vz: hy * sp * 0.97, life: 0.09, c: o.sup ? '#4aa8ff' : '#ff7a24', glow: 0.8, kind: 0, s0: 1.3, s1: 1.1 }); for (j = 0; j < 2; j++) P1.emit({ x: o.x - hx * 2.0 + R(-0.2, 0.2), y: 0.45 + R(-0.1, 0.1) + o.h, z: o.y - hy * 2.0 + R(-0.2, 0.2), vx: hx * sp * 0.3 + R(-1.5, 1.5), vy: R(-0.2, 1.6), vz: hy * sp * 0.3 + R(-1.5, 1.5), life: R(0.16, 0.34), c: o.sup ? '#8fd4ff' : '#ffb35a', glow: 4, kind: 2, s0: 0.03, s1: 0.015, rot: 0.07, g: 3 }); if (o.sup) P1.emit({ x: o.x + R(-3, 3), y: R(0.3, 3), z: o.y + R(-3, 3), vx: -hx * 9, vz: -hy * 9, life: 0.3, c: '#9fe6ff', glow: 2, kind: 2, s0: 0.025, s1: 0.02, rot: 0.16 }); }
      }
      var cRed = new T.Color('#ff2440'), cBlue = new T.Color('#4aa8ff');

      /* ── מצלמות ── */
      var chase = [0, 1].map(function () { return { yaw: 0, on: false, fov: 62, orb: 0, x: 0, y: 0, z: 0, r: 0 }; }), eye = new T.Vector3(), at = new T.Vector3();
      function place(aspect, fov, roll) { cam.up.set(0, 1, 0); cam.position.copy(eye); cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.lookAt(at); if (roll) cam.rotateZ(roll); cam.updateMatrixWorld(); }
      function chaseCam(k, dt, aspect) {
        var o = view[k], q = chase[k], u = cars[k].userData, wide = aspect < 1.15 ? 1.22 : 1, x = o.x, z = o.y, a = o.a; if (o.fall > 0) { x = o.fx - cos(o.fa) * 1.2; z = o.fy - sin(o.fa) * 1.2; a = o.fa; } if (o.back) { o.back = false; q.on = false; fade = 1; } if (!q.on) { q.yaw = a; q.on = true; }
        if (!o.spin) q.yaw += angd(a, q.yaw) * Math.min(1, dt * 5.5); var cx = cos(q.yaw), cy = sin(q.yaw), fv = (o.sup ? 88 : o.boost ? 78 : o.turbo ? 72 : 64) * (aspect < 1.15 ? 1.12 : 1); q.fov += (fv - q.fov) * Math.min(1, dt * 4);
        var cnt = ctx.phase() === 'count' && ctx.left ? ctx.left() : 0, e = cnt ? ease(clamp((cnt - 700) / 2100, 0, 1)) : 0, phi = e * 2.45 * (k ? -1 : 1), dist = mix(6.9, 4.9, e) * wide, hgt = mix(3.15, 1.05, e) * wide, ahead = mix(5.5, 0.1, e), ca = cos(q.yaw + phi), sa = sin(q.yaw + phi);
        eye.set(x - ca * dist, hgt + u.y * 0.45, z - sa * dist); at.set(x + cx * ahead, mix(1.3, 0.72, e) + u.y * 0.6, z + cy * ahead); if (o.fall > 0) { eye.y += 1.9; at.y -= 1.1; }
        if (k === myI && !spec && shake > 0.005) { eye.x += (Math.random() - 0.5) * shake; eye.y += (Math.random() - 0.5) * shake; eye.z += (Math.random() - 0.5) * shake; shake *= exp(-7 * dt); }
        q.r += (clamp(-o.steer * Math.min(1, Math.abs(o.v) / 20) * 0.018 - (o.dr || 0) * 0.028, -0.05, 0.05) - q.r) * Math.min(1, dt * 5); place(aspect, mix(q.fov, 40, e), q.r); W.focus(x + cx * 15, z + cy * 15);
      }
      function flyCam(t, aspect) {                             // לפני שמתחילים: טיסה מעל המסלול
        var s = (t - t0) / 1000, f = 0.02 + s * 0.0145, p = TK.at(f, sin(s * 0.21) * 3), q = TK.at(f + 0.045, 0), fh = th.fly || [7.2, 3.2]; eye.set(p.x, fh[0] + fh[1] * sin(s * 0.27), p.y); at.set(q.x, 1.6, q.y); place(aspect, 58, sin(s * 0.3) * 0.02); W.focus(p.x + (q.x - p.x) * 0.5, p.y + (q.y - p.y) * 0.5);
      }
      // הזווית לרגע הניצחון: מלפנים, ורק ממקום שבו המצלמה עומדת על הכביש (לא מאחורי קיר או עץ)
      function winSpot(o) {
        var best = o.a, bs = 1e9; for (var i = 0; i < 36; i++) { var a = o.a + i / 36 * TAU, s = Math.abs(angd(a, o.a + 0.5)) * 0.35; for (var j = -1; j <= 1; j++) for (var q = 0.6; q <= 1.01; q += 0.2) { var pr = S.rcProject(TK, o.x + cos(a + j * 0.5) * 7 * q, o.y + sin(a + j * 0.5) * 7 * q, -1); s += Math.max(0, Math.min(Math.abs(pr.d) - TK.T.w / 2, pr.sd - TK.T.short.w / 2) + 0.4) * 0.8; } if (s < bs) { bs = s; best = a; } }
        return best;
      }
      function winCam(k, aspect) { var o = view[k]; if (winA === null) winA = winSpot(o); var a = winA + 0.5 * sin(overT * 0.45 - 0.7), d = 6.6, wide = aspect < 1.15 ? 1.2 : 1; eye.set(o.x + cos(a) * d * wide, 1.35 + Math.min(1.5, overT * 0.34), o.y + sin(a) * d * wide); at.set(o.x, 0.95, o.y); place(aspect, mix(62, 46, smooth(0, 1.4, overT)), 0); W.focus(o.x, o.y); }
      function topCam(aspect) { var sx = (bb.x1 - bb.x0) / 2 + 12, sz = (bb.y1 - bb.y0) / 2 + 12, tf = Math.tan(20 * Math.PI / 180), h = Math.max(sz / tf, sx / (tf * aspect)) * 1.02; eye.set(bb.cx, h, bb.cy + h * 0.16); at.set(bb.cx, 0, bb.cy); place(aspect, 40, 0); W.focus(bb.cx, bb.cy); }

      var tags = [], views = [], sunV = new T.Vector3(), wasTop = false, winA = null;
      function tag(k, vx, vy, vw, vh) { var o = view[k]; if (o.fall) return; v3.set(o.x, 2.75 + (o.h || 0), o.y).project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) return; var d = hypot(cam.position.x - o.x, cam.position.z - o.y); tags.push({ k: k, x: vx + (v3.x + 1) / 2 * vw, y: vy + (1 - v3.y) / 2 * vh, s: clamp(24 / d, 0.5, 1.15), top: wasTop }); }
      function shot(k, r, dt) {                                // ציור אחד מהמצלמה שכבר במקום
        W.cam = cam; W.tick2.forEach(function (f) { f(cam); }); V.R.shadowMap.needsUpdate = false; W.reflect(cam); V.R.shadowMap.needsUpdate = true; V.draw(scene, cam, r);
        var o = k >= 0 ? view[k] : null, q = { r: r, cam: cam, blur: o ? (o.sup ? 0.12 : o.boost ? 0.07 : o.turbo ? 0.045 : 0) * clamp(o.v / 26, 0, 1.1) : 0, chr: o ? (o.sup ? 0.016 : o.boost ? 0.008 : 0) : 0, fade: 1 }; if (o) { o.blur = (o.blur || 0) + (q.blur - (o.blur || 0)) * Math.min(1, dt * 7); q.blur = o.blur < 0.004 ? 0 : o.blur; }
        if (k === myI && !spec) { if (car.bump > 0.35) q.chr += 0.12; q.flash = flash; q.flashC = flashC; q.fade = 1 - fade * fade; }
        if (th.flare) { sunV.copy(W.sunDir).multiplyScalar(900).add(cam.position).project(cam); if (sunV.z < 1 && Math.abs(sunV.x) < 1.2 && Math.abs(sunV.y) < 1.2) q.sun = [(sunV.x + 1) / 2, (sunV.y + 1) / 2, th.flare * smooth(1.2, 0.8, Math.max(Math.abs(sunV.x), Math.abs(sunV.y)))]; }
        views.push(q);
      }
      function render(dt, t) {
        var w = V.w(), h = V.h(), ph = ctx.phase(), pv = ctx.pov, top = spec && pv === 'top' && ph !== 'over', res = ph === 'over' && ctx.result ? ctx.result() : null, wi = res && res.winner ? (res.winner === 'guest' ? 1 : res.winner === 'host' ? 0 : myI) : myI; tags = []; views = [];
        if (top !== wasTop) { wasTop = top; W.hideTop.forEach(function (m) { m.visible = !top; }); W.flatTop.forEach(function (m) { m.scale.y = top ? 0.02 : 1; m.updateMatrix(); }); cars.forEach(function (m) { m.scale.setScalar(top ? 2.3 : 1); }); }      // מבט על: בניינים שטוחים, מכוניות גדולות
        V.look.exp = th.look.exp * (top ? th.topK || 1 : 1); scene.fog.near = top ? 1e5 : th.fog.near; scene.fog.far = top ? 2e5 : th.fog.far; V.begin();
        if (top) { topCam(w / h); shot(-1, null, dt); tag(0, 0, 0, w, h); tag(1, 0, 0, w, h); }
        else if (ph === 'wait' || ph === 'ask') { flyCam(t, w / h); shot(-1, null, dt); }
        else if (ph === 'over') { winCam(wi, w / h); shot(-1, null, dt); }
        else if (!spec || pv === 'host' || pv === 'guest') { var k = spec ? (pv === 'guest' ? 1 : 0) : myI; chaseCam(k, dt, w / h); shot(k, null, dt); if (ph === 'play') tag(1 - k, 0, 0, w, h); }
        else { var side = w > h * 1.6; [0, 1].forEach(function (k) { var r = side ? [k / 2, 0, 0.5, 1] : [0, k / 2, 1, 0.5]; chaseCam(k, dt, w * r[2] / (h * r[3])); shot(k, r, dt); tag(1 - k, w * r[0], h * r[1], w * r[2], h * r[3]); }); }
        V.end(views);
      }

      /* ── הכיתובים ── */
      var ink = '#f6f5ff', gold = '#ffd23f', path = new Path2D(), spath = new Path2D(); TK.S.forEach(function (p, i) { if (i) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]); }); path.closePath(); spath.moveTo(TK.SH[0][0], TK.SH[0][1]); spath.lineTo(TK.SH[TK.SH.length - 1][0], TK.SH[TK.SH.length - 1][1]);
      var U = G.ui, gm = U.gm, sm = U.sm, cut = U.cut, plate = U.plate; function banner(g, s, W0, y, px, col, d) { U.banner(g, s, W0 / 2, y, px, col, d); }
      function minimap(g, x, y, mw, d) {
        var k = mw / Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0), mh = (bb.y1 - bb.y0) * k, ww = (bb.x1 - bb.x0) * k; plate(g, x - 13 * d, y - 13 * d, ww + 26 * d, mh + 26 * d, 12 * d, d);
        g.save(); g.translate(x, y); g.scale(k, k); g.translate(-bb.x0, -bb.y0); g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1.8 * d / k; g.setLineDash([4 * d / k, 3 * d / k]); g.stroke(spath); g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 7 * d / k; g.stroke(path); g.strokeStyle = 'rgba(240,240,255,0.92)'; g.lineWidth = 3.4 * d / k; g.stroke(path);
        (myI ? [0, 1] : [1, 0]).forEach(function (i) { var o = view[i]; g.save(); g.translate(o.x, o.y); g.rotate(o.a); g.scale(d / k, d / k); g.fillStyle = cols[i]; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5.5, 5.5); g.lineTo(-2.5, 0); g.lineTo(-5.5, -5.5); g.closePath(); g.fill(); g.stroke(); g.restore(); }); g.restore(); return { w: ww, h: mh };
      }
      var ICON = { glove: function (g, r) { g.beginPath(); g.ellipse(r * 0.12, -r * 0.08, r * 0.52, r * 0.46, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-r * 0.06, r * 0.26, r * 0.30, r * 0.18, -0.35, 0, TAU); g.fill(); g.fillRect(-r * 0.66, -r * 0.30, r * 0.22, r * 0.58); }, mine: function (g, r) { g.beginPath(); for (var i = 0; i < 16; i++) { var a = i / 16 * TAU, q = i % 2 ? r * 0.40 : r * 0.68; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, r * 0.17, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; } };
      function ability(g, x, y, r, d, icon, keyS, name, left, full) {
        var on = left <= 0, col = on ? cols[myI] : 'rgba(255,255,255,0.5)'; g.save(); g.translate(x, y); cut(g, -r, -r, r * 2, r * 2, r * 0.34); g.fillStyle = on ? 'rgba(20,16,36,0.78)' : 'rgba(9,8,18,0.62)'; g.fill(); g.lineWidth = 2 * d; g.strokeStyle = on ? col : 'rgba(255,255,255,0.18)'; g.stroke();
        if (!on) { g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,0.12)'; var p = 1 - left / full; g.fillRect(-r, r - r * 2 * p, r * 2, r * 2 * p); g.restore(); }
        g.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.38)'; g.save(); g.translate(0, -r * 0.10); ICON[icon](g, r * 0.86); g.restore(); if (!on) gm(g, String(Math.ceil(left / 1000)), 0, -r * 0.08, r * 0.95, '#fff'); g.restore();
        g.save(); g.translate(x + r * 0.78, y - r * 0.80); g.beginPath(); g.arc(0, 0, r * 0.36, 0, TAU); g.fillStyle = on ? col : '#3a3a4a'; g.fill(); g.restore(); gm(g, keyS, x + r * 0.78, y - r * 0.79, r * 0.44, on ? '#0a0812' : '#cfcfe0'); sm(g, name, x, y + r + 11 * d, 12 * d, on ? '#fff' : 'rgba(255,255,255,0.6)', 'center', 700);
      }
      var spd = 0;
      function hud(g, W0, H0, d, dt, t) {
        g.clearRect(0, 0, W0, H0); var L = d * (spec ? ctx.big || 1 : 1), ph = ctx.phase(), now = ctx.now(), bar = C.bar(), i; if (ph === 'wait' || ph === 'ask' || ph === 'over') return;
        tags.forEach(function (q) {
          if (q.top) { q.s = 1; var o = view[q.k]; g.save(); g.translate(q.x * d, q.y * d); g.rotate(o.a); g.scale(1.7 * d, 1.7 * d); g.fillStyle = cols[q.k]; g.strokeStyle = '#fff'; g.lineWidth = 1.7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, 7); g.lineTo(-3.5, 0); g.lineTo(-7, -7); g.closePath(); g.stroke(); g.fill(); g.restore(); q.y -= 38; }      // מבט על: חץ גדול בצבע של השחקן
          var s = q.s * L, nm = ctx.names[q.k ? 'guest' : 'host'], y = q.y * d, x = q.x * d; U.tag(g, nm, x, y, 15 * s, cols[q.k], s); });
        if (spec) {
          var one = !!ctx.pov, side = !one && W0 > H0 * 1.6; g.fillStyle = 'rgba(8,8,14,0.95)'; if (!one) { if (side) g.fillRect(W0 / 2 - 2 * d, 0, 4 * d, H0); else g.fillRect(0, H0 / 2 - 2 * d, W0, 4 * d); }
          if (st) [0, 1].forEach(function (k) { var mine = st[k ? 'g' : 'h'][7], his = st[k ? 'h' : 'g'][7], first = mine >= his, y = (one ? k * 48 * L : side ? 0 : k * H0 / 2) + 34 * L, nm = ctx.names[k ? 'guest' : 'host'], lp = 'סיבוב ' + C.lapOf(k ? 'g' : 'h') + '/' + RC.LAPS; g.font = '700 ' + 16 * L + 'px Heebo, Arial'; var a = g.measureText(nm).width, b = g.measureText(lp).width, w = a + b + 74 * L, x = (side && k ? W0 / 2 : 0) + 14 * L; plate(g, x, y - 19 * L, w, 38 * L, 10 * L, L); g.fillStyle = cols[k]; g.beginPath(); g.roundRect(x + 14 * L, y + 15.5 * L, w - 28 * L, 3 * L, 1.5 * L); g.fill(); gm(g, first ? '1' : '2', x + w - 21 * L, y + L, 24 * L, first ? gold : '#cfcfe0'); sm(g, nm, x + w - 42 * L, y, 16 * L, '#fff', 'right'); sm(g, lp, x + 14 * L, y, 14 * L, 'rgba(255,255,255,0.72)', 'left'); });
          var mw = Math.min(140 * L, W0 * 0.2), mk = mw / Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0), ww = (bb.x1 - bb.x0) * mk, wh = (bb.y1 - bb.y0) * mk; if (ctx.pov === 'top') return; if (one) minimap(g, W0 - ww - 30 * L, H0 - wh - 30 * L, mw, L); else if (side) minimap(g, W0 / 2 - ww / 2, H0 - wh - 30 * L, mw, L); else minimap(g, W0 - ww - 30 * L, H0 / 2 - wh / 2, mw, L); return;
        }
        if (!st) return; var mine = st[myK][7], his = st[opK][7], first = mine >= his, boosting = C.boosting, tiny = W0 < 620 * d ? 0.82 : 1, z = d * tiny;
        // מקום ופער
        plate(g, 16 * d, 14 * d, 132 * z, 70 * z, 14 * z, d, first ? 'rgba(255,210,63,0.55)' : null); gm(g, first ? '1' : '2', 16 * d + 34 * z, 14 * d + 37 * z, 58 * z, first ? gold : ink); sm(g, 'מקום', 16 * d + 92 * z, 14 * d + 23 * z, 15 * z, '#fff'); var gap = Math.round(Math.abs(mine - his) * N); sm(g, (first ? '+' : '-') + gap + ' מ׳', 16 * d + 92 * z, 14 * d + 47 * z, 14 * z, first ? gold : 'rgba(255,255,255,0.72)');
        plate(g, W0 / 2 - 82 * z, 14 * d, 164 * z, 46 * z, 12 * z, d); gm(g, 'סיבוב ' + C.lapOf(myK) + '/' + RC.LAPS, W0 / 2, 14 * d + 21 * z, 23 * z, ink); var pr = clamp(mine / RC.LAPS, 0, 1); g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.roundRect(W0 / 2 - 66 * z, 14 * d + 38.5 * z, 132 * z, 3 * z, 1.5 * z); g.fill(); g.fillStyle = cols[myI]; g.beginPath(); g.roundRect(W0 / 2 - 66 * z, 14 * d + 38.5 * z, Math.max(3 * z, 132 * z * pr), 3 * z, 1.5 * z); g.fill();
        if (C.lastLap()) banner(g, 'סיבוב אחרון!', W0, H0 * 0.27, 46 * z, gold, d); else if (C.wrong()) banner(g, 'זה הכיוון ההפוך', W0, H0 * 0.27, 34 * z, '#ff6b6b', d); else if (car.rs > 0) banner(g, TK.kind === 'ice' ? 'הקרח נשבר! צריך יותר מהירות' : 'קפיצה קצרה מדי! צריך יותר מהירות', W0, H0 * 0.30, Math.min(30 * z, W0 / 20), '#7fe0ff', d); else if (car.surf === 'sand' && !boosting && car.tb <= 0) banner(g, 'חול עמוק!', W0, H0 * 0.30, 32 * z, gold, d);
        // מהירות
        spd += (hypot(car.vx, car.vy) - spd) * Math.min(1, dt * 14); var sx = W0 - 92 * z, sy = H0 - 74 * z, sr = 62 * z, a0 = Math.PI * 0.80, a1 = Math.PI * 2.20, sk = clamp(spd / RC.SUPERV, 0, 1), sc = C.sup ? '#8fe6ff' : boosting ? '#ffb040' : cols[myI];
        g.beginPath(); g.arc(sx, sy, sr + 13 * z, 0, TAU); g.fillStyle = 'rgba(9,8,18,0.55)'; g.fill(); g.lineCap = 'butt'; g.lineWidth = 9 * z; g.strokeStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.arc(sx, sy, sr, a0, a1); g.stroke(); g.strokeStyle = sc; g.beginPath(); g.arc(sx, sy, sr, a0, a0 + (a1 - a0) * sk); g.stroke(); g.lineWidth = 2 * z; g.strokeStyle = 'rgba(9,8,18,0.9)'; g.beginPath(); for (i = 1; i < 16; i++) { var an = a0 + (a1 - a0) * i / 16; g.moveTo(sx + cos(an) * (sr - 6 * z), sy + sin(an) * (sr - 6 * z)); g.lineTo(sx + cos(an) * (sr + 6 * z), sy + sin(an) * (sr + 6 * z)); } g.stroke(); gm(g, String(Math.round(spd * 8)), sx, sy - 2 * z, 38 * z, '#fff'); sm(g, 'קמ״ש', sx, sy + 27 * z, 13 * z, 'rgba(255,255,255,0.7)');
        // מד הבוסט: 14 חלקים אלכסוניים
        var bw = Math.min(330 * z, W0 * 0.36), bx = W0 / 2 - bw / 2, by = H0 - 44 * z, bh = 17 * z, n = 14, sw = bw / n, full = bar >= 0.95 && !boosting, pulse = 0.5 + 0.5 * sin(t / 140), empty = C.emptyAt && t - C.emptyAt < 1600; g.save(); g.transform(1, 0, -0.35, 1, by * 0.35, 0);
        g.fillStyle = 'rgba(9,8,18,0.62)'; g.fillRect(bx - 6 * z, by - 6 * z, bw + 12 * z, bh + 12 * z); if (full || empty) { g.lineWidth = 2.5 * z; g.strokeStyle = empty ? 'rgba(255,90,90,' + (0.5 + pulse * 0.5) + ')' : 'rgba(140,230,255,' + (0.45 + pulse * 0.55) + ')'; g.strokeRect(bx - 6 * z, by - 6 * z, bw + 12 * z, bh + 12 * z); }
        for (i = 0; i < n; i++) { var q = clamp(bar * n - i, 0, 1), xx = bx + i * sw; g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(xx + 1.5 * z, by, sw - 3 * z, bh); if (q > 0) { g.fillStyle = C.sup ? '#d4f5ff' : boosting ? '#ffb040' : full ? '#8fe9ff' : '#2fd4ff'; g.fillRect(xx + 1.5 * z, by + bh * (1 - q) * 0, (sw - 3 * z) * q, bh); } } g.restore();
        sm(g, C.sup ? 'סופר בוסט!' : empty ? 'הבוסט ריק · דריפט ממלא אותו' : full ? 'מלא: רווח = סופר בוסט' : 'בוסט (רווח)', W0 / 2, by - 17 * z, (full || C.sup || empty ? 16 : 14) * z, empty ? '#ff8a8a' : full || C.sup ? '#a5ecff' : '#fff', 'center', 700);
        if (car.dr) { var ck = clamp(car.ch / RC.CH2, 0, 1), cc = car.ch > RC.CH2 ? '#ff9a2f' : car.ch > RC.CH1 ? '#3fb4ff' : '#ffffff', dw = 170 * z, dy = by - 46 * z, pop = 1 + 0.5 * Math.max(0, 1 - (t - sparkAt) / 220); g.fillStyle = 'rgba(9,8,18,0.62)'; g.fillRect(W0 / 2 - dw / 2 - 3 * z, dy - 3 * z, dw + 6 * z, 13 * z); g.fillStyle = cc; g.fillRect(W0 / 2 - dw / 2, dy, dw * ck, 7 * z); g.fillStyle = 'rgba(9,8,18,0.9)'; g.fillRect(W0 / 2 - dw / 2 + dw * RC.CH1 / RC.CH2, dy, 2 * z, 7 * z); gm(g, 'דריפט', W0 / 2, dy - 17 * z, 19 * z * pop, cc); }
        ability(g, 48 * z + 8 * d, H0 - 62 * z, 30 * z, z, 'glove', 'E', 'אגרוף', st[myK][8] - now, 5000); ability(g, 126 * z + 8 * d, H0 - 62 * z, 30 * z, z, 'mine', 'Q', 'מלכודת', st[myK][9] - now, 7000);
        if (st[myK][4]) { var hx = 196 * z + 8 * d, hy = H0 - 62 * z; g.beginPath(); for (i = 0; i < 6; i++) g.lineTo(hx + cos(i / 6 * TAU + 0.52) * 27 * z, hy + sin(i / 6 * TAU + 0.52) * 27 * z); g.closePath(); g.fillStyle = 'rgba(60,190,255,' + (0.25 + pulse * 0.15) + ')'; g.fill(); g.lineWidth = 2.5 * z; g.strokeStyle = '#8fe6ff'; g.stroke(); sm(g, 'מגן', hx, hy, 15 * z, '#eafaff'); }
        if (C.tip()) { var tip = C.TIP, tp = 14 * d; g.font = '700 ' + tp + 'px Heebo, Arial'; while (g.measureText(tip).width > W0 * 0.9 && tp > 7) { tp *= 0.94; g.font = '700 ' + tp + 'px Heebo, Arial'; } var tw = g.measureText(tip).width + 34 * d; plate(g, W0 / 2 - tw / 2, H0 * 0.78 - 18 * d, tw, 36 * d, 10 * d, d); sm(g, tip, W0 / 2, H0 * 0.78, tp, '#fff'); }
        var mw2 = Math.min(160 * z, W0 * 0.2), mk2 = mw2 / Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0); minimap(g, W0 - (bb.x1 - bb.x0) * mk2 - 30 * d, 28 * d, mw2, d);
      }

      /* ── הדברים שאוספים ── */
      function items(t) {
        W.orbs.forEach(function (o, i) { var on = !st || st.o.charAt(i) === '1', u = o.userData; if (u.on === undefined) { u.on = on; u.k = on ? 1 : 0; } if (u.on && !on) pickFx(o.position.x, o.position.z, 1.25, '#6ff0ff'); u.on = on; u.k += ((on ? 1 : 0) - u.k) * 0.12; o.visible = u.k > 0.03; if (!o.visible) return; o.scale.setScalar(u.k); o.position.y = 1.25 + sin(t / 300 + i) * 0.16; u.ring.rotation.set(t / 500 + i, t / 380, 0); u.core.rotation.y = t / 260; u.shell.rotation.y = -t / 700; });
        W.boxes.forEach(function (o, i) { var on = !!st && st.b.charAt(i) === '1', u = o.userData; if (u.on && !on) pickFx(o.position.x, o.position.z, 1.6, '#c9a6ff'); u.on = on; o.visible = on; o.rotation.y = t / 700; o.rotation.x = sin(t / 900 + i) * 0.12; o.position.y = 1.6 + sin(t / 350 + i * 2) * 0.16; });
        var tr = st ? st.tr : [], i, j; for (i = 0; i < trapWas.length; i++) { var q = trapWas[i], here = false; for (j = 0; j < tr.length; j++) if (tr[j][0] === q[0] && tr[j][1] === q[1]) here = true; if (!here) boom(q[0], q[1], cols[q[2] ? 1 : 0]); } trapWas = tr;
        for (i = 0; i < tr.length; i++) { var m = traps[i] || newTrap(0); m.visible = true; m.material = A.trapM[tr[i][2] ? 1 : 0]; m.position.set(tr[i][0], 0.62, tr[i][1]); m.rotation.y = t / 600; } for (; i < traps.length; i++) traps[i].visible = false;
      }
      function party(dt, t) {                                 // ניצחון: סביבונים עם עשן, זיקוקים וקונפטי
        var res = ctx.result ? ctx.result() : null, k = res && res.winner === 'guest' ? 1 : res && res.winner === 'host' ? 0 : -1; overT += dt; if (k < 0) return; var o = view[k];
        if (overT < 5) { donut = Math.min(7.5, donut + dt * 9) * (overT > 4 ? exp(-3 * dt) : 1); o.a += donut * dt; o.pa = o.a; if (t - wk > 26) { wk = t; for (var j = 0; j < 2; j++) { var sd = j ? 0.7 : -0.7, bx = o.x - cos(o.a) - sin(o.a) * sd, by = o.y - sin(o.a) + cos(o.a) * sd, ux = bx - o.x, uy = by - o.y; if (ux * (cam.position.x - o.x) + uy * (cam.position.z - o.y) > -1.2) continue; var sv = R(1.4, 3.2); dust(bx, by, ux * sv, R(0.2, 0.8), uy * sv, R(0.7, 1.2), 0.45, R(1.4, 2.2), th.smoke || '#e4e6f0', 0.24); } } }      // העשן רק מאחורי המכונית, שלא יסתיר את המנצח
        // הזיקוקים נפתחים מאחורי המכונית, איפה שהמצלמה מסתכלת
        if (overT > 0.15 && Math.random() < dt * 5.5) { var a = (winA === null ? 0 : winA) + Math.PI + R(-0.62, 0.62), r = R(12, 34), x = o.x + cos(a) * r, z = o.y + sin(a) * r, y = 2 + r * R(0.10, 0.36), col = [cols[k], gold, '#ffffff', '#2fd4ff', '#ff5a9a'][Math.floor(R(0, 5))]; for (var i = 0; i < 46; i++) { var u = R(-1, 1), q = R(0, TAU), s = Math.sqrt(1 - u * u), v = R(6, 9); P1.emit({ x: x, y: y, z: z, vx: cos(q) * s * v, vy: u * v, vz: sin(q) * s * v, life: R(0.8, 1.5), c: col, glow: 3.4, kind: 2, s0: 0.07, s1: 0.03, rot: 0.10, g: 4, drag: 1.7 }); } P1.emit({ x: x, y: y, z: z, life: 0.3, c: col, glow: 2.4, kind: 0, s0: 7, s1: 3 }); }
        var CF = [cols[k], gold, '#ffffff', '#2fd4ff', '#ff5a9a'];
        if (overT > 0.12 && !o.boomed && winA !== null) { o.boomed = true; [-1, 1].forEach(function (s) { var cx = o.x - sin(winA) * 3.1 * s - cos(winA) * 0.6, cz = o.y + cos(winA) * 3.1 * s - sin(winA) * 0.6; P1.emit({ x: cx, y: 0.3, z: cz, life: 0.18, c: '#ffffff', glow: 3, kind: 0, s0: 1.8, s1: 0.4 }); for (var i = 0; i < 130; i++) { var v = R(6, 15); P2.emit({ x: cx, y: 0.25, z: cz, vx: (sin(winA) * s * 0.42 + R(-0.35, 0.35)) * v, vy: v * R(0.8, 1.1), vz: (-cos(winA) * s * 0.42 + R(-0.35, 0.35)) * v, life: R(2.6, 4.4), c: CF[i % 5], kind: 5, s0: R(0.05, 0.10), g: 3, drag: 2.4, floor: 0.13 }); } }); }
        if (overT < 5) for (i = 0; i < Math.floor(dt * 70 + Math.random()); i++) P2.emit({ x: o.x + R(-4.5, 4.5), y: R(3.6, 5), z: o.y + R(-4.5, 4.5), vx: R(-0.7, 0.7), vy: R(-1, 0), vz: R(-0.7, 0.7), life: R(2.4, 3.8), c: CF[Math.floor(R(0, 5))], kind: 5, s0: R(0.045, 0.09), g: 2.2, drag: 1.4, floor: 0.13 });
      }

      var api = {
        state: function (s, n) {
          C.onState(s, function (i) { ring(view[i].x, 1, view[i].y, '#7fe0ff', 4.5, 0.5, 3); }, n);
          ['h', 'g'].forEach(function (k, i) {
            var P = s[k], o = view[i], mine = !spec && i === myI; if (!mine && st && hypot(P[0] - o.tx, P[1] - o.ty) > 8) { if (ctx.phase() === 'play') fall(i, o.x, o.y); o.x = o.px = P[0]; o.y = o.py = P[1]; o.a = o.pa = P[2]; } o.tx = P[0]; o.ty = P[1];
            if (!mine) { o.air = !!P[6]; if (!!P[13] && !o.sup) burst(i, 3); o.boost = !!P[10]; o.sup = !!P[13]; if (P[11] && !o.dr) o.drT = performance.now(); o.dr = P[11] || 0; o.turbo = !!P[12]; } o.shield = !!P[4]; o.spinT = P[5];
          });
          st = s; ctx.score(C.pct('h'), C.pct('g'));
        },
        lost: function () { return V.R.getContext().isContextLost(); },
        status: function () { return !st || ctx.phase() !== 'play' ? '' : TK.T.name + ' · ' + RC.LAPS + ' סיבובים'; },
        frame: function (dt) {
          dt = Math.min(0.05, dt || 0.016); var f = H.fitCanvas(cv), g = cv.getContext('2d'), t = performance.now(), now = ctx.now(), ph = ctx.phase(); G.time.value = (t - t0) / 1000 + 5; V.size(); C.step(dt, view[1 - myI]);
          view.forEach(function (o, i) {
            if (!spec && i === myI && ph !== 'over') { o.x = car.x; o.y = car.y; o.a = car.a; o.steer += (car.steer - o.steer) * Math.min(1, dt * 10); o.air = car.air > 0; o.airK = car.airK; o.spin = car.spin > 0; o.boost = C.boosting; o.sup = C.sup; o.turbo = car.tb > 0; o.dr = car.dr; o.spark = car.ch > RC.CH2 ? 2 : car.ch > RC.CH1 ? 1 : 0; }
            else if (ph !== 'over') { var w = C.where(i); if (w) { o.x = w[0]; o.y = w[1]; o.a = w[2]; } o.spin = now < (o.spinT || 0); var dq = (t - (o.drT || t)) / 1000; o.spark = o.dr ? (dq > 1.5 ? 2 : dq > 0.65 ? 1 : 0) : 0; } else { o.boost = o.sup = o.turbo = o.spin = false; o.dr = 0; o.steer *= exp(-5 * dt); }
          });
          puffs(cam, dt); if (ph === 'over') party(dt, t); drawCar(0, dt, t); drawCar(1, dt, t); items(t); W.setLamps(ctx.left ? ctx.left() : 3000, ph); W.tick.forEach(function (q) { q(t / 1000, dt, view, ph); }); W.lmU.uHL.value = th.wet ? 1 : 0; flash *= exp(-9 * dt); fade = Math.max(0, fade - dt * 4); FX.add.flush(); FX.nor.flush(); render(dt, t); hud(g, f.w, f.h, f.dpr, dt, t); if (ph !== wasPhase) { if (ph === 'play' && wasPhase === 'count') [0, 1].forEach(function (k) { landFx(k); }); wasPhase = ph; }
        },
        destroy: function () { C.destroy(); drop(); },
      };
      if (localStorage.getItem('dbg3d')) { window.__dbg3d = { T: T, scene: scene, cam: cam, V: V, W: W, view: view, cars: cars, car: car, C: C }; window.__info = function () { return { tri: V.R.info.render.triangles, calls: V.R.info.render.calls, gpu: +V.gpu.toFixed(2), lvl: V.lvl, res: V.res, fps: V.fps }; }; window.__up = true; }
      return api;
    }
    V.size();
    build = G.steps(steps, function () { V.ready().then(function () { if (dead) return; scene.environment = A.sky.env; if (window.__steps) __steps.bakes = performance.now(); return V.compile(scene, cam); }).then(function () { return dead ? null : V.touch(scene, cam); }).then(function () { if (dead) return; var g; try { g = start(); } catch (e) { fail(e); return; } ready(g); }, fail); }, fail);
    return drop;
  });
})();
