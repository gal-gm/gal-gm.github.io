/* ============================================================
   דף ה-DJ (dj.html): שליטה בשירים בלבד, למי ש-GalGM נתן גישת DJ (וגם מודים ו-GalGM).
   מה מתנגן (ודילוג), התור (הוצאה, "הבא בתור"), אישור/ביטול של בקשות, השהיית התור, עוצמה, ושיר ישיר לתור.
   השרת בודק בכל בקשה שלחשבון יש גישה, אז אי אפשר "לפתוח" את הדף מהדפדפן.
   ============================================================ */
(function () {
  'use strict';
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = location.href; } catch (e) {} return; }
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  var signedIn = false;
  function dj(path, body) { body = body || {}; body.session = GMAuth.session(); return post('/dj' + path, body); }

  var thumb = function (vid) { return 'https://i.ytimg.com/vi/' + vid + '/mqdefault.jpg'; };
  var watch = function (vid, start) { return 'https://www.youtube.com/watch?v=' + vid + (start ? '&t=' + start + 's' : ''); };
  function thumbLink(s) { return '<a class="thumb" href="' + watch(s.vid, s.start) + '" target="_blank" rel="noopener" style="background-image:url(\'' + thumb(s.vid) + '\')" aria-label="בדיקה ביוטיוב"></a>'; }
  function mmss(sec) { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
  var clockSkew = 0;
  function ago(t) {
    var s = Math.max(0, (Date.now() + clockSkew - t) / 1000);
    if (s < 60) return 'עכשיו';
    if (s < 3600) return 'לפני ' + Math.floor(s / 60) + ' דק׳';
    if (s < 86400) return 'לפני ' + Math.floor(s / 3600) + ' שע׳';
    return 'לפני ' + Math.floor(s / 86400) + ' ימים';
  }
  function toast(t) { var el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2600); }
  var ERR = {
    gone: 'מישהו אחר כבר טיפל בזה.', 'bad-link': 'זה לא קישור לסרטון ביוטיוב.', full: 'התור מלא.', 'same-song': 'השיר הזה כבר בתור.',
    'no-embed': 'יוטיוב לא מרשה לנגן את הסרטון הזה מחוץ לאתר שלו. נסו גרסה אחרת.', 'not-found': 'הסרטון לא נמצא ביוטיוב.',
    'slow-down': 'יותר מדי פעולות. חכו דקה.', 'nothing-playing': 'לא מתנגן שיר עכשיו.',
  };
  var FX_LABEL = { horn: 'צופר', siren: 'סירנה', riser: 'עלייה', boom: 'בום', laser: 'לייזר', scratch: 'סקראץ׳', rewind: 'ריוויינד', roll: 'תופים' };
  function fail(j) { toast(ERR[j && j.error] || 'משהו השתבש. נסו שוב.'); }
  var STATUS = {
    done: ['נוגן', 'is-ok'], stopped: ['דולג', ''], rejected: ['בוטל', 'is-no'], canceled: ['הצופה ביטל', ''],
    failed: ['לא הצליח לנגן', 'is-no'], removed: ['הוצא מהתור', 'is-no'], expired: ['פג תוקף', ''],
  };

  // ───── מסכים ─────
  function showScreen(which) {
    $('#loginCard').hidden = which !== 'login';
    $('#noAccessCard').hidden = which !== 'noaccess';
    $('#panel').hidden = which !== 'panel';
    $('#logoutBtn').hidden = which === 'login';
    signedIn = which === 'panel';
    if (!signedIn) { clearTimeout(timer); state = null; }
  }
  function loginMsg(t, kind) { var m = $('#loginMsg'); m.hidden = !t; m.textContent = t || ''; m.className = 'msg is-' + (kind || 'bad'); }
  function noAccess(name) { $('#noAccessName').textContent = name || ''; showScreen('noaccess'); }
  function start() {
    if (GMAuth.resultText()) loginMsg(GMAuth.resultText());
    if (!GMAuth.session()) { showScreen('login'); return; }
    GMAuth.me(true).then(function (u) {
      if (!u) { showScreen('login'); return; }
      if (u.role === 'viewer' && !u.dj) { noAccess(u.name); return; }
      showScreen('panel'); refresh();
    });
  }
  $('#loginBtn').addEventListener('click', function () { this.disabled = true; this.lastChild.textContent = 'עובר לקיק…'; GMAuth.login(); });
  $('#recheckBtn').addEventListener('click', start);
  $('#switchBtn').addEventListener('click', function () { GMAuth.logout().then(function () { GMAuth.login(); }); });
  $('#logoutBtn').addEventListener('click', function () { GMAuth.logout(); showScreen('login'); loginMsg('יצאתם מהחשבון.', 'info'); });

  // ───── ציור ─────
  var state = null, confirming = {}, volDragging = false, volSentAt = 0;
  function sure(key) { return confirming[key] && Date.now() - confirming[key] < 6000; }
  function btn(cls, attr, id, label, sureLabel) {
    var k = attr + ':' + id, isSure = sureLabel && sure(k);
    return '<button class="btn is-sm ' + cls + (isSure ? ' is-sure' : '') + '" type="button" data-act="' + attr + '" data-id="' + id + '">' + (isSure ? sureLabel : label) + '</button>';
  }
  function setHtml(el, html) { if (el.__html !== html) { el.__html = html; el.innerHTML = html; } }
  function paidTag(r, s) {
    if (r.paid) return '<span class="tag is-paid">קנה ✓</span> ';
    if (r.via === 'owner' || r.via === 'dj') return '';
    return s.store_on ? '<span class="tag is-unpaid">לא נמצאה קנייה</span> ' : '';
  }

  function render(s) {
    state = s; clockSkew = s.now - Date.now();
    $('#meName').textContent = s.me.name;
    $('#playerDot').classList.toggle('is-on', s.player);
    $('#playerText').textContent = s.player ? 'הנגן ב-OBS מחובר' : 'הנגן ב-OBS כבוי (OBS סגור?)';
    $('#runSw').checked = !s.hold;
    if (!volDragging && Date.now() - volSentAt > 1500) { $('#volIn').value = s.vol; $('#volOut').textContent = s.vol; }

    var p = s.playing, now = $('#nowCard');
    if (p) {
      var el = Math.max(0, (s.now - p.started) / 1000), total = Math.min(p.dur ? p.dur - (p.start || 0) : s.max_sec, s.max_sec);
      setHtml(now, '<div class="now">' + thumbLink(p) + '<div><div class="now-label"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>מתנגן עכשיו</div>' +
        '<div class="song-title" style="font-size:1.2rem;margin-top:6px">' + esc(p.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta">ביקש: <b class="ltr">' + esc(p.name) + '</b></div>' +
        '<div class="bar"><i id="nowBar"></i></div>' +
        '<div class="row" style="justify-content:space-between;margin-top:10px"><span class="muted small" id="nowTime" dir="ltr"></span>' +
        btn('is-bad', 'skip', p.id, 'דילוג לשיר הבא', 'בטוח? לחצו שוב') + '</div></div></div>');
      $('#nowBar').style.width = (total ? Math.min(100, el / total * 100) : 0).toFixed(1) + '%';
      $('#nowTime').textContent = mmss(Math.min(el, total || el)) + (total ? ' / ' + mmss(total) : '');
    } else {
      setHtml(now, '<p class="empty" style="margin:0">לא מתנגן שיר עכשיו.' + (s.queue.length && s.hold ? ' התור מושהה.' : s.queue.length && !s.player ? ' השירים מחכים שהנגן ב-OBS יתחבר.' : '') + '</p>');
    }

    $('#pendCount').textContent = s.pending.length;
    setHtml($('#pending'), s.pending.length ? s.pending.map(function (r) {
      return '<div class="song">' + thumbLink(r) + '<div class="song-main"><div class="song-title">' + esc(r.title || 'שיר מיוטיוב (אין שם)') + '</div>' +
        '<div class="song-meta">' + paidTag(r, s) + 'ביקש: <b class="ltr">' + esc(r.name) + '</b> · ' + ago(r.created) + (r.start ? ' · מתחיל מ-' + mmss(r.start) : '') + '</div></div>' +
        '<div class="song-actions">' + btn('is-good', 'approve', r.id, 'אישור') + btn('is-bad', 'reject', r.id, 'ביטול', 'בטוח?') + '</div></div>';
    }).join('') : '<p class="empty">אין בקשות שמחכות.</p>');

    $('#queueCount').textContent = s.queue.length;
    setHtml($('#queue'), s.queue.length ? s.queue.map(function (r, n) {
      return '<div class="song">' + thumbLink(r) + '<div class="song-main"><div class="song-title">' + esc(r.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta"><span class="tag">#' + (n + 1) + '</span> ביקש: <b class="ltr">' + esc(r.name) + '</b></div></div>' +
        '<div class="song-actions">' + (n ? btn('is-ghost', 'top', r.id, 'הבא בתור') : '') + btn('is-bad', 'remove', r.id, 'הוצאה', 'בטוח?') + '</div></div>';
    }).join('') : '<p class="empty">התור ריק.</p>');

    renderTools(s);

    setHtml($('#history'), s.history.length ? s.history.map(function (r) {
      var st = STATUS[r.status] || [r.status, ''];
      return '<div class="song">' + thumbLink(r) + '<div class="song-main"><div class="song-title">' + esc(r.title || 'שיר מיוטיוב') + '</div>' +
        '<div class="song-meta">ביקש: <b class="ltr">' + esc(r.name) + '</b> · ' + ago(r.ended || r.decided || r.created) + '</div></div>' +
        '<div class="song-actions"><span class="tag ' + st[1] + '">' + st[0] + '</span></div></div>';
    }).join('') : '<p class="empty">עוד אין היסטוריה.</p>');
  }

  // ───── כלי DJ: פלטה, מהירות, דק B ─────
  var fxDragging = false, fxSentAt = 0, xfDragging = false, xfSentAt = 0, padsBuilt = '';
  function renderTools(s) {
    var d = s.dj || {}, p = s.playing;
    var fx = (d.fx || []).join(',');
    if (fx && fx !== padsBuilt) {
      padsBuilt = fx;
      $('#pads').innerHTML = d.fx.map(function (id, i) {
        return '<button class="pad" type="button" data-fx="' + esc(id) + '">' + esc(FX_LABEL[id] || id) + '<small>' + (i + 1) + '</small></button>';
      }).join('');
    }
    var rate = p && d.rate_id === p.id ? d.rate : 1;
    [].forEach.call(document.querySelectorAll('#rateSeg button'), function (b) {
      b.classList.toggle('on', +b.getAttribute('data-rate') === rate); b.disabled = !p;
    });
    if (!fxDragging && Date.now() - fxSentAt > 1500) { $('#fxVol').value = d.fxv; $('#fxVolOut').textContent = d.fxv; }
    if (!xfDragging && Date.now() - xfSentAt > 1500) $('#xfIn').value = d.xf || 0;
    var b = d.b;
    setHtml($('#deckNow'), b ? '<div class="song' + (b.on ? '' : ' deck-off') + '">' + thumbLink(b) + '<div class="song-main"><div class="song-title">' + esc(b.title || 'שיר מיוטיוב') + '</div>' +
      '<div class="song-meta">' + (b.on ? '<span class="tag is-play">מתנגן בדק B</span>' : '<span class="tag">עצור</span>') + '</div></div>' +
      '<div class="song-actions">' + btn(b.on ? 'is-ghost' : 'is-good', 'deck-on', b.on ? 0 : 1, b.on ? 'עצירה' : 'ניגון') +
      btn('is-ghost', 'deck-seek', -10, '10-') + btn('is-ghost', 'deck-seek', 10, '10+') + btn('is-bad', 'deck-clear', 0, 'ניקוי', 'בטוח?') + '</div></div>'
      : '<p class="empty" style="margin:0">דק B ריק. מדביקים קישור ולוחצים "טעינה לדק B".</p>');
  }
  function fxHit(id) {
    var pad = document.querySelector('.pad[data-fx="' + id + '"]');
    if (pad) { pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit'); setTimeout(function () { pad.classList.remove('hit'); }, 180); }
    dj('/fx', { id: id }).then(function (j) { if (!j.ok) fail(j); }, function () { toast('אין חיבור לשרת.'); });
  }
  $('#pads').addEventListener('click', function (e) { var b = e.target.closest('[data-fx]'); if (b) fxHit(b.getAttribute('data-fx')); });
  document.addEventListener('keydown', function (e) {
    if (!signedIn || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName)) return;
    var n = +e.key; if (!(n >= 1 && n <= 8)) return;
    var pad = document.querySelectorAll('.pad')[n - 1]; if (pad) { e.preventDefault(); fxHit(pad.getAttribute('data-fx')); }
  });
  $('#rateSeg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-rate]'); if (!b || b.disabled) return;
    var r = +b.getAttribute('data-rate');
    act('/rate', { rate: r }, r === 1 ? 'מהירות רגילה' : 'מהירות ' + r);
  });
  function parseTime(t) {
    t = String(t || '').trim(); if (!t) return null;
    var m = t.match(/^(\d+):([0-5]?\d)$/); if (m) return +m[1] * 60 + +m[2];
    return /^\d+$/.test(t) ? +t : null;
  }
  $('#jumpForm').addEventListener('submit', function (e) {
    e.preventDefault(); var to = parseTime($('#jumpAt').value);
    if (to == null) { toast('כותבים זמן כמו 1:05'); return; }
    act('/seek', { to: to }, 'קפצנו ל-' + mmss(to)).then(function (j) { if (j && j.ok) $('#jumpAt').value = ''; });
  });
  $('#deckForm').addEventListener('submit', function (e) {
    e.preventDefault(); var u = $('#deckUrl').value.trim(); if (!u) return;
    var b = $('#deckBtn'); b.disabled = true;
    act('/deck', { url: u }, 'נטען לדק B').then(function (j) { b.disabled = false; if (j && j.ok) $('#deckUrl').value = ''; });
  });
  var fxTimer = 0, xfTimer = 0;
  $('#fxVol').addEventListener('input', function () {
    $('#fxVolOut').textContent = this.value; fxSentAt = Date.now(); clearTimeout(fxTimer); var v = +this.value;
    fxTimer = setTimeout(function () { fxSentAt = Date.now(); dj('/fxvol', { v: v }); }, 250);
  });
  $('#xfIn').addEventListener('input', function () {
    xfSentAt = Date.now(); clearTimeout(xfTimer); var v = +this.value;
    xfTimer = setTimeout(function () { xfSentAt = Date.now(); dj('/deck', { xf: v }); }, 120);
  });
  $('#fxVol').addEventListener('pointerdown', function () { fxDragging = true; });
  $('#xfIn').addEventListener('pointerdown', function () { xfDragging = true; });
  window.addEventListener('pointerup', function () { fxDragging = false; xfDragging = false; });

  // ───── פעולות ─────
  function act(path, body, okText) {
    return dj(path, body).then(function (j) {
      if (j.ok) { if (okText) toast(okText); } else fail(j);
      return refresh().then(function () { return j; });
    }).catch(function () { toast('אין חיבור לשרת.'); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act'), id = +b.getAttribute('data-id'), k = a + ':' + id;
    if (a === 'seek') { act('/seek', { by: +b.getAttribute('data-by') }); return; }
    if ({ skip: 1, remove: 1, reject: 1, fade: 1, 'deck-clear': 1 }[a] && !sure(k)) {
      confirming[k] = Date.now();
      if (a === 'fade') { b.textContent = 'בטוח? לחצו שוב'; setTimeout(function () { b.textContent = 'מעבר רך לשיר הבא'; }, 6000); return; }
      render(state); setTimeout(function () { if (state) render(state); }, 6100); return;
    }
    delete confirming[k];
    if (a === 'fade') { b.textContent = 'מעבר רך לשיר הבא'; act('/fade', { ms: 4000 }, 'השיר יורד בהדרגה…'); return; }
    if (a === 'deck-on') { act('/deck', { on: !!id }, id ? 'דק B מתנגן' : 'דק B נעצר'); return; }
    if (a === 'deck-seek') { act('/deck', { seek: id }); return; }
    if (a === 'deck-clear') { act('/deck', { clear: true }, 'דק B נוקה'); return; }
    b.disabled = true;
    if (a === 'approve') act('/decide', { id: id, action: 'approve' }, 'אושר. השיר נכנס לתור');
    else if (a === 'reject') act('/decide', { id: id, action: 'reject' }, 'בוטל');
    else if (a === 'skip') act('/skip', { id: id }, 'דילגנו. השיר הבא מתחיל');
    else if (a === 'remove') act('/remove', { id: id }, 'הוצא מהתור');
    else if (a === 'top') act('/top', { id: id }, 'עכשיו הוא הבא בתור');
  });
  $('#runSw').addEventListener('change', function () { act('/settings', { hold: !this.checked }, this.checked ? 'התור מתנגן' : 'התור מושהה'); });
  var volTimer = 0;
  $('#volIn').addEventListener('input', function () {
    $('#volOut').textContent = this.value; volSentAt = Date.now();
    clearTimeout(volTimer); var v = +this.value;
    volTimer = setTimeout(function () { volSentAt = Date.now(); dj('/settings', { vol: v }); }, 250);
  });
  $('#volIn').addEventListener('pointerdown', function () { volDragging = true; });
  window.addEventListener('pointerup', function () { volDragging = false; });
  $('#addForm').addEventListener('submit', function (e) {
    e.preventDefault(); var u = $('#addUrl').value.trim(); if (!u) return;
    var b = $('#addBtn'); b.disabled = true;
    act('/add', { url: u }).then(function (j) { b.disabled = false; if (j && j.ok) { $('#addUrl').value = ''; toast('נכנס לתור' + (j.title ? ': ' + j.title : '')); } });
  });

  // ───── רענון כל 2.5 שניות כשהדף פתוח ─────
  var timer = 0;
  function refresh() {
    clearTimeout(timer);
    if (!signedIn) return Promise.resolve();
    return dj('/state').then(function (j) {
      if (!j.ok) {
        if (j.error === 'login') { GMAuth.logout(); showScreen('login'); loginMsg('צריך להתחבר שוב עם קיק.'); }
        else if (j.error === 'not-dj') { start(); }
        return;
      }
      render(j);
    }).catch(function () { $('#playerText').textContent = 'אין חיבור לשרת…'; }).then(schedule);
  }
  function schedule() { clearTimeout(timer); if (signedIn && !document.hidden) timer = setTimeout(refresh, 2500); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); else clearTimeout(timer); });
  start();
})();
