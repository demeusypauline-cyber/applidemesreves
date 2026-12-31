// Garde-robe — synchronisation avec Google Drive, par le programme Apps Script de Pauline (garde-robe/drive-sync.gs).
// Objet par objet, la version modifiée le plus récemment l'emporte ; les photos ne voyagent que si elles ont changé.
import { tousLesObjets, ecrireObjet, noterArrivee, lirePhoto, clesPhotos, ecrirePhoto, valider } from './donnees.js';
import { dechiffrerSynchro } from './chiffrement.js';

const CLE_ADRESSE = 'reves-gr-sync';
const CLE_DERNIERE = 'reves-gr-sync-date';
const CLE_SECRETE = 'reves-gr-sync-cle';   // clé secrète : sur l'appareil seulement, jamais dans le dépôt
const CLE_BASE = 'reves-gr-sync-base';   // fiches du jour : dernière version commune aux appareils
const CLE_ABSENTES = 'reves-gr-photos-absentes';
const CLE_PHOTOS_NOTION = 'reves-photos-notion';
const lire = (cle) => { try { return localStorage.getItem(cle) || ''; } catch { return ''; } };
const garder = (cle, v) => { try { if (v) localStorage.setItem(cle, v); else localStorage.removeItem(cle); } catch { /* ignoré */ } };

export const adresse = () => lire(CLE_ADRESSE);
export const derniereSynchro = () => Number(lire(CLE_DERNIERE)) || 0;
export const cleSecrete = () => lire(CLE_SECRETE);
export function changerCle(c) { garder(CLE_SECRETE, c.trim()); }
export function changerAdresse(url) { garder(CLE_ADRESSE, url.trim()); garder(CLE_DERNIERE, ''); }

const enBase64 = (blob) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.readAsDataURL(blob); });
const depuisBase64 = (b64) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };

// Une fiche par jour (même identifiant sur tous les appareils) : si deux appareils l'ont modifiée chacun de leur côté,
// on réunit les deux au lieu de garder seulement la plus récente (sommeil noté sur l'un, humeur sur l'autre).
const REPRISE = Date.UTC(2026, 11, 17);   // avant cette date, les deux appareils avaient la même version : rien à réunir, la plus récente l'emporte
const PAR_JOUR = new Set(['sante-jour', 'cycle', 'corps', 'habitude-jour', 'page-journal']);
export async function reunir(a, b) {
  const [vieux, neuf] = (a.modifie ?? 0) <= (b.modifie ?? 0) ? [a, b] : [b, a], n = { ...vieux }, plein = (v) => v !== null && v !== undefined && v !== '';
  // un sommeil commencé reste en cours, sauf s'il est déjà terminé sur l'autre appareil ou trop vieux
  if (n.siesteDebut && ((neuf.siestes ?? []).concat(neuf).some((x) => x.coucher === n.siesteDebut) || (neuf.modifie ?? 0) - (vieux.modifie ?? 0) > 864e5)) delete n.siesteDebut;
  for (const [k, v] of Object.entries(neuf)) {
    const w = vieux[k];
    const deux = (x, y) => (!plein(x) || (plein(y) && y.includes(x)) ? y ?? x : !plein(y) || x.includes(y) ? x : x + '\n\n' + y);   // deux textes différents : gardés l'un après l'autre
    if (neuf.nature === 'page-journal' && k === 'lumieres' && v && w) n[k] = Array.from({ length: Math.max(v.length, w.length) }, (_, i) => (plein(v[i]) && plein(w[i]) && v[i] !== w[i] ? `${v[i]} / ${w[i]}` : plein(v[i]) ? v[i] : w[i] ?? ''));
    else if (Array.isArray(v) && Array.isArray(w)) { const vus = new Set(v.map((x) => JSON.stringify(x))); n[k] = [...v, ...w.filter((x) => !vus.has(JSON.stringify(x)))]; }
    else if (k === 'faits' && v && w) { n[k] = { ...w }; for (const [h, x] of Object.entries(v)) n[k][h] = Math.max(x ?? 0, w[h] ?? 0); }
    else if (neuf.nature === 'cycle' && typeof v === 'boolean') n[k] = v || w === true;
    else if (neuf.nature === 'page-journal' && k === 'texte') n[k] = deux(v, w);
    else if (plein(v) || !plein(w)) n[k] = v;
  }
  n.modifie = (neuf.modifie ?? 0) + 1;
  return n.nature === 'sante-jour' ? (await import('../sante/sommeil.js')).recalculer(n) : n;
}
// Tout part sans phrase de chiffrement (choix de Pauline, 26 décembre 2026). Une ancienne fiche chiffrée se lit encore si l'appareil a gardé sa phrase.
const phrase = () => lire('reves-gr-sync-phrase');
export const ouvrir = async (o) => {
  if (o.nature !== 'chiffre') return o;
  try { return JSON.parse(await dechiffrerSynchro(o.c, phrase())); } catch { return null; }   // mauvaise clé : on ignore
};
// Une requête qui ne répond plus (téléphone endormi au milieu) est abandonnée : sinon elle bloquerait toutes les synchros suivantes.
const requetes = new Set();
async function requete(url, options, duree, libre) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), duree); if (!libre) requetes.add(c);
  try { const r = await fetch(url, { ...options, signal: c.signal }); if (!r.ok) throw new Error('Drive a répondu ' + r.status); return verifier(await r.json()); } finally { clearTimeout(t); requetes.delete(c); }
}
async function envoyer(url, corps) {
  // texte simple : pas de requête préalable du navigateur, comme pour Méthode des J
  return requete(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...corps, cle: cleSecrete() }) }, 120000, corps.action === 'apercu');
}
async function demander(url, params) {
  return requete(url + (url.includes('?') ? '&' : '?') + new URLSearchParams({ ...params, cle: cleSecrete() }), {}, 45000);
}
const verifier = (j) => { if (j?.erreur === 'cle') throw new Error('Clé secrète refusée'); if (j?.erreur === 'script') throw new Error('Script Drive : ' + j.detail); return j; };

