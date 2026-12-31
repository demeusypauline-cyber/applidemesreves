// Inspiration › Tableaux : des planches de photos et de couleurs, en mosaïque sans trou.
// Natures : « planche » {titre} · « planche-element » {planche, photoMaj} ou {planche, couleur (#rrggbb), nom}. Chaque photo est une fiche : elle voyage avec la synchro.
// L'adresse dit où je suis (#/inspiration/tableaux/<id>) : la flèche retour ramène aux tableaux.
import { photographier } from '../garde-robe/camera.js';
import { echapper, preparerFenetre, supprimerAnnulable, annulable } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, enregistrerPhoto, lirePhoto, reduirePhoto, nouvelId } from '../garde-robe/donnees.js';
import { poserPhotos } from '../garde-robe/champ-photo.js';
import { COULEURS, nuancesRangees } from '../garde-robe/listes.js';

// Rangées de la mosaïque : 2 ou 3 cases, jamais une seule (sauf s'il n'y a qu'un élément). 7 → [3, 2, 2]
export function rangees(n) {
  if (n <= 3) return n ? [n] : [];
  const r = n % 3 === 0 ? Array(n / 3).fill(3) : n % 3 === 1 ? [...Array((n - 4) / 3).fill(3), 2, 2] : [...Array((n - 2) / 3).fill(3), 2];
  return r;
}
// La largeur de chaque case, sur six colonnes
export const largeurs = (n) => rangees(n).flatMap((k) => Array(k).fill(6 / k));

const charger = async () => {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime), parDate = (a, b) => (a.cree ?? 0) - (b.cree ?? 0);
  return { planches: tous.filter((o) => o.nature === 'planche').sort((a, b) => parDate(b, a)), elements: tous.filter((o) => o.nature === 'planche-element').sort(parDate) };
};
const caseDe = (e, l, svg, tag, plus = '') => `<${tag} class="in-case" style="grid-column:span ${l}${e.couleur ? `;background:${echapper(e.couleur)}` : ''}"${e.couleur ? '' : ` data-photo="${e.id}"`} ${plus}>${e.couleur ? '' : svg('photo')}</${tag}>`;
const ici = () => { try { return decodeURIComponent(location.hash.split('/')[3] ?? ''); } catch { return ''; } };

