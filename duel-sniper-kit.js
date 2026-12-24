/* ============================================================
   1v1 סנייפר, הדגמים: רובה הצלפים, הידיים בגוף ראשון והלוחם. הכול מקורי ונבנה כאן בקוד, בלי קבצים.
   הרובה והידיים במטרים (הקנה קדימה = ‎-Z, הידית במרכז). הלוחם ביחידות של המשחק (גובה 1.06, כמו הגוף שהשרת בודק).
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.gfx) return;
  var G = D.gfx, TAU = Math.PI * 2, PI = Math.PI, clamp = G.clamp, mix = G.mix, smooth = G.smooth, sin = Math.sin, cos = Math.cos;

  /* ── החומר של הציוד: צבע, חספוס, מתכת וזוהר לכל חלק. הלכלוך והשריטות צמודים לדגם (לא לעולם), ויש התפוררות לרגע שנפגעים ── */
  G.gearMat = function (V, o) {
    o = o || {}; var T = V.T;
    if (!V.gearT) V.gearT = G.bake(V, 'float a=fbm(u*7.,7.),b=fbm(u*31.+5.,31.);vec2 q=u;q.x+=fbm3(u*5.,5.)*.05;float s=smoothstep(.80,.97,vn(vec2(q.x*190.,q.y*11.),1e4))*smoothstep(.45,.7,vn(u*13.+3.,13.));float w=.5+.5*sin(u.x*402.12)*sin(u.y*402.12);col=vec3(a,s,w);h=b;', { size: 512, only: ['map'] }).map;
    var M = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, o.mat || {})), u = o.u || {}; Object.keys({ uDis: 0, uHit: 0, uAO: 1 }).forEach(function (k) { if (!u[k]) u[k] = { value: k === 'uAO' ? 1 : 0 }; }); if (!u.uDC) u.uDC = { value: new T.Color('#ffffff') }; ['uLi', 'uRm'].forEach(function (k) { if (!u[k]) u[k] = { value: new T.Color(0, 0, 0) }; });      // uRm: קו אור בצבע השחקן סביב הדמות, שיבלוט מהרקע
    G.patch(M, { key: 'gear' + (o.key || ''), u: Object.assign({ tGe: { value: V.gearT } }, u, o.xu || {}), vp: 'attribute vec3 aM;varying vec3 vM;varying vec3 vON;', v: 'vM=aM;vON=normal;',
      fp: 'varying vec3 vM;varying vec3 vON;uniform sampler2D tGe;uniform float uDis,uHit,uAO;uniform vec3 uDC,uLi,uRm;float gGr,gSc,gWv,gEd;' + G.NOISE,
      map: 'vec3 oN=abs(normalize(vON));vec2 gP=oN.y>.65?vOP.xz:oN.x>oN.z?vOP.zy:vOP.xy;vec3 g3=texture2D(tGe,gP*' + (o.tile || 3).toFixed(2) + ').rgb;vec3 g4=texture2D(tGe,gP*' + ((o.tile || 3) * 3.7).toFixed(2) + '+.31).rgb;gGr=(g3.r-.47)*1.3+(g4.r-.47)*.8;gSc=max(g3.g,g4.g*.7)*vM.y;gWv=(1.-vM.y)*smoothstep(.55,.9,vM.x);' +
        'float dk=1.-step(.001,vM.z);diffuseColor.rgb*=1.+gGr*.26*dk;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.51,.54),gSc*.30*dk);' +
        // התפוררות: רצפים של קוביות קטנות שנעלמות מלמטה למעלה, עם קצה זוהר
        'gEd=0.;if(uDis>0.){vec3 c3=floor(vOP*34.);float n=h21(c3.xy*1.7+c3.z*7.3);float th=uDis*1.25-n*.25;float d=n-th;if(d<0.)discard;gEd=smoothstep(.16,.0,d);}',
      rough: 'roughnessFactor=clamp(vM.x+gGr*.22-gSc*.18,.05,1.);', metal: 'metalnessFactor=vM.y;',
      normal: '{float wv=(g3.b-.5)*gWv*.5;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);normal=normalize(normal+(normalize(dx+1e-6)*dFdx(wv)+normalize(dy+1e-6)*dFdy(wv))*.35);}',
      // uAO, uLi: כמה אור יש במקום שבו הדמות עומדת (מהאור האפוי של המפה)
      emis: 'totalEmissiveRadiance+=vColor.rgb*vM.z;totalEmissiveRadiance+=diffuseColor.rgb*uLi*(1.-metalnessFactor*.5);totalEmissiveRadiance+=uRm*pow(max(1.-abs(dot(normal,normalize(vViewPosition))),0.),2.4);totalEmissiveRadiance+=uDC*gEd*5.;totalEmissiveRadiance+=uDC*uHit*(.35+.9*pow(max(1.-abs(dot(normal,normalize(vViewPosition))),0.),2.));',
      done: function (s) { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=uAO;reflectedLight.indirectSpecular*=mix(1.,uAO,.8);'); } });
    M.userData.u = u; return M;
  };

  /* צד של נשק: נקודות [קדימה, למעלה], עובי לרוחב */
  // הצבע של השחקן, עמוק יותר: בשמש חזקה צבע בהיר נראה דהוי
  function paint(T, c) { var k = new T.Color(c), h = {}; k.getHSL(h); k.setHSL(h.h, Math.min(1, h.s * 1.12 + 0.06), clamp(h.l * 0.80, 0.16, 0.56)); return '#' + k.getHexString(); }
  function side(K, pts, w, bev, holes) { var f = function (p) { return [p[0], p[1]]; }, g = K.extrude(pts.map(f), w, bev, (holes || []).map(function (h) { return h.map(f); })); g.rotateY(PI / 2); return g; }
  function ring(n, r, x, y, a0) { var o = []; for (var i = 0; i < n; i++) { var a = (a0 || 0) + i / n * TAU; o.push([x + cos(a) * r, y + sin(a) * r]); } return o; }

  /* ═════════ הרובה ═════════
     A = { T, V, K, mat, col, lens }. מחזיר קבוצה. userData: bolt (הבריח שזז), muzzle, eject, scope (מיקומים) */
  G.sniperRifle = function (A) {
    var T = A.T, K = A.K, P = K.P, g = new T.Group(), L = [], B = [], glowC = A.col, col = paint(T, A.col), dark = '#33363f', steel = '#6a707e', body = '#4a4e5b', body2 = '#5d6271', rub = '#24262c', BY = 0.072, i, k;
    var acc = { r: 0.34, m: 0.1 }, pol = { r: 0.58, m: 0.05 }, met = { r: 0.34, m: 0.9 }, blk = { r: 0.48, m: 0.45 };
    function S(p, w, bev, c, x, o, h) { L.push(P(side(K, p, w, bev, h), c, x || 0, 0, 0, o)); }
    /* השלדה: גוף אחד ארוך מהקת ועד מתחת לקנה */
    S([[-0.115, 0.012], [-0.05, 0.022], [0.0, 0.030], [0.10, 0.030], [0.17, 0.028], [0.20, 0.034], [0.46, 0.040], [0.475, 0.050], [0.475, 0.062], [0.20, 0.066], [-0.10, 0.066], [-0.125, 0.052]], 0.046, 0.005, body, 0, pol);
    S([[0.19, 0.037], [0.46, 0.043], [0.44, 0.064], [0.19, 0.066]], 0.056, 0.006, body2, 0, pol);
    /* המקלט */
    S([[-0.115, 0.055], [-0.09, 0.050], [0.17, 0.050], [0.19, 0.060], [0.19, 0.090], [0.17, 0.099], [-0.08, 0.099], [-0.115, 0.082]], 0.040, 0.006, steel, 0, { r: 0.38, m: 0.85 });
    S([[-0.02, 0.068], [0.075, 0.068], [0.082, 0.074], [0.075, 0.088], [-0.02, 0.088]], 0.004, 0.001, '#0b0c0f', 0.0195, { r: 0.6, m: 0.4 });      // חלון הפליטה
    [[-0.085, 0.060], [0.13, 0.060], [0.155, 0.088], [-0.092, 0.086]].forEach(function (q) { [-1, 1].forEach(function (s) { L.push(P(K.cyl(0.0042, 0.0042, 0.003, 8), '#777d8a', s * 0.0205, q[1], -q[0], { rz: PI / 2, r: 0.3, m: 1 })); }); });      // ברגים
    /* המסילה שלמעלה */
    L.push(P(K.box(0.022, 0.007, 0.50, 0.001), dark, 0, 0.1015, -0.16, blk)); for (i = 0; i < 30; i++) L.push(P(K.box(0.024, 0.006, 0.0095, 0.001), dark, 0, 0.1075, 0.075 - i * 0.0162, blk));
    /* מגן היד: מתומן עם חריצים ופס בצבע השחקן */
    L.push(P(K.lathe([[0.024, 0], [0.027, 0.006], [0.027, 0.27], [0.024, 0.276], [0.014, 0.276]], 8, { a0: PI / 8, a1: PI / 8 + TAU }), body2, 0, BY + 0.004, -0.20, Object.assign({ rx: -PI / 2 }, pol)));
    for (i = 0; i < 6; i++) [-1, 1].forEach(function (s) { L.push(P(K.box(0.004, 0.011, 0.028, 0.0018), '#08090b', s * 0.0252, BY + 0.004, -0.235 - i * 0.040, { r: 0.8 })); });
    [-1, 1].forEach(function (s) { L.push(P(K.box(0.0032, 0.0032, 0.225, 0.001), glowC, s * 0.0215, BY + 0.0215, -0.335, { e: 1.8 })); L.push(P(K.box(0.003, 0.012, 0.10, 0.001), col, s * 0.0285, 0.052, -0.30, acc)); });
    /* הקנה: מחורץ, ומרסן בקצה */
    L.push(P(K.tube([[0, BY, -0.18], [0, BY, -0.47]], 0.0150, 16), steel, 0, 0, 0, met));
    L.push(P(K.tube(K.curve([[0, BY, -0.47], [0, BY, -0.60], [0, BY, -0.80]], 18), function (t, a) { return mix(0.0128, 0.0112, t) * (1 - 0.13 * Math.pow(Math.max(0, cos(a * 6)), 3) * smooth(0, 0.08, t) * smooth(1, 0.92, t)); }, 48), steel, 0, 0, 0, met));
    L.push(P(K.lathe([[0.0115, 0], [0.0175, 0.004], [0.0185, 0.012], [0.0185, 0.082], [0.0165, 0.088], [0.0066, 0.088], [0.0062, 0.050]], 8, { a0: PI / 8, a1: PI / 8 + TAU }), '#2b2e36', 0, BY, -0.795, { rx: -PI / 2, r: 0.36, m: 0.9 }));
    for (i = 0; i < 3; i++) [-1, 1].forEach(function (s) { L.push(P(K.box(0.006, 0.018, 0.012, 0.001), '#050506', s * 0.0165, BY, -0.822 - i * 0.021, { ry: s * 0.35, r: 0.9 })); });
    L.push(P(K.cyl(0.0205, 0.0205, 0.006, 16, 0.001), col, 0, BY, -0.788, Object.assign({ rx: PI / 2 }, acc)));
    /* הקת: מסגרת עם חור לאגודל, משענת לחי ורפידת גומי */
    S([[-0.10, 0.066], [-0.10, 0.020], [-0.155, 0.004], [-0.20, -0.012], [-0.30, -0.050], [-0.352, -0.056], [-0.358, 0.058], [-0.33, 0.068], [-0.16, 0.070]], 0.036, 0.007, body, 0, pol, [[[-0.135, 0.040], [-0.165, 0.044], [-0.245, 0.040], [-0.258, 0.014], [-0.24, 0.006], [-0.175, 0.012], [-0.14, 0.022]]]);
    S([[-0.150, 0.070], [-0.165, 0.083], [-0.285, 0.083], [-0.305, 0.072], [-0.305, 0.064], [-0.150, 0.064]], 0.034, 0.008, col, 0, acc); S([[-0.352, -0.060], [-0.376, -0.052], [-0.380, 0.056], [-0.352, 0.064]], 0.038, 0.007, rub, 0, { r: 0.95 }); for (i = 0; i < 6; i++) L.push(P(K.box(0.040, 0.004, 0.012, 0.001), '#1b1c21', 0, -0.040 + i * 0.017, 0.373, { r: 0.95 }));
    S([[-0.215, -0.020], [-0.300, -0.052], [-0.330, -0.054], [-0.300, -0.030]], 0.040, 0.003, col, 0, acc);
    L.push(P(K.cyl(0.0085, 0.0085, 0.044, 12), '#777d8a', 0, 0.030, 0.315, { rz: PI / 2, r: 0.3, m: 1 }));
    /* הידית, המשמר וההדק */
    S([[-0.018, 0.030], [0.026, 0.028], [0.020, 0.004], [0.014, -0.030], [0.004, -0.078], [-0.002, -0.088], [-0.044, -0.082], [-0.046, -0.072], [-0.034, -0.020], [-0.046, 0.010]], 0.033, 0.009, rub, 0, { r: 0.92 }); for (i = 0; i < 5; i++) L.push(P(K.box(0.0355, 0.0035, 0.026, 0.0012), '#1c1d22', 0, -0.068 + i * 0.014, 0.0225 - i * 0.0042, { rx: 0.22, r: 0.95 }));
    L.push(P(K.tube(K.curve([[0, 0.030, -0.022], [0, 0.004, -0.030], [0, -0.004, -0.052], [0, 0.002, -0.078], [0, 0.028, -0.086]], 16), 0.0034, 6), steel, 0, 0, 0, blk)); L.push(P(K.tube(K.curve([[0, 0.030, -0.044], [0, 0.014, -0.047], [0, 0.002, -0.042]], 8), 0.0030, 6), col, 0, 0, 0, { r: 0.3, m: 0.6 }));
    /* המחסנית: נוטה קדימה, עם חלון לכדורים */
    S([[0.088, 0.034], [0.150, 0.034], [0.158, -0.036], [0.150, -0.048], [0.098, -0.044], [0.090, -0.034]], 0.030, 0.004, dark, 0, blk); S([[0.090, -0.040], [0.158, -0.046], [0.160, -0.054], [0.092, -0.049]], 0.036, 0.003, col, 0, acc);
    [-1, 1].forEach(function (s) { S([[0.104, 0.018], [0.140, 0.018], [0.145, -0.026], [0.108, -0.024]], 0.003, 0.0008, '#090a0c', s * 0.0148, { r: 0.4 }); for (var j = 0; j < 4; j++) L.push(P(K.tube([[s * 0.0165, 0.012 - j * 0.0105, -0.110], [s * 0.0165, 0.010 - j * 0.0105, -0.136]], function (t) { return t > 0.72 ? 0.0036 * (1 - (t - 0.72) * 2.4) : 0.0036; }, 8), '#d79a3c', 0, 0, 0, { r: 0.25, m: 1 })); });
    /* דו-רגל מקופל */
    L.push(P(K.box(0.030, 0.016, 0.030, 0.004), dark, 0, 0.034, -0.445, blk)); [-1, 1].forEach(function (s) { L.push(P(K.tube([[s * 0.013, 0.030, -0.440], [s * 0.022, 0.026, -0.26]], 0.0052, 8), steel, 0, 0, 0, met)); L.push(P(K.tube([[s * 0.0205, 0.0266, -0.29], [s * 0.0225, 0.0256, -0.215]], 0.0066, 8), dark, 0, 0, 0, blk)); L.push(P(K.box(0.012, 0.012, 0.018, 0.004), rub, s * 0.0227, 0.0253, -0.205, { r: 0.95 })); });
    /* הכוונת */
    var SY = 0.148; L.push(P(K.lathe([[0.0150, 0], [0.0225, 0.004], [0.0235, 0.030], [0.0215, 0.052], [0.0170, 0.070], [0.0160, 0.150], [0.0160, 0.168], [0.0240, 0.200], [0.0310, 0.216], [0.0320, 0.296], [0.0300, 0.300], [0.0285, 0.296], [0.0280, 0.255]], 28), dark, 0, SY, 0.075, { rx: -PI / 2, r: 0.42, m: 0.55 }));
    for (i = 0; i < 22; i++) { var ra = i / 22 * TAU; L.push(P(K.box(0.0028, 0.0024, 0.020, 0.0008), '#22242b', cos(ra) * 0.0236, SY + sin(ra) * 0.0236, 0.056, { rz: ra, r: 0.6 })); }
    L.push(P(K.cyl(0.0138, 0.0132, 0.020, 18, 0.002), dark, 0, SY + 0.024, -0.052, blk), P(K.cyl(0.0112, 0.0112, 0.004, 18, 0.001), col, 0, SY + 0.0355, -0.052, acc), P(K.cyl(0.0125, 0.0120, 0.018, 18, 0.002), dark, 0.024, SY, -0.052, Object.assign({ rz: -PI / 2 }, blk)), P(K.cyl(0.0100, 0.0095, 0.012, 18, 0.002), dark, -0.022, SY, -0.052, Object.assign({ rz: PI / 2 }, blk)));
    for (i = 0; i < 16; i++) { ra = i / 16 * TAU; L.push(P(K.box(0.002, 0.014, 0.002, 0.0005), '#2b2d35', cos(ra) * 0.0136, SY + 0.024, -0.052 + sin(ra) * 0.0136, { ry: -ra, r: 0.5, m: 0.6 })); }
    [-0.012, -0.108].forEach(function (z) { L.push(P(K.cyl(0.0205, 0.0205, 0.017, 20, 0.002), steel, 0, SY, z, Object.assign({ rx: PI / 2 }, met)), P(K.box(0.022, 0.034, 0.017, 0.003), steel, 0, SY - 0.026, z, met), P(K.box(0.046, 0.006, 0.008, 0.002), '#777d8a', 0, SY - 0.001, z, { r: 0.3, m: 1 })); });
    L.push(P(K.cyl(0.0325, 0.0325, 0.006, 28, 0.001), col, 0, SY, -0.178, Object.assign({ rx: PI / 2 }, acc)));
    // שלושה פסים אלכסוניים זוהרים בצד
    [-1, 1].forEach(function (s) { [-1, 0, 1].forEach(function (j) { L.push(P(K.extrude([[-0.0052, -0.0085], [-0.0026, -0.0085], [0.0052, 0.0085], [0.0026, 0.0085]], 0.0016), glowC, s * 0.0206, 0.0765, -0.118 + j * 0.0105, { ry: s * PI / 2, e: 0.6 })); }); });
    var body3 = new T.Mesh(K.merge(L), A.mat); g.add(body3);
    /* העדשות: ציפוי צבעוני שמחזיר את השמיים */
    var gl = A.V.lensM || (A.V.lensM = new T.MeshStandardMaterial({ color: '#2a1f66', roughness: 0.04, metalness: 1, envMapIntensity: 2.2, emissive: '#1a1050', emissiveIntensity: 0.35 })), l1 = new T.Mesh(K.lathe([[0.0282, 0], [0.018, 0.0045], [0, 0.006]], 24), gl), l2 = new T.Mesh(K.lathe([[0.0205, 0], [0.012, 0.002], [0, 0.003]], 24), gl); l1.rotation.x = -PI / 2; l1.position.set(0, SY, -0.196); l2.rotation.x = PI / 2; l2.position.set(0, SY, 0.073); g.add(l1, l2);
    /* הבריח: זז אחורה וקדימה, ומסתובב למעלה */
    B.push(P(K.tube([[0, 0, 0.10], [0, 0, -0.075]], 0.0098, 14), '#8a909e', 0, 0, 0, { r: 0.22, m: 1 }), P(K.cyl(0.0125, 0.0125, 0.024, 14, 0.002), steel, 0, 0, 0.098, { rx: PI / 2, r: 0.35, m: 0.9 }), P(K.tube(K.curve([[0.004, 0, 0.052], [0.026, -0.004, 0.054], [0.046, -0.022, 0.060]], 10), 0.0050, 8), '#8a909e', 0, 0, 0, { r: 0.25, m: 1 }), P(K.sph(0.0125, 14), col, 0.050, -0.027, 0.062, acc));
    var bolt = new T.Group(), bm = new T.Mesh(K.merge(B), A.mat); bolt.add(bm); bolt.position.set(0, 0.079, -0.01); g.add(bolt);
    g.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
    g.userData = { bolt: bolt, by: 0.079, bz: -0.01, muzzle: [0, BY, -0.89], eject: [0.03, 0.082, -0.03], scopeY: SY, grip: [0, -0.02, 0.01], guard: [0, 0.03, -0.30], bodyMesh: body3 };
    return g;
  };
  // מזיז את הבריח: k = 0..1 לאורך הטעינה. מחזיר איפה היד צריכה להיות (0 בידית, 1 על הבריח)
  G.boltAt = function (g, k) {
    var u = g.userData, up = smooth(0.20, 0.30, k) * (1 - smooth(0.66, 0.76, k)), back = smooth(0.30, 0.44, k) * (1 - smooth(0.50, 0.64, k)); u.bolt.rotation.z = up * 1.05; u.bolt.position.z = u.bz + back * 0.088;
    return { hand: smooth(0.08, 0.19, k) * (1 - smooth(0.80, 0.95, k)), up: up, back: back };
  };

  /* ═════════ יד בכפפה ═════════
     מקומי: שורש כף היד ב-0, האצבעות ל-‎+Y, גב היד ל-‎+Z. יד ימין: האגודל ב-‎-X. o.curl = [אצבע][מפרק] ברדיאנים */
  G.gloveHand = function (A, o) {
    var K = A.K, P = K.P, L = [], sx = o.left ? -1 : 1, col = paint(A.T, A.col), skin = '#454956', pad = '#2b2d34', i;
    var F = [[-0.030, 0.083, 0.034, 0.024, 0.019, 0.0094], [-0.0105, 0.088, 0.038, 0.027, 0.020, 0.0098], [0.0095, 0.085, 0.035, 0.025, 0.019, 0.0094], [0.0275, 0.077, 0.028, 0.019, 0.016, 0.0084]];
    // כף היד
    L.push(P(K.box(0.076, 0.078, 0.027, 0.0125, 3), skin, 0, 0.046, 0, { r: 0.86 })); L.push(P(K.box(0.066, 0.040, 0.016, 0.007, 3), pad, 0, 0.040, -0.010, { r: 0.95 }));
    L.push(P(K.box(0.066, 0.034, 0.009, 0.0042, 3), col, 0.001 * sx, 0.055, 0.0150, { r: 0.4, m: 0.1 })); L.push(P(K.box(0.030, 0.006, 0.010, 0.002), '#0c0d10', 0, 0.055, 0.0165, { r: 0.6 }));
    F.forEach(function (f, n) {
      var c = o.curl[n], sp = (o.spread || 0) * (n - 1.5), p = [f[0] * sx, f[1], 0], pts = [[p[0], p[1] - 0.012, 0], p.slice()], a = 0; L.push(P(K.sph(f[5] * 1.28, 10), '#2e313a', p[0], p[1], 0.0045, { r: 0.7 }));
      for (var j = 0; j < 3; j++) { a += c[j]; var l = f[2 + j]; p = [p[0] + sin(sp) * l * sx, p[1] + cos(a) * l, p[2] - sin(a) * l]; pts.push(p); }
      L.push(P(K.tube(K.curve(pts, 16), function (t) { return f[5] * (1.02 - 0.16 * t) * (t > 0.94 ? 0.72 : 1) * (1 + 0.05 * cos(t * 21)); }, 10), skin, 0, 0, 0, { r: 0.86 }));
      // לוחית על הפרק הראשון
      var m = [mix(pts[1][0], pts[2][0], 0.55), mix(pts[1][1], pts[2][1], 0.55), mix(pts[1][2], pts[2][2], 0.55)], a0 = c[0]; L.push(P(K.box(f[5] * 1.7, f[2] * 0.62, 0.005, 0.0022, 2), n === 0 ? col : '#3a3e49', m[0], m[1] + sin(a0) * f[5] * 0.92, m[2] + cos(a0) * f[5] * 0.92, { rx: -a0, r: 0.45, m: 0.15 }));
    });
    // אגודל
    var th = o.thumb || [[-0.044, 0.030, -0.004], [-0.058, 0.056, -0.014], [-0.054, 0.082, -0.026]], tp = [[-0.026, 0.016, -0.002]].concat(th).map(function (q) { return [q[0] * sx, q[1], q[2]]; }); L.push(P(K.tube(K.curve(tp, 14), function (t) { return mix(0.0145, 0.0098, t) * (t > 0.94 ? 0.75 : 1); }, 10), skin, 0, 0, 0, { r: 0.86 }));
    // שרוול: שרוך, טבעת ואמה
    L.push(P(K.cyl(0.031, 0.034, 0.022, 18, 0.004), '#16171c', 0, 0.002, 0, { s: [1.05, 1, 0.82], r: 0.9 }), P(K.cyl(0.0335, 0.0335, 0.007, 18, 0.002), col, 0, -0.006, 0, { s: [1.05, 1, 0.84], r: 0.4 }));
    return L;
  };
  // אמה עם שריון, מפרק כף היד אל המרפק (לאורך ‎-Y)
  G.foreArm = function (A, len, left) {
    var K = A.K, P = K.P, L = [], glowC = A.col, col = paint(A.T, A.col), sl = '#4b5060', i, sx = left ? -1 : 1;
    L.push(P(K.tube(K.curve([[0, 0.0, 0], [0, -len * 0.35, 0.002], [0, -len * 0.7, 0.004], [0, -len, 0]], 26), function (t, a) { return mix(0.036, 0.056, Math.pow(t, 0.8)) * (1 + 0.035 * sin(t * 40 + sin(a * 2) * 1.5) + 0.02 * sin(a * 3 + t * 9)); }, 20), sl, 0, 0, 0, { r: 0.93 }));
    L.push(P(K.box(0.062, len * 0.52, 0.018, 0.008, 3), '#3a3e49', 0, -len * 0.36, 0.041, { rx: -0.05, r: 0.42, m: 0.2 }), P(K.box(0.046, len * 0.40, 0.012, 0.005, 3), col, 0, -len * 0.35, 0.050, { rx: -0.05, r: 0.36, m: 0.1 }), P(K.box(0.006, len * 0.30, 0.006, 0.002), glowC, 0.026 * sx, -len * 0.35, 0.0515, { rx: -0.05, e: 1.8 }));
    for (i = 0; i < 2; i++) L.push(P(K.tor(0.045 + i * 0.006, 0.0045, 6, 22), '#121317', 0, -len * (0.20 + i * 0.34), 0.004, { rx: PI / 2, r: 0.8 }));
    return L;
  };
  /* שתי הידיים על הרובה, בגוף ראשון. מחזיר קבוצה עם userData.pose(k) שמעביר את יד ימין אל הבריח */
  G.gunArms = function (A) {
    var T = A.T, K = A.K, g = new T.Group(), M4 = T.Matrix4, V3 = T.Vector3;
    function mk(L) { var m = new T.Mesh(K.merge(L), A.mat); m.frustumCulled = false; m.castShadow = true; return m; }
    function basis(o, y, z, p) { var Y = new V3(y[0], y[1], y[2]).normalize(), Z = new V3(z[0], z[1], z[2]), X; Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X = new V3().crossVectors(Y, Z); o.quaternion.setFromRotationMatrix(new M4().makeBasis(X, Y, Z)); if (p) o.position.set(p[0], p[1], p[2]); }
    // ימין על הידית: אצבעות קדימה, גב היד ימינה, אצבע מורה לאורך ההדק
    var R1 = new T.Group(), h1 = mk(G.gloveHand(A, { curl: [[0.42, 0.55, 0.35], [1.42, 1.35, 0.75], [1.48, 1.35, 0.75], [1.50, 1.35, 0.75]], thumb: [[-0.040, 0.034, -0.014], [-0.046, 0.060, -0.032], [-0.040, 0.078, -0.052]] })); R1.add(h1);
    var R2 = new T.Group(), h2 = mk(G.gloveHand(A, { curl: [[0.75, 0.95, 0.55], [0.95, 1.10, 0.65], [1.10, 1.15, 0.7], [1.25, 1.2, 0.7]], thumb: [[-0.036, 0.040, -0.018], [-0.034, 0.062, -0.040], [-0.022, 0.074, -0.056]] })); R2.add(h2);
    var fr = mk(G.foreArm(A, 0.27)), fl = mk(G.foreArm(A, 0.27, true)), lh = mk(G.gloveHand(A, { left: true, curl: [[0.55, 0.85, 0.55], [0.62, 0.90, 0.6], [0.70, 0.92, 0.6], [0.80, 0.95, 0.6]], thumb: [[-0.046, 0.030, -0.018], [-0.056, 0.048, -0.042], [-0.046, 0.060, -0.066]] }));
    g.add(R1, R2, fr, fl, lh); var gp = { p: [0.0285, -0.034, 0.076], y: [-0.10, 0.10, -1], z: [1, 0.10, -0.12] }, bp = { p: [0.082, 0.020, 0.115], y: [-0.10, 0.30, -0.62], z: [0.55, 0.75, 0.25] };
    basis(lh, [0.78, 0.10, -0.62], [0.05, -1, 0.05], [-0.052, 0.012, -0.262]); var el = [-0.20, -0.20, 0.02]; seg(fl, [-0.055, 0.009, -0.257], el, [-0.6, -0.6, -0.2]);
    function seg(o, a, b, z) { basis(o, [a[0] - b[0], a[1] - b[1], a[2] - b[2]], z, a); }
    var P0 = new V3(), P1 = new V3(), Q0, Q1; basis(R1, gp.y, gp.z, gp.p); P0.copy(R1.position); Q0 = R1.quaternion.clone(); basis(R2, bp.y, bp.z, bp.p); P1.copy(R2.position); Q1 = R2.quaternion.clone();
    // b = מה ש-boltAt החזיר
    g.userData.pose = function (b) {
      var k = b ? b.hand : 0, on = k > 0.5, o = on ? R2 : R1, r = b ? b.up * 1.05 : 0, back = b ? b.back * 0.088 : 0; R1.visible = !on; R2.visible = on;
      var tx = P1.x + (cos(r) - 1) * 0.05 - sin(r) * -0.027, ty = P1.y + sin(r) * 0.055, tz = P1.z + back; o.position.set(mix(P0.x, tx, k), mix(P0.y, ty, k) + sin(k * PI) * 0.02, mix(P0.z, tz, k)); o.quaternion.copy(Q0).slerp(Q1, k);
      seg(fr, [o.position.x, o.position.y, o.position.z], [mix(0.155, 0.20, k), mix(-0.20, -0.17, k), mix(0.27, 0.33, k)], [0.8, 0.5, 0.1]);
    };
    g.userData.pose(null); return g;
  };

  /* ═════════ הלוחם ═════════
     קדימה = ‎+X (כמו הכיוון a של המשחק), למעלה Y. pose(o) מזיז את הכול: הליכה, קפיצה, כיוון, טעינה ונפילה. */
  G.fighter = function (A) {
    var T = A.T, K = A.K, P = K.P, V = A.V, glowC = A.col, col = paint(T, A.col), root = new T.Group(), bodyG = new T.Group(), V3 = T.Vector3, hue = function (k, d) { return '#' + new T.Color(col).lerp(new T.Color(d), k).getHexString(); }, suit = hue(0.42, '#2c2e3c'), suit2 = hue(0.36, '#5a5f74'), plate = '#dfe2ec', plate2 = '#969db0', blk = '#2a2c34', i;
    var u = { uDis: { value: 0 }, uDC: { value: new T.Color(col) }, uHit: { value: 0 } }, mat = G.gearMat(V, { u: u, tile: 5 }), AA = Object.assign({}, A, { mat: mat });
    var ac = { r: 0.36, m: 0.08 }, pl = { r: 0.40, m: 0.10 }, cl = { r: 0.94 }, mt = { r: 0.35, m: 0.85 }, lo = V.lvl < 2;
    /* הרוחב נמדד מול הגליל שהשרת בודק (רדיוס 0.3, גובה 1.06) ומול הדמות הקודמת, כדי שמה שרואים הוא מה שפוגעים בו */
    function mk(L, sx, sy, sz) { var g = K.merge(L); if (sx) g.scale(sx, sy, sz); var m = new T.Mesh(g, mat); m.castShadow = true; m.frustumCulled = false; bodyG.add(m); return m; }
    var AW = 1.34, LW = 1.36;
    function bx(w, h, d, r) { return K.box(w, h, d, r === undefined ? Math.min(w, h, d) * 0.28 : r, lo ? 1 : 3); }
    /* אגן וחגורה */
    var pelvis = mk([P(bx(0.125, 0.10, 0.185, 0.04), suit, 0, 0.0, 0, cl), P(bx(0.142, 0.032, 0.205, 0.012), blk, 0, 0.040, 0, { r: 0.7 }), P(bx(0.020, 0.034, 0.045, 0.006), col, 0.072, 0.040, 0, ac), P(bx(0.05, 0.075, 0.055, 0.012), suit2, 0.012, 0.012, 0.112, cl), P(bx(0.05, 0.075, 0.055, 0.012), suit2, 0.012, 0.012, -0.112, cl), P(bx(0.05, 0.055, 0.075, 0.012), suit2, -0.080, 0.022, 0.03, cl), P(bx(0.06, 0.06, 0.12, 0.018), plate2, 0.050, -0.018, 0, pl)], 1.22, 1.05, 1.34);
    /* חזה: חליפה, לוח קדמי, צווארון ותרמיל */
    var CH = [P(bx(0.135, 0.12, 0.175, 0.05), suit, 0, 0.055, 0, cl), P(bx(0.165, 0.175, 0.235, 0.058), suit2, 0.002, 0.185, 0, cl),
      P(bx(0.045, 0.125, 0.190, 0.018), col, 0.082, 0.200, 0, ac), P(bx(0.040, 0.050, 0.150, 0.014), plate, 0.078, 0.112, 0, pl), P(bx(0.036, 0.036, 0.120, 0.012), plate, 0.070, 0.066, 0, pl), P(bx(0.018, 0.060, 0.062, 0.006), blk, 0.104, 0.202, 0, { r: 0.5 }),
      P(bx(0.030, 0.028, 0.210, 0.010), plate, 0.076, 0.268, 0, pl), P(K.tor(0.062, 0.021, lo ? 6 : 10, lo ? 14 : 24), blk, 0.004, 0.285, 0, { rx: PI / 2, s: [1, 0.9, 1.05], r: 0.9 }),
      // תרמיל
      P(bx(0.090, 0.180, 0.165, 0.026), '#30343f', -0.118, 0.180, 0, { r: 0.7 }), P(bx(0.030, 0.120, 0.120, 0.012), plate2, -0.168, 0.185, 0, pl), P(bx(0.012, 0.012, 0.090, 0.004), glowC, -0.185, 0.215, 0, { e: 2.4 }), P(bx(0.012, 0.012, 0.060, 0.004), glowC, -0.185, 0.190, 0, { e: 2.4 }), P(K.cyl(0.021, 0.021, 0.130, 14, 0.006), plate2, -0.120, 0.170, 0.098, mt), P(K.cyl(0.021, 0.021, 0.130, 14, 0.006), plate2, -0.120, 0.170, -0.098, mt), P(K.tube([[-0.13, 0.26, 0.055], [-0.145, 0.42, 0.060]], 0.0035, 5), blk, 0, 0, 0, { r: 0.5 }), P(K.sph(0.007, 8), glowC, -0.145, 0.425, 0.060, { e: 4 }), P(bx(0.036, 0.040, 0.150, 0.012), plate2, -0.074, 0.055, 0, pl), P(bx(0.014, 0.030, 0.170, 0.006), col, -0.166, 0.262, 0, ac),
      P(bx(0.17, 0.016, 0.026, 0.006), blk, 0, 0.288, 0.075, { r: 0.8, rz: -0.12 }), P(bx(0.17, 0.016, 0.026, 0.006), blk, 0, 0.288, -0.075, { r: 0.8, rz: -0.12 })];
    CH.push(P(K.extrude([[0, -0.016], [0.027, 0.005], [0.027, 0.016], [0, -0.004], [-0.027, 0.016], [-0.027, 0.005]], 0.006), glowC, 0.1145, 0.202, 0, { ry: PI / 2, e: 2.0 }));
    var chest = mk(CH, 1.18, 1.0, 1.36);
    /* קסדה: כיפה, משקף זוהר, מגן סנטר ואוזניות */
    var n = lo ? 14 : 28, HR = 0.118, dome = K.sph(HR, n), hp = dome.attributes.position; for (i = 0; i < hp.count; i++) { var hx = hp.getX(i), hy = hp.getY(i), hz = hp.getZ(i); hp.setXYZ(i, hx * (hx > 0 ? 1.0 : 1.10), hy * (hy > 0 ? 1.0 : 0.86), hz * 0.93); } dome.computeVertexNormals();
    function arcBand(r, y0, y1, a, t, sg, rr) { var rows = []; sg = lo ? 8 : 18; for (var q = 0; q <= sg; q++) { var an = mix(-a, a, q / sg), c = cos(an), s = sin(an) * 0.95, ed = 1 - Math.pow(Math.abs(an) / a, 4) * (rr || 0); var ym = (y0 + y1) / 2, yh = (y1 - y0) / 2 * ed; rows.push([[c * (r - t), ym - yh, s * (r - t)], [c * r, ym - yh * 0.92, s * r], [c * (r + t * 0.25), ym, s * (r + t * 0.25)], [c * r, ym + yh * 0.92, s * r], [c * (r - t), ym + yh, s * (r - t)]]); } return K.grid(rows, { flip: true }); }
    var head = mk([P(dome, col, 0, 0.128, 0, ac), P(bx(0.205, 0.022, 0.030, 0.010), plate, -0.008, 0.238, 0, pl), P(arcBand(HR + 0.008, 0.066, 0.146, 1.12, 0.02, 18, 0.35), blk, 0, 0, 0, { r: 0.12, m: 0.7 }), P(arcBand(HR + 0.0135, 0.094, 0.120, 0.98, 0.006, 18, 0.5), glowC, 0, 0, 0, { e: 3.0 }), P(bx(0.030, 0.060, 0.120, 0.014), plate2, -0.112, 0.088, 0, pl), P(bx(0.012, 0.010, 0.070, 0.004), glowC, -0.129, 0.092, 0, { e: 2.2 }),
      P(bx(0.090, 0.050, 0.110, 0.018), plate, 0.058, 0.046, 0, pl), P(bx(0.020, 0.026, 0.060, 0.006), blk, 0.102, 0.046, 0, { r: 0.6 }), P(bx(0.055, 0.050, 0.190, 0.016), plate2, 0.012, 0.050, 0, pl),
      P(K.cyl(0.036, 0.032, 0.026, 18, 0.007), plate, 0.0, 0.112, 0.114, { rx: PI / 2, r: 0.4, m: 0.1 }), P(K.cyl(0.036, 0.032, 0.026, 18, 0.007), plate, 0.0, 0.112, -0.114, { rx: -PI / 2, r: 0.4, m: 0.1 }), P(K.cyl(0.018, 0.018, 0.010, 14, 0.003), glowC, 0.0, 0.112, 0.130, { rx: PI / 2, e: 1.8 }), P(K.cyl(0.018, 0.018, 0.010, 14, 0.003), glowC, 0.0, 0.112, -0.130, { rx: PI / 2, e: 1.8 }),
      P(K.cyl(0.050, 0.058, 0.060, 16, 0.01), blk, -0.004, 0.004, 0, { r: 0.92 }), P(bx(0.030, 0.040, 0.050, 0.010), plate2, 0.096, 0.196, 0, { rz: 0.55, r: 0.4 })], 1.26, 1.20, 1.36);
    /* זרועות ורגליים: כל חלק לאורך ‎+Y מהמפרק */
    var UA = 0.156, FA = 0.160, TH = 0.208, SH = 0.198;
    function upArm(s) { return mk([P(K.tube(K.curve([[0, -0.01, 0], [0, UA * 0.5, 0], [0, UA + 0.012, 0]], 10), function (t) { return mix(0.047, 0.040, t) * (1 + 0.04 * sin(t * 30)); }, lo ? 8 : 14), suit, 0, 0, 0, cl), P(K.sph(0.052, lo ? 10 : 18), suit2, 0, 0, 0, cl), P(bx(0.105, 0.098, 0.052, 0.022), col, 0, 0.020, 0.040, ac), P(bx(0.112, 0.020, 0.056, 0.008), plate, 0, 0.068, 0.042, pl)], AW, 1, AW); }
    function lowArm(s) { return mk([P(K.sph(0.041, lo ? 8 : 14), suit2, 0, 0, 0, cl), P(K.tube(K.curve([[0, 0, 0], [0, FA * 0.5, 0], [0, FA, 0]], 8), function (t) { return mix(0.041, 0.031, t); }, lo ? 8 : 14), suit, 0, 0, 0, cl), P(bx(0.066, FA * 0.70, 0.030, 0.012), plate, 0, FA * 0.50, 0.027, pl), P(bx(0.040, FA * 0.34, 0.012, 0.004), col, 0, FA * 0.50, 0.044, ac)], AW, 1, AW); }
    function hand(cu) { var L = G.gloveHand(AA, cu); return mk(L.map(function (q) { q.scale(0.94, 0.94, 0.94); return q; })); }
    function thigh() { return mk([P(K.sph(0.060, lo ? 10 : 16), suit, 0, 0, 0, cl), P(K.tube(K.curve([[0, 0, 0], [0, TH * 0.5, 0], [0, TH, 0]], 10), function (t) { return mix(0.063, 0.048, t) * (1 + 0.03 * sin(t * 26)); }, lo ? 8 : 16), suit, 0, 0, 0, cl), P(bx(0.078, TH * 0.56, 0.034, 0.014), col, 0, TH * 0.46, 0.043, ac), P(bx(0.050, 0.020, 0.012, 0.004), plate, 0, TH * 0.30, 0.061, pl), P(bx(0.070, TH * 0.40, 0.022, 0.010), plate2, 0, TH * 0.42, -0.050, pl), P(bx(0.088, 0.018, 0.112, 0.007), blk, 0, TH * 0.72, 0, { r: 0.8 })], LW, 1, LW); }
    function shin() { return mk([P(K.sph(0.050, lo ? 10 : 16), suit2, 0, 0, 0, cl), P(bx(0.074, 0.066, 0.040, 0.018), plate, 0, -0.002, 0.036, pl), P(K.tube(K.curve([[0, 0, 0], [0, SH * 0.45, -0.006], [0, SH, 0]], 10), function (t) { return mix(0.047, 0.037, t) * (1 + 0.12 * Math.exp(-Math.pow((t - 0.3) / 0.2, 2))); }, lo ? 8 : 16), suit, 0, 0, 0, cl), P(bx(0.072, SH * 0.58, 0.032, 0.013), col, 0, SH * 0.55, 0.033, ac), P(bx(0.066, SH * 0.46, 0.026, 0.011), col, 0, SH * 0.46, -0.044, ac), P(bx(0.030, SH * 0.30, 0.010, 0.004), blk, 0, SH * 0.46, -0.058, { r: 0.6 })], LW, 1, LW); }
    function boot() { return mk([P(bx(0.155, 0.052, 0.082, 0.020), blk, 0.026, -0.004, 0, { r: 0.75 }), P(bx(0.168, 0.018, 0.092, 0.007), '#07080a', 0.026, -0.031, 0, { r: 0.95 }), P(bx(0.055, 0.030, 0.084, 0.013), plate2, 0.082, 0.004, 0, pl), P(K.cyl(0.046, 0.042, 0.060, 14, 0.01), blk, -0.010, 0.030, 0, { r: 0.8 }), P(bx(0.020, 0.012, 0.086, 0.004), col, -0.012, 0.050, 0, ac)], 1.24, 1.14, 1.42); }
    var arm = [{ u: upArm(1), f: lowArm(1), h: hand({ curl: [[0.42, 0.55, 0.35], [1.42, 1.35, 0.75], [1.48, 1.35, 0.75], [1.50, 1.35, 0.75]], thumb: [[-0.040, 0.034, -0.014], [-0.046, 0.060, -0.032], [-0.040, 0.078, -0.052]] }) }, { u: upArm(-1), f: lowArm(-1), h: hand({ left: true, curl: [[0.55, 0.85, 0.55], [0.62, 0.90, 0.6], [0.70, 0.92, 0.6], [0.80, 0.95, 0.6]], thumb: [[-0.046, 0.030, -0.018], [-0.056, 0.048, -0.042], [-0.046, 0.060, -0.066]] }) }], leg = [{ t: thigh(), s: shin(), b: boot() }, { t: thigh(), s: shin(), b: boot() }];
    /* הרובה והצעיף */
    var gunG = new T.Group(), RS = 0.72, rifle = G.sniperRifle(Object.assign({}, AA, { mat: mat })); rifle.scale.setScalar(RS); rifle.rotation.y = -PI / 2; gunG.add(rifle); bodyG.add(gunG);      // הקנה (‎-Z) פונה ל-‎+X
    var SN = 7, sg = new T.PlaneGeometry(1, 1, 2, SN - 1), sm = new T.MeshStandardMaterial({ color: col, roughness: 0.9, side: T.DoubleSide, emissive: col, emissiveIntensity: 0.12 }), scarf = new T.Mesh(sg, sm), pt = []; scarf.frustumCulled = false; scarf.castShadow = true; for (i = 0; i < SN; i++) pt.push({ p: new V3(), o: new V3() }); root.add(bodyG); (A.scene || root).add(scarf);
    /* ── עזרים לתנוחה ── */
    var X = new V3(), Y = new V3(), Z = new V3(), M = new T.Matrix4(), a = new V3(), b = new V3(), c = new V3(), d = new V3(), e = new V3(), q0 = new T.Quaternion();
    function bone(m, A0, B0, zx, zy, zz) { Y.copy(B0).sub(A0).normalize(); Z.set(zx, zy, zz); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z); m.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); m.position.copy(A0); }
    // מפרק אמצעי: מ-A ל-C עם אורכים l1, l2, והכיוון שאליו הברך או המרפק פונים
    function joint(A0, C0, l1, l2, hx, hy, hz, out) { d.copy(C0).sub(A0); var L = d.length(), mx = (l1 + l2) * 0.999; if (L > mx) { C0.copy(A0).addScaledVector(d, mx / L); d.copy(C0).sub(A0); L = mx; } d.divideScalar(L || 1); var k = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); e.set(hx, hy, hz); e.addScaledVector(d, -e.dot(d)).normalize(); out.copy(A0).addScaledVector(d, k).addScaledVector(e, h); }
    var w = { ph: 0, mv: 0, air: 0, yaw: 0, dead: 0, sw: 0, rec: 0, lean: 0 }, sh = new V3(), hd = new V3(), el = new V3(), hip = new V3(), kn = new V3(), ft = new V3(), RR = rifle.userData, tmp = new V3();
    /* o = { x, y, z, a, p, v (מהירות), mvA (כיוון התנועה ביחס למבט), air, dt, kick, bolt (0..1), dead (שניות מאז הנפילה או -1), hit: מאיפה בא הכדור ביחס לגוף, cheer (0..1 ניצחון), step(צד) } */
    function pose(o) {
      var dt = Math.min(0.05, o.dt || 0.016), k, s, i; w.mv += (clamp((o.v || 0) / 3, 0, 1) - w.mv) * Math.min(1, dt * 10); w.air += ((o.air ? 1 : 0) - w.air) * Math.min(1, dt * 12); w.rec = Math.max((o.kick || 0), w.rec - dt * 5);
      var bk = Math.abs(o.mvA || 0) > 1.9, ya = bk ? Math.atan2(sin(o.mvA + PI), cos(o.mvA + PI)) : (o.mvA || 0); w.yaw += (clamp(ya, -0.95, 0.95) * w.mv - w.yaw) * Math.min(1, dt * 9); var ph0 = w.ph; w.ph += (o.v || 0) * dt * 7.4 * (bk ? -1 : 1); if (o.step && w.mv > 0.5 && !o.air) for (i = 0; i < 2; i++) if (Math.floor((ph0 + i * PI) / TAU) !== Math.floor((w.ph + i * PI) / TAU)) o.step(i ? -1 : 1);
      var dead = o.dead >= 0, dk = dead ? o.dead : 0, fall = dead ? smooth(0.0, 0.55, dk) : 0, kneel = dead ? smooth(0, 0.28, dk) * (1 - smooth(0.28, 0.6, dk) * 0.5) : 0;
      root.position.set(o.x, o.z, o.y); root.rotation.y = -o.a;
      bodyG.rotation.set(0, 0, 0); bodyG.position.set(0, 0, 0); if (dead) { var hb = o.hit || 0; bodyG.rotation.set(sin(hb) * fall * 1.45, 0, cos(hb) * fall * 1.5); bodyG.position.set(-cos(hb) * fall * 0.18, fall * 0.06, sin(hb) * fall * 0.18); }
      var bob = Math.abs(sin(w.ph)) * 0.020 * w.mv, br = sin(G.time.value * 1.9) * 0.003, crouch = 0.018 + 0.012 * w.mv + kneel * 0.17 - w.air * 0.02, HY = 0.456 - crouch + bob; pelvis.position.set(-0.012, HY + 0.025, 0); pelvis.rotation.set(0, -w.yaw * 0.7, sin(w.ph) * 0.03 * w.mv);
      var ch = o.cheer || 0, P0 = mix(clamp(o.p || 0, -1.2, 1.2), 0.95, ch), pb = P0 * 0.42; if (ch) { var hp2 = Math.abs(sin(G.time.value * 5.2)) * 0.13 * ch; bodyG.position.y += hp2; w.air = Math.max(w.air, hp2 * 4); } var ln = -0.10 - 0.05 * w.mv - w.rec * -0.05 + (dead ? 0.35 * fall : 0); chest.position.set(-0.012, HY + 0.052, 0); chest.rotation.set(0, -w.yaw * 0.16 - 0.26, ln + pb); chest.rotation.order = 'YZX';
      q0.setFromEuler(chest.rotation); tmp.set(0.004, 0.268, 0).applyQuaternion(q0).add(chest.position); head.position.copy(tmp); head.rotation.order = 'YZX'; head.rotation.set(dead ? fall * 0.5 : 0.10, 0, P0 * 0.62 - 0.03 + (dead ? fall * 0.7 : 0));
      /* הרובה: הקת בכתף ימין, הקנה בגובה 0.76 */
      sh.set(0.040, 0.232, 0.122).applyQuaternion(q0).add(chest.position); gunG.rotation.order = 'YZX'; gunG.rotation.set(0, 0, P0 + w.rec * 0.10); var rl = w.rec * 0.035;
      b.set(-0.205, 0, 0); b.applyEuler(gunG.rotation); gunG.position.set(sh.x + 0.015 - b.x - rl, 0.716 - crouch * 0.5 + br + bob * 0.6 - b.y + (dead ? -0.10 * fall : 0), 0.088); if (dead) { gunG.rotation.z += -fall * 0.7; gunG.rotation.x = fall * 1.1; gunG.position.x += 0.05 * fall; gunG.position.z += 0.10 * fall; }
      gunG.updateMatrix(); rifle.updateMatrix(); var bo = G.boltAt(rifle, o.bolt === undefined ? 1 : o.bolt), hk = bo.hand;
      function onGun(px, py, pz, out) { return out.set(px, py, pz).applyMatrix4(rifle.matrix).applyMatrix4(gunG.matrix); }
      for (i = 0; i < 2; i++) {
        s = i ? -1 : 1; a.set(-0.004, 0.226, 0.176 * s).applyQuaternion(q0).add(chest.position);
        if (i === 0) { onGun(mix(0.0285, 0.082, hk), mix(-0.034, 0.020 + bo.up * 0.03, hk), mix(0.076, 0.115 + bo.back * 0.09, hk), hd); } else onGun(-0.052, 0.012, -0.262, hd);
        joint(a, hd, UA, FA, i ? 0.05 : -0.25, -1, i ? -0.45 : 0.75, el); bone(arm[i].u, a, el, i ? 0.2 : -0.1, 0.25, s); bone(arm[i].f, el, hd, i ? 0.1 : -0.2, -0.3, s);
        // כיוון כף היד: לפי הרובה
        if (i === 0) { a.set(-0.10, 0.10, -1).lerp(tmp.set(-0.10, 0.30, -0.62), hk); b.set(1, 0.10, -0.12).lerp(tmp.set(0.55, 0.75, 0.25), hk); } else { a.set(0.78, 0.10, -0.62); b.set(0.05, -1, 0.05); }
        a.transformDirection(rifle.matrix).transformDirection(gunG.matrix); b.transformDirection(rifle.matrix).transformDirection(gunG.matrix); c.copy(hd).add(a); bone(arm[i].h, hd, c, b.x, b.y, b.z);
      }
      /* רגליים: צעדים לכיוון התנועה */
      var st = 0.175 * w.mv, cy = cos(w.yaw), sy = sin(w.yaw);
      for (i = 0; i < 2; i++) {
        s = i ? -1 : 1; k = w.ph + (i ? PI : 0); hip.set(-0.012, HY, 0.090 * s); var swing = cos(k) * st, lift = Math.max(0, sin(k)) * 0.085 * w.mv, idle = 1 - w.mv, fx = (i ? 0.075 : -0.085) * idle, fz = (i ? 0.02 : 0.03) * s * idle;
        ft.set(-0.012 + cy * swing + fx - sy * 0 , 0.045 + lift + w.air * (i ? 0.13 : 0.07), 0.112 * s + sy * swing + fz); if (w.air > 0.01) ft.x += w.air * (i ? 0.05 : -0.09); if (dead) { ft.y = mix(ft.y, 0.045, fall); ft.x += (i ? 0.10 : -0.06) * fall; }
        a.copy(hip); joint(a, ft, TH, SH, cy, 0.12, sy * 0.9 + s * 0.16, kn); bone(leg[i].t, a, kn, cy, 0, sy + s * 0.12); bone(leg[i].s, kn, ft, cy, 0, sy + s * 0.12); leg[i].b.position.copy(ft); leg[i].b.rotation.order = 'YZX'; leg[i].b.rotation.set(0, -w.yaw - s * 0.16 * idle, (sin(k) > 0 ? -0.55 * sin(k) : 0.0) * w.mv - w.air * 0.45);
      }
      /* צעיף: שרשרת קטנה שנגררת מאחור */
      root.updateMatrixWorld(true); tmp.set(-0.062, 0.300, -0.030).applyQuaternion(q0).add(chest.position).applyMatrix4(bodyG.matrixWorld); if (!w.sw || tmp.distanceTo(pt[0].p) > 1) { w.sw = 1; pt.forEach(function (q, j) { q.p.set(tmp.x - cos(o.a) * j * 0.03, tmp.y - j * 0.025, tmp.z - sin(o.a) * j * 0.03); q.o.copy(q.p); }); }
      pt[0].p.copy(tmp); var wind = sin(G.time.value * 3.1 + o.x) * 0.5; for (i = 1; i < SN; i++) { var q = pt[i]; tmp.copy(q.p).sub(q.o).multiplyScalar(0.90); q.o.copy(q.p); q.p.add(tmp); q.p.y -= 3.2 * dt * dt * 8; q.p.x += (-cos(o.a) * 0.9 + sin(o.a) * wind) * dt * dt * 10; q.p.z += (-sin(o.a) * 0.9 - cos(o.a) * wind) * dt * dt * 10; }
      for (var it = 0; it < 4; it++) for (i = 1; i < SN; i++) { d.copy(pt[i].p).sub(pt[i - 1].p); var l = d.length() || 1e-4, over = (l - 0.040) / l; if (i === 1) pt[i].p.addScaledVector(d, -over); else { pt[i].p.addScaledVector(d, -over * 0.5); pt[i - 1].p.addScaledVector(d, over * 0.5); } }
      var pa = sg.attributes.position; for (i = 0; i < SN; i++) { var wd = 0.036 * (1 + i * 0.09), nx = -sin(o.a), nz = cos(o.a); for (var j = 0; j < 3; j++) { var f = (j - 1) * wd, tw = sin(i * 0.9 + G.time.value * 2.2) * 0.012 * i / SN; pa.setXYZ(i * 3 + j, pt[i].p.x + nx * f, pt[i].p.y + (j === 1 ? 0.008 : 0) + tw * (j - 1), pt[i].p.z + nz * f); } } pa.needsUpdate = true; sg.computeVertexNormals();
      u.uDis.value = dead ? smooth(0.55, 1.35, dk) * 1.001 : 0; sm.opacity = 1; scarf.visible = root.visible && !(dead && dk > 0.7); u.uHit.value = dead ? Math.max(0, 1 - dk * 3.2) : 0; w.fallen = fall;
    }
    root.userData = { pose: pose, rifle: rifle, gun: gunG, scarf: scarf, u: u, mats: [mat, sm], height: 1.06, muzzle: function (out) { return out.set(RR.muzzle[0], RR.muzzle[1], RR.muzzle[2]).applyMatrix4(rifle.matrixWorld); }, chestAt: function (out) { return out.copy(chest.position).applyMatrix4(bodyG.matrixWorld); }, reset: function () { w.sw = 0; w.mv = w.air = w.yaw = w.rec = 0; } };
    return root;
  };

  /* ── לעמוד התצוגה ── */
  G.show = G.show || {};
  G.show.rifle = function (A, Q) { var g = G.sniperRifle({ T: A.T, V: A.V, K: A.K, mat: G.gearMat(A.V, {}), col: Q.get('col') || '#a877ff' }), o = new A.T.Group(); g.position.y = 0.5; g.scale.setScalar(+Q.get('k') || 1); o.add(g); if (Q.get('bolt')) G.boltAt(g, +Q.get('bolt')); if (Q.get('arms')) { var h = G.gunArms({ T: A.T, V: A.V, K: A.K, mat: G.gearMat(A.V, {}), col: Q.get('col') || '#a877ff' }); g.add(h); h.userData.pose(Q.get('bolt') ? G.boltAt(g, +Q.get('bolt')) : null); } return o; };
  G.show.fighter = function (A, Q) {
    var o = new A.T.Group(), f = G.fighter({ T: A.T, V: A.V, K: A.K, col: Q.get('col') || '#ff4d8d', scene: o }), t0 = 0, num = function (k, d) { return Q.get(k) === null ? d : +Q.get(k); }; o.add(f); if (Q.get('box')) { var c = new A.T.Mesh(new A.T.CylinderGeometry(0.3, 0.3, 1.06, 32, 1, true), new A.T.MeshBasicMaterial({ color: '#00ff88', wireframe: true })); c.position.y = 0.53; o.add(c); }
    o.userData.tick = function (t) { var dt = t0 ? t - t0 : 0.016; t0 = t; f.userData.pose({ x: 0, y: 0, z: num('z', 0), a: 0, p: num('p', 0), v: num('v', 0), mvA: num('mv', 0), air: !!num('air', 0), dt: dt, kick: num('kick', 0), bolt: num('bolt', 1), dead: num('dead', -1), hit: num('hit', 0) }); }; return o;
  };
})();
