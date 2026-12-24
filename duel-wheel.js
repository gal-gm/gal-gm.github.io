/* ============================================================
   גלגל המשחקים של ה-1v1 (duel.html והשכבה ב-OBS). duel-games.js קורא לו בכל פריים.
   DuelWheel.draw(canvas, משחקים, מי יצא, seed, זמן מאז תחילת הסיבוב, שמות) ← כמה יתדות עברו מתחת למחוג (בשביל הצליל)
   הכול מחושב מהזמן ומה-seed, אז GalGM, הצופה והשידור רואים בדיוק את אותו סיבוב.
   ============================================================ */
(function () {
  'use strict';
  var TAU = Math.PI * 2, SPIN_MS = 5800;
  var LOGO = 'M9 0H73L93 30L113 0H126V55L117 64H113V24L93 54L73 24V64H60V13H13V51H39V40H26V27H52V64H0V9Z';
  // לכל משחק צבע קבוע: [כהה ליד המרכז, חזק ליד השפה, בהיר לזוהר]
  var COL = {
    c4: ['#10205e', '#2f6bff', '#9cc0ff'], aim: ['#2b0f66', '#8b4dff', '#d3b8ff'], pong: ['#560b35', '#f0307f', '#ffb0d0'], cycles: ['#053b4c', '#0fb5d6', '#a5f3ff'],
    hockey: ['#1f1a63', '#5d5bf2', '#c3c5ff'], blocks: ['#5c2106', '#f5791f', '#ffd0a3'], sniper: ['#560a1c', '#e2294b', '#ffb3c0'], race: ['#4a3503', '#e0a50e', '#ffe89a'],
  };
  var ANY = ['#2b0f66', '#8b4dff', '#d3b8ff'];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function back(k) { k = clamp(k, 0, 1) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; }      // קופץ קצת מעבר וחוזר
  function ease3(k) { return 1 - Math.pow(1 - clamp(k, 0, 1), 3); }
  function hash(i, s) { var v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }

  /* ── הציורים של המשחקים. כל אחד בתוך ריבוע ‎-1..1‎ ── */
  function circ(g, x, y, r, f, s, lw) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } }
  function box(g, x, y, w, h, r, f) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } }
  function line(g, p, c, w) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); }
  function poly(g, p, f) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = f; g.fill(); }
  var ICON = {
    c4: function (g) {                                        // לוח עם ארבע באלכסון
      box(g, -0.92, -0.86, 1.84, 1.72, 0.2, '#fff'); var m = ['0001', '0012', '0122', '1212'];
      for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { var v = m[y][x]; circ(g, -0.645 + x * 0.43, -0.6 + y * 0.4, 0.16, v === '1' ? '#ff4d8d' : v === '2' ? '#8b4dff' : '#c9d3ec'); }
    },
    aim: function (g) {                                       // מטרה
      circ(g, 0, 0, 0.9, '#fff'); circ(g, 0, 0, 0.68, '#8b4dff'); circ(g, 0, 0, 0.45, '#fff'); circ(g, 0, 0, 0.22, '#ff4d8d');
      line(g, [0.12, -0.12, 0.8, -0.8], '#14101f', 0.13); poly(g, [0.62, -0.66, 0.74, -1, 0.86, -0.86, 1, -0.74, 0.66, -0.62], '#ffd23f');
    },
    pong: function (g) {                                      // שני מחבטים וכדור עם שובל
      box(g, -0.95, -0.75, 0.24, 0.95, 0.12, '#fff'); box(g, 0.71, -0.25, 0.24, 0.95, 0.12, '#fff');
      for (var i = 5; i > 0; i--) { g.globalAlpha = 0.13 * (6 - i); circ(g, 0.14 - i * 0.13, -0.02 - i * 0.07, 0.19 - i * 0.02, '#fff'); } g.globalAlpha = 1; circ(g, 0.2, 0.02, 0.23, '#ffd23f');
    },
    cycles: function (g) {                                    // אופנוע אור עם רוכב ופס מאחור
      line(g, [-1, 0.62, -0.55, 0.62], '#fff', 0.16); line(g, [-0.98, 0.4, -0.7, 0.4], 'rgba(255,255,255,0.6)', 0.09);
      circ(g, -0.46, 0.4, 0.31, '#06222b', '#fff', 0.14); circ(g, 0.62, 0.4, 0.31, '#06222b', '#fff', 0.14); circ(g, -0.46, 0.4, 0.09, '#ffd23f'); circ(g, 0.62, 0.4, 0.09, '#ffd23f');
      poly(g, [-0.92, -0.12, -0.34, -0.02, 0.04, -0.2, 0.46, -0.2, 0.7, 0.02, 0.4, 0.14, 0.2, 0.5, -0.08, 0.5, -0.24, 0.16, -0.6, 0.04], '#fff'); line(g, [0.5, -0.12, 0.62, 0.38], '#fff', 0.12);
      line(g, [-0.28, -0.14, 0.06, -0.56], '#0b3d4a', 0.34); line(g, [-0.28, -0.14, 0.06, -0.56], '#ff4d8d', 0.24); line(g, [0.08, -0.5, 0.26, -0.3, 0.46, -0.32], '#ff4d8d', 0.13); line(g, [-0.26, -0.08, 0.06, 0.06, -0.02, 0.36], '#ff4d8d', 0.16);
      circ(g, 0.24, -0.76, 0.22, '#fff'); line(g, [0.28, -0.77, 0.42, -0.74], '#0b3d4a', 0.13);
    },
    hockey: function (g) {                                    // מחבט ודיסקית
      function disc(x, y, rx, ry, h, a, b) { g.fillStyle = b; g.beginPath(); g.ellipse(x, y + h, rx, ry, 0, 0, Math.PI); g.lineTo(x - rx, y); g.ellipse(x, y, rx, ry, 0, Math.PI, TAU); g.closePath(); g.fill(); g.fillRect(x - rx, y, rx * 2, h); g.fillStyle = a; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
      disc(-0.22, 0.24, 0.72, 0.3, 0.2, '#fff', '#c3c5ff'); disc(-0.22, 0.2, 0.44, 0.17, 0.04, '#dcdcff', '#c3c5ff'); disc(-0.22, -0.42, 0.25, 0.14, 0.58, '#fff', '#dcdcff'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-0.22, -0.42, 0.27, 0.24, 0, 0, TAU); g.fill();
      disc(0.68, 0.5, 0.3, 0.13, 0.13, '#ffd23f', '#c98f00');
    },
    blocks: function (g) {                                    // קוביות, אחת נופלת
      function cube(x, y, s, a, b, c) { poly(g, [x, y - s * 0.5, x + s * 0.87, y, x, y + s * 0.5, x - s * 0.87, y], a); poly(g, [x - s * 0.87, y, x, y + s * 0.5, x, y + s * 1.3, x - s * 0.87, y + s * 0.8], b); poly(g, [x + s * 0.87, y, x, y + s * 0.5, x, y + s * 1.3, x + s * 0.87, y + s * 0.8], c); }
      cube(0, -0.62, 0.45, '#fff', '#ffd9b5', '#ffb877'); cube(-0.45, -0.36, 0.45, '#fff', '#ffd9b5', '#ffb877');
      line(g, [0.28, -0.12, 0.28, 0.1], '#fff', 0.07); line(g, [0.5, -0.26, 0.5, 0.02], '#fff', 0.07); line(g, [0.72, -0.12, 0.72, 0.1], '#fff', 0.07); cube(0.5, 0.36, 0.42, '#ffd23f', '#e0930c', '#b86a00');
    },
    sniper: function (g) {                                    // כוונת
      circ(g, 0, 0, 0.74, 'rgba(10,6,12,0.5)', '#fff', 0.18);
      [[0, -1, 0, -0.32], [0, 1, 0, 0.32], [-1, 0, -0.32, 0], [1, 0, 0.32, 0]].forEach(function (p) { line(g, p, '#fff', 0.13); });
      circ(g, 0, 0, 0.13, '#ffd23f');
    },
    race: function (g) {                                      // דגל משובץ מתנפנף
      line(g, [-0.78, -0.92, -0.78, 0.95], '#fff', 0.15); var C = 5, R = 4, x0 = -0.7, w = 1.64, h = 1.14, y0 = -0.86;
      function Y(u) { return Math.sin(u * 5.4) * 0.1; }
      for (var y = 0; y < R; y++) for (var x = 0; x < C; x++) { var a = x / C, b = (x + 1) / C; poly(g, [x0 + a * w, y0 + y * h / R + Y(a), x0 + b * w + 0.01, y0 + y * h / R + Y(b), x0 + b * w + 0.01, y0 + (y + 1) * h / R + Y(b) + 0.01, x0 + a * w, y0 + (y + 1) * h / R + Y(a) + 0.01], (x + y) % 2 ? '#17120a' : '#fff'); }
    },
  };
  function icon(g, id, x, y, s, shadow) {
    g.save(); g.translate(x, y); g.scale(s, s); if (shadow) { g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = s * 0.16; g.shadowOffsetY = s * 0.07; }
    var c = document.createElement('canvas'), n = Math.max(8, Math.ceil(s * 2.4)); c.width = c.height = n; var q = c.getContext('2d'); q.translate(n / 2, n / 2); q.scale(s, s); (ICON[id] || ICON.aim)(q);      // קודם לצד, כדי שהצל יהיה אחד לכל הציור
    g.drawImage(c, -n / 2 / s, -n / 2 / s, n / s, n / s); g.restore();
  }
  // הגופנים של האתר: עברית ב-Heebo, אנגלית ומספרים ב-Unbounded (רחב, אז קצת קטן יותר)
  function font(s, px) { return /[\u0590-\u05ff]/.test(s) ? '900 ' + px.toFixed(1) + 'px Heebo, Arial, sans-serif' : '800 ' + (px * 0.8).toFixed(1) + 'px Unbounded, Heebo, sans-serif'; }
  function grad(g, r0, r1, a) { var q = g.createRadialGradient(0, 0, r0, 0, 0, r1); a.forEach(function (s) { q.addColorStop(s[0], s[1]); }); return q; }
  function lin(g, y0, y1, a) { var q = g.createLinearGradient(0, y0, 0, y1); a.forEach(function (s) { q.addColorStop(s[0], s[1]); }); return q; }
  function mixc(a, b, k) { function p(h, i) { return parseInt(h.slice(i, i + 2), 16); } return 'rgb(' + [1, 3, 5].map(function (i) { return Math.round(p(a, i) + (p(b, i) - p(a, i)) * k); }).join() + ')'; }

  /* ── הפנים של הגלגל: הפלחים, הציורים והשמות. מצוירים פעם אחת לתמונה, ואחר כך רק מסובבים אותה ── */
  function face(list, labels, R) {
    var D = Math.ceil(R * 2), cv = document.createElement('canvas'); cv.width = cv.height = D; var g = cv.getContext('2d'), n = list.length, seg = TAU / n; g.translate(D / 2, D / 2);
    list.forEach(function (id, i) {
      var c = COL[id] || ANY, a = i * seg - Math.PI / 2;
      g.beginPath(); if (n > 1) g.moveTo(0, 0); g.arc(0, 0, R, a, a + seg); g.closePath(); g.fillStyle = grad(g, R * 0.14, R, [[0, c[0]], [0.3, mixc(c[0], c[1], 0.12)], [0.74, mixc(c[0], c[1], 0.78)], [1, c[1]]]); g.fill();
      g.save(); g.clip(); g.rotate(i * seg + seg / 2); g.translate(0, -R * 0.74); g.fillStyle = grad(g, 0, R * 0.42, [[0, 'rgba(255,255,255,0.26)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-R, -R, R * 2, R * 2); g.restore();      // אור רך מאחורי הציור
      g.lineWidth = R * 0.02; g.strokeStyle = c[2]; g.globalAlpha = 0.55; g.beginPath(); g.arc(0, 0, R * 0.985, a, a + seg); g.stroke(); g.globalAlpha = 1;
    });
    if (n > 1) for (var j = 0; j < n; j++) { g.save(); g.rotate(j * seg); g.fillStyle = 'rgba(6,4,14,0.55)'; g.fillRect(-R * 0.008, -R, R * 0.016, R); g.restore(); }
    list.forEach(function (id, i) {
      g.save(); g.rotate(i * seg + seg / 2);
      icon(g, id, 0, -R * 0.745, R * (n > 6 ? 0.13 : n > 3 ? 0.145 : 0.17), true);
      var words = String(labels[id] || id).split(' '), px = R * (n > 6 ? 0.084 : 0.094), max = 2 * R * 0.5 * Math.tan(Math.min(1.2, seg / 2)) * 0.9; if (words.length > 2) words = [words.slice(0, -1).join(' '), words[words.length - 1]];
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      words.forEach(function (w, k) { g.font = font(w, px); var y = -R * 0.545 + k * px * 1.02, q = Math.min(1, max / g.measureText(w).width); g.save(); g.translate(0, y); g.scale(q, q); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = px * 0.22; g.shadowOffsetY = px * 0.06; g.fillStyle = '#fff'; g.fillText(w, 0, 0); g.restore(); });
      g.restore();
    });
    // המסגרת מצלה פנימה
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = grad(g, R * 0.9, R, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.42)']]); g.fill();
    return cv;
  }

  /* ── מה שלא משתנה מצויר פעם אחת לתמונות: המסגרת עם הזוהר, הלוגו, המחוג והרקע. בזמן הסיבוב רק מניחים אותן, כדי שהגלגל יישאר חלק גם כשהמשחק נטען מאחוריו ── */
  function part(w, h, fn) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); var g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); fn(g, c.width, c.height); return c; }
  function put(g, c, x, y) { g.drawImage(c, x - c.width / 2, y - c.height / 2); }
  function frame(U, R, RO, acc, glow) {
    return part(RO * 2 + U * 0.26, RO * 2 + U * 0.26, function (g) {
      var r1 = RO + U * 0.125; g.fillStyle = grad(g, RO * 0.97, r1, [[0, glow], [1, 'rgba(0,0,0,0)']]); g.globalAlpha = 0.62; g.beginPath(); g.arc(0, 0, r1, 0, TAU); g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.arc(0, 0, RO, 0, TAU); g.fillStyle = lin(g, -RO, RO, [[0, '#4a3b78'], [0.28, '#241a45'], [0.72, '#150e2c'], [1, '#372a60']]); g.fill(); g.lineWidth = U * 0.0055; g.strokeStyle = acc; g.stroke();
      g.lineWidth = U * 0.002; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(0, 0, RO + U * 0.0035, 0, TAU); g.stroke();
    });
  }
  function hub(R, U, acc) {
    var hr = R * 0.2; return part(hr * 2.8, hr * 2.8, function (g) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = U * 0.03; g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fillStyle = '#0d0a16'; g.fill(); g.restore();
      g.lineWidth = hr * 0.11; g.strokeStyle = lin(g, -hr, hr, [[0, '#ffffff'], [0.4, acc], [1, acc]]); g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.stroke();
      if (logo) { var k = hr * 1.12 / 126; g.scale(k, k); g.translate(-63, -32); g.fillStyle = '#fff'; g.fill(logo); }
    });
  }
  // המחוג. הציר שלו באמצע התמונה
  function hand(U) {
    var pw = U * 0.032, pl = U * 0.09; return part(U * 0.3, U * 0.3, function (g) {
      function shape() { g.beginPath(); g.moveTo(-pw, -U * 0.012); g.arc(0, -U * 0.012, pw, Math.PI, 0); g.quadraticCurveTo(pw * 0.7, pl * 0.45, 0, pl); g.quadraticCurveTo(-pw * 0.7, pl * 0.45, -pw, -U * 0.012); g.closePath(); }
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = U * 0.02; g.shadowOffsetY = U * 0.006; shape(); g.fillStyle = lin(g, -pw, pl, [[0, '#fff3c4'], [0.35, '#ffd23f'], [1, '#e08a0c']]); g.fill(); g.shadowColor = 'transparent';
      g.lineWidth = U * 0.005; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#5b3a00'; g.beginPath(); g.arc(0, -U * 0.012, pw * 0.36, 0, TAU); g.fill();
    });
  }
  // הכרטיס של המשחק שיצא: תמונה אמיתית מהמשחק, מסגרת לבנה וזוהר בצבע שלו
  function prize(id, w, U) {
    var h = w * 0.625, im = pics[id], c = COL[id] || ANY, m = U * 0.12, r = w * 0.06; return part(w + m * 2, h + m * 2, function (g) {
      g.save(); g.shadowColor = c[1]; g.shadowBlur = U * 0.09; box(g, -w / 2, -h / 2, w, h, r, '#fff'); g.restore(); box(g, -w / 2, -h / 2, w, h, r, '#fff'); var b = U * 0.009; box(g, -w / 2 + b, -h / 2 + b, w - b * 2, h - b * 2, r * 0.82, grad(g, 0, w * 0.6, [[0, c[1]], [1, c[0]]]));
      if (im && im.naturalWidth) { g.save(); g.clip(); g.drawImage(im, -w / 2, -h / 2, w, h); g.fillStyle = lin(g, 0, h / 2, [[0, 'rgba(6,4,14,0)'], [1, 'rgba(6,4,14,0.62)']]); g.fillRect(-w / 2, 0, w, h / 2); g.restore(); } else icon(g, id, 0, -h * 0.05, h * 0.36, true);
    });
  }
  function plaque(s, id, U, max) {
    var c = COL[id] || ANY, fs = U * 0.098, q = document.createElement('canvas').getContext('2d'); q.font = font(s, fs); var tw = q.measureText(s).width; if (tw > max - fs * 1.4) { fs *= (max - fs * 1.4) / tw; q.font = font(s, fs); tw = q.measureText(s).width; }
    var w = tw + fs * 1.4, h = fs * 1.6; return part(w + U * 0.14, h + U * 0.14, function (g) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = U * 0.045; g.shadowOffsetY = U * 0.01; box(g, -w / 2, -h / 2, w, h, h / 2, '#fff'); g.restore();
      var b = U * 0.0085, m = g.createLinearGradient(-w / 2, 0, w / 2, 0); m.addColorStop(0, mixc(c[0], c[1], 0.45)); m.addColorStop(0.5, c[1]); m.addColorStop(1, mixc(c[0], c[1], 0.45)); box(g, -w / 2 + b, -h / 2 + b, w - b * 2, h - b * 2, h / 2 - b, m);
      g.font = font(s, fs); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[\u0590-\u05ff]/.test(s) ? 'rtl' : 'ltr'; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = fs * 0.14; g.shadowOffsetY = fs * 0.04; g.fillStyle = '#fff'; g.fillText(s, 0, fs * 0.05);
    });
  }

  var cache = new WeakMap(), logo = typeof Path2D !== 'undefined' ? new Path2D(LOGO) : null, pics = {};
  function fit(cv) { var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return { w: w, h: h, d: d }; }
  // הכנה מראש: התמונות האמיתיות של המשחקים (בלעדיהן מופיע הציור)
  function load() { Object.keys(COL).forEach(function (id) { if (pics[id]) return; var i = pics[id] = new Image(); i.src = new URL('img/g-' + id + '.webp', document.baseURI).href; if (i.decode) i.decode().catch(function () {}); }); }

  /* איפה הגלגל בזמן t: ang זווית, v מהירות (רדיאנים בשנייה), peg כמה יתדות עברו, bend כמה המחוג כפוף.
     מתיחה קטנה לאחור, ואז סיבוב שנרגע ונעצר על המשחק שהשרת בחר */
  function at(n, idx, seed, t) {
    var seg = TAU / n, off = ((seed % 1000) / 1000 - 0.5) * seg * 0.62, fin = TAU * 7 - (idx + 0.5) * seg + off, W0 = -0.2, x = clamp((t - 420) / (SPIN_MS - 420), 0, 1), run = t >= 420 && t <= SPIN_MS, u = Math.max(0, (t - SPIN_MS) / 1000);
    var ang = t < 420 ? W0 * Math.sin(clamp(t / 420, 0, 1) * Math.PI / 2) : W0 + (fin - W0) * (1 - Math.pow(1 - x, 3.7)), speed = run ? Math.pow(1 - x, 2.7) : 0, ps = TAU / (n * Math.max(1, Math.ceil(16 / n))), fr = ((ang / ps) % 1 + 1) % 1;
    return { seg: seg, ang: ang, speed: speed, v: run ? (fin - W0) * 3.7 * speed / (SPIN_MS - 420) * 1000 : 0, ps: ps, peg: Math.floor(ang / ps),
      bend: !run ? Math.exp(-u * 10) * Math.sin(u * 30) * 0.1 : speed > 0.25 ? 0.34 + Math.sin(t * 0.09) * 0.07 : Math.max(0, 1 - fr / 0.42) * 0.36 * Math.min(1, 0.45 + speed * 3) };
  }

  var SM = [0.09, 0.32];
  function smear(img, span) { return part(img.width, img.height, function (g) { for (var i = 0, n = 20; i < n; i++) { g.save(); g.globalAlpha = 1 / (i + 1); g.rotate(-span * i / (n - 1)); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore(); } }); }
  function build(cv, key, list, labels, pick, W, H, U, R, RO) {
    var st = getComputedStyle(cv), acc = (st.getPropertyValue('--acc') || '').trim() || '#a877ff', pc = COL[pick] || ANY, cx = W / 2, cy = H / 2 + U * 0.022, far = Math.hypot(W, H) / 2; load();
    function bg(a, b, k) { return part(W, H, function (g) { g.translate(0, cy - H / 2); g.fillStyle = '#07070c'; g.fillRect(-cx, -cy, W, H); g.fillStyle = grad(g, R * 0.4, far * 1.1, [[0, a], [k, b], [1, '#07070c']]); g.fillRect(-cx, -cy, W, H); }); }
    var img = face(list, labels, R); return { key: key, acc: acc, img: img, sm: [smear(img, SM[0]), smear(img, SM[1])], ring: frame(U, R, RO, acc, acc), ringW: frame(U, R, RO, '#ffffff', pc[1]), hub: hub(R, U, acc), hand: hand(U), bg: bg('#33206e', '#150d30', 0.5), bgW: bg(mixc(pc[0], pc[1], 0.6), mixc('#120b26', pc[0], 0.62), 0.55), prize: null, plaque: null };
  }

  function draw(cv, list, pick, seed, t, labels) {
    var f = fit(cv), g = cv.getContext('2d'), W = f.w, H = f.h, U = Math.min(W, H), n = list.length; if (!n) return 0;
    var R = U * 0.4, RO = U * 0.452, cx = W / 2, cy = H / 2 + U * 0.022, seg = TAU / n, idx = Math.max(0, list.indexOf(pick)), key = list.join() + pick + W + 'x' + H + (document.fonts && document.fonts.status);
    var F = cache.get(cv); if (!F || F.key !== key) { F = build(cv, key, list, labels, pick, W, H, U, R, RO); cache.set(cv, F); }
    var M = at(n, idx, seed, t), ang = M.ang, u = (t - SPIN_MS) / 1000, won = u > 0, pc = COL[pick] || ANY, s = t / 1000, i, a, k, far = Math.hypot(W, H) / 2;

    /* ── רקע: זוהר, קרניים שמסתובבות לאט, ונקודות אור ── */
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(F.bg, 0, 0); if (won) { g.globalAlpha = clamp(u * 2.2, 0, 1) * 0.8; g.drawImage(F.bgW, 0, 0); g.globalAlpha = 1; }
    g.save(); g.translate(cx, cy);
    g.save(); g.rotate(s * 0.1); g.fillStyle = grad(g, R, far * 1.05, [[0, 'rgba(255,255,255,' + (won ? 0.16 : 0.06) + ')'], [1, 'rgba(255,255,255,0)']]); g.beginPath();
    for (i = 0; i < 14; i++) { a = i / 14 * TAU; g.moveTo(0, 0); g.arc(0, 0, far * 1.05, a, a + 0.17); g.closePath(); } g.fill(); g.restore();
    for (i = 0; i < 34; i++) { var px = (hash(i, 1) - 0.5) * W, py = ((hash(i, 2) + 1 - (s * (0.02 + hash(i, 3) * 0.03)) % 1) % 1 - 0.5) * H; g.globalAlpha = 0.14 + 0.34 * Math.abs(Math.sin(s * 1.3 + i)); g.fillStyle = i % 3 ? F.acc : '#ffffff'; g.beginPath(); g.arc(px, py, U * (0.0016 + hash(i, 4) * 0.0026), 0, TAU); g.fill(); }
    g.globalAlpha = 1;

    /* ── הגלגל: קופץ פנימה בהתחלה, רועד קצת כשנעצר ── */
    var pop = 0.82 + 0.18 * back(t / 520), shake = won ? Math.exp(-u * 9) * Math.sin(u * 60) * U * 0.006 : 0; g.translate(shake, 0); g.scale(pop, pop);
    put(g, F.ring, 0, 0); if (won) { g.globalAlpha = clamp(u * 4, 0, 1); put(g, F.ringW, 0, 0); g.globalAlpha = 1; }
    // כשהוא מהיר: מריחה של תנועה (שתי תמונות מרוחות מוכנות מראש, ועוברים ביניהן לפי המהירות), במקום ציורים שמהבהבים
    var span = Math.min(M.v / 105, SM[1]), lo = span < SM[0] ? F.img : F.sm[0], hi = span < SM[0] ? F.sm[0] : F.sm[1]; k = span < SM[0] ? span / SM[0] : (span - SM[0]) / (SM[1] - SM[0]);
    g.save(); g.rotate(ang); g.drawImage(lo, -R, -R, R * 2, R * 2); if (k > 0.01) { g.globalAlpha = k; g.drawImage(hi, -R, -R, R * 2, R * 2); } g.restore();
    if (won) {                                                  // כולם מחשיכים, והפלח שיצא גדל החוצה
      k = ease3(u / 0.35); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = 'rgba(6,4,14,' + 0.72 * k + ')'; g.fill();
      if (n > 1) { var z = 1 + 0.06 * back(u / 0.4); a = idx * seg - Math.PI / 2; g.save(); g.rotate(ang); g.scale(z, z); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a, a + seg); g.closePath(); g.save(); g.clip(); g.drawImage(F.img, -R, -R, R * 2, R * 2); g.restore(); g.lineWidth = U * 0.008; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); g.restore(); }
    }
    g.lineWidth = U * 0.007; g.strokeStyle = won ? 'rgba(255,255,255,0.4)' : F.acc; g.beginPath(); g.arc(0, 0, R + U * 0.002, 0, TAU); g.stroke();

    /* ── נורות על המסגרת: רצות בסיבוב, מהבהבות כולן ביחד כשיצא משחק ── */
    var B = 28, RB = (R + RO) / 2, run = s * 10;
    for (i = 0; i < B; i++) { a = i / B * TAU; var on = won ? (Math.floor(u * 7) % 2 ? i % 2 : 1 - i % 2) : Math.max(0, 1 - ((i - run) % 7 + 7) % 7 / 4) * 0.85 + 0.22, x = Math.cos(a) * RB, y = Math.sin(a) * RB;
      g.globalAlpha = on * 0.34; g.fillStyle = won ? '#fff' : F.acc; g.beginPath(); g.arc(x, y, U * 0.0175, 0, TAU); g.fill(); g.globalAlpha = 0.25 + 0.75 * clamp(on, 0, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, U * 0.0068, 0, TAU); g.fill(); }
    g.globalAlpha = 1;

    /* ── יתדות על השפה, והמחוג שנתקע בהן ── */
    var ps = M.ps, P = Math.round(TAU / ps);
    g.fillStyle = '#fff'; g.beginPath(); for (i = 0; i < P; i++) { a = i * ps - Math.PI / 2 + ang; x = Math.cos(a) * R * 0.985; y = Math.sin(a) * R * 0.985; g.moveTo(x + U * 0.0058, y); g.arc(x, y, U * 0.0058, 0, TAU); } g.fill();
    g.save(); g.translate(0, -RO - U * 0.006); g.rotate(-M.bend); put(g, F.hand, 0, 0); g.restore();
    put(g, F.hub, 0, 0);

    /* ── המשחק שיצא: תמונה שלו קופצת מהאמצע, ומתחתיה השם ── */
    if (won) {
      if (!F.prize) F.prize = prize(pick, R * 1.42, U); if (!F.plaque) F.plaque = plaque(String(labels[pick] || pick), pick, U, Math.min(W / pop * 0.94, U * 1.5));
      var kp = u > 0.2 ? back((u - 0.2) / 0.45) : 0, kn = u > 0.48 ? back((u - 0.48) / 0.4) : 0, py2 = -R * 0.04;
      if (kp > 0) { g.save(); g.translate(0, py2); g.scale(kp, kp); g.rotate((1 - Math.min(1, kp)) * -0.25); put(g, F.prize, 0, 0); g.restore(); }
      if (kn > 0) { g.save(); g.translate(0, py2 + R * 0.55); g.scale(kn, kn); put(g, F.plaque, 0, 0); g.restore(); }
      /* ── הבזק וניצוצות ברגע שנעצר ── */
      if (u < 0.3) { g.globalAlpha = (1 - u / 0.3) * 0.5; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, RO, 0, TAU); g.fill(); }
      if (u < 0.8) { k = ease3(u / 0.8); g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = U * 0.02 * (1 - k); g.beginPath(); g.arc(0, 0, RO * (1 + k * 0.55), 0, TAU); g.stroke(); }
      for (i = 0; i < 90; i++) { var life = 0.9 + hash(i, 7) * 1.1; if (u > life) continue; a = hash(i, 5) * TAU; var v = U * (0.35 + hash(i, 6) * 0.75), q = (1 - Math.exp(-2.4 * u)) / 2.4, X = Math.cos(a) * (RO * 0.9 + v * q), Y = Math.sin(a) * (RO * 0.9 + v * q) + U * 0.42 * u * u; g.globalAlpha = 1 - u / life; g.fillStyle = ['#ffd23f', '#fff', pc[1], pc[2], '#fff'][i % 5]; g.save(); g.translate(X, Y); g.rotate(u * 7 * (hash(i, 8) - 0.5) * 2 + i); g.scale(1, Math.cos(u * 9 + i)); g.fillRect(-U * 0.008, -U * 0.005, U * 0.016, U * 0.01); g.restore(); }
      g.globalAlpha = 1;
    } else if (t > SPIN_MS - 1500 && (!F.prize || !F.plaque)) {      // מוכן רגע לפני שהוא נעצר, כל חלק בתמונה אחרת
      if (!F.prize) F.prize = prize(pick, R * 1.42, U); else F.plaque = plaque(String(labels[pick] || pick), pick, U, Math.min(W * 0.94, U * 1.5));
    }
    g.restore();
    return M.peg;
  }
  /* הכנה בזמן ההמתנה לקרב: טוען את התמונות, ומצייר את הגלגל פעם אחת על קנבס כמעט שקוף.
     הציור הראשון של כל צורה עוצר את כרטיס המסך לרגע, וכך זה קורה כשהמסך עומד ולא כשהגלגל מתחיל */
  var warmed = false;
  function warm() {
    load(); if (warmed || !document.body) return; warmed = true;
    var cv = document.createElement('canvas'), L = Object.keys(COL), T = [100, 900, 3000, 5700, 5900, 6100, 6500, 7300], i = 0; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;opacity:.004;pointer-events:none;z-index:1'; document.body.appendChild(cv);
    (function go() { if (i >= T.length) { cv.remove(); return; } try { draw(cv, L, 'aim', 7, T[i++], window.Duel && window.Duel.labels || {}); } catch (e) { cv.remove(); return; } setTimeout(go, 110); })();
  }
  window.DuelWheel = { draw: draw, at: at, warm: warm, SPIN_MS: SPIN_MS, icon: icon, colors: COL };
})();
