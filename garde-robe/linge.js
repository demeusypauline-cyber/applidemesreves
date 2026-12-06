// Garde-robe — fenêtre « Linge » (tuile de Stats) : les vêtements Déjà porté et Au lavage, pour changer leur état d'un toucher.
// C'est moi qui décide quand une pièce redevient propre (pas de délai fixe). « Tout est propre » vide le lavage d'un coup.
import { LINGE, lingeDe } from './listes.js';
import { echapper, preparerFenetre } from './commun.js';
import { objetsVisibles, enregistrerObjet } from './donnees.js';

const AU_DRESSING = ['Dressing', 'À rajuster'];
export const auLinge = (objets) => objets.filter((o) => o.type === 'Vêtement' && AU_DRESSING.includes(o.statut) && lingeDe(o) !== 'Propre');

export async function ouvrirLinge({ svg, photo, apres = () => {} }) {
  const dlg = preparerFenetre('gr-dlg-linge');
  dlg.setAttribute('aria-labelledby', 'gr-titre-linge');
  let objets = await objetsVisibles();
  // les pièces passées à Propre pendant que la fenêtre est ouverte restent visibles (on peut se raviser)
  const vues = new Set(auLinge(objets).map((o) => o.id));

  async function dessiner() {
    const liste = objets.filter((o) => vues.has(o.id));
    const ligne = async (o) => {
      const u = await photo(o.id);
      return `<li class="gr-ligne-linge"><span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
        <span class="gr-infos"><b>${echapper(o.intitule)}</b>
        <span class="gr-puces" role="radiogroup" aria-label="Linge">${LINGE.map((l) => `<label class="gr-puce"><input type="radio" name="linge-${o.id}" value="${l}" data-id="${o.id}" ${lingeDe(o) === l ? 'checked' : ''}><span>${l}</span></label>`).join('')}</span></span></li>`;
    };
    const groupe = async (etat, action) => {
      const l = liste.filter((o) => lingeDe(o) === etat);
      return l.length ? `<div class="gr-marques-tete"><h2 class="gr-jour-titre">${etat}</h2>${action}</div><ul class="gr-liste">${(await Promise.all(l.map(ligne))).join('')}</ul>` : '';
    };
    const contenu = (await groupe('En lavage', '<button type="button" class="gr-pilule gr-pilule-claire" id="gr-tout-propre">Tout est propre</button>'))
      + (await groupe('Au lavage', '<button type="button" class="gr-pilule gr-pilule-claire" id="gr-en-machine">Tout en machine</button>'))
      + (await groupe('Déjà porté', '')) + (await groupe('Propre', ''));
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="gr-titre-linge">Linge</h1><b class="gr-compte">${auLinge(objets).length}</b>
      <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${contenu || '<p class="gr-vide">Tout est propre.</p>'}</div>`;
  }

  async function changer(ids, linge) {
    for (const id of ids) {
      const o = objets.find((x) => x.id === id);
      const fiche = { ...o, linge, modifie: Date.now() };
      await enregistrerObjet(fiche);
      objets = objets.map((x) => (x.id === id ? fiche : x));
    }
    await dessiner(); apres();
  }

  dlg.onchange = (e) => { if (e.target.dataset.id) changer([e.target.dataset.id], e.target.value); };
  dlg.onclick = (e) => {
    // après la machine, ce qui était en lavage est propre ; le panier part en machine
    if (e.target.closest('#gr-tout-propre')) changer(objets.filter((o) => vues.has(o.id) && lingeDe(o) === 'En lavage').map((o) => o.id), 'Propre');
    if (e.target.closest('#gr-en-machine')) changer(objets.filter((o) => vues.has(o.id) && lingeDe(o) === 'Au lavage').map((o) => o.id), 'En lavage');
  };
  await dessiner();
  dlg.showModal();
}
