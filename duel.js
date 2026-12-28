/* ============================================================
   1v1 נגד GalGM (duel.html)
   צופה: רואה את הקרב שלו (מחכה לאישור → "אני מוכן" → גלגל → משחק → תוצאה).
   GalGM (מחובר כבעלים): רואה את כל הקרבות, מאשר/מבטל, מסובב את הגלגל ומשחק. ?app=1 = החלונית במחשב (GalGM-1v1).
   #play=<id>.<קוד> = משחק ישר עם קוד (לקרב בדיקה ממכשיר שני).
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var APP = /[?&]app=1/.test(location.search);                    // בחלונית במחשב (GalGM-1v1). נשמר גם אחרי החזרה מהכניסה לקיק
  try { if (APP) sessionStorage.setItem("gm_app", "1"); else APP = sessionStorage.getItem("gm_app") === "1"; } catch (e) {}
  var PHONE = window.matchMedia('(pointer: coarse)').matches;
  var PVP = +((location.search.match(/[?&]pvp=(\d+)/) || [])[1] || 0);      // 1v1 בין צופים (מהארקייד)
  var WATCH = PVP && /[?&]watch=1(&|$)/.test(location.search);                // צפייה בקרב של צופים אחרים
  var REC = +((location.search.match(/[?&]rec=(\d+)/) || [])[1] || 0);      // הקלטה של קרב שסומן כחשוד (מדף המודים, רק ל-GalGM)
  var root = document.documentElement;
  if (PVP || REC) root.classList.add('is-pvp');
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var L = Duel.labels;
  var me = null, offset = 0, view = null, viewKey = '', timer = 0, seenPending = {}, waited = {}, firstLoad = true;
  if (APP) root.classList.add('is-app');
  function appApi() { return APP && window.pywebview && window.pywebview.api ? window.pywebview.api : null; }
  if (APP) {                                                      // לחלונית אין מסגרת של ווינדוס: פס משלה (גוררים ממנו) וכפתור הסתרה
    var bar = document.createElement('div'); bar.className = 'ap-bar';
    bar.innerHTML = '<div class="ap-grip" id="appGrip"><svg viewBox="0 0 126 64" aria-hidden="true"><path d="M9 0H73L93 30L113 0H126V55L117 64H113V24L93 54L73 24V64H60V13H13V51H39V40H26V27H52V64H0V9Z"/></svg><span>1V1</span></div>' +
      '<button class="ap-hide" type="button" id="appMin" aria-label="למזער את החלון"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17h14v2.4H5z"/></svg></button>' +
      '<button class="ap-hide ap-zoom" type="button" id="appZoom" aria-label="להגדיל או להקטין את החלון"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v2H6v5H4zm9 0h7v7h-2V6h-5zM4 13h2v5h5v2H4zm14 0h2v7h-7v-2h5z"/></svg></button>' +
      '<button class="ap-hide" type="button" id="appHide" aria-label="להסתיר את החלון"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg></button>';
    document.body.insertBefore(bar, document.body.firstChild);
    // גוררים את החלונית מהפס העליון
    var grip = bar.querySelector('#appGrip'), drag = null, dragRaf = 0;
    grip.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drag = { sx: e.screenX, sy: e.screenY, wx: window.screenX, wy: window.screenY, x: 0, y: 0 };
      try { grip.setPointerCapture(e.pointerId); } catch (er) {}
      e.preventDefault();
    });
    grip.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.x = drag.wx + (e.screenX - drag.sx); drag.y = drag.wy + (e.screenY - drag.sy);
      if (!dragRaf) dragRaf = requestAnimationFrame(function () { dragRaf = 0; var ap = appApi(); if (ap && drag) try { ap.move_to(drag.x, drag.y); } catch (er) {} });
    });
    var dragEnd = function () { drag = null; };
    grip.addEventListener('pointerup', dragEnd); grip.addEventListener('pointercancel', dragEnd);
  }

  var ICON = {
    sword: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3H21v6.5l-9.8 9.8 1.4 1.4-1.4 1.4-2.5-2.5-3.2 3.2-2.1-2.1 3.2-3.2-2.5-2.5 1.4-1.4 1.4 1.4L14.5 3z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>',
    wheel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.51 4.05A9.8 9.8 0 1 1 8.49 4.05L9.1 5.64A8.1 8.1 0 1 0 14.9 5.64zM14.74 6.76A7 7 0 0 1 18.44 10.46L12.78 12.42zM18.44 15.94A7 7 0 0 1 14.74 19.64L12.78 13.98zM9.26 19.64A7 7 0 0 1 5.56 15.94L11.22 13.98zM5.56 10.46A7 7 0 0 1 9.26 6.76L11.22 12.42zM9.7.8h4.600c.7 0 1.100.8.7 1.400l-2.300 4.100a.8.8 0 0 1-1.400 0L9 2.200c-.4-.6 0-1.400.7-1.400z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v13h10V5zm5 14.2a1 1 0 1 0 0 1.6 1 1 0 0 0 0-1.6z"/></svg>',
    pc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6z"/></svg>',
    kick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2h6v6h2V6h2V4h2V2h6v6h-2v2h-2v4h2v2h2v6h-6v-2h-2v-2h-2v-2H9v6H3z"/></svg>',
  };

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) return;
    var pic = GMAuth.pic ? GMAuth.pic(u.pic) : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">' + (u.role === 'owner' ? 'HOST' : '1V1') + '</span></span>' +
      '<span class="za-pic"' + (pic ? ' style="background-image:url(\'' + esc(pic) + '\')"' : '') + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }

  // ───── מה שכתוב על הלוח. מחליפים רק כשמשהו השתנה (אחרת כל אנימציה מתחילה מחדש כל 2 שניות) ─────
  function panel(html) { var p = $('#panel'); if (p._h === html) return; p._h = html; p.innerHTML = html; }

  // GALGAIM: טלפון רק נגד טלפון, ומחשב רק נגד מחשב (מגע מהיר יותר מעכבר). המכשיר של הקרב הוא זה שהצופה לחץ בו "אני מוכן".
  function wrongDevice(m) { return m && m.game === 'aim' && m.device && (m.device === 'phone') !== PHONE ? m.device : ''; }

  // דף שנשאר פתוח (החלונית במחשב, לשונית של צופה) ממשיך לרוץ עם הקוד הישן גם אחרי שהאתר התעדכן.
  // לכן כשלא משחקים, ותמיד לפני שקרב נפתח, בודקים אם יש באתר גרסה חדשה וטוענים אותה. אף פעם לא באמצע קרב.
  var checkedAt = -1e9, checking = null;
  function versions(list) { return list.filter(function (s) { return /^(duel|auth)[\w-]*\.js\?v=\d+$/.test(s); }).sort().join(' '); }
  function freshen() {
    if (checking) return checking;
    var mine = versions([].map.call(document.scripts, function (s) { return s.getAttribute('src') || ''; }));
    checking = new Promise(function (ok) {
      var over = false, end = function () { if (over) return; over = true; checkedAt = performance.now(); checking = null; ok(); };
      setTimeout(end, 2500);
      fetch(location.pathname + '?fresh=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
        var now = versions((html.match(/<script src="[^"]+"/g) || []).map(function (x) { return x.slice(13, -1); })), was = '';
        if (over || view || !now || now === mine) return end();
        try { was = sessionStorage.getItem('gm_fresh') || ''; sessionStorage.setItem('gm_fresh', now); } catch (e) { return end(); }
        if (was === now) return end();                               // כבר ניסינו לטעון את הגרסה הזאת: לא נכנסים ללופ
        over = true; location.reload();
      }).catch(end);
    });
    return checking;
  }

  // ───── המשחק עצמו (הגלגל ואחריו המשחק) ─────
  // הכפתורים על מסך התוצאה (רק באתר ובחלונית, לא בשידור)
  function exits() { return PVP ? '<a class="du-btn" href="arcade.html#pvp">חזרה לארקייד</a>' : (APP ? '' : '<a class="du-btn" href="arcade.html">לארקייד</a>') + '<button class="du-btn' + (APP ? '' : ' is-ghost') + '" type="button" data-close>סגירה</button>'; }
  function calm(on) { if (window.GMFX && window.GMFX.pause) window.GMFX.pause(on); }      // בזמן קרב הרקע החי של האתר נעצר: כל המחשב למשחק
  function play(m, role, tok, names, more) {
    var key = m.id + ':' + role + ':' + (m.spin_at || 0);
    if (view && viewKey === key) return;
    if (!view && performance.now() - checkedAt > 20000) { freshen().then(function () { play(m, role, tok, names, more); }); return; }      // גם אם הבדיקה כבר רצה (הדף נפתח עכשיו): נכנסים מיד כשהיא נגמרת
    stopPlay();
    viewKey = key;
    var box = $('#arena'); box.hidden = false; root.classList.add('is-playing'); calm(true);
    view = Duel.mount({ el: box, match: m, role: role, tok: tok, offset: offset, names: names || { host: 'GalGM', guest: m.name }, pick: !!(more && more.pick), exits: exits() });
    try { window.scrollTo(0, 0); $('#main').scrollTop = 0; } catch (e) {}
    if (APP && window.pywebview && window.pywebview.api) try { window.pywebview.api.play(true); } catch (e) {}
  }
  function stopPlay() {
    if (view) { view.destroy(); view = null; viewKey = ''; }
    var box = $('#arena'); if (box) box.hidden = true;
    root.classList.remove('is-playing'); calm(false);
    if (APP && window.pywebview && window.pywebview.api) try { window.pywebview.api.play(false); } catch (e) {}
  }
  var GAMEPLAY = { spun: 1, playing: 1, done: 1 };

  // ───── הכרטיס של הקרב: ציור, כותרת, ומה קורה עכשיו. למעלה ארבעת השלבים ─────
  var STEPS = ['קנייה', 'אישור', 'מוכנים', 'גלגל ומשחק'];
  function steps(n) { return '<ol class="du-steps">' + STEPS.map(function (t, i) { return '<li' + (i < n ? ' class="is-ok"' : i === n ? ' class="is-now" aria-current="step"' : '') + '><b>' + (i < n ? ICON.check : i + 1) + '</b><span>' + t + '</span></li>'; }).join('') + '</ol>'; }
  function recBox(r) { return '<div class="du-rec"><span><b>' + r.w + '</b>ניצחונות</span><span><b>' + r.l + '</b>הפסדים</span>' + (r.d ? '<span><b>' + r.d + '</b>תיקו</span>' : '') + '</div>'; }
  /* o: { step, ic: ציור או 'wait', title, q, text, small, btn, rec, hot } */
  function card(o) {
    return '<section class="du-card' + (o.hot ? ' is-hot' : '') + '">' + (o.step >= 0 ? steps(o.step) : '') +
      (o.ic ? '<div class="du-ic' + (o.ic === 'wait' ? ' is-wait"><span class="dg-spin"></span>' : '">' + ICON[o.ic]) + '</div>' : '') + '<h2>' + o.title + '</h2>' + (o.q ? '<p class="du-q">' + o.q + '</p>' : '') +
      (o.text ? '<p>' + o.text + '</p>' : '') + (o.small ? '<p class="du-small">' + o.small + '</p>' : '') + (o.rec ? recBox(o.rec) : '') + (o.btn || '') + '</section>';
  }
  function elsewhere(wrong, text) { return card({ hot: true, step: -1, ic: wrong, title: wrong === 'phone' ? 'ממשיכים בטלפון' : 'ממשיכים במחשב', text: text }); }
  var LOGIN = '<button class="du-btn is-kick" type="button" data-login>' + ICON.kick + 'התחברות עם קיק</button>';

  // ───── צופה ─────
  function viewerCard(j) {
    var m = j.match, rec = j.rec;
    if (!m) return card({ step: 0, ic: 'sword', title: 'שחקו נגד GalGM', rec: rec,
      text: j.on ? 'קונים <b>1v1 נגד GalGM</b> בחנות של הערוץ בקיק (נקודות ערוץ), ונכנסים לכאן. GalGM מאשר, הגלגל מגריל משחק, ומשחקים בלייב.' : 'ה-1v1 עוד לא פתוח בחנות. כשהוא ייפתח, קונים אותו בחנות של הערוץ בקיק ונכנסים לכאן.',
      small: 'אם אי אפשר לשחק, הנקודות חוזרות אליכם.', btn: j.on ? '<a class="du-btn is-kick" href="https://kick.com/galgm" target="_blank" rel="noopener">' + ICON.kick + 'לערוץ בקיק</a>' : '' });
    var s = m.state;
    if (s === 'pending' || s === 'review') {
      var ah = +m.ahead || 0;
      return card({ step: 1, ic: 'wait', title: 'הקנייה התקבלה', q: ah > 0 ? (ah === 1 ? 'לפניכם בתור: צופה אחד' : 'לפניכם בתור: ' + ah + ' צופים') : 'אתם הבאים בתור',
        text: (s === 'review' ? 'מחכים שמוד יאשר את הקנייה, ואז GalGM יקבל אותה.' : 'מחכים ש-GalGM יאשר את הקרב.') + ' אפשר להשאיר את הדף פתוח.' });
    }
    if (s === 'accepted') return card({ step: 2, hot: true, ic: 'sword', title: m.paid ? 'משחק חדש, בלי לקנות שוב' : 'GalGM אישר את הקרב', text: (m.paid ? 'המשחק הקודם נעצר באמצע. ' : '') + 'לוחצים "אני מוכן" כשאתם מוכנים לשחק. ' + (PHONE ? 'אתם בטלפון, אז יוגרל רק משחק שנוח במגע.' : 'משחקים עם עכבר ומקלדת.'),
      btn: '<button class="du-btn is-big" type="button" data-ready="' + m.id + '">' + ICON.check + 'אני מוכן</button>' });
    if (s === 'ready') return card({ step: 3, ic: 'wait', title: 'אתם מוכנים', text: 'GalGM מסובב עכשיו את הגלגל. אל תסגרו את הדף.' });
    if (s === 'declined' || s === 'cancelled') return card({ step: -1, ic: 'x', title: 'הקרב בוטל', rec: rec, text: m.forfeit === 'cooldown' ? 'GalGM סירב לקרב לפני פחות מרבע שעה, אז אי אפשר להזמין אותו שוב עכשיו. הנקודות יחזרו אליכם בקיק בעוד רבע שעה.' :
      m.forfeit === 'back' ? 'הנקודות על הקנייה הזאת הוחזרו אליכם בקיק, אז הקרב בוטל.' : m.paid ? 'GalGM סגר את הקרב אחרי שהמשחק כבר התחיל, אז הנקודות נלקחו.' : 'GalGM לא יכול לשחק עכשיו. הנקודות חזרו אליכם בקיק.' });
    if (s === 'done') return card({ step: -1, title: m.winner === 'guest' ? 'ניצחתם את GalGM' : m.winner === 'draw' ? 'תיקו' : 'GalGM ניצח הפעם', rec: rec, text: esc(L[m.game] || '') + '. התוצאה נשמרה בארקייד.', btn: '<a class="du-btn is-ghost" href="arcade.html">לארקייד</a>' });
    return '';
  }
  function loadViewer() {
    return call('/duel/me').then(function (j) {
      if (!j || !j.ok) { if (j && j.error === 'login') { GMAuth.logout(); start(); } return; }
      offset = j.now - Date.now();
      var m = j.match, wrong = m && (m.state === 'spun' || m.state === 'playing') && !view && wrongDevice(m); soon = !!m && m.state === 'ready'; if (soon) warmWheel();
      panel(wrong ? elsewhere(wrong, 'לחצתם "אני מוכן" ' + (wrong === 'phone' ? 'בטלפון' : 'במחשב') + ', ו-GALGAIM משחקים רק מאותו סוג מכשיר. פתחו שם את הדף הזה.') :
        m && GAMEPLAY[m.state] && (m.state !== 'done' || view) ? '' : viewerCard(j));
      if (wrong) stopPlay();
      else if (m && GAMEPLAY[m.state] && m.tok && (m.state !== 'done' || view)) play(m, 'guest', m.tok);
      else if (!m || !GAMEPLAY[m.state]) stopPlay();
    });
  }

  // ───── GalGM ─────
  // החלונית במחשב: כרטיס גדול אחד לכל קרב שמחכה (אתגר חדש → מחכים לצופה → מסובבים את הגלגל)
  var SWORD = '<path d="M32 1.5 36.6 9v29h-9.2V9z"/><path d="M20.5 38h23a2.6 2.6 0 0 1 0 5.2h-23a2.6 2.6 0 0 1 0-5.2z"/><path d="M29.4 43.2h5.2V53h-5.2z"/><circle cx="32" cy="56.6" r="3.9"/>';
  var EMBLEM = '<svg class="ap-sw" viewBox="0 0 64 64" aria-hidden="true"><g class="ap-s1" transform="rotate(-42 32 33)">' + SWORD + '</g><g class="ap-s2" transform="rotate(42 32 33)">' + SWORD + '</g></svg>';
  function appCard(m, more) {
    var nm = String(m.name || ''), len = nm.length, size = len <= 9 ? 'is-s' : len <= 15 ? 'is-m' : 'is-l';
    var dev = m.device ? '<span class="ap-chip">' + (m.device === 'phone' ? ICON.phone + 'משחק מהטלפון' : ICON.pc + 'משחק מהמחשב') + '</span>' : '';
    var st = m.state, id = ' data-id="' + m.id + '"';
    var kick = st === 'pending' ? 'אתגר חדש' : st === 'accepted' ? (m.paid ? 'משחק חוזר' : 'הקרב אושר') : 'מוכן לשחק';
    var line = st === 'pending' ? 'רוצה לשחק נגדך 1v1' : st === 'accepted' ? (m.paid ? 'יכול לשחק שוב בלי לשלם. עוד לא לחץ "אני מוכן"' : 'עוד לא לחץ "אני מוכן" באתר') : 'מוכן. הגלגל מחכה לך';
    var emblem = st === 'accepted' ? '<span class="dg-spin"></span>' : st === 'ready' ? ICON.wheel : EMBLEM;
    var btns = st === 'pending' ?
        '<button class="ap-go" type="button" data-act="accept"' + id + '>' + ICON.check + '<span>מקבל את הקרב</span></button>' +
        '<button class="ap-no" type="button" data-act="decline"' + id + '>לא עכשיו</button><p class="ap-note">אם לא, הנקודות חוזרות אליו</p>' :
      st === 'accepted' ?
        '<button class="ap-no" type="button" data-act="decline"' + id + '>ביטול הקרב</button><p class="ap-note">' + (m.paid ? 'הנקודות שלו כבר נלקחו' : 'בביטול, הנקודות חוזרות אליו') + '</p>' :
        '<button class="ap-go" type="button" data-act="spin"' + id + '>' + ICON.wheel + '<span>סובב את הגלגל</span></button>' +
        '<button class="ap-no" type="button" data-act="decline"' + id + '>ביטול הקרב</button>';
    return '<article class="ap-card is-' + st + '"><span class="ap-bg" aria-hidden="true">VS</span>' +
      '<div class="ap-kick"><i></i>' + kick + (m.test ? ' · בדיקה' : '') + '</div>' +
      '<div class="ap-em"><span class="ap-ring"></span>' + emblem + '</div>' +
      '<h2 class="ap-name ' + size + '"><bdi>' + esc(nm) + '</bdi></h2>' +
      '<p class="ap-line">' + line + '</p>' + dev +
      '<div class="ap-btns">' + btns + '</div>' +
      (more > 0 ? '<p class="ap-more">' + (more === 1 ? 'עוד צופה אחד מחכה בתור' : 'עוד ' + more + ' צופים מחכים בתור') + '</p>' : '') + '</article>';
  }
  function hostCard(m) {
    var id = ' data-id="' + m.id + '"', no = function (t) { return '<button class="du-btn is-ghost" type="button" data-act="decline"' + id + '>' + ICON.x + t + '</button>'; };
    if (GAMEPLAY[m.state]) {                                      // בזמן הקרב: פס דק מתחת למשחק
      var wrong = wrongDevice(m);
      return '<article class="du-m is-strip"><p><b>' + esc(m.name) + '</b><span>' + esc(L[m.game] || '') + (wrong === 'phone' ? '. הצופה בטלפון: היכנס מהטלפון ל-galgm.com/duel ושחק משם.' : wrong ? '. הצופה במחשב: היכנס מהמחשב ושחק משם.' : '') + '</span></p>' +
        '<button class="du-btn is-ghost is-sm" type="button" data-act="cancel"' + id + '>ביטול הקרב</button>' +
        (m.test && m.tok_g ? '<p class="du-small">היריב בבדיקה: פותחים במכשיר אחר את <code>' + esc(location.origin + location.pathname + '#play=' + m.id + '.' + m.tok_g) + '</code></p>' : '') + '</article>';
    }
    var h = '<article class="du-m is-' + m.state + '"><div class="du-m-top"><span class="du-m-name">' + esc(m.name) + (m.test ? ' <i>בדיקה</i>' : '') + '</span>' +
      (m.device ? '<span class="du-dev">' + (m.device === 'phone' ? ICON.phone + 'טלפון' : ICON.pc + 'מחשב') + '</span>' : '') + '</div>';
    if (m.state === 'pending') h += '<p>קנה 1v1. לשחק איתו עכשיו?</p><div class="du-row"><button class="du-btn" type="button" data-act="accept"' + id + '>' + ICON.check + 'מקבל</button>' + no('לא עכשיו') + '</div><p class="du-small">"לא עכשיו" מחזיר לו את הנקודות.</p>';
    else if (m.state === 'accepted') h += '<p>' + (m.paid ? 'המשחק נעצר, ואפשר לשחק שוב בלי תשלום. ' : '') + 'מחכים שייכנס ל-galgm.com/duel וילחץ "אני מוכן".</p><div class="du-row">' + no(m.paid ? 'לסגור (הנקודות כבר נלקחו)' : 'ביטול (הנקודות חוזרות)') + '</div>';
    else h += '<p>מוכן לשחק.</p><div class="du-row"><button class="du-btn" type="button" data-act="spin"' + id + '>' + ICON.wheel + 'סובב את הגלגל</button>' + no('ביטול') + '</div>';
    return h + '</article>';
  }
  function loadHost() {
    return call('/staff/duel/state').then(function (j) {
      if (!j || !j.ok) return;
      offset = j.now - Date.now();
      var review = (j.active || []).filter(function (m) { return m.state === 'review'; }).length;   // מחכים שמוד יאשר: לא קופצים ל-GalGM
      var act = (j.active || []).filter(function (m) { return m.state !== 'review'; }), fresh = false;
      (j.recent || []).forEach(function (m) { if (m.forfeit === 'back' && waited[m.id]) toast('הנקודות של ' + m.name + ' הוחזרו בקיק, אז ה-1v1 בוטל.'); });      // קנה, ומישהו החזיר לו את הנקודות
      waited = {}; act.forEach(function (m) { waited[m.id] = 1; });
      act.forEach(function (m) { if (m.state === 'pending' && !seenPending[m.id]) { seenPending[m.id] = 1; if (!firstLoad) fresh = true; } });
      if (fresh || (firstLoad && act.some(function (m) { return m.state === 'pending'; }))) {
        Duel.sfx('win');
        if (APP && window.pywebview && window.pywebview.api) try { window.pywebview.api.attention(); } catch (e) {}
      }
      firstLoad = false;
      var cur = act.filter(function (m) { return GAMEPLAY[m.state]; })[0];
      var wait = act.filter(function (m) { return m.state === 'pending' || m.state === 'accepted' || m.state === 'ready'; });
      var html = cur ? hostCard(cur) + (wait.length ? '<p class="du-more1">' + (wait.length === 1 ? 'עוד צופה אחד מחכה בתור' : 'עוד ' + wait.length + ' צופים מחכים בתור') + '</p>' : '') :
        APP && wait.length ? appCard(wait.filter(function (m) { return m.state !== 'pending'; })[0] || wait[0], wait.length - 1) :
        APP ? '<article class="ap-card is-idle"><span class="ap-bg" aria-hidden="true">VS</span><div class="ap-em"><span class="ap-ring"></span>' + EMBLEM + '</div><h2 class="ap-name">אין קרבות כרגע</h2><p class="ap-line">כשצופה יקנה 1v1, החלון יקפוץ מעל הכול</p></article>' :
        act.length ? act.map(hostCard).join('') :
        card({ step: -1, ic: 'sword', title: 'אין קרבות כרגע', text: 'כשצופה יקנה 1v1, הוא יופיע כאן.' });
      if (!cur && !(APP && wait.length)) html += '<div class="du-tools"><button class="du-btn is-ghost is-sm" type="button" data-act="test" data-dev="pc">קרב בדיקה (מחשב)</button><button class="du-btn is-ghost is-sm" type="button" data-act="test" data-dev="phone">קרב בדיקה (טלפון)</button>' +
        (review ? '<span class="du-small">' + (review === 1 ? 'צופה אחד מחכה לאישור של מוד' : review + ' צופים מחכים לאישור של מוד') + '</span>' : '') +
        (j.reward ? '<span class="du-small">בחנות: ' + (j.reward.enabled ? (j.reward.paused ? 'מושהה' : 'פתוח') : 'כבוי') + (j.reward.cost ? ' · ' + j.reward.cost + ' נקודות' : '') + '</span>' : '') + '</div>';
      if (!cur && act.some(function (m) { return m.state === 'accepted' || m.state === 'ready'; })) warmWheel();
      if (cur && cur.tok) {
        var wrong = cur.state !== 'done' && !view && wrongDevice(cur);
        if (wrong) stopPlay(); else play(cur, 'host', cur.tok);
      } else if (view && (view.phase() !== 'over' || wait.length)) { if (view.phase() !== 'over' || view.overFor() > 9000) stopPlay(); }      // נגמר ויש כבר עוד אתגר: אחרי 9 שניות עוברים אליו
      panel(view && !cur ? '' : html);                               // מסך התוצאה עוד פתוח: לא כותבים מתחתיו כלום
    });
  }

  // ───── 1v1 בין צופים: duel.html?pvp=<מספר> (מגיעים לכאן אוטומטית מהארקייד) ─────
  var BACK = '<a class="du-btn is-ghost" href="arcade.html#pvp">חזרה לארקייד</a>';
  function pvpCard(j) {
    var m = j.match, r = j.rec;
    if (!m) return card({ step: -1, title: 'הקרב לא נמצא', text: 'אולי הוא כבר נגמר.', btn: BACK });
    if (m.state === 'cancelled' || m.state === 'declined') return card({ step: -1, ic: 'x', title: 'הקרב בוטל', text: 'אחד מכם לא נכנס בזמן.', btn: BACK });
    if (m.state === 'done') {
      var other = m.role === 'host' ? m.name2 : m.name, won = m.winner === m.role;
      return card({ step: -1, title: m.winner === 'draw' ? 'תיקו' : won ? 'ניצחתם את <bdi>' + esc(other) + '</bdi>' : '<bdi>' + esc(other) + '</bdi> ניצח הפעם', text: esc(L[m.game] || '') + '. נשמר בטבלת הצופים.', small: 'המונה שלכם נגד צופים:', rec: r, btn: BACK });
    }
    return '';
  }
  function loadPvp() {
    return call('/pvp/state', { id: PVP, device: PHONE ? 'phone' : 'pc', watch: WATCH ? 1 : 0 }).then(function (j) {
      if (!j || !j.ok) { if (j && j.error === 'login') { GMAuth.logout(); start(); } return; }
      offset = j.now - Date.now();
      if (WATCH) {                                   // רק צפייה: בלי שליחת מקשים
        var w = j.watch;
        if (w && (w.state === 'spun' || w.state === 'playing' || (w.state === 'done' && view))) { panel(''); play(w, 'spec', '', { host: w.name, guest: w.name2 }, { pick: true }); }
        else { stopPlay(); panel(card({ step: -1, title: w && w.state === 'done' ? 'הקרב נגמר' : 'הקרב לא רץ עכשיו', text: w ? '<bdi>' + esc(w.name) + '</bdi> נגד <bdi>' + esc(w.name2) + '</bdi>' : '', btn: BACK })); }
        return;
      }
      var m = j.match && j.match.id === PVP ? j.match : null;
      var wrong = m && (m.state === 'spun' || m.state === 'playing') && !view && wrongDevice(m);
      panel(wrong ? elsewhere(wrong, 'GALGAIM משחקים רק מאותו סוג מכשיר.') : m && GAMEPLAY[m.state] && (m.state !== 'done' || view) ? '' : pvpCard(j));
      if (wrong) stopPlay();
      else if (m && GAMEPLAY[m.state] && m.tok && (m.state !== 'done' || view)) play(m, m.role, m.tok, { host: m.name, guest: m.name2 });
      else if (!m || !GAMEPLAY[m.state]) stopPlay();
    });
  }

  // ───── הקלטה של קרב שסומן: duel.html?rec=<מספר>. מנגנים את אותן הודעות שהצופים קיבלו, באותו קצב ─────
  function tape(lines) {
    var X = lines.map(function (s) { try { return JSON.parse(s); } catch (e) { return null; } }).filter(function (x) { return x && x.now; }), from = 0, T = { skip: function () {}, end: 0 };
    X.some(function (x, i) { if (x.t === 'info' && x.phase === 'count') { from = i; return true; } return false; });      // ישר לספירה לאחור, בלי ההמתנה לפני הקרב
    T.end = X.length ? X[X.length - 1].now - X[from].now : 0;
    T.socket = function () {
      var i = from, t0 = performance.now(), base = X.length ? X[from].now : 0, iv = 0, s = { readyState: 1, send: function () {}, close: function () { clearInterval(iv); } };
      T.skip = function (ms) { t0 -= ms; };
      T.at = function () { return performance.now() - t0; };
      iv = setInterval(function () { var t = performance.now() - t0 + base; while (i < X.length && X[i].now <= t) { var x = X[i++]; if (s.onmessage) s.onmessage({ data: JSON.stringify(x) }); } }, 8);
      return s;
    };
    return T;
  }
  function showRec() {
    if (!GMAuth.session()) return panel(card({ step: -1, title: 'הקלטה של קרב', text: 'רק GalGM יכול לראות אותה.', btn: LOGIN }));
    call('/staff/suspect/rec', { id: REC }).then(function (j) {
      if (!j || !j.ok || !j.rec || !j.match) return panel(card({ step: -1, title: j && j.ok ? 'אין הקלטה לקרב הזה' : 'רק GalGM יכול לראות את ההקלטה', text: '' }));
      var b = Uint8Array.from(atob(j.rec), function (c) { return c.charCodeAt(0); });
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(function (t) {
        var T = tape(t.split('\n')), m = j.match, box = $('#arena'), bar = document.createElement('div'), run = function () {
          if (view) view.destroy(); box.hidden = false; root.classList.add('is-playing'); calm(true); panel('');
          view = Duel.mount({ el: box, match: { id: m.id, game: m.game, map: m.map, seed: m.seed, spin_at: 1, device: m.device, name: m.name2, wheel: [m.game] }, role: 'spec', tok: '', offset: 0, names: { host: m.name, guest: m.name2 }, pick: true, socket: T.socket });
        };
        bar.className = 'rec-bar'; bar.innerHTML = '<b>הקלטה</b><span class="rec-t"></span><button type="button" data-r="0">מההתחלה</button><button type="button" data-r="10">10 שניות קדימה</button><a href="mods.html">חזרה לדף המודים</a>';
        bar.addEventListener('click', function (e) { var q = e.target.closest('button'); if (!q) return; if (q.dataset.r === '0') run(); else T.skip(+q.dataset.r * 1000); q.blur(); });
        $('#main').insertBefore(bar, box); run();
        var mmss = function (v) { v = Math.max(0, Math.round(v / 1000)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
        setInterval(function () { if (T.at) bar.querySelector('.rec-t').textContent = mmss(Math.min(T.end, T.at())) + ' / ' + mmss(T.end); }, 250);
      });
    }).catch(function () { panel(card({ step: -1, title: 'אין חיבור לשרת', text: 'נסו שוב עוד רגע.' })); });
  }

  // קרב מתקרב: מכינים את הגלגל מראש, ובודקים לעיתים קרובות יותר, כדי לראות את הסיבוב מההתחלה
  var soon = false, ghostT = 0;
  function warmWheel() { if (view || ghostT) return; if (window.DuelWheel && window.DuelWheel.warm) window.DuelWheel.warm(); ghostT = setTimeout(function () { if (!view && window.Duel.ghost) window.Duel.ghost(); }, 2600); }
  function tick() {
    clearTimeout(timer);
    if (!view && performance.now() - checkedAt > 120000) freshen();
    var p = PVP ? loadPvp() : me && me.role === 'owner' ? loadHost() : loadViewer();
    Promise.resolve(p).catch(function () {}).then(function () { clearTimeout(timer); if (me) timer = setTimeout(tick, soon ? 900 : 2000); });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'appMin') { var am = appApi(); if (am) try { am.minimize(); } catch (e4) {} b.blur(); return; }
    if (b.id === 'appZoom') { var az = appApi(); if (az) try { az.zoom(); } catch (e3) {} b.blur(); return; }
    if (b.id === 'appHide') { var ap = appApi(); if (ap) try { ap.hide(); } catch (e2) {} return; }
    if (b.id === 'loginBtn' || b.dataset.login !== undefined) { GMAuth.login(); return; }
    if (b.id === 'logoutBtn') { GMAuth.logout(); return; }                              // השאר קורה ב-gm:logout, גם כשיצאו מלשונית אחרת
    if (b.dataset.close !== undefined) { stopPlay(); if (me) tick(); return; }            // סוגרים את מסך התוצאה
    if (b.dataset.ready) { b.disabled = true; call('/duel/ready', { id: +b.dataset.ready, device: PHONE ? 'phone' : 'pc' }).then(tick); return; }
    var act = b.dataset.act; if (!act) return;
    b.disabled = true;
    var body = act === 'test' ? { device: b.dataset.dev } : { id: +b.dataset.id };
    call('/owner/duel/' + act, body).then(function (j) { 
      if (j && j.error === 'no-games') toast('אין משחקים פתוחים בגלגל. פותחים אותם בדף המודים.');
      else if (j && j.error === 'points-back') { waited = {}; toast('הנקודות הוחזרו לו בקיק, אז ה-1v1 בוטל.'); }
      else if (j && j.again) toast('המשחק נעצר. הנקודות כבר נלקחו, אז הוא יכול לשחק שוב בלי לשלם.');
      $('#panel')._h = null; tick();
    });
  });
  var toastT = 0;
  function toast(t) { var e = $('#duToast'); if (!e) { e = document.createElement('div'); e.id = 'duToast'; e.className = 'du-toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.textContent = t; e.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('is-on'); }, 5000); }
  document.addEventListener('gm:logout', function () { if (!me) return; me = null; clearTimeout(timer); stopPlay(); start(); });

  // משחק ישר עם קוד (קרב בדיקה ממכשיר שני)
  function direct() {
    var h = (location.hash || '').match(/play=(\d+)\.([0-9a-f]{32})/);
    if (!h) return false;
    root.classList.add('is-direct');
    fetch(API + '/status').then(function (r) { return r.json(); }).then(function (j) {
      var m = j.duel && j.duel.id === +h[1] ? j.duel : null;
      if (!m) { panel(card({ step: -1, title: 'הקרב לא נמצא', text: 'אולי הוא כבר נגמר.' })); return; }
      panel('');
      play(m, 'guest', h[2]);
    });
    return true;
  }

  // ───── המשחקים שבגלגל: תמונה אמיתית מכל משחק, ואיך משחקים ─────
  var ABOUT = [
    ['race', 'W גז, A ו-D הגה, Shift דריפט שממלא בוסט. יש גם אגרוף ומלכודות. שתי הקפות.', 1],
    ['sniper', 'WASD ללכת, Shift ללכת בשקט, כפתור ימני כוונת. פגיעה אחת היא נקודה, וראשון ל-3.', 1],
    ['hockey', 'מזיזים את המחבט עם העכבר או האצבע. ראשון ל-5 שערים.', 0],
    ['cycles', 'פונים עם החצים או בהחלקה, ומי שנכנס בקו של אור נופל. ראשון ל-3 סיבובים.', 0],
    ['aim', '15 שניות לפגוע בכמה שיותר מטרות. טלפון רק נגד טלפון, מחשב רק נגד מחשב.', 0],
    ['pong', 'מזיזים את המחבט. תנועה מהירה קדימה היא מכה חזקה. ראשון ל-5.', 0],
    ['blocks', 'הרצפה נופלת. דוחפים עם E ונשארים אחרונים למעלה. ראשון ל-2 סיבובים.', 0],
    ['c4', 'מפילים דיסקית בתור. מי שמחבר ארבע בשורה מנצח.', 0],
  ];
  function about() {
    var el = $('#more'); if (!el || APP || PVP || REC) return;
    el.innerHTML = '<h2 class="gk-head">המשחקים שבגלגל</h2><div class="gks">' + ABOUT.map(function (g) {
      return '<article class="gk">' + (g[2] ? '<span class="gk-tag">רק במחשב</span>' : '') + '<span class="gk-pic"><img src="img/g-' + g[0] + '.webp" width="800" height="500" alt="" loading="lazy" decoding="async"></span><div class="gk-b"><h3>' + esc(L[g[0]]) + '</h3><p>' + g[1] + '</p></div></article>';
    }).join('') + '</div>';
  }

  function start() {
    $('#panel')._h = null;
    if (REC) return showRec();
    if (direct()) return;
    if (!GMAuth.session()) { me = null; paintUser(null); panel(card({ step: 0, ic: 'sword', title: 'שחקו נגד GalGM', text: 'קונים 1v1 בחנות של הערוץ בקיק עם נקודות ערוץ, ומתחברים כאן עם אותו משתמש.', btn: LOGIN })); return; }
    GMAuth.me(true).then(function (u) {
      me = u; if (u) paintUser(u);
      if (!u) { if (!GMAuth.session()) start(); else setTimeout(start, 4000); return; }
      if (u.role === 'owner') root.classList.add('is-host');
      tick();
    });
  }
  about();
  start();
})();
