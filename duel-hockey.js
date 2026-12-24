/* ============================================================
   1v1: הוקי אוויר. שולחן לוח-אור לבן באמצע ארקייד לילי: כל מכה שולחת גל צבע מתחת לקרח,
   פסי האור נדלקים איפה שהדיסקית פוגעת, וגול צובע את כל השולחן.
   החוקים, הפיזיקה והרשת ב-duel-games2.js (hockeyCore) ובשרת. כאן רק ציור. המבט והעכבר בדיוק כמו קודם.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.arena || !D.games) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, R = G.R, sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot;
  var HK = window.DuelShared.HK, X = HK.W * 5, Z = HK.H * 5, CR = HK.CR * 10, GX = HK.GOAL * 5, TH = 0.95, FY = -6;
  function wx(x) { return (x - HK.W / 2) * 10; } function wz(y) { return (y - HK.H / 2) * 10; }

  G.game('hockey', function (ctx, T, ready, fail) {
    var A = G.arena(ctx, T, { fov: 36, near: 0.5, far: 160, ao: 0.5, aoFar: 60, look: { exp: 1, bloom: 0.42, thr: 1.3, sat: 1.14, con: 1.1, vig: 0.42, ao: 0.75 }, parts: [900, 700],
      fit: function () { return A.board(0, 0, X * 2 + 2.2, Z * 2 + 2.2, 1.08, 0.98); },
      idle: function (t) { var p = A.V.h() > A.V.w(); return [0, 1, 0, (A.sgn < 0 ? PI : 0) + sin(t * 0.17) * 0.6, 0.37 + sin(t * 0.13 + 1) * 0.1, p ? 40 : 23, 42]; },
      win: function (k, t) { var w = winner < 0 ? me : winner, s = w ? -1 : 1, p = A.V.h() > A.V.w(); return [winner < 0 || !mal[w] ? 0 : mal[w].g.position.x * 0.75, 2.5, s * (Z - 3.2), (s > 0 ? PI : 0) + sin(k * 0.45 + 0.3) * 0.3, 0.2 + 0.03 * sin(k), p ? 16 : 11.5 - 1.5 * G.ease(k / 5), 46]; } });
    var V = A.V, K = A.K, P = K.P, scene = A.scene, me = A.me, winner = -1, B = A.steps, W = null, mats = {}, geo = {}, mal = [], puck = null, trail = null, spec = A.spec, cv = A.cv;
    var U = { uMl: { value: [new T.Vector4(), new T.Vector4()] }, uPk: { value: new T.Vector4(0, 0, 0, 0) }, uPc: { value: new T.Color('#ffffff') }, uC0: { value: A.col[0] }, uC1: { value: A.col[1] }, uFd: { value: new T.Vector4(0, 1, -99, 0) }, uFc: { value: new T.Color() }, tDg: { value: null }, uSc: { value: new T.Vector4(0, 0, -99, -99) }, uSg: { value: A.sgn }, uAll: { value: 0 } };
    var ink = '#171432', gun = '#23222f', steel = '#aab0c4';
    scene.background = new T.Color('#05040c'); scene.fog = new T.Fog('#07050f', 44, 105);

    /* ═════════ אור ═════════ */
    B.push(function () {
      A.studio = G.studio(V, { top: '#0b0a18', mid: '#0c0a18', bot: '#05040a', panels: [[[0.42, 1, 0.1], 0.1, 0.62, 0.05, '#f3f0ff', 7, 0], [[-0.42, 1, -0.1], 0.1, 0.62, 0.05, '#f3f0ff', 7, 0], [[0, 0.5, 1], 0.9, 0.16, 0.12, A.c.host, 3.2, 0], [[0, 0.5, -1], 0.9, 0.16, 0.12, A.c.guest, 3.2, 0], [[1, 0.28, 0], 0.7, 0.1, 0.1, '#7fd8ff', 1.5, 0], [[-1, 0.28, 0], 0.7, 0.1, 0.1, '#ffd9a0', 1.2, 0]] }); A.free(A.studio.free);
      scene.environmentIntensity = 0.75;
      A.hemi = new T.HemisphereLight('#d9d6ff', '#1a1330', 0.5); scene.add(A.hemi);
      var s = new T.DirectionalLight('#fff7ee', 1.45), c = s.shadow.camera; s.position.set(-9, 30, 7); s.castShadow = true; s.shadow.mapSize.set(V.q.shadow, V.q.shadow); c.left = -12; c.right = 12; c.top = 14; c.bottom = -14; c.near = 8; c.far = 60; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 2.4; scene.add(s); A.sun = s;
      A.mirror = V.q.refl ? G.mirror(V, scene, 0) : null; if (A.mirror) A.free(A.mirror.free);
      W = A.waves(7, 1.5);
      mats.prop = G.propMat(V, { key: 'hk', grime: 0.12 }); mats.gloss = G.propMat(V, { key: 'hkg', phys: true, grime: 0.05, mat: { clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25 } });
      mats.led = A.ledMat(W, { key: 'hk', wave: 3, chase: 'lk*=.8+.55*pow(.5+.5*sin(abs(vWP.z)*.62-uT*2.6),10.);', u: { uPk: U.uPk, uPc: U.uPc }, fp: 'uniform vec4 uPk;uniform vec3 uPc;', map: 'diffuseColor.rgb+=uPc*vM.z*uPk.w*1.1*exp(-pow(distance(vWP.xz,uPk.xy)*1.1,2.));' });
    });

    /* ═════════ הקרח ═════════ */
    function lines(n) {
      var w = n, h = Math.round(n * HK.H / HK.W), g = A.canvas(w, h), s = w / (X * 2), c = A.c, i, k;
      var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c3c9e4'); gr.addColorStop(0.5, '#dce0f1'); gr.addColorStop(1, '#c3c9e4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.lineCap = 'butt';
      [[0, c.guest, 1], [h, c.host, -1]].forEach(function (q) {
        var y = q[0], d = q[2], cx = w / 2;
        var rg = g.createRadialGradient(cx, y, 0, cx, y, 8.4 * s); rg.addColorStop(0, q[1]); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 0.26; g.fillStyle = rg; g.fillRect(0, d > 0 ? 0 : h / 2, w, h / 2);
        // אזור השער: חצי עיגול מלא, שני קווים וסימנים
        g.globalAlpha = 0.24; g.fillStyle = q[1]; g.beginPath(); g.arc(cx, y, 2.62 * s, 0, TAU); g.fill();
        g.globalAlpha = 0.95; g.strokeStyle = q[1]; g.lineWidth = 0.1 * s; g.beginPath(); g.arc(cx, y, 2.62 * s, 0, TAU); g.stroke(); g.globalAlpha = 0.6; g.lineWidth = 0.035 * s; g.beginPath(); g.arc(cx, y, 2.86 * s, 0, TAU); g.stroke();
        g.globalAlpha = 0.9; g.fillStyle = q[1]; for (i = 1; i < 8; i++) { var a = i / 8 * PI * d; g.save(); g.translate(cx + cos(a) * 3.1 * s, y + sin(a) * 3.1 * s); g.rotate(a); g.fillRect(-0.09 * s, -0.025 * s, 0.18 * s, 0.05 * s); g.restore(); }
        // קו האזור
        var ly = y + d * 5.45 * s; g.globalAlpha = 0.85; g.fillRect(0, ly - 0.07 * s, w, 0.14 * s); g.globalAlpha = 0.45; g.fillRect(0, ly + d * 0.17 * s - 0.02 * s, w, 0.04 * s);
        // עיגולי פתיחה
        [-1, 1].forEach(function (sx) { var x = cx + sx * 3.25 * s, yy = y + d * 3.55 * s; g.globalAlpha = 0.5; g.lineWidth = 0.05 * s; g.beginPath(); g.arc(x, yy, 0.78 * s, 0, TAU); g.stroke(); g.globalAlpha = 0.75; g.beginPath(); g.arc(x, yy, 0.13 * s, 0, TAU); g.fill(); for (k = 0; k < 4; k++) { g.save(); g.translate(x, yy); g.rotate(k * PI / 2 + PI / 4); g.fillRect(0.7 * s, -0.022 * s, 0.24 * s, 0.045 * s); g.restore(); } });
      });
      // אמצע
      g.globalAlpha = 1; g.fillStyle = ink; g.fillRect(0, h / 2 - 0.075 * s, w, 0.15 * s); g.globalAlpha = 0.35; g.fillRect(0, h / 2 - 0.2 * s, w, 0.035 * s); g.fillRect(0, h / 2 + 0.165 * s, w, 0.035 * s); g.globalAlpha = 1;
      g.save(); g.translate(w / 2, h / 2); if (me) g.rotate(PI);
      g.fillStyle = '#dce0f1'; g.beginPath(); g.arc(0, 0, 1.72 * s, 0, TAU); g.fill();
      var half = me ? [c.host, c.guest] : [c.guest, c.host]; [0, 1].forEach(function (q) { g.strokeStyle = half[q]; g.lineWidth = 0.13 * s; g.beginPath(); g.arc(0, 0, 1.62 * s, q ? 0.07 : PI + 0.07, q ? PI - 0.07 : TAU - 0.07); g.stroke(); }); g.strokeStyle = ink; g.lineWidth = 0.04 * s; g.beginPath(); g.arc(0, 0, 1.42 * s, 0, TAU); g.stroke();
      g.globalAlpha = 0.2; g.fillStyle = ink; g.font = '900 ' + Math.round(0.78 * s) + 'px GM, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GM', 0, 0.035 * s); g.globalAlpha = 1;      // חתימה חלשה בקרח, לא שלט
      g.restore();
      // מסגרת דקה לאורך הדופן
      g.strokeStyle = 'rgba(40,36,90,.28)'; g.lineWidth = 0.05 * s; var r = (CR - 0.24) * s, e = 0.24 * s; g.beginPath(); g.moveTo(e + r, e); g.arcTo(w - e, e, w - e, h - e, r); g.arcTo(w - e, h - e, e, h - e, r); g.arcTo(e, h - e, e, e, r); g.arcTo(e, e, w - e, e, r); g.stroke();
      return A.tex(g, {});
    }
    B.push(function () {
      U.tDg.value = A.digits(); A.map = lines(V.q.tex >= 1024 ? 2048 : 1024);
    });
    B.push(function () {
      var sh = new T.Shape(A.rrect(X * 2, Z * 2, CR, 14).map(function (p) { return new T.Vector2(p[0], -p[1]); })), g = new T.ShapeGeometry(sh), p = g.attributes.position, uv = []; for (var i = 0; i < p.count; i++) uv.push(p.getX(i) / (X * 2) + 0.5, p.getY(i) / (Z * 2) + 0.5); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.rotateX(-PI / 2);
      var m = new T.MeshPhysicalMaterial({ map: A.map, roughness: 0.24, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.4 });
      G.patch(m, { key: 'hkice', u: Object.assign({ tGr: { value: V.grunge } }, U, W.U, A.mirror ? A.mirror.U : {}),
        fp: W.GL + (A.mirror ? A.mirror.GL : '') + A.DG + 'uniform sampler2D tGr;uniform vec4 uMl[2],uPk,uFd,uSc;uniform vec3 uC0,uC1,uPc,uFc;uniform float uSg,uAll;vec3 iE;',
        map: 'vec2 P=vWP.xz;vec2 hc=(fract(P/.55+.5)-.5)*.55;float hd=length(hc),aa=fwidth(P.x)*.8+.002,ho=1.-smoothstep(.044-aa,.044+aa,hd),hr=(1.-smoothstep(.078-aa,.078+aa,hd))-ho;' +
          // מספרי התוצאה מתחת לקרח
          'vec3 sd=P.y>0.?uC0:uC1;float sT=P.y>0.?uSc.z:uSc.w,pop=exp(-max(uT-sT,0.)*1.6),dq=dg(vec2(P.x*uSg,(sign(P.y)*4.77-P.y)*uSg),P.y>0.?uSc.x:uSc.y,2.7+pop*1.6);diffuseColor.rgb=mix(diffuseColor.rgb,sd*.9,dq*(.3+pop*.65));' +
          'vec4 wv=waveAt(P);float wk=clamp(wv.a,0.,1.);vec3 wc=wv.rgb/max(wv.a,1e-3);' +
          // גול: כל השולחן נצבע, מהשער החוצה
          'float ft=uT-uFd.z,fr=abs(P.y-uFd.x),fo=0.;if(ft>0.&&ft<2.4){float e=ft*26.;fo=smoothstep(e,e-3.,fr)*(1.-smoothstep(.7,2.3,ft));fo*=.72+.28*step(.5,fract(fr*.22-ft*3.));}fo=max(fo,uAll*(.16+.7*smoothstep(.45,.6,fract(length(P-uMl[uAll>0.?int(uFd.y):0].xy)*.16-uT*.7))));' +
          'wc=mix(wc,uFc,step(wk,fo)*step(.001,fo));wk=max(wk,fo);diffuseColor.rgb=mix(diffuseColor.rgb,wc*.9,wk*.9);' +
          'diffuseColor.rgb*=1.-ho*.7;diffuseColor.rgb+=hr*.06;iE=wv.rgb*(.1+ho*6.)+uFc*fo*(.16+ho*4.);' +
          // אור צבעוני וצל רך מתחת למחבטים ולדיסקית
          'for(int i=0;i<2;i++){float d=distance(P,uMl[i].xy);vec3 c=i==0?uC0:uC1;diffuseColor.rgb*=1.-.5*exp(-pow(max(d-.62,0.)*4.,1.4));diffuseColor.rgb=mix(diffuseColor.rgb,c*.8,.55*exp(-pow(d*.72,2.)));iE+=c*(.04+uMl[i].z*.7)*exp(-pow(d*.8,2.));}' +
          'float dp=distance(P,uPk.xy);diffuseColor.rgb*=1.-.55*uPk.z*exp(-pow(max(dp-.34,0.)*6.,1.3));diffuseColor.rgb=mix(diffuseColor.rgb,uPc*.8,uPk.z*(.4+uPk.w*.4)*exp(-pow(dp*1.05,2.)));iE+=uPc*uPk.z*(.03+uPk.w*.35)*exp(-dp*dp*1.3);',
        rough: 'roughnessFactor=clamp(roughnessFactor+(texture2D(tGr,vWP.xz*.17).g-.5)*.22,.08,1.);', emis: 'totalEmissiveRadiance+=iE;',
        out: A.mirror ? 'float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.);vec4 rf=rfl4(vec2(0.),1.1);outgoingLight=mix(outgoingLight,rf.rgb,rf.a*(.13+.6*pow(1.-nv,3.)));' : '' });
      A.add(g, m, { cast: false });
    });

    /* ═════════ הדפנות, השערים והגוף ═════════ */
    function rail(sx) {
      var p = [[GX, Z]], i, a; for (i = 0; i <= 14; i++) { a = PI / 2 - i / 14 * PI / 2; p.push([X - CR + cos(a) * CR, Z - CR + sin(a) * CR]); } for (i = 1; i < 14; i++) p.push([X, (Z - CR) * (1 - i / 7)]); for (i = 0; i <= 14; i++) { a = -i / 14 * PI / 2; p.push([X - CR + cos(a) * CR, -Z + CR + sin(a) * CR]); } p.push([GX, -Z]);
      return A.path(p.map(function (q) { return [q[0] * sx, q[1]]; }), false, sx > 0);
    }
    function side(u) { return u[1] > 0 ? A.c.host : A.c.guest; }
    B.push(function () {
      var hard = [], led = [];
      [1, -1].forEach(function (sx) {
        var p = rail(sx), f = sx > 0, wh = { c: '#dfe2f2', r: 0.3 }, dk = { c: '#2a2740', r: 0.45, m: 0.5 };
        hard.push(A.sweep(p, [[0.0, 0.34], [0.03, 0.5], [0.09, 0.58], [0.17, 0.61], [0.24, 0.55]], [wh], { flip: f }));
        hard.push(A.sweep(p, [[0.36, 0.55], [0.42, 0.61], [0.74, 0.62], [0.88, 0.58], [0.95, 0.47], [0.95, 0.2]], [wh, wh, wh, dk, dk], { flip: f }));
        led.push(A.sweep(p, [[0.0, 0], [0.0, 0.34]], [{ c: side, e: 0.55 }], { flip: f }));                 // הדופן שהדיסקית פוגעת בה: מוארת מבפנים
        led.push(A.sweep(p, [[0.24, 0.55], [0.26, 0.6], [0.34, 0.6], [0.36, 0.55]], [{ c: side, e: 2.1 }], { flip: f }));
        [1, -1].forEach(function (sz) { hard.push(P(K.box(0.16, 0.7, 1.0, 0.05, 2), steel, sx * (GX + 0.06), 0.34, sz * (Z + 0.47), { r: 0.22, m: 1 })); });
      });
      // הגוף שמתחת, מסביב לכל השולחן
      var o = A.path(A.rrect(X * 2 + TH * 2, Z * 2 + TH * 2, CR + TH, 12), true, false), nv = { c: '#17142b', r: 0.4, m: 0.35 }, sl = { c: '#8f93ab', r: 0.3, m: 0.9 };
      hard.push(A.sweep(o, [[-0.4, 0.46], [0, 0.44], [0.05, 0.38], [0.05, 0.26], [0, 0.2]], [sl]), A.sweep(o, [[0, 0.02], [-0.02, -0.1], [-0.3, -1.5], [-0.55, -1.72], [-3.5, -1.78]], [nv]));
      led.push(A.sweep(o, [[0, 0.2], [-0.05, 0.11], [0, 0.02]], [{ c: side, e: 2 }]));
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { var x = q[0] * (X - 0.9), z = q[1] * (Z - 2.6); hard.push(P(K.cyl(0.5, 0.86, 3.9, 6, 0.06), '#1c1932', x, -3.7, z, { r: 0.4, m: 0.4, ry: PI / 6 }), P(K.cyl(0.78, 0.6, 0.34, 20, 0.08), steel, x, -5.82, z, { r: 0.3, m: 1 }), P(K.cyl(0.62, 0.62, 0.1, 20, 0), '#0b0a14', x, -5.55, z, {})); led.push(P(K.tor(0.56, 0.05, 6, 24), q[1] > 0 ? A.c.host : A.c.guest, x, -5.42, z, { rx: PI / 2, e: 2.6 })); });
      // השערים: כיס כהה, קשת מעל, ופס אור
      [1, -1].forEach(function (s) {
        var c = s > 0 ? A.c.host : A.c.guest, z = s * (Z + 0.52);
        hard.push(P(new T.PlaneGeometry(GX * 2, 1.0), '#07060f', 0, -0.55, z, { rx: -PI / 2, r: 0.9 }), P(new T.PlaneGeometry(GX * 2, 1.1), '#0a0914', 0, -0.2, s * (Z + 0.96), { ry: s > 0 ? PI : 0, r: 0.9 }));
        hard.push(P(K.box(GX * 2 + 1.0, 0.34, 0.56, 0.12, 3), '#dfe2f2', 0, 0.86, s * (Z + 0.72), { r: 0.28 }), P(K.box(GX * 2 + 0.2, 0.05, 0.3, 0.02), ink, 0, 1.03, s * (Z + 0.74), { r: 0.4 }));
        [-1, 1].forEach(function (q) { hard.push(P(K.box(0.62, 0.62, 0.62, 0.14, 3), '#dfe2f2', q * (GX + 0.42), 0.72, s * (Z + 0.7), { r: 0.28 }), P(K.cyl(0.24, 0.24, 0.1, 20, 0.02), steel, q * (GX + 0.42), 1.06, s * (Z + 0.7), { r: 0.2, m: 1 })); });
        led.push(P(K.box(GX * 2 - 0.1, 0.08, 0.06, 0.02), c, 0, 0.74, s * (Z + 0.44), { e: 3 }), P(new T.PlaneGeometry(GX * 2, 0.5), c, 0, -0.32, s * (Z + 0.02), { ry: s > 0 ? 0 : PI, e: 1.2 }), P(new T.PlaneGeometry(GX * 2, 0.16), c, 0, 0.012, s * (Z + 0.04), { rx: -PI / 2, e: 1.7 }));
      });
      A.add(K.merge(hard), mats.gloss, { refl: true }); var l = A.add(K.merge(led), mats.led, { cast: false, recv: false, refl: true }); l.renderOrder = 1;
    });
    // צופרים מסתובבים על השערים
    B.push(function () {
      A.siren = []; [1, -1].forEach(function (s) { [-1, 1].forEach(function (q) {
        var c = s > 0 ? A.col[0] : A.col[1], m = new T.MeshPhysicalMaterial({ color: c, roughness: 0.08, clearcoat: 1, emissive: c, emissiveIntensity: 0.5 }), d = A.add(K.lathe([[0.2, 0], [0.2, 0.12], [0.17, 0.26], [0.09, 0.34], [0, 0.36]], 18), m); d.position.set(q * (GX + 0.42), 1.1, s * (Z + 0.7));
        var b = new T.Mesh(new T.ConeGeometry(1.7, 6.5, 20, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: c }, k: { value: 0 } }, vertexShader: 'varying float y;varying vec3 n,w;void main(){y=uv.y;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 c;uniform float k;varying float y;varying vec3 n,w;void main(){float f=abs(dot(normalize(n),normalize(w)));gl_FragColor=vec4(c*k*y*y*f*f*.9,1.);}' }));
        b.geometry.translate(0, -3.25, 0); b.rotation.z = PI / 2; var h = new T.Group(); h.position.copy(d.position); h.position.y += 0.14; h.add(b); h.visible = false; scene.add(h); A.siren.push({ m: m, h: h, b: b, s: s, q: q });
      }); });
    });

    /* ═════════ מחבטים ודיסקית ═════════ */
    B.push(function () {
      var r = HK.M * 10, pr = K.curve([[r, 0.05], [r + 0.005, 0.16], [r - 0.03, 0.25], [r * 0.86, 0.3], [r * 0.74, 0.26], [r * 0.58, 0.19], [r * 0.46, 0.21], [r * 0.385, 0.34], [r * 0.37, 0.54], [r * 0.42, 0.7], [r * 0.475, 0.82], [r * 0.45, 0.94], [r * 0.33, 1.02], [r * 0.16, 1.045]], 40); pr = [[0, 0], [r - 0.04, 0]].concat(pr, [[0, 1.05]]);
      [A.c.host, A.c.guest].forEach(function (c, i) {
        var dark = '#15131f', g = new T.Group(), L = [P(K.lathe(pr, V.lvl < 2 ? 32 : 56), c, 0, 0, 0, { r: 0.24 }), P(K.lathe([[r - 0.06, 0.0], [r + 0.012, 0.0], [r + 0.012, 0.055], [r - 0.06, 0.06]], 48), dark, 0, 0, 0, { r: 0.8 }), P(K.tor(r * 0.385, 0.03, 8, 32), '#e8eaf6', 0, 0.36, 0, { rx: PI / 2, r: 0.15, m: 1 }), P(K.cyl(r * 0.3, r * 0.3, 0.03, 28, 0.008), dark, 0, 1.05, 0, { r: 0.35 })];
        L.push(P(K.tor(r * 0.2, 0.022, 8, 28), '#ffffff', 0, 1.068, 0, { rx: PI / 2, r: 0.3 }));
        A.add(K.merge(L), mats.gloss, { to: g, refl: true });
        var lm = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), l = A.add(K.tor(r * 0.72, 0.034, 8, 48), lm, { to: g, cast: false, refl: true }); l.rotation.x = PI / 2; l.position.y = 0.285;
        g.traverse(function (x) { x.layers.enable(1); }); scene.add(g); mal.push({ g: g, lm: lm, base: new T.Color(c).lerp(new T.Color('#ffffff'), 0.25), hit: 0, tx: 0, tz: 0 });
      });
      puck = new T.Group(); var q = HK.R * 10, pd = [P(K.lathe([[0, 0], [q - 0.03, 0], [q, 0.03], [q, 0.13], [q - 0.03, 0.16], [q * 0.8, 0.165], [q * 0.78, 0.15], [q * 0.5, 0.15], [q * 0.48, 0.165], [0, 0.165]], 44), '#12111c', 0, 0, 0, { r: 0.22 })];
      A.add(K.merge(pd), mats.gloss, { to: puck, refl: true }); A.pr = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
      [[q * 0.985, 0.03, 0.08], [q * 0.64, 0.036, 0.16]].forEach(function (z) { var m = A.add(K.tor(z[0], z[1], 8, 44), A.pr, { to: puck, cast: false, refl: true }); m.rotation.x = PI / 2; m.position.y = z[2]; });
      puck.visible = false; scene.add(puck); trail = A.ribbon(44, { order: 6 });
    });

    /* ═════════ האולם ═════════ */
    B.push(function () {                                        // רצפת אורות: אריחים גדולים וכהים. חלק מהם נושמים לאט, מכה שולחת גל דרכם, וגול מדליק את כולם
      A.lights([[0, 7, 15, A.c.host, 0.8], [0, -7, 15, A.c.guest, 0.8], [-8, 9, 10, A.c.host, 0.35], [8, 9, 10, A.c.host, 0.35], [-8, -9, 10, A.c.guest, 0.35], [8, -9, 10, A.c.guest, 0.35], [0, 34, 22, A.c.host, 0.4], [0, -34, 22, A.c.guest, 0.4]], 0, 0, 96, 2.6, 512);
      var m = new T.MeshStandardMaterial({ color: '#231d44', roughness: 0.5, metalness: 0, envMapIntensity: 0.4 });
      G.patch(m, { key: 'hkfl3', u: Object.assign({ tGr: { value: V.grunge }, uFc: U.uFc, uFd: U.uFd, uC0: U.uC0, uC1: U.uC1 }, A.lmU, W.U), fp: A.lmGL + W.GL + 'uniform sampler2D tGr;uniform vec3 uFc,uC0,uC1;uniform vec4 uFd;vec3 fE;float tl;float fh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
        map: 'const float S=2.7;vec2 q=vWP.xz/S+.5,id=floor(q),f=abs(fract(q)-.5),c=id*S;vec2 k=f-.395;float sd=length(max(k,0.))+min(max(k.x,k.y),0.)-.075,aa=fwidth(q.x)+fwidth(q.y)+.004;tl=1.-smoothstep(-aa,aa,sd);float rn=fh(id+31.),in1=.55+.9*dot(f,f);' +
          'float fb=texture2D(tGr,vWP.xz*.06).g;diffuseColor.rgb*=(.9+fb*.12)*mix(.42,1.+.22*rn,tl);vec3 lt=ltAt(vWP),pc=mix(uC1,uC0,smoothstep(-5.,5.,c.y));float R=length(c*vec2(1.,.8)),nr=exp(-R*.055);' +
          'float br=pow(.5+.5*sin(uT*(.28+rn*.42)+rn*61.),3.)*step(.52,fh(id+7.));fE=lt*(.7+1.1*tl)*diffuseColor.rgb+pc*tl*in1*nr*(.010+br*.060);vec4 wv=waveAt(c*.62);fE+=wv.rgb*tl*in1*.105;' +
          'float gt=uT-uFd.z;if(gt>0.&&gt<2.6){float fr=distance(c,vec2(0.,uFd.x)),e=gt*27.,on=smoothstep(e,e-5.,fr)*(1.-smoothstep(.7,2.5,gt));fE+=uFc*on*tl*in1*(.12+.30*mod(id.x+id.y+floor(gt*4.),2.))*exp(-fr*.018);}',
        rough: 'roughnessFactor=clamp(mix(.85,roughnessFactor-.12+(texture2D(tGr,vWP.xz*.11).g-.5)*.1,tl),.2,1.);', emis: 'totalEmissiveRadiance+=fE;' });
      var f = A.add(new T.PlaneGeometry(130, 130).rotateX(-PI / 2), m, { cast: false }); f.position.y = FY;
    });
    var scrU = { uG: { value: new T.Vector4(0, 0, 0, 0) }, uC0: U.uC0, uC1: U.uC1 };
    B.push(function () {                                        // מכונות משחק: גוף אחד לכולן, ומסך חי
      var pr = [[0, 0], [5.6, 0], [5.6, 5.4], [6.2, 6.0], [6.2, 6.5], [4.75, 7.1], [3.5, 10.6], [4.6, 10.9], [4.6, 12.6], [0.6, 12.8], [0, 12.2]].map(function (p) { return [p[0] - 5.6, p[1]]; }), L = [], E = [];
      function sideP(z, c, o) { return P(K.extrude(pr, 0.22, 0.05), c, 0, 0, z, o); }
      var bk = '#14121f'; L.push(sideP(2.2, '#ffffff', { r: 0.35 }), sideP(-2.2, '#ffffff', { r: 0.35 }));
      function slab(x0, y0, x1, y1, c, o) { var l = hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); var g = K.box(l, 0.16, 4.3, 0.03); g.rotateZ(a); return P(g, c, (x0 + x1) / 2 - 5.6, (y0 + y1) / 2, 0, o); }
      L.push(slab(5.5, 0, 5.5, 5.4, bk, { r: 0.5 }), slab(5.5, 5.45, 6.1, 6.05, bk, { r: 0.4 }), slab(6.1, 6.45, 4.7, 7.05, '#262338', { r: 0.35 }), slab(3.45, 10.55, 4.5, 10.9, bk, {}), slab(4.5, 12.55, 0.6, 12.75, bk, {}), slab(4.62, 7.15, 3.42, 10.5, '#05050a', { r: 0.12 }));
      [-1.2, 1.1].forEach(function (z, i) { L.push(P(K.cyl(0.07, 0.07, 0.5, 8), steel, -0.35, 7.05, z, { m: 1, r: 0.3 }), P(K.sph(0.19, 12), i ? A.c.guest : A.c.host, -0.35, 7.36, z, { r: 0.2 })); for (var b = 0; b < 3; b++) L.push(P(K.cyl(0.14, 0.14, 0.12, 12), ['#ffd23f', '#2fd4ff', '#ff5d5d'][b], -0.45 + (b % 2) * 0.32, 6.94, z + 0.5 + b * 0.34, { r: 0.25 })); });
      L.push(P(K.box(0.1, 2.6, 2.6, 0.05), '#24212f', 0.02, 2.6, 0, { r: 0.4, m: 0.5 })); [-0.55, 0.55].forEach(function (z) { E.push(P(K.box(0.08, 0.5, 0.36, 0.03), '#ffffff', 0.1, 3.2, z, { e: 0.5 })); });
      L.push(P(new T.PlaneGeometry(4.1, 1.5), '#0d0b18', -1.02, 11.75, 0, { ry: PI / 2, r: 0.4 })); [-0.36, 0, 0.36].forEach(function (y, i) { E.push(P(K.box(0.05, 0.09, i === 1 ? 3.0 : 1.7, 0.02), '#ffffff', -0.99, 11.75 + y, 0, { e: 1.7 })); }); [2.36, -2.36].forEach(function (z) { E.push(P(K.tube(pr.slice(5, 9).map(function (p) { return [p[0] + 0.04, p[1], z]; }), 0.05, 5), '#ffffff', 0, 0, 0, { e: 2.4 })); });
      var list = [], cols = [], ids = [], body0 = ['#2a2346', '#231f3d', '#2f2549'], glow = [], i, x;
      for (i = 0; i < 9; i++) [1, -1].forEach(function (sx) { list.push([sx * 20.5, FY, (i - 4) * 5.5 + sx * 0.6, sx > 0 ? PI : 0]); });
      for (i = 0; i < 8; i++) { x = (i - 3.5) * 5.5; if (Math.abs(x) < 7) continue; [1, -1].forEach(function (s) { list.push([x, FY, s * 33, s > 0 ? PI / 2 : -PI / 2]); }); }
      list.forEach(function (p, i) { cols.push(body0[(i >> 1) % 3]); glow.push(p[2] > 0 ? A.c.host : A.c.guest); ids.push((i * 7 + 3) % 6 + (i % 5) * 0.13); });
      if (V.lvl < 1) { list = list.slice(0, 18); }
      var body = K.inst(K.merge(L), mats.prop, list, { cols: cols, cast: false }); scene.add(body); var e = K.inst(K.merge(E), mats.led, list, { cols: glow, cast: false, recv: false }); scene.add(e);
      // המסכים: משחקונים מקוריים קטנים שזזים, והם מגיבים לגול
      var sg = new T.PlaneGeometry(3.7, 3.1); sg.rotateX(-(PI / 2 - Math.atan2(3.35, 1.2))); sg.rotateY(PI / 2); sg.translate(-1.47, 8.85, 0); sg.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array(ids.slice(0, list.length)), 1));
      var sm = new T.ShaderMaterial({ toneMapped: false, uniforms: Object.assign({ uT: G.time }, scrU), vertexShader: 'attribute float aI;varying vec2 u;varying float id;void main(){u=uv;id=aI;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 u;varying float id;uniform float uT;uniform vec4 uG;uniform vec3 uC0,uC1;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}vec3 pal(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}' +
          'void main(){vec2 p=floor(u*vec2(56.,46.))/vec2(56.,46.),q=p-.5;float t=uT*.7+id*9.,k=floor(id);vec3 c=vec3(0.);' +
          'if(k<1.){for(int i=0;i<3;i++){float z=float(i)+1.;vec2 g=vec2(p.x*20./z+t*z*.7,p.y*18./z);if(h(floor(g)+z*7.)>.965)c+=vec3(.7,.8,1.)/z*1.6;}vec2 s=q-vec2(-.22,sin(t*1.3)*.24);if(abs(s.y)<.06-s.x*.35&&s.x>-.07&&s.x<.12)c=vec3(.3,1.,.8);if(abs(s.y)<.012&&s.x>.12&&fract(s.x*5.-t*3.)>.6)c=vec3(1.,.8,.2);}' +
          'else if(k<2.){float b=floor(p.x*12.),a=.2+.65*abs(sin(t*1.7+b*.9)*cos(t*.9+b*.37));if(p.y<a&&fract(p.x*12.)>.18&&fract(p.y*20.)>.25)c=pal(p.y*.6+b*.03+.55)*1.1;}' +
          'else if(k<3.){float hz=.5;if(p.y<hz){float z=.12/(hz-p.y+.02),x=q.x*z*5.+sin(t*.6+z*.4)*z*.25;float rd=step(abs(x),1.4);c=mix(vec3(.18,.03,.35),vec3(.12,.1,.2),rd);c+=rd*step(abs(abs(x)-1.4),.12)*vec3(1.,.3,.7);c+=step(abs(x),.08)*step(.5,fract(z*1.5+t*2.))*vec3(1.);c+=(1.-rd)*step(.86,fract(z*1.2+t*2.))*vec3(.4,.1,.8);}else{float d=length(q-vec2(0.,.14));c=mix(vec3(.12,.02,.3),vec3(1.,.35,.45),smoothstep(.2,.18,d)*step(.25,fract(p.y*17.)));}}' +
          'else if(k<4.){float r=length(q)*2.2,a=atan(q.y,q.x);c=pal(.1/max(r,.05)+t*.12)*step(.5,fract(.42/max(r,.05)+t*.8+floor(a*2.55)*.5))*smoothstep(.05,.5,r);}' +
          'else if(k<5.){float x=floor(p.x*18.),s=h(vec2(x,3.)),y=fract(p.y*.9+t*(.25+s*.6)+s);c=vec3(.15,1.,.6)*pow(y,6.)*step(.35,h(vec2(x,floor(p.y*26.)+floor(t*6.))));}' +
          'else{vec2 b=abs(fract(vec2(t*.31,t*.23))*2.-1.)-.5;b*=vec2(.72,.66);vec2 d=abs(q-b);c=vec3(.05,.04,.14);if(max(d.x*.72,d.y)<.13)c=pal(floor(t*.62)*.21+.8);if(abs(max(abs(q.x),abs(q.y))-.46)<.02)c=vec3(.3,.25,.7);}' +
          // גול: כל המסכים בארקייד מציירים חצים בצבע של מי שהבקיע
          'if(uG.w>.01){float ar=step(.5,fract(p.y*3.+abs(q.x)*2.4-uT*3.));c=mix(c,uG.rgb*(.25+ar*1.6),uG.w);}' +
          'float sl=.82+.18*sin(u.y*290.),v=smoothstep(.76,.3,length(u-.5));gl_FragColor=vec4(c*c*(1.15*sl*v)+.012,1.);}' });
      var sc = new T.InstancedMesh(sg, sm, list.length), d = new T.Object3D(); list.forEach(function (p, i) { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[3], 0); d.updateMatrix(); sc.setMatrixAt(i, d.matrix); }); sc.frustumCulled = false; scene.add(sc);
    });
    B.push(function () {                                        // קירות, תקרה ושלטים: רואים אותם בפתיחה ובניצחון
      var L = [], E = [], c = A.c, w = 40, h = 24, i;
      [[0, -w, 0], [0, w, PI], [-w, 0, PI / 2], [w, 0, -PI / 2]].forEach(function (q) { L.push(P(new T.PlaneGeometry(w * 2, h), '#141026', q[0], FY + h / 2, q[1], { ry: q[2], r: 0.8, g: '#1d1636' })); });
      for (i = -5; i <= 5; i++) [1, -1].forEach(function (s) { L.push(P(K.box(0.5, h, 0.9, 0.08), '#0e0c1b', i * 7.6, FY + h / 2, s * (w - 0.3), { r: 0.6 }), P(K.box(0.9, h, 0.5, 0.08), '#0e0c1b', s * (w - 0.3), FY + h / 2, i * 7.6, { r: 0.6 })); });
      [1, -1].forEach(function (s) {
        var cc = s > 0 ? c.host : c.guest, z = s * (w - 0.9), ry = s > 0 ? PI : 0;
        A.letters('1V1', 5.4, 0.5, cc, 0, 11.1, z, { ry: ry, e: 2.2 }).forEach(function (g) { E.push(g); });
        [7, 15.2].forEach(function (y) { E.push(P(K.box(30, 0.16, 0.16, 0.05), cc, 0, y, z, { e: 2.4 })); });
        for (i = 0; i < 3; i++) E.push(P(K.box(0.18, 0.18, w * 2, 0.05), i === 1 ? '#ffffff' : i ? c.guest : c.host, s * (7 + i * 9), 16.4, 0, { e: 1.5 }));
        E.push(P(K.box(0.16, 0.16, w * 2, 0.05), s > 0 ? '#2fd4ff' : c.guest, s * (w - 0.8), 9.4, 0, { e: 1.8 }));
      });
      L.push(P(new T.PlaneGeometry(w * 2, w * 2), '#0a0815', 0, FY + h, 0, { rx: PI / 2, r: 0.9 }));
      A.add(K.merge(L), mats.prop, { cast: false }); A.add(K.merge(E), mats.led, { cast: false, recv: false });
    });

    /* ═════════ המשחק ═════════ */
    function start() {
      A.say([['גול!', A.cols[0]], ['גול!', A.cols[1]]], 0.2);
      var C, goalAt = -1e9, scorer = 0, last = 1, was = '', dropAt = 0, prevPl = -1, tilt = [0, 0], led = 0, conf = 0, heat = 0, pcol = new T.Color(1, 1, 1), hot = new T.Color('#ffffff'), tmp = new T.Color(), overT = 0, sc = [0, 0], fin = 0, pts = '';
      C = D.three.hockeyCore(ctx, {
        hit: function (x, y, k, w) {
          var X1 = wx(x), Z1 = wz(y), P0 = C.puck, s = hypot(P0.vx, P0.vy) || 1, d = [P0.vx / s, P0.vy / s], c = A.cols[w]; last = w; mal[w].hit = Math.max(mal[w].hit, 0.4 + k);
          W.add(X1, Z1, c, 0.3 + k * 0.95, 8 + k * 10); A.puff(X1, 0.2, Z1, '#ffffff', 0.5 + k * 1.1, 0.2, 0.09 + k * 0.05, 2 + k * 3);
          if (k > 0.12) A.sparks(X1, 0.18, Z1, { n: 5 + k * 26, v: 5 + k * 15, up: 0.3, c: [c, '#ffffff', c], s: 0.035 + k * 0.03, len: 0.1, life: 0.35 + k * 0.2, dir: d, wide: 1.15, g: 16, glow: 4 });
          if (k > 0.3) A.P1.emit({ x: X1, y: 0.09, z: Z1, life: 0.22, c: c, glow: 2, kind: 7, s0: 0.4, s1: 1.4 + k * 1.6 });
          A.bump(k * k * 0.16); if (k > 0.35) A.kick(d[0] * k * 0.7, -k * 0.6, d[1] * k * 0.7); if (k > 0.6) A.jolt((k - 0.5) * 0.09);
        },
        rail: function (x, y, k) {
          var X1 = wx(x), Z1 = wz(y), nx = Math.abs(X1) > X - 0.9 ? -Math.sign(X1) : 0, nz = Math.abs(Z1) > Z - 0.9 ? -Math.sign(Z1) : 0, c = A.cols[last]; W.add(X1 - nx * 0.4, Z1 - nz * 0.4, c, 0.25 + k * 0.75, 7 + k * 7); led = Math.max(led, k);
          if (k > 0.15) { A.sparks(X1 - nx * 0.35, 0.22, Z1 - nz * 0.35, { n: 4 + k * 14, v: 4 + k * 9, up: 0.4, c: ['#ffffff', c, '#ffd9a0'], s: 0.04, life: 0.35, dir: [nx, nz], wide: 1.2, g: 15, glow: 4 }); A.puff(X1 - nx * 0.4, 0.2, Z1 - nz * 0.4, c, 0.5 + k * 0.7, 0.2, 0.12, 3); }
          A.bump(k * k * 0.05);
        },
        goal: function (w) {
          goalAt = A.t; scorer = w; var z = w ? Z : -Z, s = w ? 1 : -1, c = A.cols[w], i; U.uFd.value.set(z, 1, G.time.value, 0); U.uFc.value.copy(A.col[w]); A.flash(c, 0.22); A.jolt(0.06); A.bump(0.3); A.kick(0, -1.4, s * 2.2);
          for (i = 0; i < 3; i++) A.sparks((i - 1) * 1.3, 0.3, z, { n: 22, v: 15, up: 0.9, c: [c, '#ffffff', '#ffd23f'], s: 0.06, life: 0.8, dir: [0, -s], wide: 1.3, g: 13, glow: 5 });
          [-1, 1].forEach(function (q) { A.confetti(q * (X + 0.4), 0.9, z - s * 0.6, -q * 0.55, 1, -s * 0.55, 70, { v: 17, c: [c, c, '#ffffff', '#ffd23f'], floor: 0.03 }); });
        },
      });
      // אלומת אור על המנצח
      var beam = A.beam(0.9, 3.4, 17); beam.visible = false; beam.position.y = 8.5; scene.add(beam);
      function sirens(dt, k, side, t) { A.siren.forEach(function (q) { var on = k > 0 && (side === 0 || q.s === side); q.h.visible = on; q.m.emissiveIntensity = on ? 2 + 5 * k : 0.5; if (on) { q.h.rotation.y = t * 0.009 * q.q + q.s; q.b.material.uniforms.k.value = k; } }); }
      cv.style.touchAction = 'none';
      function onMove(e) { var p = A.pick(e, 0.3); if (!p) return; C.want = [p[0] / 10 + HK.W / 2, p[1] / 10 + HK.H / 2]; e.preventDefault(); }
      if (!spec) { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
      function over(t) {                                        // סוף: כל האולם בצבע של המנצח
        var r = ctx.result(); if (!r) return; fin = t; winner = r.winner === 'host' ? 0 : r.winner === 'guest' ? 1 : -1; if (winner < 0) return; U.uFd.value.y = winner; beam.visible = true; beam.material.uniforms.c.value.copy(A.col[winner]).lerp(new T.Color('#ffffff'), 0.4);
        U.uFc.value.copy(A.col[winner]); var s = winner ? -1 : 1; for (var i = 0; i < 4; i++) A.confetti((i % 2 ? 1 : -1) * (X + 0.5), 0.8, s * (2 + (i >> 1) * 5), i % 2 ? -0.6 : 0.6, 1.2, 0, 90, { v: 17, c: [A.cols[winner], '#ffffff', '#ffd23f', A.cols[winner]] });
      }
      return {
        C: C, status: C.status,
        state: function (s, n) {
          if (s.pl !== prevPl) { prevPl = s.pl; dropAt = A.t || performance.now(); } var a = s.sc; if (a[0] !== sc[0]) U.uSc.value.z = G.time.value; if (a[1] !== sc[1]) U.uSc.value.w = G.time.value; sc = a.slice(); U.uSc.value.x = a[0]; U.uSc.value.y = a[1]; C.state(s, n);
        },
        frame: function (dt, t) {
          var f = H.fitCanvas(cv), g = cv.getContext('2d'), ph = ctx.phase(), st = C.st, i; g.clearRect(0, 0, f.w, f.h); C.frame(dt); if (ph === 'over' && !fin) over(t); if (ph !== was) { if (ph === 'play') W.add(0, 0, '#ffffff', 0.8, 20); was = ph; }
          var gk = (t - goalAt) / 1350, wk = fin && winner >= 0 ? G.smooth(0, 900, t - fin) : 0, P0 = C.puck, sp = hypot(P0.vx, P0.vy), x = wx(P0.x), z = wz(P0.y), shown = !!st && ph !== 'count' && ph !== 'ask';
          // מחבטים: נוטים מעט עם התנועה, וקופצים בניצחון
          [C.mal.h, C.mal.g].forEach(function (p, j) {
            var m = mal[j], X1 = wx(p.x), Z1 = wz(p.y), k = 1 - exp(-14 * dt), vx = clamp((X1 - m.g.position.x) / Math.max(dt, 0.001), -40, 40), vz = clamp((Z1 - m.g.position.z) / Math.max(dt, 0.001), -40, 40); m.tx += (vz * 0.0022 - m.tx) * k; m.tz += (-vx * 0.0022 - m.tz) * k; m.hit *= exp(-7 * dt);
            var y = 0, ry = 0, rx = m.tx, rz = m.tz; if (wk && winner === j) { var u = (t - fin) / 1000; y = Math.abs(sin(u * 5.2)) * 1.5 * wk; ry = u * 5 * wk; } else if (wk) { rx = 1.25 * wk; y = 0.35 * wk; }
            m.g.position.set(X1, y, Z1); m.g.rotation.set(rx, ry, rz); var gs = 1 + (wk && winner === j ? wk * 0.7 : 0); m.g.scale.set(gs, gs * (1 - m.hit * 0.06), gs); m.lm.color.copy(m.base).multiplyScalar(1.6 + m.hit * 5 + (wk && winner === j ? 3 : 0)); U.uMl.value[j].set(X1, Z1, m.hit * (1 - y * 0.6), 0);
          });
          // הדיסקית: נוחתת מלמעלה כשמניחים אותה, וצבועה במי שנגע אחרון
          var deep = Math.max(0, Math.abs(z) - Z), fall = clamp((t - dropAt) / 420, 0, 1), y0 = fall < 1 ? (1 - fall * fall) * 3.2 : 0; heat += (clamp((sp - 1.4) / 3, 0, 1) - heat) * (1 - exp(-10 * dt));
          puck.visible = shown && deep < 1.15 && !fin; puck.position.set(x, y0 - Math.min(0.5, Math.max(0, deep - 0.35) * 0.7), z); puck.rotation.y += (sp * 5 + (1 - fall) * 14) * dt;
          pcol.lerp(tmp.set(A.cols[last]), 1 - exp(-12 * dt)); A.pr.color.copy(pcol).lerp(hot, heat * 0.55).multiplyScalar(1.9 + heat * 3); U.uPc.value.copy(pcol).lerp(hot, heat * 0.2); led *= exp(-6 * dt); U.uPk.value.set(x, z, puck.visible ? 1 - Math.min(1, y0) * 0.8 : 0, puck.visible ? 0.25 + heat * 0.9 : 0);
          if (st && st.i || !puck.visible || fall < 1) trail.clear(); if (puck.visible) trail.step(x, 0.05, z, 0.34, '#' + tmp.copy(pcol).getHexString(), heat > 0.5 ? '#ffffff' : '#' + tmp.getHexString(), clamp((sp - 0.25) / 1.6, 0, 0.95), 300);
          trail.mesh.visible = puck.visible && pts !== null;
          if (puck.visible && heat > 0.55 && Math.random() < dt * 60) A.P1.emit({ x: x + R(-0.2, 0.2), y: 0.15, z: z + R(-0.2, 0.2), vx: -P0.vx * 2 + R(-1, 1), vy: R(0.5, 2), vz: -P0.vy * 2 + R(-1, 1), life: 0.35, c: A.cols[last], glow: 4, kind: 2, s0: 0.04, s1: 0.01, rot: 0.1, g: 6, drag: 2 });
          // גול וניצחון: פסי האור, המסכים והצופרים
          var ga = gk >= 0 && gk < 1 ? Math.pow(1 - gk, 0.6) : 0, col = A.col[fin && winner >= 0 ? winner : scorer], on = fin ? wk : ga > 0 ? clamp(ga * 1.6, 0, 1) : 0; A.led.value.set(col.r, col.g, col.b, on * (0.72 + 0.28 * Math.sign(sin(t * 0.022)))); scrU.uG.value.set(col.r, col.g, col.b, on); A.hemi.color.set('#d9d6ff').lerp(col, on * 0.55); U.uAll.value = wk * 0.8;
          if (beam.visible) { beam.position.x = mal[winner].g.position.x; beam.position.z = mal[winner].g.position.z; beam.material.uniforms.k.value = wk * 0.55; }
          sirens(dt, fin ? wk : ga, fin ? 0 : scorer ? 1 : -1, t);
          if (wk && t - fin < 9000) { A.drizzle(dt, 0, 12, (winner ? -1 : 1) * (Z - 3), 8, 7, { n: 70, c: [A.cols[winner], '#ffffff', '#ffd23f'] }); conf += dt; if (conf > 0.55) { conf = 0; A.sparks((Math.random() < 0.5 ? -1 : 1) * (GX + 0.4), 1.2, (winner ? -1 : 1) * (Z + 0.6), { n: 34, v: 15, up: 1.1, c: [A.cols[winner], '#ffffff', '#ffd23f'], s: 0.06, life: 1.1, g: 13, glow: 5 }); } }
          A.look(dt, t); A.draw(dt);
          if (gk >= 0 && gk < 1 && !fin) A.shout(g, f, 'גול!', A.cols[scorer], gk, { score: sc });
        },
        destroy: function () { cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); },
      };

    }
    return A.run(start, ready, fail);
  });
})();
