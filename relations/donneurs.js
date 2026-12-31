// « Offert par » : une ou plusieurs personnes de Contacts, partout où un cadeau se note (habit, livre, objet, idée, registre).
// Dans la fiche : offertParIds (toutes), offertParId (la première), offertPar (leurs noms, pour lire et chercher), offertParNoms (un par un, pour filtrer).
import { echapper } from '../garde-robe/commun.js';

export const nomEntier = (c) => [c.prenom, c.nom].filter(Boolean).join(' ') || c.surnom || '?';
export const enListe = (noms) => (noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}` : noms[0] ?? '');
export const idsDonneurs = (o) => (o?.offertParIds?.length && o.offertParIds[0] === o.offertParId ? o.offertParIds : o?.offertParId ? [o.offertParId] : o?.offertPar ? ['nouveau:' + o.offertPar] : []);   // un nom sans fiche : elle sera créée à l'enregistrement
export const memesDonneurs = (a, b) => idsDonneurs(a).join() === idsDonneurs(b).join();
export const donneursDe = (o) => ({ offertParId: o?.offertParId ?? null, offertParIds: o?.offertParId ? idsDonneurs(o) : [], offertPar: o?.offertPar ?? '', offertParNoms: o?.offertParNoms ?? [] });   // à recopier d'une fiche à l'autre
export const nomsDonneurs = (o) => (o?.offertParNoms?.length ? o.offertParNoms : [o?.offertPar].filter(Boolean));
export function choixDonneurs(contacts, ids = [], nom = 'contact') {   // plusieurs choix : la recherche et la création viennent de liste-deroulante.js
  const connus = new Set(contacts.map((c) => c.id)), l = [...contacts].sort((a, b) => nomEntier(a).localeCompare(nomEntier(b), 'fr'));
  return `<select name="${nom}" multiple data-recherche data-creer="contact">${ids.filter((id) => !connus.has(id) && id.startsWith('nouveau:')).map((id) => `<option value="${echapper(id)}" selected>${echapper(id.slice(8))}</option>`).join('')}${l.map((c) => `<option value="${c.id}"${ids.includes(c.id) ? ' selected' : ''}>${echapper(nomEntier(c))}${c.surnom && c.surnom !== nomEntier(c) ? ` (${echapper(c.surnom)})` : ''}</option>`).join('')}</select>`;
}
export const choisis = (sel) => [...(sel?.selectedOptions ?? [])].map((o) => o.value).filter(Boolean);
// Les personnes choisies (créées si elles sont nouvelles), telles qu'elles s'écrivent dans la fiche
export async function lireDonneurs(ids) {
  const { contactsVisibles, contactDeNom } = await import('./contacts.js'), l = [];
  for (const id of ids) { const c = id.startsWith('nouveau:') ? await contactDeNom(id.slice(8)) : (await contactsVisibles()).find((x) => x.id === id); if (c && !l.some((x) => x.id === c.id)) l.push(c); }
  const noms = l.map(nomEntier); return { offertParId: l[0]?.id ?? null, offertParIds: l.map((c) => c.id), offertPar: enListe(noms), offertParNoms: noms };
}
