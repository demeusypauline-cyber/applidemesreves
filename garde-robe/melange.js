// Garde-robe › Tenues : « Mélanger » compose une tenue au hasard, mais portable. Fonction pure, testée avec un jeu inventé.
// Seulement des pièces au dressing, propres et de la saison ; haut et bas partagent une occasion ; une seule famille de couleur vive ; les moins portées d'abord.
import { COULEURS, TYPE_DE, lingeDe, role } from './listes.js';

export const estVeste = (o) => /^(gilet|veste|manteau|blazer|trench|doudoune|cape)/i.test(o.categorie ?? '');
export const LIGNES = [['haut', 'Haut'], ['veste', 'Veste'], ['bas', 'Bas'], ['chaussures', 'Chaussures']];
export const ligneDe = (o) => (estVeste(o) ? 'veste' : role(o.categorie));
const estRobe = (o) => TYPE_DE[o?.categorie] === 'robe', INTERIEUR = ['Sport', 'Maison', 'Baignade', 'Lingerie'];

// Teinte d'une couleur vive (0 à 360), ou null pour un neutre (noir, blanc, gris, écru, brun, bleu marine…)
export function teinte(nom) {
  const h = COULEURS[nom]; if (!h || /marine|camel|brun|beige|écru|doré|argent/i.test(nom)) return null;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; if (d < .12) return null;
  return ((x === r ? ((g - b) / d) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
}
const ecart = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 360 - d); };
// Combien de couleurs vives se disputent la tenue (0 : tout s'accorde)
export const disputes = (pieces) => { const t = pieces.flatMap((o) => (o.couleurs ?? []).slice(0, 2).map(teinte).filter((x) => x !== null)); let n = 0; t.forEach((a, i) => t.slice(i + 1).forEach((b) => { if (ecart(a, b) > 45) n++; })); return n; };

// fixes : { ligne: id ou '' } (cadenas fermé) ; avant : la tenue affichée, pour ne pas retomber dessus. Rend { haut, veste, bas, chaussures } en ids ('' : aucun).
export function melanger({ objets, vie, saison, fixes = {}, avant = {}, hasard = Math.random }) {
  const parId = new Map(objets.map((o) => [o.id, o])), froid = saison === 'Hiver' ? 1 : saison === 'Été' ? 0 : .5;
  const bon = (o) => o.statut === 'Dressing' && lingeDe(o) === 'Propre' && (!o.saisons?.length || o.saisons.includes(saison)) && !(o.occasions?.length && o.occasions.every((x) => INTERIEUR.includes(x)));
  const par = Object.fromEntries(LIGNES.map(([r]) => [r, objets.filter((o) => ligneDe(o) === r && bon(o))]));
  const rang = Object.fromEntries(LIGNES.map(([r]) => [r, new Map([...par[r]].sort((a, b) => (vie?.pieces.get(a.id)?.derniere ?? '').localeCompare(vie?.pieces.get(b.id)?.derniere ?? '')).map((o, i, l) => [o.id, i / l.length]))]));
  const tirer = (l) => l[Math.floor(hasard() * l.length)] ?? null, fixe = (r) => r in fixes;
  let mieux = null, note = Infinity;
  for (let i = 0; i < 80; i++) {
    const t = {}; for (const [r] of LIGNES) if (fixe(r)) t[r] = parId.get(fixes[r]) ?? null;
    if (!fixe('haut')) t.haut = tirer(t.bas ? par.haut.filter((o) => !estRobe(o)) : fixe('bas') ? par.haut.filter(estRobe) : par.haut);
    if (!fixe('bas')) { const l = par.bas.filter((o) => !t.haut?.occasions?.length || !o.occasions?.length || o.occasions.some((x) => t.haut.occasions.includes(x))); t.bas = estRobe(t.haut) ? null : tirer(l.length ? l : par.bas); }
    if (!fixe('veste')) t.veste = hasard() < froid ? tirer(par.veste) : null;
    if (!fixe('chaussures')) t.chaussures = tirer(par.chaussures);
    const pieces = LIGNES.map(([r]) => t[r]).filter(Boolean), commun = t.haut?.occasions?.length && t.bas?.occasions?.length && !t.bas.occasions.some((x) => t.haut.occasions.includes(x));
    const pareil = LIGNES.every(([r]) => (t[r]?.id ?? '') === (avant[r] ?? ''));
    const n = disputes(pieces) * 2 + (commun ? 2 : 0) + (pareil ? 50 : 0) + (!t.bas && !estRobe(t.haut) && !fixe('bas') ? 5 : 0) + LIGNES.reduce((s, [r]) => s + (t[r] && !fixe(r) ? rang[r].get(t[r].id) ?? 0 : 0), 0) * .6 + hasard() * 1.2;
    if (n < note) { note = n; mieux = t; }
  }
  return Object.fromEntries(LIGNES.map(([r]) => [r, mieux[r]?.id ?? '']));
}
