/* PunchPoint：電波のない現場でも起動できるようにするための仕組み（Service Worker）
   ・アプリ本体（このフォルダのファイル）だけを端末に保存します。入力データは扱いません。
   ・ネットにつながるときは最新版を取りに行き、つながらないときは保存してある版で起動します。 */
const CACHE = 'punchpoint-app-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// まずネットから最新版を取得（4秒で応答がなければ保存してある版を使う）。取れたら保存し直す
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fromNet = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; });
    const timeout = new Promise(r => setTimeout(r, 4000, null));
    try {
      const res = await Promise.race([fromNet, timeout]);
      if (res) return res;
    } catch (err) { /* オフライン */ }
    const cached = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
    if (cached) return cached;
    return fromNet;   // 保存もなければネットの結果を待つ
  })());
});