// Aperçu d'un lien (Wishlist) : titre, prix et photo de la page, lus par mon script Drive. Le lien ne passe par aucun autre service.
// « ultra-l&eacute;ger » → « ultra-léger » : certaines boutiques codent les accents de leurs titres
export const enClair = (t) => /&#?\w+;/.test(t ?? '') ? new DOMParser().parseFromString(t, 'text/html').body.textContent : t;
// Ma banque : tout passe par mon script Drive, qui garde la clé (voir finances/banque.js)
export async function demanderBanque(quoi, plus = {}) {
  if (!adresse()) throw new Error('Il faut d’abord la synchronisation Drive'); if (!navigator.onLine) throw new Error('Pas de connexion');
  try { return await requete(adresse(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'banque', quoi, ...plus, cle: cleSecrete() }) }, 120000, true); } catch (e) { throw new Error(/Clé/.test(e.message) ? e.message : 'Le script Drive ne répond pas'); }
}
export async function apercuLien(lien, options = {}) {
  const url = adresse();
  if (!url) throw new Error('Il faut d’abord la synchronisation Drive');
  if (!navigator.onLine) throw new Error('Pas de connexion');
  let r;
  try { r = await envoyer(url, { action: 'apercu', url: lien, ...options }); } catch (e) { throw new Error(/Clé/.test(e.message) ? e.message : 'Le script Drive ne répond pas'); }
  if (r.erreur === 'action inconnue') throw new Error('Le script Drive doit être mis à jour');
  if (r.erreur === 'lien') throw new Error('Ce lien n’est pas valide');
  if (r.erreur === 'page') throw new Error([401, 403, 429, 503].includes(Number(r.code)) ? 'Cette boutique bloque la lecture automatique' : `La page répond ${r.code}`);
  if (r.erreur) throw new Error('Le script Drive n’a pas pu lire ce lien');
  if (!r.prixSur && /^https?:\/\/([^/]+\.)?(intimissimi|calzedonia|tezenis|falconeri)\./i.test(lien)) r = { ...r, prix: null };   // ces boutiques mettent des articles du menu avant le vrai prix
  return r.titre ? { ...r, titre: enClair(r.titre) } : r;
}

// Page lue par le favori Chrome : s'il manque la photo ou le prix, le script Drive essaie à son tour. Ce que le favori a trouvé est toujours gardé.
export async function completerLecture(lu, lien, { photo = !lu.data, prix = !lu.prix } = {}) {
  if (!photo && !prix) return lu;
  const r = await apercuLien(lien, photo ? {} : { sansPhoto: true }).catch(() => null); if (!r) return lu;
  return { ...lu, ...(photo && r.data ? { data: r.data, type: r.type } : {}), ...(prix && r.prix ? { prix: r.prix } : {}) };
}

