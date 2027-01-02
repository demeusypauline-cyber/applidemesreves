// Remboursé (Pauline, 31 décembre 2026) : un prêt ou un emprunt se marque « remboursé », il ne crée pas une autre ligne.
// En coulisse, une fiche « reglement » reliée à sa dette garde le montant, le jour et le compte : les soldes en ont besoin, mais elle ne s'affiche jamais à part.
import { echapper, annulable } from '../garde-robe/commun.js';
import { enregistrerObjet, supprimerObjet, nouvelId, tousLesObjets } from '../garde-robe/donnees.js';
import { nombre, repartir } from './comptes.js';
import { lignesDe } from './tableau.js';
import { maintenant, champCompte, demanderCompte } from './argent.js';
import { BITCOIN, bitcoinsPour, bitcoinsRendus } from './bitcoin.js';
import { charger, auj } from './finances.js';

const mille = (n) => Math.round(n * 1000) / 1000, ecrire = (n) => String(mille(n)).replace('.', ',');
const parDate = (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.cree ?? 0) - (b.cree ?? 0);

// Où en est chaque dette : { rendu, total, fini, date, sur }
export function etatDe(tout, id) {
  const d = tout.dues.find((x) => x.id === id); if (!d) return null;
  const total = nombre(d.montant), l = tout.partsRendues.filter((x) => x.dette.id === id), rendu = mille(l.reduce((t, x) => t + x.montant, 0)), r = l.map((x) => tout.reglements.find((y) => y.id === x.id)).filter(Boolean).sort(parDate).at(-1);
  return { dette: d, total, rendu, fini: tout.finies.has(id), date: r?.date ?? auj(), sur: (r?.sur || d.sur || tout.comptes.find((c) => c.id !== BITCOIN)?.id) ?? '' };
}
// cibles : [{ id, montant, date, sur }], le montant rendu en tout (0 : plus remboursé). Rend de quoi tout remettre.
export async function ecrireRendus(cibles) {
  const tout = await charger(), t = Date.now(), crees = [], avant = new Map(), vivants = new Map(tout.reglements.map((r) => [r.id, r])); let k = 0;
  const poser = async (r) => { const n = { ...r, modifie: t }; if (tout.reglements.some((x) => x.id === r.id)) avant.set(r.id, tout.reglements.find((x) => x.id === r.id)); else if (!crees.includes(r.id)) crees.push(r.id); vivants.set(r.id, n); await enregistrerObjet(n); };
  const oter = async (r) => { if (!crees.includes(r.id)) avant.set(r.id, tout.reglements.find((x) => x.id === r.id)); vivants.delete(r.id); await supprimerObjet(r.id); };
  const neuf = (d, montant, x) => ({ id: nouvelId(), nature: 'reglement', dette: d.id, personne: d.personne, sens: d.sens, montant: mille(montant), date: x.date, heure: x.heure ?? maintenant(), sur: x.sur ?? '', ...(x.btc ? { btc: x.btc } : {}), cree: t + k++ });   // btc : la part d'un prêt en bitcoins que ce remboursement éteint
  // un ancien remboursement noté « en gros » pour une personne : il se range d'abord dette par dette
  const touches = new Set(cibles.map((c) => c.id));
  for (const r of tout.reglements) { if (r.dette) continue; const parts = tout.partsRendues.filter((x) => x.id === r.id); if (!parts.some((x) => touches.has(x.dette.id))) continue;
    for (const x of parts) await poser(neuf(x.dette, x.montant, { ...r, btc: bitcoinsPour(x.dette, [], x.montant) })); const reste = mille(nombre(r.montant) - parts.reduce((s, x) => s + x.montant, 0)); if (reste > 0.0005) await poser({ ...r, montant: reste }); else await oter(r); }
  for (const c of cibles) {
    const d = tout.dues.find((x) => x.id === c.id); if (!d) continue;
    const l = [...vivants.values()].filter((r) => r.dette === d.id).sort(parDate), deja = mille(l.reduce((s, r) => s + nombre(r.montant), 0)), but = c.tout ? nombre(d.montant) : Math.min(mille(c.montant), nombre(d.montant)), eteint = bitcoinsPour(d, l, but, c.tout || but >= nombre(d.montant) - 0.0005), enPlus = eteint === null ? 0 : eteint - l.reduce((s, r) => s + bitcoinsRendus(d, r), 0), der = l.at(-1), date = c.date ?? auj(), sur = c.sur ?? d.sur ?? '';
    if (!(but > 0)) { for (const r of l) await oter(r); continue; }
    if (der && but < deja - 0.0005) { for (const r of l.slice(0, -1)) await oter(r); await poser({ ...der, montant: but, date, sur, ...(eteint === null ? {} : { btc: eteint }) }); }
    else if (der && (Math.abs(but - deja) < 0.0005 || (der.date === date && (der.sur ?? '') === sur))) { if (der.date !== date || (der.sur ?? '') !== sur || but > deja) await poser({ ...der, montant: mille(nombre(der.montant) + Math.max(0, but - deja)), date, sur, ...(eteint === null ? {} : { btc: bitcoinsRendus(d, der) + enPlus }) }); }
    else await poser(neuf(d, but - deja, { date, sur, btc: enPlus }));
    for (const r of [...vivants.values()]) if (r.dette === d.id && (r.personne !== d.personne || r.sens !== d.sens)) await poser({ ...r, personne: d.personne, sens: d.sens });
  }
  return async () => { for (const id of crees) await supprimerObjet(id); for (const r of avant.values()) await enregistrerObjet({ ...r, modifie: Date.now() }); };
}
// Un geste, et le portefeuille : tout est rendu aujourd'hui, ou plus rien ne l'est
export async function basculerRendu(ids, oui, svg, apres) {
  const tout = await charger(), l = ids.map((id) => etatDe(tout, id)).filter((e) => e && (oui ? !e.fini : e.rendu > 0 || e.fini)); if (!l.length) return;
  const sur = oui ? await demanderCompte(svg, tout.comptes, l.some((e) => e.dette.sens !== 'doit') ? 'Rendu avec' : 'Rendu sur') : ''; if (sur === null) return void await apres();   // un remboursement aussi dit son portefeuille
  const remettre = await ecrireRendus(l.map((e) => ({ id: e.dette.id, montant: oui ? e.total : 0, tout: oui, date: auj(), sur }))); await apres();
  annulable(oui ? (l.length > 1 ? `${l.length} remboursés` : 'Remboursé') : 'Plus remboursé', svg, async () => { await remettre(); await apres(); }, 5000);
}

