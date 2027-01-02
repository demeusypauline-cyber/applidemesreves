// Tricount (Pauline, 1er janvier 2027) : un tableau, une ligne par personne. Colonne 1, ce que chacun a dépensé ; colonne 2, sa part (égale d'office, ou écrite à la main).
// Deux coches par personne : « tampon », j'avance aux autres ce qu'elle leur doit et c'est à moi qu'elle le rend ; « offert », sa part devient ma dépense.
// pourA : à qui j'offre ma part (un cadeau commun : Alix me doit la sienne, et le cadeau est pour Sam) ; tout ce que je dépense est alors offert (Pauline, 2 janvier 2027).
// Une seule fiche : { nature tricount, montant (le total), lignes [{ id, personne (« moi » pour moi), paye, part, fixe, tampon, offert }], note, date, heure, sur, categorie, sous, detail }.
// sorte : « emprunt » ou « pret » coché en haut (je dois tout, ou on me doit tout) ; « » : rien de coché.
// recu : un emprunt qui n'est pas une dépense de ma part ; « sur » est alors le portefeuille où l'argent arrive.
// Le reste de Finances lit toujours des dépenses et des dettes : deplier() les calcule à la volée, rien n'est recopié. Fonctions pures, testées dans tests/tricount.js.
import { nombre } from './comptes.js';

export const MOI = 'moi', PEU = 0.0005;
const fin = (n) => (Math.abs(n) < PEU / 10 ? 0 : Math.round(n * 1e6) / 1e6), mille = (n) => Math.round(n * 1000) / 1000, somme = (l, f) => l.reduce((t, x) => t + f(x), 0);
// La part de chacun : celles écrites à la main restent, les autres se partagent ce qui reste ; l'arrondi est pour moi (sinon pour la dernière). ecart : ce qui manque (ou dépasse) quand tout est écrit à la main
export function repartirParts(brutes) {
  const lignes = brutes.map((x) => ({ ...x, paye: nombre(x.paye), part: nombre(x.part) })), total = fin(somme(lignes, (x) => x.paye)), fixes = somme(lignes.filter((x) => x.fixe), (x) => x.part), libres = lignes.filter((x) => !x.fixe), reste = Math.max(0, total - fixes), une = mille(reste / (libres.length || 1)), solde = libres.find((x) => x.personne === MOI) ?? libres.at(-1);
  for (const x of libres) x.part = x === solde ? mille(reste - une * (libres.length - 1)) : une;
  return { total, lignes, ecart: fin(total - somme(lignes, (x) => x.part)) };
}
// Qui doit quoi, vu de moi. gens [{ ligne, sens doit|dois, montant }] ; depense : ce que je dépense vraiment (ma part et ce que j'offre) ; avance : ce qui est sorti de ma poche pour les autres
export function bilan(t) {
  const { total, lignes, ecart } = repartirParts(t.lignes ?? []), miennes = lignes.filter((x) => x.personne === MOI), autres = lignes.filter((x) => x.personne !== MOI), paye = fin(somme(miennes, (x) => x.paye)), offert = fin(somme(autres.filter((x) => x.offert), (x) => x.part));
  const net = (x) => x.paye - (x.offert ? 0 : x.part), moi = paye - somme(miennes, (x) => x.part) - offert, credits = somme(autres, (x) => Math.max(0, net(x))) + Math.max(0, moi), tampon = somme(autres.filter((x) => x.tampon), (x) => Math.max(0, -net(x)));
  const gens = credits < PEU ? [] : autres.map((x) => { const n = net(x); return n < 0 ? { ligne: x, sens: 'doit', montant: mille(x.tampon ? -n : -n * Math.max(0, moi) / credits) } : { ligne: x, sens: 'dois', montant: mille((Math.max(0, -moi) + tampon) * n / credits) }; }).filter((x) => x.montant > PEU);
  const du = fin(somme(gens.filter((x) => x.sens === 'doit'), (x) => x.montant)), dois = fin(somme(gens.filter((x) => x.sens === 'dois'), (x) => x.montant)), depense = Math.max(0, fin(paye - du + dois));
  const mien = Math.max(0, fin(depense - offert)), donne = t.pourA?.length ? mien : 0;
  // juste un emprunt (les autres ont tout payé, tout est pour moi) que je n'ai pas marqué « Dépense » : de l'argent reçu, sur un de mes portefeuilles, et que je dois (Pauline, 2 janvier 2027)
  const emprunt = !(paye > PEU) && gens.length > 0 && !(du > PEU) && Math.abs(dois - total) < 0.002;
  if (emprunt && t.recu) return { total, lignes, ecart, paye, emprunt, recu: total, depense: 0, offert: 0, mien: 0, avance: 0, du, dois, gens };
  return { emprunt, recu: 0, total, lignes, ecart, paye, depense, offert: Math.min(offert + donne, depense), mien: mien - donne, avance: Math.max(0, fin(paye - depense)), du, dois, gens };
}
// Le tricount comme une dépense (ce que je dépense) et des dettes, toutes reliées à lui par « tri »
export function deplier(t) {
  const b = bilan(t), k = b.total ? nombre(t.btc) / b.total : 0, somme2 = (n) => (k ? { montant: n, btc: n * k } : { montant: n }), { lignes, montant, btc, ...reste } = t, offerts = new Map(); for (const x of b.lignes) if (x.offert && x.personne !== MOI && x.part > PEU) offerts.set(x.personne, x.part);
  const miens = b.lignes.filter((x) => x.personne === MOI).reduce((n, x) => n + x.part, 0); if (miens > PEU) for (const p of t.pourA ?? []) offerts.set(p, (offerts.get(p) ?? 0) + miens / t.pourA.length);
  return [...(b.depense > PEU ? [{ ...reste, nature: 'depense', tri: t.id, ...somme2(b.depense), ...(offerts.size ? { offertA: [...offerts.keys()], offertParts: [...offerts].map(([personne, n]) => ({ personne, k: n / b.depense })) } : {}) }] : []),
    ...b.gens.map(({ ligne, sens, montant: n }, i) => ({ id: ligne.id, nature: 'dette', tri: t.id, avec: t.id, sens, personne: ligne.personne, ...somme2(n), compte: !b.recu, ...(b.recu ? { categorie: '', sous: '' } : sens === 'doit' ? { sorti: b.avance / b.du, categorie: '', sous: '' } : { categorie: t.categorie, sous: t.sous }), note: t.note, date: t.date, heure: t.heure, sur: t.sur, ...(t.entre ? { entre: t.entre } : {}), cree: (t.cree ?? 0) + i, modifie: t.modifie }))];
}
export const deplierTout = (tous) => (tous.some((o) => o.nature === 'tricount') ? tous.flatMap((o) => (o.nature === 'tricount' && !o.supprime ? [o, ...deplier(o)] : [o])) : tous);
// Les remboursements d'un tricount visent ses lignes
export const lignesDe = (o) => (o.nature === 'tricount' ? (o.lignes ?? []).map((x) => x.id) : []);

