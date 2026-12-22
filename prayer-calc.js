/* prayer-calc.js — حساب مواقيت الصلاة واتجاه القبلة على الجهاز نفسه (بدون إنترنت).
   المعادلات: موضع الشمس من Meeus (Astronomical Algorithms, 2nd ed., ch. 22–25)، وزوايا الفجر والعشاء
   المعلنة لكل طريقة حساب بنفس أرقام AlAdhan. الناتج لحظة زمنية مطلقة (UTC) ثم تُعرض بتوقيت المدينة عبر Intl،
   فالتوقيت الصيفي يُحسب من قاعدة المناطق الزمنية في الجهاز وليس من فرق ثابت. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.PrayerCalc = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var R = Math.PI / 180, KAABA = [21.4225, 39.8262];
  var sin = function (d) { return Math.sin(d * R); }, cos = function (d) { return Math.cos(d * R); }, tan = function (d) { return Math.tan(d * R); };
  var fix = function (a, b) { return a - b * Math.floor(a / b); };

  /* الطريقة: زاوية الفجر، زاوية العشاء أو دقائق بعد المغرب، دقائق تُضاف للمغرب */
  var METHODS = {
    1: { f: 18, i: 18 }, 2: { f: 15, i: 15 }, 3: { f: 18, i: 17 }, 4: { f: 18.5, im: 90, ramadan: 120 }, 5: { f: 19.5, i: 17.5 },
    8: { f: 19.5, im: 90 }, 9: { f: 18, i: 17.5 }, 10: { f: 18, im: 90 }, 11: { f: 20, i: 18 }, 12: { f: 12, i: 12 }, 13: { f: 18, i: 17 },
    14: { f: 16, i: 15 }, 16: { f: 18.2, i: 18.2 }, 17: { f: 20, i: 18 }, 18: { f: 18, i: 18 }, 19: { f: 18, i: 17 }, 20: { f: 20, i: 18 },
    21: { f: 19, i: 17 }, 22: { f: 18, im: 77, mm: 3 }, 23: { f: 18, i: 18, mm: 5 }
  };


  var NAMES = { 1: 'جامعة العلوم الإسلامية، كراتشي', 2: 'الجمعية الإسلامية لأمريكا الشمالية', 3: 'رابطة العالم الإسلامي', 4: 'أم القرى، مكة المكرمة', 5: 'الهيئة المصرية العامة للمساحة', 8: 'منطقة الخليج', 9: 'الكويت', 10: 'قطر',
    11: 'سنغافورة', 12: 'اتحاد المنظمات الإسلامية، فرنسا', 13: 'رئاسة الشؤون الدينية، تركيا', 14: 'الإدارة الدينية لمسلمي روسيا', 15: 'لجنة رؤية الهلال', 16: 'دبي', 17: 'جاكيم، ماليزيا', 18: 'تونس', 19: 'الجزائر', 20: 'وزارة الشؤون الدينية، إندونيسيا', 21: 'المغرب', 22: 'لشبونة، البرتغال', 23: 'الأردن' };

  /* الطريقة الافتراضية لكل بلد. هذا هو المصدر الوحيد: لقائمة المدن وللموقع الحالي وللعناوين.
     الدرجة: 'own'    للبلد طريقة باسمه في AlAdhan (aladhan.com/calculation-methods)
             'region' الاصطلاح العام للمنطقة في جدول PrayTimes (praytimes.org/wiki/Calculation_Methods)، وليس جهة البلد
             'guess'  لا مرجع لهذا البلد: اختيار مؤقت، والموقع يطلب من المستخدم أن يختار طريقة مسجده */
  var BY_ZONE = {}, add = function (method, basis, zones) { zones.split(' ').forEach(function (z) { BY_ZONE[z] = { method: method, basis: basis }; }); };
  add(5, 'own', 'Africa/Cairo'); add(4, 'own', 'Asia/Riyadh'); add(16, 'own', 'Asia/Dubai'); add(9, 'own', 'Asia/Kuwait'); add(10, 'own', 'Asia/Qatar'); add(23, 'own', 'Asia/Amman');
  add(18, 'own', 'Africa/Tunis'); add(19, 'own', 'Africa/Algiers'); add(21, 'own', 'Africa/Casablanca Africa/El_Aaiun'); add(13, 'own', 'Europe/Istanbul Asia/Istanbul Turkey');
  add(11, 'own', 'Asia/Singapore Singapore'); add(17, 'own', 'Asia/Kuala_Lumpur Asia/Kuching'); add(20, 'own', 'Asia/Jakarta Asia/Pontianak Asia/Makassar Asia/Ujung_Pandang Asia/Jayapura'); add(22, 'own', 'Europe/Lisbon Atlantic/Madeira Atlantic/Azores');
  add(14, 'own', 'Europe/Moscow Europe/Kaliningrad Europe/Samara Europe/Saratov Europe/Ulyanovsk Europe/Volgograd Europe/Kirov Europe/Astrakhan Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Barnaul Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Chita Asia/Yakutsk Asia/Khandyga Asia/Vladivostok Asia/Ust-Nera Asia/Magadan Asia/Sakhalin Asia/Srednekolymsk Asia/Kamchatka Asia/Anadyr');
  add(1, 'own', 'Asia/Karachi'); add(1, 'region', 'Asia/Kolkata Asia/Calcutta Asia/Dhaka Asia/Dacca Asia/Kabul');
  add(4, 'region', 'Asia/Aden Asia/Muscat Asia/Bahrain'); add(5, 'region', 'Asia/Damascus');
  add(3, 'region', 'Asia/Tokyo Asia/Seoul Asia/Pyongyang Asia/Shanghai Asia/Urumqi Asia/Hong_Kong Asia/Macau Asia/Taipei Asia/Manila Asia/Bangkok Asia/Ho_Chi_Minh Asia/Saigon Asia/Phnom_Penh Asia/Vientiane');
  // فلسطين غير مذكورة في الجدول: طريقة مصر الأقرب، وفجرها أبكر فهي أحوط للصائم
  add(5, 'guess', 'Asia/Gaza Asia/Hebron Asia/Jerusalem Asia/Tel_Aviv Israel');
  // لبنان: جدول PrayTimes يضعه مع طريقة مصر، والموقع مستقر على رابطة العالم الإسلامي في كل نسخه بقرار صاحبه
  add(3, 'guess', 'Asia/Beirut Asia/Baghdad Asia/Tehran Iran');
  add(5, 'region', 'Indian/Comoro Indian/Mayotte Indian/Antananarivo Indian/Mauritius Indian/Reunion Atlantic/Cape_Verde');
  add(2, 'region', 'America/New_York America/Detroit America/Chicago America/Menominee America/Denver America/Boise America/Phoenix America/Los_Angeles America/Anchorage America/Juneau America/Sitka America/Metlakatla America/Yakutat America/Nome America/Adak Pacific/Honolulu America/Louisville America/Indianapolis ' +
    'America/Toronto America/Montreal America/Nipigon America/Thunder_Bay America/Iqaluit America/Pangnirtung America/Winnipeg America/Rainy_River America/Resolute America/Rankin_Inlet America/Regina America/Swift_Current America/Edmonton America/Yellowknife America/Cambridge_Bay America/Inuvik America/Creston America/Dawson_Creek America/Fort_Nelson America/Vancouver America/Whitehorse America/Dawson America/Halifax America/Glace_Bay America/Moncton America/Goose_Bay America/Blanc-Sablon America/St_Johns America/Atikokan America/Coral_Harbour');
  function methodForZone(tz) {
    tz = String(tz || '');
    return BY_ZONE[tz] || (/^Africa\//.test(tz) ? { method: 5, basis: 'region' } : /^(US|Canada|America\/(Indiana|Kentucky|North_Dakota))\//.test(tz) ? { method: 2, basis: 'region' }
      : /^(Europe\/|Atlantic\/(Reykjavik|Faroe|Canary))/.test(tz) ? { method: 3, basis: 'region' } : { method: 3, basis: 'guess' });
  }

  /* ميل الشمس (بالدرجات) ومعادلة الزمن (بالساعات) عند يوم يولياني */
  function sun(jd) {
    var T = (jd - 2451545) / 36525;
    var L0 = fix(280.46646 + T * (36000.76983 + T * 0.0003032), 360);
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var C = (1.914602 - T * (0.004817 + 0.000014 * T)) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
    var om = 125.04 - 1934.136 * T, lam = L0 + C - 0.00569 - 0.00478 * sin(om);
    var eps = 23.439291 - T * (0.0130042 + T * (0.00000016 - 0.000000504 * T)) + 0.00256 * cos(om);
    var ra = fix(Math.atan2(cos(eps) * sin(lam), cos(lam)) / R, 360), dec = Math.asin(sin(eps) * sin(lam)) / R;
    var app = 0.0057183 - (-0.00478 * sin(om)) * cos(eps);           // زيغ + ترنّح
    var eq = fix(L0 - app - ra + 180, 360) - 180;
    return { dec: dec, eq: eq / 15 };
  }
  function julian(y, m, d) { return Date.UTC(y, m - 1, d) / 864e5 + 2440587.5; }

  /* وقت الظهر الشمسي بالساعات UTC من بداية اليوم المدني */
  function noon(jd0, lon) { var t = 12 - lon / 15; for (var k = 0; k < 3; k++) t = 12 - lon / 15 - sun(jd0 + t / 24).eq; return t; }
  /* الوقت الذي تكون فيه الشمس على ارتفاع alt (بالدرجات) قبل الظهر (dir=-1) أو بعده (+1)، أو null إن لم تصل إليه */
  function atAltitude(jd0, lat, lon, alt, dir) {
    var n = noon(jd0, lon), t = n + dir * 6;
    for (var k = 0; k < 6; k++) {
      var s = sun(jd0 + t / 24);
      var c = (sin(alt) - sin(lat) * sin(s.dec)) / (cos(lat) * cos(s.dec));
      if (!(c >= -1 && c <= 1)) return null;
      t = 12 - lon / 15 - s.eq + dir * Math.acos(c) / R / 15;
    }
    return t;
  }

  /* opt: {lat, lon, y, m, d, method, school: 0|1, tune: {Fajr..}, ramadan: bool}
     يرجع {Imsak, Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha} لحظات بالمللي ثانية (مقرّبة لأقرب دقيقة)، أو null في مناطق لا تشرق فيها الشمس أو لا تغرب ذلك اليوم.
     adjusted = true إذا استُخدمت قاعدة خطوط العرض العالية (الليل × الزاوية ÷ ٦٠). */
  function times(opt) {
    var M = METHODS[opt.method] || METHODS[3], jd0 = julian(opt.y, opt.m, opt.d), base = Date.UTC(opt.y, opt.m - 1, opt.d), lat = +opt.lat, lon = +opt.lon, tn = opt.tune || {}, adj = false;
    if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
    var H = -0.833, dh = noon(jd0, lon), rise = atAltitude(jd0, lat, lon, H, -1), set = atAltitude(jd0, lat, lon, H, 1);
    if (rise === null || set === null) return null;
    var night = 24 - (set - rise);                                    // نفس تعريف الليل في PrayTimes / AlAdhan
    var fajr = atAltitude(jd0, lat, lon, -M.f, -1), minF = rise - night * M.f / 60;
    if (fajr === null || fajr < minF) { fajr = minF; adj = true; }
    var factor = opt.school ? 2 : 1;
    // ظل الزوال بميل الشمس وقت الظهر، ثم نبحث عن الارتفاع الذي يصير فيه الظل = ظل الزوال + المثل (أو المثلين)
    var asr = atAltitude(jd0, lat, lon, Math.atan(1 / (factor + tan(Math.abs(lat - sun(jd0 + dh / 24).dec)))) / R, 1);
    var mg = set + (M.mm || 0) / 60, isha;
    if (M.im) isha = mg + (opt.ramadan && M.ramadan ? M.ramadan : M.im) / 60;
    else { isha = atAltitude(jd0, lat, lon, -M.i, 1); var maxI = set + night * M.i / 60; if (isha === null || isha > maxI) { isha = maxI; adj = true; } }
    if (asr === null) return null;
    var at = function (h, k) { return Math.round((base + h * 36e5) / 6e4) * 6e4 + (Number(tn[k]) || 0) * 6e4; };
    var o = { Fajr: at(fajr, 'Fajr'), Sunrise: at(rise), Dhuhr: at(dh, 'Dhuhr'), Asr: at(asr, 'Asr'), Maghrib: at(mg, 'Maghrib'), Isha: at(isha, 'Isha') };
    o.Imsak = o.Fajr - 6e5; o.adjusted = adj;
    return o;
  }

  /* أجزاء التاريخ والوقت لحظةً ما في منطقة زمنية */
  var FM = {};
  function parts(ms, tz) {
    var f = FM[tz] || (FM[tz] = new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    var o = {}; f.formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = +p.value; });
    return { y: o.year, m: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
  }
  var p2 = function (n) { return String(n).padStart(2, '0'); };
  function hhmm(ms, tz) { var p = parts(ms, tz); return p2(p.h) + ':' + p2(p.mi); }
  /* ساعة حائط في منطقة زمنية ← لحظة مطلقة (تراعي يوم تغيير الساعة) */
  function wallToEpoch(y, m, d, hm, tz) {
    var a = String(hm).slice(0, 5).split(':'), want = Date.UTC(y, m - 1, d, +a[0], +a[1]), t = want;
    for (var k = 0; k < 2; k++) { var p = parts(t, tz); t += want - Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s); }
    return t;
  }
  function dateKey(ms, tz) { var p = parts(ms, tz); return p2(p.d) + '-' + p2(p.m) + '-' + p.y; }
  function hijri(y, m, d) {
    var o = {}; new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(Date.UTC(y, m - 1, d, 12))).forEach(function (p) { o[p.type] = parseInt(p.value, 10); });
    return { d: o.day, m: o.month, y: o.year };
  }

  /* أم القرى: العشاء بعد المغرب بساعتين في رمضان. خدمة AlAdhan ترجعه ٩٠ دقيقة طوال السنة، فنصحّحه إن لم يكن مصحّحًا */
  function fixUmmAlQura(t, method, isRamadan, tune) {
    if (+method !== 4 || !isRamadan) return t;
    var mn = function (s) { var a = String(s).slice(0, 5).split(':'); return a[0] * 60 + +a[1]; }, tn = tune || {};
    var gap = fix(mn(t.Isha) - (Number(tn.Isha) || 0) - mn(t.Maghrib) + (Number(tn.Maghrib) || 0), 1440);
    if (gap > 95) return t;
    var v = (mn(t.Isha) + 30) % 1440, o = {}; Object.keys(t).forEach(function (k) { o[k] = t[k]; });
    o.Isha = p2(Math.floor(v / 60)) + ':' + p2(v % 60); return o;
  }

  function qibla(lat, lon) {
    var dl = KAABA[1] - lon;
    return fix(Math.atan2(sin(dl), cos(lat) * tan(KAABA[0]) - sin(lat) * cos(dl)) / R, 360);
  }
  return { METHODS: METHODS, NAMES: NAMES, methodForZone: methodForZone, times: times, qibla: qibla, parts: parts, wallToEpoch: wallToEpoch, hhmm: hhmm, dateKey: dateKey, hijri: hijri, fixUmmAlQura: fixUmmAlQura, sun: sun, julian: julian };
});
