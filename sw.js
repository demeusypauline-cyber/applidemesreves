// Hors ligne : les fichiers de l'appli sont gardés sur l'appareil.
// Changer VERSION à chaque mise à jour pour renouveler le cache.
const VERSION = 'v79184ab1';
const FICHIERS = ['./', 'app.js', 'beaute/cycle.js', 'beaute/familles-parfum.js', 'beaute/guide.js', 'beaute/inventaire.js', 'beaute/notes-parfum.js', 'beaute/parfums.js', 'beaute/routine.js', 'design-system.css', 'finances/categories.js', 'finances/comptes.js', 'finances/csv.js', 'finances/dettes.js', 'finances/finances.js', 'finances/liens.js', 'finances/phrase.js', 'finances/ticket.js', 'fonts/dancing-script-600.woff2', 'fonts/figtree.woff2', 'fonts/inter-variable-latin.woff2', 'garde-robe/appareil.js', 'garde-robe/capsules.js', 'garde-robe/champ-photo.js', 'garde-robe/chiffrement.js', 'garde-robe/commun.js', 'garde-robe/couleurs.js', 'garde-robe/donnees.js', 'garde-robe/dressing.js', 'garde-robe/fete.js', 'garde-robe/fiche-objet.js', 'garde-robe/formulaire.js', 'garde-robe/impression.js', 'garde-robe/linge.js', 'garde-robe/listes.js', 'garde-robe/marques.js', 'garde-robe/matieres.js', 'garde-robe/mes-listes.js', 'garde-robe/palettes.js', 'garde-robe/pieces.js', 'garde-robe/propositions.js', 'garde-robe/recherche.js', 'garde-robe/reglages.js', 'garde-robe/semainier.js', 'garde-robe/stats.js', 'garde-robe/synchro.js', 'garde-robe/tenue-du-jour.js', 'garde-robe/tenues.js', 'garde-robe/vente.js', 'garde-robe/vie.js', 'garde-robe/ville.js', 'garde-robe/wishlist.js', 'habitudes/auto.js', 'habitudes/habitudes.js', 'icones.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg', 'index.html', 'inspiration/inspiration.js', 'inspiration/tableaux.js', 'journal/aides.js', 'journal/annee.js', 'journal/envies.js', 'journal/journal.js', 'liste-deroulante.js', 'loisir/collection.js', 'loisir/explorer.js', 'loisir/partage.js', 'loisir/suivi.js', 'maison/cuisine.js', 'maison/maison.js', 'maison/objets.js', 'manifest.webmanifest', 'methode-des-j/app-reves-sombre.js', 'methode-des-j/app-reves.js', 'methode-des-j/app.js', 'methode-des-j/icon-192.png', 'methode-des-j/icon-512.png', 'methode-des-j/index.html', 'methode-des-j/integration.js', 'methode-des-j/integre.css', 'methode-des-j/manifest.webmanifest', 'methode-des-j/spotify.css', 'methode-des-j/style-reves-sombre.css', 'methode-des-j/style-reves.css', 'methode-des-j/style.css', 'objectifs/auto.js', 'objectifs/jour.js', 'objectifs/objectifs.js', 'objectifs/projets.js', 'objectifs/suivi.js', 'objectifs/taches.js', 'objectifs/vie.js', 'relations/arbre.js', 'relations/budget.js', 'relations/cadeaux.js', 'relations/contacts.js', 'relations/dates.js', 'relations/envies.js', 'relations/liens.js', 'relations/lier.js', 'relations/vcard.js', 'sante/corps.js', 'sante/liens.js', 'sante/rappel-coucher.js', 'sante/sommeil.js', 'sante/statistiques.js', 'sport/badminton.js', 'sport/calisthenie.js', 'sport/classement.js', 'sport/index.js', 'sport/seance.js', 'spotify.css', 'styles.css', 'voyages/avant.js', 'voyages/budget.js', 'voyages/carte.js', 'voyages/commun.js', 'voyages/journal.js', 'voyages/meteo.js', 'voyages/monde.js', 'voyages/planning.js', 'voyages/suggestions.js', 'voyages/valise.js', 'voyages/voyages.js'];

// Le lecteur de tickets (5 Mo) : gardé au premier scan seulement, et pas renouvelé à chaque mise à jour. Changer LECTURE si finances/ocr/ change.
const LECTURE = 'lecture-1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== VERSION && k !== LECTURE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour voir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.url.includes('/finances/ocr/')) return e.respondWith(caches.open(LECTURE).then(async (c) => (await c.match(e.request)) ?? fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  const partage = e.request.mode === 'navigate' && new URL(e.request.url).search;   // page partagée vers l'appli : ne pas garder son adresse en cache
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })   // revalider auprès du serveur à chaque fois : plus de vieille version gardée par le cache du navigateur
      .then((rep) => {
        const copie = rep.clone();
        if (!partage) caches.open(VERSION).then((c) => c.put(e.request, copie));
        return rep;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? caches.match('index.html')))
  );
});
