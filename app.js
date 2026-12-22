/* app.js — نفس الملف في نسخ المصحف الأربع. نص المصحف في script.js، والأذكار في adhkar-data.js، ولا يُعدَّل أي منهما هنا.
   كل قسم يعمل لو كان موجودًا في الصفحة فقط، لذلك يصلح للنسخ التي ليس فيها أذكار أو مواقيت. */
const $q = (s, r) => (r || document).querySelector(s);
const arN = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
};
const ICONS = {
  play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>', pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" stroke="none"/>', stop: '<path d="M6 6h12v12H6z" fill="currentColor" stroke="none"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/>', mark: '<path d="M6 3h12v18l-6-5-6 5z"/>', marked: '<path d="M6 3h12v18l-6-5-6 5z" fill="currentColor"/>', share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v8h14v-8"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M6 15l6-6 6 6"/>', back: '<path d="M9 6l6 6-6 6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

/* ---------- التنقل بين الأقسام: الرابط يفتح نفس القسم، وزر الرجوع يعمل ---------- */
function showSection(id, push) {
  const sec = document.getElementById(id); if (!sec || !sec.classList.contains('section')) return false;
  document.querySelectorAll('.section').forEach(s => s.classList.toggle('active', s === sec));
  document.querySelectorAll('.nav-link').forEach(a => { const on = a.getAttribute('href') === '#' + id; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (id !== 'quran' && window.QuranPlus) QuranPlus.closeBar();
  if (push && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
  return true;
}
function setupNavigation() {
  document.querySelectorAll('.nav-link').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); const id = a.getAttribute('href').slice(1);
    if (id === 'quran' && $q('#quran.active .surah-display')) setupQuranDisplay();
    showSection(id, true); window.scrollTo(0, 0);
  }));
  const go = () => {
    const m = location.hash.match(/^#(\d{1,3})(?::(\d{1,3}))?$/);          // رابط آية: ‎#2:255
    if (m && surahInfo[+m[1]]) { showSection('quran'); if (window.QuranPlus) QuranPlus.go(+m[1], +m[2] || 1); else showSurah(m[1]); return; }
    showSection(location.hash.slice(1) || 'quran');
  };
  window.addEventListener('popstate', go);
  go();
}

/* ---------- فهرس السور ---------- */
let currentSurah = null, AUDIO = null;
function resetReader() {
  if (AUDIO) { AUDIO.stop(); AUDIO = null; }
  document.body.classList.remove('reading-mode'); currentSurah = null;
}
function setupQuranDisplay() {
  resetReader();
  const box = $q('#quran .container'), head = $q('.section-header', box);
  box.innerHTML = ''; box.appendChild(head); head.hidden = false;
  const bar = document.createElement('div'); bar.className = 'surah-search-bar';
  bar.innerHTML = '<input type="search" id="surahSearch" class="search-input" placeholder="اسم السورة أو رقمها" aria-label="ابحث عن سورة" autocomplete="off">';
  const list = document.createElement('div'); list.className = 'surah-cards-container';
  list.innerHTML = Object.keys(surahInfo).map(n => { const s = surahInfo[n]; return `<button type="button" class="surah-card" data-surah="${+n}"><span class="surah-number"><b>${arN(n)}</b></span><span class="surah-name">${escH(s.name)}</span><span class="surah-stats">${escH(s.type)}، ${arN(s.verses)} آية</span><span class="surah-description">${escH(s.description)}</span></button>`; }).join('') + '<p class="empty" hidden>لا توجد سورة بهذا الاسم. للبحث داخل الآيات استخدم «ابحث في آيات القرآن كله».</p>';
  box.append(bar, list);
  list.addEventListener('click', e => { const c = e.target.closest('.surah-card'); if (c) showSurah(c.dataset.surah); });
  const N = s => window.QuranPlus ? QuranPlus.norm(s) : s;
  $q('#surahSearch').addEventListener('input', function () {
    const v = N(this.value.trim()), num = this.value.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); let shown = 0;
    list.querySelectorAll('.surah-card').forEach(c => { const n = c.dataset.surah, ok = !v || N(surahInfo[n].name).includes(v) || n === num; c.hidden = !ok; if (ok) shown++; });
    $q('.empty', list).hidden = shown > 0;
  });
}

