// Finances › Bitcoin : un compte comme les autres (dépenses, revenus, virements, corrections), dont le solde suit le cours en direct.
// Fiche « finance-bitcoin » {quantite, investi} : ce que j'avais avant le premier mouvement. Chaque mouvement est en euros ; « cours-bitcoin » {id « btc-<mouvement> », cours, jour} garde le cours du jour où il a eu lieu, donc combien de bitcoins sont partis ou arrivés.
// Le cours vient de Kraken (échange en euros), et de Coinbase si Kraken ne répond pas. Seul le cours est demandé : ni ma quantité ni mes dates ne quittent l'appareil.
import { echapper, informer } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, ecrireObjet, nouvelId, tousLesObjets } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';

export const BITCOIN = 'finance-bitcoin';
const CLE = 'reves-cours-bitcoin', RYTHME = 5000, FIXE = 'reves-cours-fixe';
const SOURCES = [['https://api.kraken.com/0/public/Ticker?pair=XBTEUR', (j) => Object.values(j.result ?? {})[0]?.c?.[0]], ['https://api.coinbase.com/v2/prices/BTC-EUR/spot', (j) => (j.data?.currency === 'EUR' ? j.data.amount : null)]];
const PASSE = 'https://api.kraken.com/0/public/OHLC?pair=XBTEUR&interval=1440';   // un cours par jour, sur deux ans environ
const demander = async (adresse) => (await fetch(adresse, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) })).json();
export const dernierCours = () => { try { const c = JSON.parse(localStorage.getItem(CLE)); return c?.prix > 0 ? c : null; } catch { return null; } };
export async function lireCours() {
  for (const [adresse, prendre] of SOURCES) try { const prix = Number(prendre(await demander(adresse))); if (prix > 0) { const c = { prix, quand: Date.now() }; try { localStorage.setItem(CLE, JSON.stringify(c)); } catch { /* pas gardé */ } return c; } } catch { /* source suivante */ }
  return null;
}
async function lirePasse() { try { const l = Object.values((await demander(PASSE)).result ?? {}).find(Array.isArray) ?? []; return l.map((x) => ({ jour: new Date(x[0] * 1000).toISOString().slice(0, 10), prix: Number(x[4]) })).filter((x) => x.prix > 0); } catch { return []; } }

// ---------- Une transaction écrite en bitcoins suit le cours, même enregistrée (Pauline, 31 décembre 2026) ----------
// « btc » : la quantité écrite. « montant » : ses euros le jour où je l'ai écrite, ce qui a vraiment bougé sur un compte en euros.
// À la lecture seulement, « montant » devient la valeur du moment et « fige » garde les euros écrits. Ce qui m'a été rendu ne bouge plus : seul le reste d'un prêt suit le cours.
const SUIT = ['depense', 'revenu', 'dette', 'virement', 'correction'], arrondi = (n, p) => Math.round(n * p) / p;
export const suitLeCours = (o) => !o.supprime && !!nombre(o.btc) && SUIT.includes(o.nature);
const prixDe = (d) => dernierCours()?.prix || (nombre(d.fige ?? d.montant) / nombre(d.btc)) || 0;
export const bitcoinsRendus = (d, r) => nombre(r.btc) || nombre(r.montant) / (nombre(d.fige ?? d.montant) / nombre(d.btc) || 1);
export function auCours(tous) {
  if (!tous.some(suitLeCours)) return tous;
  const rendus = new Map(); for (const r of tous) if (r.nature === 'reglement' && r.dette) rendus.set(r.dette, [...(rendus.get(r.dette) ?? []), r]);
  return tous.map((o) => { if (!suitLeCours(o)) return o;
    const q = nombre(o.btc), l = rendus.get(o.id) ?? [], reste = q - l.reduce((t, r) => t + bitcoinsRendus(o, r), 0), encore = !l.length ? q : reste > 1e-9 ? reste : 0;
    return { ...o, montant: arrondi(l.reduce((t, r) => t + nombre(r.montant), 0) + arrondi(encore * prixDe(o), 100), 1000), fige: nombre(o.montant) }; });
}
// Combien de bitcoins éteint un remboursement : tout ce qui reste, une somme au cours du moment, ou moins qu'avant
export const bitcoinsPour = (d, l, but, tout) => { if (!nombre(d.btc)) return null; const deja = l.reduce((t, r) => t + nombre(r.montant), 0), q = l.reduce((t, r) => t + bitcoinsRendus(d, r), 0); return tout ? nombre(d.btc) : but <= deja ? q * but / (deja || 1) : Math.min(nombre(d.btc), q + (but - deja) / prixDe(d)); };
// Un écran qui s'ouvre avec un vieux cours se redessine une fois le nouveau lu
export async function dessinerAuCours(conteneur, dessiner) {
  const vieux = !(Date.now() - (dernierCours()?.quand ?? 0) < 30000); await dessiner(); if (!vieux) return; const vu = conteneur.firstElementChild;
  tousLesObjets().then(async (l) => { if (l.some(suitLeCours) && await lireCours() && conteneur.isConnected && conteneur.firstElementChild === vu) await dessiner(); });
}