// photo annoncée par la fiche mais introuvable, ici comme sur Drive
export const photoAbsente = (id) => !!JSON.parse(lire(CLE_ABSENTES) || '{}')[id];
let enCours = null, debut = 0;
// Mes changements : « faits » compte ceux de cet appareil, « partis » ceux que Drive a reçus
let faits = 0, partis = 0, confies = 0, dernierEtat = null;
export function synchroniser() {
  if (enCours) return enCours;
  const vus = faits; debut = Date.now();
  enCours = faire(vus).finally(() => { enCours = null; if (faits > vus) plusTard(200); });   // changé pendant la synchro : ça repart aussitôt
  return enCours;
}
// Ce que le service worker a envoyé à la fermeture de l'appli : { jours: { id: modifie }, mdj }
const envoisFaits = () => new Promise((ok) => {
  const r = indexedDB.open('reves-envois', 1); r.onupgradeneeded = () => r.result.createObjectStore('faits'); r.onerror = () => ok({});
  r.onsuccess = () => { const db = r.result, s = db.transaction('faits').objectStore('faits'), a = s.get('jours'), b = s.get('mdj'); s.transaction.oncomplete = () => { db.close(); ok({ jours: a.result, mdj: b.result }); }; s.transaction.onabort = () => { db.close(); ok({}); }; };
}).catch(() => ({}));

