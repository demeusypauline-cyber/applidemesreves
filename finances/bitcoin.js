// Finances › Bitcoin : combien j'en ai, et ce que ça vaut en ce moment. Fiche « finance-bitcoin » {quantite, investi}.
// Le cours vient de Kraken (échange en euros), et de Coinbase si Kraken ne répond pas. Seul le cours est demandé : ma quantité ne quitte jamais l'appareil.
import { echapper } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';

const ID = 'finance-bitcoin', CLE = 'reves-cours-bitcoin', RYTHME = 15000;
const SOURCES = [['https://api.kraken.com/0/public/Ticker?pair=XBTEUR', (j) => Object.values(j.result ?? {})[0]?.c?.[0]], ['https://api.coinbase.com/v2/prices/BTC-EUR/spot', (j) => (j.data?.currency === 'EUR' ? j.data.amount : null)]];
export const ficheBitcoin = (tous) => tous.find((o) => o.id === ID && !o.supprime);
export const dernierCours = () => { try { const c = JSON.parse(localStorage.getItem(CLE)); return c?.prix > 0 ? c : null; } catch { return null; } };
export async function lireCours() {
  for (const [adresse, prendre] of SOURCES) try { const r = await fetch(adresse, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) }), prix = Number(prendre(await r.json())); if (prix > 0) { const c = { prix, quand: Date.now() }; try { localStorage.setItem(CLE, JSON.stringify(c)); } catch { /* pas gardé */ } return c; } } catch { /* source suivante */ }
  return null;
}
export const valeur = (fiche, cours) => nombre(fiche?.quantite) * (cours?.prix ?? 0);
const quantite = (n) => nombre(n).toLocaleString('fr-FR', { maximumFractionDigits: 8 });
// Tant que l'écran est ouvert : un cours toutes les 15 secondes, rien quand l'appli est cachée
export function suivreCours(cadre, montrer) {
  let arret = false; const voir = async () => { if (arret) return; if (!cadre.isConnected) { arret = true; clearInterval(i); document.removeEventListener('visibilitychange', voir); return; } if (document.hidden) return; const c = await lireCours(); if (cadre.isConnected) montrer(c ?? dernierCours(), !!c); };
  const i = setInterval(voir, RYTHME); document.addEventListener('visibilitychange', voir); voir();
}
export const carteBitcoin = (svg, fiche, euros, m) => `<button type="button" class="fi-compte" id="fi-bitcoin">${svg('bitcoin')}<span>Bitcoin</span><b>${nombre(fiche?.quantite) && !dernierCours() ? '…' : euros(valeur(fiche, dernierCours()), m)}</b></button>`;
export function brancherBitcoin(conteneur, svg, fiche, euros, m, apres) {
  const b = conteneur.querySelector('#fi-bitcoin'); if (!b) return; b.onclick = () => ouvrirBitcoin(svg, fiche, euros, m, apres);
  if (nombre(fiche?.quantite)) suivreCours(b, (c) => { if (c) b.querySelector('b').textContent = euros(valeur(fiche, c), m); });
}
export function ouvrirBitcoin(svg, fiche, euros, m, apres) {
  fenetre(svg, 'fi-dlg-bitcoin', 'Bitcoin', `<section class="fi-solde" aria-live="off"><b id="fi-btc-valeur">…</b><p id="fi-btc-gain" hidden></p><p id="fi-btc-cours">…</p></section>
    <div class="fi-dates"><label class="gr-champ">Mes bitcoins<input name="quantite" inputmode="decimal" autocomplete="off" value="${fiche?.quantite ? echapper(quantite(fiche.quantite)) : ''}"></label><label class="gr-champ">Somme investie<input name="investi" inputmode="decimal" autocomplete="off" value="${fiche?.investi ? echapper(String(fiche.investi).replace('.', ',')) : ''}"></label></div>`, { apres,
    enregistrer: async (f) => { await enregistrerObjet({ ...(fiche ?? { id: ID, nature: 'finance-bitcoin', cree: Date.now() }), quantite: nombre(f.quantite.value), investi: nombre(f.investi.value), modifie: Date.now() }); } });
  const d = document.getElementById('fi-dlg-bitcoin'), f = d.querySelector('form'), q = (s) => d.querySelector(s); let cours = dernierCours(), direct = false;
  const montrer = () => { const v = valeur({ quantite: f.quantite.value }, cours), mis = nombre(f.investi.value), g = v - mis; q('#fi-btc-valeur').textContent = cours ? euros(v, m) : '…';
    q('#fi-btc-gain').hidden = !(mis > 0 && cours); q('#fi-btc-gain').textContent = m ? '' : `${g < 0 ? '−' : '+'} ${euros(Math.abs(g))} (${g < 0 ? '−' : '+'} ${Math.abs(mis ? g / mis * 100 : 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %)`;
    q('#fi-btc-cours').textContent = cours ? `1 BTC = ${euros(cours.prix)} · ${direct ? 'en direct' : new Date(cours.quand).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Cours indisponible'; };
  f.addEventListener('input', montrer); montrer(); suivreCours(f, (c, d2) => { cours = c; direct = d2; montrer(); });
}
