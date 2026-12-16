const V = 'bedaya-v3';
const SHELL = ['app.html', 'index.html', 'manifest.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function netFirst(req, fallbackKey) {
  return new Promise(resolve => {
    let done = false;
    const fallback = () => caches.match(fallbackKey || req, { ignoreSearch: true }).then(r => r || caches.match('app.html'));
    const t = setTimeout(() => { if (!done) fallback().then(r => { if (r && !done) { done = true; resolve(r); } }); }, 3500);
    fetch(req).then(res => {
      clearTimeout(t);
      if (res && res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(fallbackKey || req, copy)); }
      if (!done) { done = true; resolve(res); }
    }).catch(() => { clearTimeout(t); if (!done) fallback().then(r => { done = true; resolve(r || Response.error()); }); });
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') {
      const p = url.pathname;
      e.respondWith(netFirst(req, /index\.html$|\/$/.test(p) ? 'index.html' : 'app.html'));
    } else if (/(app\.html|index\.html|manifest\.json)$/.test(url.pathname)) {
      e.respondWith(netFirst(req));
    }
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(V).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit))));
  }
});
