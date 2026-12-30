// Fenêtre de saisie commune aux sphères : titre, champs, × qui enregistre, corbeille si on modifie.
import { preparerFenetre, echapper } from './commun.js';

export function fenetre(svg, id, titre, champs, { existant, apres, enregistrer, supprimer, intitule }) {   // intitule : le titre de la fenêtre est la case où il s'écrit (champ « note »)
  const dlg = preparerFenetre(id);
  if (intitule === undefined) { dlg.setAttribute('aria-labelledby', id + '-t'); dlg.removeAttribute('aria-label'); } else { dlg.removeAttribute('aria-labelledby'); dlg.setAttribute('aria-label', titre); }
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete">${intitule === undefined ? `<h1 id="${id}-t">${titre}</h1>` : `<label class="fi-intitule"><input name="note" autocomplete="off" aria-label="Intitulé" placeholder="${titre}" value="${echapper(intitule)}">${svg('crayon')}</label>`}<span></span><button type="button" class="gr-icone gr-icone-discrete"${intitule === undefined ? '' : ' autofocus'} data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${champs}<div class="gr-actions">${existant ? `<button type="button" class="gr-icone gr-icone-discrete" id="${id}-sup" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async (e) => { e.preventDefault(); if (form.dataset.envoi) return; form.dataset.envoi = '1';   // un double appui n'enregistre qu'une fois
    try { if (await enregistrer(form) === false) return; dlg.close(); apres(); } finally { delete form.dataset.envoi; } });
  dlg.querySelector(`#${id}-sup`)?.addEventListener('click', async () => { dlg.close(); await supprimer(); apres(); });
  dlg.showModal();
}
