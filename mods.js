/* ============================================================
   דף המודים (mods.html): אישור/ביטול של בקשות שירים, עצירת שיר, השהיית התור ועוצמה.
   GalGM (owner) רואה גם: ניהול מודים, שיר ישיר, חיבור הנגן ב-OBS והגדרות.
   סופר מוד (GalGM נותן) רואה את כל זה גם, חוץ מהרשימה של הסופר מודים.
   כניסה עם קיק (auth.js). השרת בודק בכל בקשה שהחשבון ברשימת המודים, אז אי אפשר "לפתוח" את הלוח מהדפדפן.
   ============================================================ */
(function () {
  'use strict';
  // הגנה: הדף לא נפתח בתוך מסגרת של אתר אחר (כדי שאי אפשר יהיה "להלביש" עליו כפתורים מזויפים)
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = location.href; } catch (e) {} return; }
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  var signedIn = false;
  function staff(path, body) { body = body || {}; body.session = GMAuth.session(); return post(path, body); }

  var thumb = function (vid) { return 'https://i.ytimg.com/vi/' + vid + '/mqdefault.jpg'; };
  var watch = function (vid, start) { return 'https://www.youtube.com/watch?v=' + vid + (start ? '&t=' + start + 's' : ''); };
  function thumbLink(s) { return '<a class="thumb" href="' + watch(s.vid, s.start) + '" target="_blank" rel="noopener" style="background-image:url(\'' + thumb(s.vid) + '\')" aria-label="בדיקה ביוטיוב"></a>'; }
  function mmss(sec) { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
  var clockSkew = 0;   // השעון של השרת פחות השעון כאן
  function ago(t) {
    var s = Math.max(0, (Date.now() + clockSkew - t) / 1000);
    if (s < 60) return 'עכשיו';
    if (s < 3600) return 'לפני ' + Math.floor(s / 60) + ' דק׳';
    if (s < 86400) return 'לפני ' + Math.floor(s / 3600) + ' שע׳';
    return 'לפני ' + Math.floor(s / 86400) + ' ימים';
  }
  function toast(t) { var el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  var ERR = {
    gone: 'מישהו אחר כבר טיפל בזה.', 'owner-only': 'רק GalGM יכול לעשות את זה.', 'bad-link': 'זה לא קישור לסרטון ביוטיוב.',
    'no-embed': 'יוטיוב לא מרשה לנגן את הסרטון הזה מחוץ לאתר שלו. נסו גרסה אחרת.', 'not-found': 'לא נמצא.',
    kick: 'קיק לא ענה או סירב. נסו שוב עוד רגע.', 'store-not-connected': 'החנות לא מחוברת.', 'bad-cost': 'מחיר לא תקין.',
    'bad-name': 'זה לא נראה כמו שם משתמש בקיק.', exists: 'הוא כבר ברשימת המודים.', 'slow-down': 'יותר מדי פעולות. חכו דקה.',
  };
  function fail(j) { toast(ERR[j && j.error] || 'משהו השתבש. נסו שוב.'); }
  var STATUS = {
    done: ['נוגן', 'is-ok'], stopped: ['נעצר', ''], rejected: ['בוטל', 'is-no'], canceled: ['הצופה ביטל', ''],
    failed: ['לא הצליח לנגן', 'is-no'], removed: ['הוצא מהתור', 'is-no'], expired: ['פג תוקף', ''],
  };

  // ───── מסכים ─────
  function showScreen(which) {
    $('#loginCard').hidden = which !== 'login';
    $('#notModCard').hidden = which !== 'notmod';
    $('#panel').hidden = which !== 'panel';
    $('#logoutBtn').hidden = which === 'login';
    signedIn = which === 'panel';
    if (!signedIn) { clearTimeout(timer); state = null; }
  }
  function loginMsg(t, kind) { var m = $('#loginMsg'); m.hidden = !t; m.textContent = t || ''; m.className = 'msg is-' + (kind || 'bad'); }
  function showCode(title, text, value, note) {
    $('#newCodeTitle').textContent = title; $('#newCodeText').textContent = text;
    var v = $('#newCodeValue'); v.textContent = value; v.className = /[{]/.test(value) ? 'is-css' : '';
    $('#newCodeNote').hidden = note === false;
    $('#newCode').hidden = false; $('#newCode').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('#copyBtn').addEventListener('click', function () {
    var t = $('#newCodeValue').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('הועתק'); }, function () {
      var r = document.createRange(); r.selectNodeContents($('#newCodeValue')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('מסומן. העתיקו עם Ctrl+C');
    });
  });
  $('#newCodeClose').addEventListener('click', function () { $('#newCode').hidden = true; $('#newCodeValue').textContent = ''; });

  function start() {
    if (GMAuth.resultText()) loginMsg(GMAuth.resultText());
    if (GMAuth.store === 'ok') setTimeout(function () { toast('החנות של קיק חוברה'); }, 600);
    if (GMAuth.store === 'wrong') setTimeout(function () { toast('את החנות אפשר לחבר רק מהחשבון galgm'); }, 600);
    if (!GMAuth.session()) { showScreen('login'); return; }
    GMAuth.me(true).then(function (u) {
      if (!u) { showScreen('login'); return; }
      if (u.role === 'viewer') { $('#notModName').textContent = u.name; showScreen('notmod'); return; }
      showScreen('panel'); refresh();
    });
  }
  $('#loginBtn').addEventListener('click', function () { this.disabled = true; this.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); });
  $('#recheckBtn').addEventListener('click', start);
  $('#switchBtn').addEventListener('click', function () { GMAuth.logout().then(function () { GMAuth.login(); }); });
  $('#logoutBtn').addEventListener('click', function () { GMAuth.logout(); showScreen('login'); loginMsg('יצאתם מהחשבון.', 'info'); });

  // ───── ציור הלוח ─────
  var state = null, confirming = {}, volDragging = false, volSentAt = 0;
  function sure(key) { return confirming[key] && Date.now() - confirming[key] < 6000; }
  function btn(cls, attr, id, label, sureLabel) {
    var k = attr + ':' + id, isSure = sureLabel && sure(k);
    return '<button class="btn is-sm ' + cls + (isSure ? ' is-sure' : '') + '" type="button" data-act="' + attr + '" data-id="' + id + '">' + (isSure ? sureLabel : label) + '</button>';
  }

  // מחליפים HTML רק כשמשהו השתנה, כדי שלחיצה של מוד לא תיפול בדיוק ברגע של ציור מחדש
  function setHtml(el, html) { if (el.__html !== html) { el.__html = html; el.innerHTML = html; } }

  function paidTag(r, s) {
    if (r.paid) return '<span class="tag is-paid">קנה ✓</span> ';
    if (r.via === 'owner') return '';
    return s.store_on ? '<span class="tag is-unpaid">לא נמצאה קנייה</span> ' : '';
  }
  var NOTE = { 'bad-link': 'אין קישור תקין', 'no-embed': 'יוטיוב לא מרשה לנגן', 'not-found': 'הסרטון לא נמצא', canceled: 'הצופה ביטל את הבקשה' };
  function renderStore(s) {
    var st = s.store || {}, html;
    if (!st.connected) {
      html = '<p class="muted" style="margin-top:0">מחברים פעם אחת את הערוץ, ואז נוצר בחנות הנקודות שלך פריט לבקשת שירים (אחר כך אפשר לשנות לו את השם בקיק, למשל ל"לבחור שיר"). הצופה מדביק בו קישור מיוטיוב כשהוא קונה, והבקשה מגיעה לכאן לבד עם "קנה ✓". אישור כאן מאשר גם בקיק, וביטול כאן דוחה בקיק ומחזיר לו את הנקודות.</p>' +
        '<button class="btn is-kick" type="button" id="storeConnect"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2h6v6h2V6h2V4h2V2h6v6h-2v2h-2v4h2v2h2v6h-6v-2h-2v-2h-2v-2H9v6H3z"/></svg>חיבור החנות של קיק</button>';
    } else if (!st.reward || st.reward.missing) {
      html = '<p class="muted" style="margin-top:0">' + (st.reward && st.reward.missing ? 'פריט השירים נמחק בקיק. ' : 'החנות מחוברת. ') + 'עכשיו יוצרים את הפריט "שיר בסטרים". קיק מרשה לנהל מכאן רק פריט שנוצר מכאן, אז את הפריט הישן שיצרת ידנית כדאי לכבות בקיק.</p>' +
        '<div class="store-row"><label class="muted">מחיר בנקודות</label><input class="input" id="storeCost" type="number" min="1" step="1" value="1000"><button class="btn" type="button" id="storeCreate">יצירת הפריט</button></div>';
    } else {
      var rw = st.reward;
      html = '<div class="row" style="justify-content:space-between"><div><b>' + esc(rw.title) + '</b> · ' + rw.cost + ' נקודות <span class="tag ' + (rw.enabled && !rw.paused ? 'is-ok' : 'is-no') + '">' + (!rw.enabled ? 'כבוי' : rw.paused ? 'מושהה' : 'פעיל בחנות') + '</span></div></div>' +
        '<div class="store-row"><label class="muted">מחיר</label><input class="input" id="storeCost" type="number" min="1" step="1" value="' + rw.cost + '"><button class="btn is-ghost is-sm" type="button" id="storeSaveCost">שמירה</button>' +
        '<button class="btn is-sm ' + (rw.paused ? 'is-good' : 'is-ghost') + '" type="button" id="storePause">' + (rw.paused ? 'להמשיך מכירה' : 'להשהות מכירה') + '</button></div>' +
        '<p class="muted small" style="margin:12px 0 0">' + (s.waiting_paid ? s.waiting_paid + ' קניות מחכות שהשיר הקודם של אותו צופה ייגמר. ' : '') + 'בקשות חדשות מהחנות נבדקות כל כמה שניות.</p>';
    }
    if (st.connected) html += '<p class="small" style="margin:14px 0 0">' + (st.error ? '<span class="tag is-no">שגיאה מקיק</span> <span class="muted">' + esc(st.error) + '</span> · ' : '') + '<button class="btn is-ghost is-sm" type="button" data-act="store-off" data-id="1">' + (sure('store-off:1') ? 'בטוח? לחצו שוב' : 'ניתוק החנות') + '</button></p>';
    setHtml($('#storeBody'), html);
  }

  function render(s) {
    state = s; clockSkew = s.now - Date.now();
    $('#meName').textContent = s.me.name; $('#meRole').textContent = s.me.super ? 'סופר מוד' : s.me.role === 'owner' ? 'מנהל' : 'מוד';
    if (s.me.pic && /^https:\/\//.test(s.me.pic)) $('#meName').title = s.me.name;
    $('#playerDot').classList.toggle('is-on', s.player);
    $('#playerText').textContent = s.player ? 'הנגן ב-OBS מחובר' : (s.player_set ? 'הנגן ב-OBS כבוי (OBS סגור?)' : 'הנגן ב-OBS עוד לא חובר');
    var boss = s.me.role === 'owner';             // מוד רגיל: בשירים רק אישור או ביטול
    var sw = $('#openSw').closest('.switches'); sw.nextElementSibling.style.display = boss ? '' : 'none';   // מוד רגיל: רק עוצמה
    ['#openSw', '#runSw'].forEach(function (q) { $(q).closest('label').style.display = boss ? '' : 'none'; });
    $('#openSw').checked = s.open; $('#runSw').checked = !s.hold;
    if (!volDragging && Date.now() - volSentAt > 1500) { $('#volIn').value = s.vol; $('#volOut').textContent = s.vol; }

    var p = s.playing, now = $('#nowCard');
    if (p) {
      var el = Math.max(0, (s.now - p.started) / 1000), total = Math.min(p.dur ? p.dur - (p.start || 0) : s.max_sec, s.max_sec);
      var html = '<div class="now">' + thumbLink(p) + '<div><div class="now-label"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>מתנגן עכשיו</div>' +
        '<div class="song-title" style="font-size:1.2rem;margin-top:6px">' + esc(p.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta">ביקש: <b class="ltr">' + esc(p.name) + '</b>' + (p.decided_by && p.via !== 'owner' ? ' · אישר: <b>' + esc(p.decided_by) + '</b>' : '') + '</div>' +
        '<div class="bar"><i id="nowBar"></i></div>' +
        '<div class="row" style="justify-content:space-between;margin-top:10px"><span class="muted small" id="nowTime" dir="ltr"></span>' +
        (boss ? btn('is-bad', 'stop', p.id, 'עצירת השיר', 'בטוח? לחצו שוב') : '') + '</div></div></div>';
      setHtml(now, html);
      $('#nowBar').style.width = (total ? Math.min(100, el / total * 100) : 0).toFixed(1) + '%';
      $('#nowTime').textContent = mmss(Math.min(el, total || el)) + (total ? ' / ' + mmss(total) : '');
    } else {
      setHtml(now, '<p class="empty" style="margin:0">לא מתנגן שיר עכשיו.' + (s.queue.length && s.hold ? ' התור מושהה.' : s.queue.length && !s.player ? ' השירים מחכים שהנגן ב-OBS יתחבר.' : '') + '</p>');
    }

    $('#pendCount').textContent = s.pending.length;
    setHtml($('#pending'), s.pending.length ? s.pending.map(function (r) {
      var rej = sure('reject:' + r.id);
      return '<div class="song">' + thumbLink(r) + '<div class="song-main"><div class="song-title">' + esc(r.title || 'שיר מיוטיוב (אין שם)') + '</div>' +
        '<div class="song-meta">' + paidTag(r, s) + 'ביקש: <b class="ltr">' + esc(r.name) + '</b> · ' + ago(r.created) + (r.author ? ' · ' + esc(r.author) : '') + (r.start ? ' · מתחיל מ-' + mmss(r.start) : '') + '</div></div>' +
        '<div class="song-actions">' + (rej
          ? btn('is-bad is-sure', 'reject-yes', r.id, 'לבטל') + btn('is-bad is-sure', 'reject-block', r.id, 'לבטל ולחסום ליום') + btn('is-ghost', 'reject-back', r.id, 'חזרה')
          : btn('is-good', 'approve', r.id, 'אישור') + btn('is-bad', 'reject', r.id, 'ביטול')) + '</div></div>';
    }).join('') : '<p class="empty">אין בקשות שמחכות.</p>');

    $('#queueCount').textContent = s.queue.length;
    setHtml($('#queue'), s.queue.length ? s.queue.map(function (r, n) {
      return '<div class="song">' + thumbLink(r) + '<div class="song-main"><div class="song-title">' + esc(r.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta"><span class="tag">#' + (n + 1) + '</span> ביקש: <b class="ltr">' + esc(r.name) + '</b>' + (r.via === 'owner' ? '' : ' · אישר: ' + esc(r.decided_by || '')) + '</div></div>' +
        '<div class="song-actions">' + (boss ? btn('is-bad', 'remove', r.id, 'הוצאה מהתור', 'בטוח?') : '') + '</div></div>';
    }).join('') : '<p class="empty">התור ריק.</p>');

    setHtml($('#history'), s.history.length ? s.history.map(function (r) {
      var st = STATUS[r.status] || [r.status, ''];
      var who = r.status === 'stopped' || r.status === 'removed' ? r.ended_by : r.status === 'done' || r.status === 'failed' ? (r.via === 'owner' ? '' : r.decided_by) : r.decided_by;
      var whoLabel = r.status === 'stopped' ? 'עצר' : r.status === 'removed' ? 'הוציא' : r.status === 'rejected' ? 'ביטל' : 'אישר';
      return '<div class="song">' + thumbLink(r) + '<div class="song-main"><div class="song-title">' + esc(r.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta">ביקש: <b class="ltr">' + esc(r.name) + '</b>' + (who ? ' · ' + whoLabel + ': <b>' + esc(who) + '</b>' : '') +
        (r.reason && r.status === 'rejected' ? ' · "' + esc(r.reason) + '"' : '') + ' · ' + ago(r.ended || r.decided || r.created) + '</div></div>' +
        '<div class="song-actions"><span class="tag ' + st[1] + '">' + st[0] + '</span></div></div>';
    }).join('') : '<p class="empty">עוד אין היסטוריה.</p>');

    var nl = s.nolink || [];
    $('#nolinkBox').hidden = !nl.length;
    setHtml($('#nolink'), nl.map(function (k) {
      return '<div class="song"><div class="song-main"><div class="song-meta"><span class="tag is-paid">קנה ✓</span> <b class="ltr">' + esc(k.name || '') + '</b> · ' + ago(k.redeemed) + ' · ' + (NOTE[k.note] || 'אין קישור') + '</div>' +
        (k.input ? '<div class="small input-note">' + esc(k.input) + '</div>' : '') + '</div>' +
        '<div class="song-actions">' + btn('is-bad', 'redeem-reject', esc(k.id), 'דחייה (הנקודות חוזרות)', 'בטוח?') + '</div></div>';
    }).join(''));

    var owner = s.me.role === 'owner';
    $('#ownerArea').hidden = !owner;
    if (owner) renderStore(s);
    if (owner) {
      var real = !s.me.super, regular = (s.mods || []).filter(function (m) { return !m.super; }), supers = (s.mods || []).filter(function (m) { return m.super; });
      $('#superCard').hidden = !real;            // סופר מודים: רק GalGM עצמו
      if (real) setHtml($('#superList'), supers.length ? supers.map(function (m) {
        return '<div class="staff-row"><div class="grow"><b class="ltr">' + esc(m.name) + '</b> <span class="tag is-play">סופר מוד</span>' +
          '<div class="muted small">' + (m.last_seen ? 'נכנס ' + ago(m.last_seen) : 'עוד לא נכנס') + '</div></div>' +
          btn('is-bad', 'super-remove', esc(m.name), 'הורדה למוד רגיל', 'בטוח?') + '</div>';
      }).join('') : '<p class="empty">עוד אין סופר מודים.</p>');
      setHtml($('#staffList'), '<div class="staff-row"><div class="grow"><b class="ltr">GalGM</b> <span class="tag is-play">מנהל</span><div class="muted small">בעל הערוץ</div></div></div>' +
        (real ? '' : supers.map(function (m) { return '<div class="staff-row"><div class="grow"><b class="ltr">' + esc(m.name) + '</b> <span class="tag is-play">סופר מוד</span></div></div>'; }).join('')) +
        regular.map(function (m) {
          return '<div class="staff-row"><div class="grow"><b class="ltr">' + esc(m.name) + '</b> <span class="tag">מוד</span>' +
            '<div class="muted small">' + (m.last_seen ? 'נכנס ' + ago(m.last_seen) : 'עוד לא נכנס') + '</div></div>' +
            btn('is-bad', 'mod-remove', esc(m.name), 'הסרה', 'בטוח?') + '</div>';
        }).join('') + (regular.length ? '' : '<p class="empty">עוד אין מודים.</p>'));
      if (document.activeElement !== $('#maxIn')) $('#maxIn').value = Math.round(s.max_sec / 60);
    }
  }

  // ───── פעולות ─────
  function act(path, body, okText) {
    return staff(path, body).then(function (j) {
      if (j.ok) { if (okText) toast(okText); } else fail(j);
      return refresh().then(function () { return j; });
    }).catch(function () { toast('אין חיבור לשרת.'); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act'), id = b.getAttribute('data-id'), k = a + ':' + id;
    var twoStep = { stop: 1, remove: 1, reject: 1, 'mod-remove': 1, 'super-remove': 1, 'redeem-reject': 1, 'store-off': 1 };
    if (a === 'reject-back') { delete confirming['reject:' + id]; render(state); return; }
    if (twoStep[a] && !sure(k)) { confirming[k] = Date.now(); render(state); setTimeout(function () { if (state) render(state); }, 6100); return; }
    delete confirming[k];
    b.disabled = true;
    if (a === 'approve') act('/staff/decide', { id: +id, action: 'approve' }, 'אושר. השיר נכנס לתור');
    else if (a === 'reject-yes' || a === 'reject-block') { delete confirming['reject:' + id]; act('/staff/decide', { id: +id, action: 'reject', block: a === 'reject-block' }, a === 'reject-block' ? 'בוטל ונחסם ליום' : 'בוטל'); }
    else if (a === 'stop') act('/staff/stop', { id: +id }, 'השיר נעצר');
    else if (a === 'remove') act('/staff/remove', { id: +id }, 'הוצא מהתור');
    else if (a === 'mod-remove') act('/owner/mods', { op: 'remove', name: id }, 'המוד הוסר');
    else if (a === 'super-remove') act('/owner/mods', { op: 'super-remove', name: id }, 'עכשיו הוא מוד רגיל');
    else if (a === 'redeem-reject') act('/staff/redeem-reject', { id: id }, 'נדחה בקיק. הנקודות חזרו לצופה');
    else if (a === 'store-off') act('/owner/store/disconnect', {}, 'החנות נותקה');
  });
  $('#storeBody').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t || !t.id) return;
    if (t.id === 'storeConnect') { t.disabled = true; location.href = GMAuth.base + '/auth/kick/start?store=1&ret=' + encodeURIComponent(location.origin + location.pathname); }
    else if (t.id === 'storeCreate') { t.disabled = true; act('/owner/store/create', { cost: +$('#storeCost').value }, 'הפריט נוצר בחנות'); }
    else if (t.id === 'storeSaveCost') act('/owner/store/update', { cost: +$('#storeCost').value }, 'המחיר עודכן בקיק');
    else if (t.id === 'storePause') act('/owner/store/update', { paused: !(state.store.reward && state.store.reward.paused) }, 'עודכן בקיק');
  });
  function setting(body, okText) { return act('/staff/settings', body, okText); }
  $('#openSw').addEventListener('change', function () { setting({ open: this.checked }, this.checked ? 'הבקשות פתוחות' : 'הבקשות סגורות'); });
  $('#runSw').addEventListener('change', function () { setting({ hold: !this.checked }, this.checked ? 'התור מתנגן' : 'התור מושהה'); });
  var volTimer = 0;
  $('#volIn').addEventListener('input', function () {
    $('#volOut').textContent = this.value; volSentAt = Date.now();
    clearTimeout(volTimer); var v = +this.value;
    volTimer = setTimeout(function () { volSentAt = Date.now(); staff('/staff/settings', { vol: v }); }, 250);
  });
  $('#volIn').addEventListener('pointerdown', function () { volDragging = true; });
  window.addEventListener('pointerup', function () { volDragging = false; });

  $('#addModForm').addEventListener('submit', function (e) {
    e.preventDefault(); var n = $('#modName').value.trim(); if (!n) return;
    staff('/owner/mods', { op: 'add', name: n }).then(function (j) {
      if (!j.ok) { fail(j); return; }
      $('#modName').value = '';
      toast(j.name + ' נוסף. שלחו לו את הקישור לדף הזה, והוא יתחבר עם קיק.');
      refresh();
    });
  });
  $('#addSuperForm').addEventListener('submit', function (e) {
    e.preventDefault(); var n = $('#superName').value.trim(); if (!n) return;
    staff('/owner/mods', { op: 'super-add', name: n }).then(function (j) {
      if (!j.ok) { toast(j.error === 'exists' ? 'הוא כבר סופר מוד.' : (ERR[j.error] || 'משהו השתבש. נסו שוב.')); return; }
      $('#superName').value = '';
      toast(j.name + ' עכשיו סופר מוד. הוא נכנס לדף הזה עם קיק.');
      refresh();
    });
  });
  $('#addSongForm').addEventListener('submit', function (e) {
    e.preventDefault(); var u = $('#songUrl').value.trim(); if (!u) return;
    act('/owner/add', { url: u }).then(function (j) { if (j && j.ok) { $('#songUrl').value = ''; toast('נכנס לתור' + (j.title ? ': ' + j.title : '')); } });
  });
  $('#maxForm').addEventListener('submit', function (e) { e.preventDefault(); setting({ max_sec: Math.round(+$('#maxIn').value * 60) }, 'נשמר'); $('#maxIn').blur(); });
  $('#playerKeyBtn').addEventListener('click', function () {
    staff('/owner/player-key', {}).then(function (j) {
      if (!j.ok) { fail(j); return; }
      showCode('הקוד לנגן ב-OBS', 'מעתיקים את כל השורה ומדביקים אותה בשדה Custom CSS של "שירים מהצופים" ב-OBS (במקום מה שיש שם).',
        'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; } :root { --gm-req: "' + j.key + '"; }');
      refresh();
    });
  });
  // ───── רענון כל 2.5 שניות כשהדף פתוח ─────
  var timer = 0;
  function refresh() {
    clearTimeout(timer);
    if (!signedIn) return Promise.resolve();
    return staff('/staff/state').then(function (j) {
      if (!j.ok) {
        if (j.error === 'login') { GMAuth.logout(); showScreen('login'); loginMsg('צריך להתחבר שוב עם קיק.'); }
        else if (j.error === 'not-staff') { start(); }
        return;
      }
      render(j);
    }).catch(function () { $('#playerText').textContent = 'אין חיבור לשרת…'; }).then(schedule);
  }
  function schedule() { clearTimeout(timer); if (signedIn && !document.hidden) timer = setTimeout(refresh, 2500); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); else clearTimeout(timer); });
  start();
})();
