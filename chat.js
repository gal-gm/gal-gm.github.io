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
  var range = 'week', timer = 0;
  var WORD = { week: 'השבוע', month: 'החודש', all: 'עד היום' };

  function pic(p) {
    return /^https:\/\//.test(p.pic || '') ? '<span class="ct-pic" style="background-image:url(\'' + esc(p.pic) + '\')"></span>'
      : '<span class="ct-pic">' + esc(String(p.name || '?').charAt(0).toUpperCase()) + '</span>';
  }
  function note(t) { var n = $('#note'); n.hidden = !t; n.textContent = t || ''; }
  function render(j) {
    var top = j.top || [];
    $('#sum').innerHTML = top.length ? '<b>' + num(j.total) + '</b> הודעות ' + WORD[j.range] + ' מ-<b>' + num(j.people) + '</b> צופים' : '';
    note(top.length ? '' : 'עוד אין הודעות ' + WORD[j.range] + '. כותבים בצ\'אט בזמן הלייב ונכנסים לטבלה.');
    $('#podium').innerHTML = top.slice(0, 3).map(function (p, i) {
      return '<div class="ct-p is-' + (i + 1) + '" style="--d:' + (i * 80) + '"><span class="ct-rank" aria-hidden="true">' + (i + 1) + '</span>' + pic(p) +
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
      .then(function () { timer = setTimeout(load, 30000); });
  }
  document.querySelector('.ct-tabs').addEventListener('click', function (e) {
    var t = e.target.closest('[data-range]'); if (!t || t.dataset.range === range) return;
    range = t.dataset.range;
    [].forEach.call(document.querySelectorAll('.ct-tab'), function (b) { var on = b === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    load();
  });
  load();
})();
