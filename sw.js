// Hors ligne : les fichiers de l'appli sont gardés sur l'appareil.
// Changer VERSION à chaque mise à jour pour renouveler le cache.
const VERSION = 'v6339849b';
const FICHIERS = ['./', 'app.js', 'beaute/contenance.js', 'beaute/cycle.js', 'beaute/familles-parfum.js', 'beaute/flacon-rapide.js', 'beaute/guide.js', 'beaute/inventaire.js', 'beaute/je-sens.js', 'beaute/lire-flacon.js', 'beaute/lire-produit.js', 'beaute/notes-parfum.js', 'beaute/parfums.js', 'beaute/routine.js', 'beaute/trouver-lien.js', 'design-system.css', 'finances/argent.js', 'finances/banque.js', 'finances/bitcoin.js', 'finances/cashew.js', 'finances/categories.js', 'finances/comptes.js', 'finances/csv.js', 'finances/dettes.js', 'finances/finances.js', 'finances/intitules.js', 'finances/liens.js', 'finances/origine.js', 'finances/partage.js', 'finances/phrase.js', 'finances/recherche.js', 'finances/rendu.js', 'finances/selection.js', 'finances/tableau.js', 'finances/ticket.js', 'finances/tricount.js', 'finances/types.js', 'fonts/dancing-script-600.woff2', 'fonts/figtree.woff2', 'fonts/inter-variable-latin.woff2', 'garde-robe/appareil.js', 'garde-robe/camera.js', 'garde-robe/capsules.js', 'garde-robe/champ-photo.js', 'garde-robe/chiffrement.js', 'garde-robe/cible.js', 'garde-robe/commun.js', 'garde-robe/couleurs.js', 'garde-robe/deviner.js', 'garde-robe/donnees.js', 'garde-robe/dressing.js', 'garde-robe/fete.js', 'garde-robe/fiche-objet.js', 'garde-robe/fond.js', 'garde-robe/formulaire.js', 'garde-robe/fusion.js', 'garde-robe/impression.js', 'garde-robe/linge.js', 'garde-robe/listes.js', 'garde-robe/marques.js', 'garde-robe/matieres.js', 'garde-robe/melange.js', 'garde-robe/mes-listes.js', 'garde-robe/nfc.js', 'garde-robe/palettes.js', 'garde-robe/photo-infos.js', 'garde-robe/pieces.js', 'garde-robe/propositions.js', 'garde-robe/recherche.js', 'garde-robe/reglages.js', 'garde-robe/semainier.js', 'garde-robe/stats.js', 'garde-robe/synchro.js', 'garde-robe/tenue-du-jour.js', 'garde-robe/tenues.js', 'garde-robe/vente.js', 'garde-robe/vie.js', 'garde-robe/ville.js', 'garde-robe/wishlist.js', 'habitudes/auto.js', 'habitudes/habitudes.js', 'icones.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg', 'index.html', 'inspiration/inspiration.js', 'inspiration/tableaux.js', 'journal/aides.js', 'journal/annee.js', 'journal/envies.js', 'journal/journal.js', 'liste-deroulante.js', 'loisir/collection.js', 'loisir/explorer.js', 'loisir/genres.js', 'loisir/lire-couverture.js', 'loisir/partage.js', 'loisir/suivi.js', 'maison/cuisine.js', 'maison/maison.js', 'maison/objets.js', 'manifest.webmanifest', 'methode-des-j/app-reves-sombre.js', 'methode-des-j/app-reves.js', 'methode-des-j/app.js', 'methode-des-j/icon-192.png', 'methode-des-j/icon-512.png', 'methode-des-j/index.html', 'methode-des-j/integration.js', 'methode-des-j/integre.css', 'methode-des-j/manifest.webmanifest', 'methode-des-j/spotify.css', 'methode-des-j/style-reves-sombre.css', 'methode-des-j/style-reves.css', 'methode-des-j/style.css', 'objectifs/auto.js', 'objectifs/jour.js', 'objectifs/objectifs.js', 'objectifs/projets.js', 'objectifs/suivi.js', 'objectifs/taches.js', 'objectifs/vie.js', 'relations/arbre.js', 'relations/budget.js', 'relations/cadeaux.js', 'relations/contacts.js', 'relations/dates.js', 'relations/donneurs.js', 'relations/envies.js', 'relations/fusion.js', 'relations/liens.js', 'relations/lier.js', 'relations/offerts.js', 'relations/vcard.js', 'rose.css', 'sante/corps.js', 'sante/liens.js', 'sante/rappel-coucher.js', 'sante/sommeil.js', 'sante/statistiques.js', 'sport/badminton.js', 'sport/calisthenie.js', 'sport/classement.js', 'sport/index.js', 'sport/seance.js', 'spotify.css', 'styles.css', 'systeme.css', 'voyages/avant.js', 'voyages/budget.js', 'voyages/carte.js', 'voyages/commun.js', 'voyages/journal.js', 'voyages/meteo.js', 'voyages/monde.js', 'voyages/planning.js', 'voyages/suggestions.js', 'voyages/valise.js', 'voyages/voyages.js'];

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

