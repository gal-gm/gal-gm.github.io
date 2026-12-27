/* ============================================================
   לוח השידור (panel.html): חלון אחד ב-OBS עם הצ'אט של קיק, יוטיוב וטיקטוק, קניות, תרומות, באנים, קטגוריה ומספרים.
   רק GalGM עצמו נכנס. קיק ויוטיוב מגיעים מהשרת (‎/songs/staff/panel‎), וטיקטוק מתוכנת TikFinity שרצה על אותו מחשב.
   כל טקסט מצופים נכנס לדף רק כ-textContent, אף פעם לא כ-HTML.
   ============================================================ */
(function () {
  'use strict';
  var API = GMAuth.base + '/songs', $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(d, cls, box) { var s = document.createElementNS(SVGNS, 'svg'), p = document.createElementNS(SVGNS, 'path'); s.setAttribute('viewBox', box || '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); p.setAttribute('d', d); p.setAttribute('fill-rule', 'evenodd'); s.appendChild(p); return s; }
  function num(n) { return (+n || 0).toLocaleString('en-US'); }
  function hour(t) { return new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }); }
  function post(path, body) {
    body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }

  var ICON = {
    kick: 'M3 2h6v6h2V6h2V4h2V2h6v6h-2v2h-2v4h2v2h2v6h-6v-2h-2v-2h-2v-2H9v6H3z',
    youtube: 'M4 5h16a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zm6 3.500v7l6-3.500z',
    tiktok: 'M13 2h3.500c.3 2.500 1.900 4.200 4.500 4.400V10c-1.700 0-3.200-.5-4.500-1.400V16a6.500 6.500 0 1 1-6.500-6.500l1 .1v3.700a3 3 0 1 0 2 2.700z',
    broadcaster: 'M4 5h11a2 2 0 0 1 2 2v2.500L22 7v10l-5-2.500V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    moderator: 'M14.500 3H21v6.500l-9.800 9.800 1.400 1.400-1.400 1.400-2.500-2.500-3.200 3.200-2.100-2.100 3.200-3.200-2.500-2.500 1.400-1.400 1.400 1.400z',
    vip: 'M5 3h14l4 6-11 13L1 9zM7 9l5 8 5-8z', og: 'M12 2l3 6.500 7 .8-5.200 4.700 1.500 7L12 17.500 5.700 21l1.500-7L2 9.300l7-.8z',
    sub_gifter: 'M3 8h4.500a3 3 0 1 1 4.500-3.800A3 3 0 1 1 16.500 8H21v4H3zm1 6h7v8H4zm9 0h7v8h-7z', verified: 'M12 1l3 2.600 4-.1.8 3.900L23 10l-1.600 3.600.6 3.900-3.900 1.100L16 22l-4-1.200L8 22l-2.100-3.400L2 17.500l.6-3.900L1 10l3.200-2.600L5 3.500l4 .1zm-1.200 14.800 6-6-1.600-1.600-4.400 4.400-2.200-2.200L7 12z',
    buy: 'M7 7V6a5 5 0 0 1 10 0v1h4l-1.200 14H4.200L3 7zm2.500 0h5V6a2.500 2.500 0 0 0-5 0z', follow: 'M12 21S2.500 14.800 2.500 8.500A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.500C21.500 14.800 12 21 12 21z',
    sub: 'M12 2l3 6.500 7 .8-5.200 4.700 1.500 7L12 17.500 5.700 21l1.500-7L2 9.300l7-.8z', kicks: 'M12 2 3 9l9 13 9-13zM8 9.500 12 5l4 4.500-4 7z', ban: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM5.500 8 16 18.500A7.500 7.500 0 0 1 5.500 8zM8 5.500A7.500 7.500 0 0 1 18.500 16z'
  };
  ICON.log = 'M5 3h14v18H5zm3 4v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z'; ICON.back = 'M9 4v4h5a6 6 0 0 1 0 12H7v-3h7a3 3 0 0 0 0-6H9v4L3 9.500z'; ICON.gift = ICON.sub_gifter; ICON.founder = ICON.og; ICON.member = ICON.sub; ICON.money = ICON.kicks;
  var SRC = { kick: 'קיק', youtube: 'יוטיוב', tiktok: 'טיקטוק' };
  var BADGE = { broadcaster: 'השדר', moderator: 'מוד', vip: 'VIP', og: 'OG', founder: 'מהמנויים הראשונים', sub_gifter: 'נתן מנויים במתנה', member: 'חבר בערוץ', verified: 'מאומת' };
  var SUB = [[24, 8], [18, 7], [12, 6], [9, 5], [6, 4], [3, 3], [2, 2], [0, 1]];                    // סמלי המנויים של הערוץ לפי חודשים
  var BOTS = ['botrix', 'kickbot', 'kicklet', 'streamelements', 'nightbot', 'fossabot', 'moobot', 'sery_bot', 'wizebot', 'botisimo'];

  /* ───── הגדרות תצוגה ───── */
  var set = { size: 17, time: true, bots: false, cmds: false, strip: true, tt: false };
  try { var saved = JSON.parse(store('gmPanel') || '{}'); Object.keys(set).forEach(function (k) { if (typeof saved[k] === typeof set[k]) set[k] = saved[k]; }); } catch (e) {}
  set.size = Math.min(30, Math.max(12, set.size));
  function applySet() {
    var r = document.documentElement; r.style.setProperty('--fs', set.size + 'px');
    r.classList.toggle('no-time', !set.time); r.classList.toggle('no-bots', set.bots); r.classList.toggle('no-cmds', set.cmds); r.classList.toggle('no-strip', !set.strip); $('#setStrip').checked = set.strip;
    $('#sizeOut').textContent = set.size; $('#setTime').checked = set.time; $('#setBots').checked = set.bots; $('#setCmds').checked = set.cmds; $('#setTt').checked = set.tt;
    store('gmPanel', JSON.stringify(set));
  }

  /* ───── טקסט עם אמוג'ים ─────
     אימוטים של קיק מגיעים כ-[emote:מספר:שם], ודגלים ב-Windows מוצגים כאותיות, לכן מציירים את דגל ישראל בעצמנו */
  var EMOTE = /\[emote:(\d{1,12}):([^\]]{0,60})\]/g, FLAG = /([\u{1F1E6}-\u{1F1FF}]{2})/u;
  function emoteUrl(id) { return 'https://files.kick.com/emotes/' + id + '/fullsize'; }
  function pic(url, alt, cls) { var i = el('img', cls); i.alt = alt; i.title = alt; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; i.src = url; i.addEventListener('error', function () { if (i.parentNode) i.parentNode.replaceChild(document.createTextNode(alt), i); }); i.addEventListener('load', stick); return i; }
  function flagIL() { var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 22 16'); s.setAttribute('class', 'flag'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'דגל ישראל');
    [['rect', { width: 22, height: 16, rx: 1.5, fill: '#fff' }], ['rect', { y: 1.8, width: 22, height: 2.3, fill: '#0038b8' }], ['rect', { y: 11.9, width: 22, height: 2.3, fill: '#0038b8' }], ['path', { d: 'M11 5 13.600 9.500H8.400zM11 11 8.400 6.500h5.200z', fill: 'none', stroke: '#0038b8', 'stroke-width': 0.75 }]].forEach(function (x) { var n = document.createElementNS(SVGNS, x[0]); Object.keys(x[1]).forEach(function (k) { n.setAttribute(k, x[1][k]); }); s.appendChild(n); }); return s; }
  function plain(box, t) { t.split(FLAG).forEach(function (p) { if (!p) return; if (p === '\u{1F1EE}\u{1F1F1}') box.appendChild(flagIL()); else box.appendChild(document.createTextNode(p)); }); }
  function rich(box, t) {
    t = String(t || ''); var at = 0, m, words = false; EMOTE.lastIndex = 0;
    while ((m = EMOTE.exec(t))) { var b = t.slice(at, m.index); if (b.trim()) words = true; plain(box, b); box.appendChild(pic(emoteUrl(m[1]), m[2] || 'emote', 'emote')); seen(m[1], m[2]); at = m.index + m[0].length; }
    var rest = t.slice(at); if (rest.trim()) words = true; plain(box, rest);
    if (!words || (/\p{Extended_Pictographic}/u.test(t) && !/[\p{L}\p{N}]/u.test(t.replace(EMOTE, '')))) box.classList.add('is-big');          // רק אמוג'ים: גדול יותר
  }

  /* צבע השם מקיק, בהיר מספיק לרקע כהה */
  function nameColor(c) { var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || ''); if (!m) return ''; var r = [1, 2, 3].map(function (i) { return parseInt(m[i], 16); }), y = 0.299 * r[0] + 0.587 * r[1] + 0.114 * r[2], f = y < 120 ? (120 - y) / (255 - y) : 0; return 'rgb(' + r.map(function (v) { return Math.round(v + (255 - v) * f); }).join(',') + ')'; }
  function badge(type, count) {
    if (type === 'subscriber') { var n = SUB.filter(function (s) { return count >= s[0]; })[0][1], i = el('img', 'bdg'); i.src = 'Subscriber%20badges/M' + n + '.png?v=2'; i.alt = 'מנוי'; i.title = count > 1 ? 'מנוי, ' + count + ' חודשים' : 'מנוי'; return i; }
    if (!BADGE[type]) return null;
    var b = el('span', 'bdg is-' + type); b.title = BADGE[type]; b.setAttribute('role', 'img'); b.setAttribute('aria-label', BADGE[type]); b.appendChild(svg(ICON[type])); return b;
  }
  function who(x) {
    var b = el('button', 'nm'), n = el('bdi', '', x.name || 'אנונימי'); b.type = 'button'; b.appendChild(n); if (x.d.c) b.style.color = nameColor(x.d.c);
    b.addEventListener('click', function () { openUser(x); }); return b;
  }
  function srcIcon(src) { var s = el('span', 'src is-' + src); s.title = SRC[src] || ''; s.appendChild(svg(ICON[src])); return s; }

  /* ───── שורות ───── */
  var chat = $('#chat'), feed = $('#feed'), logs = $('#logs'), strip = $('#strip'), backs = {}, rows = new Map(), lastId = 0, MAXROWS = 400;
  function chatRow(x) {
    var li = el('li', 'm'), t = el('span', 'txt'); li.dataset.uid = x.uid || ''; li.dataset.src = x.src;
    if (BOTS.indexOf(String(x.name).toLowerCase()) >= 0) li.classList.add('is-bot');
    if (/^\s*!/.test(x.d.t || '')) li.classList.add('is-cmd');
    if (x.d.re) { var re = el('div', 're'); re.appendChild(el('bdi', '', '@' + x.d.re[0])); re.appendChild(document.createTextNode(' ')); var q = el('span'); q.dir = 'auto'; rich(q, x.d.re[1]); q.classList.remove('is-big'); re.appendChild(q); li.appendChild(re); }
    li.appendChild(el('time', '', hour(x.at))); li.appendChild(srcIcon(x.src));
    (x.d.b || []).forEach(function (b) { var n = badge(b[0], b[1]); if (n) li.appendChild(n); }); if (x.d.v) li.appendChild(badge('verified'));
    li.appendChild(who(x)); t.dir = 'auto'; rich(t, x.d.t);
    (x.d.em || []).forEach(function (u) { t.appendChild(pic(u, 'emote', 'emote')); });
    li.appendChild(t); return li;
  }
  var ST = { pending: ['ממתין', 'is-wait'], accepted: ['אושר', 'is-ok'], rejected: ['נדחה', 'is-no'] };
  function eventText(x) {
    var d = x.d;
    if (x.kind === 'buy') return ['קנייה בחנות', d.title, d.cost ? num(d.cost) + ' נקודות' : ''];
    if (x.kind === 'follow') return ['עוקב חדש', '', ''];
    if (x.kind === 'sub') return [d.again ? 'חידוש מנוי' : 'מנוי חדש', d.m > 1 ? d.m + ' חודשים' : '', ''];
    if (x.kind === 'gift') return ['מנויים במתנה', num(d.n), (d.to || []).join(', ')];
    if (x.kind === 'kicks') return ['תרומת Kicks', num(d.n), d.title];
    if (x.kind === 'money') return [d.gift ? 'מתנה' : 'סופר צ\'אט', d.sum, ''];
    if (x.kind === 'ban') return [d.min ? 'טיימאאוט' : 'באן', d.min ? minutes(d.min) : '', d.by ? 'על ידי ' + d.by : ''];
    return ['', '', ''];
  }
  function minutes(m) { return m % 1440 === 0 ? (m === 1440 ? 'יום' : m / 1440 + ' ימים') : m % 60 === 0 ? (m === 60 ? 'שעה' : m / 60 + ' שעות') : m === 1 ? 'דקה' : m + ' דקות'; }
  function eventRow(x) {
    var li = el('li', 'ev is-' + x.kind), w = eventText(x), box = el('div', 'ev-b'), top = el('div', 'ev-t'), ic = el('span', 'ev-i'); ic.appendChild(svg(ICON[x.kind] || ICON.sub)); li.appendChild(ic);
    top.appendChild(who(x)); if (x.src !== 'kick') top.appendChild(srcIcon(x.src)); top.appendChild(el('time', '', hour(x.at))); box.appendChild(top);
    var line = el('div', 'ev-l'); line.appendChild(el('span', 'ev-k', w[0])); if (w[1]) line.appendChild(el('b', '', w[1])).dir = 'auto'; if (w[2]) line.appendChild(el('span', 'ev-s', w[2])).dir = 'auto';
    if (x.kind === 'buy' && ST[x.d.st]) line.appendChild(el('span', 'tag ' + ST[x.d.st][1], ST[x.d.st][0])); box.appendChild(line);
    if (x.d.t) { var t = el('div', 'ev-m'); t.dir = 'auto'; rich(t, x.d.t); t.classList.remove('is-big'); box.appendChild(t); }
    li.appendChild(box); return li;
  }
  /* לוג: מי עשה, מה, ועל מי. קנייה שנדחתה בלי שורה מהאתר = הנקודות הוחזרו בקיק עצמו, וקיק לא אומרים מי עשה את זה */
  function logRow(x) {
    var li = el('li', 'lg is-' + x.kind), d = x.d, line = el('span', 'lg-l'), by = x.kind === 'ban' ? d.by : x.kind === 'buy' ? '' : x.name;
    var what = x.kind === 'ban' ? (d.min ? 'טיימאאוט ל-' + minutes(d.min) : 'באן') : x.kind === 'buy' ? 'החזרת נקודות' : d.a, on = x.kind === 'log' ? d.on : x.name, t = x.kind === 'buy' ? d.title + (d.cost ? ', ' + num(d.cost) + ' נקודות' : '') : d.t;
    var ic = el('span', 'lg-i'); ic.appendChild(svg(ICON[x.kind === 'ban' ? 'ban' : x.kind === 'buy' || d.rid ? 'back' : 'log'])); li.appendChild(ic);
    line.appendChild(el('b', 'lg-by', by || (x.kind === 'buy' ? 'בקיק או אוטומטית' : 'מוד'))).dir = 'auto'; line.appendChild(el('span', 'lg-a', what)); if (on) line.appendChild(el('b', 'lg-on', on)).dir = 'auto'; if (d.rid) line.appendChild(el('span', 'tag is-ok', 'הנקודות חוזרות')); if (t) line.appendChild(el('span', 'lg-t', t)).dir = 'auto';
    li.appendChild(line); li.appendChild(el('time', '', hour(x.at))); return li;
  }
  function addLog(x) {
    var mine = [], refund = x.kind === 'buy';
    if (refund && (x.d.st !== 'rejected' || backs[x.k])) return mine;
    if (x.d.rid) { backs['r:' + x.d.rid] = 1; (rows.get('r:' + x.d.rid) || []).forEach(function (n) { if (n.classList.contains('lg') && n.parentNode) n.parentNode.removeChild(n); }); }
    [logs, strip].forEach(function (ul, i) { var n = logRow(x); ul.insertBefore(n, ul.firstChild); mine.push(n); while (ul.children.length > (i ? 30 : 250)) ul.removeChild(ul.lastChild); });
    return mine;
  }
  function empty() { $('#logsEmpty').hidden = !!logs.children.length; $('#stripEmpty').hidden = !!strip.children.length; $('#chatEmpty').hidden = !!chat.children.length; $('#feedEmpty').hidden = !!feed.children.length; }
  function add(x, first) {
    var old = rows.get(x.k), mine = [];
    if (old) { old.forEach(function (n) { if (n.classList.contains('lg')) { if (n.parentNode) n.parentNode.removeChild(n); return; } var y = x.kind === 'chat' ? chatRow(x) : eventRow(x); if (n.classList.contains('in-chat')) y.classList.add('in-chat'); if (n.parentNode) n.parentNode.replaceChild(y, n); mine.push(y); }); if (x.kind !== 'chat') mine = mine.concat(addLog(x)); rows.set(x.k, mine); return; }
    if (x.src !== 'kick') document.documentElement.classList.remove('one-src');                      // סמל הפלטפורמה מופיע רק כשיש יותר מאחת
    if (x.kind === 'log') mine = addLog(x);
    else if (x.kind === 'chat') { var r = chatRow(x); chat.appendChild(r); mine.push(r); if (!first && !near) more(1); }
    else {
      var e = eventRow(x); feed.insertBefore(e, feed.firstChild); mine.push(e);
      if (x.kind !== 'follow' && x.kind !== 'ban') { var c = eventRow(x); c.classList.add('in-chat'); chat.appendChild(c); mine.push(c); }
      if (x.kind === 'ban' || x.kind === 'buy') mine = mine.concat(addLog(x));
      if (x.kind === 'ban' && x.uid) $$('#chat .m[data-uid="' + x.uid + '"]').forEach(function (n) { n.classList.add('is-gone'); });
      if (!first && x.kind !== 'ban' && !feedShown()) { fresh++; paintFresh(); }
    }
    rows.set(x.k, mine);
    while (chat.children.length > MAXROWS) chat.removeChild(chat.firstChild);
    while (feed.children.length > 200) feed.removeChild(feed.lastChild);
    if (rows.size > 1500) rows.forEach(function (v, k) { if (!v.some(function (n) { return n.parentNode; })) rows.delete(k); });
  }

  /* ───── גלילה: נשארים למטה, אלא אם גללו למעלה לקרוא ───── */
  var wrap = $('#chatWrap'), near = true, unread = 0;
  function stick() { if (near) wrap.scrollTop = wrap.scrollHeight; }
  function more(n) { unread = n ? unread + n : 0; var b = $('#toEnd'); b.hidden = near; b.textContent = unread ? (unread === 1 ? 'הודעה חדשה' : num(unread) + ' הודעות חדשות') : 'לסוף הצ\'אט'; }
  wrap.addEventListener('scroll', function () { near = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight < 60; more(0); }, { passive: true });
  $('#toEnd').addEventListener('click', function () { near = true; stick(); more(0); });
  if (window.ResizeObserver) new ResizeObserver(stick).observe(wrap);

  /* ───── לשוניות ───── */
  var tab = 'chat', fresh = 0, wide = matchMedia('(min-width: 760px)');
  function feedShown() { return tab === 'feed' || (wide.matches && tab === 'chat'); }
  function paintFresh() { var b = $('#feedNew'); b.hidden = !fresh; b.textContent = fresh > 99 ? '99+' : fresh; }
  function show(t) {
    tab = t; document.body.dataset.tab = t; $$('[role=tab]').forEach(function (b) { var on = b.dataset.tab === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    if (feedShown()) { fresh = 0; paintFresh(); } closeUser(); stick();
  }
  $$('[role=tab]').forEach(function (b, i, L) {
    b.addEventListener('click', function () { show(b.dataset.tab); });
    b.addEventListener('keydown', function (e) { var d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!d) return; var n = L[(i + d + L.length) % L.length]; show(n.dataset.tab); n.focus(); });
  });

  /* ───── הודעה קצרה ───── */
  var toastT = 0, ERR = { scope: 'קיק עוד לא נתנו ללוח הרשאה לזה. מאשרים בלשונית "הגדרות".', busy: 'קיק עמוסים. נסה שוב עוד רגע.', long: 'ארוך מדי.', empty: 'אין מה לשלוח.', 'slow-down': 'יותר מדי פעולות. חכה רגע.', kick: 'קיק לא קיבלו את זה.', invalid: 'משהו לא תקין.', login: 'צריך להתחבר שוב.' };
  function toast(t, bad) { var b = $('#toast'); b.textContent = t; b.classList.toggle('is-bad', !!bad); b.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { b.hidden = true; }, bad ? 6000 : 2600); }
  function act(body, ok) { return post('/staff/panel/do', body).then(function (j) { if (j && j.ok) { if (ok) toast(ok); return j; } toast(ERR[j && j.error] || 'זה לא הצליח. נסה שוב.', true); return null; }).catch(function () { toast('אין חיבור לשרת. נסה שוב.', true); return null; }); }

  /* ───── כתיבה בצ'אט ───── */
  var input = $('#say'), reply = null, sending = false;
  function setReply(x) { reply = x; var b = $('#reply'); b.hidden = !x; if (x) { $('#replyTo').textContent = '@' + x.name; input.focus(); } }
  $('#replyX').addEventListener('click', function () { setReply(null); });
  $('#sayForm').addEventListener('submit', function (e) {
    e.preventDefault(); var t = input.value.trim(); if (!t || sending) return;
    if (!can.chat) { toast(ERR.scope, true); return; }
    sending = true; $('#sayBtn').disabled = true;
    act({ op: 'say', text: t, re: reply ? reply.d.mid : '' }).then(function (j) { sending = false; $('#sayBtn').disabled = false; if (j) { input.value = ''; setReply(null); near = true; soon(); } input.focus(); });
  });
  // בורר אמוג'ים: האימוטים שנראו בצ'אט, ואמוג'ים רגילים
  var EMOJI = ['😂', '🤣', '😭', '😍', '🥰', '😎', '🤔', '😱', '😡', '🥳', '😴', '🤯', '👍', '👎', '👏', '🙏', '💪', '🤝', '❤️', '💜', '💚', '🔥', '💀', '👀', '🎉', '🏆', '🎮', '🎯', '✅', '❌', '🇮🇱'], mine = [];
  try { mine = JSON.parse(store('gmPanelEmotes') || '[]').filter(function (x) { return Array.isArray(x) && /^\d{1,12}$/.test(x[0]) && typeof x[1] === 'string'; }).slice(0, 48); } catch (e) {}
  function seen(id, name) { if (mine.some(function (x) { return x[0] === id; })) return; mine.unshift([id, String(name).slice(0, 60)]); mine = mine.slice(0, 48); store('gmPanelEmotes', JSON.stringify(mine)); }
  function insert(t) { var a = input.selectionStart == null ? input.value.length : input.selectionStart, b = input.selectionEnd == null ? a : input.selectionEnd; input.value = (input.value.slice(0, a) + t + input.value.slice(b)).slice(0, 500); input.focus(); var p = Math.min(input.value.length, a + t.length); try { input.setSelectionRange(p, p); } catch (e) {} }
  function pickOpen(v) {
    var p = $('#pick'); p.hidden = !v; $('#pickBtn').setAttribute('aria-expanded', v ? 'true' : 'false'); if (!v) return; p.textContent = '';
    mine.forEach(function (x) { var b = el('button', 'pk'); b.type = 'button'; b.title = x[1]; b.setAttribute('aria-label', x[1]); b.appendChild(pic(emoteUrl(x[0]), x[1])); b.addEventListener('click', function () { insert((input.value && !/\s$/.test(input.value) ? ' ' : '') + '[emote:' + x[0] + ':' + x[1] + '] '); }); p.appendChild(b); });
    EMOJI.forEach(function (x) { var b = el('button', 'pk'); b.type = 'button'; b.setAttribute('aria-label', x); plain(b, x); b.addEventListener('click', function () { insert(x); }); p.appendChild(b); });
  }
  $('#pickBtn').addEventListener('click', function () { pickOpen($('#pick').hidden); });
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (!$('#pick').hidden) pickOpen(false); else if (cur) closeUser(); else if (reply) setReply(null); });

  /* ───── כרטיס צופה: טיימאאוט, באן, תשובה, מחיקה ───── */
  var cur = null, sureT = 0;
  function openUser(x) {
    cur = x; $('#user').hidden = false; $('#uName').textContent = x.name || 'אנונימי';
    var p = $('#uPic'); p.textContent = ''; var u = x.d.p && GMAuth.pic(x.d.p); if (u) { var i = el('img'); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.src = u; p.appendChild(i); } else p.textContent = Array.from(x.name || '?')[0].toUpperCase();
    var n = x.uid ? $$('#chat .m[data-uid="' + x.uid + '"]').length : 0, me = String(x.name).toLowerCase() === 'galgm', kick = x.src === 'kick' && !!x.uid && !me;
    $('#uSub').textContent = me ? 'זה אתה' : x.src !== 'kick' ? 'מ' + SRC[x.src] + '. באן וטיימאאוט אפשר לתת מכאן רק בקיק.' : n ? (n === 1 ? 'הודעה אחת בחלון' : num(n) + ' הודעות בחלון') : '';
    $('#uActs').hidden = !kick; $('#uReply').hidden = !(x.kind === 'chat' && x.src === 'kick' && x.d.mid); $('#uDel').hidden = $('#uReply').hidden; unsure();
  }
  function closeUser() { cur = null; $('#user').hidden = true; unsure(); }
  function unsure() { clearTimeout(sureT); var b = $('#uBan'); b.dataset.sure = ''; b.textContent = 'באן'; }
  $('#uX').addEventListener('click', closeUser);
  $$('[data-min]').forEach(function (b) { b.addEventListener('click', function () { var x = cur; if (!x) return; act({ op: 'ban', uid: x.uid, min: +b.dataset.min }, 'טיימאאוט ל-' + minutes(+b.dataset.min) + ': ' + x.name).then(function (j) { if (j) { gone(x.uid); closeUser(); } }); }); });
  $('#uBan').addEventListener('click', function () {
    var b = this, x = cur; if (!x) return;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'בטוח? עוד לחיצה'; sureT = setTimeout(unsure, 4000); return; }
    unsure(); act({ op: 'ban', uid: x.uid, forever: true }, 'באן: ' + x.name).then(function (j) { if (j) { gone(x.uid); closeUser(); } });
  });
  $('#uFree').addEventListener('click', function () { var x = cur; if (x) act({ op: 'unban', uid: x.uid, name: x.name }, 'החסימה בוטלה: ' + x.name).then(function (j) { if (j) closeUser(); }); });
  $('#uReply').addEventListener('click', function () { var x = cur; closeUser(); show('chat'); setReply(x); });
  $('#uDel').addEventListener('click', function () { var x = cur; if (x) act({ op: 'del', mid: x.d.mid, name: x.name, text: x.d.t.replace(EMOTE, '$2') }, 'ההודעה נמחקה').then(function (j) { if (j) { (rows.get(x.k) || []).forEach(function (n) { n.classList.add('is-gone'); }); closeUser(); } }); });
  function gone(uid) { $$('#chat .m[data-uid="' + uid + '"]').forEach(function (n) { n.classList.add('is-gone'); }); }

  /* ───── השידור: כותרת וקטגוריה ───── */
  var titleIn = $('#titleIn'), catIn = $('#catIn'), catT = 0, catQ = 0;
  $('#titleForm').addEventListener('submit', function (e) { e.preventDefault(); act({ op: 'set', title: titleIn.value }, 'הכותרת עודכנה בקיק').then(function (j) { if (j) { titleIn.blur(); info.title = titleIn.value.trim(); } }); });
  catIn.addEventListener('input', function () {
    clearTimeout(catT); var q = catIn.value.trim(), box = $('#cats'); if (q.length < 2) { box.textContent = ''; return; }
    catT = setTimeout(function () { var n = ++catQ; act({ op: 'cats', q: q }).then(function (j) {
      if (!j || n !== catQ) return; box.textContent = ''; if (!j.list.length) box.appendChild(el('p', 'muted small', 'לא נמצאה קטגוריה כזאת.'));
      j.list.forEach(function (c) { var b = el('button', 'cat'); b.type = 'button'; var u = c.pic && GMAuth.pic(c.pic); if (u) b.appendChild(pic(u, '')); b.appendChild(el('bdi', '', c.name)); b.addEventListener('click', function () { act({ op: 'set', cat: c.id, name: c.name }, 'הקטגוריה עכשיו: ' + c.name).then(function (k) { if (k) { catIn.value = ''; box.textContent = ''; info.cat = c; paintInfo(); } }); }); box.appendChild(b); });
    }); }, 350);
  });

  /* ───── מספרים ומצב ───── */
  var info = {}, can = {}, skew = 0;
  function dur(ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h + ':' + ('0' + m).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function clock() { $('#liveT').textContent = info.live ? (info.start ? dur(Date.now() + skew - info.start) : 'בלייב') : 'לא בלייב'; }
  function paintInfo() {
    document.body.classList.toggle('is-live', !!info.live); clock();
    $('#nView').textContent = info.live ? num(info.viewers) : '–'; $('#nSubs').textContent = info.subs == null ? '–' : num(info.subs);
    $('#catNow').textContent = (info.cat && info.cat.name) || 'אין'; if (document.activeElement !== titleIn && info.title) titleIn.value = info.title;
  }
  var YT = { nokey: ['לא מחובר', 'צריך מפתח חינמי של גוגל. נחבר את זה ביחד.'], off: ['כבוי', ''], wait: ['ממתין ללייב', 'כשתעלה לייב ביוטיוב, הצ\'אט יופיע כאן לבד תוך דקה בערך.'], live: ['מחובר', ''], quota: ['נגמרה המכסה להיום', 'גוגל נותנים מכסה חינמית ליום. היא מתאפסת בבוקר.'], key: ['המפתח לא עובד', ''], net: ['אין תשובה מיוטיוב', 'מנסים שוב לבד.'] };
  function pill(id, text, ok) { var p = $(id); p.textContent = text; p.className = 'tag ' + (ok === true ? 'is-ok' : ok === false ? 'is-no' : ''); }
  function paintLinks(j) {
    var all = can.chat && can.ban && can.del && can.edit, y = YT[j.yt.state === 'err' ? j.yt.err : j.yt.state] || YT.net;
    $('#ask').hidden = !!all; $('#askOk').hidden = !all; pill('#kickPill', all ? 'מחובר' : info.err === 'connect' ? 'לא מחובר' : 'חסרות הרשאות', !!all);
    pill('#ytPill', y[0], j.yt.state === 'live' ? true : j.yt.state === 'err' ? false : undefined); $('#ytNote').textContent = j.yt.state === 'live' ? j.yt.title : y[1];
    $('#ytForm').hidden = j.yt.state === 'nokey'; input.placeholder = can.chat ? 'כתיבה בצ\'אט' : 'מאשרים בהגדרות';
  }

  /* ───── לולאת הנתונים ───── */
  var timer = 0, busy = false, again = false, firstLoad = true, fails = 0;
  function soon() { again = true; if (!busy) { clearTimeout(timer); tick(); } }
  function tick() {
    if (busy) return; if (!GMAuth.session()) return gate('login'); busy = true; again = false;
    post('/staff/panel', { after: lastId }).then(function (j) {
      busy = false;
      if (!j || !j.ok) { if (j && j.error === 'owner-only') return gate('owner'); if (j && j.error === 'login') { GMAuth.me(true); return gate('login'); } return next(5000, true); }
      gate(''); fails = 0; $('#off').hidden = true; skew = j.now - Date.now(); info = j.info; can = j.can;
      j.items.forEach(function (x) { if (x.id > lastId) lastId = x.id; add(x, firstLoad); });
      if (firstLoad) { firstLoad = false; near = true; } empty(); stick();
      $('#nNow').textContent = info.live ? num(j.active) : '–'; $('#nAll').textContent = num(j.unique); paintInfo(); paintLinks(j);
      next(again ? 50 : document.hidden ? 5000 : 1000);
    }).catch(function () { busy = false; next(3000, true); });
  }
  function next(ms, bad) { if (bad && ++fails > 1) $('#off').hidden = false; clearTimeout(timer); timer = setTimeout(tick, ms); }
  function gate(g) { document.body.dataset.gate = g || 'ok'; $('#gLogin').hidden = g !== 'login'; $('#gOwner').hidden = g !== 'owner'; $('#app').hidden = !!g; if (g === 'login' && GMAuth.resultText()) { $('#gMsg').textContent = GMAuth.resultText(); $('#gMsg').hidden = false; } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) soon(); });
  setInterval(clock, 1000);

  /* ───── טיקטוק: תוכנת TikFinity על אותו מחשב (אין לטיקטוק דרך רשמית). ההודעות נשארות בחלון הזה ולא נשמרות בשרת ───── */
  var ws = null, wsT = 0, ttN = 0;
  function ttItem(ev, d) {
    var u = d.user && typeof d.user === 'object' ? d.user : d, img = u.profilePictureUrl || (u.profilePicture && (u.profilePicture.url || u.profilePicture.urls || [])[0]) || '';
    var x = { src: 'tiktok', at: Date.now(), k: 't:' + (d.msgId || (Date.now() + '-' + (++ttN))) + ':' + ev, uid: null, name: String(u.nickname || u.uniqueId || '').slice(0, 60), d: { p: img, b: d.isModerator ? [['moderator', 0]] : [] } };
    if (ev === 'chat') { x.kind = 'chat'; x.d.t = String(d.comment || '').slice(0, 2000); x.d.em = (Array.isArray(d.emotes) ? d.emotes : []).map(function (e) { return GMAuth.pic((e || {}).emoteImageUrl); }).filter(Boolean).slice(0, 12); return x.d.t || x.d.em.length ? x : null; }
    if (ev === 'gift') { if (+d.giftType === 1 && !d.repeatEnd) return null; x.kind = 'money'; x.d.gift = 1; x.d.sum = (+d.repeatCount > 1 ? d.repeatCount + '× ' : '') + String(d.giftName || '').slice(0, 60); return x; }
    if (ev === 'follow') { x.kind = 'follow'; return x; }
    if (ev === 'subscribe') { x.kind = 'sub'; x.d.m = 1; return x; }
    return null;
  }
  function tt() {
    clearTimeout(wsT); if (!set.tt) { if (ws) { ws.onclose = null; ws.close(); ws = null; } pill('#ttPill', 'כבוי'); return; }
    if (ws) return; pill('#ttPill', 'מחפש את TikFinity');
    try { ws = new WebSocket('ws://localhost:21213/'); } catch (e) { ws = null; wsT = setTimeout(tt, 10000); return; }
    ws.onopen = function () { pill('#ttPill', 'מחובר', true); };
    ws.onmessage = function (e) { var j; try { j = JSON.parse(e.data); } catch (x) { return; } if (!j || typeof j.event !== 'string' || !j.data || typeof j.data !== 'object') return; var x = ttItem(j.event, j.data); if (x) { add(x); empty(); stick(); } };
    ws.onclose = function () { ws = null; pill('#ttPill', 'TikFinity לא פתוח', false); wsT = setTimeout(tt, 10000); };
  }

  /* ───── הגדרות ───── */
  $('#sizeUp').addEventListener('click', function () { set.size = Math.min(30, set.size + 1); applySet(); stick(); });
  $('#sizeDown').addEventListener('click', function () { set.size = Math.max(12, set.size - 1); applySet(); stick(); });
  [['#setTime', 'time'], ['#setBots', 'bots'], ['#setCmds', 'cmds'], ['#setStrip', 'strip'], ['#setTt', 'tt']].forEach(function (x) { $(x[0]).addEventListener('change', function () { set[x[1]] = this.checked; applySet(); stick(); if (x[1] === 'tt') tt(); }); });
  $('#ytForm').addEventListener('submit', function (e) { e.preventDefault(); act({ op: 'yt', url: $('#ytUrl').value.trim() }, 'מחפש את הלייב ביוטיוב').then(function (j) { if (j) { $('#ytUrl').value = ''; soon(); } }); });
  $('#askBtn').addEventListener('click', function () { location.href = GMAuth.startUrl('store=1&full=1&'); });
  $$('[data-login]').forEach(function (b) { b.addEventListener('click', function () { GMAuth.login(); }); });
  $$('[data-logout]').forEach(function (b) { b.addEventListener('click', function () { GMAuth.logout().then(function () { location.reload(); }); }); });
  document.documentElement.classList.add('one-src'); applySet(); show('chat'); empty();
  if (GMAuth.store === 'ok') toast('ההרשאות אושרו'); else if (GMAuth.store === 'wrong') toast('זה לא החשבון של הערוץ. מתחברים עם GalGM.', true);
  GMAuth.me().then(function () { tick(); tt(); });
})();
