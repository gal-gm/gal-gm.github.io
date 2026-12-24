/* ============================================================
   מקרים חשודים, רק ל-GalGM עצמו (השרת לא נותן לאף מוד לראות).
   השרת לא פוסל אף אחד לבד. הוא מסמן, שומר הקלטה, ו-GalGM צופה ומחליט:
   hold = השיא לא נכנס לטבלה עד שמאשרים. open = כבר נכנס, וסומן. duel = קרב 1v1.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { var el = $('#toast'); if (!el) return; el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var MODE = { fps: 'GALGAIM FPS', mouse: 'GALGAIM עכבר', touch: 'GALGAIM מסך מגע' };
  var GAME = { aim: 'GALGAIM', sniper: 'סנייפר', race: 'מירוץ', hockey: 'הוקי', pong: 'פונג', cycles: 'אופנועי אור', blocks: 'בלוקים נופלים', c4: 'ארבע בשורה' };
  function pct(v) { return Math.round(v * 100) + '%'; }
  function sec(v) { return (Math.abs(v) / 1000).toFixed(1) + ' שניות'; }
  // למה זה סומן, במילים
  function why(r, code, v) {
    var g = r.kind === 'duel' ? r.game : 'aim', n = Math.round(v);
    switch (code) {
      case 'speed': return g === 'race' ? 'נסע רחוק יותר ממה שהמכונית יכולה' : 'פוגע כל ' + n + ' אלפיות שנייה בממוצע';
      case 'fast': return n + ' פעמים שתי פגיעות כמעט באותו רגע';
      case 'burst': return n + ' פעמים שתי מטרות ברגע אחד';
      case 'rhythm': return 'קצב קבוע כמו מטרונום (שינוי של ' + pct(v) + ')';
      case 'center': return g === 'pong' ? 'המחבט תמיד בדיוק באותו מקום מול הכדור' : g === 'sniper' ? 'כל ירייה בדיוק באמצע הגוף' : 'פוגע כמעט תמיד בדיוק באמצע המטרה';
      case 'born': return n + ' פגיעות במטרות שרק הופיעו';
      case 'react': return g === 'sniper' ? 'ירה מהר מדי אחרי שראה את היריב, ' + n + ' פעמים' : n + ' פגיעות לפני שאדם מספיק לראות את המטרה';
      case 'oracle': return 'הולך למטרות חדשות כאילו ידע איפה הן יופיעו';
      case 'small': return 'שיחק בחלון צר מאוד (' + n + ' פיקסלים), שם המטרות קרובות יותר';
      case 'sizes': return 'שינה את גודל החלון ' + n + ' פעמים באמצע';
      case 'moves': return 'הסמן קפץ ישר למטרה, בלי תנועה בדרך';
      case 'away': return n + ' לחיצות במקום שהסמן לא היה בו';
      case 'jump': return n + ' קפיצות של הסמן';
      case 'straight': return 'תנועה בקו ישר לגמרי';
      case 'steady': return 'תנועה במהירות קבועה, בלי האצה והאטה';
      case 'same': return g === 'pong' ? 'כל מכה בדיוק באותו מקום במחבט' : 'כל תנועה נראית אותו דבר';
      case 'still': return 'לחץ על מטרות בלי שהיד זזה';
      case 'old': return 'שיחק מדף ישן שנשאר פתוח, אז אי אפשר לבדוק את הזמנים';
      case 'log': return 'הסיבוב שונה אחרי שהשרת כבר חתם עליו';
      case 'beat': return 'חסרים סימני זמן מהשרת (' + n + ' מתוך 11). אולי אינטרנט חלש';
      case 'slow': return v > 0 ? 'הסיבוב נמשך ' + sec(v) + ' יותר ממה שהדף אמר (הילוך איטי)' : 'הזמנים לא מסתדרים עם השעון של השרת';
      case 'clock': return g === 'hockey' ? 'השעון של הדף נתקע ' + n + ' פעמים' : 'השעון של הדף פיגר ב-' + sec(v) + ' (הילוך איטי)';
      case 'held': return n + ' לחיצות הגיעו באיחור גדול';
      case 'pause': return n + ' הפסקות בסיבוב אחד';
      case 'leap': return 'קפץ פי ' + (Math.round(v * 10) / 10) + ' מהשיא הקודם שלו';
      case 'first': return 'נכנס ישר למקום ' + n + ' בלי שיא קודם';
      case 'puck': return n + ' מכות שהמחבט לא יכול לעשות';
      case 'snap': return 'הכוונת קפצה בבת אחת אל היריב, ' + n + ' פעמים';
      case 'water': return 'נסע על המים ' + n + ' פעמים';
      case 'flood': return 'הציף את השרת בהודעות';
      case 'farm': return 'ניצח את אותו יריב ' + n + ' פעמים ביממה. אולי חבר שמפסיד לו בכוונה. "לפסול" מוציא מהטבלה את כל הניצחונות האלה';
    }
    return code;
  }
  function ago(t) { var m = Math.max(0, Math.round((st.now - t) / 60000)); return m < 1 ? 'עכשיו' : m < 60 ? 'לפני ' + m + " דק'" : m < 1440 ? 'לפני ' + Math.round(m / 60) + " שע'" : 'לפני ' + Math.round(m / 1440) + ' ימים'; }
  function num(s) { return /^\d+$/.test(s) ? (+s).toLocaleString('en-US') : s; }
  function head(r) {
    var d = r.kind === 'duel';
    return '<b><bdi>' + esc(r.who) + '</bdi></b> <span class="muted small">· <bdi>' + esc(d ? '1v1 ' + (GAME[r.game] || r.game) : MODE[r.game] || r.game) + '</bdi>' + (d && r.vs ? ' נגד <bdi>' + esc(r.vs) + '</bdi>' : '') + (d && r.game === 'c4' ? '' : ' · <bdi>' + esc(num(String(r.score || ''))) + '</bdi>') + (d && r.won !== undefined ? ' · ' + (r.won ? 'ניצח' : 'לא ניצח') : '') + ' · ' + ago(r.at) + '</span>';
  }
  var st = null, sure = {}, off = false, busy = false;
  function render() {
    var L = st.open, h = '<p class="muted small" style="margin-top:0">השרת לא פוסל אף אחד לבד. צופים בהקלטה ומחליטים. רק אתה רואה את זה.</p>';
    h += L.length ? L.map(function (r) {
      var s = sure[r.id] && Date.now() - sure[r.id] < 6000, hold = r.state === 'hold';
      return '<div class="staff-row fair-row"><div class="grow">' + head(r) + ' <span class="tag ' + (hold ? 'is-wait' : 'is-play') + '">' + (hold ? 'מחכה לאישור' : r.kind === 'duel' ? 'הקרב נספר' : 'נכנס לטבלה') + '</span>' +
        '<ul class="fair-why">' + r.why.map(function (w) { return '<li>' + esc(why(r, w[0], w[1])) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="row">' + (r.rec ? '<a class="btn is-sm is-ghost" target="_blank" rel="noopener" href="' + (r.kind === 'duel' ? 'duel.html?rec=' : 'aim.html#suspect=') + (+r.id) + '">לראות הקלטה</a>' : '<span class="muted small">אין הקלטה</span>') +
        '<button class="btn is-sm is-good" type="button" data-fair="' + (+r.id) + '" data-ok="1">תקין</button><button class="btn is-sm is-bad' + (s ? ' is-sure' : '') + '" type="button" data-fair="' + (+r.id) + '" data-ok="0">' + (s ? 'בטוח? לפסול' : 'לפסול') + '</button></div></div>';
    }).join('') : '<p class="empty">אין מקרים שמחכים לך.</p>';
    if (st.done.length) h += '<p class="muted small" style="margin:14px 0 6px">החלטות אחרונות:</p><ul class="js-list">' + st.done.map(function (r) { return '<li>' + head(r) + ' <span class="tag ' + (r.state === 'ok' ? 'is-ok' : 'is-no') + '">' + (r.state === 'ok' ? 'תקין' : 'נפסל') + '</span></li>'; }).join('') + '</ul>';
    var b = $('#fairBody'); if (b._h !== h) { b._h = h; b.innerHTML = h; }
    var c = $('#fairCount'); c.textContent = L.length; c.hidden = !L.length;
  }
  function load() {
    if (off || busy || !window.GMAuth || !GMAuth.session() || $('#panel').hidden || document.hidden) return;
    busy = true;
    return call('/staff/suspects').then(function (j) {
      busy = false;
      if (!j || !j.ok) { if (j && j.error === 'owner-only') { off = true; $('#fairCard').hidden = true; } return; }
      var first = !st; st = j; $('#fairCard').hidden = false; if (first && j.open.length) $('#fairCard').open = true; render();
    }).catch(function () { busy = false; });
  }
  $('#fairBody').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-fair]'); if (!b) return;
    var id = +b.dataset.fair, ok = b.dataset.ok === '1', r = st.open.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (!ok && !(sure[id] && Date.now() - sure[id] < 6000)) { sure[id] = Date.now(); render(); setTimeout(render, 6100); return; }
    b.disabled = true;
    call('/staff/suspect/decide', { id: id, ok: ok ? 1 : 0 }).then(function (j) {
      toast(!j.ok ? 'לא הצליח. נסו שוב.' : ok ? (r.state === 'hold' ? 'אושר. השיא נכנס לטבלה' : 'סומן כתקין') : r.kind === 'duel' ? 'נפסל. הקרב לא נספר' : r.state === 'hold' ? 'נפסל. לא נכנס לטבלה' : r.prev ? 'נפסל. חזר השיא הקודם: ' + num(String(r.prev)) : 'נפסל. יצא מהטבלה');
      load();
    }).catch(function () { b.disabled = false; toast('אין חיבור לשרת.'); });
  });
  setInterval(load, 20000); setTimeout(load, 1300);
  document.addEventListener('visibilitychange', load);
  document.addEventListener('gm:logout', function () { st = null; off = false; $('#fairCard').hidden = true; });
})();
