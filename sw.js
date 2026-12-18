// Cache de l'application pour l'ouvrir hors ligne. Les données du planning (GitHub, chiffrées) ne passent pas ici.
const CACHE = 'service-v72';
const ASSETS = ['./', './index.html', './js/core.js', './js/ui.js', './js/qr.js', './js/gestion.js', './js/acces.js', './js/demandes.js', './js/generation.js', './js/equite.js', './js/bourse.js', './js/souhaits.js', './js/regles.js', './js/archives.js', './js/feuille.js', './js/simulation.js', './js/xlsx.js', './js/campagnes.js', './js/diffusions.js', './js/annonces.js', './js/import.js', './js/main.js', './onboard.js', './js/guide.js', './js/vues2.js', './js/gestion2.js', './js/echange.js', './engine.js', './version.js', './changelog.js', './styles.css', './desktop.css', './theme.js', './manifest.webmanifest', './assets/logo.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Réseau d'abord (mises à jour immédiates), cache si hors ligne.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
