// Ma banque (BoursoBank), en lecture seule : mes transactions arrivent seules, je les modifie comme les autres (Pauline, 31 décembre 2026).
// Mon script Drive parle à Enable Banking et garde la clé ; ici n'arrivent que la date, le montant et le libellé. Rien ne peut être payé ni viré.
// Une transaction n'est ajoutée qu'une fois : sa fiche s'appelle « banque-… » pour toujours. Modifiée, changée de type ou supprimée, elle ne revient pas.
// Un paiement encore en attente à la banque arrive tout de suite ; quand il passe, c'est la même ligne. Entre mon compte courant et mon livret : une seule somme, rien n'est compté.
// Natures : « banque-attente » { fiche, sur, montant, date, mots, pose } : un paiement pas encore passé · « banque-reglage » { comptes: { compte de la banque: portefeuille }, depuis, jusque, fin } · « banque-vu » { cle } : une transaction que j'avais déjà écrite moi-même.
import { echapper, informer, preparerFenetre } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';
import { adresse, demanderBanque } from '../garde-robe/synchro.js';
import { nombre, plusJours } from './comptes.js';
import { plat, couper, FOURRE_TOUT } from './categories.js';
import { devineur, memoire } from './intitules.js';
import { categorieMagasin } from './ticket.js';
import { BITCOIN } from './bitcoin.js';
import { ecrireRendus } from './rendu.js';
import { charger, auj } from './finances.js';

