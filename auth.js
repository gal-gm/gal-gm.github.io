/* ============================================================
   כניסה עם קיק, משותף לכל הדפים (songs.html, mods.html, aim.html).
   הכפתור שולח לשרת (Worker), השרת שולח לקיק, וקיק מחזיר לכאן עם קוד חד-פעמי בסוף הכתובת (אחרי #).
   הדף מחליף את הקוד ב"כרטיס כניסה" שנשמר בדפדפן (gmSession). הקוד מספיק רק ביחד עם מספר סודי ששמור בדפדפן שבו לחצו על הכפתור,
   ולכן קישור שמישהו שולח לא יכול לחבר אף אחד בשקט לחשבון זר. הסוד של אפליקציית קיק אף פעם לא מגיע לאתר.
   ============================================================ */
(function () {
  'use strict';
  // הדפים לא נפתחים בתוך מסגרת של אתר אחר, כדי שאי אפשר יהיה "להלביש" עליהם כפתורים מזויפים
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = location.href; } catch (e) {} }
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var BASE = LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev';
  var KEY = 'gmSession', USER_KEY = 'gmUser', NONCE = 'gmLogin', DONE = 'gmLoginDone';
  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }

  function post(path, body) {
    return fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  var mePromise = null;

  // לקיק: עם מספר סודי חדש שנשאר בדפדפן הזה
  function startUrl(more) {
    var a = crypto.getRandomValues(new Uint8Array(32)), n = '';
    for (var i = 0; i < a.length; i++) n += ('0' + a[i].toString(16)).slice(-2);
    store(NONCE, n);
    return BASE + '/auth/kick/start?' + (more || '') + 'n=' + n + '&ret=' + encodeURIComponent(location.origin + location.pathname);
  }

  // חזרה מקיק: ‎#gm_code=…‎ או ‎#gm_login=failed‎. מנקים את הכתובת מיד, כדי שכלום לא יישאר בהיסטוריה.
  // אחרי שהקוד הוחלף בכרטיס הדף נטען שוב, כבר מחובר (DONE מעביר לטעינה הבאה מה קרה)
  var result = '', storeResult = '', claiming = false;
  (function readHash() {
    try { var d = JSON.parse(sessionStorage.getItem(DONE) || 'null'); sessionStorage.removeItem(DONE); if (d) { result = d.r || ''; storeResult = d.s || ''; } } catch (x) {}
    var h = location.hash || '', c = h.match(/gm_code=([0-9a-f]{64})/), e = h.match(/gm_login=([a-z]+)/), st = h.match(/gm_store=([a-z]+)/);
    if (!c && !e && !/gm_session=/.test(h)) return;
    if (st) storeResult = st[1];
    if (e) result = e[1]; else if (!c) result = 'expired';                       // כרטיס בכתובת (הדרך הישנה): לא מקבלים, מבקשים להיכנס שוב
    try { history.replaceState(null, '', location.pathname + location.search); } catch (x) { location.hash = ''; }
    if (c) { claiming = true; claim(c[1], storeResult); }
  })();
  window.addEventListener('hashchange', function () { if (/gm_(code|login)=/.test(location.hash)) location.reload(); });      // חזרו מקיק לדף שכבר היה פתוח

  function claim(code, st) {
    var box = document.createElement('div'), css = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;text-align:center;padding:24px;background:#0d0618;color:#fff;font:700 20px/1.5 inherit;direction:rtl';
    box.style.cssText = css; box.setAttribute('role', 'alert'); box.textContent = 'מתחברים…';
    document.documentElement.appendChild(box);
    function done(r) { try { sessionStorage.setItem(DONE, JSON.stringify({ r: r, s: st })); } catch (x) {} location.reload(); }
    function button(text, primary, fn) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (primary ? ' is-kick' : ''); b.textContent = text;
      b.style.cssText = 'margin:6px;min-width:120px;min-height:48px;cursor:pointer'; b.addEventListener('click', fn); return b;
    }
    // הכניסה לא התחילה בדפדפן הזה (למשל קיק נפתח באפליקציה וחזר לכאן, או שמישהו שלח קישור): שואלים קודם
    function ask(name) {
      box.textContent = ''; var q = document.createElement('div'), b = document.createElement('bdi'), p = document.createElement('p');
      b.textContent = name; q.append('להתחבר בתור ', b, '?'); q.style.fontSize = '26px'; p.textContent = 'אם לא אתם התחלתם עכשיו כניסה עם קיק, לחצו "לא".'; p.style.cssText = 'margin:8px 0 18px;font-weight:400;font-size:16px;opacity:.8';
      var w = document.createElement('div'); w.append(q, p, button('כן', true, function () { box.textContent = 'מתחברים…'; send(true); }), button('לא', false, function () { done('cancel'); })); box.appendChild(w);
    }
    function send(yes) {
      post('/auth/claim', { code: code, nonce: store(NONCE) || '', yes: yes }).then(function (j) {
        if (j && j.ok && /^[0-9a-f]{64}$/.test(j.session)) { store(KEY, j.session); store(USER_KEY, null); store(NONCE, null); return done('ok'); }
        if (j && j.error === 'confirm' && !yes) return ask(String(j.name || ''));
        done(j && j.error === 'expired' ? 'expired' : 'failed');
      }).catch(function () { done('failed'); });
    }
    send(false);
  }

  window.GMAuth = {
    base: BASE,
    // מה קרה בחזרה מקיק: 'ok', 'cancel', 'failed', 'expired', או ריק
    result: result,
    store: storeResult,     // 'ok' / 'wrong' אחרי חיבור החנות
    session: function () { var s = store(KEY); return /^[0-9a-f]{64}$/.test(s || '') ? s : ''; },
    // השם האחרון שידוע (להצגה מהירה לפני שהשרת עונה)
    cached: function () { try { return JSON.parse(store(USER_KEY) || 'null'); } catch (e) { return null; } },
    login: function () { location.href = startUrl(); },
    startUrl: startUrl,
    // מי מחובר: { name, pic, role } או null. role: owner / mod / viewer
    me: function (force) {
      if (claiming) return new Promise(function () {});      // הכניסה עוד לא נגמרה, והדף עומד להיטען שוב
      var s = this.session();
      if (!s) return Promise.resolve(null);
      if (mePromise && !force) return mePromise;
      mePromise = post('/auth/me', { session: s }).then(function (j) {
        if (j && j.ok) { store(USER_KEY, JSON.stringify(j.user)); window.GMAuth.sens(); return j.user; }
        if (j && j.error === 'login') { store(KEY, null); store(USER_KEY, null); }
        return null;
      }).catch(function () { return window.GMAuth.cached(); });
      return mePromise;
    },
    /* הרגישות שנבחרה ב-GALGAIM (בדפדפן הזה) נשמרת גם בחשבון, והסנייפר לוקח אותה משם גם בחלון ה-1v1 ובמחשב אחר.
       שולחים רק אם היא השתנתה מאז הפעם האחרונה. הדף של GALGAIM עצמו קורא רק מהדפדפן, כמו תמיד */
    sens: function () {
      var a, u = this.cached(), s = this.session(), was = store('gmAimSent');
      try { a = JSON.parse(store('gmAimFps') || 'null'); } catch (e) {}
      if (!s || !u || !a || !a.game || !(a.sens > 0)) return;
      var sig = u.name + '|' + a.game + '|' + a.sens; if (sig === was) return;
      post('/auth/sens', { session: s, game: a.game, sens: +a.sens, old: !was || was.split('|')[0] !== u.name }).then(function (j) { if (j && j.ok) store('gmAimSent', sig); }).catch(function () {});
    },
    // all = יציאה מכל המכשירים (אם נדמה שמישהו אחר נכנס לחשבון)
    logout: function (all) {
      var s = this.session();
      store(KEY, null); store(USER_KEY, null); mePromise = null;
      document.dispatchEvent(new Event('gm:logout'));
      return s ? post('/auth/logout', { session: s, all: all === true }).catch(function () {}) : Promise.resolve();
    },
    // כתובת תמונה בטוחה לשימוש בתוך style (רק https, בלי תווים ש"יוצאים" מהסוגריים)
    pic: function (u) { try { var x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href.replace(/["'()\\\s<>]/g, function (c) { return '%' + ('0' + c.charCodeAt(0).toString(16)).slice(-2); }) : ''; } catch (e) { return ''; } },
    // ההודעה לצופה אחרי חזרה מקיק
    resultText: function () {
      return { cancel: 'הכניסה בוטלה.', failed: 'הכניסה עם קיק לא הצליחה. נסו שוב.', expired: 'הכניסה לקחה יותר מדי זמן. נסו שוב.' }[result] || '';
    },
  };
})();
