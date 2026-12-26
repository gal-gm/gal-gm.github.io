/* ============================================================
   מונה הכניסות: כל דף אומר לשרת "נכנסו לכאן". המונה עצמו הוא רק מספרים.
   מי שמחובר עם קיק, או שיש לו שם ב-GALGAIM, מופיע גם ברשימה "מי נכנס" (היום ואתמול, ואז נמחק). על כל השאר לא נשמר כלום.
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

  // מי זה, אם יש לו שם באתר: כרטיס הכניסה של קיק, והמספר של השחקן ב-GALGAIM (רק אחרי שבחר שם). את השם עצמו השרת מוצא לבד
  function ident() {
    var s = '', p = read('gmAimPlayer'); try { s = localStorage.getItem('gmSession') || ''; } catch (e) {}
    return { session: /^[0-9a-f]{64}$/.test(s) ? s : '', aim: p && p.name && /^[0-9a-f]{32}$/.test(p.id) ? p.id : '' };
  }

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
    send({ page: page, isNew: isNew, first: first }, v, now);
  }
  var sent = '';      // עם איזה שם כבר דיווחנו מהדף הזה
  function send(b, v, now) {
    var who = ident(); sent = who.session || who.aim;
    b.ago = Math.max(0, now - v.s); b.session = who.session; b.aim = who.aim;
    try {
      fetch(URL_, { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(b) }).catch(function () {});
    } catch (e) {}
  }
  // בחרו שם ב-GALGAIM אחרי שהדף כבר נספר: מוסיפים את השם לאותה כניסה, בלי לספור שוב
  function late() {
    if (!counted || sent || isGal()) return;
    var v = read(KEY); if (!v || !Array.isArray(v.p) || !ident().aim) return;
    send({ page: page, late: true }, v, Date.now());
  }
  // מי שמשחק שעה באותו דף ואז עובר דף הוא עדיין באותה כניסה
  function still() { late(); var now = Date.now(), v = read(KEY); if (counted && v && Array.isArray(v.p)) { v.t = now; save(v); } }
  var counted = false;
  function start() { if (counted || document.visibilityState === 'hidden') return; counted = true; count(); }
  start();                                                          // לשונית שנפתחה ברקע נספרת רק כשמסתכלים עליה
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') still(); else start(); });
  window.addEventListener('pagehide', still);
  if (page === 'aim') setInterval(late, 20000);
})();