// ---------- Le compte : combien de bitcoins, combien d'euros ----------
export function compteBitcoin(tous, mouvs, auj) {
  const fiche = tous.find((o) => o.id === BITCOIN && !o.supprime), fixes = new Map(tous.filter((o) => o.nature === 'cours-bitcoin').map((o) => [o.id, o])), prix = dernierCours()?.prix ?? 0, manque = [];
  let quantite = nombre(fiche?.quantite), investi = nombre(fiche?.investi), bouge = 0;
  for (const x of mouvs) { if (x.sur !== BITCOIN) continue; if (x.genre !== 'correction') bouge += x.fixe ?? x.montant; if (x.btc !== undefined) { quantite += x.btc; continue; } const f = fixes.get('btc-' + x.id), voulu = saisi(x), c = voulu ? (f?.cours === voulu ? voulu : 0) : f?.jour === x.date ? f.cours : 0; if (!c) manque.push(x); if (c || voulu || prix) quantite += x.montant / (c || voulu || prix); }
  if (manque.length) fixer(manque, auj);
  return { id: BITCOIN, nom: fiche?.nom || 'Bitcoin', icone: 'bitcoin', fiche, quantite, investi: investi + bouge, bouge, neuf: !fiche && !mouvs.some((x) => x.sur === BITCOIN), valeur: quantite * prix };
}
let enCours = false;
async function fixer(l, auj) {   // le cours d'un mouvement se note une seule fois : ensuite, le nombre de bitcoins ne bouge plus
  if (enCours) return; enCours = true;
  try {
    const direct = l.some((x) => x.date >= auj) ? await lireCours() : null, passe = l.some((x) => x.date < auj) ? await lirePasse() : []; let n = 0;
    for (const x of l) { const cours = saisi(x) || (x.date >= auj ? direct?.prix : (passe.filter((p) => p.jour <= x.date).at(-1) ?? passe[0])?.prix); if (cours) { await noterCours(x.id, cours, x.date); n++; } }
    if (n) document.dispatchEvent(new Event(FIXE));
  } finally { enCours = false; }
}
const noterCours = (id, cours, jour) => ecrireObjet({ id: 'btc-' + id, nature: 'cours-bitcoin', cours, jour, cree: Date.now(), modifie: Date.now() });

