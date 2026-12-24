/* ============================================================
   1v1 מירוץ: העולם. כביש, מעקות, יציעים, ושלוש מפות: עיר בלילה, מדבר בשקיעה, שלג בבוקר.
   הצורה של המסלול והמקומות של הקירות מגיעים מ-duel-shared.js (אותו דבר בשרת). כאן רק בונים את מה שרואים.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx) return;
  var G = D.gfx, TAU = Math.PI * 2, clamp = G.clamp, mix = G.mix, smooth = G.smooth;
  var MAPS = G.raceMaps = [];                                 // כל מפה: { th: צבעים ואור, build: שלבי הבנייה }
  var Y = { road: 0.1, curb: 0.17 };
  G.RAMP_H = 0.85;

  /* כל מה שמשותף לשלוש המפות. E = { T, V, K, trk, S, RC, scene } */
  G.raceWorld = function (E) {
    var T = E.T, V = E.V, K = E.K, TK = E.trk, S = E.S, RC = E.RC, scene = E.scene, TR = TK.T, N = TK.N, W2 = TR.w / 2, SW2 = TR.short.w / 2, SH = TK.SH, KIND = TK.kind, M = MAPS[TK.id] || MAPS[0], th = M.th, Q = V.q;
    var W = { T: T, V: V, K: K, TK: TK, S: S, RC: RC, scene: scene, TR: TR, N: N, W2: W2, SW2: SW2, KIND: KIND, th: th, Q: Q, tick: [], tick2: [], rnd: S.rng(9000 + TK.id * 77), lights: [], steps: [], hideTop: [], flatTop: [], cars: [{ value: new T.Vector4(0, -99, 0, 0) }, { value: new T.Vector4(0, -99, 0, 0) }] }, rnd = W.rnd;
    var i, j;

    /* ── הקו של המסלול: מיקום, כיוון הצידה ועיקול בכל מטר ── */
    var CX = new Float32Array(N), CZ = new Float32Array(N), NX = new Float32Array(N), NZ = new Float32Array(N), KU = new Float32Array(N);
    for (i = 0; i < N; i++) { var a = TK.S[(i - 1 + N) % N], b = TK.S[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; CX[i] = TK.S[i][0]; CZ[i] = TK.S[i][1]; NX[i] = -dy / l; NZ[i] = dx / l; }
    for (i = 0; i < N; i++) { var p0 = (i - 6 + N) % N, p1 = (i + 6) % N; KU[i] = (NX[p0] * -NZ[p1] + NZ[p0] * NX[p1]) / 12 * -1; }
    W.CX = CX; W.CZ = CZ; W.NX = NX; W.NZ = NZ; W.KU = KU;
    var bb = W.bb = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; for (i = 0; i < N; i++) { bb.x0 = Math.min(bb.x0, CX[i]); bb.x1 = Math.max(bb.x1, CX[i]); bb.y0 = Math.min(bb.y0, CZ[i]); bb.y1 = Math.max(bb.y1, CZ[i]); }
    bb.cx = (bb.x0 + bb.x1) / 2; bb.cy = (bb.y0 + bb.y1) / 2; bb.r = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 2;
    W.at = function (f, off) { return TK.at(f, off); };

    /* ── קיצור הדרך: האזור המיוחד באמצע ── */
    var wA = SH[Math.floor(TK.w0 * (SH.length - 1))], wB = SH[Math.ceil(TK.w1 * (SH.length - 1))], st = W.stream = { x: (wA[0] + wB[0]) / 2, y: (wA[1] + wB[1]) / 2, a: Math.atan2(wB[1] - wA[1], wB[0] - wA[0]), len: KIND === 'ice' ? RC.ICE_LEN : RC.WATER_LEN };
    st.c = Math.cos(st.a); st.s = Math.sin(st.a); st.l0 = st.l1 = KIND === 'sand' ? 0 : KIND === 'ice' ? 20 : 15;
    W.stUV = function (x, y) { var dx = x - st.x, dy = y - st.y; return [dx * st.c + dy * st.s, -dx * st.s + dy * st.c]; };
    W.stXY = function (s, l) { return [st.x + s * st.c - l * st.s, st.y + s * st.s + l * st.c]; };
    if (KIND === 'jump') [-1, 1].forEach(function (sg) { var k = 15; while (k < 60) { var ok = true; [-12, 0, 12].forEach(function (s) { var q = W.stXY(s, sg * (k + 3)), pr = S.rcProject(TK, q[0], q[1], -1); if (Math.abs(pr.d) < W2 + 9) ok = false; }); if (!ok) break; k += 1; } if (sg < 0) st.l0 = k; else st.l1 = k; });
    W.inStream = function (x, y, m) { if (KIND === 'sand') return false; var q = W.stUV(x, y); if (KIND === 'ice') return Math.hypot(q[0] / (st.len / 2 + 6 + m), q[1] / (20 + m)) < 1; return Math.abs(q[0]) < st.len / 2 + 0.6 + m && q[1] > -st.l0 - m && q[1] < st.l1 + m; };

    /* ── כמה רחוק מהמסלול (רשת גסה ומהירה): שלילי = על המסלול ── */
    var GM = 210, gx = bb.x0 - GM, gy = bb.y0 - GM, gs = 2, gw = Math.ceil((bb.x1 - bb.x0 + GM * 2) / gs) + 1, gh = Math.ceil((bb.y1 - bb.y0 + GM * 2) / gs) + 1, dg = new Float32Array(gw * gh).fill(1e4);
    function seed(x, y, w) { var ix = Math.round((x - gx) / gs), iy = Math.round((y - gy) / gs); for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) { var q = (iy + b) * gw + ix + a; dg[q] = Math.min(dg[q], Math.hypot(gx + (ix + a) * gs - x, gy + (iy + b) * gs - y) - w); } }
    for (i = 0; i < N; i++) seed(CX[i], CZ[i], W2 + 3); for (i = 0; i < SH.length; i++) seed(SH[i][0], SH[i][1], SW2 + 1.2);
    var d1 = gs * 0.98, d2 = gs * 1.40; for (j = 1; j < gh - 1; j++) for (i = 1; i < gw - 1; i++) { var q0 = j * gw + i; dg[q0] = Math.min(dg[q0], dg[q0 - 1] + d1, dg[q0 - gw] + d1, dg[q0 - gw - 1] + d2, dg[q0 - gw + 1] + d2); }
    for (j = gh - 2; j > 0; j--) for (i = gw - 2; i > 0; i--) { var q1 = j * gw + i; dg[q1] = Math.min(dg[q1], dg[q1 + 1] + d1, dg[q1 + gw] + d1, dg[q1 + gw + 1] + d2, dg[q1 + gw - 1] + d2); }
    W.edge = function (x, y) { var fx = (x - gx) / gs, fy = (y - gy) / gs; if (fx < 1 || fy < 1 || fx > gw - 3 || fy > gh - 3) return GM - 10; var ix = Math.floor(fx), iy = Math.floor(fy), q = iy * gw + ix; fx -= ix; fy -= iy; return mix(mix(dg[q], dg[q + 1], fx), mix(dg[q + gw], dg[q + gw + 1], fx), fy); };
    W.free = function (x, y, m) { return W.edge(x, y) > m && !W.inStream(x, y, m); };
    var taken = [];                                           // עיגולים תפוסים, שלא יעלו דברים אחד על השני
    W.claim = function (x, y, r) { for (var i = 0; i < taken.length; i++) { var q = taken[i], dx = q[0] - x, dy = q[1] - y, R = q[2] + r; if (dx * dx + dy * dy < R * R) return false; } taken.push([x, y, r]); return true; };
    W.clear = function (x, y, r) { for (var i = 0; i < taken.length; i++) { var q = taken[i], dx = q[0] - x, dy = q[1] - y, R = q[2] + r; if (dx * dx + dy * dy < R * R) return false; } return true; };      // בדיקה בלי לתפוס
    W.scatter = function (n, m, r, far, near) { var out = [], tries = 0; n = Math.round(n * Q.dens); while (out.length < n && tries++ < n * 40) { var x = bb.x0 - far + rnd() * (bb.x1 - bb.x0 + far * 2), y = bb.y0 - far + rnd() * (bb.y1 - bb.y0 + far * 2); if (near && W.edge(x, y) > near) continue; if (W.free(x, y, m) && W.claim(x, y, r)) out.push([x, y]); } return out; };
    W.spot = function (f, off, m, r) { var p = TK.at(f, off); return W.free(p.x, p.y, m) && W.claim(p.x, p.y, r) ? p : null; };
    // רעש חלק למעבד (גבעות, הרים, סלעים)
    var pn = S.rng(4242 + TK.id), PT = new Float32Array(65536); for (i = 0; i < 65536; i++) PT[i] = pn();
    W.noise = function (x, y) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var h = function (a, b) { return PT[((a * 73 + b * 199 + a * b * 7) % 65536 + 65536) % 65536]; }; return mix(mix(h(ix, iy), h(ix + 1, iy), fx), mix(h(ix, iy + 1), h(ix + 1, iy + 1), fx), fy); };
    W.fbm = function (x, y, o) { var s = 0, a = 0.5; for (var i = 0; i < (o || 4); i++) { s += a * W.noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; };

    /* ── רצועות וקירות לאורך הקו ── */
    W.off = function (i, o) { i = (i % N + N) % N; return [CX[i] + NX[i] * o, CZ[i] + NZ[i] * o]; };
    W.shOff = function (i, o) { var a = SH[Math.max(0, i - 1)], b = SH[Math.min(SH.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, p = SH[clamp(i, 0, SH.length - 1)]; return [p[0] - dy / l * o, p[1] + dx / l * o]; };
    // רצועה: prof = [[היסט, גובה], ...]. uv = (היסט במטרים, מרחק במטרים)
    W.strip = function (short, prof, i0, i1) {
      var n = short ? SH.length - 1 : N, P = [], U = [], I = [], L = [], m = prof.length; if (i0 === undefined) { i0 = 0; i1 = n; }
      for (var i = i0; i <= i1; i++) for (var j = 0; j < m; j++) { var q = short ? W.shOff(i, prof[j][0]) : W.off(i, prof[j][0]); P.push(q[0], prof[j][1], q[1]); U.push(prof[j][0], i); L.push(short ? 0 : clamp(KU[(i % N + N) % N] * 46, -1, 1) * (W2 - 1.9)); }
      for (i = 0; i < i1 - i0; i++) for (j = 0; j < m - 1; j++) { var a = i * m + j, b = a + 1, c = a + m, d = c + 1; I.push(a, b, c, b, d, c); }
      var g = K.geo(P, null, I, U); g.setAttribute('aL', new T.BufferAttribute(new Float32Array(L), 1)); return g;
    };
    W.isWall = function (x, y) { return S.rcSurface(TK, S.rcProject(TK, x, y, -1)) === 'wall'; };
    W.isWallS = function (x, y) { var p = S.rcProject(TK, x, y, -1); return S.rcSurface(TK, p) === 'wall' && !(KIND !== 'sand' && p.st > TK.w0 - 0.02 && p.st < TK.w1 + 0.02 && p.sd < SW2 + 3); };
    // קטעים רצופים שבהם באמת יש קיר: [{ p: [[x, z, nx, nz, s], ...], side, loop }]
    W.runs = function (short, off, ok) {
      var n = short ? SH.length : N, on = [], out = [], cur = null, sg = off < 0 ? -1 : 1, i, k;
      for (i = 0; i < n; i++) { var q = short ? W.shOff(i, off + sg * 0.3) : W.off(i, off + sg * 0.3); on.push(ok(q[0], q[1])); }
      function pt(i) { var a = short ? W.shOff(i, off) : W.off(i, off), b = short ? W.shOff(i, off + sg) : W.off(i, off + sg); return [a[0], a[1], b[0] - a[0], b[1] - a[1], i]; }
      if (!short && on.every(Boolean)) { cur = []; for (i = 0; i <= n; i++) cur.push(pt(i)); return [{ p: cur, side: sg, loop: true }]; }
      var s0 = 0; if (!short) while (on[s0]) s0++;
      for (k = 0; k <= n; k++) { i = short ? k : (s0 + k) % n; if (k < n && on[i]) { if (!cur) cur = []; cur.push(pt(short ? k : s0 + k)); } else if (cur) { if (cur.length > 1) out.push({ p: cur, side: sg }); cur = null; } }
      return out;
    };
    /* מותח פרופיל לאורך הקטעים. prof = [[החוצה, גובה], ...], faces[k] = { c: צבע או (מרחק) → צבע, r, m, e } */
    W.sweep = function (runs, prof, faces) {
      var P = [], NN = [], C = [], Mx = [], I = [], tc = new T.Color(), cache = {};
      function col(c) { if (!cache[c]) { tc.set(c); cache[c] = [tc.r, tc.g, tc.b]; } return cache[c]; }
      runs.forEach(function (R) {
        for (var f = 0; f < prof.length - 1; f++) {
          var F = faces[f]; if (!F) continue; var a = prof[f], b = prof[f + 1], dn = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dn, dy) || 1, no = -dy / l, ny = dn / l;
          for (var k = 0; k < R.p.length - 1; k++) {
            var u = R.p[k], v = R.p[k + 1], c = col(typeof F.c === 'function' ? F.c(u[4], k) : F.c), base = P.length / 3, e = typeof F.e === 'function' ? F.e(u[4], k) : F.e || 0;
            [[u, a], [u, b], [v, a], [v, b]].forEach(function (z) { P.push(z[0][0] + z[0][2] * z[1][0], z[1][1], z[0][1] + z[0][3] * z[1][0]); NN.push(z[0][2] * no, ny, z[0][3] * no); C.push(c[0], c[1], c[2]); Mx.push(F.r === undefined ? 0.7 : F.r, F.m || 0, e); });
            if (R.side > 0) I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); else I.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
          }
        }
      });
      var g = K.geo(P, NN, I); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(Mx), 3)); return g;
    };
    W.every = function (runs, step, fn) { runs.forEach(function (R) { for (var k = Math.floor(step / 2); k < R.p.length - 1; k += step) fn(R.p[k], Math.atan2(R.p[k][3], R.p[k][2]), R.side, k); }); };
    W.add = function (g, mat, o) { o = o || {}; var m = g.isObject3D ? g : new T.Mesh(g, mat); m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; if (o.order) m.renderOrder = o.order; if (o.refl) m.layers.enable(1); if (o.wide) m.frustumCulled = false; scene.add(m); return m; };

    /* ── מפת האור של הלילה: כל פנס ושלט צובעים את הרצפה, המעקות והמכוניות שלידם, בלי עלות לכל אור ── */
    W.lmU = { tLM: { value: null }, uLM: { value: new T.Vector4(0, 0, 1, 0) }, uC0: W.cars[0], uC1: W.cars[1], uHL: { value: 0 } };
    W.lmGL = 'uniform sampler2D tLM;uniform vec4 uLM;uniform vec4 uC0,uC1;uniform float uHL;vec3 hl1(vec3 w,vec4 c){vec2 d=w.xz-c.xy;float f=dot(d,c.zw),s=abs(dot(d,vec2(-c.w,c.z)));if(f<.6)return vec3(0.);float a=smoothstep(.6,3.5,f)*exp(-f*.055)*(exp(-pow((s-.55)/(.42+f*.17),2.))+.35*exp(-pow(s/(.8+f*.34),2.)));return vec3(1.,.95,.86)*a*1.5*exp(-max(w.y-.3,0.)*.55);}' +
      'vec3 ltAt(vec3 w){if(uLM.w<=0.)return vec3(0.);vec3 c=texture2D(tLM,(w.xz-uLM.xy)*uLM.z).rgb;return (c*c*uLM.w)*exp(-max(w.y,0.)*.10)+(hl1(w,uC0)+hl1(w,uC1))*uHL;}';
    W.light = function (x, y, r, col, k) { W.lights.push([x, y, r, col, k === undefined ? 1 : k]); };
    W.bakeLights = function () {
      if (!W.lights.length) return; var n = 1536, m = 60, sz = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) + m * 2, x0 = bb.cx - sz / 2, y0 = bb.cy - sz / 2, c = document.createElement('canvas'); c.width = c.height = n; var g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
      W.lights.forEach(function (q) { var x = (q[0] - x0) / sz * n, y = (q[1] - y0) / sz * n, r = q[2] / sz * n, gr = g.createRadialGradient(x, y, 0, x, y, r); for (var i = 0; i <= 6; i++) { var t = i / 6; gr.addColorStop(t, q[3] + ('0' + Math.round(clamp(Math.pow(1 - t, 1.35) * q[4], 0, 1) * 255).toString(16)).slice(-2)); } g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); });
      var t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; W.lmU.tLM.value = t; W.lmU.uLM.value.set(x0, y0, 1 / sz, th.lightK || 5);
    };
    var LMA = 'totalEmissiveRadiance+=diffuseColor.rgb*ltAt(vWP)*(1.-metalnessFactor*.6)*(.62+.38*clamp((vec4(normal,0.)*viewMatrix).y,-.6,1.));';
    W.mat = G.propMat(V, { key: 'race', u: W.lmU, fp: W.lmGL, emis: LMA, grime: 0.22 });
    W.lit = { u: W.lmU, fp: W.lmGL, emis: LMA };

    /* ── השתקפות על כביש רטוב: מציירים את הדברים הזוהרים ממצלמה הפוכה מתחת לרצפה ── */
    W.rf = { tRf: { value: null }, uRM: { value: new T.Matrix4() }, uRk: { value: 0 } };
    (function () {
      var vc = new T.PerspectiveCamera(), rt = null, fw = new T.Vector3(), bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); vc.layers.set(1);
      W.reflect = function (cam) {
        if (!th.wet || !V.q.refl) { W.rf.uRk.value = 0; return; }
        var w = Math.max(64, Math.round(V.pw() * V.q.refl)), h = Math.max(64, Math.round(V.ph() * V.q.refl)); if (!rt || rt.width !== w || rt.height !== h) { if (rt) rt.dispose(); rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); }
        vc.fov = cam.fov * 1.06; vc.aspect = cam.aspect; vc.near = cam.near; vc.far = cam.far; vc.position.set(cam.position.x, 2 * Y.road - cam.position.y, cam.position.z); cam.getWorldDirection(fw); fw.y = -fw.y; vc.up.set(0, 1, 0); vc.lookAt(fw.add(vc.position)); vc.updateMatrixWorld(); vc.updateProjectionMatrix();
        W.rf.uRk.value = 0; V.R.setRenderTarget(rt); V.R.clear(true, true, false); V.R.render(scene, vc); W.rf.tRf.value = rt.texture; W.rf.uRk.value = 1; W.rf.uRM.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      };
      W.freeRf = function () { if (rt) rt.dispose(); };
    })();

    /* ── חומר לרצפות: מרקם לפי המיקום בעולם בלי תפרים, ומה שצריך מעליו (קווים, שלוליות, צמיגים) ── */
    W.ground = function (tx, tile, o) {
      o = o || {}; var m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, polygonOffset: !!o.po, polygonOffsetFactor: -(o.po || 0), polygonOffsetUnits: -(o.po || 0) * 2 });
      return G.patch(m, { key: 'grd' + (o.key || '') + (th.wet ? 'W' : ''), u: Object.assign({ tC: { value: tx.map }, tNo: { value: tx.normalMap }, tO: { value: tx.orm }, tGr: { value: V.grunge }, uS: { value: 1 / tile }, uNk: { value: o.nk === undefined ? 1 : o.nk }, uTint: { value: new T.Color(o.tint || '#ffffff') } }, W.lmU, W.rf, o.u || {}),
        vp: 'attribute float aL;varying vec3 vRd;', v: '#ifdef USE_UV_X\n#endif\nvRd=vec3(uv,aL);',
        fp: 'varying vec3 vRd;uniform sampler2D tC,tNo,tO,tGr,tRf;uniform mat4 uRM;uniform float uS,uNk,uRk;uniform vec3 uTint;' + W.lmGL + 'float gWet;vec3 gOr;vec2 gA,gB;float gBl;float pxs(float d){float w=fwidth(d)*.75+1e-5;return smoothstep(-w,w,d);}' + (o.fp || ''),
        map: 'gA=vWP.xz*uS;gB=mat2(.8,-.6,.6,.8)*vWP.xz*uS*.71+.37;gBl=smoothstep(.40,.60,texture2D(tGr,vWP.xz*.0131).r);vec3 tc=mix(texture2D(tC,gA).rgb,texture2D(tC,gB).rgb,gBl);gOr=mix(texture2D(tO,gA).rgb,texture2D(tO,gB).rgb,gBl);float bigN=texture2D(tGr,vWP.xz*.0047+.3).r;tc*=uTint*(.80+.40*bigN);gWet=0.;' + (o.map || '') + 'diffuseColor.rgb=tc;' +
          (th.wet ? '{float pud=texture2D(tGr,vWP.xz*.021+.13).r*.65+texture2D(tGr,vWP.xz*.083).r*.35;gWet=max(gWet,smoothstep(.50,.60,pud))*' + (o.wet === undefined ? 1 : o.wet).toFixed(2) + ';diffuseColor.rgb*=1.-.42*gWet;}' : ''),
        rough: 'roughnessFactor=gOr.g;' + (o.rough || '') + (th.wet ? 'roughnessFactor=mix(roughnessFactor*.82,.07,gWet);' : ''),
        normal: '{vec3 n1=mix(texture2D(tNo,gA).xyz,texture2D(tNo,gB).xyz,gBl)*2.-1.;n1.xy*=uNk*(1.-gWet*.93);vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);' + (o.nrm || '') + 'vec3 nn=normalize(vec3(wn.x+n1.x,wn.y,wn.z+n1.y));normal=normalize((viewMatrix*vec4(nn,0.)).xyz);gNw=nn;}',
        emis: 'totalEmissiveRadiance+=(diffuseColor.rgb*1.5+vec3(.010))*ltAt(vWP)*' + (th.wet ? '1.25' : '1.') + ';' + (o.emis || '') + (th.wet ? '{vec3 ev=normalize(cameraPosition-vWP);float fr=pow(1.-clamp(ev.y,0.,1.),3.);float sk=mix(.16,.95,fr)*mix(.34,1.,gWet);if(uRk>.5){vec4 rp=uRM*vec4(vWP,1.);vec2 ru=rp.xy/rp.w+gNw.xz*vec2(.055,.10)*(1.-gWet*.8);float lo=mix(4.2,.6,gWet);vec3 rc=vec3(0.);float rw=0.;for(int i=0;i<6;i++){float k=float(i)/5.;float w=1.-k*.6;rc+=min(textureLod(tRf,ru+vec2(0.,k*mix(.16,.012,gWet)),lo+k*1.2).rgb,vec3(9.))*w;rw+=w;}totalEmissiveRadiance+=rc/rw*sk;}}' : ''),
        done: function (s) { s.fragmentShader = s.fragmentShader.replace('float gWet;', 'float gWet;vec3 gNw=vec3(0.,1.,0.);'); } });
    };
    // לחומרי הרצפה חייבים uv ו-aL בכל גאומטריה
    W.flatGeo = function (g) { var n = g.attributes.position.count; if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); if (!g.attributes.aL) g.setAttribute('aL', new T.BufferAttribute(new Float32Array(n), 1)); return g; };

    /* ── הכביש ── */
    W.tex = {};
    W.steps.push(function () {
      W.tex.road = G.bake(V, 'float a=fbm(u*6.,6.),s=0.;vec4 k=vor(u*132.,132.);float st=smoothstep(.62,.18,k.x);float t=h21(k.zw);float cr=vor(u*4.+a*1.1,4.).y;float ck=smoothstep(.013,.0,cr)*smoothstep(.54,.68,fbm(u*3.+5.,3.));' +
        'col=mix(vec3(.030,.030,.034),vec3(.115,.113,.118),st*(.35+.65*t))*(.78+.5*a);col=mix(col,vec3(.012),ck*.85);h=st*.55+a*.25-ck*.6;ro=mix(.92,.66,st*t)-.12*a;ao=1.-ck*.6;', { bump: 0.5 });
    });
    W.steps.push(function () {
      var R = th.road, dash = N / Math.round(N / 9);
      W.roadMat = W.ground(W.tex.road, 3.3, { key: 'road', tint: R.tint, wet: 1, nk: R.nk || 1, u: { uLn: { value: new T.Color(R.line) }, uW: { value: W2 }, uDa: { value: dash } },
        fp: 'uniform vec3 uLn;uniform float uW,uDa;',
        map: 'float la=vRd.x,ds=vRd.y;float rub=exp(-pow((la-vRd.z-.75)/.42,2.))+exp(-pow((la-vRd.z+.75)/.42,2.));rub*=.55+.7*texture2D(tGr,vec2(la*.12,ds*.012)).r;tc*=1.-.40*clamp(rub,0.,1.)*' + (R.rub === undefined ? 1 : R.rub).toFixed(2) + ';' +
          'float wear=smoothstep(.30,.55,texture2D(tGr,vec2(la,ds)*.17).g+.12);float ln=pxs(.075-abs(abs(la)-(uW-.42)));float md=mod(ds,uDa);ln=max(ln,pxs(.07-abs(la))*pxs(1.5-abs(md-2.)));tc=mix(tc,uLn,ln*wear*.92);gOr.g=mix(gOr.g,.55,ln*wear);' + (R.map || ''),
        rough: 'roughnessFactor=mix(roughnessFactor,.62,clamp(rub,0.,1.)*.5);' });
      W.road = W.add(W.strip(false, [[-W2, Y.road], [W2, Y.road]]), W.roadMat, { cast: false, wide: true });
    });
    /* אבני השפה: משופעות, עם פסים חדים */
    W.steps.push(function () {
      var cA = new T.Color(th.curb[0]), cB = new T.Color(th.curb[1]), per = N / Math.round(N / 2.4);
      var m = G.patch(new T.MeshStandardMaterial({ roughness: 0.6 }), { key: 'curb', u: Object.assign({ cA: { value: cA }, cB: { value: cB }, uP: { value: per }, tGr: { value: V.grunge } }, W.lmU),
        vp: 'varying vec2 vC;', v: 'vC=uv;', fp: 'varying vec2 vC;uniform vec3 cA,cB;uniform float uP;uniform sampler2D tGr;' + W.lmGL,
        map: 'float sd=abs(fract(vC.y/uP)-.5)-.25;float sw=fwidth(vC.y/uP)*.7+1e-5;diffuseColor.rgb=mix(cA,cB,smoothstep(-sw,sw,sd));float dr=texture2D(tGr,vWP.xz*.4).g;diffuseColor.rgb*=.72+.42*dr;', rough: 'roughnessFactor=' + (th.wet ? '.28' : '.7') + '+.25*dr;', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(min(ltAt(vWP),vec3(1.3))*.62+' + (th.curbGlow || 0).toFixed(2) + ');' });
      [1, -1].forEach(function (s) { var pr = [[s * (W2 - 0.12), Y.road + 0.004], [s * (W2 + 0.18), Y.curb], [s * (W2 + 0.72), Y.curb + 0.01], [s * (W2 + 0.95), 0.10]]; if (s < 0) pr.reverse(); W.add(W.strip(false, pr), m, { cast: false, wide: true }); });
    });
    /* קו הזינוק, משבצות הזינוק ושער */
    W.steps.push(function () {
      var c = document.createElement('canvas'); c.width = 512; c.height = 512; var g = c.getContext('2d', { willReadFrequently: true }), n = Math.round(TR.w), i, j; g.clearRect(0, 0, 512, 512);
      for (i = 0; i < n * 2; i++) for (j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f4f4f0' : '#0d0d12'; g.fillRect(i * 512 / (n * 2), 380 + j * 33, 512 / (n * 2) + 1, 33); }
      g.fillStyle = '#f4f4f0'; g.font = '900 120px GM, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('START', 256, 285);
      [-1, 1].forEach(function (s) { var x = 256 + s * 2.6 / TR.w * 512, w = 2.3 / TR.w * 512; g.lineWidth = 7; g.strokeStyle = '#f4f4f0'; g.beginPath(); g.moveTo(x - w / 2, 110); g.lineTo(x - w / 2, 40); g.lineTo(x + w / 2, 40); g.lineTo(x + w / 2, 110); g.stroke(); g.font = '900 60px GM, Arial Black'; g.fillText(s < 0 ? '1' : '2', x, 160); });
      var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; var p = TK.at(0, 0), len = 10.5, m = new T.Mesh(new T.PlaneGeometry(TR.w, len), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, depthWrite: false })); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, -p.a - Math.PI / 2, 0); var o = len / 2 - 1.3, q = TK.at(o / N, 0); m.position.set(q.x, Y.road + 0.012, q.y); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
    });
    /* הרמפות: משטח פלדה עם חצים שזורמים קדימה, וצדדים עם תמיכות. מזנקים מהקצה הגבוה */
    W.steps.push(function () {
      var H = G.RAMP_H, cc = new T.Color(th.ramp || '#ffd23f'), top = G.patch(new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.4 }), { key: 'ramp', u: Object.assign({ cc: { value: cc } }, W.lmU), vp: 'varying vec2 vC;', v: 'vC=uv;', fp: 'varying vec2 vC;uniform vec3 cc;float pq(float d){float w=fwidth(d)*.8+1e-5;return smoothstep(-w,w,d);}' + W.lmGL,
        map: 'float hv=pq(.055-abs(abs(vC.x)-.90));float ch=fract(vC.y*2.1-abs(fract(vC.x*1.5+.5)-.5)*.9-uT*1.15);float ar=pq(.22-abs(ch-.5))*step(abs(vC.x),.80);diffuseColor.rgb=mix(vec3(.030,.030,.038),cc,max(hv,ar*.85));', rough: 'roughnessFactor=.38;', emis: LMA + 'totalEmissiveRadiance+=cc*(ar*' + (th.wet ? '2.2' : '.55') + '+hv*' + (th.wet ? '1.2' : '.2') + ');' });
      var parts = [];
      TK.jumps.forEach(function (r) {
        var s0 = r.lip - r.len, s1 = r.lip, w = r.w / 2, g = new T.Group(), k = Math.max(1, Math.round(r.w / 2.4)), geo = K.geo([s0, 0, -w, s0, 0, w, s1, H, -w, s1, H, w], null, [0, 1, 2, 1, 3, 2], [-1, 0, 1, 0, -1, 1, 1, 1]); void k;
        var m = new T.Mesh(geo, top); m.castShadow = m.receiveShadow = true; m.position.set(r.x, Y.road, r.y); m.rotation.y = -r.a; m.layers.enable(1); scene.add(m); void g;
        var side = function (z) { return K.P(K.extrude([[s0, 0], [s1, 0], [s1, H - 0.02], [s0 + 0.05, 0.01]], 0.10, 0.02), '#23252f', 0, 0, z, { r: 0.4, m: 0.7 }); }, L = [side(-w + 0.05), side(w - 0.05), K.P(K.box(0.10, H - 0.04, r.w - 0.1, 0.02), '#15161d', s1 - 0.05, H / 2, 0, { r: 0.5, m: 0.6 }), K.P(K.box(0.05, 0.05, r.w, 0.015), th.ramp || '#ffd23f', s1 + 0.01, H - 0.05, 0, { e: th.wet ? 3 : 1 })];
        [-1, 1].forEach(function (z) { L.push(K.P(K.box(r.len, 0.045, 0.045, 0.015), th.ramp || '#ffd23f', (s0 + s1) / 2, H / 2 + 0.05, z * (w + 0.01), { rz: Math.atan(H / r.len), e: th.wet ? 2.6 : 0.8 })); });
        L.forEach(function (q) { q.rotateY(-r.a); q.translate(r.x, Y.road, r.y); parts.push(q); });
      });
      W.add(K.merge(parts), W.mat, { refl: true, wide: true });
    });
    W.rampAt = function (x, y) {                              // כמה גבוהה הרמפה מתחת לנקודה, ולאן היא עולה
      for (var i = 0; i < TK.jumps.length; i++) { var r = TK.jumps[i], dx = x - r.x, dy = y - r.y, s = dx * r.c + dy * r.s, l = -dx * r.s + dy * r.c; if (s >= r.lip - r.len && s <= r.lip && Math.abs(l) <= r.w / 2) return { h: G.RAMP_H * (s - (r.lip - r.len)) / r.len, a: r.a, slope: Math.atan(G.RAMP_H / r.len) }; } return null;
    };

    /* ── פנייה חדה: שלטי חצים בצד החיצוני ── */
    W.corners = (function () { var out = [], i = 0; while (i < N) { if (Math.abs(KU[i]) > 0.032) { var a = i, sg = Math.sign(KU[i]); while (i < N && Math.abs(KU[i]) > 0.024 && Math.sign(KU[i]) === sg) i++; if (i - a > 7) out.push({ a: a, b: i, s: sg, m: (a + i) / 2 }); } else i++; } return out; })();
    W.chevrons = function (colA, colB, glow) {
      var c = document.createElement('canvas'); c.width = 128; c.height = 128; var g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = colB; g.fillRect(0, 0, 128, 128); g.fillStyle = colA; g.beginPath(); g.moveTo(26, 14); g.lineTo(66, 14); g.lineTo(108, 64); g.lineTo(66, 114); g.lineTo(26, 114); g.lineTo(66, 64); g.closePath(); g.fill();
      var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; var P = [], U = [], I = [], fr = [];
      W.corners.forEach(function (q) {
        var n = clamp(Math.round((q.b - q.a) / 6), 2, 7), side = -q.s;
        for (var k = 0; k < n; k++) {
          var i = Math.round(mix(q.a + 3, q.b + 4, n < 2 ? 0.5 : k / (n - 1))), o = side * (W2 + 4.35), p = W.off(i, o); if (!W.isWall(p[0], p[1])) continue; var h = TK.at(i / N, 0).a, ix = -Math.cos(h) * 0.55 - NX[i % N] * side * 0.83, iz = -Math.sin(h) * 0.55 - NZ[i % N] * side * 0.83, l = Math.hypot(ix, iz); ix /= l; iz /= l;      // הלוח פונה אל מי שמגיע
          var rx = -iz, rz = ix, w = 0.85, b = P.length / 3, y0 = 1.25, y1 = 2.75, fx = p[0] + ix * 0.05, fz = p[1] + iz * 0.05;
          // הימין של מי שמסתכל על הלוח
          rx = iz; rz = -ix; var dir = q.s > 0 ? 1 : -1;
          P.push(fx - rx * w, y0, fz - rz * w, fx + rx * w, y0, fz + rz * w, fx + rx * w, y1, fz + rz * w, fx - rx * w, y1, fz - rz * w); if (dir > 0) U.push(0, 0, 1, 0, 1, 1, 0, 1); else U.push(1, 0, 0, 0, 0, 1, 1, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3);
          var bx = K.P(K.box(1.8, 1.62, 0.09, 0.04), th.wet ? '#2c3042' : '#a9b2c0', 0, 2.0, -0.055, { r: 0.45, m: 0.5 }), p1 = K.P(K.box(0.09, 1.3, 0.09, 0.02), '#2a2c38', -0.55, 0.62, -0.08, { r: 0.45, m: 0.6 }), p2 = K.P(K.box(0.09, 1.3, 0.09, 0.02), '#2a2c38', 0.55, 0.62, -0.08, { r: 0.45, m: 0.6 }); [bx, p1, p2].forEach(function (z) { z.rotateY(Math.atan2(ix, iz)); z.translate(p[0], 0, p[1]); fr.push(z); });
        }
      });
      if (!P.length) return; var m = new T.MeshStandardMaterial({ map: t, roughness: 0.5 }); if (glow) { m.emissive = new T.Color('#ffffff'); m.emissiveMap = t; m.emissiveIntensity = glow; }
      W.add(K.geo(P, null, I, U), m, { refl: true, wide: true }); W.add(K.merge(fr), W.mat, { wide: true });
    };

    /* ── קהל: אנשים קטנים שקופצים. כל אחד בקצב שלו ── */
    W.crowdMat = G.propMat(V, { key: 'crowd', u: W.lmU, fp: W.lmGL, emis: LMA, grime: 0, v: 'float sd=fract(instanceMatrix[3].x*3.17+instanceMatrix[3].z*7.31);float jp=pow(max(0.,sin(uT*(5.+sd*3.)+sd*40.)),2.);transformed.y+=jp*.22;transformed.x+=sin(uT*2.+sd*30.)*.03;if(position.y>.72&&abs(position.x)>.13)transformed.y+=.10*jp;' });
    W.person = (function () { var g = null; return function () { if (g) return g; var lo = V.lvl < 2, n = lo ? 5 : 8, a = lo ? 3 : 5; g = K.merge([K.P(K.lathe(lo ? [[0.17, 0], [0.20, 0.42], [0, 0.64]] : [[0, 0], [0.17, 0.02], [0.20, 0.42], [0.14, 0.60], [0, 0.64]], n), '#ffffff', 0, 0, 0, { r: 0.9 }), K.P(K.sph(0.135, lo ? 5 : 9), '#e8b48c', 0, 0.76, 0, { r: 0.8 }), K.P(K.tube([[0.17, 0.52, 0], [0.24, 0.72, 0.03], [0.20, 0.98, 0.04]], 0.045, a), '#ffffff', 0, 0, 0, { r: 0.9 }), K.P(K.tube([[-0.17, 0.52, 0], [-0.24, 0.72, 0.03], [-0.20, 0.98, 0.04]], 0.045, a), '#ffffff', 0, 0, 0, { r: 0.9 })]); return g; }; })();
    W.fans = [];
    W.stand = function (f, side, len, rows, st) {             // יציע: מדרגות, גג, ופס צבע קדימה
      var off = side * (W2 + 7.2), p = TK.at(f, off), dep = rows * 0.92 + 1.4, far = TK.at(f, side * (W2 + 7.2 + dep)); if (!W.free(p.x, p.y, 1.2) || !W.free(far.x, far.y, 2)) return false; if (!W.claim((p.x + far.x) / 2, (p.y + far.y) / 2, Math.max(len, dep) * 0.55)) return false;
      var L = [], i, rot = -p.a + (side > 0 ? 0 : Math.PI);     // z חיובי = הרחק מהמסלול
      for (i = 0; i < rows; i++) L.push(K.P(K.box(len, 0.5 + i * 0.46, 0.92, 0.03), i % 2 ? st.a : st.b, 0, (0.5 + i * 0.46) / 2, i * 0.92, { r: 0.8 }), K.P(K.box(len - 0.4, 0.09, 0.42, 0.03), st.seat, 0, 0.54 + i * 0.46, i * 0.92 + 0.16, { r: 0.6 }));
      L.push(K.P(K.box(len + 0.3, 1.05, 0.12, 0.03), st.front, 0, 0.62, -0.72, { r: 0.5, e: st.fe || 0 }), K.P(K.box(len + 0.3, 0.07, 0.16, 0.02), st.trim, 0, 1.18, -0.72, { e: st.te || 0, r: 0.4 }));
      var bk = 0.5 + rows * 0.46; L.push(K.P(K.box(len + 0.3, bk + 3.4, 0.16, 0.03), st.a, 0, (bk + 3.4) / 2, rows * 0.92 + 0.1, { r: 0.8 }));
      if (st.roof) { L.push(K.P(K.box(len + 1.4, 0.18, dep + 1.6, 0.06), st.roof, 0, bk + 3.7, rows * 0.46 - 0.6, { rx: 0.10, r: 0.5 }), K.P(K.box(len + 1.4, 0.10, 0.12, 0.03), st.trim, 0, bk + 3.55 + (dep + 1.6) * 0.05, rows * 0.46 - 0.6 - (dep + 1.6) / 2, { e: st.te || 0 })); for (i = 0; i <= 3; i++) L.push(K.P(K.cyl(0.07, 0.07, bk + 3.4, 8), '#4a4d5c', -len / 2 + 0.3 + i * (len - 0.6) / 3, (bk + 3.4) / 2, rows * 0.92 - 0.2, { r: 0.4, m: 0.7 })); }
      var g = K.merge(L); g.rotateY(rot); g.translate(p.x, 0, p.y); W.add(g, W.mat, { refl: !!st.te, wide: true });
      var c = Math.cos(rot), s = Math.sin(rot); for (i = 0; i < rows; i++) for (var x = -len / 2 + 0.5; x < len / 2 - 0.3; x += 0.62) { if (rnd() > 0.84 * Q.dens + 0.1) continue; var lx = x + (rnd() - 0.5) * 0.2, lz = i * 0.92 - 0.12 + rnd() * 0.12; W.fans.push([p.x + lx * c + lz * s, 0.5 + i * 0.46, p.y - lx * s + lz * c, rot + Math.PI + (rnd() - 0.5) * 0.7, 0.92 + rnd() * 0.22]); }
      return true;
    };
    W.crowd = function (cols) { if (!W.fans.length) return; var m = K.inst(W.person(), W.crowdMat, W.fans, { cols: cols, cast: false }); scene.add(m); return m; };

    /* ── שער הזינוק: שלוש נורות אדומות וירוקה, לפי הספירה ── */
    W.gantry = function (st) {
      var p = TK.at(17 / N, 0), w = W2 + 4.4, h = 7.6, L = [], s, i;      // קצת אחרי משבצות הזינוק, כדי שהנורות יהיו מול העיניים
      for (s = -1; s <= 1; s += 2) { [[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]].forEach(function (q) { L.push(K.P(K.cyl(0.075, 0.075, h, 10), st.pole, q[0], h / 2, s * w + q[1], { r: 0.3, m: 0.8 })); }); for (i = 0; i < 7; i++) L.push(K.P(K.box(0.05, 1.28, 0.05, 0.01), st.pole, 0.42, 0.7 + i * 0.93, s * w, { rx: i % 2 ? 0.75 : -0.75, r: 0.3, m: 0.8 }), K.P(K.box(0.05, 1.28, 0.05, 0.01), st.pole, -0.42, 0.7 + i * 0.93, s * w, { rx: i % 2 ? -0.75 : 0.75, r: 0.3, m: 0.8 }), K.P(K.box(0.92, 0.05, 0.92, 0.01), st.pole, 0, 0.35 + i * 1.0, s * w, { r: 0.3, m: 0.8 })); L.push(K.P(K.box(1.7, 0.55, 1.7, 0.08), st.base, 0, 0.27, s * w, { r: 0.7 })); }
      L.push(K.P(K.box(0.95, 0.10, w * 2 + 0.9, 0.03), st.pole, 0, h - 0.05, 0, { r: 0.3, m: 0.8 }), K.P(K.box(0.95, 0.10, w * 2 + 0.9, 0.03), st.pole, 0, h - 1.95, 0, { r: 0.3, m: 0.8 }), K.P(K.box(0.62, 1.72, w * 2 - 1.2, 0.05), '#0b0c13', 0, h - 1.0, 0, { r: 0.35, m: 0.4 }));
      [-1, 1].forEach(function (q) { L.push(K.P(K.box(0.06, 0.05, w * 2 - 1.1, 0.02), st.trim, q * 0.33, h - 0.13, 0, { e: st.te }), K.P(K.box(0.06, 0.05, w * 2 - 1.1, 0.02), st.trim, q * 0.33, h - 1.87, 0, { e: st.te })); });
      // תיבת הנורות
      L.push(K.P(K.box(0.36, 0.86, 4.2, 0.08), '#0b0c13', -0.55, h - 2.45, 0, { r: 0.4 }));
      var g = K.merge(L); g.rotateY(-p.a); g.translate(p.x, 0, p.y); W.add(g, W.mat, { refl: true, wide: true });
      // הכיתוב על המסך
      var c = document.createElement('canvas'); c.width = 2048; c.height = 192; var q = c.getContext('2d', { willReadFrequently: true }); q.fillStyle = '#05060c'; q.fillRect(0, 0, 2048, 192); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '900 126px GM, Arial Black'; q.fillStyle = st.ink || '#ffffff'; q.fillText('1V1', 1024, 100); q.fillStyle = st.trim; for (i = 0; i < 14; i++) { q.globalAlpha = 1 - i * 0.068; [-1, 1].forEach(function (s) { var x = 1024 + s * (300 + i * 46); q.beginPath(); q.moveTo(x, 50); q.lineTo(x - s * 24, 50); q.lineTo(x + s * 6, 142); q.lineTo(x + s * 30, 142); q.fill(); }); }
      var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; var sm = new T.MeshBasicMaterial({ map: t, color: new T.Color(st.sk || 1.5, st.sk || 1.5, st.sk || 1.5), toneMapped: false });
      [-1, 1].forEach(function (s) { var b = new T.Mesh(new T.PlaneGeometry(w * 2 - 1.4, 1.62), sm); b.position.set(p.x + Math.cos(p.a) * s * 0.325, h - 1.0, p.y + Math.sin(p.a) * s * 0.325); b.rotation.y = -p.a + s * Math.PI / 2; b.layers.enable(1); scene.add(b); });
      W.lamps = [0, 1, 2, 3].map(function (i) { var m = new T.Mesh(K.cyl(0.30, 0.30, 0.12, 24, 0.03), new T.MeshBasicMaterial({ color: '#1a0508', toneMapped: false })), z = (i - 1.5) * 0.98; m.rotation.z = Math.PI / 2; var o = new T.Group(); m.position.set(-0.76, h - 2.45, z); o.add(m); o.position.set(p.x, 0, p.y); o.rotation.y = -p.a; m.layers.enable(1); scene.add(o); return m.material; });
      W.claim(p.x, p.y, 3);
    };
    W.setLamps = function (left, phase) { if (!W.lamps) return; W.lamps.forEach(function (m, i) { var go = phase === 'play' || phase === 'over', on = go || (phase === 'count' && left < 3000 - i * 1000 + 40); if (go) m.color.setRGB(0.2, 5, 0.9); else if (on && i < 3) m.color.setRGB(6, 0.25, 0.2); else m.color.setRGB(0.05, 0.012, 0.016); }); };

    /* ── הדברים שאוספים: תאי אנרגיה, קופסאות מגן, מלכודות ── */
    W.steps.push(function () {
      var P = [], i; for (i = 0; i < 2; i++) P.push(K.P(new T.OctahedronGeometry(0.44, 0), '#8ff4ff', 0, 0, 0, { s: i ? [0.62, 0.95, 0.62] : [0.9, 1.45, 0.9], e: i ? 5 : 0.7, r: 0.1 })); W.orbG = K.merge([P[1]]); W.orbS = K.merge([P[0]]);
      W.orbM = new T.MeshBasicMaterial({ color: new T.Color(1.2, 4.6, 6), toneMapped: false }); W.orbSh = new T.MeshPhysicalMaterial({ color: '#5fe9ff', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, envMapIntensity: 2, depthWrite: false, emissive: '#1ab8e6', emissiveIntensity: 0.6 });
      var rg = K.merge([K.P(K.tor(0.74, 0.028, 6, 40), '#ffffff', 0, 0, 0, {}), K.P(K.tor(0.90, 0.016, 5, 40), '#ffffff', 0, 0, 0, { rx: 1.2 })]), rm = new T.MeshBasicMaterial({ color: new T.Color(0.5, 2.4, 3.2), toneMapped: false });
      W.orbs = TR.orbs.map(function (o) { var p = TK.at(o[0], o[1]), g = new T.Group(), a = new T.Mesh(W.orbG, W.orbM), b = new T.Mesh(W.orbS, W.orbSh), c = new T.Mesh(rg, rm); b.renderOrder = 54; g.add(a, b, c); [a, c].forEach(function (m) { m.layers.enable(1); }); g.userData.ring = c; g.userData.core = a; g.userData.shell = b; g.position.set(p.x, 1.25, p.y); scene.add(g); return g; });
      var fr = []; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { fr.push(K.P(K.box(1.7, 0.09, 0.09, 0.02), '#efe6ff', 0, s[0] * 0.82, s[1] * 0.82, { r: 0.2, m: 0.9 }), K.P(K.box(0.09, 1.7, 0.09, 0.02), '#efe6ff', s[0] * 0.82, 0, s[1] * 0.82, { r: 0.2, m: 0.9 }), K.P(K.box(0.09, 0.09, 1.7, 0.02), '#efe6ff', s[0] * 0.82, s[1] * 0.82, 0, { r: 0.2, m: 0.9 })); [-1, 1].forEach(function (z) { fr.push(K.P(K.box(0.24, 0.24, 0.24, 0.05), '#b78bff', s[0] * 0.82, s[1] * 0.82, z * 0.82, { r: 0.25, m: 0.5, e: 0.9 })); }); });
      // מגן קטן בתוך הקובייה
      var sh = K.extrude([[0, 0.52], [0.40, 0.38], [0.38, -0.05], [0.22, -0.36], [0, -0.54], [-0.22, -0.36], [-0.38, -0.05], [-0.40, 0.38]], 0.18, 0.04); fr.push(K.P(sh, '#9fe8ff', 0, 0, 0, { e: 2.2, r: 0.3 }));
      var bg = K.merge(fr), gl = new T.MeshPhysicalMaterial({ color: '#b78bff', transparent: true, opacity: 0.20, roughness: 0.04, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.8 });
      W.boxes = TR.boxes.map(function (o) { var p = TK.at(o[0], o[1]), g = new T.Group(), f = new T.Mesh(bg, W.mat), c = new T.Mesh(K.box(1.58, 1.58, 1.58, 0.05), gl); f.castShadow = true; f.layers.enable(1); c.renderOrder = 54; g.add(f, c); g.position.set(p.x, 1.6, p.y); g.visible = false; scene.add(g); return g; });
      var tp = [K.P(K.sph(0.42, 18), '#20212b', 0, 0, 0, { r: 0.3, m: 0.8 }), K.P(K.tor(0.43, 0.05, 6, 26), '#ffffff', 0, 0, 0, { rx: Math.PI / 2, e: 3 })]; [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.6, 0.7], [-0.7, 0.6, 0.7], [0.7, 0.6, -0.7], [-0.7, 0.6, -0.7], [0, 1, 0], [0.7, -0.5, 0], [-0.7, -0.5, 0]].forEach(function (d) { var g = K.cone(0.10, 0.36, 8); g.translate(0, 0.52, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(d[0], d[1], d[2]).normalize())); tp.push(K.P(g, '#c9ccd8', 0, 0, 0, { r: 0.22, m: 1 })); });
      W.trapG = K.merge(tp);
    });

    M.build(W, E);
    W.steps.push(function () { W.bakeLights(); });
    /* השמש/הירח והצל: אזור צל סביב המכונית, שזז בקפיצות של פיקסל כדי שלא ירצד */
    W.sunSetup = function () {
      var sd = new T.Vector3(th.sun[0], th.sun[1], th.sun[2]).normalize(), L = W.sun = new T.DirectionalLight(th.sunCol, th.sunK), R = 44, n = V.q.shadow; L.castShadow = true; L.shadow.mapSize.set(n, n); L.shadow.bias = -0.00035; L.shadow.normalBias = 0.05; L.shadow.radius = n > 2000 ? 1.6 : 1.1; var c = L.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 420; c.updateProjectionMatrix(); scene.add(L, L.target);
      var r = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), sd).normalize(), u = new T.Vector3().crossVectors(sd, r).normalize(), v = new T.Vector3();
      W.sunDir = sd; W.focus = function (x, y) { v.set(x, 0, y); var px = 2 * R / L.shadow.mapSize.x, a = v.dot(r), b = v.dot(u), da = Math.round(a / px) * px - a, db = Math.round(b / px) * px - b; v.addScaledVector(r, da).addScaledVector(u, db); L.target.position.copy(v); L.position.copy(v).addScaledVector(sd, 200); L.target.updateMatrixWorld(); L.updateMatrixWorld(); };
      W.focus(CX[0], CZ[0]);
    };
    return W;
  };
})();
