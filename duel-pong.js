/* ============================================================
   1v1: פונג. מגרש אטום ונקי שמרחף בשמיים על ארבעה מאווררים: מתחתיו ים עננים שנוסע לאט, ודרך הפתחים
   רואים את העיר הרחוקה למטה. בלי רשת ובלי קישוטים על הרצפה. שדה הכוח נראה רק איפה שהכדור פוגע.
   החוקים והרשת ב-duel-games.js (pongCore) ובשרת. כאן רק ציור. המבט והעכבר בדיוק כמו קודם.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.arena || !D.games) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, R = G.R, sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot;
  var PG = { W: 1, H: 1.6, PW: 0.24, PT: 0.03, PY: 0.07, R: 0.022 }, X = 5, Z = 8, GY = -205, SL = 360, CT = -15, CH = 6.5;      // SL: כל כמה העיר חוזרת על עצמה. CT, CH: גובה ראש העננים והעובי שלהם
  function wx(x) { return (x - 0.5) * 10; } function wz(y) { return (y - 0.8) * 10; }
  function heat(k) { return k > 0.75 ? '#ff3b3b' : k > 0.5 ? '#ff7a2f' : k > 0.25 ? '#ffc93d' : '#9fe8ff'; }            // צבע הכדור לפי המהירות

  G.game('pong', function (ctx, T, ready, fail) {
    var A = G.arena(ctx, T, { fov: 36, near: 0.5, far: 1100, ao: 0.5, aoFar: 50, look: { exp: 1, bloom: 0.55, thr: 1.15, sat: 1.15, con: 1.06, vig: 0.4, ao: 0.6 }, parts: [1100, 600], partsRefl: true,
      fit: function () { return A.board(0, 0, 12.2, 18.2, 1.06, 0.98); },
      idle: function (t) { var p = A.V.h() > A.V.w(); return [0, -1.5, 0, (A.sgn < 0 ? PI : 0) + sin(t * 0.16) * 0.75, 0.3 + sin(t * 0.12 + 1) * 0.09, p ? 40 : 24, 48]; },
      win: function (k) { var w = winner < 0 ? me : winner, s = w ? -1 : 1, p = A.V.h() > A.V.w(); return [pads.length && winner >= 0 ? pads[winner].g.position.x * 0.8 : 0, 1.7, s * 6.4, (s > 0 ? PI : 0) + sin(k * 0.45 + 0.2) * 0.35, 0.13 + 0.03 * sin(k), p ? 13 : 10, 50]; } });
    var V = A.V, K = A.K, P = K.P, scene = A.scene, me = A.me, winner = -1, B = A.steps, W = null, mats = {}, pads = [], spec = A.spec, cv = A.cv, ball = null, trail = null, shock = [];
    var U = { uPd: { value: [new T.Vector4(0, 7.3, 0, 0), new T.Vector4(0, -7.3, 0, 0)] }, uBl: { value: new T.Vector4(0, 0, 0, 0) }, uBc: { value: new T.Color('#9fe8ff') }, uC0: { value: A.col[0] }, uC1: { value: A.col[1] }, uSc: { value: new T.Vector4(0, 0, -99, -99) }, uSg: { value: A.sgn }, tDg: { value: null }, uFd: { value: new T.Vector4(0, 0, -99, 0) }, uFc: { value: new T.Color() }, uAll: { value: 0 }, uBr: { value: [new T.Vector4(0, 8.15, -99, 0), new T.Vector4(0, -8.15, -99, 0)] } };
    var CU = { uSc2: { value: 0 }, uSc3: { value: 0 }, uDm: { value: 1 }, uCi: { value: new T.Vector4(0, 0, 0, 0) } }, steel = '#aab0c8';
    scene.background = new T.Color('#070512'); scene.fog = new T.Fog('#241a63', 90, 430);

    B.push(function () {
      G.air(V, { sun: [0, 0.2, 1], glow: [0.06, 0.03, 0.12], fall: 0 });
      A.sky2 = G.sky(V, { sun: [-0.45, 0.42, -0.6], top: '#05040f', mid: '#1a0d3c', hor: '#5a2a86', gnd: '#2a1552', sunC: '#cfd8ff', glow: 0.25, stars: 1.3, cover: 0.34, cscale: 0.9, cdens: 0.5, cLit: '#4a3478', cDark: '#120a28', midH: 0.22, disc: 0.05, discK: 1.4, moon: true }); scene.add(A.sky2.mesh); A.free(A.sky2.free);
      A.studio = G.studio(V, { top: '#120d26', mid: '#160e30', bot: '#120a26', panels: [[[0.5, 1, 0], 0.08, 0.8, 0.05, '#eef0ff', 6, 0], [[-0.5, 1, 0], 0.08, 0.8, 0.05, '#eef0ff', 6, 0], [[0, 0.35, 1], 0.9, 0.14, 0.12, A.c.host, 3.5, 0], [[0, 0.35, -1], 0.9, 0.14, 0.12, A.c.guest, 3.5, 0], [[1, 0.1, 0], 0.9, 0.05, 0.06, '#ff8a5a', 1.6, 0], [[-1, 0.1, 0], 0.9, 0.05, 0.06, '#59c8ff', 1.6, 0]] }); A.free(A.studio.free);
      scene.environmentIntensity = 0.8; A.hemi = new T.HemisphereLight('#b9b4ff', '#3a1c66', 0.7); scene.add(A.hemi);
      var s = new T.DirectionalLight('#dfe4ff', 1.3), c = s.shadow.camera; s.position.set(-10, 26, 8); s.castShadow = true; s.shadow.mapSize.set(V.q.shadow, V.q.shadow); c.left = -12; c.right = 12; c.top = 14; c.bottom = -14; c.near = 6; c.far = 60; s.shadow.bias = -0.0005; s.shadow.normalBias = 0.02; scene.add(s);
      A.mirror = V.q.refl ? G.mirror(V, scene, 0) : null; if (A.mirror) A.free(A.mirror.free); W = A.waves(7, 1.1); U.tDg.value = A.digits();
      mats.gloss = G.propMat(V, { key: 'pgg', phys: true, grime: 0.05, mat: { clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 } }); mats.prop = G.propMat(V, { key: 'pg', grime: 0.14 });
      mats.led = A.ledMat(W, { key: 'pg2', wave: 1.2 });
    });

    /* ═════════ המגרש ═════════ */
    B.push(function () {
      var m = new T.MeshPhysicalMaterial({ color: '#2e2860', roughness: 0.45, metalness: 0 }); A.dim.push([m, 0.3]);
      G.patch(m, { key: 'pgct4', u: Object.assign({}, U, W.U, A.mirror ? A.mirror.U : {}), fp: W.GL + A.DG + (A.mirror ? A.mirror.GL : '') + 'uniform vec4 uPd[2],uBl,uSc,uFd;uniform vec3 uBc,uC0,uC1,uFc;uniform float uSg,uAll;vec3 iE;float ln(float d,float w,float a){return 1.-smoothstep(w,w+a,abs(d));}',
        map: 'vec2 P=vWP.xz;float aa=fwidth(P.y)*1.1+.002;vec3 hc=mix(uC1,uC0,smoothstep(-3.5,3.5,P.y));vec4 wv=waveAt(P);' +
          'float r0=length(P),mid=ln(P.y,.026,aa)*step(1.6,r0),ci=ln(r0-1.6,.026,aa),ed=min(5.-abs(P.x),8.15-abs(P.y)),eg=exp(-ed*1.5);' +
          'float sT=P.y>0.?uSc.z:uSc.w,pop=exp(-max(uT-sT,0.)*1.5);vec2 dp=vec2(P.x*uSg,(sign(P.y)*4.1-P.y)*uSg);float n0=P.y>0.?uSc.x:uSc.y,q=dg(dp,n0,3.4+pop*1.6);' +
          'iE=vec3(.012,.010,.030)+hc*(.022+eg*.24+q*(.05+pop*1.4))+vec3(.8,.85,1.)*(mid+ci)*.36;iE+=wv.rgb*.15;' +
          // נקודה: כל המגרש נצבע מהמחסום שנשבר
          'float ft=uT-uFd.z,fr=abs(P.y-uFd.x),fo=0.;if(ft>0.&&ft<2.2){float e=ft*24.;fo=smoothstep(e,e-2.,fr)*(1.-smoothstep(.25,1.25,ft));}fo=max(fo,uAll*(.3+.7*pow(.5+.5*sin((length(P-uPd[int(uFd.y)].xy)*.2-uT*.9)*6.283),2.)));iE+=uFc*fo*.24;' +
          'for(int i=0;i<2;i++){vec2 e=P-uPd[i].xy;e.x=max(abs(e.x)-1.,0.);float d=length(e);vec3 c=i==0?uC0:uC1;iE+=c*(.2+uPd[i].z*1.1)*exp(-d*2.2);}float db=distance(P,uBl.xy);iE+=uBc*uBl.z*(1.+uBl.w*.5)*.14*exp(-db*2.);',
        emis: 'totalEmissiveRadiance+=iE;', out: A.mirror ? 'float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.);vec4 rf=rfl4(vec2(0.),.7);outgoingLight+=rf.rgb*rf.a*(.04+.75*pow(1.-nv,3.));' : '' });
      A.add(new T.PlaneGeometry(X * 2 + 0.1, 16.4).rotateX(-PI / 2), m, { cast: false });
    });
    B.push(function () {                                        // קירות: שדה כוח שנראה רק איפה שהכדור מתקרב או פוגע
      var pos = [], uv = [], ix = [], n = 60, i; [1, -1].forEach(function (s) { var b = pos.length / 3; for (i = 0; i <= n; i++) { var z = -8.15 + 16.3 * i / n; pos.push(s * 5.06, 0.12, z, s * 6.25, 1.32, z); uv.push(z, 0, z, 1.7); } for (i = 0; i < n; i++) { var a = b + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
      var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, toneMapped: false, uniforms: Object.assign({ uT: G.time, uLd: A.led }, U, W.U), vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 u;varying vec3 w;uniform float uT;uniform vec4 uLd,uBl;uniform vec3 uC0,uC1,uBc;' + W.GL + A.HEX + 'void main(){vec3 h=hexc(u*2.2);vec2 c=h.yz/2.2;float e=1.-smoothstep(.0,.07+fwidth(u.x)*2.,h.x),fd=1.-u.y/1.7;vec3 b=mix(mix(uC1,uC0,smoothstep(-2.5,2.5,w.z)),uLd.rgb,uLd.a);vec4 wv=waveAt(vec2(sign(w.x)*5.,c.x));float nb=exp(-pow(distance(vec2(sign(w.x)*5.,c.x),uBl.xy)*.9,2.))*uBl.z;' +
          'vec3 o=b*(.03+uLd.a*e*.35)*fd*fd*fd+wv.rgb*(e*.5+.08)*fd*fd+uBc*nb*(e*.6+.06)*fd;gl_FragColor=vec4(o*smoothstep(8.15,7.7,abs(w.z)),1.);}' });
      var q = new T.Mesh(g, m); q.renderOrder = 8; q.frustumCulled = false; q.layers.enable(1); scene.add(q);
      // מחסום מאחורי כל שחקן: נשבר בנקודה ונבנה מחדש
      [0, 1].forEach(function (i) {
        var z = i ? -8.15 : 8.15, m2 = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, toneMapped: false, uniforms: { uT: G.time, b: { value: U.uBr.value[i] }, c: { value: A.col[i] }, uLd: A.led }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying vec2 u;uniform float uT;uniform vec4 b,uLd;uniform vec3 c;' + A.HEX + 'void main(){vec3 h=hexc(u*2.4);float t=uT-b.z,r=h21a(floor(h.yz*3.+.5)),e=1.-smoothstep(0.,.08,h.x),on=1.,hot=0.,d=distance(h.yz/2.4,vec2(b.x,.3));if(t<1.6){float br=step(d,t*26.);on=mix(1.,smoothstep(.75+r*.7,.8+r*.7,t),br);hot=exp(-max(t-d/26.,0.)*9.)*step(d,t*26.+1.)+exp(-abs(t-.8-r*.7)*12.);}' +
            'float up=1.-smoothstep(.3,1.25,u.y+.3);gl_FragColor=vec4(mix(c,uLd.rgb,uLd.a)*((e*.04+.03)*up*on+hot*(e+.4)*1.7*up),1.);}' });
        var g2 = new T.PlaneGeometry(X * 2 + 0.2, 1.25); g2.translate(0, 0.62, 0); var w = new T.Mesh(g2, m2); w.position.set(0, 0, z); w.renderOrder = 9; w.layers.enable(1); scene.add(w);
      });
    });
    B.push(function () {                                        // השלד: לוח מלא, שפה אחת, וארבעה מאווררים שמחזיקים אותו באוויר
      var L = [], E = [], E2 = [], W3 = '#cfd2e6', dk = '#1a1730', md = '#2c2848', i; function side(z) { return z > 0 ? A.c.host : A.c.guest; }
      [1, -1].forEach(function (s) {
        L.push(P(K.box(0.56, 0.42, 17.3, 0.14, 3), md, s * 5.33, -0.06, 0, { r: 0.42, m: 0.45 }), P(K.box(0.2, 0.5, 16, 0.06, 2), dk, s * 5.1, -0.45, 0, { r: 0.4, m: 0.6 }));
        [1, -1].forEach(function (q) { E.push(P(K.box(0.08, 0.08, 8.1, 0.03), side(q), s * 5.07, 0.1, q * 4.07, { e: 2.2 })); });
        L.push(P(K.box(11.2, 0.42, 0.56, 0.14, 3), md, 0, -0.06, s * 8.44, { r: 0.42, m: 0.45 })); E.push(P(K.box(9.9, 0.07, 0.07, 0.02), side(s), 0, 0.08, s * 8.18, { e: 2.2 }));
        [1, -1].forEach(function (q) {
          var x = s * 7.5, z = q * 9.1; L.push(P(K.box(2.9, 0.3, 0.5, 0.08), dk, s * 6.3, -0.4, q * 8.6, { r: 0.4, m: 0.6, ry: -s * q * 0.38 }), P(K.lathe([[1.0, -0.42], [1.28, -0.36], [1.36, 0], [1.28, 0.34], [1.06, 0.42], [1.0, 0.3], [0.98, -0.3], [1.0, -0.42]], 40), W3, x, -0.4, z, { r: 0.42 }), P(K.sph(0.3, 16), dk, x, -0.22, z, { r: 0.3, m: 0.6, s: [1, 0.7, 1] }));
          E2.push(P(K.tor(1.17, 0.03, 6, 44), side(q), x, 0.015, z, { rx: PI / 2, e: 1.7 }), P(K.tor(0.99, 0.05, 6, 40), side(q), x, -0.76, z, { rx: PI / 2, e: 2.6 })); });
      });
      L.push(P(K.box(10.6, 0.62, 16.7, 0.2, 3), dk, 0, -0.35, 0, { r: 0.45, m: 0.5 }), P(K.box(8.4, 0.5, 14, 0.24, 3), '#100e20', 0, -0.86, 0, { r: 0.5, m: 0.4 }));
      A.add(K.merge(L), mats.prop, { refl: false }); A.add(K.merge(E2), mats.led, { cast: false, recv: false, refl: false }); var e = A.add(K.merge(E), mats.led, { cast: false, recv: false, refl: true }); e.renderOrder = 3;
      A.fans = []; var fg = []; for (i = 0; i < 5; i++) { var bl = P(K.box(0.92, 0.03, 0.26, 0.012), '#4a4570', 0, 0, 0, { r: 0.4, m: 0.4 }); bl.rotateX(0.5); bl.translate(0.5, 0, 0); bl.rotateY(i / 5 * TAU); fg.push(bl); } fg = K.merge(fg);
      [1, -1].forEach(function (s) { [1, -1].forEach(function (q) { var f = A.add(fg, mats.prop, { cast: false, refl: false }); f.position.set(s * 7.5, -0.28, q * 9.1); A.fans.push(f); var b = A.beam(0.98, 1.7, 7, side(q)); b.position.set(s * 7.5, -4.4, q * 9.1); b.material.uniforms.k.value = 0.6; b.renderOrder = 1; scene.add(b); }); });
    });

    /* ═════════ מחבטים וכדור ═════════ */
    B.push(function () {
      var len = PG.PW * 10;
      [A.c.host, A.c.guest].forEach(function (c, i) {
        var f = i ? 1 : -1, g = new T.Group(), L = [], E = [];     // f: לאן המחבט פונה
        L.push(P(K.box(len - 0.5, 0.34, 0.34, 0.12, 3), '#e9ebf8', 0, 0.34, -f * 0.06, { r: 0.25 }), P(K.box(len - 1.1, 0.06, 0.2, 0.02), '#191630', 0, 0.52, -f * 0.08, { r: 0.4 }));
        [-1, 1].forEach(function (s) { L.push(P(K.box(0.42, 0.5, 0.5, 0.13, 3), c, s * (len / 2 - 0.2), 0.34, -f * 0.02, { r: 0.22 }), P(K.cyl(0.11, 0.11, 0.06, 16, 0.01), '#191630', s * (len / 2 - 0.2), 0.6, 0, { r: 0.3 }), P(K.box(0.12, 0.12, 0.42, 0.04), steel, s * 0.6, 0.34, -f * 0.3, { r: 0.2, m: 1 })); });
        L.push(P(K.box(0.7, 0.03, 0.05, 0.01), c, 0, 0.56, -f * 0.08, { r: 0.3 })); A.add(K.merge(L), mats.gloss, { to: g, refl: true });
        var bm = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), b = A.add(K.box(len - 0.62, 0.2, 0.09, 0.04, 2), bm, { to: g, cast: false, refl: true }); b.position.set(0, 0.34, f * 0.14);
        // להב האנרגיה: מתלקח בדחיפה ובמכה
        var fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, fog: false, uniforms: { c: { value: new T.Color(c) }, k: { value: 0 }, uT: G.time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,uT;void main(){float x=abs(u.x-.5)*2.,y=u.y,e=1.-pow(x,4.);float n=sin(u.x*38.+uT*21.)*.5+sin(u.x*71.-uT*33.)*.5;float f=smoothstep((.25+k*.75)*e*(.86+.14*n),0.,y);gl_FragColor=vec4(mix(c,vec3(1.),f*f*.55)*f*(.3+k*2.4)*e,1.);}' });
        var fl = new T.Mesh(new T.PlaneGeometry(len, 1.5), fm); fl.rotation.x = -PI / 2; if (f > 0) fl.rotation.z = PI; fl.position.set(0, 0.34, f * 0.93); fl.renderOrder = 12; g.add(fl); g.position.z = i ? -7.3 : 7.3;
        g.traverse(function (x) { x.layers.enable(1); }); scene.add(g); pads.push({ g: g, bm: bm, fm: fm, base: new T.Color(c).lerp(new T.Color('#ffffff'), 0.3), hit: 0, roll: 0 });
      });
      ball = new T.Group(); var bmt = new T.ShaderMaterial({ toneMapped: false, fog: false, uniforms: { c: U.uBc, k: { value: 0 }, uT: G.time }, vertexShader: 'varying vec3 n,p,w;void main(){n=normalMatrix*normal;p=position;vec4 m=modelViewMatrix*vec4(position,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}',
        fragmentShader: 'varying vec3 n,p,w;uniform vec3 c;uniform float k,uT;void main(){float f=max(dot(normalize(n),normalize(w)),0.);gl_FragColor=vec4(mix(c*1.35,vec3(1.55),smoothstep(.42,.62,f)),1.);}' });
      A.ball = new T.Mesh(new T.SphereGeometry(PG.R * 10 * 1.2, 32, 22), bmt); A.ball.position.y = 0.34; A.ball.castShadow = true; ball.add(A.ball);      // בלי השתקפות ברצפה: היא נראתה כמו כדור שני
      A.rim = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){gl_FragColor=vec4(.02,.012,.06,.8*smoothstep(1.,.78,length(u)));}' })); A.rim.rotation.x = -PI / 2; A.rim.position.y = 0.34; A.rim.scale.setScalar(PG.R * 10 * 1.2 * 2 * 1.42); A.rim.renderOrder = 13.5; ball.add(A.rim);
      A.halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false, uniforms: { c: U.uBc, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k;void main(){float r=length(u),a=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(c*a*k,1.);}' })); A.halo.rotation.x = -PI / 2; A.halo.position.y = 0.36; A.halo.renderOrder = 14; ball.add(A.halo);
      ball.visible = false; scene.add(ball); trail = A.ribbon(66, { add: true, order: 13 });
    });

    /* ═════════ העיר ═════════ */
    B.push(function () {
      var rn = window.DuelShared.rng(5), list = [], S = 20, i, k, j, d = V.q.dens;
      for (i = -10; i < 10; i++) for (k = 0; k < SL / S; k++) {
        var cx = (i + 0.5) * S, cz = (k + 0.5) * S - SL / 2, far = Math.abs(cx), n = rn() < 0.35 ? 1 : rn() < 0.5 ? 2 : 4; if (rn() > 0.45 + d * 0.55) n = 1;
        for (j = 0; j < n; j++) { var w = n === 1 ? 13 : n === 2 ? 13 : 6.1, dp = n === 1 ? 13 : 6.1, x = cx + (n === 4 ? (j % 2 ? 3.45 : -3.45) : 0), z = cz + (n === 1 ? 0 : n === 2 ? (j ? 3.45 : -3.45) : j > 1 ? 3.45 : -3.45), h = far < 22 ? 6 + rn() * 12 : far < 66 ? 8 + Math.pow(rn(), 1.6) * 24 : 14 + Math.pow(rn(), 1.6) * 72; if (n === 1 && h > 40) { w = dp = 10.5; } list.push([x, z, w * (0.86 + rn() * 0.14), h, dp * (0.86 + rn() * 0.14)]); if (h > 34 && rn() < 0.6) list.push([x, z, w * 0.55, h * (1.12 + rn() * 0.14), dp * 0.55]); }
      }
      var g = new T.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); var m = new T.MeshStandardMaterial({ color: '#0d0a20', roughness: 0.55, metalness: 0.2, envMapIntensity: 0.35 }), W2 = Object.assign({}, CU, { uC0: U.uC0, uC1: U.uC1 });
      G.patch(m, { key: 'pgcity2', u: W2, vp: 'uniform float uSc2;flat varying vec3 vSz,vNo;flat varying vec2 vId;', v: '#ifdef USE_INSTANCING\nfloat bz=instanceMatrix[3][2],nz=mod(bz+uSc2+' + SL / 2 + '.,' + SL + '.)-' + SL / 2 + '.;transformed.z+=(nz-bz)/instanceMatrix[2][2];vSz=vec3(instanceMatrix[0][0],instanceMatrix[1][1],instanceMatrix[2][2]);vId=vec2(instanceMatrix[3][0],bz);\n#endif\nvNo=normal;',
        fp: 'flat varying vec3 vSz,vNo;flat varying vec2 vId;uniform vec4 uCi;uniform vec3 uC0,uC1;float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}vec3 cE;',
        map: 'vec3 s=vec3(vOP.x+.5,vOP.y,vOP.z+.5)*vSz;float id=h1(vId*.37+3.),fd=length(vWP-cameraPosition),lod=smoothstep(240.,430.,fd);cE=vec3(0.);vec3 th=mix(uC1,uC0,smoothstep(-40.,40.,vWP.z));th=mix(th,uCi.rgb,uCi.a);' +
          'if(vNo.y>.5){vec2 e=min(s.xz,vSz.xz-s.xz);float ed=min(e.x,e.y);diffuseColor.rgb=vec3(.022,.018,.05);float hv=step(.5,fract(s.x*.42+id))*step(.55,fract(s.z*.36+id*3.));diffuseColor.rgb*=1.+hv*.45*step(1.,ed);float nl=step(.5,id);cE+=th*(1.-smoothstep(.08,.26,abs(ed-.35)))*(nl*.07+.01)*(1.+uCi.a*4.);if(id>.94){vec2 c=abs(s.xz-vSz.xz*.5);float r=length(c);cE+=vec3(1.,.25,.2)*(1.-smoothstep(.25,.4,r))*(.5+.5*sin(uT*1.6+id*30.))*2.;}}' +
          'else{float u=abs(vNo.x)>.5?s.z:s.x,uw=abs(vNo.x)>.5?vSz.z:vSz.x;vec2 c=vec2(u/1.15,s.y/1.7),i=floor(c),f=fract(c);float r=h1(i+floor(vId*3.)*.37+floor(vNo.xz*3.+.5)*7.),on=step(1.-(.09+id*.15)-uCi.a*.2,r);float w=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.8);' +
          'vec3 wc=mix(mix(vec3(1.,.7,.45),vec3(.62,.66,1.),step(.6,h1(vId+4.))),th,.35+uCi.a*.5);float av=(.09+id*.15)*.4;cE+=wc*mix(w*on,av,lod)*(.10+.24*pow(h1(i+2.7),2.)+uCi.a*.3);}',
        emis: 'totalEmissiveRadiance+=cE*(1.+uCi.a*1.1);' });
      var I = new T.InstancedMesh(g, m, list.length), o = new T.Object3D(); list.forEach(function (q, i) { o.position.set(q[0], GY, q[1]); o.scale.set(q[2], q[3], q[4]); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.frustumCulled = false; I.castShadow = false; I.receiveShadow = false; scene.add(I);
      // הרחובות: פנסים, פסים ומכוניות נוסעות
      var gm = new T.MeshBasicMaterial({ color: '#07060f', toneMapped: false }); G.patch(gm, { key: 'pgst2', u: W2, fp: 'uniform float uSc2;uniform vec4 uCi;uniform vec3 uC0,uC1;float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
          'vec3 road(float d,float s,float k){float a=abs(d);vec3 c=vec3(0.);if(a>3.)return c;c+=vec3(.05,.045,.08);c+=vec3(.5,.45,.3)*(1.-smoothstep(.05,.14,a))*step(.5,fract(s*.25))*.5;float dir=sign(d);float ln=floor(a/1.5),v=6.+h1(vec2(k,ln*dir))*5.,p=(s*dir+uT*v)/16.,i=floor(p),f=(fract(p)-.5)*16.;float has=step(.42,h1(vec2(i,k+ln*3.+dir)));float y=(fract(a/1.5)-.5)*1.5;' +
          'c+=has*vec3(1.,.92,.75)*.6*exp(-(pow(f-1.1,2.)*3.5+pow(abs(y)-.32,2.)*30.))+has*vec3(1.,.08,.1)*.55*exp(-(pow(f+1.1,2.)*5.+pow(abs(y)-.32,2.)*30.));c+=has*vec3(.8,.72,.55)*.32*exp(-(pow((f-3.)*.5,2.)+y*y*2.))*step(1.2,f);return c;}',
        map: 'vec2 q=vec2(vWP.x,vWP.z-uSc2);vec2 k=floor(q/20.+.5),d=q-k*20.;vec3 c=road(d.x,q.y,k.x)*step(3.,abs(d.y))+road(d.y,q.x,k.y+50.)*step(3.,abs(d.x));float cr=step(abs(d.x),3.)*step(abs(d.y),3.);c+=cr*vec3(.09,.08,.12);' +
          'vec2 lp=vec2(abs(abs(d.x)-3.5),abs(fract(q.y/10.)-.5)*10.),l2=vec2(abs(abs(d.y)-3.5),abs(fract(q.x/10.)-.5)*10.);vec3 th=mix(mix(uC1,uC0,smoothstep(-40.,40.,vWP.z)),uCi.rgb,uCi.a);c+=mix(vec3(1.,.66,.32),th,.45+.5*uCi.a)*(exp(-dot(lp,lp)*.22)+exp(-dot(l2,l2)*.22))*(.10+uCi.a*.6);diffuseColor.rgb=c+vec3(.012,.009,.024);' });
      var f = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-PI / 2), gm); f.position.y = GY; scene.add(f);
    });

    /* ═════════ העננים: ים עננים מתחת למגרש, שנוסע לאט. דרך הפתחים רואים את העיר הרחוקה ═════════ */
    B.push(function () {
      var tx = G.bake(V, 'float a=fbm(u*4.,4.),b=fbm(u*13.+5.,13.);vec2 w=vec2(fbm(u*6.,6.),fbm(u*6.+3.3,6.));float d0=vor(u*7.+w*1.6,7.).x,d1=vor(u*17.+w*2.6,17.).x,d2=vor(u*41.+w*4.,41.).x;col=vec3(a,sqrt(max(0.,1.-d0*d0*1.35))*.74+sqrt(max(0.,1.-d1*d1*1.35))*.26,sqrt(max(0.,1.-d1*d1*1.35))*.6+sqrt(max(0.,1.-d2*d2*1.35))*.4);', { size: V.lvl >= 2 ? 1024 : 512, only: ['map'] }).map; A.free(function () { tx.dispose(); });
      var n = V.lvl >= 3 ? 20 : V.lvl === 2 ? 13 : V.lvl === 1 ? 8 : 5, m = new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false, defines: { N: n }, uniforms: Object.assign({ tC: { value: tx }, uT: G.time, uC0: U.uC0, uC1: U.uC1 }, CU),
        vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec3 w;uniform sampler2D tC;uniform float uT,uSc3,uDm;uniform vec4 uCi;uniform vec3 uC0,uC1;' +
          'float dn(vec2 p,float l){float c=clamp((textureLod(tC,p*.0043,l*.4).r-.455)*4.6,0.,1.),b=textureLod(tC,p*.0155+vec2(.37,.11),l).g;return sqrt(c)*(.10+1.02*b*b)-(1.-c)*.12;}' +
          // הפרטים הקטנים משתנים גם עם הגובה, כדי שהצד של הענן יהיה עגלגל ולא מרוח
          'float dt(vec2 p,float y,float l){float k=y*.62,i=floor(k),f=fract(k);vec2 o=vec2(.379,.617);p*=.030;return mix(textureLod(tC,p+o*i,l+.6).b,textureLod(tC,p+o*(i+1.),l+.6).b,f);}' +
          'void main(){vec3 d=normalize(w-cameraPosition);float dist=distance(w,cameraPosition),len=min(' + CH.toFixed(1) + '/max(-d.y,.04),46.),st=len/float(N),l=max(0.,log2(dist*.012));vec3 p=w;p.z-=uSc3;vec2 L=normalize(vec2(-10.,8.));vec3 col=vec3(0.);float al=0.;' +
          'p+=d*st*.5;for(int i=0;i<N;i++){float h=clamp(1.-(' + CT.toFixed(1) + '-p.y)/' + CH.toFixed(1) + ',0.,1.),q=dn(p.xz,l),de=min(q-h,h+q*.5-.12),D=.5;if(de>-.02){D=dt(p.xz,p.y,l);de-=(1.-D)*.46*(1.-.35*q)-.06;}' +
          'if(de>0.){float a=(1.-exp(-de*st*8.))*(1.-al),sh=clamp(.22+(q-dn(p.xz+L*2.,l))*1.5+(q-dn(p.xz+L*6.,l))*.7+(D-.55)*.8+(h-.45)*.6,0.,1.);sh=sh*sh*(3.-2.*sh);vec3 c=mix(vec3(.040,.022,.150),vec3(.33,.25,.70),sh);c+=vec3(.36,.33,.52)*sh*sh*h*.7;' +
          // הצל של המגרש על העננים: זה מה שמראה שהוא באוויר
          'vec2 o=abs(vec2(p.x,p.z+uSc3)-vec2(-10.,8.)/26.*p.y)-vec2(4.6,7.6);float sd=length(max(o,0.))+min(max(o.x,o.y),0.);c*=mix(.34,1.,smoothstep(-2.6,2.6,sd));' +
          'vec3 pc=mix(uC1,uC0,smoothstep(-14.,14.,p.z+uSc3));c+=pc*(.05+.05*h)*exp(-length(vec2(p.x,p.z+uSc3))*.030);c+=uCi.rgb*uCi.a*(.25+.5*h)*(.4+.6*sh);col+=c*a;al+=a;if(al>.985)break;}p+=d*st;}' +
          'col*=uDm;float f=smoothstep(90.,430.,dist);col=mix(col,vec3(.115,.045,.270)*al,f);al*=smoothstep(.0,.06,al);gl_FragColor=vec4(col,al);}' });
      var q = new T.Mesh(new T.PlaneGeometry(1000, 1000).rotateX(-PI / 2).translate(0, CT, 0), m); q.frustumCulled = false; q.renderOrder = -4; scene.add(q);
    });

    /* ═════════ המשחק ═════════ */
    function start() {
      A.say([['נקודה!', A.cols[0]], ['נקודה!', A.cols[1]]], 0.17);
      var C, ptAt = -1e9, who = 0, kick = [0, 0], sc = [0, 0], fin = 0, scroll = 0, spd = 5, hot = new T.Color('#9fe8ff'), tmp = new T.Color(), wasW = false, chg = 0, conf = 0, out = null, O3 = new T.Object3D(), was = '';
      C = D.h.pongCore(ctx, {
        pad: function (x, y, k, w, pow) {
          var X1 = wx(x), Z1 = wz(y), f = w ? 1 : -1, c = A.cols[w], hc = heat(k), p = 0.25 + pow * 0.75; kick[w] = 1; pads[w].hit = Math.max(pads[w].hit, 0.6 + pow); W.add(X1, Z1, c, 0.5 + pow * 0.6 + k * 0.2, 9 + pow * 7);
          A.puff(X1, 0.35, Z1 + f * 0.3, '#ffffff', 0.9 + pow * 1.4, 0.3, 0.1, 4); A.sparks(X1, 0.35, Z1 + f * 0.25, { n: 8 + pow * 26 + k * 8, v: 6 + pow * 14 + k * 4, up: 0.35, c: [c, '#ffffff', hc], s: 0.035 + pow * 0.025, life: 0.45, dir: [0, f], wide: 1.3, g: 9, glow: 5, floor: 0.02 });
          A.P1.emit({ x: X1, y: 0.1, z: Z1, life: 0.24 + pow * 0.1, c: c, glow: 1.2 + pow * 0.5, kind: 7, s0: 0.4, s1: 1.4 + pow * 1.1 }); A.bump(0.03 + pow * 0.14 + k * 0.04); A.kick(0, -pow * 0.8, f * (0.3 + pow * 1.3)); if (pow > 0.45) A.jolt(0.05 * pow);
        },
        wall: function (x, y, k) { var X1 = x ? X : -X, Z1 = wz(y), hc = heat(k); W.add(X1, Z1, hc, 0.5 + k * 0.3, 7 + k * 4); A.sparks(X1 - Math.sign(X1) * 0.1, 0.35, Z1, { n: 7 + k * 8, v: 4 + k * 5, up: 0.5, c: ['#ffffff', hc], s: 0.035, life: 0.35, dir: [-Math.sign(X1), 0], wide: 1.2, g: 10, glow: 4, floor: 0.02 }); A.puff(X1, 0.4, Z1, hc, 0.8, 0.3, 0.12, 3); A.bump(0.015 + k * 0.03); },
        point: function (w) {
          ptAt = A.t; who = w; var z = w ? 8.15 : -8.15, s = w ? 1 : -1, x = ball.position.x, c = A.cols[w], lc = A.cols[1 - w], i; U.uBr.value[w ? 0 : 1].set(x, z, G.time.value, 0); U.uFd.value.set(z, w, G.time.value, 0); U.uFc.value.copy(A.col[w]); W.add(x, z, c, 1.2, 16); A.flash(c, 0.08); A.jolt(0.04); A.bump(0.22); A.kick(0, -1, s * 2.4); trail.clear();
          for (i = 0; i < 26 * V.q.parts; i++) A.P2.emit({ x: clamp(x + R(-3, 3), -5, 5), y: R(0.1, 1), z: z, vx: R(-5, 5), vy: R(2, 9), vz: s * R(2, 13), life: R(0.7, 1.5), c: i % 4 ? lc : '#ffffff', glow: 1.6, kind: 3, s0: R(0.1, 0.24), s1: 0.06, g: 16, drag: 0.6, spin: R(-9, 9) });
          A.sparks(x, 0.4, z, { n: 26, v: 13, up: 0.8, c: [lc, '#ffffff', c], s: 0.05, life: 0.8, g: 9, glow: 5, floor: -40 }); A.puff(x, 0.5, z, '#ffffff', 3, 1, 0.16, 5);
        },
      });
      cv.style.touchAction = 'none';
      function onMove(e) { var p = A.pick(e, 0.3); if (!p) return; var y = p[1] / 10 + 0.8; C.aim(p[0] / 10 + 0.5, me ? y : PG.H - y); e.preventDefault(); }
      if (!spec) { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
      function over(t) { var r = ctx.result(); if (!r) return; fin = t; winner = r.winner === 'host' ? 0 : r.winner === 'guest' ? 1 : -1; if (winner < 0) return; U.uFd.value.y = winner; U.uFc.value.copy(A.col[winner]); beam.visible = true; beam.material.uniforms.c.value.copy(A.col[winner]).lerp(new T.Color('#ffffff'), 0.4); [-1, 1].forEach(function (q) { A.confetti(q * 5.4, 1, (winner ? -1 : 1) * 6, -q * 0.5, 1.2, 0, 110, { v: 16, c: [A.cols[winner], '#ffffff', '#ffd23f'], floor: -60 }); }); }
      var beam = A.beam(0.9, 2.6, 15); beam.visible = false; beam.position.y = 7.6; scene.add(beam);
      return {
        C: C, status: C.status,
        state: function (s, at) { var a = s.sc; if (a[0] !== sc[0]) U.uSc.value.z = G.time.value; if (a[1] !== sc[1]) U.uSc.value.w = G.time.value; sc = a.slice(); U.uSc.value.x = a[0]; U.uSc.value.y = a[1]; C.state(s, at); },
        frame: function (dt, t) {
          var f = H.fitCanvas(cv), g = cv.getContext('2d'), ph = ctx.phase(), st = C.st, i; g.clearRect(0, 0, f.w, f.h); C.frame(dt); if (ph === 'over' && !fin) over(t); if (ph !== was) { if (ph === 'play') W.add(0, 0, '#ffffff', 0.8, 20); was = ph; }
          var pk = (t - ptAt) / 950, wk = fin && winner >= 0 ? G.smooth(0, 900, t - fin) : 0, k = st && st.s || 0, hk = Math.max(k, st && st.o > 0.5 ? 0.8 : 0), B0 = C.ball, sp = hypot(B0.vx, B0.vy), wait = C.waiting(), u = (t - fin) / 1000;
          [['h', 7.3, -1], ['g', -7.3, 1]].forEach(function (p, j) {
            var q = pads[j]; kick[j] *= exp(-11 * dt); q.hit *= exp(-6 * dt); var mine = !spec && j === me, th = mine ? C.thrust() : 0, y = 0, rx = 0, ry = clamp(C.pv[p[0]] * 0.05, -0.2, 0.2) * p[2], rz = clamp(-C.pv[p[0]] * 0.035, -0.22, 0.22); q.roll += (rz - q.roll) * (1 - exp(-12 * dt));
            var z = p[1] + p[2] * (th * 0.55 - kick[j] * 0.28); if (wk && j === winner) { y = 1.5 * G.ease(u / 1.1) + sin(u * 2.6) * 0.22 * wk; rx = p[2] * u * 6 * Math.max(0, 1 - u / 1.6) * 0 + sin(u * 1.7) * 0.12; ry = sin(u * 1.3) * 0.5 * wk; } else if (wk) { z -= p[2] * Math.min(u, 0.9) * 4.4; y = -Math.pow(Math.max(0, u - 0.36), 2) * 11; rx = -p[2] * Math.max(0, u - 0.2) * 1.6; rz = Math.max(0, u - 0.2) * 0.6; q.roll = rz; }
            q.g.position.set(st ? wx(C.pad[p[0]]) : 0, y, z); q.g.rotation.set(rx, ry, q.roll); q.g.visible = y > -90; q.g.scale.setScalar(1 + (wk && j === winner ? wk * 0.55 : 0)); q.bm.color.copy(q.base).multiplyScalar(2 + q.hit * 4 + th * 2 - (wk && j === winner ? 1 : 0)); q.fm.uniforms.k.value = clamp(th * 1.1 + q.hit * 0.8 + (wk && j === winner ? 0.12 + 0.12 * sin(u * 9) : 0), 0, 1.5); U.uPd.value[j].set(q.g.position.x, z, Math.max(0, (th + q.hit) * (1 - Math.abs(y))), 0);
          });
          var show = !!st && !fin && ph === 'play'; tmp.set(heat(hk)); hot.lerp(tmp, 1 - exp(-14 * dt)); U.uBc.value.copy(hot); ball.visible = show; ball.position.set(wx(B0.x), 0, wz(B0.y));
          // לפני כל פתיחה הכדור נטען: טבעות מתכווצות אליו
          if (show && wait) { chg += dt; trail.clear(); if (!wasW) { A.puff(0, 0.4, 0, '#ffffff', 2, 0.5, 0.2, 3); W.add(ball.position.x, ball.position.z, '#ffffff', 0.5, 8); } if (chg > 0.2) { chg = 0; A.P1.emit({ x: ball.position.x, y: 0.36, z: ball.position.z, life: 0.34, c: '#9fe8ff', glow: 1.8, kind: 7, s0: 1.5, s1: 0.25 }); } } wasW = show && wait;
          var bs = wait ? 1 + 0.18 * sin(t / 90) : 1, st2 = wait ? 0 : clamp(sp * 0.05, 0, 0.16); A.ball.scale.set(bs * (1 - st2 * 0.3), bs * (1 - st2 * 0.3), bs * (1 + st2)); ball.rotation.y = Math.atan2(B0.vx, B0.vy); A.ball.material.uniforms.k.value = hk; A.halo.scale.setScalar(1.7 + hk * 0.7); A.halo.material.uniforms.k.value = 0.45 + hk * 0.35; U.uBl.value.set(ball.position.x, ball.position.z, show ? 1 : 0, hk);
          if (show && !wait) trail.step(ball.position.x, 0.34, ball.position.z, PG.R * 10 * 0.86, '#' + tmp.getHexString(), '#ffffff', clamp(sp / 2.2, 0.4, 1.1), 330 + k * 260); trail.mesh.visible = show && !wait;
          if (show && !wait && hk > 0.4 && Math.random() < dt * 40 * hk) A.P1.emit({ x: ball.position.x + R(-0.15, 0.15), y: 0.35 + R(-0.1, 0.1), z: ball.position.z + R(-0.15, 0.15), vx: R(-1, 1) - B0.vx, vy: R(-0.5, 1.2), vz: R(-1, 1) - B0.vy, life: R(0.25, 0.5), c: '#' + tmp.getHexString(), glow: 4, kind: 0, s0: 0.1, s1: 0.02, drag: 1 });
          var ga = pk >= 0 && pk < 1 ? Math.pow(1 - pk, 0.7) : 0, col = A.col[fin && winner >= 0 ? winner : who], on = fin ? wk : clamp(ga * 1.5, 0, 1); A.led.value.set(col.r, col.g, col.b, on * (0.75 + 0.25 * Math.sign(sin(t * 0.02)))); CU.uCi.value.set(col.r, col.g, col.b, fin ? wk : ga * 0.3); U.uAll.value = wk * 0.75; A.hemi.color.set('#b9b4ff').lerp(col, on * 0.5);
          spd += ((fin ? 9 : ph === 'play' ? 1.6 : 5) - spd) * (1 - exp(-1.2 * dt)); scroll = (scroll + spd * dt) % SL; CU.uSc2.value = scroll; CU.uSc3.value += spd * dt * 0.9; CU.uDm.value += ((ph === 'play' && !fin ? 0.66 : 1) - CU.uDm.value) * (1 - exp(-1.6 * dt));      // בזמן משחק העננים כהים יותר, שהעין תהיה על הכדור
          A.fans.forEach(function (q, j) { q.rotation.y += dt * (j % 2 ? 21 : -21); });
          if (wk) { beam.position.x = pads[winner].g.position.x; beam.position.z = pads[winner].g.position.z; beam.material.uniforms.k.value = wk * 0.5; conf += dt; if (u < 12) { A.drizzle(dt, 0, 11, (winner ? -1 : 1) * 5, 9, 7, { n: 60, c: [A.cols[winner], '#ffffff', '#ffd23f'], floor: -60 }); if (conf > 0.32) { conf = 0; A.firework(R(-34, 34), R(5, 19), (winner ? -1 : 1) * R(30, 54), [A.cols[winner], '#ffd23f', A.cols[winner], '#ffffff'][Math.floor(R(0, 4))], R(1.1, 2)); } } }
          A.look(dt, t); A.draw(dt); C.hud(g, f, 2); if (pk >= 0 && pk < 1 && !fin) A.shout(g, f, 'נקודה!', A.cols[who], pk, { score: sc, size: 0.17 });
        },
        destroy: function () { C.destroy(); cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); },
      };
    }
    return A.run(start, ready, fail);
  });
})();