const REGLAGE = 'banque-reglage', ESSAI = 'reves-banque-essai', ALERTE = 'reves-banque-alerte';
const ERREURS = { 'action inconnue': 'Le script Drive doit être mis à jour', 'cle-banque': 'La clé de la banque est mal copiée dans le script', 'banque-absente': 'BoursoBank n’est pas proposée en ce moment', retour: 'L’adresse de l’appli manque dans Enable Banking', code: 'Autorisation expirée : recommence', session: 'Banque à relier à nouveau', limite: 'La banque ne répond plus pour aujourd’hui', banque: 'La banque ne répond pas' };
const retour = () => new URL('./', location.href.split(/[?#]/)[0]).href, ecart = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5, lireLocal = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, garder = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignoré */ } };
async function demander(quoi, plus) { const r = await demanderBanque(quoi, plus); if (r.erreur) throw Object.assign(new Error(ERREURS[r.erreur] ?? 'La banque ne répond pas'), { raison: r.erreur }); return r; }

// « CARTE 26/11/26 ALDI 35 COLMAR CB*1234 » → « Aldi 35 Colmar » ; un virement ou un prélèvement prend le nom de l'autre
export function intituleBanque({ nom = '', texte = '' }) {
  const brut = `${texte}`.replace(/(\S)\\.*/s, '$1').replace(/\s+/g, ' ').trim(), genre = plat(brut).match(/^(?:paiement |achat |facture )?(carte|cb|vir(?:ement)?|prlv|prelevement|avoir|retrait|cheque)\b/)?.[1] ?? '';
  let t = /^(vir|prlv|prel)/.test(genre) || !brut ? nom || brut : brut;
  t = t.replace(/^(?:paiement |achat |facture )?(?:carte|cb|avoir|vir(?:ement)?|prlv|pr[ée]l[èe]vement|retrait(?: dab)?)\b[ .:]*/i, '').replace(/^(?:(?:sepa|inst(?:antan[ée])?|re[çc]u|[ée]mis|web|de|du|vers|dab)\b[ .:]*)+/i, '').replace(/\b\d{2}[/.]\d{2}(?:[/.]\d{2,4})?\b/g, ' ').replace(/\bCB\s*\*?\s*\d+\b/gi, ' ').replace(/\b(?:ref|réf|mandat|rum|ics)\b.*$/i, ' ').replace(/\b(?=\w*\d)\w{7,}\b/g, ' ').replace(/[*_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(carte|cb|avoir)$/.test(genre)) t = t.replace(/(\p{L}.*?) \d{1,2}$/u, '$1');   // « MONOPRIX 7 » : un numéro de la banque
  if (genre === 'retrait') t = `RETRAIT ${t}`.trim(); if (!t) t = nom || { cheque: 'Chèque' }[genre] || 'Transaction';
  return (t === t.toUpperCase() ? t.toLocaleLowerCase('fr').replace(/(^|[\s'’.-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('fr')) : t).slice(0, 60);
}
// Le jour où j'ai payé : écrit dans le libellé d'une carte, sinon celui de la banque
export function jourBanque(x) { const m = String(x.texte ?? '').match(/\b(\d{2})[/.](\d{2})[/.](?:20)?(\d{2})\b/), d = m && `20${m[3]}-${m[2]}-${m[1]}`, juste = (j) => j && !Number.isNaN(Date.parse(j)) && j <= x.date && ecart(j, x.date) <= 12; return juste(d) ? d : juste(x.jour) ? x.jour : x.date; }

// D'un de mes comptes à mon livret, ou l'inverse : leur somme est réunie dans le même portefeuille
// (les intérêts, eux, sont un vrai revenu : Pauline, 2 janvier 2027)
const livret = (t) => /^(?:(?:vir|virement)\b.*\blivret\b|livret a\b)/.test(plat(t)) && !/\binterets?\b/.test(plat(t)), livretApart = (comptes) => comptes.some((c) => /\blivret\b/.test(plat(c.nom)));
// Un magasin dit mieux que la ville où il est : « Primark Colmar » n'est pas un trajet vers Colmar
function rangerMagasin(note, m, deviner, cats) {
  if (m.get(plat(note))?.categorie || cats.regles?.[plat(note)]) return deviner(note); const v = categorieMagasin(note); if (v !== 'Autre/') { const [categorie, sous] = couper(cats.deviner(v)); if (categorie !== FOURRE_TOUT) return { categorie, sous }; }
  const mots = note.split(' '); return deviner(mots.length > 1 ? mots.slice(0, -1).join(' ') : note);
}
// Je pointe une transaction arrivée seule : je l'ai vue, son logo s'en va. avantPointe : elle n'a pas changé pour autant.
export async function pointerBanque(id) { const o = (await tousLesObjets()).find((x) => x.id === id && !x.supprime), t = Date.now(); if (!o) return null; const plus = { pointe: t, avantPointe: o.modifie, modifie: t }; await enregistrerObjet({ ...o, ...plus }); return plus; }
// Range ce que la banque envoie. Rend { ajoutees, rendues }.
export async function rangerBanque(liste, reglage, attendues = true) {
  const tout = await charger(), tous = await tousLesObjets(), vifs = tous.filter((o) => !o.supprime), connus = new Set(tous.map((o) => o.id)), recus = new Set(liste.map((x) => 'banque-' + x.id)), t = Date.now(), fiches = []; let k = 0, rendues = 0;
  const prises = new Set(vifs.filter((o) => o.nature === 'banque-vu').map((o) => o.cle)), poser = (x, o) => { fiches.push({ id: x.fiche, cree: t + k++, modifie: t, ...(x.attente ? {} : { passee: x.passee }), ...o }); x.fait = true; }, vu = (x, cle) => { prises.add(cle); poser(x, { nature: 'banque-vu', cle, date: x.quand }); };
  const vivant = new Set(tout.comptes.map((c) => c.id));
  // la banque a pu renuméroter une transaction déjà ajoutée : même jour, même montant, même libellé
  const passees = new Map(); for (const o of vifs) if (o.passee && !recus.has(o.id)) passees.set(o.passee, (passees.get(o.passee) ?? 0) + 1);
  const lues = liste.map((x) => { const note = intituleBanque(x); return { ...x, fiche: 'banque-' + x.id, quand: jourBanque(x), sur: reglage.comptes[x.compte], note, libelle: plat(note), passee: `${x.date}|${x.montant}|${plat(note)}` }; }).filter((x) => x.montant && vivant.has(x.sur) && x.date >= reglage.depuis);
  const passeesLues = lues.filter((x) => !x.attente), attentes = lues.filter((x) => x.attente), suivies = vifs.filter((o) => o.nature === 'banque-attente'), closes = new Set(), cleJour = (x) => `${x.sur}|${x.montant}|${x.quand}`;
  const neuves = passeesLues.filter((x) => !connus.has(x.fiche) && !((n) => n > 0 && passees.set(x.passee, n - 1))(passees.get(x.passee) ?? 0)).sort((a, b) => a.date.localeCompare(b.date));
  // un paiement que j'avais déjà en attente vient de passer : la même ligne, telle que je l'ai laissée (même changée ou supprimée)
  const parId = new Map(tous.map((o) => [o.id, o])), enCommun = (a, b) => { const m = new Set(a.split(' ')); return b.split(' ').filter((y) => y.length > 2 && m.has(y)).length; }, intacte = (s) => { const o = parId.get(s.fiche); return o && !o.supprime && o.nature === 'depense' && o.modifie === s.pose ? o : null; }, pointee = (s) => { const o = parId.get(s.fiche); return o && !o.supprime && o.nature === 'depense' && o.pointe && o.modifie === o.pointe && o.avantPointe === s.pose ? o : null; };
  const passer = (x, s) => { closes.add(s.id); const o = parId.get(s.fiche); poser(x, { nature: 'banque-vu', cle: o?.nature === 'banque-vu' ? o.cle : `depense|${s.fiche}|${s.sur}`, date: x.quand }); return s; };
  for (const memeNom of [true, false]) for (const x of neuves) {   // d'abord ceux du même magasin ; la banque écrit parfois un autre nom une fois le paiement passé
    if (x.fait) continue; const s = suivies.filter((s) => !closes.has(s.id) && s.sur === x.sur && Math.abs(s.montant - x.montant) < 0.005 && x.date >= s.date && ecart(s.date, x.quand) <= (memeNom ? 12 : 3) && (!memeNom || enCommun(s.mots, x.libelle))).sort((a, b) => ecart(a.date, x.quand) - ecart(b.date, x.quand))[0]; if (s) passer(x, s);
  }
  // le montant a changé entre-temps (essence, pourboire) : même jour, même magasin
  const restent = new Map(); for (const x of attentes) restent.set(cleJour(x), (restent.get(cleJour(x)) ?? 0) + 1);
  const disparues = suivies.filter((s) => { if (closes.has(s.id)) return false; const k = `${s.sur}|${s.montant}|${s.date}`, n = restent.get(k) ?? 0; if (n) restent.set(k, n - 1); return !n; });
  for (const s of disparues) { const x = neuves.find((x) => !x.fait && x.sur === s.sur && x.montant < 0 && ecart(s.date, x.quand) <= 1 && enCommun(s.mots, x.libelle)); if (!x) continue; passer(x, s); const o = intacte(s) ?? pointee(s); if (o) fiches.push({ ...o, montant: Math.abs(x.montant), pointe: undefined, avantPointe: undefined, modifie: t }); }   // déjà pointée : elle est à revoir
  // jamais passé au bout de dix jours : il a été annulé, la ligne s'en va si je n'y ai pas touché
  const annulees = attendues ? disparues.filter((s) => !closes.has(s.id) && s.date >= reglage.depuis && Object.values(reglage.comptes).includes(s.sur) && ecart(s.date, auj()) > 10) : []; for (const s of annulees) closes.add(s.id);
  // les nouveaux paiements en attente ; la banque peut en renuméroter un : il est reconnu à son jour et à son montant
  const rangs = new Map(), dejaPassees = new Map(); for (const x of passeesLues) dejaPassees.set(cleJour(x), (dejaPassees.get(cleJour(x)) ?? 0) + 1);
  for (const x of attentes) {
    const k = cleJour(x), n = dejaPassees.get(k) ?? 0; if (n) { dejaPassees.set(k, n - 1); continue; }   // en attente et déjà passé dans la même réponse : le même achat
    const r = (rangs.get(k) ?? 0) + 1; rangs.set(k, r); x.fiche = 'banque-a-' + `${k}|${r}`.replace(/[^\w.]+/g, '-'); if (!connus.has(x.fiche)) neuves.push(x);
  }
  // déjà écrite par moi : le même montant sur le même compte, à cinq jours près, ne compte qu'une fois
  const cleDe = (m) => `${m.genre}|${m.id}|${m.sur}`, libres = tout.mouvements.filter((m) => !String(m.id).startsWith('banque-') && !prises.has(cleDe(m)));
  for (const x of neuves) { if (x.fait) continue; const m = libres.filter((m) => m.sur === x.sur && !prises.has(cleDe(m)) && Math.abs(nombre(m.reel ?? m.fixe ?? m.montant) - x.montant) < 0.005 && Math.min(ecart(m.date, x.quand), ecart(m.date, x.date)) <= 5).sort((a, b) => ecart(a.date, x.quand) - ecart(b.date, x.quand))[0]; if (m) vu(x, cleDe(m)); }
  // d'un de mes comptes à l'autre : un seul virement
  for (const a of neuves) { if (a.fait || a.attente || a.montant > 0) continue; const b = neuves.find((y) => !y.fait && y.compte !== a.compte && Math.abs(y.montant + a.montant) < 0.005 && ecart(a.date, y.date) <= 2); if (!b) continue; if (a.sur === b.sur) { for (const x of [a, b]) vu(x, `meme|${a.fiche}`); continue; } poser(a, { nature: 'virement', note: '', montant: b.montant, de: a.sur, vers: b.sur, date: a.quand, heure: '' }); poser(b, { nature: 'banque-vu', cle: `virement|${a.fiche}|${b.sur}`, date: b.quand }); }
  // avec mon livret, que la banque n'envoie pas : sa somme est déjà dans mon portefeuille
  if (!livretApart(tout.comptes)) for (const x of neuves) if (!x.fait && [x.texte, x.nom, x.note].some(livret)) vu(x, `livret|${x.fiche}`);
  // quelqu'un me rend exactement ce qu'il me doit (ou l'inverse), et son prénom est dans le libellé : le prêt est remboursé, sans autre ligne
  const mots = (s) => new Set(plat(s).split(/[^\p{L}\p{N}]+/u)), nomme = (x) => { const m = mots(`${x.nom} ${x.texte}`), l = tout.contacts.filter((c) => c.prenom && plat(c.prenom).split(/[^\p{L}\p{N}]+/u).every((y) => m.has(y))), sur = l.filter((c) => c.nom && plat(c.nom).split(/[^\p{L}\p{N}]+/u).every((y) => m.has(y))); return (sur.length ? sur : l).length === 1 ? (sur[0] ?? l[0]).id : ''; }, rendus = [];
  for (const x of neuves) { if (x.fait) continue; const qui = nomme(x); x.qui = qui; if (!qui) continue; const l = tout.soldes.find((s) => s.personne === qui)?.lignes.filter((d) => d.sens === (x.montant > 0 ? 'doit' : 'dois') && !rendus.some((r) => r.id === d.id) && (d.date ?? '') <= x.quand && Math.abs(d.reste - Math.abs(x.montant)) < 0.005) ?? []; if (l.length) { rendus.push({ id: l[0].id, x, montant: nombre(l[0].montant), tout: true, date: x.quand, sur: x.sur }); x.fait = true; } }
  if (rendus.length) { const avant = new Set(tout.reglements.map((r) => r.id)); await ecrireRendus(rendus.map(({ x, ...c }) => c)); const apres = (await charger()).reglements; for (const r of rendus) { const y = apres.find((z) => z.dette === r.id && !avant.has(z.id)); vu(r.x, `reglement|${y?.id ?? r.id}|${r.x.sur}`); rendues++; } }
  // le reste : une dépense ou un revenu, rangé comme la dernière fois que j'ai corrigé ce libellé
  const m = memoire(vifs, 'depense', tout.cats), devine = devineur(vifs, 'depense', tout.cats, m), deviner = { depense: (note) => rangerMagasin(note, m, devine, tout.cats), revenu: devineur(vifs, 'revenu', tout.cats) }, ajoutees = [];
  const appris = new Map(); for (const o of [...vifs].sort((a, b) => (a.modifie ?? 0) - (b.modifie ?? 0))) if (o.libelle && ['depense', 'revenu', 'tricount'].includes(o.nature)) appris.set(`${o.nature === 'tricount' ? 'depense' : o.nature}|${o.libelle}`, o);
  for (const x of neuves) { if (x.fait) continue; const nature = x.montant < 0 ? 'depense' : 'revenu', a = appris.get(`${nature}|${x.libelle}`), rang = a?.categorie ? { categorie: a.categorie, sous: a.sous ?? '' } : deviner[nature](x.note) ?? (nature === 'depense' ? { categorie: FOURRE_TOUT, sous: '' } : {});
    ajoutees.push(x); poser(x, { nature, note: a?.note || x.note, montant: Math.abs(x.montant), ...rang, date: x.quand, heure: '', sur: x.sur, detail: '', libelle: x.libelle, ...(nature === 'revenu' ? (x.qui ? { recuDe: [x.qui] } : {}) : { offertA: [] }) }); }
  for (const x of attentes) if (x.fait) fiches.push({ id: 'banque-attente-' + x.fiche.slice(9), nature: 'banque-attente', fiche: x.fiche, sur: x.sur, montant: x.montant, date: x.quand, mots: x.libelle, pose: fiches.find((f) => f.id === x.fiche).modifie, cree: t, modifie: t });
  for (const f of fiches) await enregistrerObjet(f); for (const s of annulees) if (intacte(s)) await supprimerObjet(s.fiche); for (const id of closes) await supprimerObjet(id);
  return { ajoutees: ajoutees.length, rendues, vues: fiches.length + annulees.length };
}

// Les virements avec mon livret arrivés avant cette règle ne comptent plus
async function oublierLivret() {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime); if (livretApart(tous.filter((o) => o.nature === 'compte-argent'))) return 0; let n = 0;
  for (const o of tous) if (/^banque-/.test(o.id) && ['depense', 'revenu'].includes(o.nature) && livret(o.libelle)) { await enregistrerObjet({ id: o.id, nature: 'banque-vu', cle: `livret|${o.id}`, date: o.date, cree: o.cree, modifie: Date.now() }); n++; }
  return n;
}
// Chaque fois que j'ouvre l'appli ou que j'y reviens, après la synchronisation ; le script décide s'il interroge la banque
let enCours = null;
export const suivreBanque = (forcer = false) => (enCours ??= lire(forcer).finally(() => { enCours = null; }));
async function lire(forcer) {
  if (!forcer && Date.now() - Number(lireLocal(ESSAI)) < 12e4) return null;
  const r = (await tousLesObjets()).find((o) => o.id === REGLAGE && !o.supprime), suivis = Object.entries(r?.comptes ?? {}).filter(([, c]) => c).map(([c]) => c); if (!suivis.length || !adresse() || !navigator.onLine) return null;
  garder(ESSAI, String(Date.now())); if (await oublierLivret()) window.dispatchEvent(new Event('gr-synchronise'));
  try {
    const recu = r.jusque ? plusJours(r.jusque, -12) : '', x = await demander('lire', { comptes: suivis, depuis: recu > r.depuis ? recu : r.depuis, forcer, present: document.visibilityState === 'visible' ? { agent: navigator.userAgent, langue: navigator.language } : null }); if (x.attendre) return x;
    const bilan = await rangerBanque(x.transactions, r, !!x.attentes); if (r.jusque !== auj() || (x.fin && x.fin !== r.fin)) await enregistrerObjet({ ...r, jusque: auj(), fin: x.fin || r.fin, modifie: Date.now() });
    if (bilan.vues) window.dispatchEvent(new Event('gr-synchronise'));
    const dit = [bilan.ajoutees && `${bilan.ajoutees} transaction${bilan.ajoutees > 1 ? 's' : ''} ajoutée${bilan.ajoutees > 1 ? 's' : ''}`, bilan.rendues && `${bilan.rendues} remboursement${bilan.rendues > 1 ? 's' : ''} noté${bilan.rendues > 1 ? 's' : ''}`].filter(Boolean).join(', '); if (dit) informer(dit);
    return { ...x, ...bilan };
  } catch (e) {
    if (forcer) throw e; console.error('Banque :', e.message);
    if (e.raison === 'session' && lireLocal(ALERTE) !== auj()) { garder(ALERTE, auj()); informer(e.message); } return null;
  }
}

// ---------- La fenêtre ----------
const entete = (svg, titre) => `<div class="gr-entete"><h1 id="fi-banque-t">${titre}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>`;
const relier = async () => { const { url } = await demander('relier', { retour: retour() }); if (!/^https:\/\//.test(url)) throw new Error(ERREURS.banque); location.href = url; };
const essayer = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { informer(e.message); } finally { b.disabled = false; } };
export async function ouvrirBanque(svg, apres = () => {}, etat) {
  if (!adresse()) return informer('Il faut d’abord la synchronisation Drive');
  try { etat ??= await demander('etat'); } catch (e) { return informer(e.message); }
  if (!etat.reliee) {
    const dlg = preparerFenetre('fi-dlg-banque'); dlg.setAttribute('aria-labelledby', 'fi-banque-t');
    dlg.innerHTML = `<div class="gr-form">${entete(svg, 'BoursoBank')}${etat.prete === false ? '<p class="fi-banque-mot">Il manque la clé de la banque dans le script Drive</p>' : `<button type="button" class="gr-pilule fi-banque-relier" id="fi-banque-relier">${svg('banque')}<span>Relier</span></button>`}</div>`;
    const b = dlg.querySelector('#fi-banque-relier'); if (b) b.onclick = () => essayer(b, relier); if (!dlg.open) dlg.showModal(); return;
  }
  const tout = await charger(), comptes = tout.comptes.filter((c) => c.id !== BITCOIN), r = (await tousLesObjets()).find((o) => o.id === REGLAGE && !o.supprime), fin = etat.fin ? new Date(etat.fin).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const choix = (c, i) => { const v = r?.comptes?.[c.id] ?? (r ? '' : comptes.find((x) => plat(x.nom) === plat(c.nom))?.id ?? (i ? '' : comptes[0]?.id ?? '')); return `<label class="gr-champ">${echapper(c.nom)}<select name="compte-${i}" data-liste>${comptes.map((x) => `<option value="${x.id}" data-icone="${x.icone ?? 'portefeuille'}"${x.id === v ? ' selected' : ''}>${echapper(x.nom)}</option>`).join('')}<option value="" data-icone="fermer"${v ? '' : ' selected'}>Ne pas suivre</option></select></label>`; };
  fenetre(svg, 'fi-dlg-banque', 'BoursoBank', `${etat.comptes.map(choix).join('')}<label class="gr-champ">Depuis le<input name="depuis" type="date" required max="${auj()}" value="${r?.depuis ?? auj()}"></label>${fin ? `<p class="fi-banque-mot">Reliée jusqu’au ${fin}</p>` : ''}<div class="fi-gestes"><button type="button" class="gr-icone gr-icone-discrete" id="fi-banque-lire" aria-label="Chercher maintenant" title="Chercher maintenant">${svg('synchro')}</button><button type="button" class="gr-icone gr-icone-discrete" id="fi-banque-encore" aria-label="Relier à nouveau" title="Relier à nouveau">${svg('banque')}</button></div>`, {
    existant: true, apres, supprimer: async () => { await demander('delier').catch(() => {}); await supprimerObjet(REGLAGE); informer('Banque déliée, mes transactions restent'); },
    enregistrer: async (f) => { const suivis = Object.fromEntries(etat.comptes.map((c, i) => [c.id, f.elements[`compte-${i}`].value])), depuis = f.depuis.value; await enregistrerObjet({ ...r, id: REGLAGE, nature: REGLAGE, comptes: suivis, depuis, jusque: r && depuis >= r.depuis && JSON.stringify(r.comptes) === JSON.stringify(suivis) ? r.jusque : undefined, fin: etat.fin, cree: r?.cree ?? Date.now(), modifie: Date.now() }); suivreBanque(true).then((x) => { if (x && !x.vues) informer('Rien de nouveau'); apres(); }, (e) => informer(e.message)); } });
  const dlg = document.querySelector('#fi-dlg-banque'), l = dlg.querySelector('#fi-banque-lire'), e = dlg.querySelector('#fi-banque-encore'); l.hidden = !r; l.onclick = () => essayer(l, async () => { const x = await suivreBanque(true); if (!x?.vues) informer('Rien de nouveau'); apres(); }); e.onclick = () => essayer(e, relier);
}
// Le retour de la banque : l'adresse porte un code qui ne sert qu'une fois
export async function finirBanque(svg, code, etat) {
  try { informer('Banque : un instant'); const r = await demander('finir', { code, etat }); garder(ESSAI, ''); if (!r.comptes.length) return informer('Aucun compte : relie-le d’abord dans Enable Banking'); await ouvrirBanque(svg, () => window.dispatchEvent(new Event('gr-synchronise')), r); } catch (e) { informer(e.message); }
}