/* ---------- صفحة السورة ---------- */
const RECITERS = { alafasy: ['مشاري العفاسي', 'Alafasy_128kbps'], husary: ['الحصري', 'Husary_128kbps'], sudais: ['السديس', 'Abdurrahmaan_As-Sudais_192kbps'], abdulbasit: ['عبد الباسط (مجوّد)', 'Abdul_Basit_Mujawwad_128kbps'], basfar: ['عبد الله باسفر', 'Abdullah_Basfar_192kbps'], maher: ['ماهر المعيقلي', 'MaherAlMuaiqly128kbps'], ayyoub: ['محمد أيوب', 'Muhammad_Ayyoub_128kbps'], minshawi: ['المنشاوي (مرتل)', 'Minshawy_Murattal_128kbps'], shuraym: ['سعود الشريم', 'Saood_ash-Shuraym_128kbps'], shaatree: ['أبو بكر الشاطري', 'Abu_Bakr_Ash-Shaatree_128kbps'] };
function showSurah(surahNumber) {
  resetReader();
  const n = +surahNumber, info = surahInfo[n], verses = quranData[n]; if (!info || !Array.isArray(verses)) return;
  currentSurah = n; showSection('quran');
  const box = $q('#quran .container'), head = $q('.section-header', box); box.innerHTML = ''; box.appendChild(head); head.hidden = true;
  const view = LS.get('quranView', 'flow'), rec = RECITERS[LS.get('quranReciter', 'alafasy')] ? LS.get('quranReciter', 'alafasy') : 'alafasy';
  // البسملة من أول آية في الفاتحة كما هي في بيانات المصحف، لكل السور ما عدا الفاتحة (هي آيتها الأولى) والتوبة
  const bism = n !== 1 && n !== 9 ? `<p class="bismillah">${escH(quranData[1][0].text)}</p>` : '';
  const d = document.createElement('div'); d.className = 'surah-display';
  d.innerHTML = `
    <div class="surah-header">
      <button type="button" class="btn close-surah-btn">${icon('back')}كل السور</button>
      <h2>${escH(info.name)}</h2>
      <p class="surah-info">${escH(info.type)}، ${arN(info.verses)} آية</p>
      <p class="surah-description">${escH(info.description)}</p>
      <div class="surah-audio-controls">
        <button type="button" class="btn primary play-surah-btn">${icon('play')}<span>تشغيل السورة</span></button>
        <button type="button" class="btn stop-surah-btn" hidden>${icon('stop')}إيقاف</button>
        <select class="reciter-select" aria-label="القارئ">${Object.keys(RECITERS).map(k => `<option value="${k}"${k === rec ? ' selected' : ''}>${RECITERS[k][0]}</option>`).join('')}</select>
      </div>
      <p class="audio-msg" role="status"></p>
      <div class="read-tools">
        <div class="seg" role="group" aria-label="طريقة العرض"><button type="button" data-view="flow">متصل</button><button type="button" data-view="list">آية آية</button></div>
        <button type="button" class="btn reading-mode-btn">${icon('full')}وضع القراءة</button>
      </div>
      <input type="search" id="ayahSearch" class="search-input" placeholder="كلمة من السورة أو رقم آية" aria-label="ابحث في آيات السورة" autocomplete="off">
      <p class="search-count" role="status"></p>
    </div>
    ${bism}
    <div class="verses-container">${verses.map(v => `<div class="verse-item" id="verse-${+v.verse}" data-ayah="${+v.verse}" tabindex="0"><span class="verse-text">${escH(v.text)}</span> <span class="verse-number" aria-label="آية ${+v.verse}">﴿${arN(v.verse)}﴾</span></div>`).join(' ')}</div>
    <button type="button" class="reading-exit" aria-label="الخروج من وضع القراءة">${icon('close')}</button>`;
  box.appendChild(d); window.scrollTo(0, 0);
  const cont = $q('.verses-container', d);
  const setView = v => { cont.classList.toggle('flow', v !== 'list'); d.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); LS.set('quranView', v); };
  setView(view === 'list' ? 'list' : 'flow');
  d.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
  $q('.close-surah-btn', d).onclick = () => { setupQuranDisplay(); window.scrollTo(0, 0); };
  const reading = on => { document.body.classList.toggle('reading-mode', on); if (on) window.scrollTo(0, 0); };
  $q('.reading-mode-btn', d).onclick = () => reading(true); $q('.reading-exit', d).onclick = () => reading(false);
  // البحث داخل السورة: نخفي غير المطابق ولا نعيد رسم الآيات، فالأزرار والعلامات تفضل شغالة
  $q('#ayahSearch', d).addEventListener('input', function () {
    const raw = this.value.trim(), num = raw.replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)), q = raw && !/^\d+$/.test(num) ? raw : ''; let hit = null;
    if (q && window.QuranPlus) hit = new Set(QuranPlus.search(q, 7000).rows.filter(x => x.s === n).map(x => x.a));
    let c = 0; cont.querySelectorAll('.verse-item').forEach(it => { const ok = !raw || (hit ? hit.has(+it.dataset.ayah) : it.dataset.ayah === num); it.hidden = !ok; if (ok) c++; });
    $q('.search-count', d).textContent = raw ? (c ? `${arN(c)} ${c > 2 && c < 11 ? 'آيات' : 'آية'}` : 'لا توجد نتيجة في هذه السورة.') : '';
  });
  AUDIO = surahAudio(n, info, d, rec);
}

