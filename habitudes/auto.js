// Habitudes qui se cochent toutes seules, d'après ce que j'ai déjà noté ailleurs. Fonctions pures : rien n'est recopié, ce que je coche ou décoche à la main l'emporte.
import { joursParSport } from '../sport/index.js';
import { methodeDesJ } from '../garde-robe/donnees.js';

export const SOURCES = [['', 'Moi'], ['sport', 'Sport'], ['routine', 'Routine'], ['journal', 'Journal'], ['reviser', 'Méthode des J'], ['coucher', 'Coucher']];
const veille = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// Minutes depuis midi : 23:30 → 690, 00:30 → 750 (après minuit, c'est encore le même soir)
const depuisMidi = (h) => { const [a, b] = String(h).split(':').map(Number); return ((a * 60 + b) + 720) % 1440; };

// Les jours où l'habitude est tenue, d'après sa source
export function joursAuto(h, objets, mdj = null) {
  const la = objets.filter((o) => !o.supprime);
  if (h.auto === 'sport') return new Set([...joursParSport(la).values()].flatMap((s) => [...s]));
  if (h.auto === 'routine') return new Set(la.filter((o) => o.nature === 'beaute-jour' && o.faits?.length).map((o) => o.date));
  if (h.auto === 'journal') return new Set(la.filter((o) => o.nature === 'page-journal' && (o.texte?.trim() || o.lumieres?.some((x) => x?.trim()))).map((o) => o.date));
  if (h.auto === 'reviser') return new Set((mdj?.donnees?.hist ?? []).filter((x) => !x.fige).map((x) => x.jour));
  if (h.auto === 'coucher') { const limite = depuisMidi(h.avant || '23:30'); return new Set(la.filter((o) => o.nature === 'sante-jour' && o.coucher && o.coucherReel !== false && depuisMidi(o.coucher) <= limite).map((o) => veille(o.date))); }   // la nuit est rangée au jour du réveil
  return new Set();
}
// Map(date → faits) complétée : les fiches « habitude-jour » d'abord, puis ce qui se déduit
export function joursComplets(objets, mdj = methodeDesJ()) {
  const jours = new Map(objets.filter((o) => !o.supprime && o.nature === 'habitude-jour').map((o) => [o.date, { ...(o.faits ?? {}) }]));
  for (const h of objets) {
    if (h.supprime || h.nature !== 'habitude' || !h.auto) continue;
    for (const d of joursAuto(h, objets, mdj)) { if (!jours.has(d)) jours.set(d, {}); const f = jours.get(d); if (!(h.id in f)) f[h.id] = Math.max(1, Number(h.cible) || 1); }
  }
  return jours;
}
