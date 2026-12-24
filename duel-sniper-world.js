/* ============================================================
   1v1 סנייפר: הכלים שבונים עולם מתוך המפה. הצורה (רצפה, קירות, במות, רמפות, ארגזים) מגיעה מ-duel-shared.js,
   אותו דבר בדיוק שהשרת בודק. כאן רק מה שרואים. ארבע המפות עצמן ב-duel-sniper-maps.js.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx) return;
  var G = D.gfx, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, smooth = G.smooth, sin = Math.sin, cos = Math.cos, hypot = Math.hypot;
  var MAPS = G.sniperMaps = {};                               // sun / sky / lava / maze: { th: צבעים ואור, build: שלבי הבנייה }

  /* E = { T, V, K, M, S, scene, spec } */
  G.sniperWorld = function (E) {
    var T = E.T, V = E.V, K = E.K, P = K.P, M = E.M, S = E.S, scene = E.scene, SN = S.SN, N = M.N, DEF = MAPS[M.key], th = DEF.th, maze = M.key === 'maze', Q = V.q; S.snBuild(M);
    var W = { T: T, V: V, K: K, M: M, S: S, SN: SN, N: N, scene: scene, th: th, Q: Q, lo: V.lvl < 2, spec: !!E.spec, tick: [], tick2: [], steps: [], hideTop: [], topOnly: [], lights: [], tex: {}, rnd: S.rng(7000 + M.key.charCodeAt(0) * 31 + M.key.charCodeAt(1)) }, rnd = W.rnd, i;

    /* ── המפה ── */
    function flat(c) { return c === '.' || c === '=' ? 0 : /[1-3]/.test(c) ? +c / 2 : null; }
    W.ch = function (x, y) { return x < 0 || y < 0 || x >= N || y >= N ? (maze ? '#' : '~') : M.rows[y].charAt(x); };
    W.h = function (x, z) { return S.snH(M, x, z); };
    W.under = function (x, y) { var c = W.ch(x, y), h = M.H[y * N + x]; return c === 'X' ? h - 0.86 : c === 'o' ? h - 0.46 : c === '#' ? 0 : h; };      // על איזה גובה עומד הארגז
    W.base = function (x, y) { var c = W.ch(x, y); return c === '.' || c === '=' ? 0 : /[1-3]/.test(c) ? +c / 2 : c === 'X' || c === 'o' ? Math.round(W.under(x, y) * 2) / 2 : -1; };      // הבמה שמתחת (ארגז שליד במה עומד עליה)
    W.each = function (set, fn) { for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var c = W.ch(x, y); if (set.indexOf(c) >= 0) fn(x, y, c, W.hash(x, y)); } };
    W.hash = function (a, b, c) { var h = sin(a * 127.1 + b * 311.7 + (c || 0) * 74.7) * 43758.5453; return h - Math.floor(h); };
    var bb = W.bb = { x0: 0, x1: N, y0: 0, y1: N, cx: N / 2, cy: N / 2, r: N * 0.72 };
    var land = []; W.each('.123^v<>=Xo#', function (x, y) { land.push(x, y); });
    W.dist = function (x, z) { var m = 1e9; for (var i = 0; i < land.length; i += 2) { var a = Math.max(land[i] - x, 0, x - land[i] - 1), b = Math.max(land[i + 1] - z, 0, z - land[i + 1] - 1), d = a * a + b * b; if (d < m) m = d; } return Math.sqrt(m); };
    // רעש חלק למעבד
    var pn = S.rng(4242), PT = new Float32Array(65536); for (i = 0; i < 65536; i++) PT[i] = pn();
    W.noise = function (x, y) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var h = function (a, b) { return PT[((a * 73 + b * 199 + a * b * 7) % 65536 + 65536) % 65536]; }; return mix(mix(h(ix, iy), h(ix + 1, iy), fx), mix(h(ix, iy + 1), h(ix + 1, iy + 1), fx), fy); };
    W.fbm = function (x, y, o) { var s = 0, a = 0.5; for (var i = 0; i < (o || 4); i++) { s += a * W.noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; };
    var taken = []; W.claim = function (x, y, r) { for (var i = 0; i < taken.length; i++) { var q = taken[i]; if (hypot(q[0] - x, q[1] - y) < q[2] + r) return false; } taken.push([x, y, r]); return true; };
    // מקומות מחוץ לאזור המשחק: מרחק מהיבשה בין a ל-b, ורווח r בין הדברים
    W.outside = function (n, a, b, r) { var out = [], t = 0; while (out.length < n && t++ < n * 60) { var an = rnd() * TAU, R = N * 0.3 + rnd() * (N * 0.5 + b), x = N / 2 + cos(an) * R, z = N / 2 + sin(an) * R, d = W.dist(x, z); if (d < a || d > b || !W.claim(x, z, r)) continue; out.push([x, z, d]); } return out; };
    W.add = function (g, mat, o) { o = o || {}; var m = g.isObject3D ? g : new T.Mesh(g, mat); m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; if (o.order) m.renderOrder = o.order; if (o.wide !== false) m.frustumCulled = false; if (o.refl) m.layers.enable(1); (o.to || scene).add(m); return m; };
    W.flatGeo = function (g) { return g; };

    /* ═════════ אור אפוי ═════════
       לכל משבצת רשת קטנה של נקודות: כמה שמיים רואים משם (הצללה רכה ליד קירות וארגזים), כמה זוהר מגיע מהתהום (לבה, ים),
       והאור הצבעוני של המנורות, עם צל אמיתי של הקירות. כל משבצת לבד בטקסטורה, אז שום דבר לא דולף דרך קיר. */
    var PP = V.lvl >= 2 ? 14 : 8, NP = PP + 1, SZ = N * NP, HR = 8, HM = 4, HW = (N + HM * 2) * HR, HG = new Float32Array(HW * HW), VA = new Uint8Array(SZ * SZ * 4), VL = new Uint8Array(SZ * SZ * 4);
    function dt(a) { var t = new T.DataTexture(a, SZ, SZ, T.RGBAFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
    VA.fill(255); W.visU = { tVA: { value: dt(VA) }, tVL: { value: dt(VL) }, uVA: { value: new T.Vector4(N, PP, th.lightK || 4, th.glowY || 0.75) }, uGl: { value: new T.Color(th.glow || '#000000').multiplyScalar(th.glowK || 0) }, uAm: { value: th.aoMin === undefined ? 0.16 : th.aoMin }, uMF: { value: new T.Vector4(0, -99, 0, 0) }, uMC: { value: new T.Color('#ffc27a') } };
    W.light = function (x, y, z, r, col, k) { W.lights.push([x, y, z, r, new T.Color(col), k === undefined ? 1 : k]); };
    W.visGL = 'uniform sampler2D tVA,tVL;uniform vec4 uVA,uMF;uniform vec3 uGl,uMC;uniform float uAm;vec2 vaUV(vec3 w,vec3 n){vec2 p=clamp(w.xz+n.xz*.07,vec2(.0005),vec2(uVA.x-.0005));vec2 t=floor(p);return(t*(uVA.y+1.)+.5+(p-t)*uVA.y)/(uVA.x*(uVA.y+1.));}' +
      'float aoOf(vec4 v,vec3 n,float y){float hf=v.b*4.-1.;float k=clamp((y-hf)/1.2,0.,1.);float wl=mix(v.r*.74,mix(v.r,1.,.6),k);float a=mix(wl,v.r,smoothstep(.35,.8,n.y));if(y<-.03)a=mix(a,.42,clamp(-y*.6,0.,1.));return mix(uAm,1.,a);}' +
      // האור הצבעוני + הזוהר מלמטה + הבזק של ירייה
      'vec3 litOf(vec4 v,vec3 w,vec3 n){vec3 c=texture2D(tVL,vaUV(w,n)).rgb;c=c*c*uVA.z*mix(1.,.72,clamp((w.y-v.b*4.+1.)/2.,0.,1.));float g=v.g*v.g*exp(-max(w.y,0.)*uVA.w)*(1.-.45*max(n.y,0.))+step(w.y,-.03)*smoothstep(0.,-1.1,w.y)*1.3;c+=uGl*g;vec3 d=uMF.xyz-w;float l=dot(d,d);c+=uMC*uMF.w*max(0.,.25+.75*dot(n,d)/sqrt(l+.01))/(.35+l);return c;}';
    var MARCH = [0.09, 0.19, 0.31, 0.46, 0.66, 0.93, 1.3, 1.8, 2.5, 3.4], DIRS = V.lvl >= 2 ? 16 : 10, WG = MARCH.map(function (d, j) { return (d - (j ? MARCH[j - 1] : 0)) * Math.exp(-d * (th.glowFall || 1.1)); }), WS = WG.reduce(function (a, b) { return a + b; }, 0);
    function hg(x, z) { var a = Math.floor((x + HM) * HR), b = Math.floor((z + HM) * HR); return a < 0 || b < 0 || a >= HW || b >= HW ? (maze ? 1.9 : -9) : HG[b * HW + a]; }
    W.bakeVis = function (st) {
      st.push(function () { for (var b = 0; b < HW; b++) for (var a = 0; a < HW; a++) { var x = (a + 0.5) / HR - HM, z = (b + 0.5) / HR - HM; HG[b * HW + a] = maze && (x < 0 || z < 0 || x >= N || z >= N) ? -9 : W.h(x, z); } });
      var DX = [], DZ = []; for (i = 0; i < DIRS; i++) { DX.push(cos((i + 0.37) / DIRS * TAU)); DZ.push(sin((i + 0.37) / DIRS * TAU)); }
      function row(ty) {
        var L = W.lights, c = new Float32Array(3);
        for (var tx = 0; tx < N; tx++) for (var b = 0; b <= PP; b++) for (var a = 0; a <= PP; a++) {
          var ch = W.ch(tx, ty), x = clamp(tx + a / PP, tx + 0.004, tx + 0.996), z = clamp(ty + b / PP, ty + 0.004, ty + 0.996), h = ch === '~' ? 0 : W.h(x, z), s = 0, g = 0, q = ((ty * NP + b) * SZ + tx * NP + a) * 4;
          for (var d = 0; d < DIRS; d++) { var m = 0; for (var j = 0; j < 10; j++) { var r = MARCH[j], e = hg(x + DX[d] * r, z + DZ[d] * r); if (e < -5) { if (m < 0.35) g += WG[j] * (1 - m * 2.8); } else { var t = (e - h) / r; if (t > m) m = t; } } s += 1 / (1 + m * m); }
          VA[q] = Math.round(clamp(s / DIRS, 0, 1) * 255); VA[q + 1] = Math.round(clamp(Math.sqrt(g / DIRS / WS), 0, 1) * 255); VA[q + 2] = Math.round(clamp((h + 1) / 4, 0, 1) * 255);
          c[0] = c[1] = c[2] = 0;
          for (var l = 0; l < L.length; l++) {
            var A = L[l], dx = A[0] - x, dz = A[2] - z, dd = dx * dx + dz * dz; if (dd > A[3] * A[3]) continue; var f = Math.sqrt(dd) / A[3], k = Math.pow(1 - f, 1.8) * A[5], vis = 0;
            for (var o = 0; o < 3; o++) { var lx = A[0] + cos(o * 2.094) * 0.13, lz = A[2] + sin(o * 2.094) * 0.13, ok = 1; for (var n = 1; n < 8; n++) { var u = n / 8; if (hg(x + (lx - x) * u, z + (lz - z) * u) > h + 0.03 + (A[1] - h) * u) { ok = 0; break; } } vis += ok; }
            k *= vis / 3; c[0] += A[4].r * k; c[1] += A[4].g * k; c[2] += A[4].b * k;
          }
          VL[q] = Math.round(clamp(Math.sqrt(c[0]), 0, 1) * 255); VL[q + 1] = Math.round(clamp(Math.sqrt(c[1]), 0, 1) * 255); VL[q + 2] = Math.round(clamp(Math.sqrt(c[2]), 0, 1) * 255); VL[q + 3] = 255;
        }
      }
      for (var y = 0; y < N; y++) st.push(row.bind(null, y)); st.push(function () { W.visU.tVA.value.needsUpdate = W.visU.tVL.value.needsUpdate = true; });
    };
    // כמה אור יש בנקודה (לדמויות ולרובה)
    W.shade = function (x, z) { x = clamp(x, 0, N - 0.001); z = clamp(z, 0, N - 0.001); var tx = Math.floor(x), ty = Math.floor(z), q = ((ty * NP + Math.round((z - ty) * PP)) * SZ + tx * NP + Math.round((x - tx) * PP)) * 4, f = function (v) { v /= 255; return v * v * (th.lightK || 4); }; return { ao: VA[q] / 255, g: Math.pow(VA[q + 1] / 255, 2), r: f(VL[q]), gr: f(VL[q + 1]), b: f(VL[q + 2]) }; };
    W.sunny = function (x, y, z) { var s = th.sun, l = hypot(s[0], s[2]); return S.snTrace(M, x, z, y, Math.atan2(s[2], s[0]), Math.atan2(s[1], l), 7).side === -1 ? 1 : 0; };

    /* ═════════ חומרים ═════════ */
    var AOF = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(1.,gAO,.8);'); };
    var LITE = 'totalEmissiveRadiance+=diffuseColor.rgb*litOf(gV,vWP,gW)*(1.-metalnessFactor*.55);', GW = 'gW=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);\n#ifdef DOUBLE_SIDED\nif(!gl_FrontFacing)gW=-gW;\n#endif\ngV=visAt_(vWP,gW);gAO=aoOf(gV,gW,vWP.y);', GP = W.visGL + 'vec4 visAt_(vec3 w,vec3 n){return texture2D(tVA,vaUV(w,n));}vec3 gW;vec4 gV;float gAO;';
    W.GP = GP; W.GW = GW; W.LITE = LITE; W.AOF = AOF; W.lmU = W.visU;
    // דגמים שנבנו בקוד (צבע לכל חלק)
    W.mat = G.propMat(V, { key: 'sn', u: W.visU, fp: GP, map: GW, emis: LITE, done: AOF, grime: 0.24 });
    W.propMat = function (o) { return G.propMat(V, { key: 'sn' + o.key, u: Object.assign({}, W.visU, o.u || {}), fp: GP + (o.fp || ''), map: GW + (o.map || ''), emis: LITE + (o.emis || ''), v: o.v, vp: o.vp, vn: o.vn, done: AOF, grime: o.grime === undefined ? 0.24 : o.grime, mat: o.mat }); };
    // משטחים גדולים: מרקם לפי המיקום בעולם, בלי תפרים, לפי הכיוון של המשטח
    W.surf = function (tx, tile, o) {
      o = o || {}; var m = new T.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, o.mat || {}));
      return G.patch(m, { key: 'snS' + (o.key || ''), u: Object.assign({ tC: { value: tx.map }, tNo: { value: tx.normalMap }, tO: { value: tx.orm }, tGr: { value: V.grunge }, uS: { value: 1 / tile }, uNk: { value: o.nk === undefined ? 1 : o.nk }, uTint: { value: new T.Color(o.tint || '#ffffff') } }, W.visU, o.u || {}), vp: o.vp, v: o.v,
        fp: 'uniform sampler2D tC,tNo,tO,tGr;uniform float uS,uNk;uniform vec3 uTint;' + G.NOISE + GP + 'vec2 gA,gX,gY;vec3 gOr,gN1;int gI;float gB;vec4 tg(sampler2D t,vec2 u,float k){return textureGrad(t,u,gX*k,gY*k);}' + (o.fp || ''),
        map: GW + '{vec3 aN=abs(gW),dX=dFdx(vWP)*uS,dY=dFdy(vWP)*uS,q=vWP*uS;if(aN.y>.62){gI=1;gA=q.xz;gX=dX.xz;gY=dY.xz;}else if(aN.x>aN.z){gI=0;gA=q.zy;gX=dX.zy;gY=dY.zy;}else{gI=2;gA=q.xy;gX=dX.xy;gY=dY.xy;}}vec3 tc=tg(tC,gA,1.).rgb;gOr=tg(tO,gA,1.).rgb;gN1=tg(tNo,gA,1.).xyz*2.-1.;gB=texture2D(tGr,(vWP.xz+vWP.y*.37)*.043+.3).r;tc*=uTint*(.80+.42*gB);' + (o.map || '') + 'diffuseColor.rgb=tc;',
        rough: 'roughnessFactor=gOr.g;' + (o.rough || ''), metal: 'metalnessFactor=gOr.b;' + (o.metal || ''),
        normal: '{vec3 n1=gN1;n1.xy*=uNk;vec3 wn=gI==1?vec3(gW.x+n1.x,gW.y,gW.z+n1.y):gI==0?vec3(gW.x,gW.y+n1.y,gW.z+n1.x):vec3(gW.x+n1.x,gW.y+n1.y,gW.z);' + (o.nrm || '') + 'normal=normalize((viewMatrix*vec4(normalize(wn),0.)).xyz);}', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*litOf(gV,vWP,gW)*(1.-metalnessFactor*.55)*mix(.7,1.,gOr.r);' + (o.emis || ''), done: AOF });
    };
    // מרקם לפי הפריסה של הדגם (קרשים, בד): עם צבע לכל חלק
    W.cloth = function (tx, k, o) {
      o = o || {}; var m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, o.mat || {}));
      return G.patch(m, { key: 'snC' + (o.key || ''), u: Object.assign({ tC: { value: tx.map }, tNo: { value: tx.normalMap }, tO: { value: tx.orm }, uS: { value: k } }, W.visU, o.u || {}), vp: 'attribute vec3 aM;varying vec3 vM;varying vec2 vU;' + (o.vp || ''), v: 'vM=aM;vU=uv;' + (o.v || ''),
        fp: 'varying vec3 vM;varying vec2 vU;uniform sampler2D tC,tNo,tO;uniform float uS;' + GP + 'vec3 gOr;' + (o.fp || ''), map: GW + 'vec3 tc=texture2D(tC,vU*uS).rgb;gOr=texture2D(tO,vU*uS).rgb;diffuseColor.rgb*=tc*2.;' + (o.map || ''), rough: 'roughnessFactor=clamp(vM.x*mix(.7,1.25,gOr.g),.05,1.);', metal: 'metalnessFactor=vM.y;',
        normal: '{vec3 n1=texture2D(tNo,vU*uS).xyz*2.-1.;vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);vec3 Nn=normalize(normal),q1p=cross(q1,Nn),q0p=cross(Nn,q0);vec3 TT=q1p*s0.x+q0p*s1.x,BB=q1p*s0.y+q0p*s1.y;float dm=max(dot(TT,TT),dot(BB,BB)),sc=dm==0.?0.:inversesqrt(dm);normal=normalize(TT*sc*n1.x*' + (o.nk || 1).toFixed(2) + '+BB*sc*n1.y*' + (o.nk || 1).toFixed(2) + '+Nn*n1.z);}', emis: LITE + 'totalEmissiveRadiance+=vColor.rgb*vM.z;' + (o.emis || ''), done: AOF });
    };

    /* ═════════ קווי המתאר ═════════
       לולאות סביב קבוצה של משבצות. הכיוון: עם השעון, כך שהצד החיצוני הוא (dz, -dx). */
    W.loops = function (test) {
      var E = {}, out = [], x, y, k; function put(a, b, c, d) { var q = a + ',' + b; (E[q] = E[q] || []).push([a, b, c, d]); }
      for (y = -1; y <= N; y++) for (x = -1; x <= N; x++) if (test(x, y)) { if (!test(x, y - 1)) put(x, y, x + 1, y); if (!test(x + 1, y)) put(x + 1, y, x + 1, y + 1); if (!test(x, y + 1)) put(x + 1, y + 1, x, y + 1); if (!test(x - 1, y)) put(x, y + 1, x, y); }
      for (k in E) while (E[k].length) {
        var e = E[k].pop(), L = [e], st = e[0] + ',' + e[1], g = 0;
        while (g++ < 4000) { var l = L[L.length - 1], q = l[2] + ',' + l[3]; if (q === st) break; var c = E[q]; if (!c || !c.length) break; var dx = l[2] - l[0], dz = l[3] - l[1], best = 0; c.forEach(function (n, j) { var ex = n[2] - n[0], ez = n[3] - n[1]; if (ex === -dz && ez === dx) best = j; }); L.push(c.splice(best, 1)[0]); }
        var pts = []; L.forEach(function (n, j) { var p = L[(j + L.length - 1) % L.length]; if (n[2] - n[0] !== p[2] - p[0] || n[3] - n[1] !== p[3] - p[1]) pts.push([n[0], n[1]]); }); out.push(pts);
      }
      return out;
    };
    // נקודות לאורך לולאה: { x, z, nx, nz, s }. פינה בולטת מעוגלת ברדיוס b, step = מרחק בין נקודות (0 = רק בפינות)
    W.path = function (loop, b, step, seg) {
      var out = [], n = loop.length, s = 0, i, j; seg = seg || 2;
      function push(x, z, nx, nz) { var l = out[out.length - 1]; if (l) s += hypot(x - l.x, z - l.z); out.push({ x: x, z: z, nx: nx, nz: nz, s: s }); }
      for (i = 0; i < n; i++) {
        var p = loop[(i + n - 1) % n], c = loop[i], q = loop[(i + 1) % n], l0 = hypot(c[0] - p[0], c[1] - p[1]), l1 = hypot(q[0] - c[0], q[1] - c[1]), d0 = [(c[0] - p[0]) / l0, (c[1] - p[1]) / l0], d1 = [(q[0] - c[0]) / l1, (q[1] - c[1]) / l1], n0 = [d0[1], -d0[0]], n1 = [d1[1], -d1[0]], conv = d0[0] * d1[1] - d0[1] * d1[0] > 0;
        if (conv) { var cx = c[0] - (n0[0] + n1[0]) * b, cz = c[1] - (n0[1] + n1[1]) * b, a0 = Math.atan2(n0[1], n0[0]); for (j = 0; j <= seg; j++) { var a = a0 + j / seg * PI / 2; push(cx + cos(a) * b, cz + sin(a) * b, cos(a), sin(a)); } }
        else { var e = 0.004; push(c[0] - d0[0] * e, c[1] - d0[1] * e, n0[0] + n1[0] * 0.98, n0[1] + n1[1] * 0.98); push(c[0] + d1[0] * e, c[1] + d1[1] * e, n0[0] * 0.98 + n1[0], n0[1] * 0.98 + n1[1]); out[out.length - 2].cn = n0; out[out.length - 1].cn = n1; }
        if (step) { var len = l1 - b * 2, m = Math.max(1, Math.round(len / step)); for (j = 1; j < m; j++) { var t = (b + len * j / m); push(c[0] + d1[0] * t, c[1] + d1[1] * t, n1[0], n1[1]); } }
      }
      var f = out[0]; push(f.x, f.z, f.nx, f.nz); out[out.length - 1].cn = f.cn; return out;
    };
    /* מותח פרופיל לאורך לולאות. prof = [[החוצה, גובה], ...], faces[k] = { c, r, m, e } (לכל פאה). y0 = פונקציה או תוספת גובה */
    W.skin = function (paths, prof, faces) {
      var A = [], B = [], C = [], X = [], I = [], U = [], tc = new T.Color(), cache = {}; function col(c) { if (!cache[c]) { tc.set(c); cache[c] = [tc.r, tc.g, tc.b]; } return cache[c]; }
      paths.forEach(function (R) {
        for (var f = 0; f < prof.length - 1; f++) {
          var F = faces && faces[f]; if (faces && !F) continue; var a = prof[f], b = prof[f + 1], dn = b[0] - a[0], dy = b[1] - a[1], l = hypot(dn, dy) || 1, no = dy / l, ny = -dn / l, c = F ? col(F.c || '#ffffff') : [1, 1, 1];
          for (var k = 0; k < R.length - 1; k++) {
            var u = R[k], v = R[k + 1], o = A.length / 3; if (hypot(u.x - v.x, u.z - v.z) < 0.009 && u.cn && v.cn) continue;
            [[u, a], [u, b], [v, a], [v, b]].forEach(function (z) { var p = z[0], q = z[1], m = p.cn || [p.nx, p.nz]; A.push(p.x + p.nx * q[0], q[1], p.z + p.nz * q[0]); B.push(m[0] * no, ny, m[1] * no); C.push(c[0], c[1], c[2]); X.push(F && F.r !== undefined ? F.r : 0.7, F && F.m || 0, F && F.e || 0); U.push(p.s, q[1]); });
            I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
          }
        }
      });
      var g = K.geo(A, B, I, U); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(X), 3)); return g;
    };
    // משבצות שטוחות (או משופעות): test בוחר אילו, y = גובה או פונקציה(x, y) שמחזירה [שמאל-למעלה, ימין-למעלה, שמאל-למטה, ימין-למטה]
    W.tiles = function (test, yy, col) {
      var A = [], B = [], I = [], C = [], X = [], U = [], tc = new T.Color(col && col.c || '#ffffff');
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (test(W.ch(x, y), x, y)) { var h = typeof yy === 'function' ? yy(x, y) : yy; if (typeof h === 'number') h = [h, h, h, h]; var o = A.length / 3, gx = h[1] - h[0], gz = h[2] - h[0], l = hypot(gx, 1, gz); A.push(x, h[0], y, x + 1, h[1], y, x, h[2], y + 1, x + 1, h[3], y + 1); for (var k = 0; k < 4; k++) { B.push(-gx / l, 1 / l, -gz / l); C.push(tc.r, tc.g, tc.b); X.push(col && col.r || 0.8, col && col.m || 0, col && col.e || 0); } U.push(0, 0, 1, 0, 0, 1, 1, 1); I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
      if (!A.length) return null; var g = K.geo(A, B, I, U); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(X), 3)); return g;
    };
    /* מצוק סביב האי: שורות של נקודות מלמעלה למטה. prof = [[החוצה, גובה, כמה רעש], ...] */
    W.cliff = function (loops, prof, amp, sd, step) {
      return loops.map(function (L, li) {
        var R = W.path(L, 0.16, step || 0.2, 3), n = R.length - 1, len = R[n].s, rows = R.map(function (p, i) {
          var a = (i % n) / n * TAU, rr = len / TAU, u = cos(a) * rr + 40 + li * 13 + sd * 7, v = sin(a) * rr + 40 + sd * 3, nl = hypot(p.nx, p.nz) > 1.2 ? 0.75 : 1;
          return prof.map(function (q) { var w = q[2] * amp, m = (W.fbm(u * 1.15, v * 1.15 + q[1] * 1.3, 3) - 0.44) * 2, e = (W.noise(u * 4.1 + q[1] * 3, v * 4.1) - 0.5), o = q[0] + w * (m + e * 0.55); if (q[3]) o = Math.max(o, q[3]); return [p.x + p.nx * nl * o, q[1] + w * e * 0.35, p.z + p.nz * nl * o]; });
        });
        return K.grid(rows, { wrap: false });
      });
    };
    /* הרמפות: כל אחת עם מרכז, כיוון, רוחב, אורך וגבהים */
    W.ramps = (function () {
      var out = [], done = {}; W.each('^v<>', function (x, y, c) {
        if (done[x + ',' + y]) return; var r = M.ramp[y * N + x], d = r.d, x1 = x, y1 = y, same = function (a, b) { return W.ch(a, b) === c && !done[a + ',' + b]; };
        if (d[0]) { while (same(x1 + 1, y)) x1++; for (; ;) { var ok = true; for (var i = x; i <= x1; i++) if (!same(i, y1 + 1)) ok = false; if (!ok) break; y1++; } } else { while (same(x1 + 1, y) && M.ramp[y * N + x1 + 1].z0 === r.z0) x1++; for (; ;) { ok = true; for (i = x; i <= x1; i++) if (!same(i, y1 + 1)) ok = false; if (!ok) break; y1++; } }
        for (var a = x; a <= x1; a++) for (var b = y; b <= y1; b++) done[a + ',' + b] = 1; var p = M.ramp[y * N + x], q = M.ramp[y1 * N + x1], lo = Math.min(p.z0, q.z0), hi = Math.max(p.z1, q.z1), L = d[0] ? x1 - x + 1 : y1 - y + 1, wd = d[0] ? y1 - y + 1 : x1 - x + 1;
        out.push({ x: (x + x1 + 1) / 2, z: (y + y1 + 1) / 2, d: d, a: Math.atan2(d[1], d[0]), L: L, w: wd, lo: lo, hi: hi, tilt: Math.atan2(hi - lo, L) });
      }); return out;
    })();
    // מציב חלקים שנבנו לאורך X (מהנמוך לגבוה, מרכז ב-0) על הרמפה
    W.onRamp = function (r, list) { return list.map(function (g) { g.rotateY(-r.a); g.translate(r.x, 0, r.z); return g; }); };
    W.rampY = function (r, u) { return r.lo + (r.hi - r.lo) * (u / r.L + 0.5); };
    /* הגשרים: קבוצות של '=' עם כיוון ההליכה, ורשימת קצוות מעל התהום */
    W.bridges = (function () {
      var out = [], done = {}; W.each('=', function (x, y) {
        if (done[x + ',' + y]) return; var st = [[x, y]], t = [], b = { x0: x, x1: x, y0: y, y1: y }, vx = 0, vz = 0; done[x + ',' + y] = 1;
        while (st.length) { var p = st.pop(); t.push(p); b.x0 = Math.min(b.x0, p[0]); b.x1 = Math.max(b.x1, p[0]); b.y0 = Math.min(b.y0, p[1]); b.y1 = Math.max(b.y1, p[1]); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var a = p[0] + d[0], c = p[1] + d[1], k = W.ch(a, c); if (k === '=' && !done[a + ',' + c]) { done[a + ',' + c] = 1; st.push([a, c]); } if (k === '~') { if (d[0]) vx++; else vz++; } }); }
        out.push({ t: t, b: b, along: vx >= vz ? 'z' : 'x' });
      }); return out;
    })();
    // צדי הגשר מעל התהום: קטעים ישרים [x0, z0, x1, z1, nx, nz]
    W.rails = function (B) { var out = []; B.t.forEach(function (p) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { if (W.ch(p[0] + d[0], p[1] + d[1]) !== '~') return; var x = p[0], y = p[1]; out.push(d[0] === 1 ? [x + 1, y, x + 1, y + 1, 1, 0] : d[0] === -1 ? [x, y, x, y + 1, -1, 0] : d[1] === 1 ? [x, y + 1, x + 1, y + 1, 0, 1] : [x, y, x + 1, y, 0, -1]); }); }); return out; };
    // הקצוות של האיים מעל התהום (לעשב, אבנים, שרשראות): [x, z, nx, nz] כל step
    W.rim = function (step, jit) { var out = []; W.each('.123^v<>oX#', function (x, y) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { if (W.ch(x + d[0], y + d[1]) !== '~') return; for (var t = step / 2; t < 1; t += step) { var u = t + (rnd() - 0.5) * step * (jit || 0); out.push([x + (d[0] === 1 ? 1 : d[0] ? 0 : u), y + (d[1] === 1 ? 1 : d[1] ? 0 : u), d[0], d[1], W.ch(x, y)]); } }); }); return out; };

    /* מפת מרחק מהחוף לשולי המים והלבה */
    W.shoreTex = function () { var m = 18, n = 256, sz = N + m * 2, a = new Uint8Array(n * n); W.sdU = { tSd: { value: null }, uSd: { value: new T.Vector4(-m, -m, 1 / sz, 9) } }; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) a[j * n + i] = Math.round(clamp(W.dist((i + 0.5) / n * sz - m, (j + 0.5) / n * sz - m) / 9, 0, 1) * 255); var t = new T.DataTexture(a, n, n, T.RedFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; W.sdU.tSd.value = t; return t; };
    W.sdGL = 'uniform sampler2D tSd;uniform vec4 uSd;float shore(vec2 p){vec2 u=(p-uSd.xy)*uSd.z;float d=texture2D(tSd,u).r*uSd.w;vec2 e=max(vec2(0.),max(-u,u-1.));return d+length(e)/uSd.z;}';

    /* ── שמש וצל ── */
    W.sunSetup = function () {
      var sd = new T.Vector3().fromArray(th.sun).normalize(), L = W.sun = new T.DirectionalLight(th.sunCol, th.sunK), n = V.q.shadow, r = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), sd).normalize(), u = new T.Vector3().crossVectors(sd, r), c0 = new T.Vector3(N / 2, 0, N / 2), v = new T.Vector3(), b = [1e9, -1e9, 1e9, -1e9], c = L.shadow.camera;
      [0, 1].forEach(function (i) { [0, 1].forEach(function (j) { [-1.3, 2.6].forEach(function (y) { v.set(i ? N + 0.6 : -0.6, y, j ? N + 0.6 : -0.6).sub(c0); var p = v.dot(r), q = v.dot(u); b[0] = Math.min(b[0], p); b[1] = Math.max(b[1], p); b[2] = Math.min(b[2], q); b[3] = Math.max(b[3], q); }); }); });
      L.castShadow = th.sunShadow !== false; L.shadow.mapSize.set(n, n); L.shadow.bias = -0.0003; L.shadow.normalBias = 0.018; L.shadow.radius = n > 2000 ? 1.7 : 1.1; c.left = b[0]; c.right = b[1]; c.bottom = b[2]; c.top = b[3]; c.near = 1; c.far = 190; c.updateProjectionMatrix(); L.position.copy(c0).addScaledVector(sd, 95); L.target.position.copy(c0); scene.add(L, L.target); L.target.updateMatrixWorld(); L.updateMatrixWorld(); W.sunDir = sd;
      if (th.hemi) { var H = W.hemi = new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]); scene.add(H); }
    };
    if (G.outdoor) { W.TK = null; W.edge = function (x, z) { return W.dist(x, z); }; G.outdoor(W); }      // סלעים, הרים ושכבות סלע מהמירוץ
    // סלע עם שכבות, מואר כמו כל השאר
    W.stone = function (a, b, c, o) { o = o || {}; return W.strata(a, b, c, Object.assign({}, o, { key: 'sn' + (o.key || ''), fp: GP + (o.fp || ''), map: GW + (o.map || ''), emis: LITE + (o.emis || ''), done: AOF })); };
    DEF.build(W);
    return W;
  };
})();
