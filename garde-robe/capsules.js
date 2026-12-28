// Garde-robe › Capsules : une petite sélection d'habits (une saison, un voyage). Elle filtre le Dressing et se met d'un toucher dans une valise.
// Nature « capsule » {nom, pieces: [ids]}
import { echapper, preparerFenetre, supprimerAnnulable, informer } from './commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from './donnees.js';

export const capsulesVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'capsule').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
export const capsulesDe = (capsules, id) => capsules.filter((c) => c.pieces?.includes(id)).map((c) => c.nom);

export async function rangerEnCapsule(svg, ids, apres) {
  const liste = await capsulesVisibles(), dlg = preparerFenetre('gr-dlg-capsule'); dlg.setAttribute('aria-labelledby', 'gr-dlg-capsule-t');
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="gr-dlg-capsule-t">Capsule</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-annuler aria-label="Annuler">${svg('fermer')}</button></div>
    <ul class="hb-liste">${liste.map((c) => `<li class="hb-ligne"><button type="button" class="gr-ligne" data-capsule="${c.id}"><span class="gr-infos"><b>${echapper(c.nom)}</b><span>${c.pieces.length} pièce${c.pieces.length > 1 ? 's' : ''}</span></span></button><button type="button" class="gr-icone gr-icone-discrete" data-oter="${c.id}" aria-label="Supprimer ${echapper(c.nom)}">${svg('corbeille')}</button></li>`).join('')}</ul>
    <div class="gr-duo-ajout"><label class="gr-champ">Nouvelle capsule<input name="libelle" autocomplete="off"></label><button type="submit" class="gr-rond" aria-label="Créer">${svg('plus')}</button></div></form>`;
  const f = dlg.querySelector('form'), finir = (nom) => { dlg.close(); informer(nom); apres(); };
  dlg.querySelector('[data-annuler]').onclick = () => dlg.close();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const nom = f.libelle.value.trim(); if (!nom) return;
    const deja = liste.find((c) => c.nom.toLocaleLowerCase('fr') === nom.toLocaleLowerCase('fr')), t = Date.now();
    await enregistrerObjet(deja ? { ...deja, pieces: [...new Set([...deja.pieces, ...ids])], modifie: t } : { id: nouvelId(), nature: 'capsule', nom, pieces: [...ids], cree: t, modifie: t }); finir(nom);
  });
  dlg.onclick = async (e) => {
    const c = liste.find((x) => x.id === (e.target.closest('[data-capsule]')?.dataset.capsule ?? e.target.closest('[data-oter]')?.dataset.oter)); if (!c) return;
    if (e.target.closest('[data-oter]')) { dlg.close(); await supprimerAnnulable(c, c.nom, svg); return apres(); }
    await enregistrerObjet({ ...c, pieces: [...new Set([...c.pieces, ...ids])], modifie: Date.now() }); finir(c.nom);
  };
  dlg.showModal();
}