// Un ancien prêt, un ancien emprunt ou une dépense offerte, dans le tableau : les mêmes sommes, au millième. de : la dette d'où vient la ligne, pour garder ses remboursements
export function versTricount(o, liees = [], tenus = [], id = () => Math.random().toString(36).slice(2)) {
  const ecrit = (x) => nombre(x.fige ?? x.montant), l = [], ligne = (personne, paye, part, plus) => { l.push({ id: personne === MOI ? MOI : id(), personne, paye: fin(paye), part: fin(part), fixe: true, ...plus }); };
  const offrir = (x, n) => { const p = x.offertParts?.length ? x.offertParts : (x.offertA ?? []).map((personne) => ({ personne, k: 1 / x.offertA.length })); for (const y of p) ligne(y.personne, 0, y.k * n, { offert: true }); return n * (1 - somme(p, (y) => y.k)); };
  // une part avancée depuis un autre compte garde le sien (sur)
  if (o.nature === 'depense' || o.nature === 'revenu') { const n = ecrit(o), reste = []; for (const x of liees) reste.push(x); ligne(MOI, n + somme(reste, ecrit), 0); for (const x of reste) ligne(x.personne ?? '', 0, ecrit(x), { de: x.id, ...((x.sur ?? '') !== (o.sur ?? '') ? { sur: x.sur ?? '' } : {}) }); l[0].part = fin(offrir(o, n)); }
  else if (o.sens === 'doit') { ligne(MOI, ecrit(o), 0); ligne(o.personne ?? '', 0, ecrit(o), { de: o.id }); }
  else {   // quelqu'un a payé : partDe dit combien de fois ma dette tient dans la somme ; avecQui, qui d'autre a participé
    const du = ecrit(o), total = du * (nombre(o.partDe) || 1), eux = o.avecQui ?? tenus.map((x) => ({ personne: x.personne, k: ecrit(x) / total, tampon: true })), sienne = total - du - somme(eux.filter((x) => !x.tampon), (x) => x.k * total), mien = o.mien === undefined ? du - somme(eux.filter((x) => x.tampon), (x) => x.k * total) : du * o.mien;
    ligne(MOI, 0, 0); ligne(o.personne ?? '', total, Math.max(0, sienne), { de: o.id }); for (const x of eux) ligne(x.personne, 0, x.k * total, x.tampon ? { tampon: true, de: tenus.find((y) => y.personne === x.personne)?.id } : {}); l[0].part = fin(offrir(o, mien));
  }
  const total = somme(l, (x) => x.paye), egale = total / l.length, toutes = l.every((x) => Math.abs(x.part - egale) < 0.002); for (const x of l) x.fixe = !(toutes || (x.personne === MOI && x.part > PEU));   // ma part est ce qui reste : elle suit les autres
  const fiches = [o, ...liees], btc = fiches.every((x) => nombre(x.btc)) ? somme(fiches, (x) => nombre(x.btc)) * (o.sens === 'dois' ? nombre(o.partDe) || 1 : 1) : undefined;
  return { id: o.id, nature: 'tricount', montant: fin(total), btc, lignes: l, note: ['Prêt', 'Emprunt'].includes(o.note) ? '' : o.note ?? '', date: o.date, heure: o.heure ?? '', sur: o.sur ?? '', categorie: o.categorie, sous: o.sous, detail: o.detail ?? '', articles: o.articles };
}
