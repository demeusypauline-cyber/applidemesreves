// Notes d'un parfum lues sur la page de la boutique. Le script Drive rend le passage qui en parle (« parfum ») ; ici, je le range en tête, cœur et fond.
// Deux écritures : une liste (« Notes de tête : bergamote, poire ») ou des phrases (« le citron et l'orange ouvrent ce parfum… »).
// Dans une phrase, seuls les ingrédients connus sont gardés : mieux vaut une note absente qu'une note inventée.
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { apercuLien } from '../garde-robe/synchro.js';

const NIVEAUX = ['tete', 'coeur', 'fond'];
const lisse = (t) => String(t ?? '').normalize('NFC').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/[’`´]/g, "'").replace(/\s+/g, ' ');
const plat = (t) => [...lisse(t)].map((c) => c.normalize('NFD')[0]).join('').toLowerCase();   // même longueur que lisse()
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// ingrédients connus cités dans un texte, dans l'ordre ; le nom le plus long d'abord (« poivre rose » n'est pas « rose »)
function connus(texte, vocabulaire) {
  let t = ` ${plat(texte)} `; const trouves = [];
  for (const nom of vocabulaire) {
    const mots = plat(nom).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(`(^|[^a-z])(${mots}[sx]?)(?=[^a-z]|$)`, 'g');
    t = t.replace(re, (tout, avant, m, pos) => { trouves.push([pos, nom]); return avant + '#'.repeat(m.length); });
  }
  return trouves.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
const uniques = (l) => [...new Set(l)];

export function notesDuTexte(texte, connues, canon = (x) => x) {
  const vocabulaire = [...new Set(connues)].sort((a, b) => b.length - a.length), brut = lisse(texte), t = plat(brut), res = { tete: [], coeur: [], fond: [] };
  // 1. des titres : « Notes de tête », « Tête : », « Note de fond »
  const titres = [...t.matchAll(/(?:\bnotes? (?:de |du |en )?(tete|coeur|fond|base)\b|\b(tete|coeur|fond|base) ?(?=[:|]))/g)].map((m) => ({ niv: (m[1] ?? m[2]).replace('base', 'fond'), debut: m.index, fin: m.index + m[0].length }));
  const premiers = titres.filter((x, i) => titres.findIndex((y) => y.niv === x.niv) === i);
  if (premiers.length >= 2) {
    for (const x of premiers) {
      const suivant = titres.find((y) => y.debut > x.debut && y.niv !== x.niv)?.debut ?? Infinity;
      const zone = brut.slice(x.fin, Math.min(suivant, x.fin + 260)), liste = /^[\s|]*:/.test(zone);
      const cases = zone.replace(/^[\s:|–—-]+/, '').split('|').map((c) => c.split(/\.(?=\s|$)/)[0].trim()).filter(Boolean);
      cases.forEach((c, k) => {
        const items = c.split(/\s*[,;•·+&/]\s*|\s+et\s+/i).map((y) => y.replace(/^(?:de la |de l'|de |d'|du |des |la |le |les |l'|une? )+/i, '').replace(/^[-–—\s]+|[-–—:\s]+$/g, '')).filter(Boolean);
        const enListe = items.every((y) => y.length <= 30 && y.split(' ').length <= 4 && !/\d/.test(y));
        if (k && !(enListe && items.every((y) => connus(y, vocabulaire).length))) return;   // après la première case, le reste de la page n'est pas une liste de notes
        if (enListe && (liste || items.length > 1)) for (const y of items) res[x.niv].push(...(connus(y, vocabulaire).length ? connus(y, vocabulaire) : [majuscule(y)]));
        else res[x.niv].push(...connus(c, vocabulaire));
      });
    }
  } else {
    // 2. des phrases, après « Ses notes » s'il existe : la première qui parle de l'ouverture, du cœur, puis du fond
    const depart = t.search(/\bses notes\b/);
    for (const p of brut.slice(Math.max(0, depart)).split(/ -- |[.|•!]/)) {
      const q = plat(p), niv = /\bfond\b|\bsillage\b|\bbase\b/.test(q) ? 'fond' : /\bcoeur\b/.test(q) ? 'coeur' : /\bouvr|\bouvert|\bs'envol|\btete\b|\bd'abord\b|\bpremieres? notes?\b/.test(q) ? 'tete' : null;
      if (niv && !res[niv].length) res[niv] = connus(p, vocabulaire);
    }
  }
  for (const n of NIVEAUX) res[n] = uniques(res[n].map(canon)).slice(0, 12);
  return NIVEAUX.filter((n) => res[n].length).length >= 2 ? res : null;   // un seul niveau : trop peu sûr
}

export const sansNotes = (p) => NIVEAUX.every((n) => !(p[n] ?? []).length);
// En arrière-plan, après un lien depuis la wishlist : remplit seulement ce qui est vide.
export async function completerNotes(id, lien) {
  const { NOTES, SYNONYMES, canon } = await import('./parfums.js');
  const r = await apercuLien(lien, { sansPhoto: true }), tous = await tousLesObjets(), p = tous.find((o) => o.id === id && !o.supprime); if (!p) return;
  const maj = {}, notes = sansNotes(p) && notesDuTexte(r.parfum, [...NOTES, ...Object.keys(SYNONYMES)], canon);
  if (notes) Object.assign(maj, notes);
  if (!p.marque && r.marque) maj.marque = r.marque;
  if (!p.lien) maj.lien = lien;
  if (!Object.keys(maj).length) return;
  await enregistrerObjet({ ...p, ...maj, modifie: Date.now() });
  window.dispatchEvent(new CustomEvent('gr-synchronise'));   // l'écran affiché se met à jour
}
