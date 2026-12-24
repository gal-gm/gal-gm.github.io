/* ============================================================
   1v1: ארבע בשורה. צעצוע שולחן על השולחן של GalGM: לוח לכה עם 42 טבעות אור, מטבעות כבדים, ושני רובוטים שמשחקים.
   הלוח הוא גם מסך: הספירה, האור של העמודה, הזמן שנשאר והניצחון נדלקים בטבעות ובמסגרת.
   החוקים בשרת. העכבר, העמודות, הזווית והגודל על המסך בדיוק כמו קודם.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.arena || !D.gfx.robots || !D.games) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, smooth = G.smooth, R = G.R, ease = G.ease, sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot, floor = Math.floor;
  var TOP = 7.75, TH = 0.3, CR = 0.445, UP = 1.75;             // TOP: הגובה שבו הדיסקית מחכה, UP: כמה הלוח עולה בסוף
  function cx(k) { return k - 3; } function cy(r) { return 1.2 + (5 - r); }
  // ציורים של 7 על 6 נקודות למסך הטבעות, וארבע בשורה בכל הכיוונים (עד שהמשחק מתחיל)
  var PIX = { 3: '.XXXXX......X...XXXX......X......X..XXXXX.', 2: '.XXXXX......X..XXXXX..X......X......XXXXX.', 1: '...X.....XX......X......X......X.....XXX..' }, IDLE = [[36, 37, 38, 39], [37, 31, 25, 19], [36, 29, 22, 15], [15, 23, 31, 39], [16, 17, 18, 19]];

  G.game('c4', function (ctx, T, ready, fail) {
    var spec = ctx.role === 'spec', me = ctx.role === 'guest' ? 1 : 0, li = spec ? 0 : me, sd = li ? [1, -1] : [-1, 1];      // sd: באיזה צד יושב כל שחקן (אני משמאל)
    var st = null, hover = -1, base = null, bKey = '', overV = null, winner = -1, over = null, fc = new T.PerspectiveCamera(34, 1, 0.1, 200), v1 = new T.Vector3(), v2 = new T.Vector3(), LY = null; fc.__sh = true;
    var A = G.arena(ctx, T, { fov: 34, near: 0.3, far: 300, ao: 0.5, aoFar: 27, cut: true, dof: true, look: { exp: 1, bloom: 0.42, thr: 1.25, sat: 1.12, con: 1.07, vig: 0.38, tint: [1.02, 1, 0.985], lift: [0.006, 0.003, 0.014], ao: 0.8 }, parts: [900, 900],
      fit: fit,
      idle: function (t) { var p = A.V.h() > A.V.w(); return [0, p ? 4.4 : 4.7, 0.6, 0.16 + sin(t * 0.17) * 0.62, 0.075 + 0.045 * sin(t * 0.13 + 1), p ? 31 : 16.5, 38]; },
      win: function (k) {
        var p = A.V.h() > A.V.w(), b0 = overV || base, l = over ? over.c : [0, 4], w = winner < 0 ? 0 : sd[winner], a = [l[0] * 0.7, mix(l[1], 4.1, 0.35), 0, b0[3] + 0.1, 0.24, base[5] * 0.72, 34], t0 = over ? (over.t - A.phaseAt) / 1000 : 0;
        var z = [w * 0.5, p ? 4.0 : 4.15, 0.8, w * (0.42 - Math.max(0, k - t0) * 0.09), p ? 0.1 : 0.06, p ? 31 : 17.8, 38]; return A.blend(A.blend(b0, a, ease((k - 0.1) / (t0 + 0.75))), z, ease((k - t0 - 0.75) / 1.15));
      } });
    // כל הלוח בתמונה, מאותה זווית ובאותו גודל כמו תמיד
    function fit(w, h) {
      var k = w + 'x' + h; if (k === bKey) return base; bKey = k; var lo = 4, hi = 80, pts = [[-4, 0.2], [4, 0.2], [-4, 9.3], [4, 9.3]]; fc.aspect = w / h; fc.updateProjectionMatrix(); v2.set(0.12, 0.32, 1).normalize();
      for (var it = 0; it < 28; it++) { var d = (lo + hi) / 2; fc.position.set(0, 4.1, 0).addScaledVector(v2, d); fc.lookAt(0, 4.1, 0); fc.updateMatrixWorld(); if (pts.every(function (q) { v1.set(q[0], q[1], 0).project(fc); return Math.abs(v1.x) < 0.95 && Math.abs(v1.y) < 0.95; })) hi = d; else lo = d; }
      base = [0, 4.1, 0, Math.atan2(0.12, 1), Math.asin(v2.y), hi, 34]; layout(w / h, hi); return base;
    }
    var V = A.V, K = A.K, P = K.P, scene = A.scene, B = A.steps, cv = A.cv, lo = A.lo, mats = {}, tex = {}, bd = new T.Group(), im = [], aG = [], RB = null;
    var led = new Float32Array(42 * 4), ledT = new T.DataTexture(led, 7, 6, T.RGBAFormat, T.FloatType), U = { tLed: { value: ledT }, uTc: { value: new T.Color('#ffffff') }, uTf: { value: 1 }, uTk: { value: 1 } }; ledT.needsUpdate = true; A.free(function () { ledT.dispose(); });
    scene.background = new T.Color('#0b0716'); var cl = A.cols[li], cr = A.cols[1 - li];

    /* ═════════ איפה יושבים: בצדדים כשהמסך רחב, ולפני הלוח בטלפון ═════════ */
    function layout(as, d) {
      var ty = Math.tan(17 * PI / 180), hw = ty * as * d, cy0 = 4.1 + d * 0.3028, zb = d * 0.9463 - cy0 / Math.tan(0.3076 + 0.2967), L = {};
      if (as >= 1) { L.x = clamp(hw - 2.3, 4.98, 6.05); L.s = clamp((L.x - 4.98) * 1.1 + 1.18, 1.18, 2.35); L.st = zb - 1.3; L.z = L.st - 0.62 * L.s; L.sx = as > 1.3 ? Math.min(L.x + 2.35, hw - 1.35) : L.x + 0.1; L.sz = as > 1.3 ? -0.5 : -1.9; L.wz = 4.7; L.nar = false; }
      else { L.s = clamp(0.95 + zb * 0.125, 1.1, 1.95); L.st = Math.max(1.2, zb - 1.75); L.z = L.st - 0.62 * L.s; L.x = ty * as * (d + 0.94 - 0.9463 * L.st) - 0.42 * L.s - 0.45; L.sx = 1.02; L.sz = L.st - 0.75; L.wz = L.st + 0.35; L.nar = true; }
      LY = L; L.sh = 0.12; if (stools.length) stools.forEach(function (g, p) { g.position.set(sd[p] * L.x + L.z * L.sh, 0, L.z - sd[p] * L.x * L.sh); g.scale.setScalar(L.s); });
    }
    var stools = [];

    /* ═════════ החדר, האור והחומרים ═════════ */
    B.push(function () {
      G.air(V, { sun: [-0.4, 0.75, 0.55], glow: [0.05, 0.02, 0.08], fall: 0 });
      A.sky = G.room(V, { eye: [1.8, 9, 14], box: [-34, -17, -15, 34, 38, 46], blur: 0.92, make: function (sc) {
        function S(c, r, m) { return new T.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.85 : r, metalness: m || 0 }); }
        function E(c, k, map) { return new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), toneMapped: false, map: map || null }); }
        function M(g, m, x, y, z, ry, to) { var o = new T.Mesh(g, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; (to || sc).add(o); return o; }
        function bx(w, h, d) { return new T.BoxGeometry(w, h, d); }
        function pl(c, k, x, y, z) { var l = new T.PointLight(c, k, 0, 2); l.position.set(x, y, z); sc.add(l); }
        var wall = S('#3a2d50'), i, s; wall.side = T.BackSide; M(bx(68, 55, 61), wall, 0, 10.5, 15.5); M(bx(66, 1.2, 24), S('#4b2c1f', 0.5), 0, -0.75, -3); sc.add(new T.HemisphereLight('#7a68b8', '#2a1822', 0.5));
        // פס אור מאחורי השולחן: כל צד בצבע של מי שיושב בו
        [-1, 1].forEach(function (s) { var c = s < 0 ? cl : cr; [[3, 46], [9, 46], [15.5, 30], [23, 11]].forEach(function (q) { pl(c, q[1], s * q[0], 0.4, -12.9); }); M(bx(27, 0.2, 0.2), E(c, 10), s * 13.8, -0.05, -14.7); });
        // שני מסכים
        [-1, 1].forEach(function (s) {
          var g = A.canvas(640, 360), c = s < 0 ? cl : cr, q = g.createLinearGradient(0, 0, 640, 360); q.addColorStop(0, '#0d0722'); q.addColorStop(0.75, c); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, 640, 360); 
          for (var j = 0; j < 3; j++) { g.globalAlpha = 0.16 + j * 0.07; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, 360); for (var w = 0; w <= 640; w += 16) g.lineTo(w, 214 + j * 44 + sin(w / (92 - j * 14) + j * 1.7 + s) * (34 - j * 7)); g.lineTo(640, 360); g.fill(); } g.globalAlpha = 1;
          var o = new T.Group(); o.position.set(s * 15.8, 6.3, -10.6); o.rotation.y = -s * 0.46; sc.add(o); M(bx(15.4, 9, 0.6), S('#0b0a12', 0.5), 0, 0, 0, 0, o); M(new T.PlaneGeometry(14.8, 8.3), E('#ffffff', 0.95, A.tex(g)), 0, 0, 0.32, 0, o); M(bx(2.4, 5, 0.6), S('#17151f', 0.4), 0, -4.4, -0.9, 0, o); pl(c, 26, s * 14, 5.5, -7);
        });
        // לוחות אור משושים, שלט ניאון ומדף
        var hx = [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1.5, 1], [-0.5, 1], [1.5, 1], [-2.5, -1], [2.5, -1]]; hx.forEach(function (q, j) { var c = new T.Color(cl).lerp(new T.Color(cr), clamp(q[0] / 5 + 0.5, 0, 1)); M(new T.CircleGeometry(1.42, 6), E('#' + c.getHexString(), [0.9, 0.35, 0.6, 0.35, 0.9, 1.3, 0.5, 1.3, 0.4, 0.4][j]), q[0] * 2.62, 8.7 + q[1] * 2.28, -14.85).rotation.z = PI / 6; });
        for (i = 0; i < 4; i++) { M(new T.TorusGeometry(1.45, 0.17, 10, 40), E('#ffffff', 1.5), (i - 1.5) * 3.7, 15.6, -14.5); M(new T.TorusGeometry(1.45, 0.36, 10, 40), E(i < 2 ? cl : cr, 3), (i - 1.5) * 3.7, 15.6, -14.75); } pl(cl, 70, 0, 15.6, -12);
        [-1, 1].forEach(function (s) { M(bx(13, 0.4, 3.2), S('#5b3623', 0.6), s * 20, 13.6, -13.4); var cc = ['#ffcf4a', cl, '#e9e4ff', cr, '#59c8ff', '#ff8a4a', '#f5f0ff']; for (var j = 0; j < 7; j++) { var h = 1.3 + (j * 53 % 17) / 9; M(j % 3 ? bx(1.05, h, 1.3) : new T.CylinderGeometry(0.62, 0.42, h, 16), S(cc[(j + (s > 0 ? 3 : 0)) % 7], 0.4, j % 3 ? 0 : 0.7), s * 20 - 5.3 + j * 1.75, 13.8 + h / 2, -13.2); } pl('#ffb870', 60, s * 20, 17.6, -11.4); });
        // שרשרת נורות
        var bc = ['#ffb765', '#ffb765', cl, '#ffb765', cr]; for (i = 0; i < 25; i++) { var x = -29 + i * 58 / 24, u = ((x + 29) / 14.5) % 1; M(new T.SphereGeometry(0.17, 8, 6), E(bc[i % 5], i % 5 === 2 || i % 5 === 4 ? 85 : 62), x, 11.5 - sin(u * PI) * 3.6 + (i * 37 % 7) * 0.07, -14.4); }
        // מאחורי המצלמה (רואים רק בהשתקפות): חלון, תאורת סטודיו רכה, ופס אור
        function lamp(w, h, c, k, x, y, z, rz) { var o = M(new T.PlaneGeometry(w, h), E(c, k), x, y, z); o.material.side = T.DoubleSide; o.lookAt(0, 4, 0); if (rz) o.rotateZ(rz); }
        lamp(20, 11, '#fff1de', 6.5, -15, 29, 22); lamp(3, 24, '#d4dcff', 5, 27, 13, 22); lamp(2.2, 26, cl, 4, -31, 9, 10); lamp(46, 7, '#a698ff', 0.75, -5, -7, 43, 0.34); lamp(30, 2.4, '#ffffff', 1.1, 6, -2, 44, 0.34); lamp(16, 14, '#4d6cff', 0.6, 30, 16, 38);
      } });
      scene.add(A.sky.mesh); A.free(A.sky.free); scene.environmentIntensity = 0.95; A.hemi = new T.HemisphereLight('#cbbcff', '#3a2230', 0.45); scene.add(A.hemi);
      var s = new T.DirectionalLight('#ffeed8', 2.7), c = s.shadow.camera; s.position.set(-9, 19, 15); s.target.position.set(0, 2.5, 0); s.castShadow = true; s.shadow.mapSize.set(V.q.shadow, V.q.shadow); c.left = -10.5; c.right = 10.5; c.top = 8.5; c.bottom = -7.5; c.near = 4; c.far = 48; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.018; s.shadow.radius = 2.2; scene.add(s, s.target);
      [[-13, 6, -11, cl], [13, 6, -11, cr]].forEach(function (q) { var l = new T.DirectionalLight(q[3], 1.9); l.position.set(q[0], q[1], q[2]); l.target.position.set(0, 3, 0); scene.add(l, l.target); });
      mats.prop = G.propMat(V, { key: 'c4', grime: 0.12 }); mats.gloss = G.propMat(V, { key: 'c4g', out: 'float hl=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(hl>.9)outgoingLight*=(.9+(hl-.9)*.22)/hl;', phys: V.lvl > 2, grime: 0.05, mat: V.lvl > 2 ? { clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.1 } : { envMapIntensity: 1.1 } }); mats.led = A.ledMat(null, { key: 'c4' });
      mats.chip = G.propMat(V, { key: 'c4c', phys: V.lvl > 2, grime: 0.03, mat: V.lvl > 2 ? { clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.05 } : { envMapIntensity: 1.05 }, vp: 'attribute float aG;varying float vG;', v: 'vG=aG;', fp: 'varying float vG;', emis: 'totalEmissiveRadiance+=vColor.rgb*vG;' });
      // הטבעות קוראות את הצבע שלהן מהמסך הקטן (7 על 6)
      mats.ring = A.ledMat(null, { key: 'c4r', u: U, vp: 'uniform sampler2D tLed;varying vec3 vL;', v: 'vec2 ce=floor(position.xy-vec2(-3.5,.7));vL=texture2D(tLed,(clamp(ce,vec2(0.),vec2(6.,5.))+.5)/vec2(7.,6.)).rgb;', fp: 'varying vec3 vL;', map: 'diffuseColor.rgb=vL*vM.z;' });
      // פס הזמן שמסביב ללוח: uv.x = המרחק מהאמצע למעלה
      mats.time = A.ledMat(null, { key: 'c4t', u: U, vp: 'varying vec2 vQ;', v: 'vQ=uv;', fp: 'varying vec2 vQ;uniform vec3 uTc;uniform float uTf,uTk;', map: 'float on=smoothstep(uTf+.006,uTf-.006,vQ.x),hd=exp(-abs(vQ.x-uTf)*70.)*step(.002,uTf);diffuseColor.rgb=uTc*(.05+on*2.1*uTk)+(uTc*.5+.5)*hd*3.2;' });
      mats.pad = A.ledMat(null, { key: 'c4p', u: U, fp: 'uniform vec3 uTc;uniform float uTk;', map: 'diffuseColor.rgb=uTc*(1.15+.35*sin(vWP.x*.9+vWP.z*.9-uT*2.4))*uTk;' });
    });

    /* ═════════ השולחן: עץ אגוז, ומשטח בד עם הדפס ═════════ */
    B.push(function () {
      A.lights([[-7, -13, 12, cl, 0.95], [-18, -12, 11, cl, 0.85], [7, -13, 12, cr, 0.95], [18, -12, 11, cr, 0.85], [-14, -7, 9, cl, 0.4], [14, -7, 9, cr, 0.4], [0, 0.4, 6.5, '#a99cff', 0.3], [-12, 6, 10, '#ffb06a', 0.2]], 0, -2, 50, 2.6);
      tex.wood = G.bake(V, 'float st=0.,am=.5;vec2 sc=vec2(5.,80.);for(int i=0;i<5;i++){vec2 p=u*sc,ip=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h21(mod(ip,sc)),b=h21(mod(ip+vec2(1.,0.),sc)),c=h21(mod(ip+vec2(0.,1.),sc)),d=h21(mod(ip+vec2(1.,1.),sc));st+=am*mix(mix(a,b,f.x),mix(c,d,f.x),f.y);sc*=2.;am*=.5;}' +
        'float w=u.y*6.+fbm3(u*3.,3.)*1.5+st*.25,rg=.5+.5*sin(w*6.2831853);rg=rg*rg;float pl=floor(u.y*4.),tn=h21(vec2(pl,3.)),se=smoothstep(.0,.006,abs(fract(u.y*4.)-.5)*-1.+.5);col=mix(vec3(.17,.085,.05),vec3(.44,.245,.135),clamp(st*.95+rg*.3-.1,0.,1.))*(.78+.4*tn);float po=smoothstep(.6,.72,st);col*=1.-po*.25;col*=mix(.35,1.,se);h=.5+st*.22-po*.1-(1.-se)*.5;ro=.42+st*.2;', { bump: 0.9 });
      var wd = G.patch(new (V.lvl > 2 ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(V.lvl > 2 ? { roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.22 } : { roughness: 0.45 }), { key: 'c4w', out: 'float hl=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(hl>.42)outgoingLight*=(.42+(hl-.42)*.1)/hl;', u: Object.assign({ tW: { value: tex.wood.map }, tWn: { value: tex.wood.normalMap } }, A.lmU), fp: A.lmGL + 'uniform sampler2D tW,tWn;', map: 'vec2 wq=vWP.xz*.07+vec2(.31,.17);diffuseColor.rgb=texture2D(tW,wq).rgb;', normal: 'vec3 wn=texture2D(tWn,wq).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(wn.x,0.,-wn.y,0.)).xyz*.5);', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*ltAt(vWP)+ltAt(vWP)*.05;' });
      A.add(K.box(66, 1.5, 34, 0.45, 3), wd, { cast: false }).position.set(0, -0.86, 2.1);
      var W = 23, Hh = 13.4, n = lo ? 1024 : 2048, g = A.canvas(n, Math.round(n * Hh / W)), k = n / W, i, q; g.scale(k, k); g.fillStyle = '#17112c'; g.fillRect(0, 0, W, Hh); q = g.createRadialGradient(11.5, 6.6, 0.5, 11.5, 6.6, 9); q.addColorStop(0, 'rgba(92,72,180,.62)'); q.addColorStop(1, 'rgba(40,28,90,0)'); g.fillStyle = q; g.fillRect(0, 0, W, Hh);
      [-1, 1].forEach(function (s) { var e = s < 0 ? 0 : W; q = g.createLinearGradient(e, 0, e - s * 9.5, 0); g.globalAlpha = 0.34; q.addColorStop(0, s < 0 ? cl : cr); q.addColorStop(1, 'rgba(23,17,44,0)'); g.fillStyle = q; g.fillRect(s < 0 ? 0 : W - 9.5, 0, 9.5, Hh); });
      g.globalAlpha = 1;
      tex.mat = A.tex(g); tex.weave = G.bake(V, 'vec2 q=u*24.;float c=mod(floor(q.x)+floor(q.y),2.);vec2 f=fract(q)-.5;float t=c>.5?cos(f.y*3.1416)*(.7+.3*cos(f.x*12.)):cos(f.x*3.1416)*(.7+.3*cos(f.y*12.));h=t*.8+vn(u*48.,48.)*.2;col=vec3(.72+.28*t);ro=.9;', { size: 512, bump: 0.8 });
      var pm = G.patch(new T.MeshStandardMaterial({ roughness: 0.94, map: tex.mat, envMapIntensity: 0.55 }), { key: 'c4m', u: Object.assign({ tV: { value: tex.weave.map }, tVn: { value: tex.weave.normalMap } }, A.lmU, U), fp: A.lmGL + 'uniform sampler2D tV,tVn;uniform vec3 uTc;uniform float uTk;', map: 'vec2 mq=vWP.xz*1.05;diffuseColor.rgb*=texture2D(tV,mq).r*1.12;', normal: 'vec3 wn=texture2D(tVn,mq).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(wn.x,0.,-wn.y,0.)).xyz*.45);',
        emis: 'vec2 me=vec2(' + (W / 2).toFixed(2) + ',' + (Hh / 2).toFixed(2) + ')-abs(vWP.xz-vec2(0.,.1));float ed=min(me.x,me.y);totalEmissiveRadiance+=diffuseColor.rgb*ltAt(vWP)*1.3+uTc*uTk*exp(-ed*3.2)*.34;' });
      var pts = A.rrect(W, Hh, 0.7, 8).map(function (p) { return [p[0], -p[1]]; }), sh = new T.ShapeGeometry(new T.Shape(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }))), uv = sh.attributes.uv, ps = sh.attributes.position; for (i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / W + 0.5, ps.getY(i) / Hh + 0.5); sh.rotateX(-PI / 2);
      var pad = A.add(sh, pm, { cast: false }); pad.position.set(0, 0, 0.1); var ring = pts.map(function (p) { return [p[0], 0, -p[1]]; }); ring.push(ring[0]); A.add(K.merge([P(K.tube(ring, 0.055, 8, false), '#ffffff', 0, -0.03, 0.1, { e: 1 })]), mats.pad, { cast: false, recv: false });
    });

    /* ═════════ הלוח ═════════ */
    B.push(function () {
      scene.add(bd); var n = lo ? 22 : 40, sh = new T.Shape(A.rrect(7.5, 6.5, 0.36, 8).map(function (p) { return new T.Vector2(p[0], p[1] + 3.7); })), r, k, i; for (r = 0; r < 6; r++) for (k = 0; k < 7; k++) { var hp = new T.Path(); hp.absarc(cx(k), cy(r), 0.47, 0, TAU, true); sh.holes.push(hp); }
      var m = new (V.lvl > 1 ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(V.lvl > 1 ? { color: '#ffffff', roughness: 0.38, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.05 } : { color: '#ffffff', roughness: 0.25, metalness: 0.4 });
      G.patch(m, { key: 'c4l', u: U, fp: 'uniform sampler2D tLed;float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}vec3 sL;',
        map: 'vec2 lq=vOP.xy-vec2(-3.,1.2),li=floor(lq);sL=vec3(0.);float dn=9.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec2 c=li+vec2(i,j);if(c.x<-.5||c.x>6.5||c.y<-.5||c.y>5.5)continue;float d=length(lq-c);dn=min(dn,d);sL+=texture2D(tLed,(c+.5)/vec2(7.,6.)).rgb*exp(-max(d-.46,0.)*7.)*smoothstep(1.05,.62,d);}' +
          'float fl=h2(floor(vOP.xy*150.)),gy=smoothstep(.4,7.,vOP.y);diffuseColor.rgb=mix(vec3(.030,.018,.105),vec3(.078,.045,.225),gy)*(.72+1.5*pow(fl,7.));vec2 be=vec2(3.75,3.25)-abs(vOP.xy-vec2(0.,3.7));float e=min(be.x,be.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.62,.2),.85*(1.-smoothstep(.010,.022,abs(e-.085))));diffuseColor.rgb*=mix(.45,1.,smoothstep(.47,.56,dn));',
        rough: 'roughnessFactor*=.8+.5*fl;', emis: 'totalEmissiveRadiance+=sL*.42;' });
      var f = new T.ShapeGeometry(sh, n); f.translate(0, 0, 0.28); A.add(f, m, { to: bd }); var bk = new T.ShapeGeometry(sh, n); bk.rotateY(PI); bk.translate(0, 0, -0.28); A.add(bk, m, { to: bd });
      // לוח מעושן מאחור: החור הריק תמיד כהה, והדיסקיות בולטות
      var sg = new T.PlaneGeometry(7.4, 6.4); sg.translate(0, 3.7, -0.2); var sm = A.add(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: U, vertexShader: 'varying vec2 q;void main(){q=position.xy-vec2(-3.5,.7);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform sampler2D tLed;void main(){vec2 c=clamp(floor(q),vec2(0.),vec2(6.,5.));vec4 l=texture2D(tLed,(c+.5)/vec2(7.,6.));float r=length(q-c-.5),f=l.a*smoothstep(.47,.30,r)*(.55+.9*smoothstep(.45,.0,r));gl_FragColor=vec4(vec3(.012,.008,.03)+l.rgb*f,clamp(.9+f,0.,1.));}' }), { to: bd, cast: false, recv: false }); sm.renderOrder = 1;
      // מסגרת מתכת מסביב
      var GD = '#d9b36a', CH = '#dfe4f6', L = [], E = [], IN = [], fr = A.sweep(A.path(A.rrect(7.7, 6.7, 0.45, 10), true), [[-0.17, 0.27], [-0.13, 0.35], [-0.03, 0.35], [0.045, 0.28], [0.045, -0.28], [-0.03, -0.35], [-0.13, -0.35], [-0.17, -0.27]], [{ c: CH, r: 0.16, m: 1 }, { c: CH, r: 0.2, m: 1 }, { c: CH, r: 0.14, m: 1 }, { c: '#1c1440', r: 0.25, m: 0.6 }, { c: CH, r: 0.14, m: 1 }, { c: CH, r: 0.2, m: 1 }, { c: CH, r: 0.16, m: 1 }]); fr.rotateX(PI / 2); fr.translate(0, 3.7, 0); L.push(fr);
      // הטבעות: כרום מבחוץ, פס אור בפנים
      function ringAt(prof, c, o) { var a = [], g = K.lathe(prof, n); g.rotateX(PI / 2); for (var r = 0; r < 6; r++) for (var k = 0; k < 7; k++) a.push(P(g, c, cx(k), cy(r), 0, o)); return a; }
      var pr = [[0.492, 0.28], [0.486, 0.318], [0.462, 0.337], [0.44, 0.324]], pl = [[0.44, 0.324], [0.408, 0.272]], inv = function (p) { return p.slice().reverse().map(function (q) { return [q[0], -q[1]]; }); };
      L = L.concat(ringAt(pr, CH, { r: 0.3, m: 1 }), lo ? [] : ringAt(inv(pr), CH, { r: 0.3, m: 1 })); IN = ringAt([[0.408, 0.272], [0.408, -0.272]], '#2b2058', { r: 0.4, m: 0.3 }); E = ringAt(pl, '#ffffff', { e: 1 }).concat(lo ? [] : ringAt(inv(pl), '#ffffff', { e: 1 }));
      // חריצים למעלה
      L.push(P(K.box(7.16, 0.05, 0.42, 0.01), '#050409', 0, 7.1, 0, { r: 0.8 })); [-1, 1].forEach(function (s) { L.push(P(K.box(7.3, 0.1, 0.07, 0.025, 2), CH, 0, 7.125, s * 0.235, { r: 0.16, m: 1 })); }); for (k = 0; k <= 7; k++) L.push(P(K.box(0.075, 0.1, 0.44, 0.025), CH, k - 3.5, 7.125, 0, { r: 0.16, m: 1 })); for (k = 0; k < 7; k++) E.push(P(K.box(0.46, 0.034, 0.03, 0.012), '#ffffff', cx(k), 7.125, 0.276, { e: 1.2 }));
      A.add(K.merge(L), mats.gloss, { to: bd }); A.add(K.merge(IN), mats.prop, { to: bd, cast: false }); var e2 = A.add(K.merge(E), mats.ring, { to: bd, cast: false, recv: false }); e2.renderOrder = 2;
      // פס הזמן
      var rr = A.rrect(7.26, 6.26, 0.3, 14), rp = []; rr.forEach(function (a, i) { var b = rr[(i + 1) % rr.length]; rp.push(a); if (a[0] * b[0] < 0 && Math.abs(a[1] - b[1]) < 1e-6) rp.push([0, a[1]]); }); var tp = A.path(rp, true), S = tp[tp.length - 1][4], zs = tp.filter(function (p) { return p[1] < -3.129; }), s0 = (zs[0][4] + zs[zs.length - 1][4]) / 2, tg = A.sweep(tp, [[-0.036, 0.27], [-0.024, 0.303], [0.024, 0.303], [0.036, 0.27]], [{ c: '#ffffff', e: 1 }]), tu = tg.attributes.uv; for (i = 0; i < tu.count; i++) { var q = (tu.getX(i) - s0) / S; q -= Math.round(q); tu.setXY(i, Math.abs(q) * 2, 0); } tg.rotateX(PI / 2); tg.translate(0, 3.7, 0); var tm = A.add(tg, mats.time, { to: bd, cast: false, recv: false }); tm.renderOrder = 2;
      // תחתית שנפתחת
      A.gate = [-1, 1].map(function (s) { var g = K.box(3.62, 0.11, 0.56, 0.03, 2); g.translate(-s * 1.81, 0, 0); var o = A.add(P(g, CH, 0, 0, 0, { r: 0.18, m: 1 }), mats.gloss, { to: bd }); o.position.set(s * 3.64, 0.275, 0); return o; });
      // זרועות שנוסעות עם הלוח
      var Q = []; [-1, 1].forEach(function (s) { Q.push(P(K.cyl(0.085, 0.085, 5.2, 20, 0.02), CH, s * 4.13, 3.4, 0, { r: 0.1, m: 1 }), P(K.box(0.42, 0.5, 0.52, 0.09, 2), '#2a2150', s * 4.03, 6.15, 0, { r: 0.3, m: 0.5 }), P(K.cyl(0.09, 0.09, 0.56, 18, 0.02), GD, s * 4.1, 6.15, 0, { rx: PI / 2, r: 0.2, m: 1 }), P(K.box(0.3, 0.34, 0.46, 0.07, 2), '#2a2150', s * 3.97, 0.8, 0, { r: 0.3, m: 0.5 })); }); A.add(K.merge(Q), mats.gloss, { to: bd });
      // רגליים: עומדות על השולחן ולא זזות
      var F = [], FE = []; [-1, 1].forEach(function (s) {
        F.push(P(K.box(0.9, 0.2, 3.36, 0.06, 2), CH, s * 4.13, 0.12, 0, { r: 0.2, m: 1 }), P(K.box(0.8, 0.12, 3.24, 0.05, 3), '#2a2150', s * 4.13, 0.215, 0, { r: 0.5, m: 0.3 }), P(K.box(0.36, 4.9, 0.6, 0.12, 3), '#231a48', s * 4.14, 2.62, 0, { r: 0.26, m: 0.5 }), P(K.box(0.42, 0.18, 0.66, 0.06, 2), CH, s * 4.14, 5.08, 0, { r: 0.16, m: 1 }), P(K.box(0.42, 0.14, 0.66, 0.05, 2), CH, s * 4.14, 0.36, 0, { r: 0.16, m: 1 }));
        [-1, 1].forEach(function (z) { F.push(P(K.cyl(0.2, 0.22, 0.08, 20, 0.02), '#0e0c16', s * 4.13, 0.03, z * 1.4, { r: 0.8 }), P(K.cyl(0.13, 0.13, 0.05, 20, 0.02), GD, s * 4.13, 0.275, z * 1.36, { r: 0.22, m: 1 })); FE.push(P(K.box(0.05, 4.1, 0.03, 0.012), s < 0 ? cl : cr, s * 4.14, 2.7, z * 0.305, { e: 2.1 })); }); FE.push(P(K.box(0.03, 0.05, 2.9, 0.012), s < 0 ? cl : cr, s * 4.565, 0.13, 0, { e: 2.4 }));
      }); A.add(K.merge(F), mats.gloss); A.add(K.merge(FE), mats.led, { cast: false, recv: false }).renderOrder = 2;
    });

    /* ═════════ הדיסקיות: מטבעות כבדים. GM רק ל-GalGM, ולכל אחד אחר סימן משלו ═════════ */
    B.push(function () {
      [0, 1].forEach(function (p) {
        var c = new T.Color(A.cols[p]), hsl = {}; c.getHSL(hsl); var main = '#' + new T.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), clamp(hsl.l * 0.86, 0.3, 0.6)).getHexString(), deep = '#' + new T.Color().setHSL(hsl.h, Math.min(1, hsl.s), hsl.l * 0.4).getHexString(), L = [], n = lo ? 22 : 44, IV = '#fff6e4', i;
        var rim = K.lathe([[0.292, -0.112], [0.306, -0.15], [0.392, -0.15], [0.43, -0.13], [CR, -0.095], [CR, 0.095], [0.43, 0.13], [0.392, 0.15], [0.306, 0.15], [0.292, 0.112]], n), dsk = K.lathe([[0, -0.112], [0.292, -0.112]], n), ds2 = K.lathe([[0.292, 0.112], [0, 0.112]], n); [rim, dsk, ds2].forEach(function (g) { g.rotateX(PI / 2); });
        L.push(P(rim, main, 0, 0, 0, { r: 0.26 }), P(dsk, deep, 0, 0, 0, { r: 0.32 }), P(ds2, deep, 0, 0, 0, { r: 0.32 }));
        for (i = 0; i < 8; i++) { var a = (i + 0.5) / 8 * TAU, sp = lo ? new T.BoxGeometry(0.075, 0.052, 0.02) : K.box(0.075, 0.052, 0.02, 0.008); [-1, 1].forEach(function (s) { L.push(P(sp, IV, cos(a) * 0.35, sin(a) * 0.35, s * 0.147, { rz: a, r: 0.35 })); }); L.push(P(new T.BoxGeometry(0.014, 0.1, 0.17), IV, cos(a) * 0.442, sin(a) * 0.442, 0, { rz: a, r: 0.35 })); }
        [0, PI].forEach(function (ry) { var o = { ry: ry, r: 0.28 }, z = ry ? -0.122 : 0.122; A.emblem(p, 0.21, 0.05, IV, 0, 0, z, o).forEach(function (q) { L.push(q); }); });
        var g = K.merge(L), at = new T.InstancedBufferAttribute(new Float32Array(22), 1); at.setUsage(T.DynamicDrawUsage); g.setAttribute('aG', at); aG.push(at); var q = new T.InstancedMesh(g, mats.chip, 21); q.instanceMatrix.setUsage(T.DynamicDrawUsage); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; scene.add(q); im.push(q);
      });
    });

    /* ═════════ מה שעוד על השולחן ═════════ */
    B.push(function () {
      [0, 1].forEach(function (p) {                             // הכיסאות של הרובוטים
        var c = A.cols[p], g = new T.Group(), L = [P(K.lathe([[0, 0], [0.3, 0], [0.32, 0.02], [0.3, 0.05], [0.07, 0.075], [0.05, 0.12], [0.05, 0.34]], 40), '#dfe4f6', 0, 0, 0, { r: 0.16, m: 1 }), P(K.lathe([[0.05, 0.31], [0.2, 0.34], [0.21, 0.37], [0, 0.37]], 32), '#17132a', 0, 0, 0, { r: 0.5 }), P(K.lathe([[0.2, 0.36], [0.262, 0.385], [0.272, 0.425], [0.25, 0.465], [0.16, 0.485], [0, 0.482]], 40), c, 0, 0, 0, { r: 0.55 }), P(K.tor(0.262, 0.011, 6, 48), '#fff6e4', 0, 0.418, 0, { rx: PI / 2, r: 0.5 })];
        A.add(K.merge(L), mats.prop, { to: g }); A.add(K.merge([P(K.tor(0.304, 0.008, 6, 48), c, 0, 0.03, 0, { rx: PI / 2, e: 2.2 })]), mats.led, { to: g, cast: false, recv: false }); scene.add(g); stools.push(g);
      }); if (LY) layout(V.w() / V.h(), base[5]);
      // מקלדת, ספל ומיקרופון מאחור
      var X = 11.6, Z = -7.2, L = [P(K.box(13.6, 0.55, 5.1, 0.2, 2), '#1a1630', X, 0.25, Z, { r: 0.35, m: 0.5 })], key = K.box(0.76, 0.42, 0.76, 0.12, 1), list = [], cols = [], i, j; for (j = 0; j < 5; j++) for (i = 0; i < 15; i++) { if (j === 4 && i > 3 && i < 10) continue; list.push([X - 6.05 + i * 0.865, 0.78 + j * -0.03, Z - 1.75 + j * 0.88, 0, 1, 1]); cols.push(i === 0 || (i + j * 3) % 13 === 0 ? (i < 7 ? cl : cr) : '#34305a'); }
      A.add(K.inst(P(key, '#ffffff', 0, 0, 0, { r: 0.5 }), mats.prop, list, { cols: cols }), null, { cast: false }); L.push(P(K.box(5.1, 0.42, 0.76, 0.12), '#34305a', X - 6.05 + 6.5 * 0.865, 0.66, Z + 1.77, { r: 0.5 }));
      A.add(new T.PlaneGeometry(13.1, 4.6).rotateX(-PI / 2), new T.ShaderMaterial({ toneMapped: false, fog: false, uniforms: { uT: G.time, a: { value: new T.Color(cl) }, b: { value: new T.Color(cr) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float uT;uniform vec3 a,b;void main(){float w=.5+.5*sin(u.x*9.-uT*2.2+u.y*2.);gl_FragColor=vec4(mix(a,b,w)*(1.6+1.2*w),1.);}' }), { cast: false, recv: false }).position.set(X, 0.545, Z);
      var mx = -9.7, mz = -4.7, ce = '#f1ecff'; L.push(P(K.lathe([[0, 0], [0.82, 0], [0.92, 0.08], [0.96, 0.5], [0.96, 2.0], [0.93, 2.06], [0.88, 2.0], [0.86, 0.6], [0, 0.55]], 48), ce, mx, 0, mz, { r: 0.25 }), P(K.lathe([[0.97, 0.55], [0.972, 0.55], [0.972, 0.95], [0.97, 0.95]], 48), cl, mx, 0, mz, { r: 0.25 }), P(K.lathe([[0, 1.72], [0.885, 1.72]].reverse(), 40), '#2b140b', mx, 0, mz, { r: 0.08 }), P(K.tube(K.curve([[mx - 0.93, 1.65, mz + 0.05], [mx - 1.6, 1.6, mz + 0.18], [mx - 1.62, 0.75, mz + 0.18], [mx - 0.93, 0.5, mz + 0.05]], 18), 0.13, 12), ce, 0, 0, 0, { r: 0.25 }));
      A.mug = [mx, 1.8, mz];
      var ix = -13.6, iz = -7.6; L.push(P(K.cyl(1.5, 1.6, 0.24, 40, 0.06), '#1a1630', ix, 0.05, iz, { r: 0.3, m: 0.6 }), P(K.cyl(0.13, 0.13, 3.4, 16, 0.02), '#dfe4f6', ix, 1.75, iz, { r: 0.15, m: 1 }), P(K.lathe([[0, 3.3], [0.78, 3.35], [0.86, 3.5], [0.86, 5.0], [0.8, 5.1], [0, 5.12]], 40), '#241d44', ix, 0, iz, { r: 0.35, m: 0.6 }), P(K.lathe([[0.86, 5.1], [0.9, 5.16], [0.9, 6.2], [0.72, 6.75], [0.3, 7.0], [0, 7.03]], 40), '#8f92a8', ix, 0, iz, { r: 0.45, m: 1 }), P(K.tor(0.9, 0.05, 8, 48), '#d9b36a', ix, 5.12, iz, { rx: PI / 2, r: 0.2, m: 1 }));
      A.add(K.merge(L), mats.gloss); A.add(K.merge([P(K.tor(0.875, 0.04, 6, 48), '#ff3b4f', ix, 4.6, iz, { rx: PI / 2, e: 5 })]), mats.led, { cast: false, recv: false });
      // אור שיורד על העמודה שבוחרים
      A.ray = new T.Mesh(new T.PlaneGeometry(0.98, 6.95), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, uniforms: { c: { value: A.col[me] }, k: { value: 0 }, uT: G.time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,uT;void main(){float x=abs(u.x-.5)*2.,e=smoothstep(1.,.86,x);float y=1.-u.y,s=.5+.5*sin(y*22.-uT*11.);gl_FragColor=vec4(c*k*e*(.05+.2*pow(x,6.)+.07*pow(s,5.))*(1.-y*.45),1.);}' })); A.ray.position.set(0, 3.72, 0.36); A.ray.renderOrder = 30; A.over.add(A.ray);
    });
    var RM = { gloss: null, led: null }; B.splice(1, 0, function () { RM.gloss = mats.gloss; RM.led = mats.led; }); RB = G.robots(A, RM, {});

    function start() {
      fit(V.w(), V.h());
      A.say([['ארבע!', A.cols[0]], ['ארבע!', A.cols[1]], ['תיקו!', '#ffffff'], ['חמש!', A.cols[0]], ['חמש!', A.cols[1]], ['שש!', A.cols[0]], ['שש!', A.cols[1]], ['שבע!', A.cols[0]], ['שבע!', A.cols[1]]], 0.15);
      A.P2.mat.uniforms.lit.value.setRGB(1.15, 1.05, 0.98); A.P2.mat.uniforms.amb.value.setRGB(0.35, 0.3, 0.42); A.P2.mat.uniforms.uSm.value.set(1.5, 6, 0.4);
      var white = new T.Color('#ffffff'), lx = new Float32Array(42 * 3), rip = [], ch = [[], []], cell = [], used = [0, 0], hand = null, pend = null, seen = false, lift = 0, bs = 0, bv = 0, lowAt = 0, dtL = 0.016, qa = new T.Quaternion(), qb = new T.Quaternion(), qF = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -PI / 2), ZA = new T.Vector3(0, 0, 1), YA = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), m4 = new T.Matrix4(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vn = new T.Vector3(), nt0 = 0;
      for (var i0 = 0; i0 < 42; i0++) { cell.push(null); if (i0 < 21) [0, 1].forEach(function (p) { ch[p].push({ p: p, id: i0, m: 's', x: 0, y: 0, z: 0, q: new T.Quaternion(), yaw: R(0, TAU), ox: R(-0.035, 0.035), oz: R(-0.035, 0.035), g: 0 }); }); }
      var bot = [0, 1].map(function (p) { return { b: RB.bots[p], p: p, x: sd[p] * LY.x, z: LY.z, y: 0, seat: 1, to: 1, t: 0, face: 0, pt: -1e9, wave: 0, S: {} }; });
      function stackPos(p, k, o) { var i = 20 - k, s = i % 3, l = floor(i / 3), c = ch[p][k], a = [[-0.47, -0.27], [0.47, -0.27], [0, 0.54]][s]; o.set(sd[p] * LY.sx + LY.sz * LY.sh + a[0] + c.ox, (l + 0.5) * TH, LY.sz - sd[p] * LY.sx * LY.sh * 0.6 + a[1] + c.oz); return o; }

      /* ── המכונאות: מה מונח איפה ── */
      function drop(i, p, fresh, pred) {
        var id = used[p]++, c = ch[p][id], t = performance.now(), k = i % 7, r = floor(i / 7), y = cy(r), q = { p: p, id: id, i: i, k: k, r: r, y: y, t0: -1, hit: true, a0: 0, a1: R(-0.2, 0.2), pred: pred ? t : 0, j: 0 };
        if (!c) return q; c.m = 'c'; c.cell = q; cell[i] = q; if (!fresh) return q;
        var hd = hand && hand.p === p ? hand : null; if (hd) { q.x0 = hd.x; q.y0 = hd.y; q.z0 = hd.z; q.a0 = hd.rz; } else { stackPos(p, id, va); q.x0 = va.x; q.y0 = va.y + 1; q.z0 = va.z; } if (hd) hand = null;
        var d = hypot(q.x0 - cx(k), q.y0 - TOP, q.z0); q.tf = d < 0.2 ? 0 : clamp(40 + d * 16, 40, 150); q.dur = 220 + (8.4 - y) * 55; q.t0 = t; q.hit = false; q.q0 = c.q.clone(); q.row = -1; bot[p].pt = t; nt0 = t + q.tf + q.dur * 0.62 + 90; ctx.sfx('drop', { fall: (q.tf + q.dur * 0.62) / 1000 }); return q;
      }
      function back(i) { var q = cell[i]; if (!q) return; cell[i] = null; var c = ch[q.p][q.id]; c.m = 's'; c.cell = null; used[q.p]--; }
      function sync() {
        if (!st) return; var i, v, q, n = 0;
        if (pend && (st.turn !== ctx.role || st.last !== pend.last) && st.b.charCodeAt(pend.i) - 49 !== me) { back(pend.i); pend = null; }      // נגמר הזמן והשרת בחר אחרת
        for (i = 0; i < 42; i++) { v = st.b.charCodeAt(i) - 49; q = cell[i]; if (v < 0) { if (q && !q.pred) { back(i); } continue; } n++; if (q && q.p === v) { q.pred = 0; if (pend && pend.i === i) pend = null; } else { if (q) back(i); drop(i, v, seen && i === st.last); } }
        seen = true;
      }
      function pickCol(e) { var h = A.pickZ(e, 0.4); if (!h) return -1; var k = floor(h[0] + 3.5); return k >= 0 && k < 7 && h[1] > 0 && h[1] < 9.5 ? k : -1; }
      function onMove(e) { hover = pickCol(e); }
      function onDown(e) {
        if (!st || spec || st.turn !== ctx.role || ctx.phase() !== 'play' || pend) return; var k = pickCol(e); if (k < 0) return; ctx.send({ t: 'drop', col: k }); ctx.sfx('tap'); hover = k;
        // הדיסקית נופלת מיד, בלי לחכות לתשובה מהשרת
        for (var r = 5; r >= 0; r--) if (st.b.charAt(r * 7 + k) === '0') { pend = { i: r * 7 + k, last: st.last, t: performance.now() }; drop(pend.i, me, true, true); break; }
      }
      if (!spec) { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); }
      function glow(i, c, k) { lx[i * 3] = Math.max(lx[i * 3], c.r * k); lx[i * 3 + 1] = Math.max(lx[i * 3 + 1], c.g * k); lx[i * 3 + 2] = Math.max(lx[i * 3 + 2], c.b * k); }
      function hit(q) {
        q.hit = true; var x = cx(q.k), h = clamp((8.4 - q.y) / 7.2, 0.3, 1), c = A.cols[q.p]; glow(q.i, A.col[q.p], 5); rip.push({ x: x, y: q.y, t: A.t, p: q.p, k: h }); if (rip.length > 5) rip.shift(); bv -= 0.75 * h; A.bump(0.018 * h);
        for (var r = q.r; r < 6; r++) { var o = cell[r * 7 + q.k]; if (o) o.j = 1 * h; }
        A.sparks(x, q.y - 0.38, 0.36, { n: 9 * h + 4, v: 2.6, up: 0.9, c: [c, '#ffffff'], s: 0.028, life: 0.4, g: 9, floor: -9, len: 0.1 }); A.puff(x, q.y, 0.42, c, 1.5, 0.5, 0.22, 1.5); for (var i = 0; i < 5; i++) A.P2.emit({ x: x + R(-0.3, 0.3), y: q.y - 0.4, z: 0.4, vx: R(-0.5, 0.5), vy: R(0.1, 0.6), vz: R(0.2, 0.7), life: R(0.5, 0.9), c: '#cfc4ff', a: 0.14, kind: 1, s0: 0.12, s1: 0.5, drag: 2.5 });
      }
      /* ── הדיסקיות שנשפכות בסוף: גוף קשיח פשוט, נופל, קופץ, מתגלגל ונשכב ── */
      var fr = [], walls = [];
      function phys(dt) {
        var n = Math.min(12, Math.max(1, Math.ceil(dt / 0.005))), h = dt / n, i, j, b, Ia = 0.5 * CR * CR, Id = 0.25 * CR * CR + TH * TH / 12;
        function inv(v, x) { var d = x.dot(v); v.multiplyScalar(1 / Id); return v.addScaledVector(x, d * (1 / Ia - 1 / Id)); }
        while (n--) {
          for (i = 0; i < fr.length; i++) {
            b = fr[i]; if (b.off || A.t < b.at) continue; b.v.y -= 25 * h; b.c.x += b.v.x * h; b.c.y += b.v.y * h; b.c.z += b.v.z * h;
            if (b.in) { if (b.c.y < 0.35 + lift) { b.in = false; b.v.x = R(-1.9, 1.9); b.v.z = (Math.random() < 0.72 ? 1 : -1) * R(0.7, 4.2); b.w.set(R(-5, 5), R(-3, 3), R(-7, 7)); } else { b.c.x = cx(b.k); continue; } }
            var wl = b.w.length(); if (wl > 26) { b.w.multiplyScalar(26 / wl); wl = 26; } if (wl > 1e-4) { qa.setFromAxisAngle(va.copy(b.w).multiplyScalar(1 / wl), wl * h); b.c.q.premultiply(qa); } vn.copy(ZA).applyQuaternion(b.c.q);
            var ny = vn.y, len = Math.sqrt(Math.max(0, 1 - ny * ny)); vb.set(vn.x * ny, ny * ny - 1, vn.z * ny); if (len > 0.03) vb.multiplyScalar(CR / len); else vb.multiplyScalar(CR * len * 1000 / 30); vb.addScaledVector(vn, ny > 0 ? -TH / 2 : TH / 2);
            var low = b.c.y + vb.y; if (low < 0 && Math.abs(b.c.x) < 32) {
              b.c.y -= low * 0.7; vc.crossVectors(b.w, vb).add(b.v); var vy = vc.y; if (vy < 0) {
                va.crossVectors(vb, YA); var rn = va.clone(); inv(va, vn); var den = 1 + va.dot(rn), jn = -(1 + (vy < -1.4 ? 0.3 : 0)) * vy / den; b.v.y += jn; b.w.addScaledVector(va, jn);
                var tx = vc.x, tz = vc.z, tl = hypot(tx, tz); if (tl > 0.01) { var f = Math.min(0.42 * jn, tl * 0.32); tx /= -tl; tz /= -tl; b.v.x += tx * f; b.v.z += tz * f; va.set(tx, 0, tz); vc.crossVectors(vb, va); inv(vc, vn); b.w.addScaledVector(vc, f); }
                if (vy < -2.4 && A.t > (b.sn || 0)) { b.sn = A.t + 90; if (!lo) A.sparks(b.c.x + vb.x, 0.04, b.c.z + vb.z, { n: 3, v: 1.7, c: A.cols[b.p], s: 0.022, life: 0.25, g: 8 }); }
              }
              var fl = smooth(0.8, 0.99, Math.abs(ny)); b.w.multiplyScalar(exp(-(1.1 + fl * 11) * h)); b.v.x *= exp(-(0.5 + fl * 6) * h); b.v.z *= exp(-(0.5 + fl * 6) * h);
              if (Math.abs(ny) > 0.985 && b.w.lengthSq() + b.v.lengthSq() < 0.09) { b.off = true; }
            }
          }
          for (i = 0; i < fr.length; i++) { b = fr[i]; if (b.in || b.off || A.t < b.at) continue; for (j = 0; j < walls.length; j++) { var wl2 = walls[j], ex = b.c.x - wl2[0], ez = b.c.z - wl2[1], eh = hypot(ex, ez), er = wl2[2] + CR; if (eh < er && b.c.y < wl2[3]) { ex /= eh || 1; ez /= eh || 1; b.c.x += ex * (er - eh) * 0.6; b.c.z += ez * (er - eh) * 0.6; var ev = b.v.x * ex + b.v.z * ez; if (ev < 0) { b.v.x -= ex * ev * 1.35; b.v.z -= ez * ev * 1.35; } } } }
          for (i = 0; i < fr.length; i++) for (j = i + 1; j < fr.length; j++) {
            var a = fr[i], o = fr[j]; if (a.in || o.in || (a.off && o.off) || A.t < a.at || A.t < o.at) continue; var dx = o.c.x - a.c.x, dy = o.c.y - a.c.y, dz = o.c.z - a.c.z, dh = hypot(dx, dz), D2 = CR * 1.86; if (dh > D2 || Math.abs(dy) > TH) continue;
            if (Math.abs(dy) > TH * 0.55 && dh < D2 * 0.8) { var up = dy > 0 ? o : a, pn = TH - Math.abs(dy); up.c.y += pn * 0.6; up.off = false; if (up.v.y < 0) up.v.y *= -0.15; up.w.multiplyScalar(0.94); up.v.x += (up === o ? dx : -dx) * 0.05; up.v.z += (up === o ? dz : -dz) * 0.05; }
            else { var pp = (D2 - dh) * 0.5, l = dh || 1; dx /= l; dz /= l; a.c.x -= dx * pp * 0.5; a.c.z -= dz * pp * 0.5; o.c.x += dx * pp * 0.5; o.c.z += dz * pp * 0.5; var rv = (o.v.x - a.v.x) * dx + (o.v.z - a.v.z) * dz; if (rv < 0) { rv *= 0.62; a.v.x += dx * rv; a.v.z += dz * rv; o.v.x -= dx * rv; o.v.z -= dz * rv; if (rv < -0.3) a.off = o.off = false; } }
          }
        }
      }
      function finish(t) {
        var res = ctx.result && ctx.result() || {}, w = res.winner, i, ln = st && st.line ? st.line.slice().sort(function (a, b) { return a % 7 - b % 7 || a - b; }) : null, at = t; winner = w === 'host' ? 0 : w === 'guest' ? 1 : -1; overV = A.cur ? A.cur.slice() : null; hand = null;
        for (i = 0; i < 42; i++) if (cell[i] && !cell[i].hit) at = Math.max(at, cell[i].t0 + cell[i].tf + cell[i].dur * 0.62);
        over = { t: at + 40, ln: ln, full: !ln && winner < 0, c: ln ? [(cx(ln[0] % 7) + cx(ln[ln.length - 1] % 7)) / 2, (cy(floor(ln[0] / 7)) + cy(floor(ln[ln.length - 1] / 7))) / 2] : [0, 4], lit: 0, pour: false, fw: 0 };
      }

      return {
        C: { cell: cell, ch: ch, bot: bot, fr: fr, over: function () { return over; } },
        state: function (s) { if (st && s.line && !st.line) ctx.sfx('line', { at: 0.55 }); st = s; sync(); },
        status: function () {
          if (!st || ctx.phase() !== 'play') return ''; var left = Math.max(0, Math.ceil((st.dl - ctx.now()) / 1000)); if (spec) return 'התור של \u2068' + ctx.names[st.turn] + '\u2069' + ' · ' + left;
          return (st.turn === ctx.role ? 'התור שלך' : 'התור של \u2068' + ctx.names[st.turn] + '\u2069') + ' · ' + left;
        },
        destroy: function () { cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onDown); },
        frame: function (dt, t) {
          dtL = dt; var f = H.fitCanvas(cv), g = cv.getContext('2d'), ph = ctx.phase(), ts = t / 1000, i, p, k, r, q, c; g.clearRect(0, 0, f.w, f.h); if (ph !== 'over') { if (over) { over = null; winner = -1; fr.length = 0; lift = 0; } } else if (!over && st) finish(t);
          if (pend && t - pend.t > 2600) { back(pend.i); pend = null; }
          var play = ph === 'play' && st && !st.line, tp = play ? (st.turn === 'host' ? 0 : 1) : -1, busy = !!pend, left = play ? clamp((st.dl - ctx.now()) / 15000, 0, 1) : 1, mine = play && !spec && st.turn === ctx.role && !busy;
          /* ── הסוף: קו, הלוח עולה, והכול נשפך ── */
          var u = over ? (t - over.t) / 1000 : -1;
          if (over && u > 0) {
            if (over.ln) while (over.lit < over.ln.length && u > over.lit * 0.1) { var li2 = over.ln[over.lit++], lx2 = cx(li2 % 7), ly2 = cy(floor(li2 / 7)); glow(li2, white, 6); rip.push({ x: lx2, y: ly2, t: t, p: Math.max(0, winner), k: 0.8 }); if (rip.length > 5) rip.shift(); A.sparks(lx2, ly2, 0.42, { n: 16, v: 4, up: 1, c: [A.cols[Math.max(0, winner)], '#ffffff', '#ffd23f'], s: 0.035, life: 0.6, g: 7, floor: -9 }); A.puff(lx2, ly2, 0.5, '#ffffff', 1.7, 0.6, 0.2, 2); A.bump(0.03); if (over.lit === over.ln.length) A.jolt(0.02); }
            var go = over.ln ? 0.78 : over.full ? 0.55 : 1e9; lift = UP * ease((u - go) / 0.62); if (u > go && !over.up) { over.up = true; ctx.sfx('lift'); }
            if (u > go + 0.36 && !over.pour) {
              over.pour = true; ctx.sfx('pour'); walls = [[-4.13, 0, 0.3, 9], [4.13, 0, 0.3, 9]]; for (p = 0; p < 2; p++) for (i = used[p]; i < Math.min(21, used[p] + 3); i++) { stackPos(p, i, va); walls.push([va.x, va.z, CR, va.y + TH / 2]); } if (winner >= 0) walls.push([sd[winner] * (LY.wz > 4.7 ? 0.05 : 1.35) + LY.wz * LY.sh, LY.wz, 0.32 * LY.s, 9]); [0, 1].forEach(function (p) { walls.push([sd[p] * LY.x + LY.z * LY.sh, LY.z - sd[p] * LY.x * LY.sh, 0.3 * LY.s, 9]); }); var stop = {}; if (over.ln) over.ln.forEach(function (i) { stop[i % 7] = Math.max(stop[i % 7] === undefined ? -1 : stop[i % 7], floor(i / 7)); });      // מה שמעל דיסקית מנצחת נשאר עליה
              for (i = 0; i < 42; i++) { q = cell[i]; if (!q || (stop[q.k] !== undefined && q.r <= stop[q.k])) continue; c = ch[q.p][q.id]; c.m = 'f'; c.y = q.y + lift; c.x = cx(q.k); c.z = 0; cell[i] = null; fr.push({ c: c, p: q.p, k: q.k, v: new T.Vector3(), w: new T.Vector3(), in: true, at: t + Math.abs(q.k - 3) * 55 + R(0, 40) }); }
            }
            if (over.pour) phys(dt);
          } else if (!over) lift = 0;
          A.gate.forEach(function (o) { var e = over && over.up ? 1 - ease((u - (over.ln ? 0.78 : 0.55) - 0.12) / 0.25) : 1; o.scale.x = Math.max(0.001, e); });
          bv += (-420 * bs - 19 * bv) * dt; bs += bv * dt; bd.position.y = lift + clamp(bs, -0.09, 0.09); bd.rotation.x = bs * 0.12;

          /* ── הדיסקית שביד ── */
          if (tp >= 0 && !busy && t > nt0 && used[tp] < 21) { if (!hand || hand.p !== tp) { stackPos(tp, used[tp], va); hand = { p: tp, x: va.x, y: va.y, z: va.z, vx: 0, vy: 0, vz: 0, rz: 0, t: t, q: ch[tp][used[tp]].q.clone() }; } } else if (tp < 0 || (hand && hand.p !== tp)) hand = null;
          if (hand) {
            var bt = bot[hand.p], hv = (mine && hover >= 0 && hand.p === me) || LY.nar, gx = hv ? cx(hand.p === me && !spec && hover >= 0 ? hover : 3) : bt.x, gy = hv ? TOP + sin(ts * 4) * 0.05 : bt.y + 1.42 * LY.s + 0.42 + sin(ts * 3) * 0.06, gz = hv ? 0 : bt.z, kk = hv ? 900 : 190, dd = hv ? 50 : 24, n2 = Math.max(1, Math.ceil(dt / 0.008)), h2 = dt / n2;
            while (n2--) { hand.vx += ((gx - hand.x) * kk - hand.vx * dd) * h2; hand.vy += ((gy - hand.y) * kk - hand.vy * dd) * h2; hand.vz += ((gz - hand.z) * kk - hand.vz * dd) * h2; hand.x += hand.vx * h2; hand.y += hand.vy * h2; hand.z += hand.vz * h2; }
            hand.rz += (clamp(-hand.vx * 0.045, -0.7, 0.7) - hand.rz) * (1 - exp(-20 * dt)); hand.hv = hv;
          }
          /* ── כל הדיסקיות ── */
          var focus = null;
          for (p = 0; p < 2; p++) {
            for (i = 0; i < 21; i++) {
              c = ch[p][i]; q = c.cell; var gl = 0;
              if (c.m === 'c' && q) {
                var x = cx(q.k), y = q.y, z = 0, a = q.a1; q.j *= exp(-7 * dt);
                if (q.t0 > 0) {
                  var e = t - q.t0; if (e < q.tf) { k = e / q.tf; k = k * k * (3 - 2 * k); x = mix(q.x0, cx(q.k), k); y = mix(q.y0, TOP, k) + sin(k * PI) * 0.3; z = mix(q.z0, 0, k); a = q.a0 * (1 - k); }
                  else { k = Math.min(1, (e - q.tf) / q.dur); a = q.a1 * k; if (k < 0.62) { var kq = k / 0.62; y = TOP + (q.y - TOP) * kq * kq; } else { if (!q.hit) hit(q); var w = (k - 0.62) / 0.38, bh = 0.2 * clamp((8.4 - q.y) / 7.2, 0.3, 1); y = q.y + (w < 0.62 ? bh * 4 * (w / 0.62) * (1 - w / 0.62) : bh * 0.9 * ((w - 0.62) / 0.38) * (1 - (w - 0.62) / 0.38)); } if (k >= 1) q.t0 = -1; for (r = 0; r <= q.r; r++) if (Math.abs(cy(r) - y) < 0.5) glow(r * 7 + q.k, A.col[p], 1.9); }
                  focus = [x, y + lift, z]; gl = 0.35;
                }
                y += sin(ts * 46 + q.r) * 0.012 * q.j; if (over && over.ln && over.ln.indexOf(q.i) >= 0 && u > over.ln.indexOf(q.i) * 0.1) { var pu = 0.5 + 0.5 * sin(ts * 7 - q.k * 0.8); gl = 0.55 + pu * 0.75; z = 0.13 * smooth(0, 0.25, u - over.ln.indexOf(q.i) * 0.1); a += sin(ts * 3) * 0.05; } else if (st && q.i === st.last && !over) gl = 0.10 + 0.10 * sin(ts * 5);
                if (over && over.ln && gl < 0.3) gl = -0.0; c.x = x; c.y = y + bd.position.y; c.z = z; c.q.setFromAxisAngle(ZA, a);
              } else if (c.m === 'f') { /* הפיזיקה כבר הזיזה */ }
              else if (hand && hand.p === p && i === used[p]) { c.x = hand.x; c.y = hand.y; c.z = hand.z; qa.setFromAxisAngle(YA, hand.hv ? sin(ts * 2.1) * 0.16 : ts * 2.2); qb.setFromAxisAngle(ZA, hand.rz); qa.multiply(qb); hand.q.slerp(qa, 1 - exp(-(hand.hv ? 26 : 12) * dt)); c.q.copy(hand.q); gl = 0.3 + 0.12 * sin(ts * 5); if (!focus) focus = [c.x, c.y, c.z]; }
              else { stackPos(p, i, va); k = 1 - exp(-14 * dt); if (c.on) { c.x += (va.x - c.x) * k; c.y += (va.y - c.y) * k; c.z += (va.z - c.z) * k; } else { c.x = va.x; c.y = va.y; c.z = va.z; } qa.setFromAxisAngle(YA, c.yaw).multiply(qF); if (c.on) c.q.slerp(qa, k); else c.q.copy(qa); }
              c.on = true; c.g += (gl - c.g) * (1 - exp(-16 * dt)); aG[p].array[i] = c.g; m4.compose(va.set(c.x, c.y, c.z), c.q, one); m4.toArray(im[p].instanceMatrix.array, i * 16);
            }
            im[p].instanceMatrix.needsUpdate = true; aG[p].needsUpdate = true;
          }
          if (hand && !lo && Math.random() < dt * 22) A.P1.emit({ x: hand.x + R(-0.4, 0.4), y: hand.y + R(-0.4, 0.4), z: hand.z + R(-0.2, 0.3), vy: R(0.1, 0.5), life: R(0.5, 1), c: A.cols[hand.p], glow: 1.8, kind: 6, s0: R(0.05, 0.12), s1: 0.02 });

          /* ── מסך הטבעות ── */
          var dec = exp(-5.2 * dt), pat = ph === 'count' ? PIX[clamp(Math.ceil(ctx.left() / 1000), 1, 3)] : null, iq = floor(ts / 1.7), idl = ph === 'wait' || ph === 'ask' ? IDLE[iq % 5] : null, iu = (ts / 1.7) % 1, ic = A.col[iq % 2], iv = 0, fk = ph === 'count' ? 1 - ((ctx.left() / 1000) % 1) : 0, hvC = mine ? hover : -1;
          for (r = 0; r < 6; r++) for (k = 0; k < 7; k++) {
            i = r * 7 + k; var j = i * 3, o = ((5 - r) * 7 + k) * 4, cr0 = clamp(k / 6 + (sd[0] > 0 ? 0 : 0), 0, 1), L = A.col[li], M2 = A.col[1 - li], R0 = mix(L.r, M2.r, cr0), G0 = mix(L.g, M2.g, cr0), B0 = mix(L.b, M2.b, cr0), base0 = 0.3 + 0.08 * sin(ts * 1.6 + k * 0.7 + r * 0.5), wt = 0; q = cell[i];
            if (pat) { var on = pat.charAt(i) === 'X' ? 1 : 0; base0 = on ? 2.6 * exp(-fk * 1.1) + 0.5 : 0.10; wt = on * 0.55; }
            else if (idl) { var ii = idl.indexOf(i); iv = ii < 0 ? 0 : smooth(0.04 + ii * 0.1, 0.12 + ii * 0.1, iu) * (1 - smooth(0.84, 1, iu)); base0 = mix(0.2 + 0.06 * sin(ts * 1.6 + k * 0.7 + r * 0.5), 2.3, iv); R0 = mix(R0, ic.r, iv); G0 = mix(G0, ic.g, iv); B0 = mix(B0, ic.b, iv); wt = iv * 0.15; }
            else if (over) { base0 = 0.05; if (over.ln) { var ix = over.ln.indexOf(i); if (ix >= 0 && u > ix * 0.1) { c = A.col[Math.max(0, winner)]; R0 = c.r; G0 = c.g; B0 = c.b; base0 = 2.4 + 1.6 * sin(ts * 7 - k * 0.8); wt = 0.35; } } else if (over.full) { base0 = 0.5 + 0.5 * sin(ts * 5 + k + r); } }
            else if (q && q.hit) { c = A.col[q.p]; R0 = c.r; G0 = c.g; B0 = c.b; base0 = st && i === st.last ? 1.25 + 0.75 * sin(ts * 5) : 0.42; wt = st && i === st.last ? 0.4 : 0; }
            else if (k === hvC) { c = A.col[me]; R0 = c.r; G0 = c.g; B0 = c.b; base0 = 0.75 + 0.55 * Math.pow(0.5 + 0.5 * sin(ts * 11 - r * 1.1), 3); }
            var rp = 0, rc = null; for (p = 0; p < rip.length; p++) { var w3 = rip[p], ag = (t - w3.t) / 1000; if (ag > 0.9) continue; var ds = hypot(cx(k) - w3.x, cy(r) - w3.y), z3 = (ds - ag * 9.5) / 0.75, a3 = exp(-z3 * z3) * exp(-ag * 3.6) * 1.5 * w3.k; if (a3 > rp) { rp = a3; rc = A.col[w3.p]; } }
            led[o] = mix(R0, 1, wt) * base0 + lx[j] + (rc ? rc.r * rp : 0); led[o + 1] = mix(G0, 1, wt) * base0 + lx[j + 1] + (rc ? rc.g * rp : 0); led[o + 2] = mix(B0, 1, wt) * base0 + lx[j + 2] + (rc ? rc.b * rp : 0); led[o + 3] = pat ? pat.charAt(i) === 'X' ? 1 : 0.35 : idl ? 0.3 + 0.7 * iv : Math.min(0.5, rp * 0.6 + (over && !over.ln ? 0.2 : 0)); lx[j] *= dec; lx[j + 1] *= dec; lx[j + 2] *= dec;
          }
          ledT.needsUpdate = true; var low = play && left < 0.34, pul = low ? 0.5 + 0.5 * sin(ts * (left < 0.2 ? 17 : 11)) : 0, tc = U.uTc.value, ce = 1 - exp(-9 * dt), want = over ? (winner < 0 ? white : A.col[winner]) : tp >= 0 ? A.col[tp] : white; vc.set(want.r, want.g, want.b); if (low) vc.lerp(vb.set(1, 0.06, 0.05), 0.55 + 0.45 * pul); if (tp < 0 && !over) vc.set(mix(A.col[li].r, A.col[1 - li].r, 0.5 + 0.5 * sin(ts)), mix(A.col[li].g, A.col[1 - li].g, 0.5 + 0.5 * sin(ts)), mix(A.col[li].b, A.col[1 - li].b, 0.5 + 0.5 * sin(ts)));
          tc.r += (vc.x - tc.r) * ce; tc.g += (vc.y - tc.g) * ce; tc.b += (vc.z - tc.b) * ce; U.uTf.value = play ? left : over ? 1 : 1; U.uTk.value = over ? 1 + 0.7 * sin(ts * 9) : 1 + pul * 0.6; A.ray.material.uniforms.k.value += ((hvC >= 0 ? 1 : 0) - A.ray.material.uniforms.k.value) * (1 - exp(-18 * dt)); if (hvC >= 0) A.ray.position.x = cx(hvC); A.ray.visible = A.ray.material.uniforms.k.value > 0.02;

          /* ── הרובוטים ── */
          for (p = 0; p < 2; p++) {
            var bb = bot[p], S = bb.S, act = tp === p, W = over && winner === p && u > 0.25, stand = act && !(t - bb.pt < 60 && false) || t - bb.pt < 520, X0, Z0, Y0, fc2;
            if ((stand ? 0 : 1) !== bb.to && !over) { bb.to = stand ? 0 : 1; } if (over && !W) bb.to = 1; if (W) bb.to = 0;
            bb.seat += clamp(bb.to - bb.seat, -dt * 3.4, dt * 3.4); var se = ease(bb.seat), hop = sin(PI * bb.seat) * 0.42 * LY.s; Z0 = mix(LY.st, LY.z, se); X0 = sd[p] * (LY.x - (1 - se) * 0.1) + Z0 * LY.sh; Z0 -= sd[p] * LY.x * LY.sh; Y0 = mix(0, 0.29 * LY.s, se) + hop; S.run = 0; S.sp = 0; fc2 = -sd[p] * (0.34 + 0.1 * se);
            if (W) { var wk = clamp((u - 0.45) / 0.95, 0, 1), we = wk * wk * (3 - 2 * wk), tx = sd[p] * (LY.wz > 4.7 ? 0.05 : 1.35) + LY.wz * LY.sh, tz = LY.wz; X0 = mix(X0, tx, we); Z0 = mix(Z0, tz, we); S.run = wk > 0 && wk < 1 ? 1 : 0; S.sp = S.run * 4.2; fc2 = wk < 1 && wk > 0 ? Math.atan2(tx - sd[p] * LY.x, tz - LY.st) : sd[p] * 0.25; }
            bb.x = X0; bb.z = Z0; bb.y = Y0; bb.face += Math.atan2(sin(fc2 - bb.face), cos(fc2 - bb.face)) * (1 - exp(-9 * dt));
            var fx = focus || (over && over.ln ? [over.c[0], over.c[1] + lift, 0] : [hover >= 0 && mine ? cx(hover) : 0, 4.5, 0]), da = Math.atan2(fx[0] - bb.x, fx[2] - bb.z) - bb.face; da = Math.atan2(sin(da), cos(da)); bb.lk = (bb.lk || 0) + (clamp(da, -0.62, 0.62) - (bb.lk || 0)) * (1 - exp(-9 * dt)); var ua = Math.atan2(fx[1] - (bb.y + 0.75 * LY.s), hypot(fx[0] - bb.x, fx[2] - bb.z)); bb.lu = (bb.lu || 0) + (clamp(ua, -0.35, 0.62) * 0.8 - (bb.lu || 0)) * (1 - exp(-9 * dt));
            var idle = ph === 'wait' || ph === 'ask' || ph === 'count'; S.look = W ? 0 : bb.lk; S.up = W ? 0 : bb.lu; S.sit = se; S.push = -1; S.down = false; S.fall = -1; S.win = W && u > 1.35 ? 1 : 0; S.think = act && t - bb.pt > 700 && !low ? 1 : 0; S.point = t - bb.pt < 420 ? 1 : 0; S.scare = act && low ? 0.8 : 0; S.sad = over && winner >= 0 && !W && u > 0.3; S.palm = over && ((winner >= 0 && winner !== p && u > 0.9) || (over.full && u > 0.5)) ? 1 : 0; S.clap = idle && sin(ts * 0.5 + p * 2) > 0.72 ? 1 : 0; S.ax = 0; S.az = 0;
            bb.b.g.position.set(bb.x, bb.y, bb.z); bb.b.g.rotation.y = bb.face; bb.b.g.scale.setScalar(LY.s); RB.pose(bb.b, dt, t, S);
          }
          if (A.mug && Math.random() < dt * 5) A.P2.emit({ x: A.mug[0] + R(-0.4, 0.4), y: A.mug[1], z: A.mug[2] + R(-0.4, 0.4), vx: R(-0.1, 0.1), vy: R(0.5, 0.9), life: R(1.8, 2.8), c: '#d8d0ff', a: 0.07, kind: 1, s0: 0.35, s1: 1.3, drag: 0.4, spin: R(-0.4, 0.4) });
          /* ── חגיגה ── */
          if (over && winner >= 0 && u > 1.3) { if (!over.cf) { over.cf = true; [-1, 1].forEach(function (s) { A.confetti(s * (LY.nar ? 3.9 : 7.5), 0.6, 3.5, -s * 0.42, 1, 0.1, 90, { v: 17, floor: 0.02, c: [A.cols[winner], '#ffffff', '#ffd23f', '#59c8ff'] }); }); } if (t > over.fw && u < 5) { over.fw = t + R(260, 460); A.firework(R(-7, 7), R(8.5, 11.5), R(-7, -3), [A.cols[winner], '#ffd23f', '#ffffff', '#59c8ff'][floor(R(0, 4))], 0.62); } A.drizzle(dt, 0, 12, 1, 8, 3, { n: 34, floor: 0.02 }); }

          A.look(dt, t); A.cur = [0, 4.1, 0, base[3], base[4], base[5], 34]; var dz = hypot(A.cam.position.x, A.cam.position.y - 4.1, A.cam.position.z); A.dof = { z: dz + 2.4, k: 2.5, max: 0.024 }; A.draw(dt);

          /* ── מה שכתוב על המסך ── */
          var d = f.dpr, px = clamp(Math.min(f.w, f.h) * 0.021, 11 * d, 19 * d) * (ctx.big || 1); if (ph === 'play' || ph === 'count') for (p = 0; p < 2; p++) { var b3 = bot[p], hp = A.px(sd[p] * LY.x + LY.st * LY.sh, 0, LY.st - sd[p] * LY.x * LY.sh + 0.2, f), nm = ctx.names[p ? 'guest' : 'host'] || '', wd, on2 = tp === p, sc2 = on2 ? String(Math.max(0, Math.ceil((st.dl - ctx.now()) / 1000))) : ''; g.save(); g.globalAlpha = on2 ? 1 : 0.6; g.font = '700 ' + px.toFixed(1) + 'px Heebo, Arial'; wd = g.measureText(nm).width + px * 1.5; var w5 = on2 ? px * 2.3 : 0, x5 = clamp(hp[0] - (wd + w5) / 2, 6 * d, f.w - wd - w5 - 6 * d), y5 = Math.min(hp[1] + 4 * d, f.h - px * 2.1); G.ui.cut(g, x5, y5, wd + w5, px * 1.8, px * 0.72); g.save(); g.clip(); g.fillStyle = 'rgba(10,9,16,0.78)'; g.fillRect(x5, y5, wd + w5, px * 1.8); g.fillStyle = A.cols[p]; g.fillRect(x5, y5, wd + w5, 2.5 * d); G.ui.sm(g, nm, x5 + wd / 2, y5 + px * 0.98, px, '#fff'); if (on2) { g.fillStyle = low ? '#ff3b4f' : A.cols[p]; g.fillRect(x5 + wd, y5, w5, px * 1.8); G.ui.gm(g, sc2, x5 + wd + w5 / 2, y5 + px * 0.97, px * 1.2, '#0b0817'); } g.restore(); g.restore(); }
          if (over && u > 0.28 && u < 2.2 && (over.ln || over.full)) A.shout(g, f, winner < 0 ? 'תיקו!' : ['ארבע!', 'חמש!', 'שש!', 'שבע!'][clamp(over.ln ? over.ln.length - 4 : 0, 0, 3)], winner < 0 ? '#ffffff' : A.cols[winner], (u - 0.28) / 1.75, { size: 0.15, y: f.h > f.w ? 0.17 : 0.14 });
        }
      };
    }
    return A.run(start, ready, fail);
  });
})();
