// Garde-robe — synchronisation avec Google Drive, par le programme Apps Script de Pauline (garde-robe/drive-sync.gs).
// Objet par objet, la version modifiée le plus récemment l'emporte ; les photos ne voyagent que si elles ont changé.
import { tousLesObjets, ecrireObjet, lirePhoto, clesPhotos, ecrirePhoto, valider } from './donnees.js';
import { chiffrerSynchro, dechiffrerSynchro, empreinteId } from './chiffrement.js';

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
// Phrase de chiffrement : jamais envoyée au script. Sans elle, les fiches sensibles ne quittent pas l'appareil.
export const phrase = () => lire('reves-gr-sync-phrase');
export const phraseFausse = () => !!lire('reves-gr-phrase-erreur');
export function changerPhrase(t) { garder('reves-gr-sync-phrase', t.trim()); }
export function changerAdresse(url) { garder(CLE_ADRESSE, url.trim()); garder(CLE_DERNIERE, ''); }

const enBase64 = (blob) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.readAsDataURL(blob); });
const depuisBase64 = (b64) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };

// Fiches sensibles : elles partent chiffrées avec la phrase de chiffrement et sous un identifiant haché ; sans phrase, elles restent sur l'appareil.
// La santé (sommeil, humeur, cycle, corps) part sans phrase, comme les autres fiches : choix de Pauline, 26 décembre 2026.
const SENSIBLES = new Set(['depense', 'enveloppe', 'abonnement', 'epargne', 'finance-reglage', 'seance-bien-etre', 'gratitude', 'page-journal', 'memo', 'habitude', 'habitude-jour']);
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
const fermer = async (o) => {
  if (!SENSIBLES.has(o.nature)) return o;
  return { id: await empreinteId(o.id, phrase()), nature: 'chiffre', modifie: o.modifie, supprime: o.supprime ?? false, photoMaj: o.photoMaj, c: await chiffrerSynchro(JSON.stringify(o), phrase()) };
};
export const ouvrir = async (o) => {
  if (o.nature !== 'chiffre') return o;
  try { return JSON.parse(await dechiffrerSynchro(o.c, phrase())); } catch { return null; }   // mauvaise clé : on ignore
};
async function envoyer(url, corps) {
  // texte simple : pas de requête préalable du navigateur, comme pour Méthode des J
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...corps, cle: cleSecrete() }) });
  if (!r.ok) throw new Error('Drive a répondu ' + r.status);
  return verifier(await r.json());
}
async function demander(url, params) {
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + new URLSearchParams({ ...params, cle: cleSecrete() }));
  if (!r.ok) throw new Error('Drive a répondu ' + r.status);
  return verifier(await r.json());
}
const verifier = (j) => { if (j?.erreur === 'cle') throw new Error('Clé secrète refusée'); if (j?.erreur === 'script') throw new Error('Script Drive : ' + j.detail); return j; };

// Aperçu d'un lien (Wishlist) : titre, prix et photo de la page, lus par mon script Drive. Le lien ne passe par aucun autre service.
export async function apercuLien(lien, options = {}) {
  const url = adresse();
  if (!url) throw new Error('Il faut d’abord la synchronisation Drive');
  if (!navigator.onLine) throw new Error('Pas de connexion');
  let r;
  try { r = await envoyer(url, { action: 'apercu', url: lien, ...options }); } catch (e) { throw new Error(/Clé/.test(e.message) ? e.message : 'Le script Drive ne répond pas'); }
  if (r.erreur === 'action inconnue') throw new Error('Le script Drive doit être mis à jour');
  if (r.erreur === 'lien') throw new Error('Ce lien n’est pas valide');
  if (r.erreur === 'page') throw new Error(`La page répond ${r.code}`);
  if (r.erreur) throw new Error('Le script Drive n’a pas pu lire ce lien');
  return r;
}

