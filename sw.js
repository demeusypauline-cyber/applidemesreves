// Hors ligne : les fichiers de l'appli sont gardés sur l'appareil.
// Changer VERSION à chaque mise à jour pour renouveler le cache.
const VERSION = 'v287';
const FICHIERS = ['./', 'index.html', 'styles.css', 'design-system.css', 'app.js', 'icones.js', 'garde-robe/dressing.js', 'garde-robe/tenues.js', 'garde-robe/commun.js', 'garde-robe/pieces.js', 'garde-robe/stats.js', 'garde-robe/wishlist.js', 'garde-robe/marques.js', 'garde-robe/vente.js', 'garde-robe/couleurs.js', 'garde-robe/matieres.js', 'garde-robe/palettes.js', 'garde-robe/reglages.js', 'garde-robe/mes-listes.js', 'garde-robe/vie.js', 'garde-robe/linge.js', 'garde-robe/propositions.js', 'beaute/inventaire.js', 'beaute/parfums.js', 'beaute/routine.js', 'beaute/cycle.js', 'sante/corps.js', 'sante/sommeil.js', 'sante/statistiques.js', 'voyages/commun.js', 'voyages/voyages.js', 'voyages/meteo.js', 'voyages/suggestions.js', 'voyages/valise.js', 'voyages/planning.js', 'voyages/journal.js', 'objectifs/objectifs.js', 'objectifs/taches.js', 'objectifs/jour.js', 'objectifs/vie.js', 'objectifs/suivi.js', 'objectifs/projets.js', 'loisir/collection.js', 'loisir/explorer.js', 'sport/index.js', 'sport/badminton.js', 'sport/classement.js', 'journal/journal.js', 'relations/contacts.js', 'relations/liens.js', 'relations/cadeaux.js', 'relations/arbre.js', 'garde-robe/tenue-du-jour.js', 'garde-robe/fiche-objet.js', 'garde-robe/donnees.js', 'garde-robe/listes.js', 'garde-robe/synchro.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/inter-variable-latin.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour voir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((rep) => {
        const copie = rep.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copie));
        return rep;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? caches.match('index.html')))
  );
});
