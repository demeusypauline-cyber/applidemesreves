// Garde-robe — données gardées sur l'appareil (IndexedDB) : les objets et leurs photos.

const BASE = 'reves-garde-robe';
let ouverture = null;

function base() {
  ouverture ??= new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('objets', { keyPath: 'id' });
      r.result.createObjectStore('photos');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return ouverture;
}

async function operation(magasin, mode, action) {
  const db = await base();
  return new Promise((ok, ko) => {
    const tx = db.transaction(magasin, mode);
    const resultat = action(tx.objectStore(magasin));
    tx.oncomplete = () => ok(resultat?.result);
    tx.onerror = () => ko(tx.error);
  });
}

// Chaque changement fait par Pauline prévient la synchronisation Drive (événement « gr-modifie »).
const prevenir = () => window.dispatchEvent(new Event('gr-modifie'));

// Tous les objets, y compris les traces de suppression (pour la synchronisation).
export const tousLesObjets = () => operation('objets', 'readonly', (s) => s.getAll());
// Les tenues sont rangées avec les objets (nature « tenue ») : la synchronisation Drive les transporte sans rien changer.
const vivants = async () => (await tousLesObjets()).filter((o) => !o.supprime);
// Le journal aussi (nature « port » : la tenue du jour, une fiche par date, id « port-AAAA-MM-JJ »).
// Les objets à montrer (sans les tenues ni le journal).
export const objetsVisibles = async () => (await vivants()).filter((o) => !o.nature);
export const tenuesVisibles = async () => (await vivants()).filter((o) => o.nature === 'tenue');
export const journalVisible = async () => (await vivants()).filter((o) => o.nature === 'port');
// Les marques (nature « marque », id « marque-<nom simplifié> » : la même marque a le même id sur chaque appareil).
export const marquesVisibles = async () => (await vivants()).filter((o) => o.nature === 'marque');
// Mes couleurs ajoutées (nature « couleur », id « couleur-<nom simplifié> »).
export const couleursVisibles = async () => (await vivants()).filter((o) => o.nature === 'couleur');
export const ecrireObjet = (objet) => operation('objets', 'readwrite', (s) => s.put(objet));   // sans prévenir (synchronisation)
export async function enregistrerObjet(objet) { await ecrireObjet(objet); prevenir(); }
export const lirePhoto = (id) => operation('photos', 'readonly', (s) => s.get(id));
export const clesPhotos = () => operation('photos', 'readonly', (s) => s.getAllKeys());
export const ecrirePhoto = (id, blob) => operation('photos', 'readwrite', (s) => s.put(blob, id));
export const enregistrerPhoto = ecrirePhoto;
// Supprimer laisse une trace datée : l'autre appareil supprimera l'objet à la prochaine synchronisation.
export async function supprimerObjet(id) {
  const maintenant = Date.now();
  await ecrireObjet({ id, supprime: true, modifie: maintenant, photoMaj: maintenant });
  await operation('photos', 'readwrite', (s) => s.delete(id));
  prevenir();
}

export const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

// Réduit une photo (max 900 px, JPEG) pour qu'elle prenne peu de place sur le téléphone.
export async function reduirePhoto(fichier, cote = 900) {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, cote / Math.max(image.width, image.height));
  const toile = document.createElement('canvas');
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
  return new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.82));
}

// Sauvegarde : un fichier .json avec les objets et leurs photos.
const enTexte = (blob) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(blob); });
export async function exporter(motDePasse = '') {
  const objets = await vivants();
  const photos = {};
  for (const o of objets) { const p = await lirePhoto(o.id); if (p) photos[o.id] = await enTexte(p); }
  const clair = JSON.stringify({ format: 'garde-robe-1', objets, photos });
  if (!motDePasse) return new Blob([clair], { type: 'application/json' });
  const { chiffrer } = await import('./chiffrement.js');
  return new Blob([await chiffrer(clair, motDePasse)], { type: 'application/json' });
}
// Contrôle d'une fiche importée : identifiant texte raisonnable, nature texte, dates en nombres, aucune clé dangereuse, textes bornés.
const CLES_INTERDITES = new Set(['__proto__', 'constructor', 'prototype']);
export function valider(o, profondeur = 0) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || profondeur > 6) return false;
  if (profondeur === 0) {
    if (typeof o.id !== 'string' || !o.id || o.id.length > 200) return false;
    if (o.nature != null && (typeof o.nature !== 'string' || o.nature.length > 40)) return false;
    for (const k of ['modifie', 'cree', 'photoMaj']) if (o[k] != null && !Number.isFinite(o[k])) return false;
  }
  for (const [k, v] of Object.entries(o)) {
    if (CLES_INTERDITES.has(k)) return false;
    if (typeof v === 'string' && v.length > 200000) return false;
    if (Array.isArray(v)) { if (v.length > 20000 || v.some((x) => x && typeof x === 'object' && !valider(x, profondeur + 1))) return false; }
    else if (v && typeof v === 'object' && !valider(v, profondeur + 1)) return false;
  }
  return true;
}
export async function importer(fichier, motDePasse = '') {
  let brut = JSON.parse(await fichier.text());
  if (brut?.format === 'garde-robe-2') {
    if (!motDePasse) throw new Error('Cette sauvegarde est chiffrée : saisis son mot de passe.');
    brut = JSON.parse(await (await import('./chiffrement.js')).dechiffrer(brut, motDePasse));
  }
  if (brut?.format !== 'garde-robe-1' || !Array.isArray(brut.objets)) throw new Error('Ce fichier n’est pas une sauvegarde de la garde-robe.');
  // contrôle avant d'écrire quoi que ce soit : chaque objet doit avoir un id texte ; seules les photos intégrées (data:image/) sont acceptées
  const objets = brut.objets.filter((o) => valider(o));
  if (brut.objets.length && !objets.length) throw new Error('Aucune fiche valide dans ce fichier.');
  const photos = {};
  for (const [id, p] of Object.entries(brut.photos ?? {})) if (typeof p === 'string' && p.startsWith('data:image/')) photos[id] = p;
  const donnees = { objets, photos };
  const locaux = new Map((await tousLesObjets()).map((o) => [o.id, o]));
  for (const o of donnees.objets) {
    const l = locaux.get(o.id);
    const p = donnees.photos?.[o.id];
    if (l && (l.modifie ?? 0) > (o.modifie ?? 0)) {   // une version plus récente est déjà sur l'appareil : on la garde
      if (p && !(await lirePhoto(o.id))) { await ecrirePhoto(o.id, await (await fetch(p)).blob()); await ecrireObjet({ ...l, photoMaj: Date.now(), modifie: (l.modifie ?? 0) + 1 }); }   // mais on ajoute la photo si elle n'en a pas
      continue;
    }
    await ecrireObjet(p && !o.photoMaj ? { ...o, photoMaj: o.modifie ?? Date.now() } : o);
    if (p) await ecrirePhoto(o.id, await (await fetch(p)).blob());
  }
  prevenir();
  return donnees.objets.length;
}

