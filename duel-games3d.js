/* ============================================================
   1v1 בתלת-ממד: מירוץ, סנייפר ובלוקים נופלים (Three.js + דגמים חופשיים של Kenney, CC0).
   נטען אחרי duel-games2.js ומחליף את שלושת המשחקים האלה. החוקים והשרת לא משתנים, רק מה שרואים.
   אם אין WebGL או שהטעינה נכשלה, נשאר המשחק השטוח מ-duel-games2.js.
   ============================================================ */
(function () {
  'use strict';
  var D = window.Duel; if (!D || !D.three || !D.games) return;
  var H = D.h, fitCanvas = H.fitCanvas, rrect = H.rrect, colors = H.colors, X3 = D.three;
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function angd(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }      // a פחות b, בין -PI ל-PI
  function font(px, w) { return (w || 800) + ' ' + Math.round(px) + 'px Heebo, sans-serif'; }
  function label(g, txt, x, y, px, col, w) { g.font = font(px, w); g.fillStyle = col || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y); }
  function outlined(g, txt, x, y, px, col) { g.font = font(px, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.28; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(txt, x, y); g.fillStyle = col || '#fff'; g.fillText(txt, x, y); }
  function url(p) { return new URL(p, document.baseURI).href; }

  /* ───── טעינה: הדגמים (GLB) והכלים של Three שיושבים ב-lib ───── */
  var gltfP = null, bguP = null, skelP = null;
  function loadGLTF() { if (!gltfP) gltfP = import(url('lib/GLTFLoader.js')).catch(function (e) { gltfP = null; throw e; }); return gltfP; }
  function loadBGU() { if (!bguP) bguP = import(url('lib/BufferGeometryUtils.js')).catch(function (e) { bguP = null; throw e; }); return bguP; }
  function loadSkel() { if (!skelP) skelP = import(url('lib/SkeletonUtils.js')).catch(function (e) { skelP = null; throw e; }); return skelP; }
  function loadModels(list) {                                 // ['toy/tree', ...] → { tree: Object3D }
    if (!list.length) return Promise.resolve({});
    return loadGLTF().then(function (G) {
      var ld = new G.GLTFLoader();
      return Promise.all(list.map(function (n) {
        return new Promise(function (ok, bad) { ld.load(url('models/' + n + '.glb'), function (g) { g.scene.userData.clips = g.animations || []; ok(g.scene); }, undefined, bad); });
      })).then(function (arr) { var o = {}; list.forEach(function (n, i) { o[n.split('/').pop()] = arr[i]; }); return o; });
    });
  }
  function loadImg(src) { return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = bad; im.src = url(src); }); }

  // עוטף משחק תלת-ממדי: טוען, ואם משהו נכשל (גם באמצע) חוזר למשחק השטוח
  function with3D(name, need, make) {
    var Orig = D.games[name];
    D.games[name] = function (ctx) {
      var inner = null, gone = false, lastS = null, flat = false;
      function fall(e) {
        if (window.console) console.warn(name + ': 3d off', e);
        if (gone || flat) return; flat = true;
        [].forEach.call(ctx.canvas.parentNode.querySelectorAll('.dg-gl'), function (x) { x.remove(); });
        inner = Orig(ctx); if (lastS) inner.state(lastS);
      }
      var imgKeys = Object.keys(need.imgs || {});
      Promise.all([X3.load(), loadBGU(), loadModels(need.models || []), need.img ? loadImg(need.img) : null, need.skel ? loadSkel() : null,
        Promise.all(imgKeys.map(function (k) { return loadImg(need.imgs[k]); }))]).then(function (r) {
        if (gone) return;
        var T = r[0], L = null, scene = new T.Scene();
        try { L = X3.glLayer(T, ctx.canvas); L.R.shadowMap.type = T.PCFShadowMap; var imgs = {}; imgKeys.forEach(function (k, i) { imgs[k] = r[5][i]; });
          inner = make(ctx, T, { bgu: r[1], M: r[2], img: r[3], skel: r[4], imgs: imgs }, L, scene); if (lastS) inner.state(lastS); }
        catch (e) { if (L) try { L.destroy(scene); } catch (e2) {} inner = null; fall(e); }
      }, fall);
      return {
        state: function (s) { lastS = s; if (inner) inner.state(s); },
        status: function () { return inner && inner.status ? inner.status() : ''; },
        frame: function (dt) {
          if (!inner) { var f = fitCanvas(ctx.canvas), g = ctx.canvas.getContext('2d'); g.clearRect(0, 0, f.w, f.h); label(g, 'טוען…', f.w / 2, f.h / 2, 18 * f.dpr, 'rgba(255,255,255,0.7)'); return; }
          if (flat) { inner.frame(dt); return; }
          try { inner.frame(dt); } catch (e) { try { inner.destroy(); } catch (e2) {} inner = null; fall(e); }
        },
        destroy: function () { gone = true; if (inner) inner.destroy(); },
      };
    };
  }

  /* ───── כלים קטנים לבניית עולם ───── */
  function canvasTex(T, w, h, draw, rep) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  function speck(g, w, h, n, cols, r) { for (var i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; var s = 1 + Math.random() * (r || 2); g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
  function skyDome(T, stops) {                               // שמיים: כיפה עם מעבר צבעים, נוסעת עם המצלמה
    var tex = canvasTex(T, 8, 256, function (g) { var gr = g.createLinearGradient(0, 0, 0, 256); stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); }); g.fillStyle = gr; g.fillRect(0, 0, 8, 256); });
    var m = new T.Mesh(new T.SphereGeometry(1500, 24, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = -10; m.frustumCulled = false; return m;
  }
  function tint(T, geo, col) {                                // צובע גוף שלם בצבע אחד (צבע לכל קודקוד)
    var c = new T.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo;
  }
  // חלק אחד של דגם שבנוי מצורות פשוטות: צבע, מיקום, סיבוב, מתיחה
  function part(T, geo, col, x, y, z, o) {
    o = o || {}; geo = geo.index ? geo.toNonIndexed() : geo;
    if (o.s) geo.scale(o.s[0], o.s[1], o.s[2]);
    if (o.rx) geo.rotateX(o.rx); if (o.rz) geo.rotateZ(o.rz); if (o.ry) geo.rotateY(o.ry);
    geo.translate(x, y, z); return tint(T, geo, col);
  }
  /* רובה צלפים שנבנה בקוד: ידית במרכז, הקנה קדימה (z שלילי). col = הצבע של השחקן */
  function sniperRifle(T, A, col, lensCol) {
    var C = new T.Color(col), body = '#' + C.clone().multiplyScalar(0.62).getHexString(), acc = '#' + C.clone().lerp(new T.Color('#ffffff'), 0.25).getHexString();
    var gm = '#2a2d38', gm2 = '#3b3f4d', blk = '#15161c', PI2 = Math.PI / 2, B = function (w, h, d) { return new T.BoxGeometry(w, h, d); }, Z = function (r0, r1, l, n) { return new T.CylinderGeometry(r0, r1, l, n || 14); };
    var parts = [
      part(T, B(0.034, 0.1, 0.046), blk, 0, -0.052, 0.012, { rx: -0.32 }),                          // ידית
      part(T, B(0.03, 0.006, 0.07), gm, 0, -0.045, -0.035),                                          // מגן הדק
      part(T, B(0.006, 0.026, 0.006), gm2, 0, -0.03, -0.03, { rx: 0.3 }),                            // הדק
      part(T, B(0.062, 0.066, 0.27), body, 0, 0.008, -0.07),                                         // גוף
      part(T, B(0.064, 0.012, 0.27), gm, 0, 0.046, -0.07),                                           // מסילה למעלה
      part(T, B(0.044, 0.08, 0.07), blk, 0, -0.052, -0.105, { rx: 0.12 }),                           // מחסנית
      part(T, B(0.064, 0.064, 0.25), body, 0, 0.004, -0.325),                                        // מגן יד
      part(T, B(0.066, 0.01, 0.2), acc, 0, -0.02, -0.33),                                            // פס צבע בצד
      part(T, Z(0.0145, 0.0145, 0.36), gm, 0, 0.012, -0.5, { rx: PI2 }),                             // קנה
      part(T, Z(0.019, 0.019, 0.05), gm2, 0, 0.012, -0.47, { rx: PI2 }),
      part(T, B(0.044, 0.036, 0.075), gm2, 0, 0.012, -0.705),                                        // בולם רתע
      part(T, B(0.046, 0.008, 0.012), blk, 0, 0.012, -0.69), part(T, B(0.046, 0.008, 0.012), blk, 0, 0.012, -0.715),
      part(T, B(0.042, 0.046, 0.1), blk, 0, -0.002, 0.11),                                           // חיבור לקת
      part(T, B(0.052, 0.074, 0.2), body, 0, -0.018, 0.24),                                          // קת
      part(T, B(0.05, 0.026, 0.13), acc, 0, 0.032, 0.225),                                           // משענת לחי
      part(T, B(0.058, 0.118, 0.026), blk, 0, -0.03, 0.35),                                          // כרית
      part(T, Z(0.0065, 0.0065, 0.05), gm2, 0.032, 0.022, 0.005, { rz: PI2 }),                       // ידית הבריח
      part(T, new T.SphereGeometry(0.013, 10, 8), blk, 0.062, 0.008, 0.005),
      part(T, Z(0.0045, 0.0045, 0.17), gm, 0.016, -0.034, -0.4, { rx: PI2 }), part(T, Z(0.0045, 0.0045, 0.17), gm, -0.016, -0.034, -0.4, { rx: PI2 }),   // רגליות מקופלות
      // כוונת
      part(T, Z(0.021, 0.021, 0.2), gm, 0, 0.088, -0.08, { rx: PI2 }),
      part(T, Z(0.031, 0.021, 0.07), gm, 0, 0.088, -0.215, { rx: -PI2 }),
      part(T, Z(0.033, 0.033, 0.012), acc, 0, 0.088, -0.25, { rx: PI2 }),
      part(T, Z(0.026, 0.021, 0.05), gm, 0, 0.088, 0.043, { rx: PI2 }),
      part(T, Z(0.028, 0.028, 0.03), blk, 0, 0.088, 0.075, { rx: PI2 }),
      part(T, Z(0.012, 0.012, 0.03), gm2, 0, 0.118, -0.08), part(T, Z(0.012, 0.012, 0.03), gm2, 0.03, 0.088, -0.08, { rz: PI2 }),
      part(T, Z(0.013, 0.013, 0.008), acc, 0, 0.134, -0.08),
      part(T, B(0.03, 0.036, 0.018), blk, 0, 0.062, -0.02), part(T, B(0.03, 0.036, 0.018), blk, 0, 0.062, -0.145),     // טבעות
    ];
    var g = new T.Group(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 });
    if (A.env) mat.envMap = A.env;
    g.add(new T.Mesh(A.bgu.mergeGeometries(parts), mat));
    var lens = new T.MeshBasicMaterial({ color: lensCol || '#7fe8ff', toneMapped: false });
    var front = new T.Mesh(new T.CircleGeometry(0.026, 18), lens); front.position.set(0, 0.088, -0.2515); front.rotation.y = Math.PI; g.add(front);
    var back = new T.Mesh(new T.CircleGeometry(0.022, 18), new T.MeshBasicMaterial({ color: '#0b2a36' })); back.position.set(0, 0.088, 0.0905); g.add(back);
    g.userData.muzzle = -0.75;
    return g;
  }
  /* הידיים בגוף ראשון, בתוך המרחב של הרובה: יד ימין על הידית, יד שמאל מתחת למגן היד, והאמות יורדות לפינות המסך */
  function holdArms(T, rifle, col) {
    var skin = new T.MeshStandardMaterial({ color: '#f0a078', roughness: 0.8 }), sl = new T.MeshStandardMaterial({ color: col, roughness: 0.75 }), cuff = new T.MeshStandardMaterial({ color: new T.Color(col).multiplyScalar(0.62), roughness: 0.75 });
    function box(w, h, d, m, x, y, z, rx) { var o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; rifle.add(o); return o; }
    function limb(a, b, w, m) { var A = new T.Vector3().fromArray(a), B = new T.Vector3().fromArray(b), o = new T.Mesh(new T.BoxGeometry(w, w * 0.9, A.distanceTo(B)), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.up.set(0, 1, 0); o.lookAt(B); rifle.add(o); return o; }
    box(0.056, 0.066, 0.062, skin, 0.004, -0.064, 0.012, -0.32);                                  // יד ימין סביב הידית
    box(0.02, 0.022, 0.05, skin, -0.02, -0.03, -0.012, 0);                                         // האגודל
    limb([0.012, -0.085, 0.05], [0.032, -0.104, 0.085], 0.078, cuff);                               // שרוול
    limb([0.03, -0.1, 0.08], [0.15, -0.22, 0.44], 0.072, sl);                                       // אמה ימין
    box(0.072, 0.046, 0.085, skin, 0, -0.05, -0.36, 0);                                            // יד שמאל מתחת למגן היד
    box(0.014, 0.03, 0.07, skin, 0.034, -0.024, -0.36, 0); box(0.014, 0.03, 0.07, skin, -0.034, -0.024, -0.36, 0);   // אצבעות משני הצדדים
    limb([-0.004, -0.07, -0.33], [-0.02, -0.09, -0.29], 0.08, cuff);
    limb([-0.016, -0.085, -0.3], [-0.22, -0.26, 0.0], 0.074, sl);                                   // אמה שמאל
  }
  function inst(T, geo, mat, list, shadow) {                  // הרבה עותקים של אותו דגם: [x, y, z, סיבוב, גודל, גובה]
    var m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)), d = new T.Object3D();
    m.count = list.length;
    list.forEach(function (p, i) { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[3] || 0, 0); d.scale.set(p[4], p[5] || p[4], p[4]); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.castShadow = !!shadow; m.frustumCulled = false; return m;
  }
  function firstMesh(o) { var r = null; o.traverse(function (m) { if (m.isMesh && !r) r = m; }); return r; }
  function soften(o, shadow) {                                // מראה "צעצוע": לא מבריק, מטיל צל
    o.traverse(function (m) { if (m.isMesh) { m.castShadow = shadow !== false; [].concat(m.material).forEach(function (q) { q.metalness = 0; q.roughness = 0.8; }); } });
    return o;
  }
  // דגם מהחבילה, ממורכז על הרצפה ובגודל שביקשנו (by: 'h' גובה, 'w' רוחב)
  function prop(T, src, size, by) {
    var o = soften(src.clone(true)); o.updateMatrixWorld(true);
    var bx = new T.Box3().setFromObject(o), c = bx.getCenter(new T.Vector3()), sz = bx.getSize(new T.Vector3());
    o.position.x -= c.x; o.position.z -= c.z; o.position.y -= bx.min.y;
    var g = new T.Group(); g.add(o); g.scale.setScalar(size / (by === 'w' ? Math.max(sz.x, sz.z) : sz.y)); return g;
  }

  /* ═════════════ מירוץ, שני סיבובים, בסגנון קארטינג ═════════════
     אותם חוקים ואותם מקשים כמו במשחק השטוח. המצלמה מאחורי המכונית. צופים (OBS): מסך מפוצל, מכונית בכל חצי. */
  var RTH = [
    { // עיר בלילה: שקיעה סגולה, בניינים עם חלונות דולקים
      sky: [[0, '#0e0b36'], [0.3, '#43278a'], [0.46, '#d9559f'], [0.5, '#ffae7a'], [1, '#ffae7a']], fog: '#c77a9a', fogN: 170, fogF: 900,
      ground: '#2a2f63', ground2: '#333a78', verge: '#454d92', road: '#2d2d3d', line: '#ffffff', curb: ['#ff4d8d', '#2fd4ff'], wall: ['#ff4d8d', '#2a1f55'], dirt: '#5a4f8a',
      hemi: ['#cdbdff', '#3d3272', 1.9], sun: ['#ffd0e6', 1.7, [-50, 80, 60]], glow: 0.35, walls: 'neon', gate: '#ff9ad8', under: 0.75 },
    { // מדבר: שמש, חול, קקטוסים והרי שולחן
      sky: [[0, '#2582e0'], [0.34, '#78c2ff'], [0.5, '#ffe7b8'], [1, '#ffe7b8']], fog: '#ffe7b8', fogN: 200, fogF: 1000,
      ground: '#ecc884', ground2: '#e2b96f', verge: '#d9a55e', road: '#8a6c4c', line: '#fff3d6', noEdge: true, curb: ['#e8452c', '#fff6e6'], wall: ['#ffd23f', '#6b4423'], dirt: '#a8743c',
      hemi: ['#ffffff', '#c99a5a', 1.7], sun: ['#fff1d6', 2.1, [70, 110, 40]], glow: 0, walls: 'wood', gate: '#c98d52', under: 0.3 },
    { // שלג: אורנים, אנשי שלג והרים לבנים
      sky: [[0, '#2c7cd6'], [0.34, '#86c3ff'], [0.5, '#eef8ff'], [1, '#eef8ff']], fog: '#eef8ff', fogN: 180, fogF: 950,
      ground: '#f4f9ff', ground2: '#e6f0fa', verge: '#cfe2f2', road: '#6f8296', line: '#ffffff', frost: true, curb: ['#2f8fe6', '#ffffff'], wall: ['#ff5d5d', '#ffffff'], dirt: '#9bb4c9',
      hemi: ['#ffffff', '#b8cfe6', 1.7], sun: ['#fff8ea', 1.9, [-60, 100, -50]], glow: 0, walls: 'snow', gate: '#a9dcff', under: 0.3 },
  ];
  var RAMP_H = 0.85;
  function Race3D(ctx, T, A, L, scene) {
    var C = X3.raceCore(ctx, { splash: function (x, y) { splashAt(x, y); }, bump: function (k) { shake = Math.min(0.5, k * 0.035); }, spark: function (n) { sparkAt = performance.now(); } });
    var S = window.DuelShared, RC = S.RC, K = C.K, TR = K.T, cv = ctx.canvas, role = ctx.role, M = A.M, th = RTH[K.id] || RTH[0], myK = C.myK, opK = C.opK, myI = C.myI, car = C.car, gloveAt = C.gloveAt, blockAt = C.blockAt;
    var st = null, shake = 0, sparkAt = 0, skids = null;
    var R = L.R, cam = new T.PerspectiveCamera(62, 1, 0.4, 3200), rnd = S.rng(9000 + K.id * 77), c = colors(), v3 = new T.Vector3();
    var W2 = TR.w / 2, SW2 = TR.short.w / 2, N = K.N, SH = K.SH;
    R.toneMapping = T.NoToneMapping;

    /* ── איפה אפשר להציב קישוטים ── */
    var xs = K.S.map(function (p) { return p[0]; }), ys = K.S.map(function (p) { return p[1]; });
    var bb = { x0: Math.min.apply(0, xs), x1: Math.max.apply(0, xs), y0: Math.min.apply(0, ys), y1: Math.max.apply(0, ys) };
    bb.cx = (bb.x0 + bb.x1) / 2; bb.cy = (bb.y0 + bb.y1) / 2; bb.r = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 2;
    var wA = SH[Math.floor(K.w0 * (SH.length - 1))], wB = SH[Math.ceil(K.w1 * (SH.length - 1))], wAng = Math.atan2(wB[1] - wA[1], wB[0] - wA[0]), wX = (wA[0] + wB[0]) / 2, wY = (wA[1] + wB[1]) / 2;
    // קיצור הדרך שונה בכל מפה: עיר = תעלה שקופצים מעליה, מדבר = חול עמוק, שלג = אגם קפוא עם קרח דק. בכולם רק עם בוסט
    var KIND = K.kind, ZL = KIND === 'ice' ? RC.ICE_LEN : RC.WATER_LEN, STREAM = KIND === 'sand' ? 0 : KIND === 'ice' ? 40 : 30;
    function inStream(x, y, m) { if (!STREAM) return false; var dx = x - wX, dy = y - wY, s = dx * Math.cos(wAng) + dy * Math.sin(wAng), l = -dx * Math.sin(wAng) + dy * Math.cos(wAng); return Math.abs(s) < ZL / 2 + m + (KIND === 'ice' ? 6 : 0) && Math.abs(l) < STREAM / 2 + m; }
    function free(x, y, m) { var p = S.rcProject(K, x, y, -1); return Math.abs(p.d) > W2 + 3 + m && p.sd > SW2 + 1.2 + m && !inStream(x, y, m); }
    var taken = [];                                           // עיגולים תפוסים, שלא יעלו דברים אחד על השני
    function claim(x, y, r) { for (var i = 0; i < taken.length; i++) if (Math.hypot(taken[i][0] - x, taken[i][1] - y) < taken[i][2] + r) return false; taken.push([x, y, r]); return true; }
    function scatter(n, m, r, far, near) {                    // n נקודות פנויות מסביב למסלול
      var out = [], tries = 0;
      while (out.length < n && tries++ < n * 60) {
        var x = bb.x0 - far + rnd() * (bb.x1 - bb.x0 + far * 2), y = bb.y0 - far + rnd() * (bb.y1 - bb.y0 + far * 2);
        if (near) { var p = S.rcProject(K, x, y, -1); if (Math.abs(p.d) > W2 + 3 + near) continue; }
        if (free(x, y, m) && claim(x, y, r)) out.push([x, y]);
      }
      return out;
    }
    function offPt(P, closed, i, off) {                       // נקודה i על הקו, מוזזת הצידה
      var n = P.length, a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)], p = P[closed ? i % n : i];
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [p[0] - dy / l * off, p[1] + dx / l * off];
    }
    function ribbon(P, closed, o1, o2, y, per, i0, i1) {      // רצועה שטוחה לאורך הקו, מהיסט o1 עד o2
      var pos = [], uv = [], idx = [], n = 0; i0 = i0 || 0; if (i1 === undefined) i1 = closed ? P.length : P.length - 1;
      for (var i = i0; i <= i1; i++, n++) {
        var a = offPt(P, closed, i, o1), b = offPt(P, closed, i, o2);
        pos.push(a[0], y, a[1], b[0], y, b[1]); uv.push(0, i / per, 1, i / per);
        if (i < i1) { var k = n * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function wallGeo(P, closed, off, h, th2, per, ok) {       // קיר נמוך לאורך הקו, רק איפה שבאמת יש קיר
      var pos = [], uv = [], sg = off < 0 ? -1 : 1, n = closed ? P.length : P.length - 1;
      function quad(a, b, c2, d, u0, u1, v0, v1) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c2[0], c2[1], c2[2], a[0], a[1], a[2], c2[0], c2[1], c2[2], d[0], d[1], d[2]); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
      for (var i = 0; i < n; i++) {
        var t0 = offPt(P, closed, i, off + sg * 0.3), t1 = offPt(P, closed, i + 1, off + sg * 0.3);
        if (!ok(t0[0], t0[1]) || !ok(t1[0], t1[1])) continue;
        var a = offPt(P, closed, i, off), b = offPt(P, closed, i + 1, off), a2 = offPt(P, closed, i, off + sg * th2), b2 = offPt(P, closed, i + 1, off + sg * th2), u0 = i / per, u1 = (i + 1) / per;
        quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], u0, u1, 0, 0.8);
        quad([a2[0], 0, a2[1]], [b2[0], 0, b2[1]], [b2[0], h, b2[1]], [a2[0], h, a2[1]], u0, u1, 0, 0.8);
        quad([a[0], h, a[1]], [b[0], h, b[1]], [b2[0], h, b2[1]], [a2[0], h, a2[1]], u0, u1, 0.8, 1);
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
    }
    function flat(geo, mat, shadowOn) { var m = new T.Mesh(geo, mat); m.receiveShadow = shadowOn !== false; scene.add(m); return m; }

    /* ── שמיים, אור, אדמה ── */
    var sky = skyDome(T, th.sky); scene.add(sky);
    scene.fog = new T.Fog(th.fog, th.fogN, th.fogF);
    scene.add(new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]));
    var sun = new T.DirectionalLight(th.sun[0], th.sun[1]), sunDir = new T.Vector3(th.sun[2][0], th.sun[2][1], th.sun[2][2]).normalize();
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    var sc = sun.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 400; sc.updateProjectionMatrix();
    scene.add(sun); scene.add(sun.target);
    var gTex = canvasTex(T, 256, 256, function (g, w, h) { g.fillStyle = th.ground; g.fillRect(0, 0, w, h); speck(g, w, h, 500, [th.ground2, 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.04)'], 5); }, true);
    gTex.repeat.set(160, 160);
    var ground = flat(new T.PlaneGeometry(4000, 4000), new T.MeshStandardMaterial({ map: gTex, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(bb.cx, 0, bb.cy);

    /* ── הכביש, השוליים, אבני השפה, הקירות ── */
    var roadTex = canvasTex(T, 256, 256, function (g, w, h) {
      g.fillStyle = th.road; g.fillRect(0, 0, w, h); speck(g, w, h, 1300, th.frost ? ['rgba(255,255,255,0.22)', 'rgba(0,0,0,0.06)'] : th.noEdge ? ['rgba(255,235,200,0.12)', 'rgba(60,30,0,0.12)'] : ['rgba(255,255,255,0.045)', 'rgba(0,0,0,0.09)'], th.noEdge ? 3 : 2);
      g.fillStyle = th.line; if (!th.noEdge) { g.fillRect(5, 0, 6, h); g.fillRect(w - 11, 0, 6, h); } g.globalAlpha = 0.8; g.fillRect(w / 2 - 3, 0, 6, h * 0.5);
      if (th.frost) { g.globalAlpha = 0.35; g.fillStyle = '#ffffff'; for (var fi = 0; fi < 6; fi++) g.fillRect(Math.random() * w, 0, 2 + Math.random() * 4, h); }      // שלג: פסי כפור
    }, true);
    var vergeMat = new T.MeshStandardMaterial({ color: th.verge, roughness: 1 });
    flat(ribbon(K.S, true, -W2 - 3, W2 + 3, 0.05, 10), vergeMat);
    flat(ribbon(K.S, true, -W2, W2, 0.1, 10), new T.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }));
    var curbTex = canvasTex(T, 8, 32, function (g) { g.fillStyle = th.curb[0]; g.fillRect(0, 0, 8, 16); g.fillStyle = th.curb[1]; g.fillRect(0, 16, 8, 16); }, true);
    curbTex.magFilter = T.NearestFilter;
    var curbMat = new T.MeshStandardMaterial({ map: curbTex, roughness: 0.8, emissive: '#ffffff', emissiveMap: curbTex, emissiveIntensity: th.glow });
    flat(ribbon(K.S, true, W2 - 0.1, W2 + 0.9, 0.14, 3), curbMat); flat(ribbon(K.S, true, -W2 - 0.9, -W2 + 0.1, 0.14, 3), curbMat);
    var wallTex = canvasTex(T, 64, 32, function (g) {
      if (th.walls === 'wood') {                              // מדבר: גדר קרשים
        g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#a8703c'; for (var i = 0; i < 4; i++) g.fillRect(0, i * 8 + 1, 64, 6);
        g.fillStyle = 'rgba(40,20,5,0.5)'; g.fillRect(30, 0, 3, 32); g.fillRect(62, 0, 2, 32); return;
      }
      if (th.walls === 'snow') {                              // שלג: סוללת שלג
        var gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#bcd6ee'); g.fillStyle = gr; g.fillRect(0, 0, 64, 32);
        g.fillStyle = 'rgba(150,190,225,0.35)'; for (var j = 0; j < 7; j++) g.fillRect(Math.random() * 64, 10 + Math.random() * 20, 6 + Math.random() * 10, 2); return;
      }
      g.fillStyle = th.wall[0]; g.fillRect(0, 0, 32, 32); g.fillStyle = th.wall[1]; g.fillRect(32, 0, 32, 32); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 0, 64, 5);
    }, true);
    var wallMat = new T.MeshStandardMaterial({ map: wallTex, roughness: 0.7, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: wallTex, emissiveIntensity: th.glow });
    function isWall(x, y) { var p = S.rcProject(K, x, y, -1); return S.rcSurface(K, p) === 'wall'; }
    function isWallS(x, y) { var p = S.rcProject(K, x, y, -1); return S.rcSurface(K, p) === 'wall' && !(KIND !== 'sand' && p.st > K.w0 - 0.02 && p.st < K.w1 + 0.02 && p.sd < SW2 + 3); }
    [W2 + 3.1, -W2 - 3.1].forEach(function (o) { var m = flat(wallGeo(K.S, true, o, 0.95, 0.45, 4, isWall), wallMat); m.castShadow = true; });
    // קיצור הדרך: שביל עפר שנקטע בנחל
    var iw0 = Math.floor(K.w0 * (SH.length - 1)), iw1 = Math.ceil(K.w1 * (SH.length - 1));
    var dirtTex = canvasTex(T, 128, 128, function (g, w, h) { g.fillStyle = th.dirt; g.fillRect(0, 0, w, h); speck(g, w, h, 500, ['rgba(255,255,255,0.07)', 'rgba(0,0,0,0.1)'], 3); g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(26, 0, 12, h); g.fillRect(90, 0, 12, h); }, true);
    var dirtMat = new T.MeshStandardMaterial({ map: dirtTex, roughness: 1 });
    [[0, iw0], [iw1, SH.length - 1]].forEach(function (q) {
      flat(ribbon(SH, false, -SW2 - 1.2, SW2 + 1.2, 0.06, 10, q[0], q[1]), vergeMat);
      flat(ribbon(SH, false, -SW2, SW2, 0.08, 6, q[0], q[1]), dirtMat);
    });
    [SW2 + 1.3, -SW2 - 1.3].forEach(function (o) { var m = flat(wallGeo(SH, false, o, 0.95, 0.45, 4, isWallS), wallMat); m.castShadow = true; });
    if (KIND === 'sand') {                                    // חול עמוק: דיונות גליות, בלי כביש
      var sandTex = canvasTex(T, 128, 256, function (g, w, h) {
        g.fillStyle = '#f0c983'; g.fillRect(0, 0, w, h); speck(g, w, h, 900, ['rgba(255,255,255,0.12)', 'rgba(120,70,20,0.12)'], 2);
        for (var i = 0; i < 16; i++) { var y = i * h / 16; g.strokeStyle = 'rgba(170,110,45,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); for (var x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 18 + i) * 4); g.stroke(); }
      }, true);
      flat(ribbon(SH, false, -SW2 - 1.2, SW2 + 1.2, 0.09, 8, iw0, iw1), new T.MeshStandardMaterial({ map: sandTex, roughness: 1 }));
      var duneG = part(T, new T.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2), '#e9bd73', 0, 0, 0, { s: [1.6, 0.32, 1] }), dunes = [];
      for (var di = iw0 + 3; di < iw1 - 2; di += 3) { var dp = offPt(SH, false, di, (rnd() - 0.5) * SW2 * 1.3); dunes.push([dp[0], 0.05, dp[1], rnd() * TAU, 0.7 + rnd() * 0.5]); }
      scene.add(inst(T, duneG, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), dunes, true));
    }
    // התעלה (עיר) או האגם הקפוא (שלג)
    var waterTex = canvasTex(T, 64, 256, function (g, w, h) {
      if (KIND === 'ice') {                                   // קרח: תכלת-לבן עם סדקים
        g.fillStyle = '#bfe8fb'; g.fillRect(0, 0, w, h); speck(g, w, h, 300, ['rgba(255,255,255,0.5)', 'rgba(90,170,220,0.25)'], 3);
        g.strokeStyle = 'rgba(40,110,170,0.55)'; g.lineWidth = 1.5;
        for (var ci = 0; ci < 9; ci++) { var cx = Math.random() * w, cy = Math.random() * h; g.beginPath(); g.moveTo(cx, cy); for (var cj = 0; cj < 4; cj++) { cx += (Math.random() - 0.5) * 30; cy += (Math.random() - 0.5) * 40; g.lineTo(cx, cy); } g.stroke(); }
        return;
      }
      g.fillStyle = TR.theme.water; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
      for (var i = 0; i < 14; i++) { var y = (i + 0.5) * h / 14, x = 8 + (i * 23) % 34; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 5, x + 16, y); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
    }, true);
    waterTex.repeat.set(1, 3);
    var water = flat(KIND === 'ice' ? new T.CircleGeometry(1, 40) : new T.PlaneGeometry(ZL + 0.6, STREAM), new T.MeshStandardMaterial({ map: waterTex, roughness: KIND === 'ice' ? 0.08 : 0.25, metalness: KIND === 'ice' ? 0.1 : 0, emissive: KIND === 'ice' ? '#9fdcff' : TR.theme.water, emissiveIntensity: KIND === 'ice' ? 0.12 : 0.25 }));
    water.rotation.set(-Math.PI / 2, 0, -wAng); water.position.set(wX, 0.07, wY); water.visible = KIND !== 'sand';
    if (KIND === 'ice') { water.scale.set(ZL / 2 + 6, STREAM / 2, 1); waterTex.repeat.set(3, 3); }
    if (false) (function () {      // (השלט "רק עם בוסט" הוסר: מגלים לבד)
      var tx = canvasTex(T, 512, 160, function (g, w, h) {
        g.fillStyle = '#16161c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#16161c'; g.fillRect(20, 20, w - 40, h - 40);
        g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23f'; g.font = '900 64px Heebo, Arial'; g.fillText('רק עם בוסט', w / 2, h / 2 - 12);
        g.fillStyle = '#ffffff'; g.font = '700 30px Heebo, Arial'; g.fillText(KIND === 'ice' ? 'קרח דק' : KIND === 'sand' ? 'חול עמוק' : 'קפיצה מעל תעלה', w / 2, h / 2 + 42);
      });
      var sg = new T.Group(), board = new T.Mesh(new T.PlaneGeometry(4.2, 1.31), new T.MeshStandardMaterial({ map: tx, roughness: 0.6, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.35, side: T.DoubleSide })); board.position.y = 3.1; sg.add(board);
      [-1.7, 1.7].forEach(function (x) { var post = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 3.1, 8), new T.MeshStandardMaterial({ color: '#3a3d4d', roughness: 0.6 })); post.position.set(x, 1.55, -0.02); post.castShadow = true; sg.add(post); });
      var si = 2, sp = offPt(SH, false, si, SW2 + 2.2), sa = Math.atan2(SH[si + 1][1] - SH[si][1], SH[si + 1][0] - SH[si][0]);
      sg.position.set(sp[0], 0, sp[1]); sg.rotation.y = -sa - Math.PI / 2; scene.add(sg); claim(sp[0], sp[1], 2.4);
    })();

    /* ── רמפות. מזנקים כשעוברים את הקצה הגבוה במהירות ── */
    var RAMPS = K.jumps;
    var chevTex = canvasTex(T, 128, 64, function (g, w, h) {
      g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#16161c';
      for (var i = 0; i < 2; i++) { var x = i * 64 + 32; g.beginPath(); g.moveTo(x - 22, 56); g.lineTo(x, 28); g.lineTo(x + 22, 56); g.lineTo(x + 22, 38); g.lineTo(x, 10); g.lineTo(x - 22, 38); g.closePath(); g.fill(); }
    }, true);
    var rampTop = new T.MeshStandardMaterial({ map: chevTex, roughness: 0.7, side: T.DoubleSide }), rampSide = new T.MeshStandardMaterial({ color: '#e0a92b', roughness: 0.8, side: T.DoubleSide });
    RAMPS.forEach(function (r) {
      var g = new T.Group(), s0 = r.lip - r.len, s1 = r.lip, w = r.w / 2, h = RAMP_H;
      var top = new T.BufferGeometry();
      top.setAttribute('position', new T.Float32BufferAttribute([s0, 0, -w, s0, 0, w, s1, h, w, s0, 0, -w, s1, h, w, s1, h, -w], 3));
      var ru = Math.round(r.w / 2.4); top.setAttribute('uv', new T.Float32BufferAttribute([0, 0, ru, 0, ru, 1, 0, 0, ru, 1, 0, 1], 2)); top.computeVertexNormals();
      var body = new T.BufferGeometry();
      body.setAttribute('position', new T.Float32BufferAttribute([s1, h, -w, s1, h, w, s1, 0, w, s1, h, -w, s1, 0, w, s1, 0, -w, s0, 0, -w, s1, h, -w, s1, 0, -w, s0, 0, w, s1, 0, w, s1, h, w], 3)); body.computeVertexNormals();
      var m1 = new T.Mesh(top, rampTop), m2 = new T.Mesh(body, rampSide); m1.castShadow = m2.castShadow = true; m1.receiveShadow = true; g.add(m1, m2);
      g.position.set(r.x, 0.1, r.y); g.rotation.y = -r.a; scene.add(g);
    });
    function rampAt(x, y) {                                   // כמה גבוהה הרמפה מתחת לנקודה, ולאן היא עולה
      for (var i = 0; i < RAMPS.length; i++) {
        var r = RAMPS[i], dx = x - r.x, dy = y - r.y, s = dx * r.c + dy * r.s, l = -dx * r.s + dy * r.c;
        if (s >= r.lip - r.len && s <= r.lip && Math.abs(l) <= r.w / 2) return { h: RAMP_H * (s - (r.lip - r.len)) / r.len, a: r.a, slope: Math.atan(RAMP_H / r.len) };
      }
      return null;
    }

    /* ── קו הזינוק והשער ── */
    var sl = K.at(0, 0);
    var chk = canvasTex(T, 32, 32, function (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#101014'; g.fillRect(0, 0, 16, 16); g.fillRect(16, 16, 16, 16); }, true);
    chk.magFilter = T.NearestFilter; chk.repeat.set(1, TR.w / 2);
    var line = flat(new T.PlaneGeometry(2, TR.w), new T.MeshStandardMaterial({ map: chk, roughness: 0.8 })); line.rotation.set(-Math.PI / 2, 0, -sl.a); line.position.set(sl.x, 0.13, sl.y);
    function place(o, f, off, rot) { var p = K.at(f, off); o.position.set(p.x, o.position.y, p.y); o.rotation.y = -p.a + (rot || 0); scene.add(o); return p; }
    var gate = prop(T, M['gate-finish'], TR.w + 7, 'w'), gp = place(gate, 12 / N, 0, Math.PI / 2); claim(gp.x, gp.y, 11);
    gate.traverse(function (m) { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(th.gate); if (th.glow) { m.material.emissive = new T.Color(th.gate); m.material.emissiveIntensity = 0.25; } } });      // שער בצבע של המפה

    /* ── קישוטים ליד המסלול: יציעים, אוהלים, דגלים, מגדלי דגלים ── */
    function beside(name, size, by, f, off, rot, rad) {
      var p = K.at(f, off); if (!free(p.x, p.y, 0.4) || !claim(p.x, p.y, rad || 3)) return null;
      var o = prop(T, M[name], size, by); place(o, f, off, rot); return o;
    }
    [[0.012, 'grandStandCovered'], [0.04, 'grandStand'], [0.97, 'grandStandAwning']].forEach(function (q) {
      beside(q[1], 11, 'w', q[0], W2 + 10.5, Math.PI, 6.5); beside(q[1], 11, 'w', q[0], -W2 - 10.5, 0, 6.5);
    });
    K.ramps.forEach(function (r, i) {
      [1, -1].forEach(function (sd) { beside(i % 2 ? 'bannerTowerGreen' : 'bannerTowerRed', 7.5, 'h', r.f - 0.012, sd * (W2 + 5.2), 0, 1.5); beside(sd > 0 ? 'flagGreen' : 'flagRed', 5, 'h', r.f + 0.004, sd * (W2 + 4.6), 0, 0.8); });
    });
    // ליד המסלול, שונה בכל מפה: עיר = שלטי ניאון, מדבר = אוהלים, שלג = איגלו
    function spot(f, off, rad) { var p = K.at(f, off); return free(p.x, p.y, 0.4) && claim(p.x, p.y, rad) ? p : null; }
    var NEON = ['#ff4d8d', '#2fd4ff', '#b78bff', '#ffd23f'], WORDS = ['GG', '1V1', 'TURBO', 'NITRO', 'GALGM', 'DRIFT'], nb = 0;
    function billboard(i) {
      var col = NEON[i % NEON.length], tx = canvasTex(T, 256, 128, function (g, w, h) {
        g.fillStyle = '#0b0b1e'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
        g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.font = '900 58px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(WORDS[i % WORDS.length], w / 2, h / 2 + 3);
      });
      var o = new T.Group(), b = new T.Mesh(new T.PlaneGeometry(7, 3.5), new T.MeshBasicMaterial({ map: tx, toneMapped: false, side: T.DoubleSide })); b.position.y = 5.2; o.add(b);
      var back = new T.Mesh(new T.BoxGeometry(7.3, 3.8, 0.25), new T.MeshStandardMaterial({ color: '#1c1c2e', roughness: 0.6 })); back.position.set(0, 5.2, -0.15); back.castShadow = true; o.add(back);
      [-2.6, 2.6].forEach(function (x) { var p = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 3.4, 8), new T.MeshStandardMaterial({ color: '#3a3d4d', roughness: 0.6 })); p.position.set(x, 1.7, -0.15); p.castShadow = true; o.add(p); });
      return o;
    }
    var iglooG = null;
    function igloo() {
      if (!iglooG) {
        var tx = canvasTex(T, 128, 64, function (g, w, h) { g.fillStyle = '#f7fbff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,160,200,0.55)'; g.lineWidth = 2; for (var r = 0; r < 5; r++) { var y = r * h / 5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (var c2 = 0; c2 < 8; c2++) { var x = (c2 + (r % 2) * 0.5) * w / 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h / 5); g.stroke(); } } }, true);
        iglooG = { dome: new T.SphereGeometry(2.6, 24, 12, 0, TAU, 0, Math.PI / 2), door: new T.CylinderGeometry(1, 1, 1.8, 16, 1, false, Math.PI / 2, Math.PI), hole: new T.CircleGeometry(0.72, 16, 0, Math.PI), mat: new T.MeshStandardMaterial({ map: tx, roughness: 0.9 }) };
      }
      var o = new T.Group(), d = new T.Mesh(iglooG.dome, iglooG.mat); d.castShadow = true; o.add(d);
      var door = new T.Mesh(iglooG.door, iglooG.mat); door.rotation.x = Math.PI / 2; door.position.set(0, 0, 2.5); door.castShadow = true; o.add(door);
      var hole = new T.Mesh(iglooG.hole, new T.MeshBasicMaterial({ color: '#1d3550' })); hole.position.set(0, 0.02, 3.42); o.add(hole);
      return o;
    }
    for (var tf = 0.08; tf < 0.95; tf += 0.11) {
      var sd0 = rnd() < 0.5 ? 1 : -1, ff = tf + rnd() * 0.03, off0 = sd0 * (W2 + 9 + rnd() * 4), rot0 = sd0 > 0 ? Math.PI : 0;
      if (K.id === 0) { if (spot(ff, off0, 5)) place(billboard(nb++), ff, off0, rot0); }
      else if (K.id === 2) { if (spot(ff, off0, 4.5)) place(igloo(), ff, off0, rot0); }
      else beside(rnd() < 0.5 ? 'tent' : rnd() < 0.5 ? 'tentClosed' : 'tentLong', 6.5, 'w', ff, off0, rnd() < 0.5 ? 0 : Math.PI, 5);
    }
    var lampList = [];
    for (var lf = 0.02; lf < 1; lf += 26 / N) { var lo = (Math.round(lf * N / 26) % 2 ? 1 : -1) * (W2 + 4.6), lp = K.at(lf, lo); if (free(lp.x, lp.y, 0.5) && claim(lp.x, lp.y, 0.8)) lampList.push([lp.x, 0, lp.y, -lp.a + (lo > 0 ? Math.PI : 0), 1]); }
    // פנסים: עמוד, זרוע ונורה
    var poleG = A.bgu.mergeGeometries([part(T, new T.CylinderGeometry(0.11, 0.15, 6.4, 8), '#3a3d4d', 0, 3.2, 0), part(T, new T.BoxGeometry(0.16, 0.16, 2.2), '#3a3d4d', 0, 6.35, 1), part(T, new T.BoxGeometry(0.5, 0.14, 0.9), '#2b2d3a', 0, 6.28, 1.9)]);
    var vmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    scene.add(inst(T, poleG, vmat, lampList, true));
    var bulbG = new T.SphereGeometry(0.3, 10, 8); bulbG.translate(0, 6.12, 1.9);
    scene.add(inst(T, bulbG, new T.MeshBasicMaterial({ color: K.id === 0 ? '#fff3b0' : '#ffffff', toneMapped: false, fog: false }), lampList));

    /* ── הנוף של כל מסלול ── */
    function kenneyTrees(name, n, size, near) {
      var m = firstMesh(M[name]); if (!m) return;
      [].concat(m.material).forEach(function (q) { q.metalness = 0; q.roughness = 0.9; });
      var list = scatter(n, 2.5, 2.2, 55, near).map(function (p) { var s = size * (0.75 + rnd() * 0.6); return [p[0], 0, p[1], rnd() * TAU, s]; });
      scene.add(inst(T, m.geometry, m.material, list, true));
    }
    // דברים גדולים ברקע (הרים, מסות, בניינים): אם הבסיס שלהם נוגע במסלול, מרחיקים אותם החוצה עד שיש רווח
    function fitOut(list, R) {
      var pts = K.S.concat(K.SH);
      list.forEach(function (p) {
        for (var k = 0; k < 80; k++) {
          var dm = 1e9; for (var i = 0; i < pts.length; i++) dm = Math.min(dm, Math.hypot(pts[i][0] - p[0], pts[i][1] - p[2]));
          if (dm >= p[4] * R + W2 + 8) break;
          var dx = p[0] - bb.cx, dz = p[2] - bb.cy, l = Math.hypot(dx, dz) || 1; p[0] += dx / l * 4; p[2] += dz / l * 4;
        }
      });
      return list;
    }
    var ring = function (n, d0, d1, fn) { var out = []; for (var i = 0; i < n; i++) { var an = (i + rnd() * 0.7) / n * TAU, d = bb.r + d0 + rnd() * (d1 - d0); out.push(fn(bb.cx + Math.cos(an) * d, bb.cy + Math.sin(an) * d, an)); } return out; };
    var cloudG = A.bgu.mergeGeometries([part(T, new T.SphereGeometry(1, 10, 8), '#ffffff', 0, 0, 0), part(T, new T.SphereGeometry(0.75, 10, 8), '#ffffff', 1.1, -0.1, 0.2), part(T, new T.SphereGeometry(0.7, 10, 8), '#ffffff', -1.1, -0.15, -0.1), part(T, new T.SphereGeometry(0.6, 10, 8), '#ffffff', 0.3, 0.1, 0.8)]);
    var balloons = [];
    function balloon(x, y, z, colA, colB) {                   // כדור פורח
      var sp = new T.SphereGeometry(5, 16, 12).toNonIndexed(), n = sp.attributes.position.count, col = new Float32Array(n * 3), a = new T.Color(colA), b = new T.Color(colB);
      for (var i = 0; i < n; i += 3) { var px = (sp.attributes.position.getX(i) + sp.attributes.position.getX(i + 1) + sp.attributes.position.getX(i + 2)) / 3, pz = (sp.attributes.position.getZ(i) + sp.attributes.position.getZ(i + 1) + sp.attributes.position.getZ(i + 2)) / 3; var q = Math.floor((Math.atan2(pz, px) + Math.PI) / TAU * 8) % 2 ? a : b; for (var j = 0; j < 3; j++) { col[(i + j) * 3] = q.r; col[(i + j) * 3 + 1] = q.g; col[(i + j) * 3 + 2] = q.b; } }
      sp.setAttribute('color', new T.BufferAttribute(col, 3)); sp.scale(1, 1.15, 1);
      var g = A.bgu.mergeGeometries([sp, part(T, new T.CylinderGeometry(1.6, 0.9, 2.4, 10, 1, true), colA, 0, -5.6, 0), part(T, new T.BoxGeometry(1.5, 1.2, 1.5), '#8a5a2b', 0, -8, 0)]);
      var m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: T.DoubleSide })); m.position.set(x, y, z); m.userData.y = y; m.userData.p = rnd() * TAU; scene.add(m); balloons.push(m);
    }
    var skyStuff = new T.Group(); scene.add(skyStuff);        // דברים רחוקים שנוסעים עם המצלמה: שמש, ירח, כוכבים
    function disc(col, size, dir, op) { var sp = new T.Sprite(new T.SpriteMaterial({ map: X3.radTex(T), color: col, fog: false, depthWrite: false, transparent: true, opacity: op || 1, toneMapped: false })); sp.position.copy(dir).normalize().multiplyScalar(1300); sp.scale.setScalar(size); sp.renderOrder = -9; skyStuff.add(sp); return sp; }
    var snow = null;
    if (K.id === 0) {
      // בניינים עם חלונות דולקים
      var lit = ['#ffe9a8', '#ffd36b', '#8fe6ff', '#ff9ad1', '#fff6d8'];
      [0, 1, 2].forEach(function (v) {
        var tex = canvasTex(T, 64, 128, function (g, w, h) {
          g.fillStyle = ['#1b1f4a', '#231a4d', '#17274f'][v]; g.fillRect(0, 0, w, h);
          for (var yy = 0; yy < 10; yy++) for (var xx = 0; xx < 4; xx++) { g.fillStyle = Math.random() < 0.62 ? lit[(Math.random() * lit.length) | 0] : 'rgba(255,255,255,0.06)'; g.fillRect(5 + xx * 15, 6 + yy * 12, 9, 7); }
        });
        var mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.85 });
        var geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
        var list = scatter(16, 9, 9, 90).map(function (p) { return [p[0], 0, p[1], Math.floor(rnd() * 4) * Math.PI / 2 + rnd() * 0.3, 9 + rnd() * 6, 14 + rnd() * 34]; });
        list = list.concat(fitOut(ring(12, 40, 150, function (x, y) { return [x, 0, y, rnd() * TAU, 16 + rnd() * 14, 30 + rnd() * 70]; }), 0.75));
        scene.add(inst(T, geo, mat, list, true));
      });
      disc('#fff4d6', 240, new T.Vector3(-0.5, 0.42, -0.75));
      disc('#ffb37a', 900, new T.Vector3(0.6, 0.04, 0.8), 0.55);
      var sg = new T.BufferGeometry(), sp2 = [];
      for (var si = 0; si < 420; si++) { var sa = Math.random() * TAU, se = 0.12 + Math.random() * 1.3; sp2.push(Math.cos(sa) * Math.cos(se) * 1400, Math.sin(se) * 1400, Math.sin(sa) * Math.cos(se) * 1400); }
      sg.setAttribute('position', new T.Float32BufferAttribute(sp2, 3));
      var stars = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.9, toneMapped: false })); stars.frustumCulled = false; stars.renderOrder = -9; skyStuff.add(stars);
    } else if (K.id === 1) {
      var cactG = A.bgu.mergeGeometries([
        part(T, new T.CapsuleGeometry(0.42, 3, 6, 10), '#3f9b4b', 0, 1.9, 0), part(T, new T.CapsuleGeometry(0.26, 0.9, 6, 8), '#3f9b4b', 0.75, 2.0, 0, { rz: Math.PI / 2 }), part(T, new T.CapsuleGeometry(0.26, 1.1, 6, 8), '#48a956', 1.2, 2.7, 0),
        part(T, new T.CapsuleGeometry(0.24, 0.8, 6, 8), '#3f9b4b', -0.7, 1.5, 0, { rz: Math.PI / 2 }), part(T, new T.CapsuleGeometry(0.24, 0.8, 6, 8), '#48a956', -1.1, 2.0, 0)]);
      scene.add(inst(T, cactG, vmat, scatter(60, 2, 2, 60).map(function (p) { return [p[0], 0, p[1], rnd() * TAU, 0.9 + rnd() * 0.9]; }), true));
      var rockG = part(T, new T.DodecahedronGeometry(1, 0), '#b9743f', 0, 0.45, 0, { s: [1.3, 0.75, 1] });
      scene.add(inst(T, rockG, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), scatter(70, 1.5, 2.2, 60).map(function (p) { return [p[0], 0, p[1], rnd() * TAU, 0.8 + rnd() * 2.4]; }), true));
      var mesaG = A.bgu.mergeGeometries([part(T, new T.CylinderGeometry(0.72, 1, 1, 9), '#cf6f3c', 0, 0.5, 0), part(T, new T.CylinderGeometry(0.74, 0.8, 0.22, 9), '#e8935a', 0, 0.82, 0), part(T, new T.CylinderGeometry(0.9, 0.95, 0.16, 9), '#b85a30', 0, 0.3, 0)]);
      var mesas = scatter(7, 22, 26, 120).map(function (p) { return [p[0], 0, p[1], rnd() * TAU, 18 + rnd() * 14, 14 + rnd() * 18]; }).concat(ring(11, 60, 320, function (x, y) { return [x, 0, y, rnd() * TAU, 40 + rnd() * 60, 30 + rnd() * 50]; })); fitOut(mesas, 1);
      scene.add(inst(T, mesaG, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), mesas, true));
      // דקלים: גזע מעוקל ועלים נפולים
      var palmParts = [];
      for (var pi = 0; pi < 6; pi++) palmParts.push(part(T, new T.CylinderGeometry(0.26 - pi * 0.02, 0.3 - pi * 0.02, 1.15, 8), pi % 2 ? '#9b6b3a' : '#86592f', pi * pi * 0.035, 0.55 + pi * 1.1, 0));
      for (var lf2 = 0; lf2 < 7; lf2++) { var la = lf2 / 7 * TAU; palmParts.push(part(T, new T.ConeGeometry(0.42, 3.2, 4), lf2 % 2 ? '#3f9b4b' : '#2f8a3f', 0.9 + Math.cos(la) * 1.4, 6.55, Math.sin(la) * 1.4, { s: [1, 1, 0.25], rz: Math.PI / 2 + 0.45, ry: -la })); }
      palmParts.push(part(T, new T.SphereGeometry(0.34, 8, 6), '#6b4a22', 0.95, 6.75, 0.25), part(T, new T.SphereGeometry(0.3, 8, 6), '#6b4a22', 0.7, 6.7, -0.2));
      scene.add(inst(T, A.bgu.mergeGeometries(palmParts), vmat, scatter(34, 2.4, 2.6, 50, 16).map(function (p) { return [p[0], 0, p[1], rnd() * TAU, 0.8 + rnd() * 0.4]; }), true));
      disc('#fffbe0', 420, sunDir);
    } else {
      kenneyTrees('tree-pine', 150, 8.5, 30);
      var snowG = A.bgu.mergeGeometries([
        part(T, new T.SphereGeometry(1, 12, 10), '#ffffff', 0, 0.85, 0), part(T, new T.SphereGeometry(0.72, 12, 10), '#ffffff', 0, 2.1, 0), part(T, new T.SphereGeometry(0.5, 12, 10), '#ffffff', 0, 3.05, 0),
        part(T, new T.ConeGeometry(0.1, 0.55, 8), '#ff8a2b', 0, 3.05, 0.7, { rx: Math.PI / 2 }), part(T, new T.SphereGeometry(0.07, 6, 6), '#22252e', 0.18, 3.2, 0.44), part(T, new T.SphereGeometry(0.07, 6, 6), '#22252e', -0.18, 3.2, 0.44),
        part(T, new T.CylinderGeometry(0.55, 0.55, 0.08, 12), '#22252e', 0, 3.48, 0), part(T, new T.CylinderGeometry(0.34, 0.36, 0.55, 12), '#22252e', 0, 3.78, 0), part(T, new T.CylinderGeometry(0.37, 0.37, 0.12, 12), '#e8452c', 0, 3.6, 0),
        part(T, new T.SphereGeometry(0.08, 6, 6), '#22252e', 0, 2.3, 0.68), part(T, new T.SphereGeometry(0.08, 6, 6), '#22252e', 0, 1.95, 0.7)]);
      scene.add(inst(T, snowG, vmat, scatter(16, 1.6, 2.5, 20, 8).map(function (p) { var pr = S.rcProject(K, p[0], p[1], -1), q = K.S[pr.i]; return [p[0], 0, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), 0.85 + rnd() * 0.4]; }), true));
      var mtG = A.bgu.mergeGeometries([part(T, new T.ConeGeometry(1, 1, 7), '#7f9cc0', 0, 0.5, 0), part(T, new T.ConeGeometry(0.46, 0.45, 7), '#ffffff', 0, 0.785, 0)]);
      scene.add(inst(T, mtG, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), fitOut(ring(16, 110, 420, function (x, y) { return [x, 0, y, rnd() * TAU, 90 + rnd() * 110, 80 + rnd() * 110]; }), 1)));
      disc('#fffdf0', 380, sunDir);
      // שלג יורד מסביב למצלמה
      var fg = new T.BufferGeometry(), fp = new Float32Array(700 * 3);
      for (var fi = 0; fi < 700; fi++) { fp[fi * 3] = (Math.random() - 0.5) * 80; fp[fi * 3 + 1] = Math.random() * 30; fp[fi * 3 + 2] = (Math.random() - 0.5) * 80; }
      fg.setAttribute('position', new T.BufferAttribute(fp, 3));
      snow = new T.Points(fg, new T.PointsMaterial({ map: X3.radTex(T), color: '#ffffff', size: 0.5, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); snow.frustumCulled = false; scene.add(snow);
    }
    var farClouds = null;                                     // עננים גבוהים מעל המפה. במבט על הם מסתירים את המסלול
    if (K.id) {
      scene.add(farClouds = inst(T, cloudG, new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }), ring(18, -bb.r, 500, function (x, y) { return [x, 90 + rnd() * 70, y, rnd() * TAU, 14 + rnd() * 16, 7 + rnd() * 5]; })));
      [['#ff4d8d', '#ffffff'], ['#ffd23f', '#e8452c'], ['#2fd4ff', '#ffffff'], ['#7ddc5a', '#ffd23f']].forEach(function (q, i) { var an = i / 4 * TAU + 0.6; balloon(bb.cx + Math.cos(an) * (bb.r * 0.75 + i * 9), 34 + i * 7, bb.cy + Math.sin(an) * (bb.r * 0.7), q[0], q[1]); });
    }

    /* ── כדורי בוסט, קופסאות מגן, מלכודות ── */
    var halo = X3.radTex(T), orbG = new T.SphereGeometry(0.62, 16, 12), orbM = new T.MeshBasicMaterial({ color: '#8ff1ff', toneMapped: false });
    var orbs = TR.orbs.map(function (o) {
      var p = K.at(o[0], o[1]), g = new T.Group(); g.add(new T.Mesh(orbG, orbM));
      var sp = new T.Sprite(new T.SpriteMaterial({ map: halo, color: '#2fd4ff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); sp.scale.setScalar(3.6); g.add(sp);
      var rg = new T.Mesh(new T.TorusGeometry(0.95, 0.07, 6, 24), orbM); g.add(rg); g.userData.ring = rg;
      g.position.set(p.x, 1.3, p.y); scene.add(g); return g;
    });
    var boxes = TR.boxes.map(function (o) {
      var p = K.at(o[0], o[1]), g = new T.Group(), b = prop(T, M['item-box'], 1.9, 'h'); b.position.y = -0.95; g.add(b);
      var sp = new T.Sprite(new T.SpriteMaterial({ map: halo, color: '#b78bff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); sp.scale.setScalar(5); g.add(sp);
      g.position.set(p.x, 1.6, p.y); g.visible = false; scene.add(g); return g;
    });
    var trapG = A.bgu.mergeGeometries([part(T, new T.SphereGeometry(0.5, 12, 10), '#ffffff', 0, 0, 0)].concat([[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7], [0, 1, 0]].map(function (d) {
      var g = new T.ConeGeometry(0.2, 0.62, 6).toNonIndexed(); g.translate(0, 0.72, 0);
      var q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(d[0], d[1] + 0.35, d[2]).normalize()); g.applyQuaternion(q); return tint(T, g, '#30303a');
    })));
    var trapMats = [c.host, c.guest].map(function (col) { return new T.MeshStandardMaterial({ color: col, vertexColors: true, roughness: 0.5, emissive: col, emissiveIntensity: 0.35 }); });
    var traps = [];
    function trapMesh(i) { if (!traps[i]) { traps[i] = new T.Mesh(trapG, trapMats[0]); traps[i].scale.setScalar(0.85); traps[i].castShadow = true; scene.add(traps[i]); } return traps[i]; }

    /* ── המכוניות והנהגים ── */
    var envTex = (function () {                               // השתקפות לצבע של המכונית: השמיים של המפה, מוקטנים
      try {
        var es = new T.Scene(), dome = skyDome(T, th.sky); dome.scale.setScalar(0.02); es.add(dome);
        var gnd = new T.Mesh(new T.CircleGeometry(25, 24), new T.MeshBasicMaterial({ color: th.ground })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -2; es.add(gnd);
        var pm = new T.PMREMGenerator(R), rt = pm.fromScene(es, 0.02); pm.dispose(); return rt.texture;
      } catch (e) { return null; }
    })();
    var CS = 3.3;                                             // הדגם של Kenney קטן: מגדילים
    function carTex(col) {                                    // אותה מפת צבעים של הדגם, עם הצבע של השחקן במקום האדום
      var cc = new T.Color(col), dark = '#' + cc.clone().multiplyScalar(0.62).getHexString(), base = '#' + cc.getHexString();
      return canvasTex(T, 512, 512, function (g) {
        g.drawImage(A.img, 0, 0, 512, 512);
        g.fillStyle = base; g.fillRect(256, 256, 32, 128);
        var gr = g.createLinearGradient(0, 256, 0, 384); gr.addColorStop(0, base); gr.addColorStop(1, dark); g.fillStyle = gr; g.fillRect(288, 256, 32, 128);
      });
    }
    function mkCar(col) {
      var g = new T.Group(), body = new T.Group(), model = soften(M['vehicle-speedster'].clone(true)), u = g.userData;
      var tex = carTex(col); tex.flipY = false;
      var mat = null;
      model.traverse(function (m) { if (m.isMesh) { if (!mat) { mat = new T.MeshPhysicalMaterial({ map: tex, roughness: 0.38, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.12, envMap: envTex, envMapIntensity: 0.7 }); } m.material = mat; } });      // צבע מבריק עם השתקפות של השמיים
      u.wheels = []; model.traverse(function (m) { if (/^wheel-/.test(m.name)) { m.rotation.order = 'YXZ'; u.wheels.push(m); } });
      model.rotation.y = -Math.PI / 2; model.scale.setScalar(CS); model.position.y = 0.13 * CS;
      body.add(model);
      // נהג: קסדה בצבע השחקן, משקף כהה, גוף קטן
      var dr = new T.Group(), suit = new T.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.8 }), hm = new T.MeshStandardMaterial({ color: col, roughness: 0.35 });
      var torso = new T.Mesh(new T.CapsuleGeometry(0.3, 0.3, 6, 12), suit); torso.position.y = 0.2;
      var helmet = new T.Mesh(new T.SphereGeometry(0.43, 20, 16), hm); helmet.position.y = 0.86; helmet.scale.set(1, 0.95, 0.98);
      var visor = new T.Mesh(new T.SphereGeometry(0.445, 20, 10, Math.PI * 0.6, Math.PI * 0.8, Math.PI * 0.36, Math.PI * 0.22), new T.MeshStandardMaterial({ color: '#10131c', roughness: 0.15, metalness: 0.4 })); visor.position.y = 0.86;
      var stripe = new T.Mesh(new T.TorusGeometry(0.435, 0.035, 6, 24, Math.PI), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })); stripe.position.y = 0.86;
      [torso, helmet, visor, stripe].forEach(function (m) { m.castShadow = true; dr.add(m); });
      [-1, 1].forEach(function (sd) { var arm = new T.Mesh(new T.CapsuleGeometry(0.09, 0.42, 4, 8), suit); arm.position.set(0.3, 0.3, sd * 0.27); arm.rotation.set(0, sd * 0.25, -1.1); arm.castShadow = true; dr.add(arm); });
      dr.position.set(-0.12, 0.72, 0); body.add(dr); u.driver = dr; u.helmet = [helmet, visor, stripe];
      // כנף אחורית בצבע השחקן, פנסים קדמיים ואחוריים, ואור מתחת למכונית
      var paint = new T.MeshPhysicalMaterial({ color: col, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1, envMap: envTex, envMapIntensity: 0.7 }), dark = new T.MeshStandardMaterial({ color: '#1b1c24', roughness: 0.5 });
      var wing = new T.Mesh(new T.BoxGeometry(0.42, 0.07, 1.5), paint); wing.position.set(-1.12, 1.12, 0); wing.castShadow = true; body.add(wing);
      [-0.66, 0.66].forEach(function (z) { var ep = new T.Mesh(new T.BoxGeometry(0.46, 0.3, 0.05), dark); ep.position.set(-1.12, 1.08, z * 1.12); body.add(ep); var st2 = new T.Mesh(new T.BoxGeometry(0.1, 0.36, 0.06), dark); st2.position.set(-1.06, 0.9, z * 0.55); body.add(st2); });
      var headM = new T.MeshBasicMaterial({ color: '#fff6d6', toneMapped: false }), tailM = new T.MeshBasicMaterial({ color: '#ff2a3a', toneMapped: false });
      [-0.42, 0.42].forEach(function (z) {
        var hl = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), headM); hl.scale.set(0.5, 1, 1.4); hl.position.set(1.33, 0.52, z); body.add(hl);
        var tl = new T.Mesh(new T.BoxGeometry(0.05, 0.08, 0.26), tailM); tl.position.set(-1.27, 0.6, z); body.add(tl);
      });
      var ug = new T.Mesh(new T.PlaneGeometry(3.2, 2), new T.MeshBasicMaterial({ map: X3.radTex(T), color: col, transparent: true, opacity: th.under, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      ug.rotation.x = -Math.PI / 2; ug.position.y = 0.04; body.add(ug); u.under = ug;
      // להבות הבוסט
      u.flames = [-0.36, 0.36].map(function (z) {
        var f = new T.Group(), a = new T.Mesh(new T.ConeGeometry(0.3, 1.0, 10), new T.MeshBasicMaterial({ color: '#ff8a1e', transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
        var b = new T.Mesh(new T.ConeGeometry(0.17, 0.62, 10), new T.MeshBasicMaterial({ color: '#fff3a0', transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
        a.rotation.z = Math.PI / 2; a.position.x = -0.5; b.rotation.z = Math.PI / 2; b.position.x = -0.33; f.add(a, b); f.position.set(-1.3, 0.62, z); f.visible = false; body.add(f); return f;
      });
      // אגרוף על קפיץ
      var gl = new T.Group(), pts = [];
      for (var i = 0; i <= 80; i++) pts.push(new T.Vector3(i / 80, Math.cos(i / 80 * TAU * 7) * 0.2, Math.sin(i / 80 * TAU * 7) * 0.2));
      var spring = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, 0.04, 5), new T.MeshStandardMaterial({ color: '#d9dbe6', roughness: 0.3, metalness: 0.6 }));
      var fist = new T.Group(), red = new T.MeshStandardMaterial({ color: '#ff3b3b', roughness: 0.4 });
      var f1 = new T.Mesh(new T.SphereGeometry(0.55, 16, 12), red); f1.scale.set(1.15, 0.95, 1.05);
      var f2 = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), red); f2.position.set(0.12, 0.05, 0.52);
      var f3 = new T.Mesh(new T.CylinderGeometry(0.36, 0.4, 0.3, 14), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })); f3.rotation.z = Math.PI / 2; f3.position.x = -0.6;
      fist.add(f1, f2, f3); gl.add(spring, fist); gl.position.set(1.35, 0.6, 0); gl.visible = false; body.add(gl); u.glove = gl; u.spring = spring; u.fist = fist;
      g.add(body); u.body = body;
      // מגן
      var sh = new T.Group();
      sh.add(new T.Mesh(new T.SphereGeometry(1.85, 24, 16), new T.MeshBasicMaterial({ color: '#7fe0ff', transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false })));
      var wire = new T.Mesh(new T.IcosahedronGeometry(1.9, 1), new T.MeshBasicMaterial({ color: '#bff2ff', wireframe: true, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false })); sh.add(wire);
      sh.position.y = 1.0; sh.visible = false; g.add(sh); u.shield = sh; u.wire = wire;
      // כוכבים כשמסתחררים
      var sm = new T.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false });
      u.stars = [0, 1, 2].map(function () { var s = new T.Mesh(new T.OctahedronGeometry(0.24), sm); s.visible = false; g.add(s); return s; });
      u.y = 0; u.pitch = 0; u.roll = 0; u.airT = -1e9; u.air = false; u.airY = 0; u.pi = -1;
      scene.add(g); return g;
    }
    var cars = [mkCar(c.host), mkCar(c.guest)];
    // איך כל מכונית נראית עכשיו (שלי: מהפיזיקה. של היריב: מהשרת, מוחלק)
    var view = [0, 1].map(function (i) { var p = K.at(0.004, i ? 2.6 : -2.6); return { x: p.x, y: p.y, a: p.a, tx: p.x, ty: p.y, ta: p.a, px: p.x, py: p.y, pa: p.a, v: 0, lat: 0, steer: 0, air: false, shield: false, spin: false, boost: false }; });

    /* ── אפקטים: עשן, אבק, התזת מים, טבעת מגן ── */
    var puffs = [], rings = [];
    function puff(x, y, z, col, s0, s1, life, vx, vy, vz, op) {
      var p = null; for (var i = 0; i < puffs.length; i++) if (!puffs[i].on) { p = puffs[i]; break; }
      if (!p) { if (puffs.length > 90) return; p = { s: new T.Sprite(new T.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, toneMapped: false })) }; scene.add(p.s); puffs.push(p); }
      p.on = true; p.t = 0; p.life = life; p.s0 = s0; p.s1 = s1; p.vx = vx || 0; p.vy = vy || 0; p.vz = vz || 0; p.op = op || 0.7;
      p.s.material.color.set(col); p.s.position.set(x, y, z); p.s.visible = true;
    }
    function ringFx(x, y, z, col, r1, life) {
      var m = new T.Mesh(new T.TorusGeometry(1, 0.09, 6, 40), new T.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); scene.add(m);
      rings.push({ m: m, t: 0, life: life, r1: r1 });
    }
    function splashAt(x, y) { ringFx(x, 0.3, y, '#ffffff', 5, 0.8); for (var i = 0; i < 14; i++) { var an = Math.random() * TAU, sp = 2 + Math.random() * 4; puff(x, 0.4, y, i % 2 ? '#ffffff' : '#9fdcff', 0.8, 2.2, 0.7 + Math.random() * 0.4, Math.cos(an) * sp, 5 + Math.random() * 5, Math.sin(an) * sp, 0.9); } }
    function stepFx(dt) {
      puffs.forEach(function (p) {
        if (!p.on) return; p.t += dt; var k = p.t / p.life;
        if (k >= 1) { p.on = false; p.s.visible = false; return; }
        p.vy -= (p.vy > 0.5 || p.s.position.y > 0.6 ? 9 : 0) * dt * (p.vy !== 0 ? 1 : 0);
        p.s.position.x += p.vx * dt; p.s.position.y = Math.max(0.2, p.s.position.y + p.vy * dt); p.s.position.z += p.vz * dt;
        p.s.scale.setScalar(p.s0 + (p.s1 - p.s0) * k); p.s.material.opacity = p.op * (1 - k);
      });
      rings = rings.filter(function (q) {
        q.t += dt; var k = q.t / q.life;
        if (k >= 1) { scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); return false; }
        q.m.scale.setScalar(1 + (q.r1 - 1) * k); q.m.material.opacity = 1 - k; return true;
      });
    }

    /* ── סימני צמיגים: טבעת של ריבועים על הכביש ── */
    skids = (function () {
      var N = 420, pos = new Float32Array(N * 18), g = new T.BufferGeometry(), at = 0, lastP = [null, null, null, null];
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); var m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#08080c', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide })); m.frustumCulled = false; scene.add(m);
      return function (i, x, y, on) {
        var q = lastP[i]; if (!on) { lastP[i] = null; return; } if (!q) { lastP[i] = [x, y]; return; }
        var dx = x - q[0], dy = y - q[1], l = Math.hypot(dx, dy); if (l < 0.35) return; lastP[i] = [x, y]; if (l > 3) return;
        var nx = -dy / l * 0.16, ny = dx / l * 0.16, Y = 0.135, o = at * 18; at = (at + 1) % N;
        pos.set([q[0] + nx, Y, q[1] + ny, q[0] - nx, Y, q[1] - ny, x - nx, Y, y - ny, q[0] + nx, Y, q[1] + ny, x - nx, Y, y - ny, x + nx, Y, y + ny], o); g.attributes.position.needsUpdate = true;
      };
    })();

    /* ── כל מכונית: מיקום, גלגלים, קפיצה, אגרוף, מגן ── */
    var emitAt = [0, 0];
    function drawCar(k, dt) {
      var g = cars[k], u = g.userData, o = view[k], t = performance.now();
      var mv = Math.hypot(o.x - o.px, o.y - o.py) / Math.max(dt, 0.001), hx = Math.cos(o.a), hy = Math.sin(o.a);
      var fw = ((o.x - o.px) * hx + (o.y - o.py) * hy) / Math.max(dt, 0.001), lt = (-(o.x - o.px) * hy + (o.y - o.py) * hx) / Math.max(dt, 0.001);
      if (mv > 60) { fw = 0; lt = 0; }                         // קפיצת מיקום (חזרה מהמים), לא מהירות
      o.v += (fw - o.v) * Math.min(1, dt * 10); o.lat += (lt - o.lat) * Math.min(1, dt * 10);
      var turn = angd(o.a, o.pa) / Math.max(dt, 0.001);
      if (!(role !== 'spec' && k === myI)) o.steer += (clamp(turn / RC.TURN, -1, 1) - o.steer) * Math.min(1, dt * 8);
      o.px = o.x; o.py = o.y; o.pa = o.a;
      o.slip = (o.slip || 0) + ((o.dr || 0) * 0.22 - (o.slip || 0)) * Math.min(1, dt * 9);       // בדריפט המכונית מצוירת מסובבת עוד קצת לתוך הסיבוב
      if (o.dr && !u.dr) u.hopT = t; u.dr = o.dr; var hop = clamp((t - (u.hopT || -1e9)) / 210, 0, 1); hop = Math.sin(hop * Math.PI) * 0.32;
      var rp = rampAt(o.x, o.y), gy = rp ? rp.h : 0, pitch = 0;
      if (o.air && !u.air) { u.airT = t; u.airY = Math.max(u.y, RAMP_H * 0.9); u.airK = o.airK || clamp(Math.abs(o.v) / RC.MAXV, 1, RC.AIRMAX); }      // קפיצה מהירה = ארוכה וגבוהה יותר
      u.air = o.air;
      var ak = (t - u.airT) / (RC.AIR * (u.airK || 1) * 1000);
      if (o.air && ak < 1.2) { ak = Math.min(1, ak); u.y = u.airY * (1 - ak) + 4 * 1.9 * (u.airK || 1) * ak * (1 - ak); pitch = 0.3 * (1 - 2 * ak); }
      else { u.y += (gy - u.y) * Math.min(1, dt * (gy > u.y ? 30 : 11)); if (rp) pitch = rp.slope * Math.cos(rp.a - o.a); }
      u.pitch += (pitch - u.pitch) * Math.min(1, dt * 12);
      var roll = clamp(o.steer * Math.min(1, Math.abs(o.v) / 12) * 0.07 + clamp(o.lat / 9, -1, 1) * 0.1, -0.2, 0.2);
      u.roll += (roll - u.roll) * Math.min(1, dt * 8);
      g.position.set(o.x, 0.1, o.y); g.rotation.y = -(o.a + o.slip);
      u.body.position.y = u.y + hop; u.body.rotation.z = u.pitch; u.body.rotation.x = u.roll;
      u.wheels.forEach(function (w) { w.rotation.x -= o.v * dt / (0.13 * CS); if (/-f/.test(w.name)) w.rotation.y = -o.steer * 0.38; });
      u.helmet.forEach(function (m) { m.rotation.y = -o.steer * 0.35; });
      u.driver.rotation.x = u.roll * 1.6;
      var fire = o.boost || o.turbo, big = o.sup ? 1.7 : 1;
      u.flames.forEach(function (f, i) { f.visible = fire; if (fire) { f.scale.set((0.8 + Math.random() * 0.6) * big, (0.9 + Math.random() * 0.3) * (o.sup ? 1.3 : 1), (0.9 + Math.random() * 0.3) * (o.sup ? 1.3 : 1)); f.children[0].material.color.set(o.sup ? '#5ad8ff' : '#ff8a1e'); f.children[1].material.color.set(o.sup ? '#ffffff' : '#fff3a0'); } });      // סופר בוסט: להבה כחולה וגדולה
      var gk = (t - gloveAt[k]) / 450;
      u.glove.visible = gk >= 0 && gk < 1;
      if (u.glove.visible) { var ext = Math.sin(gk * Math.PI) * 4.5; u.spring.scale.x = Math.max(0.05, ext); u.fist.position.x = ext + 0.75; }
      u.shield.visible = !!o.shield; if (o.shield) { u.wire.rotation.y += dt * 1.4; u.wire.rotation.x += dt * 0.6; u.shield.position.y = 1.0 + u.y; }
      u.stars.forEach(function (s, i) { s.visible = o.spin; if (o.spin) { var an = t / 130 + i * TAU / 3; s.position.set(Math.cos(an) * 1.3, 2.6 + u.y + Math.sin(t / 90 + i) * 0.12, Math.sin(an) * 1.3); s.rotation.y = an * 2; } });
      // עשן וניצוצות בדריפט, סימני צמיגים, אבק מחוץ לכביש
      var low = u.y < 0.2, pr = S.rcProject(K, o.x, o.y, u.pi), sf = S.rcSurface(K, pr); u.pi = pr.i;
      var ya = o.a + o.slip, bhx = Math.cos(ya), bhy = Math.sin(ya), slide = Math.abs(o.lat) > 3.2 || !!o.dr, dusty = (sf === 'grass' || sf === 'short') && Math.abs(o.v) > 4;
      [-0.72, 0.72].forEach(function (sd, i) { skids(k * 2 + i, o.x - bhx * 1.05 - bhy * sd, o.y - bhy * 1.05 + bhx * sd, low && slide && sf === 'road' && mv < 60); });
      if (t - emitAt[k] > 40 && low && (slide || dusty || fire)) {
        emitAt[k] = t;
        [-0.65, 0.65].forEach(function (sd) {
          var bx = o.x - bhx * 1.15 - bhy * sd, by = o.y - bhy * 1.15 + bhx * sd;
          if (fire && !slide && !dusty) puff(bx, 0.55, by, '#ffb040', 0.5, 0.1, 0.22, -bhx * 3, 0.4, -bhy * 3, 0.8);
          else puff(bx, 0.3, by, dusty ? th.verge : '#f2f2f2', 0.5, 2.1, 0.55, -bhx * 1.5, 0.9, -bhy * 1.5, dusty ? 0.55 : 0.45);
          if (o.dr && o.spark) for (var j = 0; j < 2; j++) puff(bx, 0.3, by, o.spark === 2 ? '#ff9a2f' : '#3fb4ff', 0.42, 0.08, 0.3, -bhx * 4 + (Math.random() - 0.5) * 6, 2 + Math.random() * 2.5, -bhy * 4 + (Math.random() - 0.5) * 6, 1);
        });
      }
    }

    /* ── מצלמה מאחורי המכונית ── */
    var chase = [{ yaw: 0, on: false, fov: 62, orb: 0 }, { yaw: 0, on: false, fov: 62, orb: 0 }];
    function aim(k, dt, aspect) {
      var o = view[k], q = chase[k], u = cars[k].userData, over = ctx.phase() === 'over';
      if (!q.on) { q.yaw = o.a; q.on = true; }
      if (over) q.orb += dt * 0.45; else q.orb *= Math.exp(-4 * dt);
      if (!o.spin) q.yaw += angd(o.a, q.yaw) * Math.min(1, dt * 5.5);
      var yaw = q.yaw + q.orb, cx = Math.cos(yaw), cy = Math.sin(yaw), wide = aspect < 1.15 ? 1.25 : 1;
      q.fov += ((o.sup ? 88 : o.boost ? 78 : o.turbo ? 72 : 64) * (aspect < 1.15 ? 1.12 : 1) - q.fov) * Math.min(1, dt * 4);
      cam.fov = q.fov; cam.aspect = aspect; cam.updateProjectionMatrix();
      var dist = (over ? 9 : 6.9) * wide, hgt = (over ? 3.2 : 3.15) * wide;
      cam.position.set(o.x - cx * dist, hgt + u.y * 0.45, o.y - cy * dist);
      if (k === myI && shake > 0.01) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; cam.position.z += (Math.random() - 0.5) * shake; shake *= Math.exp(-7 * dt); }
      cam.lookAt(o.x + cx * (over ? 0 : 5.5), 1.3 + u.y * 0.6, o.y + cy * (over ? 0 : 5.5));
      cam.updateMatrixWorld();
      sky.position.copy(cam.position); skyStuff.position.copy(cam.position);
      if (snow) snow.position.set(cam.position.x, 0, cam.position.z);
      sun.target.position.set(o.x + cx * 14, 0, o.y + cy * 14); sun.position.copy(sun.target.position).addScaledVector(sunDir, 140); sun.target.updateMatrixWorld();
    }
    function topView(aspect) {                                // מבט על: כל המסלול מלמעלה
      var cx = (bb.x0 + bb.x1) / 2, cz = (bb.y0 + bb.y1) / 2, sx = (bb.x1 - bb.x0) / 2 + 10, sz = (bb.y1 - bb.y0) / 2 + 10, tf = Math.tan(24 * Math.PI / 180);
      cam.fov = 48; cam.aspect = aspect; cam.updateProjectionMatrix();
      var H = Math.max(sz / tf, sx / (tf * aspect)) * 1.02;
      cam.position.set(cx, H, cz + H * 0.18); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
      sky.position.copy(cam.position); skyStuff.position.copy(cam.position);
      if (snow) snow.position.set(cx, 0, cz);
      sun.target.position.set(cx, 0, cz); sun.position.copy(sun.target.position).addScaledVector(sunDir, 140); sun.target.updateMatrixWorld();
    }
    var tags = [];                                            // שמות מעל המכוניות, ב-2D
    function tag(k, vx, vy, vw, vh) {
      var o = view[k], u = cars[k].userData; v3.set(o.x, 3.4 + u.y, o.y).project(cam);
      if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) return;
      var d = Math.hypot(cam.position.x - o.x, cam.position.z - o.y);
      tags.push({ k: k, x: vx + (v3.x + 1) / 2 * vw, y: vy + (1 - v3.y) / 2 * vh, s: clamp(26 / d, 0.45, 1.25) });
    }
    function render(dt) {
      var w = L.w(), h = L.h(); tags = [];
      if (role !== 'spec') {
        R.setScissorTest(false); R.setViewport(0, 0, w, h); aim(myI, dt, w / h); R.render(scene, cam); tag(1 - myI, 0, 0, w, h);
        return;
      }
      var pv = ctx.pov;                                       // צופה בחר: רק שחקן אחד, או מבט על המסלול
      scene.fog.near = pv === 'top' ? 1e5 : th.fogN; scene.fog.far = pv === 'top' ? 2e5 : th.fogF; skyStuff.visible = pv !== 'top'; if (farClouds) farClouds.visible = pv !== 'top';      // במבט על: בלי עננים שמסתירים
      if (pv === 'host' || pv === 'guest') { var pk = pv === 'guest' ? 1 : 0; R.setScissorTest(false); R.setViewport(0, 0, w, h); aim(pk, dt, w / h); R.render(scene, cam); tag(1 - pk, 0, 0, w, h); return; }
      if (pv === 'top') { R.setScissorTest(false); R.setViewport(0, 0, w, h); topView(w / h); R.render(scene, cam); tag(0, 0, 0, w, h); tag(1, 0, 0, w, h); return; }
      var side = w > h * 1.6;                                 // צופים: מסך מפוצל. GalGM למעלה (או משמאל כשהמסך רחב), הצופה למטה
      R.setScissorTest(true);
      [0, 1].forEach(function (k) {
        var vw = side ? Math.floor(w / 2) : w, vh = side ? h : Math.floor(h / 2), vx = side ? k * (w - vw) : 0, vyTop = side ? 0 : k * (h - vh);
        R.setViewport(vx, h - vyTop - vh, vw, vh); R.setScissor(vx, h - vyTop - vh, vw, vh);
        aim(k, dt, vw / vh); R.render(scene, cam); tag(1 - k, vx, vyTop, vw, vh);
      });
      R.setScissorTest(false);
    }

    /* ── הכיתובים מעל התמונה ── */
    var path = new Path2D(), spath = new Path2D();
    K.S.forEach(function (p, i) { if (i) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]); }); path.closePath();
    spath.moveTo(SH[0][0], SH[0][1]); spath.lineTo(SH[SH.length - 1][0], SH[SH.length - 1][1]);
    function minimap(g, x, y, mw, dpr) {
      var k = mw / Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0), mh = (bb.y1 - bb.y0) * k, ww = (bb.x1 - bb.x0) * k;
      rrect(g, x - 10 * dpr, y - 10 * dpr, ww + 20 * dpr, mh + 20 * dpr, 12 * dpr); g.fillStyle = 'rgba(8,8,14,0.55)'; g.fill();
      g.save(); g.translate(x, y); g.scale(k, k); g.translate(-bb.x0, -bb.y0); g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2 / k; g.setLineDash([4 / k, 4 / k]); g.stroke(spath); g.setLineDash([]);
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4 / k; g.stroke(path);
      var order = role === 'guest' ? [0, 1] : [1, 0];
      order.forEach(function (i) { g.fillStyle = i ? c.guest : c.host; g.strokeStyle = '#fff'; g.lineWidth = 1.5 / k; g.beginPath(); g.arc(view[i].x, view[i].y, 6 / k, 0, TAU); g.fill(); g.stroke(); });
      g.restore();
      return { w: ww, h: mh };
    }
    function hud(g, W, Hh, dpr) {
      g.clearRect(0, 0, W, Hh);
      var now = ctx.now(), t = performance.now(), bar = C.bar;
      tags.forEach(function (q) { outlined(g, ctx.names[q.k ? 'guest' : 'host'], q.x * dpr, q.y * dpr, 17 * dpr * q.s, q.k ? c.guest : c.host); });
      if (role === 'spec') {
        var one = !!ctx.pov, side = !one && W > Hh * 1.6;      // one: מסך אחד (שחקן אחד או מבט על), הכיתובים אחד מתחת לשני
        g.fillStyle = 'rgba(8,8,14,0.9)'; if (one) {} else if (side) g.fillRect(W / 2 - 2 * dpr, 0, 4 * dpr, Hh); else g.fillRect(0, Hh / 2 - 2 * dpr, W, 4 * dpr);
        if (st) [0, 1].forEach(function (k) {
          var mine = st[k ? 'g' : 'h'][7], his = st[k ? 'h' : 'g'][7], y = (one ? k * 42 * dpr : side ? 0 : k * Hh / 2) + 30 * dpr;
          var txt = ctx.names[k ? 'guest' : 'host'] + ' · ' + 'סיבוב ' + C.lapOf(k ? 'g' : 'h') + '/' + RC.LAPS;
          g.font = font(17 * dpr, 900); var tw = g.measureText(txt).width + 30 * dpr, x = (side && k ? W / 2 : 0) + 12 * dpr + tw / 2;
          rrect(g, x - tw / 2, y - 17 * dpr, tw, 34 * dpr, 17 * dpr); g.fillStyle = 'rgba(8,8,14,0.7)'; g.fill(); g.strokeStyle = k ? c.guest : c.host; g.lineWidth = 2 * dpr; g.stroke();
          label(g, txt, x, y + dpr, 17 * dpr, mine >= his ? '#ffd23f' : '#fff', 900);
        });
        var mw = Math.min(130 * dpr, W * 0.2), mk = mw / Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0);
        if (ctx.pov === 'top') {}
        else if (one) minimap(g, W - (bb.x1 - bb.x0) * mk - 22 * dpr, Hh - (bb.y1 - bb.y0) * mk - 22 * dpr, mw, dpr);
        else if (side) minimap(g, W / 2 - (bb.x1 - bb.x0) * mk / 2, Hh - (bb.y1 - bb.y0) * mk - 22 * dpr, mw, dpr);
        else minimap(g, W - (bb.x1 - bb.x0) * mk - 22 * dpr, Hh / 2 - (bb.y1 - bb.y0) * mk / 2, mw, dpr);
        return;
      }
      var boosting = C.boosting;
      if (boosting || car.tb > 0) {                           // קווי מהירות (בסופר בוסט: יותר, וכחולים)
        g.strokeStyle = C.sup ? 'rgba(140,230,255,0.55)' : 'rgba(255,255,255,0.35)'; g.lineWidth = (C.sup ? 3 : 2) * dpr; g.beginPath();
        for (var i = 0; i < (C.sup ? 30 : 16); i++) { var an = Math.random() * TAU, r0 = Math.max(W, Hh) * (0.34 + Math.random() * 0.2), r1 = r0 + Math.max(W, Hh) * 0.16; g.moveTo(W / 2 + Math.cos(an) * r0, Hh / 2 + Math.sin(an) * r0 * 0.7); g.lineTo(W / 2 + Math.cos(an) * r1, Hh / 2 + Math.sin(an) * r1 * 0.7); }
        g.stroke();
      }
      if (!st) return;
      var mine = st[myK][7], his = st[opK][7], first = mine >= his;
      rrect(g, 14 * dpr, 12 * dpr, 118 * dpr, 44 * dpr, 22 * dpr); g.fillStyle = first ? '#ffd23f' : 'rgba(8,8,14,0.6)'; g.fill();
      label(g, first ? 'מקום 1' : 'מקום 2', 73 * dpr, 35 * dpr, 20 * dpr, first ? '#16161c' : '#fff', 900);
      rrect(g, W / 2 - 76 * dpr, 12 * dpr, 152 * dpr, 44 * dpr, 22 * dpr); g.fillStyle = 'rgba(8,8,14,0.6)'; g.fill();
      label(g, 'סיבוב ' + C.lapOf(myK) + '/' + RC.LAPS, W / 2, 35 * dpr, 22 * dpr, '#fff', 900);
      if (C.lastLap()) outlined(g, 'סיבוב אחרון!', W / 2, Hh * 0.27, 46 * dpr, '#ffd23f');
      else if (C.wrong()) outlined(g, 'זה הכיוון ההפוך', W / 2, Hh * 0.27, 32 * dpr, '#ff6b6b');
      if (car.dr) {                                           // כמה הדריפט נטען: כחול, ואז כתום
        var ck = clamp(car.ch / RC.CH2, 0, 1), dw = 150 * dpr, dx = W / 2 - dw / 2, dy = Hh - 92 * dpr, cc = car.ch > RC.CH2 ? '#ff9a2f' : car.ch > RC.CH1 ? '#3fb4ff' : '#fff';
        rrect(g, dx - 3 * dpr, dy - 3 * dpr, dw + 6 * dpr, 16 * dpr, 8 * dpr); g.fillStyle = 'rgba(8,8,14,0.6)'; g.fill(); rrect(g, dx, dy, Math.max(10 * dpr, dw * ck), 10 * dpr, 5 * dpr); g.fillStyle = cc; g.fill();
        outlined(g, 'דריפט', W / 2, dy - 13 * dpr, 14 * dpr * (1 + 0.5 * Math.max(0, 1 - (t - sparkAt) / 220)), cc);
      }
      // בוסט
      var bw = Math.min(280 * dpr, W * 0.4), bx = W / 2 - bw / 2, by = Hh - 38 * dpr;
      rrect(g, bx - 4 * dpr, by - 4 * dpr, bw + 8 * dpr, 24 * dpr, 12 * dpr); g.fillStyle = 'rgba(8,8,14,0.6)'; g.fill();
      var full = bar() >= 0.95 && !boosting, pulse = 0.5 + 0.5 * Math.sin(t / 140);
      var empty = C.emptyAt && t - C.emptyAt < 1600;
      if (empty) { rrect(g, bx - 7 * dpr, by - 7 * dpr, bw + 14 * dpr, 30 * dpr, 15 * dpr); g.strokeStyle = 'rgba(255,90,90,' + (0.5 + pulse * 0.5) + ')'; g.lineWidth = 3 * dpr; g.stroke(); }
      if (full) { rrect(g, bx - 7 * dpr, by - 7 * dpr, bw + 14 * dpr, 30 * dpr, 15 * dpr); g.strokeStyle = 'rgba(140,230,255,' + (0.45 + pulse * 0.5) + ')'; g.lineWidth = 3 * dpr; g.stroke(); }
      if (bar() > 0) { rrect(g, bx, by, Math.max(16 * dpr, bw * bar()), 16 * dpr, 8 * dpr); g.fillStyle = C.sup ? '#bff2ff' : boosting ? '#ffb040' : full ? '#5ad8ff' : '#2fd4ff'; g.fill(); }
      outlined(g, C.sup ? 'סופר בוסט!' : empty ? 'הבוסט ריק · דריפט ממלא אותו' : full ? 'מלא: רווח = סופר בוסט' : 'בוסט (רווח)', W / 2, by - 16 * dpr, (full || C.sup || empty ? 15 : 13) * dpr, empty ? '#ff6b6b' : full || C.sup ? '#8fe6ff' : '#fff');
      // אגרוף ומלכודת
      [['E', 'אגרוף', 8, 5000], ['Q', 'מלכודת', 9, 7000]].forEach(function (b, i) {
        var x = 50 * dpr + i * 80 * dpr, y = Hh - 50 * dpr, r = 30 * dpr, cd = st[myK][b[2]] - now;
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = cd > 0 ? 'rgba(8,8,14,0.6)' : (role === 'guest' ? c.guest : c.host); g.fill();
        g.lineWidth = 2.5 * dpr; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke();
        if (cd > 0) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - cd / b[3])); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill(); }
        label(g, b[0], x, y - 5 * dpr, 18 * dpr, cd > 0 ? '#fff' : '#060607', 900); label(g, b[1], x, y + 13 * dpr, 11 * dpr, cd > 0 ? '#fff' : '#060607');
      });
      if (st[myK][4]) outlined(g, 'מגן', W - 60 * dpr, Hh - 50 * dpr, 22 * dpr, '#7fe0ff');
      if (car.rs > 0) outlined(g, K.kind === 'ice' ? 'הקרח נשבר! צריך יותר מהירות' : 'קפיצה קצרה מדי! צריך יותר מהירות', W / 2, Hh * 0.35, 30 * dpr, '#7fe0ff');
      else if (car.surf === 'sand' && !boosting && car.tb <= 0) outlined(g, 'חול עמוק!', W / 2, Hh * 0.35, 30 * dpr, '#ffd23f');
      if (C.tip()) {
        var tip = C.TIP, tp = 14 * dpr; g.font = font(tp, 700); while (g.measureText(tip).width > W * 0.9 && tp > 7) { tp *= 0.94; g.font = font(tp, 700); } var tw = g.measureText(tip).width + 32 * dpr;
        rrect(g, W / 2 - tw / 2, Hh * 0.8 - 18 * dpr, tw, 36 * dpr, 18 * dpr); g.fillStyle = 'rgba(8,8,14,0.65)'; g.fill();
        label(g, tip, W / 2, Hh * 0.8 + dpr, tp, '#fff', 700);
      }
      var mw = Math.min(150 * dpr, W * 0.2), mk = mw / Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0);
      minimap(g, W - (bb.x1 - bb.x0) * mk - 24 * dpr, 24 * dpr, mw, dpr);
    }

    if (localStorage.getItem('dbg3d')) window.__dbg3d = { T: T, scene: scene, cam: cam, R: R, cars: cars, view: view, K: K, car: car }; /*DBG*/
    return {
      state: function (s) {
        C.onState(s, function (i) { ringFx(view[i].x, 1, view[i].y, '#7fe0ff', 5, 0.5); });
        ['h', 'g'].forEach(function (k, i) {
          var P = s[k], o = view[i], mine = role !== 'spec' && i === myI;
          if (!mine && st && Math.hypot(P[0] - o.tx, P[1] - o.ty) > 8) { splashAt(o.x, o.y); o.x = o.px = P[0]; o.y = o.py = P[1]; o.a = o.pa = P[2]; }
          o.tx = P[0]; o.ty = P[1]; o.ta = P[2];
          if (!mine) { o.air = !!P[6]; o.boost = !!P[10]; o.sup = !!P[13]; if (P[11] && !o.dr) o.drT = performance.now(); o.dr = P[11] || 0; o.turbo = !!P[12]; }
          o.shield = !!P[4]; o.spinT = P[5];
        });
        st = s; ctx.score(C.pct('h'), C.pct('g'));
      },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        return TR.name + ' · ' + RC.LAPS + ' סיבובים';
      },
      frame: function (dt) {
        dt = Math.min(0.05, dt || 0.016);
        var f = fitCanvas(cv), g = cv.getContext('2d'), t = performance.now(), now = ctx.now();
        L.size();
        C.step(dt, view[1 - myI]);
        view.forEach(function (o, i) {
          if (role !== 'spec' && i === myI) { o.x = car.x; o.y = car.y; o.a = car.a; o.steer += (car.steer - o.steer) * Math.min(1, dt * 10); o.air = car.air > 0; o.spin = car.spin > 0; o.boost = C.boosting; o.sup = C.sup; o.turbo = car.tb > 0; o.dr = car.dr; o.spark = car.ch > RC.CH2 ? 2 : car.ch > RC.CH1 ? 1 : 0; }
          else { var a = Math.min(1, dt * 12); o.x += (o.tx - o.x) * a; o.y += (o.ty - o.y) * a; o.a += angd(o.ta, o.a) * a; o.spin = now < (o.spinT || 0); var dq = (t - (o.drT || t)) / 1000; o.spark = o.dr ? (dq > 1.5 ? 2 : dq > 0.65 ? 1 : 0) : 0; }
        });
        drawCar(0, dt); drawCar(1, dt);
        orbs.forEach(function (o, i) { o.visible = !st || st.o.charAt(i) === '1'; o.position.y = 1.3 + Math.sin(t / 300 + i) * 0.18; o.userData.ring.rotation.set(t / 500 + i, t / 380, 0); });
        boxes.forEach(function (o, i) { o.visible = !!st && st.b.charAt(i) === '1'; o.rotation.y = t / 600; o.position.y = 1.7 + Math.sin(t / 350 + i * 2) * 0.2; });
        var tr = st ? st.tr : [];
        tr.forEach(function (q, i) { var m = trapMesh(i); m.visible = true; m.material = trapMats[q[2] ? 1 : 0]; m.position.set(q[0], 0.58, q[1]); m.rotation.y = t / 500; });
        for (var i = tr.length; i < traps.length; i++) traps[i].visible = false;
        balloons.forEach(function (b) { b.position.y = b.userData.y + Math.sin(t / 2600 + b.userData.p) * 2.5; b.rotation.y = t / 9000 + b.userData.p; });
        if (KIND === 'jump') water.material.map.offset.y = -t / 2600;
        if (snow) { var sp = snow.geometry.attributes.position; for (var j = 0; j < sp.count; j++) { var y = sp.getY(j) - dt * (3 + (j % 5) * 0.5); if (y < 0) y += 30; sp.setY(j, y); } sp.needsUpdate = true; }
        stepFx(dt);
        render(dt);
        hud(g, f.w, f.h, f.dpr);
      },
      destroy: function () {
        C.destroy(); L.destroy(scene);
      },
    };
  }
  with3D('race', {
    models: ['toy/vehicle-speedster', 'toy/item-box', 'toy/gate-finish', 'toy/tree', 'toy/tree-pine',
      'racing/grandStand', 'racing/grandStandCovered', 'racing/grandStandAwning', 'racing/tent', 'racing/tentClosed', 'racing/tentLong',
      'racing/bannerTowerRed', 'racing/bannerTowerGreen', 'racing/flagGreen', 'racing/flagRed'],
    img: 'models/toy/Textures/colormap.png',
  }, Race3D);

  /* ───── כלים משותפים לסנייפר ולבלוקים ───── */
  // ניצוצות / עשן: מאגר של עיגולים זוהרים שנעלמים לבד
  function fxPool(T, scene, n) {
    var tex = X3.radTex(T), list = [], at = 0;
    for (var i = 0; i < n; i++) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
      s.visible = false; s.userData = { t: 0 }; scene.add(s); list.push(s);
    }
    return {
      puff: function (x, y, z, col, s0, s1, life, vx, vy, vz, op, grav, add) {
        var s = list[at], u = s.userData; at = (at + 1) % n;
        s.position.set(x, y, z); s.material.color.set(col); s.material.blending = add ? T.AdditiveBlending : T.NormalBlending;
        u.t = 0; u.life = life; u.s0 = s0; u.s1 = s1; u.vx = vx || 0; u.vy = vy || 0; u.vz = vz || 0; u.op = op == null ? 1 : op; u.g = grav || 0;
        s.scale.set(s0, s0, 1); s.material.opacity = u.op; s.visible = true;
      },
      step: function (dt) {
        for (var i = 0; i < n; i++) {
          var s = list[i]; if (!s.visible) continue;
          var u = s.userData; u.t += dt; var k = u.t / u.life;
          if (k >= 1) { s.visible = false; continue; }
          u.vy -= u.g * dt; s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
          var sc = u.s0 + (u.s1 - u.s0) * k; s.scale.set(sc, sc, 1); s.material.opacity = u.op * (1 - k);
        }
      },
    };
  }
  // בונה גוף ממרובעים: מיקום, כיוון, מיקום בטקסטורה והצללה (כהה למטה, בהיר למעלה)
  function quadGeo(T) {
    var p = [], n = [], u = [], c = [], ix = [];
    return {
      quad: function (a, b, cc, d, nx, ny, nz, u0, u1, v0, v1, s0, s1) {
        var i = p.length / 3;
        p.push(a[0], a[1], a[2], b[0], b[1], b[2], cc[0], cc[1], cc[2], d[0], d[1], d[2]);
        for (var k = 0; k < 4; k++) n.push(nx, ny, nz);
        u.push(u0, v0, u1, v0, u1, v1, u0, v1);
        c.push(s0, s0, s0, s0, s0, s0, s1, s1, s1, s1, s1, s1);
        ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
      },
      build: function () {
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
        g.setIndex(ix); return g;
      },
    };
  }
  // מפת הצבעים של Kenney עם צבע השחקן במקום אחד הצבעים (כל צבע שם: 64 על 128, חצי חלק וחצי מדורג)
  function swatchTex(T, img, col, cells) {
    var cc = new T.Color(col), base = '#' + cc.getHexString(), dark = '#' + cc.clone().multiplyScalar(0.6).getHexString();
    var t = canvasTex(T, 512, 512, function (g) {
      g.drawImage(img, 0, 0, 512, 512);
      cells.forEach(function (q) {
        g.fillStyle = base; g.fillRect(q[0], q[1], 32, 128);
        var gr = g.createLinearGradient(0, q[1], 0, q[1] + 128); gr.addColorStop(0, base); gr.addColorStop(1, dark); g.fillStyle = gr; g.fillRect(q[0] + 32, q[1], 32, 128);
      });
    });
    t.flipY = false; return t;
  }
  function reskin(T, o, tex, rough) {                         // אותו חומר לכל הדגם, עם הטקסטורה הצבועה
    var mat = null;
    o.traverse(function (m) { if (m.isMesh) { if (!mat) { mat = m.material.clone(); mat.map = tex; mat.metalness = 0; mat.roughness = rough || 0.7; } m.material = mat; } });
    return o;
  }
  function hash2(x, y) { var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
  // מצלמה שמסתכלת מלמעלה בזווית ומכניסה ריבוע שלם למסך
  function fitTop(T, cam, cx, cz, hw, hh, top, tilt, yaw, pad) {
    var dir = new T.Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)), tg = new T.Vector3(cx, 0, cz), v = new T.Vector3(), lo = 3, hi = 400;
    for (var it = 0; it < 26; it++) {
      var d = (lo + hi) / 2, ok = true; cam.position.copy(tg).addScaledVector(dir, d); cam.lookAt(tg); cam.updateMatrixWorld();
      for (var i = 0; i < 8; i++) { v.set(cx + (i & 1 ? hw : -hw), i & 4 ? top : 0, cz + (i & 2 ? hh : -hh)).project(cam); if (Math.abs(v.x) > pad || Math.abs(v.y) > pad) ok = false; }
      if (ok) hi = d; else lo = d;
    }
    cam.position.copy(tg).addScaledVector(dir, hi); cam.lookAt(tg); cam.updateMatrixWorld();
  }

  /* ═════════════ סנייפר 1v1 בגוף ראשון ═════════════
     אותו שחקן כמו במשחק השטוח (snCore ב-duel-games2.js). כאן רק מה שרואים: שלוש מפות איים ומבוך, עם במות ורמפות, חיילים ורובה ביד.
     הגבהים מגיעים מ-duel-shared.js (snH), אז מה שרואים זה בדיוק מה שהשרת בודק. צופים (OBS): המפה מלמעלה בזווית. */
  var SN_SC = 1.32, RSC = 0.7, RX = -0.15, RY = 0.31, RZ = 0.19, RYAW = Math.PI + 0.12;          // RSC, RZ = הגודל והמקום של הרובה ביד של הדמות
  var STH = {
    sun: { edgeH: 1.9, top: '#f0e0b8', vm: 1.9, low: 1.6, sky: [[0, '#1f78dc'], [0.4, '#7cc8ff'], [0.5, '#e8f8ff'], [1, '#e8f8ff']], fog: ['#cfeeff', 40, 260], hemi: ['#ffffff', '#b9a877', 1.6], sun: ['#fff0cf', 2.4, [-7, 12, -5]] },
    sky: { edgeH: 1.9, top: '#ffffff', vm: 1.9, low: 0, sky: [[0, '#2a5fd0'], [0.36, '#8fb8ff'], [0.5, '#ffe3ee'], [0.62, '#ffd0e0'], [1, '#c9b8f0']], fog: ['#e6dcff', 45, 320], hemi: ['#ffffff', '#b9a4e0', 1.65], sun: ['#fff4e0', 2.2, [7, 12, 6]] },
    lava: { edgeH: 1.9, top: '#4a3f46', vm: 1.4, low: 1.5, sky: [[0, '#12060c'], [0.34, '#3d1016'], [0.49, '#b23a16'], [0.52, '#ff7a2a'], [1, '#ff7a2a']], fog: ['#5a1c16', 26, 150], hemi: ['#ffc9a8', '#ff5a1f', 1.35], sun: ['#ffd0a0', 1.5, [6, 12, -5]] },
    maze: { edgeH: 2.5, top: '#2b3470', vm: 1.35, low: 0, sky: [[0, '#03030a'], [0.5, '#171c4a'], [1, '#171c4a']], fog: ['#0b0d24', 9, 50], hemi: ['#98a4ff', '#252852', 2.1], sun: ['#aab9ff', 1.4, [6, 12, -6]] },
  };
  // כל הטקסטורות של הקירות, הבמות, הארגזים והצוקים. glow = רק מה שזוהר
  function snTex(T, key, kind, glow) {
    return canvasTex(T, 512, 512, function (g, w, h) {
      var x, y, i, t, k = key + '-' + kind; g.scale(2, 2); w = h = 256; g.fillStyle = glow ? '#000' : '#888'; g.fillRect(0, 0, w, h);
      function bricks(rows, cols, rgb, gapC, tone) {           // לבנים בגוונים קצת שונים
        g.fillStyle = gapC; g.fillRect(0, 0, w, h); var bh = h / rows, bw = w / cols;
        for (y = 0; y < rows; y++) for (x = -1; x < cols; x++) { t = 1 - tone + hash2(((x + cols) % cols) + (y % 2) * 7, y * 3) * tone * 2; g.fillStyle = 'rgb(' + rgb.map(function (v) { return Math.min(255, Math.round(v * t)); }).join(',') + ')'; rrect(g, x * bw + (y % 2) * bw / 2 + 1.5, y * bh + 1.5, bw - 3, bh - 3, 3); g.fill(); if (y % 2 && x === -1) { rrect(g, (cols - 1) * bw + bw / 2 + 1.5, y * bh + 1.5, bw - 3, bh - 3, 3); g.fill(); } g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x * bw + (y % 2) * bw / 2 + 4, y * bh + 2.5, bw - 8, 2); }
      }
      function planks(n, rgb, vert) { g.fillStyle = 'rgb(' + rgb.map(function (v) { return Math.round(v * 0.55); }).join(',') + ')'; g.fillRect(0, 0, w, h); for (i = 0; i < n; i++) { t = 0.86 + hash2(i, 3) * 0.26; g.fillStyle = 'rgb(' + rgb.map(function (v) { return Math.min(255, Math.round(v * t)); }).join(',') + ')'; if (vert) g.fillRect(i * w / n + 1, 0, w / n - 2, h); else g.fillRect(0, i * h / n + 1, w, h / n - 2); } }
      if (key === 'maze') {
        if (kind === 'wall') {                                 // לוחות כהים עם פסי ניאון
          if (!glow) { var bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#323d96'); bg.addColorStop(1, '#1c2256'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.3)'; for (x = 0; x < w; x += 128) g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,0.05)'; for (x = 0; x < w; x += 128) g.fillRect(x + 14, 60, 100, h - 120); speck(g, w, h, 500, ['rgba(255,255,255,0.03)', 'rgba(0,0,0,0.06)'], 3); }
          g.shadowBlur = glow ? 18 : 8; g.shadowColor = '#2fd4ff'; g.fillStyle = '#7fe9ff'; g.fillRect(0, 26, w, 7); g.shadowColor = '#ff4d8d'; g.fillStyle = '#ff7fb0'; g.fillRect(0, h - 34, w, 6);
          g.shadowColor = '#a877ff'; g.fillStyle = '#c9a8ff'; for (x = 63; x < w; x += 128) g.fillRect(x, 112, 2.5, 32); g.shadowBlur = 0;
        } else if (!glow) { g.fillStyle = '#2a3382'; g.fillRect(0, 0, w, h); g.fillStyle = '#39459f'; for (x = 0; x < 4; x++) g.fillRect(x * 64 + 5, 8, 54, h - 16); g.fillStyle = '#2fd4ff'; g.fillRect(0, 0, w, 7); }
        return;
      }
      if (glow) {                                              // לבה: סדקים זוהרים בין האבנים
        if (key !== 'lava' || kind === 'crate') return; g.strokeStyle = '#ff6a1a'; g.shadowColor = '#ff3a00'; g.shadowBlur = 12; g.lineWidth = 2.4;
        for (i = 0; i < (kind === 'cliff' ? 9 : 5); i++) { var cx = hash2(i, 9) * w, cy = kind === 'cliff' ? h * (0.3 + hash2(i, 5) * 0.6) : h * (0.55 + hash2(i, 5) * 0.4); g.beginPath(); g.moveTo(cx, cy); for (var j = 0; j < 5; j++) { cx += (hash2(i, j + 20) - 0.5) * 46; cy += hash2(i, j + 40) * 26; g.lineTo(cx, cy); } g.stroke(); }
        g.shadowBlur = 0; return;
      }
      if (k === 'sun-wall') { bricks(14, 4, [226, 203, 158], '#a98f62', 0.12); g.fillStyle = '#3fb6b0'; g.fillRect(0, 16, w, 15); g.fillStyle = '#fff4da'; g.fillRect(0, 0, w, 16); g.fillRect(0, 31, w, 4); for (x = 0; x < w; x += 32) { g.fillStyle = '#fff4da'; g.beginPath(); g.arc(x + 16, 23.5, 4, 0, TAU); g.fill(); } }
      else if (k === 'sun-plat') { planks(8, [205, 152, 92], true); g.fillStyle = '#8d5f30'; g.fillRect(0, 0, w, 22); g.fillRect(0, h * 0.55, w, 16); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, 0, w, 4); }
      else if (k === 'sun-cliff') { var sg = g.createLinearGradient(0, 0, 0, h); sg.addColorStop(0, '#f2dca6'); sg.addColorStop(0.2, '#e0bf83'); sg.addColorStop(1, '#8d7a58'); g.fillStyle = sg; g.fillRect(0, 0, w, h); for (i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(120,90,50,0.16)' : 'rgba(255,255,255,0.14)'; g.beginPath(); g.ellipse(hash2(i, 1) * w, hash2(i, 2) * h, 10 + hash2(i, 3) * 22, 4 + hash2(i, 4) * 8, 0, 0, TAU); g.fill(); } }
      else if (k === 'sky-wall') { bricks(8, 3, [240, 236, 250], '#b9aed8', 0.05); g.fillStyle = '#f0bf4a'; g.fillRect(0, 0, w, 18); g.fillStyle = '#ffe49a'; g.fillRect(0, 0, w, 5); g.fillStyle = '#f0bf4a'; g.fillRect(0, h - 14, w, 14); g.strokeStyle = '#8f7fe0'; g.lineWidth = 3; for (x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x + 8, 52); g.lineTo(x + 32, 32); g.lineTo(x + 56, 52); g.stroke(); } }
      else if (k === 'sky-plat') { bricks(4, 3, [222, 214, 244], '#9f92cc', 0.06); g.fillStyle = '#f0bf4a'; g.fillRect(0, 0, w, 16); }
      else if (k === 'sky-cliff') { var kg = g.createLinearGradient(0, 0, 0, h); kg.addColorStop(0, '#b98d5e'); kg.addColorStop(0.5, '#8f7390'); kg.addColorStop(1, '#6f5f9c'); g.fillStyle = kg; g.fillRect(0, 0, w, h); for (i = 0; i < 70; i++) { g.fillStyle = i % 2 ? 'rgba(50,30,70,0.2)' : 'rgba(255,240,255,0.13)'; rrect(g, hash2(i, 1) * w - 14, hash2(i, 2) * h, 18 + hash2(i, 3) * 30, 8 + hash2(i, 4) * 14, 5); g.fill(); } g.fillStyle = '#69b653'; g.fillRect(0, 0, w, 14); for (x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 4, 18 + hash2(x, 3) * 16); g.lineTo(x + 8, 12); g.fill(); } }
      else if (k === 'lava-wall') { bricks(9, 3, [92, 80, 92], '#2a1c22', 0.16); g.fillStyle = '#c9542a'; g.fillRect(0, 0, w, 12); g.fillStyle = '#ffa25a'; g.fillRect(0, 0, w, 4); }
      else if (k === 'lava-plat') { bricks(5, 3, [112, 92, 98], '#2e1f25', 0.14); g.fillStyle = '#e07a34'; g.fillRect(0, 0, w, 14); }
      else if (k === 'lava-cliff') { var lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#5f4e54'); lg.addColorStop(0.4, '#3a2a30'); lg.addColorStop(0.8, '#6b2314'); lg.addColorStop(1, '#d8480f'); g.fillStyle = lg; g.fillRect(0, 0, w, h); speck(g, w, h, 900, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.16)'], 6); }
      else if (kind === 'crate') {                             // ארגז עץ: קרשים, מסגרת ואלכסון
        var metal = key === 'lava'; planks(5, metal ? [136, 120, 124] : key === 'sky' ? [214, 180, 232] : [196, 140, 76], true);
        g.strokeStyle = metal ? '#5b4a50' : key === 'sky' ? '#a27cc8' : '#8a5a26'; g.lineWidth = 26; g.beginPath(); g.moveTo(22, 22); g.lineTo(w - 22, h - 22); g.stroke(); g.fillStyle = metal ? '#6a585e' : key === 'sky' ? '#b38ad8' : '#93622b'; g.fillRect(0, 0, w, 26); g.fillRect(0, h - 26, w, 26); g.fillRect(0, 0, 26, h); g.fillRect(w - 26, 0, 26, h);
        g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, h - 4, w, 4); g.fillRect(w - 4, 0, 4, h); g.fillRect(26, 26, w - 52, 3);
      } else if (kind === 'low') {                             // מחסה נמוך: שקי חול / שיח / סלעים
        if (key === 'sky') { g.fillStyle = '#3f8f3f'; g.fillRect(0, 0, w, h); var gc = ['#58ab4c', '#6cc05c', '#3b8040', '#83d070', '#4a9a48']; for (i = 0; i < 3200; i++) { g.fillStyle = gc[i % 5]; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 1.4 + Math.random() * 2, Math.random() * 3, 0, TAU); g.fill(); } for (i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffd0ea' : '#fff3b0'; g.beginPath(); g.arc(hash2(i, 6) * w, hash2(i, 8) * h, 5, 0, TAU); g.fill(); } }
        else bricks(3, 2, key === 'lava' ? [126, 104, 104] : [222, 196, 138], key === 'lava' ? '#33242a' : '#8a7548', 0.1);
      }
      speck(g, w, h, 500, ['rgba(255,255,255,0.05)', 'rgba(60,30,0,0.06)'], 3);
    }, true);
  }

  // בונה את העולם של המפה מתוך M. מחזיר { tick(dt, זמן), bulbs }
  function snWorld(T, A, MD, scene, M, spec, rnd, S) {
    var key = M.key, th = STH[key], N = M.N, maze = key === 'maze', VOID = S.SN.VOID, x, y, i, ticks = [];
    function cell(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? (maze ? ' ' : '~') : M.rows[y].charAt(x); }
    function edge(x, y) { return maze && (x === 0 || y === 0 || x === N - 1 || y === N - 1); }
    var edgeH = spec ? M.wallH : th.edgeH;                     // לצופים הקיר החיצוני נמוך, שלא יסתיר
    function top(x, y) { var c = cell(x, y); if (c === '~') return VOID; if (c === ' ') return 99; if (c === '#') return edge(x, y) ? edgeH : M.wallH; var h = M.H[y * N + x]; return h === null ? M.ramp[y * N + x].z0 : h; }
    scene.add(skyDome(T, th.sky)); scene.fog = spec ? null : new T.Fog(th.fog[0], th.fog[1], th.fog[2]);
    scene.add(new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2] * (spec ? 1.25 : 1)));
    var sun = new T.DirectionalLight(th.sun[0], th.sun[1]); sun.position.set(N / 2 + th.sun[2][0] * 2.4, th.sun[2][1] * 2.4, N / 2 + th.sun[2][2] * 2.4); sun.target.position.set(N / 2, 0, N / 2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; var sc = sun.shadow.camera; sc.left = -19; sc.right = 19; sc.top = 19; sc.bottom = -19; sc.near = 1; sc.far = 100; sc.updateProjectionMatrix(); scene.add(sun); scene.add(sun.target);

    /* ── כמה עמוק הסלע מתחת לכל משבצת (איים מרחפים: עמוק יותר באמצע) ── */
    var dep = []; for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var c0 = cell(x, y); dep.push(maze || c0 === '~' || c0 === '=' ? 0 : key === 'sky' ? 99 : th.low); }
    if (key === 'sky') { for (var it = 1; it < 12; it++) for (y = 0; y < N; y++) for (x = 0; x < N; x++) if (dep[y * N + x] === 99 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var X = x + d[0], Y = y + d[1]; if (X < 0 || Y < 0 || X >= N || Y >= N) return it === 1; var v = dep[Y * N + X]; return it === 1 ? v === 0 : v < 99 && v >= 1 && v < it * 1.5 + 0.1 && Math.floor(v / 1.5) < it; })) dep[y * N + x] = it * 1.5 - 0.5 + hash2(x * 3, y * 5) * 0.49; dep = dep.map(function (v) { return v === 99 ? 3 : v; }); }
    function depAt(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? 0 : dep[y * N + x]; }

    var G = { wall: quadGeo(T), plat: quadGeo(T), crate: quadGeo(T), low: quadGeo(T), cliff: quadGeo(T), floor: quadGeo(T), tops: quadGeo(T) }, DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]], wood = [];
    // צד אחד של משבצת, מגובה lo עד hi (hi יכול להיות שונה בכל קצה: רמפה)
    function side(q, x, y, d, lo, ha, hb, u0, u1, v0, va, vb, s0, s1) {
      var P = d[1] < 0 ? [[x + 1, y], [x, y]] : d[1] > 0 ? [[x, y + 1], [x + 1, y + 1]] : d[0] < 0 ? [[x, y], [x, y + 1]] : [[x + 1, y + 1], [x + 1, y]];
      q.quad([P[0][0], lo, P[0][1]], [P[1][0], lo, P[1][1]], [P[1][0], hb, P[1][1]], [P[0][0], ha, P[0][1]], d[0], 0, d[1], u0, u1, v0, Math.max(va, vb), s0, s1);
    }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var ch = cell(x, y); if (ch === '~') continue;
      var r = M.ramp[y * N + x], h = top(x, y), tu = [x / N, (x + 1) / N, 1 - (y + 1) / N, 1 - y / N];
      if (ch === '=') {                                        // גשר: קרשים, עמודים וחבל בצדדים
        var vert = cell(x, y - 1) !== '~' && cell(x, y + 1) !== '~'; for (i = 0; i < 4; i++) { t0 = (i + 0.5) / 4; wood.push(part(T, new T.BoxGeometry(vert ? 1 : 0.22, 0.09, vert ? 0.22 : 1), i % 2 ? '#b98550' : '#a87442', x + (vert ? 0.5 : t0), -0.05, y + (vert ? t0 : 0.5))); }
        (vert ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]).forEach(function (d) { if (cell(x + d[0], y + d[1]) !== '~') return; wood.push(part(T, new T.BoxGeometry(0.07, 0.5, 0.07), '#7a5230', x + 0.5 + d[0] * 0.47, 0.18, y + 0.5 + d[1] * 0.47)); wood.push(part(T, new T.BoxGeometry(vert ? 0.04 : 1, 0.04, vert ? 1 : 0.04), '#e8d5a8', x + 0.5 + d[0] * 0.47, 0.36, y + 0.5 + d[1] * 0.47)); });
        continue;
      }
      var t0;
      DIRS.forEach(function (d) {
        var nh = top(x + d[0], y + d[1]), lo = nh === VOID ? 0 : Math.min(nh, 99), nd = depAt(x + d[0], y + d[1]), md = dep[y * N + x], U = d[0] ? [y, y + 1] : [x, x + 1]; if (d[1] < 0 || d[0] > 0) U = [U[1], U[0]];
        if (md > nd) side(G.cliff, x, y, d, -md, -nd, -nd, U[0] / 2, U[1] / 2, 1 - md / 4, 1 - nd / 4, 1 - nd / 4, key === 'lava' ? 0.9 : 0.55, 0.96);
        if (r) {                                               // הצד של רמפה
          var along = d[0] * r.d[0] + d[1] * r.d[1]; if (along) { if (along > 0 && nh < r.z1 - 0.01) side(G.plat, x, y, d, lo, r.z1, r.z1, 0, 1, 0, 1, 1, 0.7, 1); return; }
          var A0 = d[1] < 0 ? [x + 1, y] : d[1] > 0 ? [x, y + 1] : d[0] < 0 ? [x, y] : [x + 1, y + 1], hi = function (px, py) { var f = r.d[0] ? (r.d[0] > 0 ? px - x : x + 1 - px) : (r.d[1] > 0 ? py - y : y + 1 - py); return r.z0 + (r.z1 - r.z0) * f; }, B0 = d[1] < 0 ? [x, y] : d[1] > 0 ? [x + 1, y + 1] : d[0] < 0 ? [x, y + 1] : [x + 1, y], h1 = hi(A0[0], A0[1]), h2 = hi(B0[0], B0[1]);
          if (Math.max(h1, h2) > lo) side(G.plat, x, y, d, Math.min(lo, h1, h2), h1, h2, U[0] / 2, U[1] / 2, 0.2, 1, 1, 0.72, 1); return;
        }
        if (nh >= h) return; var q = ch === '#' ? G.wall : ch === 'X' ? G.crate : ch === 'o' ? G.low : G.plat, box = ch === 'X' || ch === 'o', sh = box ? 0.88 + hash2(x, y) * 0.2 : 1;
        if (h <= 0.001) return;
        if (box) side(q, x, y, d, lo, h, h, 0, 1, 0, 1, 1, sh * 0.66, sh); else if (ch === '#') side(q, x, y, d, lo, h, h, U[0] / 2, U[1] / 2, lo / M.wallH, h / edgeOr(x, y), h / edgeOr(x, y), 0.66, 1); else side(q, x, y, d, lo, h, h, U[0] / 2, U[1] / 2, 1 - (h - lo), 1, 1, 0.72, 1);
      });
      if (r) {
        var H2 = function (px, py) { var f = r.d[0] ? (r.d[0] > 0 ? px : 1 - px) : (r.d[1] > 0 ? py : 1 - py); return r.z0 + (r.z1 - r.z0) * f; }, sl = r.z1 - r.z0, nl = Math.hypot(sl, 1);
        G.floor.quad([x, H2(0, 1), y + 1], [x + 1, H2(1, 1), y + 1], [x + 1, H2(1, 0), y], [x, H2(0, 0), y], -r.d[0] * sl / nl, 1 / nl, -r.d[1] * sl / nl, tu[0], tu[1], tu[2], tu[3], 1, 1);
      } else if (ch === 'X' || ch === 'o') (ch === 'X' ? G.crate : G.low).quad([x, h, y + 1], [x + 1, h, y + 1], [x + 1, h, y], [x, h, y], 0, 1, 0, 0, 1, 0, 1, 1, 1);
      else if (ch === '#') G.tops.quad([x, h, y + 1], [x + 1, h, y + 1], [x + 1, h, y], [x, h, y], 0, 1, 0, 0, 1, 0, 1, 1, 1);
      else G.floor.quad([x, h, y + 1], [x + 1, h, y + 1], [x + 1, h, y], [x, h, y], 0, 1, 0, tu[0], tu[1], tu[2], tu[3], 1, 1);
    }
    function edgeOr(x, y) { return edge(x, y) ? edgeH : M.wallH; }
    ['wall', 'plat', 'crate', 'low', 'cliff'].forEach(function (k) {
      var geo = G[k].build(); if (!geo.index.count) return; var mt = new T.MeshStandardMaterial({ map: snTex(T, key, k), vertexColors: true, roughness: 0.92, metalness: 0 });
      if ((key === 'lava' && k !== 'crate' && k !== 'low') || (maze && k === 'wall')) { mt.emissiveMap = snTex(T, key, k, true); mt.emissive = new T.Color('#ffffff'); mt.emissiveIntensity = 0.95; }
      var m = new T.Mesh(geo, mt); m.castShadow = k !== 'cliff'; m.receiveShadow = true; scene.add(m);
    });
    var tops = new T.Mesh(G.tops.build(), new T.MeshStandardMaterial({ color: th.top, vertexColors: true, roughness: 0.95 })); tops.castShadow = tops.receiveShadow = true; scene.add(tops);
    if (wood.length) { var wm = new T.Mesh(A.bgu.mergeGeometries(wood), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })); wm.castShadow = wm.receiveShadow = true; scene.add(wm); }

    /* ── הציור של הרצפה: כל משבצת לפי מה שהיא, וצל רך ליד קירות ── */
    var FS = 2048 / N;
    function raised(x, y) { var c = cell(x, y); return c === '#' || c === 'X' || c === 'o'; }
    function floorDraw(g, glow) {
      var W = 2048, t, c, px, py, i; g.fillStyle = glow ? '#000' : { sun: '#ecd49a', sky: '#79c25e', lava: '#55474d', maze: '#12152e' }[key]; g.fillRect(0, 0, W, W);
      if (maze) {
        if (!glow) { for (y = 0; y < N; y++) for (x = 0; x < N; x++) { g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)'; g.fillRect(x * FS + 4, y * FS + 4, FS - 8, FS - 8); } }
        g.strokeStyle = glow ? 'rgba(70,150,255,0.55)' : 'rgba(70,150,255,0.5)'; g.lineWidth = glow ? 4 : 5; for (i = 0; i <= N; i++) { g.beginPath(); g.moveTo(i * FS, 0); g.lineTo(i * FS, W); g.moveTo(0, i * FS); g.lineTo(W, i * FS); g.stroke(); }
      } else if (!glow) {
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) {      // כתמי דשא / דשא מנומר / לוחות אבן
          c = cell(x, y); if (c === '~') continue; px = (x + 0.5) * FS; py = (y + 0.5) * FS; var rim = DIRS.some(function (d) { var q = cell(x + d[0], y + d[1]); return q === '~' || q === '='; });
          if (key === 'sun' && !rim) { t = g.createRadialGradient(px, py, 0, px, py, FS * 1.0); t.addColorStop(0, 'rgba(126,196,92,0.95)'); t.addColorStop(0.62, 'rgba(126,196,92,0.75)'); t.addColorStop(1, 'rgba(126,196,92,0)'); g.fillStyle = t; g.fillRect(px - FS, py - FS, FS * 2, FS * 2); }
          if (key === 'sky') { g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(0,60,20,0.05)'; g.fillRect(x * FS, y * FS, FS, FS); }
          if (key === 'lava') { t = 0.9 + hash2(x, y) * 0.24; g.fillStyle = 'rgb(' + Math.round(104 * t) + ',' + Math.round(86 * t) + ',' + Math.round(92 * t) + ')'; for (i = 0; i < 4; i++) { rrect(g, x * FS + (i % 2) * FS / 2 + 3, y * FS + (i >> 1) * FS / 2 + 3, FS / 2 - 6, FS / 2 - 6, 6); g.fill(); } }
        }
        speck(g, W, W, 9000, ['rgba(255,255,255,0.1)', 'rgba(0,0,0,0.07)'], 5);
        if (key !== 'lava') for (i = 0; i < 420; i++) { px = rnd() * W; py = rnd() * W; c = cell(Math.floor(px / FS), Math.floor(py / FS)); if (c !== '.') continue; if (key === 'sky' && i % 3 === 0) { g.fillStyle = ['#ffffff', '#ffe27a', '#ffb3dc'][i % 9 / 3 | 0]; g.beginPath(); g.arc(px, py, 4.5, 0, TAU); g.fill(); } else { g.strokeStyle = key === 'sky' ? 'rgba(40,120,50,0.4)' : 'rgba(80,140,50,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(px - 5, py - 8); g.lineTo(px, py); g.lineTo(px + 5, py - 8); g.stroke(); } }
      }
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {        // במות ורמפות
        c = cell(x, y); px = x * FS; py = y * FS; var ar = { '^': 0, '>': 1, 'v': 2, '<': 3 }[c];
        if (!/[1-3^v<>]/.test(c)) continue;
        if (!glow) { var base = { sun: ['#d9a566', '#c8935a'], sky: ['#ece6fb', '#dcd3f4'], lava: ['#8a7278', '#7c656b'], maze: ['#2f3a8c', '#28327a'] }[key]; for (i = 0; i < 4; i++) { g.fillStyle = base[(i + x + y) % 2]; if (ar === undefined || ar % 2 === 0) g.fillRect(px, py + i * FS / 4, FS, FS / 4 - 2); else g.fillRect(px + i * FS / 4, py, FS / 4 - 2, FS); } }
        if (ar !== undefined) { g.save(); g.translate(px + FS / 2, py + FS / 2); g.rotate(ar * Math.PI / 2); g.fillStyle = maze ? '#2fd4ff' : { sun: '#fff6df', sky: '#f0bf4a', lava: '#ffa25a' }[key]; g.globalAlpha = 0.85; for (i = -1; i < 2; i += 2) { g.beginPath(); g.moveTo(-FS * 0.26, FS * (0.12 + i * 0.22)); g.lineTo(0, FS * (-0.12 + i * 0.22)); g.lineTo(FS * 0.26, FS * (0.12 + i * 0.22)); g.lineTo(FS * 0.26, FS * (0.2 + i * 0.22)); g.lineTo(0, FS * (-0.04 + i * 0.22)); g.lineTo(-FS * 0.26, FS * (0.2 + i * 0.22)); g.fill(); } g.restore(); }
        else if (!glow) { g.strokeStyle = { sun: '#8d5f30', sky: '#f0bf4a', lava: '#e07a34', maze: '#2fd4ff' }[key]; g.lineWidth = 9; DIRS.forEach(function (d) { if (/[1-3^v<>#X]/.test(cell(x + d[0], y + d[1]))) return; g.beginPath(); if (d[0]) { g.moveTo(px + (d[0] > 0 ? FS - 4 : 4), py); g.lineTo(px + (d[0] > 0 ? FS - 4 : 4), py + FS); } else { g.moveTo(px, py + (d[1] > 0 ? FS - 4 : 4)); g.lineTo(px + FS, py + (d[1] > 0 ? FS - 4 : 4)); } g.stroke(); }); }
      }
      if (glow) return;
      g.save(); g.shadowColor = maze ? 'rgba(0,0,0,0.75)' : 'rgba(40,20,20,0.6)'; g.shadowBlur = FS * 0.5; g.fillStyle = 'rgba(0,0,0,0.45)'; for (y = 0; y < N; y++) for (x = 0; x < N; x++) if (raised(x, y)) g.fillRect(x * FS, y * FS, FS, FS); g.restore();
    }
    var fm = new T.MeshStandardMaterial({ map: canvasTex(T, 2048, 2048, function (g) { floorDraw(g, false); }), vertexColors: true, roughness: 0.95 });
    if (maze) { fm.emissiveMap = canvasTex(T, 1024, 1024, function (g) { g.scale(0.5, 0.5); floorDraw(g, true); }); fm.emissive = new T.Color('#ffffff'); fm.emissiveIntensity = 0.8; }
    var floor = new T.Mesh(G.floor.build(), fm); floor.receiveShadow = true; scene.add(floor);

    /* ── מה שמסביב: ים, עננים או לבה, וקישוטים רחוקים (אף פעם לא במקום שנראה כמו מחסה) ── */
    function put(o, px, py, pz, ry) { o.position.set(px, py, pz); o.rotation.y = ry || 0; scene.add(o); return o; }
    var halo = X3.radTex(T), bulbs = [];
    function glowDot(px, py, pz, col, size, op, norm) { var sp = new T.Sprite(new T.SpriteMaterial({ map: halo, color: col, transparent: true, opacity: op, depthWrite: false, blending: norm ? T.NormalBlending : T.AdditiveBlending, toneMapped: false, fog: false })); sp.scale.set(size, size, 1); sp.position.set(px, py, pz); scene.add(sp); return sp; }
    function around(n, a, b, f) { for (var i = 0; i < n; i++) { var an = (i + rnd() * 0.7) / n * TAU, d = N / 2 + a + rnd() * (b - a); f(N / 2 + Math.cos(an) * d, N / 2 + Math.sin(an) * d, an, i); } }
    function clouds(n, a, b, y0, y1, sz, col) { var cg = []; around(n, a, b, function (cx, cz) { var cy = y0 + rnd() * (y1 - y0), k = sz * (0.6 + rnd() * 0.8); for (var j = 0; j < 5; j++) cg.push(new T.SphereGeometry(k * (0.7 + rnd() * 0.5), 9, 7).scale(1.5, 0.6, 1.1).translate(cx + (j - 2) * k * 1.15, cy + rnd() * k * 0.4, cz + (rnd() - 0.5) * k)); }); var m = new T.Mesh(A.bgu.mergeGeometries(cg), new T.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, fog: false })); scene.add(m); return m; }
    function shore(y, draw) { var P = N + 10, s = new T.Mesh(new T.PlaneGeometry(P, P), new T.MeshBasicMaterial({ map: canvasTex(T, 1024, 1024, function (g, w) { g.clearRect(0, 0, w, w); g.scale(w / P, w / P); g.translate(5, 5); draw(g, function () { for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (dep[y * N + x]) g.fillRect(x - 0.02, y - 0.02, 1.04, 1.04); }, w / P); }), transparent: true, depthWrite: false, toneMapped: false })); s.rotation.x = -Math.PI / 2; s.position.set(N / 2, y, N / 2); scene.add(s); return s; }
    if (key === 'sun') {
      var wt = canvasTex(T, 256, 256, function (g, w) { g.fillStyle = '#1aa3c9'; g.fillRect(0, 0, w, w); for (var i = 0; i < 46; i++) { g.strokeStyle = i % 3 ? 'rgba(255,255,255,0.16)' : 'rgba(0,90,140,0.22)'; g.lineWidth = 3 + rnd() * 3; var px = rnd() * w, py = rnd() * w; [0, w, -w].forEach(function (o) { g.beginPath(); g.moveTo(px + o, py); g.quadraticCurveTo(px + o + 16, py - 9, px + o + 34, py); g.stroke(); }); } }, true); wt.repeat.set(160, 160);
      var sea = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshStandardMaterial({ map: wt, roughness: 0.25, metalness: 0.1, emissive: '#0d6f92', emissiveIntensity: 0.35 })); sea.rotation.x = -Math.PI / 2; sea.position.set(N / 2, -0.95, N / 2); scene.add(sea);
      var foam = shore(-0.93, function (g, isl, k) { g.fillStyle = 'rgba(120,240,225,0.9)'; g.shadowColor = 'rgba(120,240,225,1)'; g.shadowBlur = 1.5 * k; isl(); g.shadowColor = '#ffffff'; g.shadowBlur = 0.28 * k; g.fillStyle = '#ffffff'; isl(); isl(); });
      ticks.push(function (dt, t) { wt.offset.set(t * 0.006, Math.sin(t * 0.2) * 0.1 + t * 0.004); sea.position.y = -0.95 + Math.sin(t * 0.7) * 0.03; foam.material.opacity = 0.75 + Math.sin(t * 0.9) * 0.25; });
      var palm = function (px, pz, s) {                        // דקל: גזע עקום ושמונה עלים
        var P = [], lean = rnd() * TAU, i, j; for (i = 0; i < 6; i++) P.push(part(T, new T.CylinderGeometry(0.13 - i * 0.012, 0.16 - i * 0.012, 0.75, 7), i % 2 ? '#9a6b3f' : '#8a5d35', Math.cos(lean) * i * i * 0.035, 0.35 + i * 0.7, Math.sin(lean) * i * i * 0.035));
        for (i = 0; i < 8; i++) { var a = i / 8 * TAU, bx = Math.cos(lean) * 1.1, bz = Math.sin(lean) * 1.1; for (j = 0; j < 4; j++) { var l = 0.35 + j * 0.5; P.push(part(T, new T.BoxGeometry(0.56, 0.05, 0.4 - j * 0.08), j % 2 ? '#3fa24a' : '#4fb858', bx + Math.cos(a) * l, 4.4 + 0.2 - j * j * 0.12, bz + Math.sin(a) * l, { ry: -a, rz: -0.2 - j * 0.22 })); } }
        var g = new T.Group(), m = new T.Mesh(A.bgu.mergeGeometries(P), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); g.add(m); m.castShadow = true; g.scale.setScalar(s); return put(g, px, -0.6, pz, rnd() * 6);
      };
      var isl = []; around(13, 7, 30, function (px, pz, an, i) { var r = 1.6 + rnd() * 2.6; isl.push(new T.SphereGeometry(r, 18, 8).scale(1.25, 0.28, 1).translate(px, -0.95, pz)); palm(px, pz, 0.85 + rnd() * 0.5); if (i % 2) palm(px + r * 0.5, pz - r * 0.3, 0.6 + rnd() * 0.4); });
      scene.add(new T.Mesh(A.bgu.mergeGeometries(isl), new T.MeshStandardMaterial({ color: '#f0d79c', roughness: 1 })));
      var hills = []; around(11, 130, 240, function (px, pz) { var s = 26 + rnd() * 30; hills.push(new T.SphereGeometry(s, 12, 8).scale(1.5, 0.62, 1.2).translate(px, -5, pz)); }); scene.add(new T.Mesh(A.bgu.mergeGeometries(hills), new T.MeshStandardMaterial({ color: '#5fae7e', roughness: 1 })));
      clouds(11, 90, 220, 40, 70, 9, '#ffffff'); glowDot(N / 2 + th.sun[2][0] * 60, th.sun[2][1] * 46, N / 2 + th.sun[2][2] * 60, '#fff3c4', 190, 0.95, true);
    } else if (key === 'sky') {
      var c1 = clouds(26, -14, 34, -15, -9, 5, '#ffffff'), c2 = clouds(16, 40, 130, -24, 26, 12, '#fff2fa'); ticks.push(function (dt, t) { c1.position.x = Math.sin(t * 0.05) * 2; c2.rotation.y = 0; c1.position.y = Math.sin(t * 0.3) * 0.3; });
      var base = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshBasicMaterial({ color: '#efe4ff' })); base.rotation.x = -Math.PI / 2; base.position.set(N / 2, -46, N / 2); scene.add(base);
      around(12, 9, 36, function (px, pz, an, i) {             // איים קטנים מסביב, עם עץ או עמוד
        var r = 1.4 + rnd() * 2.4, py = -5 + rnd() * 11, g = new T.Group(), rock = new T.Mesh(new T.ConeGeometry(r, r * 1.9, 9), new T.MeshStandardMaterial({ color: '#8d7296', roughness: 1, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -r * 0.95; g.add(rock);
        var gr = new T.Mesh(new T.CylinderGeometry(r * 1.06, r, 0.4, 9), new T.MeshStandardMaterial({ color: '#79c25e', roughness: 1, flatShading: true })); g.add(gr); var o = prop(T, i % 3 === 2 ? MD.column : MD.tree, i % 3 === 2 ? 2.2 : 2.4 + rnd() * 1.6, 'h'); o.position.y = 0.2; g.add(o); put(g, px, py, pz, rnd() * 6); var p0 = py, f = rnd() * 6; ticks.push(function (dt, t) { g.position.y = p0 + Math.sin(t * 0.5 + f) * 0.35; });
      });
      glowDot(N / 2 + th.sun[2][0] * 60, th.sun[2][1] * 46, N / 2 + th.sun[2][2] * 60, '#fff0d0', 200, 0.95, true);
      var rb = new T.Group(); ['#ff6b8a', '#ffb05c', '#ffe66b', '#7be08a', '#6cc3ff', '#b58cff'].forEach(function (c, i) { var m = new T.Mesh(new T.TorusGeometry(150 - i * 4.2, 2.2, 6, 60, Math.PI), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.42, fog: false, toneMapped: false, depthWrite: false })); rb.add(m); }); rb.position.set(N / 2 - 40, -40, N / 2 - 230); scene.add(rb);
    } else if (key === 'lava') {
      var lt = canvasTex(T, 512, 512, function (g, w) { g.fillStyle = '#ff5a10'; g.fillRect(0, 0, w, w); for (var i = 0; i < 90; i++) { var px = rnd() * w, py = rnd() * w, r = 14 + rnd() * 44; [0, w, -w].forEach(function (ox) { [0, w, -w].forEach(function (oy) { g.fillStyle = i % 3 === 0 ? 'rgba(255,214,90,0.3)' : 'rgba(120,14,0,0.3)'; g.beginPath(); g.ellipse(px + ox, py + oy, r, r * 0.6, i, 0, TAU); g.fill(); }); }); } }, true); lt.repeat.set(90, 90);
      var lv = new T.Mesh(new T.PlaneGeometry(1000, 1000), new T.MeshBasicMaterial({ map: lt, toneMapped: false })); lv.rotation.x = -Math.PI / 2; lv.position.set(N / 2, -1.2, N / 2); scene.add(lv);
      var hot = shore(-1.17, function (g, isl, k) { g.shadowColor = '#fff0a0'; g.shadowBlur = 0.6 * k; g.fillStyle = '#ffe07a'; isl(); isl(); }); ticks.push(function (dt, t) { lt.offset.set(t * 0.008, t * 0.005); hot.material.opacity = 0.7 + Math.sin(t * 1.4) * 0.25; });
      var vg = []; around(9, 60, 130, function (px, pz) { var s = 24 + rnd() * 26; vg.push(new T.CylinderGeometry(s * 0.24, s, s * 1.1, 9).translate(px, s * 0.5 - 3, pz)); bulbs.push(glowDot(px, s * 1.08 - 2, pz, '#ff7a2a', s * 1.1, 0.8)); }); scene.add(new T.Mesh(A.bgu.mergeGeometries(vg), new T.MeshStandardMaterial({ color: '#3a2026', roughness: 1, flatShading: true })));
      var rg = []; around(26, 3, 26, function (px, pz) { var s = 0.5 + rnd() * 1.6; rg.push(new T.DodecahedronGeometry(s, 0).scale(1, 0.8, 1).translate(px, -1.2, pz)); }); scene.add(new T.Mesh(A.bgu.mergeGeometries(rg), new T.MeshStandardMaterial({ color: '#4a3238', roughness: 1, flatShading: true })));
      [[0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]].forEach(function (q) { var l = new T.PointLight('#ff6a20', 26, 18, 1.5); l.position.set(N * q[0], -0.7, N * q[1]); scene.add(l); });
    } else {
      var out = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshStandardMaterial({ color: '#090a16', roughness: 1 })); out.rotation.x = -Math.PI / 2; out.position.set(N / 2, -0.02, N / 2); scene.add(out);
      var sp2 = [], sg = new T.BufferGeometry(); for (i = 0; i < 500; i++) { var sa = rnd() * TAU, sb = 0.08 + rnd() * 1.3; sp2.push(N / 2 + Math.cos(sa) * Math.cos(sb) * 900, Math.sin(sb) * 900, N / 2 + Math.sin(sa) * Math.cos(sb) * 900); }
      sg.setAttribute('position', new T.Float32BufferAttribute(sp2, 3)); var stars = new T.Points(sg, new T.PointsMaterial({ color: '#dfe6ff', size: 2.2, sizeAttenuation: false, fog: false, toneMapped: false })); stars.frustumCulled = false; scene.add(stars);
      var moon = new T.Mesh(new T.SphereGeometry(46, 24, 16), new T.MeshBasicMaterial({ color: '#e8ecff', fog: false, toneMapped: false })); moon.position.set(N / 2 + 320, 330, N / 2 - 560); scene.add(moon); glowDot(N / 2 + 320, 330, N / 2 - 560, '#8fa2ff', 300, 0.5);
      var postG = [], oc = ['#2fd4ff', '#ff4d8d', '#a877ff'], oi = 0;        // כדורי אור על הקירות
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { if (cell(x, y) !== '#' || hash2(x * 5.1, y * 3.7) < 0.84) continue; var hh = top(x, y), col = oc[oi++ % 3]; postG.push(part(T, new T.CylinderGeometry(0.03, 0.05, 0.4, 6), '#3a4290', x + 0.5, hh + 0.2, y + 0.5)); var ob = new T.Mesh(new T.SphereGeometry(0.13, 12, 10), new T.MeshBasicMaterial({ color: col, toneMapped: false })); ob.position.set(x + 0.5, hh + 0.5, y + 0.5); scene.add(ob); bulbs.push(glowDot(x + 0.5, hh + 0.5, y + 0.5, col, 1.5, 0.6)); }
      if (postG.length) scene.add(new T.Mesh(A.bgu.mergeGeometries(postG), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
    }
    // אבק / גחליליות / גיצים באוויר
    var mp = [], mg = new T.BufferGeometry(), up = key === 'lava'; for (i = 0; i < 260; i++) mp.push(rnd() * N, (up ? -1 : 0.2) + rnd() * (up ? 5 : 2.6), rnd() * N);
    mg.setAttribute('position', new T.Float32BufferAttribute(mp, 3)); var motes = new T.Points(mg, new T.PointsMaterial({ map: halo, color: { sun: '#fff6d0', sky: '#ffffff', lava: '#ff9a3a', maze: '#8fb8ff' }[key], size: up ? 0.1 : 0.06, transparent: true, opacity: up ? 0.95 : 0.55, depthWrite: false, blending: T.AdditiveBlending })); motes.frustumCulled = false; scene.add(motes);
    ticks.push(function (dt, t) {
      bulbs.forEach(function (b, i) { b.material.opacity = 0.6 + Math.sin(t * 1.7 + i * 1.7) * 0.1; });
      if (!up) { motes.position.y = Math.sin(t / 4) * 0.12; motes.position.x = Math.sin(t / 9) * 0.3; return; }
      var p = mg.attributes.position; for (var i = 0; i < p.count; i++) { var v = p.getY(i) + dt * (0.5 + (i % 7) * 0.12); p.setY(i, v > 4 ? -1 : v); p.setX(i, p.getX(i) + Math.sin(t * 1.3 + i) * dt * 0.2); } p.needsUpdate = true;
    });
    return { halo: halo, tick: function (dt) { var t = performance.now() / 1000; ticks.forEach(function (f) { f(dt, t); }); } };
  }

  function Sniper3D(ctx, T, A, L, scene) {
    var C = X3.snCore(ctx, { shot: function (q, mine) { shotFx(q, mine); }, spawn: function () { if (C.newRound) { C.newRound = false; lastA = C.me.a; holes.forEach(function (hh) { hh.visible = false; }); } } });
    var S = window.DuelShared, SN = S.SN, M = C.M, th = STH[M.key], N = C.N, me = C.me, myK = C.myK, opK = C.opK, st = null;
    var cv = ctx.canvas, spec = ctx.role === 'spec', R = L.R, MD = A.M, c = colors(), COL = { h: c.host, g: c.guest };
    R.toneMapping = T.NoToneMapping;
    var world = snWorld(T, A, MD, scene, M, spec, S.rng((ctx.seed | 0) ^ 0x5e1f), S), halo = world.halo;

    /* ── חיילים ── */
    var clips = {}; (MD['character-soldier'].userData.clips || []).forEach(function (cl) { clips[cl.name] = cl; });
    function sub(cl, re, name) { return new T.AnimationClip(name, cl.duration, cl.tracks.filter(function (t) { return re.test(t.name); })); }
    function mkSoldier(k) {
      var g = new T.Group(), model = A.skel.clone(MD['character-soldier']), u = g.userData;
      reskin(T, model, swatchTex(T, A.imgs.mini, COL[k], [[256, 256]]), 0.75);
      model.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
      model.scale.setScalar(SN_SC * (spec ? 1.55 : 1)); g.add(model); u.model = model;
      var rifle = sniperRifle(T, A, COL[k], '#ff9a6a');
      rifle.traverse(function (m) { if (m.isMesh) m.castShadow = true; });
      rifle.scale.setScalar(RSC); rifle.rotation.y = RYAW; rifle.position.set(RX, RY, RZ); model.add(rifle); u.rifle = rifle;      // הקנה פונה קדימה של הדמות
      u.flash = new T.Sprite(new T.SpriteMaterial({ map: halo, color: '#ffe9a8', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }));
      u.flash.scale.set(0.7 / RSC, 0.7 / RSC, 1); u.flash.position.set(0, 0.012, -0.8); u.flash.visible = false; rifle.add(u.flash);      // בקצה הקנה
      var mx = new T.AnimationMixer(model); u.mx = mx;
      u.idle = mx.clipAction(sub(clips.idle, /^(torso|head)\./, 'sn-idle')); u.walk = mx.clipAction(sub(clips.walk, /^(root|leg-left|leg-right|torso|head)\./, 'sn-walk'));
      u.hold = mx.clipAction(clips['holding-both']); u.shoot = mx.clipAction(clips['holding-both-shoot']); u.shoot.setLoop(T.LoopOnce, 1);
      u.die = mx.clipAction(clips.die); u.die.setLoop(T.LoopOnce, 1); u.die.clampWhenFinished = true;
      u.idle.play(); u.walk.play(); u.hold.play(); u.walk.setEffectiveWeight(0);
      u.w = 0; u.dead = false; u.x = 0; u.z = 0; u.a = 0; u.flashAt = -1e9; u.k = k;
      var ringM = new T.Mesh(new T.RingGeometry(0.34, 0.46, 28), new T.MeshBasicMaterial({ color: COL[k], transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false }));
      ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.03; ringM.visible = spec; g.add(ringM);
      g.visible = false; scene.add(g); return g;
    }
    function setDead(o, dead) {
      var u = o.userData; if (u.dead === dead) return; u.dead = dead;
      if (dead) { u.walk.setEffectiveWeight(0); u.idle.setEffectiveWeight(0); u.hold.setEffectiveWeight(0); u.die.reset().setEffectiveWeight(1).play(); u.deadAt = performance.now(); }
      else { u.die.stop(); u.idle.setEffectiveWeight(1); u.hold.setEffectiveWeight(1); u.rifle.position.set(RX, RY, RZ); u.rifle.rotation.set(0, RYAW, 0); }
    }
    function drawSoldier(o, dt, px, pz, pa, alive, py, pp) {
      var u = o.userData, pn = performance.now(), sp = Math.min(6, Math.hypot(px - u.x, pz - u.z) / Math.max(dt, 0.001));
      u.x = px; u.z = pz; u.a = pa; o.visible = true;
      o.position.set(px, py, pz); o.rotation.y = Math.PI / 2 - pa; if (alive) u.rifle.rotation.x = -clamp(pp || 0, -0.8, 0.8);
      setDead(o, !alive);
      if (alive) { u.w += ((sp > 0.5 ? 1 : 0) - u.w) * Math.min(1, dt * 10); u.walk.setEffectiveWeight(u.w); u.idle.setEffectiveWeight(1 - u.w); u.walk.timeScale = clamp(sp / 2.2, 0.6, 1.6); }
      else { var dk = clamp((pn - u.deadAt) / 350, 0, 1); u.rifle.position.y = RY - 0.27 * dk; u.rifle.rotation.z = dk * 1.5; u.rifle.position.x = RX - dk * 0.25; }
      u.flash.visible = pn - u.flashAt < 80; if (u.flash.visible) u.flash.material.rotation = pn;
      u.mx.update(dt);
    }
    var sold = {}; if (spec) { sold.h = mkSoldier('h'); sold.g = mkSoldier('g'); } else sold[opK] = mkSoldier(opK);
    // צופים: מה כל שחקן רואה (משולש שנעצר בקירות)
    var cones = {};
    if (spec) ['h', 'g'].forEach(function (k) {
      var g = new T.BufferGeometry(), n = 22, arr = new Float32Array((n + 2) * 3), ix = [];
      for (var i = 0; i < n; i++) ix.push(0, i + 2, i + 1);
      g.setAttribute('position', new T.BufferAttribute(arr, 3)); g.setIndex(ix);
      var m = new T.Mesh(g, new T.MeshBasicMaterial({ color: COL[k], transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
      cones[k] = { m: m, n: n };
    });
    function drawCone(k, px, pz, pa, alive, py) {
      var cn = cones[k], p = cn.m.geometry.attributes.position; cn.m.visible = !!alive; if (!alive) return;
      p.setXYZ(0, px, py + 0.1, pz);
      for (var i = 0; i <= cn.n; i++) { var an = pa - 0.55 + 1.1 * i / cn.n, d = Math.min(6.5, S.snTrace(M, px, pz, py + SN.EYE, an, 0, 6.5).d); p.setXYZ(i + 1, px + Math.cos(an) * d, py + 0.1, pz + Math.sin(an) * d); }
      p.needsUpdate = true;
    }

    /* ── אפקטים: קו הירי, ניצוצות, חורים בקיר ── */
    var fx = fxPool(T, scene, 60), tracers = [], holes = [], holeAt = 0, shotLight = new T.PointLight('#ffd9a0', 0, 9, 1.5); scene.add(shotLight);
    for (var t0 = 0; t0 < 6; t0++) { var tm = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff3b8', transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false })); tm.visible = false; tm.frustumCulled = false; scene.add(tm); tracers.push({ m: tm, t: 0, life: 1 }); }
    for (var h0 = 0; h0 < 10; h0++) { var hm2 = new T.Mesh(new T.CircleGeometry(0.07, 10), new T.MeshBasicMaterial({ color: '#0c0c10', transparent: true, opacity: 0.85, depthWrite: false })); hm2.visible = false; hm2.renderOrder = 1; scene.add(hm2); holes.push(hm2); }
    var tAt = 0, v3a = new T.Vector3(), v3b = new T.Vector3();
    function tracer(ax, ay, az, bx, by, bz, hit) {
      var tr = tracers[tAt]; tAt = (tAt + 1) % tracers.length;
      v3a.set(ax, ay, az); v3b.set(bx, by, bz); var len = v3a.distanceTo(v3b), wd = spec ? 0.09 : 0.035;
      tr.m.position.copy(v3a).lerp(v3b, 0.5); tr.m.lookAt(v3b); tr.m.scale.set(wd, wd, len); tr.m.material.color.set(hit ? '#ff8a8a' : '#fff3b8');
      tr.t = 0; tr.life = spec ? 0.7 : 0.22; tr.m.visible = true;
    }
    function shotFx(q, mine) {
      var dx = Math.cos(q.a), dz = Math.sin(q.a), tp = Math.tan(q.p), ex = q.x + dx * q.l, ez = q.y + dz * q.l, ey = q.z + tp * q.l, i, n0 = Math.min(1.05, q.l);
      if (mine && !spec) tracer(cam.position.x + dx * 0.9 - dz * 0.13, cam.position.y - 0.1 + tp * 0.9, cam.position.z + dz * 0.9 + dx * 0.13, ex, ey, ez, q.h);
      else tracer(q.x + dx * n0, q.z - 0.06 + tp * n0, q.y + dz * n0, ex, ey, ez, q.h);
      shotLight.position.set(q.x + dx * 0.6, q.z + 0.15, q.y + dz * 0.6); shotLight.intensity = 14;
      var sk = q.w === 0 ? 'h' : 'g'; if (sold[sk]) { var u = sold[sk].userData; u.flashAt = performance.now(); u.shoot.reset().setEffectiveWeight(8).play(); }
      if (q.h) {
        var vc = COL[q.w === 0 ? 'g' : 'h'];
        for (i = 0; i < 20; i++) fx.puff(ex, ey, ez, i % 3 ? vc : '#ffffff', 0.16, 0.05, 0.6 + Math.random() * 0.4, (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 4, 1, 9, false);
        fx.puff(ex, ey, ez, '#ffffff', 0.4, 2.2, 0.28, 0, 0, 0, 0.9, 0, true);
      } else if (q.s >= 0) {
        var nx = q.s === 0 ? (dx < 0 ? 1 : -1) : 0, nz = q.s === 1 ? (dz < 0 ? 1 : -1) : 0, ny = q.s === 2 ? 1 : 0;
        for (i = 0; i < 8; i++) fx.puff(ex + nx * 0.05, ey + ny * 0.05, ez + nz * 0.05, i % 2 ? '#ffd27a' : '#fff6d8', 0.09, 0.02, 0.25 + Math.random() * 0.25, nx * 2 + (Math.random() - 0.5) * 2.4, ny * 1.5 + Math.random() * 2.4, nz * 2 + (Math.random() - 0.5) * 2.4, 1, 7, true);
        fx.puff(ex + nx * 0.1, ey + ny * 0.1, ez + nz * 0.1, { sun: '#e8d5a8', sky: '#ffffff', lava: '#8a7278', maze: '#9aa0b0' }[M.key], 0.12, 0.7, 0.7, nx * 0.5, 0.35, nz * 0.5, 0.5, 0, false);
        var ho = holes[holeAt]; holeAt = (holeAt + 1) % holes.length;
        ho.position.set(ex + nx * 0.012, ey + ny * 0.012, ez + nz * 0.012); ho.lookAt(ex + nx, ey + ny, ez + nz); ho.visible = true;
      }
    }

    var aimK = 0, deadK = 0, swayX = 0, swayY = 0, lastA = 0, lastP = 0, eyeZ = 0;
    /* ── המצלמה והרובה שביד ── */
    var FOV = 60, ZFOV = 13, cam = new T.PerspectiveCamera(FOV, 1.6, 0.04, 2400); cam.rotation.order = 'YXZ';
    var vmScene = new T.Scene(), vmCam = new T.PerspectiveCamera(50, 1.6, 0.01, 10), gun = new T.Group(), vmFlash = null;
    if (!spec) {
      vmScene.add(new T.HemisphereLight('#ffffff', '#55586a', th.vm)); var vl = new T.DirectionalLight(th.sun[0], th.vm * 0.8); vl.position.set(-1, 2, 1.5); vmScene.add(vl);
      var myCol = COL[myK], vr = sniperRifle(T, A, myCol);
      vr.scale.setScalar(1.05); vr.position.set(0.12, -0.08, -0.38); vr.rotation.set(0.03, 0.26, -0.05); gun.add(vr);      // קצת באלכסון, כדי שרואים את הקנה והכוונת
                              // מרכז הקבוצה = הידית. הקנה קדימה (z שלילי)
      holdArms(T, vr, myCol);
      vmFlash = new T.Sprite(new T.SpriteMaterial({ map: halo, color: '#ffe2a0', transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false }));
      vmFlash.scale.set(0.3, 0.3, 1); vmFlash.position.set(-0.08, -0.04, -1.14); vmFlash.visible = false; gun.add(vmFlash);
      vmScene.add(gun);
    }
    var topCam = new T.PerspectiveCamera(34, 1, 1, 2400), tags = [], povDead = 0, povBox = null;
    function tag(k, px, py, pz, w, h) { v3a.set(px, py, pz).project(topCam); if (v3a.z < 1) tags.push([k, (v3a.x * 0.5 + 0.5) * w, (0.5 - v3a.y * 0.5) * h]); }
    function render(dt) {
      var w = L.w(), h = L.h(), pn = performance.now(), t = ctx.now(), asp = w / h;
      R.setScissorTest(false); R.setViewport(0, 0, w, h);
      world.tick(dt);
      shotLight.intensity = Math.max(0, shotLight.intensity - dt * 160);
      tracers.forEach(function (tr) { if (!tr.m.visible) return; tr.t += dt; if (tr.t >= tr.life) { tr.m.visible = false; return; } tr.m.material.opacity = 1 - tr.t / tr.life; });
      fx.step(dt);
      if (spec && ctx.pov && C.st) {          // שידור (OBS): רואים רק את מה ש-GalGM רואה, מהעיניים שלו
        st = C.st; tags = [];
        var pk = ctx.pov === 'guest' ? 'g' : 'h', ok = pk === 'h' ? 'g' : 'h', pp = C.posAt(pk, pn), oo = C.posAt(ok, pn);
        sold[pk].visible = false; cones.h.m.visible = cones.g.m.visible = false;
        if (oo && C.alive(ok)) drawSoldier(sold[ok], dt, oo.x, oo.y, oo.a, st[ok][3], oo.z, oo.p); else sold[ok].visible = false;
        if (pp) {
          var pd = !C.alive(pk); povDead += ((pd ? 1 : 0) - povDead) * Math.min(1, dt * 5);
          cam.fov += (FOV - cam.fov) * Math.min(1, dt * 10); cam.aspect = asp; cam.updateProjectionMatrix();
          cam.position.set(pp.x, pp.z + SN.EYE - povDead * 0.55, pp.y);
          cam.rotation.set(pp.p, -pp.a - Math.PI / 2, povDead * 0.5);
        }
        R.render(scene, cam);
        // למטה: חלון קטן עם המבט מלמעלה על שניכם
        var iw = Math.round(Math.min(w * 0.3, h * 0.42)), ih = iw, ix = w - iw - 18, iy = 18;
        if (pp) drawSoldier(sold[pk], dt, pp.x, pp.y, pp.a, st[pk][3], pp.z, pp.p);
        ['h', 'g'].forEach(function (k) { var q = k === pk ? pp : oo; if (q) drawCone(k, q.x, q.y, q.a, st[k][3], Math.max(-1, q.z)); });
        topCam.aspect = 1; topCam.updateProjectionMatrix(); fitTop(T, topCam, N / 2, N / 2, N / 2 + 0.2, N / 2 + 0.2, M.wallH, 1.05, 0, 0.95);
        tags.length = 0; ['h', 'g'].forEach(function (k) { var q = k === pk ? pp : oo; if (q) tag(k, q.x, 2.7 + q.z, q.y, iw, ih); });
        tags = tags.map(function (q) { return [q[0], q[1] + ix, q[2] + (h - iy - ih)]; });
        R.setScissorTest(true); R.setViewport(ix, iy, iw, ih); R.setScissor(ix, iy, iw, ih); R.render(scene, topCam); R.setScissorTest(false); R.setViewport(0, 0, w, h);
        povBox = [ix, h - iy - ih, iw, ih];
        sold[pk].visible = false; cones.h.m.visible = cones.g.m.visible = false;
        return;
      }
      if (spec) {
        tags = [];
        st = C.st; topCam.aspect = asp; topCam.updateProjectionMatrix();
        fitTop(T, topCam, N / 2, N / 2, N / 2 + 0.2, N / 2 + 0.2, M.wallH, asp < 1.1 ? 1.16 : 0.98, Math.sin(pn / 9000) * 0.08, 0.95);
        ['h', 'g'].forEach(function (k) {
          var p = C.posAt(k, pn); if (!p || !st) { sold[k].visible = false; cones[k].m.visible = false; return; }
          drawSoldier(sold[k], dt, p.x, p.y, p.a, st[k][3], p.z, p.p); drawCone(k, p.x, p.y, p.a, st[k][3], Math.max(-1, p.z));
          tag(k, p.x, 2.7 + p.z, p.y, w, h);
        });
        R.render(scene, topCam); return;
      }
      var o = C.posAt(opK, pn);
      if (o && st) drawSoldier(sold[opK], dt, o.x, o.y, o.a, st[opK][3], o.z, o.p); else sold[opK].visible = false;
      var dead = st && !C.alive(myK), zoom = C.zoomed(), kick = C.kick, moving = C.moving, turn = angd(me.a, lastA) / Math.max(dt, 0.001), tp = (me.p - lastP) / Math.max(dt, 0.001); lastA = me.a; lastP = me.p;
      aimK += ((C.scoped ? 1 : 0) - aimK) * Math.min(1, dt * 16); deadK += ((dead ? 1 : 0) - deadK) * Math.min(1, dt * 5);
      swayX += (clamp(turn * 0.012, -0.05, 0.05) - swayX) * Math.min(1, dt * 8); swayY += (clamp(tp * 0.01 - me.vz * 0.012, -0.05, 0.05) - swayY) * Math.min(1, dt * 8);
      eyeZ = Math.abs(me.z - eyeZ) > 0.6 || !me.g ? me.z : eyeZ + (me.z - eyeZ) * Math.min(1, dt * 22);
      var by = Math.abs(Math.sin(C.bob)) * 0.028 * moving, bx = Math.cos(C.bob) * 0.012 * moving;
      cam.fov += ((zoom ? ZFOV : FOV) - cam.fov) * Math.min(1, dt * 22); cam.aspect = asp; cam.updateProjectionMatrix();
      cam.position.set(me.x - Math.sin(me.a) * bx, eyeZ + SN.EYE + by - deadK * 0.55 - Math.sin(C.landK * Math.PI) * 0.07, me.y + Math.cos(me.a) * bx);
      cam.rotation.set(me.p + kick * 0.035 * (zoom ? 0.35 : 1), -me.a - Math.PI / 2, deadK * 0.5 + bx * 0.6);
      R.render(scene, cam);
      if (zoom || !st) return;
      var t2 = C.landK;
      // הרובה: מתנדנד בהליכה, קופץ בירי, ומסתובב כשטוענים
      var rel = st && t < st[myK][5] ? clamp(1 - (st[myK][5] - t) / 1300, 0, 1) : 1, bolt = rel > 0.16 && rel < 0.84 ? Math.sin((rel - 0.16) / 0.68 * Math.PI) : 0;
      gun.position.set(0.2 * (1 - aimK) + bx * 1.6 - swayX, -0.2 + 0.14 * aimK - by * 0.9 + swayY - Math.sin(t2 * Math.PI) * 0.03 - bolt * 0.03 - deadK * 0.5, -0.56 + 0.12 * aimK + kick * 0.07 + bolt * 0.03);
      gun.rotation.set(kick * 0.13 + bolt * 0.1 - deadK * 0.9, swayX * 1.4 + bolt * 0.16, bolt * 0.42 + swayX * 0.8);
      vmFlash.visible = pn - C.flashAt < 65; if (vmFlash.visible) { vmFlash.material.rotation = pn; var fs = 0.24 + Math.random() * 0.16; vmFlash.scale.set(fs, fs, 1); }
      vmCam.aspect = asp; vmCam.updateProjectionMatrix();
      R.autoClear = false; R.clearDepth(); R.render(vmScene, vmCam); R.autoClear = true;
    }

    /* ── מה שמצויר מעל: כוונת, טעינה, מפה קטנה, הודעות ── */
    function hud(g, W, Hh, dpr) {
      var mid = [W / 2, Hh / 2], pn = performance.now(), zoom = C.zoomed(), t = ctx.now(), x, kick = C.kick;
      if (zoom) {
        var Rr = Math.min(W, Hh) * 0.46;
        g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, W, Hh); g.arc(mid[0], mid[1], Rr, 0, TAU, true); g.fill('evenodd');
        var vg = g.createRadialGradient(mid[0], mid[1], Rr * 0.7, mid[0], mid[1], Rr); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = vg; g.beginPath(); g.arc(mid[0], mid[1], Rr, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 2 * dpr;
        g.beginPath(); g.moveTo(mid[0] - Rr, mid[1]); g.lineTo(mid[0] - 14 * dpr, mid[1]); g.moveTo(mid[0] + 14 * dpr, mid[1]); g.lineTo(mid[0] + Rr, mid[1]);
        g.moveTo(mid[0], mid[1] - Rr); g.lineTo(mid[0], mid[1] - 14 * dpr); g.moveTo(mid[0], mid[1] + 14 * dpr); g.lineTo(mid[0], mid[1] + Rr); g.stroke();
        g.lineWidth = 1 * dpr; g.beginPath(); for (x = -3; x <= 3; x++) if (x) { g.moveTo(mid[0] + x * Rr * 0.12, mid[1] - 5 * dpr); g.lineTo(mid[0] + x * Rr * 0.12, mid[1] + 5 * dpr); } g.stroke();
        g.strokeStyle = 'rgba(20,20,26,0.95)'; g.lineWidth = 6 * dpr; g.beginPath(); g.arc(mid[0], mid[1], Rr, 0, TAU); g.stroke();
        g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(mid[0], mid[1], 2.5 * dpr, 0, TAU); g.fill();
      } else if (st && C.alive(myK)) {
        var gap = Math.max(5 * dpr, Math.tan(C.bloom) * Hh / 2 / Math.tan(cam.fov * Math.PI / 360)) + kick * 12 * dpr, ln = 16 * dpr;        // הרווח = בדיוק לאן הכדור יכול לעוף
        g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 5 * dpr; cross(); g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; cross();
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(mid[0], mid[1], 2.2 * dpr, 0, TAU); g.fill();
      }
      function cross() { g.beginPath(); g.moveTo(mid[0] - gap - ln, mid[1]); g.lineTo(mid[0] - gap, mid[1]); g.moveTo(mid[0] + gap, mid[1]); g.lineTo(mid[0] + gap + ln, mid[1]); g.moveTo(mid[0], mid[1] - gap - ln); g.lineTo(mid[0], mid[1] - gap); g.moveTo(mid[0], mid[1] + gap); g.lineTo(mid[0], mid[1] + gap + ln); g.stroke(); }
      if (pn - C.hitAt < 400) {
        g.strokeStyle = '#ff3b3b'; g.lineWidth = 3 * dpr; var q = 14 * dpr; g.beginPath();
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { g.moveTo(mid[0] + s[0] * q, mid[1] + s[1] * q); g.lineTo(mid[0] + s[0] * q / 2, mid[1] + s[1] * q / 2); });
        g.stroke();
      }
      if (st && t < st[myK][5] && C.alive(myK)) {                // טעינה
        var k = clamp(1 - (st[myK][5] - t) / 1300, 0, 1), bw = 84 * dpr;
        g.fillStyle = 'rgba(0,0,0,0.45)'; rrect(g, mid[0] - bw / 2 - 2 * dpr, mid[1] + 38 * dpr, bw + 4 * dpr, 9 * dpr, 4.5 * dpr); g.fill();
        g.fillStyle = '#fff'; rrect(g, mid[0] - bw / 2, mid[1] + 40 * dpr, Math.max(5 * dpr, bw * k), 5 * dpr, 2.5 * dpr); g.fill();
      }
      C.minimap(g, dpr, COL[myK]); C.messages(g, W, Hh, dpr); C.hint(g, W, Hh, dpr);
    }
    function povHud(g, W, Hh, dpr) {          // שידור מהעיניים של GalGM: כוונת קטנה ושם
      var mid = [W / 2, Hh / 2], pk = ctx.pov === 'guest' ? 'g' : 'h';
      if (st && C.alive(pk)) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(mid[0], mid[1], 3 * dpr, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.5 * dpr; g.stroke(); }
      if (st && ctx.now() < st.w && ctx.phase() === 'play') outlined(g, 'מוכנים…', W / 2, Hh * 0.12, 26 * dpr, '#fff');
      if (povBox) {                              // מסגרת לחלון הקטן, ושמות
        rrect(g, povBox[0] * dpr, povBox[1] * dpr, povBox[2] * dpr, povBox[3] * dpr, 10 * dpr); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3 * dpr; g.stroke();
        tags.forEach(function (q) { outlined(g, ctx.names[q[0] === 'h' ? 'host' : 'guest'], q[1] * dpr, q[2] * dpr, 13 * dpr, COL[q[0]]); });
      }
    }
    function specHud(g, W, Hh, dpr) {
      tags.forEach(function (q) { outlined(g, ctx.names[q[0] === 'h' ? 'host' : 'guest'], q[1] * dpr, q[2] * dpr, 15 * dpr, COL[q[0]]); });
      if (st && ctx.now() < st.w && ctx.phase() === 'play') outlined(g, 'מוכנים…', W / 2, Hh * 0.12, 26 * dpr, '#fff');
    }
    if (localStorage.getItem('dbg3d')) window.__dbg3d = { T: T, scene: scene, cam: cam, R: R, sold: sold, me: me, M: M, gun: gun, vmScene: vmScene, C: C }; /*DBG*/
    return {
      state: function (s) { C.onState(s); st = s; },
      status: C.status,
      frame: function (dt) {
        var f = fitCanvas(cv), g = cv.getContext('2d');
        C.frame(Math.min(0.1, dt || 0.016)); L.size(); render(dt);
        g.clearRect(0, 0, f.w, f.h);
        if (spec && ctx.pov) povHud(g, f.w, f.h, f.dpr); else if (spec) specHud(g, f.w, f.h, f.dpr); else if (st) hud(g, f.w, f.h, f.dpr);
      },
      destroy: function () {
        C.destroy();
        vmScene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
        L.destroy(scene);
      },
    };
  }
  with3D('sniper', {
    models: ['mini/character-soldier', 'arena/tree', 'arena/column'],
    imgs: { mini: 'models/mini/Textures/colormap.png' }, skel: true,
  }, Sniper3D);

  /* ═════════════ בלוקים נופלים (טלפון ומחשב) ═════════════
     אותם חוקים ואותם מקשים כמו במשחק השטוח: מחזיקים אצבע איפה שרוצים ללכת (או חצים / WASD), וכפתור דחיפה (E, או רווח).
     כאן: לוח אריחים שמרחף מעל העננים, מבט מלמעלה בזווית. אריח רועד לפני שהוא נופל, ואז באמת נופל. השחקנים רובוטים קטנים. */
  var BK3 = { W: 7, H: 9, PR: 0.28, REACH: 1.05 };
  function isTouch() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches; }
  function Blocks3D(ctx, T, A, L, scene) {
    var cv = ctx.canvas, role = ctx.role, spec = role === 'spec', flip = role === 'guest', R = L.R, MD = A.M, c = colors();
    var myK = flip ? 'g' : 'h', COL = { h: c.host, g: c.guest }, W = BK3.W, HB = BK3.H, NT = W * HB, sg = flip ? -1 : 1;
    R.toneMapping = T.NoToneMapping; cv.style.touchAction = 'none';

    /* ── העולם: שמיים, עננים, אור ── */
    scene.background = new T.Color('#4a97ee'); scene.fog = new T.Fog('#8cc8ff', 34, 120);
    var deep = new T.Mesh(new T.PlaneGeometry(700, 700), new T.MeshBasicMaterial({ fog: false, toneMapped: false, map: canvasTex(T, 256, 256, function (g) {
      var gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#a5dcff'); gr.addColorStop(0.45, '#6db6fb'); gr.addColorStop(1, '#3f86e4'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }) }));
    deep.rotation.x = -Math.PI / 2; deep.position.set(W / 2, -80, HB / 2); scene.add(deep);
    scene.add(new T.HemisphereLight('#ffffff', '#9cc4f0', 1.55));
    var sun = new T.DirectionalLight('#fff2d4', 2.1); sun.position.set(W / 2 - 5 * sg, 14, HB / 2 + 5 * sg); sun.target.position.set(W / 2, 0, HB / 2);
    sun.castShadow = true; sun.shadow.mapSize.set(isTouch() ? 1024 : 2048, isTouch() ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    var sc0 = sun.shadow.camera; sc0.left = -8; sc0.right = 8; sc0.top = 8; sc0.bottom = -8; sc0.near = 1; sc0.far = 40; sc0.updateProjectionMatrix();
    scene.add(sun); scene.add(sun.target);
    var rnd = window.DuelShared.rng((ctx.seed | 0) ^ 0xb10c), cg = [];
    for (var ci = 0; ci < 46; ci++) {
      var ca = rnd() * TAU, cr = 4 + rnd() * 46, cx = W / 2 + Math.cos(ca) * cr, cz = HB / 2 + Math.sin(ca) * cr * 1.25, cy = -9 - rnd() * 16, cs = 1.6 + rnd() * 2.6;
      for (var cj = 0; cj < 4; cj++) cg.push(new T.SphereGeometry(cs * (0.7 + rnd() * 0.5), 9, 7).scale(1.35, 0.6, 1).translate(cx + (cj - 1.5) * cs * 0.95, cy + rnd() * 0.6, cz + (rnd() - 0.5) * cs));
    }
    var clouds = new T.Mesh(A.bgu.mergeGeometries(cg), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#bcd8f5', emissiveIntensity: 0.55 })); scene.add(clouds);

    /* ── כדורים פורחים ברקע ── */
    function colGeo(geo, col) { var cc = new T.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo; }
    var balMat = new T.MeshLambertMaterial({ vertexColors: true }), balloons = [];
    [[-5.6, -1.6, 2.2, '#ff6b5e', 1.1], [W + 5.2, -2.6, 5.4, '#ffd23f', 1.25], [-7.4, -4.2, 8.2, '#3ddc97', 1.4], [W + 7.6, -1.2, -1.6, '#ff9f43', 1.2], [W / 2 - 1.5, -5.5, -7.5, '#5ad1ff', 1.5]].forEach(function (q, i) {
      var r = q[4], m = new T.Mesh(A.bgu.mergeGeometries([
        colGeo(new T.SphereGeometry(r, 18, 14).scale(1, 1.12, 1), q[3]),
        colGeo(new T.TorusGeometry(r * 0.985, r * 0.07, 6, 24).rotateX(Math.PI / 2), '#ffffff'),
        colGeo(new T.TorusGeometry(r * 0.84, r * 0.06, 6, 24).rotateX(Math.PI / 2).translate(0, r * 0.62, 0), '#ffffff'),
        colGeo(new T.CylinderGeometry(r * 0.3, r * 0.2, r * 0.35, 10).translate(0, -r * 1.2, 0), q[3]),
        colGeo(new T.BoxGeometry(r * 0.42, r * 0.34, r * 0.42).translate(0, -r * 1.85, 0), '#a06a3c'),
        colGeo(new T.CylinderGeometry(r * 0.012, r * 0.012, r * 0.5, 4).translate(r * 0.17, -r * 1.55, r * 0.17), '#5b3c22'),
        colGeo(new T.CylinderGeometry(r * 0.012, r * 0.012, r * 0.5, 4).translate(-r * 0.17, -r * 1.55, -r * 0.17), '#5b3c22'),
      ]), balMat);
      m.position.set(flip ? W - q[0] : q[0], q[1], flip ? HB - q[2] : q[2]); m.userData = { y: q[1], x: m.position.x, ph: i * 1.7 }; scene.add(m); balloons.push(m);
    });

    /* ── האריחים ── */
    var shp = new T.Shape(), hw = 0.435, rr = 0.11;
    shp.moveTo(-hw + rr, -hw); shp.lineTo(hw - rr, -hw); shp.quadraticCurveTo(hw, -hw, hw, -hw + rr); shp.lineTo(hw, hw - rr); shp.quadraticCurveTo(hw, hw, hw - rr, hw);
    shp.lineTo(-hw + rr, hw); shp.quadraticCurveTo(-hw, hw, -hw, hw - rr); shp.lineTo(-hw, -hw + rr); shp.quadraticCurveTo(-hw, -hw, -hw + rr, -hw);
    var tg = new T.ExtrudeGeometry(shp, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 5 });
    tg.rotateX(-Math.PI / 2); tg.translate(0, -0.38, 0); tg.computeVertexNormals();
    (function () {                                             // למעלה בהיר, בצדדים כהה יותר (כמו עוגה)
      var n = tg.attributes.normal, p = tg.attributes.position, a = new Float32Array(p.count * 3);
      for (var i = 0; i < p.count; i++) { var v = n.getY(i) > 0.5 ? 1 : p.getY(i) > -0.1 ? 0.86 : 0.62; a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = v; }
      tg.setAttribute('color', new T.BufferAttribute(a, 3));
      var uv = tg.attributes.uv;                               // הציור רק על הצד העליון; הצדדים לוקחים פיקסל לבן מהפינה
      for (i = 0; i < p.count; i++) { if (n.getY(i) > 0.5) uv.setXY(i, 0.5 + p.getX(i) / 0.96, 0.5 + p.getZ(i) / 0.96); else uv.setXY(i, 0.004, 0.004); }
    })();
    var topTex = canvasTex(T, 128, 128, function (g) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#e4e4e4'; rrect(g, 5, 5, 118, 118, 18); g.fill();
      g.fillStyle = '#ffffff'; rrect(g, 13, 13, 102, 102, 13); g.fill();
      var gr = g.createLinearGradient(0, 13, 0, 115); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.07)'); g.fillStyle = gr; rrect(g, 13, 13, 102, 102, 13); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 3, 3);
    });
    var tiles = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ vertexColors: true, map: topTex, roughness: 0.62, metalness: 0 }), NT);
    tiles.instanceMatrix.setUsage(T.DynamicDrawUsage); tiles.castShadow = tiles.receiveShadow = true; tiles.frustumCulled = false; scene.add(tiles);
    var CA = new T.Color('#ffe9bf'), CB = new T.Color('#bfe2ff'), CW1 = new T.Color('#ffb03d'), CW2 = new T.Color('#ff5a36'), tmpC = new T.Color(), dm = new T.Object3D();
    var goneAt = new Float64Array(NT), riseAt = new Float64Array(NT), fx = fxPool(T, scene, 48);
    function back(t) { var s = 1.70158; t -= 1; return t * t * ((s + 1) * t + s) + 1; }
    function drawTiles(pn) {
      for (var i = 0; i < NT; i++) {
        var ch = st.t.charAt(i), tx = i % W, ty = (i / W) | 0, px = tx + 0.5, pz = ty + 0.5, py = 0, rx = 0, rz = 0, s = 1, col = (tx + ty) % 2 ? CA : CB;
        if (ch === '#') {
          var t = goneAt[i] ? (pn - goneAt[i]) / 1000 : 9;
          if (t > 1.4) s = 0; else { py = -11 * t * t; rx = t * 2.6 * (i % 2 ? 1 : -1); rz = t * 1.9 * (i % 3 ? 1 : -1); s = t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.5) : 1; col = CW2; }
        } else if (ch !== '0') {                                // אזהרה: מהבהב ורועד יותר ויותר עד שנופל
          var n = +ch, k = 1 - (n - 1) / 8, amp = 0.012 + k * 0.04;
          px += Math.sin(pn * 0.05 + i * 1.7) * amp; pz += Math.cos(pn * 0.043 + i * 2.3) * amp; py = -0.05 * k + Math.sin(pn * 0.06 + i) * amp * 0.5;
          rz = Math.sin(pn * 0.045 + i) * amp * 1.3; rx = Math.cos(pn * 0.052 + i) * amp * 1.3;
          col = Math.sin(pn / (40 + n * 18)) > 0 ? CW2 : CW1;
        }
        if (riseAt[i] && ch !== '#') {                          // סיבוב חדש: האריחים עולים מלמטה
          var rt = (pn - riseAt[i]) / 480;
          if (rt < 0) s = 0; else if (rt < 1) { py -= (1 - back(rt)) * 2.6; s *= 0.55 + 0.45 * rt; } else riseAt[i] = 0;
        }
        dm.position.set(px, py, pz); dm.rotation.set(rx, 0, rz); dm.scale.setScalar(s || 0.0001); dm.updateMatrix();
        tiles.setMatrixAt(i, dm.matrix); tiles.setColorAt(i, col);
      }
      tiles.instanceMatrix.needsUpdate = true; if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
    }

    /* ── השחקנים: רובוטים בצבע של כל אחד ── */
    var clips = {}; (MD['character-robot'].userData.clips || []).forEach(function (cl) { clips[cl.name] = cl; });
    var halo = X3.radTex(T), starTex = canvasTex(T, 64, 64, function (g) {
      g.translate(32, 32); g.fillStyle = '#ffd23f'; g.strokeStyle = '#a86a00'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
      for (var i = 0; i < 10; i++) { var r = i % 2 ? 11 : 26, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.stroke(); g.fill();
    });
    var BOT_SC = 1.32;
    function mkBot(k) {
      var g = new T.Group(), model = A.skel.clone(MD['character-robot']), u = g.userData;
      reskin(T, model, swatchTex(T, A.imgs.mini, COL[k], [[128, 384]]), 0.55);
      model.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
      model.scale.setScalar(BOT_SC); g.add(model); u.model = model;
      var mx = new T.AnimationMixer(model); u.mx = mx; u.acts = {}; u.cur = '';
      [['idle', 'idle'], ['walk', 'sprint'], ['down', 'die'], ['fall', 'fall'], ['yes', 'emote-yes']].forEach(function (q) { if (clips[q[1]]) u.acts[q[0]] = mx.clipAction(clips[q[1]]); });
      if (u.acts.down) { u.acts.down.setLoop(T.LoopOnce, 1); u.acts.down.clampWhenFinished = true; }
      u.push = clips['attack-melee-right'] ? mx.clipAction(clips['attack-melee-right']) : null; if (u.push) u.push.setLoop(T.LoopOnce, 1);
      var ring = new T.Mesh(new T.RingGeometry(0.27, 0.36, 28), new T.MeshBasicMaterial({ color: COL[k], transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; g.add(ring); u.ring = ring;
      u.wave = new T.Mesh(new T.RingGeometry(0.86, 1, 40), new T.MeshBasicMaterial({ color: COL[k], transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
      u.wave.rotation.x = -Math.PI / 2; u.wave.position.y = 0.03; u.wave.visible = false; g.add(u.wave);
      u.stars = [];
      for (var i = 0; i < 3; i++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false, toneMapped: false, fog: false })); sp.scale.set(0.3, 0.3, 1); sp.visible = false; g.add(sp); u.stars.push(sp); }
      u.x = k === 'h' ? 3.5 : 3.5; u.z = k === 'h' ? 7.5 : 1.5; u.face = k === 'h' ? Math.PI : 0; u.pushAt = -1e9; u.k = k;
      scene.add(g); return g;
    }
    function act(u, name, fade) {
      if (u.cur === name || !u.acts[name]) return;
      var a = u.acts[name], p = u.acts[u.cur]; a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (p) p.fadeOut(fade); u.cur = name;
    }
    var bots = { h: mkBot('h'), g: mkBot('g') };
    function drawBot(k, dt, now, pn) {
      var o = bots[k], u = o.userData, P = st[k], Q = st[k === 'h' ? 'g' : 'h'], fell = P[4], down = P[2] > now, a = Math.min(1, dt * 16);
      var nx = u.x + (P[0] - u.x) * a, nz = u.z + (P[1] - u.z) * a, sp = Math.hypot(nx - u.x, nz - u.z) / Math.max(dt, 0.001), y = 0, sc = 1, tilt = 0;
      if (sp > 0.5 && !down && !fell) u.want = Math.atan2(nx - u.x, nz - u.z);
      if (pn - u.pushAt < 300) u.want = Math.atan2(Q[0] - nx, Q[1] - nz);
      if (u.want != null) u.face += angd(u.want, u.face) * Math.min(1, dt * 14);
      u.x = nx; u.z = nz;
      if (fell) {
        var t = Math.max(0, (now - fell) / 1000); y = -9 * t * t; tilt = t * 5; sc = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.5) : 1; act(u, 'fall', 0.08);
      } else if (down) act(u, 'down', 0.06);
      else if (st.n && Q[4]) act(u, 'yes', 0.15);
      else act(u, sp > 0.5 ? 'walk' : 'idle', 0.12);
      if (u.acts.walk) u.acts.walk.timeScale = clamp(sp / 2.7, 0.5, 1.3);
      o.visible = sc > 0; o.position.set(nx, y, nz); u.model.rotation.set(tilt, u.face, tilt * 0.6); u.model.scale.setScalar(BOT_SC * sc);
      u.ring.visible = !fell;
      var wk = (pn - u.pushAt) / 350; u.wave.visible = wk < 1;
      if (wk < 1) { var ws = BK3.PR + wk * (BK3.REACH - BK3.PR); u.wave.scale.set(ws, ws, 1); u.wave.material.opacity = 0.85 * (1 - wk); }
      u.stars.forEach(function (s, j) { s.visible = down && !fell; if (s.visible) { var an = pn / 220 + j * TAU / 3; s.position.set(Math.cos(an) * 0.4, 1.2 + Math.sin(pn / 170 + j) * 0.04, Math.sin(an) * 0.4); s.material.rotation = pn / 300; } });
      u.mx.update(dt);
    }

    /* ── המצלמה: מלמעלה בזווית, כל הלוח בפנים. האורח רואה את עצמו למטה ── */
    var cam = new T.PerspectiveCamera(32, 1, 0.5, 900), v3 = new T.Vector3(), fitKey = '', unit = 40, resPx = 0, shake = 0;
    function btnR(dpr) { return isTouch() ? clamp(unit * 0.95, 46 * dpr, 70 * dpr) : clamp(unit * 0.62, 28 * dpr, 46 * dpr); }   // בטלפון: כפתור דחיפה גדול
    function place(w, h, pn) {
      var yaw = (flip ? Math.PI : 0) + (spec ? Math.sin(pn / 7000) * 0.07 : 0), key = w + 'x' + h;
      if (key === fitKey && !spec) return;
      fitKey = key;
      var res = !spec && w < h * 0.95 ? (isTouch() ? Math.min(h * 0.27, 190) : Math.min(h * 0.16, 96)) : 0, padY = 0.94 * (h - res) / h, tilt = 1.04;
      cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
      var dir = new T.Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)), tg2 = new T.Vector3(W / 2, 0, HB / 2), lo = 4, hi = 200;
      for (var it = 0; it < 26; it++) {
        var d = (lo + hi) / 2, ok = true; cam.position.copy(tg2).addScaledVector(dir, d); cam.lookAt(tg2); cam.updateMatrixWorld();
        for (var i = 0; i < 8; i++) { v3.set(i & 1 ? W + 0.25 : -0.25, i & 4 ? 1.05 : -0.2, i & 2 ? HB + 0.25 : -0.25).project(cam); if (Math.abs(v3.x) > 0.96 || Math.abs(v3.y) > padY) ok = false; }
        if (ok) hi = d; else lo = d;
      }
      cam.position.copy(tg2).addScaledVector(dir, hi); cam.lookAt(tg2); cam.updateMatrixWorld();
      if (res) cam.setViewOffset(w, h, 0, res / 2, w, h);
      resPx = res;
    }
    function toPx(x, y, z, f) { v3.set(x, y, z).project(cam); return [(v3.x * 0.5 + 0.5) * f.w, (0.5 - v3.y * 0.5) * f.h]; }

    /* ── מקשים ומגע: כמו במשחק השטוח ── */
    var live = false, keys = {}, hold = null, joy = null, sent = '', sentAt = 0, prevT = '', lastF = null;
    var st = { t: new Array(NT + 1).join('0'), h: [3.5, 7.5, 0, 0, 0, 0], g: [3.5, 1.5, 0, 0, 0, 0], sc: [0, 0], r: 1, w: Infinity, n: 0 };   // עד שמגיע מצב מהשרת: לוח מלא ושני השחקנים במקום
    function push() { if (!spec && ctx.phase() === 'play') ctx.send({ t: 'push' }); }
    function kd(e) {
      var k = H.key(e);
      if (k === 'e' || k === 'space' || k === 'enter') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) push(); return; }
      if (/^(arrowup|arrowdown|arrowleft|arrowright|w|a|s|d)$/.test(k)) { keys[k] = e.type === 'keydown'; e.preventDefault(); }
    }
    function blurKeys() { keys = {}; hold = null; joy = null; }
    function btn(f) { var r = btnR(f.dpr); return { x: f.w - r - 16 * f.dpr, y: resPx && isTouch() ? f.h - resPx * f.dpr / 2 : f.h - r - 14 * f.dpr, r: r }; }
    // ג'ויסטיק בטלפון: בפס הריק שמתחת ללוח, משמאל. הדחיפה מימין
    function joyPos(f) {
      var d = f.dpr, sh = resPx * d, r = clamp((sh || f.h * 0.22) * 0.36, 40 * d, 68 * d);
      return { x: 18 * d + r, y: sh ? f.h - sh / 2 : f.h - r - 18 * d, r: r };
    }
    function local(e) { var r = cv.getBoundingClientRect(), f = lastF || fitCanvas(cv); return { f: f, x: (e.clientX - r.left) * f.dpr, y: (e.clientY - r.top) * f.dpr }; }
    function pd(e) {
      var p = local(e), b = btn(p.f); e.preventDefault();
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.25) { push(); return; }
      if (e.button === 2) { push(); return; }
      if (isTouch()) { var j = joyPos(p.f); if (Math.hypot(p.x - j.x, p.y - j.y) < j.r * 1.7 || (resPx && p.y > p.f.h - resPx * p.f.dpr && p.x < b.x - b.r * 1.3)) { joy = { id: e.pointerId, x: p.x, y: p.y }; return; } }
      hold = { id: e.pointerId, x: p.x, y: p.y };
    }
    function pm(e) { var p; if (hold && e.pointerId === hold.id) { p = local(e); hold.x = p.x; hold.y = p.y; } if (joy && e.pointerId === joy.id) { p = local(e); joy.x = p.x; joy.y = p.y; } }
    function pu(e) { if (hold && e.pointerId === hold.id) hold = null; if (joy && e.pointerId === joy.id) joy = null; }
    function noMenu(e) { e.preventDefault(); }
    if (!spec) {
      window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); window.addEventListener('blur', blurKeys);
      cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
      cv.addEventListener('contextmenu', noMenu);
    }
    function sendDir(f, pn) {
      if (spec || !live || ctx.phase() !== 'play') return;
      var vx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), vy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
      if (hold) {
        var u = bots[myK].userData, m = toPx(u.x, 0.1, u.z, f), dx = hold.x - m[0], dy = hold.y - m[1], l = Math.hypot(dx, dy);
        if (l > unit * 0.15) { vx = dx / l * Math.min(1, l / (unit * 0.6)); vy = dy / l * Math.min(1, l / (unit * 0.6)); } else { vx = 0; vy = 0; }
      }
      if (joy) {
        var J = joyPos(f), jx = joy.x - J.x, jy = joy.y - J.y, jl = Math.hypot(jx, jy);
        if (jl > J.r * 0.16) { var k = Math.min(1, jl / (J.r * 0.75)); vx = jx / jl * k; vy = jy / jl * k; } else { vx = 0; vy = 0; }
      }
      var key = vx.toFixed(2) + ',' + vy.toFixed(2);
      if (key !== sent || pn - sentAt > 400) { ctx.send({ t: 'v', x: +vx.toFixed(2), y: +vy.toFixed(2) }); sent = key; sentAt = pn; }
    }

    function hud(g, f, now, pn) {
      var dpr = f.dpr;
      ['h', 'g'].forEach(function (k) {
        var u = bots[k].userData, P = st[k]; if (P[4]) return;
        var p = toPx(u.x, 1.36, u.z, f);
        if (spec) outlined(g, ctx.names[k === 'h' ? 'host' : 'guest'], p[0], p[1], 14 * dpr, COL[k]);
        else if (k === myK && now < st.w) outlined(g, 'אתה', p[0], p[1], Math.max(15 * dpr, unit * 0.3), '#fff');
      });
      if (spec) return;
      var b = btn(f), cd = st[myK][3] - now, ready = cd <= 0;
      g.beginPath(); g.arc(b.x, b.y + 3 * dpr, b.r, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fillStyle = ready ? COL[myK] : 'rgba(20,24,40,0.72)'; g.fill();
      g.lineWidth = 3 * dpr; g.strokeStyle = ready ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)'; g.stroke();
      if (!ready) { g.beginPath(); g.moveTo(b.x, b.y); g.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - cd / 2500, 0, 1)); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill(); }
      label(g, isTouch() ? 'דחיפה' : 'E · דחיפה', b.x, b.y, b.r * (isTouch() ? 0.36 : 0.34), ready ? '#fff' : 'rgba(255,255,255,0.75)', 900);
      if (isTouch()) {                                  // הג'ויסטיק: בסיס שקוף וידית שזזה עם האצבע
        var J = joyPos(f), kx = J.x, ky = J.y;
        if (joy) { var jx = joy.x - J.x, jy = joy.y - J.y, jl = Math.hypot(jx, jy), m = Math.min(jl, J.r * 0.62); if (jl > 0) { kx += jx / jl * m; ky += jy / jl * m; } }
        g.beginPath(); g.arc(J.x, J.y, J.r, 0, TAU); g.fillStyle = 'rgba(10,14,30,0.45)'; g.fill();
        g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(255,255,255,' + (joy ? 0.85 : 0.5) + ')'; g.stroke();
        g.beginPath(); g.arc(kx, ky + 3 * dpr, J.r * 0.42, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
        g.beginPath(); g.arc(kx, ky, J.r * 0.42, 0, TAU); g.fillStyle = joy ? COL[myK] : 'rgba(255,255,255,0.85)'; g.fill();
      }
      if (now < st.w && st.r === 1) {
        var txt = isTouch() ? 'ג\'ויסטיק משמאל לזוז · דחיפה מימין' : 'חצים / WASD לזוז · E לדחוף', ty = isTouch() ? f.h - (resPx ? resPx * dpr : joyPos(f).r * 2 + 18 * dpr) - 20 * dpr : f.h - (resPx ? resPx * dpr * 0.5 : 26 * dpr), tx = resPx && !isTouch() ? (f.w - b.r * 2 - 14 * dpr) / 2 : f.w / 2, px = Math.min(15 * dpr, f.w / 26);
        g.font = font(px, 700); var tw = g.measureText(txt).width + 22 * dpr;
        g.fillStyle = 'rgba(10,14,30,0.6)'; rrect(g, tx - tw / 2, ty - px, tw, px * 2, px); g.fill(); label(g, txt, tx, ty, px, '#fff', 700);
      }
    }
    if (localStorage.getItem('dbg3d')) window.__dbg3d = { T: T, scene: scene, cam: cam, R: R, bots: bots, tiles: tiles }; /*DBG*/
    return {
      state: function (s) {
        var pn = performance.now(), i;
        if (live && s.r !== st.r) { for (i = 0; i < NT; i++) { goneAt[i] = 0; riseAt[i] = pn + ((i % W) + ((i / W) | 0)) * 26; } prevT = ''; }
        if (prevT && s.t.length === prevT.length) for (i = 0; i < NT; i++) if (s.t.charAt(i) === '#' && prevT.charAt(i) !== '#') {
          goneAt[i] = pn; var tx = (i % W) + 0.5, tz = ((i / W) | 0) + 0.5;
          for (var j = 0; j < 4; j++) fx.puff(tx + (Math.random() - 0.5) * 0.7, -0.1, tz + (Math.random() - 0.5) * 0.7, '#ffffff', 0.25, 0.8, 0.55, (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 1.2, 0.55, 0, false);
        }
        ['h', 'g'].forEach(function (k) {
          var u = bots[k].userData, o = k === 'h' ? 'g' : 'h';
          if (live && s[k][5] !== st[k][5]) { u.pushAt = pn; if (u.push) u.push.reset().setEffectiveWeight(6).play(); }
          if (live && s[k][2] !== st[k][2] && s[k][2] > ctx.now()) {                   // חטף דחיפה: כוכבים ורעד קטן
            shake = 1; for (var j = 0; j < 9; j++) fx.puff(s[k][0], 0.5, s[k][1], j % 2 ? '#ffd23f' : COL[o], 0.2, 0.06, 0.45, (Math.random() - 0.5) * 3.4, 1 + Math.random() * 2, (Math.random() - 0.5) * 3.4, 1, 6, false);
          }
        });
        X3.bkSounds(ctx, s, live ? st : null);
        prevT = s.t; st = s; live = true; ctx.score(s.sc[0], s.sc[1]);
      },
      status: function () {
        if (!live || ctx.phase() !== 'play') return '';
        var now = ctx.now();
        if (st.n) { var a = st.h[4], b = st.g[4]; return a && b ? 'שניהם נפלו' : a ? ctx.names.host + ' נפל' : b ? ctx.names.guest + ' נפל' : 'סיבוב נגמר'; }
        if (now < st.w) return 'סיבוב ' + st.r + ' · ראשון ל-2';
        if (spec) return 'סיבוב ' + st.r;
        var cd = st[myK][3] - now;
        return cd > 0 ? 'דחיפה בעוד ' + (cd / 1000).toFixed(1) : 'דחיפה מוכנה';
      },
      frame: function (dt) {
        var f = fitCanvas(cv), g = cv.getContext('2d'), now = ctx.now(), pn = performance.now(); lastF = f;
        L.size(); var w = L.w(), h = L.h();
        place(w, h, pn);
        var a0 = toPx(W / 2, 0, HB / 2, f), a1 = toPx(W / 2 + 1, 0, HB / 2, f); unit = Math.max(8, Math.hypot(a1[0] - a0[0], a1[1] - a0[1]));
        sendDir(f, pn);
        g.clearRect(0, 0, f.w, f.h);
        clouds.position.x = Math.sin(pn / 21000) * 5; clouds.position.z = Math.cos(pn / 26000) * 3;
        balloons.forEach(function (m) { var u = m.userData; m.position.y = u.y + Math.sin(pn / 1900 + u.ph) * 0.35; m.position.x = u.x + Math.sin(pn / 5200 + u.ph) * 0.6; m.rotation.y = pn / 9000 + u.ph; });
        fx.step(dt);
        drawTiles(pn); drawBot('h', dt, now, pn); drawBot('g', dt, now, pn);
        shake = Math.max(0, shake - dt * 5);
        var sx = shake ? Math.sin(pn * 0.09) * 0.05 * shake : 0, sz = shake ? Math.cos(pn * 0.11) * 0.05 * shake : 0;
        cam.position.x += sx; cam.position.z += sz;
        R.setScissorTest(false); R.setViewport(0, 0, w, h); R.render(scene, cam);
        cam.position.x -= sx; cam.position.z -= sz;
        hud(g, f, now, pn);
      },
      destroy: function () {
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); window.removeEventListener('blur', blurKeys);
        cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu);
        cv.removeEventListener('contextmenu', noMenu);
        L.destroy(scene);
      },
    };
  }
  with3D('blocks', { models: ['mini/character-robot'], imgs: { mini: 'models/mini/Textures/colormap.png' }, skel: true }, Blocks3D);
})();
