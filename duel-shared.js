/* ============================================================
   1v1: מה שמשותף לשרת (galgm-arena) ולדפדפן: המפות של הסנייפר, המסלולים של המירוץ, וחישובים עליהם.
   אותו קובץ בדיוק רץ בשני הצדדים, כדי שהשרת והמשחק יסכימו איפה הקירות והכביש.
   ============================================================ */
(function (root) {
  'use strict';

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ───────── סנייפר: מפות עם גובה ─────────
     כל תו = משבצת: . רצפה   1-3 במה (חצי יחידה לכל שלב)   ^ v < > רמפה שעולה לכיוון החץ   = גשר   ~ אין רצפה (נופלים)
     X ארגז   o מחסה נמוך (קופצים מעליו)   # קיר
     במפות האיים כותבים רק את החצי העליון, והחצי השני הוא אותו דבר מסובב 180: שני הצדדים שווים בדיוק, עם אותן רמפות. */
  var U = -Math.PI / 2, D = Math.PI / 2, R = 0, L = Math.PI;
  var SN = { EYE: 0.76, BODY: 1.06, STEP: 0.24, GRAV: 10.5, JUMP: 3.4, RUN: 3.0, WALK: 1.45, AIM: 1.2, VOID: -9 };
  var FLIP = { '^': 'v', 'v': '^', '<': '>', '>': '<' };
  function twoSides(half) { return half.concat(half.slice().reverse().map(function (r) { return r.split('').reverse().map(function (c) { return FLIP[c] || c; }).join(''); })); }
  function pairs(list, n) { return list.map(function (p) { return [[n - p[0], n - p[1], p[2] + Math.PI], p]; }); }
  var SN_MAPS = [
    { name: 'איי השמש', key: 'sun', wallH: 1.9, rows: twoSides([
        '~~~~~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~...........~~~~~~~',
        '~~~~~..2222...#...~~~~~~',
        '~~~~...2222..X#....~~~~~',
        '~~~~.X..^^...X..o..~~~~~',
        '~~~~....^^......o..~~~~~',
        '~~~~..oo...#..XX...~~~~~',
        '~~~~=~~~~~==~~~~~~=~~~~~',
        '~~~..~~~~~==~~~~~~=..~~~',
        '~.....~~......~~~..22..~',
        '..o..X~..#....o.~~.^^...',
        '..o....=..X11..=...^^...']),
      sp: pairs([[6.5, 2.5, D], [10.5, 1.5, D], [16.5, 2.5, D]], 24) },
    { name: 'איים בשמיים', key: 'sky', wallH: 1.9, rows: twoSides([
        '~~~~~~~~~~~~~~~~~~~~~~~~',
        '~~......X..~~~~~~~......',
        '~.......X...~~~~~~..22..',
        '~..#........==~==...22..',
        '~..#..oo....~~~~~...^^..',
        '~.......#...~~~~~...^^.~',
        '~~..X...#X.~~~~~~~.....~',
        '~~~..=~~~~~~~~~~~~~=.~~~',
        '~~~~~=~~~~~~~~~~~~~=~~~~',
        '~~~....~~~2222~~~~....~~',
        '~~......~22##22~~..o...~',
        '~~..X...>>2##222~~..X..~']),
      sp: pairs([[4.5, 1.5, D], [2.5, 5.5, D], [9.5, 1.5, D]], 24) },
    { name: 'איי לבה', key: 'lava', wallH: 1.9, rows: twoSides([
        '~~~~~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~..........~~~~~~',
        '~~~~...~..o....X...~~~~~',
        '~~~..X....o....X....~~~~',
        '~~~.22<<........##..~~~~',
        '~~~.22....#..o......~~~~',
        '~~~~......#~~o....~~~~~~',
        '~~~~~~==~~~~~~~==~~~~~~~',
        '~~~~~~==~~~~~~~==~~~~~~~',
        '~~~....X..~~~~.......~~~',
        '~~..o......==....X....~~',
        '~~..o..#11<<==..#..o..~~']),
      sp: pairs([[9.5, 1.5, D], [17.5, 2.5, D], [8.5, 2.5, D]], 24) },
    { name: 'מבוך', key: 'maze', wallH: 1.9, rows: [
        '####################',
        '#.>>>33#.....#.....#',
        '#.####.#.###.#.###.#',
        '#.#....#...#...#...#',
        '#.#.######.#####.#.#',
        '#.#........#.....#.#',
        '#.####.###.#.###.#.#',
        '#......#.......#...#',
        '####.#.#.#####.#.###',
        '#....#...#...#.....#',
        '#.##.###.#.#.#.###.#',
        '#.#....#...#...#...#',
        '#.#.##.#####.#.#.#.#',
        '#...#........#...#.#',
        '###.#.######.#####.#',
        '#...#.#....#.....#.#',
        '#.###.#.##.#.###.#.#',
        '#.....#..#...#.....#',
        '#............33<<<.#',
        '####################'],
      sp: [[[1.5, 18.5, R], [18.5, 2.5, D]], [[18.5, 17.5, U], [1.5, 2.5, D]], [[10.5, 18.5, U], [8.5, 1.5, D]]] },
  ];
  // מחשב פעם אחת לכל מפה את הגובה של כל משבצת (ושל כל רמפה: מאיפה לאן היא עולה)
  function snBuild(m) {
    if (m.H) return m;
    var n = m.rows.length, H = m.H = [], P = m.ramp = {}, at = function (x, y) { return x < 0 || y < 0 || x >= n || y >= n ? (m.key === 'maze' ? '#' : '~') : m.rows[y].charAt(x); };
    var flat = function (c) { return c === '.' || c === '=' ? 0 : /[1-3]/.test(c) ? +c / 2 : null; }, DIR = { '^': [0, -1], 'v': [0, 1], '<': [-1, 0], '>': [1, 0] }, x, y;
    m.N = n; m.at = at;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var c = at(x, y), h = flat(c), d = DIR[c];
      if (c === '~') h = SN.VOID;
      if (c === '#') h = m.wallH;
      if (c === 'X' || c === 'o') { h = 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (q) { h = Math.max(h, flat(at(x + q[0], y + q[1])) || 0); }); h += c === 'X' ? 0.86 : 0.46; }
      if (d) {
        var a = 0, b = 0; while (at(x - d[0] * (a + 1), y - d[1] * (a + 1)) === c) a++; while (at(x + d[0] * (b + 1), y + d[1] * (b + 1)) === c) b++;
        var lo = flat(at(x - d[0] * (a + 1), y - d[1] * (a + 1))) || 0, hi = flat(at(x + d[0] * (b + 1), y + d[1] * (b + 1))); if (hi == null) hi = lo + 1;
        var len = a + b + 1; P[y * n + x] = { d: d, z0: lo + (hi - lo) * a / len, z1: lo + (hi - lo) * (a + 1) / len }; h = null;
      }
      H.push(h);
    }
    return m;
  }
  function snH(m, x, y) {                        // הגובה בנקודה
    snBuild(m); var cx = Math.floor(x), cy = Math.floor(y), n = m.N;
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return m.key === 'maze' ? m.wallH : SN.VOID;
    var h = m.H[cy * n + cx]; if (h !== null) return h;
    var r = m.ramp[cy * n + cx], fx = x - cx, fy = y - cy, t = r.d[0] ? (r.d[0] > 0 ? fx : 1 - fx) : (r.d[1] > 0 ? fy : 1 - fy);
    return r.z0 + (r.z1 - r.z0) * t;
  }
  // קרן בתלת-ממד: מנקודה (x, y, z) בכיוון a ובהטיה p (למעלה = חיובי). d = המרחק על הרצפה עד הפגיעה, side = 0/1 קיר, 2 מלמעלה, -1 לא פגע בכלום
  function snTrace(m, x, y, z, a, p, max) {
    snBuild(m); max = max || 60;
    var dx = Math.cos(a), dy = Math.sin(a), dz = Math.tan(p || 0), mx = Math.floor(x), my = Math.floor(y), n = m.N;
    var ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9)), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    var tx = dx < 0 ? (x - mx) * ddx : (mx + 1 - x) * ddx, ty = dy < 0 ? (y - my) * ddy : (my + 1 - y) * ddy, t0 = 0, side = -1;
    for (var k = 0; k < 200; k++) {
      var t1 = Math.min(tx, ty, max), e = 1e-5;
      var inside = mx >= 0 && my >= 0 && mx < n && my < n;
      if (inside || m.key === 'maze') {
        var f0 = z + dz * t0 - snH(m, x + dx * (t0 + e), y + dy * (t0 + e)), f1 = z + dz * t1 - snH(m, x + dx * (t1 - e), y + dy * (t1 - e));
        if (f0 < 0) return { d: t0, z: z + dz * t0, side: side < 0 ? 0 : side, c: m.at(mx, my) };
        if (f1 < 0) { var t = t0 + (t1 - t0) * f0 / (f0 - f1); return { d: t, z: z + dz * t, side: 2, c: m.at(mx, my) }; }
      }
      if (t1 >= max) break;
      if (tx < ty) { t0 = tx; tx += ddx; mx += sx; side = 0; } else { t0 = ty; ty += ddy; my += sy; side = 1; }
    }
    return { d: max, z: z + dz * max, side: -1, c: '' };
  }
  function snBlocked(m, x, y, z) { return snH(m, x, y) > z + SN.STEP; }
  // הולכים עם רדיוס r בלי להיכנס לקירות, במות וארגזים שגבוהים מדי
  function snMove(m, x, y, nx, ny, r, z) {
    if (!snBlocked(m, nx + (nx > x ? r : -r), y, z) && !snBlocked(m, nx, y + r * 0.7, z) && !snBlocked(m, nx, y - r * 0.7, z)) x = nx;
    if (!snBlocked(m, x, ny + (ny > y ? r : -r), z) && !snBlocked(m, x + r * 0.7, ny, z) && !snBlocked(m, x - r * 0.7, ny, z)) y = ny;
    return [x, y];
  }
  function snFloor(m, x, y, z) {                 // על מה עומדים: הכי גבוה מתחת לרגליים שאפשר לעמוד עליו
    var best = SN.VOID, q = [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]];
    for (var i = 0; i < 5; i++) { var h = snH(m, x + q[i][0], y + q[i][1]); if (h <= z + SN.STEP && h > best) best = h; }
    return best;
  }
  // צעד אחד של שחקן: p = { x, y, z, vz, g (על הרצפה) }. מחזיר 'jump' / 'land' / ''
  function snStep(m, p, vx, vy, jump, dt) {
    var ev = '', n = snMove(m, p.x, p.y, p.x + vx * dt, p.y + vy * dt, 0.22, p.z); p.x = n[0]; p.y = n[1];
    if (p.g && jump) { p.g = false; p.vz = SN.JUMP; ev = 'jump'; }
    var s = snFloor(m, p.x, p.y, p.z);
    if (p.g) { if (s >= p.z - 0.3) p.z = s; else { p.g = false; p.vz = 0; } }
    if (!p.g) { p.vz -= SN.GRAV * dt; p.z += p.vz * dt; if (p.vz <= 0 && p.z <= s) { ev = p.vz < -1.5 ? 'land' : ev; p.z = s; p.vz = 0; p.g = true; } }
    return ev;
  }
  // האם קרן פוגעת בגוף (גליל) של שחקן שעומד ב-(ox, oy, oz). מחזיר מרחק או -1
  function snBody(x, y, z, a, p, ox, oy, oz, r) {
    var dx = Math.cos(a), dy = Math.sin(a), fx = ox - x, fy = oy - y, t = fx * dx + fy * dy, q = fx * fx + fy * fy - t * t; if (q > r * r) return -1;
    var h = Math.sqrt(r * r - q), t0 = Math.max(0, t - h), t1 = t + h; if (t1 < 0) return -1;
    var k = Math.tan(p || 0), z0 = z + k * t0, z1 = z + k * t1;
    return Math.min(z0, z1) <= oz + SN.BODY && Math.max(z0, z1) >= oz - 0.04 ? t0 : -1;
  }

  /* ───────── פונג: הכדור והמכה. אותו חישוב בדיוק בשרת ובדף, לכן מה שנראה כפגיעה על המסך הוא פגיעה ─────────
     LH / LG = הקו שבו הכדור נוגע במחבט של GalGM / של הצופה. ZONE = כמה אחרי הקו עוד אפשר להספיק. PADS = כמה מהר מחבט זז */
  var PG = { W: 1, H: 1.6, PW: 0.24, PT: 0.03, PY: 0.07, R: 0.022, SPEED: 0.85, MAXS: 3.6, PADS: 8, WIN: 5, SWING: 0.3, SMASH: 0.35 };
  PG.ZONE = PG.PT / 2 + PG.R; PG.LH = PG.H - PG.PY - PG.ZONE; PG.LG = PG.PY + PG.ZONE; PG.REACH = PG.PW / 2 + PG.R;
  // מזיז את הכדור dt שניות, או רק עד הקו של מי שהוא עף אליו. left = כמה זמן נשאר, wall = כמה זמן עבר מאז הקיר האחרון (או 1-)
  function pgFly(b, dt) {
    var line = b.vy > 0 ? PG.LH : PG.LG, tl = b.vy ? (line - b.y) / b.vy : -1, hit = tl > 1e-9 && tl <= dt, go = hit ? tl : dt, left = dt - go, y = hit ? line : b.y + b.vy * go, n = 0, wall = -1, tw;
    while (go > 0 && n < 99) {
      tw = b.vx > 0 ? (1 - PG.R - b.x) / b.vx : b.vx < 0 ? (PG.R - b.x) / b.vx : 1e9; if (tw > go) { b.x += b.vx * go; break; }
      b.x = b.vx > 0 ? 1 - PG.R : PG.R; b.vx = -b.vx; go -= Math.max(0, tw); n++; wall = go + left;
    }
    b.y = y; return { left: left, line: hit, walls: n, wall: wall };
  }
  // המכה: off = איפה על המחבט (1- עד 1), pv = מהירות המחבט, f = כמה חזק דוחפים קדימה, dir = לאן הכדור חוזר. מחזיר את עוצמת המכה
  function pgHit(b, dir, off, pv, f, speed) {
    var side = Math.max(-1, Math.min(1, pv / 2.2)), sp = speed * (1 + Math.abs(side) * PG.SWING + f * PG.SMASH), a = Math.max(-1.15, Math.min(1.15, off * (Math.PI / 3.2) + side * 0.42));
    b.vx = Math.sin(a) * sp; b.vy = Math.cos(a) * sp * dir; return Math.min(1, Math.abs(side) * 0.75 + f * 0.8);
  }

  /* ───────── הוקי: הפיזיקה של הדיסקית. השרת מריץ אותה, והדפדפן מריץ אותה שוב כדי לצייר את הדיסקית במקום הנכון ───────── */
  var HK = { W: 1.1, H: 1.76, R: 0.04, M: 0.07, GOAL: 0.4, CR: 0.2, MS: 4.2, MAXP: 5.2, WIN: 5, LIMIT: 150000 };
  function hkBounce(P, nx, ny, e) { var v = P.vx * nx + P.vy * ny; if (v < 0) { P.vx -= (1 + e) * v * nx; P.vy -= (1 + e) * v * ny; return -v; } return 0; }
  function hkWalls(P) {                          // קירות, פינות מעוגלות ועמודי השער. מחזיר את עוצמת המכה
    var W = HK.W, H = HK.H, R = HK.R, C = HK.CR, g0 = W / 2 - HK.GOAL / 2, g1 = W / 2 + HK.GOAL / 2, k = 0;
    if (P.x > g0 && P.x < g1 && (P.y < R || P.y > H - R)) {
      var gy = P.y < R ? 0 : H;
      if (P.y < 0 || P.y > H) { if (P.x < g0 + R) { P.x = g0 + R; P.vx = Math.abs(P.vx) * 0.5; } if (P.x > g1 - R) { P.x = g1 - R; P.vx = -Math.abs(P.vx) * 0.5; } return 0; }
      [g0, g1].forEach(function (px) { var dx = P.x - px, dy = P.y - gy, d = Math.hypot(dx, dy); if (d < R && d > 1e-6) { P.x = px + dx / d * R; P.y = gy + dy / d * R; k = Math.max(k, hkBounce(P, dx / d, dy / d, 0.85)); } });
      return k;
    }
    if (P.x < R) { P.x = R; k = hkBounce(P, 1, 0, 0.92); } else if (P.x > W - R) { P.x = W - R; k = hkBounce(P, -1, 0, 0.92); }
    if (P.y < R) { P.y = R; k = Math.max(k, hkBounce(P, 0, 1, 0.92)); } else if (P.y > H - R) { P.y = H - R; k = Math.max(k, hkBounce(P, 0, -1, 0.92)); }
    var cx = P.x < C ? C : P.x > W - C ? W - C : 0, cy = P.y < C ? C : P.y > H - C ? H - C : 0;
    if (cx && cy) { var ex = P.x - cx, ey = P.y - cy, r = Math.hypot(ex, ey); if (r > C - R) { P.x = cx + ex / r * (C - R); P.y = cy + ey / r * (C - R); k = Math.max(k, hkBounce(P, -ex / r, -ey / r, 0.92)); } }
    return k;
  }
  // מכה של מחבט m = { x, y, vx, vy }. אם הדיסקית צמודה לקיר ואין לה לאן לזוז, המחבט הוא זה שנעצר (ככה היא אף פעם לא מתחתיו)
  function hkHit(P, m) {
    var min = HK.R + HK.M, dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy), k = 0; if (d >= min) return 0;
    if (d < 1e-6) { dx = 0; dy = m.y > HK.H / 2 ? -1 : 1; d = 1; }
    var nx = dx / d, ny = dy / d; P.x = m.x + nx * min; P.y = m.y + ny * min;
    var rv = (P.vx - m.vx) * nx + (P.vy - m.vy) * ny; if (rv < 0) { P.vx -= 1.9 * rv * nx; P.vy -= 1.9 * rv * ny; k = -rv; }
    hkWalls(P); dx = P.x - m.x; dy = P.y - m.y; d = Math.hypot(dx, dy);
    if (d < min - 1e-5 && d > 1e-6) { m.x = P.x - dx / d * min; m.y = P.y - dy / d * min; m.stop = true; }
    return k;
  }
  function hkMallet(host, x, y) {                // איפה מותר למחבט להיות: בחצי שלו, ולא בתוך הפינה המעוגלת
    var W = HK.W, H = HK.H, M = HK.M, C = HK.CR; x = Math.max(M, Math.min(W - M, x)); y = host ? Math.max(H / 2 + M, Math.min(H - M, y)) : Math.max(M, Math.min(H / 2 - M, y));
    var cx = x < C ? C : x > W - C ? W - C : 0, cy = y < C ? C : y > H - C ? H - C : 0;
    if (cx && cy) { var ex = x - cx, ey = y - cy, r = Math.hypot(ex, ey); if (r > C - M) { x = cx + ex / r * (C - M); y = cy + ey / r * (C - M); } }
    return [x, y];
  }
  function hkCap(P) { var s = Math.hypot(P.vx, P.vy); if (s > HK.MAXP) { P.vx *= HK.MAXP / s; P.vy *= HK.MAXP / s; } }

  /* ───────── מירוץ: 3 מסלולים (לולאה), קיצור דרך עם מים שקופצים מעליהם ברמפה ─────────
     מסלולים ארוכים וצרים עם פניות חדות: במהירות מלאה ההגה הרגיל לא מספיק לפנייה חדה, צריך דריפט (או לבלום).
     f = כמה מהסיבוב (0..1). מסלול נבנה מנקודות בקו חלק, ומחולק לנקודות כל יחידה אחת. */
  var RC_TRACKS = [
    { name: 'עיר בלילה', w: 9, grip: 9, theme: { bg: '#07070d', grass: '#0d0e18', road: '#23232f', edge: '#ff4d8d', edge2: '#2fd4ff', line: 'rgba(255,255,255,0.35)', water: '#1b6cff' },
      pts: [[0, 0], [60, 0], [110, 0], [132, -10], [138, -32], [126, -50], [100, -54], [82, -46], [62, -56], [40, -50], [22, -58], [10, -64], [6, -76], [12, -88], [26, -92], [50, -96], [100, -96], [150, -98], [176, -110], [182, -136], [166, -156], [140, -154], [110, -146], [80, -156], [50, -150], [20, -158], [-10, -150], [-30, -130], [-36, -100], [-26, -76], [-38, -54], [-34, -28], [-18, -8]],
      short: { from: [150, -98], to: [140, -154], w: 5, kind: 'jump' }, ramps: [0.05, 0.44], boxes: [[0.3, 0], [0.8, -1.5]],
      orbs: [[0.04, -2.5], [0.04, 2.5], [0.15, 0], [0.27, -2.5], [0.38, 2.5], [0.47, 0], [0.58, -2.5], [0.7, 2], [0.83, -2], [0.93, 2.5]] },
    { name: 'מדבר', w: 10, grip: 8, theme: { bg: '#2a1a0c', grass: '#8a6334', road: '#3d3328', edge: '#ffd23f', edge2: '#f3e3c0', line: 'rgba(255,240,200,0.4)', water: '#2a9fd6' },
      pts: [[0, 0], [70, 4], [130, -6], [166, -34], [170, -76], [146, -104], [110, -108], [92, -124], [104, -146], [140, -152], [170, -170], [170, -200], [140, -214], [90, -210], [40, -218], [0, -206], [-20, -180], [-14, -150], [-34, -130], [-66, -128], [-84, -124], [-90, -110], [-84, -96], [-68, -92], [-40, -92], [-26, -70], [-30, -46], [-26, -20], [-14, -4]],
      short: { from: [-34, -130], to: [-40, -92], w: 6, kind: 'sand' }, ramps: [0.06, 0.57, 0.95], boxes: [[0.3, 2], [0.9, -2]],
      orbs: [[0.04, 3], [0.13, -3], [0.22, 0], [0.33, 3], [0.44, -3], [0.53, 0], [0.64, 3], [0.72, -3], [0.8, 0], [0.92, 3]] },
    { name: 'שלג', w: 9.5, grip: 5.5, theme: { bg: '#cfe3f2', grass: '#e9f3fb', road: '#5d6f82', edge: '#2fd4ff', edge2: '#ffffff', line: 'rgba(255,255,255,0.6)', water: '#0f5fa8' },
      pts: [[0, 0], [40, 0], [64, 10], [74, 30], [72, 46], [58, 54], [40, 56], [24, 72], [34, 94], [60, 100], [100, 96], [130, 80], [140, 50], [128, 22], [134, -4], [160, -16], [176, -44], [160, -70], [124, -74], [90, -64], [60, -76], [30, -66], [0, -78], [-30, -66], [-44, -40], [-34, -14], [-18, -2]],
      short: { from: [58, 54], to: [60, 100], w: 6, kind: 'ice' }, ramps: [0.3, 0.68, 0.85], boxes: [[0.45, 0], [0.75, 2]],
      orbs: [[0.04, -2.5], [0.12, 2.5], [0.2, 0], [0.28, -2.5], [0.4, 2.5], [0.52, -2], [0.62, 2], [0.7, -2.5], [0.82, 2.5], [0.94, 0]] },
  ];
  var RC = { LAPS: 2, MAXV: 22, BOOSTV: 32, SUPERV: 40, SANDV: 3.4, ICE_LEN: 16, ICE_GRIP: 1.3, TURBOV: 27, CH1: 0.6, CH2: 1.4, GRASSV: 7, ACC: 18, BRAKE: 22, TURN: 2.6, GRIPA: 30, AIR: 0.65, AIRMAX: 1.5, RAMPV: 7, WATER_LEN: 22, ICE_V: 27, LIMIT: 26, RAMPW: 4 };

  function catmull(P, closed, per) {
    var out = [], n = P.length, segs = closed ? n : n - 1;
    for (var i = 0; i < segs; i++) {
      var p0 = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
      for (var k = 0; k < per; k++) {
        var t = k / per, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    if (!closed) out.push(P[n - 1].slice());
    return out;
  }
  function resample(pts, closed) {             // נקודה כל יחידה אחת בדיוק
    var src = closed ? pts.concat([pts[0]]) : pts, out = [[src[0][0], src[0][1]]], carry = 0;
    for (var i = 1; i < src.length; i++) {
      var ax = src[i - 1][0], ay = src[i - 1][1], bx = src[i][0], by = src[i][1], len = Math.hypot(bx - ax, by - ay), pos = 1 - carry;
      while (pos <= len) { out.push([ax + (bx - ax) * pos / len, ay + (by - ay) * pos / len]); pos += 1; }
      carry = len - (pos - 1);
    }
    if (closed && Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < 0.5) out.pop();
    return out;
  }
  var built = {};
  function rcTrack(id) {
    id = ((id | 0) % RC_TRACKS.length + RC_TRACKS.length) % RC_TRACKS.length;
    if (built[id]) return built[id];
    var T = RC_TRACKS[id], S = resample(catmull(T.pts, true, 24), true), N = S.length;
    var at = function (f, off) {
      f = ((f % 1) + 1) % 1;
      var x = f * N, i = Math.floor(x) % N, t = x - Math.floor(x), a = S[i], b = S[(i + 1) % N];
      var px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return { x: px - dy / l * (off || 0), y: py + dx / l * (off || 0), a: Math.atan2(dy, dx) };
    };
    var near = function (q) { var bi = 0, bd = 1e18; for (var i = 0; i < N; i++) { var d = Math.hypot(S[i][0] - q[0], S[i][1] - q[1]); if (d < bd) { bd = d; bi = i; } } return bi; };
    var ia = near(T.short.from), ib = near(T.short.to);
    T.short.a = ia / N; T.short.b = ib / N;
    var SH = resample([S[ia].slice(), S[ib].slice()], false);
    // קיצור הדרך: באמצע שלו אזור שעוברים רק עם בוסט. עיר = תעלה שקופצים מעליה, מדבר = חול עמוק, שלג = קרח דק
    var kind = T.short.kind || 'jump', zl = kind === 'ice' ? RC.ICE_LEN : kind === 'sand' ? SH.length - 5 : RC.WATER_LEN;
    var mid = SH.length / 2, w0 = (mid - zl / 2) / (SH.length - 1), w1 = (mid + zl / 2) / (SH.length - 1);
    built[id] = { id: id, T: T, S: S, N: N, L: N, at: at, SH: SH, w0: w0, w1: w1, kind: kind, fa: T.short.a, fb: T.short.b,
      // רמפות צרות בצד אחד של הכביש (לסירוגין ימין ושמאל), אז אפשר גם לעקוף אותן מהצד. [f, off] = מיקום מדויק
      ramps: T.ramps.map(function (q, i) { var f = q.length ? q[0] : q, off = q.length ? q[1] : (i % 2 ? -1 : 1) * (T.w / 2 - RC.RAMPW / 2 - 0.2), p = at(f, off); return { f: f, x: p.x, y: p.y, a: p.a, off: off, w: RC.RAMPW }; }),
      sramp: (function () { var i = Math.max(1, Math.floor(w0 * (SH.length - 1)) - 3), a = SH[i - 1], b = SH[i]; return { x: b[0], y: b[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), t: i / (SH.length - 1) }; })() };
    // הרמפות במקום המדויק שבו הן עומדות: lip = הקצה הגבוה שמזנקים ממנו, len = האורך
    var B = built[id]; B.jumps = B.ramps.map(function (r) { return { x: r.x, y: r.y, a: r.a, c: Math.cos(r.a), s: Math.sin(r.a), w: r.w, lip: -4.4, len: 2.8 }; });
    if (kind === 'jump') B.jumps.push({ x: B.sramp.x, y: B.sramp.y, a: B.sramp.a, c: Math.cos(B.sramp.a), s: Math.sin(B.sramp.a), w: T.short.w + 1.8, lip: -2.2, len: 2.3, short: true });
    return B;
  }
  // איפה נמצאים ביחס למסלול. hint = האינדקס הקודם (חיפוש מהיר), -1 = בכל המסלול
  function rcProject(K, x, y, hint) {
    var S = K.S, N = K.N, best = 1e18, bi = 0, i;
    // קיצור הדרך: קו ישר מ-fa ל-fb. st = כמה ממנו עברנו, sd = המרחק ממנו
    var A = K.SH[0], B = K.SH[K.SH.length - 1], ux = B[0] - A[0], uy = B[1] - A[1], ul = ux * ux + uy * uy;
    var st = Math.max(0, Math.min(1, ((x - A[0]) * ux + (y - A[1]) * uy) / ul)), sx = A[0] + ux * st, sy = A[1] + uy * st, sd = Math.hypot(x - sx, y - sy);
    function scan(from, to) { for (var j = from; j < to; j++) { i = ((j % N) + N) % N; var dx = S[i][0] - x, dy = S[i][1] - y, d2 = dx * dx + dy * dy; if (d2 < best) { best = d2; bi = i; } } }
    if (hint >= 0) scan(hint - 40, hint + 40); else scan(0, N);
    // על קיצור הדרך: מחפשים גם ליד שני הקצוות שלו. בלי זה, מי שסיים את הקיצור "לא ידע" שהוא חזר לכביש ונתקע בקיר בלתי נראה
    if (hint >= 0 && sd <= K.T.short.w / 2 + 3) { var ia = Math.round(K.fa * N), ib = Math.round(K.fb * N); scan(ia - 30, ia + 30); scan(ib - 30, ib + 30); }
    var a = S[bi], b = S[(bi + 1) % N], ex = b[0] - a[0], ey = b[1] - a[1], el = ex * ex + ey * ey || 1;
    var t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / el));
    var px = a[0] + ex * t, py = a[1] + ey * t, l = Math.sqrt(el);
    var d = ((x - px) * -ey + (y - py) * ex) / l, far = Math.hypot(x - px, y - py); if (far > Math.abs(d)) d = d < 0 ? -far : far;      // לרוחב, עם סימן
    var fb = K.fb < K.fa ? K.fb + 1 : K.fb;
    return { i: bi, f: (bi + t) / N, d: d, px: px, py: py, sd: sd, st: st, sx: sx, sy: sy, sf: (K.fa + (fb - K.fa) * st) % 1 };
  }
  // מה יש מתחת לגלגלים: 'road' / 'short' / 'water' / 'ice' / 'sand' / 'grass' / 'wall'
  function rcSurface(K, p) {
    var w = K.T.w, sw = K.T.short.w;
    var onMain = Math.abs(p.d) <= w / 2, onShort = p.sd <= sw / 2;
    if (!onMain && p.sd <= sw / 2 + 1.2 && p.st > K.w0 && p.st < K.w1) return K.kind === 'ice' ? 'ice' : K.kind === 'sand' ? 'sand' : 'water';
    if (onMain) return 'road';
    if (onShort) return 'short';
    if (Math.abs(p.d) <= w / 2 + 3 || p.sd <= sw / 2 + 1.2) return 'grass';
    return 'wall';
  }
  // ההתקדמות "האמיתית" (גם בקיצור הדרך): f על המסלול הראשי
  function rcF(K, p) { return p.sd <= K.T.short.w / 2 + 1.2 && Math.abs(p.d) > K.T.w / 2 ? p.sf : p.f; }
  // מחוץ למסלול? מחזיר את הנקודה המותרת הכי קרובה, ואת הכיוון פנימה. ככה תמיד מחליקים לאורך הקיר ולא נתקעים בו
  function rcClamp(K, x, y, hint) {
    var p = rcProject(K, x, y, hint), o = { x: x, y: y, hit: false, nx: 0, ny: 0, p: p };
    for (var k = 0; k < 3 && rcSurface(K, p) === 'wall'; k++) {
      var m1 = Math.abs(p.d) - (K.T.w / 2 + 2.95), m2 = p.sd - (K.T.short.w / 2 + 1.15), main = m1 < m2;
      var cx = main ? p.px : p.sx, cy = main ? p.py : p.sy, dx = cx - o.x, dy = cy - o.y, l = Math.hypot(dx, dy) || 1, go = (main ? m1 : m2) + 0.02;
      o.hit = true; o.nx = dx / l; o.ny = dy / l; o.x += dx / l * go; o.y += dy / l * go; p = rcProject(K, o.x, o.y, p.i);
    }
    o.p = p; return o;
  }
  /* צעד אחד של נהיגה. c = המכונית: { x, y, a, vx, vy, i, air, spin, rs, dr, ch, tb, ... }, q = { gas, brake, steer, drift, boost }.
     מחזיר רשימת אירועים: ['bump', עוצמה] ['splash', x, y] ['ramp'] ['land'] ['hop'] ['charge', 1|2] ['turbo', 1|2]
     דריפט: מחזיקים Shift ופונים. המכונית נשכבת לתוך הסיבוב ומחליקה, ומי שמחזיק מספיק מקבל טורבו כשעוזבים. */
  function rcDrive(K, c, q, dt) {
    var ev = [], T = K.T, speed;
    c.bump = Math.max(0, (c.bump || 0) - dt); c.steer = 0;
    if (c.rs > 0) { c.rs = Math.max(0, c.rs - dt); c.fwd = 0; return ev; }      // בדיוק 0 בסוף: אחרת נשאר מספר שלילי קטן, והמשחק חושב שעדיין במים (בלי בוסט)
    if (c.rs) c.rs = 0;
    var was = c.air > 0; c.air = Math.max(0, (c.air || 0) - dt); if (was && !c.air) ev.push(['land']);
    var pr = rcProject(K, c.x, c.y, c.i); c.i = pr.i;
    var surf = c.surf = rcSurface(K, pr), air = c.air > 0;
    var fast = q.boost || q.sup || c.tb > 0;
    // נפל למים (קפיצה קצרה מדי), או שהקרח נשבר כי נסע לאט מדי: חוזר לתחילת קיצור הדרך
    if ((surf === 'water' || (surf === 'ice' && Math.hypot(c.vx, c.vy) < RC.ICE_V)) && !air) {
      ev.push(['splash', c.x, c.y, surf]); var b = K.at(K.fa - 0.006, 0);
      c.x = b.x; c.y = b.y; c.a = b.a; c.vx = c.vy = 0; c.i = -1; c.fwd = 0; c.dr = 0; c.ch = 0; c.tb = 0; c.rs = 1.2; c.back = true; return ev;
    }
    var ca = Math.cos(c.a), sa = Math.sin(c.a), fwd = c.vx * ca + c.vy * sa, lat = -c.vx * sa + c.vy * ca, turn = 0, spun = c.spin > 0, dr0 = c.dr || 0;
    c.tb = Math.max(0, (c.tb || 0) - dt);
    var maxv = q.sup ? RC.SUPERV : q.boost ? RC.BOOSTV : c.tb > 0 ? RC.TURBOV : surf === 'grass' ? RC.GRASSV : surf === 'sand' ? RC.SANDV : RC.MAXV;
    if (!air) {
      if (q.gas || fast) fwd += RC.ACC * (q.sup ? 2.6 : fast ? 1.7 : surf === 'sand' ? 0.35 : 1) * dt;
      if (surf === 'sand' && !fast) fwd *= Math.exp(-2.2 * dt);                     // חול עמוק: בלי בוסט כמעט לא זזים
      if (q.brake) fwd -= (fwd > 0 ? RC.BRAKE : RC.ACC * 0.6) * dt;
      if (!q.gas && !q.brake && !fast) fwd *= Math.exp(-0.7 * dt);
      speed = Math.hypot(fwd, lat); if (fwd > 0 && speed > maxv) fwd -= (speed - maxv) * Math.min(1, 3.5 * dt);
      fwd = Math.max(-6, fwd);
      if (!c.dr && q.drift && q.steer && fwd > 5 && !spun) { c.dr = q.steer > 0 ? 1 : -1; c.ch = 0; ev.push(['hop']); }
      if (c.dr && (!q.drift || fwd < 4.5 || spun)) {             // סוף הדריפט
        c.dr = 0; c.ch = 0;
      }
      if (c.dr) {
        var into = q.steer * c.dr, c0 = c.ch; turn = c.dr * RC.TURN * (0.66 + 0.34 * into);      // הגה לתוך הסיבוב = סיבוב חד, הגה החוצה = סיבוב רחב
        c.ch += dt * (into > 0 ? 1.15 : into < 0 ? 0.55 : 0.85);
        if (c0 <= RC.CH1 && c.ch > RC.CH1) ev.push(['charge', 1]); if (c0 <= RC.CH2 && c.ch > RC.CH2) ev.push(['charge', 2]);
      } else {
        // בלי דריפט הצמיגים מחזיקים רק עד גבול: ככל שנוסעים מהר יותר, הסיבוב רחב יותר (GRIPA = כמה חזק אפשר לפנות). בשלג ובקרח פחות
        var gl = RC.GRIPA * (0.55 + 0.45 * Math.min(1, T.grip / 9)) * (surf === 'ice' ? 0.6 : 1), av = Math.abs(fwd);
        // כמעט עומדים (למשל תקועים בקיר) עם גז: עדיין אפשר להסתובב קצת, כדי לצאת בלי לנסוע אחורה
        turn = q.steer * Math.min(RC.TURN * Math.max(Math.min(1, av / 6), q.gas && fwd >= 0 ? 0.45 : 0), gl / Math.max(1, av)) * (fwd < 0 ? -1 : 1);
      }
      c.steer = q.steer;
      var da = turn * dt; c.a += da;
      if (c.dr) {                                               // בדריפט הכיוון של המכונית מסתובב מהר יותר מהכיוון שהיא נוסעת אליו: היא מחליקה הצידה
        var k = da * 0.5, f2 = fwd * Math.cos(k) + lat * Math.sin(k), l2 = -fwd * Math.sin(k) + lat * Math.cos(k), e0 = Math.hypot(f2, l2);
        l2 *= Math.exp(-4.6 * dt); var e1 = Math.hypot(f2, l2) || 1; fwd = f2 * e0 / e1; lat = l2 * e0 / e1;
      } else lat *= Math.exp(-(surf === 'ice' ? RC.ICE_GRIP : T.grip) * (dr0 ? 0.5 : 1) * dt);
    }
    if (spun) { c.spin = Math.max(0, c.spin - dt); c.a += 10 * dt; fwd *= Math.exp(-2.5 * dt); }
    ca = Math.cos(c.a); sa = Math.sin(c.a);
    c.vx = ca * fwd - sa * lat; c.vy = sa * fwd + ca * lat; c.fwd = fwd; c.lat = lat;
    var ox = c.x, oy = c.y, w = rcClamp(K, c.x + c.vx * dt, c.y + c.vy * dt, c.i); c.x = w.x; c.y = w.y; c.i = w.p.i;
    if (w.hit) {
      var vn = c.vx * w.nx + c.vy * w.ny;
      if (vn < 0) { c.vx -= 1.25 * vn * w.nx; c.vy -= 1.25 * vn * w.ny; var sl = 1 - Math.min(0.3, -vn * 0.03); c.vx *= sl; c.vy *= sl; if (-vn > 5) { c.dr = 0; c.ch = 0; } if (-vn > 2.5 && !c.bump) { c.bump = 0.45; ev.push(['bump', -vn]); } }
    }
    // רמפות: עברנו את הקצה הגבוה מספיק מהר ובכיוון הנסיעה
    if (!air && fwd > RC.RAMPV) K.jumps.forEach(function (r) {
      var a0 = (ox - r.x) * r.c + (oy - r.y) * r.s, a1 = (c.x - r.x) * r.c + (c.y - r.y) * r.s, l = -(c.x - r.x) * r.s + (c.y - r.y) * r.c;
      if (a0 < r.lip && a1 >= r.lip && Math.abs(l) <= r.w / 2 + 0.3 && Math.cos(r.a - c.a) > 0.4) {
        // כמה זמן באוויר תלוי במהירות: מהר יותר = קפיצה ארוכה יותר. בקיצור של העיר רק בוסט מגיע לצד השני של התעלה
        c.airK = Math.max(1, Math.min(RC.AIRMAX, fwd / RC.MAXV)); c.air = RC.AIR * c.airK; ev.push(['ramp']);
      }
    });
    return ev;
  }

  // הגרלת המפה (אחרי הגלגל), במשחקים שיש בהם מפות. השרת מתחיל את הספירה רק אחריה
  var MAP_MS = 5600, mapNames = { sniper: SN_MAPS.map(function (m) { return m.name; }), race: RC_TRACKS.map(function (t) { return t.name; }) };
  function mapMs(game) { return mapNames[game] ? MAP_MS : 0; }

  // הדיסקית מחליקה לבד e שניות: קירות, חיכוך, ובתוך השער היא נעצרת בסוף. rail(עוצמה, זמן) נקרא בכל מכה בקיר
  function hkFly(P, e, rail) {
    if (!(e > 0)) return P;
    var n = Math.max(1, Math.ceil(e / 0.004 - 1e-6)), h = e / n, f = Math.pow(0.74, h), i, w;
    for (i = 1; i <= n; i++) {
      P.x += P.vx * h; P.y += P.vy * h; w = hkWalls(P); if (w > 0.25 && rail) rail(w, i * h, P); P.vx *= f; P.vy *= f;
      if (P.y < -0.13) { P.y = -0.13; P.vy = 0; } else if (P.y > HK.H + 0.13) { P.y = HK.H + 0.13; P.vy = 0; }
    }
    return P;
  }
  // עוצמת המכה לפי מהירות היד: תמיד עולה, ונחלשת לאט ליד המקסימום (מכה חזקה יותר תמיד עפה חזק יותר)
  function hkPower(v) { return HK.MAXP * Math.tanh(1.9 * v / HK.MAXP); }
  // מכה של מחבט m בזמן הדיסקית u. m.vx, m.vy = מהירות היד (ממוצע קצר, לא של פריים אחד).
  // יד שמכה: הדיסקית עפה בעיקר לכיוון של היד, ובעוצמה של היד. יד שעומדת: הדיסקית פשוט חוזרת מהמחבט.
  // מכה חוזרת תוך רבע שנייה (דיסקית בין המחבט לקיר) לא צוברת מהירות, ודיסקית שנלחצת לקיר עוצרת את המחבט.
  function hkPush(P, m, u) {
    var min = HK.R + HK.M, dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy); if (d >= min) return 0;
    if (d < 1e-6) { dx = 0; dy = m.y > HK.H / 2 ? -1 : 1; d = 1; }
    var nx = dx / d, ny = dy / d, hx = m.vx, hy = m.vy, h = Math.hypot(hx, hy), q = u - m.hold, s, k = 0;
    if (q >= 0 && q < 0.12 && h > 0.6) { hx *= 0.6 / h; hy *= 0.6 / h; h = 0.6; }
    P.x = m.x + nx * min; P.y = m.y + ny * min;
    var pn = P.vx * nx + P.vy * ny, hn = hx * nx + hy * ny, rv = pn - hn;
    if (rv < 0) {
      k = -rv;
      var ax = P.vx - 1.8 * rv * nx, ay = P.vy - 1.8 * rv * ny;                    // חזרה רגילה
      if (hn > 0) {
        var c = hn / h, w = Math.min(1, hn / 0.5), g = 0.7 * Math.min(1, h / 0.6), ex = nx * (1 - g) + hx / h * g, ey = ny * (1 - g) + hy / h * g, e = Math.hypot(ex, ey) || 1;
        var pw = Math.max(hkPower(h * (0.45 + 0.55 * c)) + 0.35 * Math.max(0, -pn), Math.min(pn, HK.MAXP)), keep = 0.5 / (1 + 2 * h), tx = P.vx - pn * nx, ty = P.vy - pn * ny;
        ax += (ex / e * pw + tx * keep - ax) * w; ay += (ey / e * pw + ty * keep - ay) * w;
      }
      P.vx = ax; P.vy = ay;
    }
    hkWalls(P); dx = P.x - m.x; dy = P.y - m.y; d = Math.hypot(dx, dy); var pinned = false;
    if (d < min - 1e-5 && d > 1e-6) {
      nx = dx / d; ny = dy / d; m.x = P.x - nx * min; m.y = P.y - ny * min; m.hold = u; pinned = true;
      pn = P.vx * nx + P.vy * ny; P.vx -= pn * nx; P.vy -= pn * ny;
    }
    if (k > 0 || pinned) {
      q = u - m.hu; s = Math.hypot(P.vx, P.vy); var top = q >= 0 && q < 0.25 ? Math.max(m.hs, hkPower(h)) : s; if (pinned) top = Math.min(top, 1.2);
      if (s > top) { P.vx *= top / s; P.vy *= top / s; s = top; }
      m.hu = u; m.hs = s;
    }
    return k;
  }

  root.DuelShared = { mapNames: mapNames, mapMs: mapMs, rng: rng, SN: SN, SN_MAPS: SN_MAPS, snBuild: snBuild, snH: snH, snTrace: snTrace, snMove: snMove, snBlocked: snBlocked, snFloor: snFloor, snStep: snStep, snBody: snBody,
    PG: PG, pgFly: pgFly, pgHit: pgHit, HK: HK, hkWalls: hkWalls, hkHit: hkHit, hkMallet: hkMallet, hkCap: hkCap, hkFly: hkFly, hkPush: hkPush, hkPower: hkPower,
    RC_TRACKS: RC_TRACKS, RC: RC, rcTrack: rcTrack, rcProject: rcProject, rcSurface: rcSurface, rcF: rcF, rcClamp: rcClamp, rcDrive: rcDrive };
})(typeof globalThis !== 'undefined' ? globalThis : this);
