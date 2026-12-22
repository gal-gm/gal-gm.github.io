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
  if (PVP) document.documentElement.classList.add('is-pvp');
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var L = Duel.labels;
  var me = null, offset = 0, view = null, viewKey = '', timer = 0, seenPending = {}, firstLoad = true;
  if (APP) document.documentElement.classList.add('is-app');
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
    wheel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 2.1a8 8 0 0 1 6.9 6.9H13zm-2 0V11H4.1A8 8 0 0 1 11 4.1zM4.1 13H11v6.9A8 8 0 0 1 4.1 13zM13 19.9V13h6.9a8 8 0 0 1-6.9 6.9z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v13h10V5zm5 14.2a1 1 0 1 0 0 1.6 1 1 0 0 0 0-1.6z"/></svg>',
    pc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6z"/></svg>',
  };

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) return;
    var pic = /^https:\/\//.test(u.pic || '') ? ' style="background-image:url(\'' + esc(u.pic) + '\')"' : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">' + (u.role === 'owner' ? 'HOST' : '1V1') + '</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }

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
  function play(m, role, tok, names, more) {
    var key = m.id + ':' + role + ':' + (m.spin_at || 0);
    if (view && viewKey === key) return;
    if (!view && performance.now() - checkedAt > 20000) { if (!checking) freshen().then(function () { play(m, role, tok, names, more); }); return; }
    stopPlay();
    viewKey = key;
    var box = $('#arena'); box.hidden = false;
    view = Duel.mount({ el: box, match: m, role: role, tok: tok, offset: offset, names: names || { host: 'GalGM', guest: m.name }, pick: !!(more && more.pick) });
    try { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    document.documentElement.classList.add('is-playing');
    if (APP && window.pywebview && window.pywebview.api) try { window.pywebview.api.play(true); } catch (e) {}
  }
  function stopPlay() {
    if (view) { view.destroy(); view = null; viewKey = ''; }
    var box = $('#arena'); if (box) box.hidden = true;
    document.documentElement.classList.remove('is-playing');
    if (APP && window.pywebview && window.pywebview.api) try { window.pywebview.api.play(false); } catch (e) {}
  }
  var GAMEPLAY = { spun: 1, playing: 1, done: 1 };

  // ───── צופה ─────
  function viewerCard(j) {
    var m = j.match, rec = j.rec;
    var recH = '<div class="du-rec"><span><b>' + rec.w + '</b>ניצחונות</span><span><b>' + rec.l + '</b>הפסדים</span>' + (rec.d ? '<span><b>' + rec.d + '</b>תיקו</span>' : '') + '</div>';
    if (!m) {
      return '<section class="du-card"><div class="du-ic">' + ICON.sword + '</div><h2>שחקו נגד GalGM</h2>' +
        '<p>' + (j.on ? 'קונים <b>1v1 נגד GalGM</b> בחנות של הערוץ בקיק (נקודות ערוץ), ונכנסים לכאן. GalGM מאשר, הגלגל מגריל משחק, ומשחקים בלייב.' :
          'ה-1v1 עוד לא פתוח בחנות. כשהוא ייפתח, קונים אותו בחנות של הערוץ בקיק ונכנסים לכאן.') + '</p>' +
        '<p class="du-small">אם גל לא יוכל לשחק, הנקודות יחזרו אליכם.</p>' + recH + '</section>';
    }
    var s = m.state;
    if (s === 'pending' || s === 'review') {
      var ah = +m.ahead || 0;
      var q = ah > 0 ? '<p class="du-q">' + (ah === 1 ? 'לפניך בתור: צופה אחד' : 'לפניך בתור: ' + ah + ' צופים') + '</p>' : '<p class="du-q">אתה הבא בתור</p>';
      return '<section class="du-card"><div class="du-ic is-wait"><span class="dg-spin"></span></div><h2>הקנייה התקבלה</h2>' + q + '<p>' + (s === 'review' ? 'מחכים שמוד יאשר את הקנייה, ואז GalGM יקבל אותה.' : 'מחכים ש-GalGM יאשר את הקרב.') + ' אפשר להשאיר את הדף פתוח.</p></section>';
    }
    if (s === 'accepted') return '<section class="du-card is-hot"><div class="du-ic">' + ICON.sword + '</div><h2>GalGM אישר את הקרב</h2><p>לוחצים "אני מוכן" כשאתם מוכנים לשחק. ' +
      (PHONE ? 'אתם בטלפון: יוגרלו רק משחקים שנוחים במגע.' : 'שחקו עם עכבר ומקלדת.') + '</p><button class="du-btn" type="button" data-ready="' + m.id + '">' + ICON.check + 'אני מוכן</button></section>';
    if (s === 'ready') return '<section class="du-card"><div class="du-ic is-wait"><span class="dg-spin"></span></div><h2>אתם מוכנים</h2><p>GalGM מסובב עכשיו את הגלגל. אל תסגרו את הדף.</p></section>';
    if (s === 'declined' || s === 'cancelled') return '<section class="du-card"><div class="du-ic">' + ICON.x + '</div><h2>הקרב בוטל</h2><p>' + (m.forfeit === 'cooldown' ? 'GalGM סירב לקרב לפני פחות מרבע שעה, אז אי אפשר להזמין אותו שוב עכשיו. הנקודות יחזרו אליכם בקיק בעוד רבע שעה.' : 'GalGM לא יכול לשחק עכשיו. הנקודות חזרו אליכם בקיק.') + '</p>' + recH + '</section>';
    if (s === 'done') return '<section class="du-card"><h2>' + (m.winner === 'guest' ? 'ניצחתם את GalGM' : m.winner === 'draw' ? 'תיקו' : 'GalGM ניצח הפעם') + '</h2><p>' + esc(L[m.game] || '') + '. התוצאה נשמרה בארקייד.</p>' + recH +
      '<a class="du-btn is-ghost" href="arcade.html">לארקייד</a></section>';
    return '';
  }
  function loadViewer() {
    return call('/duel/me').then(function (j) {
      if (!j || !j.ok) { if (j && j.error === 'login') { GMAuth.logout(); start(); } return; }
      offset = j.now - Date.now();
      var m = j.match, wrong = m && (m.state === 'spun' || m.state === 'playing') && !view && wrongDevice(m);
      $('#panel').innerHTML = wrong ? '<section class="du-card is-hot"><div class="du-ic">' + (wrong === 'phone' ? ICON.phone : ICON.pc) + '</div><h2>' + (wrong === 'phone' ? 'ממשיכים בטלפון' : 'ממשיכים במחשב') + '</h2><p>לחצתם "אני מוכן" ' + (wrong === 'phone' ? 'בטלפון' : 'במחשב') + ', ו-GALGAIM משחקים רק מאותו סוג מכשיר. פתחו שם את הדף הזה.</p></section>' :
        m && GAMEPLAY[m.state] && m.state !== 'done' ? '' : viewerCard(j);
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
    var kick = st === 'pending' ? 'אתגר חדש' : st === 'accepted' ? 'הקרב אושר' : 'מוכן לשחק';
    var line = st === 'pending' ? 'רוצה לשחק נגדך 1v1' : st === 'accepted' ? 'עוד לא לחץ "אני מוכן" באתר' : 'מוכן. הגלגל מחכה לך';
    var emblem = st === 'accepted' ? '<span class="dg-spin"></span>' : st === 'ready' ? ICON.wheel : EMBLEM;
    var btns = st === 'pending' ?
        '<button class="ap-go" type="button" data-act="accept"' + id + '>' + ICON.check + '<span>מקבל את הקרב</span></button>' +
        '<button class="ap-no" type="button" data-act="decline"' + id + '>לא עכשיו</button><p class="ap-note">אם לא, הנקודות חוזרות אליו</p>' :
      st === 'accepted' ?
        '<button class="ap-no" type="button" data-act="decline"' + id + '>ביטול הקרב</button><p class="ap-note">בביטול, הנקודות חוזרות אליו</p>' :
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
  function hostCard(m, j) {
    var dev = m.device ? '<span class="du-dev">' + (m.device === 'phone' ? ICON.phone + 'טלפון' : ICON.pc + 'מחשב') + '</span>' : '';
    var h = '<article class="du-m is-' + m.state + '"><div class="du-m-top"><span class="du-m-name">' + esc(m.name) + (m.test ? ' <i>בדיקה</i>' : '') + '</span>' + dev + '</div>';
    if (m.state === 'pending') h += '<p>קנה 1v1. לשחק איתו עכשיו?</p><div class="du-row"><button class="du-btn" data-act="accept" data-id="' + m.id + '">' + ICON.check + 'מקבל</button><button class="du-btn is-ghost" data-act="decline" data-id="' + m.id + '">' + ICON.x + 'לא עכשיו</button></div><p class="du-small">"לא עכשיו" מחזיר לו את הנקודות.</p>';
    else if (m.state === 'accepted') h += '<p>מחכים שייכנס ל-galgm.com/duel וילחץ "אני מוכן".</p><div class="du-row"><button class="du-btn is-ghost" data-act="decline" data-id="' + m.id + '">' + ICON.x + 'ביטול (הנקודות חוזרות)</button></div>';
    else if (m.state === 'ready') h += '<p>מוכן לשחק.</p><div class="du-row"><button class="du-btn" data-act="spin" data-id="' + m.id + '">' + ICON.wheel + 'סובב את הגלגל</button><button class="du-btn is-ghost" data-act="decline" data-id="' + m.id + '">' + ICON.x + 'ביטול</button></div>';
    else {
      var wrong = wrongDevice(m);
      h += '<p>' + esc(L[m.game] || '') + (wrong === 'phone' ? '. הוא בטלפון: היכנס מהטלפון ל-galgm.com/duel ושחק משם.' : wrong ? '. הוא במחשב: היכנס מהמחשב ושחק משם.' : '') + '</p>' +
        '<div class="du-row"><button class="du-btn is-ghost" data-act="cancel" data-id="' + m.id + '">' + ICON.x + 'ביטול קרב</button></div>';
      if (m.test && m.tok_g) h += '<p class="du-small">היריב בבדיקה: פותחים במכשיר אחר את <code>' + esc(location.origin + location.pathname + '#play=' + m.id + '.' + m.tok_g) + '</code></p>';
    }
    return h + '</article>';
  }
  function loadHost() {
    return call('/staff/duel/state').then(function (j) {
      if (!j || !j.ok) return;
      offset = j.now - Date.now();
      var review = (j.active || []).filter(function (m) { return m.state === 'review'; }).length;   // מחכים שמוד יאשר: לא קופצים ל-GalGM
      var act = (j.active || []).filter(function (m) { return m.state !== 'review'; }), fresh = false;
      act.forEach(function (m) { if (m.state === 'pending' && !seenPending[m.id]) { seenPending[m.id] = 1; if (!firstLoad) fresh = true; } });
      if (fresh || (firstLoad && act.some(function (m) { return m.state === 'pending'; }))) {
        Duel.sfx('win');
        if (APP && window.pywebview && window.pywebview.api) try { window.pywebview.api.attention(); } catch (e) {}
      }
      firstLoad = false;
      var cur = act.filter(function (m) { return GAMEPLAY[m.state]; })[0];
      var wait = act.filter(function (m) { return m.state === 'pending' || m.state === 'accepted' || m.state === 'ready'; });
      var html = APP && wait.length && !cur ? appCard(wait.filter(function (m) { return m.state !== 'pending'; })[0] || wait[0], wait.length - 1) :
        APP && !act.length ? '<article class="ap-card is-idle"><span class="ap-bg" aria-hidden="true">VS</span><div class="ap-em"><span class="ap-sw">' + ICON.sword + ICON.sword + '</span></div><h2 class="ap-name is-m">אין קרבות כרגע</h2><p class="ap-line">כשצופה יקנה 1v1, החלון יקפוץ מעל הכל</p></article>' :
        act.length ? act.map(function (m) { return hostCard(m, j); }).join('') :
        '<section class="du-card"><h2>אין קרבות כרגע</h2><p>כשצופה יקנה 1v1, הוא יופיע כאן.</p></section>';
      if (!(APP && wait.length && !cur)) html += '<div class="du-tools"><button class="du-btn is-ghost is-sm" data-act="test" data-dev="pc">קרב בדיקה (מחשב)</button><button class="du-btn is-ghost is-sm" data-act="test" data-dev="phone">קרב בדיקה (טלפון)</button>' +
        (review ? '<span class="du-small">' + (review === 1 ? 'צופה אחד מחכה לאישור של מוד' : review + ' צופים מחכים לאישור של מוד') + '</span>' : '') +
        (j.reward ? '<span class="du-small">בחנות: ' + (j.reward.enabled ? (j.reward.paused ? 'מושהה' : 'פתוח') : 'כבוי') + (j.reward.cost ? ' · ' + j.reward.cost + ' נקודות' : '') + '</span>' : '') + '</div>';
      var pn = $('#panel'); if (pn._h !== html) { pn.innerHTML = html; pn._h = html; }
      if (cur && cur.tok) {
        var wrong = cur.state !== 'done' && !view && wrongDevice(cur);
        if (wrong) stopPlay(); else play(cur, 'host', cur.tok);
      } else if (view && view.phase() !== 'over') stopPlay();
    });
  }

  // ───── 1v1 בין צופים: duel.html?pvp=<מספר> (מגיעים לכאן אוטומטית מהארקייד) ─────
  function pvpCard(j) {
    var m = j.match, r = j.rec, back = '<a class="du-btn is-ghost" href="arcade.html#pvp">חזרה לארקייד</a>';
    var recH = '<div class="du-rec"><span><b>' + r.w + '</b>ניצחונות</span><span><b>' + r.l + '</b>הפסדים</span>' + (r.d ? '<span><b>' + r.d + '</b>תיקו</span>' : '') + '</div>';
    if (!m) return '<section class="du-card"><h2>הקרב לא נמצא</h2><p>אולי הוא כבר נגמר.</p>' + back + '</section>';
    if (m.state === 'cancelled' || m.state === 'declined') return '<section class="du-card"><div class="du-ic">' + ICON.x + '</div><h2>הקרב בוטל</h2><p>אחד מכם לא נכנס בזמן.</p>' + back + '</section>';
    if (m.state === 'done') {
      var other = m.role === 'host' ? m.name2 : m.name, won = m.winner === m.role;
      return '<section class="du-card"><h2>' + (m.winner === 'draw' ? 'תיקו' : won ? 'ניצחת את ' + esc(other) : esc(other) + ' ניצח הפעם') + '</h2><p>' + esc(L[m.game] || '') + '. נשמר בטבלת הצופים.</p>' + recH +
        '<p class="du-small">המונה שלך נגד צופים</p>' + back + '</section>';
    }
    return '';
  }
  function loadPvp() {
    return call('/pvp/state', { id: PVP, device: PHONE ? 'phone' : 'pc', watch: WATCH ? 1 : 0 }).then(function (j) {
      if (!j || !j.ok) { if (j && j.error === 'login') { GMAuth.logout(); start(); } return; }
      offset = j.now - Date.now();
      if (WATCH) {                                   // רק צפייה: בלי שליחת מקשים
        var w = j.watch, back = '<a class="du-btn is-ghost" href="arcade.html#pvp">חזרה לארקייד</a>';
        if (w && (w.state === 'spun' || w.state === 'playing' || (w.state === 'done' && view))) { $('#panel').innerHTML = ''; play(w, 'spec', '', { host: w.name, guest: w.name2 }, { pick: true }); }
        else { stopPlay(); $('#panel').innerHTML = '<section class="du-card"><h2>' + (w && w.state === 'done' ? 'הקרב נגמר' : 'הקרב לא רץ עכשיו') + '</h2><p>' + (w ? esc(w.name) + ' נגד ' + esc(w.name2) : '') + '</p>' + back + '</section>'; }
        return;
      }
      var m = j.match && j.match.id === PVP ? j.match : null;
      var wrong = m && (m.state === 'spun' || m.state === 'playing') && !view && wrongDevice(m);
      $('#panel').innerHTML = wrong ? '<section class="du-card is-hot"><div class="du-ic">' + (wrong === 'phone' ? ICON.phone : ICON.pc) + '</div><h2>' + (wrong === 'phone' ? 'ממשיכים בטלפון' : 'ממשיכים במחשב') + '</h2><p>GALGAIM משחקים רק מאותו סוג מכשיר.</p></section>' :
        m && GAMEPLAY[m.state] && m.state !== 'done' ? '' : pvpCard(j);
      if (wrong) stopPlay();
      else if (m && GAMEPLAY[m.state] && m.tok && (m.state !== 'done' || view)) play(m, m.role, m.tok, { host: m.name, guest: m.name2 });
      else if (!m || !GAMEPLAY[m.state]) stopPlay();
    });
  }

  function tick() {
    clearTimeout(timer);
    if (!view && performance.now() - checkedAt > 120000) freshen();
    var p = PVP ? loadPvp() : me && me.role === 'owner' ? loadHost() : loadViewer();
    Promise.resolve(p).catch(function () {}).then(function () { timer = setTimeout(tick, 2000); });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'appMin') { var am = appApi(); if (am) try { am.minimize(); } catch (e4) {} b.blur(); return; }
    if (b.id === 'appZoom') { var az = appApi(); if (az) try { az.zoom(); } catch (e3) {} b.blur(); return; }
    if (b.id === 'appHide') { var ap = appApi(); if (ap) try { ap.hide(); } catch (e2) {} return; }
    if (b.id === 'loginBtn') { GMAuth.login(); return; }
    if (b.id === 'logoutBtn') { GMAuth.logout(); me = null; stopPlay(); start(); return; }
    if (b.dataset.ready) { b.disabled = true; call('/duel/ready', { id: +b.dataset.ready, device: PHONE ? 'phone' : 'pc' }).then(tick); return; }
    var act = b.dataset.act; if (!act) return;
    b.disabled = true;
    var body = act === 'test' ? { device: b.dataset.dev } : { id: +b.dataset.id };
    call('/owner/duel/' + act, body).then(function (j) { if (j && !j.ok && j.error === 'no-games') alert('אין משחקים פתוחים בגלגל (דף המודים).'); $('#panel')._h = null; tick(); });
  });

  // משחק ישר עם קוד (קרב בדיקה ממכשיר שני)
  function direct() {
    var h = (location.hash || '').match(/play=(\d+)\.([0-9a-f]{32})/);
    if (!h) return false;
    document.documentElement.classList.add('is-direct');
    fetch(API + '/status').then(function (r) { return r.json(); }).then(function (j) {
      var m = j.duel && j.duel.id === +h[1] ? j.duel : null;
      if (!m) { $('#panel').innerHTML = '<section class="du-card"><h2>הקרב לא נמצא</h2><p>אולי הוא כבר נגמר.</p></section>'; return; }
      $('#panel').innerHTML = '';
      play(m, 'guest', h[2]);
    });
    return true;
  }

  function start() {
    $('#panel')._h = null;
    if (direct()) return;
    if (!GMAuth.session()) { paintUser(null); $('#panel').innerHTML = '<section class="du-card"><div class="du-ic">' + ICON.sword + '</div><h2>שחקו נגד GalGM</h2><p>מתחברים עם קיק כדי לראות את הקרב שלכם.</p><button class="du-btn" type="button" id="loginBtn">כניסה עם קיק</button></section>'; return; }
    GMAuth.me(true).then(function (u) {
      me = u; paintUser(u);
      if (!u) { start(); return; }
      if (u.role === 'owner') document.documentElement.classList.add('is-host');
      tick();
    });
  }
  start();
})();
