/* ============================================================
   1v1: הרובוטים. אותם שני רובוטים בבלוקים הנופלים ובארבע בשורה.
   G.robots(הזירה, חומרים { gloss, led }, { ring }) מוסיף את הבנייה לשלבים של הזירה ומחזיר { bots, parts, pose }.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx || !D.gfx.arena) return;
  var G = D.gfx, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, smooth = G.smooth, R = G.R, sin = Math.sin, cos = Math.cos, exp = Math.exp;

  G.robots = function (A, mats, q0) {
    var T = A.T, V = A.V, K = A.K, P = K.P, scene = A.scene, B = A.steps, lo = A.lo, tex = {}, bots = []; q0 = q0 || {};
    /* ═════════ הרובוטים ═════════ הכול בנוי בקוד: קסדה עם מסך פנים, תרמיל עם הסימן של השחקן, כפפות גדולות ואנטנה קפיצית. גובה בערך 1 */
    function star(r, q) { var p = []; for (var i = 0; i < 10; i++) { var a = i * PI / 5 + PI / 2, k = i % 2 ? r * q : r; p.push([cos(a) * k, sin(a) * k]); } return p; }
    B.push(function () {                                        // הבעות: 0 רגיל · 1 מצמוץ · 2 שמח · 3 מאמץ · 4 מסוחרר · 5 מבוהל · 6 עצוב · 7 נחוש
      var n = lo ? 128 : 256, g = A.canvas(n * 4, n * 2), i; g.fillStyle = '#000'; g.fillRect(0, 0, n * 4, n * 2); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
      function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x - w / 2 + r, y - h / 2); g.arcTo(x + w / 2, y - h / 2, x + w / 2, y + h / 2, r); g.arcTo(x + w / 2, y + h / 2, x - w / 2, y + h / 2, r); g.arcTo(x - w / 2, y + h / 2, x - w / 2, y - h / 2, r); g.arcTo(x - w / 2, y - h / 2, x + w / 2, y - h / 2, r); g.fill(); }
      function ln(p, w) { g.lineWidth = w; g.beginPath(); p.forEach(function (q, j) { if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); }
      function arc(x, y, r, a, b, w) { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }
      var F = [function (s) { rr(s * 58, -8, 40, 84, 20); }, function (s) { rr(s * 58, 2, 56, 13, 6); }, function (s) { arc(s * 58, 18, 32, PI * 1.12, PI * 1.88, 17); if (s > 0) { g.beginPath(); g.arc(0, 26, 34, 0.12, PI - 0.12); g.closePath(); g.fill(); } }, function (s) { ln([[s * 84, -36], [s * 38, -6], [s * 84, 24]], 17); if (s > 0) ln([[-26, 58], [-9, 48], [9, 58], [26, 48]], 11); },
        function (s) { ln([[s * 58 - 27, -35], [s * 58 + 27, 19]], 16); ln([[s * 58 + 27, -35], [s * 58 - 27, 19]], 16); if (s > 0) { g.lineWidth = 10; g.beginPath(); for (var j = -34; j <= 34; j += 4) { var y = 58 + sin(j / 9) * 7; if (j < -33) g.moveTo(j, y); else g.lineTo(j, y); } g.stroke(); } }, function (s) { arc(s * 58, -12, 35, 0, TAU, 13); g.beginPath(); g.arc(s * 58, -10, 11, 0, TAU); g.fill(); if (s > 0) { g.beginPath(); g.ellipse(0, 58, 15, 20, 0, 0, TAU); g.fill(); } },
        function (s) { g.save(); g.translate(s * 58, 2); g.rotate(s * 0.42); rr(0, 0, 58, 17, 8); g.restore(); if (s > 0) arc(0, 78, 30, PI * 1.2, PI * 1.8, 12); }, function (s) { g.save(); g.beginPath(); g.moveTo(s * 18, -44); g.lineTo(s * 100, -72); g.lineTo(s * 100, 60); g.lineTo(s * 18, 60); g.closePath(); g.clip(); rr(s * 58, -8, 44, 84, 20); g.restore(); if (s > 0) rr(0, 58, 44, 11, 5); }];
      F.forEach(function (f, c) { g.save(); g.translate((c % 4 + 0.5) * n, (Math.floor(c / 4) + 0.5) * n); g.scale(n / 256, n / 256); f(-1); f(1); g.restore(); }); tex.face = A.tex(g, { data: true, noFlip: true });
    });
    // החלקים, בקואורדינטות של כל מפרק. det = כמה עגול
    function parts(col, det, who) {
      var IV = '#f3efe6', DK = '#24222f', GR = '#6d7084', Q = { body: [], head: [], up: [], fore: [], leg: [], bodyL: [], headL: [], foreL: [], legL: [] }, n = det ? 26 : 12, b = det ? 4 : 1;
      var tor = K.lathe([[0, 0.205], [0.095, 0.205], [0.15, 0.25], [0.178, 0.33], [0.172, 0.42], [0.135, 0.495], [0.085, 0.52], [0, 0.52]], n);
      Q.body.push(P(tor, col, 0, 0, 0, { s: [1, 1, 0.86], r: 0.3 }), P(K.tor(0.152, 0.022, 6, n), DK, 0, 0.252, 0, { rx: PI / 2, s: [1, 1, 1], r: 0.5, m: 0.4 }), P(K.cyl(0.082, 0.076, 0.05, n, 0.008), DK, 0, 0.53, 0, { r: 0.45, m: 0.5 }), P(K.box(0.17, 0.13, 0.05, 0.022, b), IV, 0, 0.385, 0.128, { r: 0.38, rx: -0.1 }), P(K.sph(0.115, n), DK, 0, 0.225, 0, { s: [1, 0.7, 0.86], r: 0.6 }));
      Q.body.push(P(K.box(0.235, 0.225, 0.115, 0.04, b), IV, 0, 0.405, -0.178, { r: 0.36 }), P(K.box(0.25, 0.05, 0.1, 0.02, b), col, 0, 0.405, -0.18, { r: 0.3 })); [-1, 1].forEach(function (s) { Q.body.push(P(K.lathe([[0.024, 0.05], [0.034, 0.03], [0.04, -0.04], [0.028, -0.04], [0.02, 0]], det ? 14 : 8), GR, s * 0.062, 0.27, -0.185, { r: 0.35, m: 0.9 }), P(K.sph(0.066, det ? 18 : 10), col, s * 0.192, 0.452, 0, { r: 0.3 })); Q.bodyL.push(P(K.box(0.02, 0.1, 0.01, 0.004), '#ffffff', s * 0.095, 0.405, -0.236, { e: 1.6 })); });
      // על התרמיל: הסימן של השחקן. אצל GalGM אין אותיות על הדמות, רק שני פסי אור
      if (det && A.isGM(who)) Q.bodyL.push(P(K.box(0.13, 0.02, 0.014, 0.006), '#ffffff', 0, 0.45, -0.236, { e: 1.5 }), P(K.box(0.075, 0.02, 0.014, 0.006), '#ffffff', 0, 0.41, -0.236, { e: 1.5 }));
      else if (det) A.emblem(who, 0.082, 0.016, '#ffffff', 0, 0.408, -0.238, { ry: PI, e: 1.7 }).forEach(function (q) { Q.bodyL.push(q); });
      Q.bodyL.push(P(K.extrude([[-0.045, 0.026], [0.03, 0.026], [0.045, 0.01], [0.045, -0.026], [-0.03, -0.026], [-0.045, -0.01]], 0.012), '#ffffff', 0, 0.392, 0.156, { rx: -0.1, e: 1.5 }));
      // ראש: 0,0 = הצוואר
      Q.head.push(P(K.box(0.44, 0.335, 0.4, 0.135, det ? 6 : 2), col, 0, 0.195, 0, { r: 0.26 }), P(K.box(0.37, 0.09, 0.34, 0.044, b), DK, 0, 0.045, 0, { r: 0.5, m: 0.3 }), P(K.box(0.085, 0.03, 0.34, 0.014, b), IV, 0, 0.357, -0.01, { r: 0.35 }), P(K.box(0.352, 0.225, 0.07, 0.034, b), IV, 0, 0.19, 0.171, { r: 0.35 }), P(K.box(0.318, 0.19, 0.05, 0.024, b), '#07060f', 0, 0.19, 0.192, { r: 0.07 }));
      [-1, 1].forEach(function (s) { Q.head.push(P(K.cyl(0.092, 0.08, 0.055, n, 0.014), IV, s * 0.232, 0.19, 0, { rz: -s * PI / 2, r: 0.36 }), P(K.cyl(0.045, 0.04, 0.03, det ? 16 : 8, 0.008), col, s * 0.264, 0.19, 0, { rz: -s * PI / 2, r: 0.3 })); Q.headL.push(P(K.tor(0.062, 0.0095, 6, det ? 22 : 10), '#ffffff', s * 0.262, 0.19, 0, { ry: PI / 2, e: 1.9 })); });
      Q.head.push(P(K.cyl(0.034, 0.026, 0.03, 12, 0.006), DK, 0.1, 0.372, -0.06, { r: 0.4, m: 0.5 }));
      // יד: 0,0 = הכתף, ואז המרפק
      Q.up.push(P(K.tube([[0, 0, 0], [0, -0.07, 0], [0, -0.135, 0]], 0.033, 10), DK, 0, 0, 0, { r: 0.6 })); if (det) [0.05, 0.08, 0.11].forEach(function (y) { Q.up.push(P(K.tor(0.034, 0.007, 5, 14), GR, 0, -y, 0, { rx: PI / 2, r: 0.4, m: 0.7 })); });
      Q.fore.push(P(K.sph(0.043, det ? 14 : 8), GR, 0, 0, 0, { r: 0.35, m: 0.8 }), P(K.cyl(0.066, 0.046, 0.115, det ? 18 : 9, 0.012), IV, 0, -0.07, 0, { r: 0.36 }), P(K.box(0.142, 0.13, 0.13, 0.055, det ? 4 : 2), col, 0, -0.182, 0.004, { r: 0.42 }), P(K.sph(0.038, 10), col, 0, -0.165, 0.074, { s: [0.9, 1.25, 1], r: 0.42 }), P(K.box(0.146, 0.022, 0.134, 0.01), DK, 0, -0.128, 0.002, { r: 0.6 })); Q.foreL.push(P(K.tor(0.064, 0.008, 5, det ? 20 : 9), '#ffffff', 0, -0.108, 0, { rx: PI / 2, e: 1.6 }));
      // רגל: 0,0 = הירך
      Q.leg.push(P(K.tube([[0, 0.02, 0], [0, -0.07, 0.004], [0, -0.15, 0]], 0.042, 10), DK, 0, 0, 0, { r: 0.6 }), P(K.box(0.142, 0.115, 0.225, 0.048, b), IV, 0, -0.178, 0.026, { r: 0.4 }), P(K.box(0.146, 0.06, 0.1, 0.03, b), col, 0, -0.176, 0.094, { r: 0.35 }), P(K.box(0.15, 0.032, 0.235, 0.014), DK, 0, -0.23, 0.026, { r: 0.7 })); Q.legL.push(P(K.box(0.151, 0.012, 0.12, 0.004), '#ffffff', 0, -0.2, 0.01, { e: 1.2 }));
      return Q;
    }
    [0, 1].forEach(function (k) { B.push(function () {
      var col = A.cols[k], Q = parts(col, !lo, k), g = new T.Group(), b = { g: g, k: k, x: 0, z: k ? -3 : 3, y: 0, face: k ? 0 : PI, want: k ? 0 : PI, ph: 0, run: 0, push: -1e9, down: 0, fallT: 0, exp: 0, blink: 0, sq: 0, sqv: 0, an: [0, 0], av: [0, 0], w: {}, col: col, led: new T.Color(col).lerp(new T.Color('#ffffff'), 0.35), sp: 0, foot: 0, hop: 0, hopv: 0 };
      function node(to, x, y, z) { var n = new T.Group(); n.position.set(x, y, z); to.add(n); return n; }
      function put(l, led, to) { A.add(K.merge(l), mats.gloss, { to: to }); if (led && led.length) { var m = A.add(K.merge(led), b.lm, { to: to, cast: false, recv: false }); m.renderOrder = 2; } }
      b.lm = mats.led.clone(); b.lm.onBeforeCompile = mats.led.onBeforeCompile; b.lm.customProgramCacheKey = mats.led.customProgramCacheKey; b.lm.color = b.led;
      b.body = node(g, 0, 0, 0); b.tilt = node(b.body, 0, 0.26, 0); b.rig = node(b.tilt, 0, -0.26, 0); b.tor = node(b.rig, 0, 0, 0); put(Q.body, Q.bodyL, b.tor); b.head = node(b.tor, 0, 0.535, 0); put(Q.head, Q.headL, b.head);
      b.legs = [-1, 1].map(function (s) { var l = node(b.rig, s * 0.088, 0.25, 0); put(Q.leg, Q.legL, l); return l; }); b.arms = [-1, 1].map(function (s) { var a = node(b.tor, s * 0.205, 0.45, 0), e; put(Q.up, null, a); e = node(a, 0, -0.14, 0); put(Q.fore, Q.foreL, e); a.fore = e; a.s = s; return a; });
      // הפנים
      b.fu = { t: { value: tex.face }, c: { value: 0 }, k: { value: b.led }, lk: { value: new T.Vector2() }, a: { value: 1 } }; var fm = new T.Mesh(new T.PlaneGeometry(0.262, 0.165), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: T.AdditiveBlending, uniforms: b.fu, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float c,a;uniform vec3 k;uniform vec2 lk;void main(){vec2 p=(u-.5)*vec2(1.18,.80)-lk;if(abs(p.x)>.49||abs(p.y)>.49)discard;vec2 q=vec2(p.x+.5,.5-p.y);float m=texture2D(t,(vec2(mod(c,4.),floor(c/4.))+q)/vec2(4.,2.)).r;float s=.86+.14*step(.5,fract(u.y*22.));gl_FragColor=vec4(mix(k,vec3(1.),.45)*m*1.75*s*a,1.);}' })); fm.position.set(0, 0.19, 0.2185); fm.renderOrder = 3; b.head.add(fm);
      // אנטנה עם כדור אור
      b.ant = node(b.head, 0.1, 0.385, -0.06); A.add(P(K.tube(K.curve([[0, 0, 0], [0.004, 0.05, -0.004], [0, 0.1, -0.016]], 6), 0.0085, 6), '#24222f', 0, 0, 0, { r: 0.4, m: 0.6 }), mats.gloss, { to: b.ant }); b.ball = A.add(P(K.sph(0.03, 12), '#ffffff', 0, 0.118, -0.018, { e: 2.6 }), b.lm, { to: b.ant, cast: false, recv: false });
      // טבעת על הרצפה: הצבע של השחקן, ואצלי גם כמה נשאר עד הדחיפה הבאה
      b.ru = { c: { value: new T.Color(col) }, f: { value: 1 }, p: { value: 0 }, a: { value: 1 } }; b.ring = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, uniforms: b.ru, vertexShader: 'varying vec2 q;void main(){q=(uv-.5)*1.1;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform vec3 c;uniform float f,p,a;void main(){float r=length(q),w=fwidth(r)+.004;float b=smoothstep(.272-w,.272+w,r)*smoothstep(.362+w,.362-w,r);float an=atan(q.x,-q.y)/6.2831853+.5;float on=step(an,f);float gl=exp(-pow((r-.317)*9.,2.))*.34;float al=(b*mix(.30,.98,on)+gl*on)*a;al+=smoothstep(.02,.0,abs(r-.317-p*.22))*(1.-p)*step(.001,p)*a;if(al<.004)discard;gl_FragColor=vec4(mix(c*1.12,vec3(1.),b*.12*on+p*.3*step(.001,p)),min(al,1.));}' })); b.ring.rotation.x = -PI / 2; b.ring.position.y = 0.014; b.ring.renderOrder = 1; if (q0.ring) scene.add(b.ring);
      // כוכבים מסתובבים כשמסוחרר
      b.stars = node(b.head, 0, 0.44, 0); b.stars.sc = 0; for (var i = 0; i < 4; i++) { var s2 = P(K.extrude(star(0.066, 0.46), 0.026, 0.007), '#ffcf3a', 0, 0, 0, { r: 0.25, m: 0.2, e: 0.5 }), st = A.add(s2, mats.gloss, { to: b.stars, recv: false }); st.position.set(cos(i * PI / 2) * 0.27, 0, sin(i * PI / 2) * 0.27); }
      scene.add(g); bots[k] = b;
    }); });

    /* תנועה: כל מצב הוא תנוחה, והם מתערבבים. S = { run, sp, push (0..1 או -1), down, fall (שניות או -1), win, scare, dir } */
    function lerpA(o, k, v, a) { o[k] = o[k] === undefined ? v : o[k] + (v - o[k]) * a; return o[k]; }
    function pose(b, dt, t, S) {
      var w = b.w, a = 1 - exp(-15 * dt), run = lerpA(w, 'run', S.fall >= 0 || S.down ? 0 : S.run, a), dn = lerpA(w, 'dn', S.down ? 1 : 0, 1 - exp(-(S.down ? 19 : 9) * dt)), fl = lerpA(w, 'fl', S.fall >= 0 ? 1 : 0, 1 - exp(-22 * dt)), wn = lerpA(w, 'wn', S.win || 0, 1 - exp(-8 * dt)), sc = lerpA(w, 'sc', S.scare || 0, a), ts = t / 1000, pu = S.push, pk = pu >= 0 ? (pu < 0.2 ? smooth(0, 0.2, pu) : 1 - smooth(0.45, 1, pu)) : 0;
      b.ph += dt * (S.sp || 0) * 6.1; var s = sin(b.ph), c = cos(b.ph), br = sin(ts * 2.3 + b.k * 2) * (1 - run), jmp = 0, spin = 0;
      if (wn > 0.01) { var q = (ts * 1.25 + b.k * 0.5) % 1; jmp = Math.max(0, sin(q * PI * 1.45)) * (q < 0.69 ? 1 : 0) * 0.42 * wn; spin = (Math.floor(ts * 1.25 + b.k * 0.5) % 3 === 2 ? G.ease(q / 0.69) * TAU : 0) * wn; }
      // מעיכה ומתיחה: קפיץ
      b.sqv += (-210 * b.sq - 15 * b.sqv) * dt; b.sq += b.sqv * dt; var sq = clamp(b.sq, -0.28, 0.28); b.body.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
      b.body.position.y = Math.abs(c) * 0.045 * run + jmp + dn * 0.02; b.body.rotation.y = spin;
      b.tilt.rotation.x = 0.20 * run * clamp((S.sp || 0) / 2.6, 0, 1.2) + pk * 0.34 - dn * 1.42 + fl * (-0.25 + sin(ts * 9) * 0.18) - wn * 0.06; b.tilt.rotation.z = s * 0.045 * run + fl * sin(ts * 7.3) * 0.3 + sc * sin(t / 26) * 0.035; b.tilt.position.y = 0.26 - dn * 0.115; b.tilt.position.z = pk * 0.11;
      b.tor.rotation.y = s * 0.17 * run + wn * sin(ts * 7.8) * 0.18; b.tor.rotation.x = br * 0.012; b.tor.position.y = br * 0.006;
      b.head.rotation.set(-0.10 - run * 0.12 + dn * 0.5 + br * 0.025 - fl * 0.3 - wn * 0.12 - pk * 0.18, -b.tor.rotation.y * 0.8 + (S.look || 0) * (1 - run) + dn * sin(ts * 6) * 0.3, dn * sin(ts * 7.5) * 0.2 + sc * sin(t / 30) * 0.05);
      b.legs.forEach(function (l, i) { var q = i ? -1 : 1, sw = s * q; l.rotation.x = -sw * 0.92 * run + dn * (-0.5 + i * 0.32) + fl * sin(ts * 25 + i * 2.6) * 0.95 - pk * (i ? 0.62 : -0.5) + jmp * (i ? -1.2 : 0.7); l.rotation.z = (i ? 1 : -1) * (0.03 + dn * 0.28 + jmp * 0.35); l.position.y = 0.25 + Math.max(0, c * q) * 0.055 * run; });
      b.arms.forEach(function (m, i) {
        var q = i ? -1 : 1, sd = m.s, sw = s * q, x = sw * 0.95 * run - 0.08 + br * 0.03, z = sd * (0.27 + br * 0.03 + run * 0.06), e = -0.36 - run * 0.95 + br * 0.04;
        x = mix(x, -1.62, pk); z = mix(z, sd * 0.03, pk); e = mix(e, -0.05, pk);
        x = mix(x, -0.35, dn); z = mix(z, sd * 1.45, dn); e = mix(e, -0.35 + sin(ts * 9 + i) * 0.2, dn);
        x = mix(x, -0.5, sc * (1 - run) * (1 - dn)); z = mix(z, sd * 0.75, sc * (1 - run) * (1 - dn));
        x = mix(x, sin(ts * 23 + i * 2) * 0.55, fl); z = mix(z, sd * (2.35 + sin(ts * 27 + i * 1.7) * 0.55), fl); e = mix(e, -0.35, fl);
        x = mix(x, -0.15 + sin(ts * 7.8 + i * 2.4) * 0.2, wn); z = mix(z, sd * (2.55 + sin(ts * 15.7 + i) * 0.24), wn); e = mix(e, -0.3 - sin(ts * 7.8 + i) * 0.2, wn);
        m.rotation.set(x, 0, z); m.fore.rotation.x = e;
      });
      // יושב · חושב (יד על הסנטר) · מוחא כפיים · יד על הפנים · מצביע
      var st = lerpA(w, 'si', S.sit || 0, 1 - exp(-9 * dt)), th = lerpA(w, 'th', S.think || 0, 1 - exp(-7 * dt)), cp = lerpA(w, 'cp', S.clap || 0, 1 - exp(-10 * dt)), pm = lerpA(w, 'pm', S.palm || 0, 1 - exp(-7 * dt)), pt = lerpA(w, 'pt', S.point || 0, 1 - exp(-16 * dt));
      if (st > 0.003) b.legs.forEach(function (l, i) { l.rotation.x = mix(l.rotation.x, -1.42 + sin(ts * 1.7 + i * 2.1 + b.k) * 0.13, st); l.rotation.z = mix(l.rotation.z, (i ? 1 : -1) * 0.17, st); });
      if (st + th + cp + pm + pt > 0.003) b.arms.forEach(function (m, i) {
        var sd = m.s, x = m.rotation.x, z = m.rotation.z, e = m.fore.rotation.x, cl = Math.abs(sin(ts * 9.5)); x = mix(x, -0.62 + br * 0.03, st * (1 - wn)); z = mix(z, sd * 0.12, st * (1 - wn)); e = mix(e, -0.72, st * (1 - wn));
        if (i) { x = mix(x, -0.92 + br * 0.03, th); z = mix(z, -sd * 0.34, th); e = mix(e, -1.88 + br * 0.05, th); x = mix(x, -1.5, pm); z = mix(z, -sd * 0.42, pm); e = mix(e, -1.95, pm); x = mix(x, -1.95, pt); z = mix(z, sd * 0.1, pt); e = mix(e, -0.12, pt); }
        x = mix(x, -1.12, cp); z = mix(z, -sd * (0.36 - cl * 0.42), cp); e = mix(e, -0.75, cp); m.rotation.set(x, 0, z); m.fore.rotation.x = e;
      });
      if (th > 0.003) { b.head.rotation.z += 0.13 * th + sin(ts * 0.9) * 0.03 * th; b.head.rotation.x += 0.05 * th; } if (pm > 0.003) b.head.rotation.x += 0.42 * pm; if (S.up) b.head.rotation.x -= S.up;
      // אנטנה קפיצית
      var ax = -(S.ax || 0) * 0.055, az = (S.az || 0) * 0.055; b.av[0] += ((ax - b.an[0]) * 260 - 9 * b.av[0]) * dt; b.av[1] += ((az - b.an[1]) * 260 - 9 * b.av[1]) * dt; b.an[0] += b.av[0] * dt; b.an[1] += b.av[1] * dt; b.ant.rotation.set(clamp(b.an[0], -0.9, 0.9), 0, clamp(b.an[1], -0.9, 0.9));
      b.stars.sc = lerpA(w, 'st', S.down ? 1 : 0, 1 - exp(-14 * dt)); b.stars.visible = b.stars.sc > 0.02; if (b.stars.visible) { b.stars.scale.setScalar(b.stars.sc); b.stars.rotation.set(0.12 * sin(ts * 3), ts * 4.6, 0); b.stars.children.forEach(function (o, i) { o.rotation.y = -ts * 9 + i; }); }
      // הבעה
      var f = S.fall >= 0 ? 5 : S.down ? 4 : pu >= 0 && pu < 0.8 ? 3 : S.win ? 2 : S.sad ? 6 : S.scare ? 5 : run > 0.5 ? 7 : 0; if (f === 0 || f === 7) { if (t > b.blink) { if (t > b.blink + 110) b.blink = t + R(1300, 4200); else f = 1; } } b.fu.c.value = f; b.fu.lk.value.set((S.look || 0) * 0.09 * (1 - run), 0);
    }
    return { bots: bots, parts: parts, star: star, pose: pose };
  };
})();
