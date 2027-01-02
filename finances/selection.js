// Sélectionner des transactions : appuyer 1 s sur la première, toucher les autres. Total, catégorie, compte, suppression, tout annulable.
// La somme : ce qui entre moins ce qui sort, prêts compris. Une ligne qui vient d'une autre sphère, d'un abonnement ou d'un remboursement compte dans la somme, mais se change là-bas.
import { informer, annulable } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';
import { champCompte } from './argent.js';
import { choixCategorie, brancherCategorie, categorieChoisie } from './categories.js';
import { basculerRendu, avecRendus } from './rendu.js';

export const APPUI = 1000;
const idDe = (l) => l.dataset.cle, AILLEURS = 'Se change dans sa page';
// tout(): { donnees, euros, redessiner }. Rend appliquer(), à rappeler après chaque dessin de la liste.
export function brancherSelection(conteneur, svg, tout) {
  let choisis = null, minuteur = 0, depart = null, avaler = false;
  const lignes = () => [...conteneur.querySelectorAll('.fi-jour .fi-ligne')], cadre = () => conteneur.querySelector('.fi'), montants = new Map();   // clé de la ligne → ce qu'elle affiche, avec son signe
  const fermer = () => { choisis = null; appliquer(); };
  const appliquer = () => {
    const c = cadre(); if (!c) return; c.classList.toggle('fi-choix', !!choisis); c.querySelector('.fi-barre-choix')?.remove();
    lignes().forEach((l) => { if (choisis) l.setAttribute('aria-pressed', choisis.has(idDe(l))); else l.removeAttribute('aria-pressed'); l.querySelector('.fi-choisi')?.remove(); if (choisis?.has(idDe(l))) l.insertAdjacentHTML('afterbegin', `<i class="fi-choisi">${svg('coche')}</i>`); });
    if (!choisis) return;
    const { euros, donnees } = tout(), n = choisis.size, l = [...choisis].map((id) => montants.get(id) ?? 0), total = Math.round(l.reduce((t, x) => t + x, 0) * 1000) / 1000, mixte = l.some((x) => x > 0) && l.some((x) => x < 0), somme = `${mixte && total ? (total > 0 ? '+ ' : '− ') : ''}${euros(Math.abs(total), donnees.reglage.masquer)}`, b = document.createElement('div'); b.className = 'fi-barre-choix'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Transactions sélectionnées');
    b.innerHTML = `<button type="button" class="gr-icone" data-lot="fermer" aria-label="Annuler la sélection">${svg('fermer')}</button><span aria-live="polite"><b>${somme}</b><small>${n}</small></span>${n === 1 && montants.size > 1 && !conteneur.querySelector('#fi-suite') ? `<button type="button" class="gr-icone" data-lot="tout" aria-label="Tout sélectionner" title="Tout sélectionner">${svg('tout')}</button>` : ''}<button type="button" class="gr-icone" data-lot="categorie" aria-label="Changer la catégorie">${svg('tag')}</button>${donnees.comptes.length ? `<button type="button" class="gr-icone" data-lot="compte" aria-label="Changer le portefeuille">${svg('portefeuille')}</button>` : ''}<button type="button" class="gr-icone" data-lot="supprimer" aria-label="Supprimer">${svg('corbeille')}</button>`;
    { const ids = dettesChoisies(), finies = tout().donnees.finies, tous = ids.every((i) => finies.has(i)); if (ids.length) b.querySelector('[data-lot=categorie]').insertAdjacentHTML('beforebegin', `<button type="button" class="gr-icone" data-lot="${tous ? 'derendre' : 'rendre'}" aria-label="${tous ? 'Plus remboursé' : 'Remboursé'}" title="${tous ? 'Plus remboursé' : 'Remboursé'}">${svg(tous ? 'annuler' : 'coche')}</button>`); }
    c.append(b); b.onclick = (e) => { const g = e.target.closest('[data-lot]')?.dataset.lot; if (g) actions[g](); };
  };
  const dettesChoisies = () => tout().donnees.dettes.filter((d) => choisis.has(d.id) || choisis.has(d.avec)).map((d) => d.id);   // les prêts et emprunts, et les parts d'une dépense partagée
  const rendre = async (oui) => { const ids = dettesChoisies(); choisis = null; await basculerRendu(ids, oui, svg, () => tout().redessiner()); };
  const basculer = (l) => { const id = idDe(l); if (!id) return; if (!choisis.delete(id)) choisis.add(id); if (!choisis.size) return fermer(); appliquer(); };
  const lot = async (garder = () => true) => (await tousLesObjets()).filter((o) => !o.supprime && (choisis.has(o.id) || (o.nature === 'dette' && (choisis.has(o.avec) || choisis.has(o.pour)))) && garder(o));   // les parts avancées suivent leur dépense
  const finir = (avant, texte) => { choisis = null; tout().redessiner(); annulable(texte, svg, async () => { for (const o of avant) await enregistrerObjet({ ...o, modifie: Date.now() }); tout().redessiner(); }, 5000); };
  const changer = async (garder, nouveau, texte, rien) => { const l = await lot(garder); if (!l.length) return void informer(rien); const t = Date.now(); for (const o of l) await enregistrerObjet({ ...o, ...nouveau, modifie: t }); finir(l, texte); };
  const classable = (o) => ['depense', 'revenu', 'tricount'].includes(o.nature) || (o.nature === 'dette' && o.sens !== 'doit' && !o.avec && !o.pour);
  const actions = {
    fermer,
    tout: () => { choisis = new Set(montants.keys()); appliquer(); },   // proposé au premier choix, quand toute la liste est affichée (après une recherche, par exemple)
    rendre: () => rendre(true), derendre: () => rendre(false),
    categorie: async () => { const { donnees: { cats } } = tout(), v = (await lot(classable))[0]; if (!v) return informer(AILLEURS);
      fenetre(svg, 'fi-dlg-lot', 'Catégorie', choixCategorie(svg, cats, v.categorie || 'Manger', v.sous), { existant: false, apres: () => {}, enregistrer: (f) => changer(classable, categorieChoisie(f), 'Catégorie changée', AILLEURS) }); brancherCategorie(document.querySelector('#fi-dlg-lot form'), cats); },
    compte: async () => { const { donnees: { comptes } } = tout(), a = (o) => ['depense', 'revenu', 'dette', 'tricount'].includes(o.nature), v = (await lot(a))[0]; if (!v) return informer(AILLEURS);
      fenetre(svg, 'fi-dlg-lot', 'Portefeuille', champCompte(comptes, v.sur, 'sur', 'Transactions sur'), { existant: false, apres: () => {}, enregistrer: (f) => changer(a, { sur: f.sur.value }, 'Portefeuille changé', AILLEURS) }); },
    supprimer: async () => { const l = await lot(), n = l.filter((o) => choisis.has(o.id)).length; if (!n) return void informer(AILLEURS); const ote = await avecRendus(l); for (const o of ote) await supprimerObjet(o.id); finir(ote, n > 1 ? `${n} transactions supprimées` : 'Transaction supprimée'); },
  };
  const lacher = () => { clearTimeout(minuteur); minuteur = 0; depart = null; conteneur.querySelector('.fi-appui')?.classList.remove('fi-appui'); };
  conteneur.addEventListener('pointerdown', (e) => { avaler = false; const l = e.target.closest('.fi-jour .fi-ligne'); if (!l || e.button || choisis) return; lacher(); depart = [e.clientX, e.clientY]; l.classList.add('fi-appui');
    minuteur = setTimeout(() => { lacher(); avaler = true; choisis = new Set(); try { navigator.vibrate?.(15); } catch { /* ignoré */ } basculer(l); if (!choisis?.size) fermer(); }, APPUI); });
  conteneur.addEventListener('pointermove', (e) => { if (depart && Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 10) lacher(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) conteneur.addEventListener(t, lacher);
  conteneur.addEventListener('contextmenu', (e) => { if (e.target.closest('.fi-jour .fi-ligne')) e.preventDefault(); });   // l'appui long ne doit pas ouvrir le menu du navigateur
  conteneur.addEventListener('dragstart', (e) => { if (e.target.closest?.('.fi-jour .fi-ligne')) e.preventDefault(); });
  conteneur.addEventListener('click', (e) => { const l = e.target.closest('.fi-jour .fi-ligne'); if (!l || (!choisis && !avaler)) return; e.preventDefault(); e.stopImmediatePropagation(); if (avaler) { avaler = false; return; } basculer(l); }, true);
  const touche = (e) => { if (!conteneur.isConnected || !cadre()) return document.removeEventListener('keydown', touche); if (e.key === 'Escape' && choisis && !document.querySelector('dialog[open]')) fermer(); }; document.addEventListener('keydown', touche);
  // affichees : les lignes de la liste, dans l'ordre, { cle, montant }
  return (affichees) => { montants.clear(); lignes().forEach((l, i) => { const x = affichees[i]; if (!x) return; l.dataset.cle = x.cle; montants.set(x.cle, x.montant); }); if (choisis) for (const id of [...choisis]) if (!montants.has(id)) choisis.delete(id); if (choisis && !choisis.size) choisis = null; appliquer(); };
}
