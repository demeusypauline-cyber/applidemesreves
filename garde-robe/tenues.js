// Garde-robe › Tenues : une tenue = un ensemble de pièces du dressing, avec ses saisons, ses occasions et un statut.
import { SAISONS, OCCASIONS, STATUTS_TENUE } from './listes.js';
import { echapper, puces, preparerFenetre, lireFiltres, garderFiltres, passeFiltres } from './commun.js';
import { objetsVisibles, tenuesVisibles, enregistrerObjet, supprimerObjet, nouvelId } from './donnees.js';
import { cachePhotos, mosaique, htmlChampPieces, champPieces } from './pieces.js';

const CLE_FILTRES = 'reves-tenues-filtres';
const GROUPES = [['statut', 'Statut'], ['saisons', 'Saison'], ['occasions', 'Occasion']];

export async function afficherTenues(conteneur, svg) {
  let tenues = await tenuesVisibles();
  let objets = await objetsVisibles();
  let parId = new Map(objets.map((o) => [o.id, o]));
  let filtres = lireFiltres(CLE_FILTRES, {});
  let recherche = '';

  conteneur.innerHTML = `
    <div class="gr">
      <div class="gr-barre">
        <label class="gr-recherche">${svg('recherche')}<input type="search" id="gr-recherche" aria-label="Rechercher une tenue" placeholder="Rechercher" enterkeyhint="search"></label>
        <button type="button" class="gr-bouton-filtres" id="gr-ouvrir-filtres" aria-label="Filtres">${svg('filtre')}<b id="gr-nb-filtres"></b></button>
      </div>
      <div class="gr-actifs" id="gr-actifs"></div>
      <ul class="gr-grille" id="gr-grille"></ul>
      <button type="button" class="gr-plus" id="gr-ajouter" aria-label="Nouvelle tenue">${svg('plus')}</button>
    </div>`;

  const dlgTenue = preparerFenetre('gr-dlg-tenue');
  const dlgFiltres = preparerFenetre('gr-dlg-filtres');

  const { photo, vider } = cachePhotos();
  const ctx = () => ({ objets, photo, svg });
  // pièces encore présentes dans le dressing
  const piecesDe = (t) => (t.pieces ?? []).map((id) => parId.get(id)).filter(Boolean);

  async function dessinerGrille() {
    const liste = tenues.filter((t) => passeFiltres(t, filtres) && (!recherche || (t.intitule ?? '').toLowerCase().includes(recherche.toLowerCase())))
      .sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0));
    const grille = conteneur.querySelector('#gr-grille');
    if (!tenues.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Aucune tenue pour l’instant.</p><button type="button" class="gr-pilule" data-ajouter>Créer une tenue</button></li>`;
    } else if (!liste.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Aucune tenue avec ces filtres.</p><button type="button" class="gr-pilule gr-pilule-claire" data-tout>Tout afficher</button></li>`;
    } else {
      const cartes = await Promise.all(liste.map(async (t) => {
        const pieces = piecesDe(t);
        return `<li><button type="button" class="gr-carte" data-id="${t.id}">
          ${await mosaique(ctx(), pieces)}
          <span class="gr-infos"><b>${echapper(t.intitule)}</b><span>${pieces.length} pièce${pieces.length > 1 ? 's' : ''}</span>
          ${t.statut ? `<span class="gr-etiquette" data-statut="${STATUTS_TENUE.indexOf(t.statut)}">${echapper(t.statut)}</span>` : ''}</span>
        </button></li>`;
      }));
      grille.innerHTML = cartes.join('');
    }
    const actifs = Object.entries(filtres).flatMap(([cle, vals]) => (vals ?? []).map((v) => [cle, v]));
    conteneur.querySelector('#gr-nb-filtres').textContent = actifs.length || '';
    conteneur.querySelector('#gr-actifs').innerHTML = actifs.map(([cle, v]) =>
      `<button type="button" class="gr-actif" data-cle="${cle}" data-valeur="${echapper(v)}" aria-label="Retirer le filtre ${echapper(v)}">${echapper(v)}<span aria-hidden="true">×</span></button>`).join('');
  }

  // ---------- fiche d'une tenue ----------
  function ouvrirTenue(tenue) {
    const t = tenue ?? { id: nouvelId(), nature: 'tenue', statut: STATUTS_TENUE[0], pieces: [], saisons: [], occasions: [] };
    const nouvelle = !tenue;
    const choix = piecesDe(t).map((p) => p.id);
    dlgTenue.setAttribute('aria-labelledby', 'gr-titre-tenue');
    dlgTenue.innerHTML = `
      <form method="dialog" class="gr-form">
        <h1 id="gr-titre-tenue">${nouvelle ? 'Nouvelle tenue' : 'Modifier la tenue'}</h1>
        <label class="gr-champ">Intitulé<input name="intitule" required autocomplete="off" value="${echapper(t.intitule)}"></label>
        ${htmlChampPieces(svg)}
        ${nouvelle ? '' : `<button type="button" class="gr-pilule gr-pilule-claire" id="gr-planifier">${svg('planning')}<span>Planifier</span></button>`}
        <fieldset class="gr-groupe"><legend>Statut</legend>${puces('statut', STATUTS_TENUE, [t.statut], { type: 'radio' })}</fieldset>
        <fieldset class="gr-groupe"><legend>Saisons</legend>${puces('saisons', SAISONS, t.saisons)}</fieldset>
        <fieldset class="gr-groupe"><legend>Occasions</legend>${puces('occasions', OCCASIONS, t.occasions)}</fieldset>
        <div class="gr-actions">
          ${nouvelle ? '' : '<button type="button" class="gr-pilule gr-danger" id="gr-supprimer">Supprimer</button>'}
          <span></span>
          <button type="button" class="gr-pilule gr-pilule-claire" id="gr-annuler">Annuler</button>
          <button type="submit" class="gr-pilule">Enregistrer</button>
        </div>
      </form>`;

    const champ = champPieces(ctx(), dlgTenue, parId, choix);
    dlgTenue.querySelector('#gr-planifier')?.addEventListener('click', async () => {
      const demain = new Date(Date.now() + 864e5); demain.setMinutes(demain.getMinutes() - demain.getTimezoneOffset());
      (await import('./tenue-du-jour.js')).ouvrirTenueDuJour(svg, { date: demain.toISOString().slice(0, 10), tenue: t.id });
    });
    dlgTenue.querySelector('#gr-annuler').addEventListener('click', () => dlgTenue.close());
    dlgTenue.querySelector('#gr-supprimer')?.addEventListener('click', async () => {
      await supprimerObjet(t.id); tenues = tenues.filter((x) => x.id !== t.id);
      dlgTenue.close(); dessinerGrille();
    });
    dlgTenue.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const fiche = {
        ...t, intitule: d.get('intitule').trim(), statut: d.get('statut'), pieces: champ.ids(),
        saisons: d.getAll('saisons'), occasions: d.getAll('occasions'), cree: t.cree ?? Date.now(), modifie: Date.now(),
      };
      await enregistrerObjet(fiche);
      tenues = nouvelle ? [...tenues, fiche] : tenues.map((x) => (x.id === t.id ? fiche : x));
      dlgTenue.close(); dessinerGrille();
    });
    dlgTenue.showModal();
    if (nouvelle) dlgTenue.querySelector('[name=intitule]').focus();
  }

  // ---------- filtres ----------
  function ouvrirFiltres() {
    const valeurs = { statut: STATUTS_TENUE, saisons: SAISONS, occasions: OCCASIONS };
    dlgFiltres.setAttribute('aria-labelledby', 'gr-titre-filtres');
    dlgFiltres.innerHTML = `
      <form method="dialog" class="gr-form">
        <h1 id="gr-titre-filtres">Filtres</h1>
        ${GROUPES.map(([cle, titre]) => `<fieldset class="gr-groupe"><legend>${titre}</legend>${puces(cle, valeurs[cle], filtres[cle] ?? [])}</fieldset>`).join('')}
        <div class="gr-actions">
          <button type="button" class="gr-pilule gr-pilule-claire" id="gr-effacer">Tout effacer</button>
          <span></span>
          <button type="submit" class="gr-pilule">Afficher</button>
        </div>
      </form>`;
    dlgFiltres.querySelector('#gr-effacer').addEventListener('click', () => dlgFiltres.querySelectorAll('input').forEach((i) => { i.checked = false; }));
    dlgFiltres.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      filtres = Object.fromEntries(GROUPES.map(([cle]) => [cle, d.getAll(cle)]).filter(([, v]) => v.length));
      garderFiltres(CLE_FILTRES, filtres); dlgFiltres.close(); dessinerGrille();
    });
    dlgFiltres.showModal();
  }

  // ---------- événements ----------
  conteneur.querySelector('#gr-recherche').addEventListener('input', (e) => { recherche = e.target.value.trim(); dessinerGrille(); });
  conteneur.querySelector('#gr-ouvrir-filtres').addEventListener('click', ouvrirFiltres);
  conteneur.querySelector('#gr-ajouter').addEventListener('click', () => ouvrirTenue(null));
  const ecran = conteneur.querySelector('.gr');   // écouteurs sur l'écran, pas sur le conteneur partagé par les onglets
  ecran.addEventListener('click', (e) => {
    const carte = e.target.closest('.gr-carte'); if (carte) return ouvrirTenue(tenues.find((t) => t.id === carte.dataset.id));
    if (e.target.closest('[data-ajouter]')) return ouvrirTenue(null);
    if (e.target.closest('[data-tout]')) { filtres = {}; garderFiltres(CLE_FILTRES, filtres); return dessinerGrille(); }
    const actif = e.target.closest('.gr-actif');
    if (actif) {
      const { cle, valeur } = actif.dataset;
      filtres[cle] = (filtres[cle] ?? []).filter((v) => v !== valeur);
      if (!filtres[cle].length) delete filtres[cle];
      garderFiltres(CLE_FILTRES, filtres); dessinerGrille();
    }
  });
  const rafraichir = async () => {
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    tenues = await tenuesVisibles(); objets = await objetsVisibles(); parId = new Map(objets.map((o) => [o.id, o]));
    vider(); dessinerGrille();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessinerGrille();
}
