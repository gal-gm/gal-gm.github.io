/* ============================================================
   GalGM · overlay.js – מה השכבה של OBS עושה ומתי: הנגן של השירים (כולל DJ), תור ה-TTS, Jumpscare, התראות GALGAIM,
   ניצחון של צופה, הקרב של ה-1v1 והגלגל של המודים. איך הכרטיסים נראים: overlay-cards.js ו-overlay.css.
   ============================================================ */
(function () {
  'use strict';
  var BASE = 'https://galgm-leaderboards.gal-m1521.workers.dev';
  var LAB = 'http://127.0.0.1:8795';             // Voice Lab (BlueTTS) על אותו מחשב: הקולות "מהמחשב"
  var h = location.hash;
  var a = (h.match(/api=([^&]+)/) || [])[1]; if (a) BASE = decodeURIComponent(a).replace(/\/+$/, '');
  var lb = (h.match(/lab=([^&]+)/) || [])[1]; if (lb) LAB = decodeURIComponent(lb).replace(/\/+$/, '');
  // ‎#only=duel‎: מקור נפרד ב-OBS שמראה רק את ה-1v1 (שמים אותו מתחת להתראות, כדי שההתראות יישארו מעליו).
  // ‎#duel=off‎: השכבה הרגילה בלי ה-1v1 (כשיש מקור נפרד בשבילו).
  var ONLY_DUEL = /[#&]only=duel(&|$)/.test(h), NO_DUEL = /[#&]duel=off(&|$)/.test(h);
  var KEY = '', log = [];
  var C = window.GMCards;                         // איך הכרטיסים נראים וזזים: overlay-cards.js
  function $(id) { return document.getElementById(id); }
  function L(s) { log.push(new Date().toISOString().slice(11, 19) + ' ' + s); if (log.length > 300) log.shift(); window.GM_OVERLAY_LOG = log; if (window.console) console.log('[gm] ' + s); }

  // המסך: 1920x1080, מוקטן/מוגדל לגודל המקור ב-OBS
  function fit() { $('stage').style.transform = 'scale(' + (window.innerWidth / 1920) + ',' + (window.innerHeight / 1080) + ')'; }
  window.addEventListener('resize', fit); fit();

  // ───── המיקום, הפס "מתנגן עכשיו" והדוגמה: /songs/status כל 3 שניות ─────
  var layout = null, demo = false, nowSong = null, firstStatus = true, npTimer = 0;
  // כרטיס שקרוב לקצה (או הודעת TTS ארוכה שגדלה) זז קצת פנימה, כדי שלא ייחתך
  var OUT = { now: 1, tts: 1, aim: 1, pvp: 1 };
  function inside(k) {
    var p = layout && layout[k], el = $('slot-' + k); if (!p || !el || !p.on) return;
    var w = el.offsetWidth * p.s / 2, h2 = el.offsetHeight * p.s / 2, x = p.x, y = p.y;
    if (OUT[k]) { x = Math.max(w, Math.min(1920 - w, x)); y = Math.max(h2, Math.min(1080 - h2, y)); }
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { inside('tts'); }); ro.observe($('slot-tts')); }
  function place(lay) {
    layout = lay;
    ['now', 'tts', 'aim', 'pvp', 'duel', 'wheel'].forEach(function (k) {
      var p = lay[k], el = $('slot-' + k); if (!p || !el) return;
      el.hidden = !p.on; el.style.transform = 'translate(-50%, -50%) scale(' + p.s + ')'; inside(k);
    });
    [].forEach.call(document.querySelectorAll('[data-part]'), function (el) {     // חלקים שכובו ברשימה בדף המודים
      var w = el.getAttribute('data-part').split('.'), p = lay[w[0]];
      el.classList.toggle('part-off', !!p && p[w[1]] === false);
    });
    $('aimMeta').hidden = !!(lay.aim && lay.aim.score === false && lay.aim.mode === false);
  }
  function npShow(song, stay) {
    C.song(song); C.on('np');
    clearTimeout(npTimer); npTimer = 0;
    if (!stay) npTimer = setTimeout(npHide, 9000);
  }
  function npHide() { clearTimeout(npTimer); npTimer = 0; C.off('np'); }
  function keep() { return !layout || !layout.now || layout.now.keep; }
  function status() {
    fetch(BASE + '/songs/status', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      if (!s || !s.ok) return;
      if (s.layout) place(s.layout);
      if (ONLY_DUEL) {
        var dd = s.demo > 0;
        if (dd !== demo) { demo = dd; duelDemo(dd); }
        if (!demo) duelHandle(s.duel || null);
        return;
      }
      if (s.js) jsHandle(s.js);
      if (!NO_DUEL) duelHandle(s.duel || null);
      pvpHandle(s.pvp || null);
      if (window.GMWheelOverlay) window.GMWheelOverlay.handle(s.wheel || null, s.layout);   // גלגל מזל של המודים
      var d = s.demo > 0;
      if (d !== demo) { demo = d; showDemo(d); }
      if (demo) return;
      var n = s.now, id = n ? n.id : null, was = nowSong ? nowSong.id : null;
      if (id && id !== was) { if (!firstStatus || keep()) npShow(n, keep()); }
      else if (!id && was) npHide();
      else if (id && keep() && !$('np').classList.contains('on')) npShow(n, true);     // הדליקו את "להשאיר" באמצע שיר
      else if (id && !keep() && $('np').classList.contains('on') && !npTimer) npTimer = setTimeout(npHide, 9000);   // כיבו אותו באמצע
      nowSong = n; firstStatus = false;
    }).catch(function () {}).then(function () { setTimeout(status, near ? 900 : demo ? 1500 : 3000); });      // לפני קרב בודקים כל שנייה, כדי לתפוס את הסיבוב מההתחלה
  }
  // פס ההתקדמות של השיר (מהנגן שבדף הזה)
  setInterval(function () {
    if (!P || !cur || !started || !P.getCurrentTime || !P.getDuration) return;
    var d = Math.min(P.getDuration() || 0, maxSec + (cur.start || 0)), t = P.getCurrentTime() - (cur.start || 0), len = d - (cur.start || 0);
    if (len > 0) C.bar(t / len, t, len);
  }, 1000);

  // דוגמה: מודים לוחצים בדף המודים, והכל מופיע כאן ל-15 שניות
  // ───── 1v1: כשיש קרב, הגלגל ואחריו המשחק (רק צפייה). נעלם 25 שניות אחרי שהקרב נגמר ─────
  var duelView = null, duelKey = '', duelHideT = 0, duelBoxId = 'duelBox', near = false, vsT = 0, liveC = null, VSS = window.GMVs;      // liveC: הקוד של השכבה לסנייפר בזמן אמת (צופים רגילים רואים 3 שניות באיחור)
  // ברירת מחדל: על כל המסך (layout.duel.full !== false). אפשר לחזור לחלון הקטן מדף המודים
  function duelFullMode() { var lay = layout && layout.duel; return !(lay && lay.full === false); }
  function duelMount(m, noNet) {
    var full = duelFullMode(), id = full ? 'duelFullBox' : 'duelBox', box = $(id), key = id + ':' + m.id + ':' + m.spin_at;
    if (duelView && duelKey === key) return;
    if (duelView) { duelView.destroy(); $(duelBoxId).classList.remove('on'); }
    var lay = layout && layout.duel;
    duelView = window.Duel.mount({ el: box, match: m, role: 'spec', pov: full && m.game === 'sniper' ? 'host' : null, mute: true, big: full ? 1.4 : 1, noNet: noNet, noWheel: !!(lay && lay.wheel === false && !noNet), offset: duelOffset, get tok() { return liveC && liveC.id === m.id ? liveC.c : undefined; }, names: { host: 'GalGM', guest: m.name } });
    duelKey = key; duelBoxId = id; box.classList.add('on'); L('1v1 ' + m.name + ' ' + m.game + (full ? ' (full)' : ''));
    $('duelFull').classList.toggle('on', full); clearTimeout(vsT); if (full && VSS.isOn()) vsT = setTimeout(function () { if (duelKey === key) VSS.open(); }, 650); else VSS.hide();      // המשחק נבנה מאחורי הדלתות, ורק אז הן נפתחות אל הגלגל
  }
  function duelUnmount() {
    var box = $(duelBoxId); box.classList.remove('on'); $('duelFull').classList.remove('on');
    clearTimeout(duelHideT);
    duelHideT = setTimeout(function () { if ($('duelFull').classList.contains('on')) return; VSS.hide(); if (duelView && !box.classList.contains('on')) { duelView.destroy(); duelView = null; duelKey = ''; } }, 600);
  }
  // GalGM אישר: עד שהצופה מוכן והגלגל מסתובב, מסך "GalGM נגד הצופה"
  function duelWait(m) {
    if (duelView) { duelView.destroy(); duelView = null; duelKey = ''; $(duelBoxId).classList.remove('on'); }
    clearTimeout(vsT); $('duelFull').classList.add('on'); VSS.show(m.name, m.state === 'ready');
    if (window.Duel.ghost) window.Duel.ghost(); if (!(layout && layout.duel && layout.duel.wheel === false) && window.DuelWheel && window.DuelWheel.warm) window.DuelWheel.warm();      // התמונות של הגלגל נטענות עכשיו, שיהיו מוכנות כשמסובבים
  }
  var duelOffset = 0, duelDemoOn = false;
  // השעון של המחשב יכול לזוז (פעם זה היה 55 שניות). הגלגל מסתובב לפי שעת השרת, אז לוקחים את השעה האמיתית מהאתר עצמו
  function clockSync() {
    var t0 = Date.now();
    fetch(location.pathname + '?clock=' + t0, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      var d = Date.parse(r.headers.get('Date') || ''), t1 = Date.now();
      if (d && t1 - t0 < 3000) { duelOffset = d + 500 - (t0 + t1) / 2; L('clock offset ' + Math.round(duelOffset / 1000) + 's'); }
    }).catch(function () {});
  }
  clockSync(); setInterval(clockSync, 600000);
  function duelHandle(d) {
    near = !!d && (d.state === 'accepted' || d.state === 'ready' || d.state === 'spun'); if (!window.Duel || duelDemoOn) return;
    var live = d && (d.state === 'spun' || d.state === 'playing' || (d.state === 'done' && Date.now() + duelOffset - (d.ended || 0) < 25000));
    if (live) duelMount(d, false);
    else if (d && (d.state === 'accepted' || d.state === 'ready') && duelFullMode()) duelWait(d);
    else if (duelView || $('duelFull').classList.contains('on')) duelUnmount();
  }
  function duelDemo(on) {
    if (!window.Duel) return;
    duelDemoOn = on;
    if (on) duelMount({ id: 0, name: 'viewer_name', game: 'pong', seed: 7, spin_at: Date.now() + duelOffset, wheel: ['c4', 'aim', 'pong'] }, true);
    else duelUnmount();
  }
  function fakeVoice(sec) { var t0 = performance.now(); return { duration: sec, paused: false, ended: false, get currentTime() { return Math.min(sec, 0.01 + (performance.now() - t0) / 1000); } }; }      // קול מדומה לדוגמה, בלי סאונד
  function showDemo(on) {
    if (on) {
      npShow({ vid: 'kJQP7kiw5Fk', title: 'Luis Fonsi - Despacito ft. Daddy Yankee', name: 'viewer_name' }, true);
      C.bar(0.4, 91, 228);
      if (!ttsCur) { ttsShow({ name: 'viewer_name', voice: 'דוד', text: 'ככה תיראה הודעת TTS בסטרים' }); C.ttsPlay(fakeVoice(4.5)); }
      aimFill({ rank: 1, name: 'player_one', passed: 'GalGM', score: 27310, input: 'mouse' }); C.on('aim');
      pvpFill({ win: 'viewer_one', lose: 'viewer_two', game: 'הוקי אוויר', score: [5, 3] }); C.on('pvp');
      if (!NO_DUEL) duelDemo(true);
      if (window.GMWheelOverlay) window.GMWheelOverlay.demo(true);
    } else {
      npHide(); nowSong = null; firstStatus = false;
      if (!ttsCur) ttsHide();
      if (!aimBusy) C.off('aim');
      setTimeout(aimNext, 800);
      C.off('pvp');
      if (!NO_DUEL) duelDemo(false);
      if (window.GMWheelOverlay) window.GMWheelOverlay.demo(false);
    }
  }

  // ───── המפתח: השורה מ-Custom CSS (OBS מוסיף אותה רגע אחרי שהדף נטען) ─────
  function readKey() {
    var k = (location.hash.match(/key=([^&]+)/) || [])[1];
    if (k) return decodeURIComponent(k);
    return getComputedStyle(document.documentElement).getPropertyValue('--gm-req').trim().replace(/^["']|["']$/g, '');
  }
  function waitKey(n) {
    KEY = readKey();
    if (KEY) { L('key found'); ytLoad(); songPoll(); ttsAsk('poll'); return; }
    if (n > 100) { L('no key: paste the line from the mods page into Custom CSS'); return; }
    setTimeout(function () { waitKey(n + 1); }, 50);
  }

  // ═════ הנגן של השירים (כמו player.html) ═════
  var P = null, ready = false, cur = null, started = false, vol = 60, maxSec = 360, fresh = true;
  var pendingEv = null, doneIds = {}, inflight = false, again = false, pollTimer = 0, lastPosSent = 0, fading = 0, retried = 0;
  function songPoll() {
    clearTimeout(pollTimer);
    if (inflight) { again = true; return; }
    var body = { key: KEY, ev: 'poll', id: cur ? cur.id : 0, fresh: fresh, djn: djn };
    if (cur && started && P && P.getCurrentTime) {
      body.pos = P.getCurrentTime(); body.dur = P.getDuration();
      if (Date.now() - lastPosSent > 10000) { body.ev = 'pos'; lastPosSent = Date.now(); }
    }
    var dq = deckQ; if (dq) body.deck = dq;
    var sent = pendingEv;
    if (sent) { body.ev = sent.ev; body.id = sent.id; body.pos = sent.pos; body.why = sent.why; body.err = sent.err; }
    inflight = true;
    fetch(BASE + '/songs/player', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) { L('songs: ' + j.error); return j.error === 'key' ? 30000 : 5000; }
        if (sent && pendingEv === sent) pendingEv = null;
        if (dq && deckQ === dq) deckQ = null;
        fresh = false; liveC = j.live || null; songHandle(j); deckStart();
        return j.poll || 2000;
      }, function () { return 4000; })
      .then(function (wait) { inflight = false; if (again) { again = false; wait = 0; } pollTimer = setTimeout(songPoll, wait); });
  }
  function songHandle(j) {
    if (j.max_sec) maxSec = j.max_sec;
    if (typeof j.vol === 'number' && j.vol !== vol && !(deckQ && deckQ.vol != null)) { vol = j.vol; applyVols(); }      // נלחץ כפתור והשרת עוד לא יודע: מה שכאן קובע
    if (!!j.intro !== introHold) { introHold = !!j.intro; L(introHold ? 'intro song playing: songs wait' : 'intro song ended: songs continue'); }
    djHandle(j.dj);
    var n = j.now;
    if (n && doneIds[n.id]) n = null;
    if (n && (!cur || cur.id !== n.id)) songPlay(n);
    else if (!n && cur) { L('song stopped from the site'); doneIds[cur.id] = 1; cur = null; fadeOut(800, stopVideo); }
  }
  function ytLoad() {
    window.onYouTubeIframeAPIReady = function () {
      P = new YT.Player('yt', { width: 320, height: 180, playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
        events: { onReady: function () { ready = true; if (cur) songLoad(); }, onStateChange: onState, onError: onError } });
    };
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  function onError(e) {
    L('YouTube error ' + e.data);
    if (cur && (e.data === 5 || e.data === 2) && retried !== cur.id) {
      retried = cur.id; var at = P && P.getCurrentTime ? P.getCurrentTime() : 0;
      setTimeout(function () { if (cur && retried === cur.id) { cur.resume = at; songLoad(); } }, 1500);
      return;
    }
    songFinish('error', e.data);
  }
  function songPlay(n) { cur = n; started = false; L('play #' + n.id + ' ' + n.vid); if (ready) songLoad(); }
  function songLoad() {
    var at = cur.resume && cur.resume > cur.start ? cur.resume : cur.start;
    clearInterval(fading); fading = 0; clearInterval(rising); rising = 0; pausedNow = false;
    P.loadVideoById({ videoId: cur.vid, startSeconds: at || 0 }); P.unMute(); P.setVolume(af > 0 ? 0 : volA());   // פייד: מתחיל בשקט ועולה
  }
  function onState(e) {
    if (!cur) return;
    if (e.data === YT.PlayerState.PLAYING && !started && P.getDuration() > 0) {
      started = true; lastPosSent = Date.now(); applyRate();
      if (af > 0) fadeIn(af * 1000); else P.setVolume(volA());
      applyPause();
      pendingEv = pendingEv || { ev: 'start', id: cur.id, pos: P.getCurrentTime() };
      songPoll();
    } else if (e.data === YT.PlayerState.ENDED) songFinish('ended', '');
  }
  function songFinish(ev, x) {
    if (!cur) return;
    var id = cur.id; doneIds[id] = 1;
    pendingEv = { ev: ev, id: id, pos: P && P.getCurrentTime ? P.getCurrentTime() : 0, why: ev === 'ended' ? x : undefined, err: ev === 'error' ? x : undefined };
    cur = null; started = false; stopVideo(); songPoll();
  }
  function stopVideo() { try { P.stopVideo(); } catch (e) {} if (P && P.setVolume) P.setVolume(volA()); }
  function fadeOut(ms, done) {
    if (!P || !ready || !P.getVolume) { done(); return; }
    clearInterval(fading); clearInterval(rising); rising = 0;
    var v0 = P.getVolume(), t0 = Date.now();
    fading = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / ms); P.setVolume(Math.round(v0 * (1 - k)));
      if (k >= 1) { clearInterval(fading); fading = 0; done(); }
    }, 50);
  }
  function fadeIn(ms) {                          // השיר החדש עולה בהדרגה מ-0 לעוצמה הרגילה
    clearInterval(rising);
    var t0 = Date.now();
    rising = setInterval(function () {
      if (!P || !P.setVolume) { clearInterval(rising); rising = 0; return; }
      var k = Math.min(1, (Date.now() - t0) / ms); P.setVolume(Math.round(volA() * k));
      if (k >= 1) { clearInterval(rising); rising = 0; }
    }, 50);
  }
  setInterval(function () {                     // אורך מקסימלי לשיר, ופייד אוטומטי לפני הסוף
    if (!cur || !started || fading || pausedNow || !P || !P.getCurrentTime) return;
    var c = cur, st = cur.start || 0, t = P.getCurrentTime();
    if (t - st >= maxSec) { fadeOut(2500, function () { if (cur === c) songFinish('ended', 'max'); }); return; }
    if (af > 0 && P.getDuration) {
      var end = Math.min(P.getDuration() || 0, st + maxSec), rate = (P.getPlaybackRate && P.getPlaybackRate()) || 1, left = (end - t) / rate;
      if (end > 0 && left <= af && left > 0.3 && t - st > af) fadeOut(left * 1000, function () { if (cur === c) songFinish('ended', 'fade'); });
    }
  }, 500);

  // ═════ DJ (מדף ה-DJ): פייד בין שירים, קפיצה בשיר, מהירות, מעבר רך, ודק B שמתנגן ביחד עם הראשי (מאשאפ) ═════
  var djn = -1, P2 = null, ready2 = false, bCur = null, bWant = null, djRate = 1, djRateId = 0, xf = 0, af = 5, rising = 0, djPause = 0, pausedNow = false, introHold = false;
  function bLive() {                                                  // דק B באמת מתנגן עכשיו (לא נגמר, לא עצור, לא ריק)
    try { var st = P2 && ready2 && bCur && bCur.on && P2.getPlayerState(); return st === 1 || st === 3; } catch (e) { return false; }
  }
  function gainA() { return xf <= 50 || !bLive() ? 1 : (100 - xf) / 50; }   // קרוספיידר: 0 = רק A, 50 = שניהם מלא, 100 = רק B. בלי דק B מתנגן: A תמיד מלא
  function gainB() { return xf >= 50 ? 1 : xf / 50; }
  function volA() { return Math.round(vol * gainA()); }
  function applyVols() {
    if (P && ready && !fading && !rising && P.setVolume) P.setVolume(volA());
    if (P2 && ready2 && P2.setVolume) P2.setVolume(Math.round(vol * gainB()));
  }
  function applyRate() {
    if (!P || !ready || !P.setPlaybackRate || !cur || !started) return;
    var want = cur.id === djRateId ? djRate : 1;
    if (P.getPlaybackRate && P.getPlaybackRate() !== want) { P.setPlaybackRate(want); L('speed ' + want); }
  }
  function djHandle(d) {
    if (!d) return;
    xf = d.xf || 0; af = d.af == null ? 5 : d.af; if (!(deckQ && deckQ.pause)) djPause = d.pause || 0;
    djRate = d.rate || 1; djRateId = d.rate_id || 0;
    if (!(djn >= 0)) djn = d.seq || 0;                              // תשובה ראשונה: לא מבצעים פקודות ישנות
    else (d.cmds || []).forEach(function (c) { if (c.n > djn) { djn = c.n; djDo(c); } });
    deckB(d.b || null);
    applyRate(); applyVols(); applyPause();
  }
  function applyPause() {                       // עצירה מדף ה-DJ: יורד בשקט ונעצר; "המשך" ממשיך מאותה נקודה ועולה בהדרגה
    if (!P || !ready || !cur || !started) return;
    var want = cur.id === djPause || introHold;   // שיר הפתיח מתנגן: גם השיר מהתור מחכה
    if (want && !pausedNow) {
      pausedNow = true; L('pause');
      fadeOut(400, function () { if (pausedNow) { try { P.pauseVideo(); } catch (e) {} } });
    } else if (!want && pausedNow) {
      pausedNow = false; L('resume');
      try { P.playVideo(); } catch (e) {}
      fadeIn(400);
    }
  }
  function djDo(c) {
    L('dj ' + c.t + ' ' + (c.id || (c.to != null ? c.to : c.by) || ''));
    if (c.t === 'seek' && cur && cur.id === c.song && started && P && P.seekTo) {
      P.seekTo(Math.max(0, c.to != null ? c.to : P.getCurrentTime() + (c.by || 0)), true);
    } else if (c.t === 'fade' && cur && cur.id === c.song && started && !fading) {
      var s = cur; fadeOut(c.ms || 4000, function () { if (cur === s) songFinish('ended', 'dj'); });
    } else if (c.t === 'bseek' && P2 && ready2 && bCur && P2.seekTo) {
      P2.seekTo(Math.max(0, P2.getCurrentTime() + (c.by || 0)), true);
    }
  }
  function makeP2() {
    if (P2 || !window.YT || !YT.Player) return;
    P2 = new YT.Player('yt2', { width: 320, height: 180, playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
      events: {
        onReady: function () { ready2 = true; if (bWant) { var w = bWant; bWant = null; deckB(w); } applyVols(); },
        onError: function (e) { L('deck B YouTube error ' + e.data); },
      } });
  }
  function deckB(b) {
    if (!b) { bWant = null; if (bCur) { L('deck B cleared'); bCur = null; try { P2.stopVideo(); } catch (e) {} } return; }
    if (!ready2) { bWant = b; makeP2(); return; }
    if (!bCur || bCur.n !== b.n) {
      bCur = { n: b.n, on: b.on }; L('deck B ' + b.vid);
      P2.loadVideoById({ videoId: b.vid, startSeconds: b.start || 0 }); P2.unMute(); P2.setVolume(Math.round(vol * gainB()));
      if (!b.on) setTimeout(function () { try { P2.pauseVideo(); } catch (e) {} }, 600);
    } else if (b.on !== bCur.on) {
      bCur.on = b.on;
      if (b.on) P2.playVideo(); else P2.pauseVideo();
    }
  }

  // ═════ Stream Deck: הכפתורים של GalGM (עצור/המשך, שיר הבא, עוצמה, דילוג על TTS) ═════
  // התוסף ל-Stream Deck מאזין רק במחשב הזה. הלחיצה פועלת כאן מיד, והשרת מתעדכן בפנייה הבאה (deck), כדי שגם דף ה-DJ והלוגים יהיו נכונים.
  // מתחברים רק מתוך OBS, ורק אחרי שהשרת קיבל את המפתח של הנגן. בלי התוסף: מנסים שוב מדי פעם, ושום דבר אחר לא משתנה.
  var DECK = 'ws://127.0.0.1:47833', deckWs = null, deckOn = false, deckWait = 3000, deckLast = '', deckN = 0, deckQ = null, deckT = 0;
  function deckStart() {
    if (deckOn || !window.obsstudio || !window.WebSocket) return;
    deckOn = true; deckOpen(); setInterval(deckTell, 500);
  }
  function deckOpen() {
    try { deckWs = new WebSocket(DECK); } catch (e) { return; }
    deckWs.onopen = function () { deckWait = 3000; deckLast = ''; deckN = 0; L('stream deck connected'); deckTell(); };
    deckWs.onmessage = function (e) { var m = null; try { m = JSON.parse(e.data); } catch (x) {} if (m) { deckDo(m); deckN = m.n || 0; deckTell(); } };
    deckWs.onclose = function () { setTimeout(deckOpen, deckWait); deckWait = Math.min(30000, deckWait * 1.6); };
  }
  function deckTell() {                                               // מה מתנגן עכשיו, רק כשמשהו השתנה
    if (!deckWs || deckWs.readyState !== 1) return;
    var st = cur ? cur.start || 0 : 0, len = 0, t = 0;
    if (cur && started && P && P.getCurrentTime) { t = P.getCurrentTime() - st; len = Math.min(P.getDuration() || 0, maxSec + st) - st; }
    var s = JSON.stringify({ t: 'song', n: deckN, id: cur ? cur.id : 0, on: started, paused: !!cur && cur.id === djPause, busy: !!(deckQ && deckQ.skip), tts: ttsCur ? ttsCur.id : 0, vol: vol, p: len > 0 ? Math.round(Math.max(0, Math.min(1, t / len)) * 100) : 0 });
    if (s !== deckLast) { deckLast = s; deckWs.send(s); }
  }
  function deckPut(k, v) { var q = {}, i; for (i in deckQ || {}) q[i] = deckQ[i]; q[k] = v; deckQ = q; }
  function deckDo(m) {
    if (m.c === 'vol') {
      vol = Math.max(0, Math.min(100, Math.round(+m.v || 0))); applyVols(); deckPut('vol', vol);
      clearTimeout(deckT); deckT = setTimeout(songPoll, 250);        // מחזיקים את הכפתור: השרת מקבל רק את המספר האחרון
    } else if (m.c === 'pause' && cur && cur.id === m.id) {
      L('deck ' + (m.on ? 'pause' : 'resume')); djPause = m.on ? cur.id : 0; applyPause(); deckPut('pause', { id: cur.id, on: !!m.on }); songPoll();
    } else if (m.c === 'next' && cur && cur.id === m.id) {
      L('deck next #' + cur.id); deckPut('skip', cur.id); doneIds[cur.id] = 1; cur = null; started = false; fadeOut(300, stopVideo); songPoll();
    } else if (m.c === 'tts' && ttsCur && ttsCur.id === m.id) {
      ttsFinish('skip');                                             // הקול נעצר מיד, והשרת רושם דילוג של GalGM
    }
  }

  // ═════ TTS (כמו tts.html) ═════
  var ttsCur = null, ttsAudio = null, ttsVol = 0.8, ttsTimer = 0, ttsBusy = false, ttsEnds = {};       // ttsEnds: הודעות שכבר נגמרו כאן, ואיך. אם השרת לא שמע (אינטרנט נפל), לא מקריאים אותן שוב
  function ttsShow(m) { C.tts(m); C.on('tts'); }
  function ttsHide() { if (!demo) C.off('tts'); }
  function ttsStop() { if (ttsAudio) { ttsAudio.onended = ttsAudio.onerror = null; ttsAudio.pause(); ttsAudio.src = ''; ttsAudio = null; } }
  function ttsFinish(ev) {
    if (!ttsCur) return;
    var id = ttsCur.id; L('tts ' + ev + ' #' + id); ttsEnds[id] = ev;
    ttsStop(); ttsHide(); ttsCur = null; clearTimeout(ttsTimer);
    setTimeout(function () { ttsAsk(ev, id); }, 700);
  }
  function ttsPlay(m, src, blob) {
    if (ttsCur !== m) return;
    ttsShow(m);
    ttsAudio = new Audio(src); ttsAudio.volume = ttsVol; C.ttsPlay(ttsAudio, blob);
    ttsAudio.onended = function () { ttsFinish('ended'); };
    ttsAudio.onerror = function () { ttsFinish('error'); };
    var p = ttsAudio.play(); if (p && p.catch) p.catch(function (e) { L('tts play failed: ' + e); ttsFinish('error'); });
  }
  function labVoice(vid) { var n = String(vid).slice(6); return n.indexOf('stock-') === 0 ? 'stock:' + n.slice(6) : 'my:' + n; }
  function ttsStart(m) {
    ttsCur = m; L('tts #' + m.id + ' by ' + m.name);
    if (!m.local) return ttsPlay(m, BASE + '/tts/player/audio?id=' + m.id + '&key=' + encodeURIComponent(KEY));
    fetch(LAB + '/api/say', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ voice: labVoice(m.vid), text: m.text }) })
      .then(function (r) { if (!r.ok) throw new Error('Voice Lab ' + r.status); return r.blob(); })
      .then(function (b) { ttsPlay(m, URL.createObjectURL(b), b); })
      .catch(function (e) { L('Voice Lab failed (is it open?): ' + e); if (ttsCur === m) ttsFinish('error'); });
  }
  function ttsAsk(ev, id) {
    clearTimeout(ttsTimer);
    if (ttsBusy) { if (ev && ev !== 'poll') ttsTimer = setTimeout(function () { ttsAsk(ev, id); }, 300); return; }
    ttsBusy = true;
    var sent = id || (ttsCur ? ttsCur.id : 0);
    fetch(BASE + '/tts/player', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ key: KEY, ev: ev || 'poll', id: sent }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        ttsBusy = false;
        if (!j.ok) { L('tts: ' + j.error); ttsTimer = setTimeout(function () { ttsAsk('poll'); }, j.error === 'key' ? 30000 : 5000); return; }
        ttsVol = Math.max(0, Math.min(1, (j.vol || 0) / 100)); if (ttsAudio) ttsAudio.volume = ttsVol;
        if (j.skip && ttsCur && ttsCur.id === sent) { L('tts skipped #' + ttsCur.id); ttsStop(); ttsHide(); ttsCur = null; }
        var end = j.now && !ttsCur && ttsEnds[j.now.id];
        if (end) { ttsTimer = setTimeout(function () { ttsAsk(end, j.now.id); }, 1000); return; }
        if (j.now && !ttsCur) ttsStart(j.now);
        ttsTimer = setTimeout(function () { ttsAsk('poll'); }, j.poll || 2000);
      }).catch(function () { ttsBusy = false; ttsTimer = setTimeout(function () { ttsAsk('poll'); }, 5000); });
  }

  // ═════ Jumpscare: צופה קנה בחנות של קיק, והסאונד מתנגן מיד (רק סאונד, בלי משהו על המסך) ═════
  var jsTop = null, jsQ = [], jsBusy = false, jsVol = 0.7;
  function jsHandle(j) {
    jsVol = Math.max(0, Math.min(1, (+j.vol || 0) / 100));
    if (jsTop === null) { jsTop = j.top || 0; return; }          // נפתחנו עכשיו: לא מנגנים קפיצות ישנות
    (j.list || []).forEach(function (e) { if (e.id > jsTop) { jsQ.push(e); jsTop = e.id; } });
    jsNext();
  }
  function jsNext() {
    if (jsBusy || !jsQ.length) return;
    var e = jsQ.shift(); jsBusy = true; L('jumpscare ' + e.sound + ' by ' + e.name);
    var a = new Audio('sfx/jumpscare/' + encodeURIComponent(e.sound) + '.mp3?v=2'); a.volume = jsVol;
    var done = function () { a.onended = a.onerror = null; setTimeout(function () { jsBusy = false; jsNext(); }, 1500); };
    a.onended = done; a.onerror = done;
    var p = a.play(); if (p && p.catch) p.catch(function (err) { L('jumpscare play failed: ' + err); done(); });
  }

  // ═════ צופה ניצח צופה ב-1v1 (מהארקייד): 8 שניות על המסך, פעם אחת לכל קרב ═════
  var pvpSeen = null, pvpT = 0;
  function pvpFill(e) { C.pvp(e); }
  function pvpHandle(e) {
    if (!e) { if (pvpSeen === null) pvpSeen = 0; return; }
    if (demo) return;
    if (pvpSeen === null) { pvpSeen = e.id; return; }          // מה שכבר היה לפני שהשכבה נפתחה: לא מראים
    if (e.id === pvpSeen) return;
    pvpSeen = e.id; pvpFill(e); L('pvp ' + e.win + ' > ' + e.lose);
    C.on('pvp');
    clearTimeout(pvpT); pvpT = setTimeout(function () { if (!demo) C.off('pvp'); }, 8000);
  }

  // ═════ התראות GALGAIM (כמו aim-alerts/alert.html) ═════
  var aimQ = [], aimBusy = false, aimLast = null;
  function aimFill(e) { C.aim(e); }
  function aimNext() {
    if (aimBusy || !aimQ.length || demo) return;
    var e = aimQ.shift(); aimBusy = true;
    aimFill(e); C.on('aim');
    setTimeout(function () { C.off('aim'); setTimeout(function () { aimBusy = false; aimNext(); }, 700); }, 7000);
  }
  function aimPoll() {
    fetch(BASE + '/aim/events' + (aimLast === null ? '' : '?after=' + aimLast), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) return;
      (j.events || []).forEach(function (e) { aimQ.push(e); });
      aimLast = j.last; aimNext();
    }).catch(function () {}).then(function () { setTimeout(aimPoll, 4000); });
  }

  // מתחילים (בסוף, אחרי שכל המשתנים מוכנים)
  if (ONLY_DUEL) { L('1v1 only'); status(); }
  else { waitKey(0); status(); aimPoll(); setTimeout(C.warm, 600); }
})();