// ---------- Dans la fenêtre d'un prêt ou d'un emprunt ----------
export const champRendu = (svg, e, comptes) => `<div class="fi-rendre"><label class="gr-puce"><input type="checkbox" name="rembourse"${e.rendu > 0 || e.fini ? ' checked' : ''}><span>${svg('coche')}Remboursé</span></label>
  <div class="fi-rendre-plus"><div class="fi-dates"><label class="gr-champ">Montant rendu<input name="rendu" inputmode="decimal" autocomplete="off" value="${ecrire(e.rendu || e.total)}"></label><label class="gr-champ">Rendu le<input name="rendule" type="date" value="${e.date}"></label></div>${comptes.filter((c) => c.id !== BITCOIN).length > 1 ? champCompte(comptes.filter((c) => c.id !== BITCOIN), e.rendu > 0 || e.fini ? e.sur : '', 'rendusur', 'Rendu sur') : ''}</div></div>`;
// du : ce qui est vraiment dû (la part, quand c'est partagé) ; qui : la personne choisie
export function brancherRendu(form, e, { du = () => nombre(form.montant.value), qui = () => form.personne?.value } = {}) {
  const oui = form.rembourse, plus = form.querySelector('.fi-rendre-plus'), montant = () => du() || e.total; let suit = !e.rendu || e.fini;   // suit : tout est rendu, le montant rendu change avec celui du prêt
  const voir = () => { plus.hidden = !oui.checked; }; oui.addEventListener('change', voir); voir();
  form.rendu.addEventListener('input', () => { suit = false; });
  const suivre = () => { if (suit) form.rendu.value = ecrire(montant()); }; form.addEventListener('input', suivre); form.addEventListener('change', suivre); form.addEventListener('click', () => setTimeout(suivre));
  // après l'enregistrement de la dette : rien si rien n'a changé
  return async (svg, apres) => {
    const total = oui.checked ? nombre(form.rendu.value) || montant() : 0, date = form.rendule.value || auj(), sur = form.rendusur?.value || e.sur, etait = e.rendu > 0 || e.fini, but = Math.min(total, montant());
    if (Math.abs(but - e.rendu) < 0.0005 && (!oui.checked || (date === e.date && sur === e.sur)) && (!e.rendu || qui() === e.dette.personne)) return;
    const remettre = await ecrireRendus([{ id: e.dette.id, montant: but, tout: oui.checked && total >= montant() - 0.002, date, sur }]);
    if (etait !== oui.checked) annulable(oui.checked ? 'Remboursé' : 'Plus remboursé', svg, async () => { await remettre(); apres(); }, 5000);
  };
}
// La fiche telle qu'elle est rangée : pour la remettre après une suppression, avec ses euros du premier jour
export const brute = async (x) => (await tousLesObjets()).find((o) => o.id === x.id) ?? x;
// Supprimer un prêt emporte ses remboursements : sinon ils resteraient seuls dans la liste
export const avecRendus = async (fiches) => { const ids = new Set(fiches.flatMap((x) => [x.id, ...lignesDe(x)])), tous = await tousLesObjets(); return [...fiches.map((x) => tous.find((o) => o.id === x.id) ?? x), ...tous.filter((o) => !o.supprime && o.nature === 'reglement' && ids.has(o.dette))]; };
export async function supprimerDettes(fiches, nom, svg, apres) {
  const l = await avecRendus(fiches); for (const x of l) await supprimerObjet(x.id);
  annulable(`Supprimé : ${nom}`, svg, async () => { for (const x of l) await enregistrerObjet({ ...x, modifie: Date.now() }); apres(); }, 5000);
}
