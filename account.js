/* ============================================================
   כפתור "התחברות עם קיק" בפס העליון של דף הבית.
   מתחברים פעם אחת, וזה נשמר לכל הדפים: בקשת שיר, דף המודים ו-GALGAIM (שם השיא עובר לחשבון לבד).
   מחובר: תמונה + שם. לחיצה פותחת תפריט קטן: הדפים, דף המודים (רק למודים ול-GalGM), יציאה, ויציאה מכל המכשירים.
   ============================================================ */
(function () {
  'use strict';
  var box = document.getElementById('kickAccount');
  if (!box || !window.GMAuth) return;

  var KICK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2h6v6h2V6h2V4h2V2h6v6h-2v2h-2v4h2v2h2v6h-6v-2h-2v-2h-2v-2H9v6H3z"/></svg>';
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function paintOut() {
    box.innerHTML = '<button class="acct-btn" type="button" id="acctLogin">' + KICK_SVG + '<span>התחברות עם קיק</span></button>';
    document.getElementById('acctLogin').addEventListener('click', function () { GMAuth.login(); });
  }

  function paintIn(u) {
    var staff = u.role === 'owner' || u.role === 'mod';
    var src = GMAuth.pic(u.pic), pic = src ? '<img src="' + esc(src) + '" alt="" referrerpolicy="no-referrer">' : '<i>' + esc(u.name.charAt(0).toUpperCase()) + '</i>';
    box.innerHTML =
      '<button class="acct-btn is-in" type="button" id="acctMe" aria-haspopup="true" aria-expanded="false">' + pic + '<span>' + esc(u.name) + '</span></button>' +
      '<div class="acct-menu" id="acctMenu" role="menu" hidden>' +
        '<a role="menuitem" href="zone.html">LIVE ZONE</a>' +
        '<a role="menuitem" href="songs.html">לבחור שיר</a>' +
        (staff ? '<a role="menuitem" href="mods.html">דף המודים</a>' : '') +
        (u.dj || (u.role === 'owner' && !u.super) ? '<a role="menuitem" href="dj.html" style="color:#b98cff;font-weight:800;letter-spacing:.04em">DJ PANEL</a>' : '') +   // רק BenM570 ו-GalGM
        '<a role="menuitem" href="aim.html">GALGAIM</a>' +
        '<a role="menuitem" href="arcade.html">1V1 ארקייד</a>' +
        '<button role="menuitem" type="button" id="acctOut">יציאה</button>' +
        '<button role="menuitem" type="button" id="acctAll" style="opacity:.62">יציאה מכל המכשירים</button>' +
      '</div>';
    var btn = document.getElementById('acctMe'), menu = document.getElementById('acctMenu');
    function setOpen(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); setOpen(menu.hidden); });
    shut = function () { if (menu.isConnected) setOpen(false); };
    document.getElementById('acctOut').addEventListener('click', function () { GMAuth.logout(); });
    // מכל המכשירים: שתי לחיצות, כדי שזה לא יקרה בטעות
    var all = document.getElementById('acctAll'), sure = 0;
    all.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!sure) { all.textContent = 'בטוח? לחיצה נוספת'; all.style.opacity = 1; sure = setTimeout(function () { sure = 0; all.textContent = 'יציאה מכל המכשירים'; all.style.opacity = '.62'; }, 5000); return; }
      clearTimeout(sure); GMAuth.logout(true).then(function () { toast('יצאתם מכל המכשירים'); });
    });
  }
  var shut = function () {};
  document.addEventListener('click', function (e) { if (!box.contains(e.target)) shut(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  document.addEventListener('gm:logout', paintOut);

  function toast(text) {
    var t = document.createElement('div');
    t.className = 'acct-toast'; t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 30);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 400); }, 3500);
  }

  // מציגים מיד את השם האחרון שידוע, ואז בודקים מול השרת
  var cached = GMAuth.session() && GMAuth.cached();
  if (cached && cached.name) paintIn(cached); else paintOut();
  if (GMAuth.session()) {
    GMAuth.me().then(function (u) {
      if (u) { paintIn(u); if (GMAuth.result === 'ok') toast('התחברתם בתור ' + u.name); }
      else paintOut();
    });
  }
  if (GMAuth.resultText()) toast(GMAuth.resultText());
})();
