// Cache de l'application pour l'ouvrir hors ligne. Les données du planning (GitHub, chiffrées) ne passent pas ici.
importScripts('./canal-sw.js');   // v3.0.0 : canal développeur, éteint sauf choix dans le mode développeur
Canal.setup({ name: 'canal-svc', repo: 'Raz0rLegend/SERVICE2.0' });
const CACHE = 'service-v91';
const ASSETS = ['./', './index.html', './IMG_3730.png', './IMG_3731.png', './IMG_3732.png', './js/core.js', './js/ui.js', './js/qr.js', './lib/qrcode.js', './lib/jsQR.js', './js/gestion.js', './js/acces.js', './js/demandes.js', './js/generation.js', './js/equite.js', './js/bourse.js', './js/souhaits.js', './js/regles.js', './js/archives.js', './js/feuille.js', './js/simulation.js', './js/xlsx.js', './js/campagnes.js', './js/diffusions.js', './js/recadrage.js', './js/annonces.js', './js/import.js', './js/main.js', './onboard.js', './aide.js', './canal.js', './js/guide.js', './js/vues2.js', './js/gestion2.js', './js/sections.js', './js/echange.js', './js/push.js', './js/terrain.js', './js/demarrage.js', './js/alertes.js', './engine.js', './version.js', './changelog.js', './styles.css', './desktop.css', './theme.js', './manifest.webmanifest', './assets/logo.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('service-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Réseau d'abord (mises à jour immédiates), cache si hors ligne.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const normal = () => fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(r => r || caches.match('./index.html')));
  e.respondWith(Canal.off() ? normal() : Canal.get(req, new URL(req.url)).then(r => r || normal()));
});
// v2.7.0 (préparé) : notifications envoyées par le relais (texte neutre, chiffré de bout en bout ; aucun détail du service)
/* titre = le sujet (« Campagnes », « Missions du jour »…) : le nom de l'appli est déjà affiché par le téléphone */
const NTITLE = { req: 'Demandes', new: 'Demandes', ech: 'Échanges', bo: 'Bourse aux échanges', pub: 'Planning', mod: 'Planning', camp: 'Campagnes', test: 'Notifications', tk: 'Jeton d\'accès', code6: 'Sécurité', code10: 'Sécurité', codeok: 'Sécurité', codecf: 'Sécurité' };
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(NTITLE[d.kind] || d.title || 'SERVICE 2.0', { body: d.body || 'Nouvelle notification', tag: 'svc-' + (d.kind || 'info') + (/^code/.test(d.kind || '') ? d.body : ''), icon: './assets/logo.svg', badge: './assets/logo.svg', data: { kind: d.kind || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).pathname.startsWith(new URL(self.registration.scope).pathname));
    return c ? c.focus() : self.clients.openWindow('./?notif=1');
  }));
});
