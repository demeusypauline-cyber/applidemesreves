// Garde-robe — synchronisation avec Google Drive, par le programme Apps Script de Pauline (garde-robe/drive-sync.gs).
// Objet par objet, la version modifiée le plus récemment l'emporte ; les photos ne voyagent que si elles ont changé.
import { tousLesObjets, ecrireObjet, lirePhoto, ecrirePhoto } from './donnees.js';

const CLE_ADRESSE = 'reves-gr-sync';
const CLE_DERNIERE = 'reves-gr-sync-date';
const CLE_PHOTOS_NOTION = 'reves-photos-notion';
const lire = (cle) => { try { return localStorage.getItem(cle) || ''; } catch { return ''; } };
const garder = (cle, v) => { try { if (v) localStorage.setItem(cle, v); else localStorage.removeItem(cle); } catch { /* ignoré */ } };

export const adresse = () => lire(CLE_ADRESSE);
export const derniereSynchro = () => Number(lire(CLE_DERNIERE)) || 0;
export function changerAdresse(url) { garder(CLE_ADRESSE, url.trim()); garder(CLE_DERNIERE, ''); }

const enBase64 = (blob) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.readAsDataURL(blob); });
const depuisBase64 = (b64) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };

async function envoyer(url, corps) {
  // texte simple : pas de requête préalable du navigateur, comme pour Méthode des J
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corps) });
  if (!r.ok) throw new Error('Drive a répondu ' + r.status);
  return r.json();
}
async function demander(url, params) {
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + new URLSearchParams(params));
  if (!r.ok) throw new Error('Drive a répondu ' + r.status);
  return r.json();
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
  const locaux = new Map((await tousLesObjets()).map((o) => [o.id, o]));
  // 1. objets : on envoie ce qui est plus récent ici ; Drive fusionne et renvoie l'état commun
  const aEnvoyer = [...locaux.values()].filter((o) => !serveur.has(o.id) || (o.modifie ?? 0) > (serveur.get(o.id).modifie ?? 0));
  const commun = aEnvoyer.length ? (await envoyer(url, { action: 'objets', objets: aEnvoyer })).objets : [...serveur.values()];
  let recus = 0;
  for (const o of commun) {
    const l = locaux.get(o.id);
    if (!l || (o.modifie ?? 0) > (l.modifie ?? 0)) { await ecrireObjet(o); recus++; }
  }
  // 2. photos : la plus récente des deux l'emporte
  for (const o of commun) {
    const ici = locaux.get(o.id)?.photoMaj ?? 0;
    const labas = serveur.get(o.id)?.photoMaj ?? 0;
    if (ici > labas) {
      const blob = o.supprime ? null : await lirePhoto(o.id);
      await envoyer(url, { action: 'photo', id: o.id, data: blob ? await enBase64(blob) : null });
    } else if (labas > ici) {
      const r = await demander(url, { action: 'photo', id: o.id });
      await ecrirePhoto(o.id, r.data ? depuisBase64(r.data) : null);
      recus++;
    }
  }
  // 3. une seule fois : les photos des produits repris de Notion, déposées dans le dossier Drive sans passer par l'appli
  if (!lire(CLE_PHOTOS_NOTION)) {
    for (const o of await tousLesObjets()) {
      if (!o.id.startsWith('beaute-notion-') || o.supprime || await lirePhoto(o.id)) continue;
      const r = await demander(url, { action: 'photo', id: o.id });
      if (r.data) { await ecrirePhoto(o.id, depuisBase64(r.data)); recus++; }
    }
    garder(CLE_PHOTOS_NOTION, '1');
  }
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
  plusTard();
}
