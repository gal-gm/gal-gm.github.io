/* ============================================================
   לוח השידור: שלושה חלונות ב-OBS מאותו דף.
     panel.html          הצ'אט של קיק, יוטיוב וטיקטוק, ובתוכו גם קניות מהחנות, מנויים ותרומות. למעלה המספרים.
     panel.html?v=feed   פעילות: עוקבים, מנויים, מתנות, Kicks וקניות, עם סינון. וגם שינוי הכותרת והקטגוריה.
     panel.html?v=logs   לוגים: כל מה שמודים עשו.
   כל חלון מבקש מהשרת רק את מה שהוא מראה. ההגדרות בגלגל השיניים של הצ'אט, ומשפיעות על כל החלונות.
   רק GalGM עצמו נכנס. קיק ויוטיוב מגיעים מהשרת (‎/songs/staff/panel‎), וטיקטוק מתוכנת TikFinity שרצה על אותו מחשב.
   כל טקסט מצופים נכנס לדף רק כ-textContent, אף פעם לא כ-HTML.
   ============================================================ */
(function () {
  'use strict';
  var ME = (document.currentScript || {}).src || '', API = GMAuth.base + '/songs', $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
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
  var BADGE = { broadcaster: 'השדר', moderator: 'מוד', vip: 'VIP', og: 'OG', founder: 'מהמנויים הראשונים', sub_gifter: 'נתן מנויים במתנה', member: 'חבר בערוץ', verified: 'מאומת', staff: 'צוות קיק', sidekick: 'Sidekick', bot: 'בוט' };
  var ART = { broadcaster: 'svg', moderator: 'svg', vip: 'svg', og: 'svg', founder: 'png', verified: 'svg', staff: 'svg', sidekick: 'svg', bot: 'svg' };                 // הבאדג'ים של קיק, כמו אצלם (img/badge)
  var SUB = [[24, 8], [18, 7], [12, 6], [9, 5], [6, 4], [3, 3], [2, 2], [0, 1]];                    // סמלי המנויים של הערוץ לפי חודשים
  var BOTS = ['botrix', 'kickbot', 'kicklet', 'streamelements', 'nightbot', 'fossabot', 'moobot', 'sery_bot', 'wizebot', 'botisimo'];

  /* ───── איזה חלון זה ─────
     קיק מחזיר מהכניסה לכתובת בלי הסוף שלה, לכן לפני הכניסה זוכרים באיזה חלון היינו (רק בחלון הזה) */
  function tabStore(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
  var VIEWS = ['chat', 'feed', 'logs'], view = (/[?&]v=(\w+)/.exec(location.search) || [])[1], back = tabStore('gmPanelBack');
  if (back) { tabStore('gmPanelBack', null); if (!view && VIEWS.indexOf(back) > 0) { view = back; try { history.replaceState(null, '', location.pathname + '?v=' + back); } catch (e) {} } }
  if (VIEWS.indexOf(view) < 0) view = 'chat';
  document.body.dataset.view = view; document.title = { chat: 'צ\'אט', feed: 'פעילות', logs: 'לוגים' }[view] + ' | GalGM';
  var KINDS = { chat: function (k) { return k !== 'log' && k !== 'follow'; }, feed: function (k) { return k !== 'chat' && k !== 'log' && k !== 'ban'; }, logs: function (k) { return k === 'log' || k === 'ban' || k === 'buy'; } }[view];

  /* ───── הגדרות תצוגה: משותפות לכל החלונות ───── */
  var set = { size: 17, fsize: 15, lsize: 14, time: true, bots: false, cmds: false, tt: false }, setRaw = '';
  function readSet() {
    var raw = store('gmPanel') || ''; if (raw === setRaw) return false; setRaw = raw;
    try { var saved = JSON.parse(raw || '{}'); Object.keys(set).forEach(function (k) { if (typeof saved[k] === typeof set[k]) set[k] = saved[k]; }); } catch (e) {}
    return true;
  }
  function applySet() {
    var r = document.documentElement; ['size', 'fsize', 'lsize'].forEach(function (k) { set[k] = Math.min(30, Math.max(11, Math.round(set[k]) || 15)); $('[data-size=' + k + '] output').textContent = set[k]; });
    r.style.setProperty('--fs', set[{ chat: 'size', feed: 'fsize', logs: 'lsize' }[view]] + 'px'); r.classList.toggle('no-time', !set.time); r.classList.toggle('no-bots', set.bots); r.classList.toggle('no-cmds', set.cmds);
    $('#setTime').checked = set.time; $('#setBots').checked = set.bots; $('#setCmds').checked = set.cmds; $('#setTt').checked = set.tt;
  }
  function saveSet() { applySet(); setRaw = JSON.stringify(set); store('gmPanel', setRaw); stick(); }

  /* ───── טקסט עם אמוג'ים ─────
     אימוטים של קיק מגיעים כ-[emote:מספר:שם], ודגלים ב-Windows מוצגים כאותיות, לכן מציירים את דגל ישראל בעצמנו */
  var EMOTE = /\[emote:(\d{1,12}):([^\]]{0,60})\]/g, FLAG = /([\u{1F1E6}-\u{1F1FF}]{2})/u;
  function emoteUrl(id) { return 'https://files.kick.com/emotes/' + id + '/fullsize'; }
  function pic(url, alt, cls) { var i = el('img', cls); i.alt = alt; i.title = alt; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; i.src = url; i.addEventListener('error', function () { if (i.parentNode) i.parentNode.replaceChild(document.createTextNode(alt), i); }); i.addEventListener('load', stick); return i; }
  function flagIL() { var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 22 16'); s.setAttribute('class', 'flag'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'דגל ישראל');
    [['rect', { width: 22, height: 16, rx: 1.5, fill: '#fff' }], ['rect', { y: 1.8, width: 22, height: 2.3, fill: '#0038b8' }], ['rect', { y: 11.9, width: 22, height: 2.3, fill: '#0038b8' }], ['path', { d: 'M11 5 13.600 9.500H8.400zM11 11 8.400 6.500h5.200z', fill: 'none', stroke: '#0038b8', 'stroke-width': 0.75 }]].forEach(function (x) { var n = document.createElementNS(SVGNS, x[0]); Object.keys(x[1]).forEach(function (k) { n.setAttribute(k, x[1][k]); }); s.appendChild(n); }); return s; }
  /* כיוון הטקסט: אם יש בו עברית הוא מימין לשמאל, גם כשהוא מתחיל באנגלית או במספר ("1v1 נגד GalGM") */
  function way(n, t) { n.dir = /[\u0590-\u05ff]/.test(String(t || '').replace(EMOTE, '')) ? 'rtl' : 'auto'; return n; }
  function plain(box, t) { t.split(FLAG).forEach(function (p) { if (!p) return; if (p === '\u{1F1EE}\u{1F1F1}') box.appendChild(flagIL()); else box.appendChild(document.createTextNode(p)); }); }
  function rich(box, t) {
    t = String(t || ''); var at = 0, m, words = false; EMOTE.lastIndex = 0;
    while ((m = EMOTE.exec(t))) { var b = t.slice(at, m.index); if (b.trim()) words = true; plain(box, b); box.appendChild(pic(emoteUrl(m[1]), m[2] || 'emote', 'emote')); seen(m[1], m[2]); at = m.index + m[0].length; }
    var rest = t.slice(at); if (rest.trim()) words = true; plain(box, rest);
    if (!words || (/\p{Extended_Pictographic}/u.test(t) && !/[\p{L}\p{N}]/u.test(t.replace(EMOTE, '')))) box.classList.add('is-big');          // רק אמוג'ים: גדול יותר
  }

  /* צבע השם מקיק, בהיר מספיק לרקע כהה */
  function nameColor(c) { var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || ''); if (!m) return ''; var r = [1, 2, 3].map(function (i) { return parseInt(m[i], 16); }), y = 0.299 * r[0] + 0.587 * r[1] + 0.114 * r[2], f = y < 120 ? (120 - y) / (255 - y) : 0; return 'rgb(' + r.map(function (v) { return Math.round(v + (255 - v) * f); }).join(',') + ')'; }
  function giftArt(n) { return 'gift' + (n >= 1000 ? Math.min(5, Math.floor(n / 1000)) * 1000 : n >= 50 ? Math.floor(n / 50) * 50 : n >= 25 ? 25 : n >= 10 ? 10 : n >= 5 ? 5 : 1) + '.svg'; }      // אצל קיק המתנה מחליפה צבע לפי כמה מנויים נתנו
  function badge(type, count, src) {
    if (type === 'subscriber') { var n = SUB.filter(function (s) { return count >= s[0]; })[0][1], i = el('img', 'bdg'); i.src = 'Subscriber%20badges/M' + n + '.png?v=2'; i.alt = 'מנוי'; i.title = count > 1 ? 'מנוי, ' + count + ' חודשים' : 'מנוי'; return i; }
    if (!BADGE[type]) return null;
    if (src === 'kick' && (ART[type] || type === 'sub_gifter')) { var r = el('img', 'bdg is-real'); r.src = 'img/badge/' + (type === 'sub_gifter' ? giftArt(count) : type + '.' + ART[type]); r.alt = r.title = type === 'sub_gifter' && count > 1 ? 'נתן ' + num(count) + ' מנויים במתנה' : BADGE[type]; return r; }
    if (!ICON[type]) return null;
    var b = el('span', 'bdg is-' + type); b.title = BADGE[type]; b.setAttribute('role', 'img'); b.setAttribute('aria-label', BADGE[type]); b.appendChild(svg(ICON[type])); return b;
  }
  var people = {};                                                                                 // צבע וסמלים של מי שכתב בצ'אט, כדי שגם הקנייה שלו תיראה כמוהו
  function know(x) { if (!x.uid) return; var p = people[x.uid] || (people[x.uid] = {}); if (x.d.c || !p.b) { p.c = x.d.c; p.b = x.d.b; } }
  function who(x) {
    var b = el('button', 'nm'), n = el('bdi', '', x.name || 'אנונימי'), c = x.d.c || (x.uid && people[x.uid] ? people[x.uid].c : ''); b.type = 'button'; b.appendChild(n); if (c) b.style.color = nameColor(c);
    b.addEventListener('click', function () { openUser(x); }); return b;
  }
  function srcIcon(src) { var s = el('span', 'src is-' + src); s.title = SRC[src] || ''; s.appendChild(svg(ICON[src])); return s; }

  /* ───── שורות ───── */
  var chat = $('#chat'), feed = $('#feed'), logs = $('#logs'), backs = {}, rows = new Map(), lastId = 0, MAXROWS = 400;
  function chatRow(x) {
    var li = el('li', 'm'), t = el('span', 'txt'); li.dataset.uid = x.uid || ''; li.dataset.src = x.src;
    if (BOTS.indexOf(String(x.name).toLowerCase()) >= 0) li.classList.add('is-bot');
    if (/^\s*!/.test(x.d.t || '')) li.classList.add('is-cmd');
    if (x.d.re) { var re = el('div', 're'); re.appendChild(el('bdi', '', '@' + x.d.re[0])); re.appendChild(document.createTextNode(' ')); var q = way(el('span'), x.d.re[1]); rich(q, x.d.re[1]); q.classList.remove('is-big'); re.appendChild(q); li.appendChild(re); }
    li.appendChild(el('time', '', hour(x.at))); li.appendChild(srcIcon(x.src));
    var has = {}; (x.d.b || []).concat(x.d.v ? [['verified', 0]] : []).forEach(function (b) { var n = !has[b[0]] && badge(b[0], b[1], x.src); has[b[0]] = 1; if (n) li.appendChild(n); });
    li.appendChild(who(x)); way(t, x.d.t); rich(t, x.d.t);
    (x.d.em || []).forEach(function (u) { t.appendChild(pic(u, 'emote', 'emote')); });
    li.appendChild(t); return li;
  }
  function brief(n) { n = Math.floor(+n || 0); return n < 10000 ? num(n) : n < 1e6 ? (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '') + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; }
  function minutes(m) { return m % 1440 === 0 ? (m === 1440 ? 'יום' : m / 1440 + ' ימים') : m % 60 === 0 ? (m === 60 ? 'שעה' : m / 60 + ' שעות') : m === 1 ? 'דקה' : m + ' דקות'; }
  /* מה קרה: [העיקר (בולט, בצבע של הסוג), פרט קטן] */
  function eventText(x) {
    var d = x.d, L = d.to || [];
    if (x.kind === 'buy') return [d.title || 'קנייה', ''];
    if (x.kind === 'follow') return ['מעקב חדש', ''];
    if (x.kind === 'sub') return [d.again ? 'חידוש מנוי' : 'מנוי חדש', d.m > 1 ? d.m + ' חודשים' : ''];
    if (x.kind === 'gift') return [+d.n === 1 ? 'מנוי במתנה' : num(d.n) + ' מנויים במתנה', L.length ? 'ל-' + L.slice(0, 5).join(', ') + (d.n > 5 ? ' ועוד ' + (d.n - 5) : '') : ''];
    if (x.kind === 'kicks') return [num(d.n) + ' Kicks', d.title || ''];
    if (x.kind === 'money') return [d.sum || '', d.gift ? 'מתנה' : 'סופר צ\'אט'];
    return ['', ''];
  }
  function state(x) { var st = x.kind === 'buy' && { pending: ['ממתין', 'is-wait'], rejected: ['הוחזר', 'is-no'] }[x.d.st]; return st ? el('span', 'tag ' + st[1], st[0]) : null; }
  function price(d) { return d.cost ? num(d.cost) + '\u00a0נק׳' : ''; }
  function tile(x) { var i = el('span', 'ev-i'); i.appendChild(svg(ICON[x.kind] || ICON.sub)); if (x.kind === 'buy') i.title = 'קנייה בחנות של קיק, ' + price(x.d); return i; }
  /* בתוך הצ'אט: שורה אחת צבועה, עם הצבע והסמלים של מי שקנה או תרם, כמו הודעה רגילה */
  function noteRow(x) {
    var li = el('li', 'nt is-' + x.kind), w = eventText(x), tag = state(x), p = x.uid && people[x.uid];
    li.appendChild(el('time', '', hour(x.at))); li.appendChild(tile(x)); if (x.src !== 'kick') li.appendChild(srcIcon(x.src));
    ((p && p.b) || x.d.b || []).forEach(function (b) { var n = badge(b[0], b[1], x.src); if (n) li.appendChild(n); }); li.appendChild(who(x));
    if (x.kind === 'buy') li.appendChild(el('span', 'nt-k', 'קנייה: ')); way(li.appendChild(el('b', 'ev-w', w[0])), w[0]); if (w[1]) { li.appendChild(document.createTextNode(' ')); way(li.appendChild(el('span', 'ev-s', w[1])), w[1]); }
    if (tag) li.appendChild(tag);
    if (x.d.t) { var t = way(el('div', 'nt-t'), x.d.t); rich(t, x.d.t); t.classList.remove('is-big'); li.appendChild(t); }
    return li;
  }

  /* ───── הפעילות: רשימה אחת, החדש למעלה ─────
     acts = כל האירועים שנטענו. המספרים למעלה סופרים רק את הלייב הזה (או את האחרון, כשאין לייב), ולחיצה עליהם מסננת */
  var acts = [], pick = '', since = 0, FILTER = { follow: ['follow'], sub: ['sub'], gift: ['gift'], kicks: ['kicks', 'money'], buy: ['buy'] };
  function ago(at) { var m = Math.floor((Date.now() + skew - at) / 60000), d = new Date(at); return m < 1 ? 'עכשיו' : m < 60 ? m + ' דק׳' : new Date(Date.now() + skew).toDateString() === d.toDateString() ? hour(at) : d.getDate() + '.' + (d.getMonth() + 1) + ' ' + hour(at); }
  function eventRow(x) {
    var li = el('li', 'ev is-' + x.kind), w = eventText(x), tag = state(x), box = el('div', 'ev-b'), end = el('div', 'ev-e'), t = el('time', '', ago(x.at)); li.appendChild(tile(x));
    box.appendChild(who(x)); if (x.src !== 'kick') box.appendChild(srcIcon(x.src)); way(box.appendChild(el('b', 'ev-w', w[0])), w[0]); if (w[1]) way(box.appendChild(el('span', 'ev-s', w[1])), w[1]);
    if (x.d.t) { var q = way(el('div', 'ev-m'), x.d.t); rich(q, x.d.t); q.classList.remove('is-big'); box.appendChild(q); }
    t.dataset.at = x.at; t.title = hour(x.at); if (tag) end.appendChild(tag); end.appendChild(t); li.appendChild(box); li.appendChild(end); return li;
  }
  function shown(x) { return !pick || FILTER[pick].indexOf(x.kind) >= 0; }
  function counts() {
    var n = { follow: 0, sub: 0, gift: 0, kicks: 0, buy: 0 };
    acts.forEach(function (x) { if (x.at < since) return; if (x.kind === 'gift') n.gift += +x.d.n || 0; else if (x.kind === 'kicks') n.kicks += +x.d.n || 0; else if (x.kind === 'buy') n.buy += x.d.st === 'rejected' ? 0 : 1; else if (x.kind in n) n[x.kind]++; });
    $$('#fl button').forEach(function (b) { var v = n[b.dataset.f]; b.firstElementChild.textContent = brief(v); b.classList.toggle('is-zero', !v); });
  }
  function paintFeed() {                                                                           // מציירים מחדש רק בטעינה, בסינון ובתחילת לייב
    feed.textContent = ''; var L = acts.filter(shown), old = false;
    L.forEach(function (x) { if (!old && since && x.at < since) { old = true; feed.appendChild(el('li', 'sep', info.live ? 'לפני הלייב הזה' : 'לפני הלייב האחרון')); } var e = eventRow(x); feed.appendChild(e); rows.set(x.k, [e]); });
    counts(); var e = $('#feedEmpty'); e.hidden = !!L.length; e.textContent = pick && acts.length ? 'עוד אין כאן כלום.' : 'כאן יופיעו עוקבים, מנויים, מתנות, Kicks וקניות מהחנות.';
  }
  function addAct(x, first) {
    var i = acts.findIndex(function (y) { return y.k === x.k; });
    if (i >= 0) { acts[i] = x; if (first) return; (rows.get(x.k) || []).forEach(function (n) { if (n.parentNode) { var y = eventRow(x); n.parentNode.replaceChild(y, n); rows.set(x.k, [y]); } }); return counts(); }
    acts.unshift(x); if (acts.length > MAXROWS) acts.pop(); if (first) return;
    if (shown(x)) { var e = eventRow(x); e.classList.add('is-new'); feed.insertBefore(e, feed.firstChild); rows.set(x.k, [e]); $('#feedEmpty').hidden = true; while (feed.children.length > MAXROWS) feed.removeChild(feed.lastChild); }
    counts();
  }
  $$('#fl button').forEach(function (b) { b.addEventListener('click', function () { pick = pick === b.dataset.f ? '' : b.dataset.f; $$('#fl button').forEach(function (y) { y.setAttribute('aria-pressed', y.dataset.f === pick ? 'true' : 'false'); }); $('#fl').classList.toggle('is-on', !!pick); paintFeed(); $('#feedWrap').scrollTop = 0; }); });
  setInterval(function () { $$('#feed time').forEach(function (t) { var s = ago(+t.dataset.at); if (t.textContent !== s) t.textContent = s; }); }, 15000);

  /* ───── לוגים: מי עשה, מה, ועל מי ─────
     קנייה שחזרה בלי שורה מהאתר = הנקודות הוחזרו במסך של קיק עצמו, וקיק לא אומרים מי לחץ */
  var OUT = { duel: 'ה-1v1 בוטל', song: 'השיר בוטל' };
  function logRow(x) {
    var li = el('li', 'lg is-' + x.kind), d = x.d, buy = x.kind === 'buy', line = el('span', 'lg-l'), by = x.kind === 'ban' ? d.by || 'מוד' : buy ? (d.out ? 'מישהו בקיק' : 'בקיק או אוטומטית') : x.name || 'מוד';
    var what = x.kind === 'ban' ? (d.min ? 'טיימאאוט ל-' + minutes(d.min) : 'באן') : buy ? 'החזרת נקודות' : d.a, on = x.kind === 'log' ? d.on : x.name, t = buy ? [d.title, price(d), OUT[d.out]].filter(Boolean).join(' · ') : d.t;
    var ic = el('span', 'lg-i'); ic.appendChild(svg(ICON[x.kind === 'ban' ? 'ban' : buy || d.rid ? 'back' : 'log'])); li.appendChild(ic); if (d.rid) li.classList.add('is-back'); if (x.kind === 'log' && String(x.name).toLowerCase() === 'galgm') li.classList.add('is-me');
    way(line.appendChild(el('b', 'lg-by', by)), by); line.appendChild(el('span', 'lg-a', what)); if (on) way(line.appendChild(el('b', 'lg-on', on)), on); if (d.rid) line.appendChild(el('span', 'lg-r', 'הנקודות הוחזרו')); if (t) way(line.appendChild(el('span', 'lg-t', t)), t);
    li.appendChild(line); li.appendChild(el('time', '', hour(x.at))); return li;
  }
  function addLog(x, first) {
    var old = rows.get(x.k); if (old) { old.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); rows.delete(x.k); }
    if (x.kind === 'buy' && (x.d.st !== 'rejected' || backs[x.k])) return;
    if (x.d.rid) { backs['r:' + x.d.rid] = 1; (rows.get('r:' + x.d.rid) || []).forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); }
    var n = logRow(x); if (!first) n.classList.add('is-new'); logs.insertBefore(n, logs.firstChild); rows.set(x.k, [n]); while (logs.children.length > MAXROWS) logs.removeChild(logs.lastChild);
  }

  function addChat(x, first) {
    if (x.src !== 'kick') document.documentElement.classList.remove('one-src');                      // סמל הפלטפורמה מופיע רק כשיש יותר מאחת
    if (x.kind === 'ban') { if (x.uid) gone(x.uid); return; }
    var old = rows.get(x.k), n = x.kind === 'chat' ? chatRow(x) : noteRow(x);
    if (old) { old.forEach(function (o) { if (o.classList.contains('is-gone')) n.classList.add('is-gone'); if (o.parentNode) o.parentNode.replaceChild(n, o); }); rows.set(x.k, [n]); return; }
    chat.appendChild(n); rows.set(x.k, [n]); if (!first && !near) more(1);
    while (chat.children.length > MAXROWS) chat.removeChild(chat.firstChild);
  }
  function add(x, first) {
    if (!KINDS(x.kind)) return;
    if (x.kind === 'chat') know(x);
    (view === 'chat' ? addChat : view === 'feed' ? addAct : addLog)(x, first);
    if (rows.size > 1500) rows.forEach(function (v, k) { if (!v.some(function (n) { return n.parentNode; })) rows.delete(k); });
  }
  function empty() { $('#logsEmpty').hidden = !!logs.children.length; $('#chatEmpty').hidden = !!chat.children.length; }

  /* ───── גלילה: נשארים למטה, אלא אם גללו למעלה לקרוא ───── */
  var wrap = $('#chatWrap'), near = true, unread = 0;
  function stick() { if (near) wrap.scrollTop = wrap.scrollHeight; }
  function more(n) { unread = n ? unread + n : 0; var b = $('#toEnd'); b.hidden = near; b.textContent = unread ? (unread === 1 ? 'הודעה חדשה' : num(unread) + ' הודעות חדשות') : 'לסוף הצ\'אט'; }
  wrap.addEventListener('scroll', function () { near = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight < 60; more(0); }, { passive: true });
  $('#toEnd').addEventListener('click', function () { near = true; stick(); more(0); });
  if (window.ResizeObserver) new ResizeObserver(stick).observe(wrap);

  /* ───── מסך שנפתח מעל החלון: הגדרות (בצ'אט) והשידור (בפעילות) ───── */
  var sheet = null;
  function openSheet(id) { sheet = id; ['#p-set', '#p-stream'].forEach(function (s) { $(s).hidden = s !== id; }); $('#stmBtn').setAttribute('aria-expanded', id === '#p-stream' ? 'true' : 'false'); closeUser(); if (id) $(id).scrollTop = 0; }
  $('#setBtn').addEventListener('click', function () { openSheet('#p-set'); });
  $('#stmBtn').addEventListener('click', function () { openSheet('#p-stream'); });
  $$('[data-shut]').forEach(function (b) { b.addEventListener('click', function () { openSheet(null); stick(); }); });

  /* ───── הודעה קצרה ───── */
  var toastT = 0, ERR = { scope: view === 'chat' ? 'קיק עוד לא נתנו ללוח הרשאה לזה. מאשרים בגלגל השיניים למעלה.' : 'קיק עוד לא נתנו ללוח הרשאה לזה. מאשרים בחלון הצ\'אט, בגלגל השיניים.', busy: 'קיק עמוסים. נסה שוב עוד רגע.', long: 'ארוך מדי.', empty: 'אין מה לשלוח.', 'slow-down': 'יותר מדי פעולות. חכה רגע.', kick: 'קיק לא קיבלו את זה.', invalid: 'משהו לא תקין.', login: 'צריך להתחבר שוב.' };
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
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (!$('#pick').hidden) pickOpen(false); else if (cur) closeUser(); else if (sheet) openSheet(null); else if (reply) setReply(null); });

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
  $('#uReply').addEventListener('click', function () { var x = cur; closeUser(); setReply(x); });
  $('#uDel').addEventListener('click', function () { var x = cur; if (x) act({ op: 'del', mid: x.d.mid, name: x.name, text: x.d.t.replace(EMOTE, '$2') }, 'ההודעה נמחקה').then(function (j) { if (j) { (rows.get(x.k) || []).forEach(function (n) { n.classList.add('is-gone'); }); closeUser(); } }); });
  function gone(uid) { $$('#chat .m[data-uid="' + uid + '"]').forEach(function (n) { n.classList.add('is-gone'); }); }

  /* ───── השידור: כותרת וקטגוריה ───── */
  var titleIn = $('#titleIn'), catIn = $('#catIn'), catT = 0, catQ = 0;
  $('#titleForm').addEventListener('submit', function (e) { e.preventDefault(); act({ op: 'set', title: titleIn.value }, 'הכותרת עודכנה בקיק').then(function (j) { if (j) { titleIn.blur(); info.title = titleIn.value.trim(); paintInfo(); } }); });
  catIn.addEventListener('input', function () {
    clearTimeout(catT); var q = catIn.value.trim(), box = $('#cats'); if (q.length < 2) { box.textContent = ''; return; }
    catT = setTimeout(function () { var n = ++catQ; act({ op: 'cats', q: q }).then(function (j) {
      if (!j || n !== catQ) return; box.textContent = ''; if (!j.list.length) box.appendChild(el('p', 'muted small', 'לא נמצאה קטגוריה כזאת.'));
      j.list.forEach(function (c) { var b = el('button', 'cat'); b.type = 'button'; var u = c.pic && GMAuth.pic(c.pic); if (u) b.appendChild(pic(u, '')); b.appendChild(el('bdi', '', c.name)); b.addEventListener('click', function () { act({ op: 'set', cat: c.id, name: c.name }, 'הקטגוריה עכשיו: ' + c.name).then(function (k) { if (k) { catIn.value = ''; box.textContent = ''; info.cat = c; paintInfo(); } }); }); box.appendChild(b); });
    }); }, 350);
  });

  /* ───── מספרים ומצב ───── */
  var info = {}, can = {}, skew = 0, liveWas = false;
  function dur(ms) { var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h + ':' + ('0' + m).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  function clock() { $('#liveT').textContent = info.live ? (info.start ? dur(Date.now() + skew - info.start) : 'בלייב') : 'לא בלייב'; }
  function paintInfo() {
    document.body.classList.toggle('is-live', !!info.live); clock();
    $('#nView').textContent = info.live && info.viewers != null ? num(info.viewers) : '–'; $('#nSubs').textContent = info.subs == null ? '' : num(info.subs); $('#nSubs').parentNode.hidden = info.subs == null;
    var c = (info.cat && info.cat.name) || ''; $('#catNow').textContent = c || 'השידור'; $('#catIs').textContent = c || 'אין'; $('#titleNow').textContent = info.title || (can.read ? '' : 'כותרת וקטגוריה'); if (document.activeElement !== titleIn && info.title) titleIn.value = info.title;
    var s = info.start || info.was || 0; if (view === 'feed' && (s !== since || !!info.live !== liveWas)) { since = s; liveWas = !!info.live; paintFeed(); }      // לייב חדש: סופרים מחדש
  }
  var YT = { nokey: ['לא מחובר', 'צריך מפתח חינמי של גוגל. נחבר את זה ביחד.'], off: ['כבוי', ''], wait: ['ממתין ללייב', 'כשתעלה לייב ביוטיוב, הצ\'אט יופיע כאן לבד תוך דקה בערך.'], live: ['מחובר', ''], quota: ['נגמרה המכסה להיום', 'גוגל נותנים מכסה חינמית ליום. היא מתאפסת בבוקר.'], key: ['המפתח לא עובד', ''], net: ['אין תשובה מיוטיוב', 'מנסים שוב לבד.'] };
  function pill(id, text, ok) { var p = $(id); p.textContent = text; p.className = 'tag ' + (ok === true ? 'is-ok' : ok === false ? 'is-no' : ''); }
  function paintLinks(j) {
    var miss = [[can.chat, 'לכתוב בצ\'אט'], [can.ban, 'לתת באן וטיימאאוט'], [can.del, 'למחוק הודעות'], [can.edit, 'להחליף כותרת וקטגוריה']].filter(function (m) { return !m[0]; }).map(function (m) { return m[1]; }), all = !miss.length, y = YT[j.yt.state === 'err' ? j.yt.err : j.yt.state] || YT.net;
    $('#ask').hidden = all; $('#askOk').hidden = !all; $('#needDot').hidden = all; $('#stmNo').hidden = !!can.edit; $('#askWhy').textContent = 'חסר אישור: ' + miss.join(', ') + '.'; pill('#kickPill', all ? 'מחובר' : info.err === 'connect' ? 'לא מחובר' : 'חסרות הרשאות', !!all);
    pill('#ytPill', y[0], j.yt.state === 'live' ? true : j.yt.state === 'err' ? false : undefined); $('#ytNote').textContent = j.yt.state === 'live' ? j.yt.title : y[1];
    $('#ytForm').hidden = j.yt.state === 'nokey'; input.placeholder = can.chat ? 'כתיבה בצ\'אט' : 'צריך אישור בהגדרות';
  }

  /* ───── לולאת הנתונים ───── */
  var timer = 0, busy = false, again = false, firstLoad = true, fails = 0;
  function soon() { again = true; if (!busy) { clearTimeout(timer); tick(); } }
  /* ───── הכפתור "1v1" ב-Stream Deck ─────
     התוסף שלו מאזין רק במחשב הזה. חלון הצ'אט ב-OBS אומר לו אם 1v1 נמכר עכשיו, ובלחיצה סוגר או פותח אותו, בדיוק כמו "לכבות" בדף ה-1v1 */
  var deckWs = null, deckWait = 3000, deckLast = '', duel = null, duelN = 0, duelGo = false;
  function deckUp() { return !!deckWs && deckWs.readyState === 1; }
  function deckStart() {                                                                            // נקרא בכל בדיקה: מתחבר, וגם חוזר אחרי שהתוסף נסגר
    if (deckWs || view !== 'chat' || !/\bOBS\//.test(navigator.userAgent) || !window.WebSocket) return;
    try { deckWs = new WebSocket('ws://127.0.0.1:47833'); } catch (e) { return; }
    deckWs.onopen = function () { deckWait = 3000; deckLast = ''; soon(); };
    deckWs.onmessage = function (e) { var m = null; try { m = JSON.parse(e.data); } catch (x) {} if (m && m.c === 'duel' && typeof m.on === 'boolean' && !duelGo) duelSet(m.on, +m.n || 0); };
    deckWs.onclose = function () { setTimeout(function () { deckWs = null; }, deckWait); deckWait = Math.min(30000, deckWait * 1.6); };
  }
  function deckTell(n, err) { if (!deckUp()) return; var s = JSON.stringify({ t: 'duel', on: duel }); if (!n && s === deckLast) return; deckLast = s; deckWs.send(n ? JSON.stringify({ t: 'duel', on: duel, n: n, err: err ? 1 : 0 }) : s); }
  function duelSet(on, n) {
    duelGo = true; duelN++;
    Promise.race([post('/owner/duel/update', on ? { enabled: true, paused: false } : { enabled: false }).then(function (j) { return !!(j && j.ok); }, function () { return false; }), new Promise(function (r) { setTimeout(function () { r(false); }, 10000); })])
      .then(function (ok) { duelGo = false; duelN++; if (ok) duel = on; deckTell(n, !ok); });
  }

  function tick() {
    if (busy) return; if (readSet()) { applySet(); tt(); } if (!GMAuth.session()) { if (deckUp()) deckWs.close(); gate('login'); return next(3000); } busy = true; again = false;      // אחרי כניסה בחלון אחד, גם האחרים נכנסים לבד
    var dn = duelN; post('/staff/panel', { after: lastId, view: view, deck: deckUp() ? 1 : undefined }).then(function (j) {
      busy = false;
      if (!j || !j.ok) { if (deckUp() && j && /^(owner-only|login)$/.test(j.error)) deckWs.close(); if (j && j.error === 'owner-only') { gate('owner'); return next(15000); } if (j && j.error === 'login') { GMAuth.me(true); gate('login'); return next(5000); } return next(5000, true); }
      gate(''); fails = 0; $('#off').hidden = true; skew = j.now - Date.now(); info = j.info; can = j.can; deckStart(); if (j.duel !== undefined && dn === duelN && !duelGo) { duel = j.duel; deckTell(0); }      // לחיצה באמצע הבדיקה: מה שנלחץ קובע
      if (firstLoad) { if (view === 'feed') j.items.sort(function (a, b) { return a.at - b.at; }); j.items.forEach(function (x) { if (x.kind === 'chat') know(x); }); }      // קנייה שהתעדכנה מקבלת שורה חדשה בשרת, ובפעילות היא נשארת בזמן שבו קנו
      lastId = Math.max(lastId, j.last || 0); j.items.forEach(function (x) { add(x, firstLoad); });
      if (firstLoad) { firstLoad = false; near = true; if (view === 'feed') { since = info.start || info.was || 0; liveWas = !!info.live; paintFeed(); } } empty(); stick();
      $('#nNow').textContent = info.live ? num(j.active) : '–'; $('#nAll').textContent = num(j.unique); paintInfo(); paintLinks(j);
      next(again ? 50 : document.hidden ? 5000 : view === 'chat' ? 1000 : 2000);
    }).catch(function () { busy = false; next(3000, true); });
  }
  function next(ms, bad) { if (bad && ++fails > 1) $('#off').hidden = false; clearTimeout(timer); timer = setTimeout(tick, ms); }
  function gate(g) { document.body.dataset.gate = g || 'ok'; $('#gLogin').hidden = g !== 'login'; $('#gOwner').hidden = g !== 'owner'; $('#app').hidden = !!g; if (g === 'login' && GMAuth.resultText()) { $('#gMsg').textContent = GMAuth.resultText(); $('#gMsg').hidden = false; } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) soon(); });
  setInterval(clock, 1000);
  /* החלונות ב-OBS פתוחים ימים: כשעולה גרסה חדשה הם נטענים מחדש לבד, אבל לא באמצע כתיבה או כשמשהו פתוח */
  setInterval(function () {
    if (input.value || sheet || cur) return;
    fetch(location.pathname, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { var a = /panel\.js\?v=(\d+)/.exec(t), b = /\?v=(\d+)/.exec(ME); if (a && b && +a[1] > +b[1] && !input.value && !sheet && !cur) location.reload(); }).catch(function () {});
  }, 600000);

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
    clearTimeout(wsT); if (view === 'logs') return; if (!set.tt) { if (ws) { ws.onclose = null; ws.close(); ws = null; } pill('#ttPill', 'כבוי'); return; }
    if (ws) return; pill('#ttPill', 'מחפש את TikFinity');
    try { ws = new WebSocket('ws://localhost:21213/'); } catch (e) { ws = null; wsT = setTimeout(tt, 10000); return; }
    ws.onopen = function () { pill('#ttPill', 'מחובר', true); };
    ws.onmessage = function (e) { var j; try { j = JSON.parse(e.data); } catch (x) { return; } if (!j || typeof j.event !== 'string' || !j.data || typeof j.data !== 'object') return; var x = ttItem(j.event, j.data); if (x) { add(x); empty(); stick(); } };
    ws.onclose = function () { ws = null; pill('#ttPill', 'TikFinity לא פתוח', false); wsT = setTimeout(tt, 10000); };
  }

  /* ───── חלון "מולטי סטרים" באותו OBS ─────
     הוא קובץ במחשב ולא מחובר לקיק. כשמחליפים בו כותרת או קטגוריה, הוא משאיר בקשה אצל התוסף שלו (gm-multi.lua, רק במחשב הזה), והחלון הזה לוקח אותה, עושה ומחזיר תשובה.
     מותר לבקש רק את שתי הפעולות שכאן. התוסף מחכה עם התשובה כמה שניות, ולכן אין שאלות סתם */
  function bridge() {
    if (view !== 'chat' || !/\bOBS\//.test(navigator.userAgent) || !window.AbortSignal || !AbortSignal.timeout) return;
    var FROM = 47810, TO = 47813, port = FROM, miss = 0, done = null;
    function mine() { return JSON.stringify({ g: document.body.dataset.gate || '', ok: !!can.edit, live: !!info.live, t: String(info.title || '').slice(0, 200), c: info.cat && info.cat.id ? { id: info.cat.id, name: String(info.cat.name || '').slice(0, 80), pic: String(info.cat.pic || '').slice(0, 300) } : null }); }
    function send(b) { return post('/staff/panel/do', b).catch(function () { return { ok: false, error: 'busy' }; }); }
    function run(q) {
      if (q.op === 'cats' && typeof q.q === 'string') return send({ op: 'cats', q: q.q }).then(function (j) { return j && j.ok ? { ok: true, list: (j.list || []).slice(0, 8) } : j; });
      if (q.op !== 'set') return Promise.resolve({ ok: false, error: 'invalid' });
      var cat = Number.isSafeInteger(q.cat) && q.cat > 0 ? { id: q.cat, name: String(q.name || '').slice(0, 80), pic: String(q.pic || '') } : null, title = typeof q.title === 'string' ? q.title.trim() : '';
      return (cat ? send({ op: 'set', cat: cat.id, name: cat.name }) : Promise.resolve({ ok: true })).then(function (j) { if (!j || !j.ok) return j; if (cat) info.cat = cat; return title ? send({ op: 'set', title: title }) : j; }).then(function (j) { if (j && j.ok && title) info.title = title; paintInfo(); return j && j.ok ? { ok: true } : j; });
    }
    function ask() {
      var b = { i: mine() }; if (done) { b.id = done.id; b.r = done.r; }
      fetch('http://127.0.0.1:' + port + '/site', { method: 'POST', body: JSON.stringify(b), signal: AbortSignal.timeout(9000) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
        miss = 0; done = null; var q = null; try { q = j.job ? JSON.parse(j.job) : null; } catch (e) {}
        if (!q || typeof q !== 'object') { setTimeout(ask, 60); return; }
        run(q).then(function (x) { done = { id: j.id, r: JSON.stringify(x && typeof x === 'object' ? x : { ok: false, error: 'kick' }) }; ask(); });
      }).catch(function () { miss++; port = port < TO ? port + 1 : FROM; setTimeout(ask, port !== FROM ? 200 : miss < 9 ? 4000 : 20000); });      // התוסף לא פתוח: מחפשים שוב מדי פעם
    }
    ask();
  }

  /* ───── הגדרות ───── */
  $$('[data-size]').forEach(function (r) { var k = r.dataset.size; [].forEach.call(r.querySelectorAll('[data-by]'), function (b) { b.addEventListener('click', function () { set[k] += +b.dataset.by; saveSet(); }); }); });
  [['#setTime', 'time'], ['#setBots', 'bots'], ['#setCmds', 'cmds'], ['#setTt', 'tt']].forEach(function (x) { $(x[0]).addEventListener('change', function () { set[x[1]] = this.checked; saveSet(); if (x[1] === 'tt') tt(); }); });
  $('#ytForm').addEventListener('submit', function (e) { e.preventDefault(); act({ op: 'yt', url: $('#ytUrl').value.trim() }, 'מחפש את הלייב ביוטיוב').then(function (j) { if (j) { $('#ytUrl').value = ''; soon(); } }); });
  function leave() { if (view !== 'chat') tabStore('gmPanelBack', view); }
  $('#askBtn').addEventListener('click', function () { leave(); location.href = GMAuth.startUrl('store=1&full=1&'); });
  $$('[data-login]').forEach(function (b) { b.addEventListener('click', function () { leave(); GMAuth.login(); }); });
  $$('[data-logout]').forEach(function (b) { b.addEventListener('click', function () { GMAuth.logout().then(function () { location.reload(); }); }); });
  document.documentElement.classList.add('one-src'); readSet(); applySet(); empty(); paintFeed();
  if (GMAuth.store === 'ok') toast('ההרשאות אושרו'); else if (GMAuth.store === 'wrong') toast('זה לא החשבון של הערוץ. מתחברים עם GalGM.', true);
  GMAuth.me().then(function () { tick(); tt(); bridge(); });
})();