// ---------- Écrire un montant en bitcoins ----------
// Le champ « montant » reste en euros, au cours du moment : tout ce qui l'enregistre marche sans changement. Le cours utilisé est retenu, pour que le compte Bitcoin bouge exactement de la quantité écrite.
let saisie = null;   // { prix, quand } : le cours du dernier montant écrit en bitcoins
const saisi = (x) => (saisie && x.modifie >= saisie.quand && x.modifie <= saisie.quand + 10000 ? saisie.prix : 0);
document.addEventListener('submit', (e) => { const btc = e.target.querySelector?.('.fi-btc'); if (e.target.querySelector?.('.fi-montant')) saisie = btc && (!btc.hidden || btc.dataset.source === 'btc') ? { prix: Number(btc.dataset.cours), quand: Date.now() } : null; }, true);
// Ce que j'ai écrit est fixe, l'autre monnaie suit le cours en direct tant que la fenêtre est ouverte (Pauline, 31 décembre 2026) : écrit en euros, les bitcoins varient ; écrit en bitcoins, les euros varient.
const cases = (cadre) => ({ eur: cadre.querySelector('[name="montant"]'), btc: cadre.querySelector('.fi-btc'), contre: cadre.querySelector('.fi-contre'), bouton: cadre.querySelector('[data-unite]') });
const virgule = (n, p) => (n ? String(Math.round(n * p) / p).replace('.', ',') : '');
function convertir(cadre, cours) {   // recalcule la monnaie que je n'ai pas écrite, et la montre au-dessus
  const { eur, btc, contre } = cases(cadre), prix = Number(btc.dataset.cours), enBtc = btc.dataset.source === 'btc';
  if (enBtc) { eur.value = virgule(nombre(btc.value) * prix, btc.hidden ? 1000 : 1e6); btc.dataset.calcul = cours ? 'cours' : '1'; eur.dispatchEvent(new Event('input', { bubbles: true })); delete btc.dataset.calcul; } else btc.value = nombre(eur.value) ? quantite(nombre(eur.value) / prix).replace(/\s/g, '') : '';
  contre.textContent = !nombre(eur.value) ? '' : !btc.hidden ? `${nombre(eur.value).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` : enBtc ? `${quantite(nombre(btc.value))} BTC` : '';
}
function preparer(cadre, prix) {
  const { eur } = cases(cadre), btc = document.createElement('input'), contre = document.createElement('small');
  btc.className = 'fi-btc'; btc.hidden = true; btc.inputMode = 'decimal'; btc.autocomplete = 'off'; btc.dataset.source = 'eur'; btc.dataset.cours = prix; btc.setAttribute('aria-label', 'Montant en bitcoins'); eur.after(btc); contre.className = 'fi-contre'; cadre.append(contre);
  btc.addEventListener('input', () => { btc.dataset.source = 'btc'; convertir(cadre); });
  eur.addEventListener('input', () => { if (btc.dataset.calcul) return; btc.dataset.source = 'eur'; convertir(cadre); });
  const i = setInterval(async () => { if (!cadre.isConnected || cadre.closest('dialog')?.open === false) return clearInterval(i); if (document.hidden || (btc.hidden && btc.dataset.source === 'eur')) return; const c = await lireCours(); if (c && cadre.isConnected) { btc.dataset.cours = c.prix; convertir(cadre, true); } }, RYTHME);
  return btc;
}
function montrerUnite(cadre, enBtc) {
  const { eur, btc, bouton } = cases(cadre); btc.hidden = !enBtc; btc.required = enBtc; eur.hidden = enBtc; eur.required = !enBtc; bouton.textContent = enBtc ? '₿' : '€'; nommer(bouton, enBtc ? 'Écrire en euros' : 'Écrire en bitcoins'); convertir(cadre, true);
  if (!enBtc) eur.value = virgule(nombre(eur.value), 1000);
}
document.addEventListener('click', async (e) => {
  const bouton = e.target.closest?.('.fi-montant [data-unite]'); if (!bouton) return;
  const cadre = bouton.closest('.fi-montant'); let { btc } = cases(cadre); const { eur } = cases(cadre);
  if (btc && !btc.hidden) { montrerUnite(cadre, false); eur.focus(); return; }
  const garde = dernierCours(), frais = garde && Date.now() - garde.quand < 30000 ? garde : null, c = frais ?? (await lireCours()) ?? garde; if (!c) { informer('Cours du bitcoin indisponible'); return; }
  if (btc) btc.dataset.cours = c.prix; else btc = preparer(cadre, c.prix);
  montrerUnite(cadre, true); btc.focus();
});
// Changer de type garde ce que j'ai écrit, dans sa monnaie
export const lireUnite = (form) => { const btc = form.querySelector('.fi-btc'); return btc && (!btc.hidden || btc.dataset.source === 'btc') ? { valeur: btc.value, visible: !btc.hidden, source: btc.dataset.source, cours: btc.dataset.cours } : null; };
export function remettreUnite(form, u) { const cadre = form.querySelector('.fi-montant'); if (!u || !cadre || cadre.querySelector('.fi-btc')) return; const btc = preparer(cadre, u.cours); btc.dataset.source = u.source; btc.value = u.valeur; montrerUnite(cadre, u.visible); }
// Rouvrir une transaction écrite en bitcoins : elle s'ouvre en bitcoins. q vide : elle reste en euros (un prêt déjà rendu en partie)
export function ouvrirUnite(form, q) { const prix = dernierCours()?.prix; form.montant.dataset.depart = form.montant.value; if (q && prix) remettreUnite(form, { valeur: quantite(q).replace(/\s/g, ''), visible: true, source: 'btc', cours: prix }); }
// Ce qu'il faut enregistrer. avant : { btc, fige } de la transaction ouverte ; ce que je n'ai pas réécrit garde ses euros du premier jour.
export function montantEcrit(form, avant) {
  const btc = form.querySelector('.fi-btc'), q = btc?.dataset.source === 'btc' ? nombre(btc.value) : 0, garde = () => ({ montant: nombre(avant.fige ?? avant.montant), btc: nombre(avant.btc), fige: undefined });
  if (nombre(avant?.btc) && (q ? Math.abs(q - nombre(avant.btc)) < 1.1e-8 : form.montant.value === form.montant.dataset.depart)) return garde();
  return { montant: nombre(form.montant.value), btc: q || undefined, fige: undefined };
}
export const partEcrite = (u, k, montant) => (u.btc ? { montant: arrondi(u.montant * k, 1e6), btc: u.btc * k, fige: undefined } : { montant, btc: undefined, fige: undefined });
const nommer = (b, nom) => { b.title = nom; b.setAttribute('aria-label', nom); };

