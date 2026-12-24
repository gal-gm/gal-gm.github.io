/* ============================================================
   1v1: בלוקים נופלים. רצפה של אבני ענק שמרחפת מעל ים של עננים, וכל אבן שנסדקת נשברת ונופלת. שני רובוטים, וקהל על אבנים מרחפות.
   החוקים, המקשים והרשת ב-duel-games2.js (blocksCore) ובשרת. כאן רק ציור. הלוח, הזווית והגודל על המסך כמו קודם.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.arena || !D.games || !D.three || !D.three.blocksCore) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, smooth = G.smooth, R = G.R, sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot;
  var W = 7, L = 9, NT = W * L, GRAV = 21, SEA = -11, CUT = 1.15;
  function hs(x, y) { var s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function ns(x, y) { var i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hs(i, j), hs(i + 1, j), f), mix(hs(i, j + 1), hs(i + 1, j + 1), f), g); }
  function fb(x, y, o) { var s = 0, a = 0.5; for (; o > 0; o--) { s += a * ns(x, y); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= 0.5; } return s; }
  function back(t) { var s = 1.70158; t -= 1; return t * t * ((s + 1) * t + s) + 1; }
  function angd(a, b) { return Math.atan2(sin(a - b), cos(a - b)); }

  G.game('blocks', function (ctx, T, ready, fail) {
    var spec = ctx.role === 'spec', C = null, winner = -1, stage = false, crash = null, base = null, cs = null, bKey = '', dtL = 0.016, fc = new T.PerspectiveCamera(32, 1, 0.5, 900), v1 = new T.Vector3(), v2 = new T.Vector3(); fc.__sh = true;
    var sg0 = ctx.role === 'guest' ? -1 : 1, SUN = [-0.60 * sg0, 0.62, -0.46 * sg0], SL = hypot(SUN[0], SUN[1], SUN[2]);
    var A = G.arena(ctx, T, { fov: 32, near: 0.3, far: 1500, ao: 0.34, aoFar: 70, live: true, cut: true, look: { exp: 0.95, bloom: 0.34, thr: 1.35, sat: 1.12, con: 1.06, vig: 0.24, tint: [1.01, 1, 0.985], lift: [0.004, 0.004, 0.012], ao: 0.85 }, parts: [1700, 1300],
      shift: function () { return C ? C.res() / 2 : 0; },
      // כל הלוח בתמונה, מאותה זווית ובאותו גודל כמו תמיד. בין הסיבובים המצלמה מתקרבת לרגע למי שנשאר
      fit: function (w, h) {
        var k = w + 'x' + h, i, it;
        if (k !== bKey) {
          bKey = k; cs = null; var res = C ? C.res() : 0, pad = 0.94 * (h - res) / h, yaw = A.sgn < 0 ? PI : 0, y2 = yaw + (spec ? 0.07 : 0), ti = 1.04, lo = 4, hi = 200; fc.aspect = w / h; fc.updateProjectionMatrix();
          v2.set(sin(y2) * cos(ti), sin(ti), cos(y2) * cos(ti));
          for (it = 0; it < 26; it++) { var d = (lo + hi) / 2, ok = true; fc.position.copy(v2).multiplyScalar(d); fc.lookAt(0, 0, 0); fc.updateMatrixWorld(); for (i = 0; i < 8; i++) { v1.set(i & 1 ? W / 2 + 0.25 : -W / 2 - 0.25, i & 4 ? 1.05 : -0.2, i & 2 ? L / 2 + 0.25 : -L / 2 - 0.25).project(fc); if (Math.abs(v1.x) > 0.96 || Math.abs(v1.y) > pad) ok = false; } if (ok) hi = d; else lo = d; }
          return base = [0, 0, 0, yaw, ti, hi, 32];
        }
        var v = base, sp = 4.2, s = C && C.st; if (crash && s && s.n && A.t - crash.t > 120 && A.t - crash.t < 1750) { var u = (A.t - crash.t) / 1000; v = [crash.sx * 0.8 + crash.x * 0.2, 0.25, crash.sz * 0.8 + crash.z * 0.2, base[3] + (crash.sx > 0 ? -1 : 1) * A.sgn * (0.22 + u * 0.1), 0.62, base[5] * 0.5, 32]; }
        if (!cs) cs = v; else cs = A.blend(cs, v, 1 - exp(-sp * dtL)); return cs;
      },
      idle: function (t) { var p = A.V.h() > A.V.w(), y = A.sgn < 0 ? PI : 0; if (spec) return [0, 0.2, 0, t * 0.08 + 0.5, 0.34, p ? 21 : 14.5, 42]; return [0, p ? 0.6 : 0.35, A.sgn * 1.6, y + 0.34 + sin(t * 0.23) * 0.5, 0.2 + 0.04 * sin(t * 0.19), p ? 11.5 : 7.4, 46]; },
      win: function (k) {
        var p = A.V.h() > A.V.w(), y = A.sgn < 0 ? PI : 0; if (!stage) { var c = crash || { x: 0, z: 0, sx: 0, sz: 0 }; return A.blend(overV || base, [mix(c.sx, c.x, 0.6), -0.4 - k * 0.8, mix(c.sz, c.z, 0.6), y + (c.x > 0 ? -1 : 1) * A.sgn * 0.3, 0.8, base[5] * 0.55, 34], G.ease(k / 0.8)); }
        var u = k - CUT; return [0, p ? 1.62 : 1.72, 0, y + 0.52 - u * 0.17, 0.055 + 0.02 * sin(u), (p ? 10.2 : 5.6) - Math.min(1, u) * 0.5, 44];
      } });
    var V = A.V, K = A.K, P = K.P, scene = A.scene, B = A.steps, WV = null, mats = {}, bots = [], cv = A.cv, overV = null, lo = A.lo, tex = {}, TU = null, tiles = null, chunks = null, bal = [], fans = [];
    scene.background = new T.Color('#9cc6f2'); scene.fog = new T.Fog('#c3e2fb', 60, 560);

    /* ═════════ אור, שמיים וחומרים ═════════ */
    B.push(function () {
      G.air(V, { sun: [SUN[0] / SL, SUN[1] / SL, SUN[2] / SL], glow: [0.20, 0.13, 0.05], fall: 0.002 });
      A.sky = G.sky(V, { sun: SUN, top: '#0a45c4', mid: '#3b95f2', hor: '#cfeaff', gnd: '#bfe0fa', sunC: [9, 6.8, 4.4], cover: 0.45, cscale: 0.6, cdens: 0.92, cLit: '#ffffff', cDark: '#a6bee2', midH: 0.3, glow: 0.42, disc: 0.028, discK: 8 }); scene.add(A.sky.mesh); A.free(A.sky.free);
      scene.environmentIntensity = 0.62; A.hemi = new T.HemisphereLight('#d6e8ff', '#a9c4f0', 0.78); scene.add(A.hemi);
      var s = A.sunL = new T.DirectionalLight('#ffe2b4', 4.2), c = s.shadow.camera; s.position.set(SUN[0] * 30, SUN[1] * 30, SUN[2] * 30); s.castShadow = true; s.shadow.mapSize.set(V.q.shadow, V.q.shadow); c.left = -7.6; c.right = 7.6; c.top = 7.6; c.bottom = -7.6; c.near = 5; c.far = 60; s.shadow.bias = -0.0005; s.shadow.normalBias = 0.02; scene.add(s);
      WV = A.waves(6, 1.2);
      mats.prop = G.propMat(V, { key: 'bk', grime: 0.12 }); mats.led = A.ledMat(null, { key: 'bk' });
      mats.gloss = G.propMat(V, { key: 'bkg', phys: V.lvl > 2, grime: 0.05, mat: V.lvl > 2 ? { clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 } : { envMapIntensity: 1.1 } });
      tex.stone = G.bake(V, 'float a=fbm(u*6.,6.),b=fbm(u*22.+a,22.);vec4 k2=vor(u*44.+b*.7,44.);float pit=smoothstep(.17,.02,k2.x)*step(.70,h21(k2.zw+3.));float ve=smoothstep(.045,.0,abs(fbm(u*5.+b*.8,5.)-.5));h=.55+a*.30+b*.26-pit*.42-ve*.10;col=vec3(clamp(a*.62+b*.42,0.,1.),pit,ve);', { size: Math.min(1024, V.q.tex), bump: 1.5 });
    });

    /* ═════════ הגילוף על האבנים: אדום = זהב, ירוק = גובה, כחול = אמייל ═════════
       0 אבן · 1 אמייל · 2 השמש באמצע · 3 ו-4 מקום הפתיחה של כל שחקן */
    B.push(function () {
      var n = lo ? 256 : 512, g = A.canvas(n * 4, n * 2), k = n / 512, i; g.fillStyle = 'rgb(0,128,0)'; g.fillRect(0, 0, n * 4, n * 2);
      function cell(i, f) { g.save(); g.translate((i % 4) * n + n / 2, Math.floor(i / 4) * n + n / 2); g.scale(k, k); f(); g.restore(); g.globalCompositeOperation = 'source-over'; }
      function oct(r, q) { g.beginPath(); g.moveTo(-r + q, -r); g.lineTo(r - q, -r); g.lineTo(r, -r + q); g.lineTo(r, r - q); g.lineTo(r - q, r); g.lineTo(-r + q, r); g.lineTo(-r, r - q); g.lineTo(-r, -r + q); g.closePath(); }
      function groove(w, deep) { g.globalCompositeOperation = 'multiply'; g.lineJoin = 'miter'; for (var j = 1; j <= 5; j++) { g.strokeStyle = 'rgb(255,' + Math.round(255 * (1 - deep / 5)) + ',255)'; g.lineWidth = w * (1.15 - j * 0.17); g.stroke(); } }
      function gold(w) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgb(255,0,0)'; g.lineWidth = w; g.stroke(); }
      function enamel(r, q) { oct(r, q); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,214,255)'; g.fill(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(0,0,255)'; g.fill(); }
      function chev(a, y, s) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-s, y + s * 0.62); g.lineTo(0, y); g.lineTo(s, y + s * 0.62); g.restore(); }
      cell(0, function () { oct(196, 54); groove(20, 0.62); oct(150, 40); groove(8, 0.4); for (i = 0; i < 4; i++) { chev(i * PI / 2, -118, 30); groove(13, 0.55); } oct(26, 9); groove(12, 0.6); [-1, 1].forEach(function (x) { [-1, 1].forEach(function (y) { g.beginPath(); g.arc(x * 206, y * 206, 7, 0, TAU); groove(12, 0.6); }); }); });
      cell(1, function () { enamel(178, 48); oct(178, 48); groove(16, 0.5); oct(178, 48); gold(9); oct(132, 34); gold(3.5); for (i = 0; i < 4; i++) { chev(i * PI / 2 + PI / 4, -74, 24); gold(5); } });
      cell(2, function () { enamel(200, 52); oct(200, 52); groove(16, 0.5); oct(200, 52); gold(11); g.beginPath(); for (i = 0; i <= 24; i++) { var a = i / 24 * TAU, r = i % 2 ? 84 : i % 4 ? 122 : 154; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(255,40,0)'; g.fill(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(0,255,255)'; g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fill(); g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(255,0,0)'; g.fill(); });
      [3, 4].forEach(function (c) { cell(c, function () { enamel(190, 50); oct(190, 50); groove(16, 0.5); oct(190, 50); gold(9); g.beginPath(); g.arc(0, 0, 96, 0, TAU); gold(9); g.beginPath(); g.arc(0, 0, 70, 0, TAU); gold(3.5); for (i = 0; i < 4; i++) { chev(i * PI / 2, -142, 26); gold(7); } }); });
      tex.mk = A.tex(g, { data: true, noFlip: true }); tex.mk.minFilter = T.LinearMipmapLinearFilter;
    });

    /* ═════════ החומר של האבנים ═════════ aI = [חום של הסדק 0..1, גרעין + רבע סיבוב, סוג, הבהוב / התקררות] */
    var SEED = [[-0.30, -0.31], [0.05, -0.36], [0.34, -0.22], [-0.16, 0.02], [0.24, 0.10], [-0.33, 0.30], [0.08, 0.35]];
    B.push(function () {
      TU = Object.assign({ tMk: { value: tex.mk }, tSt: { value: tex.stone.map }, tSn: { value: tex.stone.normalMap }, uS: { value: SEED.map(function (q) { return new T.Vector2(q[0], q[1]); }) }, uSg: { value: A.sgn }, uC0: { value: A.col[0] }, uC1: { value: A.col[1] }, uDim: { value: 1 } }, WV.U);
      function tm(ch) {
        return G.patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), { key: 'bktile' + (ch ? 'c' : ''), u: TU,
          vp: 'attribute vec3 aM;attribute vec4 aI;varying vec3 vM;varying vec4 vI;varying vec3 vON;', v: 'vM=aM;vI=aI;vON=normal;',
          fp: 'varying vec3 vM;varying vec4 vI;varying vec3 vON;uniform sampler2D tMk,tSt,tSn;uniform vec2 uS[7];uniform float uSg,uDim;uniform vec3 uC0,uC1;float gRo,gMe,gTp;vec3 gEm;vec2 gGr;' + WV.GL +
            'vec2 rq(vec2 p,float q){return q<.5?p:q<1.5?vec2(-p.y,p.x):q<2.5?-p:vec2(p.y,-p.x);}' +
            'float crk(vec2 p){float d1=9.,d2=9.;vec2 a=vec2(0.),b=vec2(1.);for(int i=0;i<7;i++){vec2 r=uS[i]-p;float d=dot(r,r);if(d<d1){d2=d1;b=a;d1=d;a=r;}else if(d<d2){d2=d;b=r;}}return dot(.5*(a+b),normalize(b-a));}',
          map: '{float q=floor(vI.y),sd=fract(vI.y),hot=clamp(vI.x,0.,1.),on=step(.001,vI.x);' + (ch ? 'vec2 cp=vOP.xz,pp=rq(cp,mod(4.-q,4.));' : 'vec2 pp=vOP.xz,cp=rq(pp,q);') + 'gTp=step(.6,vON.y)*step(-.06,vOP.y);' +
            'vec3 st=mix(texture2D(tSt,(abs(vON.x)>abs(vON.z)?vOP.zy:vOP.xy)*.62+sd*vec2(3.7,9.2)).rgb,texture2D(tSt,pp*.52+sd*vec2(7.1,3.3)).rgb,gTp);' +
            'float kd=floor(vI.z+.5);vec2 uv=(vec2(mod(kd,4.),floor(kd*.25))+clamp(pp*uSg/.955+.5,.012,.988))/vec2(4.,2.);vec3 mk=texture2D(tMk,uv).rgb*gTp;float e=.00075;' +
            'gGr=vec2(texture2D(tMk,uv+vec2(e,0.)).g-texture2D(tMk,uv-vec2(e,0.)).g,texture2D(tMk,uv+vec2(0.,e*2.)).g-texture2D(tMk,uv-vec2(0.,e*2.)).g)*gTp*uSg;' +
            'vec3 c=mix(vec3(.74,.545,.315),vec3(.97,.82,.57),clamp(st.r*1.5-.25,0.,1.))*(.90+.18*sd);c*=1.-st.g*.34;c=mix(c,c*vec3(.74,.62,.52),st.b*.4);c*=mix(.42,1.,smoothstep(.10,.47,mk.g+(1.-gTp)));' +
            // הבטן של האבן: סלע כהה בשכבות
            'float dp=smoothstep(-.17,-.30,vOP.y);vec3 rk=mix(vec3(.30,.235,.27),vec3(.56,.43,.40),st.r+.22*sin(vOP.y*34.+st.r*5.));c=mix(c,rk,dp);c*=mix(.62,1.,smoothstep(-.55,-.02,vOP.y));' +
            'vec3 en=vI.z<2.5?mix(vec3(.006,.23,.42),vec3(.02,.44,.60),st.r):mix(.32,.72,st.r)*(vI.z<3.5?uC0:uC1);if(vI.z>1.5&&vI.z<2.5)en=mix(vec3(.10,.03,.30),vec3(.20,.07,.48),st.r);c=mix(c,en,mk.b);c=mix(c,vec3(.98,.66,.24),mk.r);' +
            'gRo=mix(mix(.80-.12*st.r+.1*st.g,.20+.14*st.g,mk.b),.26,mk.r);gMe=mk.r;gEm=vec3(0.);' +
            'if(vM.z>0.){c=mix(vec3(.05,.55,.85),vec3(1.,.16,.03),hot);gEm=c*vM.z*(1.-hot*.5*step(.5,fract(uT*9.+sd*5.)));gRo=.12;}' +
            // אזהרה: האבן בוערת בכתום ואדום, והסדקים גדלים מהאמצע החוצה
            'vec3 hb=mix(vec3(1.,.43,.045),vec3(1.,.105,.035),vI.w);' + (ch ? 'float co=vI.w;hb=vec3(1.,.13,.03);c=mix(c,hb*(.35+.6*st.r),gTp*co*.85);gEm+=mix(vec3(1.,.28,.04)*2.6,hb*.5,gTp)*co*(.4+.8*st.r)*step(vM.z,0.);'
              : 'float cd=crk(cp+(st.rg-.5)*vec2(.13,.06)),re=smoothstep(0.,.28,hot*1.55-length(cp)*1.05),cr=smoothstep(.010+.030*hot,.0,cd)*re*gTp*on;c=mix(c,hb*(.50+.75*st.r)*(.7+.3*smoothstep(.1,.4,mk.g)),gTp*on*.88);gRo=mix(gRo,.8,gTp*on);gMe*=1.-gTp*on;c=mix(c,vec3(.12,.02,.01),smoothstep(.05+.03*hot,.012,cd)*re*gTp*on*.7);gEm+=(hb*.34+vec3(1.,.55,.16)*cr*(1.6+4.5*hot))*gTp*on;gEm+=vec3(1.,.20,.03)*on*(1.-gTp)*hot*smoothstep(-.34,-.02,vOP.y)*.55*step(vM.z,0.);') +
            'vec4 wv=waveAt(vWP.xz);gEm+=wv.rgb*(mk.r*2.4+max(0.,.5-mk.g)*gTp*2.2+.07*gTp);diffuseColor.rgb=c;}',
          rough: 'roughnessFactor=gRo;', metal: 'metalnessFactor=gMe;',
          normal: '{vec3 sn=texture2D(tSn,vOP.xz*.52+fract(vI.y)*vec2(7.1,3.3)).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(-gGr.x*3.2+sn.x*.35*gTp,0.,-gGr.y*3.2+sn.y*.35*gTp,0.)).xyz);}',
          emis: 'totalEmissiveRadiance+=gEm*uDim;' });
      }
      mats.tile = tm(false); mats.chunk = tm(true);
    });

    /* ═════════ האבנים: גוש חתוך עם פאות, בטן סלעית וגביש שמחזיק אותו באוויר ═════════ */
    function aI(geo, n) { var a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); geo.setAttribute('aI', a); return a; }
    B.push(function () {
      var slab = K.extrude(A.rrect(0.955, 0.955, 0.075, lo ? 2 : 4), 0.23, 0.03); slab.rotateX(-PI / 2); slab.translate(0, -0.115, 0);
      var rows = [], n = lo ? 12 : 22; [[0.462, -0.19], [0.455, -0.30], [0.415, -0.40], [0.35, -0.50], [0.25, -0.62], [0.13, -0.73], [0, -0.80]].forEach(function (q, j) { var row = []; for (var i = 0; i <= n; i++) { var a = (i % n) / n * TAU + PI / 4, c = cos(a), s = sin(a), m = Math.max(Math.abs(c), Math.abs(s)), r = q[0] * mix(1, Math.min(1.28, 1 / m), clamp(1 - j * 0.16, 0, 1)) * (j > 1 ? 0.84 + 0.36 * hs(i % n, j * 7) : 0.97); row.push([c * r, q[1] - (j > 1 ? hs(j, i % n) * 0.05 : 0), s * r]); } rows.push(row); });
      var cry = []; [[0, -0.62, 0, 1, 0, 0], [0.13, -0.52, 0.06, 0.62, 0.3, -0.25], [-0.11, -0.54, -0.08, 0.55, -0.25, 0.3]].forEach(function (q) { cry.push(P(K.lathe([[0, 0.02], [0.05 * q[3], -0.06 * q[3]], [0.078 * q[3], -0.2 * q[3]], [0, -0.46 * q[3]]], 6), '#5fe3ff', q[0], q[1], q[2], { rx: q[4], rz: q[5], r: 0.15, e: 1.9 })); });
      var g = K.merge([P(slab, '#fff', 0, 0, 0, {}), P(K.grid(rows, { wrap: true, flip: true }), '#fff', 0, 0, 0, {})].concat(cry)), g2 = g.clone(), i;
      tiles = new T.InstancedMesh(g, mats.tile, NT); tiles.aI = aI(g, NT); tiles.instanceMatrix.setUsage(T.DynamicDrawUsage); tiles.castShadow = tiles.receiveShadow = true; tiles.frustumCulled = false; scene.add(tiles);
      tiles.sd = []; tiles.kd = []; for (i = 0; i < NT; i++) { tiles.sd.push(Math.floor(hs(i, 3) * 4) + hs(i, 9) * 0.98 + 0.01); var x = i % W, y = (i / W) | 0; tiles.kd.push(x === 3 && y === 4 ? 2 : x === 3 && y === 7 ? 3 : x === 3 && y === 1 ? 4 : (x + y) % 2 ? 0 : 1); }
      A.tileG = g2;
      /* שברים: אותם תאים שהסדק מצייר, כל אחד גוש קטן */
      var CH = lo ? 14 : 26, share = new T.InstancedBufferAttribute(new Float32Array(CH * 4), 4); share.setUsage(T.DynamicDrawUsage); chunks = { n: CH, at: 0, aI: share, slot: [], m: [], c: [] }; for (i = 0; i < CH; i++) chunks.slot.push(null);
      SEED.forEach(function (s, k) {
        var poly = [[-0.477, -0.477], [0.477, -0.477], [0.477, 0.477], [-0.477, 0.477]];
        SEED.forEach(function (o, j) { if (j === k) return; var mx = (s[0] + o[0]) / 2, mz = (s[1] + o[1]) / 2, nx = o[0] - s[0], nz = o[1] - s[1], out = []; poly.forEach(function (a, q) { var b = poly[(q + 1) % poly.length], da = (a[0] - mx) * nx + (a[1] - mz) * nz, db = (b[0] - mx) * nx + (b[1] - mz) * nz; if (da <= 0) out.push(a); if (da * db < 0) { var t = da / (da - db); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } }); poly = out; });
        var cx = 0, cz = 0; poly.forEach(function (p) { cx += p[0] / poly.length; cz += p[1] / poly.length; });
        var rg = [[0.985, 0], [0.99, -0.24], [0.86, -0.40], [0.5, -0.56]].map(function (q, j) { return poly.map(function (p, i) { var r = q[0] * (j > 1 ? 0.8 + 0.4 * hs(i + k * 5, j) : 1); return [cx + (p[0] - cx) * r, q[1] - (j > 1 ? hs(k * 3 + i, j) * 0.09 : 0), cz + (p[1] - cz) * r]; }); }), Q = [], i2, j2, m = poly.length;
        function tri(a, b, c) { Q.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
        for (i2 = 0; i2 < m; i2++) { var n2 = (i2 + 1) % m; tri([cx, 0, cz], rg[0][n2], rg[0][i2]); for (j2 = 0; j2 < 3; j2++) { tri(rg[j2][i2], rg[j2][n2], rg[j2 + 1][n2]); tri(rg[j2][i2], rg[j2 + 1][n2], rg[j2 + 1][i2]); } tri([cx, -0.62, cz], rg[3][i2], rg[3][n2]); }
        var ge = K.geo(Q, null, null); if (ge.index) ge = ge.toNonIndexed(); ge.computeVertexNormals(); ge = P(ge, '#fff', 0, 0, 0, {}); ge.setAttribute('aI', share); var im = new T.InstancedMesh(ge, mats.chunk, CH); im.count = CH; im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); chunks.m.push(im); chunks.c.push([cx, -0.24, cz]);
      });
    });

    /* הרובוטים עצמם ב-duel-bot.js */
    var RB = G.robots(A, mats, { ring: true }), parts = RB.parts, pose = RB.pose; bots = RB.bots;

    var ISL = [[-9.6, -6.8, -4.2, 2.6], [10.4, -7.6, -0.6, 3.0], [-12.8, -8.4, 5.6, 3.4], [7.6, -8.6, 7.4, 2.4], [-3.4, -8.8, -11.5, 3.3], [13.5, -6.2, -11, 3.6], [-17, -5, -14, 4.6]], foam = [], rip = [], ripN = 0; for (var fi0 = 0; fi0 < 6; fi0++) { if (fi0 < 4) foam.push(new T.Vector3()); rip.push(new T.Vector4(0, 0, -99, 1)); }
    /* ═════════ הים שלמטה והעננים ═════════
       ענן = כדורים שמתמזגים זה בזה: מה שבתוך כדור אחר נזרק, ובתפרים האור מתערבב ומתכהה, ככה הוא נראה כמו צמר גפן ולא כמו הר */
    B.push(function () {
      var sd3 = new T.Vector3(SUN[0], SUN[1], SUN[2]).normalize(), sg = A.sgn;
      function ico(det) { var g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, M = {}, V3 = [], I = []; for (var i = 0; i < p.count; i++) { var k = Math.round(p.getX(i) * 900) + ',' + Math.round(p.getY(i) * 900) + ',' + Math.round(p.getZ(i) * 900); if (M[k] === undefined) { M[k] = V3.length / 3; V3.push(p.getX(i), p.getY(i), p.getZ(i)); } I.push(M[k]); } return { v: V3, i: I }; }
      function cloud(sd, nb, det) {
        var b = [], i, j, k, q, S = ico(det), S2 = ico(Math.max(1, det - 1)), Ps = [], Ns = [], Os = [], Is = [];
        for (i = 0; i < nb; i++) { var u = (i + 0.5) / nb * 2 - 1, m = 1 - Math.abs(u), r = (0.16 + 0.27 * Math.pow(m, 0.75)) * (0.8 + 0.4 * hs(sd, i + 7)); b.push([u * 0.95 + (hs(i, sd) - 0.5) * 0.14, r * 0.42 + m * 0.2 * hs(i + 2, sd), (hs(i, sd + 3) - 0.5) * (0.2 + m * 0.62), r]); }
        for (i = 0; i < nb; i++) for (j = 0; j < 3; j++) { q = b[i]; var a = hs(i * 3 + j, sd + 11) * TAU, e = 0.25 + hs(j + 5, i + sd) * 1.0, r2 = q[3] * (0.38 + 0.26 * hs(i + j, sd + 21)); b.push([q[0] + cos(a) * sin(e) * q[3] * 0.86, q[1] + cos(e) * q[3] * 0.86, q[2] + sin(a) * sin(e) * q[3] * 0.86, r2]); }
        b.forEach(function (c, n) {
          var G2 = n < nb ? S : S2, base = Ps.length / 3, inn = []; for (i = 0; i < G2.v.length; i += 3) {
            var dx = G2.v[i], dy = G2.v[i + 1], dz = G2.v[i + 2], x = c[0] + dx * c[3], y = c[1] + dy * c[3], z = c[2] + dz * c[3], nx = dx, ny = dy, nz = dz, ao = 1, hid = 0;
            for (k = 0; k < b.length; k++) { if (k === n) continue; q = b[k]; var ex = x - q[0], ey = y - q[1], ez = z - q[2], l = hypot(ex, ey, ez) || 1e-6, d = l - q[3]; if (d < -0.03 * q[3]) hid = 1; if (d > q[3] * 1.1) continue; var w = exp(-Math.max(d, 0) / (q[3] * 0.16)); nx += ex / l * w; ny += ey / l * w; nz += ez / l * w; ao *= 1 - 0.5 * clamp(-(dx * ex + dy * ey + dz * ez) / l + 0.25, 0, 1) * clamp(1 - d / (q[3] * 0.9), 0, 1); }
            var nl = hypot(nx, ny, nz) || 1; if (y < 0.02) y = 0.02 + (y - 0.02) * 0.22; Ps.push(x, y, z); Ns.push(nx / nl, ny / nl, nz / nl); Os.push(ao * mix(0.72, 1, clamp(y / 0.34, 0, 1))); inn.push(hid);
          }
          for (i = 0; i < G2.i.length; i += 3) if (!(inn[G2.i[i]] && inn[G2.i[i + 1]] && inn[G2.i[i + 2]])) Is.push(base + G2.i[i], base + G2.i[i + 1], base + G2.i[i + 2]);
        });
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(Ps), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(Ns), 3)); g.setAttribute('aO', new T.BufferAttribute(new Float32Array(Os), 1)); g.setIndex(Is.length && Ps.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(Is), 1) : new T.BufferAttribute(new Uint16Array(Is), 1)); return g;
      }
      var cm = G.patch(new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), { key: 'bkcl', u: { tGr: { value: V.grunge }, uSd: { value: sd3 } },
        vp: 'attribute float aO;varying vec4 vCn;', v: 'vCn=vec4(normalize(mat3(instanceMatrix)*normal),aO);transformed.y+=sin(uT*.35+float(gl_InstanceID)*1.9)*.022;',
        fp: 'uniform sampler2D tGr;uniform vec3 uSd;varying vec4 vCn;',
        map: '{vec3 n=normalize(vCn.xyz),ev=normalize(vWP-cameraPosition);float d=dot(n,uSd),li=(d*.5+.5);li*=li*.35+.72;li*=clamp(vCn.w,0.,1.);float k=smoothstep(.16,.74,li);vec3 c=mix(vec3(.30,.50,.90),vec3(.80,.90,1.),smoothstep(0.,.5,k));c=mix(c,vec3(1.05,1.01,.95),smoothstep(.35,1.,k));float rim=1.-abs(dot(n,ev));c+=vec3(.30,.27,.22)*pow(rim,3.)*smoothstep(-.2,.7,d+.25)*vCn.w;c+=vec3(1.,.76,.46)*pow(max(dot(ev,uSd),0.),6.)*.45*rim;diffuseColor.rgb=c;}' });
      var near = [[-15, -10.5, -14, 6.6], [13, -10.7, -17.5, 7.6], [-16.5, -10.6, 2.5, 5.6], [16.5, -10.6, 9.5, 6], [-8.6, -10.9, 10.4, 4.6], [6.4, -10.9, 13, 5.2], [-2.6, -10.8, -17.5, 5.6], [18.5, -10.8, -6, 4.8], [-25, -10.5, -7, 8.4], [27, -10.4, -15, 9.4], [-8.8, -11, -9.8, 3], [9.4, -11, 3.2, 2.7], [-1.5, -10.8, 19, 6.6], [-23, -10.6, 15, 7.8], [25, -10.7, 21, 8.4], [2.5, -11, -10.5, 2.3], [-4.6, -11, 8.6, 1.9]], list = [[], [], []], far = [[], []], i, q, geo = [cloud(3, lo ? 5 : 7, lo ? 1 : 3), cloud(8, lo ? 5 : 8, lo ? 1 : 3), cloud(15, 6, lo ? 1 : 3)], gf = [cloud(21, 6, 1), cloud(27, 7, 1)], sh = [];
      near.forEach(function (c, i) { q = [c[0] * sg, c[1], c[2] * sg, (hs(i, 60) - 0.5) * 1.1 + (sg < 0 ? PI : 0), c[3], c[3] * 0.82]; list[i % 3].push(q); sh.push(q); });
      for (i = 0; i < (lo ? 14 : 26); i++) { var a = i * 2.39996, r = 34 + 78 * Math.pow(hs(i, 70), 0.8), s1 = 7 + hs(i, 71) * 9; q = [cos(a) * r, SEA + 0.3, sin(a) * r, hs(i, 72) * TAU, s1, s1 * 0.85]; far[i % 2].push(q); sh.push(q); }
      for (i = 0; i < (lo ? 18 : 40); i++) { a = i * 2.39996 + 1; r = 130 + 520 * hs(i, 80); s1 = 20 + r * 0.075 * (0.6 + hs(i, 81)); far[i % 2].push([cos(a) * r, SEA + 1, sin(a) * r, Math.atan2(cos(a), sin(a)) + (hs(i, 82) - 0.5) * 0.7, s1, s1 * (0.7 + 0.5 * hs(i, 83))]); }
      geo.forEach(function (g, i) { var m = K.inst(g, cm, list[i], { cast: false, recv: false }); m.frustumCulled = false; scene.add(m); }); gf.forEach(function (g, i) { var m = K.inst(g, cm, far[i], { cast: false, recv: false }); m.frustumCulled = false; scene.add(m); });

      // הצללים של העננים ושל הלוח על המים, ורשת הגלים (תאים שחוזרים על עצמם)
      var W2 = lo ? 256 : 512, HF = 64, sc = A.canvas(W2, W2), U2 = W2 / (HF * 2); sc.fillStyle = '#fff'; sc.fillRect(0, 0, W2, W2);
      function blot(x, z, rx, rz, ry, al) { sc.save(); sc.translate((x + HF) * U2, (z + HF) * U2); sc.rotate(-ry); sc.scale(rx * U2, rz * U2); var g = sc.createRadialGradient(0, 0, 0.35, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,' + al + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); sc.fillStyle = g; sc.fillRect(-1, -1, 2, 2); sc.restore(); }
      sh.forEach(function (q) { var o = q[4] * 0.55 / sd3.y; blot(q[0] - sd3.x * o, q[2] - sd3.z * o, q[4] * 1.45, q[4] * 0.95, q[3], 0.62); }); ISL.forEach(function (q) { var o = (q[1] - SEA) / sd3.y; blot(q[0] * sg - sd3.x * o, q[2] * sg - sd3.z * o, q[3] * 1.25, q[3] * 1.25, 0, 0.75); }); var bo = -SEA / sd3.y; for (i = 0; i < 6; i++) blot(-sd3.x * bo + (i % 2 ? 1.6 : -1.6), -sd3.z * bo + ((i / 2 | 0) - 1) * 2.7, 3.8, 3.4, 0, 0.30);
      var ts = A.tex(sc, { data: true, noFlip: true }), WN = 256, wd = new Uint8Array(WN * WN * 4), cs2 = 7, j, dxx, dyy; for (j = 0; j < WN; j++) for (i = 0; i < WN; i++) { var fx = i / WN * cs2, fy = j / WN * cs2, d1 = 9, d2 = 9; for (dyy = -1; dyy <= 1; dyy++) for (dxx = -1; dxx <= 1; dxx++) { var ix = Math.floor(fx) + dxx, iy = Math.floor(fy) + dyy, hx = (ix % cs2 + cs2) % cs2, hy = (iy % cs2 + cs2) % cs2, dd = hypot(ix + 0.12 + 0.76 * hs(hx, hy + 90) - fx, iy + 0.12 + 0.76 * hs(hy + 40, hx + 90) - fy); if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd; } var o4 = (j * WN + i) * 4; wd[o4] = clamp((d2 - d1) * 2.2, 0, 1) * 255; wd[o4 + 1] = clamp(d1, 0, 1) * 255; wd[o4 + 3] = 255; }
      var tw = new T.DataTexture(wd, WN, WN, T.RGBAFormat, T.UnsignedByteType); tw.wrapS = tw.wrapT = T.RepeatWrapping; tw.minFilter = T.LinearMipmapLinearFilter; tw.magFilter = T.LinearFilter; tw.generateMipmaps = true; tw.anisotropy = Math.min(8, V.R.capabilities.getMaxAnisotropy()); tw.needsUpdate = true; A.free(function () { tw.dispose(); });
      var rows = [], n = lo ? 40 : 72; [0, 6, 14, 30, 64, 140, 320, 760, 1500].forEach(function (r, j) { var row = []; for (i = 0; i <= n; i++) { a = (i % n) / n * TAU; row.push([cos(a) * r, SEA - (r > 300 ? (r - 300) * 0.02 : 0), sin(a) * r]); } rows.push(row); });
      A.add(K.grid(rows, { wrap: true, flip: true }), G.patch(new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), { key: 'bksea2', u: { tGr: { value: V.grunge }, tW: { value: tw }, tS: { value: ts }, uSd: { value: sd3 }, uFm: { value: foam }, uRp: { value: rip } }, fp: 'uniform sampler2D tGr,tW,tS;uniform vec3 uSd,uFm[4];uniform vec4 uRp[6];',
        map: '{vec2 p=vWP.xz;vec3 ev=normalize(vWP-cameraPosition);float ds=length(vWP-cameraPosition),fd=1./(1.+ds*ds*.00016);vec3 g=texture2D(tGr,p*.035+uT*.004).rgb,g2=texture2D(tGr,p*.013-uT*.0016,1.5).rgb;vec2 wp=(g.rg-.5)*.13;float w1=texture2D(tW,p*.062+wp+uT*vec2(.006,.004)).r,w2=texture2D(tW,p*.041-wp*1.3+vec2(.4,.1)-uT*vec2(.004,.006)).r;float web=smoothstep(.17,.02,w1)*.7+smoothstep(.12,.0,w2)*.5;' +
          'float sh=mix(1.,texture2D(tS,p/128.+.5).r,step(max(abs(p.x),abs(p.y)),63.));vec3 c=mix(vec3(.012,.175,.60),vec3(.045,.40,.86),smoothstep(.30,.70,g2.r));c=mix(c,vec3(.10,.50,.90),smoothstep(60.,420.,ds)*.55);c+=vec3(.10,.24,.24)*web*fd*(.45+.75*smoothstep(.35,.62,g2.g));c*=mix(vec3(.46,.55,.70),vec3(1.),sh);' +
          'vec3 wn=normalize(vec3((g.r-.5)*.5+(g2.g-.5)*.2,1.,(g.g-.5)*.5+(g2.b-.5)*.2));c+=vec3(1.4,1.2,.86)*pow(max(dot(reflect(ev,wn),uSd),0.),90.)*sh;for(int i=0;i<4;i++){float d=length(p-uFm[i].xy)/max(uFm[i].z,.001);if(d<1.7){float n=texture2D(tGr,p*.17+uT*vec2(.03,-.05)).r,n2=texture2D(tGr,p*.43-uT*vec2(.06,.02)).g,fo=smoothstep(1.7,0.,d);c=mix(c,vec3(.90,.98,1.)*mix(.8,1.,sh),smoothstep(.50,.80,fo*.60+n*.32+n2*.30+(.5+.5*sin(d*11.-uT*3.4))*.12*fo-.02)*.94);}}for(int i=0;i<6;i++){float a=uT-uRp[i].z;if(a>0.&&a<1.7){float d=length(p-uRp[i].xy),z=uRp[i].w,rd=z*(.25+a*1.9),w=z*(.10+.13*a),k=1.-a/1.7;c=mix(c,vec3(.92,.985,1.),clamp((smoothstep(w,0.,abs(d-rd))*.9+smoothstep(w,0.,abs(d-rd*.6))*.55+smoothstep(z*(.7+a*.8),0.,d)*.8*k)*k,0.,1.));}}diffuseColor.rgb=c;}' }), { cast: false, recv: false, wide: true });
    });

    /* ═════════ איים מרחפים: דשא, עצים, מפלים ועמודי אבן ═════════ */
    var isl = [];
    function rimK(sd, a) { return 0.76 + 0.5 * fb(cos(a) * 1.3 + sd * 3 + 20, sin(a) * 1.3 + sd + 20, 3); }
    function onIsle(q, H2, sd, s, a, f) { var e = f < 0.3 ? mix(0.10, 0.09, f / 0.3) : f < 0.62 ? mix(0.09, 0.05, (f - 0.3) / 0.32) : mix(0.05, 0.01, (f - 0.62) / 0.24), w = rimK(sd, a); return [q[0] * s + cos(a) * q[3] * f * w, q[1] + e * H2 + (fb(cos(a) * f * 2.2 + sd + 9, sin(a) * f * 2.2 + 9, 2) - 0.45) * 0.26 * q[3] * (1 - f), q[2] * s + sin(a) * q[3] * f * w]; }
    function islet(Ra, Hh, sd, n) { var rows = [], pr = [[0, 0.10], [0.30, 0.09], [0.62, 0.05], [0.86, 0.01], [0.97, -0.02], [1.02, -0.07], [0.98, -0.20], [0.86, -0.42], [0.74, -0.52], [0.60, -0.78], [0.42, -1.05], [0.30, -1.38], [0.14, -1.75], [0, -2.05]]; pr.forEach(function (q, j) { var row = []; for (var i = 0; i <= n; i++) { var a = (i % n) / n * TAU, w = 0.76 + 0.5 * fb(cos(a) * 1.3 + sd * 3 + 20, sin(a) * 1.3 + sd + 20, 3) + (j > 5 ? (ns(cos(a) * 3.2 + sd * 5 + j * 0.8 + 9, sin(a) * 3.2 + 9) - 0.5) * 0.45 : 0), y = q[1] * Hh; if (j < 4) y += (fb(cos(a) * q[0] * 2.2 + sd + 9, sin(a) * q[0] * 2.2 + 9, 2) - 0.45) * 0.26 * Ra * (1 - q[0]); row.push([cos(a) * Ra * q[0] * w, y, sin(a) * Ra * q[0] * w]); } rows.push(row); });
      var g = K.grid(rows, { wrap: true, flip: true }), p = g.attributes.position, C2 = new Float32Array(p.count * 3), M = new Float32Array(p.count * 3), tc = new T.Color(), g1 = new T.Color('#6fae38'), g2 = new T.Color('#a5cf4e'), r1 = new T.Color('#8b6f78'), r2 = new T.Color('#c9a892'), m = n + 1; for (var i = 0; i < p.count; i++) { var j = Math.floor(i / m), nz = fb(p.getX(i) * 1.7 + sd, p.getZ(i) * 1.7 + 5, 3); if (j < 6) tc.copy(g1).lerp(g2, clamp(nz * 1.6 - 0.3, 0, 1)); else tc.copy(r1).lerp(r2, clamp(0.5 + 0.5 * sin(p.getY(i) / Hh * 21 + nz * 6), 0, 1)).multiplyScalar(mix(1, 0.62, (j - 6) / 8)); C2.set([tc.r, tc.g, tc.b], i * 3); M.set([0.92, 0, 0], i * 3); } g.setAttribute('color', new T.BufferAttribute(C2, 3)); g.setAttribute('aM', new T.BufferAttribute(M, 3)); return g; }
    function puffG(r, sd, det) { var g = new T.IcosahedronGeometry(r, det), p = g.attributes.position, M = {}, i; for (i = 0; i < p.count; i++) { var x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 0.8 + 0.42 * fb(x * 2.2 + sd * 7 + 30, y * 2.2 + z * 1.9 + sd + 30, 3); p.setXYZ(i, x * r * k, y * r * k, z * r * k); } g = K.geo(p.array, null, null); var n = g.attributes.normal, key = function (i) { return Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500); }; for (i = 0; i < p.count; i++) { var m = M[key(i)] || (M[key(i)] = [0, 0, 0]); m[0] += n.getX(i); m[1] += n.getY(i); m[2] += n.getZ(i); } for (i = 0; i < p.count; i++) { m = M[key(i)]; var l = hypot(m[0], m[1], m[2]) || 1; n.setXYZ(i, m[0] / l, m[1] / l, m[2] / l); } return g; }
    function tree(h, bend, sd, cs) { var g = [P(K.tube(K.curve([[0, -0.3, 0], [bend * 0.3, h * 0.3, 0.06], [bend, h * 0.8, 0]], lo ? 6 : 12), function (t) { return h * (0.05 - 0.024 * t + 0.045 * exp(-t * 12)); }, lo ? 5 : 8), '#8a6a52', 0, 0, 0, { r: 0.9, g: '#5d4538' })], n = lo ? 4 : 7, Ra = h * 0.28; for (var k = 0; k < n; k++) { var a = k * 2.4 + sd, r = k ? Ra * (0.55 + 0.55 * ((k * 7) % 5) / 5) : 0, y = h * 0.86 + (k ? (0.5 - ((k * 3) % 4) / 4) * Ra * 0.95 : Ra * 0.45), s = Ra * (k ? 0.62 + 0.25 * ((k * 5) % 3) / 3 : 0.95); g.push(P(puffG(s, sd + k, lo ? 1 : 3), cs[k % cs.length], bend + cos(a) * r, y, sin(a) * r, { r: 0.88, g: '#2f6d33' })); } return K.merge(g); }
    B.push(function () {
      var S = ISL, F = [[-46, 1, -58, 13], [38, 4, -84, 18], [4, 8, -150, 30], [-98, 6, -110, 26], [92, 2, -48, 20], [120, 9, -170, 40], [-150, 5, -30, 28], [-60, 3, 66, 15], [48, 5, 84, 19], [10, 7, 160, 30], [110, 4, 70, 24], [-120, 8, 120, 34]], g = [], TL = [[], [], []], rk = [], falls = [], FL = [], FC = [], BU = [], RO = [], pond = [], mills = [];
      S.concat(lo ? F.slice(0, 8) : F).forEach(function (q, i) { var far = i >= S.length, s = far ? 1 : A.sgn, x = q[0] * s, z = q[2] * s, H2 = q[3] * (far ? 0.55 : 0.8), a, r, k, n = far ? 9 : 5; var ge = islet(q[3], H2, i * 1.7 + 1, lo ? 26 : far ? 48 : 84); ge.translate(x, q[1], z); g.push(ge);
        var sd = i * 1.7 + 1, wa = hs(i, 8) * 1.2 + (x > 0 ? PI * 0.75 : 0.25), fallH = i === 0 || i === 1 || i === 4 || i === 6, mill = i === 0 || i === 5;
        for (k = 0; k < n; k++) { a = wa + 0.95 + k / n * (TAU - 1.6) + hs(i, k) * 0.35; r = 0.34 + hs(k, i + 5) * 0.4; if (mill && !far && k === 2) continue; var pt = onIsle(q, H2, sd, s, a, r); TL[(i + k) % 3].push([pt[0], pt[1] - 0.05 * q[3] * 0.3, pt[2], hs(k, 2) * TAU, (far ? q[3] * 0.11 : 0.56) * (0.7 + 0.6 * hs(k + 4, i))]); }
        if (!far) {
          for (k = 0; k < (lo ? 26 : 90); k++) { pt = onIsle(q, H2, sd, s, hs(k, i + 20) * TAU, Math.sqrt(hs(i + 20, k)) * 0.84); FL.push([pt[0], pt[1] + 0.03, pt[2], hs(k, 3) * TAU, 0.5 + hs(k, 7) * 0.8]); FC.push(['#ffffff', '#ffe04a', '#ff8fc0', '#ffffff', '#c79bff'][k % 5]); }
          for (k = 0; k < 7; k++) { pt = onIsle(q, H2, sd, s, hs(k, i + 40) * TAU, 0.5 + 0.34 * hs(i + 41, k)); BU.push([pt[0], pt[1], pt[2], hs(k, 5) * TAU, 0.55 + hs(k, 9) * 0.7]); if (k < 4) { pt = onIsle(q, H2, sd, s, hs(k, i + 60) * TAU, 0.62 + 0.24 * hs(i + 61, k)); RO.push([pt[0], pt[1], pt[2], hs(k, 6) * TAU, 0.5 + hs(k, 8)]); } }
          if (fallH) { pt = onIsle(q, H2, sd, s, wa, 0.42); pond.push([pt[0], pt[1] + 0.05, pt[2], q[3] * 0.24]); }
          if (mill) { pt = onIsle(q, H2, sd, s, wa + (i ? 2.4 : -2.2), 0.42); mills.push([pt[0], pt[1] - 0.06, pt[2], i ? 1.5 : 1.05]); }
        }
        if (i === 3 || far) { var u = q[3] * (far ? 0.10 : 0.13), y0 = q[1] + 0.02; [[-1, 0], [1, 0], [-1, 2], [1, 2]].forEach(function (c, j) { var h2 = j === 3 ? 1.1 : 2.4; rk.push(P(K.cyl(0.26 * u, 0.22 * u, h2 * u, lo ? 8 : 14, 0.03 * u), '#f0e2c8', x + c[0] * u, y0 + h2 * u / 2, z + (c[1] - 1) * u, { r: 0.75 }), P(K.box(0.66 * u, 0.2 * u, 0.66 * u, 0.04 * u), '#e2cfae', x + c[0] * u, y0 + h2 * u, z + (c[1] - 1) * u, { r: 0.75 })); }); rk.push(P(K.box(2.9 * u, 0.32 * u, 0.62 * u, 0.05 * u), '#f0e2c8', x, y0 + 2.62 * u, z - u, { r: 0.72 }), P(K.box(3.3 * u, 0.2 * u, 3.3 * u, 0.05 * u), '#d8c6a6', x, y0 + 0.05 * u, z, { r: 0.8 })); }
        if (fallH) falls.push([x, q[1], z, q[3], i]); });
      A.add(K.merge(g), mats.prop, { cast: false, recv: false, wide: true }); A.add(K.merge(rk), mats.prop, { cast: false, recv: false, wide: true });
      var T3 = [tree(3.2, 0.4, 0.4, ['#5fae3c', '#79c247', '#4d9a3a']), tree(2.6, -0.35, 1.7, ['#ff9ec2', '#ffb7d2', '#ff86b2']), tree(3.8, 0.6, 2.9, ['#6fbf4a', '#8fd052', '#58a63e'])]; T3.forEach(function (q, i) { var m = K.inst(q, mats.prop, TL[i], { cast: false, recv: false }); scene.add(m); });
      // פרחים, שיחים, סלעים, בריכות וטחנות רוח
      var fl = K.merge([P(K.sph(0.045, 6), '#ffffff', 0, 0.05, 0, { s: [1, 0.6, 1], r: 0.7, e: 0.12 }), P(K.sph(0.018, 5), '#ffb52e', 0, 0.075, 0, { r: 0.7 })]), bu = K.merge([P(puffG(0.24, 1, lo ? 1 : 2), '#4f9a3a', 0, 0.1, 0, { r: 0.9, g: '#2f6d33' }), P(puffG(0.17, 4, lo ? 1 : 2), '#6cb845', 0.19, 0.07, 0.08, { r: 0.9, g: '#2f6d33' })]), ro = P(puffG(0.17, 9, 1), '#b9a7a0', 0, 0.04, 0, { r: 0.9, s: [1, 0.7, 1], g: '#6f5f66' });
      scene.add(K.inst(fl, mats.prop, FL, { cols: FC, cast: false, recv: false })); scene.add(K.inst(bu, mats.prop, BU, { cast: false, recv: false })); scene.add(K.inst(ro, mats.prop, RO, { cast: false, recv: false }));
      var pg = []; pond.forEach(function (q, i) { var rows = [], n = 28; [0, 0.55, 0.94, 1.06].forEach(function (f, j) { var row = []; for (var c = 0; c <= n; c++) { var a = (c % n) / n * TAU, r = q[3] * f * (0.86 + 0.3 * fb(cos(a) * 1.4 + i * 5 + 9, sin(a) * 1.4 + 9, 2)); row.push([q[0] + cos(a) * r, q[1] + (j === 3 ? -0.07 : 0), q[2] + sin(a) * r]); } rows.push(row); }); pg.push(P(K.grid(rows, { wrap: true, flip: true }), '#1f9fe0', 0, 0, 0, { r: 0.08 })); }); A.add(K.merge(pg), mats.gloss, { cast: false, recv: false });
      A.mills = mills.map(function (q, i) { var g = new T.Group(), h = new T.Group(), b = [P(K.lathe([[0.36, 0], [0.33, 0.1], [0.24, 0.95], [0.22, 1.02]], lo ? 14 : 28), '#fbf4e4', 0, 0, 0, { r: 0.8, g: '#c9b694' }), P(K.lathe([[0.30, 1.0], [0.27, 1.06], [0.02, 1.42], [0, 1.43]], lo ? 14 : 28), i ? '#e2407e' : '#6b45d8', 0, 0, 0, { r: 0.6 }), P(K.box(0.15, 0.26, 0.06, 0.02), '#7a4c2c', 0, 0.16, 0.33, { rx: -0.1, r: 0.7 }), P(K.box(0.11, 0.12, 0.05, 0.02), '#36506e', 0, 0.62, 0.28, { rx: -0.1, r: 0.2 }), P(K.cyl(0.035, 0.035, 0.2, 10), '#5b3c22', 0, 1.04, 0.28, { rx: PI / 2, r: 0.7 })], w = [P(K.sph(0.05, 10), '#ffc93a', 0, 0, 0.02, { r: 0.3, m: 0.8 })]; for (var k = 0; k < 4; k++) { var a = k * PI / 2; w.push(P(K.box(0.03, 0.72, 0.02, 0.005), '#6b4a30', -sin(a) * 0.38, cos(a) * 0.38, 0, { rz: a, r: 0.8 }), P(K.box(0.16, 0.52, 0.012, 0.004), '#fff8ea', -sin(a) * 0.46 + cos(a) * 0.09, cos(a) * 0.46 + sin(a) * 0.09, 0, { rz: a, r: 0.85 })); for (var m = 0; m < 4; m++) { var u = 0.26 + m * 0.13; w.push(P(K.box(0.17, 0.014, 0.018, 0), '#6b4a30', -sin(a) * u + cos(a) * 0.09, cos(a) * u + sin(a) * 0.09, 0.004, { rz: a, r: 0.8 })); } }
        A.add(K.merge(b), mats.prop, { to: g, cast: false, recv: false }); A.add(K.merge(w), mats.prop, { to: h, cast: false, recv: false }); h.position.set(0, 1.04, 0.38); g.add(h); g.position.set(q[0], q[1], q[2]); g.scale.setScalar(q[3]); g.rotation.y = Math.atan2(-q[0], 6 * A.sgn - q[2]); scene.add(g); return h; });
      var fg = []; falls.forEach(function (f, i) { var a = hs(f[4], 8) * 1.2 + (f[0] > 0 ? PI * 0.75 : 0.25), w = (0.24 + f[3] * 0.045) * (f[4] > 5 ? 1.6 : 1), rm = rimK(f[4] * 1.7 + 1, a) * 1.0, r0 = f[3] * 0.5 * rm, Hq = [f[0] * A.sgn, f[1], f[2] * A.sgn, f[3]], rows = []; for (var j = 0; j <= 14; j++) { var t = j / 14, rr = j < 4 ? mix(r0, f[3] * rm * 0.98, j / 3) : f[3] * rm * 0.98 + 0.9 * Math.pow((j - 3) / 11, 0.6), y = j < 4 ? onIsle(Hq, f[3] * 0.8, f[4] * 1.7 + 1, A.sgn, a, 0.5 + 0.47 * j / 3)[1] + 0.05 : f[1] + 0.03 - Math.pow((j - 3) / 11, 1.5) * (f[1] - SEA), row = []; for (var c = -3; c <= 3; c++) { var s = c / 3 * w * (1 + 0.8 * t); row.push([f[0] + cos(a) * rr - sin(a) * s, y, f[2] + sin(a) * rr + cos(a) * s]); } rows.push(row); } fg.push(K.grid(rows, {})); var rl = f[3] * rm * 0.98 + 0.9; foam[i % 4].set(f[0] + cos(a) * rl, f[2] + sin(a) * rl, 0.9 + f[3] * 0.3); });
      fg.forEach(function (ge) { var fm = new T.Mesh(ge, A.fallM || (A.fallM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: G.time, tN: { value: V.grunge } }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 w;uniform float uT;uniform sampler2D tN;void main(){float e=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x);float n=texture2D(tN,vec2(u.x*.42+w.x*.05,u.y*.8-uT*.30)).r,m=texture2D(tN,vec2(u.x*.9,u.y*1.5-uT*.62)).r;float a=smoothstep(.25,.75,n*.6+m*.5+.12-u.y*.3)*e*smoothstep(1.,.86,u.y)*smoothstep(0.,.06,u.y);if(a<.004)discard;gl_FragColor=vec4(mix(vec3(.30,.66,.98),vec3(1.12,1.18,1.22),smoothstep(.3,.75,n*.6+m*.55)),a*.86);}' }))); fm.renderOrder = 20; scene.add(fm); });
    });

    /* ═════════ כדורים פורחים וציפורים ═════════ */
    B.push(function () {
      function skin(c1, c2) { var w = lo ? 512 : 1024, g = A.canvas(w, w), i, u = w / 16; for (i = 0; i < 16; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * u, 0, u + 1, w); } g.fillStyle = '#fff7e6'; g.fillRect(0, w * 0.33, w, w * 0.25); g.fillStyle = '#ffc93a'; g.fillRect(0, w * 0.33, w, w * 0.014); g.fillRect(0, w * 0.566, w, w * 0.014); g.fillStyle = c1; for (i = 0; i < 4; i++) { g.beginPath(); for (var j = 0; j < 10; j++) { var a = j * PI / 5 - PI / 2, r = w * (j % 2 ? 0.034 : 0.078); g.lineTo(w * (0.125 + i * 0.25) + cos(a) * r * 0.78, w * 0.46 + sin(a) * r); } g.closePath(); g.fill(); } g.fillStyle = 'rgba(30,20,50,.2)'; for (i = 0; i < 16; i++) g.fillRect(i * u - 1, 0, 2.5, w); g.fillStyle = '#ffc93a'; g.fillRect(0, 0, w, w * 0.03); return A.tex(g, { rep: true }); }
      var prof = K.curve([[0.15, 0], [0.30, 0.17], [0.62, 0.60], [0.9, 1.08], [1.0, 1.52], [0.94, 1.95], [0.73, 2.29], [0.38, 2.5], [0, 2.56]], lo ? 16 : 30), n = lo ? 32 : 80, rows = prof.map(function (q) { var row = []; for (var i = 0; i <= n; i++) { var a = (i % n) / n * TAU, r = q[0] * (1 + 0.05 * Math.abs(sin(a * 8))); row.push([cos(a) * r, q[1], sin(a) * r]); } return row; }), env = K.grid(rows, { wrap: true, flip: true });
      var bk = [P(K.box(0.42, 0.3, 0.42, 0.05, 2), '#b07a42', 0, -0.92, 0, { r: 0.85, g: '#7d5230' }), P(K.box(0.47, 0.06, 0.47, 0.025), '#6d4428', 0, -0.76, 0, { r: 0.7 }), P(K.cyl(0.06, 0.05, 0.16, 12), '#8d93a8', 0, -0.2, 0, { r: 0.3, m: 1 })]; [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (c) { bk.push(P(K.tube([[c[0] * 0.2, -0.78, c[1] * 0.2], [c[0] * 0.13, 0.03, c[1] * 0.13]], 0.012, 5), '#5b3c22', 0, 0, 0, { r: 0.8 })); }); bk = K.merge(bk);
      [[-9.0, -2.0, -2.0, 1.45, A.cols[A.me], '#ffffff'], [8.8, -2.9, 1.0, 1.55, A.cols[1 - A.me], '#ffffff'], [-10.6, -5.2, 4.2, 1.5, '#ffb52e', '#ff7a3c'], [11.6, -1.6, -6.4, 1.5, '#2fb7e8', '#eafaff'], [-1.8, -6.4, -8.2, 1.6, '#37c98a', '#f2ffe2'], [-15, 4, -30, 2.6, '#ff6b8f', '#ffffff'], [19, 6, -38, 3, '#8d6bff', '#ffffff']].forEach(function (q, i) {
        if (lo && i === 2) return; var g = new T.Group(), m = new T.MeshStandardMaterial({ map: skin(q[4], q[5]), roughness: 0.62 }), e; m.emissive = new T.Color('#ff9a4a'); m.emissiveIntensity = 0; e = A.add(env, m, { to: g, recv: false }); void e; A.add(bk, mats.prop, { to: g }); g.scale.setScalar(q[3]); g.position.set(q[0] * A.sgn, q[1], q[2] * A.sgn); scene.add(g); bal.push({ g: g, m: m, x: q[0] * A.sgn, y: q[1], z: q[2] * A.sgn, s: q[3], ph: i * 1.7, team: i === 0 ? A.me : i === 1 ? 1 - A.me : -1, f: 0 });
      });
      // ציפורים: כנפיים שמתנפנפות בכרטיס
      var bw = K.geo([0, 0, 0.13, 0, 0, -0.16, 0.24, 0.02, -0.03, 0.24, 0.02, -0.03, 0, 0, -0.16, 0.56, 0, -0.17, 0, 0, 0.13, -0.24, 0.02, -0.03, 0, 0, -0.16, -0.24, 0.02, -0.03, -0.56, 0, -0.17, 0, 0, -0.16, -0.035, 0, 0.1, 0.035, 0, 0.1, 0, 0, -0.34], null, null), bm = G.patch(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: T.DoubleSide }), { key: 'bkbird', v: 'float ph=float(gl_InstanceID)*1.37;float fl=sin(uT*(6.2+sin(ph)*1.1)+ph)*(.55+.45*sin(uT*.7+ph));transformed.y+=abs(position.x)*fl*.95;' });
      A.birds = [[-5.4, 15, 9], [-7.4, 24, 13], [3.5, 34, 8]].map(function (q, j) { var l = []; for (var i = 0; i < q[2]; i++) { var r = Math.ceil(i / 2), s = i % 2 ? 1 : -1; l.push([q[1] + s * r * 0.62 + hs(i, j) * 0.3, q[0] + hs(i, j + 3) * 0.5, -r * 0.72 - hs(j, i) * 0.3, 0, 0.8]); } var m = K.inst(bw, bm, l, { cast: false, recv: false }); m.frustumCulled = false; scene.add(m); return { m: m, w: [0.115, -0.07, 0.05][j], a: j * 2.2 }; });
    });

    /* ═════════ הקהל: רובוטים קטנים, כל אחד על אבן מרחפת משלו (או בסל של כדור פורח) ═════════ */
    B.push(function () {
      var Q = parts('#ff00ff', false), sh = [], re = [], le = [], m4 = new T.Matrix4(), e4 = new T.Euler(), q4 = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
      function add(l, x, y, z, rx, rz, led, pre) { l.forEach(function (g) { if (pre) g.applyMatrix4(pre); m4.compose(new T.Vector3(x, y, z), q4.setFromEuler(e4.set(rx || 0, 0, rz || 0)), one); g.applyMatrix4(m4); var c = g.attributes.color; if (led) le.push(g); else if (c.getX(0) > 0.9 && c.getY(0) < 0.05 && c.getZ(0) > 0.9) { c.array.fill(1); sh.push(g); } else re.push(g); }); }
      add(Q.body, 0, 0, 0); add(Q.head, 0, 0.535, 0, -0.18); add(Q.headL, 0, 0.535, 0, -0.18, 0, true);
      [-1, 1].forEach(function (s) { var z = s * 2.5, pre = new T.Matrix4().makeTranslation(0, -0.14, 0); add(Q.up.map(function (g) { return g.clone(); }), s * 0.205, 0.45, 0, 0.1, z); add(Q.fore.map(function (g) { return g.clone(); }), s * 0.205, 0.45, 0, 0.1, z, false, pre); add(Q.leg.map(function (g) { return g.clone(); }), s * 0.095, 0.25, 0, 0, s * 0.1); });
      // פנים שמחות ודגלון
      [-1, 1].forEach(function (s) { le.push(P(K.tor(0.026, 0.009, 4, 8, PI), '#ffffff', s * 0.066, 0.735, 0.214, { e: 1.9, rx: -0.18 })); }); re.push(P(K.cyl(0.011, 0.011, 0.5, 6, 0), '#f3efe6', 0.375, 0.98, 0, { r: 0.6 })); sh.push(P(K.extrude([[0, 0], [0.32, 0.1], [0, 0.2]], 0.014), '#ffffff', 0.385, 1.02, 0, { r: 0.7 }));
      var L2 = [], i, n = lo ? 12 : 30; for (i = 0; i < n; i++) { var s = i % 2 ? 1 : -1, u = Math.floor(i / 2) / (n / 2 - 1), a = mix(-1.18, 1.05, u) + (hs(i, 1) - 0.5) * 0.12, r = 1 + (i % 4 > 1 ? 0.24 : 0) + hs(i, 2) * 0.07; L2.push({ x: s * cos(a) * 7.5 * r * A.sgn, z: sin(a) * 8 * r * A.sgn, y: -2.5 + hs(i, 3) * 1.3 + (i % 4 > 1 ? 0.5 : -0.2), ph: hs(i, 4) * TAU, s: 0.7, team: s < 0 ? A.me : 1 - A.me, tile: true, h: 0 }); }
      bal.slice(0, lo ? 4 : 5).forEach(function (b, j) { [-1, 1].forEach(function (s) { L2.push({ b: b, ox: s * 0.11, oy: -0.95, oz: 0, ph: j * 2 + s, s: 0.44 * b.s, team: b.team < 0 ? j % 2 : b.team, h: 0, x: 0, y: 0, z: 0 }); }); });
      var cols = L2.map(function (q) { return new T.Color(A.cols[q.team]).lerp(new T.Color('#ffffff'), 0.5); }), mk = function (g, mat, c) { var m = new T.InstancedMesh(g, mat, L2.length); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; if (c) cols.forEach(function (q, i) { m.setColorAt(i, new T.Color(q)); }); scene.add(m); return m; };
      var ft = L2.filter(function (q) { return q.tile; }), tm = new T.InstancedMesh(A.tileG, mats.tile, ft.length), at = aI(A.tileG, ft.length); tm.instanceMatrix.setUsage(T.DynamicDrawUsage); tm.frustumCulled = false; tm.castShadow = true; tm.receiveShadow = true; scene.add(tm); ft.forEach(function (q, i) { at.setXYZW(i, 0, Math.floor(hs(i, 6) * 4) + hs(i, 7) * 0.9 + 0.05, q.team === 0 ? 3 : 4, 0); });
      fans = L2; fans.m = [mk(K.merge(sh), mats.prop, true), mk(K.merge(re), mats.prop), mk(K.merge(le), mats.led, true)]; fans.t = tm;
    });

    /* ═════════ מי שהפסיד בסוף: תלוי על שלושה בלונים ומתנדנד ברקע ═════════ */
    B.push(function () { var g = A.bunch = new T.Group(); [[-0.26, 1.72, 0.02], [0.27, 1.78, -0.05], [0, 2.08, 0.05]].forEach(function (q, i) { var c = i === 2 ? '#ffd23f' : i ? '#ffffff' : '#ff8a5c', l = K.sph(0.27, lo ? 16 : 28); A.add(P(l, c, q[0], q[1], q[2], { s: [1, 1.16, 1], r: 0.18 }), mats.gloss, { to: g, recv: false }); A.add(P(K.cone(0.04, 0.05, 8), c, q[0], q[1] - 0.325, q[2], { r: 0.3 }), mats.gloss, { to: g, recv: false }); [-1, 1].forEach(function (s) { A.add(P(K.tube([[q[0], q[1] - 0.33, q[2]], [s * 0.12, 0.93, 0.02]], 0.0045, 4), '#ffffff', 0, 0, 0, { r: 0.9 }), mats.prop, { to: g, recv: false }); }); }); g.visible = false; scene.add(g); });

    function start() {
      var warnAt = new Float64Array(NT), rise = new Float64Array(NT), ty = new Float32Array(NT), tv = new Float32Array(NT), hop = [], dm = new T.Object3D(), fin = 0, sc = [0, 0], ptAt = -1e9, ptCol = '#fff', who = -1, hype = [0, 0], joinT = 0, lastCd = 0, readyAt = 0, on1 = false, POD = [31], qy = new T.Quaternion(), q1 = new T.Quaternion(), e1 = new T.Euler(), v3 = new T.Vector3(), v4 = new T.Vector3(), m1 = new T.Matrix4(), one = new T.Vector3(1, 1, 1), conf = 0, wisp = 0, fallAt = [0, 0], i;
      for (i = 0; i < NT; i++) if (i !== 31) POD.push(i);
      C = D.three.blocksCore(ctx, { size: function () { return [V.w(), V.h()]; }, unit: function (f) { if (!base) return 40; var a = A.px0(0, 0, 0, f), b = A.px0(1, 0, 0, f); return Math.max(8, hypot(b[0] - a[0], b[1] - a[1])); }, me: function (f) { var b = bots[A.me]; return A.px0(b.x, 0.1, b.z, f); }, push: function () { pushFx(A.me, false, performance.now()); } });
      A.say([['נקודה!', A.cols[0]], ['נקודה!', A.cols[1]], ['תיקו!', '#ffffff']], 0.14);
      function tx(i) { return (i % W) + 0.5 - W / 2; } function tz(i) { return ((i / W) | 0) + 0.5 - L / 2; }
      function tileAt(x, z) { var c = Math.floor(x + W / 2), r = Math.floor(z + L / 2); return c < 0 || r < 0 || c >= W || r >= L ? -1 : r * W + c; }
      function chAt(i) { return i < 0 || !C.st ? '#' : C.st.t.charAt(i); }
      function dust(x, y, z, n, q) { q = q || {}; for (var j = 0; j < Math.ceil(n * V.q.parts); j++) A.P2.emit({ x: x + R(-1, 1) * (q.w || 0.45), y: y, z: z + R(-1, 1) * (q.w || 0.45), vx: R(-1, 1) * (q.v || 0.8), vy: R(0.1, 1) * (q.up || 0.7), vz: R(-1, 1) * (q.v || 0.8), life: R(0.5, 1) * (q.life || 0.9), c: q.c || '#efe0c4', a: q.a || 0.5, kind: 1, s0: R(0.12, 0.25) * (q.s || 1), s1: R(0.45, 0.8) * (q.s || 1), drag: 2.4, spin: R(-1, 1) }); }
      function pebbles(x, y, z, n, v, hot) { for (var j = 0; j < Math.ceil(n * V.q.parts); j++) A.P2.emit({ x: x + R(-0.45, 0.45), y: y, z: z + R(-0.45, 0.45), vx: R(-1, 1) * v, vy: R(0, 1) * v * 1.4, vz: R(-1, 1) * v, life: R(0.6, 1.2), c: hot && j % 2 ? '#ff7a2e' : j % 3 ? '#c9b08c' : '#8d6f66', glow: hot && j % 2 ? 2.4 : 1, kind: 3, s0: R(0.03, 0.085), s1: 0.02, g: 15, drag: 0.3, spin: R(-10, 10) }); }

      /* אבן נשברת: שבעה שברים שעפים ונופלים, אבק, גחלים, ועננים שמתנפחים למטה */
      function drop(i, t) {
        var s = { t: t, x: tx(i), z: tz(i), y: ty[i], q: Math.floor(tiles.sd[i]), p: [] }; chunks.c.forEach(function (c) { var a = Math.atan2(c[2], c[0]), v = R(0.15, 0.75); s.p.push([cos(a - s.q * PI / 2 * 0) * v, R(-0.6, 0.9), sin(a) * v, R(-4.4, 4.4), R(-2.4, 2.4), R(-4.4, 4.4)]); });
        chunks.slot[chunks.at] = s; chunks.aI.setXYZW(chunks.at, 1, tiles.sd[i], tiles.kd[i], 1); chunks.aI.needsUpdate = true; chunks.at = (chunks.at + 1) % chunks.n;
        dust(s.x, -0.1, s.z, 7, { v: 1.5, up: 1.2, s: 1.25, a: 0.62 }); pebbles(s.x, 0, s.z, 9, 1.9, true); A.puff(s.x, 0.05, s.z, '#ff8a3c', 0.9, 0.3, 0.16, 1.3);
        for (var j = 0; j < 9 * V.q.parts; j++) A.P1.emit({ x: s.x + R(-0.45, 0.45), y: 0, z: s.z + R(-0.45, 0.45), vx: R(-1, 1), vy: R(1, 3.4), vz: R(-1, 1), life: R(0.35, 0.8), c: j % 2 ? '#ff7a2a' : '#ffd08a', glow: 3, kind: 0, s0: R(0.05, 0.11), s1: 0.01, g: 3, drag: 1 });
        splash(s.x, s.z, 0.95, 1); neighbors(i, -0.75); A.bump(0.02);
      }
      function neighbors(i, v) { for (var j = 0; j < NT; j++) { var d = Math.max(Math.abs(tx(i) - tx(j)), Math.abs(tz(i) - tz(j))); if (d > 0 && d < 1.5) tv[j] += v; } }
      function splash(x, z, wait, k) {                            // נחיתה במים, הרחק למטה: טבעות, טיפות וקצף
        rip[ripN++ % 6].set(x, z, G.time.value + wait, k * 1.05);
        for (var j = 0; j < Math.ceil(8 * V.q.parts * k); j++) A.P2.emit({ x: x + R(-0.3, 0.3) * k, y: SEA + 0.1, z: z + R(-0.3, 0.3) * k, vx: R(-2.4, 2.4) * k, vy: R(3, 7.5) * k, vz: R(-2.4, 2.4) * k, life: R(0.5, 1), c: '#f2fbff', a: 0.95, kind: 0, s0: R(0.10, 0.2) * k, s1: 0.03, g: 14, drag: 0.4, wait: wait });
        for (j = 0; j < Math.ceil(4 * V.q.parts * k); j++) A.P2.emit({ x: x + R(-0.4, 0.4) * k, y: SEA + 0.3, z: z + R(-0.4, 0.4) * k, vx: R(-0.8, 0.8) * k, vy: R(0.6, 1.8) * k, vz: R(-0.8, 0.8) * k, life: R(0.6, 1.1), c: '#ffffff', a: 0.7, kind: 1, s0: 0.4 * k, s1: R(1, 1.7) * k, drag: 1.8, spin: R(-0.5, 0.5), wait: wait });
      }

      function pushFx(k, hit, t, again) {      // again = התנועה כבר הוצגה כשלחצתי, ועכשיו רק מוסיפים את הפגיעה
        var b = bots[k], o = bots[1 - k], a = Math.atan2(o.x - b.x, o.z - b.z), sx = sin(a), sz = cos(a), j; if (again) { if (hit) landed(k, a, sx, sz); return; } b.push = t; b.sqv += 3.4; WV.add(b.x, b.z, b.col, 1.25, 9); hop.push([b.x, b.z, t]); if (hop.length > 5) hop.shift();
        A.P1.emit({ x: b.x, y: 0.09, z: b.z, life: 0.36, c: b.col, glow: 1.7, kind: 7, s0: 0.2, s1: 1.25 }); A.P1.emit({ x: b.x + sx * 0.3, y: 0.42, z: b.z + sz * 0.3, life: 0.2, c: '#ffffff', glow: 1.6, kind: 4, s0: 0.12, s1: 0.62 });
        for (j = 0; j < 14 * V.q.parts; j++) { var q = a + R(-0.42, 0.42), v = R(3, 8); A.P1.emit({ x: b.x + sx * 0.28, y: R(0.25, 0.6), z: b.z + sz * 0.28, vx: sin(q) * v, vy: R(-0.4, 0.8), vz: cos(q) * v, life: R(0.12, 0.26), c: j % 3 ? '#ffffff' : b.col, glow: 1.8, kind: 2, s0: 0.022, s1: 0.006, rot: 0.1, drag: 3 }); }
        dust(b.x - sx * 0.2, 0.04, b.z - sz * 0.2, 4, { v: 1, up: 0.4, a: 0.42, w: 0.15 }); if (k === A.me && !spec) A.kick(-sx * 0.5, 0, -sz * 0.5); if (hit) landed(k, a, sx, sz);
      }
      function landed(k, a, sx, sz) {          // פגע: מכה, כוכבים וכל המסך מרגיש
        var b = bots[k], o = bots[1 - k], j;
        o.want = a + PI; o.sqv -= 5.2; o.hv = 1; A.puff(o.x, 0.5, o.z, '#ffffff', 1.15, 0.2, 0.13, 2.6); A.sparks(o.x, 0.5, o.z, { n: 20, v: 6.5, up: 0.7, c: ['#ffd23f', '#ffffff', b.col], s: 0.035, life: 0.4, g: 9, glow: 4, dir: [sx, sz], wide: 0.95 });
        for (j = 0; j < 7; j++) A.P1.emit({ x: o.x, y: 0.55, z: o.z, vx: sx * R(1, 4) + R(-1.5, 1.5), vy: R(1.2, 3.4), vz: sz * R(1, 4) + R(-1.5, 1.5), life: R(0.45, 0.8), c: '#ffd23f', glow: 3, kind: 6, s0: R(0.18, 0.34), s1: 0.05, g: 6, drag: 1, spin: R(-5, 5) });
        dust(o.x, 0.05, o.z, 7, { v: 1.6, up: 0.6, a: 0.6 }); var mine = spec || k === A.me || 1 - k === A.me; A.bump(mine ? 0.075 : 0.04); A.kick(sx * 1.5, 0, sz * 1.5); A.jolt(0.022); if (!spec && 1 - k === A.me) A.flash('#ff5a4a', 0.13); hype[k] = Math.max(hype[k], 0.7);
      }
      function fellFx(k, t) { var b = bots[k], o = bots[1 - k]; fallAt[k] = t; b.gone = false; b.sqv += 3; splash(b.x, b.z, 0.98, 1.7); A.bump(0.05); if (!crash || t - crash.t > 1000) crash = { k: k, x: b.x, z: b.z, sx: o.x, sz: o.z, t: t }; else { crash.sx = crash.x; crash.sz = crash.z; } }
      function newRound(t) {
        crash = null; fallAt = [0, 0]; for (var i = 0; i < NT; i++) { var old = C.st.t.charAt(i); warnAt[i] = 0; rise[i] = t + ((i % W) + ((i / W) | 0)) * 26; if (old !== '#') rise[i] = -rise[i]; }
        bots.forEach(function (b, k) { b.born = t; b.x = 0; b.z = k ? -3 : 3; b.want = b.face = k ? 0 : PI; b.w = { }; b.hy = 2.6; b.hv = 0; b.gone = false; b.push = -1e9; WV.add(b.x, b.z, b.col, 1.3, 7); });
      }

      /* ── האבנים ── */
      function tilesStep(dt, t, ph) {
        var s = C.st, l = ctx.left(), i, a = tiles.aI.array, now = performance.now(), ts = t / 1000, k, c, x, y, z, rx, rz, h, w, f, sc2, on = [], u = stage ? (t - fin) / 1000 - CUT : 0;
        for (i = hop.length - 1; i >= 0; i--) if (t - hop[i][2] > 900) hop.splice(i, 1);
        bots.forEach(function (b, k) { on.push(fallAt[k] ? -1 : tileAt(b.x, b.z)); });
        for (i = 0; i < NT; i++) {
          x = tx(i); z = tz(i); y = 0; rx = rz = 0; sc2 = 1; w = 0; f = 0; c = s ? s.t.charAt(i) : '0'; h = hs(i, 5);
          // קפיץ: האבן שוקעת קצת כשעומדים עליה, וקופצת מגל של דחיפה
          var tg = on[0] === i || on[1] === i ? -0.035 : 0; tv[i] += ((tg - ty[i]) * 230 - 15 * tv[i]) * dt; ty[i] = clamp(ty[i] + tv[i] * dt, -0.16, 0.12); y = ty[i];
          for (var j = 0; j < hop.length; j++) { var d = hypot(x - hop[j][0], z - hop[j][1]), q = (t - hop[j][2]) / 1000 - d / 8; if (q > 0 && q < 0.26 && d < 3.4) y += sin(q / 0.26 * PI) * 0.085 * (1 - d / 3.4); }
          if (stage) {                                            // במה מאותן אבנים, והשאר חגות מסביב
            var p = pod(i, u); x = p[0]; y = p[1]; z = p[2]; rx = p[3]; rz = p[4]; sc2 = p[5];
          } else if (c === '#') { sc2 = 0; }
          else {
            if (c !== '0' && ph !== 'over') {
              if (!warnAt[i]) warnAt[i] = t - (9 - +c) * 170; k = clamp((t - warnAt[i]) / 1500, 0.02, 1); w = k; f = sin(now / (40 + +c * 18)) > 0 ? 1 : 0; var am = 0.010 + k * 0.038; x += sin(now * 0.05 + i * 1.7) * am; z += cos(now * 0.043 + i * 2.3) * am; y += -0.055 * k + sin(now * 0.06 + i) * am * 0.5; rz = sin(now * 0.045 + i) * am * 1.35; rx = cos(now * 0.052 + i) * am * 1.35;
              if (Math.random() < dt * (3 + k * 16)) { pebbles(x + R(-0.4, 0.4), -0.15, z + 0.4 * A.sgn, 1, 0.5, k > 0.5); } if (k > 0.35 && Math.random() < dt * 9 * k) A.P1.emit({ x: x + R(-0.42, 0.42), y: 0.04, z: z + R(-0.42, 0.42), vx: R(-0.2, 0.2), vy: R(0.5, 1.6), vz: R(-0.2, 0.2), life: R(0.35, 0.7), c: '#ff8a34', glow: 3, kind: 0, s0: R(0.04, 0.08), s1: 0.01 });
              if (Math.random() < dt * 2.2 * k) dust(x, 0.02, z, 1, { v: 0.3, up: 0.8, a: 0.34, s: 0.8, c: '#d8b48e' });
            } else warnAt[i] = 0;
            if (rise[i]) { var hopOnly = rise[i] < 0, r0 = Math.abs(rise[i]), rt = (t - r0) / 500; if (rt < 0) { if (!hopOnly) sc2 = 0; } else if (rt < 1) { if (hopOnly) y += sin(rt * PI) * 0.16; else { y -= (1 - back(rt)) * 3; sc2 = 0.5 + 0.5 * rt; rx += (1 - rt) * (h - 0.5) * 2; rz += (1 - rt) * (hs(i, 8) - 0.5) * 2; } } else { rise[i] = 0; if (!hopOnly) dust(x, 0, z, 1, { v: 0.9, up: 0.2, a: 0.34 }); } }
            // לפני המשחק: האבנים מרחפות מפוזרות, ובספירה ננעלות למקום מהאמצע החוצה
            if (ph === 'wait' || ph === 'ask' || ph === 'count') {
              var dd = hypot(x, z * 0.8), st2 = i === 59 - 7 * 0 && false, k2 = ph === 'count' ? 1 - back(clamp(((3000 - l) / 1000 - 0.35 - dd * 0.26) / 0.5, 0, 1)) : 1, near = i === tileAt(0, 3) || i === tileAt(0, -3) ? 0.18 : 1; void st2; k2 *= near;
              x += x * 0.13 * k2; z += z * 0.13 * k2; y += ((h - 0.62) * 1.25 + sin(ts * 0.9 + h * 40) * 0.09) * k2; rx += (hs(i, 2) - 0.5) * 0.42 * k2 + sin(ts * 0.7 + i) * 0.03 * k2; rz += (hs(i, 4) - 0.5) * 0.42 * k2 + cos(ts * 0.6 + i) * 0.03 * k2;
              if (ph === 'count' && near === 1) { var hit = (3000 - l) / 1000 - 0.35 - dd * 0.26 > 0.32; if (hit && !tiles['l' + i]) { tiles['l' + i] = 1; dust(tx(i), -0.02, tz(i), 1, { v: 1, up: 0.25, a: 0.3 }); neighbors(i, -0.16); } }
            }
          }
          A.ty = A.ty || []; A.ty[i] = c === '#' && !stage ? 0 : y; dm.position.set(x, y, z); dm.rotation.set(rx, 0, rz); dm.scale.setScalar(sc2 || 0.0001); dm.updateMatrix(); dm.matrix.toArray(tiles.instanceMatrix.array, i * 16); k = i * 4; a[k] = w; a[k + 1] = tiles.sd[i]; a[k + 2] = tiles.kd[i]; a[k + 3] = f;
        }
        tiles.instanceMatrix.needsUpdate = true; tiles.aI.needsUpdate = true;
      }
      function pod(i, u) {
        var s = POD.indexOf(i), both = winner < 0, z = G.out(u / 0.55); if (both && s === 0) return [0, 0.43 - (1 - z) * 2, 0, 0, 0, 1];
        var lay = s; if (lay === 0) return [0, 0.86 - (1 - z) * 2.4, 0, 0, 0, 1]; if (lay <= 8) { var q = lay - 1; if (q > 3) q++; return [(q % 3 - 1) * 1, 0.43 - (1 - z) * 2, (((q / 3) | 0) - 1), 0, 0, 1]; }
        if (lay <= 24) { q = lay - 9; var ring = [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1]][q]; return [ring[0], -(1 - z) * 2, ring[1], 0, 0, 1]; }
        var h = hs(i, 11), h2 = hs(i, 12), a = (lay - 25) / 38 * TAU + u * (0.16 + h * 0.1), r = 4.3 + h * 3.6; return [cos(a) * r, -0.7 + h2 * 3.1 + sin(u * 1.3 + i) * 0.12 - (1 - z) * 4, sin(a) * r, sin(u * 0.6 + i) * 0.5, cos(u * 0.5 + i * 2) * 0.5, 0.62 + h * 0.3];
      }
      function chunkStep(t) {
        var act = 0, j, s; for (j = 0; j < chunks.n; j++) {
          s = chunks.slot[j]; var u = s ? (t - s.t) / 1000 : 9; if (s && u > 1.25) { chunks.slot[j] = s = null; }
          if (s) { act = 1; chunks.aI.array[j * 4 + 3] = Math.max(0, 1 - u * 1.15); }
          for (var k = 0; k < 7; k++) { var ar = chunks.m[k].instanceMatrix.array; if (!s) { for (var z = 0; z < 16; z++) ar[j * 16 + z] = 0; continue; }
            var c = chunks.c[k], p = s.p[k]; qy.setFromAxisAngle(v3.set(0, 1, 0), s.q * PI / 2); v3.set(c[0], c[1], c[2]).applyQuaternion(qy); q1.setFromEuler(e1.set(p[3] * u, p[4] * u, p[5] * u)).multiply(qy); v4.set(p[0], 0, p[2]).applyQuaternion(qy); v4.set(s.x + v3.x + v4.x * u, s.y + v3.y + p[1] * u - GRAV * u * u / 2, s.z + v3.z + v4.z * u);
            m1.compose(v4, q1, one); v3.set(-c[0], -c[1], -c[2]).applyMatrix4(m1); m1.setPosition(v3); m1.toArray(ar, j * 16); }
        }
        if (act || chunks.was) { chunks.m.forEach(function (m) { m.instanceMatrix.needsUpdate = true; m.visible = !!act; }); chunks.aI.needsUpdate = true; } else chunks.m.forEach(function (m) { m.visible = false; }); chunks.was = act;
      }

      /* ── השחקנים ── */
      function botStep(k, dt, t, ph) {
        var b = bots[k], s = C.st, P0 = s && s[k ? 'g' : 'h'], now = ctx.now(), S = { run: 0, sp: 0, push: -1, down: false, fall: -1, win: 0 }, o = bots[1 - k], y = 0, vx = 0, vz = 0, u; if (b.hy === undefined) { b.hy = 0; b.hv = 0; }
        if (stage) { b.ring.visible = false; stagePose(b, k, dt, t, S); return; }
        if (s) {
          var a = C.at(k), nx = a[0] - W / 2, nz = a[1] - L / 2; if (hypot(nx - b.x, nz - b.z) > 1.8) { b.x = nx; b.z = nz; } vx = a[2]; vz = a[3]; u = !spec && k === A.me ? 1 : 1 - exp(-60 * dt); b.x += (nx - b.x) * u; b.z += (nz - b.z) * u;
          S.sp = Math.min(4.5, hypot(vx, vz)); var down = P0[2] > now && !P0[4], mine = !spec && k === A.me, dr = mine ? C.dir : null, go = dr && hypot(dr[0], dr[1]) > 0.1 && now >= s.w && !s.n; S.down = down;
          if (S.sp > 0.4 || go) S.run = down ? 0 : 1; if (go && S.sp < 1.4) S.sp = 1.4;
          if (!down && !P0[4]) { if (go) b.want = Math.atan2(dr[0] * A.sgn, dr[1] * A.sgn); else if (S.sp > 0.5) b.want = Math.atan2(vx, vz); }
          if (t - b.push < 330) { S.push = (t - b.push) / 330; b.want = Math.atan2(o.x - b.x, o.z - b.z); }
          if (P0[4]) { if (!fallAt[k]) fallAt[k] = t - clamp(now - P0[4], 0, 3000); S.fall = (t - fallAt[k]) / 1000; y = -GRAV * S.fall * S.fall / 2; b.x += vx * dt * 0; }
          else { var ti = tileAt(b.x, b.z), c = chAt(ti); y = ti >= 0 ? A.ty[ti] || 0 : 0; S.scare = c !== '0' && c !== '#' ? 1 : 0; if (s.n && fallAt[1 - k]) S.win = clamp((t - fallAt[1 - k]) / 1000 * 2 - 0.9, 0, 1); }
          b.ax = (vx * cos(b.face) - vz * sin(b.face)); b.az = vx * sin(b.face) + vz * cos(b.face); S.ax = b.az; S.az = b.ax;
        } else { y = A.ty ? A.ty[tileAt(b.x, b.z)] || 0 : 0; S.win = 0; }
        b.face += angd(b.want, b.face) * (1 - exp(-17 * dt)); S.look = clamp(angd(Math.atan2(o.x - b.x, o.z - b.z), b.face) * 0.5, -0.6, 0.6);
        if (b.hy > 0 || b.hv) { b.hv -= 17 * dt; b.hy += b.hv * dt; if (b.hy <= 0) { b.hy = 0; b.hv = 0; b.sqv -= 3.6; dust(b.x, 0.04, b.z, 6, { v: 1.4, up: 0.35, a: 0.5 }); } } if (S.down && b.hv === 1) { b.hv = 3.1; b.hy = 0.01; }
        // צעדים: אבק ומעיכה קלה
        if (S.run && S.fall < 0) { var st = Math.floor(b.ph / PI); if (st !== b.foot) { b.foot = st; dust(b.x - sin(b.face) * 0.12, 0.03, b.z - cos(b.face) * 0.12, 1, { v: 0.4, up: 0.35, a: 0.34, s: 0.72, w: 0.06, life: 0.6 }); var fi = tileAt(b.x, b.z); if (fi >= 0) tv[fi] -= 0.16; } }
        var gone = S.fall > 1.12; b.g.visible = !gone; b.g.position.set(b.x, y + b.hy, b.z); b.g.rotation.set(0, b.face, 0); if (S.fall >= 0) { b.g.rotation.x = S.fall * 2.6; b.g.rotation.z = S.fall * 1.4 * (k ? 1 : -1); } b.g.scale.setScalar(1.06);
        pose(b, dt, t, S); var ok = !P0 || !P0[4]; b.ring.visible = ok; b.ring.position.set(b.x, y + 0.012, b.z); b.ring.rotation.z = 0; b.ru.a.value = ok ? 1 : 0;
        if (s && !spec && k === A.me) { var cd = C.cool() - now; b.ru.f.value = cd > 0 ? 1 - cd / 2500 : 1.01; if (lastCd > 0 && cd <= 0) readyAt = t; lastCd = cd; u = (t - readyAt) / 420; b.ru.p.value = readyAt && u < 1 ? u : 0; } else b.ru.f.value = 1.01;
      }
      function stagePose(b, k, dt, t, S) {
        var u = (t - fin) / 1000 - CUT, both = winner < 0, won = both || k === winner, sg = A.sgn; b.hy = 0; b.g.visible = true;
        if (won) { S.win = 1; b.g.position.set(both ? (k ? 0.72 : -0.72) * sg : 0, both ? 0.43 : 0.86, 0); b.g.rotation.set(0, (sg < 0 ? PI : 0) + 0.3 - u * 0.16, 0); b.g.scale.setScalar(1.12); }
        else { S.hang = 1; S.sad = 1; var x = (-2.9 + u * 0.5) * sg, y = 0.62 + u * 0.2 + sin(u * 1.4) * 0.06, z = -2.7 * sg; b.g.position.set(x, y, z); b.g.rotation.set(0, (sg < 0 ? PI : 0) + 0.45 + sin(u * 0.8) * 0.4, sin(u * 1.7) * 0.09); b.g.scale.setScalar(0.95); A.bunch.visible = true; A.bunch.position.copy(b.g.position); A.bunch.rotation.copy(b.g.rotation); A.bunch.scale.setScalar(0.95); }
        pose(b, dt, t, S);
      }
      function podium(t) {
        stage = true; crash = null; A.flash('#fff6e0', 0.8); A.sunL.position.set(-15 * A.sgn, 21, 19 * A.sgn); var c = winner < 0 ? ['#ffffff', A.cols[0], A.cols[1], '#ffd23f'] : [A.cols[winner], '#ffffff', '#ffd23f'], y = A.sgn < 0 ? PI : 0;
        [-1, 1].forEach(function (s) { A.confetti(s * 2.7 * cos(y), 0.1, -0.9 * A.sgn, -s * 0.22 * cos(y), 1.15, 0.12 * A.sgn, 120, { v: 11, s: 0.62, c: c, floor: -999 }); }); bots.forEach(function (b) { b.w = {}; }); hype = [1, 1]; WV.add(0, 0, winner < 0 ? '#ffffff' : A.cols[winner], 1.6, 6);
      }

      /* ── קהל, כדורים פורחים, ציפורים ── */
      function world(dt, t) {
        var ts = t / 1000, i, q, cel = stage ? 1 : 0; hype[0] *= exp(-0.75 * dt); hype[1] *= exp(-0.75 * dt);
        bal.forEach(function (b) { b.g.position.set(b.x + sin(ts * 0.19 + b.ph) * 0.6, b.y + sin(ts * 0.52 + b.ph) * 0.35, b.z + cos(ts * 0.16 + b.ph) * 0.35); b.g.rotation.y = ts * 0.1 + b.ph; b.f = Math.max(0, b.f - dt * 1.4); if (Math.random() < dt * 0.13 || (b.team >= 0 && hype[b.team] > 0.6 && b.f < 0.1)) b.f = 1; b.m.emissiveIntensity = b.f * 0.35; if (b.f > 0.25 && Math.random() < dt * 60) A.P1.emit({ x: b.g.position.x, y: b.g.position.y - 0.1 * b.s, z: b.g.position.z, vx: R(-0.2, 0.2), vy: R(1.6, 3), vz: R(-0.2, 0.2), life: 0.2, c: '#ffb14a', glow: 3, kind: 0, s0: 0.16 * b.s, s1: 0.03 }); });
        A.mills.forEach(function (m, i) { m.rotation.z = -ts * (0.8 + i * 0.25); }); A.birds.forEach(function (b) { b.m.rotation.y = b.a + ts * b.w; b.m.position.y = sin(ts * 0.3 + b.a) * 0.6; });
        var fi = 0, L2 = fans, md = fans.m, ta = fans.t.instanceMatrix.array; for (i = 0; i < L2.length; i++) {
          q = L2[i]; var h = Math.max(hype[q.team], cel * (winner < 0 || q.team === winner ? 1 : 0.25)), jp = Math.abs(sin(ts * (6.6 + (i % 5) * 0.35) + q.ph)) * (0.03 + h * 0.36) * (q.b ? 0.4 : 1), x = q.x, y = q.y, z = q.z; if (q.b) { var bp = q.b.g.position, c = cos(q.b.g.rotation.y), s = sin(q.b.g.rotation.y); x = bp.x + (q.ox * c + q.oz * s) * q.b.s; z = bp.z + (-q.ox * s + q.oz * c) * q.b.s; y = bp.y + q.oy * q.b.s; }
          else { y += sin(ts * 0.9 + q.ph) * 0.13; dm.position.set(x, y, z); dm.rotation.set(sin(ts * 0.8 + q.ph) * 0.04, q.ph * 0.2, cos(ts * 0.7 + q.ph) * 0.04); dm.scale.setScalar(0.74); dm.updateMatrix(); dm.matrix.toArray(ta, fi++ * 16); }
          dm.position.set(x, y + jp, z); dm.rotation.set(0, Math.atan2(-x, -z) + sin(ts * 1.7 + q.ph) * 0.16, sin(ts * 5.3 + q.ph) * (0.035 + h * 0.1)); dm.scale.setScalar(q.s); dm.updateMatrix(); md.forEach(function (m) { dm.matrix.toArray(m.instanceMatrix.array, i * 16); }); }
        md.forEach(function (m) { m.instanceMatrix.needsUpdate = true; }); fans.t.instanceMatrix.needsUpdate = true;
        foam.forEach(function (f) { if (f.z > 0 && Math.random() < dt * 7 * V.q.parts) A.P2.emit({ x: f.x + R(-0.4, 0.4) * f.z, y: SEA + 0.2, z: f.y + R(-0.4, 0.4) * f.z, vx: R(-0.4, 0.4), vy: R(0.3, 1), vz: R(-0.4, 0.4), life: R(0.9, 1.6), c: '#ffffff', a: 0.34, kind: 1, s0: 0.35 * f.z, s1: R(0.9, 1.4) * f.z, drag: 0.8, spin: R(-0.4, 0.4) }); });
        wisp += dt; if (wisp > 0.9) { wisp = 0; A.P2.emit({ x: R(-13, 13), y: R(-7.5, -4.5), z: R(-11, 11), vx: R(0.35, 0.8), vy: 0, vz: R(-0.2, 0.2), life: R(7, 11), c: '#ffffff', a: 0.26, kind: 1, s0: R(1.6, 2.6), s1: R(3.4, 5), drag: 0.01, spin: R(-0.05, 0.05) }); }
      }

      /* ── כתוביות וכפתורים ── */
      function hex(g, x, y, r) { g.beginPath(); for (var i = 0; i < 6; i++) g.lineTo(x + cos(i / 6 * TAU + PI / 6) * r, y + sin(i / 6 * TAU + PI / 6) * r); g.closePath(); }
      function hud(g, f, t) {
        var s = C.st, d = f.dpr, now = ctx.now(), i, p;
        bots.forEach(function (b, k) { var q = s[k ? 'g' : 'h']; if (q[4] || (crash && s.n)) return; if (spec) { p = A.px(b.x, 1.5 + b.hy, b.z, f); G.ui.tag(g, ctx.names[k ? 'guest' : 'host'], p[0], p[1], 15 * d * (ctx.big || 1), b.col, d); } else if (k === A.me && now < s.w && ctx.phase() === 'play') { p = A.px(b.x, 1.55 + b.hy, b.z, f); G.ui.tag(g, 'אתה', p[0], p[1], 18 * d, b.col, d); } });
        if (spec) return;
        var b = C.btn(f), col = A.cols[A.me], cd = C.cool() - now, k = clamp(1 - cd / 2500, 0, 1), rd = cd <= 0, tc = C.touch(), pu = clamp((t - bots[A.me].push) / 200, 0, 1), r = b.r * (tc ? 1.03 : 1.1) * (0.9 + 0.1 * pu), pl = rd ? clamp(1 - (t - readyAt) / 380, 0, 1) : 0;
        g.save(); g.lineJoin = 'round'; hex(g, b.x, b.y + 3 * d, r); g.fillStyle = 'rgba(8,6,18,.35)'; g.fill(); hex(g, b.x, b.y, r); g.fillStyle = rd ? col : 'rgba(12,10,26,.80)'; g.fill(); if (rd) { var gr = g.createLinearGradient(0, b.y - r, 0, b.y + r); gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fill(); }
        hex(g, b.x, b.y, r * 0.94); g.lineWidth = Math.max(3 * d, r * 0.085); g.strokeStyle = rd ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.16)'; g.stroke(); if (!rd) { var per = 6 * r * 0.94; g.setLineDash([per * k, per]); g.strokeStyle = col; g.stroke(); g.setLineDash([]); }
        if (pl > 0 && readyAt) { g.globalAlpha = pl; hex(g, b.x, b.y, r * (1.35 - pl * 0.35)); g.lineWidth = 3 * d; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; }
        var tx2 = rd ? '#fff' : 'rgba(255,255,255,.62)'; if (tc) G.ui.gm(g, 'דחיפה', b.x, b.y + d, r * 0.4, tx2); else { G.ui.gm(g, 'E', b.x, b.y - r * 0.16, r * 0.78, tx2); G.ui.sm(g, 'דחיפה', b.x, b.y + r * 0.44, r * 0.3, tx2); } g.restore();
        if (tc) {
          var J = C.joyPos(f), j = C.joy(), kx = J.x, ky = J.y; if (j) { var jx = j.x - J.x, jy = j.y - J.y, jl = hypot(jx, jy), m = Math.min(jl, J.r * 0.62); if (jl > 0) { kx += jx / jl * m; ky += jy / jl * m; } }
          g.save(); g.beginPath(); g.arc(J.x, J.y, J.r, 0, TAU); g.fillStyle = 'rgba(12,10,26,.52)'; g.fill(); g.lineWidth = 3 * d; g.strokeStyle = 'rgba(255,255,255,' + (j ? 0.9 : 0.42) + ')'; g.stroke(); g.lineWidth = 3.5 * d; g.lineCap = 'round'; g.lineJoin = 'round'; for (i = 0; i < 4; i++) { var a = i * PI / 2, lit = j && Math.abs(angd(Math.atan2(ky - J.y, kx - J.x), a)) < 0.8 && hypot(kx - J.x, ky - J.y) > J.r * 0.12; g.save(); g.translate(J.x, J.y); g.rotate(a); g.strokeStyle = lit ? col : 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(J.r * 0.72, -J.r * 0.13); g.lineTo(J.r * 0.85, 0); g.lineTo(J.r * 0.72, J.r * 0.13); g.stroke(); g.restore(); }
          g.beginPath(); g.arc(kx, ky + 3 * d, J.r * 0.42, 0, TAU); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); g.beginPath(); g.arc(kx, ky, J.r * 0.42, 0, TAU); g.fillStyle = j ? col : '#f1eefc'; g.fill(); var g2 = g.createRadialGradient(kx - J.r * 0.12, ky - J.r * 0.16, 0, kx, ky, J.r * 0.42); g2.addColorStop(0, 'rgba(255,255,255,.55)'); g2.addColorStop(1, 'rgba(40,20,80,.18)'); g.fillStyle = g2; g.fill(); g.restore();
        }
        if (now < s.w && s.r === 1 && ctx.phase() === 'play') { var tx3 = C.hint(), px = Math.min(17 * d, f.w / 25), rs = C.res() * d; g.font = '700 ' + px + 'px Heebo, Arial'; var w2 = g.measureText(tx3).width + 34 * d, yy = f.h * 0.5; void rs; G.ui.cut(g, f.w / 2 - w2 / 2, yy - px * 1.2, w2, px * 2.4, px * 0.6); g.fillStyle = 'rgba(9,8,18,.72)'; g.fill(); G.ui.sm(g, tx3, f.w / 2, yy, px, '#fff'); }
      }

      return {
        C: C, status: C.status, destroy: C.destroy, bots: bots,
        state: function (s) {
          var o = C.live ? C.st : null, t = performance.now(), j, push = [];
          if (o && s.r !== o.r) newRound(t); else if (o) for (j = 0; j < NT; j++) if (s.t.charAt(j) === '#' && o.t.charAt(j) !== '#') drop(j, t);
          if (!o) { joinT = t; bots.forEach(function (b, k) { var q = s[k ? 'g' : 'h']; b.x = q[0] - W / 2; b.z = q[1] - L / 2; }); sc = s.sc.slice(); }
          if (o && s.r === o.r) ['h', 'g'].forEach(function (k, j) { var q = s[k === 'h' ? 'g' : 'h'], p = o[k === 'h' ? 'g' : 'h']; if (s[k][5] !== o[k][5]) push.push([j, q[2] !== p[2] && q[2] > ctx.now()]); if (s[k][4] && !o[k][4]) fellFx(j, t); });
          C.state(s); push.forEach(function (q) { pushFx(q[0], q[1], t, q[0] === A.me && !spec && C.early); });
          if (o && (s.sc[0] !== sc[0] || s.sc[1] !== sc[1] || (s.n && !o.n))) { who = s.sc[0] > sc[0] ? 0 : s.sc[1] > sc[1] ? 1 : -1; ptAt = t + 60; ptCol = who < 0 ? '#ffffff' : A.cols[who]; sc = s.sc.slice(); if (who >= 0) { hype[who] = 1; WV.add(bots[who].x, bots[who].z, ptCol, 1.5, 8); } else hype = [0.6, 0.6]; }
        },
        frame: function (dt, t) {
          dtL = dt; var f = H.fitCanvas(cv), g = cv.getContext('2d'), s = C.st, ph = ctx.phase(); g.clearRect(0, 0, f.w, f.h);
          if (ph === 'over' && !fin) { fin = t; overV = (cs || A.home() || base).slice(); var r = ctx.result(); winner = !r ? -1 : r.winner === 'host' ? 0 : r.winner === 'guest' ? 1 : -1; if (winner >= 0) hype[winner] = 1; } if (fin && !stage && t - fin > CUT * 1000) podium(t);
          if (ph === 'count' && !on1 && ctx.left() < 520) { on1 = true; WV.add(0, 0, '#ffe2a8', 1.5, 13); A.bump(0.05); }
          C.frame(f); tilesStep(dt, t, ph); botStep(0, dt, t, ph); botStep(1, dt, t, ph); chunkStep(t); world(dt, t); WV.U.uW.value.length;
          var u = stage ? (t - fin) / 1000 - CUT : 0; if (stage) { var cc = winner < 0 ? ['#ffffff', A.cols[0], A.cols[1], '#ffd23f'] : [A.cols[winner], '#ffffff', '#ffd23f']; A.drizzle(dt, 0, 5.4, 0, 4.4, 4.4, { n: 95, c: cc, s: 0.62, floor: -999 }); conf += dt; if (conf > 0.55) { conf = 0; var a = R(0, TAU); A.firework(cos(a) * R(7, 12), R(4, 8), sin(a) * R(7, 12), cc[Math.floor(R(0, cc.length))], R(0.55, 0.9)); } }
          TU.uDim.value = 1; A.off[3] = spec && !stage ? sin(t / 7000) * 0.07 : 0; var pk = (t - ptAt) / 1300;
          A.look(dt, t); A.draw(dt); if (s && ph !== 'over') hud(g, f, t); if (pk > 0 && pk < 1 && !stage) A.shout(g, f, who < 0 ? 'תיקו!' : 'נקודה!', ptCol, pk, { score: sc, size: 0.14, y: 0.19 }); void u; void joinT;
        },
      };
    }
    return A.run(start, ready, fail);
  });
})();
