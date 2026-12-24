/* ============================================================
   1v1 מירוץ, מפה 1: עיר בלילה. כביש רטוב, מגדלים עם חדרים אמיתיים מאחורי החלונות, שלטי ניאון, רכבת עילית ותעלה.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.raceMaps) return;
  var G = D.gfx, TAU = Math.PI * 2, clamp = G.clamp, mix = G.mix;
  var CY = '#17d9ff', PK = '#ff2f86', VI = '#8d4bff', AM = '#ffb13b', GR = '#37f0a0', RD = '#ff3b3b', WH = '#e9f1ff';
  var MOON = [-0.52, 0.46, -0.62];

  G.raceMaps[0] = {
    th: {
      topK: 1.7,
      wet: 1, lightK: 5.2, sun: MOON, sunCol: '#93a8ff', sunK: 1.15, envK: 0.85,
      sky: { top: '#05061a', mid: '#1b1450', hor: '#6b2c86', gnd: '#0b0a18', sun: MOON, sunC: [0.75, 0.82, 1.15], stars: 1.5, cover: 0.52, cscale: 0.8, cdens: 0.85, cLit: '#4a3a86', cDark: '#130f2e', midH: 0.30, glow: 0.9, disc: 0.034, discK: 2.6, moon: 1 },
      fog: { c: '#2a1a52', near: 30, far: 330, glow: [0.10, 0.06, 0.16], fall: 0.018 },
      look: { exp: 1.12, bloom: 0.62, thr: 1.05, sat: 1.12, con: 1.07, vig: 0.36, tint: [1, 0.99, 1.04], lift: [0.004, 0.002, 0.012], ao: 0.7 },
      road: { tint: '#aab0cc', line: '#dfe6ff', rub: 0.7 }, curb: [PK, '#e8e9f5'], curbGlow: 0.22, ramp: CY, dust: '#8a90b0', skid: 0.5,
      hemi: ['#7a78d8', '#3a2a5c', 1.05],
    },
    build: function (W, E) {
      var T = W.T, K = W.K, V = W.V, S = W.S, TK = W.TK, rnd = W.rnd, N = W.N, W2 = W.W2, scene = W.scene, st = W.stream, Q = W.Q, bb = W.bb, NEON = [CY, PK, VI, AM, GR];
      function pick(a) { return a[Math.floor(rnd() * a.length)]; }

      /* ── הרצפה: אריחי מדרכה, עם חור לתעלה ── */
      W.steps.push(function () {
        W.tex.pave = G.bake(V, 'vec2 q=u*vec2(6.,12.);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 id=vec2(mod(floor(q.x),6.),row),f=fract(q);vec2 e=min(f,1.-f)/vec2(1.,.5);float gp=smoothstep(.0,.035,min(e.x,e.y*.5));float r=h21(id+3.);float a=fbm(u*8.,8.),b=fbm3(u*64.,64.);' +
          'col=mix(vec3(.018,.018,.024),mix(vec3(.085,.085,.10),vec3(.14,.138,.15),r)*(.75+.5*a)*(.85+.3*b),gp);h=gp*.6+r*.10+b*.16;ro=mix(.95,.55+.2*b,gp);ao=mix(.5,1.,gp);', { bump: 1.6 });
      });
      W.steps.push(function () {
        var R = 620, s = new T.Shape([new T.Vector2(bb.cx - R, bb.cy - R), new T.Vector2(bb.cx + R, bb.cy - R), new T.Vector2(bb.cx + R, bb.cy + R), new T.Vector2(bb.cx - R, bb.cy + R)]), h = st.len / 2 + 0.35;
        s.holes.push(new T.Path([[-h, -st.l0], [h, -st.l0], [h, st.l1], [-h, st.l1]].map(function (p) { var q = W.stXY(p[0], p[1]); return new T.Vector2(q[0], q[1]); })));
        var g = new T.ShapeGeometry(s); g.rotateX(Math.PI / 2); var ix = g.index.array; for (var i = 0; i < ix.length; i += 3) { var t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        W.add(W.flatGeo(g), W.ground(W.tex.pave, 7.2, { key: 'pave', wet: 0.85, tint: '#b6b9d2' }), { cast: false, wide: true });
      });

      /* ── המעקות: בטון עם פס אור למעלה ── */
      var OF = W2 + 3.1, run, runS;
      W.steps.push(function () {
        run = [].concat(W.runs(false, OF, W.isWall), W.runs(false, -OF, W.isWall)); runS = [].concat(W.runs(true, W.SW2 + 1.3, W.isWallS), W.runs(true, -(W.SW2 + 1.3), W.isWallS));
        var seg = function (s) { return Math.floor(s / 4) % 2 ? '#7d8099' : '#71748c'; }, band = function (s) { return Math.floor(s / 4) % 8 === 0 ? '#d8daf0' : seg(s); }, prof = [[0, 0], [0, 0.14], [0.17, 0.34], [0.25, 0.98], [0.33, 1.02], [0.45, 1.02], [0.53, 0.98], [0.60, 0.34], [0.72, 0]], fc = { c: seg, r: 0.62 }, face = [fc, fc, { c: band, r: 0.55 }, { c: '#23252f', r: 0.4 }, null, { c: '#23252f', r: 0.4 }, fc, fc];
        var tube = [[0.30, 1.02], [0.31, 1.09], [0.39, 1.11], [0.47, 1.09], [0.48, 1.02]], hue = function (side) { return function (s) { var k = Math.floor(s / 32) % 4; return side > 0 ? (k === 3 ? VI : CY) : (k === 1 ? VI : PK); }; }, nf = function (sd) { var e = { c: hue(sd), e: function (s) { return Math.floor(s) % 4 === 0 ? 0.25 : 3.4; } }; return [e, e, e, e]; };
        W.add(W.sweep(run.concat(runS), prof, face), W.mat, { wide: true });
        [1, -1].forEach(function (sd) { W.add(W.sweep(run.concat(runS).filter(function (r) { return r.side === sd; }), tube, nf(sd)), W.mat, { wide: true, refl: true, cast: false }); });
        W.every(run, 8, function (p, a, sd) { W.light(p[0] - p[2] * 0.6, p[1] - p[3] * 0.6, 7.5, hue(sd)(p[4]), 0.13); });
      });

      /* ── מגדלים. כל פאה מקבלת חלונות, ומאחורי כל חלון יש חדר ── */
      var FP = [], FN = [], FU = [], FA = [], FI = [], props = [], tall = [];
      function box(x, y, z, w, h, d, rot, style, seed, v0) {     // גוף אחד של בניין: 4 קירות וגג
        var c = Math.cos(rot), s = Math.sin(rot);
        [[0, 1, w, d / 2], [1, 0, d, w / 2], [0, -1, w, d / 2], [-1, 0, d, w / 2]].forEach(function (f, i) {
          var nx = f[0], nz = f[1], tx = nz, tz = -nx, b = FP.length / 3;
          [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(function (q) { var lx = nx * f[3] + tx * q[0] * f[2] / 2, lz = nz * f[3] + tz * q[0] * f[2] / 2; FP.push(x + lx * c + lz * s, y + q[1] * h, z - lx * s + lz * c); FN.push(nx * c + nz * s, 0, -nx * s + nz * c); FU.push((q[0] + 1) / 2 * f[2], (v0 || 0) + q[1] * h); FA.push(seed + i * 0.013, style, f[2], (v0 || 0) + h); });
          FI.push(b, b + 1, b + 2, b, b + 2, b + 3);
        });
        props.push(K.P(K.box(w, 0.35, d, 0.02), '#171822', x, y + h + 0.02, z, { ry: rot, r: 0.9 }), K.P(K.box(w + 0.3, 0.9, 0.3, 0.03), '#23242f', x + s * d / 2, y + h + 0.1, z + c * d / 2, { ry: rot, r: 0.8 }), K.P(K.box(w + 0.3, 0.9, 0.3, 0.03), '#23242f', x - s * d / 2, y + h + 0.1, z - c * d / 2, { ry: rot, r: 0.8 }), K.P(K.box(0.3, 0.9, d, 0.03), '#23242f', x + c * w / 2, y + h + 0.1, z - s * w / 2, { ry: rot, r: 0.8 }), K.P(K.box(0.3, 0.9, d, 0.03), '#23242f', x - c * w / 2, y + h + 0.1, z + s * w / 2, { ry: rot, r: 0.8 }));
      }
      var signs = [], blink = [];
      function tower(x, z, w, d, h, rot, near) {
        var seed = Math.floor(rnd() * 997) + 1, style = h > 58 ? (rnd() < 0.62 ? 0 : 2) : h > 26 ? Math.floor(rnd() * 3) : (rnd() < 0.5 ? 1 : 3), c = Math.cos(rot), s = Math.sin(rot), y = 0, cw = w, cd = d, n = h > 62 ? 3 : h > 34 && rnd() < 0.7 ? 2 : 1, hs = n === 3 ? [0.5, 0.32, 0.18] : n === 2 ? [0.68, 0.32] : [1];
        for (var i = 0; i < n; i++) { var hh = h * hs[i]; box(x, y, z, cw, hh, cd, rot, style, seed, y); y += hh; if (i < n - 1) { cw *= 0.80; cd *= 0.80; } }
        var P = function (g, col, lx, ly, lz, o) { o = Object.assign({}, o || {}); o.ry = (o.ry || 0) + rot; props.push(K.P(g, col, x + lx * c + lz * s, ly, z - lx * s + lz * c, o)); };
        // על הגג: מזגנים, מיכל, אנטנה עם נורה אדומה
        var k = h > 26 ? 3 : 2; for (i = 0; i < k; i++) P(K.box(1.4 + rnd() * 2.4, 1 + rnd() * 1.4, 1.4 + rnd() * 2, 0.08), '#3a3c4c', (rnd() - 0.5) * cw * 0.6, y + 1, (rnd() - 0.5) * cd * 0.6, { r: 0.7, m: 0.3 });
        if (h > 40) { var ah = 5 + rnd() * 12; P(K.cyl(0.16, 0.05, ah, 6), '#50536a', 0, y + ah / 2, 0, { r: 0.5, m: 0.6 }); P(K.cyl(0.05, 0.05, 2.4, 5), '#50536a', 0, y + ah * 0.66, 0, { rx: Math.PI / 2, r: 0.5 }); blink.push([x, y + ah + 0.1, z]); }
        else if (rnd() < 0.35) { P(K.lathe([[0, 0], [1.3, 0], [1.4, 0.2], [1.4, 2.3], [0, 3.1]], 14), '#4a3d4c', cw * 0.2, y + 1.2, 0, { r: 0.8 }); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { P(K.cyl(0.08, 0.08, 1.4, 5), '#33343f', cw * 0.2 + q[0] * 0.9, y + 0.6, q[1] * 0.9); }); }
        if (style === 2 && h > 26) { var nc = pick(NEON); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { tall.push(K.P(K.box(0.24, h * hs[0] - 5, 0.24, 0.05), nc, x + q[0] * w / 2 * c + q[1] * d / 2 * s, (h * hs[0] - 5) / 2 + 5, z - q[0] * w / 2 * s + q[1] * d / 2 * c, { ry: rot, e: 2.6 })); }); [[w + 0.4, 0.22, 0, d / 2 + 0.05], [w + 0.4, 0.22, 0, -d / 2 - 0.05], [0.22, d + 0.4, w / 2 + 0.05, 0], [0.22, d + 0.4, -w / 2 - 0.05, 0]].forEach(function (q) { tall.push(K.P(K.box(q[0], 0.24, q[1], 0.05), nc, x + q[2] * c + q[3] * s, h * hs[0] + 0.55, z - q[2] * s + q[3] * c, { ry: rot, e: 2.6 })); }); }
        if (near) {                                           // קומת רחוב: סוככים, קורה מוארת, שלט ניצב
          var a0 = pick(NEON), nx = near[0], nz = near[1], fw = Math.abs(nx * c - nz * s) > 0.7 ? d : w, fd = fw === d ? w : d, sr = Math.atan2(nx, nz);
          tall.push(K.P(K.box(fw * 0.96, 0.16, 0.16, 0.03), a0, x + nx * (fd / 2 + 0.12), 4.75, z + nz * (fd / 2 + 0.12), { ry: sr, e: 3.2 })); W.light(x + nx * (fd / 2 + 2.6), z + nz * (fd / 2 + 2.6), Math.min(19, fw * 0.95), a0, 0.5);
          props.push(K.P(K.extrude([[0, 0], [1.7, -0.45], [1.7, -0.62], [0, -0.25]], fw * 0.44, 0.02), pick(['#5a1f4a', '#1f3a5a', '#54301a', '#1d4a44']), x + nx * (fd / 2) + nz * fw * 0.2, 4.3, z + nz * (fd / 2) - nx * fw * 0.2, { ry: sr - Math.PI / 2, r: 0.8 }));
          if (h > 17 && rnd() < 0.8) signs.push({ x: x + nx * (fd / 2 + 1.15) + nz * (fw / 2 - 1) * (rnd() < 0.5 ? 1 : -1), y: 6.2 + rnd() * 3, z: z + nz * (fd / 2 + 1.15) - nx * (fw / 2 - 1) * (rnd() < 0.5 ? 1 : -1), r: sr, v: 1 });
          else signs.push({ x: x + nx * (fd / 2 + 0.22), y: Math.min(h - 2.4, 6 + rnd() * 2.5), z: z + nz * (fd / 2 + 0.22), r: sr, v: 0 });
        }
      }
      W.steps.push(function () {
        // שורה ראשונה: לאורך הכביש, עם הפנים אליו
        for (var side = -1; side <= 1; side += 2) for (var i = 4; i < N; i += 9) {
          var w = 13 + rnd() * 11, d = 12 + rnd() * 8, off = side * (W2 + 9.5 + d / 2), p = TK.at(i / N, off), a = TK.at(i / N, 0).a, ok = true, rot = -a; if (i < 60 || i > N - 40) continue;
          var hx = Math.cos(a), hy = Math.sin(a), nx = -hy * side, ny = hx * side;
          [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].forEach(function (q) { var X = p.x + hx * q[0] * w / 2 + nx * q[1] * d / 2, Y = p.y + hy * q[0] * w / 2 + ny * q[1] * d / 2; if (!W.free(X, Y, 5.2)) ok = false; });
          if (!ok || !W.claim(p.x, p.y, Math.hypot(w, d) * 0.47)) continue; tower(p.x, p.y, w, d, 13 + Math.pow(rnd(), 1.7) * 40, rot, [-nx, -ny]);
        }
      });
      W.steps.push(function () {
        // קו הרקיע: מגדלים גבוהים מאחור, גבוהים יותר ככל שמתרחקים
        var n = Math.round(150 * Q.dens), t = 0; while (n > 0 && t++ < 4000) { var an = rnd() * TAU, r = 30 + Math.pow(rnd(), 0.8) * 250, x = bb.cx + Math.cos(an) * (bb.r * 0.7 + r), z = bb.cy + Math.sin(an) * (bb.r * 0.7 + r) * 0.9, e = W.edge(x, z); if (e < 24) continue; var w = 17 + rnd() * 17, d = 17 + rnd() * 17; if (!W.claim(x, z, Math.hypot(w, d) * 0.5)) continue; tower(x, z, w, d, 24 + rnd() * 34 + clamp((e - 30) / 130, 0, 1) * 86 * rnd(), Math.round(rnd() * 3) * 0.5 + (rnd() < 0.2 ? 0.4 : 0), null); n--; }
      });
      W.steps.push(function () {
        var g = K.geo(FP, FN, FI, FU); g.setAttribute('aF', new T.BufferAttribute(new Float32Array(FA), 4));
        var m = G.patch(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0 }), { key: 'tower', u: Object.assign({ tGr: { value: V.grunge } }, W.lmU), vp: 'attribute vec4 aF;flat varying vec4 vF;varying vec2 vC;', v: 'vF=aF;vC=uv;',
          fp: 'flat varying vec4 vF;varying vec2 vC;uniform sampler2D tGr;' + W.lmGL + 'float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}vec3 gEm;float gGl;vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}' +
            // מאחורי החלון: קופסה של חדר. מחשבים איפה הקרן פוגעת
            'vec3 room(vec2 f,vec2 cs,vec3 d,float r,float r2){float dp=2.6+r*2.6;vec3 p=vec3(f*cs,0.);float ax=max(abs(d.x),1e-4),ay=max(abs(d.y),1e-4);vec3 t=vec3((d.x>0.?cs.x-p.x:p.x)/ax,(d.y>0.?cs.y-p.y:p.y)/ay,dp/max(d.z,1e-3));float m=min(t.x,min(t.y,t.z));vec3 h=p+d*m;vec3 wall=mix(mix(vec3(.50,.34,.24),vec3(.24,.32,.44),step(.5,r2)),vec3(.42,.40,.36),step(.72,fract(r*7.)));vec3 c;' +
            'if(t.y<=t.x&&t.y<=t.z){c=d.y>0.?mix(vec3(.38),vec3(4.6),step(abs(h.x-cs.x*.5),cs.x*.20)*step(abs(h.z-dp*.45),.38)):vec3(.13,.09,.07);}else if(t.x<=t.z){c=wall*.55;c*=1.-.6*step(abs(fract(h.z*.5+r)-.5),.16)*step(abs(h.y-1.5),.62);}' +
            // קיר אחורי: ארונות, תמונה, לפעמים מסך או אדם
            'else{c=wall*.82;float k=hh(vec2(floor(h.x*1.35),floor(r*91.)));float s=step(h.y,.35+1.5*k*step(.3,k));c=mix(c,wall*.16*(1.+2.*step(.86,fract(h.y*2.6))),s);float pc=step(abs(h.x-cs.x*(.3+.4*r)),.42)*step(abs(h.y-1.9),.30);c=mix(c,mix(vec3(.05),vec3(.25,.7,1.6),step(.55,r2)),pc*step(.4,fract(r*13.)));}' +
            // דמות בחדר, קרוב לחלון
            'if(fract(r*37.)>.72){float zp=dp*.45;float tp=zp/max(d.z,1e-3);if(tp<m){vec2 q=p.xy+d.xy*tp-vec2(cs.x*(.25+.5*fract(r*17.)),0.);float bd=step(abs(q.x),.21-.05*step(1.1,q.y))*step(q.y,1.42)+step(length(q-vec2(0.,1.62)),.14);c=mix(c,vec3(.02,.018,.022),clamp(bd,0.,1.));}}' +
            'return c*(1.25-.75*min(h.z/dp,1.))*(.35+.65*h.y/cs.y);}',
          map: 'float sd=vF.x,sty=vF.y;vec3 base=mix(vec3(.13,.135,.17),vec3(.21,.19,.21),hh(vec2(sd,4.)));if(sty>.5&&sty<1.5)base=mix(vec3(.30,.24,.24),vec3(.20,.22,.29),hh(vec2(sd,5.)));if(sty>1.5&&sty<2.5)base=vec3(.05,.052,.075);' +
            'bool shop=vC.y<4.6&&sty>-1.;vec2 cs=sty<.5?vec2(1.75,3.6):sty<1.5?vec2(3.1,3.2):sty<2.5?vec2(2.5,4.1):vec2(4.4,3.9);vec4 mg=sty<.5?vec4(.035,.035,.22,.03):sty<1.5?vec4(.20,.20,.24,.20):sty<2.5?vec4(.02,.02,.12,.02):vec4(.09,.09,.26,.12);float vy=vC.y-4.6;if(shop){cs=vec2(4.6,4.6);mg=vec4(.05,.05,.10,.20);vy=vC.y;}' +
            'float nx=max(1.,floor(vF.z/cs.x+.5));cs.x=vF.z/nx;vec2 q=vec2(vC.x,vy)/cs,id=floor(q),f=fract(q);vec2 fw=fwidth(q);float far=clamp(max(fw.x,fw.y)*1.9-.35,0.,1.);' +
            'vec2 lo=smoothstep(mg.xz-fw,mg.xz+fw,f),hi=smoothstep(mg.yw-fw,mg.yw+fw,1.-f);float win=lo.x*lo.y*hi.x*hi.y;win=mix(win,(1.-mg.x-mg.y)*(1.-mg.z-mg.w),far);' +
            'float r=hh(id+sd*7.31),r2=hh(id.yx+sd*3.17),fl=hh(vec2(id.y,sd*1.7));float lit=sty<.5?step(.62,fl*.62+r*.55):sty<2.5&&sty>1.5?step(.80,r*.55+fl*.5):step(.52,r);if(shop)lit=step(.16,r);' +
            'vec3 lc=sty<.5?mix(vec3(.75,.88,1.),vec3(1.,.86,.62),step(.5,fl)):mix(vec3(1.,.70,.36),mix(vec3(1.,.88,.66),vec3(.55,.75,1.),step(.86,r2)),step(.45,r2));if(shop)lc=mix(vec3(1.,.8,.55),hue(r2)*.9+.15,.62)*1.5;if(r2>.955&&!shop)lc=hue(r)*.8+.2;' +
            'vec3 N0=normalize(vec3(vNw.x,0.,vNw.z)),T0=vec3(N0.z,0.,-N0.x),D0=normalize(vWP-cameraPosition);vec3 dd=vec3(dot(D0,T0),D0.y,max(-dot(D0,N0),.02));vec3 rm=far<.98?room(f,cs,dd,r,r2):vec3(.55);rm=mix(rm,vec3(.62),far);' +
            // וילון חלקי
            'float bl=step(1.-r2*.55,f.y)*step(.45,r)*(shop?0.:1.);rm=mix(rm,vec3(.42)*(.8+.2*step(.5,fract(f.y*22.))),bl*(1.-far));' +
            // מסגרות החלון
            'vec2 fr=sty<.5?vec2(0.):shop?vec2(3.,1.):vec2(2.,1.);if(fr.x>0.&&far<.9){vec2 fi=(f-mg.xz)/(1.-mg.xz-mg.yw)*fr;vec2 fq=abs(fract(fi)-.5);vec2 fs=fw*fr*1.4;float fb=max(smoothstep(.5-.045*fr.x*.7-fs.x,.5-.045*fr.x*.5,fq.x),0.)*step(.12,fi.x)*step(fi.x,fr.x-.12);rm*=1.-.94*fb*(1.-far);if(shop)rm*=1.-.9*smoothstep(.028+fw.y,.028,abs(f.y-.66))*(1.-far);}' +
            'float br=(shop?1.15:.72)*(.35+.75*r);gEm=win*mix(vec3(.004,.006,.012),rm*lc*br,mix(lit,sty<.5?.5:sty>1.5&&sty<2.5?.28:.48,far));' +
            // קו אור בראש הבניין
            'float crown=smoothstep(.55,.35,abs(vF.w-1.-vC.y))*step(.62,hh(vec2(sd,8.)));gEm+=crown*(hue(hh(vec2(floor(sd),9.)))*.8+.25)*1.5;' +
            'vec3 g3=texture2D(tGr,vec2(vWP.x+vWP.z,vWP.y)*.06).rgb;base*=.72+.55*g3.r;float jn=max(smoothstep(.03,.0,abs(f.y-.02)),0.)*(1.-far);base*=1.-.4*jn;gGl=win;diffuseColor.rgb=mix(base,vec3(.012,.016,.026),win);',
          rough: 'roughnessFactor=mix(.78,.07,gGl);', metal: 'metalnessFactor=mix(0.,.35,gGl);', emis: W.lit.emis + 'totalEmissiveRadiance+=gEm;',
          done: function (s) { s.vertexShader = s.vertexShader.replace('varying vec2 vC;', 'varying vec2 vC;varying vec3 vNw;').replace('vF=aF;vC=uv;', 'vF=aF;vC=uv;vNw=normal;'); s.fragmentShader = s.fragmentShader.replace('varying vec2 vC;', 'varying vec2 vC;varying vec3 vNw;'); } });
        W.flatTop.push(W.add(g, m, { refl: true, wide: true, cast: false }));
      });
      W.steps.push(function () { W.flatTop.push(W.add(K.merge(props), W.mat, { wide: true, cast: false })); W.flatTop.push(W.add(K.merge(tall), W.mat, { wide: true, refl: true, cast: false })); });

      /* ── שלטי ניאון ── */
      W.steps.push(function () {
        var c = document.createElement('canvas'), n = 1024; c.width = n * 2; c.height = n; var g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, n * 2, n);
        function tube(col, w, f) { g.lineJoin = g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = w * 3.2; g.strokeStyle = col; g.lineWidth = w; f(); f(); g.shadowBlur = 0; g.globalAlpha = 0.85; g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.34; f(); g.globalAlpha = 1; }
        // שמונה שלטים ניצבים (128×512) ושמונה שוכבים (512×256)
        var vt = [['NEON', PK], ['TURBO', CY], ['DRIFT', AM], ['HOTEL', GR], ['NITRO', RD], ['בוסט', VI], ['LIVE', PK], ['לילה', CY]];
        vt.forEach(function (q, i) { var x = i * 128, L = q[0].split(''), hgt = 440 / L.length; tube(q[1], 5, function () { g.beginPath(); g.roundRect(x + 13, 14, 102, 484, 18); g.stroke(); }); L.forEach(function (ch, j) { g.font = '900 ' + Math.min(80, hgt * 0.92) + 'px GM, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; tube(i % 2 ? WH : q[1], 5, function () { g.strokeText(ch, x + 64, 40 + hgt * (j + 0.5)); }); }); });
        var hz = [['ARCADE', CY], ['MOTEL', PK], ['מרוץ לילה', AM], ['OPEN 24', GR], ['SPEED', RD], ['משחקים', VI], ['CLUB', PK], ['RAMEN', AM]];
        hz.forEach(function (q, i) { var x = (i % 4) * 512, y = 512 + Math.floor(i / 4) * 256; tube(q[1], 7, function () { g.beginPath(); g.roundRect(x + 22, y + 34, 468, 188, 40); g.stroke(); }); var px = 130; g.font = '900 130px GM, Arial Black'; while (g.measureText(q[0]).width > 390) { px *= 0.94; g.font = '900 ' + px + 'px GM, Arial Black'; } g.textAlign = 'center'; g.textBaseline = 'middle'; tube(i % 2 ? WH : q[1], 7, function () { g.strokeText(q[0], x + 256, y + 132); }); });
        // מכונית ניאון ועיניים: שני ציורים מקוריים
        tube(CY, 8, function () { g.beginPath(); g.moveTo(1090, 330); g.lineTo(1120, 270); g.quadraticCurveTo(1200, 250, 1270, 200); g.lineTo(1410, 200); g.quadraticCurveTo(1470, 250, 1500, 268); g.lineTo(1510, 330); g.closePath(); g.stroke(); }); [1190, 1410].forEach(function (x) { tube(PK, 8, function () { g.beginPath(); g.arc(x, 335, 42, 0, TAU); g.stroke(); }); }); tube(AM, 8, function () { for (var i = 0; i < 3; i++) { g.beginPath(); g.moveTo(1050 - i * 6, 240 + i * 34); g.lineTo(1100 - i * 16, 240 + i * 34); g.stroke(); } });
        for (var k = 0; k < 4; k++) (function (k) { tube([PK, VI, CY, GR][k], 10, function () { g.beginPath(); g.moveTo(1590 + k * 105, 130); g.lineTo(1670 + k * 105, 256); g.lineTo(1590 + k * 105, 382); g.stroke(); }); })(k);
        var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
        var P = [], U = [], I = [], X = [], back = [];
        signs.forEach(function (s, k) {
          var up = s.v ? K.box(0.36, 7.2, 1.84, 0.05) : K.box(5.9, 3.0, 0.3, 0.05), i = Math.floor(rnd() * 8), nx = Math.sin(s.r), nz = Math.cos(s.r), cl = s.v ? vt[i][1] : hz[i][1], y = s.y + (s.v ? 3.6 : 1.5);
          back.push(K.P(up, '#0d0e16', s.x, y, s.z, { ry: s.r, r: 0.5, m: 0.4 })); if (s.v) back.push(K.P(K.box(0.1, 0.1, 1.3, 0.02), '#3a3c4c', s.x - nx * 0.7, y + 2.6, s.z - nz * 0.7, { ry: s.r }), K.P(K.box(0.1, 0.1, 1.3, 0.02), '#3a3c4c', s.x - nx * 0.7, y - 2.6, s.z - nz * 0.7, { ry: s.r }));
          var hw = s.v ? 0.9 : 2.9, hh = s.v ? 3.55 : 1.45, uv = s.v ? [i / 16, 0.5, 1 / 16, 0.5] : [(i % 4) / 4, i < 4 ? 0.25 : 0, 0.25, 0.25], sd = rnd();
          (s.v ? [1, -1] : [1]).forEach(function (q) { var ax = s.v ? nz * q : nx, az = s.v ? -nx * q : nz, rx = az, rz = -ax, off = s.v ? 0.19 : 0.17, b = P.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) { P.push(s.x + ax * off + rx * e[0] * hw, y + e[1] * hh, s.z + az * off + rz * e[0] * hw); U.push(uv[0] + (e[0] + 1) / 2 * uv[2], uv[1] + (e[1] + 1) / 2 * uv[3]); X.push(sd); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
          W.light(s.x + nx * 2, s.z + nz * 2, 12, cl, 0.42);
        });
        // שלטי ענק על הגגות
        var gg = K.geo(P, null, I, U); gg.setAttribute('aX', new T.BufferAttribute(new Float32Array(X), 1));
        W.signTex = t; W.hideTop.push(W.add(gg, new T.ShaderMaterial({ toneMapped: false, uniforms: { t: { value: t }, uT: G.time }, vertexShader: 'attribute float aX;varying vec2 q;varying float s;void main(){q=uv;s=aX;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;varying float s;uniform sampler2D t;uniform float uT;float h(float x){return fract(sin(x*91.7)*4375.5);}void main(){vec3 c=texture2D(t,q).rgb;float f=1.;if(s>.86){float k=floor(uT*11.);f=.35+.65*step(.32,h(k+s*77.))*step(.1,h(floor(uT*1.3)+s*7.));}gl_FragColor=vec4(c*c*4.2*f+vec3(.006,.006,.012),1.);}' }), { wide: true, refl: true, cast: false, recv: false }));
        W.hideTop.push(W.add(K.merge(back), W.mat, { wide: true }));
      });

      /* ── פנסי רחוב: עמוד, זרוע, אלומת אור, וכתם אור על הרצפה ── */
      W.steps.push(function () {
        var pole = K.merge([K.P(K.cyl(0.24, 0.20, 0.7, 10), '#2b2d3a', 0, 0.35, 0, { r: 0.5, m: 0.5 }), K.P(K.tube([[0, 0.5, 0], [0, 6.0, 0], [0.25, 7.0, 0], [0.95, 7.5, 0], [2.7, 7.62, 0]], function (t) { return 0.105 - t * 0.045; }, 8), '#3a3d4e', 0, 0, 0, { r: 0.4, m: 0.7 }), K.P(K.box(1.35, 0.13, 0.36, 0.05), '#23242f', 2.85, 7.6, 0, { r: 0.4, m: 0.5 }), K.P(K.box(0.09, 0.9, 0.05, 0.02), CY, 0.12, 2.2, 0, { e: 2.4 })]);
        var head = K.merge([K.P(K.box(1.15, 0.05, 0.26, 0.02), '#ffe9c8', 2.88, 7.525, 0, { e: 9 })]), cone = K.lathe([[0.25, 0], [2.7, -7.2]], 20); cone.translate(2.88, 7.5, 0);
        var L = []; W.lampPos = L; for (var i = 12; i < N; i += 24) { var sd = Math.floor(i / 24) % 2 ? 1 : -1, off = sd * (W2 + 4.3), p = TK.at(i / N, off), o = W.off(i, off + sd * -1); if (!W.isWall(p.x, p.y) || W.inStream(p.x, p.y, 1) || !W.claim(p.x, p.y, 0.6)) { sd = -sd; off = sd * (W2 + 4.3); p = TK.at(i / N, off); o = W.off(i, off - sd); if (!W.isWall(p.x, p.y) || !W.claim(p.x, p.y, 0.6)) continue; } var ry = Math.atan2(-(o[1] - p.y), o[0] - p.x); L.push([p.x, 0, p.y, ry, 1]); var lx = p.x + Math.cos(ry) * 3.2, lz = p.y - Math.sin(ry) * 3.2; W.light(lx, lz, 13, '#ffd9a0', 0.62); W.light(lx, lz, 4.5, '#ffe8c4', 0.3); }
        var a = K.inst(pole, W.mat, L), b = K.inst(head, W.mat, L, { cast: false }); b.layers.enable(1); scene.add(a, b); W.hideTop.push(a);
        var cm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying float h;varying float f;void main(){vec4 w=instanceMatrix*vec4(position,1.);vec4 m=modelViewMatrix*w;vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);f=pow(abs(dot(n,normalize(-m.xyz))),1.6);h=clamp(position.y/7.5,0.,1.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float h,f;void main(){gl_FragColor=vec4(vec3(1.,.82,.55)*f*pow(h,1.8)*.30,1.);}' });
        var cn = K.inst(cone, cm, L, { cast: false, recv: false }); cn.renderOrder = 58; scene.add(cn); W.hideTop.push(cn);
      });

      /* ── רצועות LED לאורך המעקה: כתב שרץ, כמו במגרש ── */
      W.steps.push(function () {
        var c = document.createElement('canvas'); c.width = 2048; c.height = 64; var g = c.getContext('2d', { willReadFrequently: true }), x = 30; g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 64); g.textBaseline = 'middle';
        [['>>>', PK], ['>>>', CY], ['TURBO', AM], ['>>>', CY], ['>>>', PK], ['DRIFT', GR], ['>>>', VI], ['>>>', CY], ['NITRO', '#ffffff'], ['>>>', PK]].forEach(function (q) { g.fillStyle = q[1]; if (q[0] === '>>>') { for (var k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 16, 12); g.lineTo(x + 34, 32); g.lineTo(x + 16, 52); g.lineTo(x, 52); g.lineTo(x + 18, 32); g.fill(); x += 34; } x += 26; } else { g.font = '900 54px GM, Arial Black'; g.fillText(q[0], x, 34); x += g.measureText(q[0]).width + 34; } });
        var used = Math.min(2048, x), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 4;
        var P = [], U = [], I = [], fr = [], want = function (s, sd) { s = ((s % N) + N) % N; if (s < 95 || s > N - 46) return true; for (var i = 0; i < W.corners.length; i++) { var q = W.corners[i]; if (-q.s === sd && s > q.a - 26 && s < q.a - 3) return true; } return s > 380 && s < 470; };
        run.forEach(function (R) { var cur = []; for (var k = 0; k < R.p.length; k++) { var on = want(R.p[k][4], R.side); if (on) cur.push(R.p[k]); if ((!on || k === R.p.length - 1) && cur.length) { if (cur.length > 5) { cur.forEach(function (p, j) { var ox = p[0] + p[2] * 0.36, oz = p[1] + p[3] * 0.36, b = P.length / 3; P.push(ox, 1.18, oz, ox, 1.98, oz); U.push(-R.side * p[4] / 0.8 * 64 / used, 0, -R.side * p[4] / 0.8 * 64 / used, 1); if (j) { if (R.side > 0) I.push(b - 2, b - 1, b, b - 1, b + 1, b); else I.push(b - 2, b, b - 1, b - 1, b, b + 1); } }); fr.push({ p: cur, side: R.side }); } cur = []; } } });
        var m = new T.ShaderMaterial({ toneMapped: false, side: T.DoubleSide, uniforms: { t: { value: t }, uT: G.time, k: { value: used / 2048 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform sampler2D t;uniform float uT,k;void main(){vec2 u=vec2(fract(q.x-uT*.045)*k,q.y);vec2 g=vec2(u.x*2048./4.,u.y*16.);vec2 fw=fwidth(g);float dt=smoothstep(.50,.30,length(fract(g)-.5));dt=mix(dt,.42,clamp(max(fw.y,fw.x*.5)*1.6-.3,0.,1.));vec2 s=(floor(g)+.5)/vec2(512.,16.);vec3 c=texture2D(t,mix(s,u,step(.6,fw.y))).rgb;gl_FragColor=vec4((c*c*3.6+vec3(.012,.010,.03))*dt*1.5,1.);}' });
        W.add(K.geo(P, null, I, U), m, { wide: true, refl: true, cast: false, recv: false });
        W.add(W.sweep(fr, [[0.40, 1.06], [0.33, 1.10], [0.33, 1.17], null, [0.33, 1.99], [0.33, 2.05], [0.46, 2.05], [0.46, 1.06]].filter(Boolean), [{ c: '#14151d', r: 0.4, m: 0.6 }, { c: '#14151d', r: 0.4, m: 0.6 }, null, { c: '#14151d', r: 0.4, m: 0.6 }, { c: '#14151d', r: 0.4, m: 0.6 }, { c: '#1b1c26', r: 0.5, m: 0.6 }]), W.mat, { wide: true });
        W.every(fr, 7, function (p, a, sd) { W.light(p[0] - p[2] * 1.6, p[1] - p[3] * 1.6, 7, [PK, CY, VI, AM][Math.floor(p[4] / 7) % 4], 0.16); });
      });

      /* ── שערי ניאון מעל הכביש, ומנהרת צלעות אחת ארוכה ── */
      W.steps.push(function () {
        var L = [], NE = [], w = W2 + 3.6; W.arches = [];
        function rib(i, col, h, k) { var p = TK.at(i / N, 0), a = p.a, pts = [[-w - 0.2, 0], [-w - 0.2, h * 0.62], [-w * 0.62, h], [w * 0.62, h], [w + 0.2, h * 0.62], [w + 0.2, 0]]; for (var j = 0; j < 5; j++) { var A = pts[j], B = pts[j + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), an = Math.atan2(B[1] - A[1], B[0] - A[0]); [[K.box(l + 0.3, 0.44, 0.5, 0.08), '#1a1b26', 0, { r: 0.4, m: 0.6 }], [K.box(l - 0.2, 0.09, 0.09, 0.02), col, 0.27, { e: 3.4 * k }], [K.box(l - 0.2, 0.09, 0.09, 0.02), col, -0.27, { e: 3.4 * k }]].forEach(function (q, z) { var g = q[0]; g.rotateZ(an); g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, q[2]); if (z) g.translate(-Math.sin(an) * -0.16 * 0, 0, 0); g.rotateY(-a - Math.PI / 2); g.translate(p.x, 0, p.y); (z ? NE : L).push(K.P(g, q[1], 0, 0, 0, q[3])); }); } W.light(p.x, p.y, 13, col, 0.40); }
        var ok = function (i) { return W.isWall(TK.at(i / N, W2 + 3.8).x, TK.at(i / N, W2 + 3.8).y) && W.isWall(TK.at(i / N, -W2 - 3.8).x, TK.at(i / N, -W2 - 3.8).y); };
        for (var i = 392, n = 0; i < 452; i += 6, n++) if (ok(i)) rib(i, [CY, VI, PK, VI][n % 4], 7.6, 1);      // הישורת הארוכה באמצע: צלעות
        [[0.095, AM], [0.262, PK], [0.60, CY], [0.715, GR], [0.835, PK], [0.935, CY]].forEach(function (q) { var i = Math.round(q[0] * N); if (ok(i)) { rib(i, q[1], 8.2, 1); rib(i + 3, q[1], 8.2, 0.7); } });
        W.hideTop.push(W.add(K.merge(L), W.mat, { wide: true })); W.hideTop.push(W.add(K.merge(NE), W.mat, { wide: true, refl: true, cast: false }));
      });

      /* ── התעלה: קירות בטון, מים כהים שמשקפים, פס ניאון בשפה ── */
      W.steps.push(function () {
        var h = st.len / 2 + 0.35, L = [], hw = (st.l0 + st.l1) / 2, lc = (st.l1 - st.l0) / 2, dp = 3.2; function put(g) { g.rotateY(-st.a); g.translate(st.x, 0, st.y); L.push(g); }
        [-1, 1].forEach(function (s) {
          put(K.P(K.box(0.5, dp, hw * 2 + 0.6, 0.02), '#5c5f78', s * (h + 0.24), -dp / 2 + 0.02, lc, { r: 0.75, g: '#23242f' })); put(K.P(K.box(0.86, 0.16, hw * 2 + 0.8, 0.05), '#9396b0', s * (h + 0.12), 0.02, lc, { r: 0.6 })); put(K.P(K.box(0.07, 0.07, hw * 2, 0.02), CY, s * (h - 0.06), -0.18, lc, { e: 4.2 }));
          put(K.P(K.box(h * 2 + 0.6, dp, 0.5, 0.02), '#5c5f78', 0, -dp / 2 + 0.02, lc + s * (hw + 0.24), { r: 0.75, g: '#23242f' })); put(K.P(K.box(h * 2 + 1.2, 0.16, 0.86, 0.05), '#9396b0', 0, 0.02, lc + s * (hw + 0.12), { r: 0.6 })); put(K.P(K.box(h * 2, 0.07, 0.07, 0.02), PK, 0, -0.18, lc + s * (hw - 0.06), { e: 4.2 }));
          for (var z = -hw + 4; z < hw; z += 6) put(K.P(K.box(0.18, dp, 0.5, 0.03), '#494c62', s * (h - 0.08), -dp / 2, lc + z, { r: 0.8 }));
          // סולמות וגלגלי הצלה קטנים על הקיר
          put(K.P(K.tor(0.42, 0.11, 8, 20), '#ff6a3a', s * (h - 0.16), -0.75, lc + hw * 0.6 * s, { ry: Math.PI / 2, r: 0.6 }));
        });
        W.add(K.merge(L), W.mat, { wide: true, refl: true });
        var g = new T.PlaneGeometry(h * 2 + 0.4, hw * 2 + 0.4); g.rotateX(-Math.PI / 2); g.translate(0, 0, lc); g.rotateY(-st.a); g.translate(st.x, -1.05, st.y);
        var wm = G.patch(new T.MeshStandardMaterial({ color: '#04141f', roughness: 0.06, metalness: 0.1 }), { key: 'canal', u: Object.assign({ tGr: { value: V.grunge } }, W.lmU, W.rf), fp: 'uniform sampler2D tGr,tRf;uniform mat4 uRM;uniform float uRk;' + W.lmGL + 'vec3 gW;',
          normal: '{vec2 p=vWP.xz;vec2 e=vec2(.06,0.);float h0=texture2D(tGr,p*.10+uT*vec2(.012,.02)).g+texture2D(tGr,p*.23-uT*vec2(.03,.016)).r*.5;float hx=texture2D(tGr,(p+e)*.10+uT*vec2(.012,.02)).g+texture2D(tGr,(p+e)*.23-uT*vec2(.03,.016)).r*.5;float hz=texture2D(tGr,(p+e.yx)*.10+uT*vec2(.012,.02)).g+texture2D(tGr,(p+e.yx)*.23-uT*vec2(.03,.016)).r*.5;gW=normalize(vec3((h0-hx)*2.6,1.,(h0-hz)*2.6));normal=normalize((viewMatrix*vec4(gW,0.)).xyz);}',
          emis: '{vec3 ev=normalize(cameraPosition-vWP);float fr=.05+.95*pow(1.-clamp(dot(ev,gW),0.,1.),4.);totalEmissiveRadiance+=ltAt(vWP)*vec3(.02,.05,.07);if(uRk>.5){vec4 rp=uRM*vec4(vWP,1.);vec2 ru=rp.xy/rp.w+gW.xz*vec2(.16,.22);totalEmissiveRadiance+=min(textureLod(tRf,ru,1.6).rgb,vec3(7.))*fr*.95;}}' });
        W.add(g, wm, { cast: false, wide: true }); W.waterY = -1.05;
        for (var z = -hw; z < hw; z += 5) { var a = W.stXY(-h, lc + z), b = W.stXY(h, lc + z); W.light(a[0], a[1], 7, CY, 0.4); W.light(b[0], b[1], 7, CY, 0.4); }
        // סירות קטנות קשורות לקיר
        [[-h + 1.7, hw * 0.55, 0.1], [h - 1.7, -hw * 0.5, Math.PI], [h - 1.8, hw * 0.75, Math.PI - 0.1]].forEach(function (q, i) {
          var rows = [], k, j; for (k = 0; k <= 10; k++) { var t = k / 10, ww = 0.85 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.84)), 0.6) * (1 - Math.pow(t, 5)), row = []; for (j = 0; j <= 8; j++) { var an = Math.PI * j / 8; row.push([-2.3 + t * 4.8, 0.45 + t * t * 0.25 - Math.sin(an) * 0.62, Math.cos(an) * ww]); } rows.push(row); }
          var bt = K.merge([K.P(K.grid(rows, { flip: true }), [PK, '#e9ecf7', CY][i], 0, 0, 0, { r: 0.3 }), K.P(K.box(3.6, 0.05, 1.3, 0.02), '#6b4a34', -0.2, 0.32, 0, { r: 0.7 }), K.P(K.box(1.2, 0.8, 1.0, 0.12, 2), '#e9ecf7', -0.7, 0.75, 0, { r: 0.4 }), K.P(K.box(1.0, 0.3, 1.04, 0.06), '#ffd9a0', -0.65, 0.92, 0, { e: 2.6 }), K.P(K.cyl(0.03, 0.03, 1.6, 5), '#50536a', -0.7, 1.7, 0, {}), K.P(K.sph(0.07, 8), RD, -0.7, 2.5, 0, { e: 6 })]), m = new T.Mesh(bt, W.mat), p = W.stXY(q[0], lc + q[1]); m.position.set(p[0], -1.05, p[1]); m.rotation.y = -st.a + Math.PI / 2 + q[2]; m.layers.enable(1); m.castShadow = true; scene.add(m); W.tick.push(function (t) { m.position.y = -1.05 + Math.sin(t * 1.3 + i * 2) * 0.06; m.rotation.x = Math.sin(t * 1.1 + i) * 0.04; });
        });
      });

      /* ── שער הזינוק, יציעים וקהל, שלטי פנייה ── */
      W.steps.push(function () {
        W.gantry({ pole: '#3a3d50', base: '#2a2c3a', trim: CY, te: 3.4, ink: '#ffffff', sk: 2.3 }); W.light(TK.at(17 / N, 0).x, TK.at(17 / N, 0).y, 14, CY, 0.4);
        var sty = { a: '#2b2d3c', b: '#343748', seat: '#5a2f86', front: '#1c1d28', trim: PK, te: 3.2, roof: '#23242f' }, sty2 = Object.assign({}, sty, { trim: CY, seat: '#1f5f86' });
        [[0.026, 1, 22, 6, sty], [0.026, -1, 22, 6, sty2], [0.054, 1, 18, 5, sty2], [0.978, -1, 18, 6, sty], [0.978, 1, 18, 6, sty2], [0.52, 1, 20, 5, sty], [0.075, -1, 18, 5, sty]].forEach(function (q) { W.stand(q[0], q[1], q[2], q[3], q[4]); });
        W.fans.forEach(function (f, i) { if (i % 9 === 0) W.light(f[0], f[2], 5, i % 2 ? PK : CY, 0.10); });
        W.crowd(['#ff5a9a', '#4fd8ff', '#ffd34f', '#f2f2f7', '#9a6bff', '#5ee08a', '#ff8a3f', '#c8cbe0']); W.chevrons('#0c0d14', AM, 1.1);
      });

      /* ── רחוב: מכוניות חונות, עצים בעציצים, דוכנים, אדי ביוב ── */
      W.steps.push(function () {
        var body = [[-2.15, 0.32], [-2.2, 0.62], [-2.05, 0.92], [-1.35, 0.98], [-0.85, 1.42], [0.45, 1.44], [1.05, 0.98], [1.95, 0.84], [2.2, 0.62], [2.18, 0.32]].reverse(), win = [[-1.22, 1.0], [-0.80, 1.36], [0.41, 1.38], [0.93, 1.0]].reverse(), P = [K.P(K.extrude(body, 1.78, 0.09), '#ffffff', 0, 0, 0, { r: 0.22, m: 0.35 }), K.P(K.extrude(win, 1.70, 0.02), '#07080d', 0, 0.01, 0, { r: 0.06, m: 0.6 }), K.P(K.extrude([[0.98, 0.97], [0.47, 1.40], [0.40, 1.36], [0.90, 0.95]].reverse(), 1.5, 0.01), '#07080d', 0.03, 0.02, 0, { r: 0.05, m: 0.6 }), K.P(K.box(4.2, 0.24, 1.72, 0.06), '#0d0e14', 0, 0.30, 0, { r: 0.7 })];
        [[1.35, 1], [1.35, -1], [-1.35, 1], [-1.35, -1]].forEach(function (q) { var w = K.cyl(0.33, 0.33, 0.22, 18, 0.04); w.rotateX(Math.PI / 2); P.push(K.P(w, '#0c0c10', q[0], 0.33, q[1] * 0.82, { r: 0.85 })); var h = K.cyl(0.19, 0.17, 0.05, 12, 0.01); h.rotateX(Math.PI / 2 * q[1]); P.push(K.P(h, '#8f93a8', q[0], 0.33, q[1] * 0.92, { r: 0.3, m: 0.9 })); });
        [-0.62, 0.62].forEach(function (z) { P.push(K.P(K.box(0.05, 0.10, 0.36, 0.02), '#ff2030', -2.17, 0.74, z, { e: 1.6 }), K.P(K.box(0.05, 0.10, 0.34, 0.02), '#dfe8ff', 2.13, 0.68, z, { e: 0.8 })); });
        var carG = K.merge(P), cl = [], i; for (var tr = 0; tr < 260 && cl.length < 34; tr++) { var f = rnd(), sd = rnd() < 0.5 ? 1 : -1, off = sd * (W2 + 6.5), p = TK.at(f, off); if (!W.free(p.x, p.y, 2.1) || !W.claim(p.x, p.y, 2.5)) continue; cl.push([p.x, 0, p.y, -p.a + (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 0.06, 1]); }
        W.add(K.inst(carG, W.mat, cl, { cols: ['#c8ccd8', '#8f1f3a', '#1d3f86', '#2a2c36', '#d9a441', '#3c7f6e', '#6a3aa0', '#e4e6ee'] }), null);
        // עצים: גזע וכתרים מכדורים מעוותים, מוארים מלמטה
        function blob(r, sd) { var g = new T.IcosahedronGeometry(r, V.lvl >= 3 ? 3 : 2), p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.80 + 0.42 * W.fbm(x * 1.7 + sd * 9 + 40, y * 1.7 + z * 1.3 + 40, 3); p.setXYZ(i, x * k, y * k * 0.86, z * k); } g.computeVertexNormals(); return g; }
        var tg = K.merge([K.P(K.cyl(0.95, 0.85, 0.62, 8, 0.05), '#4a4d60', 0, 0.31, 0, { r: 0.7 }), K.P(K.cyl(0.78, 0.78, 0.06, 8), '#1a1410', 0, 0.63, 0, { r: 1 }), K.P(K.tube([[0, 0.5, 0], [0.05, 1.7, 0.03], [-0.04, 2.7, -0.02], [0.05, 3.4, 0]], function (t) { return 0.15 - t * 0.07; }, 8), '#6a4d3a', 0, 0, 0, { r: 0.95 }), K.P(blob(1.25, 1), '#3f8a58', 0, 3.7, 0, { r: 0.95, g: '#5fc48a', e: 0.10 }), K.P(blob(0.92, 2), '#4fa066', 0.75, 4.3, 0.35, { r: 0.95, g: '#6fd49a', e: 0.10 }), K.P(blob(0.85, 3), '#3a7f52', -0.72, 4.15, -0.42, { r: 0.95, g: '#5fc48a', e: 0.10 })]), tl = [];
        for (i = 6; i < N; i += 13) [1, -1].forEach(function (sd) { if (rnd() > 0.66) return; var p = TK.at(i / N, sd * (W2 + 5.1)); if (!W.free(p.x, p.y, 0.9) || !W.claim(p.x, p.y, 1.1)) return; var s = 0.85 + rnd() * 0.4; tl.push([p.x, 0, p.y, rnd() * 6, s, s * (0.9 + rnd() * 0.25)]); W.light(p.x, p.y, 4.5, pick([GR, VI, CY, PK]), 0.16); });
        W.add(K.inst(tg, W.mat, tl), null);
        // דוכני אוכל עם פנסי נייר
        var st0 = [K.P(K.box(3.2, 1.05, 1.5, 0.05), '#7a2f3f', 0, 0.55, 0, { r: 0.7 }), K.P(K.box(3.4, 0.10, 1.7, 0.03), '#c79a62', 0, 1.12, 0, { r: 0.6 }), K.P(K.extrude([[-1.25, 0], [1.25, 0], [0.95, 0.5], [-0.95, 0.5]], 3.7, 0.03), '#e8e2d2', 0, 2.5, 0, { ry: Math.PI / 2, r: 0.8 }), K.P(K.box(3.3, 0.05, 1.3, 0.02), '#ffd9a0', 0, 2.42, 0, { e: 4 })]; [[1.55, 0.75], [1.55, -0.75], [-1.55, 0.75], [-1.55, -0.75]].forEach(function (q) { st0.push(K.P(K.cyl(0.04, 0.04, 1.5, 6), '#d9dbe6', q[0], 1.8, q[1], { m: 0.8, r: 0.3 })); }); for (i = -2; i <= 2; i++) st0.push(K.P(K.lathe([[0.06, -0.24], [0.20, -0.15], [0.23, 0], [0.20, 0.15], [0.06, 0.24]], 12), i % 2 ? '#ff4a4a' : '#ffb13b', i * 0.72, 2.12, 1.05, { e: 2.6 }));
        var kl = []; for (tr = 0; tr < 300 && kl.length < 13; tr++) { f = rnd(); sd = rnd() < 0.5 ? 1 : -1; p = TK.at(f, sd * (W2 + 7.2)); if (!W.free(p.x, p.y, 1.8) || !W.claim(p.x, p.y, 2.3)) continue; kl.push([p.x, 0, p.y, -p.a + (sd > 0 ? Math.PI : 0), 1]); W.light(p.x, p.y, 8, AM, 0.5); }
        var ks = K.inst(K.merge(st0), W.mat, kl); ks.layers.enable(1); scene.add(ks);
        kl.forEach(function (q) { for (var j = 0; j < 4; j++) W.fans.push([q[0] + (rnd() - 0.5) * 5, 0, q[2] + (rnd() - 0.5) * 5, rnd() * 6, 1.75 + rnd() * 0.2]); });
        W.vents = []; for (tr = 0; tr < 200 && W.vents.length < 12; tr++) { p = TK.at(rnd(), (rnd() < 0.5 ? 1 : -1) * (W2 + 5.6)); if (W.free(p.x, p.y, 0.8) && W.claim(p.x, p.y, 1)) W.vents.push([p.x, p.y]); }
        W.puffs = W.vents.map(function (q) { return [q[0], 0.1, q[1], 0.20, 0.55, '#8f9ac8', 0.9]; });
      });

      /* ── רכבת עילית: מסילה גבוהה שעוברת מעל הכביש, ורכבת מוארת שנוסעת עליה ── */
      W.steps.push(function () {
        var P0 = [[-95, 40], [-20, 34], [70, 30], [150, 22], [196, -20], [190, -70], [120, -75], [40, -26], [-10, -44], [-70, -40], [-104, -4]], H0 = 10.8, n = 460, C0 = K.curve(P0, n, true), L = [], rows = [], i;
        W.rail = C0; for (i = 0; i <= n; i++) { var a = C0[(i - 1 + n) % n], b = C0[(i + 1) % n], c = C0[i % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; rows.push([[-0.75, 0], [-0.75, 0.5], [-0.55, 0.62], [0.55, 0.62], [0.75, 0.5], [0.75, 0], [0.4, -0.45], [-0.4, -0.45], [-0.75, 0]].map(function (q) { return [c[0] + nx * q[0], H0 + q[1], c[1] + nz * q[0]]; })); }
        L.push(K.P(K.grid(rows, { flip: true }), '#4a4d63', 0, 0, 0, { r: 0.6, m: 0.2 }));
        [-0.77, 0.77].forEach(function (s, k) { var pt = []; for (i = 0; i <= n; i += 2) { var r = rows[i]; pt.push([(r[0][0] + r[5][0]) / 2 + (r[5][0] - r[0][0]) / 1.5 * s, H0 + 0.26, (r[0][2] + r[5][2]) / 2 + (r[5][2] - r[0][2]) / 1.5 * s]); } L.push(K.P(K.tube(pt, 0.05, 4, false), k ? CY : VI, 0, 0, 0, { e: 2.6 })); });
        for (i = 0; i < n; i += 9) { c = C0[i]; if (!W.free(c[0], c[1], 1.4)) continue; W.claim(c[0], c[1], 1.5); L.push(K.P(K.cyl(0.62, 0.5, H0 - 0.3, 14, 0.05), '#565a74', c[0], H0 / 2 - 0.1, c[1], { r: 0.75, g: '#33364a' }), K.P(K.box(2.4, 0.5, 2.4, 0.12), '#565a74', c[0], H0 - 0.55, c[1], { r: 0.7 }), K.P(K.tor(0.60, 0.05, 6, 20), AM, c[0], 2.4, c[1], { rx: Math.PI / 2, e: 2 })); }
        W.hideTop.push(W.add(K.merge(L), W.mat, { wide: true, refl: true }));
        // קרון: גוף עגול, חלונות מוארים, פס צבע
        function wagon(nose) { var q = [], r0 = []; for (var k = 0; k <= 14; k++) { var t = k / 14, x = -5.2 + t * 10.4, tip = nose ? Math.max(0, (x - 2.6) / 2.6) : 0, w = 1.32 * (1 - tip * tip * 0.55), h = 2.7 * (1 - tip * tip * 0.45), row = []; for (var j = 0; j <= 20; j++) { var an = j / 20 * TAU, cs = Math.cos(an), sn = Math.sin(an); row.push([x, 0.25 + h / 2 + Math.sign(sn) * Math.pow(Math.abs(sn), 0.42) * h / 2, Math.sign(cs) * Math.pow(Math.abs(cs), 0.42) * w]); } r0.push(row); }
          q.push(K.P(K.grid(r0, { wrap: true }), '#dfe3f2', 0, 0, 0, { r: 0.25, m: 0.3 }), K.P(K.sph(1, 14), '#dfe3f2', -5.2, 1.6, 0, { s: [0.05, 1.3, 1.28], r: 0.3 })); for (k = 0; k < 7; k++) [-1, 1].forEach(function (s) { q.push(K.P(K.box(1.05, 0.95, 0.06, 0.05), '#ffe7bd', -4.2 + k * 1.22, 1.95, s * 1.31, { e: 2.4 })); }); [-1, 1].forEach(function (s) { q.push(K.P(K.box(9.2, 0.13, 0.05, 0.02), PK, -0.4, 1.08, s * 1.335, { e: 3 })); }); if (nose) q.push(K.P(K.box(0.1, 0.16, 0.9, 0.04), '#eaf4ff', 5.08, 1.05, 0, { e: 9 }), K.P(K.sph(0.9, 14), '#0a0c14', 4.2, 1.9, 0, { s: [0.95, 0.62, 0.9], r: 0.06, m: 0.5 })); return K.merge(q); }
        var g0 = wagon(false), g1 = wagon(true), cars = [0, 1, 2, 3].map(function (k) { var m = new T.Mesh(k ? g0 : g1, W.mat); m.layers.enable(1); m.castShadow = true; scene.add(m); W.hideTop.push(m); return m; });
        function at(d) { d = ((d % n) + n) % n; var i = Math.floor(d), t = d - i, a = C0[i], b = C0[(i + 1) % n]; return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; } var per = 0; for (i = 0; i < n; i++) per += Math.hypot(C0[(i + 1) % n][0] - C0[i][0], C0[(i + 1) % n][1] - C0[i][1]); var um = n / per;
        W.tick.push(function (t) { cars.forEach(function (m, k) { var d = (t * 17 - k * 10.9) * um, a = at(d + 3.4 * um), b = at(d - 3.4 * um); m.position.set((a[0] + b[0]) / 2, H0 + 0.5, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(a[1] - b[1], a[0] - b[0]); }); });
      });

      /* ── ציוני דרך: גלגל ענק, הולוגרמה של GM, אלומות אור בשמיים ── */
      W.steps.push(function () {
        var fx = 86, fz = -128, R = 25, far = [[bb.x1 + 62, bb.cy + 8], [bb.cx - 10, bb.y0 - 66], [bb.x0 - 66, bb.cy]], c = far[0], sp = [], i, a; for (i = 0; i < far.length; i++) if (W.free(far[i][0], far[i][1], 12)) { c = far[i]; break; } fx = c[0]; fz = c[1]; W.claim(fx, fz, 26);
        [-1.6, 1.6].forEach(function (z) { sp.push(K.P(K.tor(R, 0.24, 6, 72), '#d9dcf0', 0, 0, z, { r: 0.4, m: 0.6 }), K.P(K.tor(R - 2.4, 0.13, 5, 72), '#d9dcf0', 0, 0, z, { r: 0.4, m: 0.6 })); for (i = 0; i < 20; i++) { var a = i / 20 * TAU; sp.push(K.P(K.box(R, 0.10, 0.10, 0), '#9a9fc0', Math.cos(a) * R / 2, Math.sin(a) * R / 2, z * 0.8, { rz: a, r: 0.4 }), K.P(K.box(R * 0.86, 0.09, 0.09, 0), [PK, CY, VI, AM][i % 4], Math.cos(a) * R * 0.52, Math.sin(a) * R * 0.52, z * 1.02, { rz: a, e: 3.2 })); } }); for (i = 0; i < 120; i++) { a = i / 120 * TAU; sp.push(K.P(K.box(0.42, 0.42, 0.42, 0), i % 3 ? '#ffe2a8' : PK, Math.cos(a) * R, Math.sin(a) * R, 1.9, { e: 5 })); }
        var wh = new T.Mesh(K.merge(sp), W.mat), ho = new T.Group(); ho.add(wh); var cb = K.merge([K.P(K.lathe([[0, -1.4], [1.0, -1.3], [1.35, -0.5], [1.35, 0], [1.2, 0.05]], 14), '#ffffff', 0, 0, 0, { r: 0.35 }), K.P(K.lathe([[1.4, 1.25], [0.9, 1.75], [0, 1.95]], 14), '#ffffff', 0, 0, 0, { r: 0.35 }), K.P(K.cyl(0.05, 0.05, 1.6, 5), '#ccd', 1.15, 0.6, 0, {}), K.P(K.cyl(0.05, 0.05, 1.6, 5), '#ccd', -1.15, 0.6, 0, {}), K.P(K.sph(0.3, 8), '#ffd9a0', 0, 0.9, 0, { e: 4 })]), cabs = [];
        for (i = 0; i < 20; i++) { var m = new T.Mesh(cb, new T.MeshStandardMaterial({ vertexColors: true, color: [PK, CY, AM, VI, GR][i % 5], roughness: 0.4, emissive: [PK, CY, AM, VI, GR][i % 5], emissiveIntensity: 0.25 })); ho.add(m); cabs.push(m); }
        var legs = []; [-3, 3].forEach(function (z) { [-1, 1].forEach(function (s) { legs.push(K.P(K.tube([[s * 13, 0, z * 1.7], [0, R + 4, z]], 0.5, 8), '#6a6e8c', 0, 0, 0, { r: 0.5, m: 0.4 })); }); }); legs.push(K.P(K.cyl(1.5, 1.5, 7.4, 16), '#3a3d52', 0, R + 4, 0, { rx: Math.PI / 2 }), K.P(K.box(32, 1.6, 17, 0.2), '#3a3d52', 0, 0.6, 0, {}));
        ho.position.y = R + 4; var top = new T.Group(); top.add(ho, new T.Mesh(K.merge(legs), W.mat)); top.position.set(fx, 0, fz); top.rotation.y = Math.atan2(bb.cx - fx, bb.cy - fz); scene.add(top); W.hideTop.push(top); top.traverse(function (o) { o.layers.enable(1); });
        W.tick.push(function (t) { wh.rotation.z = t * 0.085; cabs.forEach(function (m, i) { var a = i / 20 * TAU + t * 0.085; m.position.set(Math.cos(a) * R, Math.sin(a) * R - 1.2, 0); }); });
        // הולוגרמה מסתובבת
        { var hp = K.P, cup = [hp(K.lathe([[0, -5.4], [2.7, -5.4], [2.7, -4.5], [1.2, -4.0], [0.6, -3.2], [0.6, -1.9], [1.5, -1.2], [2.9, 0.3], [3.4, 2.4], [3.6, 5], [3.2, 5], [2.6, 1.6], [0, -0.6]], 40), '#ffffff', 0, 0, 0, {})].concat([-1, 1].map(function (s) { return hp(K.tor(1.7, 0.3, 8, 26, Math.PI * 1.1), '#ffffff', s * 3.3, 2.5, 0, { rz: s > 0 ? -Math.PI * 0.55 : Math.PI * 0.45 }); })), hg = K.merge(cup), hm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: G.time, a: { value: new T.Color(PK) }, b: { value: new T.Color(CY) } }, vertexShader: 'varying vec3 p,n,e;uniform float uT;void main(){p=position;vec3 q=position;q.x+=step(.985,sin(uT*3.+position.y*.8))*.5*sin(uT*60.);vec4 m=modelViewMatrix*vec4(q,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 p,n,e;uniform float uT;uniform vec3 a,b;void main(){float f=1.-abs(dot(normalize(n),normalize(e)));float l=.55+.45*sin(p.y*9.-uT*5.);float w=smoothstep(.0,.06,fract(p.y*.07-uT*.22));gl_FragColor=vec4(mix(a,b,clamp(p.y/11.+.5,0.,1.))*(.22+1.5*pow(f,1.6))*(.5+.5*l)*(.55+.45*w)*1.1,1.);}' }), hs = [[84, -26], [70, -124], [bb.cx, bb.cy]], h0 = null; for (i = 0; i < hs.length && !h0; i++) if (W.free(hs[i][0], hs[i][1], 6)) h0 = hs[i];
          if (h0) { var hh = new T.Mesh(hg, hm); hh.position.set(h0[0], 23, h0[1]); hh.renderOrder = 57; hh.layers.enable(1); scene.add(hh); W.hideTop.push(hh); W.tick.push(function (t) { hh.rotation.y = t * 0.55; hh.position.y = 23 + Math.sin(t * 0.8) * 0.6; }); W.light(h0[0], h0[1], 22, VI, 0.4);
            var ped = new T.Mesh(K.merge([K.P(K.lathe([[0, 0], [5.4, 0], [5.4, 0.5], [4.6, 0.9], [3.2, 1.2], [3.0, 2.6], [2.2, 3.0], [0, 3.0]], 6), '#2a2c3c', 0, 0, 0, { r: 0.5, m: 0.4 }), K.P(K.tor(4.9, 0.09, 6, 48), CY, 0, 0.86, 0, { rx: Math.PI / 2, e: 3.5 }), K.P(K.cyl(2.0, 2.0, 0.08, 24), '#bff2ff', 0, 3.02, 0, { e: 4 })]), W.mat); ped.position.set(h0[0], 0, h0[1]); ped.layers.enable(1); scene.add(ped);
            var beam = new T.Mesh(K.lathe([[1.8, 3], [8.5, 30]], 32), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: G.time }, vertexShader: 'varying vec3 p,n,e;void main(){p=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 p,n,e;uniform float uT;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),1.5);float a=atan(p.z,p.x);gl_FragColor=vec4(vec3(.25,.55,1.)*f*(.7+.3*sin(a*24.+uT))*smoothstep(30.,4.,p.y)*.13,1.);}' })); beam.position.set(h0[0], 0, h0[1]); beam.renderOrder = 56; scene.add(beam); W.hideTop.push(beam); } }
        var bg = K.lathe([[0.8, 0], [11, 190]], 20), bm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying float h,f;void main(){h=position.y/190.;vec4 m=modelViewMatrix*vec4(position,1.);f=pow(abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))),2.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float h,f;void main(){gl_FragColor=vec4(vec3(.62,.66,1.)*f*pow(1.-h,1.6)*.16,1.);}' });
        [[-150, -60, 0], [270, -190, 2], [60, 90, 4], [120, -290, 1]].forEach(function (q) { var m = new T.Mesh(bg, bm); m.position.set(q[0], 22, q[1]); m.renderOrder = 52; m.frustumCulled = false; scene.add(m); W.hideTop.push(m); W.tick.push(function (t) { m.rotation.set(0.42 * Math.sin(t * 0.21 + q[2]), 0, 0.42 * Math.cos(t * 0.17 + q[2] * 2)); }); });
        // נורות אדומות על הגגות
        if (blink.length) { var rb = K.inst(K.merge([K.P(K.sph(0.32, 8), RD, 0, 0, 0, { e: 6 })]), G.patch(new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), { key: 'blink', vp: 'varying float bs;', v: 'bs=fract(instanceMatrix[3].x*.37);', fp: 'varying float bs;', map: 'diffuseColor.rgb=vec3(6.,.25,.2)*(.12+.88*step(.5,fract(uT*.55+bs)));' }), blink.map(function (b) { return [b[0], b[1], b[2], 0, 1]; }), { cast: false, recv: false }); scene.add(rb); W.hideTop.push(rb); }
      });

      /* ── קיצור הדרך: לוחות פלדה, פסי אזהרה ── */
      W.steps.push(function () {
        W.tex.plate = G.bake(V, 'vec2 q=u*vec2(2.,4.);vec2 id=floor(q),f=fract(q);float r=h21(mod(id,vec2(2.,4.))+5.);vec2 e=min(f,1.-f);float gp=smoothstep(.0,.02,min(e.x,e.y));vec2 d=u*vec2(40.,40.);vec2 di=floor(d),df=fract(d)-.5;float o=mod(di.x+di.y,2.);df=o>.5?df:df.yx;float dm=smoothstep(.36,.28,length(df*vec2(1.,3.2)));float a=fbm(u*8.,8.);col=mix(vec3(.02),mix(vec3(.12,.125,.14),vec3(.20,.20,.22),r)*(.6+.7*a),gp);col=mix(col,vec3(.16,.08,.04),smoothstep(.55,.8,a)*.5*gp);h=gp*.5+dm*.35;ro=mix(.9,.38+.4*a,gp);me=.75*gp;', { bump: 1.5 });
        var m = W.ground(W.tex.plate, 4, { key: 'plate', wet: 0.7, tint: '#c3c7de', po: 1, u: { uW: { value: W.SW2 } }, fp: 'uniform float uW;', map: 'float hz=step(.5,fract((vRd.x+vRd.y)*.9));float ed=smoothstep(uW-.55,uW-.5,abs(vRd.x));tc=mix(tc,mix(vec3(.012),vec3(.95,.55,.02),hz)*(.6+.5*bigN),ed);' });
        var n = W.SHN = TK.SH.length, i0 = 0, a = -1, b = -1, i; for (i = 0; i < n; i++) { var q = W.stUV(TK.SH[i][0], TK.SH[i][1]); if (Math.abs(q[0]) < st.len / 2 + 0.35) { if (a < 0) a = i; b = i; } }
        [[i0, a], [b, n - 1]].forEach(function (r) { if (r[1] - r[0] > 1) W.add(W.strip(true, [[-W.SW2, 0.075], [W.SW2, 0.075]], r[0], r[1]), m, { cast: false, wide: true }); });
      });
    },
  };
})();
