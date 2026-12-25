/* ============================================================
   מונה הכניסות: כל דף אומר לשרת "נכנסו לכאן". רק מספרים: בלי שם, בלי כתובת ובלי שום פרט על מי שנכנס.
   כניסה אחת = מישהו שפתח את האתר. רענון ומעבר בין דפים הם אותה כניסה, עד שעוברת חצי שעה בלי האתר.
   GalGM עצמו לא נספר. את המספרים רואה רק הוא, בדף המודים (mods-visits.js).
   ============================================================ */
(function () {
  'use strict';
  if (window.top !== window.self) return;
  // ספירה נפרדת רק ל-GALGAIM, ל-1V1 (הארקייד והקרב) ול-LIVE ZONE. כל שאר הדפים = site: נכנסים רק לסך הכול
  var page = { zone: 'zone', arcade: 'duel', duel: 'duel', aim: 'aim' }[(location.pathname.split('/').pop() || '').replace(/\.html$/, '')] || 'site';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var URL_ = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/auth/visit';
  var KEY = 'gmVisit', GAP = 30 * 60000;
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function isGal() { var u = read('gmUser'); return !!u && u.role === 'owner' && !u.super; }

  // הביקור הנוכחי: s = מתי התחיל, t = מתי היה כאן לאחרונה, p = באילו דפים כבר נספר
  function current(now) {
    var v = read(KEY);
    return v && Array.isArray(v.p) && v.s <= v.t && v.t <= now + 60000 && now - v.t < GAP ? v : null;
  }
  function count() {
    if (isGal()) return;
    var now = Date.now(), v = current(now), isNew = !v;
    if (!v) v = { s: now, t: now, p: [] };
    var first = v.p.indexOf(page) < 0;
    if (first) v.p.push(page);
    v.t = now;
    // דפדפן שלא נותן לשמור: מי שהגיע מדף אחר של האתר הוא לא כניסה חדשה
    if (!save(v) && document.referrer.indexOf(location.origin + '/') === 0) isNew = false;
    try {
      fetch(URL_, { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ page: page, isNew: isNew, first: first, ago: Math.max(0, now - v.s) }) }).catch(function () {});
    } catch (e) {}
  }
  // מי שמשחק שעה באותו דף ואז עובר דף הוא עדיין באותה כניסה
  function still() { var now = Date.now(), v = read(KEY); if (counted && v && Array.isArray(v.p)) { v.t = now; save(v); } }
  var counted = false;
  function start() { if (counted || document.visibilityState === 'hidden') return; counted = true; count(); }
  start();                                                          // לשונית שנפתחה ברקע נספרת רק כשמסתכלים עליה
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') still(); else start(); });
  window.addEventListener('pagehide', still);
})();