let enCours = null;
export function synchroniser() {
  enCours ??= faire().finally(() => { enCours = null; });
  return enCours;
}

async function faire() {
  const url = adresse();
  if (!url || !navigator.onLine) return { etat: url ? 'hors-ligne' : 'sans-adresse' };
  const serveur = new Map(((await demander(url, { action: 'etat' })).objets ?? []).map((o) => [o.id, o]));
  // une phrase différente de celle des autres appareils : on n'envoie rien de sensible (pas de doublons chiffrés) et on le signale dans Paramètres
  let fausse = false;
  if (phrase()) { const t = [...serveur.values()].find((o) => o.nature === 'chiffre'); if (t) { try { await dechiffrerSynchro(t.c, phrase()); } catch { fausse = true; } } }
  garder('reves-gr-phrase-erreur', fausse ? '1' : '');
  const aPhrase = !!phrase() && !fausse;
  const locaux = new Map((await tousLesObjets()).map((o) => [o.id, o]));
  // une photo est sur l'appareil mais sa fiche ne le dit pas (importée, ou effacée par une version sans photo) : on la remet sur la fiche
  let recus = 0;
  for (const id of await clesPhotos()) {
    const o = locaux.get(id);
    if (!o || o.supprime || o.photoMaj !== undefined || !(await lirePhoto(id))) continue;
    const n = { ...o, photoMaj: Date.now(), modifie: (o.modifie ?? 0) + 1 };
    await ecrireObjet(n); locaux.set(id, n); recus++;
  }
  const base = JSON.parse(lire(CLE_BASE) || '{}');
  for (const c of serveur.values()) {
    if (c.nature === 'chiffre' ? !aPhrase : SENSIBLES.has(c.nature) || !PAR_JOUR.has(c.nature)) continue;
    const o = await ouvrir(c), l = o && locaux.get(o.id);
    if (!l || !PAR_JOUR.has(o.nature) || l.supprime || o.supprime || !valider(o) || l.modifie === o.modifie || l.modifie === base[o.id] || o.modifie === base[o.id] || Math.min(l.modifie ?? 0, o.modifie ?? 0) < REPRISE) continue;
    const n = await reunir(l, o); await ecrireObjet(n); locaux.set(n.id, n); recus++;
  }
  // 1. objets : on envoie ce qui est plus récent ici ; Drive fusionne et renvoie l'état commun
  const idDistant = new Map();
  for (const o of locaux.values()) idDistant.set(o.id, SENSIBLES.has(o.nature) && aPhrase ? await empreinteId(o.id, phrase()) : o.id);
  const aEnvoyer = [...locaux.values()].filter((o) => aPhrase || !SENSIBLES.has(o.nature)).filter((o) => { const d = serveur.get(idDistant.get(o.id)); return !d || (o.modifie ?? 0) > (d.modifie ?? 0); });
  // la fiche n'annonce sa photo qu'une fois la photo arrivée sur Drive : un envoi coupé est repris à la synchro suivante
  const photoDistante = (o) => serveur.get(idDistant.get(o.id))?.photoMaj ?? 0;
  const sansAnnonce = (o) => { if (o.supprime || (o.photoMaj ?? 0) <= photoDistante(o)) return o; const c = { ...o }; if (photoDistante(o)) c.photoMaj = photoDistante(o); else delete c.photoMaj; return c; };
  const commun = aEnvoyer.length ? (await envoyer(url, { action: 'objets', objets: await Promise.all(aEnvoyer.map(sansAnnonce).map(fermer)) })).objets : [...serveur.values()];
  const ouverts = (await Promise.all(commun.map(ouvrir))).filter((o) => o && valider(o));   // une fiche mal formée venue de Drive est ignorée
  const aRecevoir = new Set();
  for (const o of ouverts) {
    const l = locaux.get(o.id); if (!l) idDistant.set(o.id, SENSIBLES.has(o.nature) ? await empreinteId(o.id, phrase()) : o.id);
    if (!l || (o.modifie ?? 0) > (l.modifie ?? 0)) {
      // version plus récente qui ignore ma photo (photoMaj absente ; null = photo retirée exprès) : je garde la photo
      const n = l?.photoMaj && !o.supprime && o.photoMaj === undefined && await lirePhoto(o.id) ? { ...o, photoMaj: l.photoMaj } : o;
      await ecrireObjet(n); locaux.set(o.id, n); recus++;
      if (n === o && (o.photoMaj ?? 0) > (l?.photoMaj ?? 0)) aRecevoir.add(o.id);
    }
  }
  for (const o of ouverts) if (PAR_JOUR.has(o.nature)) base[o.id] = o.modifie;
  garder(CLE_BASE, JSON.stringify(base));
  // purge des anciennes copies en clair, APRÈS l'écriture locale, et seulement quand la copie chiffrée équivalente existe déjà (le script le revérifie)
  if (aPhrase) {
    const paires = [];
    for (const o of serveur.values()) if (SENSIBLES.has(o.nature)) paires.push({ id: o.id, hache: await empreinteId(o.id, phrase()) });
    if (paires.length) await envoyer(url, { action: 'purger', paires });
  }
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
    if (lot.length) await envoyer(url, { action: 'objets', objets: await Promise.all(lot.map(fermer)) });
  };
  const absentes = JSON.parse(lire(CLE_ABSENTES) || '{}');   // photos introuvables sur Drive : redemandées au plus une fois par jour
  for (const o of locaux.values()) {
    if (rates >= 3) break;
    if (SENSIBLES.has(o.nature) && !aPhrase) continue;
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
        const r = await demander(url, { action: 'photo', id: o.id });
        if (r.data) { await ecrirePhoto(o.id, depuisBase64(r.data)); delete absentes[o.id]; recus++; }
        else absentes[o.id] = Date.now();   // rien là-bas : on n'efface jamais une photo d'ici
      }
      rates = 0;
    } catch (e) { erreur = e; rates++; }
  }
  try { await annoncer(); } catch (e) { erreur = e; }
  garder(CLE_ABSENTES, Object.keys(absentes).length ? JSON.stringify(absentes) : '');
  // 3. une seule fois : les photos des photos de produits, déposées dans le dossier Drive sans passer par l'appli
  if (!lire(CLE_PHOTOS_NOTION)) {
    for (const o of await tousLesObjets()) {
      if (!o.id.startsWith('beaute-notion-') || o.supprime || await lirePhoto(o.id)) continue;
      const r = await demander(url, { action: 'photo', id: o.id });
      if (r.data) { await ecrirePhoto(o.id, depuisBase64(r.data)); recus++; }
    }
    garder(CLE_PHOTOS_NOTION, '1');
  }
  if (erreur) { if (recus) window.dispatchEvent(new Event('gr-synchronise')); throw erreur; }
  garder(CLE_DERNIERE, String(Date.now()));
  if (recus) window.dispatchEvent(new Event('gr-synchronise'));
  window.dispatchEvent(new Event('gr-synchro-faite'));
  return { etat: 'ok', envoyes: aEnvoyer.length, recus };
}

// Synchronisation automatique : au démarrage, au retour d'Internet ou dans l'appli, et 3 s après un changement.
let minuteur = null;
const plusTard = () => { clearTimeout(minuteur); minuteur = setTimeout(() => synchroniser().catch(() => {}), 3000); };
// Les écouteurs ne sont posés qu'une fois, même si l'adresse change plusieurs fois.
let demarree = false;
export function demarrerSynchroAuto() {
  if (demarree) return plusTard();
  demarree = true;
  window.addEventListener('gr-modifie', plusTard);
  window.addEventListener('online', plusTard);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') plusTard(); });
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) plusTard(); }, 60000);   // appli laissée ouverte : on va chercher ce que l'autre appareil a changé
  plusTard();
}
