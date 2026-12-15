// シフト作成アプリ: オフラインで開けるように、アプリと部品をスマホに保存する
const CACHE = 'shift-app-v7';
const CORE = ['./', './index.html', './apple-touch-icon.png', './manifest.webmanifest'];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.19.0/dist/tabler-icons.min.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'
];
const CDN = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', ev => {
  ev.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    // 部品は1つずつ。取れなかった物があってもアプリ本体の保存は続ける
    await Promise.all(LIBS.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok ? c.put(u, r) : null).catch(() => null)));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // アプリ本体: 電波があれば新しい版、なければ保存した版(3秒待っても返事がなければ保存した版)
  if (url.origin === self.location.origin) {
    ev.respondWith((async () => {
      const c = await caches.open(CACHE);
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
      const timeout = new Promise(res => setTimeout(() => res(null), 3000));
      try {
        const r = await Promise.race([net, timeout]);
        if (r) return r;
      } catch (e) { /* 電波なし */ }
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
      if (hit) return hit;
      return net;
    })());
    return;
  }
  // 部品(Excel・アイコン・文字): 保存した物を優先、なければ取りに行って保存
  if (CDN.includes(url.hostname)) {
    ev.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok || r.type === 'opaque') c.put(req, r.clone());
        return r;
      } catch (e) {
        return new Response('', { status: 504 });
      }
    })());
  }
});
