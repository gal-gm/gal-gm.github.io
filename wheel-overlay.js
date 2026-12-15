/* ============================================================
   גלגל המזל בשכבה של OBS (overlay.html). מקבל את המצב מ-/songs/status (s.wheel) כל 3 שניות.
   מופיע כשהמודים מציגים אותו, כשההצטרפות מהצ'אט פתוחה, או בזמן סיבוב. נעלם לבד אחרי ההכרזה.
   ============================================================ */
(function () {
  'use strict';
  var CSS = [
    '.whx { position: relative; width: 760px; display: flex; flex-direction: column; align-items: center; gap: 14px; opacity: 0; transform: translateY(26px) scale(0.94); transition: opacity .45s ease, transform .6s cubic-bezier(.2,.8,.2,1); font-family: Heebo, system-ui, sans-serif; color: #f5f5f0; direction: rtl; }',
    '.whx.on { opacity: 1; transform: none; }',
    '.whx-title { font-family: Unbounded, Heebo, sans-serif; font-weight: 900; font-size: 40px; letter-spacing: .02em; text-align: center; color: #fff; -webkit-text-stroke: 0; text-shadow: 0 4px 24px rgba(124,58,237,.7); max-width: 740px; line-height: 1.15; }',
    '.whx-title:empty { display: none; }',
    '.whx-join { display: flex; align-items: center; gap: 18px; padding: 16px 24px; border-radius: 26px; background: linear-gradient(135deg, rgba(20,14,38,.92), rgba(40,22,74,.92)); border: 1px solid rgba(168,119,255,.45); box-shadow: 0 18px 50px rgba(0,0,0,.5), 0 0 40px rgba(124,58,237,.35); }',
    '.whx-join[hidden] { display: none; }',
    '.whx-ico { width: 58px; height: 58px; border-radius: 18px; display: grid; place-items: center; background: linear-gradient(140deg, #a877ff, #6d28d9); flex: none; box-shadow: 0 8px 22px rgba(124,58,237,.5); }',
    '.whx-ico svg { width: 32px; height: 32px; fill: #fff; }',
    '.whx-jl { font-weight: 700; font-size: 20px; color: rgba(245,245,240,.75); }',
    '.whx-jw { display: flex; align-items: center; gap: 12px; margin-top: 2px; font-weight: 800; font-size: 26px; }',
    '.whx-word { display: inline-block; padding: 4px 18px; border-radius: 14px; background: #fff; color: #14092b; font-weight: 900; font-size: 30px; direction: ltr; unicode-bidi: isolate; animation: whxPulse 1.6s ease-in-out infinite; }',
    '@keyframes whxPulse { 50% { box-shadow: 0 0 0 8px rgba(255,255,255,.12), 0 0 30px rgba(168,119,255,.8); } }',
    '.whx-count { margin-inline-start: auto; text-align: center; padding-inline-start: 18px; border-inline-start: 1px solid rgba(255,255,255,.14); }',
    '.whx-count b { display: block; font-family: Unbounded, sans-serif; font-size: 34px; line-height: 1; }',
    '.whx-count span { font-size: 15px; color: rgba(245,245,240,.6); font-weight: 700; }',
    '.whx-names { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; min-height: 34px; max-width: 740px; }',
    '.whx-names[hidden] { display: none; }',
    '.whx-name { padding: 5px 14px; border-radius: 99px; background: rgba(168,119,255,.2); border: 1px solid rgba(168,119,255,.4); font-weight: 800; font-size: 17px; direction: ltr; animation: whxIn .5s cubic-bezier(.2,.8,.2,1); }',
    '@keyframes whxIn { from { opacity: 0; transform: translateY(10px) scale(.8); } }',
    '.whx-cv { width: 700px; height: 700px; display: block; }',
    '.whx-cur { min-height: 58px; display: flex; align-items: center; justify-content: center; }',
    '.whx-pill { padding: 10px 30px; border-radius: 99px; background: rgba(12,8,24,.88); border: 1px solid rgba(255,255,255,.16); font-weight: 900; font-size: 30px; unicode-bidi: plaintext; max-width: 720px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.whx-pill.tick { animation: whxTick .12s ease-out; }',
    '@keyframes whxTick { from { transform: scale(1.08); } }',
    '.whx-win { display: flex; flex-direction: column; align-items: center; padding: 14px 40px 18px; border-radius: 26px; background: linear-gradient(135deg, #ffe27a, #f59e0b); color: #1a1000; box-shadow: 0 20px 60px rgba(0,0,0,.5), 0 0 70px rgba(255,190,40,.55); animation: whxWin .7s cubic-bezier(.2,1.4,.3,1); max-width: 740px; }',
    '.whx-win small { font-family: Unbounded, sans-serif; font-weight: 900; font-size: 15px; letter-spacing: .16em; }',
    '.whx-win b { font-size: 46px; font-weight: 900; line-height: 1.1; unicode-bidi: plaintext; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 680px; }',
    '@keyframes whxWin { from { opacity: 0; transform: scale(.6) translateY(20px); } }',
  ].join('\n');
  var CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 6v2h2V9H7zm4 0v2h2V9h-2zm4 0v2h2V9h-2z"/></svg>';

  var box, view, el = {}, lastSpin = null, first = true, shownNames = {}, lay = null, demoOn = false, hideT = 0, curT = 0, mode = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function build() {
    var slot = document.getElementById('slot-wheel'); if (!slot) return false;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    slot.innerHTML = '<div class="whx" id="whx"><div class="whx-title" id="whxTitle"></div>' +
      '<div class="whx-join" id="whxJoin" data-part="wheel.join" hidden><div class="whx-ico">' + CHAT + '</div><div><div class="whx-jl">רוצים להיכנס לגלגל? כתבו בצ\'אט</div>' +
      '<div class="whx-jw"><span class="whx-word" id="whxWord"></span></div></div><div class="whx-count"><b id="whxN">0</b><span>בגלגל</span></div></div>' +
      '<div class="whx-names" id="whxNames" data-part="wheel.list" hidden></div>' +
      '<canvas class="whx-cv" id="whxCv" width="1400" height="1400"></canvas><div class="whx-cur" id="whxCur"></div></div>';
    box = document.getElementById('whx');
    ['Title', 'Join', 'Word', 'N', 'Names', 'Cv', 'Cur'].forEach(function (k) { el[k] = document.getElementById('whx' + k); });
    view = window.GMWheel.create(el.Cv);
    view.onTick(function (t) {
      if (!view.spinning()) return;
      el.Cur.innerHTML = '<div class="whx-pill tick">' + esc(t) + '</div>';
    });
    view.onDone(function (t) {
      el.Cur.innerHTML = '<div class="whx-win"><small>WINNER</small><b>' + esc(t) + '</b></div>';
    });
    return true;
  }

  function show(on) { if (box) box.classList.toggle('on', on); }

  function joinNames(items) {
    var chat = items.filter(function (i) { return i.kind === 'chat'; }).map(function (i) { return i.t; });
    var recent = chat.slice(-6), h = '';
    recent.forEach(function (n) { h += '<span class="whx-name"' + (shownNames[n] ? ' style="animation:none"' : '') + '>' + esc(n) + '</span>'; });
    var fresh = {}; recent.forEach(function (n) { fresh[n] = 1; });
    shownNames = fresh;
    if (el.Names.__h !== h) { el.Names.__h = h; el.Names.innerHTML = h; }
  }

  // s = s.wheel מהשרת (או null)
  function handle(s, layout) {
    if (!box && !build()) return;
    if (demoOn) return;
    lay = layout || lay;
    var now = s ? s.now : Date.now(), offset = s ? s.now - Date.now() : 0;
    var sp = s && s.spin, active = sp && sp.items && now - sp.at < (s.spin_ms || 9000) + (s.after_ms || 14000);
    if (first) {                                   // נפתחנו באמצע: סיבוב שכבר נגמר לא מתחיל מחדש
      first = false;
      if (sp && sp.id && !(sp.items && now - sp.at < (s.spin_ms || 9000))) lastSpin = sp.id;
    }
    var visible = !!(s && (s.word || s.show || active));
    if (!s || !visible) { show(false); if (view) view.idle(false); return; }
    el.Title.textContent = s.title || '';
    el.Join.hidden = !s.word || (lay && lay.wheel && lay.wheel.join === false);
    if (s.word) { el.Word.textContent = s.word; }
    var items = s.items || [];
    el.N.textContent = items.length;
    el.Names.hidden = !s.word || (lay && lay.wheel && lay.wheel.list === false);
    if (s.word) joinNames(items);
    if (sp && sp.id && sp.id !== lastSpin && sp.items && now - sp.at < (s.spin_ms || 9000) + (s.after_ms || 14000)) {
      lastSpin = sp.id; view.spin(sp, offset, s.spin_ms); el.Cur.innerHTML = '';
      mode = 'spin';
    } else if (!active && mode === 'spin') { view.release(); mode = ''; el.Cur.innerHTML = ''; }
    if (mode !== 'spin') { view.set(items.map(function (i) { return i.t; })); view.idle(true); }
    show(true);
  }

  function demo(on) {
    if (!box && !build()) return;
    demoOn = on;
    if (on) {
      el.Title.textContent = 'על מה מסובבים?';
      el.Join.hidden = false; el.Word.textContent = '!גלגל'; el.N.textContent = '8'; el.Names.hidden = false;
      el.Names.innerHTML = ['viewer_one', 'player_two', 'kick_fan'].map(function (n) { return '<span class="whx-name">' + n + '</span>'; }).join('');
      var demoItems = ['viewer_one', 'player_two', 'kick_fan', 'GalGM', 'אפשרות 5', 'אפשרות 6', 'אפשרות 7', 'אפשרות 8'];
      view.spin({ id: -1, at: Date.now() + 300, items: demoItems, win: 2, off: 0.5 }, 0, 9000);
      el.Cur.innerHTML = ''; mode = 'spin';
      show(true);
    } else { show(false); view.release(); mode = ''; lastSpin = lastSpin; }
  }

  window.GMWheelOverlay = { handle: handle, demo: demo };
})();
