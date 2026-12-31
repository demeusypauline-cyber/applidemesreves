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
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); ouverture = null; }; ok(r.result); };
    r.onerror = () => { ouverture = null; ko(r.error); };   // un échec passager n'empêche pas de réessayer
  });
  return ouverture;
}

async function operation(magasin, mode, action) {
  let db = await base(), tx;
  // le téléphone a pu fermer la base pendant que l'appli dormait : on la rouvre
  try { tx = db.transaction(magasin, mode); } catch (e) { if (e.name !== 'InvalidStateError') throw e; ouverture = null; db = await base(); tx = db.transaction(magasin, mode); }
  return new Promise((ok, ko) => {
    const resultat = action(tx.objectStore(magasin));
    tx.oncomplete = () => ok(resultat?.result);
    tx.onerror = tx.onabort = () => ko(tx.error ?? new Error('Enregistrement impossible'));
  });
}

// Chaque changement fait par Pauline prévient la synchronisation Drive (événement « gr-modifie »).
const prevenir = () => window.dispatchEvent(new Event('gr-modifie'));

// Tous les objets, y compris les traces de suppression (pour la synchronisation).
// Une page les demande jusqu'à dix fois : la dernière lecture reste en mémoire tant que rien n'est écrit. Chacun reçoit sa copie, comme si elle sortait de la base.
let memoire = null, tour = 0;
const autres = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('reves-objets'), oublier = () => { memoire = null; tour++; };
autres?.addEventListener('message', oublier);   // une autre fenêtre de l'appli a écrit
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) oublier(); });
export async function tousLesObjets() {
  if (!memoire) { const t = tour, lecture = operation('objets', 'readonly', (s) => s.getAll()); memoire = lecture; lecture.then(() => { if (t !== tour && memoire === lecture) memoire = null; }, () => { if (memoire === lecture) memoire = null; }); }
  return structuredClone(await memoire);
}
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
export async function ecrireObjet(objet) {   // sans prévenir (synchronisation)
  oublier(); try { return await operation('objets', 'readwrite', (s) => s.put(objet)); } finally { oublier(); autres?.postMessage(1); }
}
// Deux valeurs pareilles (l'ordre des champs ne compte pas)
const pareil = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)
  && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => k in b && pareil(a[k], b[k])));
const vide = (v) => v === undefined || v === null || v === '';
const memeChamp = (a, b, k) => pareil(a[k], b[k]) || (k !== 'photoMaj' && vide(a[k]) && vide(b[k]));
const cles = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== 'modifie');
// Une fiche changée sur l'autre appareil arrive pendant que sa fenêtre est ouverte ici : la fenêtre montre encore l'ancienne.
// Je retiens les champs venus de là-bas ; en enregistrant, ceux que je n'ai pas touchés gardent la nouvelle valeur.
const arrivees = new Map();   // id → { avant, champs: Map(champ → valeur reçue) }
export function noterArrivee(avant, apres) {
  if (!avant || avant.supprime || apres.supprime || typeof document === 'undefined' || !document.querySelector('dialog[open]')) return;
  const a = arrivees.get(avant.id) ?? { avant, champs: new Map() };
  for (const k of cles(avant, apres)) if (!memeChamp(avant, apres, k)) a.champs.set(k, apres[k]);
  arrivees.set(avant.id, a);
}
if (typeof document !== 'undefined') document.addEventListener('close', () => setTimeout(() => { if (!document.querySelector('dialog[open]')) arrivees.clear(); }, 1500), true);
// Enregistrer : une fiche ouverte puis refermée sans rien changer n'est pas « modifiée » (sinon elle écraserait la version plus récente de l'autre appareil).
export async function enregistrerObjet(objet) {
  const recu = arrivees.get(objet.id);
  if (recu) {
    objet = { ...objet };
    for (const [k, v] of recu.champs) { if (!memeChamp(objet, recu.avant, k)) recu.champs.delete(k); else if (v === undefined) delete objet[k]; else objet[k] = v; }
  }
  const ici = await operation('objets', 'readonly', (s) => s.get(objet.id));
  if (ici && cles(ici, objet).every((k) => memeChamp(ici, objet, k))) return;
  await ecrireObjet(objet); prevenir();
}
export const lirePhoto = (id) => operation('photos', 'readonly', (s) => s.get(id));
export const clesPhotos = () => operation('photos', 'readonly', (s) => s.getAllKeys());
export const ecrirePhoto = (id, blob) => { adresses.delete(id); return operation('photos', 'readwrite', (s) => s.put(blob, id)).finally(() => { adresses.delete(id); autres?.postMessage(1); }); };
// L'adresse d'une photo à montrer : gardée tant que la photo ne change pas (une liste redessinée à chaque lettre tapée ne la relit pas). '' s'il n'y en a pas.
const adresses = new Map(); autres?.addEventListener('message', () => adresses.clear());
export function adressePhoto(id) { if (!adresses.has(id)) adresses.set(id, lirePhoto(id).then((b) => (b ? URL.createObjectURL(b) : '')).catch(() => '')); return adresses.get(id); }
// Remplit d'un coup les cases qui attendent une photo ; poser(case, adresse) si l'image ne remplace pas tout
export const montrerPhotos = (racine, cle = 'couv', poser = (s, u) => { s.innerHTML = `<img src="${u}" alt="" loading="lazy" decoding="async">`; }) => Promise.all([...racine.querySelectorAll(`[data-${cle}]`)].map(async (s) => { const u = await adressePhoto(s.dataset[cle]); if (u && s.isConnected) poser(s, u); }));
export const enregistrerPhoto = ecrirePhoto;
// Photos qui n'appartiennent plus à rien : leur clé n'est écrite dans aucune fiche vivante
export async function photosOrphelines() {
  const [cles, l] = await Promise.all([clesPhotos(), vivants()]), ids = new Set(l.map((o) => o.id)), tout = cles.some((k) => !ids.has(k)) ? JSON.stringify(l) : '';
  return cles.filter((k) => !ids.has(k) && !tout.includes(String(k)));
}
export async function oublierPhotos(cles) { for (const k of cles) { adresses.delete(k); await operation('photos', 'readwrite', (s) => s.delete(k)); } }
// Supprimer laisse une trace datée : l'autre appareil supprimera l'objet à la prochaine synchronisation.
export async function supprimerObjet(id) {
  const maintenant = Date.now();
  await ecrireObjet({ id, supprime: true, modifie: maintenant, photoMaj: maintenant });
  adresses.delete(id); await operation('photos', 'readwrite', (s) => s.delete(id));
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
  const c = toile.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, toile.width, toile.height);   // le JPEG n'a pas de transparence : sans fond, elle devient noire
  c.drawImage(image, 0, 0, toile.width, toile.height);
  return new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.82));
}

