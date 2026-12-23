/* ============================================================
   TTS בדף המודים: התור (מה מוקרא ומה מחכה), דילוג, הפעלה/כיבוי ועוצמה.
   GalGM רואה גם: מי יכול להשתמש (רשימה ידנית, ואיזה קול לכל אחד), הקולות (מ-Voice Lab במחשב או מ-ElevenLabs) וחיבור הצ'אט של קיק.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/tts';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  function toast(t) { var el = $('#toast'); if (!el) return; el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  var ERR = {
    'bad-name': 'שם משתמש לא תקין.', exists: 'כבר ברשימה.', 'not-found': 'לא נמצא.', 'bad-voice': 'הקול לא תקין. מ-Voice Lab: השם באנגלית בדיוק כמו שם. מ-ElevenLabs: ה-Voice ID.',
    'bad-label': 'צריך לתת לקול שם.', gone: 'ההודעה כבר לא בתור.', 'need-reconnect': 'צריך לחבר מחדש את החנות (כדי לאשר לקיק גם את הצ\'אט), ואז ללחוץ שוב.',
    kick: 'קיק לא אישר.', 'owner-only': 'רק GalGM.',
  };
  var STATUS = { queued: ['מחכה', 'is-wait'], playing: ['מוקרא עכשיו', 'is-play'], done: ['הוקרא', ''], skipped: ['דולג', 'is-no'], failed: ['לא הצליח', 'is-no'], expired: ['פג', ''] };
  var CMD = { added: ['נוסף', 'is-ok'], 'added-perm': ['נוסף לתמיד', 'is-ok'], extended: ['הזמן עודכן', 'is-ok'], 'made-perm': ['עכשיו לתמיד', 'is-ok'],
    'already-perm': ['כבר יש לו לתמיד', ''], 'not-mod': ['רק מודים', 'is-no'], 'not-site-mod': ['לא מוד באתר', 'is-no'], removed: ['הגישה הוסרה', 'is-ok'], kicks: ['קיבל שעתיים TTS', 'is-ok'], 'no-access': ['לא הייתה לו גישה', ''], 'no-time': ['חסר זמן: מספר או perm', 'is-no'], 'bad-time': ['הזמן לא ברור', 'is-no'],
    'bad-format': ['לא הבנתי את הפקודה', 'is-no'], 'bad-name': ['השם הזה לא אפשרי', 'is-no'] };
  var last = null, sure = { k: '', at: 0 };
  function isSure(k) { return sure.k === k && Date.now() - sure.at < 5000; }
  function setHtml(el, html) { if (el.__html !== html) { el.__html = html; el.innerHTML = html; } }

  function row(m, canSkip) {
    var st = STATUS[m.status] || [m.status, ''];
    var v = (last.voices.find(function (x) { return x.id === m.voice; }) || {}).label || '?';
    return '<div class="song" style="grid-template-columns:1fr auto"><div class="song-main"><div class="song-title" style="font-weight:700">' + esc(m.text) + '</div>' +
      '<div class="song-meta"><b class="ltr">' + esc(m.name) + '</b> · קול: ' + esc(v) + ' · <span class="tag ' + st[1] + '">' + st[0] + '</span>' +
      (m.ended_by ? ' · ' + esc(m.ended_by) : '') + '</div></div>' +
      (canSkip ? '<div class="song-actions"><button class="btn is-bad is-sm" type="button" data-tts="skip" data-id="' + m.id + '">דילוג</button></div>' : '') + '</div>';
  }

  function render(s) {
    last = s;
    var owner = !!s.users, h = '';
    h += '<div class="switches"><label class="switch"><input type="checkbox" id="ttsOn"' + (s.on ? ' checked' : '') + '>TTS פעיל</label>' +
      '<label class="vol">עוצמה <input type="range" id="ttsVol" min="0" max="100" step="1" value="' + s.vol + '"><output id="ttsVolOut">' + s.vol + '</output></label></div>' +
      '<p class="muted small" style="margin:10px 0 0">מי שיש לו גישה כותב בצ\'אט הודעה שמתחילה בנקודה, למשל <b>.מה קורה</b>, והיא מוקראת בקול שהוא בחר באתר. כיבוי מוחק גם את מה שמחכה.</p>';
    h += '<h3 class="sub-h">בתור <span class="count">' + s.queue.length + '</span></h3>' + (s.queue.length ? s.queue.map(function (m) { return row(m, true); }).join('') : '<p class="empty">אין הודעות כרגע.</p>');
    if (s.history.length) h += '<h3 class="sub-h">לאחרונה</h3>' + s.history.slice(0, 8).map(function (m) { return row(m, false); }).join('');
    if (s.cmds && s.cmds.length) {               // פקודות !addtts אחרונות מהצ'אט ומה יצא מהן
      h += '<h3 class="sub-h">פקודות TTS אחרונות מהצ\'אט</h3>' + s.cmds.map(function (c) {
        var r = CMD[c.result] || [c.result || '?', ''];
        var when = new Date(c.at + (Date.now() - (s.now || Date.now()))).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
        return '<div class="staff-row"><b class="ltr">' + esc(c.by) + '</b><span class="grow small" dir="ltr" style="unicode-bidi:isolate;text-align:left;overflow-wrap:anywhere">' + esc(c.text) + '</span>' +
          '<span class="tag ' + r[1] + '">' + esc(r[0]) + '</span><span class="muted small">' + when + '</span></div>';
      }).join('');
    }

    if (owner) {
      h += '<h3 class="sub-h">מי יכול להשתמש</h3><p class="muted small" style="margin-top:0">לפי שם המשתמש בקיק. אתה תמיד יכול. ' +
        'מודים של האתר יכולים גם בצ\'אט: <b dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">!addtts name 60</b> = ל-60 דקות, <b dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">!addtts name 2h</b> = לשעתיים, <b dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">!addtts name perm</b> = לתמיד, <b dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">!rtts name</b> = הורדת הגישה. ' +
        'מי שתורם 1000 קיקס ומעלה בפעם אחת מקבל שעתיים לבד. ' +
        'מה יצא מכל פקודה מופיע למעלה, ב"פקודות TTS אחרונות".</p>';
      h += s.users.length ? s.users.map(function (u) {
        var opts = '<option value="">יבחר לבד</option>' + s.voices.map(function (x) {
          return '<option value="' + esc(x.id) + '"' + (x.id === u.voice ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('');
        var tmp = u.until > 0 ? (u.until > (s.now || Date.now()) ? '<span class="tag is-play">זמני, עד ' + new Date(u.until + (Date.now() - (s.now || Date.now()))).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + '</span>' : '<span class="tag is-no">הזמן נגמר</span>') : '';
        return '<div class="staff-row"><b class="ltr grow">' + esc(u.name) + ' ' + tmp + '</b><label class="muted small">קול <select class="input is-sm" data-tts-user="' + esc(u.name) + '" style="width:auto;display:inline-block;padding:6px 10px">' + opts + '</select></label>' +
          '<button class="btn is-bad is-sm' + (isSure('u:' + u.name) ? ' is-sure' : '') + '" type="button" data-tts="user-del" data-id="' + esc(u.name) + '">' + (isSure('u:' + u.name) ? 'בטוח?' : 'הסרה') + '</button></div>';
      }).join('') : '<p class="empty">אף אחד עוד לא ברשימה.</p>';
      h += '<form class="row" id="ttsUserForm" style="margin-top:10px" novalidate><input class="input is-ltr" id="ttsUserName" placeholder="שם המשתמש בקיק" maxlength="26" autocomplete="off" spellcheck="false" autocapitalize="off"><button class="btn" type="submit">הוספה</button></form>';

      h += '<h3 class="sub-h">הקולות</h3><p class="muted small" style="margin-top:0"><b>מהמחשב:</b> קול שיצרת ב-Voice Lab, בחינם. כותבים את השם שלו שם, ו-Voice Lab צריך להיות פתוח בזמן הסטרים. ' +
        '<b>ElevenLabs:</b> מעתיקים את ה-Voice ID. <b>קול אישי:</b> אם כותבים שם בקיק, רק האדם הזה יכול להשתמש בקול, והוא נוסף לרשימה עם הקול הזה.</p>';
      h += s.voices.length ? s.voices.map(function (v) {
        var local = v.id.indexOf('local:') === 0;
        return '<div class="staff-row"><b class="grow">' + esc(v.label) + '</b><span class="tag">' + (local ? 'מהמחשב' : 'ElevenLabs') + '</span>' +
          (v.kname ? '<span class="tag is-ok ltr">' + esc(v.kname) + '</span>' : '<span class="muted small">לכולם</span>') +
          '<span class="muted small input-note ltr">' + esc(local ? v.id.slice(6) : v.id) + '</span>' +
          '<button class="btn is-bad is-sm' + (isSure('v:' + v.id) ? ' is-sure' : '') + '" type="button" data-tts="voice-del" data-id="' + esc(v.id) + '">' + (isSure('v:' + v.id) ? 'בטוח?' : 'הסרה') + '</button></div>';
      }).join('') : '<p class="empty">עוד אין קולות.</p>';
      h += '<form class="row" id="ttsVoiceForm" style="margin-top:10px;flex-wrap:wrap" novalidate>' +
        '<select class="input" id="ttsVoiceSrc" style="max-width:150px"><option value="local">מהמחשב</option><option value="eleven">ElevenLabs</option></select>' +
        '<input class="input" id="ttsVoiceLabel" placeholder="שם באתר (למשל: אורי)" maxlength="30" autocomplete="off" style="max-width:190px">' +
        '<input class="input is-ltr" id="ttsVoiceId" placeholder="השם ב-Voice Lab / Voice ID" maxlength="40" autocomplete="off" spellcheck="false" autocapitalize="off" style="max-width:230px">' +
        '<input class="input is-ltr" id="ttsVoiceFor" placeholder="קול אישי ל- (שם בקיק, לא חובה)" maxlength="26" autocomplete="off" spellcheck="false" autocapitalize="off" style="max-width:250px">' +
        '<button class="btn" type="submit">הוספת קול</button></form>';
      var needKey = s.voices.some(function (v) { return v.id.indexOf('local:') !== 0; });
      if (needKey && !s.key_set) h += '<p class="msg is-info">עוד לא הוכנס מפתח של ElevenLabs ב-Cloudflare (ELEVENLABS_KEY). בלי זה ההודעות לא יוקראו.</p>';

      h += '<h3 class="sub-h">חיבור הצ\'אט של קיק</h3>';
      h += s.chat ? '<p class="small" style="margin:0"><span class="tag is-ok">מחובר</span> <span class="muted">קיק שולח לכאן את ההודעות מהצ\'אט.</span></p>'
        : '<p class="muted small" style="margin-top:0">פעם אחת: קיק צריך לשלוח לשרת את ההודעות מהצ\'אט. אם יבקש, מחברים קודם מחדש את החנות (בשביל הרשאה לצ\'אט).</p>';
      if (s.chat && !s.chat_rd) h += '<p class="msg is-info">חדש: לחיצה על "חיבור מחדש" (פעם אחת) וקיק יודיע מיד על כל קנייה, כך שה-Jumpscare יקפוץ תוך שנייה-שתיים.</p>';
      else if (s.chat && !s.chat_ls) h += '<p class="msg is-info">חדש: לחיצה על "חיבור מחדש" (פעם אחת) וקיק יודיע מיד כשהלייב נגמר, כך שהודעות בצ\'אט אחרי הלייב לא ייספרו ב"הכי פעילים".</p>';
      else if (s.chat && !s.chat_kg) h += '<p class="msg is-info">לחיצה על "חיבור מחדש" (פעם אחת), וכל תרומה של 1000 קיקס ומעלה תיתן שעתיים TTS לבד.</p>';
      if (s.chat_err) h += '<p class="small"><span class="tag is-no">שגיאה מקיק</span> <span class="muted">' + esc(s.chat_err) + '</span></p>';
      h += '<button class="btn' + (s.chat && s.chat_rd && s.chat_ls && s.chat_kg ? ' is-ghost is-sm' : '') + '" type="button" data-tts="chat">' + (s.chat ? 'חיבור מחדש' : 'חיבור הצ\'אט ל-TTS') + '</button>';
    }
    var box = $('#ttsBody');
    var keep = document.activeElement && box.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range';
    if (keep) return;           // לא מציירים מחדש באמצע הקלדה
    setHtml(box, h);
  }

  function load() {
    if ($('#panel').hidden || !GMAuth.session()) return;
    call('/staff/state').then(function (s) { if (s && s.ok) render(s); }).catch(function () {});
  }
  function done(j, okText) { if (j && j.ok) { if (okText) toast(okText); load(); } else toast(ERR[j && j.error] || 'משהו לא הצליח.'); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tts]');
    if (!b) return;
    var a = b.getAttribute('data-tts'), id = b.getAttribute('data-id');
    if (a === 'skip') call('/staff/skip', { id: +id }).then(function (j) { done(j, 'דולג'); });
    if (a === 'user-del') { if (!isSure('u:' + id)) { sure = { k: 'u:' + id, at: Date.now() }; $('#ttsBody').__html = ''; render(last); return; } call('/owner/users', { op: 'remove', name: id }).then(function (j) { done(j, 'הוסר'); }); }
    if (a === 'voice-del') { if (!isSure('v:' + id)) { sure = { k: 'v:' + id, at: Date.now() }; $('#ttsBody').__html = ''; render(last); return; } call('/owner/voices', { op: 'remove', id: id }).then(function (j) { done(j, 'הקול הוסר'); }); }
    if (a === 'chat') { b.disabled = true; call('/owner/chat').then(function (j) { done(j, 'הצ\'אט חובר'); }); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'ttsOn') call('/staff/settings', { on: e.target.checked }).then(function (j) { done(j, e.target.checked ? 'TTS פעיל' : 'TTS כבוי'); });
    if (e.target.id === 'ttsVol') call('/staff/settings', { vol: +e.target.value }).then(function (j) { done(j); });
    var who = e.target.getAttribute && e.target.getAttribute('data-tts-user');
    if (who) { e.target.blur(); call('/owner/users', { op: 'voice', name: who, voice: e.target.value }).then(function (j) { done(j, 'הקול של ' + who + ' עודכן'); }); }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'ttsVol') $('#ttsVolOut').textContent = e.target.value; });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'ttsUserForm') { e.preventDefault(); var n = $('#ttsUserName').value.trim(); $('#ttsUserName').blur(); call('/owner/users', { op: 'add', name: n }).then(function (j) { done(j, 'נוסף: ' + n); }); }
    if (e.target.id === 'ttsVoiceForm') { e.preventDefault(); var l = $('#ttsVoiceLabel').value.trim(), v = $('#ttsVoiceId').value.trim(), f = $('#ttsVoiceFor').value.trim();
      if ($('#ttsVoiceSrc').value === 'local') v = 'local:' + v;
      document.activeElement.blur(); call('/owner/voices', { op: 'add', label: l, id: v, for: f }).then(function (j) { done(j, 'הקול נוסף'); }); }
  });
  load();
  setInterval(function () { if (!document.hidden) load(); }, 3000);
})();
