// Voyages › Avant le départ : une liste à cocher avec compte à rebours. Données : voyage.avant = [{id, texte, fait}]
import { echapper, voyages, enregistrer, nouvelId, aujourdhui, ecart, vide } from './commun.js';
import { annulable, suivreSynchro } from '../garde-robe/commun.js';

export const SUGGESTIONS = ['Papiers d’identité', 'Réservations', 'Assurance voyage', 'Moyens de paiement', 'Courrier', 'Chargeurs'];
// Compte à rebours : jours avant le départ (null si pas de date ou déjà parti) et tâches restantes.
export function resume(v, auj = aujourdhui()) {
  const l = v.avant ?? [];
  return { jours: v.debut && v.debut >= auj ? ecart(auj, v.debut) : null, restantes: l.filter((x) => !x.fait).length, total: l.length };
}

export async function afficherAvant(conteneur, svg, { voyageId }) {
  async function dessiner() {
    const v = (await voyages()).find((x) => x.id === voyageId); if (!v) { conteneur.innerHTML = vide('Voyage introuvable.'); return; }
    const [{ plantesDuVoyage }, { tousLesObjets }] = await Promise.all([import('../maison/maison.js'), import('../garde-robe/donnees.js')]);
    const soif = plantesDuVoyage((await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'plante'), v, aujourdhui()).map((p) => `Arroser ${p.nom}`);   // mes plantes de Maison qui auront soif avant mon retour
    const l = v.avant ?? [], r = resume(v), propose = [...soif, ...SUGGESTIONS].filter((s) => !l.some((x) => x.texte === s));
    conteneur.innerHTML = `<div class="panneau vg">${r.total ? `<p class="hb-bilan" aria-live="polite"><b>${r.restantes}</b> à faire${r.jours !== null ? ` · départ ${r.jours === 0 ? 'aujourd’hui' : r.jours === 1 ? 'demain' : 'dans ' + r.jours + ' j'}` : ''}</p>` : ''}
      ${l.length ? `<ul class="vg-items">${l.map((x) => `<li class="vg-item"><label><input type="checkbox" data-fait="${x.id}" ${x.fait ? 'checked' : ''}><span class="vg-nom">${echapper(x.texte)}</span></label><button type="button" class="gr-icone gr-icone-discrete" data-retirer="${x.id}" aria-label="Retirer ${echapper(x.texte)}">${svg('corbeille')}</button></li>`).join('')}</ul>` : ''}
      ${propose.length ? `<div class="gr-puces">${propose.map((s) => `<button type="button" class="gr-puce" data-suggere="${echapper(s)}"><span>${echapper(s)}</span></button>`).join('')}</div>` : ''}
      <form class="vg-ajout" id="vg-avant"><label class="sr" for="vg-at">À faire avant de partir</label><input id="vg-at" name="texte" autocomplete="off" placeholder="À faire avant de partir" required><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('plus')}</button></form></div>`;
    const maj = async (avant) => { await enregistrer({ ...v, avant }); dessiner(); };
    conteneur.querySelector('#vg-avant').onsubmit = (e) => { e.preventDefault(); const texte = e.target.texte.value.trim(); if (texte) maj([...l, { id: nouvelId(), texte, fait: false }]); };
    conteneur.querySelectorAll('[data-suggere]').forEach((b) => { b.onclick = () => maj([...l, { id: nouvelId(), texte: b.dataset.suggere, fait: false }]); });
    conteneur.querySelectorAll('[data-fait]').forEach((b) => { b.onchange = () => maj(l.map((x) => (x.id === b.dataset.fait ? { ...x, fait: b.checked } : x))); });
    conteneur.querySelectorAll('[data-retirer]').forEach((b) => { b.onclick = async () => { await maj(l.filter((x) => x.id !== b.dataset.retirer)); annulable(`${l.find((x) => x.id === b.dataset.retirer).texte} retiré`, svg, () => maj(l)); }; });
  }
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
