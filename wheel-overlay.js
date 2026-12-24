/* ============================================================
   גלגל המזל בשכבה של OBS (overlay.html). מקבל את המצב מ-/songs/status (s.wheel) כל 3 שניות.
   מופיע כשהמודים מציגים אותו, כשההצטרפות מהצ'אט פתוחה, או בזמן סיבוב. נעלם לבד אחרי ההכרזה.
   הציור של הגלגל: wheel.js. העיצוב: overlay.css (.whx). הכרטיסים "כתבו בצ'אט" ו"הזוכה": overlay-cards.js.
   ============================================================ */
(function () {
  'use strict';
  var C = window.GMCards, box, view, el = {}, lastSpin = null, first = true, shownNames = {}, lay = null, demoOn = false, mode = '', shown = false, stopT = 0, tickAt = 0, joined = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function text(e, v) { if (e.textContent !== v) e.textContent = v; }

  function build() {
    var slot = document.getElementById('slot-wheel'); if (!slot || !window.GMWheel) return false; C = window.GMCards;
    var CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 6v2h2V9H7zm4 0v2h2V9h-2zm4 0v2h2V9h-2z"/></svg>';
    var CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v2h4v3a5 5 0 0 1-5 5h-.4A6 6 0 0 1 13 14.900V18h4v3H7v-3h4v-3.100A6 6 0 0 1 7.400 12H7a5 5 0 0 1-5-5V4h4zm0 4H4v1a3 3 0 0 0 2.300 2.900zm12 0v3.900A3 3 0 0 0 20 7V6z"/></svg>';
    slot.innerHTML = '<div class="whx" id="whx"><canvas class="whx-glow" id="whxGlow" width="160" height="160"></canvas><canvas class="whx-glow is-gold" id="whxGold" width="160" height="160"></canvas>' +
      '<div class="whx-title" id="whxTitle" dir="auto"></div>' +
      '<div class="k k-join" id="whxJoin"><div class="k-bg"><i class="k-sweep"></i></div><div class="k-ic">' + CHAT + '</div><div class="k-main"><div class="k-tag k-a">רוצים להיכנס לגלגל?</div>' +
      '<div class="whx-jw k-a" style="--i:1"><span>כתבו בצ\'אט</span><b class="whx-word" id="whxWord"></b></div></div><div class="k-num k-a" style="--i:2"><b id="whxN">0</b><small>בגלגל</small></div></div>' +
      '<div class="whx-names" id="whxNames"></div>' +
      '<div class="whx-w"><canvas class="whx-cv" id="whxCv" width="600" height="600"></canvas></div>' +
      '<div class="whx-cur" id="whxCur"><b id="whxCurT" dir="auto"></b></div>' +
      '<div class="k k-win is-gold" id="whxWin"><div class="k-bg"><i class="k-sweep"></i></div><canvas class="k-fx" hidden></canvas><div class="k-ic">' + CUP + '</div><div class="k-main"><div class="k-tag k-a">הזוכה בגלגל</div><div class="k-name k-a" style="--i:1" id="whxWinT" dir="auto"></div></div></div></div>';
    box = document.getElementById('whx');
    ['Title', 'Join', 'Word', 'N', 'Names', 'Cv', 'Cur', 'CurT', 'WinT'].forEach(function (k) { el[k] = document.getElementById('whx' + k); });
    [['whxGlow', '139,77,255'], ['whxGold', '255,190,60']].forEach(function (q) { var g = document.getElementById(q[0]).getContext('2d'), z = g.createRadialGradient(80, 80, 0, 80, 80, 80); [[0, 0.75], [0.55, 0.62], [0.75, 0.3], [1, 0]].forEach(function (s) { z.addColorStop(s[0], 'rgba(' + q[1] + ',' + s[1] + ')'); }); g.fillStyle = z; g.fillRect(0, 0, 160, 160); });
    view = window.GMWheel.create(el.Cv, { scale: function () { var r = document.getElementById('stage').getBoundingClientRect().width / 1920 || 1; return (lay && lay.wheel && lay.wheel.s || 1) * 1.16 * r; } }); view.run(false);      // 1.16: כמה הגלגל גדל כשאין הודעת הצטרפות
    view.onTick(function (t) {
      if (!view.spinning()) return; var now = performance.now(); if (now - tickAt < 45) return; tickAt = now;
      el.Cur.classList.add('on'); text(el.CurT, t || ''); el.CurT.style.fontSize = Math.max(20, Math.min(42, 880 / Math.max(1, (t || '').length))) + 'px'; if (el.Cur.animate) el.Cur.animate([{ transform: 'scale(1.045)' }, { transform: 'none' }], { duration: 120 });
    });
    view.onDone(win);
    return true;
  }
  function win(t) { el.Cur.classList.remove('on'); box.classList.add('is-win'); if (C) { C.win(t); C.on('whxWin'); } else text(el.WinT, t); }
  function clear() { el.Cur.classList.remove('on'); box.classList.remove('is-win'); if (C) C.off('whxWin'); }

  function show(on) {
    if (!box || on === shown) return; shown = on; clearTimeout(stopT); box.classList.toggle('on', on);
    if (on) view.run(true); else { join(false); stopT = setTimeout(function () { view.run(false); view.release(); clear(); }, 700); }
  }
  // הודעת "כתבו בצ'אט". כשהיא נסגרת הגלגל גדל ותופס את המקום
  function join(on, word, n) {
    box.classList.toggle('is-big', !on); if (on) { text(el.N, String(n)); if (C) C.join(word); else text(el.Word, word); }
    if (on !== joined) { joined = on; if (C) { if (on) C.on('whxJoin'); else C.off('whxJoin'); } }
  }

  function chips(list) {
    var h = ''; list.forEach(function (n) { h += '<span class="whx-name' + (shownNames[n] ? '' : ' is-new') + '">' + esc(n) + '</span>'; });
    var fresh = {}; list.forEach(function (n) { fresh[n] = 1; }); if (el.Names.__h !== h) { el.Names.__h = h; el.Names.innerHTML = h; shownNames = fresh; }
  }
  function joinNames(items) { chips(items.filter(function (i) { return i.kind === 'chat'; }).map(function (i) { return i.t; }).slice(-4)); }
  function title(t) { if (el.Title.__t === t) return; el.Title.__t = t; el.Title.textContent = t; el.Title.style.fontSize = ''; var w = el.Title.scrollWidth, m = el.Title.clientWidth; if (w > m) el.Title.style.fontSize = Math.max(22, Math.floor(46 * m / w)) + 'px'; }

  // s = s.wheel מהשרת (או null)
  function handle(s, layout) {
    var nl = layout || lay, moved = JSON.stringify(nl && nl.wheel) !== JSON.stringify(lay && lay.wheel); lay = nl; if (moved && view) view.fit();
    var now = s ? s.now : Date.now(), offset = s ? s.now - Date.now() : 0;
    var sp = s && s.spin, active = sp && sp.items && now - sp.at < (s.spin_ms || 9000) + (s.after_ms || 14000);
    var visible = !!(s && (s.word || s.show || active));
    if (!box) { if (!visible) { if (first && s) { first = false; if (sp && sp.id) lastSpin = sp.id; } return; } if (!build()) return; }
    if (demoOn) return;
    if (first) {                                   // נפתחנו באמצע: סיבוב שכבר נגמר לא מתחיל מחדש
      first = false;
      if (sp && sp.id && !(sp.items && now - sp.at < (s.spin_ms || 9000))) lastSpin = sp.id;
    }
    if (!visible) { show(false); view.idle(false); if (mode === 'spin') mode = ''; return; }
    title(s.title || '');
    var items = s.items || [], w = lay && lay.wheel || {};
    join(!!s.word && w.join !== false, s.word, items.length);
    el.Names.classList.toggle('on', !!s.word && w.list !== false); if (s.word) joinNames(items);
    if (sp && sp.id && sp.id !== lastSpin && sp.items && now - sp.at < (s.spin_ms || 9000) + (s.after_ms || 14000)) {
      lastSpin = sp.id; clear(); view.spin(sp, offset, s.spin_ms); mode = 'spin';
    } else if (!active && mode === 'spin') { view.release(); mode = ''; clear(); }
    if (mode !== 'spin') { view.set(items.map(function (i) { return i.t; })); view.idle(true); }
    show(true);
  }

  function demo(on) {
    if (!box && !build()) return;
    demoOn = on;
    if (on) {
      clear(); title('על מה מסובבים?'); join(true, '!גלגל', 8); el.Names.classList.add('on'); chips(['viewer_one', 'player_two', 'kick_fan']);
      view.spin({ id: -1, at: Date.now() + 600, items: ['viewer_one', 'player_two', 'kick_fan', 'GalGM', 'אפשרות 5', 'אפשרות 6', 'אפשרות 7', 'אפשרות 8'], win: 2, off: 0.5 }, 0, 9000); mode = 'spin';
      show(true);
    } else { show(false); mode = ''; }
  }

  window.GMWheelOverlay = { handle: handle, demo: demo, warm: function () { if (!box && build()) view.warm(); return box; } };
})();