// Sauvegarde : un fichier .json avec les objets et leurs photos.
const enTexte = (blob) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(blob); });
// Méthode des J : ses données vivent à part (localStorage). La sauvegarde commune les lit ; elle n'en remplace jamais.
const J = 'mes-exercices-v1';
export function methodeDesJ() {
  try { const donnees = JSON.parse(localStorage.getItem(J)); return donnees ? { maj: Number(localStorage.getItem(J + '-modif')) || 0, donnees } : null; } catch { return null; }
}
// Retour d'une sauvegarde : remise en place si l'appareil n'a aucun exercice ; sinon rangée dans « Restaurer une ancienne sauvegarde » de la Méthode des J.
function rendreMethodeDesJ(s) {
  if (!Array.isArray(s?.donnees?.ex) || !s.donnees.ex.length) return '';
  const ici = methodeDesJ();
  if (JSON.stringify(ici?.donnees) === JSON.stringify(s.donnees)) return 'Méthode des J : déjà à jour.';
  if (!ici?.donnees?.ex?.length) { localStorage.setItem(J, JSON.stringify(s.donnees)); localStorage.setItem(J + '-modif', String(s.maj || Date.now())); return 'Méthode des J remise en place.'; }
  let v = []; try { v = JSON.parse(localStorage.getItem(J.replace('v1', 'versions'))) ?? []; } catch { /* aucune version */ }
  localStorage.setItem(J.replace('v1', 'versions'), JSON.stringify([{ ts: s.maj || Date.now(), label: 'Sauvegarde de toute l’appli', data: s.donnees }, ...v].slice(0, 10)));
  return 'Méthode des J : rien de remplacé, la version importée est dans « Restaurer une ancienne sauvegarde ».';
}
export async function exporter(motDePasse = '') {
  const objets = await vivants();
  const photos = {};
  for (const o of objets) { const p = await lirePhoto(o.id); if (p) photos[o.id] = await enTexte(p); }
  const clair = JSON.stringify({ format: 'garde-robe-1', objets, photos, methodeDesJ: methodeDesJ() });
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
export async function importer(fichier, motDePasse = '', infos = {}) {
  let brut = JSON.parse(await fichier.text());
  if (brut?.format === 'garde-robe-2') {
    if (!motDePasse) throw new Error('Cette sauvegarde est chiffrée : saisis son mot de passe.');
    brut = JSON.parse(await (await import('./chiffrement.js')).dechiffrer(brut, motDePasse));
  }
  if (Array.isArray(brut)) brut = { format: 'garde-robe-1', objets: brut };   // anciennes sauvegardes du Drive : la liste seule
  if (brut?.format !== 'garde-robe-1' || !Array.isArray(brut.objets)) throw new Error('Ce fichier n’est pas une sauvegarde de l’appli.');
  // contrôle avant d'écrire quoi que ce soit : chaque objet doit avoir un id texte ; seules les photos intégrées (data:image/) sont acceptées
  // anciennes sauvegardes du Drive : certaines fiches y étaient chiffrées
  const messages = []; let fermes = 0;
  if (brut.objets.some((o) => o?.nature === 'chiffre')) {
    const { ouvrir } = await import('./synchro.js');
    brut.objets = (await Promise.all(brut.objets.map(async (o) => { const x = o ? await ouvrir(o) : null; if (o?.nature === 'chiffre' && !x) fermes++; return x; }))).filter(Boolean);
    if (fermes) messages.push(`${fermes} anciennes fiches chiffrées n’ont pas pu être lues.`);
  }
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
  try { const m = rendreMethodeDesJ(brut.methodeDesJ); if (m) messages.push(m); } catch { messages.push('Méthode des J : pas assez de place sur l’appareil.'); }
  infos.messages = messages; infos.recharger = messages.some((m) => /remise en place/.test(m));   // la Méthode des J relit ses données
  prevenir();
  return donnees.objets.length;
}

