/* ═══════════════ חנוכייה ═══════════════
   מופיעה רק בחנוכה. בכל יום ב-17:00 (שעון ישראל) נדלק נר נוסף:
   מ-17:00 בערב הראשון – נר אחד, ועד 17:00 בערב השמיני – שמונה נרות. אחרי 17:00 של היום השמיני היא נעלמת עד השנה הבאה.
   התאריך העברי מחושב בדפדפן (לוח השנה העברי של Intl), ואם הדפדפן לא תומך – לפי טבלת התאריכים למטה.
   לבדיקה: ‎?hanukkah=1‎ עד ‎?hanukkah=8‎ בכתובת מציג את הערב המבוקש. */
(function () {
  'use strict';
  var box = document.getElementById('menorah');
  if (!box) return;

  var TZ = 'Asia/Jerusalem', LIGHT_HOUR = 17;
  // הערב של הנר הראשון בכל שנה (גיבוי אם אין לוח עברי בדפדפן)
  var FIRST_EVENING = ['2026-12-04', '2027-12-24', '2028-12-12', '2029-12-01', '2030-12-20', '2031-12-09', '2032-11-27', '2033-12-16', '2034-12-06', '2035-12-25'];
  var ORD = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני'];

  // התאריך והשעה עכשיו בישראל, בלי קשר לאזור הזמן של המבקר
  function israelNow() {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = +x.value; });
    return { day: Date.UTC(p.year, p.month - 1, p.day), hour: p.hour };
  }
  var DAY = 864e5;

  function hebrew(utcDay) {
    try {
      var p = {};
      new Intl.DateTimeFormat('en-US-u-ca-hebrew', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
        .formatToParts(new Date(utcDay + 12 * 36e5)).forEach(function (x) { p[x.type] = x.value; });
      if (+p.year > 5700) return { month: p.month, day: +p.day };
    } catch (e) {}
    return null;
  }

  // כמה נרות דולקים עכשיו (0 = לא חנוכה)
  function candlesNow() {
    var q = /[?&]hanukkah=([1-8])\b/.exec(location.search);
    if (q) return +q[1];
    var now = israelNow();
    // מ-17:00 כבר נחשב היום העברי הבא (הנרות של הערב הזה)
    var d = now.day + (now.hour >= LIGHT_HOUR ? DAY : 0);
    if (hebrew(d)) {
      for (var k = 0; k < 8; k++) {
        var h = hebrew(d - k * DAY);
        if (h && /^Kislev$/i.test(h.month) && h.day === 25) return k + 1;
      }
      return 0;
    }
    for (var i = 0; i < FIRST_EVENING.length; i++) {
      var s = Date.parse(FIRST_EVENING[i] + 'T00:00:00Z'), n = Math.round((d - s) / DAY);
      if (n >= 1 && n <= 8) return n;
    }
    return 0;
  }

  /* ציור: שמונה קנים, השמש באמצע וגבוה יותר. הנרות נוספים מימין לשמאל, כמו שמדליקים */
  var X = [18, 46, 74, 102, 158, 186, 214, 242], SX = 130;   // מרכזי הקנים משמאל לימין, ומרכז השמש
  function flame(x, y, i) {
    return '<g class="mn-flame" style="--fi:' + i + '" transform="translate(' + x + ' ' + y + ')">' +
      '<ellipse class="mn-halo" cx="0" cy="-9" rx="13" ry="16"/>' +
      '<path class="mn-fire" d="M0-22C4-15 7-11 7-6A7 7 0 0 1-7-6C-7-11-4-15 0-22Z"/>' +
      '<path class="mn-core" d="M0-13C2-9.5 3-8 3-5.5A3 3 0 0 1-3-5.5C-3-8-2-9.5 0-13Z"/></g>';
  }
  function draw(n) {
    var s = '<svg viewBox="0 0 260 150" aria-hidden="true" focusable="false">';
    // בסיס, רגל וזרועות
    s += '<g class="mn-body">';
    s += '<path d="M104 146H156L148 136H112Z"/><rect x="126" y="70" width="8" height="68" rx="2"/>';
    [[X[3], X[4], 34], [X[2], X[5], 62], [X[1], X[6], 90], [X[0], X[7], 118]].forEach(function (a) {
      var r = (a[1] - a[0]) / 2;
      s += '<path class="mn-arm" d="M' + a[0] + ' 62A' + r + ' ' + r * 0.62 + ' 0 0 0 ' + a[1] + ' 62"/>';
    });
    // גביעים
    X.forEach(function (x) { s += '<path d="M' + (x - 8) + ' 56H' + (x + 8) + 'L' + (x + 5) + ' 64H' + (x - 5) + 'Z"/>'; });
    s += '<path d="M' + (SX - 9) + ' 34H' + (SX + 9) + 'L' + (SX + 6) + ' 42H' + (SX - 6) + 'Z"/>';
    s += '<rect x="127" y="40" width="6" height="32" rx="2"/>';
    s += '</g>';
    // נרות: n הימניים דולקים
    X.forEach(function (x, i) {
      var lit = i >= 8 - n;
      if (!lit) return;
      var order = 7 - i;                        // הנר הימני הוא הראשון
      s += '<rect class="mn-candle" x="' + (x - 4) + '" y="30" width="8" height="26" rx="2"/>';
      s += flame(x, 29, order + 1);
    });
    // השמש
    s += '<rect class="mn-candle mn-shamash" x="' + (SX - 4.5) + '" y="6" width="9" height="28" rx="2"/>';
    s += flame(SX, 5, 0);
    return s + '</svg>';
  }

  var shown = -1;
  function update() {
    var n = candlesNow();
    if (n === shown) return;
    var grew = shown > 0 && n > shown;
    shown = n;
    if (!n) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = draw(n) +
      '<span class="mn-text"><b>חנוכה שמח</b><span>נר ' + ORD[n] + ' של חנוכה</span></span>';
    box.setAttribute('aria-label', 'חנוכה שמח – נר ' + ORD[n] + ' של חנוכה');
    // הנר החדש נדלק מול העיניים כשהשעה מגיעה ל-17:00 והדף פתוח
    if (grew) box.querySelector('.mn-flame[style="--fi:' + n + '"]').classList.add('is-new');
  }
  update();
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
})();
