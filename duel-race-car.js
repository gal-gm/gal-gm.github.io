/* ============================================================
   1v1 מירוץ: המכונית (דגם מקורי שנבנה בקוד: גוף, גלגלים, נהג, כנף, אורות, להבות, אגרוף ומגן).
   קדימה = x חיובי, למעלה = y, ימין = z. מידות במטרים. החוקים והפיזיקה לא כאן.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx) return;
  var G = D.gfx, TAU = Math.PI * 2, clamp = G.clamp;
  // חתכים לאורך הגוף, מהזנב לאף: [x, [z, y] × 7] מהסף התחתון ועד הקו האמצעי למעלה
  var SEC = [
    [-1.50, [0.56, 0.44], [0.70, 0.47], [0.79, 0.58], [0.78, 0.71], [0.66, 0.77], [0.34, 0.77], [0, 0.77]],
    [-1.40, [0.58, 0.34], [0.78, 0.38], [0.86, 0.56], [0.84, 0.80], [0.69, 0.87], [0.36, 0.83], [0, 0.82]],
    [-1.12, [0.60, 0.24], [0.80, 0.30], [0.89, 0.56], [0.87, 0.86], [0.70, 0.94], [0.38, 0.87], [0, 0.85]],
    [-0.80, [0.62, 0.18], [0.78, 0.24], [0.87, 0.52], [0.84, 0.84], [0.67, 0.92], [0.40, 0.87], [0, 0.86]],
    [-0.45, [0.66, 0.15], [0.80, 0.19], [0.78, 0.42], [0.76, 0.70], [0.60, 0.79], [0.44, 0.75], [0, 0.72]],
    [-0.20, [0.68, 0.15], [0.83, 0.19], [0.74, 0.38], [0.71, 0.62], [0.565, 0.715], [0.43, 0.56], [0, 0.46]],
    [0.12, [0.68, 0.15], [0.83, 0.19], [0.735, 0.37], [0.70, 0.59], [0.56, 0.69], [0.42, 0.50], [0, 0.42]],
    [0.38, [0.67, 0.15], [0.80, 0.19], [0.755, 0.38], [0.735, 0.60], [0.58, 0.69], [0.42, 0.62], [0, 0.60]],
    [0.62, [0.62, 0.16], [0.76, 0.22], [0.83, 0.46], [0.815, 0.735], [0.645, 0.805], [0.40, 0.665], [0, 0.665]],
    [0.92, [0.58, 0.18], [0.74, 0.26], [0.87, 0.48], [0.855, 0.79], [0.665, 0.855], [0.385, 0.615], [0, 0.60]],
    [1.18, [0.56, 0.16], [0.72, 0.21], [0.85, 0.40], [0.83, 0.685], [0.65, 0.745], [0.375, 0.54], [0, 0.52]],
    [1.38, [0.52, 0.14], [0.70, 0.17], [0.77, 0.28], [0.74, 0.44], [0.58, 0.50], [0.34, 0.435], [0, 0.42]],
    [1.52, [0.44, 0.14], [0.60, 0.16], [0.65, 0.22], [0.62, 0.30], [0.47, 0.345], [0.28, 0.33], [0, 0.32]],
    [1.58, [0.36, 0.16], [0.52, 0.17], [0.56, 0.205], [0.53, 0.245], [0.40, 0.27], [0.24, 0.27], [0, 0.265]],
  ];
  var AX = { fx: 0.92, rx: -0.90, fr: 0.35, rr: 0.38, z: 0.71, fw: 0.27, rw: 0.33 };      // צירים, רדיוס ורוחב הגלגלים
  var ARCH = [[AX.fx, 0.35, 0.425], [AX.rx, 0.38, 0.455]];
  function section(x) {                                       // חתך חלק בכל נקודה לאורך הגוף
    var i = 0, n = SEC.length; while (i < n - 2 && x > SEC[i + 1][0]) i++;
    var a = SEC[Math.max(0, i - 1)], b = SEC[i], c = SEC[i + 1], d = SEC[Math.min(n - 1, i + 2)], t = clamp((x - b[0]) / (c[0] - b[0]), 0, 1), out = [];
    // הרמיט עם שיפועים לפי המרחק האמיתי בין החתכים, כדי שלא יהיו גלים
    var h = c[0] - b[0], t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    for (var j = 1; j <= 7; j++) { var r = []; for (var k = 0; k < 2; k++) { var m0 = b === a ? (c[j][k] - b[j][k]) / h : (c[j][k] - a[j][k]) / (c[0] - a[0]), m1 = d === c ? (c[j][k] - b[j][k]) / h : (d[j][k] - b[j][k]) / (d[0] - b[0]); r.push(h00 * b[j][k] + h10 * h * m0 + h01 * c[j][k] + h11 * h * m1); } out.push(r); }
    return out;
  }
  function bodyGeo(K) {
    var xs = [], i, x; for (i = 0; i <= 84; i++) xs.push(-1.5 + 3.08 * i / 84);
    ARCH.forEach(function (a) { for (var k = 0; k <= 26; k++) xs.push(a[0] + a[2] * Math.cos(k / 26 * Math.PI)); });
    xs.sort(function (a, b) { return a - b; }); xs = xs.filter(function (v, k) { return !k || v - xs[k - 1] > 0.0035; });
    var rows = xs.map(function (x) {
      var c = section(x), lift = 0; ARCH.forEach(function (a) { var d = x - a[0]; if (Math.abs(d) < a[2]) lift = Math.max(lift, a[1] + Math.sqrt(a[2] * a[2] - d * d)); });
      // קשת הגלגל: השוליים התחתונים עולים מעל הגלגל
      if (lift) c = c.map(function (p, j) { return j < 4 && p[1] < lift ? [j < 2 ? Math.max(p[0], 0.70) : p[0], lift + j * 0.004] : p; });
      var P = K.curve(c, 23), row = []; P.forEach(function (p) { row.push([x, p[1], p[0]]); });
      for (var k = P.length - 2; k >= 0; k--) row.push([x, P[k][1], -P[k][0]]);
      return row;
    });
    // סוגרים את הזנב ואת האף
    var tail = rows[0], nose = rows[rows.length - 1], cy = 0.60, ny = 0.21;
    rows.unshift(tail.map(function (p) { return [-1.515, cy + (p[1] - cy) * 0.93, p[2] * 0.95]; })); rows.unshift(tail.map(function () { return [-1.515, cy, 0]; }));
    rows.push(nose.map(function (p) { return [1.592, ny + (p[1] - ny) * 0.6, p[2] * 0.82]; })); rows.push(nose.map(function () { return [1.592, ny, 0]; }));
    return K.grid(rows, { flip: true });
  }

  // צבע של רכב: אותו גוון של השחקן, עמוק ורווי יותר, כדי שהברק יבלוט
  function deep(T, col) { var c = new T.Color(col), h = {}; c.getHSL(h); return c.setHSL(h.h, Math.min(1, h.s * 1.06 + 0.04), h.l * 0.78); }
  G.deep = deep;
  /* הצביעה: צבע השחקן, פסים כהים אלכסוניים ופס מרוץ. הכול לפי המיקום על הגוף, אז הקווים חדים מכל מרחק */
  function livery(T, V, col, num, lm, wet) {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 210px GM, Arial Black, Arial'; g.fillText(num, 256, 392); g.fillText(num, 768, 392);        // המספר על מכסה המנוע ועל הדלתות
    var tx = new T.CanvasTexture(c); tx.anisotropy = 8; tx.generateMipmaps = true;
    var C = deep(T, col), dk = new T.Color('#0a0a11'), lt = new T.Color(col).lerp(new T.Color('#ffffff'), 0.88);
    var M = new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, side: T.DoubleSide });
    // בלילה: הפנסים והשלטים משתקפים ורצים על הצבע (קרן ההחזרה פוגשת את "תקרת" האורות מעל הכביש)
    var refl = lm ? lm.lit.emis + (wet ? '{vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz),vd=normalize(vWP-cameraPosition);float rm=pow(1.-clamp(-dot(vd,wn),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*(.16+.46*max(wn.y,0.)+.9*rm)+vec3(.55,.6,1.)*rm*.05;}{vec3 vd=normalize(vWP-cameraPosition),wn=normalize((vec4(clearcoatNormal,0.)*viewMatrix).xyz),r=reflect(vd,wn);float fz=.05+.95*pow(1.-clamp(-dot(vd,wn),0.,1.),4.);if(uLM.w>0.&&r.y>.03){vec2 p=vWP.xz+r.xz*(7.-vWP.y)/r.y;vec3 c=texture2D(tLM,(p-uLM.xy)*uLM.z).rgb;c*=c;totalEmissiveRadiance+=c*c*fz*26.*exp(-length(p-vWP.xz)*.022);}else if(r.y<=.03){vec2 p=vWP.xz+r.xz*min(vWP.y/max(-r.y,.02),30.);vec3 c=texture2D(tLM,(p-uLM.xy)*uLM.z).rgb;totalEmissiveRadiance+=c*c*fz*.9;}}' : '') : '';
    return G.patch(M, { key: 'paint' + (lm ? wet ? 'W' : 'L' : ''), u: Object.assign({ cA: { value: C }, cB: { value: dk }, cL: { value: lt }, tD: { value: tx } }, lm ? lm.lmU : {}), emis: refl,
      fp: (lm ? lm.lmGL : '') + 'uniform vec3 cA,cB,cL;uniform sampler2D tD;float pDk;float px1(float d){float w=fwidth(d)*.8+1e-5;return smoothstep(-w,w,d);}float ph(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453);}float dec(vec2 u,vec2 o){if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture2D(tD,o+u*.5).r;}',
      map: 'vec3 P=vOP;float az=abs(P.z);vec3 k=cA;' +
        // הצד התחתון כהה, עם גבול אלכסוני שעולה אחורה ופס בהיר דק מעליו
        'float e=P.y-(.315+.05*P.x);float z=P.x+.55+(P.y-.3)*1.1;float cut=max(e,0.);float lo=1.-px1(P.y-.27-.05*step(P.x,-.2));float wedge=px1(.17-abs(z*.55-.02))*px1(.74-P.y);' +
        'float sl=px1(.055-abs(P.x+.86-P.y*.9));float sd=px1(az-.60);k=mix(k,cB,max(lo,wedge*sd));k=mix(k,cL,px1(.022-abs(z*.55-.225))*sd*px1(.80-P.y)*(1.-lo));' +
        // פסי המרוץ באמצע
        'float top=px1(.36-az);float st=px1(.155-abs(P.z))*px1(az-.028);k=mix(k,cB,st*(1.-px1(abs(P.x+.02)-9.))*top);k=mix(k,cL,px1(.012-abs(az-.185))*top);' +
        // פנים תא הנהג
        'float inn=px1(P.x+.40)*px1(.44-P.x)*px1(.70-P.y)*px1(.47-az);k=mix(k,vec3(.012,.012,.018),inn);' +
        // מדבקות: GM על המכסה הקדמי, מספר בצדדים
        'float dc=0.;if(P.y>.40&&az<.30){dc=dec(vec2(.5-P.z/.52,1.-(P.x-.76)/.30),vec2(0.,.5));}k=mix(k,cL,dc*st);' +
        'if(az>.55){float s=sign(P.z);dc=dec(vec2(.5+s*(P.x-.13)/.56,(P.y-.315)/.30),vec2(.5,.5));k=mix(k,cL,dc);}' +
        // קווי פחחות: דלת, מכסה מנוע, מכסה אחורי, פתח דלק
        'float ln=0.;if(az>.5){float d1=abs(P.x+.36+.10*P.y),d2=abs(P.x-.50+.12*P.y);float dy=step(.215,P.y);ln=max((1.-px1(d1-.0035))*dy,(1.-px1(d2-.0035))*dy);ln=max(ln,(1.-px1(abs(P.y-.215)-.003))*step(-.38,P.x)*step(P.x,.48));}' +
        'else{ln=(1.-px1(abs(P.x-(.62-.05*az))-.0035))*step(az,.40);}ln=max(ln,(1.-px1(abs(P.x+.69-.04*az)-.0035))*step(.55,P.y));ln=max(ln,(1.-px1(abs(az-.405+.02*P.x)-.003))*step(.62,P.x)*step(P.x,1.46)*step(.3,P.y));' +
        'float fc=length(vec2(P.x+.60,az-.60));ln=max(ln,(1.-px1(abs(fc-.045)-.0035))*step(.6,P.y)*step(P.z,0.));k*=1.-.82*ln;' +
        'pDk=clamp(lo+wedge*sd+st*top+ln,0.,1.);diffuseColor.rgb=k;',
      rough: 'roughnessFactor=mix(.42,.55,pDk);', metal: 'metalnessFactor=mix(.42,.0,pDk);',
      normal: '{vec3 q=floor(vOP*420.);vec3 n3=vec3(ph(q),ph(q+7.),ph(q+13.))-.5;float dd=length(vViewPosition);normal=normalize(normal+n3*.16*(1.-pDk)*smoothstep(14.,3.,dd));}' });
  }

  function wheelGeo(K, r, w, col) {                           // צמיג, חישוק עם 5 זרועות כפולות, דיסק וקליפר. הציר = z
    var P = [], hw = w / 2, rr = r * 0.70, i;
    var tyre = K.lathe([[rr, -hw * 0.86], [r * 0.80, -hw], [r * 0.94, -hw * 0.97], [r * 0.995, -hw * 0.80], [r, -hw * 0.45], [r * 1.004, 0], [r, hw * 0.45], [r * 0.995, hw * 0.80], [r * 0.94, hw * 0.97], [r * 0.80, hw], [rr, hw * 0.86]], 40); tyre.rotateX(Math.PI / 2); P.push(K.P(tyre, '#17171b', 0, 0, 0, { r: 0.86 }));
    [-0.46, 0.46].forEach(function (s) { var gr = K.lathe([[r * 0.97, s * hw - 0.012], [r * 1.008, s * hw - 0.010], [r * 1.008, s * hw + 0.010], [r * 0.97, s * hw + 0.012]], 40); gr.rotateX(Math.PI / 2); P.push(K.P(gr, '#0b0b0d', 0, 0, 0, { r: 0.95 })); });
    var rim = K.lathe([[rr * 0.90, -hw * 0.80], [rr * 1.02, -hw * 0.88], [rr * 1.02, -hw * 0.80], [rr * 0.93, -hw * 0.62], [rr * 0.93, hw * 0.62], [rr * 1.02, hw * 0.80], [rr * 1.02, hw * 0.90], [rr * 0.93, hw * 0.86], [rr * 0.88, hw * 0.55]], 36); rim.rotateX(Math.PI / 2); P.push(K.P(rim, '#c9ccd8', 0, 0, 0, { r: 0.22, m: 1 }));
    var lip = K.tor(rr * 0.985, 0.0085, 6, 40); P.push(K.P(lip, col, 0, 0, hw * 0.90, { r: 0.3, m: 0.2 }));
    for (i = 0; i < 10; i++) { var a = (Math.floor(i / 2) + (i % 2 ? 0.13 : -0.13)) / 5 * TAU, sp = K.extrude([[0.035, -0.021], [rr * 0.95, -0.012], [rr * 0.95, 0.012], [0.035, 0.021]], 0.03, 0.006); sp.rotateZ(a); P.push(K.P(sp, '#3a3d4a', 0, 0, hw * 0.66, { r: 0.28, m: 0.95 })); }
    var hub = K.cyl(0.058, 0.046, 0.06, 18, 0.01); hub.rotateX(Math.PI / 2); P.push(K.P(hub, col, 0, 0, hw * 0.74, { r: 0.3, m: 0.3 }));
    var disc = K.cyl(rr * 0.72, rr * 0.72, 0.026, 30, 0.004); disc.rotateX(Math.PI / 2); P.push(K.P(disc, '#8b8d97', 0, 0, hw * 0.12, { r: 0.35, m: 1 }));
    return K.merge(P);
  }

  function driver(K, T, V, col, mat) {                        // נהג: קסדה עם משקף, חליפה, ידיים על ההגה
    var g = new T.Group(), suit = '#1b1c26', C2 = '#f1f1ee', body = [], head = [], A0 = deep(T, col);
    body.push(K.P(K.sph(1, 20), suit, -0.02, 0.66, 0, { s: [0.20, 0.27, 0.285], r: 0.85 }));
    body.push(K.P(K.box(0.05, 0.34, 0.075, 0.02), col, 0.168, 0.70, 0.10, { rz: 0.22, r: 0.7 }), K.P(K.box(0.05, 0.34, 0.075, 0.02), col, 0.168, 0.70, -0.10, { rz: 0.22, r: 0.7 }));
    body.push(K.P(K.box(0.24, 0.05, 0.34, 0.024, 2), '#2a2c38', -0.05, 0.87, 0, { r: 0.4 }));      // תומך צוואר
    [-1, 1].forEach(function (s) {
      var a = K.curve([[-0.02, 0.80, s * 0.25], [0.12, 0.66, s * 0.335], [0.27, 0.66, s * 0.25], [0.40, 0.715, s * 0.155]], 12); body.push(K.P(K.tube(a, function (t) { return 0.074 - t * 0.026; }, 10), suit, 0, 0, 0, { r: 0.85 }));
      body.push(K.P(K.sph(0.055, 12), col, 0.42, 0.72, s * 0.15, { s: [1.05, 0.9, 1], r: 0.6 }));
    });
    var wheel = K.tor(0.155, 0.02, 8, 26); wheel.rotateY(Math.PI / 2); wheel.rotateZ(0.32); body.push(K.P(wheel, '#121218', 0.44, 0.70, 0, { r: 0.6 }));
    head.push(K.P(K.sph(0.212, 28), A0, 0, 0, 0, { s: [1.10, 1.02, 0.97], r: 0.2, m: 0.1 }));
    head.push(K.P(K.box(0.15, 0.115, 0.27, 0.05, 3), A0, 0.135, -0.105, 0, { r: 0.24, m: 0.1 }));                               // סנטר הקסדה
    head.push(K.P(K.box(0.05, 0.028, 0.15, 0.01), '#14141c', 0.205, -0.115, 0, { r: 0.5 }));
    var vis = new T.SphereGeometry(0.2185, 26, 12, Math.PI * 0.68, Math.PI * 0.64, Math.PI * 0.34, Math.PI * 0.225); head.push(K.P(vis, '#0b0d16', 0.004, 0, 0, { s: [1.10, 1.02, 0.97], r: 0.05, m: 0.6 }));
    var br = new T.SphereGeometry(0.222, 26, 3, Math.PI * 0.66, Math.PI * 0.68, Math.PI * 0.305, Math.PI * 0.035); head.push(K.P(br, C2, 0.004, 0, 0, { s: [1.10, 1.02, 0.97], r: 0.3 }));
    [-0.052, 0.052].forEach(function (z) { var st = K.tor(0.2135, 0.009, 4, 30, Math.PI * 1.02); head.push(K.P(st, C2, 0, 0, z, { s: [1.085, 1.0, 1], r: 0.3 })); });
    head.push(K.P(K.box(0.15, 0.022, 0.20, 0.01), '#1a1b25', -0.17, 0.115, 0, { rz: 0.5, r: 0.35 }));
    var b = new T.Mesh(K.merge(body), mat), h = new T.Mesh(K.merge(head), mat); h.position.set(0.02, 1.035, 0); b.castShadow = h.castShadow = true; g.add(b, h); g.position.set(-0.10, 0, 0);
    return { g: g, head: h };
  }

  /* מכונית שלמה. A = { T, V, K, mat: חומר הדגמים, col, num, glow: כמה אור מתחת } */
  G.raceCar = function (A) {
    var T = A.T, V = A.V, K = A.K, col = A.col, C = new T.Color(col), g = new T.Group(), body = new T.Group(), u = g.userData, P = [], dk = '#14151d', cf = '#1d1f29';
    var mat = A.mat, dc0 = deep(T, col), paint = livery(T, V, col, A.num, A.lm, A.wet), shell = new T.Mesh(bodyGeo(K), paint); shell.castShadow = true; shell.receiveShadow = false; body.add(shell);
    // תחתית, ספליטר, סיפים, דיפיוזר
    P.push(K.P(K.box(2.5, 0.05, 1.16, 0.02), '#0a0a0e', 0.02, 0.17, 0, { r: 0.8 }));
    P.push(K.P(K.extrude([[1.30, -0.80], [1.66, -0.62], [1.72, -0.34], [1.72, 0.34], [1.66, 0.62], [1.30, 0.80]], 0.03, 0.008), cf, 0, 0.125, 0, { rx: Math.PI / 2, r: 0.35, m: 0.3 }));
    [-1, 1].forEach(function (s) {
      P.push(K.P(K.extrude([[-0.44, 0], [0.46, 0], [0.52, 0.045], [-0.50, 0.075]], 0.12, 0.012), cf, 0, 0.125, s * 0.80, { r: 0.35, m: 0.3 }));                    // סף
      P.push(K.P(K.extrude([[-0.52, 0.09], [-0.40, 0.09], [-0.36, 0.16], [-0.50, 0.26]], 0.03, 0.006), col, 0, 0.09, s * 0.87, { r: 0.3 }));
      P.push(K.P(K.extrude([[1.24, 0.22], [1.52, 0.16], [1.50, 0.19], [1.26, 0.26]], 0.13, 0.006), cf, 0, 0.02, s * 0.76, { r: 0.35, m: 0.3 }));                      // כנפון קדמי
      P.push(K.P(K.box(0.34, 0.20, 0.10, 0.04, 2), '#050508', -0.40, 0.50, s * 0.745, { ry: s * 0.12, r: 0.9 }));                                                   // כונס אוויר
      P.push(K.P(K.extrude([[-0.60, 0.36], [-0.20, 0.42], [-0.22, 0.45], [-0.60, 0.40]], 0.05, 0.008), col, 0, 0, s * 0.80, { r: 0.25, m: 0.2 }));
      P.push(K.P(K.extrude([[-0.60, 0.61], [-0.26, 0.60], [-0.23, 0.63], [-0.60, 0.65]], 0.05, 0.008), cf, 0, 0, s * 0.79, { r: 0.3, m: 0.3 }));
      P.push(K.P(K.box(0.10, 0.085, 0.045, 0.02, 2), cf, 0.36, 0.86, s * 0.70, { r: 0.3 }), K.P(K.box(0.02, 0.06, 0.12, 0.008), cf, 0.37, 0.79, s * 0.645, { rx: s * 0.5, r: 0.3 }));   // מראות
      P.push(K.P(K.box(0.012, 0.062, 0.034, 0.004), '#9fd7ff', 0.306, 0.862, s * 0.70, { r: 0.05, m: 1 }));
      // פנסים קדמיים: שני פסי אור אלכסוניים בתוך שקע כהה
      P.push(K.P(K.box(0.17, 0.085, 0.26, 0.03, 2), '#08080c', 1.345, 0.485, s * 0.585, { rz: -0.62, ry: -s * 0.42, r: 0.25 }));
      [0, 1].forEach(function (i) { P.push(K.P(K.box(0.018, 0.02, 0.20 - i * 0.05, 0.008), '#eaf4ff', 1.40 + i * 0.045, 0.52 - i * 0.052, s * (0.590 - i * 0.018), { ry: -s * 0.42, rx: s * 0.18, e: 5.5, r: 0.3 })); });
      P.push(K.P(K.box(0.26, 0.012, 0.012, 0.004), col, 1.22, 0.30, s * 0.823, { ry: s * 0.22, e: 1.5 }));
      // זנב: מסגרת כהה, צינור פליטה, סנפירים
      var ex = K.lathe([[0.050, -0.09], [0.066, -0.09], [0.068, 0.07], [0.056, 0.09], [0.050, 0.07], [0.048, -0.06], [0, -0.06]], 20); ex.rotateZ(Math.PI / 2); P.push(K.P(ex, '#d5d8e2', -1.54, 0.44, s * 0.125, { r: 0.18, m: 1 }));
      P.push(K.P(K.extrude([[-1.62, 0.12], [-1.18, 0.12], [-1.20, 0.20], [-1.60, 0.33]], 0.018, 0.003), cf, 0, 0, s * 0.20, { r: 0.4 }), K.P(K.extrude([[-1.62, 0.12], [-1.18, 0.12], [-1.20, 0.20], [-1.60, 0.33]], 0.018, 0.003), cf, 0, 0, s * 0.42, { r: 0.4 }));
      // רגלי הכנף (צוואר ברבור) ולוחות הקצה עם פינה חתוכה
      P.push(K.P(K.extrude([[-1.16, 0.84], [-1.02, 0.84], [-1.14, 1.10], [-1.28, 1.30], [-1.42, 1.31], [-1.42, 1.27], [-1.31, 1.25], [-1.22, 1.08]], 0.028, 0.006), dk, 0, 0, s * 0.40, { r: 0.3, m: 0.4 }));
      P.push(K.P(K.extrude([[-1.74, 1.06], [-1.36, 1.06], [-1.26, 1.15], [-1.26, 1.32], [-1.35, 1.40], [-1.74, 1.40]], 0.026, 0.006), cf, 0, 0, s * 0.90, { r: 0.3, m: 0.3 }));
      P.push(K.P(K.extrude([[-1.72, 1.33], [-1.37, 1.33], [-1.33, 1.37], [-1.36, 1.395], [-1.72, 1.395]], 0.032, 0.004), col, 0, 0, s * 0.90, { r: 0.25, m: 0.1 }));
    });
    P.push(K.P(K.box(0.05, 0.24, 1.12, 0.02), '#07070a', -1.522, 0.50, 0, { r: 0.6 }));
    P.push(K.P(K.extrude([[-1.66, 0.13], [-1.20, 0.12], [-1.20, 0.145], [-1.62, 0.34], [-1.66, 0.34]], 1.18, 0.006), '#0c0c11', 0, 0, 0, { r: 0.6 }));
    // כנף אחורית: פרופיל אמיתי של כנף, ועוד מדף דק מאחור
    var af = []; for (var i = 0; i <= 14; i++) { var t = i / 14, th = 0.030 * (2.97 * Math.sqrt(t) - 1.26 * t - 3.52 * t * t + 2.84 * t * t * t - 1.03 * t * t * t * t); af.push([-1.30 - t * 0.34, 1.285 + t * t * 0.075 + th]); } for (i = 14; i >= 0; i--) { t = i / 14; th = 0.030 * (2.97 * Math.sqrt(t) - 1.26 * t - 3.52 * t * t + 2.84 * t * t * t - 1.03 * t * t * t * t); af.push([-1.30 - t * 0.34, 1.285 + t * t * 0.075 - th * 1.1]); }
    P.push(K.P(K.extrude(af.reverse(), 1.78, 0), dc0, 0, 0, 0, { r: 0.22, m: 0.15 }));
    P.push(K.P(K.extrude([[-1.76, 1.405], [-1.62, 1.375], [-1.62, 1.388], [-1.755, 1.422]], 1.78, 0.002), cf, 0, 0, 0, { r: 0.3, m: 0.3 }));
    // תא הנהג: משענת, קשת הגנה, לוח שעונים
    P.push(K.P(K.box(0.14, 0.62, 0.50, 0.06, 2), '#22232e', -0.335, 0.66, 0, { rz: 0.20, r: 0.8 }), K.P(K.box(0.10, 0.18, 0.60, 0.04, 2), '#101017', 0.40, 0.62, 0, { rz: -0.35, r: 0.6 }), K.P(K.box(0.008, 0.06, 0.22, 0.004), '#7fe6ff', 0.352, 0.655, 0, { rz: -0.35, e: 0.9 }));
    var hoop = K.curve([[-0.50, 0.76, -0.33], [-0.47, 1.06, -0.30], [-0.46, 1.22, -0.17], [-0.46, 1.255, 0], [-0.46, 1.22, 0.17], [-0.47, 1.06, 0.30], [-0.50, 0.76, 0.33]], 30); P.push(K.P(K.tube(hoop, 0.026, 10), dk, 0, 0, 0, { r: 0.25, m: 0.6 }));
    [-1, 1].forEach(function (s) { P.push(K.P(K.tube([[-0.47, 1.17, s * 0.23], [-0.80, 0.90, s * 0.27]], 0.018, 8), dk, 0, 0, 0, { r: 0.25, m: 0.6 })); });
    // גב מאחורי הנהג שזורם לזנב
    var fin = []; for (i = 0; i <= 16; i++) { t = i / 16; var hx = -0.52 - t * 0.86, hh = 0.30 * Math.pow(Math.cos(t * Math.PI / 2), 1.3), hw = 0.17 * (1 - t * 0.72), row = []; for (var j = 0; j <= 14; j++) { var a2 = Math.PI * j / 14; row.push([hx, 0.83 + hh * Math.pow(Math.sin(a2), 0.75), Math.cos(a2) * hw]); } fin.push(row); }
    P.push(K.P(K.grid(fin), dc0, 0, 0, 0, { r: 0.2, m: 0.25 }));
    for (i = 0; i < 5; i++) P.push(K.P(K.box(0.05, 0.012, 0.34, 0.004), '#08080c', -0.98 - i * 0.075, 0.892 - i * 0.008, 0.0, { r: 0.6 }));
    [-1, 1].forEach(function (s) { for (i = 0; i < 3; i++) P.push(K.P(K.box(0.16 - i * 0.02, 0.014, 0.026, 0.004), '#07070a', 0.80 - i * 0.03, 0.792 - i * 0.006, s * (0.66 + i * 0.045), { ry: s * 0.12, r: 0.7 })); });      // חריצי אוויר בכנפיים
    var det = new T.Mesh(K.merge(P), mat); det.castShadow = true; body.add(det);

    // אורות בלם: פס שלם לרוחב הזנב ופס בכנף. הבהירות משתנה בבלימה
    var tm = u.tail = new T.MeshBasicMaterial({ color: new T.Color(2.2, 0.05, 0.10), toneMapped: false }), tl = [K.P(K.box(0.02, 0.030, 1.24, 0.008), '#fff', -1.528, 0.665, 0)];
    [-1, 1].forEach(function (s) { tl.push(K.P(K.box(0.02, 0.10, 0.026, 0.006), '#fff', -1.518, 0.60, s * 0.61), K.P(K.box(0.02, 0.024, 0.20, 0.006), '#fff', -1.522, 0.555, s * 0.52)); }); tl.push(K.P(K.box(0.014, 0.014, 0.5, 0.004), '#fff', -1.752, 1.397, 0));
    body.add(new T.Mesh(K.merge(tl), tm));
    // שמשה קדמית נמוכה
    var ws = []; for (i = 0; i <= 5; i++) { t = i / 5; var rw = []; for (j = 0; j <= 20; j++) { var s2 = j / 10 - 1, ca = Math.cos(s2 * 1.12); rw.push([0.30 + ca * 0.22 - t * (0.16 + 0.05 * ca), 0.655 + t * 0.21 * (0.72 + 0.28 * ca) + 0.02 * (1 - ca), Math.sin(s2 * 1.12) * (0.60 - t * 0.055)]); } ws.push(rw); }
    var glass = new T.Mesh(K.grid(ws), new T.MeshPhysicalMaterial({ color: '#0d1626', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.42, side: T.DoubleSide, envMapIntensity: 1.6, depthWrite: false })); glass.renderOrder = 55; body.add(glass);
    body.add(new T.Mesh(K.merge([K.P(K.tube(ws[5], 0.011, 6), dk, 0, 0, 0, { r: 0.3 })]), mat));

    var dr = driver(K, T, V, col, mat); body.add(dr.g); u.driver = dr.g; u.head = dr.head;
    // גלגלים
    var gF = wheelGeo(K, AX.fr, AX.fw, col), gR = wheelGeo(K, AX.rr, AX.rw, col); u.wheels = []; u.radius = AX.rr;
    [[AX.fx, 1, 1], [AX.fx, -1, 1], [AX.rx, 1, 0], [AX.rx, -1, 0]].forEach(function (w) { var h = new T.Group(), s = new T.Mesh(w[2] ? gF : gR, mat); s.castShadow = true; if (w[1] < 0) { var fl = new T.Group(); fl.rotation.y = Math.PI; fl.add(s); h.add(fl); } else h.add(s); h.position.set(w[0], w[2] ? AX.fr : AX.rr, w[1] * AX.z); g.add(h); u.wheels.push({ hub: h, spin: s, side: w[1], front: !!w[2], y: h.position.y, r: w[2] ? AX.fr : AX.rr }); });
    var well = []; ARCH.forEach(function (a) { [-1, 1].forEach(function (s) { var wl = K.lathe([[a[2] - 0.004, -0.13], [a[2] - 0.004, 0.13], [0, 0.13]], 22, { a0: 0, a1: Math.PI }); wl.rotateX(-Math.PI / 2); if (s > 0) wl.rotateY(Math.PI); well.push(K.P(wl, '#050507', a[0], a[1], s * 0.60, { r: 1 })); }); }); var wm = new T.Mesh(K.merge(well), new T.MeshBasicMaterial({ color: '#040406', side: T.DoubleSide })); body.add(wm);

    // אור מתחת למכונית וצל מגע
    u.under = new T.Mesh(new T.PlaneGeometry(4.6, 3.0), new T.MeshBasicMaterial({ map: A.halo, color: C.clone().multiplyScalar(A.glow || 0), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); u.under.rotation.x = -Math.PI / 2; u.under.position.y = 0.035; u.under.visible = (A.glow || 0) > 0; g.add(u.under);
    u.blob = new T.Mesh(new T.PlaneGeometry(4.3, 2.75), new T.MeshBasicMaterial({ map: A.blob, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.8 })); u.blob.rotation.x = -Math.PI / 2; u.blob.position.y = 0.025; u.blob.renderOrder = 2; g.add(u.blob);

    // להבות: חרוט עם רעש שזז אחורה. סופר בוסט = כחול וארוך
    u.fire = { value: 0 }; u.fcA = { value: new T.Color('#ff7a1a') }; u.fcB = { value: new T.Color('#fff0b0') };
    var fg = K.lathe([[0.062, 0], [0.105, 0.16], [0.10, 0.36], [0.06, 0.70], [0.004, 1.15]], 18); fg.rotateZ(Math.PI / 2);
    var fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: G.time, k: u.fire, a: u.fcA, b: u.fcB }, vertexShader: 'varying vec3 p;varying float f;uniform float uT,k;void main(){p=position;float l=-p.x;vec3 q=position;q.x*=.35+k*(.75+.12*sin(uT*71.)+.08*sin(uT*113.));q.yz*=(.8+.25*k)*(1.+.16*sin(uT*90.+l*9.));vec4 m=modelViewMatrix*vec4(q,1.);vec3 n=normalize(normalMatrix*normal);f=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',      // f: כמה הפאה מולנו
      fragmentShader: 'varying vec3 p;varying float f;uniform float uT,k;uniform vec3 a,b;float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}float n(vec2 q){vec2 i=floor(q),r=fract(q);r=r*r*(3.-2.*r);return mix(mix(h(i),h(i+vec2(1,0)),r.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),r.x),r.y);}void main(){float l=clamp(-p.x/1.15,0.,1.);float w=n(vec2(l*7.+uT*22.,atan(p.y,p.z)*1.6)),q=clamp(f,0.,1.);float e=pow(q,1.5)*(1.-l)*smoothstep(-.05,.45,1.-l-w*.75);float d=.5+.5*sin(l*46.-uT*8.);gl_FragColor=vec4(mix(a,b,pow(q,4.)*(1.-l))*e*(.95+d*step(l,.6)*.6)*min(1.,k*1.5),1.);}' });
    u.flames = [-0.125, 0.125].map(function (z) { var m = new T.Mesh(fg, fm); m.position.set(-1.63, 0.44, z); m.visible = false; m.renderOrder = 61; body.add(m); return m; });

    // אגרוף על קפיץ
    var gl = new T.Group(), pts = []; for (i = 0; i <= 150; i++) pts.push([i / 150, Math.cos(i / 150 * TAU * 8) * 0.17, Math.sin(i / 150 * TAU * 8) * 0.17]);
    u.spring = new T.Mesh(K.merge([K.P(K.tube(pts, 0.03, 7), '#e3e6ef', 0, 0, 0, { r: 0.18, m: 1 })]), mat); u.spring.castShadow = true;
    var red = '#e8202c', fs = [K.P(K.sph(0.5, 26), red, 0.06, 0.02, 0, { s: [1.08, 0.92, 0.98], r: 0.32 }), K.P(K.sph(0.36, 20), red, -0.22, -0.02, 0, { s: [1.15, 0.92, 1], r: 0.32 }), K.P(K.sph(0.19, 16), red, 0.05, 0.06, 0.46, { s: [1.5, 0.95, 0.9], ry: -0.25, r: 0.32 }), K.P(K.lathe([[0.30, -0.16], [0.37, -0.15], [0.38, 0.12], [0.33, 0.16]], 24), '#f4f4f0', -0.56, -0.02, 0, { rz: Math.PI / 2, r: 0.55 }), K.P(K.tor(0.385, 0.022, 6, 28), '#14141c', -0.56, -0.02, 0, { ry: Math.PI / 2, r: 0.5 })];
    u.fist = new T.Mesh(K.merge(fs), mat); u.fist.castShadow = true; gl.add(u.spring, u.fist); gl.position.set(1.5, 0.5, 0); gl.visible = false; body.add(gl); u.glove = gl;
    g.add(body); u.body = body;

    // מגן: בועה עם משושים שמאירה בקצוות
    u.shK = { value: 0 }; u.shield = new T.Mesh(new T.SphereGeometry(2.0, 40, 26), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: G.time, k: u.shK, c: { value: new T.Color('#5fd8ff') } },
      vertexShader: 'varying vec3 n,e,p;void main(){p=position/2.;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec3 n,e,p;uniform float uT,k;uniform vec3 c;float hx(vec2 q){q*=vec2(1.,1.1547);vec2 a=mod(q,vec2(1.,2.))-vec2(.5,1.),b=mod(q-vec2(.5,1.),vec2(1.,2.))-vec2(.5,1.);a=abs(a);b=abs(b);float x=max(a.x,dot(a,vec2(.5,.433))),y=max(b.x,dot(b,vec2(.5,.433)));return .5-min(x,y);}void main(){float f=1.-abs(dot(normalize(n),normalize(e)));vec2 q=vec2(atan(p.z,p.x)*3.,p.y*5.);float h=1.-smoothstep(.02,.07,hx(q*1.2));float w=.5+.5*sin(p.y*7.-uT*5.);float a=pow(f,2.6)*1.5+h*(.10+.38*w*w)*(.35+f);gl_FragColor=vec4(c*a*k*1.5,1.);}' })); u.shield.position.y = 0.75; u.shield.scale.set(1.12, 0.82, 0.86); u.shield.visible = false; u.shield.renderOrder = 63; g.add(u.shield);
    // כוכבים כשמסתחררים
    var stG = (function () { var p = []; for (var i = 0; i < 10; i++) { var a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.10 : 0.23; p.push([Math.cos(a) * r, -Math.sin(a) * r]); } return K.extrude(p, 0.08, 0.02); })(), sm = new T.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.25, metalness: 0.4, emissive: '#ffb000', emissiveIntensity: 0.9 });
    u.stars = [0, 1, 2, 3].map(function () { var s = new T.Mesh(stG, sm); s.visible = false; g.add(s); return s; });
    u.y = 0; u.pitch = 0; u.roll = 0; u.airT = -1e9; u.air = false; u.airY = 0; u.pi = -1; u.susp = 0; u.suspV = 0; u.squat = 0; u.col = C;
    return g;
  };
  G.CAR = AX;
})();
