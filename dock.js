/* ============================================================
   סרגל הניווט הצף של דפי הצופים: אותו סרגל של דף הבית, עם כל הדפים ובורר הצבע.
   הדף נטען עם הסרגל בסוף ה-body. העיצוב: requests.css. בחלונית המשחק במחשב אין סרגל.
   ============================================================ */
(function () {
  'use strict';
  var html = document.documentElement;
  if (html.classList.contains('is-app') || html.classList.contains('is-direct')) return;
  var here = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  if (here === 'arcade') here = 'duel';                           // הארקייד וה-1V1 הם אותו כפתור
  var ICON = {
    home: 'M12 2.600 1.900 11.200l1.700 2L5 12v8.400h5.300v-5.600h3.400v5.600H19V12l1.400 1.200 1.700-2z',
    zone: 'M8.600 11.600a3.900 3.900 0 1 0 0-7.800 3.900 3.900 0 0 0 0 7.800zM1.200 20v-1.100c0-3.300 3.300-5.500 7.400-5.500s7.400 2.200 7.400 5.500V20zM16.300 11.500a3.500 3.500 0 1 0-1.700-6.600 6 6 0 0 1-.3 6 3.500 3.500 0 0 0 2 .6zM18.300 20h4.500v-.8c0-2.900-2.500-4.900-5.900-5.200 1.200 1.500 1.500 3.400 1.400 6z',
    duel: 'M14.5 3H21v6.500l-9.800 9.800 1.400 1.400-1.400 1.400-2.500-2.500-3.200 3.200-2.100-2.100 3.200-3.200-2.500-2.500 1.400-1.400 1.400 1.400z',
    aim: 'M11 1h2v3.070A8 8 0 0 1 19.930 11H23v2h-3.070A8 8 0 0 1 13 19.930V23h-2v-3.070A8 8 0 0 1 4.070 13H1v-2h3.070A8 8 0 0 1 11 4.070zm0 5.090A6 6 0 0 0 6.090 11H9v2H6.090A6 6 0 0 0 11 17.910V15h2v2.910A6 6 0 0 0 17.910 13H15v-2h2.910A6 6 0 0 0 13 6.090V9h-2z',
    songs: 'M9 3v10.560A4 4 0 1 0 11 17V8h8v5.560A4 4 0 1 0 21 17V3z',
    voice: 'M12 2a3.500 3.500 0 0 0-3.500 3.500v6a3.500 3.500 0 0 0 7 0v-6A3.500 3.500 0 0 0 12 2zM5.500 11h2a4.500 4.500 0 0 0 9 0h2a6.500 6.500 0 0 1-5.500 6.420V21h-2v-3.580A6.500 6.500 0 0 1 5.500 11z',
    jumpscare: 'M12 2C7 2 4 5.600 4 10v9.500c0 .9 1 1.400 1.700.8L8 18.500l2.300 1.800c.4.300 1 .300 1.400 0L14 18.500l2.300 1.800c.4.300 1 .300 1.400 0l2.300-1.800V10c0-4.400-3-8-8-8zm-3 7a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zm6 0a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z',
    chat: 'M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 5v2h10V8zm0 4v2h7v-2z',
    color: 'M12 2a10 10 0 0 0 0 20c1.300 0 2.200-1 2.200-2.200 0-.6-.2-1.100-.6-1.500-.3-.4-.5-.8-.5-1.300 0-1.100.9-2 2-2H17a5 5 0 0 0 5-5C22 5.600 17.500 2 12 2zM6.500 12.400a1.600 1.600 0 1 1 0-3.200 1.600 1.600 0 0 1 0 3.200zm3.100-4.600a1.600 1.600 0 1 1 0-3.200 1.600 1.600 0 0 1 0 3.200zm4.800 0a1.600 1.600 0 1 1 0-3.200 1.600 1.600 0 0 1 0 3.200zm3.100 4.600a1.600 1.600 0 1 1 0-3.200 1.600 1.600 0 0 1 0 3.200z',
  };
  var PAGES = [['index', 'home', 'HOME', 'דף הבית'], ['zone', 'zone', 'LIVE ZONE', 'LIVE ZONE'], ['duel', 'duel', '1V1', '1V1 נגד GalGM'], ['aim', 'aim', 'GALGAIM', 'GALGAIM'],
    ['songs', 'songs', 'SONGS', 'לבחור שיר'], ['voice', 'voice', 'TTS', 'TTS, הקול שלכם'], ['jumpscare', 'jumpscare', 'JUMPSCARE', 'JUMPSCARE'], ['chat', 'chat', 'TOP CHAT', 'TOP CHAT']];
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + ICON[k] + '"/></svg>'; }

  var dock = document.createElement('nav'); dock.className = 'dock'; dock.setAttribute('aria-label', 'ניווט באתר');
  dock.innerHTML = PAGES.map(function (p) {
    var on = p[0] === here; return '<a class="dock-i' + (on ? ' is-active' : '') + '" href="' + p[0] + '.html" data-tip="' + p[2] + '" aria-label="' + p[3] + '"' + (on ? ' aria-current="page"' : '') + '>' + svg(p[1]) + '</a>';
  }).join('') + '<span class="dock-sep" aria-hidden="true"></span><button class="dock-i" type="button" data-tip="COLOR" aria-label="בחירת צבע האתר" aria-haspopup="true" aria-expanded="false">' + svg('color') + '</button>';
  document.body.appendChild(dock); html.classList.add('has-dock');

  // הצבע: אותה בחירה של דף הבית, נשמרת לכל הדפים ולמשחקים
  var THEMES = [['purple', 'סגול', '#7c3aed'], ['pink', 'ורוד', '#db2777'], ['red', 'אדום', '#e11d48'], ['orange', 'כתום', '#ff8a1f'], ['yellow', 'צהוב', '#ffd23f'], ['lime', 'ירוק', '#c6ff3d'], ['blue', 'כחול', '#2563eb']];
  var btn = dock.querySelector('button'), pop = document.createElement('div');
  pop.className = 'theme-pop'; pop.hidden = true; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', 'בחירת צבע');
  function open(v) { pop.hidden = !v; btn.setAttribute('aria-expanded', v ? 'true' : 'false'); }
  THEMES.forEach(function (t) {
    var d = document.createElement('button'); d.type = 'button'; d.className = 'theme-dot'; d.style.background = t[2]; d.dataset.t = t[0]; d.title = t[1]; d.setAttribute('role', 'menuitem'); d.setAttribute('aria-label', 'צבע ' + t[1]);
    d.addEventListener('click', function () { html.setAttribute('data-theme', t[0]); try { localStorage.setItem('gmTheme2', t[0]); } catch (e) {} open(false); if (window.GMFX && !window.GMFX.isStill()) window.GMFX.pulse(); });
    pop.appendChild(d);
  });
  document.body.appendChild(pop);
  btn.addEventListener('click', function (e) { e.stopPropagation(); [].forEach.call(pop.children, function (d) { d.classList.toggle('is-on', d.dataset.t === html.getAttribute('data-theme')); }); open(pop.hidden); });
  document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target)) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });

  // האייקונים גדלים ליד העכבר, כמו בדף הבית
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var all = [].slice.call(dock.querySelectorAll('.dock-i'));
    dock.addEventListener('pointermove', function (e) {
      if (html.classList.contains('still')) return;
      all.forEach(function (it) { var r = it.getBoundingClientRect(), f = Math.max(0, 1 - Math.abs(e.clientX - (r.left + r.width / 2)) / 130); it.style.setProperty('--s', (1 + 0.42 * f * f).toFixed(3)); });
    });
    dock.addEventListener('pointerleave', function () { all.forEach(function (it) { it.style.setProperty('--s', '1'); }); });
  }
})();
