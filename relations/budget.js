// Budget des cadeaux d'une personne : combien je veux mettre pour son anniversaire et pour Noël, et ce que j'ai déjà acheté (lu dans sa wishlist).
// Le montant voulu est rangé dans sa fiche (`budgets`). L'occasion se devine à la date : rien à remplir en plus.
import { echapper } from '../garde-robe/commun.js';
import { euros } from '../finances/finances.js';
export const OCCASIONS = [['anniversaire', 'Anniversaire'], ['noel', 'Noël'], ['autre', 'Autre']];
const prix = (i) => { const n = Number(String(i.prix ?? '').replace(/[\s€]/g, '').replace(',', '.')); return n > 0 ? n : 0; };
const jours = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
// L'occasion d'un cadeau : l'anniversaire s'il est à 30 jours au plus, Noël du 15 novembre au 10 janvier, sinon « autre ». Les deux à la fois : le plus proche.
export function occasionDe(date, anniversaire) {
  const a = Number(date.slice(0, 4)), l = [];
  if (anniversaire?.jour) for (const an of [a - 1, a, a + 1]) { const d = Math.abs(jours(date, `${an}-${String(anniversaire.mois).padStart(2, '0')}-${String(anniversaire.jour).padStart(2, '0')}`)); if (d <= 30) l.push(['anniversaire', d]); }
  if (date.slice(5) >= '11-15' || date.slice(5) <= '01-10') l.push(['noel', Math.min(...[a - 1, a].map((an) => Math.abs(jours(date, an + '-12-25'))))]);
  return l.sort((x, y) => x[1] - y[1])[0]?.[0] ?? 'autre';
}
// idees : les cadeaux de sa wishlist. Dépensé depuis un an (jusqu'à « auj » et au-delà : un cadeau acheté d'avance compte), idées encore ouvertes.
export function budgetCadeaux(c, idees, auj) {
  const debut = `${Number(auj.slice(0, 4)) - 1}${auj.slice(4)}`, l = OCCASIONS.map(([k, nom]) => ({ k, nom, depense: 0, offert: 0, prevu: Number(c.budgets?.[k]) || 0 }));
  let ouvertes = 0, total = 0;
  for (const i of idees) {
    if (i.statut !== 'achete' && !(i.statut == null && i.offert)) { if (i.genre !== 'general') { ouvertes++; total += prix(i); } continue; }
    const d = i.offertLe || ''; if (!d || d <= debut) continue;
    const o = l.find((x) => x.k === occasionDe(d, c.anniversaire)); o.depense += prix(i); if (d <= auj) o.offert += prix(i);
  }
  return { occasions: l, ouvertes, total };
}
export function htmlBudget(svg, c, idees, auj) {
  const b = budgetCadeaux(c, idees, auj);
  return `<section class="re-bloc re-budget"><h2>${svg('tirelire')}Budget cadeaux</h2>
    ${b.ouvertes ? `<p class="re-budget-idees"><span>Idées</span><b>${b.ouvertes}</b>${b.total ? `<span>${euros(b.total)}</span>` : ''}</p>` : ''}
    <ul>${b.occasions.filter((o) => o.k !== 'autre' || o.depense).map((o) => `<li${o.prevu && o.depense > o.prevu ? ' data-trop' : ''}><b>${o.nom}</b><span>${euros(o.depense)}</span>${o.k === 'autre' ? '<span></span>' : `<label><span class="sr">Budget ${echapper(o.nom)}</span><input type="number" min="0" inputmode="decimal" data-budget="${o.k}" value="${o.prevu || ''}" placeholder="0"><i>€</i></label>`}
      ${o.prevu ? `<em class="fi-piste"><i class="fi-rempli" style="inline-size:${Math.min(100, Math.round(o.depense / o.prevu * 100))}%"></i></em>` : ''}</li>`).join('')}</ul></section>`;
}
