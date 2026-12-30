// « Je sens » : d'abord mes impressions (doux, floral, frais, alcoolisé…), puis les odeurs que je reconnais (miel, vanille…). Un toucher : je la sens ; deux : j'aime ; trois : je n'aime pas ; quatre : enlevée.
// Gardé dans la fiche : sens = [{ nom, avis }], avis 1 (j'aime), -1 (je n'aime pas) ou 0.
import { echapper, plat } from '../garde-robe/commun.js';

export const IMPRESSIONS = ['Doux', 'Floral', 'Frais', 'Alcoolisé', 'Sucré', 'Fruité', 'Boisé', 'Poudré', 'Propre', 'Épicé', 'Entêtant'];
const COURANTES = [...IMPRESSIONS, 'Vanille', 'Miel', 'Musc'];
const DITS = { '': '', 0: ', je la sens', 1: ', j’aime', '-1': ', je n’aime pas' };
export function champSens(svg, connues, sens = []) {
  const noms = [...new Set([...COURANTES, ...sens.map((s) => s.nom), ...connues])];
  return `<fieldset class="gr-groupe pf-sens"><legend>Je sens</legend><div class="gr-puces">${noms.map((n) => puce(svg, n, sens.find((s) => s.nom === n)?.avis)).join('')}
    <label class="gr-recherche pf-sens-champ">${svg('recherche')}<input type="search" data-sens-cherche autocomplete="off" enterkeyhint="done" placeholder="Chercher ou ajouter" aria-label="Chercher ou ajouter une odeur"></label></div></fieldset>`;
}
const puce = (svg, n, avis) => `<button type="button" class="gr-puce" data-sens="${echapper(n)}" data-avis="${avis ?? ''}" aria-pressed="${avis !== undefined}" aria-label="${echapper(n)}${DITS[avis ?? '']}">${avis === 1 ? svg('coeur') : avis === -1 ? svg('coeurBrise') : ''}<span>${echapper(n)}</span></button>`;
export const lireSens = (zone) => [...zone.querySelectorAll('.pf-sens [data-sens]')].filter((b) => b.dataset.avis !== '').map((b) => ({ nom: b.dataset.sens, avis: Number(b.dataset.avis) }));
export function brancherSens(zone, svg, change = () => {}) {
  const bloc = zone.querySelector('.pf-sens'), champ = bloc.querySelector('[data-sens-cherche]');
  const poser = (b, avis) => { const n = document.createElement('div'); n.innerHTML = puce(svg, b.dataset.sens, avis); const x = n.firstChild; b.replaceWith(x); return x; };
  const trier = () => { const q = plat(champ.value.trim()); bloc.querySelectorAll('[data-sens]').forEach((b) => { b.hidden = b.dataset.avis === '' && !(q.length >= 2 ? plat(b.dataset.sens).includes(q) : !q && COURANTES.includes(b.dataset.sens)); }); };
  bloc.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sens]'); if (!b) return; const suite = { '': 0, 0: 1, 1: -1, '-1': undefined };
    const x = poser(b, suite[b.dataset.avis]); if (champ.value) champ.value = ''; trier(); if (!x.hidden) x.focus(); if (navigator.vibrate) navigator.vibrate(8); change();
  });
  champ.addEventListener('input', (e) => { e.stopPropagation(); trier(); });
  champ.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return; e.preventDefault(); const q = champ.value.trim(); if (!q) return;
    const vus = [...bloc.querySelectorAll('[data-sens]')], deja = vus.find((b) => plat(b.dataset.sens) === plat(q));
    if (deja) { if (deja.dataset.avis === '') poser(deja, 0); } else { const n = document.createElement('div'); n.innerHTML = puce(svg, q[0].toUpperCase() + q.slice(1), 0); champ.closest('label').before(n.firstChild); }
    champ.value = ''; trier(); change();
  });
  trier();
}
// « Je préfère » : le début ou la fin de l'odeur au flacon ; toucher le choix déjà pris l'enlève
export const champPrefere = (v) => `<fieldset class="gr-groupe pf-prefere"><legend>Je préfère</legend><div class="gr-puces">${[['debut', 'Le début'], ['fin', 'La fin']].map(([k, t]) => `<button type="button" class="gr-puce" data-prefere="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div></fieldset>`;
export const lirePrefere = (zone) => zone.querySelector('[data-prefere][aria-pressed="true"]')?.dataset.prefere ?? null;
export const brancherPrefere = (zone, change = () => {}) => zone.querySelector('.pf-prefere').addEventListener('click', (e) => { const b = e.target.closest('[data-prefere]'); if (!b) return; const mis = b.getAttribute('aria-pressed') !== 'true'; zone.querySelectorAll('[data-prefere]').forEach((x) => x.setAttribute('aria-pressed', String(mis && x === b))); change(); });
