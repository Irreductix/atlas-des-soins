// Garde, dans l'application installée, la page et ce qui a été consulté, pour les retrouver sans réseau.
// Le réseau passe toujours d'abord : la copie ne sert que s'il manque ou tarde. Le fond de carte n'est pas gardé.
const SOCLE = 'atlas-socle'; const CONSULTE = 'atlas-consulte';
const FICHIERS = ['./', 'style.css', 'outils.js', 'fiche.js', 'commun.js', 'atlas.js', 'page.js', 'feuille.html', 'feuille.js', 'composer.js', 'logo.js', 'qr.js', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js', 'favicon.svg', 'irreductix-logo-sombre-transparent.svg', 'irreductix-logo-clair-transparent.svg', 'atlas.webmanifest', 'hors-reseau.html',
  'polices/outfit.woff2', 'polices/barlow-regular.woff2', 'polices/barlow-medium.woff2', 'polices/barlow-semibold.woff2', 'polices/atkinson-hyperlegible-mono.woff2', 'donnees/france.json'];
const MAXIMUM = 400; const PATIENCE = 4000; // fichiers gardés ; millisecondes avant de servir la copie

self.addEventListener('install', (e) => e.waitUntil(caches.open(SOCLE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function ranger(requete, reponse) {
  const adresse = requete.url.split('#')[0]; const socle = await caches.open(SOCLE);
  if (await socle.match(adresse)) { await socle.put(adresse, reponse); return; }
  const c = await caches.open(CONSULTE); await c.put(adresse, reponse);
  const cles = await c.keys(); for (const k of cles.slice(0, Math.max(0, cles.length - MAXIMUM))) await c.delete(k);
}

async function repondre(e) {
  const copie = () => caches.match(e.request.url.split('#')[0]);
  const reseau = fetch(e.request).then((r) => { if (r.ok && r.type === 'basic') e.waitUntil(ranger(e.request, r.clone()).catch(() => {})); return r; });
  const tard = new Promise((suite) => { setTimeout(async () => { const r = await copie(); if (r) suite(r); }, PATIENCE); });
  try { return await Promise.race([reseau, tard]); } catch (erreur) {
    const r = await copie(); if (r) return r;
    if (e.request.mode === 'navigate') return (await caches.match('hors-reseau.html')) || Response.error();
    throw erreur;
  }
}

self.addEventListener('fetch', (e) => {
  if (e.request.method === 'GET' && new URL(e.request.url).origin === self.location.origin) e.respondWith(repondre(e));
});
