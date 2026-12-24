/* ============================================================
   בקשת שיר (songs.html): צופה שקנה שיר בחנות שולח קישור מיוטיוב, ומוד מאשר אותו בדף mods.html.
   השרת: ה-Worker של האתר, תחת ‎/songs‎. שולחים רק אחרי כניסה עם קיק (auth.js), כך שהשם בבקשה הוא תמיד החשבון האמיתי.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // text/plain: הדפדפן לא שולח בקשת OPTIONS לפני כל שליחה
  function post(path, body) { return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); }
  function get(path) { return fetch(API + path, { cache: 'no-store' }).then(function (r) { return r.json(); }); }

  function ytId(u) {
    u = String(u || '').trim();
    if (/^[\w-]{11}$/.test(u)) return u;
    var m = u.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/);
    return m && /youtu\.?be/.test(u) ? m[1] : null;
  }
  var thumb = function (vid) { return 'https://i.ytimg.com/vi/' + encodeURIComponent(vid) + '/mqdefault.jpg'; };
  var watch = function (vid) { return 'https://www.youtube.com/watch?v=' + encodeURIComponent(vid); };
  function thumbLink(vid) { return '<a class="thumb" href="' + watch(vid) + '" target="_blank" rel="noopener" style="background-image:url(\'' + thumb(vid) + '\')" aria-label="פתיחה ביוטיוב"></a>'; }

  var ERR = {
    closed: 'הבקשות סגורות כרגע.',
    'need-buy': 'קודם קונים "שיר בסטרים" בחנות של קיק, ואז שולחים כאן את הקישור. בקשה בלי קנייה אפשרית רק למודים.',
    login: 'צריך להתחבר שוב עם קיק.',
    'slow-down': 'יותר מדי ניסיונות. נסו שוב עוד דקה.',
    'bad-link': 'זה לא קישור לסרטון ביוטיוב. העתיקו את הקישור מכפתור "שיתוף" ביוטיוב.',
    blocked: 'אי אפשר לשלוח בקשות מהחשבון הזה כרגע.',
    'has-open': 'כבר יש לכם בקשה פתוחה. אפשר לשלוח עוד אחת אחרי שהיא תתנגן או תבוטל.',
    full: 'התור מלא כרגע. נסו שוב עוד מעט.',
    'same-song': 'השיר הזה כבר מחכה בתור.',
    'no-embed': 'יוטיוב לא מרשה לנגן את הסרטון הזה מחוץ לאתר שלו. נסו גרסה אחרת של השיר (למשל Lyrics או Audio).',
    'not-found': 'הסרטון לא נמצא ביוטיוב (אולי הוא פרטי או נמחק).',
    'too-late': 'כבר מאוחר מדי לבטל: מוד כבר טיפל בבקשה.',
  };
  var STATUS = {
    pending: ['ממתין לאישור של מוד', 'is-wait'], approved: ['אושר! בתור', 'is-ok'], playing: ['מתנגן עכשיו בסטרים', 'is-play'],
    done: ['נוגן', ''], stopped: ['נעצר', ''], rejected: ['בוטל ע״י מוד', 'is-no'], canceled: ['ביטלתם', ''],
    failed: ['לא הצליח לנגן', 'is-no'], removed: ['הוסר מהתור', 'is-no'], expired: ['פג תוקף', ''],
  };
  var ACTIVE = { pending: 1, approved: 1, playing: 1 };
  // מחליפים HTML רק כשמשהו השתנה (שלחיצה לא תיפול ברגע של ציור מחדש)
  function setHtml(el, html) { if (el.__html !== html) { el.__html = html; el.innerHTML = html; } }
  var cancelSure = { id: 0, at: 0 }, lastMine = [];

  // ───── הבקשות שלי ─────
  var mineHasActive = false;

  function renderMine(items) {
    var box = $('#mine'); lastMine = items;
    var sureId = Date.now() - cancelSure.at < 6000 ? cancelSure.id : 0;
    $('#mineCard').hidden = !items.length;
    mineHasActive = items.some(function (i) { return ACTIVE[i.status]; });
    setHtml(box, items.slice().reverse().map(function (i) {
      var st = STATUS[i.status] || [i.status, ''];
      var extra = '';
      if (i.status === 'approved' && i.place) extra = ' · מקום ' + i.place + ' בתור';
      if (i.status === 'rejected' && i.reason) extra = ' · ' + esc(i.reason);
      return '<div class="song">' + thumbLink(i.vid) +
        '<div class="song-main"><div class="song-title">' + esc(i.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta"><span class="tag ' + st[1] + '">' + st[0] + '</span>' + extra + '</div></div>' +
        '<div class="song-actions">' + (i.status === 'pending' ? '<button class="btn is-bad is-sm' + (sureId === i.id ? ' is-sure' : '') + '" type="button" data-cancel="' + i.id + '">' + (sureId === i.id ? 'בטוח? לחצו שוב' : 'ביטול') + '</button>' : '') + '</div></div>';
    }).join(''));
  }
  function loadMine() {
    var session = GMAuth.session();
    if (!session) { renderMine([]); return Promise.resolve(); }
    return post('/mine', { session: session }).then(function (j) {
      if (j.ok) renderMine(j.items);
      else if (j.error === 'login') GMAuth.logout();
    }).catch(function () {});
  }
  $('#mine').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cancel]'); if (!b) return;
    var id = +b.getAttribute('data-cancel');
    if (!(cancelSure.id === id && Date.now() - cancelSure.at < 6000)) {
      cancelSure = { id: id, at: Date.now() }; renderMine(lastMine);
      setTimeout(function () { renderMine(lastMine); }, 6100); return;
    }
    cancelSure = { id: 0, at: 0 };
    b.disabled = true;
    post('/cancel', { id: id, session: GMAuth.session() }).then(function (j) {
      if (!j.ok) showMsg(ERR[j.error] || 'משהו השתבש.', 'bad');
      refresh();
    }).catch(function () { b.disabled = false; showMsg('אין חיבור לשרת. נסו שוב עוד רגע.', 'bad'); });
  });

  // ───── מה מתנגן ומה בתור ─────
  var lastStatus = null;
  function renderStatus(s) {
    lastStatus = s;
    var now = $('#now'); $('#nowCard').classList.toggle('is-now', !!s.now);
    if (s.now) {
      setHtml(now, '<span class="now-bg" style="background-image:url(\'' + thumb(s.now.vid) + '\')"></span><div class="now">' + thumbLink(s.now.vid) + '<div><div class="now-label"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>מתנגן עכשיו בסטרים</div>' +
        '<div class="song-title" style="font-size:1.25rem;margin-top:6px">' + esc(s.now.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta">ביקש: <b class="ltr">' + esc(s.now.name) + '</b></div></div></div>');
    } else {
      setHtml(now, '<p class="empty" style="margin:0">כרגע לא מתנגן שיר מהצופים.' + (s.queued && !s.player ? ' השירים שבתור יתחילו כשהסטרים יחזור.' : '') + '</p>');
    }
    $('#queueCount').textContent = s.queued;
    setHtml($('#queue'), s.queue.length ? s.queue.map(function (q, n) {
      return '<div class="song">' + thumbLink(q.vid) + '<div class="song-main"><div class="song-title">' + esc(q.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta"><span class="tag">#' + (n + 1) + '</span> ביקש: <b class="ltr">' + esc(q.name) + '</b></div></div></div>';
    }).join('') : '<p class="empty">התור ריק.</p>');
    var w = $('#waitingLine');
    w.hidden = !s.waiting; w.textContent = s.waiting === 1 ? 'עוד בקשה אחת מחכה לאישור של מוד.' : 'עוד ' + s.waiting + ' בקשות מחכות לאישור של מוד.';
    isOpen = s.open; paintForm();
    if (s.max_sec) $('#maxLine').textContent = 'שיר ארוך נקטע אחרי ' + Math.round(s.max_sec / 60) + ' דקות.';
  }
  function loadStatus() {
    return get('/status').then(function (s) { if (s.ok) renderStatus(s); }).catch(function () {
      if (!lastStatus) { setHtml($('#now'), '<p class="empty" style="margin:0">אין חיבור לשרת כרגע. נסו לרענן עוד רגע.</p>'); setHtml($('#queue'), ''); }
    });
  }

  // ───── שליחה ─────
  var urlIn = $('#url'), me = null, isOpen = true;
  function paintForm() {
    $('#closedMsg').hidden = isOpen;
    $('#loginBox').hidden = !isOpen || !!me;
    $('#form').hidden = !isOpen || !me;
  }
  function paintLogin(u) {
    me = u;
    if (u) {
      var src = GMAuth.pic(u.pic);
      setHtml($('#who'), '<span class="avatar"' + (src ? ' style="background-image:url(\'' + src + '\')">' : '>' + esc(u.name.charAt(0).toUpperCase())) + '</span>' +
        '<div><div class="who-name">' + esc(u.name) + '</div><div class="who-sub">מחובר עם קיק</div></div>' +
        '<button class="btn is-ghost is-sm" type="button" id="logoutBtn">יציאה</button>');
    }
    paintForm();
  }
  $('#loginBtn').addEventListener('click', function () { this.disabled = true; this.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); });
  $('#who').addEventListener('click', function (e) {
    if (!e.target.closest('#logoutBtn')) return;
    GMAuth.logout();
  });
  document.addEventListener('gm:logout', function () { paintLogin(null); renderMine([]); showMsg(''); });
  if (GMAuth.resultText()) { var lm = $('#loginMsg'); lm.hidden = false; lm.textContent = GMAuth.resultText(); }
  paintLogin(GMAuth.session() ? GMAuth.cached() : null);
  GMAuth.me().then(function (u) { paintLogin(u); if (u) loadMine(); });

  function showMsg(t, kind) { var m = $('#formMsg'); m.hidden = !t; m.textContent = t || ''; m.className = 'msg is-' + (kind || 'info'); }
  function preview() {
    var vid = ytId(urlIn.value), p = $('#preview');
    p.hidden = !vid;
    if (vid) p.innerHTML = thumbLink(vid) + '<div class="song-main"><div class="song-meta">זה השיר? אם כן, שלחו.</div></div>';
  }
  urlIn.addEventListener('input', preview);
  $('#form').addEventListener('submit', function (e) {
    e.preventDefault();
    var url = urlIn.value.trim();
    if (!GMAuth.session()) { paintLogin(null); return; }
    if (!ytId(url)) { showMsg(ERR['bad-link'], 'bad'); urlIn.focus(); return; }
    var btn = $('#send'); btn.disabled = true; btn.textContent = 'שולח…'; showMsg('');
    post('/request', { session: GMAuth.session(), url: url }).then(function (j) {
      if (!j.ok) {
        if (j.error === 'login') GMAuth.logout();
        showMsg(ERR[j.error] || 'משהו השתבש. נסו שוב.', 'bad'); return;
      }
      urlIn.value = ''; preview();
      showMsg(j.paid ? 'נשלח, ומצאנו את הקנייה שלך בחנות. מוד יאשר את השיר בקרוב.' : 'נשלח! מוד יאשר את השיר בקרוב. אפשר לעקוב למטה ב"הבקשות שלי".', 'good');
      refresh();
    }).catch(function () { showMsg('אין חיבור לשרת. נסו שוב עוד רגע.', 'bad'); })
      .then(function () { btn.disabled = false; btn.textContent = 'שלחו לאישור'; });
  });

  // ───── רענון: כל 10 שניות כשיש בקשה פתוחה, אחרת כל 20. לא מרענן כשהדף ברקע. ─────
  var timer = 0;
  function refresh() {
    clearTimeout(timer);
    return Promise.all([loadStatus(), loadMine()]).then(schedule, schedule);
  }
  function schedule() { clearTimeout(timer); if (!document.hidden) timer = setTimeout(refresh, mineHasActive ? 10000 : 20000); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); else clearTimeout(timer); });
  refresh();
})();
