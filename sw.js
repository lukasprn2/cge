/* Service worker – Carnet Santé. Met en cache uniquement la coquille de l'app (jamais de données de santé). */
const V = 'cs-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'printemp.jpg', 'ete.jpg', 'automne.jpg', 'hiver.jpg'];
// Seules ces origines statiques sont mises en cache à l'exécution (polices, SDK Firebase). Pas Firestore, pas l'authentification.
const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const isStatic = u => STATIC_HOSTS.includes(u.hostname) || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Pages : réseau d'abord, repli sur la version en cache hors connexion
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put('index.html', cp)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }
  // Fichiers de l'app : cache d'abord, mise à jour en arrière-plan
  if (u.origin === location.origin || isStatic(u)) {
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
  // Tout le reste (Firestore, authentification…) passe directement par le réseau, sans cache.
});
