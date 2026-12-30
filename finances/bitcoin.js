// Finances › Bitcoin : un compte comme les autres (dépenses, revenus, virements, corrections), dont le solde suit le cours en direct.
// Fiche « finance-bitcoin » {quantite, investi} : ce que j'avais avant le premier mouvement. Chaque mouvement est en euros ; « cours-bitcoin » {id « btc-<mouvement> », cours, jour} garde le cours du jour où il a eu lieu, donc combien de bitcoins sont partis ou arrivés.
// Le cours vient de Kraken (échange en euros), et de Coinbase si Kraken ne répond pas. Seul le cours est demandé : ni ma quantité ni mes dates ne quittent l'appareil.
import { echapper } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, ecrireObjet, nouvelId } from '../garde-robe/donnees.js';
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

// ---------- Le compte : combien de bitcoins, combien d'euros ----------
export function compteBitcoin(tous, mouvs, auj) {
  const fiche = tous.find((o) => o.id === BITCOIN && !o.supprime), fixes = new Map(tous.filter((o) => o.nature === 'cours-bitcoin').map((o) => [o.id, o])), prix = dernierCours()?.prix ?? 0, manque = [];
  let quantite = nombre(fiche?.quantite), investi = nombre(fiche?.investi), bouge = 0;
  for (const x of mouvs) { if (x.sur !== BITCOIN) continue; const f = fixes.get('btc-' + x.id), c = f?.jour === x.date ? f.cours : 0; if (!c) manque.push(x); if (c || prix) quantite += x.montant / (c || prix); if (x.genre !== 'correction') bouge += x.montant; }
  if (manque.length) fixer(manque, auj);
  return { id: BITCOIN, nom: 'Bitcoin', icone: 'bitcoin', fiche, quantite, investi: investi + bouge, bouge, neuf: !fiche && !mouvs.some((x) => x.sur === BITCOIN), valeur: quantite * prix };
}
let enCours = false;
async function fixer(l, auj) {   // le cours d'un mouvement se note une seule fois : ensuite, le nombre de bitcoins ne bouge plus
  if (enCours) return; enCours = true;
  try {
    const direct = l.some((x) => x.date >= auj) ? await lireCours() : null, passe = l.some((x) => x.date < auj) ? await lirePasse() : []; let n = 0;
    for (const x of l) { const cours = x.date >= auj ? direct?.prix : (passe.filter((p) => p.jour <= x.date).at(-1) ?? passe[0])?.prix; if (cours) { await noterCours(x.id, cours, x.date); n++; } }
    if (n) document.dispatchEvent(new Event(FIXE));
  } finally { enCours = false; }
}
const noterCours = (id, cours, jour) => ecrireObjet({ id: 'btc-' + id, nature: 'cours-bitcoin', cours, jour, cree: Date.now(), modifie: Date.now() });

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
export const detailBitcoin = (compte, euros, m) => [m ? '' : `${quantite(compte.quantite)} BTC`, gain(compte, euros, m)].filter(Boolean).join(' · ');

// ---------- Ma quantité et ce que j'ai investi : une quantité changée à la main se note comme une correction, comme pour un autre compte ----------
export function modifierBitcoin(svg, compte, auj, heure, apres) {
  const avant = quantite(compte.quantite), mis = Math.round(compte.investi * 100) / 100;
  fenetre(svg, 'fi-dlg-bitcoin', 'Bitcoin', `<label class="gr-champ">Mes bitcoins<input name="quantite" inputmode="decimal" autocomplete="off" value="${compte.neuf ? '' : echapper(avant)}"></label><label class="gr-champ">Somme investie<input name="investi" inputmode="decimal" autocomplete="off" value="${mis ? String(mis).replace('.', ',') : ''}"></label>`, { existant: !compte.neuf, apres,
    enregistrer: async (f) => {
      const t = Date.now(), n = nombre(f.quantite.value), cours = dernierCours(), change = f.quantite.value.trim() && quantite(n) !== avant, ecart = n - compte.quantite, noter = change && !compte.neuf && cours, fiche = compte.fiche ?? { id: BITCOIN, nature: 'finance-bitcoin', quantite: 0, investi: 0, cree: t };
      if (noter) { const id = nouvelId(); await noterCours(id, cours.prix, auj); await enregistrerObjet({ id, nature: 'correction', sur: BITCOIN, montant: ecart * cours.prix, note: 'Solde corrigé', date: auj, heure, cree: t, modifie: t }); }
      const investi = Math.abs(nombre(f.investi.value) - mis) < 0.005 ? nombre(fiche.investi) : nombre(f.investi.value) - compte.bouge;
      await enregistrerObjet({ ...fiche, quantite: nombre(fiche.quantite) + (change && !noter ? ecart : 0), investi, modifie: t }); } });
}
