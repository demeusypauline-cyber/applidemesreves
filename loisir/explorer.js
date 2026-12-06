// Loisir › À explorer : les sujets qui m'intéressent et qui ne sont ni un film ni un livre
// (un artiste, une personne, un lieu, un pan d'histoire…). Les films vont dans Films et séries (« À voir »),
// les livres dans Livres (« À lire »).
// Une carte par sujet : titre, catégorie, note ; la coche le range dans « Explorés ».
// Rangés avec les objets de la garde-robe (nature « sujet ») : synchronisation Drive et sauvegarde communes.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

export const CATEGORIES = ['Musique', 'Personne', 'Histoire', 'Lieu', 'Art', 'Science', 'Autre'];

// Ma liste « à voir, lire, apprendre » du 6 décembre 2026 : la partie qui n'est ni film ni livre, reprise une seule fois.
const DEPART = [['Big Ben', 'Lieu'], ['Marion Cotillard', 'Personne'], ['Coldplay', 'Musique'], ['Présidents américains', 'Histoire'],
  ['Léon Tolstoï', 'Personne'], ['David Bowie', 'Musique'], ['Bruce Willis', 'Personne']];
const simple = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function reprendreDepart() {
  const deja = new Set((await tousLesObjets()).map((o) => o.id));   // même supprimé : jamais réécrit
  const t = Date.now();
  for (const [titre, categorie] of DEPART) {
    const id = 'sujet-import-' + simple(titre);
    if (!deja.has(id)) await ecrireObjet({ id, nature: 'sujet', titre, categorie, note: '', explore: false, cree: t, modifie: t });
  }
}
const sujetsVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'sujet');
const triTitre = (a, b) => a.titre.localeCompare(b.titre, 'fr');

export async function afficherExplorer(conteneur, svg) {
  await reprendreDepart();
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
    ecran.querySelector('#ex-outils').innerHTML = cats.length > 1 ? `<div class="gr-puces lo-filtres" role="group" aria-label="Catégories">${[null, ...cats].map((c) => `<button type="button" class="gr-puce" data-categorie="${c ?? ''}" aria-pressed="${c === categorie}">${c ?? 'Tout'}<small>${(c ? aFaire.filter((s) => s.categorie === c) : aFaire).length}</small></button>`).join('')}</div>` : '';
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
  dessiner();
}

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
    <div class="gr-actions">${sujet ? `<button type="button" class="gr-icone gr-icone-discrete" id="ex-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titre = form.titre.value.trim(); if (!titre) return;
    await enregistrerObjet({ ...s, titre, categorie: form.categorie.value || 'Autre', note: form.note.value.trim(), explore: form.explore.checked, modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.querySelector('#ex-supprimer')?.addEventListener('click', async () => {
    if (!confirm('Supprimer ce sujet ?')) return;
    await supprimerObjet(s.id); dlg.close(); apres();
  });
  dlg.showModal();
  if (!sujet) form.titre.focus();
}
