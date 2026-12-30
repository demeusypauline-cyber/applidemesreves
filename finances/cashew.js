// Importer une sauvegarde de Cashew (un fichier SQLite), entièrement sur l'appareil : rien n'est envoyé ailleurs, rien n'est remplacé, on ne fait qu'ajouter.
// lireSqlite lit le fichier ; convertir en fait des fiches (fonction pure, testée avec un fichier inventé) ; ouvrirImport montre ce qui va entrer avant d'écrire.
import { echapper, annulable, informer } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, ecrireObjet, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';
import { charger, euros, auj } from './finances.js';
import { choixPersonne } from './dettes.js';
import { garder, plat } from './categories.js';
import { nombre, mouvements, soldesParCompte, prochaineEcheance, plusJours } from './comptes.js';

// ---------- Lire un fichier SQLite ----------
export function lireSqlite(tampon) {
  const o = new Uint8Array(tampon), v = new DataView(tampon), txt = new TextDecoder(); if (txt.decode(o.subarray(0, 15)) !== 'SQLite format 3') throw new Error('Ce n’est pas une sauvegarde de Cashew');
  const taille = v.getUint16(16) === 1 ? 65536 : v.getUint16(16), utile = taille - o[20];
  const entier = (p) => { let n = 0n; for (let i = 0; i < 9; i++) { const b = o[p + i]; if (i === 8) return [BigInt.asIntN(64, (n << 8n) | BigInt(b)), 9]; n = (n << 7n) | BigInt(b & 127); if (b < 128) return [n, i + 1]; } };
  const court = (p) => { const [n, l] = entier(p); return [Number(n), l]; };
  const contenu = (p, total) => {   // une fiche trop longue continue sur d'autres pages
    const max = utile - 35; if (total <= max) return o.subarray(p, p + total);
    const min = Math.floor((utile - 12) * 32 / 255) - 23, k = min + (total - min) % (utile - 4), ici = k <= max ? k : min, r = new Uint8Array(total); r.set(o.subarray(p, p + ici)); let fait = ici, page = v.getUint32(p + ici);
    while (fait < total && page) { const d = (page - 1) * taille, n = Math.min(utile - 4, total - fait); r.set(o.subarray(d + 4, d + 4 + n), fait); fait += n; page = v.getUint32(d); }
    return r;
  };
  const valeurs = (c, id) => {
    const lire = (p) => { let n = 0; for (let i = 0; ; i++) { const b = c[p + i]; n = n * 128 + (b & 127); if (b < 128) return [n, i + 1]; } }, d = new DataView(c.buffer, c.byteOffset, c.byteLength); let [tete, p] = lire(0), q = tete; const l = [];
    while (p < tete) { const [t, n] = lire(p); p += n;
      if (t === 0) l.push(null); else if (t === 8 || t === 9) l.push(t - 8); else if (t === 7) { l.push(d.getFloat64(q)); q += 8; }
      else if (t < 7) { const n2 = [0, 1, 2, 3, 4, 6, 8][t]; let x = 0n; for (let i = 0; i < n2; i++) x = (x << 8n) | BigInt(c[q + i]); l.push(Number(BigInt.asIntN(n2 * 8, x))); q += n2; }
      else { const n2 = (t - (t % 2 ? 13 : 12)) / 2, m = c.subarray(q, q + n2); l.push(t % 2 ? txt.decode(m) : m.slice()); q += n2; } }
    l.id = id; return l;
  };
  const lignes = (page, vues = new Set()) => {
    if (!page || vues.has(page)) return []; vues.add(page); const d = (page - 1) * taille, h = d + (page === 1 ? 100 : 0), genre = o[h], n = v.getUint16(h + 3), l = [];
    if (genre === 5) { for (let i = 0; i < n; i++) l.push(...lignes(v.getUint32(d + v.getUint16(h + 12 + i * 2)), vues)); l.push(...lignes(v.getUint32(h + 8), vues)); }
    else if (genre === 13) for (let i = 0; i < n; i++) { let p = d + v.getUint16(h + 8 + i * 2); const [total, a] = court(p); p += a; const [id, b] = court(p); p += b; l.push(valeurs(contenu(p, total), id)); }
    return l;
  };
  const colonnes = (sql) => { const s = sql.slice(sql.indexOf('(') + 1), l = []; let prof = 0, mot = ''; for (const c of s) { if (c === '(') prof++; if (c === ')') { if (!prof) break; prof--; } if (c === ',' && !prof) { l.push(mot); mot = ''; } else mot += c; } l.push(mot);
    return l.map((x) => x.trim()).filter((x) => !/^(PRIMARY|UNIQUE|CHECK|FOREIGN|CONSTRAINT)\b/i.test(x)).map((x) => ({ nom: x.match(/^["`[]?([^"`\]\s]+)/)?.[1] ?? '', cle: /INTEGER[^,]*PRIMARY KEY/i.test(x) })); };
  const tables = {}; for (const [type, nom, , racine, sql] of lignes(1)) if (type === 'table' && sql) { const c = colonnes(sql); tables[nom] = lignes(racine).map((l) => Object.fromEntries(c.map((x, i) => [x.nom, x.cle && l[i] == null ? l.id : l[i] ?? null]))); }
  return tables;
}

// ---------- En faire des fiches ----------
const p2 = (n) => String(n).padStart(2, '0'), moment = (s) => { const d = new Date(s * 1000); return { date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, heure: `${p2(d.getHours())}:${p2(d.getMinutes())}` }; };
const mots = (...t) => new Set(plat(t.filter(Boolean).join(' ')).split(' ').filter((m) => m.length > 2)), partage = (a, b) => [...a].some((m) => b.has(m));
const couleur = (c) => (/^0xff[0-9a-f]{6}$/i.test(c ?? '') ? '#' + c.slice(4).toUpperCase() : undefined);
// Les noms à relier à mes contacts : les sous-catégories des prêts, des emprunts et de ce qu'on m'a offert. « Autres » garde sa note, souvent un prénom.
const cleGens = (t, K) => { const s = K.get(t.sub_category_fk)?.name ?? '', n = plat(s); return !s || !plat(K.get(t.category_fk)?.name).startsWith('gens') ? '' : n === 'autres' || n === 'autre' ? (t.note.trim() ? `Autres · ${t.note.trim()}` : '') : s; };
export function preparer(T) {
  const K = new Map(T.categories.map((c) => [c.category_pk, c])), tr = [...T.transactions].sort((a, b) => a.date_created - b.date_created), W = [...T.wallets].sort((a, b) => a.order - b.order);
  const comptes = W.map((w) => { const l = tr.filter((t) => t.wallet_fk === w.wallet_pk); return { pk: w.wallet_pk, nom: w.name, offert: l.length > 0 && l.every((t) => t.income && t.type == null), solde: l.filter((t) => t.paid).reduce((s, t) => s + t.amount, 0) }; });
  const offert = new Set(comptes.filter((c) => c.offert).map((c) => c.pk)), gens = new Map();
  for (const t of tr) if (t.type === 3 || t.type === 4 || offert.has(t.wallet_fk)) { const k = cleGens(t, K); if (k) gens.set(k, (gens.get(k) ?? 0) + 1); }
  return { K, tr, comptes, gens: [...gens].map(([cle, n]) => ({ cle, n })).sort((a, b) => a.cle.startsWith('Autres') - b.cle.startsWith('Autres') || b.n - a.n) };
}
// choix : { offert: Set des comptes à ranger dans « Offert », personnes: { nom Cashew → id de contact } }
export function convertir(T, cats, choix, aujourdhui) {
  const { K, tr, comptes } = preparer(T), fiches = [], n = {}, compter = (k) => { n[k] = (n[k] ?? 0) + 1; }, id = (x) => 'cashew-' + x, sur = (t) => id('compte-' + t.wallet_fk);
  // mes catégories d'abord : celles de Cashew qui n'existent pas encore s'ajoutent, avec leur couleur
  const liste = structuredClone(cats.toutes), ou = new Map(); let neuves = 0;
  const technique = (c) => c.category_pk === '0';   // « Correction de l'équilibre »
  for (const c of [...T.categories].filter((x) => !x.main_category_pk && !technique(x)).sort((a, b) => a.order - b.order)) { let x = liste.find((y) => plat(y.nom) === plat(c.name)); if (!x) { x = { cle: c.name, nom: c.name, icone: 'etoile', couleur: couleur(c.colour), sous: [], ...(c.income ? { revenu: true } : {}) }; liste.push(x); neuves++; } ou.set(c.category_pk, [x.cle, '']); }
  for (const s of [...T.categories].filter((x) => x.main_category_pk).sort((a, b) => a.order - b.order)) { const x = liste.find((y) => y.cle === ou.get(s.main_category_pk)?.[0]); if (!x) continue; let y = x.sous.find((z) => plat(z.nom) === plat(s.name)); if (!y) { y = { cle: s.name, nom: s.name, icone: x.icone, couleur: couleur(s.colour) }; x.sous.push(y); neuves++; } ou.set(s.category_pk, [x.cle, y.cle]); }
  const rang = (t) => { const [categorie, sous] = ou.get(t.sub_category_fk) ?? ou.get(t.category_fk) ?? ['Autres achats', '']; return { categorie, sous }; };
  const base = (t) => ({ id: id(t.transaction_pk), note: t.name.trim(), detail: t.note.trim(), montant: Math.abs(t.amount), ...moment(t.date_created), sur: sur(t), cree: t.date_created * 1000, modifie: (t.date_time_modified ?? t.date_created) * 1000 });
  const qui = (t) => choix.personnes[cleGens(t, K)] ?? '', faits = new Set(), genre = (t) => (choix.offert.has(t.wallet_fk) ? 'offert' : technique({ category_pk: t.category_fk }) ? 'solde' : t.type === 3 ? 'pret' : t.type === 4 ? 'emprunt' : t.type === 1 && !t.paid ? 'prevu' : t.amount > 0 ? 'revenu' : 'depense');
  const les = (g) => tr.filter((t) => genre(t) === g), depenses = les('depense');
  comptes.forEach((c, i) => { if (!choix.offert.has(c.pk)) fiches.push({ id: id('compte-' + c.pk), nature: 'compte-argent', nom: c.nom, cree: i + 1, modifie: aujourdhui.t }); });
  for (const t of les('offert')) { fiches.push({ ...base(t), sur: undefined, nature: 'offert', personne: qui(t) }); compter('offerts'); }
  // virements : les deux moitiés n'en font qu'un ; les corrections de solde gardent leur signe
  const solde = les('solde'), par = new Map(solde.map((t) => [t.transaction_pk, t]));
  for (const t of solde) { const p = par.get(t.paired_transaction_fk); if (!p) continue; const [de, vers] = t.amount < 0 ? [t, p] : [p, t]; faits.add(t).add(p); fiches.push({ ...base(de), sur: undefined, nature: 'virement', note: 'Virement', detail: '', de: sur(de), vers: sur(vers) }); compter('virements'); }
  for (const t of solde) if (!faits.has(t)) { fiches.push({ ...base(t), nature: 'correction', note: t.name.trim() || 'Solde corrigé', montant: t.amount }); compter('corrections'); }
  // un emprunt et la dépense qu'il a payée : même montant, le même jour, à dix minutes près ou avec un mot en commun → une seule fiche
  const jumelle = new Map(), prises = new Set(), nomsDe = (t) => mots(t.name, t.note, K.get(t.sub_category_fk)?.name);
  const paires = les('emprunt').flatMap((e) => depenses.filter((d) => Math.abs(Math.abs(d.amount) - e.amount) < 0.005 && Math.abs(d.date_created - e.date_created) < 86400).map((d) => { const ecart = Math.abs(d.date_created - e.date_created), meme = plat(d.name) === plat(e.name) || partage(mots(e.name, e.note), nomsDe(d)); return { e, d, ecart, meme }; })).filter((x) => x.meme || x.ecart <= 600).sort((a, b) => b.meme - a.meme || a.ecart - b.ecart);
  for (const { e, d } of paires) if (!jumelle.has(e) && !prises.has(d)) { jumelle.set(e, d); prises.add(d); }
  const rendu = (t, dette, sens, compte) => { fiches.push({ id: id('rendu-' + t.transaction_pk), nature: 'reglement', dette, sens, personne: qui(t), montant: Math.abs(t.amount), ...moment(t.date_time_modified ?? t.date_created), sur: compte, cree: (t.date_time_modified ?? t.date_created) * 1000, modifie: aujourdhui.t }); compter('rendus'); };
  for (const t of les('emprunt')) {
    const d = jumelle.get(t), b = base(d ?? t), titre = t.name.trim();
    if (d) { const detail = [d.note.trim(), t.note.trim(), titre && plat(titre) !== plat(d.name) && d.name.trim() ? titre : ''].filter(Boolean).join('\n'); fiches.push({ ...b, note: d.name.trim() || titre, detail, nature: 'dette', sens: 'dois', compte: true, personne: qui(t), ...rang(d), ...(t.paid && t.wallet_fk !== d.wallet_fk ? { entre: sur(t) } : {}) }); compter('fusions'); }
    else fiches.push({ ...b, nature: 'dette', sens: 'dois', compte: false, personne: qui(t), categorie: '', sous: '' });
    compter('emprunts'); if (!t.paid) rendu(t, b.id, 'dois', b.sur);
  }
  for (const d of depenses) if (!prises.has(d)) { fiches.push({ ...base(d), nature: 'depense', ...rang(d), ...(d.type === 1 ? { recurrente: true } : {}) }); compter('depenses'); }
  for (const t of les('revenu')) { fiches.push({ ...base(t), nature: 'revenu', ...rang(t) }); compter('revenus'); }
  // un prêt fait en même temps qu'une dépense (« McDo » pour moi, « McDo » pour quelqu'un) y reste attaché
  for (const t of les('pret')) { const m = mots(t.name), d = depenses.filter((x) => Math.abs(x.date_created - t.date_created) < 86400 && ((t.name.trim() && plat(x.name) === plat(t.name)) || partage(m, mots(x.name)))).sort((a, b) => Math.abs(a.date_created - t.date_created) - Math.abs(b.date_created - t.date_created))[0];
    const p = qui(t), aPart = plat(K.get(t.category_fk)?.name).startsWith('gens') ? {} : rang(t); fiches.push({ ...base(t), nature: 'dette', sens: 'doit', compte: false, personne: p, categorie: '', sous: '', ...aPart, ...(d ? { avec: id(d.transaction_pk) } : {}) }); compter('prets'); if (!t.paid) rendu(t, id(t.transaction_pk), 'doit', sur(t)); }
  // abonnements : le prochain paiement prévu devient le premier ; un ancien jamais payé reste noté comme sauté
  const parNom = (l) => l.reduce((m, t) => m.set(t.name.trim(), [...(m.get(t.name.trim()) ?? []), t]), new Map()), prevus = parNom(les('prevu')), rythme = (t) => ({ tous: t.period_length || 1, periodicite: { 1: 'jour', 2: 'semaine', 3: 'mois', 4: 'an' }[t.reoccurrence] ?? 'mois' });
  const abonner = (nom, t, debut, sautes = []) => { fiches.push({ ...base(t), id: id('abo-' + plat(nom).replace(/ /g, '-')), nature: 'abonnement', nom, note: undefined, ...rang(t), ...rythme(t), debut, fin: t.end_date ? moment(t.end_date).date : '', date: undefined, sautes, personne: '', paye: 'moi', part: 0 }); compter('abonnements'); };
  for (const [nom, l] of prevus) { const t = l.find((x) => moment(x.date_created).date > aujourdhui.date) ?? l.at(-1); abonner(nom, t, moment(t.date_created).date, l.filter((x) => x !== t).map((x) => moment(x.date_created).date)); }
  // plus rien de prévu dans Cashew, mais déjà payé comme abonnement : gardé, il reprend à sa prochaine date (les mois passés ne sont pas recomptés)
  for (const [nom, l] of parNom(depenses.filter((t) => t.type === 1 && t.name.trim()))) { if ([...prevus.keys()].some((n) => plat(n) === plat(nom))) continue; const t = l.reduce((a, b) => (b.date_created > a.date_created ? b : a)); if (t.end_date && moment(t.end_date).date <= aujourdhui.date) continue;
    const suite = prochaineEcheance({ ...rythme(t), debut: moment(t.date_created).date }, plusJours(aujourdhui.date, 1)); if (suite) abonner(nom, t, suite); }
  const regles = Object.fromEntries((T.associated_titles ?? []).map((r) => [plat(r.title), ou.get(r.category_fk)]).filter(([, v]) => v).map(([k, v]) => [k, v.join('/')]));
  return { fiches: fiches.map((f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined))), liste, neuves, regles, n };
}
// Ce qui est déjà dans l'appli : un import refait n'ajoute que le nouveau, et une ligne que j'avais notée à la main (même jour, même montant, même nom) n'est pas doublée
export function trier(fiches, objets) {
  const par = new Map(objets.map((o) => [o.id, o])), encore = fiches.some((f) => par.has(f.id) && !par.get(f.id).supprime), miennes = objets.filter((o) => !o.supprime && !String(o.id).startsWith('cashew-') && ['depense', 'revenu', 'dette', 'offert', 'abonnement'].includes(o.nature)), double = new Set(), oubli = new Set();
  const l = fiches.filter((f) => { if (par.has(f.id) && (encore || !par.get(f.id).supprime)) return false;
    const m = miennes.find((o) => !double.has(o) && o.nature === f.nature && (f.nature === 'abonnement' ? plat(o.nom) === plat(f.nom) : o.date === f.date && Math.abs(nombre(o.montant) - f.montant) < 0.005 && (plat(o.note) === plat(f.note) || partage(mots(o.note), mots(f.note))))); if (!m) return true; double.add(m); oubli.add(f.id); return false; });
  return { neuves: l.filter((f) => !f.dette || !oubli.has(f.dette)), doubles: double.size };
}

// ---------- La fenêtre ----------
export async function ouvrirImport(svg, fichier, apres) {
  let T; try { T = lireSqlite(await fichier.arrayBuffer()); if (!T.transactions?.length || !T.wallets || !T.categories) throw new Error('vide'); } catch (e) { console.warn('Cashew :', e); return informer('Cette sauvegarde n’a pas pu être lue'); }
  const { cats, contacts, gens } = await charger(), P = preparer(T), { trouverContact, contactDeNom } = await import('../relations/contacts.js'), t = { t: Date.now(), date: auj() };
  const calcul = (offert, personnes) => convertir(T, cats, { offert, personnes }, t), vu = calcul(new Set(P.comptes.filter((c) => c.offert).map((c) => c.pk)), {}), { neuves, doubles } = trier(vu.fiches, await tousLesObjets());
  if (!neuves.length) return informer('Tout est déjà là');
  const nb = (...k) => k.reduce((s, x) => s + neuves.filter((f) => f.nature === x[0] && (!x[1] || f.sens === x[1])).length, 0);
  const cases = [['Dépenses', nb(['depense'])], ['Emprunts', nb(['dette', 'dois'])], ['Prêts', nb(['dette', 'doit'])], ['Revenus', nb(['revenu'])], ['Offerts', nb(['offert'])], ['Abonnements', nb(['abonnement'])], ['Remboursés', nb(['reglement'])], ['Virements', nb(['virement'])], ['Corrections', nb(['correction'])]];
  const seul = (cle) => cle.replace(/^Autres · /, ''), devine = (cle) => { const c = trouverContact(contacts, seul(cle)) ?? (cle.startsWith('Autres') ? contacts.find((x) => plat(seul(cle)) === plat(x.prenom)) : null); return c ? c.id : cle.startsWith('Autres') ? (P.gens.some((g) => plat(g.cle) === plat(seul(cle))) ? 'nouveau:' + seul(cle) : '') : 'nouveau:' + cle; };
  fenetre(svg, 'fi-dlg-cashew', 'Importer Cashew', `<ul class="fi-import">${cases.map(([k, n]) => `<li><b>${n}</b><span>${k}</span></li>`).join('')}</ul>
    ${P.comptes.map((c, i) => `<div class="fi-dates"><label class="gr-champ">${echapper(c.nom)}<select name="compte-${i}" data-liste><option value="compte">Un compte</option><option value="offert"${c.offert ? ' selected' : ''}>Offert</option></select></label><p class="fi-solde-cashew">${euros(c.solde)}</p></div>`).join('')}
    ${P.gens.map((g, i) => choixPersonne(gens, devine(g.cle), echapper(g.cle)).replace('name="personne"', `name="qui-${i}"`)).join('')}`, { apres: () => {},
    enregistrer: async (f) => {
      const offert = new Set(P.comptes.filter((_, i) => f[`compte-${i}`].value === 'offert').map((c) => c.pk)), personnes = {}, avant = new Set((await tousLesObjets()).filter((o) => o.nature === 'contact').map((o) => o.id));
      for (const [i, g] of P.gens.entries()) { const v = f[`qui-${i}`].value; personnes[g.cle] = v.startsWith('nouveau:') ? (await contactDeNom(v.slice(8)))?.id ?? '' : v; }
      const c = calcul(offert, personnes), { neuves: l } = trier(c.fiches, await tousLesObjets()), contactsNeufs = [...new Set(Object.values(personnes))].filter((x) => x && !avant.has(x));
      await garder((x) => ({ liste: c.liste, regles: { ...c.regles, ...x.regles } }));
      for (let i = 1; i < l.length; i += 50) await Promise.all(l.slice(i, i + 50).map((x) => ecrireObjet(x))); if (l[0]) await enregistrerObjet(l[0]);
      await apres();
      annulable(`${l.length} lignes ajoutées${doubles ? `, ${doubles} déjà notées` : ''}`, svg, async () => { for (const x of [...l.map((y) => y.id), ...contactsNeufs]) await supprimerObjet(x); apres(); }, 15000);
    } });
}
// Pour vérifier un import : les soldes recalculés à partir des fiches
export const soldesDe = (fiches, date) => { const par = (n) => fiches.filter((f) => f.nature === n); return soldesParCompte(mouvements({ depenses: par('depense'), revenus: par('revenu'), dettes: par('dette'), reglements: par('reglement'), abonnements: par('abonnement'), virements: par('virement'), corrections: par('correction') }, date)); };
