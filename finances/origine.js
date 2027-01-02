// Un achat ou une vente d'une autre sphère s'ouvre comme une transaction normale, avec en bas « Ouvrir dans Dressing » (Pauline, 2 janvier 2027).
// Tant que je n'ai rien validé, la ligne est lue dans sa sphère (liens.js). La coche crée sa transaction : « achatDe » ou « venteDe » dit d'où elle vient, elle garde le portefeuille, la catégorie, la note ; le prix et le jour restent ceux de la sphère.
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { origineModifiee } from './liens.js';

const NOMS = { 'garde-robe/dressing': 'Dressing', 'garde-robe/vente': 'Vente', 'beaute/parfums': 'Parfums', 'beaute/skin-care': 'Skin-care', 'beaute/maquillage': 'Maquillage', 'cinematheque/livres': 'Livres', 'maison/objets': 'Maison', 'relations/wishlist': 'Wishlist', 'voyages/liste': 'Voyages' };
export const origineDe = (o) => ({ ...(o?.achatDe ? { achatDe: o.achatDe } : {}), ...(o?.venteDe ? { venteDe: o.venteDe } : {}) });
// Ce qu'une ligne lue ailleurs met dans la fenêtre
export const enTransaction = (x, gens) => ({ montant: x.montant, date: x.date, heure: '', note: x.note ?? '', categorie: x.categorie, sous: x.sous ?? '', offertA: (x.offertA ?? []).filter((id) => gens.some((g) => g.id === id)), ...origineDe(x) });
export const ligneOrigine = (tout, o) => (o && (tout.achats.get(o.achatDe) ?? tout.ventesSpheres.get(o.venteDe) ?? tout.paires.get(o.id))) || null;
// o : la transaction ouverte, ou ce qui la remplit
export function montrerOrigine(form, svg, tout, o) {
  for (const k of ['achatDe', 'venteDe']) if (o?.[k]) form.dataset[k] = o[k];
  const x = ligneOrigine(tout, o); if (!x) return;
  const a = document.createElement('a'); a.className = 'gr-pilule fi-origine'; a.href = `#/${x.lien}`; a.dataset.cible = x.cible; a.innerHTML = `${svg('lien')}<span>Ouvrir dans ${NOMS[x.lien] ?? 'sa page'}</span>`; form.querySelector('.gr-actions').before(a);
  a.onclick = (e) => { e.preventDefault(); const dlg = form.closest('dialog'), aller = () => { location.hash = a.getAttribute('href'); }; dlg.addEventListener('close', aller, { once: true }); dlg.querySelector('[data-fermer]').click(); setTimeout(() => dlg.removeEventListener('close', aller), 2000); };   // comme la croix : une fiche neuve se ferme, une ancienne se garde
}
// Le prix ou le jour a changé ici : il change aussi là-bas
export async function suivreOrigine(tout, o, neuf) { const x = tout.achats.get(o.achatDe) ?? tout.ventesSpheres.get(o.venteDe); if (x) for (const y of origineModifiee(await tousLesObjets(), x, neuf)) await enregistrerObjet(y); }
