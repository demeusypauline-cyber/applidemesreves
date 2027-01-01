// Finances : calculs des abonnements et des dettes. Fonctions pures, testées avec un jeu inventé.
// Abonnement : { montant, tous, periodicite jour|semaine|mois|an, debut, fin, sautes: [dates], categorie, sous, personne, paye moi|autre, part, parts [{ personne, part }], partageDepuis, avant: [{ jusque, montant… }] }
//   (les anciens n'ont que « jour » et « mois »). Chaque échéance passée est une dépense, lue à la volée : rien n'est recopié.
// Dette : { sens dois|doit, personne, montant, date, note, categorie, sous, compte, rendre }. « dois » compte comme une dépense le jour même (sauf compte: false : un prêt d'argent) ;
//   le remboursement ne compte donc pas une deuxième fois. « doit » : l'argent est sorti, il revient au remboursement, comme dans Cashew.
// Remboursement : { nature reglement, personne, sens, montant, date } ; il éteint les dettes les plus anciennes d'abord.
import { bilan } from './tableau.js';
export const nombre = (v) => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const p2 = (n) => String(n).padStart(2, '0'), rond = (n) => (Math.abs(n) < 0.0005 ? 0 : Math.round(n * 1e6) / 1e6), centimes = (n) => Math.sign(n) * Math.round(Math.abs(n) * 1000 + 1e-4) / 1000;   // trois chiffres après la virgule : 40 € à trois font 13,333 €
const versJour = (d) => Date.UTC(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5, deJour = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const plusJours = (d, n) => deJour(versJour(d) + n);
const pas = (a) => Math.max(1, Math.round(nombre(a.tous)) || 1);
const dansMois = (y, m, jour) => { const d = new Date(Date.UTC(y, m, 1)), an = d.getUTCFullYear(), mo = d.getUTCMonth(); return `${an}-${p2(mo + 1)}-${p2(Math.min(jour, new Date(Date.UTC(an, mo + 1, 0)).getUTCDate()))}`; };

// Les dates d'un abonnement entre deux jours compris (celles que j'ai sautées comprises)
export function echeances(a, de, au) {
  const l = [], n = pas(a), borne = (v, min, max) => Math.min(max, Math.max(min, Math.round(nombre(v)) || 1)); if (a.fin && a.fin < au) au = a.fin;
  if (a.periodicite === 'jour' || a.periodicite === 'semaine') {
    const debut = versJour(a.debut || '2000-01-03'), saut = n * (a.periodicite === 'semaine' ? 7 : 1); let k = Math.max(0, Math.ceil((versJour(de) - debut) / saut));
    for (let j = debut + k * saut; deJour(j) <= au; j = debut + ++k * saut) l.push(deJour(j));
    return l;
  }
  const an = a.periodicite === 'an', y = a.debut ? +a.debut.slice(0, 4) : 2000, m = a.debut ? a.debut.slice(5, 7) - 1 : an ? borne(a.mois, 1, 12) - 1 : 0, jour = a.debut ? +a.debut.slice(8, 10) : borne(a.jour, 1, 31), saut = n * (an ? 12 : 1);
  let k = Math.max(0, Math.floor(((+de.slice(0, 4) - y) * 12 + (de.slice(5, 7) - 1 - m)) / saut));
  for (let d = dansMois(y, m + k * saut, jour); d <= au; d = dansMois(y, m + ++k * saut, jour)) if (d >= de) l.push(d);
  return l;
}
// Prochaine échéance à partir d'une date, sans celles que je saute ; null si l'abonnement est terminé
export function prochaineEcheance(a, depuis) {
  const loin = pas(a) * ({ jour: 1, semaine: 7, an: 366 }[a.periodicite] ?? 31) * (2 + (a.sautes?.length ?? 0)) + 31, de = a.debut > depuis ? a.debut : depuis;
  return echeances(a, de, plusJours(de, loin)).find((d) => !a.sautes?.includes(d)) ?? null;
}
// L'abonnement tel qu'il était à une date : un prix changé aujourd'hui ne change pas les mois passés, un partage ne commence que le jour où je le note
export function aLaDate(a, date) {
  const vieux = (a.avant ?? []).filter((x) => date < x.jusque).sort((x, y) => x.jusque.localeCompare(y.jusque))[0], v = vieux ? { ...a, ...vieux, parts: vieux.parts } : { ...a };
  return v.personne && date < (v.partageDepuis ?? '') ? { ...v, personne: '' } : v;
}
const partDe = (a) => Math.min(nombre(a.montant), Math.max(0, nombre(a.part)));
export const maPart = (a) => (!a.personne ? nombre(a.montant) : a.paye === 'autre' ? partDe(a) || nombre(a.montant) : nombre(a.montant) - partDe(a));
export const coutMensuel = (a) => maPart(a) * ({ jour: 365 / 12, semaine: 365 / 84, an: 1 / 12 }[a.periodicite] ?? 1) / pas(a);
export const debutDe = (a, auj) => a.debut || `${a.cree ? new Date(a.cree - new Date(a.cree).getTimezoneOffset() * 6e4).toISOString().slice(0, 7) : auj.slice(0, 7)}-01`;
const passees = (a, auj) => echeances(a, debutDe(a, auj), auj).filter((d) => !a.sautes?.includes(d));
export const depensesDesAbonnements = (abos, auj) => abos.flatMap((a) => passees(a, auj).map((date) => { const v = aLaDate(a, date); return { id: `abo-${a.id}-${date}`, date, montant: maPart(v), categorie: v.categorie || 'Autre', sous: v.sous ?? '', note: a.nom, lien: 'finances/abonnements', lie: true, abo: a.id }; })).filter((x) => x.montant > 0);
// ---------- Les comptes ----------
// Tout ce qui entre ou sort vraiment d'un compte. Un emprunt pour un achat ne bouge rien avant le remboursement ; un prêt sort tout de suite et revient au remboursement.
export function mouvements({ depenses = [], revenus = [], dettes = [], reglements = [], abonnements = [], virements = [], corrections = [], tricounts = [] }, auj) {
  const l = [], noter = (x, genre, sur, montant, note = x.note, plus) => { if (sur && (montant || plus?.btc)) l.push({ id: x.id, genre, sur, montant, ...plus, note, sens: x.sens, date: x.date ?? '', heure: x.heure ?? '', categorie: x.categorie, sous: x.sous, modifie: x.modifie, ...(genre === 'revenu' ? { personne: x.personne, recuDe: x.recuDe } : {}) }); };
  // une transaction partagée : ma part, ce que j'ai avancé et ce qu'un autre a payé ne font qu'une ligne, ce qui est vraiment sorti du compte
  const achats = new Map(depenses.map((d) => [d.id, d])), avec = new Map(), parts = new Map(), lie = (d) => d.avec && achats.get(d.avec)?.sur === d.sur && (d.sens === 'doit' || d.compte === false); for (const d of dettes) if (lie(d)) parts.set(d.avec, [...(parts.get(d.avec) ?? []), [d, d.sens === 'doit' ? -1 : 1]]), avec.set(d.avec, (avec.get(d.avec) ?? 0) + (d.sens === 'doit' ? -1 : 1) * nombre(d.montant));
  // écrit en bitcoins : « montant » suit le cours ; « fixe », les euros du jour où je l'ai écrit, fait le solde d'un compte en euros ; « btc », la quantité, celui du compte Bitcoin
  const suit = (...f) => { if (!f.some(([o]) => o.fige !== undefined)) return undefined; const s = (v) => f.reduce((t, [o, n]) => t + n * v(o), 0); return { fixe: rond(s((o) => nombre(o.fige ?? o.montant))), ...(f.every(([o]) => nombre(o.btc) || !nombre(o.montant)) ? { btc: s((o) => nombre(o.btc)) } : {}) }; };
  for (const d of depenses) if (!d.tri) noter(d, 'depense', d.sur, rond((avec.get(d.id) ?? 0) - nombre(d.montant)), d.note, suit([d, -1], ...(parts.get(d.id) ?? [])));
  // un tricount : ce que j'ai payé sort en une fois ; « entre » : l'argent avancé est arrivé sur un autre compte que celui qui a payé
  for (const t of tricounts) { const b = bilan(t), k = t.fige ? nombre(t.montant) / nombre(t.fige) : 1, q = (n) => suit([{ montant: n * k, fige: t.fige === undefined ? undefined : n, btc: nombre(t.btc) * n / (b.total || 1) }, 1]), plus = (n) => ({ tri: t.id, ...q(n) }); let ici = b.paye; for (const g of b.gens) if (g.sens === 'doit' && g.ligne.sur !== undefined && !g.ligne.tampon) { ici -= g.montant; noter(t, 'depense', g.ligne.sur, rond(-g.montant * k), t.note, plus(-g.montant)); } if (rond(ici)) noter(t, 'depense', t.sur, rond(-ici * k), t.note, plus(-ici)); if (t.entre && b.dois) { noter(t, 'depense', t.entre, rond(b.dois * k), t.note, plus(b.dois)); noter(t, 'depense', t.sur, rond(-b.dois * k), t.note, plus(-b.dois)); } }
  for (const r of revenus) noter(r, 'revenu', r.sur, nombre(r.montant), r.note, suit([r, 1]));
  for (const d of dettes) { if (d.tri || lie(d) || d.pour) continue; const n = nombre(d.montant), plus = suit([d, 1]), moins = suit([d, -1]); if (d.sens === 'doit') noter(d, 'dette', d.sur, -n, d.note, moins); else if (d.compte === false) noter(d, 'dette', d.sur, n, d.note, plus); else if (d.entre) { noter(d, 'dette', d.entre, n, d.note, plus); noter(d, 'dette', d.sur, -n, d.note, moins); } }   // entre : l'argent emprunté est arrivé sur un autre compte que celui qui a payé
  for (const r of reglements) noter(r, 'reglement', r.sur, (r.sens === 'doit' ? 1 : -1) * nombre(r.montant), r.note || 'Remboursement');
  for (const a of abonnements) for (const date of passees(a, auj)) { const v = aLaDate(a, date); if (v.paye !== 'autre' || !v.personne) noter({ ...v, id: `abo-${a.id}-${date}`, date }, 'abonnement', a.sur, -nombre(v.montant), a.nom); }
  for (const v of virements) { noter(v, 'virement', v.de, -nombre(v.montant), v.note || 'Virement', suit([v, -1])); noter(v, 'virement', v.vers, nombre(v.montant), v.note || 'Virement', suit([v, 1])); }
  for (const k of corrections) noter(k, 'correction', k.sur, nombre(k.montant), k.note || 'Solde corrigé', suit([k, 1]));
  return l;
}
export const soldesParCompte = (l) => { const m = new Map(); for (const x of l) m.set(x.sur, (m.get(x.sur) ?? 0) + (x.fixe ?? x.montant)); return m; };
// Ce qui sortira encore de mon compte d'ici la fin du mois
export const aVenir = (abos, auj) => abos.flatMap((a) => echeances(a, [plusJours(auj, 1), a.debut ?? ''].sort()[1], auj.slice(0, 7) + '-31').filter((d) => !a.sautes?.includes(d)).map((d) => aLaDate(a, d))).reduce((t, a) => t + (a.paye === 'autre' ? maPart(a) : nombre(a.montant)), 0);

// ---------- Dettes ----------
export const dettesDesAbonnements = (abos, auj) => abos.flatMap((a) => passees(a, auj).flatMap((date) => { const v = aLaDate(a, date), autre = v.paye === 'autre', qui = v.personne && !autre && v.parts?.length > 1 ? v.parts : [{ personne: v.personne, part: autre ? maPart(v) : partDe(v) }]; return qui.map((x, i) => ({ id: `abo-${a.id}-${date}${i ? '-' + x.personne : ''}`, auto: true, abo: a.id, personne: x.personne, sens: autre ? 'dois' : 'doit', montant: x.part, date, note: a.nom })); })).filter((x) => x.personne && x.montant > 0);
// Un emprunt où je fais tampon (Pauline, 31 décembre 2026) : je dois aussi la part de quelqu'un, qui me la doit (« pour » : l'emprunt). Seule ma part (« mien ») est ma dépense.
export const depensesDesDettes = (dettes) => dettes.filter((d) => d.sens === 'dois' && d.compte !== false && !d.tri).map((d) => ({ id: d.id, date: d.date, montant: d.mien === undefined ? nombre(d.montant) : rond(nombre(d.montant) * d.mien), categorie: d.categorie || 'Autre', sous: d.sous ?? '', note: d.note, cree: d.cree, heure: d.heure, dette: true, personne: d.personne, offertA: d.offertA, offertParts: d.offertParts, ticket: d.ticket }));
// Chaque remboursement éteint les dettes déjà là ce jour-là, la plus ancienne d'abord. reste : ce qu'il manque encore, dette par dette.
export function repartir(dettes, reglements) {
  const reste = new Map(dettes.map((d) => [d.id, nombre(d.montant)])), rendus = [], tri = (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.cree ?? 0) - (b.cree ?? 0), l = [...dettes].sort(tri);
  // un remboursement qui dit sa dette (« dette ») n'éteint qu'elle, avant tous les autres
  for (const r of [...reglements].sort((a, b) => !!b.dette - !!a.dette || tri(a, b))) { let m = nombre(r.montant);
    for (const d of l) { if (m < 0.0005) break; if (r.dette ? d.id !== r.dette : d.personne !== r.personne || d.sens !== r.sens || d.date > r.date) continue; const x = Math.min(m, reste.get(d.id)); if (x < 0.0005) continue; reste.set(d.id, rond(reste.get(d.id) - x)); m = rond(m - x); rendus.push({ id: r.id, date: r.date, montant: x, dette: d }); } }
  return { reste, rendus };
}
// Personne par personne : ce que je dois, ce qu'on me doit, et la différence (net > 0 : on me doit)
export function soldes(dettes, reglements) {
  const { reste } = repartir(dettes, reglements), m = new Map();
  for (const d of dettes) { const p = m.get(d.personne) ?? { personne: d.personne, dois: 0, doit: 0, lignes: [] }; p[d.sens] = rond(p[d.sens] + reste.get(d.id)); p.lignes.push({ ...d, reste: reste.get(d.id) }); m.set(d.personne, p); }
  return [...m.values()].map((p) => ({ ...p, dois: centimes(p.dois), doit: centimes(p.doit), exact: rond(p.doit - p.dois), net: centimes(rond(p.doit - p.dois)) })).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}
// Ce qu'une dette a vraiment fait sortir de mon compte : rien si je n'ai fait que tampon, une partie dans un tricount (« sorti »), sinon tout
export const sortiDe = (d) => (!d || d.auto ? 1 : d.pour ? 0 : d.sorti ?? 1);
// L'argent prêté sort de mon compte puis revient ; l'argent emprunté (compte: false) entre puis repart. Une dette déjà comptée en dépense ne bouge plus.
export function fluxDuMois(dettes, reglements, mois) {
  const signe = (d) => (d.pour ? 0 : d.sens === 'doit' ? -sortiDe(d) : d.compte === false ? 1 : 0), dans = (x) => (x.date ?? '').startsWith(mois);
  return rond(dettes.filter(dans).reduce((t, d) => t + signe(d) * nombre(d.montant), 0) - repartir(dettes, reglements).rendus.filter(dans).reduce((t, r) => t + signe(r.dette) * r.montant, 0));
}
// Ce qu'il faut noter pour un remboursement : tout d'un coup solde les deux sens, sinon seulement le sens qui l'emporte
export function reglementsPour(p, montant) {
  const net = Math.abs(p.net), sens = p.net >= 0 ? 'doit' : 'dois'; if (montant < net - 0.005) return [{ sens, montant }];
  return [['dois', p.dois], ['doit', p.doit]].filter(([, m]) => m > 0.0005).map(([s, m]) => ({ sens: s, montant: m }));
}
