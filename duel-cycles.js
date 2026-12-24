/* ============================================================
   1v1: אופנועי אור. זירה רגועה בלילה: רצפה כהה וחלקה, קיר אנרגיה מאחורי כל אופנוע, ומסביב מדרגות כהות עם פסי אור דקים
   שנדלקים רק בנקודה ובניצחון. בלי קהל, בלי מסכים, בלי כתובות ובלי ציורים על הרצפה.
   החוקים, המקשים והרשת ב-duel-games2.js (cyclesCore) ובשרת. כאן רק ציור. המבט של השחקן כמו קודם.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.arena || !D.games || !D.three || !D.three.cyclesCore) return;
  var G = D.gfx, H = D.h, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, R = G.R, sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot;
  var W = 50, L = 78, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], WH = 1.2, V0 = 10.8, VM = 27.4;
  function wx(x) { return x + 0.5 - W / 2; } function wz(y) { return y + 0.5 - L / 2; }

  G.game('cycles', function (ctx, T, ready, fail) {
    var spec = ctx.role === 'spec', C = null, cs = null, csKey = '', bo = 0, dtL = 0.016, tL = 0, camR = 0, camAt = -9999, crash = null, winner = -1, stage = false, CUT = 0.95;
    var A = G.arena(ctx, T, { fov: 40, near: 0.4, far: 900, ao: 0.55, aoFar: 110, live: true, cut: true, look: { exp: 1, bloom: 0.5, thr: 1.15, sat: 1.12, con: 1.07, vig: 0.42, ao: 0.7 }, parts: [2200, 1300], partsRefl: true,
      fit: function (w, h) {
        var s = C && C.st, k2 = w + 'x' + h, v; if (k2 !== csKey) { csKey = k2; cs = null; }
        if (!s) return A.board(0, spec ? 0 : A.sgn * 25, spec ? 52 : 18, spec ? 60 : 23, 0.88, 0.92);
        var Q = C.heads(), cx, cz, bw, bh, m = Q[A.me], sg = A.sgn;
        if (spec) { var x0 = Math.min(Q[0].x, Q[1].x), x1 = Math.max(Q[0].x, Q[1].x), y0 = Math.min(Q[0].y, Q[1].y), y1 = Math.max(Q[0].y, Q[1].y); bw = Math.min(W + 2, Math.max(30, x1 - x0 + 22)); bh = Math.min(L + 2, Math.max(30, y1 - y0 + 22)); cx = wx((x0 + x1) / 2); cz = wz((y0 + y1) / 2); }
        else { bo += ((C.live() && C.on(A.me) ? 1 : 0) - bo) * Math.min(1, dtL * 4); bw = 18 + bo * 4; bh = 23 + bo * 5; cx = wx(m.x) + DX[m.d] * 5; cz = wz(m.y) + DY[m.d] * 5 - sg * 3; }
        cx = clamp(cx, -W / 2 + bw / 2 - 3, Math.max(-W / 2 + bw / 2 - 3, W / 2 - bw / 2 + 3)); var mz = spec ? 3 : 7.5; cz = clamp(cz, -L / 2 + bh / 2 - mz, Math.max(-L / 2 + bh / 2 - mz, L / 2 - bh / 2 + mz));      // mz: ליד הקיר התחתון האופנוע לא יורד מתחת למד הבוסט
        v = A.board(cx, cz, bw, bh, 0.88, 0.92); var sp = 3.2;
        // רגע אחרי התרסקות המצלמה קופצת אליה, וחוזרת לפני הסיבוב הבא
        if (crash && s.n && A.t - crash.t > 90 && A.t - crash.t < 1550) { var u = (A.t - crash.t) / 1000; v = [crash.x, 0.6, crash.z, v[3] + (crash.x > 0 ? -1 : 1) * sg * (0.35 + u * 0.12), 0.56, A.V.h() > A.V.w() ? 24 : 17, 40]; sp = 5; }
        // סיבוב חדש: המצלמה ישר מעל האופנוע שלי ויורדת אליו. קודם היא טסה לשם לאט, ולא ראו אותו עד רגע לפני ההתחלה
        if (camR !== s.r) { if (camR && cs && !spec) { cs = v.slice(); cs[5] *= 1.5; camAt = A.t; } camR = s.r; } if (A.t - camAt < 900) sp = 5.5;
        if (!cs) cs = v; else cs = A.blend(cs, v, 1 - exp(-sp * dtL)); return cs;
      },
      idle: function (t) { var p = A.V.h() > A.V.w(); if (spec) return [0, 2, 0, t * 0.07, 0.36, p ? 104 : 74, 44]; return [0, p ? 2.6 : 1.7, A.sgn * 33.4, (A.sgn < 0 ? PI : 0) + sin(t * 0.21) * 1.05, 0.16 + 0.05 * sin(t * 0.17 + 1), p ? 15.5 : 10.5, 46]; },
      win: function (k) {
        var p = A.V.h() > A.V.w(); if (k < CUT || !stage) { var c = crash || { x: 0, z: 0 }; return A.blend(overV || A.home(), [c.x, 0.6, c.z, (A.sgn < 0 ? PI : 0) + (c.x > 0 ? -1 : 1) * 0.5, 0.5, p ? 22 : 15, 40], G.ease(k / 0.75)); }
        var u = k - CUT; return [0, p ? 2 : 1.75, 0, 0.62 + u * 0.3, 0.13 + 0.02 * sin(u), (p ? 17.5 : 8.4) - Math.min(1, u) * 0.8, 44];
      } });
    var V = A.V, K = A.K, P = K.P, scene = A.scene, me = A.me, B = A.steps, WV = null, mats = {}, bikes = [], walls = [], cv = A.cv, overV = null, LX = { w: W + 14, h: L + 14 };
    var U = { uC0: { value: A.col[0] }, uC1: { value: A.col[1] }, tTr: { value: null }, uSg: { value: A.sgn }, uFl: { value: new T.Vector4(1, 1, 1, 0) }, uHy: { value: new T.Vector4(0, 0, 0, 0) }, uSt: { value: 0 } };
    scene.background = new T.Color('#05040c'); scene.fog = new T.Fog('#120a26', 90, 330);

    B.push(function () {
      G.air(V, { sun: [0, 0.4, 1], glow: [0.03, 0.02, 0.07], fall: 0 });
      A.night = G.sky(V, { sun: [0.5, 0.5, -0.7], top: '#04030c', mid: '#100825', hor: '#2c1452', gnd: '#0a0618', sunC: '#cdd6ff', glow: 0.15, stars: 1.5, cover: 0.3, cscale: 0.8, cdens: 0.45, cLit: '#3a2468', cDark: '#0c071c', midH: 0.3 }); scene.add(A.night.mesh); A.free(A.night.free);
      A.studio = G.studio(V, { top: '#0c0a1c', mid: '#0d0a1c', bot: '#06040e', panels: [[[0.34, 1, 0], 0.06, 1.3, 0.05, '#f2f0ff', 8, 0], [[-0.34, 1, 0], 0.06, 1.3, 0.05, '#f2f0ff', 8, 0], [[1.4, 1, 0], 0.07, 1.2, 0.06, '#8fa8ff', 3, 0], [[-1.4, 1, 0], 0.07, 1.2, 0.06, '#8fa8ff', 3, 0], [[0, 0.3, 1], 1.2, 0.1, 0.1, A.c.host, 3.4, 0], [[0, 0.3, -1], 1.2, 0.1, 0.1, A.c.guest, 3.4, 0]] }); A.free(A.studio.free);
      scene.environmentIntensity = 0.85; A.hemi = new T.HemisphereLight('#a9a4ff', '#170d30', 0.55); scene.add(A.hemi);
      var s = new T.DirectionalLight('#e8e6ff', 1.5), c = s.shadow.camera; s.position.set(-22, 64, 26 * A.sgn); s.castShadow = true; s.shadow.mapSize.set(V.q.shadow, V.q.shadow); c.left = -30; c.right = 30; c.top = 44; c.bottom = -44; c.near = 10; c.far = 150; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; scene.add(s);
      A.key = new T.PointLight('#fff4e8', 0, 22, 1.4); A.key.position.set(5, 5.5, 5); A.rim = new T.PointLight('#bcd0ff', 0, 22, 1.4); A.rim.position.set(-5.5, 4, -4); scene.add(A.key, A.rim);
      A.mirror = V.q.refl ? G.mirror(V, scene, 0) : null; if (A.mirror) A.free(A.mirror.free); WV = A.waves(8, 1.6);
      mats.prop = G.propMat(V, { key: 'cy', grime: 0.16 }); mats.gloss = G.propMat(V, { key: 'cyg', phys: true, grime: 0.04, mat: { clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 } });
      mats.led = A.ledMat(WV, { key: 'cy', wave: 2.4 });
    });

    /* ═════════ מפת אור: שני הקירות והאופנועים מצוירים מלמעלה לתמונה קטנה, והרצפה והקירות מוארים ממנה ═════════ */
    B.push(function () {
      var k = V.lvl > 1 ? 8 : 5, rt = new T.WebGLRenderTarget(Math.round(LX.w * k), Math.round(LX.h * k), { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
      A.LS = new T.Scene(); A.LC = new T.OrthographicCamera(-LX.w / 2, LX.w / 2, LX.h / 2, -LX.h / 2, 0.1, 60); A.LC.position.set(0, 30, 0); A.LC.up.set(0, 0, -1); A.LC.lookAt(0, 0, 0); A.LC.updateMatrixWorld(); A.LC.__sh = true; U.tTr.value = rt.texture; A.free(function () { rt.dispose(); });
      A.lightMap = function () { var a = V.R.shadowMap.needsUpdate; V.R.shadowMap.needsUpdate = false; V.R.setClearColor(0, 0); V.R.setRenderTarget(rt); V.R.clear(true, false, false); V.R.render(A.LS, A.LC); V.R.setRenderTarget(null); V.R.setClearColor(0, 1); V.R.shadowMap.needsUpdate = a; };
    });
    // אור מהמפה: lod גבוה = רחוק ורך. ארבע דגימות כדי שלא יראו ריבועים
    var TRL = 'uniform sampler2D tTr;vec2 tuv(vec2 p){return vec2(p.x/' + LX.w.toFixed(1) + '+.5,.5-p.y/' + LX.h.toFixed(1) + ');}vec4 trl(vec2 p,float l){vec2 e=vec2(exp2(l)*.38)/vec2(textureSize(tTr,0));vec2 u=tuv(p);return (textureLod(tTr,u+e*vec2(1.,.4),l)+textureLod(tTr,u+e*vec2(-.4,1.),l)+textureLod(tTr,u+e*vec2(-1.,-.4),l)+textureLod(tTr,u+e*vec2(.4,-1.),l))*.25;}';

    /* ═════════ הרצפה ═════════ */
    B.push(function () {
      var m = new T.MeshStandardMaterial({ color: '#17142e', roughness: 0.3, metalness: 0 }); A.dim.push([m, 0.1]);
      G.patch(m, { key: 'cyfl5', u: Object.assign({ tGr: { value: V.grunge } }, U, WV.U, A.mirror ? A.mirror.U : {}), fp: WV.GL + TRL + (A.mirror ? A.mirror.GL : '') + 'uniform sampler2D tGr;uniform vec3 uC0,uC1;uniform vec4 uFl;uniform float uSt;vec3 iE;float iR;vec2 iN;vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}',
        map: 'vec2 P=vWP.xz;float aa=max(fwidth(P.x),fwidth(P.y));vec3 gr=texture2D(tGr,P*.09).rgb;vec3 hc=mix(uC1,uC0,smoothstep(-38.,38.,P.y));' +
          // רצפה חלקה: בלי ריבועים ובלי קווים, שרק קירות האור ייראו כמו קווים. נצנוץ דק בחומר נותן תחושת מהירות
          'vec2 gc=P*1.15,gi=floor(gc);vec3 h=h3(gi);float fk=smoothstep(.05+aa*1.3,.0,length(fract(gc)-.5-(h.xy-.5)*.8))*h.z*h.z*min(1.,.05/aa);' +
          'vec4 t1=trl(P,1.6),t3=trl(P,3.4),t5=trl(P,4.8);vec3 tl=t1.rgb*.35+t3.rgb*1.1+t5.rgb*2.2;vec4 wv=waveAt(P);float eb=min(25.-abs(P.x),39.-abs(P.y)),eg=exp(-eb*.6);' +
          'iE=vec3(.010,.008,.023)+mix(vec3(.55,.52,.95),hc,.4)*fk*.045+hc*(.010+eg*.10)+tl*(.21+fk*.3)+wv.rgb*(.13+fk*.25)+vec3(.82,.88,1.)*t1.a*(.11+fk*.12)+uFl.rgb*uFl.a*(.03+eg*.3);' +
          'diffuseColor.rgb*=.95+gr.r*.1;iR=.13+gr.g*.08;iN=(gr.rb-.5);',
        rough: 'roughnessFactor=clamp(.28+gr.g*.1,.05,1.);', normal: 'normal=normalize(normal+vec3(iN*.008,0.));',
        emis: 'totalEmissiveRadiance+=iE;', out: 'outgoingLight-=reflectedLight.directSpecular*.93*uSt;' + (A.mirror ? 'float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.);float fr=.15+.85*pow(1.-nv,3.2);float kd=min(1.,14./length(vViewPosition));vec3 rf=rfl(iN*.004*kd,1.5+iR*5.)*.6+rfl(iN*.006*kd,3.8)*.55;outgoingLight+=rf*fr*.95;' : '') });      // uSt: ברגע הניצחון המנורות של הבמה לא עושות כתם לבן על הרצפה
      A.add(new T.PlaneGeometry(W, L).rotateX(-PI / 2), m, { cast: false });
      // מסביב: מסלול כהה עם פסים
      var o = new T.MeshStandardMaterial({ color: '#100e20', roughness: 0.62, metalness: 0 }); A.dim.push([o, 0.2]);
      G.patch(o, { key: 'cyap4', u: Object.assign({}, U, WV.U), fp: WV.GL + TRL + 'uniform vec3 uC0,uC1;uniform vec4 uFl;vec3 iE;',
        map: 'vec2 P=vWP.xz;vec2 q=vec2(abs(P.x)-25.7,abs(P.y)-39.7);float d=length(max(q,0.));vec3 hc=mix(uC1,uC0,smoothstep(-38.,38.,P.y));hc=mix(hc,uFl.rgb,uFl.a);hc=mix(vec3(.13,.07,.42),hc,.25+.75*exp(-d*.9));iE=hc*(exp(-d*.55)*.15+.007)*(1.+uFl.a)+waveAt(P).rgb*.25+trl(P,4.6).rgb*.6;', emis: 'totalEmissiveRadiance+=iE;' });
      var a2 = A.add(new T.PlaneGeometry(W + 90, L + 90).rotateX(-PI / 2), o, { cast: false }); a2.position.y = -0.24;
    });
    B.push(function () {                                        // הדופן סביב הזירה
      var pt = A.path(A.rrect(W, L, 0.06, 2), true, false), f = function (e) { return { c: '#262340', r: 0.35, m: 0.5, e: e || 0 }; };
      A.add(A.sweep(pt, [[0, -0.1], [0, 0.84], [0.1, 0.98], [0.6, 0.98], [0.72, 0.86], [0.78, -0.3]].reverse(), [f(), f(), f(), f(), f()], {}), mats.gloss, { refl: true });
      var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, fog: false, uniforms: Object.assign({ uT: G.time }, U, WV.U), vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec3 w;uniform float uT;uniform vec3 uC0,uC1;uniform vec4 uFl;' + WV.GL + TRL + 'void main(){vec3 hc=mix(uC1,uC0,smoothstep(-38.,38.,w.z));hc=mix(hc,uFl.rgb,uFl.a);vec2 P=vec2(clamp(w.x,-24.6,24.6),clamp(w.z,-38.6,38.6));gl_FragColor=vec4(hc*(.05+.5*pow(clamp(w.y/.98,0.,1.),2.4))*(1.+uFl.a*1.2)+trl(P,3.2).rgb*1.3+waveAt(P).rgb*.5,1.);}' });
      [[W / 2, 0, 1], [-W / 2, 0, 1], [0, L / 2, 0], [0, -L / 2, 0]].forEach(function (q) { var g = new T.PlaneGeometry(q[2] ? L : W, 0.98); g.translate(0, 0.49, 0); if (q[2]) g.rotateY(PI / 2); g.translate(q[0] - Math.sign(q[0]) * 0.03, 0, q[1] - Math.sign(q[1]) * 0.03); var a = new T.Mesh(g, m); a.renderOrder = 5; a.layers.enable(1); scene.add(a); });
      var E = [], NS = 52, sl = (L + 0.76) / NS; [1, -1].forEach(function (q) { E.push(P(K.box(W + 0.76, 0.07, 0.16, 0.02), q > 0 ? A.c.host : A.c.guest, 0, 1, q * (L / 2 + 0.3), { e: 2.6 })); });
      for (var i = 0; i < NS; i++) { var z = -(L + 0.76) / 2 + (i + 0.5) * sl, c = '#' + A.col[1].clone().lerp(A.col[0], G.smooth(-38, 38, z)).getHexString(); [W / 2 + 0.3, -W / 2 - 0.3].forEach(function (x) { E.push(P(new T.BoxGeometry(0.16, 0.07, sl), c, x, 1, z, { e: 2.6 })); }); }
      A.add(K.merge(E), mats.led, { cast: false, recv: false });
    });

    /* ═════════ מסביב לזירה ═════════ בלי קהל, בלי מסכים ובלי עמודי תאורה: ארבע מדרגות כהות וגבוהות, ובקצה של כל אחת פס אור דק.
       בזמן המשחק הפסים כמעט כבויים. בהתרסקות עובר בהם גל אור, ובניצחון הם נדלקים בצבע של המנצח */
    B.push(function () {
      var O0 = 8.6, T4 = [[0, 2.3], [3.8, 4.9], [8.6, 8.1], [14.6, 12]], pr = [[0, -0.3]], fc = [], i;
      T4.forEach(function (q, k) { if (k) { pr.push([q[0], T4[k - 1][1]]); fc.push({ c: '#fff', r: 0, m: k - 1, e: q[0] - T4[k - 1][0] }); } pr.push(q); fc.push({ c: '#fff', r: 1, m: k, e: q[1] - (k ? T4[k - 1][1] : -0.3) }); }); pr.push([16.4, 12]); fc.push({ c: '#fff', r: 0, m: 3, e: 1.8 });
      var m = new T.ShaderMaterial({ toneMapped: false, fog: false, side: T.DoubleSide, uniforms: Object.assign({ uT: G.time }, U, WV.U), vertexShader: 'attribute vec3 aM;varying vec2 u;varying vec3 w,k;void main(){u=uv;w=position;k=aM;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        // k = קיר או מדרגה, איזו מדרגה, וכמה היא גבוהה. d = מרחק מפס האור
        fragmentShader: 'varying vec2 u;varying vec3 w,k;uniform float uT;uniform vec3 uC0,uC1;uniform vec4 uFl,uHy;' + WV.GL + 'void main(){vec3 hc=mix(uC1,uC0,smoothstep(-46.,46.,w.z));hc=mix(hc,uFl.rgb,uFl.a);float d=(k.x>.5?u.y:1.-u.y)*k.z,aa=fwidth(d),ln=k.x>.5?smoothstep(.13+aa,.13,d)*min(1.,.16/aa):0.;' +
          'float run=pow(.5+.5*sin(u.x*.045-uT*.3+k.y*1.9),4.),win=.4+.6*pow(.5+.5*sin(u.x*.12-uT*2.4-k.y*1.2),2.),lv=.1+uHy.y*mix(1.,1.5*win,smoothstep(.3,1.,uHy.y));vec4 wv=waveAt(w.xz);' +
          'vec3 o=vec3(.012,.0085,.030)*(k.x>.5?1.-.7*u.y:.6);o+=hc*lv*(ln*(1.05+run*.9)+exp(-d*1.05)*.17*(k.x>.5?1.:.5));o+=wv.rgb*(ln*1.6+exp(-d*1.2)*.16);gl_FragColor=vec4(o,1.);}' });
      A.add(A.sweep(A.path(A.rrect(W + O0 * 2, L + O0 * 2, 9, 18), true, false), pr.slice().reverse(), fc.slice().reverse(), {}), m, { cast: false, recv: false });
    });
    /* ═════════ האופנוע ═════════ גוף אחד ארוך ונמוך, גלגלים עבים בלי מרכז, ורוכב ששוכב קדימה. +x = קדימה */
    var X1 = 1.05, WY = 0.65, WR = 0.65;
    function loft(rows) { return K.grid(rows, { wrap: true }); }
    function ringAt(x, y0, y1, w, n, e) { var r = [], cy = (y0 + y1) / 2, hy = (y1 - y0) / 2; for (var i = 0; i <= n; i++) { var a = i / n * TAU, c = cos(a), s = sin(a); r.push([x, cy + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * hy, Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w]); } return r; }
    function limb(a, b, r0, r1, col, o) { var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(d[0], d[1], d[2]) || 0.01, g = K.lathe([[0, -r0], [r0 * 0.7, -r0 * 0.7], [r0, 0], [r1, l], [r1 * 0.7, l + r1 * 0.7], [0, l + r1]], 10), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(d[0] / l, d[1] / l, d[2] / l)); g.applyQuaternion(q); return P(g, col, a[0], a[1], a[2], o); }
    function rider(col, up) {
      var M = [], E = [], suit = '#25222f', pad = '#5a5674', hip = [-0.62, 1.42, 0], sho = up ? [-0.18, 2.14, 0] : [0.36, 1.6, 0], hd = up ? [-0.08, 2.52, 0] : [0.72, 1.78, 0], cs2 = { r: 0.34, m: 0.1 };
      // גב רחב: אליפסות מהמותניים לכתפיים
      var rows = [], n = 9, i; for (i = 0; i <= n; i++) { var t = i / n, x = mix(hip[0] - 0.16, sho[0] + 0.1, t), y = mix(hip[1], sho[1], t) + sin(t * PI) * (up ? 0 : 0.07), w = [0.03, 0.2, 0.235, 0.22, 0.225, 0.26, 0.305, 0.33, 0.27, 0.05][i], h = w * (i > 5 ? 0.62 : 0.74); rows.push(ringAt(0, -h, h, w, 14, 2.3).map(function (q) { var a = Math.atan2(sho[1] - hip[1], sho[0] - hip[0]); return [x - q[1] * sin(a), y + q[1] * cos(a), q[2]]; })); }
      M.push(P(loft(rows), suit, 0, 0, 0, cs2)); var bk = Math.atan2(sho[1] - hip[1], sho[0] - hip[0]);
      function onBack(t, z, lift) { return [mix(hip[0], sho[0], t) - sin(bk) * lift, mix(hip[1], sho[1], t) + cos(bk) * lift, z]; }
      M.push(P(K.box(0.62, 0.07, 0.3, 0.03, 2), col, onBack(0.55, 0, 0.2)[0], onBack(0.55, 0, 0.2)[1], 0, { r: 0.28, rz: bk, e: 0.25 })); E.push(P(K.tube([onBack(0.02, 0, 0.2), onBack(0.3, 0, 0.235), onBack(0.95, 0, 0.215)], 0.02, 6), col, 0, 0, 0, { e: 2.6 }));
      [-1, 1].forEach(function (s) {
        var sh = [sho[0] - 0.02, sho[1] - 0.02, s * 0.29], el, ha, kn = up ? [0.02, 1.2, s * 0.5] : [-0.1, 1.02, s * 0.5], ft = [-0.78, 0.62, s * 0.52]; if (up && s > 0) { el = [0.02, 2.5, 0.52]; ha = [-0.05, 2.96, 0.42]; } else if (up) { el = [0.12, 1.78, -0.52]; ha = [0.6, 1.36, -0.42]; } else { el = [0.6, 1.3, s * 0.44]; ha = [0.9, 1.2, s * 0.4]; }
        M.push(limb(sh, el, 0.1, 0.075, suit, cs2), limb(el, ha, 0.075, 0.055, suit, cs2), P(K.sph(0.085, 10), col, ha[0], ha[1], ha[2], { r: 0.35 }), P(K.sph(0.13, 12), pad, sh[0], sh[1] + 0.03, sh[2], { r: 0.25, m: 0.2, s: [1.1, 0.8, 1] }), limb([hip[0] + 0.02, hip[1] - 0.06, s * 0.2], kn, 0.135, 0.1, suit, cs2), P(K.sph(0.11, 10), pad, kn[0], kn[1], kn[2], { r: 0.25, m: 0.2 }), limb(kn, ft, 0.1, 0.075, suit, cs2), P(K.box(0.34, 0.12, 0.15, 0.05, 2), '#0d0c14', ft[0] - 0.05, ft[1] - 0.04, ft[2], { r: 0.4 }));
        E.push(P(K.tube([[mix(sh[0], el[0], 0.15), mix(sh[1], el[1], 0.15) + 0.06, sh[2] + s * 0.08], [mix(sh[0], el[0], 0.85), mix(sh[1], el[1], 0.85) + 0.05, el[2] + s * 0.05]], 0.016, 5), col, 0, 0, 0, { e: 2.2 }), P(K.tube([[hip[0] + 0.1, hip[1], s * 0.33], [mix(hip[0], kn[0], 0.6), mix(hip[1], kn[1], 0.6) + 0.06, s * 0.47], [kn[0] - 0.05, kn[1] + 0.06, s * 0.6]], 0.016, 5), col, 0, 0, 0, { e: 2.2 }));
      });
      // קסדה עם רכס ומשקף
      M.push(P(K.sph(0.24, 20), '#0f0e17', hd[0], hd[1], 0, { r: 0.12, m: 0.2, s: [1.28, 0.96, 0.94], rz: up ? 0 : -0.12 }), P(K.box(0.42, 0.05, 0.07, 0.02, 2), col, hd[0] - 0.08, hd[1] + 0.225, 0, { r: 0.25, rz: up ? 0.12 : 0.02 }));
      var vz = new T.SphereGeometry(0.246, 26, 8, PI - 0.95, 1.9, 1.28, 0.46); E.push(P(vz, col, hd[0], hd[1], 0, { e: 3, s: [1.28, 0.96, 0.94], rz: up ? 0 : -0.12 }));
      return { m: K.merge(M), e: K.merge(E) };
    }
    B.push(function () {                                        // חלקי האופנוע שמשותפים לשניהם
      var tr = K.lathe([[0.43, -0.29], [0.56, -0.31], [0.635, -0.22], [0.65, -0.1], [0.625, -0.075], [0.625, -0.035], [0.65, -0.01], [0.65, 0.01], [0.625, 0.035], [0.625, 0.075], [0.65, 0.1], [0.635, 0.22], [0.56, 0.31], [0.43, 0.29], [0.41, 0.24], [0.41, -0.24], [0.43, -0.29]], V.lvl > 1 ? 56 : 30); tr.rotateX(PI / 2);
      A.wheel = function (col) { var M = [P(tr, '#15131d', 0, 0, 0, { r: 0.5, m: 0.1 })], E = [], i; [-1, 1].forEach(function (s) { E.push(P(K.lathe([[0.555, 0], [0.42, 0.012]], 48), '#ffffff', 0, 0, s * 0.312, { rx: PI / 2, e: 0.001 })); E.pop(); var ring = new T.RingGeometry(0.44, 0.545, 56); if (s < 0) ring.rotateY(PI); E.push(P(ring, col, 0, 0, s * 0.316, { e: 2.3 })); for (i = 0; i < 9; i++) { var a = i / 9 * TAU; M.push(P(K.box(0.05, 0.135, 0.03, 0.008), '#0a0910', cos(a) * 0.49, sin(a) * 0.49, s * 0.322, { r: 0.4, rz: a - PI / 2 + 0.5 })); } E.push(P(K.tor(0.408, 0.018, 6, 44), col, 0, 0, s * 0.235, { e: 3.2 })); }); for (i = 0; i < 6; i++) { var b = i / 6 * TAU; E.push(P(K.box(0.16, 0.02, 0.3, 0.008), '#ffffff', cos(b) * 0.4, sin(b) * 0.4, 0, { rz: b + PI / 2, e: 2 })); } return [K.merge(M), K.merge(E)]; };
      // הגוף: חתכים לאורך האופנוע. מעל כל גלגל יש קשת, ובאמצע הוא יורד כמעט עד הרצפה
      A.body = function (col) {
        var M = [], E = [], n = V.lvl > 1 ? 46 : 28, m = V.lvl > 1 ? 24 : 16, rows = [], i, dk = '#0d0c15', arch = WR + 0.075;
        var top = [[-1.86, 0.98], [-1.7, 1.28], [-1.35, 1.36], [-0.95, 1.33], [-0.55, 1.2], [-0.1, 1.12], [0.3, 1.24], [0.62, 1.4], [0.95, 1.43], [1.35, 1.36], [1.7, 1.16], [1.95, 0.86]], wd = [[-1.86, 0.06], [-1.7, 0.2], [-1.35, 0.33], [-0.95, 0.36], [-0.4, 0.3], [0, 0.29], [0.4, 0.34], [0.95, 0.37], [1.35, 0.35], [1.7, 0.24], [1.95, 0.05]];
        function at(l, x) { for (var j = 0; j < l.length - 1; j++) if (x <= l[j + 1][0]) { var t = clamp((x - l[j][0]) / (l[j + 1][0] - l[j][0]), 0, 1); t = t * t * (3 - 2 * t); return mix(l[j][1], l[j + 1][1], t); } return l[l.length - 1][1]; }
        function bot(x) { var b = 0.3; [X1, -X1].forEach(function (c) { var d = Math.abs(x - c); if (d < arch) b = Math.max(b, WY + Math.sqrt(arch * arch - d * d)); }); if (Math.abs(x) > X1 + arch * 0.72) b = Math.max(b, at(top, x) - 0.3); return Math.min(b, at(top, x) - 0.05); }
        for (i = 0; i <= n; i++) { var x = mix(-1.86, 1.95, i / n); rows.push(ringAt(x, bot(x), at(top, x), at(wd, x) + 0.1, m, 3)); } M.push(P(loft(rows), dk, 0, 0, 0, { r: 0.16, m: 0.35 }));
        // פלטות צבע: גב, אף וצדדים
        rows = []; for (i = 0; i <= 20; i++) { x = mix(0.42, 1.86, i / 20); var ty = at(top, x), w = at(wd, x) * (0.5 + 0.12 * sin(i / 20 * PI)); rows.push([[x, ty - 0.045, -w], [x, ty + 0.012, -w * 0.72], [x, ty + 0.03, 0], [x, ty + 0.012, w * 0.72], [x, ty - 0.045, w]]); } M.push(P(K.grid(rows), col, 0, 0, 0, { r: 0.24, m: 0.2, e: 0.3 }), P(K.grid(rows, { flip: true }), col, 0, 0, 0, { r: 0.24, m: 0.2, e: 0.3 }));
        rows = []; for (i = 0; i <= 16; i++) { x = mix(-1.8, -0.9, i / 16); ty = at(top, x); w = at(wd, x) * 0.8; rows.push([[x, ty - 0.05, -w], [x, ty + 0.018, -w * 0.62], [x, ty + 0.03, 0], [x, ty + 0.018, w * 0.62], [x, ty - 0.05, w]]); } M.push(P(K.grid(rows), col, 0, 0, 0, { r: 0.24, m: 0.2, e: 0.3 }), P(K.grid(rows, { flip: true }), col, 0, 0, 0, { r: 0.24, m: 0.2, e: 0.3 }));
        // קווי אור למעלה, כדי שיראו אותו טוב גם מהמצלמה הגבוהה
        [-1, 1].forEach(function (s) { E.push(P(K.tube(K.curve([[0.5, at(top, 0.5) + 0.03, s * 0.24], [1, at(top, 1) + 0.03, s * 0.27], [1.5, at(top, 1.5) + 0.03, s * 0.2], [1.86, at(top, 1.86) + 0.03, s * 0.05]], 20), 0.03, 6), col, 0, 0, 0, { e: 3.4 }), P(K.tube(K.curve([[-0.86, at(top, -0.86) + 0.03, s * 0.3], [-1.3, at(top, -1.3) + 0.03, s * 0.3], [-1.66, at(top, -1.66) + 0.03, s * 0.2]], 16), 0.03, 6), col, 0, 0, 0, { e: 3.4 })); });
        [-1, 1].forEach(function (s) {
          M.push(P(K.extrude([[-0.5, 0.42], [0.34, 0.36], [0.5, 0.62], [0.3, 1.02], [-0.05, 0.98], [-0.42, 0.78]], 0.05, 0.02), '#24222f', 0, 0, s * 0.395 - 0.025, { r: 0.3, m: 0.6 }), P(K.extrude([[-0.28, 0.5], [0.24, 0.46], [0.32, 0.6], [-0.2, 0.68]], 0.03, 0.01), col, 0, 0, s * 0.44 - 0.015, { r: 0.25, m: 0.4 }));
          for (i = 0; i < 4; i++) M.push(P(K.box(0.03, 0.22, 0.05, 0.01), '#0a0910', -0.02 + i * 0.09, 0.82, s * 0.43, { r: 0.4, rz: -0.35 }));
          M.push(P(K.cyl(0.12, 0.15, 0.42, 14, 0.02), '#c4c7d6', -1.72, 0.92, s * 0.27, { rz: PI / 2 - 0.08, r: 0.18, m: 1 }), P(K.cyl(0.095, 0.115, 0.05, 14, 0), '#05040a', -1.94, 0.935, s * 0.27, { rz: PI / 2, r: 0.8 })); E.push(P(K.tor(0.11, 0.014, 6, 24), col, -1.945, 0.935, s * 0.27, { ry: PI / 2, e: 3 }));
          M.push(limb([0.7, 1.34, s * 0.12], [0.92, 1.2, s * 0.42], 0.035, 0.03, '#c4c7d6', { r: 0.2, m: 1 }));
          // זרועות הגלגל: בלי מרכז, תופסות את החישוק מבפנים
          [X1, -X1].forEach(function (c) { M.push(P(K.box(0.5, 0.07, 0.05, 0.02), '#8c90a6', c - Math.sign(c) * 0.44, 0.52, s * 0.35, { r: 0.25, m: 1, rz: Math.sign(c) * 0.25 })); E.push(P(K.tor(arch + 0.012, 0.02, 6, 40, PI * 0.86), col, c, WY, s * 0.375, { rz: PI * 0.07, e: 2.6 })); });
          var cu = K.curve([[-1.72, 1.12], [-1.1, 1.06], [-0.55, 0.74], [0, 0.34], [0.38, 0.5], [0.72, 1.02], [1.2, 1.24], [1.78, 1.02]], 60).map(function (q) { return [q[0], q[1], s * (at(wd, q[0]) + 0.115)]; }); E.push(P(K.tube(cu, 0.026, 6), col, 0, 0, 0, { e: 3 }));
          E.push(P(K.tube([[1.2, 1.2, s * 0.3], [1.62, 1.07, s * 0.24], [1.93, 0.9, s * 0.06]], 0.026, 6), '#ffffff', 0, 0, 0, { e: 6 }), P(K.tube([[-1.5, 1.25, s * 0.3], [-1.78, 1.12, s * 0.16], [-1.87, 1.02, s * 0.03]], 0.024, 6), '#ff3040', 0, 0, 0, { e: 4 }));
        });
        E.push(P(K.box(0.2, 0.03, 0.34, 0.01), '#ffffff', 0.62, 1.43, 0, { e: 1.5, rz: 0.1 }));
        return [K.merge(M), K.merge(E)];
      };
    });
    [0, 1].forEach(function (k) { B.push(function () {
      var col = A.cols[k], g = new T.Group(), tilt = new T.Group(), bd = A.body(col), wh = A.wheel(col), rd = rider(col, false), ru = rider(col, true), o = { refl: true, to: tilt }, q = { refl: true, cast: false, recv: false, to: tilt };
      A.add(bd[0], mats.gloss, o); A.add(bd[1], mats.led, q); var r0 = new T.Group(), r1 = new T.Group(); tilt.add(r0, r1); A.add(rd.m, mats.gloss, { refl: true, to: r0 }); A.add(rd.e, mats.led, { refl: true, cast: false, recv: false, to: r0 }); A.add(ru.m, mats.gloss, { refl: true, to: r1 }); A.add(ru.e, mats.led, { refl: true, cast: false, recv: false, to: r1 }); r1.visible = false; r0.position.y = r1.position.y = -0.06;
      var ws = [X1, -X1].map(function (x) { var w = new T.Group(); A.add(wh[0], mats.prop, { refl: true, to: w }); A.add(wh[1], mats.led, { refl: true, cast: false, recv: false, to: w }); w.position.set(x, WY, 0); tilt.add(w); return w; });
      // להבות הבוסט
      var fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, fog: false, uniforms: { c: { value: A.col[k] }, k: { value: 0 }, uT: G.time }, vertexShader: 'varying float l;varying vec3 n,w,p;uniform float k,uT;void main(){p=position;l=uv.y;vec3 q=position;q.x*=.35+k*.65+.12*sin(uT*47.+position.z*9.)*k;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(q,1.);w=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float l;varying vec3 n,w,p;uniform vec3 c;uniform float k,uT;void main(){float f=abs(dot(normalize(n),normalize(w)));float d=l;float s=.75+.25*sin(d*26.-uT*60.+p.y*20.);vec3 o=mix(vec3(1.,.97,1.),c,smoothstep(0.,.42,d))*pow(max(1.-d,0.),1.3)*(.35+f*1.6)*s*k*3.4;gl_FragColor=vec4(o,1.);}' });
      var fg = new T.CylinderGeometry(0.012, 0.13, 3.4, 16, 8, true); fg.translate(0, 1.7, 0); fg.rotateZ(PI / 2); [-1, 1].forEach(function (s) { var f = new T.Mesh(fg, fm); f.position.set(-1.95, 0.935, s * 0.27); f.renderOrder = 45; f.layers.enable(1); tilt.add(f); });
      var pl = new T.PointLight(A.col[k], 14, 11, 1.5); pl.position.set(0, 1.9, 0); scene.add(pl);   /* לא בתוך האופנוע: כשהאופנוע נעלם האור נעלם איתו, וזה מכריח את הכרטיס להכין מחדש את כל החומרים */ g.add(tilt); g.rotation.order = 'YXZ'; g.scale.setScalar(1.04 * (spec ? 1.45 : 1)); scene.add(g); g.position.set(0, 0, k ? -34.5 : 34.5); g.rotation.y = k ? -PI / 2 : PI / 2;
      bikes[k] = { g: g, tilt: tilt, wheels: ws, r0: r0, r1: r1, fm: fm, pl: pl, yaw: k ? -PI / 2 : PI / 2, lean: 0, r: 0, n: 2, dead: false, sq: 0, born: -1e9, fly: null, was: false };
      // כתמי אור במפת האור: סביב האופנוע, ופנס קדימה
      var gm = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { c: { value: A.col[k] }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k;void main(){float r=length(u*vec2(1.,1.6));vec2 q=vec2((u.x+.12)*1.15,u.y);float t=clamp(q.x,0.,1.),b=smoothstep(.16+t*.5,.04+t*.14,abs(q.y))*pow(1.-t,1.4)*smoothstep(0.,.07,q.x);gl_FragColor=vec4(c*pow(max(0.,1.-r*3.),1.5)*1.3*k,b*1.5*k);}' });
      gm.blending = T.CustomBlending; gm.blendSrc = T.OneFactor; gm.blendDst = T.OneFactor; gm.blendEquation = T.AddEquation; gm.blendSrcAlpha = T.OneFactor; gm.blendDstAlpha = T.OneFactor;
      var gl = new T.Mesh(new T.PlaneGeometry(18, 11).rotateX(-PI / 2), gm); gl.frustumCulled = false; A.LS.add(gl); bikes[k].gl = gl;
    }); });

    /* ═════════ קיר האנרגיה ═════════ כל חתיכה בין שתי נקודות היא מופע אחד. הפינות מעוגלות מעט */
    function mkWall(k) {
      var cap = 600, base = new T.InstancedBufferGeometry(), a, b, n, p = [], ix = [], w = {};
      [[-1, 0, -1, 1, 0], [-1, 1, 1, 1, 1], [1, 1, 1, 0, 0]].forEach(function (f, i) { [0, 1].forEach(function (t) { p.push(t, f[0], f[1], t, f[2], f[3]); }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); });
      base.setAttribute('position', new T.Float32BufferAttribute(p, 3)); base.setAttribute('fc', new T.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0], 1)); base.setIndex(ix);
      function alloc() { a = new Float32Array(cap * 3); b = new Float32Array(cap * 3); n = new Float32Array(cap * 4); [['iA', a, 3], ['iB', b, 3], ['iN', n, 4]].forEach(function (q) { var at = new T.InstancedBufferAttribute(q[1], q[2]); at.setUsage(T.DynamicDrawUsage); base.setAttribute(q[0], at); w[q[0]] = at; }); }
      alloc(); base.instanceCount = 0;
      var u = { uC: { value: A.col[k] }, uH: { value: 0 }, uD: { value: -1 }, uB: { value: 0 }, uW: { value: 0 }, uT: G.time, uTh: { value: 0.1 } }, VS = 'attribute vec3 iA,iB;attribute vec4 iN;attribute float fc;varying float s,v,fF;varying vec3 wp;uniform float uH,uTh,uD;void main(){vec2 c=mix(iA.xy,iB.xy,position.x),nn=normalize(mix(iN.xy,iN.zw,position.x));s=mix(iA.z,iB.z,position.x);v=position.z;fF=fc;float g=smoothstep(.75,2.3,uH-s);float h=' + WH.toFixed(2) + '*v*max(g,.02);wp=vec3(c.x+nn.x*position.y*uTh,h+.01,c.y+nn.y*position.y*uTh);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}';
      var DS = 'float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}';
      var m = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, toneMapped: false, fog: false, uniforms: u, vertexShader: VS, fragmentShader: 'varying float s,v,fF;varying vec3 wp;uniform vec3 uC;uniform float uT,uH,uD,uB,uW;' + DS + 'void main(){float v=clamp(v,0.,1.),d=uH-s,fr=exp(-max(d-1.,0.)*.3),pl=pow(1.-fract(s*.11+uT*1.1),7.)*(1.-smoothstep(30.,90.,d)*.6);vec3 o;float a=.9;float fa=smoothstep(.02,.09,fwidth(s));vec3 wh=mix(uC,vec3(1.),.42*(1.-fa));pl*=1.-fa*.8;fr*=1.-fa*.5;' +
          'if(fF>.5)o=wh*(1.3+pl*1.5+fr*(.9+uB*1.4)+uW);else{float q=s*1.1+v*.62,b=abs(fract(q)-.5),aa=fwidth(q);float ln=smoothstep(.07+aa,.05,b),c2=smoothstep(.12,.0,abs(v-.5)-.17)*0.;float up=smoothstep(.72,1.,v),dn=exp(-v*6.);o=uC*(.5+.28*v+ln*.32+dn*1.1+up*1.1+pl*(.5+v)+fr*(.5+uB*.9)+uW*.6)+wh*up*up*.7;a=.84+.16*max(up,dn);}' +
          'if(uD>=0.){float t=uD-max(d,0.)/62.,k=smoothstep(0.,.62,t),nz=vn2(vec2(s*2.2,v*2.6))*.7+vn2(vec2(s*6.,v*7.))*.3;if(t>0.){if(nz<k*1.05)discard;o+=wh*5.*smoothstep(.14,0.,nz-k*1.05)+wh*2.5*exp(-t*14.);}}gl_FragColor=vec4(o,a);}' });
      var me2 = new T.Mesh(base, m); me2.frustumCulled = false; me2.renderOrder = 6; me2.layers.enable(1); scene.add(me2);
      // אותו קיר, מלמעלה, למפת האור
      var lm = new T.ShaderMaterial({ depthTest: false, depthWrite: false, side: T.DoubleSide, transparent: true, uniforms: Object.assign({}, u, { uTh: { value: 0.32 } }), vertexShader: VS, fragmentShader: 'varying float s,fF;uniform vec3 uC;uniform float uH,uD,uW,uB;void main(){if(fF<.5)discard;float d=uH-s,k=1.;if(uD>=0.)k=1.-smoothstep(0.,.62,uD-max(d,0.)/62.);gl_FragColor=vec4(uC*(1.+uW+exp(-d*.2)*(.6+uB))*k,0.);}' }); lm.blending = T.CustomBlending; lm.blendSrc = T.OneFactor; lm.blendDst = T.OneFactor; lm.blendEquation = T.MaxEquation;
      var m3 = new T.Mesh(base, lm); m3.frustumCulled = false; A.LS.add(m3);
      var pn = -1, x0 = 1e9, fixed = 0, fs = 0, RD = 0.55; w.u = u; w.mesh = me2; w.pts = null; w.len = 0;
      function put(i, ax, az, as, bx, bz, bs, n0x, n0z, n1x, n1z) { if (i >= cap) { var oa = a, ob = b, on = n; cap *= 2; alloc(); a.set(oa); b.set(ob); n.set(on); base.dispose(); } a.set([ax, az, as], i * 3); b.set([bx, bz, bs], i * 3); n.set([n0x, n0z, n1x, n1z], i * 4); }
      /* מציירים את כל הדרך: קטעים ישרים, וקשת קטנה בכל פינה. מחשבים מחדש רק כשפנו, ובשאר הזמן רק את הקטע האחרון */
      w.set = function (pts, hx, hz, ver) {      // ver = המסלול עצמו השתנה, לא רק התארך
        var c = pts.length / 2, i, j, i0 = 0;
        if (c !== pn || pts[0] !== x0 || ver !== w.ver) {
          pn = c; w.ver = ver; x0 = pts[0]; w.q = []; for (i = 0; i < c - 1; i++) w.q.push([wx(pts[i * 2]), wz(pts[i * 2 + 1])]); if (!w.q.length) w.q.push([wx(pts[0]), wz(pts[1])]);
          var o = w.q; w.i = 0; fs = 0; var P0 = o[0];
          for (i = 1; i < o.length; i++) { var A0 = o[i - 1], B0 = o[i], C0 = o[i + 1]; if (!C0) break; seg2(A0, B0, C0); }
          i0 = 0; fixed = w.i; w.s0 = fs; w.from = o.length > 1 ? o[o.length - 2] : null; w.last = o[o.length - 1]; w.e0 = w.cut; dirty(0, fixed);
        }
        function seg2(A0, B0, C0) {                               // קטע ישר מ-A0 עד הפינה B0 (כולל הקשת שלה)
          var l1 = Math.abs(B0[0] - A0[0]) + Math.abs(B0[1] - A0[1]), l2 = Math.abs(C0[0] - B0[0]) + Math.abs(C0[1] - B0[1]), r = Math.min(RD, l1 / 2, l2 / 2), dx = Math.sign(B0[0] - A0[0]), dz = Math.sign(B0[1] - A0[1]), ex = Math.sign(C0[0] - B0[0]), ez = Math.sign(C0[1] - B0[1]), st = w.cut || A0; if (A0 === P0) st = A0;
          var ax = st[0], az = st[1], bx = B0[0] - dx * r, bz = B0[1] - dz * r, l = hypot(bx - ax, bz - az); if (l > 0.001) { put(w.i++, ax, az, fs, bx, bz, fs + l, -dz, dx, -dz, dx); fs += l; } arc(bx, bz, dx, dz, ex, ez, r);
        }
        function arc(bx, bz, dx, dz, ex, ez, r) { var N = 4, px = bx, pz = bz, pnx = -dz, pnz = dx; for (j = 1; j <= N; j++) { var t = j / N * PI / 2, s = sin(t), q = 1 - cos(t), x = bx + dx * s * r + ex * q * r, z = bz + dz * s * r + ez * q * r, tx = dx * cos(t) + ex * sin(t), tz = dz * cos(t) + ez * sin(t), l = hypot(x - px, z - pz); put(w.i++, px, pz, fs, x, z, fs + l, pnx, pnz, -tz, tx); fs += l; px = x; pz = z; pnx = -tz; pnz = tx; } w.cut = [px, pz]; }
        // הקטע שעוד זז: הפינה האחרונה והקו עד האופנוע
        w.i = fixed; fs = w.s0; w.cut = w.e0; var o2 = w.q, B1 = o2[o2.length - 1], hd = [hx, hz];
        if (o2.length > 1) { var A1 = o2[o2.length - 2], l2 = Math.abs(hd[0] - B1[0]) + Math.abs(hd[1] - B1[1]); if (l2 > 0.02) { P0 = o2[0]; seg2(A1, B1, hd); } else { var st = o2.length > 2 ? w.cut : A1, l = hypot(B1[0] - st[0], B1[1] - st[1]), sx = Math.sign(B1[0] - st[0]), sz = Math.sign(B1[1] - st[1]); if (l > 0.001) { put(w.i++, st[0], st[1], fs, B1[0], B1[1], fs + l, -sz, sx, -sz, sx); fs += l; } w.cut = B1; } } else w.cut = B1;
        var e = w.cut, le = hypot(hx - e[0], hz - e[1]), ux = Math.sign(Math.round((hx - e[0]) * 1e3)), uz = Math.sign(Math.round((hz - e[1]) * 1e3)); if (le > 0.001) { put(w.i++, e[0], e[1], fs, hx, hz, fs + le, -uz, ux, -uz, ux); fs += le; }
        w.len = fs; u.uH.value = fs; base.instanceCount = w.i; dirty(fixed, w.i - fixed);
      };
      function dirty(i, c) { if (c <= 0) return; [['iA', 3], ['iB', 3], ['iN', 4]].forEach(function (q) { var at = w[q[0]]; at.addUpdateRange(i * q[1], c * q[1]); at.needsUpdate = true; }); }
      // נקודה על הקיר לפי מרחק מהראש
      w.at = function (d) { var s = fs - d, i; if (s < 0) return null; for (i = w.i - 1; i >= 0; i--) if (a[i * 3 + 2] <= s) { var t = clamp((s - a[i * 3 + 2]) / Math.max(1e-4, b[i * 3 + 2] - a[i * 3 + 2]), 0, 1); return [mix(a[i * 3], b[i * 3], t), mix(a[i * 3 + 1], b[i * 3 + 1], t)]; } return null; };
      w.reset = function () { pn = -1; x0 = 1e9; w.cut = null; u.uD.value = -1; u.uW.value = 0; }; return w;
    }
    B.push(function () { walls = [mkWall(0), mkWall(1)]; });

    /* ═════════ במה לניצחון ═════════ */
    B.push(function () {
      var g = new T.Group(), M = [], E = [], i; M.push(P(K.lathe([[0, 0], [3.9, 0], [3.9, 0.12], [3.6, 0.2], [3.55, 0.42], [3.4, 0.5], [0, 0.5]], 64), '#1a1730', 0, 0, 0, { r: 0.72, m: 0.2 })); [[3.93, 0.06, 0.04], [3.57, 0.3, 0.045], [3.05, 0.505, 0.03]].forEach(function (q) { E.push(P(K.tor(q[0], q[2], 6, 80), '#ffffff', 0, q[1], 0, { rx: PI / 2, e: 2.2 })); });
      A.add(K.merge(M), mats.gloss, { to: g, refl: true }); A.add(K.merge(E), mats.led, { to: g, cast: false, recv: false, refl: true }); g.visible = false; scene.add(g); A.stage = g;
    });

    /* ═════════ המשחק ═════════ */
    function start() {
      A.say([['נקודה!', A.cols[0]], ['נקודה!', A.cols[1]], ['תיקו!', '#ffffff']], 0.17);
      C = D.three.cyclesCore(ctx); var ptAt = -1e9, who = -1, ptCol = '#fff', sc = [0, 0], fin = 0, hy = 0, lit = 0, litC = new T.Color(), conf = 0, lastR = 0, spd = [0, 0], thr = 0, tag = 0;
      function boom(k) {
        var b = bikes[k], x = b.g.position.x, z = b.g.position.z, c = A.cols[k], d = C.st.d[k], fx = DX[d], fz = DY[d], i, mine = !spec && k === me, q = V.q.parts; b.dead = true; if (!crash || spec || crash.k !== me || A.t - crash.t > 80) crash = { t: A.t, x: x, z: z, k: k };      /* שניהם באותו רגע: המצלמה על שלי */ walls[k].u.uD.value = 0;
        A.flash('#ffffff', mine ? 0.018 : 0.01); A.jolt(mine ? 0.045 : 0.025); A.bump(mine ? 0.5 : 0.3); A.kick(fx * 3, -2.5, fz * 3); WV.add(x, z, c, 2, 30); WV.add(x, z, '#ffffff', 0.9, 20);
        A.puff(x, 0.9, z, '#ffffff', 5.5, 1.5, 0.13, 6); A.puff(x, 0.9, z, c, 9, 4, 0.34, 2.6); for (i = 0; i < 3; i++) A.P1.emit({ x: x, y: 0.08 + i * 0.1, z: z, life: 0.55 + i * 0.12, wait: i * 0.05, c: i === 1 ? '#ffffff' : c, glow: i === 1 ? 1 : 1.8, kind: 7, s0: 0.6, s1: 7.5 - i * 1.8 });
        A.sparks(x, 0.8, z, { n: 90, v: 17, up: 0.9, c: [c, '#ffffff', '#ffd9a0'], s: 0.06, life: 0.9, g: 16, glow: 6 });
        for (i = 0; i < 70 * q; i++) { var a = R(0, TAU), v = R(1, 9); A.P2.emit({ x: x + R(-1, 1) * Math.abs(fx) + R(-0.3, 0.3), y: R(0.3, 1.4), z: z + R(-1, 1) * Math.abs(fz) + R(-0.3, 0.3), vx: cos(a) * v - fx * 3, vy: R(3, 12), vz: sin(a) * v - fz * 3, life: R(1, 2.3), c: i % 3 ? (i % 3 === 1 ? '#1b1928' : c) : '#8c90a6', glow: i % 3 === 2 ? 1.8 : 1, kind: 3, s0: R(0.07, 0.24), s1: 0.05, g: 19, drag: 0.5, spin: R(-12, 12), floor: 0.06 }); }
        for (i = 0; i < 26 * q; i++) A.P1.emit({ x: x + R(-1, 1), y: R(0.4, 1.5), z: z + R(-1, 1), vx: R(-1, 1), vy: R(2, 7), vz: R(-1, 1), life: R(0.8, 1.7), c: c, glow: 3, kind: 0, s0: R(0.1, 0.26), s1: 0.02, drag: 1.4, wait: R(0, 0.3) });
        // הגלגלים מתגלגלים הלאה
        b.fly = b.wheels.map(function (w, j) { var p = new T.Vector3(); w.getWorldPosition(p); return { x: p.x, y: 0.7, z: p.z, vx: -fx * R(1, 4) + fz * (j ? 5 : -5) + R(-2, 2), vy: R(5, 9), vz: -fz * R(1, 4) + fx * (j ? 5 : -5) + R(-2, 2), a: R(0, 6), r: R(-9, 9) }; });
      }
      function spawn(k, t) { var b = bikes[k], x = b.g.position.x, z = b.g.position.z; b.born = t; b.fly = null; b.dead = false; walls[k].reset(); WV.add(x, z, A.cols[k], 0.9, 9); for (var i = 0; i < 26 * V.q.parts; i++) A.P1.emit({ x: x + R(-0.8, 0.8), y: R(0, 0.5), z: z + R(-1.8, 1.8), vx: 0, vy: R(3, 11), vz: 0, life: R(0.4, 0.9), c: i % 3 ? A.cols[k] : '#ffffff', glow: 4, kind: 2, s0: 0.045, s1: 0.01, rot: 0.12, drag: 1.2 }); A.P1.emit({ x: x, y: 0.05, z: z, life: 0.6, c: A.cols[k], glow: 1.6, kind: 7, s0: 0.5, s1: 4 }); }
      function podium(t) {
        stage = true; A.flash('#ffffff', 0.7); A.stage.visible = true; walls.forEach(function (w) { w.mesh.visible = false; w.u.uD.value = 99; }); var both = winner < 0;
        bikes.forEach(function (b, k) { var on = both || k === winner; b.g.visible = on; b.fly = null; b.dead = !on; if (!on) { b.gl.visible = false; return; } b.wheels.forEach(function (w, j) { w.position.set(j ? -X1 : X1, WY, 0); w.rotation.set(0, 0, 0); if (w.parent !== b.tilt) b.tilt.add(w); w.scale.setScalar(1); }); b.g.scale.setScalar(both ? 0.92 : 1.12); b.g.position.set(0, 0.5, both ? (k ? -1.3 : 1.3) : 0); b.r0.visible = false; b.r1.visible = true; b.g.rotation.set(0, 0.1, 0); });
        var c = both ? '#ffffff' : A.cols[winner]; [-1, 1].forEach(function (s) { A.confetti(-3 + s * 6, 0.6, -5 - s * 3, -s * 0.25, 1.2, -0.1, 130, { v: 17, c: [c, '#ffffff', '#ffd23f'] }); }); A.key.intensity = 46; A.rim.intensity = 80;
      }
      function hud(g, f, t) {
        var s = C.st, d = f.dpr, c = A.cols, ms = Math.min(f.w * 0.26, f.h * 0.2 * W / L) / W, mx = 14 * d, my = 14 * d, fl = C.flip, Q = C.heads(), pw = W * ms + 12 * d, phh = L * ms + 12 * d;
        if (!spec) {                                       // מפה קטנה לשחקן. הצופים רואים את כל הזירה
        G.ui.plate(g, mx - 6 * d, my - 6 * d, pw, phh, 10 * d, d);
        var MX = function (x) { return mx + ((fl ? W - 1 - x : x) + 0.5) * ms; }, MY = function (y) { return my + ((fl ? L - 1 - y : y) + 0.5) * ms; };
        Q.forEach(function (q, k) { var a = q.pts, i; g.globalAlpha = q.dead ? 0.35 : 1; g.strokeStyle = c[k]; g.lineWidth = Math.max(1.6 * d, ms * 0.9); g.lineJoin = 'round'; g.beginPath(); g.moveTo(MX(a[0]), MY(a[1])); for (i = 2; i < a.length - 2; i += 2) g.lineTo(MX(a[i]), MY(a[i + 1])); g.lineTo(MX(q.x), MY(q.y)); g.stroke(); g.globalAlpha = 1; g.fillStyle = q.dead ? c[k] : '#fff'; g.beginPath(); g.arc(MX(q.x), MY(q.y), Math.max(2.8 * d, ms * 1.5), 0, TAU); g.fill(); });
          var v = C.barOf(me), on = C.on(me), col = c[me], i;
          if (C.touch()) {
            var b = C.btn(f); g.save(); g.translate(b.x, b.y); g.beginPath(); for (i = 0; i < 6; i++) g.lineTo(cos(i / 6 * TAU + PI / 6) * b.r * 1.02, sin(i / 6 * TAU + PI / 6) * b.r * 1.02); g.closePath(); g.fillStyle = on ? col : 'rgba(9,8,18,.72)'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 6 * d; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke(); var per = 6 * b.r * 1.02; g.setLineDash([per * v, per]); g.strokeStyle = on ? '#fff' : col; g.stroke(); g.setLineDash([]); G.ui.gm(g, 'בוסט', 0, d, 20 * d, v > 0.12 || on ? '#fff' : 'rgba(255,255,255,.4)'); g.restore();
          } else {
            var N = 14, bw = Math.min(300 * d, f.w * 0.46), bh = 15 * d, x = f.w / 2 - bw / 2, y = f.h - 34 * d, sw = bw / N, sk = 6 * d; g.save(); G.ui.cut(g, x - 12 * d, y - 8 * d, bw + 24 * d, bh + 16 * d, 9 * d); g.fillStyle = 'rgba(9,8,18,.66)'; g.fill();
            for (i = 0; i < N; i++) { var q = clamp(v * N - i, 0, 1); g.beginPath(); g.moveTo(x + i * sw + sk, y); g.lineTo(x + (i + 1) * sw - 2.5 * d + sk, y); g.lineTo(x + (i + 1) * sw - 2.5 * d, y + bh); g.lineTo(x + i * sw, y + bh); g.closePath(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); if (q > 0) { g.globalAlpha = q * (v < 0.12 && !on ? 0.4 : 1); g.fillStyle = on ? (i / N > v - 0.12 ? '#fff' : G.ui.gold) : col; g.fill(); g.globalAlpha = 1; } } g.restore();
            G.ui.gm(g, 'בוסט', x - 22 * d, y + bh / 2 + d, 19 * d, on ? G.ui.gold : '#fff', 'right'); G.ui.sm(g, 'רווח', x + bw + 24 * d, y + bh / 2 + d, 13 * d, 'rgba(255,255,255,.7)', 'left'); if (ctx.now() >= s.w) G.ui.gm(g, String(Math.round(spd[me] * 11)), f.w / 2, y - 27 * d, 24 * d, on ? G.ui.gold : '#fff');
          }
          if (ctx.now() < s.w && ctx.phase() === 'play') { var bp = bikes[me].g.position, p = A.px(bp.x, 3, bp.z, f); G.ui.tag(g, 'אתה', p[0], p[1], 19 * d, col, d); if (s.r === 1) { var tx = C.hint(), px = Math.min(17 * d, f.w / 26); g.font = '700 ' + px + 'px Heebo, Arial'; var w2 = g.measureText(tx).width + 34 * d; G.ui.cut(g, f.w / 2 - w2 / 2, f.h * 0.34 - px * 1.2, w2, px * 2.4, px * 0.6); g.fillStyle = 'rgba(9,8,18,.72)'; g.fill(); G.ui.sm(g, tx, f.w / 2, f.h * 0.34, px, '#fff'); } }
        }
      }
      return {
        C: C, status: C.status, destroy: C.destroy,
        state: function (s, n) {
          var o = C.st; C.state(s, n); if (s.sc[0] !== sc[0] || s.sc[1] !== sc[1] || (s.x[0] && s.x[1] && !(o && o.x[0] && o.x[1]))) { who = s.sc[0] > sc[0] ? 0 : s.sc[1] > sc[1] ? 1 : -1; ptAt = performance.now() + 260; ptCol = who < 0 ? '#ffffff' : A.cols[who]; sc = s.sc.slice(); hy = 1; lit = 1; litC.set(ptCol); }
        },
        frame: function (dt, t) {
          dtL = tL ? clamp((t - tL) / 1000, 0, 1) : dt; tL = t;      // הזמן האמיתי: אחרי תקיעה המצלמה משלימה מיד, והאופנוע לא בורח מהמסך
          var f = H.fitCanvas(cv), g = cv.getContext('2d'), s = C.st, ph = ctx.phase(), i; g.clearRect(0, 0, f.w, f.h); if (s) C.sound();
          if (ph === 'over' && !fin) { fin = t; overV = (cs || A.home()).slice(); var r = ctx.result(); winner = !r ? -1 : r.winner === 'host' ? 0 : r.winner === 'guest' ? 1 : -1; hy = 1; lit = 1; if (winner >= 0) litC.copy(A.col[winner]); } if (fin && !stage && t - fin > CUT * 1000) podium(t);
          var pk = (t - ptAt) / 1350, u = stage ? (t - fin) / 1000 - CUT : 0;
          if (s && !stage) {
            var Q = C.heads(); if (s.r !== lastR) { lastR = s.r; crash = null; Q.forEach(function (q, k) { bikes[k].g.position.set(wx(q.x), 0, wz(q.y)); bikes[k].yaw = Math.atan2(-DY[q.d], DX[q.d]); bikes[k].n = q.pts.length; spawn(k, t); }); }
            Q.forEach(function (q, k) {
              var b = bikes[k], w = walls[k], x = wx(q.x), z = wz(q.y), yaw = Math.atan2(-DY[q.d], DX[q.d]), df = Math.atan2(sin(yaw - b.yaw), cos(yaw - b.yaw)), on = q.on, v = q.moving ? q.v : 0, dead = !!q.dead; spd[k] += (v - spd[k]) * (1 - exp(-7 * dt)); w.set(q.pts, x, z, q.rev); x += q.ox; z += q.oy; b.g.position.set(x, 0, z);
              if (dead && !b.dead) boom(k); b.yaw += df * (1 - exp(-16 * dt)); b.lean += (clamp(-df * 0.5, -0.45, 0.45) - b.lean) * (1 - exp(-22 * dt)); var bn = clamp((t - b.born) / 420, 0, 1), pop = bn < 1 ? 1 + 0.25 * sin(bn * PI) - Math.pow(1 - bn, 3) : 1; b.g.rotation.y = b.yaw; b.sq += ((on ? 1 : 0) - b.sq) * (1 - exp(-9 * dt)); b.tilt.rotation.x = b.lean; b.tilt.rotation.z = b.sq * 0.075 + sin(t / 33 + k) * 0.004 * (q.moving ? 1 : 0.4); b.tilt.position.y = b.sq * 0.07; b.g.scale.setScalar(1.04 * (spec ? 1.45 : 1) * Math.max(0.01, pop));
              b.wheels.forEach(function (o2) { if (!b.fly) o2.rotation.z -= v * dt / 0.67; }); b.fm.uniforms.k.value = b.sq * (0.86 + 0.14 * Math.random()) + (q.moving ? 0.1 : 0.05); b.pl.intensity = dead ? 0 : 14 + b.sq * 16;
              // פנייה: ניצוצות מהפינה
              if (q.pts.length > b.n && !dead) { b.n = q.pts.length; var L3 = q.pts.length, cx = wx(q.pts[L3 - 4]), cz = wz(q.pts[L3 - 3]); A.sparks(cx, 0.15, cz, { n: 11, v: 6 + v * 0.12, up: 0.5, c: [A.cols[k], '#ffffff'], s: 0.035, life: 0.4, g: 10, glow: 5 }); A.P1.emit({ x: cx, y: 0.05, z: cz, life: 0.3, c: A.cols[k], glow: 1.4, kind: 7, s0: 0.3, s1: 1.7 }); }
              b.n = q.pts.length; if (on && !b.was) { WV.add(x, z, A.cols[k], 0.8, 15); A.P1.emit({ x: x - DX[q.d] * 2, y: 0.06, z: z - DY[q.d] * 2, life: 0.35, c: A.cols[k], glow: 2, kind: 7, s0: 0.3, s1: 2.6 }); if (!spec && k === me) { A.bump(0.06); A.kick(-DX[q.d] * 1.6, 0.4, -DY[q.d] * 1.6); } } b.was = on;
              if (q.moving) {
                var n = Math.floor(dt * (22 + b.sq * 90) * V.q.parts + Math.random()); while (n-- > 0) A.P1.emit({ x: x - DX[q.d] * 1.7 + R(-0.12, 0.12), y: 0.12, z: z - DY[q.d] * 1.7 + R(-0.12, 0.12), vx: -DX[q.d] * R(1, 6) + R(-1.6, 1.6), vy: R(0.6, 3), vz: -DY[q.d] * R(1, 6) + R(-1.6, 1.6), life: R(0.2, 0.5), c: Math.random() < 0.6 ? A.cols[k] : '#ffffff', glow: 4, kind: 2, s0: 0.03, s1: 0.008, rot: 0.1, g: 9, floor: 0.02 });
                // נצמדים לקיר: ניצוצות מהצד
                var sx = DY[q.d], sz = DX[q.d], best = 9, bs = 0; [0, 1].forEach(function (j) { var a = Q[j].pts, m = a.length / 2, e; for (e = 0; e < m - (j === k ? 2 : 1); e++) { var x1 = a[e * 2], y1 = a[e * 2 + 1], x2 = a[e * 2 + 2], y2 = a[e * 2 + 3]; if (e === m - 2 && j !== k) { x2 = Q[j].x; y2 = Q[j].y; } if (DX[q.d] ? (y1 === y2 && q.x >= Math.min(x1, x2) && q.x <= Math.max(x1, x2)) : (x1 === x2 && q.y >= Math.min(y1, y2) && q.y <= Math.max(y1, y2))) { var dd = DX[q.d] ? y1 - q.y : x1 - q.x; if (Math.abs(dd) > 0.4 && Math.abs(dd) < Math.abs(best)) { best = dd; bs = 1; } } } }); [DX[q.d] ? -1 - q.y : -1 - q.x, DX[q.d] ? L - q.y : W - q.x].forEach(function (dd) { if (Math.abs(dd) < Math.abs(best)) { best = dd; bs = 1; } });
                if (bs && Math.abs(best) < 1.35 && Math.random() < dt * 70) { var ox = DX[q.d] ? 0 : Math.sign(best) * 0.62, oz = DX[q.d] ? Math.sign(best) * 0.62 : 0; A.sparks(x + ox - DX[q.d] * R(-1, 1), R(0.3, 0.9), z + oz - DY[q.d] * R(-1, 1), { n: 2, v: 7, up: 0.6, c: ['#ffffff', '#ffd9a0'], s: 0.03, life: 0.35, g: 12, glow: 6, dir: [-DX[q.d] - Math.sign(ox) * 0.6, -DY[q.d] - Math.sign(oz) * 0.6], wide: 0.5 }); }
              }
              b.g.visible = !dead || !!b.fly; b.r0.visible = !dead; b.tilt.children.forEach(function (o2) { if (b.wheels.indexOf(o2) < 0 && o2 !== b.r1 && o2 !== b.r0) o2.visible = !dead; }); w.u.uB.value = b.sq; if (dead) w.u.uD.value = (t - crash.t) / 1000 * (crash.k === k ? 1 : 1); else { w.u.uD.value = -1; w.u.uW.value += ((Q[1 - k].dead ? 0.5 + 0.3 * sin(t / 70) : 0) - w.u.uW.value) * (1 - exp(-9 * dt)); }
              if (dead && t - crash.t < 1100) { for (i = 0; i < 3; i++) if (Math.random() < dt * 90) { var p2 = w.at(((t - crash.t) / 1000 - 0.12) * 62 * R(0.75, 1)); if (p2) A.P1.emit({ x: p2[0], y: R(0.1, 1.2), z: p2[1], vx: R(-1.4, 1.4), vy: R(1, 5), vz: R(-1.4, 1.4), life: R(0.4, 0.9), c: Math.random() < 0.6 ? A.cols[k] : '#ffffff', glow: 4, kind: 0, s0: R(0.08, 0.2), s1: 0.02, drag: 1.2 }); } }
              // הגלגלים אחרי התרסקות
              if (b.fly) b.fly.forEach(function (q2, j) { q2.vy -= 20 * dt; q2.x += q2.vx * dt; q2.y += q2.vy * dt; q2.z += q2.vz * dt; if (q2.y < 0.66) { q2.y = 0.66; q2.vy *= -0.42; q2.vx *= 0.86; q2.vz *= 0.86; } if (Math.abs(q2.x) > 24.2) { q2.x = Math.sign(q2.x) * 24.2; q2.vx *= -0.6; } if (Math.abs(q2.z) > 38.2) { q2.z = Math.sign(q2.z) * 38.2; q2.vz *= -0.6; } var w2 = b.wheels[j]; if (w2.parent !== scene) { scene.add(w2); w2.scale.setScalar(b.g.scale.x); } w2.position.set(q2.x, q2.y, q2.z); w2.rotation.order = 'YXZ'; w2.rotation.y = Math.atan2(-q2.vz, q2.vx); w2.rotation.z -= hypot(q2.vx, q2.vz) * dt / 0.67; w2.rotation.x = sin(t / 160 + j * 2) * 0.12; });
              else b.wheels.forEach(function (w2, j) { if (w2.parent !== b.tilt) { b.tilt.add(w2); w2.position.set(j ? -X1 : X1, WY, 0); w2.rotation.set(0, 0, 0); w2.scale.setScalar(1); } });
            });
          } else if (!s) { [0, 1].forEach(function (k) { bikes[k].fm.uniforms.k.value = 0.1 + 0.04 * sin(t / 40); bikes[k].wheels.forEach(function (w) { w.rotation.z -= dt * 0.4; }); }); }
          if (stage) { var up = G.ease(u / 0.8), pop2 = winner >= 0 ? bikes[winner] : null; if (pop2) { var wh = 0.52 * G.out(u / 0.6) + 0.07 * sin(u * 3.1) * up; pop2.tilt.rotation.set(0, 0, wh); pop2.tilt.position.set(-0.35 * sin(wh) * 2, Math.abs(sin(wh)) * 1.02, 0); pop2.g.rotation.y = 0.1 + u * 0.08; pop2.wheels.forEach(function (w, j) { w.rotation.z -= dt * (j ? 7 : 19); }); pop2.fm.uniforms.k.value = 0.35 + 0.25 * sin(u * 21) + 0.2 * Math.random(); pop2.pl.intensity = 26; if (Math.random() < dt * 60) A.P1.emit({ x: R(-3, 3), y: 0.55, z: R(-3, 3), vx: 0, vy: R(1, 4), vz: 0, life: R(0.6, 1.4), c: A.cols[winner], glow: 3, kind: 0, s0: R(0.05, 0.14), s1: 0.01 }); }
            A.stage.rotation.y = -u * 0.2; var cc = winner < 0 ? ['#ffffff', A.cols[0], A.cols[1], '#ffd23f'] : [A.cols[winner], '#ffffff', '#ffd23f']; var ya = 0.62 + u * 0.3; A.drizzle(dt, -sin(ya) * 8, 12, -cos(ya) * 8, 10, 10, { n: 130, c: cc, s: 1 }); conf += dt; if (conf > 0.3) { conf = 0; var an = R(0, TAU); A.firework(cos(an) * R(30, 48), R(22, 38), sin(an) * R(34, 60), cc[Math.floor(R(0, cc.length))], R(1.6, 2.8)); } }
          bikes.forEach(function (b) { b.pl.position.set(b.g.position.x, b.g.position.y + 1.9 * b.g.scale.y, b.g.position.z); if (!b.g.visible) b.pl.intensity = 0; else if (!b.pl.intensity) b.pl.intensity = 14; b.gl.position.set(b.g.position.x, 0, b.g.position.z); b.gl.rotation.y = b.yaw; b.gl.visible = !b.dead && !stage; });
          hy *= exp(-0.9 * dt); lit *= exp(-1.5 * dt); if (fin) { hy = 1; lit = Math.max(lit, 0.75); } var lk = lit * (fin ? 0.85 + 0.15 * sin(t / 130) : 0.6 + 0.4 * Math.sign(sin(t / 42))); U.uFl.value.set(litC.r, litC.g, litC.b, clamp(lk * 1.15, 0, 1)); A.led.value.set(litC.r, litC.g, litC.b, clamp(lk, 0, 1)); U.uHy.value.set(0, clamp(hy * 1.2, ph === 'play' ? 0 : 0.2, 1), 0, 1); U.uSt.value = stage ? 1 : 0; if (stage) A.led.value.w = winner < 0 ? 0 : 1;      // בתיקו כל אופנוע נשאר בצבע שלו
          if (!spec && s && ph === 'play') thr += ((C.live() && C.on(me) ? 1 : 0) - thr) * (1 - exp(-6 * dt)); else thr *= exp(-6 * dt); A.speed(thr * 0.045);
          A.look(dt, t); A.lightMap(); A.draw(dt); if (s && ph !== 'over') hud(g, f, t); if (pk > 0 && pk < 1 && !stage) A.shout(g, f, who < 0 ? 'תיקו!' : 'נקודה!', ptCol, pk, { score: sc, size: 0.17 });
        },
      };
    }
    return A.run(start, ready, fail);
  });
})();
