// Garde-robe › Dressing : l'inventaire (une fiche par objet), avec recherche et filtres poussés.
import { TYPES, STATUTS, CATEGORIES, COULEURS, SAISONS, OCCASIONS, MARQUES } from './listes.js';
import { objetsVisibles, enregistrerObjet, supprimerObjet, lirePhoto, enregistrerPhoto, nouvelId, reduirePhoto } from './donnees.js';

const CLE_FILTRES = 'reves-dressing-filtres';
const FILTRES_DEFAUT = { statut: ['Dressing'] };
// groupes de filtres : clé dans l'objet -> titre affiché
const GROUPES = [['statut', 'Statut'], ['type', 'Type'], ['categorie', 'Catégorie'], ['couleurs', 'Couleur'], ['saisons', 'Saison'],
  ['occasions', 'Occasion'], ['marque', 'Marque'], ['offertPar', 'Offert par']];

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function lireFiltres() {
  try { return JSON.parse(localStorage.getItem(CLE_FILTRES)) ?? structuredClone(FILTRES_DEFAUT); } catch { return structuredClone(FILTRES_DEFAUT); }
}
function garderFiltres(f) { try { localStorage.setItem(CLE_FILTRES, JSON.stringify(f)); } catch { /* préférence non gardée */ } }

function correspond(objet, filtres, recherche) {
  for (const [cle, valeurs] of Object.entries(filtres)) {
    if (!valeurs?.length) continue;
    const v = objet[cle];
    if (Array.isArray(v) ? !v.some((x) => valeurs.includes(x)) : !valeurs.includes(v)) return false;
  }
  if (recherche) {
    const texte = [objet.intitule, objet.marque, objet.offertPar, objet.categorie, ...(objet.couleurs ?? [])].join(' ').toLowerCase();
    if (!texte.includes(recherche.toLowerCase())) return false;
  }
  return true;
}

// Puces cochables (cases à cocher ou boutons radio stylés en pilule)
function puces(nom, options, choisis = [], { type = 'checkbox', pastilles = false } = {}) {
  return `<div class="gr-puces" role="group">${options.map((o) => `
    <label class="gr-puce"><input type="${type}" name="${nom}" value="${echapper(o)}" ${choisis.includes(o) ? 'checked' : ''}>
      ${pastilles ? `<i class="gr-pastille" style="--c:${COULEURS[o]}"></i>` : ''}<span>${echapper(o)}</span></label>`).join('')}</div>`;
}

