/* ============================================================
   ארקייד (arcade.html)
   למעלה: GalGM נגד הצופים (מונה גדול, כמה פעמים כל צופה ניצח אותו, הקרבות האחרונים). ציבורי (/songs/duel/arcade).
   למטה: 1v1 בין הצופים, חינם, עם טבלה משלו. מי שמחובר בדף הזה מופיע ב"מחוברים עכשיו", לוחצים על שם = הזמנה,
   הוא מאשר = הגלגל מגריל משחק ושניהם עוברים ל-duel.html?pvp=<מספר>.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var PHONE = window.matchMedia('(pointer: coarse)').matches;
  var INVITE_MS = 45000;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'עכשיו'; if (m < 60) return 'לפני ' + m + ' דק׳';
    var h = Math.round(m / 60); if (h < 24) return h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : 'לפני ' + h + ' שע׳';
    var d = Math.round(h / 24); return d === 1 ? 'אתמול' : d === 2 ? 'לפני יומיים' : 'לפני ' + d + ' ימים';
  }
  var ICON = {
    sword: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3H21v6.5l-9.8 9.8 1.4 1.4-1.4 1.4-2.5-2.5-3.2 3.2-2.1-2.1 3.2-3.2-2.5-2.5 1.4-1.4 1.4 1.4L14.5 3z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v13h10V5zm5 14.2a1 1 0 1 0 0 1.6 1 1 0 0 0 0-1.6z"/></svg>',
    pc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6z"/></svg>',
  };
  var labels = {}, PICS = { aim: 1, blocks: 1, c4: 1, cycles: 1, hockey: 1, pong: 1, race: 1, sniper: 1 };
  function set(el, html) { if (el.__h !== html) { el.__h = html; el.innerHTML = html; } }      // מחליפים רק כשמשהו השתנה
  function thumb(g) { return PICS[g] ? '<span class="ar-th" aria-hidden="true" style="background-image:url(img/g-' + g + '.webp)"></span>' : ''; }

  // ═════ GalGM נגד הצופים, וטבלת הצופים נגד צופים ═════
  function wl(p) { return '<span class="ar-wl"><b class="w">' + p.w + '</b><span>נ׳</span><b class="l">' + p.l + '</b><span>ה׳</span></span>'; }
  // רצף: כמה קרבות אחרונים ברצף GalGM ניצח (או הצופים). מ-2 ומעלה מופיע עם להבה
  var FLAME = '<svg class="ar-flame" viewBox="0 0 24 32" aria-hidden="true"><defs><linearGradient id="flg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff3d2e"/><stop offset=".55" stop-color="#ff8a1f"/><stop offset="1" stop-color="#ffd23f"/></linearGradient></defs>' +
    '<path class="f1" fill="url(#flg)" d="M12 1c1.2 5-3.5 7.6-3.5 12.4 0 1.8.8 3.2 2 4-2.6-.3-4.6-2.6-4.6-5.6C3.2 15 1 18.4 1 22.2 1 27.6 5.9 31 12 31s11-3.4 11-8.8C23 13.4 14.6 9.8 12 1z"/>' +
    '<path class="f2" fill="#ffe9a8" d="M12.2 15.5c.4 3.4-3.2 4.8-3.2 8.3 0 2.5 1.4 4.2 3.2 4.2s3.4-1.7 3.4-4.4c0-3.6-2.6-5-3.4-8.1z"/></svg>';
  function streakH(rec) {
    if (!rec.length) return '';
    var who = rec[0].winner, n = 0;
    if (who !== 'host' && who !== 'guest') return '';
    for (var i = 0; i < rec.length && rec[i].winner === who; i++) n++;
    if (n < 2) return '';
    var cap = n === rec.length && n >= 15 ? n + '+' : n, gal = who === 'host';
    return '<div class="ar-streak' + (gal ? '' : ' is-them') + (n >= 5 ? ' is-hot' : '') + '">' + FLAME +
      '<span><b>' + (gal ? 'GalGM' : 'הצופים') + '</b> ברצף של <b class="n">' + cap + '</b> ניצחונות' + (n >= 5 ? ' · <em>על האש</em>' : '') + '</span></div>';
  }
  function render(j) {
    var g = j.galgm;
    (j.games || []).forEach(function (x) { labels[x.id] = x.label; });
    set($('#hero'), '<div class="ar-vs"><span class="ar-who">GalGM</span><span class="ar-score"><b>' + g.w + '</b><i>:</i><b>' + g.l + '</b></span><span class="ar-who is-them">הצופים</span></div>' +
      streakH(j.recent || []) +
      (g.w + g.l ? '<div class="ar-share" aria-hidden="true" style="--p:' + Math.max(5, Math.min(95, Math.round(g.w / (g.w + g.l) * 100))) + '%"><i></i><i></i></div>' : '') +
      '<p class="ar-sub">' + (g.w + g.l + g.d ? g.w + ' ניצחונות ל-<bdi>GalGM</bdi>, ' + g.l + ' לצופים' + (g.d ? ', ' + g.d + ' תיקו' : '') : 'עוד לא היו קרבות. הראשון שינצח ייכנס להיסטוריה.') + '</p>');
    set($('#people'), (j.people || []).map(function (p, i) {
      return '<li class="ar-row' + (p.w ? ' has-win' : '') + '" style="--d:' + (i * 40) + '"><span class="ar-i">' + (i + 1) + '</span><span class="ar-name">' + esc(p.name) + '</span>' + wl(p) + '</li>';
    }).join('') || '<li class="ar-empty">עוד אין שחקנים.</li>');
    set($('#recent'), (j.recent || []).map(function (m) {
      var res = m.winner === 'guest' ? '<span class="ar-tag is-win">ניצח</span>' : m.winner === 'draw' ? '<span class="ar-tag">תיקו</span>' : '<span class="ar-tag is-lose">הפסיד</span>';
      return '<li class="ar-rec">' + thumb(m.game) + '<span class="ar-t"><span class="ar-name">' + esc(m.name) + '</span><span class="ar-game">' + esc(labels[m.game] || '') + '</span></span>' + res + '<span class="ar-when">' + ago(m.ended) + '</span></li>';
    }).join('') || '<li class="ar-empty">עוד אין קרבות.</li>');
    var pv = j.pvp || { people: [], recent: [] };
    set($('#pvPeople'), pv.people.map(function (p, i) {
      return '<li class="ar-row' + (i < 3 && p.w ? ' has-win' : '') + '"><span class="ar-i">' + (i + 1) + '</span><span class="ar-name">' + esc(p.name) + '</span>' + wl(p) + '</li>';
    }).join('') || '<li class="ar-empty">עוד אין קרבות בין צופים. הראשון שינצח יהיה במקום הראשון.</li>');
    set($('#pvRecent'), pv.recent.map(function (m) {
      var tail = '<span class="ar-game">' + esc(labels[m.game] || '') + '</span></span>';
      if (m.winner === 'draw') return '<li class="ar-rec">' + thumb(m.game) + '<span class="ar-t"><span class="ar-name" dir="rtl"><bdi>' + esc(m.name) + '</bdi> · <bdi>' + esc(m.name2) + '</bdi></span>' + tail + '<span class="ar-tag">תיקו</span><span class="ar-when">' + ago(m.ended) + '</span></li>';
      var w = m.winner === 'host' ? m.name : m.name2, l = m.winner === 'host' ? m.name2 : m.name;
      return '<li class="ar-rec">' + thumb(m.game) + '<span class="ar-t"><span class="ar-name" dir="rtl"><b class="pv-w"><bdi>' + esc(w) + '</bdi></b> <span class="pv-beat">נגד</span> <bdi>' + esc(l) + '</bdi></span>' + tail + '<span class="ar-tag is-win">ניצחון</span><span class="ar-when">' + ago(m.ended) + '</span></li>';
    }).join('') || '<li class="ar-empty">עוד אין קרבות.</li>');
    more('#recent'); more('#pvRecent');
  }
  // רשימת קרבות ארוכה: מציגים 8, והשאר בלחיצה
  function more(id) {
    var l = $(id), b = l.nextElementSibling, n = l.children.length; if (!b || !b.classList.contains('ar-more')) { b = document.createElement('button'); b.type = 'button'; b.className = 'ar-more'; l.parentNode.insertBefore(b, l.nextSibling); b.addEventListener('click', function () { l.classList.toggle('is-all'); more(id); }); }
    b.hidden = n < 9; b.textContent = l.classList.contains('is-all') ? 'פחות' : 'עוד ' + (n - 8) + ' קרבות';
  }
  var boardT = 0;
  function load() {
    clearTimeout(boardT);
    fetch(API + '/duel/arcade', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var n = $('#note');
      if (j && j.ok) { n.hidden = true; render(j); } else { n.hidden = false; n.textContent = 'לא הצלחנו לטעון. נסו שוב עוד רגע.'; }
    }).catch(function () { var n = $('#note'); n.hidden = false; n.textContent = 'אין חיבור לשרת. נסו שוב עוד רגע.'; })
      .then(function () { clearTimeout(boardT); boardT = setTimeout(load, document.hidden ? 120000 : 30000); });
  }

  // ═════ 1v1 בין הצופים ═════
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session(); body.device = PHONE ? 'phone' : 'pc';
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var me = null, st = null, timer = 0, flashMsg = '', flashT = 0, seenInv = {}, offset = 0;
  var ERR = { offline: 'הצד השני כבר לא מחובר.', busy: 'הצד השני באמצע משחק.', 'have-open': 'כבר יש לך הזמנה פתוחה.', 'slow-down': 'רגע, יותר מדי הזמנות. נסו שוב עוד כמה דקות.', wait: 'ההזמנה לא התקבלה. אפשר להזמין שוב עוד כמה דקות.',
    'no-games': 'אין עכשיו משחקים פתוחים.', state: 'ההזמנה כבר לא בתוקף.', owner: 'GalGM משחק רק דרך החנות.' };
  function say(t) { flashMsg = t; clearTimeout(flashT); flashT = setTimeout(function () { flashMsg = ''; paint(); }, 4500); paint(); }

  function paintUser(u) {
    $('#acctOut').hidden = !!u; var who = $('#who'); who.hidden = !u;
    if (!u) return;
    var src = GMAuth.pic(u.pic), pic = src ? ' style="background-image:url(\'' + src + '\')"' : '';
    who.innerHTML = '<span class="za-me"><span><span class="za-name">' + esc(u.name) + '</span><span class="za-role">ARCADE</span></span>' +
      '<span class="za-pic"' + pic + '>' + (pic ? '' : esc(u.name.charAt(0).toUpperCase())) + '</span></span><button class="za-link" type="button" id="logoutBtn">יציאה</button>';
  }
  function avatar(u) {
    var src = GMAuth.pic(u.pic); return src ? '<span class="pv-pic" style="background-image:url(\'' + src + '\')"></span>' : '<span class="pv-pic">' + esc(String(u.name || '?').charAt(0).toUpperCase()) + '</span>';
  }
  function counter(title, r) {
    return '<div class="pv-count"><span class="pv-ct">' + title + '</span><span class="pv-nums"><b class="w">' + r.w + '</b><i>ניצחונות</i><b>' + r.l + '</b><i>הפסדים</i>' +
      (r.d ? '<b>' + r.d + '</b><i>תיקו</i>' : '') + '</span></div>';
  }
  function paint() {
    var box = $('#lobby');
    if (!GMAuth.session() || !me) {
      set(box, '<div class="pv-card"><div class="pv-ic">' + ICON.sword + '</div><h2>שחקו נגד צופים אחרים</h2><p>בחינם, בלי נקודות. מתחברים עם קיק, רואים מי מחובר עכשיו, ולוחצים כדי לאתגר אותם. הגלגל מגריל משחק.</p>' +
        '<button class="du-btn" type="button" id="loginBtn2">כניסה עם קיק</button></div>');
      return;
    }
    var isOwner = me.role === 'owner' && !me.super;
    var liveH = '';
    if (st && st.live && st.live.length) {         // קרבות שרצים עכשיו: אפשר לצפות
      liveH = '<h3 class="pv-h">קרבות עכשיו <span>' + st.live.length + '</span></h3><ul class="pv-list">' + st.live.map(function (m) {
        return '<li class="pv-u"><span class="pv-n" dir="rtl"><bdi>' + esc(m.name) + '</bdi> נגד <bdi>' + esc(m.name2) + '</bdi></span><span class="pv-busy">' + esc(labels[m.game] || '') + '</span>' +
          '<a class="du-btn is-sm" href="duel.html?pvp=' + m.id + '&watch=1">צפייה</a></li>';
      }).join('') + '</ul>';
    }
    if (isOwner) {
      var ol = (st && st.online) || [];
      set(box, '<div class="pv-card is-in"><h2>כאן הצופים משחקים אחד נגד השני</h2><p>אתה לא ברשימה שלהם (נגדך משחקים דרך החנות), אבל אפשר לראות מי מחובר ולצפות בכל קרב.</p>' + liveH +
        '<h3 class="pv-h">מחוברים עכשיו <span>' + ol.length + '</span></h3>' + (ol.length ? '<ul class="pv-list">' + ol.map(function (u) {
          return '<li class="pv-u' + (u.busy ? ' is-busy' : '') + '">' + avatar(u) + '<span class="pv-n">' + esc(u.name) + '</span><span class="pv-dev">' + (u.device === 'phone' ? ICON.phone : ICON.pc) + '</span>' + (u.busy ? '<span class="pv-busy">במשחק</span>' : '') + '</li>';
        }).join('') + '</ul>' : '<p class="pv-empty">אין עכשיו צופים בדף הארקייד.</p>') + '</div>');
      return;
    }
    if (!st) { set(box, '<div class="pv-card"><span class="dg-spin"></span></div>'); return; }
    var h = '<div class="pv-mine">' + counter('נגד צופים', st.rec) + counter('נגד GalGM', st.galgm) + '</div>';
    if (flashMsg) h += '<p class="pv-msg">' + esc(flashMsg) + '</p>';
    var o = st.out;
    if (o && o.state === 'invite') {
      var left = Math.max(0, Math.ceil((o.at + INVITE_MS - (Date.now() + offset)) / 1000));
      h += '<div class="pv-out"><span class="dg-spin"></span><span>שלחת אתגר ל-<b>' + esc(o.name) + '</b>. מחכים שיקבל (' + left + ')</span><button class="du-btn is-ghost is-sm" type="button" data-cancel="' + o.id + '">ביטול</button></div>';
    } else if (o && o.state === 'declined') h += '<p class="pv-msg">' + esc(o.name) + ' לא יכול עכשיו.</p>';
    h += liveH;
    var list = st.online || [];
    h += '<h3 class="pv-h">מחוברים עכשיו <span>' + list.length + '</span></h3>';
    h += list.length ? '<ul class="pv-list">' + list.map(function (u) {
      var dis = u.busy || (o && o.state === 'invite');
      return '<li class="pv-u' + (u.busy ? ' is-busy' : '') + '">' + avatar(u) + '<span class="pv-n">' + esc(u.name) + '</span><span class="pv-dev" title="' + (u.device === 'phone' ? 'טלפון' : 'מחשב') + '">' + (u.device === 'phone' ? ICON.phone : ICON.pc) + '</span>' +
        (u.busy ? '<span class="pv-busy">במשחק</span>' : '<button class="du-btn is-sm" type="button" data-invite="' + u.id + '"' + (dis ? ' disabled' : '') + '>' + ICON.sword + 'לאתגר ל-1v1</button>') + '</li>';
    }).join('') + '</ul>' : '<p class="pv-empty">אין עכשיו עוד צופים בדף הזה. מי שנכנס ל-<b>galgm.com/arcade</b> ומתחבר, מופיע כאן.</p>';
    set(box, '<div class="pv-card is-in">' + h + '</div>');
  }
  function paintPop() {
    var pop = $('#pop'), inv = st && st.incoming && st.incoming[0];
    if (!inv) { pop.hidden = true; pop.innerHTML = ''; pop.dataset.id = ''; document.title = 'ARCADE 1V1 | GalGM'; return; }
    var left = Math.max(0, (inv.at + INVITE_MS - (Date.now() + offset)) / INVITE_MS);
    if (!seenInv[inv.id]) { seenInv[inv.id] = 1; beep(); }
    document.title = '(הזמנה) ARCADE 1V1 | GalGM';
    if (pop.dataset.id !== String(inv.id)) {
      pop.dataset.id = inv.id;
      pop.innerHTML = '<div class="pv-pop-in"><div class="pv-ic">' + ICON.sword + '</div><div class="pv-pop-t"><b>' + esc(inv.name) + '</b> שלח לך אתגר 1v1</div>' +
        '<div class="pv-pop-s">' + (inv.device === 'phone' ? 'מהטלפון' : 'מהמחשב') + ' · הגלגל יגריל משחק</div><div class="pv-bar"><i></i></div>' +
        '<div class="pv-row"><button class="du-btn" type="button" data-yes="' + inv.id + '">לקבל אתגר</button><button class="du-btn is-ghost" type="button" data-no="' + inv.id + '">לא עכשיו</button></div></div>';
    }
    pop.querySelector('.pv-bar i').style.width = (left * 100) + '%';
    pop.hidden = false;
  }
  var actx = null;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.16].forEach(function (d, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + d;
        o.type = 'sine'; o.frequency.value = i ? 880 : 660; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.25);
      });
    } catch (e) {}
  }
  function tick() {
    clearTimeout(timer);
    if (!me) return;
    call('/pvp/state').then(function (j) {
      if (!j || !j.ok) { if (j && j.error === 'login') GMAuth.logout(); return; }
      offset = j.now - Date.now(); st = j;
      var m = j.match;
      if (m && m.role && (m.state === 'spun' || m.state === 'playing')) { location.href = 'duel.html?pvp=' + m.id; return; }
      paint(); paintPop();
    }).catch(function () {}).then(function () { clearTimeout(timer); if (me) timer = setTimeout(tick, document.hidden ? 8000 : 2500); });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) return; load(); if (me) tick(); });
  document.addEventListener('gm:logout', function () { me = null; st = null; clearTimeout(timer); paintUser(null); paint(); paintPop(); });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'loginBtn' || b.id === 'loginBtn2') { GMAuth.login(); return; }
    if (b.id === 'logoutBtn') { GMAuth.logout(); return; }
    var d = b.dataset, req = null;
    if (d.invite) req = call('/pvp/challenge', { to: +d.invite });
    else if (d.cancel) req = call('/pvp/cancel', { id: +d.cancel });
    else if (d.yes) req = call('/pvp/answer', { id: +d.yes, yes: true });
    else if (d.no) req = call('/pvp/answer', { id: +d.no, yes: false });
    if (!req) return;
    b.disabled = true; $('#lobby').__h = '';        // הכפתור הזה כבר לא נראה כמו שציירנו, אז הציור הבא חייב להחליף אותו
    req.then(function (j) { if (j && !j.ok) say(ERR[j.error] || 'משהו השתבש. נסו שוב.'); }).catch(function () { say('אין חיבור לשרת.'); }).then(tick);
  });
  setInterval(function () { if (st && (st.out || (st.incoming && st.incoming.length))) { paintPop(); var o = st.out; if (o && o.state === 'invite') paint(); } }, 1000);

  function start() {
    paint();
    if (!GMAuth.session()) { paintUser(null); return; }
    GMAuth.me(true).then(function (u) { me = u; paintUser(u); paint(); tick(); });
  }
  load(); start();
  if (location.hash === '#pvp') setTimeout(function () { try { $('#pvp').scrollIntoView({ behavior: 'smooth' }); } catch (e) {} }, 300);
})();
