/* ============================================================
   כניסה עם קיק, משותף לכל הדפים (songs.html, mods.html, aim.html).
   הכפתור שולח לשרת (Worker), השרת שולח לקיק, וקיק מחזיר לכאן עם "כרטיס כניסה" בסוף הכתובת (אחרי #).
   הכרטיס נשמר בדפדפן (gmSession), והסוד של אפליקציית קיק אף פעם לא מגיע לאתר.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var BASE = LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev';
  var KEY = 'gmSession', USER_KEY = 'gmUser';
  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }

  // חזרה מקיק: ‎#gm_session=…‎ או ‎#gm_login=failed‎. מנקים את הכתובת מיד, כדי שהכרטיס לא יישאר בהיסטוריה.
  var result = '', storeResult = '';
  (function readHash() {
    var h = location.hash || '';
    var m = h.match(/gm_session=([0-9a-f]{64})/);
    var e = h.match(/gm_login=([a-z]+)/);
    var st = h.match(/gm_store=([a-z]+)/); if (st) storeResult = st[1];
    if (!m && !e) return;
    if (m) { store(KEY, m[1]); store(USER_KEY, null); result = 'ok'; }
    else result = e[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (x) { location.hash = ''; }
  })();

  function post(path, body) {
    return fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  var mePromise = null;

  window.GMAuth = {
    base: BASE,
    // מה קרה בחזרה מקיק: 'ok', 'cancel', 'failed', 'expired', או ריק
    result: result,
    store: storeResult,     // 'ok' / 'wrong' אחרי חיבור החנות
    session: function () { var s = store(KEY); return /^[0-9a-f]{64}$/.test(s || '') ? s : ''; },
    // השם האחרון שידוע (להצגה מהירה לפני שהשרת עונה)
    cached: function () { try { return JSON.parse(store(USER_KEY) || 'null'); } catch (e) { return null; } },
    login: function () {
      location.href = BASE + '/auth/kick/start?ret=' + encodeURIComponent(location.origin + location.pathname);
    },
    // מי מחובר: { name, pic, role } או null. role: owner / mod / viewer
    me: function (force) {
      var s = this.session();
      if (!s) return Promise.resolve(null);
      if (mePromise && !force) return mePromise;
      mePromise = post('/auth/me', { session: s }).then(function (j) {
        if (j && j.ok) { store(USER_KEY, JSON.stringify(j.user)); return j.user; }
        if (j && j.error === 'login') { store(KEY, null); store(USER_KEY, null); }
        return null;
      }).catch(function () { return window.GMAuth.cached(); });
      return mePromise;
    },
    logout: function () {
      var s = this.session();
      store(KEY, null); store(USER_KEY, null); mePromise = null;
      return s ? post('/auth/logout', { session: s }).catch(function () {}) : Promise.resolve();
    },
    // ההודעה לצופה אחרי חזרה מקיק
    resultText: function () {
      return { cancel: 'הכניסה בוטלה.', failed: 'הכניסה עם קיק לא הצליחה. נסו שוב.', expired: 'הכניסה לקחה יותר מדי זמן. נסו שוב.' }[result] || '';
    },
  };
})();
