/* ============================================================
   הכי פעילים בצ'אט (chat.html): טבלה ציבורית מהשרת (/chat/top). השבוע / החודש / כל הזמנים.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/chat/top';
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  var range = 'week', timer = 0, shown = '';
  var WORD = { week: 'השבוע', month: 'החודש', all: 'עד היום' };

  function pic(p) {
    var src = GMAuth.pic(p.pic);
    return src ? '<span class="ct-pic" style="background-image:url(\'' + src + '\')"></span>'
      : '<span class="ct-pic">' + esc(String(p.name || '?').charAt(0).toUpperCase()) + '</span>';
  }
  // מדליה מצוירת לשלושת הראשונים, כמו בטבלאות של דף הבית: זהב, כסף וארד
  var COIN = [['#fff1b8', '#ffcf3d', '#d98a08', '#a86400'], ['#ffffff', '#cfd6e4', '#8791a6', '#5f687c'], ['#ffd9b8', '#e29a5f', '#a85a24', '#7c3d12']];
  function medal(i) {
    var c = COIN[i];
    return '<span class="ct-medal" aria-hidden="true"><svg viewBox="0 0 40 50"><defs><linearGradient id="ctm' + i + '" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="0.45" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient></defs>' +
      '<path class="md-r" d="M7 0h10l7 18h-9z"/><path class="md-r is-2" d="M33 0H23l-7 18h9z"/><circle cx="20" cy="33" r="16" fill="url(#ctm' + i + ')"/><circle cx="20" cy="33" r="12.2" fill="none" stroke="' + c[3] + '" stroke-opacity="0.45" stroke-width="1.6"/>' +
      '<path fill="' + c[3] + '" d="M20 24.6l2.5 5.2 5.7.8-4.15 4 1 5.7L20 37.600l-5.050 2.700 1-5.700-4.150-4 5.700-.800z"/></svg></span>';
  }
  function note(t) { var n = $('#note'); n.hidden = !t; n.textContent = t || ''; }
  function render(j) {
    var top = j.top || [], sig = JSON.stringify([j.range, top, j.total, j.people]);
    if (sig === shown) return;                     // כלום לא השתנה: לא מציירים שוב
    shown = sig;
    $('#sum').innerHTML = top.length ? '<b>' + num(j.total) + '</b> הודעות ' + WORD[j.range] + ' מ-<b>' + num(j.people) + '</b> צופים' : '';
    note(top.length ? '' : 'עוד אין הודעות ' + WORD[j.range] + '. כותבים בצ\'אט בזמן הלייב ונכנסים לטבלה.');
    $('#podium').innerHTML = top.slice(0, 3).map(function (p, i) {
      return '<div class="ct-p is-' + (i + 1) + '" style="--d:' + (i * 80) + '"><span class="ct-rank" aria-hidden="true">' + (i + 1) + '</span>' + medal(i) + pic(p) +
        '<div class="ct-name">' + esc(p.name) + '</div><div class="ct-n"><b>' + num(p.n) + '</b> הודעות</div></div>';
    }).join('');
    var max = top.length > 3 ? top[3].n : 1;
    $('#list').innerHTML = top.slice(3).map(function (p, i) {
      return '<li class="ct-row" style="--d:' + (i * 40) + ';--w:' + Math.round(p.n / max * 100) + '%"><span class="ct-i">' + (i + 4) + '</span>' + pic(p) +
        '<span class="ct-name">' + esc(p.name) + '</span><span class="ct-n"><b>' + num(p.n) + '</b></span></li>';
    }).join('');
  }
  function load() {
    clearTimeout(timer);
    var want = range;
    fetch(API + '?range=' + want, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (want !== range) return;
      if (j && j.ok) render(j); else note('לא הצלחנו לטעון את הטבלה. נסו שוב עוד רגע.');
    }).catch(function () { note('אין חיבור לשרת. נסו שוב עוד רגע.'); })
      .then(function () { clearTimeout(timer); timer = setTimeout(load, document.hidden ? 120000 : 30000); });
  }
  document.querySelector('.ct-tabs').addEventListener('click', function (e) {
    var t = e.target.closest('[data-range]'); if (!t || t.dataset.range === range) return;
    range = t.dataset.range;
    [].forEach.call(document.querySelectorAll('.ct-tab'), function (b) { var on = b === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    load();
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  load();
})();
