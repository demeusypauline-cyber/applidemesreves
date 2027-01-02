// Finances ↔ autres sphères : ce que j'ai déjà noté ailleurs (habit acheté, cadeau offert, objet pour la maison, budget d'un voyage) compte dans mes dépenses,
// et mes ventes dans mes revenus. Tout est lu à la volée : rien n'est recopié ni enregistré. Fonctions pures, testées avec un jeu inventé.
const nombre = (v) => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
const SPHERE = { parfum: ['Beauté', 'beaute/parfums'], soin: ['Beauté', 'beaute/skin-care'], maquillage: ['Beauté', 'beaute/maquillage'], habit: ['Vêtements', 'garde-robe/dressing'], livre: ['Loisirs', 'cinematheque/livres'], maison: ['Maison', 'maison/objets'] };
const PAS_A_MOI = ['Shopping', 'Rupture'];

// [{ id, date, montant, categorie, note, lien }] : les achats datés des autres sphères
export function achatsDesSpheres(objets) {
  const la = objets.filter((o) => !o.supprime), listes = new Map(la.filter((o) => o.nature === 'envie-liste').map((l) => [l.id, l.personne])), l = [], idees = new Set();
  const noter = (o, date, montant, categorie, note, lien, cible = o.id, plus) => { if (date && nombre(montant)) l.push({ id: 'lien-' + o.id, date, montant: nombre(montant), categorie, note, lien, cible, lie: true, achatDe: o.id, ...plus }); };
  for (const i of la) {
    if (i.nature !== 'envie-idee' || i.statut !== 'achete') continue;
    const aMoi = !listes.has(i.liste) || listes.get(i.liste) === 'moi';
    if (aMoi) idees.add(i.id);
    if (aMoi && (i.offertParId || i.offertPar)) continue;   // on me l'a offert : je n'ai rien payé
    const [categorie, lien] = aMoi ? SPHERE[i.sphere] ?? ['Autre', 'relations/wishlist'] : ['Cadeaux', 'relations/wishlist'];
    noter(i, i.offertLe, i.prix, categorie, i.titre, lien, (aMoi && SPHERE[i.sphere] && la.find((o) => o.envie === i.id)?.id) || i.id, aMoi ? {} : { offertA: [listes.get(i.liste)] });
  }
  for (const o of la) {
    if (o.envie && idees.has(o.envie)) continue;   // déjà compté avec son idée de la wishlist
    if (o.offertParId || o.offertPar) continue;
    if (!o.nature && !PAS_A_MOI.includes(o.statut)) noter(o, o.dateAchat, o.prix, 'Vêtements', o.intitule, 'garde-robe/dressing');
    else if (o.nature === 'objet-maison') noter(o, o.dateAchat, o.prix, 'Maison', o.nom, 'maison/objets');
    else if (o.nature === 'beaute') noter(o, o.dateAchat, o.prix, 'Beauté', o.nom, o.rayon === 'Parfum' ? 'beaute/parfums' : o.rayon === 'Maquillage' ? 'beaute/maquillage' : 'beaute/skin-care');
    else if (o.nature === 'voyage') for (const p of o.postes ?? []) noter({ id: o.id + '-' + p.id }, p.date ?? o.debut, p.montant, 'Voyages', `${o.destination} · ${p.nom}`, 'voyages/liste', o.id);
  }
  return l;
}
// Mes ventes de vêtements, datées : une entrée d'argent
export const ventesDesSpheres = (objets) => objets.filter((o) => !o.supprime && !o.nature && o.statut === 'Vendu' && o.dateVente && nombre(o.prixVente)).map((o) => ({ id: 'vente-' + o.id, date: o.dateVente, montant: nombre(o.prixVente), note: o.intitule, lien: 'garde-robe/vente', cible: o.id, lie: true, venteDe: o.id }));
// La fiche d'origine quand je change le prix ou le jour dans la transaction : il n'y a qu'un prix, le même des deux côtés. Rend les fiches à réenregistrer
export function origineModifiee(objets, x, { montant, date }) {
  if (nombre(x.montant) === nombre(montant) && x.date === date) return [];
  const ecrire = (o, prix, jour) => ({ ...o, [prix]: typeof o[prix] === 'string' ? String(montant) : montant, [jour]: date, modifie: Date.now() }), vivants = objets.filter((o) => !o.supprime);
  if (x.venteDe) return vivants.filter((o) => o.id === x.venteDe).map((o) => ecrire(o, 'prixVente', 'dateVente'));
  const v = vivants.find((o) => o.nature === 'voyage' && o.id === x.cible); if (v) return [{ ...v, postes: v.postes.map((p) => (`${v.id}-${p.id}` === x.achatDe ? ecrire(p, 'montant', 'date') : p)).map(({ modifie, ...p }) => p), modifie: Date.now() }];
  return vivants.filter((o) => o.id === x.achatDe || (o.envie === x.achatDe && nombre(o.prix) === nombre(x.montant))).map((o) => (o.nature === 'envie-idee' ? ecrire(o, 'prix', 'offertLe') : ecrire(o, 'prix', 'dateAchat')));
}

// Mes dépenses saisies et celles des autres sphères, sans compter deux fois le même achat (même montant, même catégorie, à trois jours près : la saisie à la main l'emporte)
export function toutesLesDepenses(saisies, liees, paires = new Map()) {   // paires : la dépense saisie → l'achat qu'elle représente
  const jours = (a, b) => Math.abs(new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5, prises = new Set();
  return [...saisies, ...liees.filter((x) => { const d = saisies.find((s) => !prises.has(s) && !s.achatDe && s.categorie === x.categorie && Math.abs(nombre(s.montant) - x.montant) < 0.005 && jours(s.date, x.date) <= 3); if (d) { prises.add(d); paires.set(d.id, x); } return !d; })];
}
// Un abonnement déjà débité et lu dans mon relevé de banque ne compte qu'une fois : même montant à trois jours près, et son nom dans le libellé
const lettres = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function sansAbonnements(saisies, abos) {
  const prises = new Set();
  for (const a of abos) { const n = lettres(a.note); if (n.length < 3) continue; const d = saisies.find((s) => !prises.has(s) && Math.abs(nombre(s.montant) - a.montant) < 0.005 && Math.abs(new Date(s.date) - new Date(a.date)) <= 3 * 864e5 && lettres(s.note).includes(n)); if (d) prises.add(d); }
  return saisies.filter((s) => !prises.has(s));
}
