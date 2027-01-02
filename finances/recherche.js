// Chercher dans Transactions : l'intitulé, la note, la catégorie, les personnes, le compte, le montant, les articles d'un ticket. Tous les mots tapés doivent s'y trouver, sans accents ni majuscules.
import { plat } from './categories.js';
import { nombre } from './comptes.js';
import { typeDe } from './argent.js';

const TYPES = { revenu: 'revenu', emprunt: 'emprunt a rendre', tricount: 'tricount partage partagee', reglement: 'remboursement', virement: 'virement', correction: 'solde corrige', abonnement: 'abonnement' };
export const mots = (t) => plat(t).split(/\s+/).filter(Boolean);
export function rechercheArgent(donnees, { cats, qui, nomCompte, avance, trajets }) {
  const { depenses, revenus, dettes, reglements, virements, corrections, tricounts } = donnees; let fiches, parts; const vus = new Map();
  const fiche = (d) => { fiches ??= new Map([...tricounts, ...depenses, ...revenus, ...dettes, ...reglements, ...virements, ...corrections].map((x) => [x.id, x])); return fiches.get(d.id) ?? d; };
  const texte = (d) => {
    if (vus.has(d)) return vus.get(d);
    parts ??= dettes.reduce((m, x) => ((k) => (k ? m.set(k, [...(m.get(k) ?? []), x.personne]) : m))(x.avec ?? x.pour), new Map());
    const f = fiche(d), a = avance(d), gens = [...(f.lignes ?? tricounts.find((x) => x.id === d.tri)?.lignes ?? []).map((x) => x.personne), f.personne, ...(f.offertA ?? []), ...(f.pourA ?? []), ...(f.recuDe ?? []), ...(parts.get(d.id) ?? [])].map(qui), montant = Math.abs(nombre(d.montant)) + a;
    const r = { t: [d.note, f.note, f.detail, d.categorie && cats.texte(d.categorie, d.sous), ...gens, ...(trajets.get(d.id) ?? [d.sur]).map(nomCompte), TYPES[typeDe({ ...d, avance: a })], (a > 0 || f.sens === 'doit' || dettes.some((x) => x.tri && x.tri === d.tri && x.sens === 'doit')) && 'pret', (f.sens === 'dois' || dettes.some((x) => x.tri && x.tri === d.tri && x.sens === 'dois')) && 'emprunt', donnees.finies.has(d.id) && 'rembourse', (a > 0 || f.partDe || f.offertParts) && 'partage partagee', f.offertA?.length > 0 && 'offert offerte', ...(f.articles ?? []).map((x) => x.nom)].filter(Boolean).map(plat).join(' · '), n: [montant, nombre(f.montant)].flatMap((n) => [String(n), n.toFixed(2)]) };
    vus.set(d, r); return r;
  };
  const chiffre = (w) => w.replace(',', '.').replace('€', '');
  return {
    trouve: (d, q) => { const r = texte(d); return q.toLowerCase().split(/\s+/).filter((w) => w && w !== '€').every((w) => (/^\d+([.,]\d*)?€?$/.test(w) && r.n.some((n) => n === chiffre(w) || (/[.,]/.test(w) ? n.startsWith(chiffre(w)) : n.split('.')[0] === chiffre(w)))) || mots(w).every((x) => r.t.includes(x))); },
    // le mot est dans la note : la ligne en montre le passage
    extrait: (d, q) => { const note = fiche(d).detail?.replace(/\s+/g, ' ').trim(); if (!note) return ''; const l = mots(q), i = Math.min(...l.filter((w) => !plat(d.note ?? '').includes(w)).map((w) => plat(note).indexOf(w)).filter((n) => n >= 0)); return Number.isFinite(i) ? (i > 24 ? '…' : '') + note.slice(Math.max(0, i - (i > 24 ? 16 : i)), i + 60) : ''; },
  };
}
