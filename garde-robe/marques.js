// Garde-robe › Stats › Marques (carte en bas de Stats, pas d'onglet) : mes avis sur les marques (Recommandée, En essai, 4 ou 5 étoiles) et ce que j'ai de chacune.
import { TYPES, STATUTS_MARQUE } from './listes.js';
import { echapper, puces, preparerFenetre, supprimerAnnulable, plat } from './commun.js';
import { tousLesObjets, objetsVisibles, marquesVisibles, enregistrerObjet, supprimerObjet } from './donnees.js';

const simplifier = (nom) => nom.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idMarque = (nom) => 'marque-' + simplifier(nom);
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const POSSEDES = ['Dressing', 'À rajuster', 'À vendre', 'Vinted', 'Vendu', 'Jeté'];   // achetés (pas Shopping ni Rupture)
const FILTRES = [['', 'Toutes'], ...STATUTS_MARQUE.map((s) => [s, s])];

export async function afficherMarques(conteneur, svg) {
  let objets = await objetsVisibles();
  let fiches = await marquesVisibles();
  let filtre = '';
  let recherche = '';
  conteneur.innerHTML = `
    <div class="gr-marques-tete"><h2>Marques</h2><button type="button" class="gr-rond" id="gr-ajouter-marque" aria-label="Ajouter une marque">${svg('plus')}</button></div>
    <label class="gr-recherche">${svg('recherche')}<input type="search" id="gr-recherche-marque" aria-label="Rechercher une marque" placeholder="Rechercher" enterkeyhint="search"></label>
    <div class="gr-puces gr-filtre-marques" role="group" aria-label="Avis">${FILTRES.map(([v, nom]) => `<label class="gr-puce"><input type="radio" name="avis" value="${v}" ${v === filtre ? 'checked' : ''}><span>${nom}</span></label>`).join('')}</div>
    <ul class="gr-liste" id="gr-liste-marques"></ul>`;
  const ecran = conteneur;

  // une ligne par marque : celles qui ont une fiche, plus celles de mes objets
  function lignes() {
    const m = new Map();
    for (const f of fiches) m.set(f.id, { nom: f.nom, fiche: f, pieces: [] });
    for (const o of objets) {
      if (!o.marque) continue;
      const id = idMarque(o.marque);
      if (!m.has(id)) m.set(id, { nom: o.marque, fiche: null, pieces: [] });
      m.get(id).pieces.push(o);
    }
    return [...m.entries()].map(([id, l]) => {
      const achetes = l.pieces.filter((o) => POSSEDES.includes(o.statut));
      return { id, ...l, dressing: l.pieces.filter((o) => o.statut === 'Dressing').length, depense: achetes.reduce((t, o) => t + (o.prix ?? 0), 0) };
    });
  }

  function dessiner() {
    const rang = (l) => { const i = STATUTS_MARQUE.indexOf(l.fiche?.statut); return i < 0 ? 9 : [2, 3, 1, 0][i]; };   // 5★, 4★, recommandée, en essai, sans avis
    const liste = lignes()
      .filter((l) => (!filtre || l.fiche?.statut === filtre) && (!recherche || plat(l.nom).includes(plat(recherche))))
      .sort((a, b) => rang(a) - rang(b) || b.dressing - a.dressing || a.nom.localeCompare(b.nom, 'fr'));
    const ul = ecran.querySelector('#gr-liste-marques');
    ul.innerHTML = liste.length ? liste.map((l) => `<li><button type="button" class="gr-ligne gr-ligne-marque" data-id="${l.id}">
      <span class="gr-infos"><b>${echapper(l.nom)}</b><span>${[l.dressing ? `${l.dressing} au dressing` : '', l.depense ? `${euros(l.depense)} dépensés` : ''].filter(Boolean).join(' · ')}</span>
        ${l.fiche?.note ? `<span class="gr-note">${echapper(l.fiche.note)}</span>` : ''}</span>
      ${l.fiche?.statut ? `<span class="gr-etiquette" data-avis="${STATUTS_MARQUE.indexOf(l.fiche.statut)}">${echapper(l.fiche.statut)}</span>` : ''}
    </button></li>`).join('') : '<li class="gr-vide"><p>Aucune marque.</p></li>';
  }

  // ---------- fiche d'une marque ----------
  function ouvrir(ligne) {
    const dlg = preparerFenetre('gr-dlg-marque');
    const f = ligne?.fiche ?? { id: ligne?.id, nature: 'marque', nom: ligne?.nom ?? '', statut: '', types: [] };
    const nouvelle = !ligne;
    dlg.setAttribute('aria-labelledby', 'gr-titre-marque');
    dlg.innerHTML = `
      <form method="dialog" class="gr-form">
        <div class="gr-entete"><h1 id="gr-titre-marque">${nouvelle ? 'Nouvelle marque' : echapper(f.nom)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        <label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(f.nom)}"></label>
        <fieldset class="gr-groupe"><legend>Avis</legend>${puces('statut', ['Aucun', ...STATUTS_MARQUE], [f.statut || 'Aucun'], { type: 'radio' })}</fieldset>
        <fieldset class="gr-groupe"><legend>Pour</legend>${puces('types', TYPES, f.types ?? [])}</fieldset>
        <label class="gr-champ">Note<textarea name="note" rows="3">${echapper(f.note)}</textarea></label>
        <label class="gr-champ">Site<input name="lien" type="url" inputmode="url" autocomplete="off" value="${echapper(f.lien)}"></label>
        <div class="gr-actions">
          ${ligne?.fiche ? `<button type="button" class="gr-icone gr-icone-discrete" id="gr-supprimer-marque" aria-label="Supprimer">${svg('corbeille')}</button>` : ''}
          <span></span>
          <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button>
        </div>
      </form>`;
    dlg.querySelector('#gr-supprimer-marque')?.addEventListener('click', async () => {
      dlg.close(); await supprimerAnnulable(f, f.nom, svg); fiches = await marquesVisibles(); dessiner();
    });
    dlg.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const nom = d.get('nom').trim();
      const statut = d.get('statut') === 'Aucun' ? '' : d.get('statut');
      const fiche = { ...f, id: idMarque(nom), nom, statut, types: d.getAll('types'), note: d.get('note').trim(), lien: d.get('lien').trim(), cree: f.cree ?? Date.now(), modifie: Date.now() };
      // ce nom a déjà sa fiche : les deux n'en font qu'une, rien de ce qui était noté n'est perdu
      const deja = f.id !== fiche.id && fiches.find((x) => x.id === fiche.id);
      if (deja) Object.assign(fiche, { statut: statut || deja.statut, types: [...new Set([...(deja.types ?? []), ...fiche.types])], note: [...new Set([deja.note, fiche.note].filter(Boolean))].join('\n'), lien: fiche.lien || deja.lien, cree: deja.cree });
      // renommer : la fiche change d'id et mes objets suivent le nouveau nom
      if (!nouvelle && f.id && f.id !== fiche.id) {
        if (ligne.fiche) await supprimerObjet(f.id);
        for (const o of ligne.pieces) await enregistrerObjet({ ...o, marque: nom, modifie: Date.now() });
      }
      await enregistrerObjet(fiche);
      [objets, fiches] = await Promise.all([objetsVisibles(), marquesVisibles()]);
      dlg.close(); dessiner();
    });
    dlg.showModal();
    if (nouvelle) dlg.querySelector('[name=nom]').focus();
  }

  ecran.addEventListener('input', (e) => { if (e.target.id === 'gr-recherche-marque') { recherche = e.target.value.trim(); dessiner(); } });
  ecran.addEventListener('change', (e) => { if (e.target.name === 'avis') { filtre = e.target.value; dessiner(); } });
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-ligne-marque'); if (b) return ouvrir(lignes().find((l) => l.id === b.dataset.id));
  });
  ecran.querySelector('#gr-ajouter-marque').addEventListener('click', () => ouvrir(null));
  const rafraichir = async () => {
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    [objets, fiches] = await Promise.all([objetsVisibles(), marquesVisibles()]); dessiner();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}
