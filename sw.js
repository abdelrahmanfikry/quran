// sw.js — يفتح الموقع من غير نت بعد أول زيارة (المصحف كله جوه script.js والخطوط جوه الموقع). نفس الملف في نسخ المصحف الأربع
// كل المواقع على نفس الدومين (github.io) والكاش مشترك بينها، فاسم الكاش بمسار الموقع: محدش يمسح ولا يقرا كاش غيره
const SCOPE = self.location.pathname.replace(/[^/]*$/, ''), PREFIX = 'pwa:' + SCOPE + ':', CACHE = PREFIX + 'v7';
const FILES = ['./', 'index.html', 'style.css', 'script.js', 'adhkar-data.js', 'prayer-calc.js', 'config.js', 'app-kit.js', 'app.js', 'quran-plus.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fonts/mushaf-noor.woff2', 'fonts/amiri-400.woff2', 'fonts/amiri-700.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    // HOLY_QURAN استضاف «زاد المسلم» لفترة قصيرة: نمسح ما تركه لهذا المسار فقط
    if (k.startsWith('zad-shell') && SCOPE === '/HOLY_QURAN/') { const c = await caches.open(k); for (const r of await c.keys()) if (new URL(r.url).pathname.startsWith(SCOPE)) await c.delete(r); }
  }
  await self.clients.claim();
})()); });
const saved = async req => { const c = await caches.open(CACHE); return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? c.match('./') : undefined); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(SCOPE)) return;
  e.respondWith((async () => {
    if (/\.(woff2|png|svg)$/.test(u.pathname)) { const m = await saved(e.request); if (m) return m; }
    const net = fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)).catch(() => {}); } return r; });
    // الشبكة أولًا علشان التحديثات توصل، ومع شبكة ضعيفة ماننتظرش أكتر من ٤ ثواني لو فيه نسخة محفوظة
    const slow = new Promise(r => setTimeout(r, 4000)).then(() => saved(e.request)).then(m => m || net);
    try { return await Promise.race([net, slow]); } catch (_) { return (await saved(e.request)) || Response.error(); }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => { const c = cs.find(x => new URL(x.url).pathname.startsWith(SCOPE)); return c ? c.focus() : self.clients.openWindow(SCOPE); }));
});