/* ---------- التلاوة ---------- */
function surahAudio(n, info, d, rec) {
  const au = new Audio(), pre = new Audio(); let ayah = 1, chain = false, r = rec, dead = false;
  const btn = $q('.play-surah-btn', d), stopB = $q('.stop-surah-btn', d), msg = $q('.audio-msg', d), pad = x => String(x).padStart(3, '0');
  const url = a => `https://everyayah.com/data/${RECITERS[r][1]}/${pad(n)}${pad(a)}.mp3`;
  const ui = () => { const on = !au.paused; btn.innerHTML = icon(on ? 'pause' : 'play') + `<span>${on ? 'إيقاف مؤقت' : au.src ? 'متابعة' : 'تشغيل السورة'}</span>`; stopB.hidden = !au.src; if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; };
  const clear = () => d.querySelectorAll('.verse-item.playing').forEach(v => v.classList.remove('playing'));
  function play(a, all) {
    ayah = a; chain = all; msg.textContent = ''; au.src = url(a); clear();
    const v = $q('#verse-' + a, d); if (v) { v.classList.add('playing'); const b = v.getBoundingClientRect(); if (b.top < 90 || b.bottom > innerHeight - 120) v.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }
    au.play().catch(() => {});
    if (all && a < info.verses) { pre.preload = 'auto'; pre.src = url(a + 1); }
    if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: `سورة ${info.name}، الآية ${arN(a)}`, artist: RECITERS[r][0], album: 'القرآن الكريم', artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (_) {}
  }
  function stop() { dead = true; au.pause(); au.removeAttribute('src'); pre.removeAttribute('src'); clear(); dead = false; ui(); msg.textContent = ''; }
  au.addEventListener('play', ui); au.addEventListener('pause', ui);
  au.addEventListener('ended', () => { if (chain && ayah < info.verses) play(ayah + 1, true); else stop(); });
  au.addEventListener('error', () => { if (dead || !au.getAttribute('src')) return; msg.textContent = navigator.onLine ? 'تعذر تشغيل هذه التلاوة. جرّب قارئًا آخر.' : 'التلاوة تحتاج الإنترنت. القراءة تعمل بدونه.'; clear(); ui(); });
  btn.onclick = () => { if (!au.getAttribute('src')) play(1, true); else if (au.paused) { chain = true; au.play().catch(() => {}); } else au.pause(); };
  stopB.onclick = stop;
  $q('.reciter-select', d).onchange = e => { r = e.target.value; LS.set('quranReciter', r); if (au.getAttribute('src')) { const was = !au.paused; if (was) play(ayah, chain); else stop(); } };
  if ('mediaSession' in navigator) try { const M = navigator.mediaSession; M.setActionHandler('play', () => au.play()); M.setActionHandler('pause', () => au.pause()); M.setActionHandler('nexttrack', () => ayah < info.verses && play(ayah + 1, chain)); M.setActionHandler('previoustrack', () => ayah > 1 && play(ayah - 1, chain)); } catch (_) {}
  return { play, stop };
}

