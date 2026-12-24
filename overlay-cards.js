/* ============================================================
   GalGM · overlay-cards.js – התנועה של הכרטיסים בשכבה של OBS: כניסה ויציאה, קונפטי, ניקוד שרץ,
   טקסט TTS שנדלק עם הקול, ושם שיר ארוך שזז. כשכרטיס לא על המסך שום דבר כאן לא מצויר.
   הלוגיקה (מתי ומה מציגים) ב-overlay.js, העיצוב ב-overlay.css.
   window.GMCards = { on, off, song, bar, tts, ttsPlay, aim, pvp, join, win }      join, win = הכרטיסים של גלגל המזל
   ============================================================ */
(function () {
  'use strict';
  var PI = Math.PI, fxs = {};
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function R(a, b) { return a + Math.random() * (b - a); }
  function text(e, v) { if (e.textContent !== v) e.textContent = v; }

  /* ═════════ קונפטי וניצוצות ═════════ */
  function Fx(card) {
    var cv = document.querySelector('#' + card + ' .k-fx'), g = cv && cv.getContext('2d'), L = [], raf = 0, last = 0; if (!g) return { burst: function () {} };
    function step(now) {
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016), i; last = now; g.clearRect(0, 0, cv.width, cv.height);
      for (i = L.length - 1; i >= 0; i--) {
        var p = L[i]; p.a += dt; if (p.a < 0) continue; if (p.a > p.l || p.y > cv.height + 20) { L.splice(i, 1); continue; }
        var dr = Math.exp(-dt * p.d); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += (p.vx + Math.sin(p.a * p.w + p.f) * p.s) * dt; p.y += p.vy * dt; g.globalAlpha = Math.min(1, (p.l - p.a) * 3); g.fillStyle = p.c;
        if (p.k) { var v = Math.hypot(p.vx, p.vy) || 1, n = Math.min(34, v * 0.05); g.lineWidth = p.z; g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx / v * n, p.y - p.vy / v * n); g.stroke(); }
        else { g.setTransform(Math.cos(p.a * p.r + p.f), Math.sin(p.a * p.r + p.f), -Math.sin(p.a * p.r + p.f) * Math.cos(p.a * p.q), Math.cos(p.a * p.r + p.f) * Math.cos(p.a * p.q), p.x, p.y); g.fillRect(-p.z, -p.z * 0.6, p.z * 2, p.z * 1.2); g.setTransform(1, 0, 0, 1, 0, 0); }
      }
      g.globalAlpha = 1; if (L.length) raf = requestAnimationFrame(step); else { raf = 0; cv.hidden = true; g.clearRect(0, 0, cv.width, cv.height); }
    }
    function open() { if (cv.hidden) { cv.hidden = false; cv.width = cv.clientWidth; cv.height = cv.clientHeight; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
    // x, y ביחס לכרטיס (הפינה השמאלית העליונה)
    return { burst: function (x, y, n, o) {
      open(); for (var i = 0; i < n && L.length < 420; i++) { var a = R(o.a0, o.a1), v = R(o.v * 0.35, o.v), sp = o.k || 0; L.push({ x: x + 140 + R(-8, 8), y: y + 190 + R(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: sp ? 520 : 620, d: sp ? 1.4 : 2.1, s: sp ? 0 : R(10, 60), w: R(2, 7), f: R(0, 6), r: R(-5, 5), q: R(3, 11), z: sp ? R(1.4, 3) : R(4, 8), l: sp ? R(0.4, 0.9) : R(1.6, 3), a: -(o.t || 0) - R(0, 0.12), k: sp, c: o.c[Math.floor(R(0, o.c.length))] }); }
    } };
  }
  function party(card, colors, big) {
    var f = fxs[card] || (fxs[card] = Fx(card)), el = $(card), w = el.offsetWidth, h = el.offsetHeight;
    f.burst(w - 86, h / 2, big ? 34 : 22, { a0: 0, a1: PI * 2, v: 720, c: colors, k: 1, t: 0.42 }); if (!big) return;
    f.burst(20, h * 0.4, 70, { a0: -PI * 0.52, a1: -PI * 0.24, v: 1150, c: colors, t: 0.4 }); f.burst(w - 20, h * 0.4, 70, { a0: -PI * 0.76, a1: -PI * 0.48, v: 1150, c: colors, t: 0.4 });
  }

  /* ═════════ הופעה והיעלמות ═════════ */
  function on(id) { var el = $(id); el.classList.add('on'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  function off(id) { $(id).classList.remove('on'); }

  /* ═════════ כלים לטקסט ═════════ */
  function fit(el, max, min) {                                  // שם ארוך: מקטין את האות עד שנכנס
    var s = max; el.style.fontSize = s + 'px'; if (el.scrollWidth > el.clientWidth + 1) { s = Math.max(min, Math.floor(max * el.clientWidth / el.scrollWidth)); el.style.fontSize = s + 'px'; while (s > min && el.scrollWidth > el.clientWidth + 1) { s--; el.style.fontSize = s + 'px'; } }
  }
  var counts = {};
  function count(id, to, ms) {
    var el = $(id), t0 = performance.now(), my = counts[id] = {}; to = +to || 0;
    (function step(now) { if (counts[id] !== my) return; var k = clamp((now - t0) / ms, 0, 1); k = 1 - Math.pow(1 - k, 4); text(el, Math.round(to * k).toLocaleString('en-US')); if (k < 1) requestAnimationFrame(step); })(t0);
  }

  /* ═════════ שיר ═════════ */
  var slide = null, vid = '';
  function title(s) {
    var el = $('npTitle'); el.textContent = ''; var sp = document.createElement('span'); sp.textContent = s; el.appendChild(sp); el.classList.remove('is-long'); el.style.fontSize = ''; if (slide) { slide.cancel(); slide = null; }
    var fs = parseFloat(getComputedStyle(el).fontSize) || 31, r = el.clientWidth / Math.max(1, sp.offsetWidth); if (r < 1) el.style.fontSize = Math.max(fs * 0.8, Math.floor(fs * r * 10) / 10 - 0.1) + 'px';      // קצת ארוך: מקטינים. ארוך מאוד: גם נוסע
    var d = sp.offsetWidth - el.clientWidth; if (d < 3 || !sp.animate) return; el.classList.add('is-long'); d += 26; var ltr = getComputedStyle(el).direction === 'ltr', a = 'translateX(' + (ltr ? 13 : -13) + 'px)', b = 'translateX(' + (ltr ? 13 - d : d - 13) + 'px)', ms = d * 24, all = ms * 2 + 4800;
    slide = sp.animate([{ transform: a, offset: 0 }, { transform: a, offset: 2600 / all }, { transform: b, offset: (2600 + ms) / all }, { transform: b, offset: (4800 + ms) / all }, { transform: a, offset: 1 }], { duration: all, iterations: Infinity });
  }
  function song(s) {
    var u = 'https://i.ytimg.com/vi/' + encodeURIComponent(s.vid || '') + '/mqdefault.jpg'; $('npThumb').style.backgroundImage = "url('" + u + "')"; title(s.title || 'שיר מיוטיוב'); text($('npWho'), s.name || ''); text($('npTime'), '');
    if (vid !== s.vid) { vid = s.vid; var c = $('npBg'), g = c.getContext('2d'), im = new Image(), my = vid; g.clearRect(0, 0, c.width, c.height); im.onload = function () { if (my !== vid) return; try { g.drawImage(im, 0, im.height * 0.36, im.width, im.height * 0.28, 0, 0, 36, 6); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, 36, 6, 0, 0, c.width, c.height); } catch (e) {} }; im.src = u; }
  }
  function mmss(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function bar(k, t, len) {
    $('npBar').style.transform = 'scaleX(' + clamp(k, 0, 1) + ')'; var e = $('npTime'); if (!len) { e.textContent = ''; return; }
    var s = mmss(t) + '/' + mmss(len); if (e.__s !== s) { e.__s = s; e.innerHTML = '<b>' + mmss(t) + '</b> / ' + mmss(len); }
  }

  /* ═════════ TTS: המילים נדלקות עם הקול ═════════ */
  var W = null, traf = 0, au = null, env = null, lv = 0, bars = [], line = 0, ring = 0;
  function tts(m) {
    text($('ttsName'), m.name || ''); text($('ttsVoice'), m.voice || ''); var el = $('ttsText'), s = String(m.text || ''), win = $('ttsWin'), sum = 0; el.textContent = ''; el.style.transform = ''; line = 0; W = [];
    win.style.setProperty('--fs', s.length <= 26 ? '38px' : '31px');
    s.split(/(\s+)/).forEach(function (w) { if (!w) return; if (/^\s+$/.test(w)) { el.appendChild(document.createTextNode(' ')); return; } var e = document.createElement('s'); e.textContent = w; el.appendChild(e); var n = w.replace(/[^\wא-ת]/g, '').length + 1.6 + (/[.,!?:]$/.test(w) ? 3 : 0); W.push({ e: e, a: sum, b: sum += n, on: false }); });
    W.sum = sum || 1; au = null; env = null; lv = 0;
  }
  // הקול מתחיל. blob = קול מהמחשב, ואז הפסים זזים לפי הקול האמיתי. לקולות אחרים מחשבים לפי המילים
  function ttsPlay(audio, blob) {
    au = audio; env = null; if (blob && window.OfflineAudioContext) blob.arrayBuffer().then(function (b) { return new OfflineAudioContext(1, 1, 22050).decodeAudioData(b); }).then(function (d) {
      if (au !== audio) return; var c = d.getChannelData(0), n = Math.floor(d.sampleRate / 50), o = [], i, j, m = 0.02; for (i = 0; i + n <= c.length; i += n) { var q = 0; for (j = 0; j < n; j += 4) q += c[i + j] * c[i + j]; q = Math.sqrt(q / (n / 4)); o.push(q); m = Math.max(m, q); } env = o.map(function (v) { return Math.pow(v / m, 0.7); });
    }).catch(function () {});
    if (!traf) traf = requestAnimationFrame(ttsStep);
  }
  function ttsStep(now) {
    traf = 0; var el = $('tts'), cv = $('ttsWave'), g = cv.getContext('2d'); if (!el.classList.contains('on') && !W) return; var t = au ? au.currentTime : 0, d = au && isFinite(au.duration) && au.duration > 0 ? au.duration : W ? W.sum / 9 + 0.6 : 1, live = au && !au.paused && !au.ended && t > 0, k = clamp((t - 0.12) / Math.max(0.3, d - 0.3), 0, 1), at = k * (W ? W.sum : 1), cur = null;
    if (W) W.forEach(function (w) { if (!w.on && (at >= w.a && live)) { w.on = true; w.e.classList.add('is-said'); } if (at >= w.a) cur = w; });
    if (cur && live) { var lh = parseFloat(getComputedStyle($('ttsText')).lineHeight) || 40, ln = Math.round(cur.e.offsetTop / lh), all = Math.round($('ttsText').scrollHeight / lh), to = clamp(ln - 1, 0, Math.max(0, all - 3)); if (to !== line) { line = to; $('ttsText').style.transform = 'translateY(' + -to * lh + 'px)'; } }
    var want = 0; if (live) want = env ? env[Math.min(env.length - 1, Math.floor(t * 50))] || 0 : cur ? (0.35 + 0.65 * Math.abs(Math.sin((at - cur.a) / Math.max(1, cur.b - cur.a) * PI * Math.max(1, Math.round((cur.b - cur.a) / 3))))) * (at > cur.b - 1.1 ? 0.35 : 1) : 0; lv += (want - lv) * 0.35; var rl = Math.round(lv * 50) / 50; if (rl !== ring) { ring = rl; $('ttsRing').style.setProperty('--lv', rl); }
    var w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.clearRect(0, 0, w, h); var n = Math.floor(w / 11), i, gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(168,119,255,0.85)'); gr.addColorStop(1, 'rgba(232,121,249,0.25)'); g.fillStyle = gr;
    for (i = 0; i < n; i++) { var u = i / (n - 1), sh = 0.35 + 0.65 * Math.sin(u * PI), v = lv * sh * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + now * 0.011) * Math.sin(i * 0.53 - now * 0.0073))); bars[i] = (bars[i] || 0) + (v - (bars[i] || 0)) * 0.3; var bh = 3 + bars[i] * (h - 4); g.beginPath(); g.roundRect(i * 11, h - bh, 6, bh + 6, 3); g.fill(); }
    if (el.classList.contains('on')) traf = requestAnimationFrame(ttsStep); else { au = null; g.clearRect(0, 0, w, h); }
  }

  /* ═════════ GALGAIM ═════════ */
  var MODES = { fps: 'FPS', mouse: 'עכבר', touch: 'מגע' };
  function aim(e) {
    var n = +e.rank || 0, gold = n === 1, el = $('aim'); el.classList.toggle('is-gold', gold); text($('aimLabel'), gold ? 'GALGAIM · מקום ראשון חדש!' : 'GALGAIM · שיא חדש בטופ 10');
    text($('aimName'), e.name || ''); text($('aimPassed'), e.passed || ''); $('aimSub').hidden = !e.passed; text($('aimMode'), MODES[e.input] || '');
    text($('aimRank'), '#' + n); $('aimRank').className = n > 9 ? 'is-2' : '';
    count('aimScore', e.score, 1300); el.__fx = function () { party('aim', gold ? ['#ffd23f', '#ffe9a8', '#ffffff', '#ffb020', '#a877ff'] : ['#a877ff', '#e879f9', '#ffffff', '#c7a6ff'], gold); };
  }
  /* ═════════ צופה ניצח צופה ═════════ */
  function pvp(e) {
    var s = e.score && e.score.length === 2 && !e.forfeit ? e.score : null; text($('pvpLabel'), '1V1' + (e.game ? ' · ' + e.game : '')); text($('pvpWin'), e.win || ''); text($('pvpVerb'), e.draw ? 'סיימו בתיקו עם' : 'ניצח את'); text($('pvpLose'), e.lose || '');
    var far = s && Math.max(s[0], s[1]) > 99; $('pvpScore').classList.toggle('is-mid', !!far); text($('pvpScore'), !s ? '' : far ? s[0].toLocaleString('en-US') : s[0] + '-' + s[1]); text($('pvpMeta'), e.forfeit ? 'היריב יצא' : far ? 'מול ' + s[1].toLocaleString('en-US') : s ? 'תוצאה' : ''); $('pvpNum').hidden = !s && !e.forfeit;
    $('pvp').__fx = function () { party('pvp', ['#ff4d8d', '#ff9cc2', '#ffffff', '#ffd23f'], !e.draw); };
  }
  /* ═════════ גלגל המזל של המודים: "כתבו בצ'אט" והזוכה ═════════ */
  function join(word) { text($('whxWord'), word || ''); }
  function win(name) { text($('whxWinT'), name || ''); $('whxWin').__fx = function () { party('whxWin', ['#ffd23f', '#ffe9a8', '#ffffff', '#ffb020', '#ff4d8d', '#a877ff'], true); }; }

  function show(id) {
    on(id); if (id === 'whxJoin') fit($('whxWord'), 36, 17); if (id === 'whxWin') fit($('whxWinT'), 46, 24); if (id === 'aim') { fit($('aimName'), 38, 24); fit($('aimPassed'), 23, 16); } if (id === 'pvp') { fit($('pvpWin'), 38, 24); fit($('pvpLose'), 23, 16); } if (id === 'np') fit($('npWho'), 21, 15); if (id === 'tts') fit($('ttsName'), 27, 18); var f = $(id).__fx; if (f) f();
  }

  // הפעם הראשונה שכרטיס מצויר תוקעת את המסך לרגע. לכן כשהדף נפתח מציירים עותק של כולם פעם אחת, כמעט שקוף
  function prime() {
    var b = document.createElement('div'), L = []; b.className = 'prime'; b.setAttribute('aria-hidden', 'true');
    ['np', 'tts', 'aim', 'pvp', 'whx'].forEach(function (id) { var e = $(id); if (!e) return; e = e.cloneNode(true); [e].concat([].slice.call(e.querySelectorAll('*'))).forEach(function (q) { q.removeAttribute('id'); if (/(^| )k |whx$|whx-cur|whx-names/.test(q.className)) { q.classList.remove('on'); L.push(q); } if (/k-name|tts-name|tts-text|np-title|k-tag|whx-title|whx-word|np-time/.test(q.className) && !q.textContent) q.textContent = 'GM גלגל 123'; }); b.appendChild(e); });
    $('stage').appendChild(b); void b.offsetWidth; setTimeout(function () { L.forEach(function (q) { q.classList.add('on', 'flash'); }); }, 120); setTimeout(function () { L.forEach(function (q) { q.classList.remove('on'); }); }, 1700); setTimeout(function () { b.remove(); }, 2300);
  }
  function warm() { if (window.GMWheelOverlay && window.GMWheelOverlay.warm) window.GMWheelOverlay.warm(); setTimeout(prime, 400); }
  window.GMCards = { on: show, off: off, song: song, bar: bar, tts: tts, ttsPlay: ttsPlay, aim: aim, pvp: pvp, join: join, win: win, warm: warm };
})();