async function faire(vus) {
  const url = adresse();
  if (!url || !navigator.onLine) return { etat: url ? 'hors-ligne' : 'sans-adresse' };
  // rien de neuf sur Drive : le script répond « inchangé » au lieu de tout renvoyer (un script plus ancien renvoie tout)
  if (dernierEtat?.url !== url) dernierEtat = null;
  const rep = await demander(url, { action: 'etat', ...(dernierEtat?.version ? { depuis: dernierEtat.version } : {}) });
  if (!rep.inchange || !dernierEtat) dernierEtat = { url, version: rep.version ?? null, objets: new Map((rep.objets ?? []).map((o) => [o.id, o])) };
  const serveur = dernierEtat.objets, photosLa = new Map([...serveur.values()].map((o) => [o.id, o.photoMaj ?? 0]));   // les photos que Drive avait au départ
  const locaux = new Map((await tousLesObjets()).map((o) => [o.id, o]));
  // une photo est sur l'appareil mais sa fiche ne le dit pas (importée, ou effacée par une version sans photo) : on la remet sur la fiche
  let recus = 0;
  for (const id of await clesPhotos()) {
    const o = locaux.get(id);
    if (!o || o.supprime || o.photoMaj !== undefined || !(await lirePhoto(id))) continue;
    const n = { ...o, photoMaj: Date.now(), modifie: (o.modifie ?? 0) + 1 };
    await ecrireObjet(n); locaux.set(id, n); recus++;
  }
  const base = JSON.parse(lire(CLE_BASE) || '{}'), jours = (await envoisFaits()).jours ?? {};
  for (const id in jours) if (jours[id] > (base[id] ?? 0)) base[id] = jours[id];
  for (const c of serveur.values()) {
    const o = c.nature === 'chiffre' || PAR_JOUR.has(c.nature) ? await ouvrir(c) : null, l = o && locaux.get(o.id);
    if (!l || (o !== c && serveur.has(o.id)) || !PAR_JOUR.has(o.nature) || l.supprime || o.supprime || !valider(o) || l.modifie === o.modifie || l.modifie === base[o.id] || o.modifie === base[o.id] || Math.min(l.modifie ?? 0, o.modifie ?? 0) < REPRISE) continue;
    const n = await reunir(l, o); noterArrivee(l, n); await ecrireObjet(n); locaux.set(n.id, n); recus++;
  }
  // 1. objets : on envoie ce qui est plus récent ici ; Drive fusionne et renvoie l'état commun
  const aEnvoyer = [...locaux.values()].filter((o) => { const d = serveur.get(o.id); return !d || (o.modifie ?? 0) > (d.modifie ?? 0); });
  // la fiche n'annonce sa photo qu'une fois la photo arrivée sur Drive : un envoi coupé est repris à la synchro suivante
  const photoDistante = (o) => photosLa.get(o.id) ?? 0;
  const sansAnnonce = (o) => { if (o.supprime || (o.photoMaj ?? 0) <= photoDistante(o)) return o; const c = { ...o }; if (photoDistante(o)) c.photoMaj = photoDistante(o); else delete c.photoMaj; return c; };
  const deposer = async (objets) => {
    const r = await envoyer(url, { action: 'objets', objets, bref: true }), avant = dernierEtat?.version;
    for (const o of r.objets ?? objets) serveur.set(o.id, o);
    if (dernierEtat?.objets === serveur) dernierEtat.version = r.version && r.avant === avant ? r.version : null;   // quelqu'un d'autre a écrit entre-temps : je relirai tout
  };
  if (aEnvoyer.length) await deposer(aEnvoyer.map(sansAnnonce));
  const commun = [...serveur.values()];
  const ouverts = (await Promise.all(commun.map(ouvrir))).filter((o) => o && valider(o));   // une fiche mal formée venue de Drive est ignorée
  const aRecevoir = new Set();
  for (const o of ouverts) {
    const l = locaux.get(o.id);
    if (!l || (o.modifie ?? 0) > (l.modifie ?? 0)) {
      // version plus récente qui ignore ma photo (photoMaj absente ; null = photo retirée exprès) : je garde la photo
      const n = l?.photoMaj && !o.supprime && o.photoMaj === undefined && await lirePhoto(o.id) ? { ...o, photoMaj: l.photoMaj } : o;
      noterArrivee(l, n); await ecrireObjet(n); locaux.set(o.id, n); recus++;
      if (n === o && (o.photoMaj ?? 0) > (l?.photoMaj ?? 0)) aRecevoir.add(o.id);
    }
  }
  for (const o of ouverts) if (PAR_JOUR.has(o.nature)) base[o.id] = locaux.get(o.id)?.modifie ?? o.modifie;
  garder(CLE_BASE, JSON.stringify(base));
  if (recus) { window.dispatchEvent(new Event('gr-synchronise')); recus = 0; }   // l'écran se met à jour tout de suite, sans attendre les photos
  // 2. photos : la plus récente des deux l'emporte. Une photo qui échoue n'arrête pas les autres ; elle est retentée à la synchro suivante.
  let erreur = null, rates = 0, arrivees = [];
  const annoncer = async () => {   // les fiches dont la photo vient d'arriver sur Drive
    if (!arrivees.length) return;
    const actuels = new Map((await tousLesObjets()).map((o) => [o.id, o])), lot = [];
    for (const { id, photoMaj } of arrivees) {
      const o = actuels.get(id); if (!o || o.supprime || o.photoMaj !== photoMaj) continue;   // changée entre-temps : la prochaine synchro s'en charge
      const n = { ...o, modifie: (o.modifie ?? 0) + 1 }; await ecrireObjet(n); lot.push(n);
    }
    arrivees = [];
    if (lot.length) await deposer(lot);
  };
  const absentes = JSON.parse(lire(CLE_ABSENTES) || '{}');   // photos introuvables sur Drive : redemandées au plus une fois par jour
  const aPrendre = []; let coupe = false;
  for (const o of locaux.values()) {
    if (rates >= 3) break;
    if (faits > vus) { coupe = true; break; }   // je viens de changer quelque chose : ça passe avant les photos
    const ici = o.photoMaj ?? 0, labas = photoDistante(o);
    try {
      if (o.supprime) { if (ici > labas) await envoyer(url, { action: 'photo', id: o.id, data: null }); continue; }
      if (!ici) continue;
      const blob = aRecevoir.has(o.id) ? null : await lirePhoto(o.id);
      if (blob) {
        if (ici <= labas) continue;
        const r = await envoyer(url, { action: 'photo', id: o.id, data: await enBase64(blob) });
        if (!r?.ok) throw new Error('Photo refusée');
        arrivees.push({ id: o.id, photoMaj: ici }); if (arrivees.length >= 5) await annoncer();
      } else if (labas && !(Date.now() - (absentes[o.id] ?? 0) < 864e5)) {
        aPrendre.push(o.id); continue;
      }
      rates = 0;
    } catch (e) { erreur = e; rates++; }
  }
  try { await annoncer(); } catch (e) { erreur = e; }
  // les photos à recevoir arrivent quatre par quatre
  let manques = 0;
  const prendre = async () => {
    while (aPrendre.length && manques < 3) {
      if (faits > vus) { coupe = true; return; }
      const id = aPrendre.shift();
      try {
        const r = await demander(url, { action: 'photo', id });
        if (r.data) { await ecrirePhoto(id, depuisBase64(r.data)); delete absentes[id]; recus++; }
        else absentes[id] = Date.now();   // rien là-bas : on n'efface jamais une photo d'ici
      } catch (e) { erreur = e; manques++; }
    }
  };
  await Promise.all([prendre(), prendre(), prendre(), prendre()]);
  garder(CLE_ABSENTES, Object.keys(absentes).length ? JSON.stringify(absentes) : '');
  // 3. une seule fois : les photos des photos de produits, déposées dans le dossier Drive sans passer par l'appli
  if (!lire(CLE_PHOTOS_NOTION) && !coupe) {
    for (const o of await tousLesObjets()) {
      if (!o.id.startsWith('beaute-notion-') || o.supprime || await lirePhoto(o.id)) continue;
      const r = await demander(url, { action: 'photo', id: o.id });
      if (r.data) { await ecrirePhoto(o.id, depuisBase64(r.data)); recus++; }
    }
    garder(CLE_PHOTOS_NOTION, '1');
  }
  if (erreur) { if (recus) window.dispatchEvent(new Event('gr-synchronise')); throw erreur; }
  if (!coupe) partis = Math.max(partis, vus);
  garder(CLE_DERNIERE, String(Date.now()));
  if (recus) window.dispatchEvent(new Event('gr-synchronise'));
  window.dispatchEvent(new Event('gr-synchro-faite'));
  return { etat: 'ok', envoyes: aEnvoyer.length, recus };
}

