/* quran-plus.js — مزايا القراءة، وكل ميزة ليها إعداد من زر ⚙️:
   كمّل القراءة من آخر موضع، علامات على الآيات، بحث في القرآن كله، خطة ختمة بورد يومي وتذكير،
   حجم وخط المصحف، الوضع الليلي، هدف للسبحة. بيشتغل فوق app.js وscript.js من غير ما يغيّرهم. */
(function () {
  'use strict';
  if (typeof quranData === 'undefined' || typeof surahInfo === 'undefined' || !window.Kit) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var NS = Kit.id + ':', esc = Kit.esc, G = Kit.get;
  var db = {
    get: function (k, d) { try { var v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set: function (k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (_) {} }
  };
  var SUR = Object.keys(surahInfo).map(Number).filter(function (n) { return Array.isArray(quranData[n]) && quranData[n].length; }).sort(function (a, b) { return a - b; });
  var starts = {}, TOTAL = 0; SUR.forEach(function (n) { starts[n] = TOTAL; TOTAL += quranData[n].length; });
  var toG = function (s, a) { return starts[s] + (a - 1); };
  var fromG = function (g) { g = Math.max(0, Math.min(TOTAL - 1, g)); for (var i = SUR.length - 1; i >= 0; i--) if (starts[SUR[i]] <= g) return { s: SUR[i], a: g - starts[SUR[i]] + 1 }; return { s: SUR[0], a: 1 }; };
  var sName = function (n) { return (surahInfo[n] || {}).name || ('سورة ' + n); };
  var where = function (p) { return sName(p.s) + '، آية ' + ar(p.a); };
  var dayStr = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var daysBetween = function (a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); };
  var ar = arN;

  var okPos = function (p) { return !!p && !!surahInfo[+p.s] && +p.a >= 1 && +p.a <= (quranData[+p.s] || []).length; };
  var last = db.get('last', null); if (last) last = okPos(last) ? { s: +last.s, a: +last.a, at: +last.at || 0 } : null;           // {s,a,at}
  var marks = db.get('marks', []); marks = (Array.isArray(marks) ? marks : []).filter(okPos).map(function (m) { return { s: +m.s, a: +m.a, at: +m.at || 0 }; });     // [{s,a,at}]
  var khatma = db.get('khatma', null);       // {days,start,pos,log:{day:n},count}
  if (khatma) { khatma.days = Math.max(1, +khatma.days || 30); khatma.pos = Math.max(0, Math.min(TOTAL, +khatma.pos || 0)); khatma.log = khatma.log || {}; if (!/^\d{4}-\d\d-\d\d$/.test(khatma.start)) khatma.start = dayStr(); }
  var khatmaCount = +db.get('khatmaCount', 0) || 0;
  var pendingJump = null, curSurah = null, saveT = null;

  /* ---------- الإعدادات ---------- */
  // نص المصحف هنا بترميز مجمع الملك فهد، وفيه التنوين المتتابع برموز ترسمها الخطوط العادية بشكل خاطئ (ضمة مقلوبة أو مربع).
  // الخطان هنا نسختان مفتوحتان من Amiri Quran وScheherazade New ضُبط فيهما شكل هذه الرموز. النص نفسه لم يتغيّر.
  var FONTS = { sch: "'Mushaf Wadih'" };
  function css(vars) { var st = document.documentElement.style; Object.keys(vars).forEach(function (k) { if (vars[k] == null) st.removeProperty(k); else st.setProperty(k, vars[k]); }); }
  Kit.define({
    title: 'الإعدادات',
    look: { theme: { type: 'attr', attr: 'data-theme', default: 'auto', metaDark: '#0F1826' } },
    groups: [
      { id: 'read', title: 'القراءة', items: [
        { key: 'ayahSize', type: 'range', label: 'حجم خط الآيات', min: 20, max: 52, step: 2, unit: 'px', default: 32, apply: function (v) { css({ '--qp-ayah-size': (+v === 32 ? null : (+v || 32) + 'px') }); } },
        { key: 'ayahGap', type: 'select', label: 'المسافة بين السطور', default: 'normal', options: [['tight', 'مضغوطة'], ['normal', 'عادية'], ['wide', 'واسعة']], apply: function (v) { css({ '--qp-ayah-lh': v === 'tight' ? '1.8' : v === 'wide' ? '2.7' : null }); } },
        { key: 'ayahFont', type: 'select', label: 'خط المصحف', hint: 'الواضح أعرض وأسهل لضعاف النظر', default: 'site', options: [['site', 'أميري القرآني'], ['sch', 'الواضح']],
          apply: function (v) { css({ '--qp-ayah-font': FONTS[v] || null }); } },
        { key: 'resume', type: 'toggle', label: 'تذكّر آخر موضع قراءة', hint: 'يظهر «أكمل القراءة» في أول الصفحة', default: true, apply: function () { paintHome(); } },
        { key: 'ayahTools', type: 'toggle', label: 'أزرار التشغيل والعلامة والمشاركة في عرض «آية آية»', default: true, apply: function (v) { document.documentElement.classList.toggle('qp-no-tools', v === false); } },
        { key: 'gsearch', type: 'toggle', label: 'البحث في آيات القرآن كله', default: true, apply: function () { paintHome(); } }
      ] },
      { id: 'khatma', title: 'الختمة', hint: 'خطة لختم القرآن بورد يومي', items: [
        { key: 'khatmaOn', type: 'toggle', label: 'خطة الختمة في الصفحة الرئيسية', default: true, apply: function () { paintHome(); } },
        { key: 'khatmaDays', type: 'select', label: 'مدة الختمة الجديدة', default: '30', options: [['7', 'أسبوع'], ['30', 'شهر (٣٠ يومًا)'], ['60', 'شهرين'], ['90', '٣ أشهر'], ['180', '٦ أشهر'], ['365', 'سنة']], showIf: function (g) { return g('khatmaOn'); } },
        { key: 'khatmaRemind', type: 'toggle', label: 'ذكّرني بورد اليوم', hint: 'يعمل والموقع مفتوح فقط', default: false, guard: function (v) { return v ? Kit.askNotify() : true; }, showIf: function (g) { return g('khatmaOn'); } },
        { key: 'khatmaTime', type: 'time', label: 'وقت التذكير', default: '20:00', showIf: function (g) { return g('khatmaOn') && g('khatmaRemind'); } }
      ] },
      { id: 'tasbih', title: 'السبحة', items: [
        { key: 'tasbihTarget', type: 'select', label: 'الهدف', hint: 'تنبيه كلما بلغت العدد', default: '0', options: [['0', 'بلا هدف'], ['33', '٣٣'], ['100', '١٠٠'], ['1000', '١٠٠٠']] },
        { key: 'tasbihVibrate', type: 'toggle', label: 'اهتزاز خفيف مع كل تسبيحة', default: false },
        { key: 'tasbihSound', type: 'toggle', label: 'صوت عند الوصول للهدف', default: true },
        { key: 'tasbihToday', type: 'toggle', label: 'عدّاد «اليوم»', default: true, apply: function () { paintTasbih(); } }
      ] }
    ],
    install: true,
    data: { keys: [new RegExp('^' + Kit.id.replace(/[^\w-]/g, '') + ':'), 'istighfarCount'], resetLabel: 'مسح العلامات والختمة وآخر موضع' }
  });

  /* ---------- بحث في كل الآيات ---------- */
  var INDEX = null;
  var DIAC = /[\u064B-\u065F\u06D6-\u06ED\u0640\u200C-\u200F]/g;
  function norm(s, daggerToAlef) {
    s = String(s); if (daggerToAlef) s = s.replace(/و\u0670/g, 'ا').replace(/\u0640?\u0670/g, 'ا');
    s = s.replace(/\u0670/g, '').replace(DIAC, '');
    return s.replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  }
  var skel = function (n) { return n.replace(/ا/g, ''); };   // الرسم العثماني بيحذف ألفات كتير (الكتٰب، العٰلمين) — فبنقارن من غير الألفات كمان
  function buildIndex() {
    if (INDEX) return INDEX; INDEX = [];
    SUR.forEach(function (n) { quranData[n].forEach(function (v) { var t = String(v.text || ''), n1 = norm(t, false); INDEX.push({ s: n, a: +v.verse, t: t, n1: n1, n2: norm(t, true), n3: skel(n1) }); }); });
    return INDEX;
  }
  function searchAll(q, limit) {
    var n = norm(q, false); if (n.length < 2) return { rows: [], total: 0 };
    var k = skel(n), useSkel = k.length >= 3, exact = [], loose = [];
    buildIndex().forEach(function (x) { if (x.n1.indexOf(n) >= 0 || x.n2.indexOf(n) >= 0) exact.push(x); else if (useSkel && x.n3.indexOf(k) >= 0) loose.push(x); });
    var all = exact.concat(loose);
    return { rows: all.slice(0, limit || 60), total: all.length };
  }

  /* ---------- الختمة ---------- */
  function quota() { return khatma ? Math.ceil(TOTAL / khatma.days) : 0; }
  function wird() { if (!khatma) return null; var from = khatma.pos, to = Math.min(TOTAL, from + quota()) - 1; return { from: fromG(from), to: fromG(to), n: to - from + 1 }; }
  function startKhatma() { khatma = { days: +G('khatmaDays') || 30, start: dayStr(), pos: 0, log: {} }; db.set('khatma', khatma); paintHome(); Kit.toast('بدأت الختمة — ورد اليوم ' + ar(quota()) + ' آية', 'ok'); }
  function doneWird() {
    if (!khatma) return; var w = wird(), t = dayStr();
    khatma.pos = Math.min(TOTAL, khatma.pos + w.n); khatma.log[t] = (khatma.log[t] || 0) + w.n;
    if (khatma.pos >= TOTAL) { khatmaCount++; db.set('khatmaCount', khatmaCount); khatma.done = t; Kit.toast('ختمت القرآن، تقبّل الله منك', 'ok', 6000); }
    else Kit.toast('أحسنت، سُجّل ورد اليوم', 'ok');
    db.set('khatma', khatma); paintHome();
  }
  function khatmaStatus() {
    var el = daysBetween(khatma.start, dayStr()), expected = Math.min(TOTAL, quota() * (el + 1)), diff = Math.ceil((expected - khatma.pos) / quota());
    var doneToday = !!khatma.log[dayStr()], left = Math.max(0, khatma.days - el - 1);
    return { doneToday: doneToday, behind: doneToday ? Math.max(0, diff) : Math.max(0, diff - 1), pct: Math.round(khatma.pos / TOTAL * 100), left: left, el: el };
  }
  function khatmaCard() {
    if (!G('khatmaOn')) return '';
    if (!khatma || khatma.done) return '<div class="qp-card qp-kh"><div class="qp-kh-h">الختمة' + (khatmaCount ? ' <span class="qp-pill">ختمت ' + ar(khatmaCount) + ' مرة</span>' : '') + '</div>' +
      (khatma && khatma.done ? '<p>ختمت القرآن، تقبّل الله منك.</p>' : '<p>اختم القرآن بورد يومي ثابت، ويحسب لك الموقع الورد ويتذكّر أين وصلت.</p>') +
      '<div class="qp-row"><select id="qp-kh-days" aria-label="مدة الختمة">' + [['7', 'أسبوع'], ['30', 'شهر'], ['60', 'شهرين'], ['90', '٣ أشهر'], ['180', '٦ أشهر'], ['365', 'سنة']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === String(G('khatmaDays')) ? ' selected' : '') + '>في ' + o[1] + '</option>'; }).join('') + '</select><button type="button" class="qp-btn" data-qp="kh-start">ابدأ ختمة</button></div></div>';
    var w = wird(), st = khatmaStatus();
    return '<div class="qp-card qp-kh"><div class="qp-kh-h">الختمة <span class="qp-pill">' + ar(st.pct) + '٪</span>' + (st.behind ? '<span class="qp-pill warn">الأوراد المتأخرة: ' + ar(st.behind) + '</span>' : '<span class="qp-pill ok">على الموعد</span>') + '</div>' +
      '<div class="qp-bar"><i style="width:' + (khatma.pos / TOTAL * 100) + '%"></i></div>' +
      '<p>' + (st.doneToday ? 'أتممت ورد اليوم. الذي بعده: ' : 'ورد اليوم: ') + '<b>' + esc(where(w.from)) + '</b> إلى <b>' + esc(where(w.to)) + '</b> <span class="qp-mut">(' + ar(w.n) + ' آية)</span></p>' +
      '<div class="qp-row"><button type="button" class="qp-btn" data-qp="kh-open">افتح الورد</button><button type="button" class="qp-btn ghost" data-qp="kh-done">' + (st.doneToday ? 'قرأت وردًا آخر' : 'قرأته') + '</button><button type="button" class="qp-link" data-qp="kh-reset">إلغاء الختمة</button></div></div>';
  }

  /* ---------- الصفحة الرئيسية لقسم القرآن ---------- */
  function paintHome() {
    var sec = document.getElementById('quran'); if (!sec || sec.querySelector('.surah-display')) return;
    var cards = sec.querySelector('.surah-cards-container'); if (!cards) return;
    var home = document.getElementById('qp-home'); if (!home) { home = document.createElement('div'); home.id = 'qp-home'; cards.parentNode.insertBefore(home, cards); }
    var h = '';
    if (G('resume') && last && surahInfo[last.s]) h += '<button type="button" class="qp-card qp-resume" data-qp="resume"><span>أكمل القراءة</span><b>' + esc(where(last)) + '</b></button>';
    h += khatmaCard();
    if (G('gsearch')) h += '<div class="qp-card qp-gs"><input type="search" id="qp-gsearch" placeholder="ابحث في آيات القرآن كله… (مثال: الصابرين)" aria-label="بحث في الآيات" autocomplete="off"><div id="qp-gresults" aria-live="polite"></div></div>';
    if (marks.length) h += '<details class="qp-card qp-marks"' + (db.get('marksOpen', false) ? ' open' : '') + '><summary>علاماتي <span class="qp-pill">' + ar(marks.length) + '</span></summary><div class="qp-mlist">' +
      marks.slice().sort(function (a, b) { return b.at - a.at; }).map(function (m) { var v = (quranData[m.s] || [])[m.a - 1]; return '<div class="qp-m"><button type="button" class="qp-mgo" data-qp="go" data-s="' + m.s + '" data-a="' + m.a + '"><b>' + esc(where(m)) + '</b><span>' + esc(v ? String(v.text).slice(0, 90) + (String(v.text).length > 90 ? '…' : '') : '') + '</span></button><button type="button" class="qp-mx" data-qp="unmark" data-s="' + m.s + '" data-a="' + m.a + '" aria-label="حذف العلامة">' + icon('close') + '</button></div>'; }).join('') + '</div></details>';
    var keep = document.getElementById('qp-gsearch'), kv = keep ? keep.value : '', hadFocus = keep && document.activeElement === keep;
    home.innerHTML = h;
    var gs = document.getElementById('qp-gsearch');
    if (gs) { gs.value = kv; if (kv) drawResults(kv); if (hadFocus) gs.focus(); var t; gs.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { drawResults(gs.value); }, 220); }); }
    var md = home.querySelector('.qp-marks'); if (md) md.addEventListener('toggle', function () { db.set('marksOpen', md.open); });
  }
  function drawResults(q) {
    var box = document.getElementById('qp-gresults'); if (!box) return;
    q = String(q || '').trim(); if (norm(q, false).length < 2) { box.innerHTML = q ? '<p class="qp-mut">اكتب حرفين على الأقل</p>' : ''; return; }
    var r = searchAll(q, 60);
    box.innerHTML = r.total ? '<p class="qp-mut">' + ar(r.total) + ' آية' + (r.total > r.rows.length ? ' — يظهر أول ' + ar(r.rows.length) : '') + '</p>' + r.rows.map(function (x) { return '<button type="button" class="qp-res" data-qp="go" data-s="' + x.s + '" data-a="' + x.a + '"><b>' + esc(sName(x.s)) + ' ' + ar(x.a) + '</b><span>' + esc(x.t.length > 150 ? x.t.slice(0, 150) + '…' : x.t) + '</span></button>'; }).join('') : '<p class="qp-mut">لا توجد نتائج لـ «' + esc(q) + '»</p>';
  }
  function go(s, a) { pendingJump = { s: +s, a: +a }; showSurah(String(s)); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-qp]'); if (!b) return;
    var act = b.dataset.qp;
    if (act === 'resume' && last) go(last.s, last.a);
    else if (act === 'go') go(b.dataset.s, b.dataset.a);
    else if (act === 'unmark') { toggleMark(+b.dataset.s, +b.dataset.a); paintHome(); }
    else if (act === 'kh-start') { var sel = document.getElementById('qp-kh-days'); if (sel) Kit.set('khatmaDays', sel.value, { quiet: true }); startKhatma(); }
    else if (act === 'kh-open') { var w = wird(); if (w) go(w.from.s, w.from.a); }
    else if (act === 'kh-done') doneWird();
    else if (act === 'kh-reset') { if (confirm('هل تلغي الختمة الحالية؟ (لن تتأثر العلامات ولا آخر موضع)')) { khatma = null; db.set('khatma', null); paintHome(); } }
    else if (act === 'mark' || act === 'share' || act === 'copy' || act === 'play' || act === 'from') {
      var it = b.closest('.verse-item') || document.getElementById('verse-' + selA), a = it && +it.dataset.ayah; if (!a) return;
      if (act === 'mark') { toggleMark(curSurah, a); paintVerse(it); paintBar(); }
      else if (act === 'share') shareAyah(curSurah, a); else if (act === 'copy') copyAyah(curSurah, a);
      else if (AUDIO) { AUDIO.play(a, act === 'from'); if (act === 'from') closeBar(); }
    }
    else if (act === 'bar-close') closeBar();
    else if (act === 'nav') go(b.dataset.s, 1);
  });

  /* ---------- العلامات والمشاركة ---------- */
  function isMarked(s, a) { return marks.some(function (m) { return m.s === s && m.a === a; }); }
  function toggleMark(s, a) {
    if (isMarked(s, a)) { marks = marks.filter(function (m) { return !(m.s === s && m.a === a); }); Kit.toast('أُزيلت العلامة', 'info'); }
    else { marks.push({ s: s, a: a, at: Date.now() }); Kit.toast('وُضعت علامة على ' + where({ s: s, a: a }), 'ok'); }
    db.set('marks', marks);
  }
  function ayahText(s, a) { var v = (quranData[s] || [])[a - 1]; return v ? '﴿' + v.text + '﴾ [' + sName(s) + ': ' + a + ']' : ''; }
  function copyAyah(s, a) { if (navigator.clipboard) navigator.clipboard.writeText(ayahText(s, a)).then(function () { Kit.toast('نُسخت الآية', 'ok'); }, function () { Kit.toast('منع المتصفح النسخ', 'err'); }); }
  function shareAyah(s, a) {
    var url = location.href.split('#')[0] + '#' + s + ':' + a;
    if (navigator.share) navigator.share({ text: ayahText(s, a), url: url }).catch(function () {}); else copyAyah(s, a);
  }
  function paintVerse(it) { var on = isMarked(curSurah, +it.dataset.ayah), b = it.querySelector('[data-qp=mark]'); it.classList.toggle('qp-marked', on); if (b) { b.innerHTML = icon(on ? 'marked' : 'mark'); b.setAttribute('aria-label', on ? 'أزل العلامة' : 'ضع علامة'); b.setAttribute('aria-pressed', on); } }
  /* شريط الآية المختارة: في العرض المتصل نضغط على الآية فتظهر أدواتها أسفل الشاشة */
  var selA = 0, bar = null;
  function closeBar() { var o = document.querySelector('.verse-item.selected'); if (o) o.classList.remove('selected'); selA = 0; if (bar) bar.hidden = true; }
  function paintBar() {
    if (!selA) return; var on = isMarked(curSurah, selA);
    if (!bar) { bar = document.createElement('div'); bar.className = 'ayah-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'أدوات الآية'); document.body.appendChild(bar); }
    bar.innerHTML = '<b>' + esc(where({ s: curSurah, a: selA })) + '</b><button type="button" class="btn" data-qp="play">' + icon('play') + 'الآية</button><button type="button" class="btn" data-qp="from">' + icon('play') + 'من هنا</button><button type="button" class="btn" data-qp="mark" aria-pressed="' + on + '">' + icon(on ? 'marked' : 'mark') + (on ? 'أزل العلامة' : 'علامة') + '</button><button type="button" class="btn" data-qp="copy">' + icon('copy') + 'نسخ</button><button type="button" class="btn" data-qp="share">' + icon('share') + 'مشاركة</button><button type="button" class="btn x" data-qp="bar-close" aria-label="إغلاق">' + icon('close') + '</button>';
    bar.hidden = false;
  }
  function pick(it) { var a = +it.dataset.ayah, same = a === selA; closeBar(); if (same) return; selA = a; it.classList.add('selected'); paintBar(); }

  /* ---------- صفحة السورة ---------- */
  function afterShow(n) {
    n = +n; curSurah = n;
    var disp = $('#quran .surah-display'); if (!disp) return;
    var items = disp.querySelectorAll('.verse-item');
    closeBar();
    Array.prototype.forEach.call(items, function (it) {
      var tools = document.createElement('div'); tools.className = 'qp-tools';
      tools.innerHTML = '<button type="button" data-qp="play" aria-label="تشغيل الآية">' + icon('play') + '</button><button type="button" data-qp="mark"></button><button type="button" data-qp="copy" aria-label="نسخ الآية">' + icon('copy') + '</button><button type="button" data-qp="share" aria-label="مشاركة الآية">' + icon('share') + '</button>';
      it.appendChild(tools); paintVerse(it);
    });
    var cont = disp.querySelector('.verses-container');
    cont.addEventListener('click', function (e) { if (e.target.closest('.qp-tools')) return; var it = e.target.closest('.verse-item'); if (it && !String(window.getSelection())) pick(it); });
    cont.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('verse-item')) { e.preventDefault(); pick(e.target); if (bar && !bar.hidden) bar.querySelector('button').focus(); } });
    // السابقة / التالية
    var i = SUR.indexOf(n), nav = document.createElement('div'); nav.className = 'qp-surnav';
    nav.innerHTML = (i > 0 ? '<button type="button" class="qp-btn ghost" data-qp="nav" data-s="' + SUR[i - 1] + '">السابقة: ' + esc(sName(SUR[i - 1])) + '</button>' : '<span></span>') + (i < SUR.length - 1 ? '<button type="button" class="qp-btn" data-qp="nav" data-s="' + SUR[i + 1] + '">التالية: ' + esc(sName(SUR[i + 1])) + '</button>' : '<span></span>');
    disp.appendChild(nav);
    var jump = pendingJump && pendingJump.s === n ? pendingJump.a : null; pendingJump = null;
    if (jump && jump > 1) setTimeout(function () { var el = document.getElementById('verse-' + jump); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('qp-flash'); setTimeout(function () { el.classList.remove('qp-flash'); }, 2600); } }, 60);
    if (G('resume')) { last = { s: n, a: jump || 1, at: Date.now() }; db.set('last', last); }
  }
  function trackScroll() {
    if (!G('resume') || !curSurah) return; var disp = $('#quran .surah-display'); if (!disp || !disp.offsetParent) return;
    clearTimeout(saveT); saveT = setTimeout(function () {
      var items = disp.querySelectorAll('.verse-item'), mid = window.innerHeight * 0.4, best = null;
      for (var i = 0; i < items.length; i++) { var r = items[i].getBoundingClientRect(); if (r.bottom > 60) { best = items[i]; if (r.top > mid) break; if (r.bottom >= mid) break; } }
      if (best) { last = { s: curSurah, a: +best.dataset.ayah || 1, at: Date.now() }; db.set('last', last); }
    }, 400);
  }
  window.addEventListener('scroll', trackScroll, { passive: true });

  /* ---------- السبحة ---------- */
  var tb = db.get('tasbih', { day: '', n: 0 }), prevCount = null;
  function paintTasbih() {
    var c = document.getElementById('istighfar-counter'); if (!c) return;
    var el = document.getElementById('qp-tasbih-today');
    if (!G('tasbihToday')) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'qp-tasbih-today'; c.insertAdjacentElement('afterend', el); }
    var t = +G('tasbihTarget') || 0, cur = +c.dataset.n || 0;
    el.innerHTML = 'اليوم: <b>' + ar(tb.day === dayStr() ? tb.n : 0) + '</b>' + (t ? ' · الهدف ' + ar(t) + ' <span class="qp-mut">(باقي ' + ar(t - (cur % t)) + ')</span>' : '');
  }
  function watchTasbih() {
    var c = document.getElementById('istighfar-counter'); if (!c || !window.MutationObserver) return;
    prevCount = +c.dataset.n || 0;
    new MutationObserver(function () {
      var now = +c.dataset.n || 0, d = now - prevCount; prevCount = now;
      if (d > 0 && d < 50) {
        var t = dayStr(); if (tb.day !== t) tb = { day: t, n: 0 }; tb.n += d; db.set('tasbih', tb);
        if (G('tasbihVibrate') && navigator.vibrate) navigator.vibrate(12);
        var target = +G('tasbihTarget') || 0;
        if (target && now % target === 0) { if (navigator.vibrate) navigator.vibrate([180, 80, 180]); if (G('tasbihSound')) { Kit.beep(880, 180); setTimeout(function () { Kit.beep(1175, 260); }, 190); } Kit.toast('ما شاء الله، بلغت ' + ar(now) + '', 'ok'); }
      }
      paintTasbih();
    }).observe(c, { childList: true, characterData: true, subtree: true });
    paintTasbih();
  }
  Kit.on('tasbihTarget', paintTasbih);

  /* ---------- تذكير الورد ---------- */
  function remindTick() {
    if (!G('khatmaOn') || !G('khatmaRemind') || !khatma || khatma.done) return;
    var t = dayStr(); if (khatma.log[t] || db.get('reminded', '') === t) return;
    var hm = String(G('khatmaTime') || '20:00').split(':'), now = new Date();
    if (now.getHours() * 60 + now.getMinutes() < (+hm[0]) * 60 + (+hm[1] || 0)) return;
    db.set('reminded', t); var w = wird();
    Kit.notify({ title: 'ورد اليوم', body: 'من ' + where(w.from) + ' إلى ' + where(w.to), tag: 'khatma-' + t });
  }

  /* ---------- ربط ---------- */
  var _show = window.showSurah, _home = window.setupQuranDisplay;
  window.showSurah = function (n) { _show(n); try { afterShow(n); } catch (e) { if (window.console) console.warn('[quran-plus]', e); } };
  window.setupQuranDisplay = function () { closeBar(); curSurah = null; _home(); try { paintHome(); } catch (e) { if (window.console) console.warn('[quran-plus]', e); } };
  document.addEventListener('DOMContentLoaded', function () { watchTasbih(); paintHome(); remindTick(); setInterval(remindTick, 60000); });
  Kit.attach('#settingsBtn');
  Kit.pwa('sw.js');
  window.QuranPlus = { go: go, closeBar: closeBar, search: searchAll, khatma: function () { return khatma; }, wird: wird, last: function () { return last; }, total: TOTAL, norm: norm };
})();