/* ---------- الأذكار ---------- */
function setupAdhkar() {
  const content = document.getElementById('adhkarContent'); if (!content || typeof adhkarData === 'undefined') return;
  const tabs = [...document.querySelectorAll('.adhkar-tab')], key = () => new Date().toDateString();
  let st = LS.get('quranAdhkar', {}); if (!st || st.d !== key()) st = { d: key(), c: {} };
  function render(id) {
    const data = adhkarData[id]; if (!data) return;
    tabs.forEach(t => t.setAttribute('aria-pressed', t.dataset.tab === id)); tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === id));
    content.innerHTML = data.map((it, i) => {
      const left = it.count ? Math.max(0, it.count - (st.c[id + i] || 0)) : null, body = `${it.title ? `<span class="adhkar-title">${escH(it.title)}</span>` : ''}<span class="adhkar-text">${escH(it.text)}</span>`;
      return it.count ? `<button type="button" class="adhkar-card${left ? '' : ' done'}" data-id="${id}" data-i="${i}">${body}<span class="adhkar-count">${left ? `${arN(left)} من ${arN(it.count)}` : 'تم'}</span></button>` : `<div class="adhkar-card">${body}</div>`;
    }).join('');
  }
  content.addEventListener('click', e => {
    const b = e.target.closest('button.adhkar-card'); if (!b) return; const id = b.dataset.id, i = +b.dataset.i, total = adhkarData[id][i].count;
    if (st.d !== key()) st = { d: key(), c: {} };
    st.c[id + i] = Math.min(total, (st.c[id + i] || 0) + 1); LS.set('quranAdhkar', st);
    const left = total - st.c[id + i]; $q('.adhkar-count', b).textContent = left ? `${arN(left)} من ${arN(total)}` : 'تم'; b.classList.toggle('done', !left);
    if (!left && navigator.vibrate) navigator.vibrate(30);
  });
  tabs.forEach(t => t.addEventListener('click', () => render(t.dataset.tab)));
  const h = new Date().getHours(); render(h >= 15 ? 'evening' : 'morning');
}