// L'appli se ferme : j'envoie à Drive ce qui n'est pas encore parti (fiches, photos, Méthode des J). La page donne l'adresse et la clé au moment de partir ; elles ne sont pas gardées ici.
const PAR_JOUR = ['sante-jour', 'cycle', 'corps', 'habitude-jour', 'page-journal'];   // réunies par la page quand deux appareils les ont changées
self.addEventListener('message', (e) => { if (e.data?.type === 'envoyer-avant-fermeture' && e.source?.url?.startsWith(self.registration.scope)) e.waitUntil(envoyerAvantFermeture(e.data).catch(() => {})); });
const ouvrirBase = (nom, creer) => new Promise((ok, ko) => { const r = indexedDB.open(nom, 1); r.onupgradeneeded = () => (creer ? creer(r.result) : r.transaction.abort()); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const operer = (db, magasin, mode, f) => new Promise((ok, ko) => { const t = db.transaction(magasin, mode), r = f(t.objectStore(magasin)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ko(t.error); });
async function envoyerAvantFermeture({ url, cle, base, mdj }) {
  const repondre = async (r) => { if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (j?.erreur) throw new Error(j.erreur); return j; };
  const lire = (p) => fetch(url + (url.includes('?') ? '&' : '?') + new URLSearchParams({ ...p, cle })).then(repondre);
  const poster = (corps) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...corps, cle }) }).then(repondre);
  const faits = await ouvrirBase('reves-envois', (d) => d.createObjectStore('faits'));
  const db = await ouvrirBase('reves-garde-robe'); db.onversionchange = () => db.close();
  try {
    const serveur = new Map(((await lire({ action: 'etat' })).objets ?? []).map((o) => [o.id, o])), chiffre = [...serveur.values()].some((o) => o.nature === 'chiffre');
    const jours = (await operer(faits, 'faits', 'readonly', (s) => s.get('jours'))) ?? {}, la = (o) => serveur.get(o.id)?.photoMaj ?? 0;
    const partir = (await operer(db, 'objets', 'readonly', (s) => s.getAll())).filter((o) => { const d = serveur.get(o.id);
      if (o.nature === 'chiffre' || (d && (o.modifie ?? 0) <= (d.modifie ?? 0))) return false;
      return !PAR_JOUR.includes(o.nature) || (d ? d.modifie === base[o.id] || d.modifie === jours[o.id] : !chiffre); });   // changée aussi ailleurs : la page réunira les deux à la prochaine ouverture
    if (partir.length) {
      await poster({ action: 'objets', bref: true, objets: partir.map((o) => { if (o.supprime || (o.photoMaj ?? 0) <= la(o)) return o; const c = { ...o }; if (la(o)) c.photoMaj = la(o); else delete c.photoMaj; return c; }) });
      for (const o of partir) if (PAR_JOUR.includes(o.nature)) jours[o.id] = o.modifie;
      await operer(faits, 'faits', 'readwrite', (s) => s.put(jours, 'jours'));
    }
    if (mdj) {   // Méthode des J : seulement si Drive n'a pas changé depuis ma dernière synchro, sinon elle fera sa fusion à l'ouverture
      const d = (await lire({ action: 'methode-j', depuis: mdj.depuis })).methodeJ;
      if (d && d.maj === mdj.depuis) { const r = await poster({ action: 'methode-j', maj: mdj.maj, base: mdj.depuis, donnees: JSON.parse(mdj.texte) }); if (!r?.conflit) await operer(faits, 'faits', 'readwrite', (s) => s.put(mdj.maj, 'mdj')); }
    }
    for (const o of partir) {
      if ((o.photoMaj ?? 0) <= la(o)) continue;
      if (o.supprime) { await poster({ action: 'photo', id: o.id, data: null }); continue; }
      const blob = await operer(db, 'photos', 'readonly', (s) => s.get(o.id)); if (!blob) continue;
      const a = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode(...a.subarray(i, i + 32768));
      await poster({ action: 'photo', id: o.id, data: btoa(t) });
      const la2 = await operer(db, 'objets', 'readonly', (s) => s.get(o.id)); if (!la2 || la2.supprime || la2.photoMaj !== o.photoMaj) continue;
      const n = { ...la2, modifie: (la2.modifie ?? 0) + 1 }; await operer(db, 'objets', 'readwrite', (s) => s.put(n)); new BroadcastChannel('reves-objets').postMessage(1); await poster({ action: 'objets', bref: true, objets: [n] });
    }
  } finally { db.close(); faits.close(); }
}
