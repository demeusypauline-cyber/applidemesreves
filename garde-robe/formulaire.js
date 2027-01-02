// Fenêtre de saisie commune aux sphères : titre, champs, × qui enregistre, corbeille si on modifie.
import { preparerFenetre, echapper, informer } from './commun.js';

// Le portefeuille qui manque, s'il est montré. La croix d'une ancienne fiche qui n'en a jamais eu ne le réclame pas
export const sansPortefeuille = (f) => { const s = [...f.querySelectorAll('select[data-exige]')].find((x) => !x.value && x.closest('.gr-champ').getClientRects().length && !(f.dataset.croix && x.dataset.ancien)); if (!s) return false; f.dataset.refus = '1'; informer('Choisis le portefeuille'); const b = s.closest('.ld')?.querySelector('.ld-bouton'); b?.scrollIntoView({ block: 'center' }); b?.focus(); return true; };
export function fenetre(svg, id, titre, champs, { existant, apres, enregistrer, supprimer, intitule }) {   // intitule : le titre de la fenêtre est la case où il s'écrit (champ « note »)
  const dlg = preparerFenetre(id);
  if (intitule === undefined) { dlg.setAttribute('aria-labelledby', id + '-t'); dlg.removeAttribute('aria-label'); } else { dlg.removeAttribute('aria-labelledby'); dlg.setAttribute('aria-label', titre); }
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete">${intitule === undefined ? `<h1 id="${id}-t">${titre}</h1>` : `<label class="fi-intitule"><input name="note" autocomplete="off" aria-label="Intitulé" placeholder="${titre}" value="${echapper(intitule)}">${svg('crayon')}</label>`}<span></span><button type="button" class="gr-icone gr-icone-discrete"${intitule === undefined ? '' : ' autofocus'} data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${champs}<div class="gr-actions">${existant ? `<button type="button" class="gr-icone gr-icone-discrete" id="${id}-sup" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form'); if (existant === false && id.startsWith('fi-')) form.dataset.jetable = '1';   // Finances, fiche neuve : seule la coche enregistre, la croix ferme (Pauline, 1er janvier 2027)
  form.addEventListener('submit', async (e) => { e.preventDefault(); if (form.dataset.envoi || sansPortefeuille(form)) return; form.dataset.envoi = '1';   // un double appui n'enregistre qu'une fois
    try { if (await enregistrer(form) === false) return; dlg.close(); apres(); } finally { delete form.dataset.envoi; } });
  dlg.querySelector(`#${id}-sup`)?.addEventListener('click', async () => { dlg.close(); await supprimer(); apres(); });
  if (intitule !== undefined) { const taille = () => { form.note.closest('.fi-intitule').dataset.long = form.note.value.length > 34 ? '2' : form.note.value.length > 19 ? '1' : ''; }; form.note.addEventListener('input', taille); form.addEventListener('change', taille); form.addEventListener('click', () => setTimeout(taille)); taille(); }   // un long intitulé rapetisse au lieu d'être coupé
  if (existant) setTimeout(() => form.querySelectorAll('select[data-exige]').forEach((s) => { if (!s.value && s.closest('.gr-champ').getClientRects().length) s.dataset.ancien = '1'; }));
  if (!dlg.open) dlg.showModal();   // déjà ouverte (un prêt devient un emprunt) : elle change sur place
}
