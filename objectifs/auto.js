// Objectifs qui avancent tout seuls : « où j'en suis » vient d'une autre sphère (objectif.suit = { type, id }).
import { tousLesObjets, enregistrerObjet, methodeDesJ } from '../garde-robe/donnees.js';
import { joursComplets } from '../habitudes/auto.js';
import { estFait } from '../habitudes/habitudes.js';
import { joursParSport } from '../sport/index.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
// Ce que je peux suivre : [valeur, libellé]
export function sourcesPossibles(objets) {
  const la = objets.filter((o) => !o.supprime), de = (n) => la.filter((o) => o.nature === n);
  return [...de('epargne').map((e) => ['epargne:' + e.id, `Épargne · ${e.nom}`]), ...de('habitude').map((h) => ['habitude:' + h.id, `Habitude · ${h.nom}`]), ['sport:', 'Mes jours de sport'], ['livres:', 'Mes livres lus']];
}
export const enTexte = (s) => (s ? `${s.type}:${s.id ?? ''}` : '');
export const depuisTexte = (t) => { if (!t) return null; const i = t.indexOf(':'); return { type: t.slice(0, i), id: t.slice(i + 1) }; };
// Valeur du jour : l'épargne donne son montant ; le reste compte à partir du départ, depuis le début de l'objectif. null : la source n'existe plus.
export function valeurSuivie(o, objets, mdj = null, livresLus = () => 0) {
  const la = objets.filter((x) => !x.supprime), s = o.suit, auj = iso(new Date()); if (!s) return null;
  const dans = (d) => d && d >= o.debut && d <= auj, depart = Number(o.depart) || 0;
  if (s.type === 'epargne') { const e = la.find((x) => x.id === s.id); return e ? Number(e.verse) || 0 : null; }
  if (s.type === 'habitude') { const h = la.find((x) => x.id === s.id); if (!h) return null; const j = joursComplets(la, mdj); return depart + [...j.keys()].filter((d) => dans(d) && estFait(h, j, d)).length; }
  if (s.type === 'sport') return depart + new Set([...joursParSport(la).values()].flatMap((x) => [...x]).filter(dans)).size;
  if (s.type === 'livres') return depart + livresLus(la, dans);
  return null;
}
// Remet à jour les objectifs suivis. N'écrit que s'il y a du nouveau.
export async function actualiserSuivis() {
  const objets = await tousLesObjets(), suivis = objets.filter((o) => !o.supprime && o.nature === 'objectif' && o.suit && o.statut === 'En cours'); if (!suivis.length) return false;
  const { livresSepares, GENRES } = await import('../loisir/collection.js'), jour = iso(new Date()); let fait = false;
  const livres = (la, dans) => la.filter((x) => x.nature === 'livre').flatMap((x) => livresSepares(x, GENRES.livres)).filter((x) => x.statut === 'Lu' && dans(x.fin)).length;
  for (const o of suivis) {
    const v = valeurSuivie(o, objets, methodeDesJ(), livres); if (v === null || v === (o.actuel ?? o.depart)) continue;
    const atteint = (o.cible - o.depart) * (v - o.depart) > 0 && Math.abs(v - o.depart) >= Math.abs(o.cible - o.depart);
    await enregistrerObjet({ ...o, actuel: v, historique: [...(o.historique ?? []).filter((h) => h.date !== jour), { date: jour, valeur: v }], ...(atteint ? { statut: 'Atteint', atteintLe: jour } : {}), modifie: Date.now() }); fait = true;
  }
  return fait;
}
// Revue : les objectifs en cours où rien n'a bougé depuis 14 jours (ni note, ni tâche faite, ni revue)
export function objectifsEnPause(objectifs, taches, jour, n = 14) {
  const limite = new Date(jour + 'T12:00:00'); limite.setDate(limite.getDate() - n); const l = iso(limite);
  return objectifs.filter((o) => o.statut === 'En cours' && ![o.debut, o.revu, ...(o.historique ?? []).map((h) => h.date), ...taches.filter((t) => t.objectifId === o.id).flatMap((t) => (t.journal ?? []).map((e) => e.date))].some((d) => d && d > l) && !objectifs.some((x) => x.parentId === o.id));
}