/* ---------- أوقات الصلاة: تُحسب على الجهاز فورًا، ثم تُؤخذ من AlAdhan مرة واحدة في اليوم لو فيه نت ---------- */
const prayerCities = {
  'Cairo,Egypt': { lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo' }, 'Riyadh,Saudi Arabia': { lat: 24.7136, lng: 46.6753, tz: 'Asia/Riyadh' },
  'Jeddah,Saudi Arabia': { lat: 21.4858, lng: 39.1925, tz: 'Asia/Riyadh' }, 'Mecca,Saudi Arabia': { lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh' },
  'Medina,Saudi Arabia': { lat: 24.5247, lng: 39.5692, tz: 'Asia/Riyadh' }, 'Dubai,UAE': { lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai' },
  'Amman,Jordan': { lat: 31.9454, lng: 35.9284, tz: 'Asia/Amman' }, 'Baghdad,Iraq': { lat: 33.3152, lng: 44.3661, tz: 'Asia/Baghdad' },
  'Beirut,Lebanon': { lat: 33.8938, lng: 35.5018, tz: 'Asia/Beirut' }, 'Doha,Qatar': { lat: 25.2854, lng: 51.5310, tz: 'Asia/Qatar' },
  'Kuwait City,Kuwait': { lat: 29.3759, lng: 47.9774, tz: 'Asia/Kuwait' }, 'Tunis,Tunisia': { lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis' },
  'Algiers,Algeria': { lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers' }, 'Casablanca,Morocco': { lat: 33.5731, lng: -7.5898, tz: 'Africa/Casablanca' }
};
// الطريقة من جدول البلدان في prayer-calc.js، نفس مصدر زاد المسلم
const PNAMES = [['Fajr', 'الفجر'], ['Sunrise', 'الشروق'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
function setupPrayerTimes() {
  const sel = document.getElementById('prayerCity'), grid = document.getElementById('prayerTimesGrid'); if (!sel || !grid || !window.PrayerCalc) return;
  const P = PrayerCalc, box = $q('#prayer .prayer-container'); let C = null, day = '', slots = [], req = 0, nextKey = '', prev = null, fired = LS.get('adhanFired', {}) || {};
  const f12 = hm => { const [h, m] = hm.split(':').map(Number); return arN(`${h % 12 || 12}:${String(m).padStart(2, '0')}`) + (h < 12 ? ' ص' : ' م'); };
  box.insertAdjacentHTML('afterbegin', '<div id="nextPrayer" class="next-prayer"><div><small>الصلاة القادمة</small><b id="npName"></b></div><div class="np-left"><small>باقي</small><b id="npLeft"></b></div></div>');
  box.insertAdjacentHTML('beforeend', `<fieldset class="adhan-set"><legend>التنبيه</legend>
    <label class="adhan-row"><input type="checkbox" id="adhanOn"> نبّهني بمواعيد الصلاة</label>
    <label class="adhan-row">موعد التنبيه <select id="adhanBefore"><option value="0">وقت الأذان</option><option value="5">قبله بـ٥ دقائق</option><option value="10">قبله بـ١٠ دقائق</option><option value="15">قبله بـ١٥ دقيقة</option></select></label>
    <label class="adhan-row"><input type="checkbox" id="adhanSound"> نغمة قصيرة مع التنبيه</label>
    <p class="adhan-hint" id="adhanHint"></p></fieldset>`);
  const on = $q('#adhanOn'), bf = $q('#adhanBefore'), sd = $q('#adhanSound');
  const hint = m => { $q('#adhanHint').textContent = m || (on.checked ? 'يعمل ما دام الموقع مفتوحًا. إذا أُغلقت الشاشة أو المتصفح فقد يوقفه الهاتف، فلا تعتمد عليه وحده.' : ''); };
  on.checked = LS.get('adhanOn', false); bf.value = String(LS.get('adhanBefore', 0)); sd.checked = LS.get('adhanSound', true); hint();
  on.onchange = async () => { LS.set('adhanOn', on.checked); hint(); if (on.checked && !(await Kit.askNotify())) hint('الإشعارات غير مسموحة، فسيظهر التنبيه داخل الصفحة فقط وهي مفتوحة.'); };
  bf.onchange = () => LS.set('adhanBefore', +bf.value); sd.onchange = () => LS.set('adhanSound', sd.checked);
  const epoch = (hm, off) => { const [d, m, y] = day.split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d + (off || 0))); return P.wallToEpoch(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), hm, C.tz); };
  const local = (y, m, d) => { const t = P.times({ lat: C.lat, lon: C.lng, y, m, d, method: C.method, ramadan: P.hijri(y, m, d).m === 9 }), o = {}; PNAMES.forEach(([k]) => o[k] = P.hhmm(t[k], C.tz)); return o; };
  function draw(T, src) {
    const t = P.parts(Date.now() + 864e5, C.tz), fj = local(t.y, t.m, t.d).Fajr;
    slots = PNAMES.filter(p => p[0] !== 'Sunrise').map(([k, n]) => ({ k, n, at: epoch(T[k]), hm: T[k] })); slots.push({ k: 'Fajr', n: 'الفجر', at: epoch(fj, 1), hm: fj, next: true });
    grid.innerHTML = PNAMES.map(([k, n]) => `<div class="prayer-time-item" data-k="${k}"><span class="prayer-name">${n}</span><span class="prayer-time">${f12(T[k])}</span></div>`).join('');
    const [d, m, y] = day.split('-').map(Number); let h = ''; try { h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d, 12))); } catch (_) {}
    $q('#prayerDate').textContent = h; $q('#prayerUpdateMsg').textContent = `طريقة الحساب: ${P.NAMES[C.method]}` + (src === 'local' ? '. محسوبة على جهازك دون إنترنت، وقد تختلف دقيقة أو اثنتين.' : '. المصدر: AlAdhan.');
    nextKey = ''; tick();
  }
  async function load() {
    const my = ++req; C = prayerCities[sel.value] || prayerCities['Cairo,Egypt']; C.method = P.methodForZone(C.tz).method;
    const n = P.parts(Date.now(), C.tz); day = P.dateKey(Date.now(), C.tz); draw(local(n.y, n.m, n.d), 'local');
    try {
      const r = await fetch(`https://api.aladhan.com/v1/timings/${day}?latitude=${C.lat}&longitude=${C.lng}&method=${C.method}`); if (!r.ok) return;
      const j = await r.json(), D = j && j.data, T = D && D.timings; if (my !== req || !T || D.date.gregorian.date !== day || !PNAMES.every(([k]) => /^\d{1,2}:\d{2}/.test(T[k] || ''))) return;
      const o = {}; PNAMES.forEach(([k]) => o[k] = T[k].slice(0, 5)); draw(P.fixUmmAlQura(o, C.method, P.hijri(n.y, n.m, n.d).m === 9), 'api');
    } catch (_) { /* المحسوب على الجهاز ظاهر بالفعل */ }
  }
  function alertPrayer(p, early) {
    const text = early ? `باقي ${arN(early)} دقيقة على أذان ${p.n}` : `حان الآن موعد أذان ${p.n}`;
    if (LS.get('adhanSound', true)) { Kit.beep(660, 260); setTimeout(() => Kit.beep(784, 260), 320); setTimeout(() => Kit.beep(880, 420), 640); }
    Kit.notify({ title: 'مواقيت الصلاة', body: text, tag: 'adhan-' + p.k });
  }
  const once = k => { if (fired[k]) return false; fired[k] = 1; fired = Object.fromEntries(Object.keys(fired).slice(-30).map(x => [x, 1])); LS.set('adhanFired', fired); return true; };
  function tick() {
    if (!C || !slots.length) return; const now = Date.now();
    if (P.dateKey(now, C.tz) !== day) { load(); return; }
    const nx = slots.find(p => p.at > now); if (!nx) return; const left = Math.round((nx.at - now) / 1000);
    $q('#npName').textContent = `${nx.n} ${f12(nx.hm)}`; $q('#npLeft').textContent = arN([left / 3600, left % 3600 / 60, left % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'));
    if (nx.k + nx.at !== nextKey) { nextKey = nx.k + nx.at; grid.querySelectorAll('.prayer-time-item').forEach(el => el.classList.toggle('is-next', !nx.next && el.dataset.k === nx.k)); }
    const was = prev; prev = { p: nx, left }; if (!LS.get('adhanOn', false)) return;
    const b = +LS.get('adhanBefore', 0) * 60;
    if (!b && left <= 1 && once(day + nx.k)) alertPrayer(nx, 0);
    else if (!b && was && was.p.at !== nx.at && was.left <= 120 && once(day + was.p.k)) alertPrayer(was.p, 0);          // المتصفح أبطأ العدّاد في الخلفية
    else if (b && left <= b && left > b - 150 && once(day + nx.k + '-early')) alertPrayer(nx, Math.round(left / 60));
  }
  const s0 = LS.get('prayerCity', null); if (s0 && prayerCities[s0]) sel.value = s0;
  sel.addEventListener('change', () => { LS.set('prayerCity', sel.value); load(); });
  load(); setInterval(tick, 1000); window.addEventListener('online', load);
}

/* ---------- عداد الاستغفار ---------- */
function setupIstighfarCounter() {
  const btn = document.getElementById('istighfar-btn'), c = document.getElementById('istighfar-counter'), dh = document.getElementById('istighfarDhikr'); if (!btn || !c) return;
  let n = 0; try { n = Math.max(0, parseInt(localStorage.getItem('istighfarCount'), 10) || 0); } catch (_) {}
  const show = () => { c.dataset.n = n; c.textContent = arN(n); };
  const set = v => { n = v; show(); try { localStorage.setItem('istighfarCount', String(n)); } catch (_) {} };
  btn.addEventListener('click', () => set(n + 1)); show();
  document.querySelectorAll('.istighfar-suggestion-btn').forEach(b => b.addEventListener('click', () => { dh.textContent = b.textContent.trim(); document.querySelectorAll('.istighfar-suggestion-btn').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  document.getElementById('reset-counter').addEventListener('click', () => { if (confirm('هل تريد إعادة تعيين عداد الاستغفار؟')) set(0); });
  document.addEventListener('keydown', e => { if (e.code === 'Space' && document.getElementById('istighfar').classList.contains('active') && !e.target.closest('button,a,input,select')) { e.preventDefault(); btn.click(); } });
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('reading-mode'); });
document.addEventListener('DOMContentLoaded', () => {
  setupQuranDisplay(); setupIstighfarCounter(); setupAdhkar(); setupPrayerTimes(); setupNavigation();
  const up = document.getElementById('toTop');
  window.addEventListener('scroll', () => up.classList.toggle('visible', window.scrollY > 700), { passive: true });
  up.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  const off = document.getElementById('offline'), net = () => { off.hidden = navigator.onLine; }; window.addEventListener('online', net); window.addEventListener('offline', net); net();
});
