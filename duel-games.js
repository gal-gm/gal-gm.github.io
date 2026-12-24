/* ============================================================
   משחקי ה-1v1 (duel.html, השכבה ב-OBS): הגלגל, החיבור לחדר המשחק, וכל משחק.
   השרת (galgm-arena) מריץ את המשחק. הדפדפן רק מצייר את מה שהשרת שולח ושולח את הלחיצות.
   GalGM = host (הצבע של האתר), הצופה = guest (ורוד). כל שחקן רואה את עצמו למטה. צופים רואים את GalGM למטה.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var ARENA = LOCAL ? 'ws://' + location.host + '/arena' : 'wss://galgm-arena.gal-m1521.workers.dev';
  var WHEEL_MS = 8200, AIM_MS = 15000;
  var LABELS = { c4: 'ארבע בשורה', aim: 'GALGAIM 15', pong: 'פונג', cycles: 'אופנועי אור', hockey: 'הוקי אוויר', blocks: 'בלוקים נופלים', sniper: 'סנייפר', race: 'מירוץ' };
  var GUEST = '#ff4d8d';

  function css(name, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }
  // GALGAIM: הדף הישן השאיר מקום לפס הגלילה. שומרים על אותו רוחב בדיוק, כדי שהמטרות יישארו באותו גודל
  function sbw() { document.documentElement.classList.add('is-aim'); var d = document.createElement('div'); d.style.cssText = 'position:absolute;top:-99px;width:60px;height:60px;overflow:scroll;scrollbar-width:auto;scrollbar-color:#000 #fff'; document.body.appendChild(d); document.documentElement.style.setProperty('--sbw', d.offsetWidth - d.clientWidth + 'px'); d.remove(); return ''; }
  function guestCol() { return /^(pink|red)$/.test(document.documentElement.getAttribute('data-theme') || '') ? '#2fd4ff' : GUEST; }      // באתר ורוד או אדום היריב תכלת, שלא יתבלבלו
  function colors() { return { host: css('--acc', '#a877ff'), guest: guestCol(), ink: '#f5f5f0', mute: 'rgba(245,245,240,0.55)', line: 'rgba(255,255,255,0.12)', bg: '#0b0b0f' }; }
  function rng(seed) {                         // אותו רצף כמו בשרת (_arena/core.js)
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fitCanvas(cv) {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: w, h: h, dpr: dpr };
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // המקש לפי המקום שלו במקלדת, לא לפי האות: ככה WASD עובד גם כשהמקלדת בעברית
  function key(e) {
    var c = e.code || '', m = /^(?:Key|Digit|Numpad)([A-Z0-9])$/.exec(c);
    if (m) return m[1].toLowerCase();
    if (c === 'Space') return 'space';
    if (/^Shift/.test(c)) return 'shift';
    if (/^(Arrow|Enter|Minus|Equal|Bracket|NumpadAdd|NumpadSubtract)/.test(c)) return c.toLowerCase();
    var k = String(e.key || '').toLowerCase(); return k === ' ' ? 'space' : k;
  }
  /* עכבר של משחק יריות: לחיצה נועלת אותו, ואחר כך cb.move(dx, dy) / cb.down(כפתור) / cb.up(כפתור).
     הדפדפן לא מרשה לנעול? מכוונים בהזזת העכבר מעל המשחק. מקשי - ו-+ משנים רגישות (נשמר). cb.sens = רגישות עם ממיר (סנייפר). */
  function mouseLook(cv, cb) {
    var locked = false, free = false, skip = 0, k = 1, msgAt = -1e9;
    try { var v = parseFloat(localStorage.getItem('gmDuelSens')); if (v >= 0.1 && v <= 10) k = v; } catch (e) {}
    function change() { var was = locked; locked = document.pointerLockElement === cv; if (was && !locked && cb.lost) cb.lost(); skip = 2; }
    function ask(raw) {
      try {
        var p = raw ? cv.requestPointerLock({ unadjustedMovement: true }) : cv.requestPointerLock();
        if (p && p.catch) p.catch(function (e) { if (raw && e && e.name === 'NotSupportedError') ask(false); else if (e && e.name !== 'SecurityError') setTimeout(function () { if (!locked) free = true; }, 300); });
      } catch (e) { free = true; }
    }
    function move(e) {
      if (!locked && !(free && e.target === cv)) return;
      if (skip > 0) { skip--; return; }
      if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) cb.move(e.movementX, e.movementY);      // קפיצות ענק: באג ידוע של הדפדפן
    }
    function down(e) { e.preventDefault(); if (!locked && !free) { if (cv.requestPointerLock) ask(true); else free = true; return; } cb.down(e.button); }
    function up(e) { if (cb.up) cb.up(e.button); }
    function menu(e) { e.preventDefault(); }
    function keys(e) {
      var c = key(e), d = /^(equal|numpadadd|bracketright)$/.test(c) ? 1.1 : /^(minus|numpadsubtract|bracketleft)$/.test(c) ? 1 / 1.1 : 0; if (!d || e.ctrlKey || e.metaKey) return;
      msgAt = performance.now(); if (cb.sens) { cb.sens.step(d > 1 ? 1 : -1); return; }
      k = Math.max(0.1, Math.min(10, k * d)); try { localStorage.setItem('gmDuelSens', k.toFixed(3)); } catch (er) {}
    }
    document.addEventListener('pointerlockchange', change); document.addEventListener('mousemove', move); cv.addEventListener('mousedown', down);
    window.addEventListener('mouseup', up); cv.addEventListener('contextmenu', menu); window.addEventListener('keydown', keys);
    return {
      on: function () { return locked || free; }, sens: function () { return k; },
      hint: function (g, W, H, dpr, txt, off) {                 // "לוחצים כדי לנעול", והודעה קצרה כשמשנים רגישות
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (!off && !locked && !free) {
          g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, H * 0.62, W, 78 * dpr); g.fillStyle = '#fff';
          var px = 17 * dpr; g.font = '800 ' + px + 'px Heebo, Arial, sans-serif'; while (g.measureText(txt).width > W * 0.94 && px > 8) { px *= 0.93; g.font = '800 ' + px + 'px Heebo, Arial, sans-serif'; }
          g.fillText(txt, W / 2, H * 0.62 + 28 * dpr); g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 ' + px * 0.8 + 'px Heebo, Arial, sans-serif'; g.fillText(cb.sens ? 'הרגישות שלך: ' + cb.sens.text() + ' · מקשי - ו-+ משנים אותה' : 'מקשי - ו-+ משנים את הרגישות', W / 2, H * 0.62 + 54 * dpr);
        }
        var a = 1 - (performance.now() - msgAt - 900) / 400; if (a <= 0) return;
        g.globalAlpha = Math.min(1, a); g.font = '800 ' + 18 * dpr + 'px Heebo, Arial, sans-serif'; g.fillStyle = 'rgba(0,0,0,0.7)'; var say = 'רגישות ' + (cb.sens ? cb.sens.text() : k.toFixed(2)), sw = Math.max(160 * dpr, g.measureText(say).width + 44 * dpr); rrect(g, W / 2 - sw / 2, H * 0.2, sw, 38 * dpr, 19 * dpr); g.fill();
        g.fillStyle = '#fff'; g.fillText(say, W / 2, H * 0.2 + 19 * dpr); g.globalAlpha = 1;
      },
      destroy: function () {
        document.removeEventListener('pointerlockchange', change); document.removeEventListener('mousemove', move); cv.removeEventListener('mousedown', down);
        window.removeEventListener('mouseup', up); cv.removeEventListener('contextmenu', menu); window.removeEventListener('keydown', keys);
        if (document.pointerLockElement === cv && document.exitPointerLock) document.exitPointerLock();
      },
    };
  }

  /* ── רגישות העכבר בסנייפר = הרגישות של ה-FPS ב-GALGAIM. משנים שם, והסנייפר לוקח משם לבד: מהדפדפן הזה, ואם אין, מהחשבון (auth.js, sens).
     מי שלא הגדיר כלום מקבל את ההתחלה של GALGAIM. אפשר לשנות גם כאן, עם אותו ממיר: זה נשמר בנפרד (gmSnipeSens), לא נוגע ב-GALGAIM,
     ומחזיק עד הפעם הבאה שמשנים ב-GALGAIM (from = מה היה שם כששינו כאן).
     המספרים = מעלות לכל ספירת עכבר, ליחידת רגישות אחת (כמו ב-aim.js), וכמה ספרות אחרי הנקודה ── */
  var SENS = [['valorant', 'Valorant', 0.07, 3], ['cs2', 'CS2', 0.022, 2], ['fortnite', 'Fortnite', 0.005555, 1], ['overwatch', 'Overwatch 2', 0.0066, 2], ['apex', 'Apex Legends', 0.022, 2], ['r6', 'Rainbow Six Siege', 0.00572958, 2], ['deadlock', 'Deadlock', 0.044, 2]];
  var snSens = (function () {
    var D = 180 / Math.PI, BASE = 0.0023, cur = null, subs = [];                     // BASE = הרגישות שהייתה פעם בסנייפר
    function of(id) { for (var i = 0; i < SENS.length; i++) if (SENS[i][0] === id) return SENS[i]; return null; }
    function num(v, g) { var p = Math.pow(10, g[3]); return Math.max(1, Math.round(v * p)) / p; }
    function lim(r) { return Math.max(0.0001, Math.min(0.035, r)); }
    function clean(o) { var g = o && of(o.game), s = o && +o.sens; return g && s > 0 && s < 1e4 ? { game: g[0], sens: s, rad: lim(o.rad > 0 && Math.abs(o.rad * D / (s * g[2]) - 1) < 0.2 ? +o.rad : s * g[2] / D), from: o.from } : null; }
    function read(key) { try { return clean(JSON.parse(localStorage.getItem(key) || 'null')); } catch (e) { return null; } }
    function aim() { var u = window.GMAuth && window.GMAuth.cached && window.GMAuth.cached(); return read('gmAimFps') || clean(u && u.sens); }      // מה שהשחקן הגדיר ב-GALGAIM, או null
    function sig(a) { return a ? a.game + ' ' + a.sens : ''; }
    function get() {
      if (cur) return cur; var a = aim(), own = read('gmSnipeSens'), g = SENS[0], k = 1;
      if (own && (!a || own.from === sig(a))) return cur = own;
      if (a) { a.linked = true; return cur = a; }
      try { k = parseFloat(localStorage.getItem('gmDuelSens')); } catch (e) {}
      if (k >= 0.1 && k <= 10 && k !== 1) return cur = { game: g[0], sens: num(BASE * k * D / g[2], g), rad: BASE * k };      // לא הגדיר ב-GALGAIM, אבל כבר כיוון פעם עם - ו-+: נשאר עם מה שהיה לו
      return cur = clean({ game: g[0], sens: 0.4 });      // ההתחלה של GALGAIM
    }
    function tell() { subs = subs.filter(function (f) { return f() !== false; }); }
    function fresh() { cur = null; tell(); }
    function put(o) { o.from = sig(aim()); cur = o; try { localStorage.setItem('gmSnipeSens', JSON.stringify(o)); } catch (e) {} tell(); }
    window.addEventListener('storage', function (e) { if (!e.key || /^gm(AimFps|SnipeSens|User)$/.test(e.key)) fresh(); });      // שינו ב-GALGAIM בלשונית אחרת
    return {
      rad: function () { return get().rad; }, get: get,
      text: function () { var c = get(); return of(c.game)[1] + ' ' + c.sens + (c.game === 'fortnite' ? '%' : ''); },
      value: function (v) { var c = get(), g = of(c.game); if (v > 0 && v < 1e4) put({ game: c.game, sens: v, rad: lim(v * g[2] / D) }); },
      game: function (id) { var c = get(), g = of(id); if (g) put({ game: g[0], sens: num(c.rad * D / g[2], g), rad: c.rad }); },      // מחליפים משחק: אותה מהירות סיבוב, ביחידות של המשחק החדש
      step: function (d) { var c = get(), g = of(c.game), v = num(c.sens * (d > 0 ? 1.1 : 1 / 1.1), g), u = Math.pow(10, -g[3]); if (v === c.sens) v = Math.max(u, num(v + d * u, g)); this.value(v); },
      aim: function () { var a = aim(), c = get(); return a && (a.game !== c.game || Math.abs(a.rad / c.rad - 1) > 0.004) ? a : null; },      // יש ב-GALGAIM רגישות אחרת?
      useAim: function () { try { localStorage.removeItem('gmSnipeSens'); } catch (e) {} fresh(); },
      linked: function () { return !!get().linked; },      // הרגישות עכשיו היא זו של GALGAIM
      sync: function () { var A = window.GMAuth; if (A && A.session && A.session()) A.me(true).then(fresh); },      // החלון של ה-1v1 פתוח שעות: מביאים מהחשבון את מה שמוגדר עכשיו
      on: function (f) { subs.push(f); },
    };
  })();
  function sensUi(slim) {      // slim = לפני המשחק: מי שכבר הגדיר ב-GALGAIM רואה רק שורה אחת, ובלחיצה על "שינוי" נפתח הממיר
    var d = document.createElement('div'), typing = false; d.className = 'dg-sens';
    d.innerHTML = '<div class="dg-sens-z"><span>הרגישות שלך מ-GALGAIM</span><b dir="ltr"></b><button type="button" data-open>שינוי</button></div><span class="dg-sens-t">רגישות העכבר, כמו במשחק שלך</span><div class="dg-sens-r"><select aria-label="המשחק שלך">' + SENS.map(function (g) { return '<option value="' + g[0] + '">' + g[1] + '</option>'; }).join('') + '</select>' +
      '<div class="dg-sens-n"><button type="button" data-d="-1" aria-label="פחות רגיש">&minus;</button><input type="number" inputmode="decimal" min="0" step="any" aria-label="הרגישות במשחק הזה"><button type="button" data-d="1" aria-label="יותר רגיש">+</button></div></div>' +
      '<button class="dg-sens-a" type="button" hidden></button><span class="dg-sens-k">באמצע המשחק: מקשי <kbd>-</kbd> ו-<kbd>+</kbd></span>';
    var sel = d.querySelector('select'), inp = d.querySelector('input'), al = d.querySelector('.dg-sens-a');
    function paint() { if (paint.up && !d.isConnected) return false; paint.up = d.isConnected; var c = snSens.get(), a = snSens.aim(); sel.value = c.game; if (!typing) inp.value = c.sens; al.hidden = !a; if (a) al.textContent = 'כמו ב-GALGAIM (' + a.sens + ')';
      d.classList.toggle('is-slim', !!slim && snSens.linked()); d.querySelector('.dg-sens-z b').textContent = snSens.text(); }
    sel.addEventListener('change', function () { snSens.game(sel.value); });
    inp.addEventListener('input', function () { typing = true; snSens.value(parseFloat(inp.value)); });
    inp.addEventListener('blur', function () { typing = false; paint(); });
    d.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; typing = false; if (b.dataset.open !== undefined) { slim = false; paint(); } else if (b === al) snSens.useAim(); else snSens.step(+b.dataset.d); });
    d.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && e.target === inp) inp.blur(); });      // מה שמקלידים כאן לא מזיז את השחקן ולא לוחץ "אני מוכן"
    snSens.on(paint); paint(); return d;
  }

  /* ───────── ארבע בשורה ───────── */
  function C4(ctx) {
    var st = null, hover = -1, cv = ctx.canvas;
    function geo() {
      var f = fitCanvas(cv), cell = Math.min(f.w / 7.4, (f.h - 40 * f.dpr) / 6.6);
      return { f: f, cell: cell, x0: (f.w - cell * 7) / 2, y0: (f.h - cell * 6) / 2 + 14 * f.dpr };
    }
    function col(e) { var r = cv.getBoundingClientRect(), G = geo(), x = (e.clientX - r.left) * G.f.dpr; var c = Math.floor((x - G.x0) / G.cell); return c >= 0 && c < 7 ? c : -1; }
    function onMove(e) { hover = col(e); }
    function onDown(e) {
      if (!st || ctx.role === 'spec' || st.turn !== ctx.role || ctx.phase() !== 'play') return;
      var c = col(e); if (c >= 0) { ctx.send({ t: 'drop', col: c }); ctx.sfx('tap'); }
    }
    if (ctx.role !== 'spec') { cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown); }
    return {
      state: function (s) { if (st && s.last !== st.last && s.last >= 0) ctx.sfx('drop', { fall: 0.05 }); if (st && s.line && !st.line) ctx.sfx('line', { at: 0.4 }); st = s; },
      status: function () {
        if (!st || ctx.phase() !== 'play') return '';
        var left = Math.max(0, Math.ceil((st.dl - ctx.now()) / 1000));
        if (ctx.role === 'spec') return 'התור של \u2068' + ctx.names[st.turn] + '\u2069' + ' · ' + left;
        return (st.turn === ctx.role ? 'התור שלך' : 'התור של \u2068' + ctx.names[st.turn] + '\u2069') + ' · ' + left;
      },
      frame: function () {
        var G = geo(), g = cv.getContext('2d'), c = colors(), cell = G.cell;
        g.clearRect(0, 0, G.f.w, G.f.h);
        rrect(g, G.x0 - 8, G.y0 - 8, cell * 7 + 16, cell * 6 + 16, 18 * G.f.dpr); g.fillStyle = '#121218'; g.fill();
        g.strokeStyle = c.line; g.lineWidth = 2; g.stroke();
        var myTurn = st && st.turn === ctx.role && ctx.phase() === 'play';
        if (myTurn && hover >= 0) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(G.x0 + hover * cell, G.y0, cell, cell * 6); }
        var b = st ? st.b : '', line = st && st.line ? st.line : [];
        for (var r = 0; r < 6; r++) for (var k = 0; k < 7; k++) {
          var i = r * 7 + k, v = b.charAt(i), x = G.x0 + k * cell + cell / 2, y = G.y0 + r * cell + cell / 2;
          g.beginPath(); g.arc(x, y, cell * 0.38, 0, Math.PI * 2);
          g.fillStyle = v === '1' ? c.host : v === '2' ? c.guest : '#07070a'; g.fill();
          if (line.indexOf(i) >= 0) { g.lineWidth = 4 * G.f.dpr; g.strokeStyle = '#fff'; g.stroke(); }
          else if (st && i === st.last) { g.lineWidth = 2 * G.f.dpr; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke(); }
        }
        if (myTurn && hover >= 0) { g.beginPath(); g.arc(G.x0 + hover * cell + cell / 2, G.y0 - cell * 0.32, cell * 0.2, 0, Math.PI * 2); g.fillStyle = ctx.role === 'host' ? c.host : c.guest; g.fill(); }
      },
      destroy: function () { cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onDown); },
    };
  }

  /* ───────── השעון של השרת ─────────
     ההודעה שהגיעה הכי מהר בשניות האחרונות היא המדויקת ביותר, אז רשת שרועדת לא מזיזה את השעון קדימה ואחורה.
     jit = כמה ההודעות רועדות, rtt = כמה זמן לוקח להודעה ללכת לשרת ולחזור (במילישניות), echo = השעה לפי ההודעה האחרונה בלבד */
  // איפה הייתי בשניות האחרונות (למקרה שהחיבור ייפול). מי שעומד במקום לא ממלא את הרשימה, כדי שהדרך שלפני זה לא תימחק
  function remember(L, o) { var n = L.length, a = L[n - 1], b = L[n - 2]; if (b && a.x === o.x && a.y === o.y && a.z === o.z && b.x === o.x && b.y === o.y && b.z === o.z) { L[n - 1] = o; return; } L.push(o); if (n >= 120) L.shift(); }
  function netClock(offset, playing) {
    var c0 = Date.now() - performance.now(), fresh = true, offA = -1e15, offB = -1e15, offT = 0, jit = 0, echo = 0, echoAt = 0, rtt = 0, rts = [], pings = {}, pingN = 0;
    return {
      now: function () { return c0 + performance.now() + offset; },
      sync: function (srv) {
        var t = performance.now(), o = srv - c0 - t, b, d, late; if (t - offT > 5000) { offB = offA; offA = o; offT = t; } else if (o > offA) offA = o;
        b = Math.max(offA, offB); d = b - offset; offset = fresh || !playing() || Math.abs(d) > 300 ? b : offset + Math.max(-1, Math.min(1, d)); fresh = false;
        late = Math.min(120, b - o); jit += (late - jit) * (late > jit ? 0.3 : 0.02); echo = srv; echoAt = t;
      },
      reset: function () { fresh = true; offA = offB = -1e15; offT = 0; },
      ping: function () { pings[++pingN] = performance.now(); delete pings[pingN - 20]; return { t: 'ping', id: pingN }; },
      pong: function (id) { if (!pings[id]) return; rts.push(performance.now() - pings[id]); delete pings[id]; if (rts.length > 9) rts.shift(); var s = rts.slice().sort(function (a, b) { return a - b; }); rtt = s[s.length >> 1]; },
      pings: function () { return rts.length; }, rtt: function () { return rtt; }, jit: function () { return jit; }, echo: function () { return echo + performance.now() - echoAt; },
    };
  }

  /* ───────── תנועה חלקה של מי שמשחק במחשב אחר ─────────
     כל נקודה מגיעה עם השעה המדויקת שלה (לפי שעון השרת), ומציירים קצת אחורה בזמן, בדיוק בין נקודה לנקודה. כמה אחורה: נלמד מהרשת עצמה.
     מה שלא הגיע בזמן: ממשיכים באותה מהירות עד o.ahead מילישניות, וכשמתברר שזה לא היה מדויק גולשים לשם בלי לקפוץ.
     o = { ang: [אילו ערכים הם זוויות], ahead, soft: אחרי ahead מאטים בהדרגה במקום לעצור בבת אחת (מכונית), jump: איזה מרחק הוא כבר קפיצה אמיתית } */
  function trail(ctx, o) {
    var L = [], N = [], D = 90, need = 90, off = null, offT = 0, last = 0, ahead = o.ahead || 0, soft = o.soft || 0, ang = o.ang || [], jump = o.jump || 1e9;
    function dif(i, a, b) { return ang.indexOf(i) < 0 ? a - b : Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
    function far(x) { var m = ahead + 40; return x <= m ? x : soft ? m + soft * (1 - Math.exp((m - x) / soft)) : m; }
    function raw(q) {
      var n = L.length, i = n - 1, a, b, u; if (!n) return null; while (i > 0 && L[i].t > q) i--;
      a = L[i]; b = L[i + 1]; if (!b) { b = a; for (a = L[--i]; i > 0 && b.t - a.t < 40; ) a = L[--i]; if (!a || b.t - a.t > 200) return b.v.slice(); u = 1 + far(q - b.t) / (b.t - a.t); } else u = Math.max(0, (q - a.t) / (b.t - a.t));
      var r = a.v.map(function (x, j) { return x + dif(j, b.v[j], x) * u; }), h = q > b.t + ahead + 40 ? 0 : 1000 / (b.t - a.t); r.vx = (b.v[0] - a.v[0]) * h; r.vy = (b.v[1] - a.v[1]) * h; return r;
    }
    return {
      clear: function () { L = []; off = null; },
      size: function () { return L.length; },
      add: function (ts, v) {
        var t = performance.now(), n = L[L.length - 1], q = ctx.now() - D, was; if (n && ts <= n.t + 0.5) return;
        if (n && Math.hypot(v[0] - n.v[0], v[1] - n.v[1]) > jump) { L = []; off = null; n = null; }
        if (n) { N.push(Math.min(400, ctx.now() - n.t)); if (N.length > 64) N.shift(); var s = N.slice().sort(function (a, b) { return a - b; }); need = s[Math.floor((s.length - 1) * 0.92)] + 4; }
        was = n ? raw(q) : null; L.push({ t: ts, v: v }); if (L.length > 24) L.shift();
        if (was) { var is = raw(q), k = off ? Math.exp(-(t - offT) / 80) : 0, p = off; off = was.map(function (x, i) { return dif(i, x, is[i]) + (p ? p[i] * k : 0); }); offT = t; }
      },
      at: function () {                                       // איפה הוא עכשיו. t = מאיזה רגע זה (שעון השרת)
        var t = performance.now(), d = Math.min(100, t - last), v; last = t; D += Math.max(-0.03 * d, Math.min(0.2 * d, Math.max(0, need - ahead) - D)); v = raw(ctx.now() - D); if (!v) return null;
        if (off) { var k = Math.exp(-(t - offT) / 80); if (k < 0.01) off = null; else for (var i = 0; i < v.length; i++) v[i] += off[i] * k; }
        v.t = ctx.now() - D; return v;
      },
      delay: function () { return D; },
    };
  }

  /* ───────── פונג ───────── */
  var PS = window.DuelShared || {}, PG = PS.PG || {};      // דף המודים טוען את הקובץ הזה רק בשביל השמות והציורים של המשחקים, בלי duel-shared.js
  /* הצד של השחקן, משותף לגרסה השטוחה ולתלת-ממד: תנועה, עוצמת המכה, צלילים, ואיפה הכדור עכשיו.
     מכה חזקה: תנועה מהירה קדימה (או W / חץ למעלה / רווח) בזמן הפגיעה. תנועה הצידה מסובבת את הכדור. fx = { pad, wall, point }
     השרת מחליט אם פגעתי, והמחבט שלי מגיע אליו באיחור. לכן הכדור מצויר לפי המקום שלו על השולחן: ליד המחבט שלי הוא מקדים את השרת בדיוק באיחור הזה
     (ככה מה שאני רואה הוא מה שקובע, והוא לא עובר דרך המחבט), וליד היריב הוא מצויר לפי מה שכבר ידוע. בדרך הוא משלים את ההפרש בהדרגה.
     המכה שלי מחושבת כאן מיד, באותה נוסחה כמו בשרת, ונשארת עד שהוא מאשר אותה. */
  function pongCore(ctx, fx) {
    var flip = ctx.role === 'guest', spec = ctx.role === 'spec', my = flip ? 'g' : 'h', me = spec ? -1 : flip ? 1 : 0, want = 0.5, keys = {}, sentX = -1, sentF = 0, sentAt = 0, push = 0, lastY = null, lastT = 0, smashAt = -1e9, lastSc = null;
    var mL = flip ? PG.LG : PG.LH, oL = flip ? PG.LH : PG.LG, dir = flip ? -1 : 1;      // mL = הקו שבו הכדור נוגע במחבט שלי, dir = לאיזה כיוון הכדור עף כשהוא בא אליי
    var padO = [0, 0], padT = 0, B = [], mine = null, face = null, said = -1, tau = 0, was = null, off = [0, 0], offAt = 0, wallAt = 0, wallDue = 0, pad = 0.5, pv = 0, fe = 0.7, tired = false, D = 14, A = 90;      // B = המצבים האחרונים מהשרת, mine = מכה שלי שעוד לא אושרה, face = הכדור הגיע לקו שלי, tau = מאיזה רגע הכדור מצויר (שעון השרת)
    var C = { st: null, pad: { h: 0.5, g: 0.5 }, pv: { h: 0, g: 0 }, ball: { x: 0.5, y: PG.H / 2, vx: 0, vy: 0 } }, lim = function (v) { return Math.max(PG.PW / 2, Math.min(1 - PG.PW / 2, v)); }, cl = function (v, a, b) { return v < a ? a : v > b ? b : v; };
    function kd(e) {
      var k = key(e); if (!/^(arrowleft|arrowright|a|d|w|arrowup|space)$/.test(k)) return; e.preventDefault(); var dn = e.type === 'keydown';
      if (/^(w|arrowup|space)$/.test(k)) { if (dn && !e.repeat && performance.now() - smashAt > 450) smashAt = performance.now(); } else keys[k] = dn;
    }
    if (!spec) { window.addEventListener('keydown', kd); window.addEventListener('keyup', kd); }
    C.aim = function (x, fwd) {                                 // x על השולחן, fwd = כמה קדימה (לכיוון היריב) היד נמצאת
      want = Math.max(0, Math.min(1, x)); var t = performance.now();
      if (lastY !== null && t > lastT && t - lastT < 120) { var v = (fwd - lastY) / Math.max(8, t - lastT) * 1000; push = Math.max(push, Math.max(0, Math.min(1, (v - 0.7) / 3))); }
      lastY = fwd; lastT = t;
    };
    C.thrust = function () { var k = (performance.now() - smashAt) / 170; return Math.max(push, k >= 0 && k < 1 ? Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (k > 0.7 ? (1 - k) / 0.3 : 1) : 0); };
    C.waiting = function () { return !C.st || Math.max(tau, ctx.now() - D) < C.st.w; };
    // לאן הכדור מגיע אחרי ms מילישניות. אצל היריב, כשעוד לא ידוע מה קרה: אם המחבט שלו שם, הכדור חוזר ממנו. w = מתי הוא נגע בקיר
    function fly(b, ms) {
      var q = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, w: -1 }, left = cl(ms, 0, 1200) / 1000, r, k, n = 0;
      while (left > 0 && n++ < 9) {
        r = PS.pgFly(q, left); if (r.wall >= 0) q.w = b.t0 + ms - r.wall * 1000; left = r.left; if (!r.line) continue; k = q.vy > 0 ? 0 : 1; if (k === me) continue;
        if (!b.re) b.re = []; if (b.re[k] === undefined) b.re[k] = Math.abs(q.x - C.pad[k ? 'g' : 'h']) < PG.REACH; if (b.re[k]) q.vy = -q.vy;      // מחליטים פעם אחת, כדי שלא יקפוץ
      }
      return q;
    }
    function hitFx(who, x, k, pow) { ctx.sfx('pad', { k: k, smash: pow > 0.45, pan: panOf(x) }); if (fx.pad) fx.pad(x, who ? PG.PY + 0.03 : PG.H - PG.PY - 0.03, k, who, pow); }
    function wallFx(x, y) { wallAt = performance.now(); wallDue = 0; ctx.sfx('wall', { k: C.st.s || 0, pan: panOf(x) }); if (fx.wall) fx.wall(x < 0.5 ? 0 : 1, y, C.st.s || 0); }
    function panOf(x) { return (flip ? -1 : 1) * (x * 2 - 1) * 0.6; }
    C.state = function (s, at) {
      var p = C.st, t = performance.now(), b = { t: s.t || at || ctx.now(), x: s.b[0], y: s.b[1], vx: s.b[2], vy: s.b[3], k: s.k, sp: PG.SPEED + (s.s || 0) * (PG.MAXS - PG.SPEED), h: s.h, g: s.g }; b.t0 = Math.max(b.t, s.w || 0); C.st = s;
      if (lastSc && (s.sc[0] !== lastSc[0] || s.sc[1] !== lastSc[1])) { var w = s.sc[0] !== lastSc[0] ? 0 : 1; B = []; mine = face = was = null; said = -1; off = [0, 0]; tau = 0; ctx.sfx('point', { me: spec || (w === 1) === flip }); if (fx.point) fx.point(w); }
      else if (p) {
        if (s.k !== p.k) { var who = s.b[3] < 0 ? 0 : 1; if (who !== me || said !== s.k) hitFx(who, s.b[0], s.s || 0, s.o || 0); }
        if (s.q !== p.q && t - wallAt > 260) wallDue = b.t;
        if (mine && s.k >= mine.k) mine = null; else if (mine && b.t > mine.t + 230) mine = null;      // השרת אישר / לא קיבל
      }
      // המחבט השני: אם התברר שהוא היה במקום אחר ממה שציירנו (הודעה שאיחרה), הוא גולש לשם ולא קופץ
      var pq = ctx.now() - D, pw0 = B.length ? [padAt('h', pq), padAt('g', pq)] : p ? [C.pad.h, C.pad.g] : null; B.push(b); if (B.length > 14) B.shift();
      if (pw0) { var pk = Math.exp(-(t - padT) / 50); padO = [padO[0] * pk + pw0[0] - padAt('h', pq), padO[1] * pk + pw0[1] - padAt('g', pq)]; padT = t; }
      lastSc = s.sc; ctx.score(s.sc[0], s.sc[1]);
    };
    function padAt(k, q) {                                      // המחבט של מי שלא אני
      var i = B.length - 1, a, b; while (i > 0 && B[i].t > q) i--; a = B[i]; b = B[i + 1]; if (b) return a[k] + (b[k] - a[k]) * cl((q - a.t) / Math.max(1, b.t - a.t), 0, 1);
      b = B[i - 1]; return b && a.t - b.t < 120 ? lim(a[k] + (a[k] - b[k]) * (q - a.t < 45 ? q - a.t : 45 + 45 * (1 - Math.exp((45 - q + a.t) / 45))) / Math.max(1, a.t - b.t)) : a[k];      // עוד לא הגיע: ממשיך קצת ומאט
    }
    if (ctx.again && !spec) ctx.again(function () { sentX = -9; });      // החיבור חזר: שהשרת ידע שוב איפה המחבט שלי
    function tell(e, x, f) { var r = flip ? -1 : 1; ctx.send({ t: 'x', x: Math.round((flip ? 1 - x : x) * 1000) / 1000, f: f, e: Math.round(e * 10) / 10, v: Math.round(pv * r * 100) / 100 }); sentX = x; sentF = f; sentAt = performance.now(); }
    C.frame = function (dt) {
      var t = performance.now(), s = C.st, T = ctx.now(), play = ctx.phase() === 'play', f = 0, i, pad0 = pad, tau0 = tau; dt = Math.max(0.001, dt); push *= Math.exp(-dt * 11);
      if (!spec) {
        var k = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0); if (k) want = Math.max(0, Math.min(1, want + k * (flip ? -1 : 1) * 1.9 * dt));
        f = Math.round(Math.min(1, C.thrust()) * 20) / 20; fe = cl(fe + (0.55 - f) * dt, 0, 0.7); if (fe <= 0) tired = true; else if (fe > 0.2) tired = false;
      }
      if (!s || !B.length) return;
      D += ((spec ? 50 : 12) + Math.min(50, ctx.jit() * 1.3) - D) * Math.min(1, dt * 2); A += (Math.min(180, (ctx.rtt() || 60) + 8 + Math.min(30, ctx.jit())) + D - A) * Math.min(1, dt * 2);
      ['h', 'g'].forEach(function (k) {
        var old = C.pad[k];
        // המחבט שלי: מיד, ולא מהר יותר ממה שהשרת מרשה. ככה המקום שלו על המסך הוא המקום שקובע
        if (k === my && !spec) { pad += cl((lim(want) - pad) * Math.min(1, dt * 70), -PG.PADS * dt, PG.PADS * dt); pv += ((pad - old) / dt - pv) * (1 - Math.exp(-22 * dt)); C.pad[k] = pad; } else C.pad[k] += (lim(padAt(k, T - D) + padO[k === 'h' ? 0 : 1] * Math.exp(-(t - padT) / 50)) - C.pad[k]) * Math.min(1, dt * 70);
        C.pv[k] += ((C.pad[k] - old) / dt - C.pv[k]) * Math.min(1, dt * 14);
      });
      // מאיזה רגע לצייר: איפה הכדור בין הקו שלו (0) לקו שלי (1). שם 0 הוא מצויר D אחורה, ושם 1 הוא מקדים בזמן שלוקח למחבט שלי להגיע לשרת. A = ההפרש בין השניים
      var ref = mine || B[B.length - 1], H = mL - oL, s0 = spec ? 0 : (ref.y - oL) / H, a = spec ? 0 : ref.vy / H / 1000, AA = spec ? 0 : A, nt = T - D + AA * s0, u;
      if (nt > ref.t0) nt = ref.t0 + (T - D - ref.t0 + AA * s0) / (1 - Math.min(0.75, AA * a));
      u = s0 + a * Math.max(0, nt - ref.t0); if (u > 1) nt = T - D + AA; else if (u < 0) nt = T - D;
      if (Math.abs(nt - tau) < 250) nt = cl(nt, tau, tau + dt * 1000 * Math.max(1.6, 1.25 / (1 - cl(AA * a, 0, 0.75)))); tau = nt;
      var b = ref; if (!mine) for (i = B.length - 1; i > 0 && B[i].t > nt; i--) b = B[i - 1];
      var P = fly(b, nt - b.t0), q = Math.exp(-(t - offAt) / 45);
      if (b !== was) { var P0 = was ? fly(was, nt - was.t0) : P; off = [off[0] * q + P0.x - P.x, off[1] * q + P0.y - P.y]; if (Math.hypot(off[0], off[1]) > 0.5) off = [0, 0]; offAt = t; q = 1; was = b; }
      // הכדור הגיע לקו שלי: בודקים את הרגע המדויק, אומרים לשרת איפה המחבט היה בו, ואם פגעתי הכדור חוזר מיד. לא פגעתי: אפשר עוד להספיק עד שהוא יוצא מהאזור
      if (play && !spec && !mine && nt > b.t0 && b.vy * dir > 0 && (P.y - mL) * dir >= 0) {
        if (!face || face.k !== b.k) { var z = { x: b.x, y: b.y, vx: b.vx, vy: b.vy }, r = PS.pgFly(z, 9); if (r.line) { z.t = z.u = b.t0 + (9 - r.left) * 1000; z.k = b.k; z.end = z.t + PG.ZONE / Math.abs(z.vy) * 1000; face = z; } }
        if (face && face.k === b.k && !face.out) for (; ; face.u += 2) {
          var v = Math.min(face.u, face.end), first = face.u === face.t, w; if (v > nt) break; w = pad0 + (pad - pad0) * (nt > tau0 && tau0 ? cl((v - tau0) / (nt - tau0), 0, 1) : 1);
          var h = { x: face.x, y: face.y, vx: face.vx, vy: face.vy }, o; if (!first) PS.pgFly(h, (v - face.t) / 1000); o = (h.x - w) / PG.REACH; if (first || Math.abs(o) <= 1 || v === face.end) tell(v, w, f);
          if (Math.abs(o) <= 1) {
            h.sp = Math.min(PG.MAXS, b.sp * 1.07); var pw = PS.pgHit(h, -dir, o, pv, tired ? 0 : f, h.sp); h.t = h.t0 = v; h.k = b.k + 1; hitFx(me, h.x, (h.sp - PG.SPEED) / (PG.MAXS - PG.SPEED), pw);
            mine = was = h; said = h.k; face = null; P = fly(h, nt - h.t); break;
          }
          if (v === face.end) { face.out = true; break; }
        }
      }
      if (!spec && play && t - sentAt > 15 && (Math.abs(pad - sentX) > 0.0015 || Math.abs(f - sentF) > 0.04 || (f === 0 && sentF))) tell(nt, pad, f);
      if (P.w > tau0 && t - wallAt > 60) wallFx(P.x, P.y); else if (wallDue && nt >= wallDue) { if (t - wallAt > 160) wallFx(P.x, P.y); else wallDue = 0; }
      C.ball = { x: Math.max(PG.R, Math.min(1 - PG.R, P.x + off[0] * q)), y: cl(P.y + off[1] * q, -0.13, PG.H + 0.13), vx: P.vx, vy: P.vy };
    };
    C.status = function () { return C.st && ctx.phase() === 'play' ? 'ראשון ל-5' : ''; };
    C.hud = function (g, f, pk) {
      var s = C.st, dpr = f.dpr;
      if (!spec && (ctx.phase() === 'count' || (ctx.phase() === 'play' && s && !(s.sc[0] + s.sc[1]) && s.k < 2))) {
        var txt = window.matchMedia('(pointer: coarse)').matches ? 'מזיזים עם האצבע · דחיפה מהירה קדימה = מכה חזקה' : 'מזיזים עם העכבר · דחיפה קדימה (או רווח) = מכה חזקה', low = ctx.phase() === 'play', px = (low ? 12.5 : 15) * dpr, bh = (low ? 26 : 38) * dpr, ty = low ? f.h - 17 * dpr : f.h * 0.84;
        g.font = '800 ' + px + 'px Heebo, Arial, sans-serif'; while (g.measureText(txt).width > f.w * 0.88 && px > 7) { px *= 0.94; g.font = '800 ' + px + 'px Heebo, Arial, sans-serif'; }
        var w = g.measureText(txt).width + 30 * dpr; rrect(g, f.w / 2 - w / 2, ty - bh / 2, w, bh, bh / 2); g.fillStyle = 'rgba(5,5,12,0.75)'; g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, f.w / 2, ty + dpr);
      }
      if (!s) return;
      if (pk < 1 && pk >= 0 && Math.max(s.sc[0], s.sc[1]) < 5) {  // התוצאה באמצע אחרי כל נקודה
        g.save(); g.globalAlpha = pk > 0.7 ? (1 - pk) / 0.3 : 1; g.direction = 'ltr'; var a = flip ? s.sc[1] : s.sc[0], b = flip ? s.sc[0] : s.sc[1], p2 = Math.min(f.w, f.h) * 0.15 * (pk < 0.15 ? 1.6 - pk * 4 : 1);
        g.font = '900 ' + Math.round(p2) + 'px Unbounded, Heebo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = p2 * 0.2; g.strokeStyle = 'rgba(5,5,12,0.85)'; g.strokeText(a + ' : ' + b, f.w / 2, f.h / 2); g.fillStyle = '#fff'; g.fillText(a + ' : ' + b, f.w / 2, f.h / 2); g.restore();
      }
    };
    C.destroy = function () { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); };
    return C;
  }
  function Pong(ctx) {
    var cv = ctx.canvas, flip = ctx.role === 'guest', ptAt = -1e9, C = pongCore(ctx, { point: function () { ptAt = performance.now(); } });
    function geo() {
      var f = fitCanvas(cv), s = Math.min(f.w / PG.W, f.h / PG.H) * 0.98;
      return { f: f, s: s, x0: (f.w - PG.W * s) / 2, y0: (f.h - PG.H * s) / 2 };
    }
    function onMove(e) { var r = cv.getBoundingClientRect(), G = geo(), x = ((e.clientX - r.left) * G.f.dpr - G.x0) / (PG.W * G.s), y = ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s; C.aim(flip ? 1 - x : x, PG.H - y); e.preventDefault(); }
    if (ctx.role !== 'spec') { cv.style.touchAction = 'none'; cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove); }
    return {
      state: C.state, status: C.status,
      frame: function (dt) {
        C.frame(dt);
        var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, st = C.st;
        g.clearRect(0, 0, G.f.w, G.f.h);
        rrect(g, G.x0, G.y0, PG.W * S, PG.H * S, 16 * G.f.dpr); g.fillStyle = '#0e0e1c'; g.fill(); g.strokeStyle = c.line; g.lineWidth = 2; g.stroke();
        g.setLineDash([10 * G.f.dpr, 10 * G.f.dpr]); g.beginPath(); g.moveTo(G.x0, G.y0 + PG.H * S / 2); g.lineTo(G.x0 + PG.W * S, G.y0 + PG.H * S / 2); g.strokeStyle = c.line; g.stroke(); g.setLineDash([]);
        if (!st) return;
        var X = function (x) { return G.x0 + (flip ? PG.W - x : x) * S; }, Y = function (y) { return G.y0 + (flip ? PG.H - y : y) * S; };
        [['h', PG.H - PG.PY, c.host], ['g', PG.PY, c.guest]].forEach(function (p) {
          var cx = X(C.pad[p[0]]), cy = Y(p[1]), w = PG.PW * S, t = PG.PT * S;
          rrect(g, cx - w / 2, cy - t / 2, w, t, t / 2); g.fillStyle = p[2]; g.shadowColor = p[2]; g.shadowBlur = 16 * G.f.dpr; g.fill(); g.shadowBlur = 0;
        });
        var k = st.s || 0, col = k > 0.75 ? '#ff5050' : k > 0.5 ? '#ff8a3f' : k > 0.25 ? '#ffd24d' : '#fff';
        g.beginPath(); g.arc(X(C.ball.x), Y(C.ball.y), PG.R * S, 0, Math.PI * 2); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 14 * G.f.dpr; g.fill(); g.shadowBlur = 0;
        C.hud(g, G.f, (performance.now() - ptAt) / 900);
      },
      destroy: function () { C.destroy(); cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onMove); },
    };
  }

  /* ───────── GALGAIM 15 ─────────
     כל שחקן משחק אצלו עם אותן מטרות (לפי ה-seed). הניקוד נשלח לשרת תוך כדי. צופים רואים את הניקוד של שניהם.
     שני השחקנים במחשב: ה-seed מגריל אם משחקים עם סמן רגיל או ב-FPS (עכבר נעול וכוונת באמצע, כמו בדף GALGAIM). בטלפון: תמיד נגיעה. */
  function aimFps(seed, device) { return device !== 'phone' && ((seed >>> 4) & 1) === 1; }
  function Aim(ctx) {
    var cv = ctx.canvas, portrait = ctx.device === 'phone', FPS = aimFps(ctx.seed, ctx.device) && ctx.role !== 'spec';
    var AW = portrait ? 750 : 1000, AH = portrait ? 1000 : 750, TR = 45;
    var rand = rng(ctx.seed), bits = [], booms = [], shown = 0, targets = [], score = 0, hits = 0, misses = 0, combo = 0, lastHit = 0, st = null, fin = false, sentAt = 0, pops = [];
    var cur = [AW / 2, AH / 2], lastEv = null, vAt = 0, vSent = '', SP = { h: null, g: null };   // הכוונת והפגיעה האחרונה: נשלחות לצופים
    // ב-FPS כל מטרה יושבת על קיר במרחק 10, כמו בדף GALGAIM
    var WZ = 10, RX = 7, FY = -2.6, CY = 3.4, FR = 0.6, RAD = Math.PI / 180, yaw = 0, pitch = 0, recoil = 0, beeped = 99;
    var cfg = { deg: 0.028, fov: 103 };
    /* הציור החדש (duel-aim.js) על קנבס מאחורי הקנבס הרגיל. החישובים, המקומות והגדלים נשארים כאן; בלי WebGL2 נשאר הציור הישן */
    var GX = null, gcv = null, FROOM = { c0: '#181328', c1: '#07070b', wall: 0.22, room: 0.14, frame: 0.6 };
    if (window.GMAimGfx) {
      gcv = document.createElement('canvas'); gcv.className = 'dg-gl'; cv.parentNode.insertBefore(gcv, cv);
      GX = window.GMAimGfx.make(gcv);
      if (!GX) { gcv.remove(); gcv = null; } else GX.lost = function () { gcv.hidden = true; };
    }
    function gl() { return !!(GX && GX.ok); }
    function paintCol(c) { var me = ctx.role === 'guest' ? c.guest : c.host, other = ctx.role === 'guest' ? c.host : c.guest; GX.colors({ acc: me, fill: me, acc2: other }); if (FPS) GX.room3(); }
    try {
      var sv = JSON.parse(localStorage.getItem('gmAimFps') || 'null'), YAW = { valorant: 0.07, cs2: 0.022, fortnite: 0.005555, overwatch: 0.0066, apex: 0.022, r6: 0.00572958, deadlock: 0.044 };
      if (sv && sv.sens > 0 && YAW[sv.game]) { cfg.deg = sv.sens * YAW[sv.game]; if (sv.fov >= 60 && sv.fov <= 130) cfg.fov = sv.fov; }
    } catch (e) {}
    function wpos(t) { return { x: (t.x / AW - 0.5) * 9.2, y: 0.4 - (t.y / AH - 0.5) * 4.6 }; }
    function spawn() {
      for (var k = 0; k < 40; k++) {
        var x = TR + 10 + rand() * (AW - 2 * TR - 20), y = TR + 10 + rand() * (AH - 2 * TR - 20), ok = true;
        for (var i = 0; i < targets.length; i++) if (Math.hypot(targets[i].x - x, targets[i].y - y) < TR * (FPS ? 4 : 2.6)) ok = false;
        if (ok || k === 39) { targets.push({ x: x, y: y, born: performance.now() }); return; }
      }
    }
    for (var i = 0; i < 3; i++) spawn();
    function geo() { var f = fitCanvas(cv), s = Math.min(f.w / AW, f.h / AH); return { f: f, s: s, x0: (f.w - AW * s) / 2, y0: (f.h - AH * s) / 2 }; }
    /* הלחיצות נשלחות לשרת (מתי ואיפה, במספרים המדויקים שהמשחק חישב איתם), והוא מחשב את הניקוד בעצמו באותם חוקים.
       מה שלא הגיע (ניתוק באמצע) נשלח שוב. שום דבר כאן לא מחכה לשרת */
    var log = [], sentTo = 0, base = 0, lastClick = 0, got = 0, gotAt = 0;
    function click(x, y) { lastClick = performance.now(); log.push([lastClick + base, x, y]); push(); }
    function push() { if (ctx.srv >= 2) while (sentTo < log.length) { var a = log.slice(sentTo, sentTo + 40); ctx.send({ t: 'a', i: sentTo, k: performance.now() + base, a: a }); sentTo += a.length; } }
    function missing(now) {                                   // השרת קיבל פחות ממה ששלחתי, וכבר כמעט שנייה זה לא זז: שולחים שוב מהמקום שבו הוא עצר
      var n = (ctx.role === 'guest' ? st.g : st.h)[4] | 0, over = fin && !(ctx.role === 'guest' ? st.g : st.h)[3]; if (n !== got) { got = n; gotAt = now; }
      if ((got < sentTo || over) && now - gotAt > 900) { gotAt = now; if (got < sentTo) { sentTo = got; push(); } if (fin) ctx.send({ t: 'fin', i: log.length, k: now + base }); } else if (got >= sentTo && !over) gotAt = now;
    }
    // הדף נטען מחדש באמצע המשחק: השרת מחזיר את הלחיצות שכבר היו, והמשחק ממשיך בדיוק מאותו מקום
    function restore(x) {
      if (ctx.role === 'spec' || log.length || !(x.k > 0)) return; base = x.k - performance.now();
      x.a.forEach(function (c) {
        log.push(c); var i = hitAt(c[1], c[2]); if (i < 0) { misses++; combo = 0; score = Math.max(0, score - 50); return; }
        var n = c[0] - base; score += 100 + (lastHit ? Math.max(0, Math.round(100 - (n - lastHit) / 6)) : 50) + Math.min(10, combo) * 5; combo++; hits++; lastHit = n; targets.splice(i, 1); spawn();
      });
      sentTo = log.length; shown = score;
    }
    function hitAt(x, y) {                                    // באיזו מטרה הלחיצה פוגעת (לשחזור): אותו חישוב כמו בלחיצה עצמה
      var best = -1, bd = 9, i, y0 = yaw, p0 = pitch;
      if (!FPS) { for (i = 0; i < targets.length; i++) if (Math.hypot(targets[i].x - x, targets[i].y - y) <= TR * 1.08) return i; return -1; }
      yaw = x; pitch = y; targets.forEach(function (t, i) { var w = wpos(t), c = toCam(w.x, w.y, WZ); if (c[2] < 0.3) return; var d = Math.hypot(c[0], c[1]) / c[2] * WZ; if (d < FR * 1.05 && d < bd) { bd = d; best = i; } }); yaw = y0; pitch = p0; return best;
    }
    function report(final) {
      if (fin) return;
      if (final) { fin = true; ctx.sfx('buzzer'); }
      if (ctx.srv >= 2) { if (final) ctx.send({ t: 'fin', i: log.length, k: performance.now() + base }); sentAt = performance.now(); return; }
      var tg = []; targets.forEach(function (t) { tg.push(Math.round(t.x), Math.round(t.y)); });
      if (FPS) cur = aimedAt();
      ctx.send({ t: final ? 'fin' : 'sc', s: score, h: hits, m: misses, tg: tg, c: [Math.round(cur[0]), Math.round(cur[1])], e: lastEv }); sentAt = performance.now();
    }
    function take(i, x, y) {
      var now = lastClick, speed = lastHit ? Math.max(0, Math.round(100 - (now - lastHit) / 6)) : 50;
      combo++; hits++; lastHit = now; lastEv = [Math.round(x), Math.round(y)];
      var pts = 100 + speed + Math.min(10, combo - 1) * 5;
      score += pts; pops.push({ x: x, y: y, t: now, v: '+' + pts });
      for (var q = 0; q < 14; q++) { var an = q / 14 * Math.PI * 2 + Math.random() * 0.3, sp = 260 + Math.random() * 260; bits.push({ x: x, y: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, t: now }); }
      booms.push({ x: x, y: y, t: now });
      targets.splice(i, 1); spawn(); ctx.sfx('hit', { n: combo - 1 }); report(false);
    }
    function lose(x, y) { lastEv = [Math.round(x), Math.round(y)]; misses++; combo = 0; score = Math.max(0, score - 50); pops.push({ x: x, y: y, t: performance.now(), v: '-50', miss: true }); ctx.sfx('miss'); report(false); }
    var look = FPS ? mouseLook(cv, {
      move: function (dx, dy) { if (fin) return; var k = cfg.deg * look.sens(); yaw = Math.max(-80, Math.min(80, yaw + dx * k)); pitch = Math.max(-50, Math.min(50, pitch - dy * k)); },
      down: function (b) { if (b === 0) fire(); },
    }) : null;
    function toCam(x, y, z) {
      var cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD), x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    }
    function aimedAt() {                                        // איפה הכוונת על הקיר, במידות של הלוח השטוח
      var x = Math.tan(yaw * RAD) * WZ, y = Math.tan(pitch * RAD) * WZ / Math.cos(yaw * RAD);
      return [(x / 9.2 + 0.5) * AW, (0.5 - (y - 0.4) / 4.6) * AH];
    }
    function fire() {
      if (ctx.phase() !== 'play' || fin) return;
      recoil = 1; click(yaw, pitch); var best = -1, bd = 9;
      targets.forEach(function (t, i) { var w = wpos(t), c = toCam(w.x, w.y, WZ); if (c[2] < 0.3) return; var d = Math.hypot(c[0], c[1]) / c[2] * WZ; if (d < FR * 1.05 && d < bd) { bd = d; best = i; } });
      var p = aimedAt(); if (best >= 0) take(best, targets[best].x, targets[best].y); else lose(p[0], p[1]);
    }
    function onDown(e) {
      if (ctx.role === 'spec' || ctx.phase() !== 'play' || fin) return;
      e.preventDefault();
      var r = cv.getBoundingClientRect(), G = geo();
      var x = ((e.clientX - r.left) * G.f.dpr - G.x0) / G.s, y = ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s; cur = [x, y]; click(x, y);
      for (var i = 0; i < targets.length; i++) { var t = targets[i]; if (Math.hypot(t.x - x, t.y - y) <= TR * 1.08) { take(i, t.x, t.y); return; } }
      lose(x, y);
    }
    function onMove(e) { var r = cv.getBoundingClientRect(), G = geo(); cur = [((e.clientX - r.left) * G.f.dpr - G.x0) / G.s, ((e.clientY - r.top) * G.f.dpr - G.y0) / G.s]; }
    if (ctx.role !== 'spec' && !FPS) { cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); }

    /* ── צופים: רואים את הלוח של כל שחקן: המטרות, הכוונת, פגיעות והחטאות ── */
    function specSide(k, s, v) {
      var o = SP[k] || (SP[k] = { tg: [], c: null, cs: null, h: 0, m: 0, sc: 0, fx: [], born: {} });
      if (s) { var dh = s[1] - o.h, dm = s[2] - o.m, ds = s[0] - o.sc, e = v && v[2] >= 0 ? [v[2], v[3]] : o.c;
        if (dm > 0) o.cb = 0; else if (dh > 0) o.cb = (o.cb || 0) + dh; if (dh > 0) o.pulse = performance.now(); if (e && (dh > 0 || dm > 0)) o.fx.push({ x: e[0], y: e[1], t: performance.now(), hit: dh > 0, v: dh > 0 ? '+' + Math.max(0, ds) : '-50' });
        o.h = s[1]; o.m = s[2]; o.sc = s[0]; }
      if (v) { var tn = performance.now(); if (!o.cs) { o.cs = [v[0], v[1]]; o.from = o.cs.slice(); o.at = tn; o.gap = 70; } else if (!o.c || o.c[0] !== v[0] || o.c[1] !== v[1]) { o.from = o.cs.slice(); o.gap += (Math.max(45, Math.min(130, tn - o.at)) - o.gap) * 0.3; o.at = tn; } o.c = [v[0], v[1]]; var tg = [], nb = {};
        for (var i = 4; i + 1 < v.length; i += 2) { var key = v[i] + ',' + v[i + 1]; tg.push({ x: v[i], y: v[i + 1], born: o.born[key] || performance.now() }); nb[key] = tg[tg.length - 1].born; }
        o.tg = tg; o.born = nb; }
    }
    function specBoard(g, k, name, col, bx, by, bw, bh, hh, dpr, now, c, show) {
      var o = SP[k] || { tg: [], fx: [], h: 0, m: 0, sc: 0 }, S = Math.min(bw / AW, bh / AH), x0 = bx + (bw - AW * S) / 2, y0 = by + (bh - AH * S) / 2, s = st && st[k === 'h' ? 'h' : 'g'];
      // כותרת: שם, ניקוד, פגיעות והחטאות
      var hy = y0 - hh * 0.55, fs = Math.round(hh * 0.5);
      if (show) {                                         // בשידור: השם בצד של השחקן, ובצד השני פגיעות, דיוק ורצף (הניקוד כבר למעלה בגדול)
        var hits = s ? s[1] : 0, all = hits + (s ? s[2] : 0), L = k === 'h', cbK = o.cb >= 5 ? Math.max(0, 1 - (now - (o.pulse || 0)) / 260) : 0; fs = Math.round(hh * 0.56);
        g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillStyle = '#fff'; g.textAlign = L ? 'left' : 'right'; g.font = '800 ' + fs + 'px Heebo, Arial, sans-serif'; g.fillText(name, L ? x0 : x0 + AW * S, hy, AW * S * 0.5);
        g.direction = 'rtl'; g.textAlign = L ? 'right' : 'left'; g.fillStyle = 'rgba(245,245,240,0.82)'; g.font = '700 ' + Math.round(fs * 0.74) + 'px Heebo, Arial, sans-serif'; var tx = hits + ' פגיעות' + (all ? ' · דיוק ' + Math.round(hits / all * 100) + '%' : ''), ex = L ? x0 + AW * S : x0; g.fillText(tx, ex, hy + dpr);
        if (o.cb >= 5) { var tw = g.measureText(tx).width + 16 * dpr, cx = L ? ex - tw : ex + tw; g.direction = 'ltr'; g.fillStyle = col; g.font = '900 ' + Math.round(fs * (0.86 + 0.3 * cbK)) + 'px Unbounded, Heebo, sans-serif'; g.fillText('X' + o.cb, cx, hy); }
      } else {
      g.textBaseline = 'middle'; g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = '800 ' + fs + 'px Heebo, Arial, sans-serif';
      g.fillText(name, x0 + AW * S, hy, AW * S * 0.62); var nameW = Math.min(g.measureText(name).width, AW * S * 0.62);
      g.direction = 'ltr'; g.textAlign = 'left'; g.fillStyle = col; g.font = '900 ' + Math.round(fs * 1.15) + 'px Unbounded, Heebo, sans-serif';
      var scT = String(s ? s[0] : 0); g.fillText(scT, x0, hy); var sw = g.measureText(scT).width;
      g.fillStyle = 'rgba(245,245,240,0.6)'; g.font = '700 ' + Math.round(fs * 0.62) + 'px Heebo, Arial, sans-serif'; g.direction = 'rtl'; g.textAlign = 'left';
      var hitT = (s ? s[1] : 0) + ' פגיעות', allT = hitT + ' · ' + (s ? s[2] : 0) + ' החטאות', space = AW * S - sw - nameW - 34 * dpr; if (g.measureText(allT).width < space) hitT = allT; if (g.measureText(hitT).width < space) g.fillText(hitT, x0 + sw + 14 * dpr, hy + dpr);      // בלוח צר: רק מה שנכנס
      }
      g.direction = 'inherit';
      // הלוח
      var G3 = gl(), live = ctx.phase() === 'play' && !(s && s[3]);
      o.fx = o.fx.filter(function (f) { return now - f.t < 700; });
      g.save(); rrect(g, x0, y0, AW * S, AH * S, 14 * dpr);
      if (G3) {
        g.clip(); board([x0, y0, AW * S, AH * S], S, 14 * dpr, col); GX.clip([x0, y0, AW * S, AH * S]);
        o.fx.forEach(function (f) { if (f.hit) { var k = (now - f.t) / 700; spark(x0 + f.x * S, y0 + f.y * S, TR * S, k * 1.6, f.t, col); GX.ring(x0 + f.x * S, y0 + f.y * S, TR * S * (1 + k * 1.6), (8 - 6 * k) * dpr, col, 1 - k); } });
        if (live) o.tg.forEach(function (t) { GX.ball(x0 + t.x * S, y0 + t.y * S, TR * S * popK(t, now), 1, 1, col); });
        GX.clip(null);
      } else {
        var bg = g.createRadialGradient(x0 + AW * S / 2, y0 + AH * S / 2, 0, x0 + AW * S / 2, y0 + AH * S / 2, Math.max(AW, AH) * S * 0.7);
        bg.addColorStop(0, '#161624'); bg.addColorStop(1, '#0a0a10'); g.fillStyle = bg; g.fill(); g.clip();
        g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1; g.beginPath();
        for (var gx = 50; gx < AW; gx += 50) { g.moveTo(x0 + gx * S, y0); g.lineTo(x0 + gx * S, y0 + AH * S); }
        for (var gy = 50; gy < AH; gy += 50) { g.moveTo(x0, y0 + gy * S); g.lineTo(x0 + AW * S, y0 + gy * S); }
        g.stroke();
        if (live) o.tg.forEach(function (t) { ball(g, x0 + t.x * S, y0 + t.y * S, TR * S * popK(t, now), col, dpr); });
      }
      o.fx.forEach(function (f) {
        var kk = (now - f.t) / 700, X = x0 + f.x * S, Y = y0 + f.y * S; g.globalAlpha = 1 - kk;
        if (f.hit) { if (!G3) { g.strokeStyle = col; g.lineWidth = (8 - 6 * kk) * dpr; g.beginPath(); g.arc(X, Y, TR * S * (1 + kk * 1.6), 0, Math.PI * 2); g.stroke(); } }
        else { var q = 14 * S; g.strokeStyle = '#ff5d5d'; g.lineWidth = 4 * dpr; g.beginPath(); g.moveTo(X - q, Y - q); g.lineTo(X + q, Y + q); g.moveTo(X + q, Y - q); g.lineTo(X - q, Y + q); g.stroke(); }
        g.fillStyle = f.hit ? '#fff' : '#ff5d5d'; g.font = '900 ' + Math.round(28 * S) + 'px Unbounded, Heebo, sans-serif'; g.textAlign = 'center'; g.direction = 'ltr';
        g.fillText(f.v, X, Y - (34 + 60 * kk) * S); g.direction = 'inherit'; g.globalAlpha = 1;
      });
      if (live && o.cs) {                                  // הכוונת של השחקן
        var kc = Math.min(1, (now - o.at) / o.gap), zc = Math.min(1.5, ctx.big || 1); o.cs[0] = o.from[0] + (o.c[0] - o.from[0]) * kc; o.cs[1] = o.from[1] + (o.c[1] - o.from[1]) * kc;
        var X = x0 + o.cs[0] * S, Y = y0 + o.cs[1] * S, gp = 6 * dpr * zc, ln = 12 * dpr * zc;
        [['rgba(0,0,0,0.7)', 5], [col, 2.6]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1] * dpr * zc; g.beginPath(); g.moveTo(X - gp - ln, Y); g.lineTo(X - gp, Y); g.moveTo(X + gp, Y); g.lineTo(X + gp + ln, Y); g.moveTo(X, Y - gp - ln); g.lineTo(X, Y - gp); g.moveTo(X, Y + gp); g.lineTo(X, Y + gp + ln); g.stroke(); });
        g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, 2 * dpr, 0, Math.PI * 2); g.fill();
      }
      if (st && ctx.phase() === 'play') { var left = Math.max(0, Math.min(1, (st.end - ctx.now()) / 15000)); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x0, y0, AW * S, 5 * dpr); g.fillStyle = left < 0.2 ? '#ff5d5d' : col; g.fillRect(x0, y0, AW * S * left, 5 * dpr); }
      if (s && s[3] && ctx.phase() === 'play') { g.fillStyle = 'rgba(8,8,14,0.55)'; g.fillRect(x0, y0, AW * S, AH * S); g.fillStyle = c.mute; g.textAlign = 'center'; g.font = '800 ' + Math.round(30 * S) + 'px Heebo, Arial, sans-serif'; g.fillText('סיים', x0 + AW * S / 2, y0 + AH * S / 2); }
      g.restore();
      rrect(g, x0, y0, AW * S, AH * S, 14 * dpr); g.strokeStyle = col; g.globalAlpha = 0.55; g.lineWidth = 2 * dpr; g.stroke(); g.globalAlpha = 1;
    }
    /* ── שידור במסך רחב (השכבה של OBS ודף הצפייה במחשב): שני הלוחות תלויים על קיר המטרות של GALGAIM, החדר חצי סגול וחצי ורוד,
          למעלה הזמן, ועל הרצפה פס שמראה מי מוביל ובכמה. רק ציור לצופים, השחקנים לא רואים את זה.
          החדר נראה תמיד מאותה זווית, אז הוא תמונה מוכנה (img/aim/s-<צבע>.webp, נוצרת ב-_lab/aimbake.html): בלי טעינה כבדה באמצע שידור ── */
    var lead = 0.5, leadT = 0, boxEl = null, room = null, roomAt = '', theme = '', FILL = { h: '#7c3aed', g: '#ff4d8d', on: '#fff' };
    function wide(f) { return ctx.role === 'spec' && gl() && !ctx.pov && f.w >= 760 * f.dpr && f.w > (f.h - (ctx.pick ? 48 * f.dpr : 0)) * 1.15; }
    function skew(g, x, y, w, h, k) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w + k, y); g.lineTo(x + w - k, y + h); g.lineTo(x - k, y + h); g.closePath(); }
    function roomPic(W, top, wW, d) {                          // קיר המטרות בתמונה: רוחב 1340, מתחיל ב-(402, 402), התמונה כולה 2144x1539
      if (!room) { var w = document.createElement('div'); w.className = 'dg-room'; room = new Image(); room.alt = ''; room.decoding = 'async'; w.appendChild(room); gcv.parentNode.insertBefore(w, gcv); }
      var th = (document.documentElement.getAttribute('data-theme') || 'purple').replace(/[^a-z]/g, ''); if (th !== theme) { theme = th; room.src = 'img/aim/s-' + th + '.webp?v=2'; FILL = { h: css('--acc-fill', '#7c3aed'), g: guestCol(), on: css('--on-acc', '#fff') }; }
      var k = wW / 1340 / d, key = [W, top, wW, d].map(Math.round).join(); if (key === roomAt) return; roomAt = key;
      room.style.width = (2144 * k).toFixed(1) + 'px'; room.style.height = (1539 * k).toFixed(1) + 'px'; room.style.left = (W / 2 / d - 1072 * k).toFixed(1) + 'px'; room.style.top = (top / d - 402 * k).toFixed(1) + 'px';
    }
    function stage(g, f, c, now) {
      var W = f.w, H = f.h - (ctx.pick ? 48 * f.dpr : 0), d = f.dpr, z = d * Math.min(1.5, ctx.big || 1), F = Math.min(0.955 * W / 1.4, (H - Math.max(70 * d, H * 0.21)) / 0.6), wW = 1.4 * F, wH = 0.6 * F, free = H - wH, top = free * 0.40, bot = top + wH, on = ctx.phase() === 'play' && !!st, i;
      if (!boxEl && cv.closest) { boxEl = cv.closest('.dg'); if (boxEl) boxEl.classList.add('is-3d'); }
      roomPic(W, top, wW, d);
      var pad = wW * 0.012, hh = Math.max(26 * d, wH * 0.082), S = Math.min((wW - pad * 3) / 2 / AW, (wH - hh - pad * 1.6) / AH), bw = AW * S, bh = AH * S, gapX = Math.min(pad, (wW - bw * 2) / 3), yb = top + (wH - bh - hh) / 2 + hh, xs = AW > AH ? [W / 2 - gapX / 2 - bw, W / 2 + gapX / 2] : [W / 2 - wW / 4 - bw / 2, W / 2 + wW / 4 - bw / 2];
      ['h', 'g'].forEach(function (k, j) {                 // פגיעה מאירה את הרצפה מתחת ללוח
        var o = SP[k], q = o && o.pulse ? 1 - (now - o.pulse) / 420 : 0; if (q > 0 && on) { GX.glow(xs[j] + bw / 2, bot + (H - bot) * 0.45, bw * 0.62, k === 'h' ? c.host : c.guest, 0.34 * q * q); GX.glow(xs[j] + bw / 2, bot, bw * 0.42, k === 'h' ? c.host : c.guest, 0.30 * q * q); }
      });
      GX.sprites();
      ['h', 'g'].forEach(function (k, j) { specBoard(g, k, ctx.names[k === 'h' ? 'host' : 'guest'], k === 'h' ? c.host : c.guest, xs[j], yb, bw, bh, hh, d, now, c, true); });
      // הזמן
      var secs = on ? Math.max(0, (st.end - ctx.now()) / 1000) : ctx.phase() === 'over' ? 0 : 15, n = Math.ceil(secs), hot = on && n <= 5, beat = hot ? Math.max(0, (secs % 1) * 1.6 - 0.6) : 0, ph = Math.min(top * 0.84, 116 * z), px = ph * (0.80 + 0.14 * beat), pw = ph * 1.75, ty = Math.max(ph * 0.5 + 2 * d, top * 0.5);
      if (ctx.phase() !== 'over') {
        skew(g, W / 2 - pw / 2, ty - ph / 2, pw, ph, ph * 0.13); g.fillStyle = '#080512'; g.fill(); g.save(); g.clip(); g.fillStyle = hot ? '#ff3b52' : FILL.h; g.fillRect(W / 2 - pw, ty + ph / 2 - 5 * z, pw, 5 * z); g.fillStyle = hot ? '#ff3b52' : FILL.g; g.fillRect(W / 2, ty + ph / 2 - 5 * z, pw, 5 * z); g.restore();
        g.direction = 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 ' + Math.round(px) + 'px Unbounded, Heebo, sans-serif'; g.fillStyle = hot ? '#ff6b7c' : '#fff'; g.fillText(String(n), W / 2, ty + ph * 0.02);
      }
      // מי מוביל
      var a = st ? st.h[0] : 0, b = st ? st.g[0] : 0, want = a + b > 0 ? Math.max(0.08, Math.min(0.92, 0.5 + (a - b) / Math.max(600, a + b) * 1.6)) : 0.5, dt = Math.min(0.1, (now - leadT) / 1000); leadT = now; lead += (want - lead) * (1 - Math.exp(-dt * 5));
      var fl = H - bot, lh = Math.max(12 * d, Math.min(fl * 0.24, 44 * z)), lw = wW * 0.62, lx = (W - lw) / 2, ly = bot + fl * 0.40 - lh / 2, sk = lh * 0.42, mx = lx + lw * lead;
      if (fl > 34 * d) {
        for (i = 1; i >= 0; i--) {                         // קודם ההשתקפות ברצפה, ואז הפס
          g.save(); if (i) { g.globalAlpha = 0.13; g.translate(0, 2 * (ly + lh) + 5 * d); g.scale(1, -1); }
          skew(g, lx, ly, lw, lh, sk); g.save(); g.clip(); g.fillStyle = FILL.h; g.fillRect(lx - sk, ly, lw + sk * 2, lh); g.beginPath(); g.moveTo(mx + sk, ly); g.lineTo(lx + lw + sk * 2, ly); g.lineTo(lx + lw + sk, ly + lh); g.lineTo(mx - sk, ly + lh); g.closePath(); g.fillStyle = FILL.g; g.fill();
          g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(lx - sk, ly, lw + sk * 2, lh * 0.16); g.strokeStyle = '#fff'; g.lineWidth = 5 * z; g.beginPath(); g.moveTo(mx + sk, ly); g.lineTo(mx - sk, ly + lh); g.stroke(); g.restore(); g.restore();
        }
        if (a !== b && lh > 18 * d) { var A1 = a > b; g.direction = 'ltr'; g.textBaseline = 'middle'; g.textAlign = A1 ? 'left' : 'right'; g.font = '900 ' + Math.round(lh * 0.66) + 'px Unbounded, Heebo, sans-serif'; g.fillStyle = A1 ? FILL.on : '#1b0614'; g.fillText('+' + Math.abs(a - b), A1 ? lx + sk + 10 * z : lx + lw - sk - 10 * z, ly + lh * 0.54); }
      }
      g.direction = 'inherit';
    }
    function specFrame(g, f, c, now) {
      var who = ctx.pov === 'host' ? ['h'] : ctx.pov === 'guest' ? ['g'] : ['h', 'g'], dpr = f.dpr, pad = 14 * dpr, hh = Math.max(30 * dpr, Math.min(f.w, f.h) * 0.07), n = who.length;
      if (ctx.pick) f = { w: f.w, h: f.h - 48 * dpr, dpr: dpr };          // מקום לכפתורים למטה
      // שני לוחות: זה ליד זה או אחד מעל השני, לפי מה שנותן לוח גדול יותר
      var sideS = Math.min((f.w - pad * (n + 1)) / n / AW, (f.h - pad * 2 - hh) / AH), stackS = Math.min((f.w - pad * 2) / AW, (f.h - pad * (n + 1) - hh * n) / n / AH), side = n === 1 || sideS >= stackS;
      who.forEach(function (k, i) {
        var col = k === 'h' ? c.host : c.guest, name = ctx.names[k === 'h' ? 'host' : 'guest'], j = i;     // GalGM/המזמין משמאל, כמו בשורת התוצאה למעלה
        if (side) { var cw = (f.w - pad * (n + 1)) / n; specBoard(g, k, name, col, pad + j * (cw + pad), pad + hh, cw, f.h - pad * 2 - hh, hh, dpr, now, c); }
        else { var ch = (f.h - pad * (n + 1)) / n - hh; specBoard(g, k, name, col, pad, pad + hh + i * (ch + hh + pad), f.w - pad * 2, ch, hh, dpr, now, c); }
      });
    }

    // ── הציור החדש: לוח, רסיסים ופגיעות (מתחת למטרות, כדי לא להסתיר) ──
    function board(r, S, round, col) { GX.flat(r, { c0: '#161624', c1: '#0a0a10', grid: 0.035, cell: 50 * S, round: round, line: col, edge: 0.75, corner: 0.7 }); }
    function spark(x, y, R, k, seed, col) {
      if (k >= 1) return; var q = 1 - (1 - k) * (1 - k), i, a, sp;
      GX.glow(x, y, R * 4, col, 0.16 * (1 - k));
      for (i = 0; i < 12; i++) { a = seed + i * 0.5236 + Math.sin(i * 7.3 + seed) * 0.2; sp = 0.75 + (0.9 + 1.5 * Math.abs(Math.sin(i * 12.9 + seed))) * q; GX.shard(x + Math.cos(a) * R * sp, y + Math.sin(a) * R * sp, R * (0.30 - 0.12 * k), R * 0.075, a, i % 3 ? col : '#ffffff', (1 - k) * 0.9); }
    }
    function hitsGl(now, at, u, col, dpr) {
      booms.forEach(function (b) { var k = (now - b.t) / 420, p = at(b.x, b.y); if (!p) return; if (!FPS) spark(p[0], p[1], TR * u, k * 1.25, b.t, col);      /* ב-FPS רק טבעת, בלי רסיסים: הם מבלבלים */ GX.ring(p[0], p[1], TR * u * (1 + k * 1.4), (8 - 6 * k) * dpr, col, Math.max(0, 1 - k)); });
    }
    function ball(g, X, Y, RR, col, dpr) {                      // מטרה: כדור עם עומק
      if (RR <= 0) return;
      g.shadowColor = col; g.shadowBlur = 26 * dpr;
      var gr = g.createRadialGradient(X - RR * 0.3, Y - RR * 0.35, RR * 0.1, X, Y, RR);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, col);
      g.beginPath(); g.arc(X, Y, RR, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.shadowBlur = 0;
      g.beginPath(); g.arc(X, Y, RR * 0.66, 0, Math.PI * 2); g.fillStyle = '#0c0c14'; g.fill();
      g.beginPath(); g.arc(X, Y, RR * 0.46, 0, Math.PI * 2); g.fillStyle = col; g.fill();
      g.beginPath(); g.arc(X, Y, RR * 0.2, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
      g.beginPath(); g.arc(X, Y, RR, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2 * dpr; g.stroke();
    }
    function popK(t, now) { var k = Math.min(1, (now - t.born) / 160); return k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.18 * Math.sin(k * Math.PI)) : 1; }
    // מה שקורה אחרי פגיעה / החטאה. at(x, y) = איפה נקודה של הלוח נמצאת במסך, u = גודל יחידה
    function effects(g, now, at, u, col, dpr) {
      booms = booms.filter(function (b) { return now - b.t < 420; });
      if (gl()) bits = [];
      else booms.forEach(function (b) { var k = (now - b.t) / 420, p = at(b.x, b.y); if (!p) return; g.globalAlpha = 1 - k; g.strokeStyle = col; g.lineWidth = (8 - 6 * k) * dpr; g.beginPath(); g.arc(p[0], p[1], TR * u * (1 + k * 1.4), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; });
      bits = bits.filter(function (b) { return now - b.t < 500; });
      bits.forEach(function (b) { var k = (now - b.t) / 1000, p = at(b.x + b.vx * k, b.y + b.vy * k + 400 * k * k); if (!p) return; g.globalAlpha = Math.max(0, 1 - k * 2); g.fillStyle = col; g.fillRect(p[0] - 4 * u, p[1] - 4 * u, 8 * u, 8 * u); g.globalAlpha = 1; });
      g.direction = 'ltr';
      pops = pops.filter(function (p) { return now - p.t < 650; });
      pops.forEach(function (p) {
        var k = (now - p.t) / 650, q = at(p.x, p.y); if (!q) return; g.globalAlpha = 1 - k * k; g.fillStyle = p.miss ? '#ff5d5d' : '#fff';
        g.font = '900 ' + Math.round((p.miss ? 26 : 30) * u) + 'px Unbounded, Heebo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        if (p.miss) { var q2 = 12 * u; g.strokeStyle = '#ff5d5d'; g.lineWidth = 4 * dpr; g.beginPath(); g.moveTo(q[0] - q2, q[1] - q2); g.lineTo(q[0] + q2, q[1] + q2); g.moveTo(q[0] + q2, q[1] - q2); g.lineTo(q[0] - q2, q[1] + q2); g.stroke(); }
        g.fillText(p.v, q[0], q[1] - (30 + 60 * k) * u); g.globalAlpha = 1;
      });
      g.direction = 'inherit';
    }
    function drawFps(g, f, col, now) {
      var W = f.w, Hh = f.h, dpr = f.dpr, focal = Math.max(W, Hh * 1.4) / 2 / Math.tan(cfg.fov / 2 * RAD), i;
      function scr(c) { return [W / 2 + focal * c[0] / c[2], Hh / 2 - focal * c[1] / c[2]]; }
      function line(a, b) {
        var p = toCam(a[0], a[1], a[2]), q = toCam(b[0], b[1], b[2]), near = 0.15; if (p[2] < near && q[2] < near) return;
        if (p[2] < near || q[2] < near) { var t = (near - p[2]) / (q[2] - p[2]), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, near]; if (p[2] < near) p = m; else q = m; }
        var s1 = scr(p), s2 = scr(q); g.moveTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]);
      }
      var at = function (x, y) { var w = wpos({ x: x, y: y }), c = toCam(w.x, w.y, WZ); return c[2] < 0.3 ? null : scr(c); }, u = focal * FR / WZ / TR;
      if (gl()) {
        GX.hold = ctx.phase() === 'play'; GX.begin(); GX.room(yaw, pitch, focal, null, FROOM); hitsGl(now, at, u, col, dpr);
        if (ctx.phase() === 'play' && !fin) targets.forEach(function (t) { var w = wpos(t), c = toCam(w.x, w.y, WZ); if (c[2] < 0.3) return; var s = scr(c); GX.ball(s[0], s[1], focal * FR / c[2] * popK(t, now), 1, 1, col); });
        GX.end();
      } else {
      var bg = g.createRadialGradient(W / 2, Hh / 2, 0, W / 2, Hh / 2, Math.max(W, Hh) * 0.7); bg.addColorStop(0, '#181328'); bg.addColorStop(1, '#07070b'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = col; g.lineWidth = dpr; g.globalAlpha = 0.14; g.beginPath();
      for (i = -RX; i <= RX; i++) { line([i, FY, 0.2], [i, FY, WZ]); line([i, CY, 0.2], [i, CY, WZ]); }
      for (i = 1; i <= WZ; i++) { line([-RX, FY, i], [RX, FY, i]); line([-RX, CY, i], [RX, CY, i]); line([-RX, FY, i], [-RX, CY, i]); line([RX, FY, i], [RX, CY, i]); }
      g.stroke(); g.globalAlpha = 0.22; g.beginPath();
      for (i = -RX; i <= RX; i++) line([i, FY, WZ], [i, CY, WZ]);
      for (i = 0; i <= 6; i++) line([-RX, FY + i, WZ], [RX, FY + i, WZ]);
      g.stroke(); g.globalAlpha = 0.6; g.lineWidth = 2 * dpr; g.beginPath();
      line([-RX, FY, WZ], [RX, FY, WZ]); line([RX, FY, WZ], [RX, CY, WZ]); line([RX, CY, WZ], [-RX, CY, WZ]); line([-RX, CY, WZ], [-RX, FY, WZ]); g.stroke(); g.globalAlpha = 1;
      if (ctx.phase() === 'play' && !fin) targets.forEach(function (t) { var w = wpos(t), c = toCam(w.x, w.y, WZ); if (c[2] < 0.3) return; var s = scr(c); ball(g, s[0], s[1], focal * FR / c[2] * popK(t, now), col, dpr); });
      }
      effects(g, now, at, u, col, dpr);
      var gap = (5 + recoil * 8) * dpr, ln = 9 * dpr, X = W / 2, Y = Hh / 2; recoil *= 0.82;                                        // כוונת
      [['rgba(0,0,0,0.6)', 5], ['#fff', 2.4]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1] * dpr; g.beginPath(); g.moveTo(X - gap - ln, Y); g.lineTo(X - gap, Y); g.moveTo(X + gap, Y); g.lineTo(X + gap + ln, Y); g.moveTo(X, Y - gap - ln); g.lineTo(X, Y - gap); g.moveTo(X, Y + gap); g.lineTo(X, Y + gap + ln); g.stroke(); });
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, 1.8 * dpr, 0, Math.PI * 2); g.fill();
      look.hint(g, W, Hh, dpr, 'מצב FPS: לוחצים כדי לנעול את העכבר · קליק שמאלי יורה', ctx.phase() === 'over' || fin);
    }
    return {
      clock: function () { return performance.now() + base; }, restore: restore,
      state: function (s) { st = s; ctx.score(s.h[0], s.g[0]); if (ctx.role === 'spec') { specSide('h', s.h, s.hv); specSide('g', s.g, s.gv); } },
      status: function () {
        if (ctx.phase() !== 'play' || !st) return '';
        return (FPS ? 'מצב FPS · ' : '') + Math.max(0, Math.ceil((st.end - ctx.now()) / 1000)) + ' שניות';
      },
      frame: function () {
        var G = geo(), g = cv.getContext('2d'), c = colors(), S = G.s, now = performance.now(), dpr = G.f.dpr;
        g.clearRect(0, 0, G.f.w, G.f.h);
        if (gl()) { GX.size(G.f.w, G.f.h, dpr); paintCol(c); }
        if (ctx.role !== 'spec' && st && ctx.phase() === 'play' && ctx.now() >= st.end && !fin) report(true);
        if (ctx.role !== 'spec' && !fin && now - sentAt > 1000 && ctx.phase() === 'play') report(false);
        if (ctx.role !== 'spec' && ctx.srv >= 2 && st && ctx.phase() === 'play') missing(now);
        if (ctx.role !== 'spec' && !fin && ctx.phase() === 'play' && now - vAt > 70) {          // הכוונת לצופים
          var cc = FPS ? aimedAt() : cur, ck = Math.round(cc[0]) + ',' + Math.round(cc[1]);
          if (ck !== vSent) { vSent = ck; vAt = now; ctx.send({ t: 'v', c: [Math.round(cc[0]), Math.round(cc[1])] }); }
        }
        if (ctx.role !== 'spec' && st && ctx.phase() === 'play' && !fin) { var sl = Math.ceil((st.end - ctx.now()) / 1000); if (sl <= 3 && sl > 0 && sl < beeped) { beeped = sl; ctx.sfx('tick'); } }
        if (wide(G.f)) { GX.begin(); stage(g, G.f, c, now); GX.end(); return; }
        if (ctx.role === 'spec' && st && (SP.h || SP.g) && (st.hv || st.gv)) { if (gl()) GX.begin(); specFrame(g, G.f, c, now); if (gl()) GX.end(); return; }
        if (ctx.role === 'spec') {                // צופים (שרת ישן): שני פסי ניקוד
          if (gl()) { GX.begin(); GX.end(); }
          var a = st ? st.h[0] : 0, b = st ? st.g[0] : 0, mx = Math.max(1000, a, b) * 1.1;
          [[ctx.names.host, a, c.host, st ? st.h[1] : 0, 0.3], [ctx.names.guest, b, c.guest, st ? st.g[1] : 0, 0.62]].forEach(function (r) {
            var y = G.f.h * r[4], w = G.f.w * 0.84, x = G.f.w * 0.08, hgt = G.f.h * 0.14;
            rrect(g, x, y, w, hgt, hgt / 2); g.fillStyle = '#14141a'; g.fill();
            rrect(g, x, y, Math.max(hgt, w * r[1] / mx), hgt, hgt / 2); g.fillStyle = r[2]; g.fill();
            g.fillStyle = '#fff'; g.font = '900 ' + Math.round(hgt * 0.42) + 'px Unbounded, Heebo, sans-serif'; g.textBaseline = 'middle';
            g.textAlign = 'left'; g.fillText(String(r[1]), x + hgt * 0.4, y + hgt / 2);
            g.textAlign = 'right'; g.font = '800 ' + Math.round(hgt * 0.36) + 'px Heebo, Arial, sans-serif'; g.fillText(r[0] + ' · ' + r[3] + ' פגיעות', x + w - hgt * 0.4, y + hgt / 2);
          });
          return;
        }
        var col = ctx.role === 'host' ? c.host : c.guest, bx = G.x0, by = G.y0, bw = AW * S, bh = AH * S;
        g.save();
        if (FPS) { bx = by = 0; bw = G.f.w; bh = G.f.h; drawFps(g, G.f, col, now); }
        else {
          // רקע: לוח כהה עם רשת עדינה ותאורה מהמרכז
          rrect(g, bx, by, bw, bh, 18 * dpr); var bat = function (x, y) { return [bx + x * S, by + y * S]; };
          if (gl()) {
            g.clip(); GX.begin(); board([bx, by, bw, bh], S, 18 * dpr, col); GX.clip([bx, by, bw, bh]); hitsGl(now, bat, S, col, dpr);
            if (ctx.phase() === 'play' && !fin) targets.forEach(function (t) { GX.ball(bx + t.x * S, by + t.y * S, TR * S * popK(t, now), 1, 1, col); });
            GX.clip(null); GX.end();
          } else {
          var bg = g.createRadialGradient(bx + bw / 2, by + bh / 2, 0, bx + bw / 2, by + bh / 2, Math.max(AW, AH) * S * 0.7);
          bg.addColorStop(0, '#161624'); bg.addColorStop(1, '#0a0a10'); g.fillStyle = bg; g.fill(); g.clip();
          g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1; g.beginPath();
          for (var gx = 50; gx < AW; gx += 50) { g.moveTo(bx + gx * S, by); g.lineTo(bx + gx * S, by + bh); }
          for (var gy = 50; gy < AH; gy += 50) { g.moveTo(bx, by + gy * S); g.lineTo(bx + bw, by + gy * S); }
          g.stroke();
          if (ctx.phase() === 'play' && !fin) targets.forEach(function (t) { ball(g, bx + t.x * S, by + t.y * S, TR * S * popK(t, now), col, dpr); });
          }
          effects(g, now, bat, S, col, dpr);
        }
        if (st && ctx.phase() === 'play') {                     // הזמן שנשאר: פס דק למעלה
          var left = Math.max(0, Math.min(1, (st.end - ctx.now()) / 15000));
          g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(bx, by, bw, 6 * dpr); g.fillStyle = left < 0.2 ? '#ff5d5d' : col; g.fillRect(bx, by, bw * left, 6 * dpr);
        }
        g.restore();
        if (!FPS) { rrect(g, bx, by, bw, bh, 18 * dpr); g.strokeStyle = c.line; g.lineWidth = 2; g.stroke(); }
        // ניקוד (עולה בהדרגה) וקומבו
        shown += (score - shown) * 0.2; if (Math.abs(score - shown) < 1) shown = score;
        g.direction = 'ltr'; g.fillStyle = '#fff'; g.font = '900 ' + Math.round(40 * S) + 'px Unbounded, Heebo, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(String(Math.round(shown)), bx + 22 * S, by + 22 * S);
        if (combo > 1) {
          var ck = Math.min(1, (now - lastHit) / 200), cs = 1 + 0.35 * (1 - ck);
          g.font = '900 ' + Math.round(24 * S * cs) + 'px Unbounded, Heebo, sans-serif'; g.fillStyle = col; g.fillText('x' + combo, bx + 22 * S, by + 72 * S);
        }
        g.direction = 'inherit';
        if (fin && ctx.phase() !== 'over') { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.mute; g.font = '800 ' + Math.round(30 * S) + 'px Heebo, Arial, sans-serif'; g.fillText('מחכים ליריב…', bx + bw / 2, by + bh / 2); }
      },
      destroy: function () { cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove); if (look) look.destroy(); if (GX) GX.destroy(); if (gcv) gcv.remove(); if (room) room.parentNode.remove(); },
    };
  }

  var GAMES = { c4: C4, pong: Pong, aim: Aim };

  /* ───────── צלילים (duel-sound.js) ───────── */
  function sfx(kind, o) { if (window.DuelSound) window.DuelSound.play(kind, o); }
  var NOLOOP = { set: function () {}, stop: function () {} };

  /* ───────── חגיגה על המסך: קונפטי וזיקוקים לניצחון, גשם אפור להפסד ───────── */
  function Party(cv, kind, cols) {
    var t0 = performance.now(), bits = [], sparks = [], rain = [], shots = [], fed = false, i;
    if (kind === 'lose') for (i = 0; i < 70; i++) rain.push({ x: Math.random(), y: Math.random(), l: 0.04 + Math.random() * 0.07, v: 0.7 + Math.random() * 0.6 });
    else for (i = 0; i < 9; i++) shots.push(0.15 + i * 0.62 + Math.random() * 0.3);
    function paper(x, y, vx, vy) { bits.push({ x: x, y: y, vx: vx, vy: vy, a: Math.random() * 6.3, w: 3 + Math.random() * 9, s: 0.008 + Math.random() * 0.009, r: 0.45 + Math.random() * 0.6, c: cols[Math.floor(Math.random() * cols.length)], p: Math.random() * 6.3, round: Math.random() < 0.25 }); }
    return function (dt) {
      var f = fitCanvas(cv), g = cv.getContext('2d'), t = (performance.now() - t0) / 1000, U = Math.min(f.w, f.h), W = f.w / U, H = f.h / U, i;
      g.clearRect(0, 0, f.w, f.h);
      dt = Math.min(0.05, dt);
      if (kind === 'lose') {
        g.strokeStyle = 'rgba(170,185,215,0.3)'; g.lineWidth = 1.5 * f.dpr; g.beginPath();
        rain.forEach(function (d) { d.y += d.v * dt; if (d.y > 1.1) { d.y = -0.1; d.x = Math.random(); } var x = d.x * f.w, y = d.y * f.h; g.moveTo(x, y); g.lineTo(x - d.l * U * 0.12, y + d.l * U); });
        g.stroke(); return;
      }
      // שני תותחים מהצדדים, ואחר כך קונפטי שיורד מלמעלה
      if (!fed) { fed = true; for (i = 0; i < 90; i++) { var s = i % 2 ? 1 : -1, sp = 0.9 + Math.random() * 1.5, an = 0.75 + Math.random() * 0.6; paper(s > 0 ? -0.02 : W + 0.02, H * 0.95, Math.cos(an) * sp * s, -Math.sin(an) * sp); } }
      if (t < 7 && Math.random() < dt * 34) paper(Math.random() * W, -0.04, (Math.random() - 0.5) * 0.2, 0.1);
      while (shots.length && t > shots[0]) {
        shots.shift(); var cx = W * (0.14 + Math.random() * 0.72), cy = H * (0.12 + Math.random() * 0.4), col = cols[Math.floor(Math.random() * cols.length)], n = 46;
        for (i = 0; i < n; i++) { var q = i / n * 6.283, v = (0.36 + Math.random() * 0.1) * (i % 3 ? 1 : 0.55); sparks.push({ x: cx, y: cy, vx: Math.cos(q) * v, vy: Math.sin(q) * v, t: 0, l: 0.8 + Math.random() * 0.5, c: i % 3 ? col : '#ffffff' }); }
      }
      g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
      sparks = sparks.filter(function (p) { p.t += dt; return p.t < p.l; });
      sparks.forEach(function (p) {
        var d = Math.exp(-2.2 * dt); p.vx *= d; p.vy = p.vy * d + 0.22 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = 1 - p.t / p.l; g.strokeStyle = p.c; g.lineWidth = 0.006 * U; g.beginPath(); g.moveTo(p.x * U, p.y * U); g.lineTo((p.x - p.vx * 0.05) * U, (p.y - p.vy * 0.05) * U); g.stroke();
      });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      bits = bits.filter(function (p) { return p.y < H + 0.1; });
      bits.forEach(function (p) {
        var d = Math.exp(-1.7 * dt); p.vx *= d; p.vy = p.vy * d + 0.62 * dt; p.a += p.w * dt; p.p += dt * 3; p.x += (p.vx + Math.sin(p.p) * 0.09) * dt; p.y += p.vy * dt;
        g.save(); g.translate(p.x * U, p.y * U); g.rotate(p.a * 0.4); g.scale(1, Math.cos(p.a)); g.fillStyle = p.c; var s = p.s * U;
        if (p.round) { g.beginPath(); g.arc(0, 0, s, 0, 6.3); g.fill(); } else g.fillRect(-s, -s * p.r, s * 2, s * 2 * p.r);
        g.restore();
      });
    };
  }
  var TROPHY = '<svg class="dg-cup" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="dgCupB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset="0.45" stop-color="#ffc62e"/><stop offset="1" stop-color="#e08a0c"/></linearGradient><linearGradient id="dgCupH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ae22"/><stop offset="1" stop-color="#b8690a"/></linearGradient></defs>' +
    '<path fill="url(#dgCupH)" d="M30 22H12c0 26 8 40 27 44l-3-9c-9-3-14-12-15-26h9zM90 22h18c0 26-8 40-27 44l3-9c9-3 14-12 15-26h-9z"/><path fill="url(#dgCupB)" d="M28 13h64c0 35-4 59-26 65v11h14a3 3 0 0 1 3 3v7H37v-7a3 3 0 0 1 3-3h14V78C32 72 28 48 28 13z"/>' +
    '<path fill="#fff4c4" opacity="0.75" d="M37 20h9c0 23 2 39 9 49-13-6-18-23-18-49z"/><rect fill="url(#dgCupB)" x="30" y="99" width="60" height="11" rx="4"/><rect fill="#8a4f06" opacity="0.4" x="50" y="78" width="20" height="4"/><path fill="#fffaf0" d="M60 25l5.6 11.300 12.500 1.800-9 8.800 2.100 12.400L60 53.500l-11.200 5.800 2.100-12.400-9-8.800 12.500-1.800z"/></svg>';
  var ICON_VOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5h4l5-4.5v14l-5-4.5H3z"/><path class="w1" d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4l-1.4-1.4a2.5 2.5 0 0 0 0-3.6z"/><path class="w2" d="M18.3 6a8.5 8.5 0 0 1 0 12l-1.4-1.4a6.5 6.5 0 0 0 0-9.2z"/><path class="x" d="M15 9.4l1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1z"/></svg>';
  var ICON_MOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 2.6v7H5.500V9A6.500 6.500 0 0 1 11 2.600zM13 2.600A6.500 6.500 0 0 1 18.500 9v.600H13zM5.500 11.600h13V15a6.500 6.500 0 0 1-13 0z"/></svg>';
  var ICON_FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v2.5H6.5V10H4zM14 4h6v6h-2.5V6.5H14zM4 14h2.5v3.5H10V20H4zM17.5 14H20v6h-6v-2.5h3.5z"/></svg>';
  var ICON_SMALL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4H10v6H4V7.5h3.5zM14 4h2.5v3.5H20V10h-6zM4 14h6v6H7.500v-3.500H4zM14 14h6v2.500h-3.500V20H14z"/></svg>';

  /* ───────── הקרב עצמו: הגלגל, החיבור, הספירה, המשחק והתוצאה ─────────
     opts: { el, match, role: 'host'|'guest'|'spec', tok, names: {host, guest}, offset (ms: זמן השרת פחות הזמן כאן), mute, onEnd(result) } */
  function mount(opts) {
    var el = opts.el, m = opts.match, role = opts.role || 'spec';
    var names = opts.names || { host: 'GalGM', guest: m.name || 'צופה' };
    var offset = opts.offset || 0, phase = 'wait', phaseAt = 0, info = null, infoAt = 0, ws = null, closed = false, game = null, lastCount = -1, retry = 0, askOn = false;
    var loops = [], party = null, overAt = 0, shownRes = false;
    el.innerHTML =
      (m.game === 'aim' ? sbw() : '') + '<div class="dg g-' + esc(m.game) + (role === 'spec' ? ' is-spec' : '') + '"><div class="dg-top"><div class="dg-p is-host"><span class="dg-n">' + esc(names.host) + '</span><b class="dg-s" data-s="h">0</b></div>' +
      '<div class="dg-mid"><span class="dg-game"></span><span class="dg-status"></span></div>' +
      '<div class="dg-p is-guest"><b class="dg-s" data-s="g">0</b><span class="dg-n">' + esc(names.guest) + '</span></div>' + (role === 'spec' ? '' : '<button class="dg-full" type="button" aria-label="מסך מלא" title="מסך מלא (F)">' + ICON_FULL + '</button>') +
      (role === 'spec' || m.game !== 'sniper' ? '' : '<div class="dg-mb"><button class="dg-sb" type="button" aria-label="רגישות העכבר" title="רגישות העכבר" aria-expanded="false">' + ICON_MOUSE + '</button><div class="dg-mp" hidden></div></div>') +
      (opts.mute || !window.DuelSound || !window.DuelSound.volume ? '' : '<div class="dg-vol"><button class="dg-vb" type="button" aria-label="עוצמת הקול" title="עוצמת הקול" aria-expanded="false">' + ICON_VOL + '</button>' +
        '<div class="dg-vp" hidden><input class="dg-vr" type="range" min="0" max="100" step="1" aria-label="עוצמת הקול של המשחק"><button class="dg-vm" type="button"></button></div></div>') + '</div>' +
      '<div class="dg-stage"><canvas class="dg-wheel"></canvas><canvas class="dg-cv"></canvas><div class="dg-over" hidden></div><canvas class="dg-fx" hidden></canvas><div class="dg-net" role="status" hidden></div>' + '</div></div>';
    var q = function (s) { return el.querySelector(s); };
    if (m.game === 'c4') [].forEach.call(el.querySelectorAll('.dg-s'), function (x) { x.hidden = true; });
    var box = q('.dg'), wheel = q('.dg-wheel'), cv = q('.dg-cv'), over = q('.dg-over'), fxcv = q('.dg-fx'), statusEl = q('.dg-status'), gameEl = q('.dg-game'), fullB = q('.dg-full'), unit = m.game === 'race' ? '%' : '';
    if (role !== 'spec') box.addEventListener('contextmenu', function (e) { e.preventDefault(); });      // קליק ימני בטעות באמצע משחק: בלי תפריט של הדפדפן
    var clk = netClock(offset, function () { return phase === 'play'; }), now = clk.now;
    var ctx = {
      canvas: cv, role: role, pov: role === 'spec' ? opts.pov || null : null, big: opts.big || 1, seed: m.seed >>> 0, map: m.map | 0, device: m.device, names: names, now: now,
      phase: function () { return phase; },
      left: function () { return Math.max(0, phaseAt - now()); },                    // כמה נשאר בספירה (מילישניות)
      result: function () { return phase === 'over' && info ? info.result : null; }, // מי ניצח, לרגע הניצחון בתוך המשחק
      send: function (o) { if (o.t === 'pos') { remember(recent, o); if (hold) return; } if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); },      // hold: החיבור חזר, וקודם נשלח מה שחסר
      rtt: clk.rtt, jit: clk.jit, echo: clk.echo,
      score: function (a, b) { sc('h', a); sc('g', b); },
      sfx: function (k, o) { if (!opts.mute) sfx(k, o); },
      loop: function (k) { if (opts.mute || role === 'spec' || !window.DuelSound || phase === 'over') return NOLOOP; var h = window.DuelSound.loop(k); loops.push(h); return h; },
    };
    var scWas = {};
    function sc(k, v) { if (scWas[k] === v) return; var e = q('[data-s="' + k + '"]'), up = scWas[k] !== undefined && !unit && m.game !== 'aim'; scWas[k] = v; e.textContent = v + unit; if (up) { e.classList.remove('is-up'); void e.offsetWidth; e.classList.add('is-up'); } }
    if (!opts.mute && window.DuelSound && window.DuelSound.wake) window.DuelSound.wake();
    if (GAMES[m.game]) game = GAMES[m.game](ctx);
    /* ── עוצמת הקול: כפתור רמקול למעלה, פס להנמכה וכפתור השתקה ── */
    var volBox = q('.dg-vol');
    if (volBox) {
      box.classList.add('has-vol');
      var vb = q('.dg-vb'), vp = q('.dg-vp'), vr = q('.dg-vr'), vm = q('.dg-vm');
      var volShow = function () {
        var o = window.DuelSound.volume(), off = o.m || o.v === 0;
        vr.value = Math.round(o.v * 100); vr.style.setProperty('--p', Math.round(o.v * 100) + '%');
        vb.classList.toggle('is-off', off); vb.classList.toggle('is-low', !off && o.v < 0.5);
        vm.textContent = o.m ? 'להחזיר את הקול' : 'השתקה'; vm.setAttribute('aria-pressed', o.m ? 'true' : 'false');
        vb.setAttribute('aria-label', off ? 'הקול מושתק' : 'עוצמת הקול');
      };
      var volOpen = function (on) { vp.hidden = !on; vb.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      vb.addEventListener('click', function (e) { e.stopPropagation(); volOpen(vp.hidden); });
      vr.addEventListener('input', function () { window.DuelSound.volume(vr.value / 100, false); volShow(); });
      vm.addEventListener('click', function () { var o = window.DuelSound.volume(); window.DuelSound.volume(o.m && o.v === 0 ? 0.6 : null, !o.m); volShow(); });
      var volAway = function (e) { if (!vp.hidden && !volBox.contains(e.target)) volOpen(false); };
      document.addEventListener('pointerdown', volAway, true);
      volBox.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { volOpen(false); vb.focus(); } });
      volShow();
    }
    /* ── סנייפר: כפתור עכבר למעלה, לשנות רגישות בכל רגע ── */
    var senBox = q('.dg-mb'), senAway = null;
    if (senBox) {
      snSens.sync(); box.classList.add('has-sens'); var sb = senBox.firstChild, sp = senBox.lastChild; sp.appendChild(sensUi());
      var senOpen = function (on) { sp.hidden = !on; sb.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      sb.addEventListener('click', function (e) { e.stopPropagation(); senOpen(sp.hidden); sb.blur(); });
      senAway = function (e) { if (!sp.hidden && !senBox.contains(e.target)) senOpen(false); };
      document.addEventListener('pointerdown', senAway, true);
      senBox.addEventListener('keydown', function (e) { if (e.key === 'Escape') { senOpen(false); sb.focus(); } }, true);
    }
    /* ── צופים באתר: כפתורים לבחור על מי מסתכלים (opts.pick) ── */
    var POVS = { sniper: [['host'], ['guest'], ['', 'מבט על']], race: [['', 'שניהם'], ['host'], ['guest'], ['top', 'מבט על']], aim: [['', 'שניהם'], ['host'], ['guest']] }[m.game];
    var povBar = null;
    if (role === 'spec' && opts.pick && POVS) {
      ctx.pick = true; povBar = document.createElement('div'); povBar.className = 'dg-pov'; povBar.setAttribute('role', 'group'); povBar.setAttribute('aria-label', 'על מי מסתכלים');
      povBar.innerHTML = POVS.map(function (p) { return '<button type="button" data-pov="' + p[0] + '" class="is-' + (p[0] || 'all') + '"' + ((ctx.pov || '') === p[0] ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(p[1] || names[p[0]]) + '</button>'; }).join('');
      q('.dg-stage').appendChild(povBar);
      povBar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        ctx.pov = b.dataset.pov || null;
        [].forEach.call(povBar.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        b.blur();
      });
    }
    function quiet() { loops.forEach(function (h) { h.stop(); }); loops = []; }

    /* ── מסך מלא: באייפון אין מסך מלא אמיתי, אז המשחק פשוט תופס את כל הדף ── */
    var wide = false;
    function setWide(on) {
      wide = on; box.classList.toggle('is-full', on); document.documentElement.classList.toggle('dg-lock', on);
      fullB.innerHTML = on ? ICON_SMALL : ICON_FULL; fullB.setAttribute('aria-label', on ? 'יציאה ממסך מלא' : 'מסך מלא'); fullB.title = (on ? 'יציאה ממסך מלא' : 'מסך מלא') + ' (F)';
    }
    function toggleFull() {
      if (wide) { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); setWide(false); return; }
      setWide(true);
      try { var p = box.requestFullscreen && box.requestFullscreen(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    function fsChange() { if (!document.fullscreenElement && wide) setWide(false); }
    function fsKey(e) { if (key(e) === 'f' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) { e.preventDefault(); toggleFull(); } }
    function sayGo() { if (role === 'host' && phase === 'ask' && ws && ws.readyState === 1) { ws.send(JSON.stringify({ t: 'go' })); ctx.sfx('tap'); } }
    function goKey(e) { if (role === 'host' && phase === 'ask' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); sayGo(); } }
    over.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.dg-ask-b')) sayGo(); });
    window.addEventListener('keydown', goKey);
    if (fullB) { fullB.addEventListener('click', function () { toggleFull(); fullB.blur(); }); document.addEventListener('fullscreenchange', fsChange); window.addEventListener('keydown', fsKey); }

    function showOver(html) { over.hidden = !html; over.innerHTML = html || ''; }
    function resultHtml(r) {
      var me = role === 'spec' ? null : role, txt, cls, win = r.winner !== 'draw' && (!me || r.winner === me);
      if (r.winner === 'draw') { txt = 'תיקו'; cls = 'is-draw'; }
      else if (!me) { txt = esc(names[r.winner]) + ' ניצח'; cls = 'is-win is-' + r.winner; }
      else { txt = win ? 'ניצחת!' : 'הפסדת'; cls = (win ? 'is-win' : 'is-lose') + ' is-' + r.winner; }
      var note = r.forfeit ? '<p class="dg-note">' + esc(names[r.forfeit]) + ' התנתק</p>' : '';
      var side = function (k, v) { return '<span class="dg-fs is-' + k + (r.winner === k ? ' is-first' : '') + '"><i>' + esc(names[k]) + '</i>' + (m.game === 'c4' ? '' : '<b>' + v + unit + '</b>') + '</span>'; };
      return '<div class="dg-res ' + cls + '">' + (win ? '<canvas class="dg-rays"></canvas>' + TROPHY : '') + '<span class="dg-res-t">' + txt + '</span><div class="dg-final">' + side('host', r.sh) + '<em></em>' + side('guest', r.sg) + '</div>' + note + (opts.exits ? '<div class="dg-exit" hidden>' + opts.exits + '</div>' : '') + '</div>';
    }
    /* ── הגרלת המפה: התמונות של כל המפות, הסימון קופץ ביניהן ונעצר על המפה שיצאה (m.map, מהשרת). אותו דבר אצל שניהם ובשידור ── */
    var DS = window.DuelShared || {}, maps = DS.mapNames && DS.mapNames[m.game], mapT = maps ? DS.mapMs(m.game) : 0, ROLL = 3300, mapOn = false, mapKey = '', mapCards = null, hop = -1, mapDone = false, asked = false;      // asked = כבר ראו את העולם מאחורי "אני מוכן", אז בספירה לא חוזרים לתמונת המפה
    var mapPics = (maps || []).map(function (n, i) { var im = new Image(); im.src = new URL('maps/' + m.game + '-' + i + '.webp', document.baseURI).href; return im.src; }); if (maps) new Image().src = new URL('img/glow.webp', document.baseURI).href;
    function mapScreen(t, left) {                               // t = כמה זמן עבר מאז שהגלגל נגמר, left = מספר בספירה (או 0)
      var win = (m.map | 0) % maps.length;
      if (!mapOn) {
        mapOn = true; showOver('<div class="dg-maps n' + maps.length + '"><div class="dg-mrow">' + maps.map(function (n, i) { return '<figure class="dg-map"><span class="dg-mpic"><img src="' + esc(mapPics[i]) + '" alt=""></span><figcaption>' + esc(n) + '</figcaption></figure>'; }).join('') + '</div><div class="dg-mtxt"><span>מגרילים מפה…</span><b></b></div></div>');
        over.classList.add('is-maps'); mapCards = over.querySelectorAll('.dg-map'); hop = -1; mapDone = false; mapKey = '';
      }
      fitMaps();
      var k = clamp01(t / ROLL), H = maps.length * Math.ceil(20 / maps.length) + win, at = Math.min(H, Math.floor((H + 1) * (1 - Math.pow(1 - k, 2.5))));
      if (at !== hop) { hop = at; [].forEach.call(mapCards, function (c, i) { c.classList.toggle('is-at', i === at % maps.length); }); if (t < ROLL) ctx.sfx('wheel', { v: 1.6, gap: 45 }); }
      if (t >= ROLL + 150 && !mapDone) {
        var rb = over.querySelector('.dg-mrow').getBoundingClientRect(), cb = mapCards[win].getBoundingClientRect();      // המפה שיצאה מחליקה לאמצע
        mapCards[win].style.setProperty('--dx', rb.left + rb.width / 2 - cb.left - cb.width / 2 + 'px'); mapCards[win].style.setProperty('--dy', rb.top + rb.height / 2 - cb.top - cb.height / 2 + 'px');
        mapDone = true; over.querySelector('.dg-maps').classList.add('is-done'); mapCards[win].classList.add('is-win');
        over.querySelector('.dg-mtxt').innerHTML = '<span>המפה שתשוחק היא</span><b>' + esc(maps[win]) + '</b>'; if (t < ROLL + 1500) ctx.sfx('picked');
      }
      if (left && left !== lastCount) {
        lastCount = left; ctx.sfx('tick'); var o = mapCards[win].querySelector('.dg-mnum'); if (o) o.remove();
        mapCards[win].querySelector('.dg-mpic').insertAdjacentHTML('afterend', '<i class="dg-mnum">' + left + '</i>'); over.classList.toggle('is-out', left === 1);      // ב-1 המסך נמס והמשחק נחשף
      }
    }
    // כמה מפות בשורה: מה שנותן את התמונות הכי גדולות ועדיין הכול נכנס, בכל גודל חלון
    function fitMaps() {
      var b = over.getBoundingClientRect(), key = Math.round(b.width) + 'x' + Math.round(b.height); if (key === mapKey || !b.width) return; mapKey = key; fitRes();
      var u = parseFloat(over.style.getPropertyValue('--u')) || 5, n = maps.length, best = 0, cols = 1, c, r, w, row = over.querySelector('.dg-mrow');
      for (c = 1; c <= n; c++) { r = Math.ceil(n / c); w = Math.min((b.width * 0.94 - (c - 1) * 2.4 * u) / c, ((b.height * 0.93 - 23 * u - (r - 1) * 2.4 * u) / r - 6 * u) / 0.625, 48 * u); if (w > best + 1) { best = w; cols = c; } }
      row.style.setProperty('--w', best.toFixed(1) + 'px'); row.style.width = Math.ceil(cols * best + (cols - 1) * 2.4 * u + 2) + 'px'; row.style.setProperty('--ws', Math.min(1.62, b.width * 0.96 / best, ((b.height - 23 * u) / 2 - 4 * u) / (2.8 * u + 0.3125 * best)).toFixed(3));
    }
    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function mapsOff() { if (mapOn) { mapOn = false; over.classList.remove('is-maps', 'is-out'); showOver(''); } }
    var resU = ''; function fitRes() { var b = over.getBoundingClientRect(), u = Math.min(b.width, b.height * 1.15) / 100 + 'px'; if (u !== resU) over.style.setProperty('--u', resU = u); }
    function reveal(r) {
      shownRes = true; showOver(resultHtml(r)); over.className = 'dg-over is-res ' + over.firstChild.className.replace('dg-res ', '');
      var won = r.winner === role, c = colors(), wc = r.winner === 'host' ? c.host : c.guest, ex = over.querySelector('.dg-exit');
      if (ex) setTimeout(function () { ex.hidden = false; }, 1600);      // הכפתורים מופיעים אחרי רגע, שלא ילחצו עליהם בטעות מתוך המשחק
      rayF = rays();
      if (role !== 'spec') ctx.sfx(r.winner === 'draw' ? 'draw' : won ? 'win' : 'lose');
      if (r.winner !== 'draw') { fxcv.hidden = false; party = Party(fxcv, role !== 'spec' && !won ? 'lose' : 'win', [wc, '#ffd23f', '#ffffff', '#2fd4ff', wc, '#5ee08a']); }
    }
    // קרני אור מאחורי הגביע. תמונה מוכנה שמסתובבת בתוך הציור עצמו (סיבוב ב-CSS עצר את המסך לרגע בכל פעם שאנימציה אחרת נגמרה)
    var rayF = null;
    function rays() {
      var c = over.querySelector('canvas.dg-rays'); if (!c) return null; var N = 1024, S = document.createElement('canvas'), o, g, k, a, q, t0 = performance.now(); c.width = c.height = S.width = S.height = N; o = c.getContext('2d'); g = S.getContext('2d'); g.translate(N / 2, N / 2); g.fillStyle = getComputedStyle(c).color; g.beginPath();
      for (k = 0; k < 18; k++) { a = (k * 20 - 90) * Math.PI / 180; q = a + 7 * Math.PI / 180; g.moveTo(0, 0); g.lineTo(Math.cos(a) * N, Math.sin(a) * N); g.lineTo(Math.cos(q) * N, Math.sin(q) * N); g.closePath(); }
      g.fill(); g.globalCompositeOperation = 'destination-in'; q = g.createRadialGradient(0, 0, N * 0.028, 0, 0, N * 0.424); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-N / 2, -N / 2, N, N);
      return function () { var t = (performance.now() - t0) / 1000; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, N, N); o.globalAlpha = Math.min(1, t / 0.8); o.translate(N / 2, N / 2); o.rotate(t * 0.2417); o.drawImage(S, -N / 2, -N / 2); };
    }
    function onInfo(i) {
      if (!info || !info.here || info.here.host !== i.here.host || info.here.guest !== i.here.guest) infoAt = performance.now(); info = i;
      var prev = phase; phase = i.phase; phaseAt = i.at;
      if (phase !== 'ask' && askOn) { askOn = false; over.classList.remove('is-ask'); showOver(''); }
      if (phase === 'over' && prev !== 'over' && i.result) {
        overAt = performance.now() + (i.result.forfeit || m.game === 'aim' ? 250 : m.game === 'c4' ? 3700 : 2700);      // רגע הניצחון קורה בתוך המשחק עצמו, ורק אחריו התוצאה (בארבע בשורה גם הלוח נשפך)
        quiet();
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        if (opts.onEnd) opts.onEnd(i.result);
      }
      if (phase === 'play' && prev !== 'play') ctx.sfx('go');
    }
    /* החיבור. נפל: חוזרים לבד, מהר. נתקע בלי להיסגר (מעבר מ-Wi-Fi לסלולרי, מחשב שהתעורר): השרת לא עונה כמה שניות, אז פותחים חיבור חדש.
       recent = לאן זזתי בשניות האחרונות. השרת אומר עד איפה הוא קיבל, ומה שחסר נשלח שוב, כדי שלא אחזור אחורה */
    var recent = [], hold = false, pingAt = 0, openAt = 0, againT = 0, heard = performance.now(), askAt = 0, askN = 0, downAt = 0, flaps = 0, moved = false, hellos = 0, agains = [], pid = Math.random().toString(36).slice(2, 12), netEl = q('.dg-net');
    ctx.quiet = function () { return opts.socket || role === 'spec' ? 0 : performance.now() - heard; };      // כמה זמן השרת שותק
    ctx.again = function (f) { agains.push(f); };                                                          // מה לשלוח שוב אחרי שהחיבור חזר (מקש שעוד לחוץ)
    function connect() {
      clearTimeout(againT); if (closed) return; var t = performance.now(); openAt = t; askAt = 0; hold = hellos > 0 && !opts.socket; clk.reset();
      var w = ws = opts.socket ? opts.socket() : new WebSocket(ARENA + '/room/' + m.id + (opts.tok ? '?t=' + opts.tok + '&w=' + pid + (document.hidden ? '&bg=1' : '') : ''));      // socket = הקלטה של קרב (duel.js) במקום השרת
      w.onmessage = function (e) {
        if (w !== ws) return; var x; try { x = JSON.parse(e.data); } catch (er) { return; }
        heard = performance.now(); if (x.now) clk.sync(x.now);
        if (x.t === 's') { if (game) game.state(x.s, x.now || now()); }
        else if (x.t === 'hello') { ctx.srv = x.v || 1; hold = false; if (x.k >= 0) recent.forEach(function (o) { if (o.k > x.k && w.readyState === 1) w.send(JSON.stringify(o)); }); if (hellos++) agains.forEach(function (f) { f(); }); }      // מאיזו גרסה של השרת מגיעות ההודעות
        else if (x.t === 'info') onInfo(x);
        else if (x.t === 'pong') clk.pong(x.id);
        else if (x.t === 'bye') { moved = true; elsewhere(); }
        else if (x.t === 'log' && game && game.restore) game.restore(x);
      };
      w.onopen = function () { if (w !== ws) return; retry = 0; downAt = 0; heard = performance.now(); if (role !== 'spec') [0, 120, 240, 360].forEach(function (d) { setTimeout(ping, d); }); };
      w.onclose = function (e) { if (w !== ws) return; if (e && e.code === 4001 && !moved) { moved = true; elsewhere(); } lost(); };
    }
    function lost() {
      if (closed || moved || phase === 'over') return; var t = performance.now(); if (!downAt) downAt = t; flaps = t - openAt < 3000 ? flaps + 1 : 0;
      againT = setTimeout(connect, flaps > 4 ? 5000 : Math.min(role === 'spec' ? 5000 : 2000, 400 * Math.pow(2, retry++)) + (role === 'spec' ? Math.random() * 400 : 0));
    }
    function drop() { var w = ws; if (w) { w.onopen = w.onclose = w.onmessage = null; try { w.close(); } catch (e) {} } lost(); }
    function ping() { if (!ws || ws.readyState !== 1 || opts.socket) return; pingAt = performance.now(); var p = clk.ping(); if (document.hidden) p.h = 1; ctx.send(p); }
    function watch() {
      if (!ws || opts.socket || closed || moved || phase === 'over') return; var t = performance.now();
      if (ws.readyState === 0) { if (t - openAt > 6000) drop(); return; } if (ws.readyState !== 1) return;
      if (askAt && heard >= askAt) askAt = 0;
      if (askAt && ++askN > 3 && t - askAt > 1100) { if (!downAt) downAt = t; drop(); }
      else if (!askAt && t - heard > 1000) { askAt = t; askN = 0; ping(); }
      else if (role !== 'spec' && (clk.pings() < 7 || t - pingAt > 2000)) ping();
    }
    function back() { if (!ws || opts.socket || closed || moved || phase === 'over') return; if (ws.readyState > 1 || (ws.readyState === 1 && performance.now() - heard > 1300)) { retry = 0; clearTimeout(againT); if (ws.readyState > 1) connect(); else drop(); } }
    function seen() { if (!document.hidden) watch(); }
    window.addEventListener('online', back); document.addEventListener('visibilitychange', seen);
    // אותו שחקן פתח את הקרב בעוד חלון: ממשיכים רק באחרון, ולא נלחמים עליו
    function elsewhere() { over.classList.remove('is-ask'); askOn = false; showOver('<div class="dg-ask"><span class="dg-ask-g">הקרב פתוח בחלון אחר</span><button class="dg-ask-b dg-here" type="button">להמשיך כאן</button></div>'); over.classList.add('is-ask'); over.querySelector('.dg-here').addEventListener('click', function (e) { e.stopPropagation(); moved = false; retry = 0; over.classList.remove('is-ask'); showOver(''); connect(); }); }
    function netText() {
      if (moved || opts.socket || (phase !== 'play' && phase !== 'count')) return ''; var t = performance.now();
      if (role !== 'spec' && ws && ((ws.readyState !== 1 && downAt && t - downAt > 700) || (phase === 'play' && t - heard > 2200))) return 'החיבור נפל. מתחברים מחדש…';
      var h = info && info.here, r = !h ? '' : !h.host ? 'host' : !h.guest ? 'guest' : ''; if (!r || r === role || t - infoAt < 900) return '';      // חזר תוך רגע: לא מבהילים
      return '<bdi>' + esc(names[r]) + '</bdi> התנתק · מחכים עוד ' + Math.max(0, Math.ceil(info.aw && info.aw[r] ? (info.aw[r] - now()) / 1000 : 15 - (t - infoAt) / 1000));
    }
    var netWas = ''; function netShow() { var s = netText(); if (s === netWas || !netEl) return; netWas = s; netEl.hidden = !s; if (s) netEl.innerHTML = s; }
    // מתחברים לחדר רק כשהגלגל כמעט נעצר (צופים ב-OBS מתחברים רק לקרב שמתנהל)
    var connectAt = (m.spin_at || 0) + (opts.noWheel ? 0 : WHEEL_MS + mapT - 2500);
    var last = performance.now(), raf = 0, peg = -1, picked = false, since = -1e15;
    // כותבים לדף רק כשמשהו באמת השתנה: כתיבה של אותה מילה בכל תמונה גרמה לדפדפן לסדר ולצייר את הפס העליון 360 פעם בשנייה
    function txt(e, v) { if (e.__t !== v) { e.__t = v; e.textContent = v; } }
    function hid(e, v) { if (e.hidden !== v) e.hidden = v; }
    function frame(t) {
      var dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); last = t; netShow(); if (moved) { raf = requestAnimationFrame(frame); return; }
      var n = now(), sinceSpin = since = Math.max(since, (role === 'spec' ? Date.now() + (opts.offset || 0) : n) - (m.spin_at || 0));      // הגלגל אף פעם לא חוזר אחורה: צופה בסנייפר מקבל מהחדר שעון של לפני 3 שניות
      var showWheel = sinceSpin < WHEEL_MS && phase === 'wait' && !opts.noWheel, showMaps = maps && ((phase === 'wait' && sinceSpin >= WHEEL_MS && sinceSpin < WHEEL_MS + mapT) || (phase === 'count' && !asked && (mapOn || sinceSpin < WHEEL_MS + mapT + 5000)));
      if (!showMaps) mapsOff();
      if (!showWheel) hid(wheel, true); hid(cv, showWheel);
      if (povBar) hid(povBar, phase !== 'play');          // הכפתורים רק בזמן המשחק (לא על הגרלת המפה והתוצאה)
      if (showWheel) {
        var wl = m.wheel && m.wheel.length ? m.wheel : [m.game], landed = sinceSpin > window.DuelWheel.SPIN_MS;
        hid(wheel, false); var pg = window.DuelWheel.draw(wheel, wl, m.game, m.seed >>> 0, sinceSpin, LABELS);
        if (role !== 'spec') { if (pg !== peg && peg >= 0 && !landed) ctx.sfx('wheel', { gap: 45 }); if (landed && !picked) { picked = true; ctx.sfx('picked'); } }
        peg = pg;
        txt(gameEl, landed ? (LABELS[m.game] || m.game) : '1V1');
        txt(statusEl, landed ? 'יצא: ' + (LABELS[m.game] || m.game) : 'מגרילים משחק…');
        if (!over.hidden) showOver('');
        if (game && game.idle && (sinceSpin < 0 || sinceSpin > window.DuelWheel.SPIN_MS + 1500)) game.idle();
      } else {
        if (!ws && !opts.noNet && n >= connectAt) connect();
        txt(gameEl, LABELS[m.game] || m.game);
        if (game) game.frame(dt);
        if (showMaps) {
          var mleft = phase === 'count' ? Math.max(1, Math.ceil((phaseAt - n) / 1000)) : 0;
          mapScreen(sinceSpin - WHEEL_MS, mleft); txt(statusEl, mleft ? 'מתחילים' : mapDone ? 'מפה: ' + maps[(m.map | 0) % maps.length] : 'מגרילים מפה…');
        } else if (phase === 'wait') {
          var here = info ? info.here : { host: false, guest: false };
          var who = !here.host ? names.host : !here.guest ? names.guest : '';
          txt(statusEl, who ? 'מחכים ל-' + who + '…' : 'מתחילים…');
          showOver(who ? '<div class="dg-wait"><span class="dg-spin"></span>מחכים ל-' + esc(who) + '</div>' : '');
        } else if (phase === 'ask') {                         // הגלגל נגמר: המשחק מתחיל רק כש-GalGM לוחץ "אני מוכן"
          txt(statusEl, role === 'host' ? 'מוכן?' : 'מחכים…');
          if (!askOn) {
            askOn = asked = true; lastCount = -1;
            var mp = maps ? '<span class="dg-ask-m">מפה: ' + esc(maps[(m.map | 0) % maps.length]) + '</span>' : '';
            showOver(role === 'host' ?
              '<div class="dg-ask"><span class="dg-ask-g">' + esc(LABELS[m.game] || m.game) + '</span>' + mp + '<button class="dg-ask-b" type="button">אני מוכן</button><span class="dg-ask-k">או מקש רווח</span></div>' :
              '<div class="dg-ask"><span class="dg-ask-g">' + esc(LABELS[m.game] || m.game) + '</span>' + mp + '<div class="dg-wait"><span class="dg-spin"></span>מחכים ש-' + esc(names.host) + ' יהיה מוכן</div></div>');
            over.classList.add('is-ask'); if (senBox) over.querySelector('.dg-ask').appendChild(sensUi(true));
          }
        } else if (phase === 'count') {
          var left = Math.max(1, Math.ceil((phaseAt - n) / 1000));
          if (left !== lastCount) { lastCount = left; ctx.sfx('tick'); showOver('<div class="dg-count">' + left + '</div>'); }
          txt(statusEl, 'מתחילים');
        } else if (phase === 'play') {
          txt(statusEl, game && game.status ? game.status() : '');
          if (!over.hidden) showOver('');
        } else if (phase === 'over' && info && info.result) {
          txt(statusEl, 'נגמר');
          if (!shownRes) { if (!over.hidden) showOver(''); if (performance.now() >= overAt) reveal(info.result); }
          if (shownRes) fitRes();
          if (rayF) rayF();
          if (party) party(dt);
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    // החיבור לא תלוי בציור (לשונית ברקע עוצרת את הציור, אבל השחקן עדיין צריך להיות מחובר)
    var tock = 0, poke = setInterval(function () {
      if (!ws && !opts.noNet && now() >= connectAt) connect(); else watch();
      if (++tock % 2 === 0 && role !== 'spec' && ctx.srv >= 2 && phase !== 'over' && game && game.clock) ctx.send({ t: 'k', k: game.clock() });      // GALGAIM: השעון של הדף, כדי שהשרת ידע מה ההפרש ביניהם (במשחקים האחרים הוא נשלח מתוך המשחק)
    }, 250);
    return {
      destroy: function () { document.documentElement.classList.remove('is-aim');
        closed = true; clearInterval(poke); clearTimeout(againT); window.removeEventListener('online', back); document.removeEventListener('visibilitychange', seen); cancelAnimationFrame(raf); if (ws) try { ws.close(); } catch (e) {} if (game && game.destroy) game.destroy(); quiet();
        if (wide) toggleFull();
        if (volBox) document.removeEventListener('pointerdown', volAway, true); if (senAway) document.removeEventListener('pointerdown', senAway, true);
        document.removeEventListener('fullscreenchange', fsChange); window.removeEventListener('keydown', fsKey); window.removeEventListener('keydown', goKey); el.innerHTML = '';
      },
      phase: function () { return phase; },
      overFor: function () { return phase === 'over' ? performance.now() - overAt : 0; },
    };
  }

  // הגופנים של האתר, כדי שהכתב שבתוך המשחק יהיה מוכן לפני שהוא מתחיל
  if (document.fonts && document.fonts.load) ['900 60px Unbounded', '800 40px Unbounded', '900 60px Heebo', '700 20px Heebo', '900 60px GM'].forEach(function (f) { try { document.fonts.load(f, 'אבג 123 ABC').catch(function () {}); } catch (e) {} });

  /* חזרה נסתרת, פעם אחת בדף: "אני מוכן" והספירה מצוירים כמעט שקופים בזמן ההמתנה לקרב. הציור הראשון של אותיות ענק עוצר את התמונה לרבע שנייה, וכך זה לא קורה באמצע קרב */
  var ghosted = false;
  function ghost() {
    if (ghosted || !document.body) return; ghosted = true; var gx = window.Duel.gfx; if (gx && gx.wake) setTimeout(gx.wake, 1200);
    var d = document.createElement('div'), L = ['<div class="dg-over"><div class="dg-wait"><span class="dg-spin"></span>מחכים ל-GalGM…</div></div>', '<div class="dg-over is-ask"><div class="dg-ask"><span class="dg-ask-g">' + esc(LABELS.sniper) + '</span><span class="dg-ask-m">מפה: ' + esc(LABELS.race) + '</span><button class="dg-ask-b" type="button" tabindex="-1">אני מוכן</button><span class="dg-ask-k">או מקש רווח</span></div></div>'].concat(['3', '2', '1'].map(function (n) { return '<div class="dg-over"><div class="dg-count">' + n + '</div></div>'; }));
    d.className = 'dg is-3d'; d.setAttribute('aria-hidden', 'true'); d.inert = true; d.style.cssText = 'position:fixed;inset:0;margin:0;border:0;background:none;opacity:.004;pointer-events:none;z-index:1'; document.body.appendChild(d);
    (function go() { if (!L.length) { d.remove(); return; } d.innerHTML = L.shift(); setTimeout(go, L.length === 3 ? 900 : 350); })();
  }

  // המשחקים בקובץ השני (duel-games2.js) נרשמים כאן
  window.Duel = { ghost: ghost, mount: mount, labels: LABELS, WHEEL_MS: WHEEL_MS, arena: ARENA, sfx: sfx, games: GAMES,
    h: { fitCanvas: fitCanvas, rrect: rrect, colors: colors, rng: rng, esc: esc, key: key, mouseLook: mouseLook, snSens: snSens, pongCore: pongCore, netClock: netClock, remember: remember, trail: trail } };
})();