// ---------- En direct ----------
// Tant que l'écran est ouvert : un cours toutes les 5 secondes, rien quand l'appli est cachée. refaire : un cours passé vient d'être noté.
export function suivreCours(cadre, montrer, refaire) {
  let arret = false; const fin = () => { arret = true; clearInterval(i); document.removeEventListener('visibilitychange', voir); document.removeEventListener(FIXE, fixe); };
  const voir = async () => { if (arret) return; if (!cadre.isConnected) { fin(); return; } if (document.hidden) return; const c = await lireCours(); if (cadre.isConnected) montrer(c ?? dernierCours(), !!c); };
  const fixe = () => { if (cadre.isConnected) refaire?.(); else fin(); };
  const i = setInterval(voir, RYTHME); document.addEventListener('visibilitychange', voir); document.addEventListener(FIXE, fixe); voir();
}
const quantite = (n) => nombre(n).toLocaleString('fr-FR', { maximumFractionDigits: 8 });
const ligneCours = (c, euros) => (c ? `1 BTC = ${euros(c.prix)}` : 'Cours indisponible');
export const coursEnDirect = (euros) => `<small class="fi-cours"><i></i><span>${ligneCours(dernierCours(), euros)}</span></small>`;
export function montrerCours(cadre, c, direct, euros) { const l = cadre.querySelector('.fi-cours'); if (!l) return; l.classList.toggle('fi-direct', direct); l.lastElementChild.textContent = ligneCours(c, euros) + (c && !direct ? ` · ${new Date(c.quand).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''); }
export const valeurBitcoin = (compte, euros, m) => (compte.quantite && !dernierCours() ? '…' : euros(compte.quantite * (dernierCours()?.prix ?? 0), m));
const gain = (compte, euros, m) => { const c = dernierCours(), g = compte.quantite * (c?.prix ?? 0) - compte.investi; return m || !c || !(compte.investi > 0) ? '' : `${g < 0 ? '−' : '+'} ${euros(Math.abs(g))} (${g < 0 ? '−' : '+'} ${Math.abs(g / compte.investi * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %)`; };
// Mêmes lignes, autres montants : seuls les textes changent, rien ne bouge à l'écran
export function changerTextes(vieux, neuf) {
  const textes = (e) => { const l = [], w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) l.push(w.currentNode); return l; }; if (!vieux || !neuf || vieux.querySelectorAll('*').length !== neuf.querySelectorAll('*').length) return false;
  const a = textes(vieux), b = textes(neuf); if (a.length !== b.length) return false; a.forEach((t, i) => { if (t.data !== b[i].data) t.data = b[i].data; }); return true;
}
export const detailBitcoin = (compte, euros, m) => [m ? '' : `${quantite(compte.quantite)} BTC`, gain(compte, euros, m)].filter(Boolean).join(' · ');

// ---------- Ma quantité et ce que j'ai investi : une quantité changée à la main se note comme une correction, comme pour un autre compte ----------
export function modifierBitcoin(svg, compte, auj, heure, apres) {
  const avant = quantite(compte.quantite), mis = Math.round(compte.investi * 100) / 100;
  fenetre(svg, 'fi-dlg-bitcoin', 'Compte', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(compte.nom)}"></label><label class="gr-champ">Solde en bitcoins<input name="quantite" inputmode="decimal" autocomplete="off" value="${compte.neuf ? '' : echapper(avant)}"></label><label class="gr-champ">Somme investie<input name="investi" inputmode="decimal" autocomplete="off" value="${mis ? String(mis).replace('.', ',') : ''}"></label>`, { existant: !compte.neuf, apres,
    enregistrer: async (f) => {
      const t = Date.now(), n = nombre(f.quantite.value), cours = dernierCours(), change = f.quantite.value.trim() && quantite(n) !== avant, ecart = n - compte.quantite, noter = change && !compte.neuf && cours, fiche = compte.fiche ?? { id: BITCOIN, nature: 'finance-bitcoin', quantite: 0, investi: 0, cree: t };
      if (noter) { const id = nouvelId(); await enregistrerObjet({ id, nature: 'correction', sur: BITCOIN, montant: ecart * cours.prix, btc: ecart, note: 'Solde corrigé', date: auj, heure, cree: t, modifie: t }); }
      const investi = Math.abs(nombre(f.investi.value) - mis) < 0.005 ? nombre(fiche.investi) : nombre(f.investi.value) - compte.bouge;
      await enregistrerObjet({ ...fiche, nom: f.nom.value.trim() || 'Bitcoin', quantite: nombre(fiche.quantite) + (change && !noter ? ecart : 0), investi, modifie: t }); } });
}