export async function afficherDressing(conteneur, svg) {
  let objets = await objetsVisibles();
  let filtres = lireFiltres();
  let recherche = '';
  const urls = new Map();   // photos affichées

  conteneur.innerHTML = `
    <div class="gr">
      <div class="gr-barre">
        <label class="gr-recherche">${svg('recherche')}<input type="search" id="gr-recherche" aria-label="Rechercher dans le dressing" placeholder="Rechercher" enterkeyhint="search"></label>
        <button type="button" class="gr-bouton-filtres" id="gr-ouvrir-filtres" aria-label="Filtres">${svg('filtre')}<b id="gr-nb-filtres"></b></button>
      </div>
      <div class="gr-actifs" id="gr-actifs"></div>
      <ul class="gr-grille" id="gr-grille"></ul>
      <button type="button" class="gr-plus" id="gr-ajouter" aria-label="Ajouter un objet">${svg('plus')}</button>
    </div>`;

  const dlgObjet = preparerFenetre('gr-dlg-objet');
  const dlgFiltres = preparerFenetre('gr-dlg-filtres');

  async function vignette(o) {
    if (!urls.has(o.id)) { const p = await lirePhoto(o.id); urls.set(o.id, p ? URL.createObjectURL(p) : ''); }
    return urls.get(o.id);
  }

  async function dessinerGrille() {
    const liste = objets.filter((o) => correspond(o, filtres, recherche)).sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0));
    const grille = conteneur.querySelector('#gr-grille');
    if (!objets.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Ton dressing est vide.</p><button type="button" class="gr-pilule" data-ajouter>Ajouter un objet</button></li>`;
    } else if (!liste.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Aucun objet avec ces filtres.</p><button type="button" class="gr-pilule gr-pilule-claire" data-tout>Tout afficher</button></li>`;
    } else {
      const cartes = await Promise.all(liste.map(async (o) => {
        const photo = await vignette(o);
        return `<li><button type="button" class="gr-carte" data-id="${o.id}">
          <span class="gr-photo">${photo ? `<img src="${photo}" alt="" loading="lazy">` : svg('garderobe')}</span>
          <span class="gr-infos"><b>${echapper(o.intitule)}</b>${o.marque ? `<span>${echapper(o.marque)}</span>` : ''}
          <span class="gr-couleurs">${(o.couleurs ?? []).map((c) => `<i class="gr-pastille" style="--c:${COULEURS[c] ?? '#ccc'}" title="${echapper(c)}"></i>`).join('')}</span></span>
        </button></li>`;
      }));
      grille.innerHTML = cartes.join('');
    }
    // filtres actifs en puces (un toucher les retire)
    const actifs = Object.entries(filtres).flatMap(([cle, vals]) => (vals ?? []).map((v) => [cle, v]));
    conteneur.querySelector('#gr-nb-filtres').textContent = actifs.length || '';
    conteneur.querySelector('#gr-actifs').innerHTML = actifs.map(([cle, v]) =>
      `<button type="button" class="gr-actif" data-cle="${cle}" data-valeur="${echapper(v)}" aria-label="Retirer le filtre ${echapper(v)}">${echapper(v)}<span aria-hidden="true">×</span></button>`).join('');
  }

  // ---------- fiche d'un objet ----------
  function ouvrirObjet(objet) {
    const o = objet ?? { id: nouvelId(), type: 'Vêtement', statut: 'Dressing', couleurs: [], saisons: [], occasions: [] };
    const nouveau = !objet;
    let photo = null;   // nouvelle photo choisie (Blob), ou 'retirer'
    const offerts = [...new Set(objets.map((x) => x.offertPar).filter(Boolean))];
    const marques = [...new Set([...MARQUES, ...objets.map((x) => x.marque).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'fr'));
    dlgObjet.innerHTML = `
      <form method="dialog" class="gr-form">
        <h1 id="gr-titre-objet">${nouveau ? 'Nouvel objet' : 'Modifier'}</h1>
        <div class="gr-zone-photo">
          <span class="gr-photo grande" id="gr-apercu">${svg('garderobe')}</span>
          <label class="gr-pilule gr-pilule-claire">${svg('photo')}<span id="gr-texte-photo">Ajouter une photo</span><input type="file" accept="image/*" id="gr-fichier" hidden></label>
          <button type="button" class="gr-lien" id="gr-retirer-photo" hidden>Retirer la photo</button>
        </div>
        <label class="gr-champ">Intitulé<input name="intitule" required autocomplete="off" value="${echapper(o.intitule)}"></label>
        <fieldset class="gr-groupe"><legend>Type</legend>${puces('type', TYPES, [o.type], { type: 'radio' })}</fieldset>
        <div class="gr-deux">
          <label class="gr-champ">Catégorie<select name="categorie"><option value=""></option>${CATEGORIES.map((c) => `<option ${o.categorie === c ? 'selected' : ''}>${echapper(c)}</option>`).join('')}</select></label>
          <label class="gr-champ">Statut<select name="statut">${STATUTS.map((s) => `<option ${o.statut === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        </div>
        <fieldset class="gr-groupe"><legend>Couleurs</legend>${puces('couleurs', Object.keys(COULEURS), o.couleurs, { pastilles: true })}</fieldset>
        <fieldset class="gr-groupe"><legend>Saisons</legend>${puces('saisons', SAISONS, o.saisons)}</fieldset>
        <fieldset class="gr-groupe"><legend>Occasions</legend>${puces('occasions', OCCASIONS, o.occasions)}</fieldset>
        <div class="gr-deux">
          <label class="gr-champ">Marque<input name="marque" list="gr-marques" autocomplete="off" value="${echapper(o.marque)}"></label>
          <label class="gr-champ">Taille<input name="taille" autocomplete="off" value="${echapper(o.taille)}"></label>
        </div>
        <div class="gr-deux">
          <label class="gr-champ">Prix (€)<input name="prix" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prix ?? ''}"></label>
          <label class="gr-champ">Prix suggéré (€)<input name="prixSuggere" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prixSuggere ?? ''}"></label>
        </div>
        <label class="gr-champ">Offert par<input name="offertPar" list="gr-offerts" autocomplete="off" value="${echapper(o.offertPar)}"></label>
        <label class="gr-champ">Lien<input name="lien" type="url" inputmode="url" autocomplete="off" value="${echapper(o.lien)}"></label>
        <datalist id="gr-marques">${marques.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
        <datalist id="gr-offerts">${offerts.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
        <div class="gr-actions">
          ${nouveau ? '' : '<button type="button" class="gr-pilule gr-danger" id="gr-supprimer">Supprimer</button>'}
          <span></span>
          <button type="button" class="gr-pilule gr-pilule-claire" id="gr-annuler">Annuler</button>
          <button type="submit" class="gr-pilule" value="enregistrer">Enregistrer</button>
        </div>
      </form>`;
    dlgObjet.setAttribute('aria-labelledby', 'gr-titre-objet');
    const apercu = dlgObjet.querySelector('#gr-apercu');
    const montrerPhoto = (url) => {
      apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('garderobe');
      dlgObjet.querySelector('#gr-texte-photo').textContent = url ? 'Changer la photo' : 'Ajouter une photo';
      dlgObjet.querySelector('#gr-retirer-photo').hidden = !url;
    };
    vignette(o).then((u) => { if (!nouveau && u) montrerPhoto(u); });
    dlgObjet.querySelector('#gr-fichier').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      photo = await reduirePhoto(f); montrerPhoto(URL.createObjectURL(photo));
    });
    dlgObjet.querySelector('#gr-retirer-photo').addEventListener('click', () => { photo = 'retirer'; montrerPhoto(''); });
    dlgObjet.querySelector('#gr-annuler').addEventListener('click', () => dlgObjet.close());
    dlgObjet.querySelector('#gr-supprimer')?.addEventListener('click', async () => {
      await supprimerObjet(o.id); objets = objets.filter((x) => x.id !== o.id); urls.delete(o.id);
      dlgObjet.close(); dessinerGrille();
    });
    dlgObjet.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const nombre = (k) => (d.get(k) === '' ? null : Number(d.get(k)));
      const fiche = {
        ...o, intitule: d.get('intitule').trim(), type: d.get('type'), categorie: d.get('categorie'), statut: d.get('statut'),
        couleurs: d.getAll('couleurs'), saisons: d.getAll('saisons'), occasions: d.getAll('occasions'),
        marque: d.get('marque').trim(), taille: d.get('taille').trim(), prix: nombre('prix'), prixSuggere: nombre('prixSuggere'),
        offertPar: d.get('offertPar').trim(), lien: d.get('lien').trim(), cree: o.cree ?? Date.now(), modifie: Date.now(),
        ...(photo ? { photoMaj: Date.now() } : {}),
      };
      if (photo === 'retirer') { await enregistrerPhoto(o.id, null); urls.delete(o.id); }
      else if (photo) { await enregistrerPhoto(o.id, photo); urls.delete(o.id); }
      await enregistrerObjet(fiche);
      objets = nouveau ? [...objets, fiche] : objets.map((x) => (x.id === o.id ? fiche : x));
      dlgObjet.close(); dessinerGrille();
    });
    dlgObjet.showModal();
    if (nouveau) dlgObjet.querySelector('[name=intitule]').focus();
  }

  // ---------- filtres ----------
  function ouvrirFiltres() {
    const valeurs = {
      statut: STATUTS, type: TYPES, categorie: CATEGORIES.filter((c) => objets.some((o) => o.categorie === c)),
      couleurs: Object.keys(COULEURS).filter((c) => objets.some((o) => o.couleurs?.includes(c))),
      saisons: SAISONS, occasions: OCCASIONS,
      marque: [...new Set(objets.map((o) => o.marque).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')),
      offertPar: [...new Set(objets.map((o) => o.offertPar).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')),
    };
    dlgFiltres.setAttribute('aria-labelledby', 'gr-titre-filtres');
    dlgFiltres.innerHTML = `
      <form method="dialog" class="gr-form">
        <h1 id="gr-titre-filtres">Filtres</h1>
        ${GROUPES.filter(([cle]) => valeurs[cle].length).map(([cle, titre]) => `<fieldset class="gr-groupe"><legend>${titre}</legend>${puces(cle, valeurs[cle], filtres[cle] ?? [], { pastilles: cle === 'couleurs' })}</fieldset>`).join('')}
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
      garderFiltres(filtres); dlgFiltres.close(); dessinerGrille();
    });
    dlgFiltres.showModal();
  }

  // ---------- événements ----------
  conteneur.querySelector('#gr-recherche').addEventListener('input', (e) => { recherche = e.target.value.trim(); dessinerGrille(); });
  conteneur.querySelector('#gr-ouvrir-filtres').addEventListener('click', ouvrirFiltres);
  conteneur.querySelector('#gr-ajouter').addEventListener('click', () => ouvrirObjet(null));
  conteneur.addEventListener('click', (e) => {
    const carte = e.target.closest('.gr-carte'); if (carte) return ouvrirObjet(objets.find((o) => o.id === carte.dataset.id));
    if (e.target.closest('[data-ajouter]')) return ouvrirObjet(null);
    if (e.target.closest('[data-tout]')) { filtres = {}; garderFiltres(filtres); return dessinerGrille(); }
    const actif = e.target.closest('.gr-actif');
    if (actif) {
      const { cle, valeur } = actif.dataset;
      filtres[cle] = (filtres[cle] ?? []).filter((v) => v !== valeur);
      if (!filtres[cle].length) delete filtres[cle];
      garderFiltres(filtres); dessinerGrille();
    }
  });
  // après une synchronisation qui a rapporté des changements de l'autre appareil
  const rafraichir = async () => {
    if (!conteneur.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    objets = await objetsVisibles(); for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); dessinerGrille();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessinerGrille();
}

function preparerFenetre(id) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'gr-fenetre'; d.setAttribute('closedby', 'any'); document.body.appendChild(d); }
  return d;
}
