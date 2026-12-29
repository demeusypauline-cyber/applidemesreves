// Loisir › À explorer : les sujets qui m'intéressent et qui ne sont ni un film ni un livre
// (un artiste, une personne, un lieu, un pan d'histoire…). Les films vont dans Films et séries (« À voir »),
// les livres dans Livres (« À lire »).
// Une carte par sujet : titre, catégorie, note ; la coche le range dans « Explorés ».
// Rangés avec les objets de la garde-robe (nature « sujet ») : synchronisation Drive et sauvegarde communes.
import { echapper, montrerChoisie, preparerFenetre, supprimerAnnulable, suivreSynchro } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

export const CATEGORIES = ['Musique', 'Personne', 'Histoire', 'Lieu', 'Art', 'Science', 'Autre'];

const sujetsVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'sujet');
const triTitre = (a, b) => a.titre.localeCompare(b.titre, 'fr');

export async function afficherExplorer(conteneur, svg) {
  let sujets = await sujetsVisibles();
  let categorie = null;
  conteneur.innerHTML = `<div class="gr ex"><div id="ex-outils"></div><div id="ex-liste"></div>
    <button type="button" class="gr-plus" id="ex-ajouter" aria-label="Nouveau sujet">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.ex');

  const carte = (s) => `<li class="gr-stat lo-carte${s.explore ? ' ex-fait' : ''}"><button type="button" class="lo-ouvrir" data-ouvrir="${s.id}">
      <span class="lo-texte"><b>${echapper(s.titre)}</b><small>${echapper([s.categorie, s.note].filter(Boolean).join(' · '))}</small></span></button>
      <button type="button" class="lo-geste" data-explore="${s.id}" aria-pressed="${!!s.explore}" aria-label="${s.explore ? 'Remettre à explorer' : 'Exploré'} : ${echapper(s.titre)}">${svg('coche')}</button></li>`;

  function dessiner() {
    const cats = CATEGORIES.filter((c) => sujets.some((s) => s.categorie === c));
    if (categorie && !cats.includes(categorie)) categorie = null;
    const aFaire = sujets.filter((s) => !s.explore);
    ecran.querySelector('#ex-outils').innerHTML = cats.length > 1 ? `<div class="lo-defile"><div class="gr-puces lo-filtres" role="group" aria-label="Catégories">${[null, ...cats].map((c) => `<button type="button" class="gr-puce" data-categorie="${c ?? ''}" aria-pressed="${c === categorie}">${c ?? 'Tout'}<small>${(c ? aFaire.filter((s) => s.categorie === c) : aFaire).length}</small></button>`).join('')}</div></div>` : '';
    montrerChoisie(ecran);
    const liste = sujets.filter((s) => !categorie || s.categorie === categorie).sort(triTitre);
    const ouverts = liste.filter((s) => !s.explore), faits = liste.filter((s) => s.explore);
    ecran.querySelector('#ex-liste').innerHTML = !sujets.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Mon premier sujet</span></button></div>`
      : `<ul class="lo-cartes">${ouverts.map(carte).join('')}</ul>
        ${faits.length ? `<h2 class="ex-titre">${svg('coche')}Explorés <small>${faits.length}</small></h2><ul class="lo-cartes">${faits.map(carte).join('')}</ul>` : ''}`;
  }

  const recharger = async () => { if (!ecran.isConnected) return; sujets = await sujetsVisibles(); dessiner(); };
  ecran.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-categorie]'); if (c) { categorie = c.dataset.categorie || null; return dessiner(); }
    const x = e.target.closest('[data-explore]');
    if (x) { const s = sujets.find((y) => y.id === x.dataset.explore); await enregistrerObjet({ ...s, explore: !s.explore, modifie: Date.now() }); return recharger(); }
    if (e.target.closest('#ex-ajouter, [data-ajouter]')) return ouvrirSujet(svg, null, recharger, categorie);
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirSujet(svg, sujets.find((s) => s.id === o.dataset.ouvrir), recharger);
  });
  dessiner(); suivreSynchro(conteneur, recharger);
}

const VERS = [['film', 'film', 'Film'], ['serie', 'serie', 'Série'], ['livre', 'livre', 'Livre'], ['voyage', 'avion', 'Voyage'], ['idee', 'idee', 'Inspiration'], ['objectif', 'cible', 'Objectif']];
function ouvrirSujet(svg, sujet, apres, categorie = null) {
  const dlg = preparerFenetre('ex-dlg-sujet');
  const s = sujet ?? { id: nouvelId(), nature: 'sujet', titre: '', categorie: categorie ?? 'Autre', note: '', explore: false, cree: Date.now() };
  dlg.setAttribute('aria-labelledby', 'ex-titre-sujet');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ex-titre-sujet">${sujet ? echapper(s.titre) : 'Nouveau sujet'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Sujet<input name="titre" required autocomplete="off" value="${echapper(s.titre)}"></label>
    <fieldset class="gr-groupe"><legend>Catégorie</legend><div class="gr-puces">${CATEGORIES.map((c) => `<label class="gr-puce"><input type="radio" name="categorie" value="${c}" ${s.categorie === c ? 'checked' : ''}>${c}</label>`).join('')}</div></fieldset>
    <label class="gr-champ">Note<textarea name="note" rows="3" placeholder="Par où commencer, pourquoi ça m’intéresse">${echapper(s.note ?? '')}</textarea></label>
    <label class="gr-puce ex-case"><input type="checkbox" name="explore" ${s.explore ? 'checked' : ''}>Exploré</label>
    ${sujet ? `<fieldset class="gr-groupe in-transformer"><legend>En faire…</legend><div class="gr-puces">${VERS.map(([k, ic, nom]) => `<button type="button" class="gr-puce" data-transformer="${k}">${svg(ic)}<span>${nom}</span></button>`).join('')}</div></fieldset>` : ''}
    <div class="gr-actions">${sujet ? `<button type="button" class="gr-icone gr-icone-discrete" id="ex-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titre = form.titre.value.trim(); if (!titre) return;
    await enregistrerObjet({ ...s, titre, categorie: form.categorie.value || 'Autre', note: form.note.value.trim(), explore: form.explore.checked, modifie: Date.now() });
    dlg.close(); apres();
  });
  form.addEventListener('click', async (e) => {   // le sujet devient une fiche ailleurs, et passe dans « Explorés »
    const b = e.target.closest('[data-transformer]'); if (!b) return;
    const { transformer } = await import('../inspiration/inspiration.js');
    await enregistrerObjet({ ...s, explore: true, modifie: Date.now() }); dlg.close(); await apres();
    await transformer({ titre: s.titre, texte: s.note }, b.dataset.transformer, svg, apres);
  });
  dlg.querySelector('#ex-supprimer')?.addEventListener('click', async () => {
    dlg.close(); await supprimerAnnulable(s, 'Sujet', svg); apres();
  });
  dlg.showModal();
  if (!sujet) form.titre.focus();
}
