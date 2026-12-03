// Garde-robe › Tenues : une tenue = un ensemble de pièces du dressing, avec ses saisons, ses occasions et un statut.
import { SAISONS, OCCASIONS, STATUTS_TENUE } from './listes.js';
import { echapper, puces, preparerFenetre, lireFiltres, garderFiltres, passeFiltres } from './commun.js';
import { objetsVisibles, tenuesVisibles, enregistrerObjet, supprimerObjet, lirePhoto, nouvelId } from './donnees.js';

const CLE_FILTRES = 'reves-tenues-filtres';
const GROUPES = [['statut', 'Statut'], ['saisons', 'Saison'], ['occasions', 'Occasion']];

export async function afficherTenues(conteneur, svg) {
  let tenues = await tenuesVisibles();
  let objets = await objetsVisibles();
  let parId = new Map(objets.map((o) => [o.id, o]));
  let filtres = lireFiltres(CLE_FILTRES, {});
  let recherche = '';
  const urls = new Map();   // photos affichées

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
  const dlgPieces = preparerFenetre('gr-dlg-pieces');
  const dlgFiltres = preparerFenetre('gr-dlg-filtres');

  async function photo(id) {
    if (!urls.has(id)) { const p = await lirePhoto(id); urls.set(id, p ? URL.createObjectURL(p) : ''); }
    return urls.get(id);
  }
  // pièces encore présentes dans le dressing
  const piecesDe = (t) => (t.pieces ?? []).map((id) => parId.get(id)).filter(Boolean);

  // mosaïque de 1 à 4 photos
  async function mosaique(pieces) {
    const quatre = pieces.slice(0, 4);
    if (!quatre.length) return `<span class="gr-photo">${svg('tenue')}</span>`;
    const cases = await Promise.all(quatre.map(async (p) => {
      const u = await photo(p.id);
      return `<span>${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>`;
    }));
    return `<span class="gr-photo gr-mosaique" data-n="${quatre.length}">${cases.join('')}</span>`;
  }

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
          ${await mosaique(pieces)}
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
    let choix = piecesDe(t).map((p) => p.id);
    dlgTenue.setAttribute('aria-labelledby', 'gr-titre-tenue');
    dlgTenue.innerHTML = `
      <form method="dialog" class="gr-form">
        <h1 id="gr-titre-tenue">${nouvelle ? 'Nouvelle tenue' : 'Modifier la tenue'}</h1>
        <label class="gr-champ">Intitulé<input name="intitule" required autocomplete="off" value="${echapper(t.intitule)}"></label>
        <fieldset class="gr-groupe"><legend>Pièces</legend>
          <ul class="gr-pieces" id="gr-pieces"></ul>
          <button type="button" class="gr-pilule gr-pilule-claire" id="gr-choisir">${svg('dressing')}<span>Choisir les pièces</span></button>
        </fieldset>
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

    async function dessinerPieces() {
      const ul = dlgTenue.querySelector('#gr-pieces');
      const items = await Promise.all(choix.map(async (id) => {
        const p = parId.get(id); const u = await photo(id);
        return `<li><span class="gr-photo">${u ? `<img src="${u}" alt="">` : svg('garderobe')}</span><span>${echapper(p.intitule)}</span>
          <button type="button" class="gr-retirer" data-retirer="${id}" aria-label="Retirer ${echapper(p.intitule)}">×</button></li>`;
      }));
      ul.innerHTML = items.join('');
      dlgTenue.querySelector('#gr-choisir span').textContent = choix.length ? 'Changer les pièces' : 'Choisir les pièces';
    }
    dessinerPieces();
    dlgTenue.querySelector('#gr-pieces').addEventListener('click', (e) => {
      const b = e.target.closest('[data-retirer]'); if (!b) return;
      choix = choix.filter((id) => id !== b.dataset.retirer); dessinerPieces();
    });
    dlgTenue.querySelector('#gr-choisir').addEventListener('click', () => choisirPieces(choix, (nouveau) => { choix = nouveau; dessinerPieces(); }));
    dlgTenue.querySelector('#gr-annuler').addEventListener('click', () => dlgTenue.close());
    dlgTenue.querySelector('#gr-supprimer')?.addEventListener('click', async () => {
      await supprimerObjet(t.id); tenues = tenues.filter((x) => x.id !== t.id);
      dlgTenue.close(); dessinerGrille();
    });
    dlgTenue.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const fiche = {
        ...t, intitule: d.get('intitule').trim(), statut: d.get('statut'), pieces: choix,
        saisons: d.getAll('saisons'), occasions: d.getAll('occasions'), cree: t.cree ?? Date.now(), modifie: Date.now(),
      };
      await enregistrerObjet(fiche);
      tenues = nouvelle ? [...tenues, fiche] : tenues.map((x) => (x.id === t.id ? fiche : x));
      dlgTenue.close(); dessinerGrille();
    });
    dlgTenue.showModal();
    if (nouvelle) dlgTenue.querySelector('[name=intitule]').focus();
  }

  // ---------- choix des pièces (pièces au Dressing, plus celles déjà choisies) ----------
  function choisirPieces(dejaChoisies, valider) {
    const choisies = new Set(dejaChoisies);
    const possibles = objets.filter((o) => o.statut === 'Dressing' || choisies.has(o.id))
      .sort((a, b) => (a.categorie ?? '').localeCompare(b.categorie ?? '', 'fr') || (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
    dlgPieces.setAttribute('aria-labelledby', 'gr-titre-pieces');
    dlgPieces.innerHTML = `
      <form method="dialog" class="gr-form">
        <h1 id="gr-titre-pieces">Pièces</h1>
        <label class="gr-recherche gr-recherche-fenetre">${svg('recherche')}<input type="search" id="gr-chercher-piece" aria-label="Rechercher une pièce" placeholder="Rechercher" enterkeyhint="search"></label>
        <ul class="gr-grille gr-choix" id="gr-choix"></ul>
        <div class="gr-actions">
          <b class="gr-compte" id="gr-compte"></b>
          <span></span>
          <button type="button" class="gr-pilule gr-pilule-claire" id="gr-annuler-pieces">Annuler</button>
          <button type="submit" class="gr-pilule">Valider</button>
        </div>
      </form>`;
    const compter = () => { dlgPieces.querySelector('#gr-compte').textContent = `${choisies.size} choisie${choisies.size > 1 ? 's' : ''}`; };
    async function dessiner(filtre = '') {
      const f = filtre.toLowerCase();
      const liste = possibles.filter((o) => !f || [o.intitule, o.marque, o.categorie, ...(o.couleurs ?? [])].join(' ').toLowerCase().includes(f));
      const cartes = await Promise.all(liste.map(async (o) => {
        const u = await photo(o.id);
        return `<li><label class="gr-carte gr-carte-choix"><input type="checkbox" value="${o.id}" ${choisies.has(o.id) ? 'checked' : ''}>
          <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
          <span class="gr-infos"><b>${echapper(o.intitule)}</b>${o.categorie ? `<span>${echapper(o.categorie)}</span>` : ''}</span></label></li>`;
      }));
      dlgPieces.querySelector('#gr-choix').innerHTML = cartes.join('') || '<li class="gr-vide"><p>Aucune pièce.</p></li>';
    }
    dlgPieces.querySelector('#gr-choix').addEventListener('change', (e) => {
      if (e.target.checked) choisies.add(e.target.value); else choisies.delete(e.target.value);
      compter();
    });
    dlgPieces.querySelector('#gr-chercher-piece').addEventListener('input', (e) => dessiner(e.target.value.trim()));
    dlgPieces.querySelector('#gr-annuler-pieces').addEventListener('click', () => dlgPieces.close());
    dlgPieces.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      // garder l'ordre déjà choisi, puis les nouvelles
      valider([...dejaChoisies.filter((id) => choisies.has(id)), ...[...choisies].filter((id) => !dejaChoisies.includes(id))]);
      dlgPieces.close();
    });
    compter(); dessiner();
    dlgPieces.showModal();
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
    for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); dessinerGrille();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessinerGrille();
}