export async function afficherTableaux(conteneur, svg) {
  const titreHaut = (t) => { const h = document.querySelector('#titre-sphere'); if (h && conteneur.isConnected) { h.textContent = t; h.classList.toggle('titre-long', t.length > 13); } };
  const dessiner = async () => {
    const { planches, elements } = await charger(), p = planches.find((x) => x.id === ici());
    if (p) return dessinerPlanche(p, elements.filter((e) => e.planche === p.id));
    titreHaut('Inspiration');
    conteneur.innerHTML = `<div class="gr in">${planches.length ? `<ul class="in-planches">${planches.map((x) => { const l = elements.filter((e) => e.planche === x.id).slice(0, 5), w = largeurs(l.length); return `<li><a class="in-planche" href="#/inspiration/tableaux/${encodeURIComponent(x.id)}"><span class="in-mosaique in-apercu" aria-hidden="true">${l.length ? l.map((e, i) => caseDe(e, w[i], svg, 'span')).join('') : `<span class="in-vide">${svg('tableau')}</span>`}</span><b>${echapper(x.titre)}</b></a></li>`; }).join('')}</ul>` : `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Mon premier tableau</span></button></div>`}
      <button type="button" class="gr-plus" id="in-ajouter" aria-label="Ajouter un tableau">${svg('plus')}</button></div>`;
    poserPhotos(conteneur);
    conteneur.querySelectorAll('#in-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => nommer(null); });
  };
  const nommer = (p) => fenetre(svg, 'in-dlg-planche', p ? 'Tableau' : 'Nouveau tableau', `<label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(p?.titre ?? '')}"></label>`, {
    existant: !!p, apres: () => { if (!p || ici() === p.id) dessiner(); },
    supprimer: async () => {   // le tableau et ses éléments partent ensemble, et reviennent ensemble
      const l = [p, ...(await charger()).elements.filter((e) => e.planche === p.id)], photos = await Promise.all(l.map((o) => lirePhoto(o.id).catch(() => null)));
      location.hash = '#/inspiration/tableaux'; for (const o of l) await supprimerObjet(o.id);
      annulable('Tableau supprimé', svg, async () => { for (const [i, o] of l.entries()) { if (photos[i]) await enregistrerPhoto(o.id, photos[i]); await enregistrerObjet({ ...o, ...(photos[i] ? { photoMaj: Date.now() } : {}), modifie: Date.now() }); } window.dispatchEvent(new CustomEvent('gr-synchronise')); });
    },
    enregistrer: async (f) => { const titre = f.titre.value.trim(); if (!titre) return false; const o = { ...(p ?? { id: nouvelId(), nature: 'planche', cree: Date.now() }), titre, modifie: Date.now() }; await enregistrerObjet(o); if (!p) setTimeout(() => { location.hash = '#/inspiration/tableaux/' + encodeURIComponent(o.id); }); } });

  function dessinerPlanche(p, l) {
    titreHaut(p.titre); const w = largeurs(l.length);
    conteneur.innerHTML = `<div class="gr in">${l.length ? `<div class="in-mosaique">${l.map((e, i) => caseDe(e, w[i], svg, 'button', `type="button" data-element="${e.id}" aria-label="${e.couleur ? echapper(e.nom ?? 'Couleur') : 'Photo ' + (i + 1)}"`)).join('')}</div>` : ''}
      <div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" id="in-renommer" aria-label="Modifier le tableau" title="Modifier le tableau">${svg('crayon')}</button><span></span><button type="button" class="gr-icone gr-icone-discrete" id="in-couleur" aria-label="Ajouter une couleur" title="Ajouter une couleur">${svg('palette')}</button><button type="button" class="gr-icone gr-icone-discrete" id="in-camera" aria-label="Prendre une photo" title="Prendre une photo">${svg('appareil')}</button></div>
      <label class="gr-plus" role="button" aria-label="Ajouter des photos" tabindex="0">${svg('plus')}<input type="file" accept="image/*" multiple id="in-photos" hidden></label></div>`;
    poserPhotos(conteneur);
    conteneur.querySelector('.gr-plus').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); conteneur.querySelector('#in-photos').click(); } };
    conteneur.querySelector('#in-photos').onchange = async (e) => { const t = Date.now(), f = [...e.target.files]; for (const [i, x] of f.entries()) { try { const id = nouvelId(), b = await reduirePhoto(x, 1000); await enregistrerPhoto(id, b); await enregistrerObjet({ id, nature: 'planche-element', planche: p.id, photoMaj: t, cree: t + i, modifie: t }); } catch { /* image illisible */ } } dessiner(); };
    conteneur.querySelector('#in-camera').onclick = () => photographier(svg, conteneur.querySelector('#in-photos'));
    conteneur.querySelector('#in-renommer').onclick = () => nommer(p);
    conteneur.querySelector('#in-couleur').onclick = () => {
      const d = preparerFenetre('in-dlg-couleur'); d.setAttribute('aria-labelledby', 'in-dlg-couleur-t');
      d.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="in-dlg-couleur-t">Couleur</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        <div class="in-nuancier">${nuancesRangees().map((n) => `<button type="button" class="in-nuance" data-nuance="${echapper(n)}" style="background:${echapper(COULEURS[n])}" aria-label="${echapper(n)}" title="${echapper(n)}"></button>`).join('')}</div></form>`;
      d.querySelector('.in-nuancier').onclick = async (e) => { const b = e.target.closest('[data-nuance]'); if (!b) return; const n = b.dataset.nuance; await enregistrerObjet({ id: nouvelId(), nature: 'planche-element', planche: p.id, couleur: COULEURS[n], nom: n, cree: Date.now(), modifie: Date.now() }); d.close(); dessiner(); };
      d.showModal();
    };
    conteneur.querySelectorAll('[data-element]').forEach((b) => { b.onclick = () => { const e = l.find((x) => x.id === b.dataset.element), d = preparerFenetre('in-dlg-element'); d.setAttribute('aria-labelledby', 'in-dlg-element-t');
      d.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="in-dlg-element-t">${e.couleur ? echapper(e.nom ?? 'Couleur') : 'Photo'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        <div class="in-grande"${e.couleur ? ` style="background:${echapper(e.couleur)}"` : ` data-photo="${e.id}"`}></div><div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" id="in-oter" aria-label="Supprimer">${svg('corbeille')}</button><span></span><span></span></div></form>`;
      d.querySelector('#in-oter').onclick = async () => { d.close(); await supprimerAnnulable(e, e.couleur ? 'Couleur' : 'Photo', svg); dessiner(); };
      poserPhotos(d); d.showModal(); }; });
  }
  const surSynchro = () => { if (!conteneur.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); if (!document.querySelector('dialog[open]')) dessiner(); };
  window.addEventListener('gr-synchronise', surSynchro);
  await dessiner();
}