// Synchronisation automatique : tout de suite à l'ouverture et au retour dans l'appli, une seconde après un changement, et à la fermeture.
let minuteur = null, echecs = 0;
const lancer = () => synchroniser().then(() => { echecs = 0; }, () => { if (echecs++ < 4) plusTard(2000 * 3 ** (echecs - 1)); });   // raté : 2 s, 6 s, 18 s, 54 s
function plusTard(delai = 1000) { clearTimeout(minuteur); minuteur = setTimeout(lancer, delai); }
// L'appli se ferme ou passe derrière : la page peut s'arrêter d'un instant à l'autre. Le service worker, lui, continue : il envoie ce qui n'est pas encore parti.
const MDJ = 'mes-exercices-v1';
function confier() {
  const url = adresse(); if (!url || !navigator.onLine) return;
  const n = (k) => Number(lire(k)) || 0, commun = n(MDJ + '-sync-commun'), maj = n(MDJ + '-modif'), mdj = commun && maj > commun ? { maj, depuis: commun, texte: lire(MDJ) } : null;
  if (partis >= faits && !mdj) return;
  if (confies === faits + '/' + maj) return; confies = faits + '/' + maj;
  const sw = navigator.serviceWorker?.controller;
  if (sw) sw.postMessage({ type: 'envoyer-avant-fermeture', url, cle: cleSecrete(), base: JSON.parse(lire(CLE_BASE) || '{}'), mdj }); else lancer();
}
// Méthode des J envoyée à la fermeture : son repère avance, pour qu'elle ne refasse pas une fusion avec elle-même
async function suivreMdj() { const { mdj } = await envoisFaits(); if (mdj && mdj > (Number(lire(MDJ + '-sync-commun')) || 0) && mdj <= (Number(lire(MDJ + '-modif')) || 0)) garder(MDJ + '-sync-commun', String(mdj)); }
// Les écouteurs ne sont posés qu'une fois, même si l'adresse change plusieurs fois.
let demarree = false;
export function demarrerSynchroAuto() {
  if (demarree) return lancer();
  demarree = true;
  window.addEventListener('gr-modifie', () => { faits++; if (document.visibilityState === 'hidden') confier(); else plusTard(); });
  window.addEventListener('online', () => { echecs = 0; lancer(); });
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') return confier();
    echecs = 0; if (enCours && Date.now() - debut > 20000) { requetes.forEach((c) => c.abort()); await enCours.catch(() => {}); }   // restée bloquée pendant le sommeil du téléphone
    await suivreMdj(); lancer();
  });
  window.addEventListener('pagehide', confier);
  let tour = 0;   // appli laissée ouverte : ce que l'autre appareil a changé arrive en 20 s (60 s avec un ancien script, qui renvoie tout à chaque fois)
  setInterval(() => { if (++tour % 3 && !dernierEtat?.version) return; if (document.visibilityState === 'visible' && navigator.onLine) lancer(); }, 20000);
  suivreMdj().catch(() => {}); return lancer();
}
