/* ============================================================
   מיקום על המסך (דף המודים): מסך קטן של OBS, ובו גוררים את הפס של השיר, הודעת ה-TTS והתראת GALGAIM.
   כל שינוי נשמר לבד בשרת (/songs/staff/layout), והשכבה overlay.html ב-OBS קוראת אותו כל 3 שניות.
   ============================================================ */
(function () {
  'use strict';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (LOCAL ? location.origin : 'https://galgm-leaderboards.gal-m1521.workers.dev') + '/songs';
  var W = 1920, H = 1080;
  var $ = function (s) { return document.querySelector(s); };
  var ICON = {
    now: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z"/></svg>',
    tts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a3.5 3.5 0 0 0-3.5 3.5v6a3.5 3.5 0 0 0 7 0v-6A3.5 3.5 0 0 0 12 2zM5.5 11h2a4.5 4.5 0 0 0 9 0h2a6.5 6.5 0 0 1-5.5 6.42V21h-2v-3.58A6.5 6.5 0 0 1 5.5 11z"/></svg>',
    aim: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 2h2v3.07A7 7 0 0 1 18.93 11H22v2h-3.07A7 7 0 0 1 13 18.93V22h-2v-3.07A7 7 0 0 1 5.07 13H2v-2h3.07A7 7 0 0 1 11 5.07V2zm1 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>',
  };
  // הגודל של כל דבר בשכבה (בפיקסלים של מסך 1920x1080), כדי שהקופסה כאן תהיה באותו גודל יחסי
  var ITEMS = [
    { k: 'now', name: 'שיר מהצופים', w: 720, h: 124 },
    { k: 'tts', name: 'הודעת TTS', w: 800, h: 104 },
    { k: 'aim', name: 'התראת GALGAIM', w: 760, h: 136 },
  ];
  var lay = null, saveT = 0, drag = null, built = false;

  function toast(t) { var el = $('#toast'); if (!el) return; el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2200); }
  function call(path, body) {
    body = body || {}; body.session = GMAuth.session();
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }

  function build() {
    var h = '<div class="lay-screen" id="layScreen">';
    ITEMS.forEach(function (it) { h += '<div class="lay-box" data-k="' + it.k + '">' + ICON[it.k] + '<span>' + it.name + '</span></div>'; });
    h += '</div><div class="lay-rows">';
    ITEMS.forEach(function (it) {
      h += '<div class="lay-row"><span class="lay-name">' + ICON[it.k] + it.name + '</span>' +
        '<label class="switch"><input type="checkbox" data-on="' + it.k + '">מופיע</label>' +
        '<label class="vol">גודל <input type="range" min="40" max="250" step="5" data-s="' + it.k + '"><output data-so="' + it.k + '"></output></label>' +
        (it.k === 'now' ? '<label class="switch"><input type="checkbox" data-keep="now">נשאר כל השיר</label>' : '') + '</div>';
    });
    h += '</div><div class="lay-actions"><button class="btn" type="button" id="layDemo">דוגמה ב-OBS</button>' +
      '<button class="btn is-ghost is-sm" type="button" id="layReset">החזרה למיקום הרגיל</button><span class="muted small" id="layState"></span></div>';
    $('#layBody').innerHTML = h;
    built = true;
    wire();
  }

  function render() {
    if (!lay) return;
    if (!built) build();
    var scr = $('#layScreen'), k = scr.clientWidth / W;
    ITEMS.forEach(function (it) {
      var p = lay[it.k], box = scr.querySelector('[data-k="' + it.k + '"]');
      box.style.left = (p.x / W * 100) + '%'; box.style.top = (p.y / H * 100) + '%';
      box.style.width = (it.w * p.s * k) + 'px'; box.style.height = (it.h * p.s * k) + 'px';
      box.classList.toggle('is-off', !p.on);
      $('[data-on="' + it.k + '"]').checked = p.on;
      $('[data-s="' + it.k + '"]').value = Math.round(p.s * 100);
      $('[data-so="' + it.k + '"]').textContent = Math.round(p.s * 100) + '%';
    });
    $('[data-keep="now"]').checked = !!lay.now.keep;
  }

  function save() {
    clearTimeout(saveT);
    $('#layState').textContent = 'שומר…';
    saveT = setTimeout(function () {
      call('/staff/layout', { layout: lay }).then(function (j) {
        if (j && j.ok) { lay = j.layout; render(); $('#layState').textContent = 'נשמר. בסטרים זה יתעדכן תוך כמה שניות.'; }
        else $('#layState').textContent = 'לא נשמר. נסו שוב.';
      }).catch(function () { $('#layState').textContent = 'אין חיבור לשרת.'; });
    }, 350);
  }

  function wire() {
    var scr = $('#layScreen');
    scr.addEventListener('pointerdown', function (e) {
      var box = e.target.closest('.lay-box'); if (!box) return;
      e.preventDefault();
      var r = scr.getBoundingClientRect(), p = lay[box.dataset.k];
      drag = { k: box.dataset.k, box: box, dx: e.clientX - (r.left + p.x / W * r.width), dy: e.clientY - (r.top + p.y / H * r.height) };
      box.classList.add('is-drag');
      try { box.setPointerCapture(e.pointerId); } catch (err) {}
    });
    scr.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var r = scr.getBoundingClientRect(), p = lay[drag.k], it = ITEMS.filter(function (x) { return x.k === drag.k; })[0];
      var hw = Math.min(W / 2, it.w * p.s / 2), hh = Math.min(H / 2, it.h * p.s / 2);       // נשאר בתוך המסך
      p.x = Math.round(Math.max(hw, Math.min(W - hw, (e.clientX - drag.dx - r.left) / r.width * W)));
      p.y = Math.round(Math.max(hh, Math.min(H - hh, (e.clientY - drag.dy - r.top) / r.height * H)));
      render();
    });
    function end() { if (!drag) return; drag.box.classList.remove('is-drag'); drag = null; save(); }
    scr.addEventListener('pointerup', end); scr.addEventListener('pointercancel', end);

    $('#layBody').addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset.s) {
        var p = lay[t.dataset.s], it = ITEMS.filter(function (x) { return x.k === t.dataset.s; })[0];
        p.s = (+t.value) / 100;
        var hw = Math.min(W / 2, it.w * p.s / 2), hh = Math.min(H / 2, it.h * p.s / 2);   // נשאר בתוך המסך גם כשגדל
        p.x = Math.round(Math.max(hw, Math.min(W - hw, p.x))); p.y = Math.round(Math.max(hh, Math.min(H - hh, p.y)));
        render(); save();
      }
    });
    $('#layBody').addEventListener('change', function (e) {
      var t = e.target;
      if (t.dataset.on) { lay[t.dataset.on].on = t.checked; render(); save(); }
      if (t.dataset.keep) { lay.now.keep = t.checked; save(); }
    });
    $('#layDemo').addEventListener('click', function () {
      call('/staff/demo', {}).then(function (j) { toast(j && j.ok ? 'מוצג בסטרים ל-15 שניות' : 'לא הצליח'); });
    });
    $('#layReset').addEventListener('click', function () {
      call('/staff/layout', { reset: true }).then(function (j) { if (j && j.ok) { lay = j.layout; render(); toast('חזר למיקום הרגיל'); } });
    });
    window.addEventListener('resize', render);
    $('#layCard').addEventListener('toggle', render);
  }

  function load() {
    if ($('#panel').hidden || !GMAuth.session() || drag || lay) return;
    fetch(API + '/status', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      if (s && s.ok && s.layout && !lay) { lay = s.layout; render(); }
    }).catch(function () {});
  }
  load();
  setInterval(load, 2000);      // עד שנטען פעם אחת (אחרי ההתחברות)
})();
