// Garde-robe › Dressing : l'inventaire (une fiche par objet), avec recherche et filtres poussés.
// N'affiche que ce qui est au dressing (statuts « Dressing » et « À rajuster ») ; les envies sont dans Wishlist, les ventes dans Vente.
const AU_DRESSING = ['Dressing', 'À rajuster'];
import { nomsDonneurs } from '../relations/donneurs.js';
import { palettesDe, NOMS_PALETTES } from './palettes.js';
import { TEINTES_SAISON, TYPES, CATEGORIES, COULEURS, FAMILLES, SAISONS, OCCASIONS, familleDe, nuancesRangees, LINGE, lingeDe, aDuLinge } from './listes.js';
import { echapper, puces, preparerFenetre, lireFiltres as lire, garderFiltres as garder, passeFiltres, plat, informer, annulable } from './commun.js';
import { objetsVisibles, lirePhoto, tenuesVisibles, journalVisible } from './donnees.js';
import { proposer } from './propositions.js';
import { lireVie } from './vie.js';
import { ranger } from './pieces.js';
import { tempsDuJour, icone as iconeTemps, ouvrirVille, maVille } from './ville.js';
import { capsulesVisibles, capsulesDe, rangerEnCapsule } from './capsules.js';
import { ouvrirFicheObjet } from './fiche-objet.js';
import { remettreFonds } from './fond.js';
import { ficheDemandee } from './cible.js';

const CLE_FILTRES = 'reves-dressing-filtres';
const lireFiltres = () => { const f = lire(CLE_FILTRES, {}); delete f.statut; return f; };
const CLE_TRI = 'reves-dressing-tri';   // « recent » : les derniers ajoutés d'abord, sans catégories
const garderFiltres = (f) => garder(CLE_FILTRES, f);
// groupes de filtres : clé dans l'objet -> titre affiché
const GROUPES = [['type', 'Type'], ['categorie', 'Catégorie'], ['familles', 'Couleur'], ['couleurs', 'Nuance'], ['saisons', 'Saison'],
  ['occasions', 'Occasion'], ['linge', 'Linge'], ['palettes', 'Palette'], ['capsules', 'Capsule'], ['marque', 'Marque'], ['offertPar', 'Offert par']];

function correspond(objet, filtres, recherche, capsules = []) {
  // familles de couleurs (Rose, Vert…) déduites des nuances de l'objet
  if (!passeFiltres({ ...objet, familles: (objet.couleurs ?? []).map(familleDe), palettes: palettesDe(objet), offertPar: nomsDonneurs(objet), capsules: capsulesDe(capsules, objet.id), linge: aDuLinge(objet.type, objet.categorie) ? lingeDe(objet) : null }, filtres)) return false;
  if (recherche) {
    const texte = [objet.intitule, objet.marque, objet.offertPar, objet.categorie, objet.taille, ...(objet.couleurs ?? []), ...(objet.saisons ?? []), ...(objet.occasions ?? [])].join(' ');
    if (!plat(texte).includes(plat(recherche))) return false;
  }
  return true;
}

export async function afficherDressing(conteneur, svg) {
  const auDressing = async () => (await objetsVisibles()).filter((o) => AU_DRESSING.includes(o.statut));
  await remettreFonds();
  let objets = await auDressing(), capsules = await capsulesVisibles();
  let filtres = lireFiltres();
  let recherche = '', recent = localStorage.getItem(CLE_TRI) === 'recent';
  let selection = null;   // mode « Créer une tenue » : pièces choisies
  const urls = new Map();   // photos affichées

  conteneur.innerHTML = `
    <div class="gr">
      <div class="gr-barre">
        <label class="gr-recherche">${svg('recherche')}<input type="search" id="gr-recherche" aria-label="Rechercher dans le dressing" placeholder="Chercher" enterkeyhint="search"></label>
        <button type="button" class="gr-bouton-filtres gr-bouton-plein" id="gr-tenue-du-jour" aria-label="Tenue du jour" title="Tenue du jour">${svg('jour')}</button>
        <button type="button" class="gr-bouton-filtres" id="gr-creer-tenue" aria-label="Créer une tenue" title="Créer une tenue">${svg('tenue')}</button>
        <button type="button" class="gr-bouton-filtres" id="gr-tri" aria-label="Récents d’abord" title="Récents d’abord" aria-pressed="${recent}">${svg('recent')}</button>
        <button type="button" class="gr-bouton-filtres" id="gr-ouvrir-filtres" aria-label="Filtres">${svg('filtre')}<b id="gr-nb-filtres"></b></button>
      </div>
      <section class="gr-propositions" id="gr-propositions" hidden></section>
      <div class="gr-actifs" id="gr-actifs"></div>
      <ul class="gr-grille" id="gr-grille"></ul>
      <button type="button" class="gr-plus" id="gr-ajouter" aria-label="Ajouter un objet">${svg('plus')}</button>
      <div class="gr-barre-selection" id="gr-barre-selection" hidden>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-annuler-selection" aria-label="Annuler">${svg('fermer')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-capsule-selection" aria-label="Ranger dans une capsule" title="Ranger dans une capsule">${svg('valise')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-fusionner" aria-label="Fusionner" title="Fusionner">${svg('fusion')}</button>
        <button type="button" class="gr-pilule" id="gr-valider-selection" aria-label="Créer la tenue" title="Créer la tenue" disabled>${svg('tenue')}<b></b></button>
      </div>
    </div>`;

  const dlgFiltres = preparerFenetre('gr-dlg-filtres');

  async function vignette(o) {
    if (!urls.has(o.id)) { const p = await lirePhoto(o.id); urls.set(o.id, p ? URL.createObjectURL(p) : ''); }
    return urls.get(o.id);
  }

  // tenues proposées à l'ouverture : tant que la tenue du jour n'est pas notée, sans recherche, filtre ni sélection
  let decalage = 0, propositions = [];
  async function dessinerPropositions() {
    const zone = conteneur.querySelector('#gr-propositions'); if (!zone) return;
    const { aujourdhui } = await import('./tenue-du-jour.js');
    const [tenues, journal, vie, temps] = await Promise.all([tenuesVisibles(), journalVisible(), lireVie(), tempsDuJour()]);
    const note = journal.some((j) => j.date === aujourdhui() && j.pieces?.length);
    propositions = note || recherche || selection || Object.keys(filtres).length ? [] : proposer({ objets, tenues, vie, decalage, temps });
    zone.hidden = !propositions.length;
    if (!propositions.length) { zone.innerHTML = ''; return; }
    const parId = new Map(objets.map((o) => [o.id, o]));
    // une carte par tenue : son nom, ses pièces dans l'ordre haut, bas, chaussures, accessoires (photo + nom), et « Je la porte »
    const cartes = await Promise.all(propositions.map(async (p, i) => {
      const { principaux, accessoires } = ranger(p.pieces.map((id) => parId.get(id)).filter(Boolean));
      const pieces = [...['haut', 'bas', 'chaussures'].map((r) => principaux[r]).filter(Boolean), ...accessoires];
      const lignes = await Promise.all(pieces.map(async (o) => { const u = await vignette(o);
        return `<span class="gr-prop-piece"><span class="gr-prop-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span><span>${echapper(o.intitule)}</span></span>`; }));
      return `<li><button type="button" class="gr-carte gr-proposition" data-proposition="${i}">
        <b class="gr-prop-titre">${echapper(p.nom || `Tenue ${i + 1}`)}</b>
        <span class="gr-prop-pieces">${lignes.join('')}</span>
        <span class="gr-prop-action">${svg('coche')}<span>Je la porte</span></span></button></li>`;
    }));
    zone.innerHTML = `<div class="gr-titre-groupe"><h2>Pour aujourd’hui</h2><button type="button" class="gr-icone gr-icone-discrete gr-temps" id="gr-temps" aria-label="${temps ? `${iconeTemps(temps)[1]}, ${Math.round(temps.max)} degrés à ${echapper(maVille().nom)}. Changer de ville` : 'Ma ville'}" title="${temps ? echapper(maVille().nom) : 'Ma ville'}">${svg(temps ? iconeTemps(temps)[0] : 'nuageSoleil')}${temps ? `<b>${Math.round(temps.max)}°</b>` : ''}</button>
      <button type="button" class="gr-icone gr-icone-discrete" id="gr-autres-propositions" aria-label="Autres propositions">${svg('synchro')}</button></div>
      <ul class="gr-defile">${cartes.join('')}</ul>`;
  }

  async function dessinerGrille() {
    dessinerPropositions();
    const liste = objets.filter((o) => correspond(o, filtres, recherche, capsules)).sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0) || (b.dateAchat ?? '').localeCompare(a.dateAchat ?? '')), vie = await lireVie();
    const grille = conteneur.querySelector('#gr-grille');
    if (!objets.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Ton dressing est vide.</p><button type="button" class="gr-pilule" data-ajouter>Ajouter un objet</button></li>`;
    } else if (!liste.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Aucun objet avec ces filtres.</p><button type="button" class="gr-pilule gr-pilule-claire" data-tout>Tout afficher</button></li>`;
    } else {
      await Promise.all(liste.map(vignette));   // toutes les photos d'un coup, pas l'une après l'autre
      const carte = async (o) => {
        const photo = await vignette(o);
        const nouveau = !vie.pieces.has(o.id) && !(o.type === 'Vêtement' && lingeDe(o) !== 'Propre');   // jamais porté : Nouveau
        const badges = `${nouveau ? '<span class="gr-etiquette gr-nouveau">Nouveau</span>' : ''}${o.statut === 'À rajuster' ? '<span class="gr-etiquette gr-a-rajuster">À rajuster</span>' : ''}${o.type === 'Vêtement' && lingeDe(o) !== 'Propre' ? `<span class="gr-etiquette gr-linge" data-linge="${LINGE.indexOf(lingeDe(o))}">${lingeDe(o)}</span>` : ''}`;
        return `<li><button type="button" class="gr-carte gr-carte-photo" data-id="${o.id}" ${selection ? `aria-pressed="${selection.has(o.id)}"` : ''}>
          <span class="gr-photo">${photo ? `<img src="${photo}" alt="" loading="lazy">` : svg('garderobe')}${badges ? `<span class="gr-badges">${badges}</span>` : ''}${palettesDe(o).length ? `<span class="gr-dans-palette" title="Dans ma palette : ${palettesDe(o).join(', ')}">${palettesDe(o).includes('Hiver') ? svg('flocon') : ''}${palettesDe(o).some((n) => n !== 'Hiver') ? svg('feuille') : ''}</span>` : ''}</span>
          <span class="gr-infos"><b>${echapper(o.intitule)}</b></span>
        </button></li>`;
      };
      // regroupé par catégorie, de la plus grande à la plus petite (à égalité : ordre de la liste, « Autres » en dernier)
      const groupes = [...CATEGORIES, ''].map((c) => [c, liste.filter((o) => (CATEGORIES.includes(o.categorie) ? o.categorie : '') === c)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);   // la plus grande catégorie d'abord
      // une ligne qui défile par catégorie
      const rangees = recent ? [`<li class="gr-rangee"><ul class="gr-defile">${(await Promise.all(liste.map(carte))).join('')}</ul></li>`] : await Promise.all(groupes.map(async ([cat, l]) => `<li class="gr-rangee">
        <div class="gr-titre-groupe"><h2>${echapper(cat || 'Autres')}</h2><span>${l.length}</span></div>
        <ul class="gr-defile">${(await Promise.all(l.map(carte))).join('')}</ul></li>`));
      grille.innerHTML = rangees.join('');
    }
    // filtres actifs en puces (un toucher les retire)
    const actifs = Object.entries(filtres).flatMap(([cle, vals]) => (vals ?? []).map((v) => [cle, v]));
    conteneur.querySelector('#gr-nb-filtres').textContent = actifs.length || '';
    conteneur.querySelector('#gr-actifs').innerHTML = (actifs.length || recherche ? `<b class="gr-nb-trouves" role="status">${liste.length}<span class="sr"> résultat${liste.length > 1 ? 's' : ''}</span></b>` : '') + actifs.map(([cle, v]) =>
      `<button type="button" class="gr-actif" data-cle="${cle}" data-valeur="${echapper(v)}"${cle === 'saisons' && TEINTES_SAISON[v] ? ` data-teinte style="--teinte:${TEINTES_SAISON[v]}"` : ''} aria-label="Retirer le filtre ${echapper(v)}">${echapper(v)}<span aria-hidden="true">×</span></button>`).join('');
  }

  // ---------- fiche d'un objet ----------
  const ouvrirObjet = (objet) => ouvrirFicheObjet({ svg, objets, vignette }, objet, {
    apres(fiche, nouveau) { urls.delete(fiche.id); objets = (nouveau ? [...objets, fiche] : objets.map((x) => (x.id === fiche.id ? fiche : x))).filter((x) => AU_DRESSING.includes(x.statut));
      if (nouveau) { recherche = conteneur.querySelector('#gr-recherche').value = ''; if (!correspond(fiche, filtres, '', capsules)) { filtres = {}; garderFiltres(filtres); } }   // la nouvelle pièce se voit tout de suite
      dessinerGrille(); },
    supprime(id) { objets = objets.filter((x) => x.id !== id); urls.delete(id); dessinerGrille(); },
  });

  // ---------- filtres ----------
  function ouvrirFiltres() {
    const valeurs = {
      type: TYPES.filter((t) => t === 'Vêtement' || objets.some((o) => o.type === t)), categorie: CATEGORIES.filter((c) => objets.some((o) => o.categorie === c)),
      familles: Object.keys(FAMILLES).filter((f) => objets.some((o) => o.couleurs?.some((c) => familleDe(c) === f))),
      couleurs: nuancesRangees().filter((c) => objets.some((o) => o.couleurs?.includes(c))),
      saisons: SAISONS, occasions: OCCASIONS, linge: LINGE, palettes: NOMS_PALETTES.filter((n) => objets.some((o) => palettesDe(o).includes(n))),
      capsules: capsules.map((c) => c.nom),
      marque: [...new Set(objets.map((o) => o.marque).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')),
      offertPar: [...new Set(objets.flatMap(nomsDonneurs))].sort((a, b) => a.localeCompare(b, 'fr')),
    };
    dlgFiltres.setAttribute('aria-labelledby', 'gr-titre-filtres');
    dlgFiltres.innerHTML = `
      <form method="dialog" class="gr-form">
        <div class="gr-entete"><h1 id="gr-titre-filtres">Filtres</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        ${GROUPES.filter(([cle]) => valeurs[cle].length).map(([cle, titre]) => `<fieldset class="gr-groupe"><legend>${titre}</legend>${puces(cle, valeurs[cle], filtres[cle] ?? [], { pastilles: cle === 'couleurs' || cle === 'familles' })}</fieldset>`).join('')}
        <div class="gr-actions">
          <button type="button" class="gr-lien" id="gr-effacer">Tout effacer</button>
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
  conteneur.querySelector('#gr-tri').addEventListener('click', (e) => { recent = !recent; localStorage.setItem(CLE_TRI, recent ? 'recent' : 'categorie'); e.currentTarget.setAttribute('aria-pressed', recent); dessinerGrille(); });
  conteneur.querySelector('#gr-ouvrir-filtres').addEventListener('click', ouvrirFiltres);
  conteneur.querySelector('#gr-ajouter').addEventListener('click', () => ouvrirObjet(null));
  // « Créer une tenue » : toucher les pièces, puis valider ; l'onglet Tenues s'ouvre sur le compositeur déjà rempli
  function majSelection() {
    const n = selection?.size ?? 0;
    conteneur.querySelector('.gr').classList.toggle('gr-en-selection', !!selection);
    conteneur.querySelector('#gr-barre-selection').hidden = !selection;
    conteneur.querySelector('#gr-ajouter').hidden = !!selection;
    const valider = conteneur.querySelector('#gr-valider-selection');
    conteneur.querySelector('#gr-capsule-selection').disabled = !n; valider.disabled = !n; valider.querySelector('b').textContent = n || ''; valider.setAttribute('aria-label', n ? `Créer la tenue (${n})` : 'Créer la tenue');
    conteneur.querySelector('#gr-fusionner').disabled = n < 2;
  }
  conteneur.querySelector('#gr-creer-tenue').addEventListener('click', () => { selection = new Set(); majSelection(); dessinerGrille(); });
  conteneur.querySelector('#gr-annuler-selection').addEventListener('click', () => { selection = null; majSelection(); dessinerGrille(); });
  conteneur.querySelector('#gr-capsule-selection').addEventListener('click', () => rangerEnCapsule(svg, [...selection ?? []], async () => { capsules = await capsulesVisibles(); selection = null; majSelection(); dessinerGrille(); }));
  const relu = async () => { objets = await auDressing(); capsules = await capsulesVisibles(); for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); selection = null; if (!conteneur.querySelector('#gr-barre-selection')) return; majSelection(); await dessinerGrille(); };
  conteneur.querySelector('#gr-fusionner').addEventListener('click', async () => { const l = [...selection].map((id) => objets.find((o) => o.id === id)).filter(Boolean); (await import('./fusion.js')).ouvrirFusion(svg, l, vignette, relu); });
  conteneur.querySelector('#gr-valider-selection').addEventListener('click', () => {
    try { sessionStorage.setItem('reves-tenue-brouillon', JSON.stringify([...selection])); } catch { /* ignoré */ }
    document.querySelector('#onglets a[href="#/garde-robe/tenues"]')?.click();
  });
  conteneur.querySelector('#gr-tenue-du-jour').addEventListener('click', async () => (await import('./tenue-du-jour.js')).ouvrirTenueDuJour(svg));
  const ecran = conteneur.querySelector('.gr');   // écouteurs sur l'écran, pas sur le conteneur partagé par les onglets
  // appuyer 1 s sur une pièce : elle est choisie, je touche les autres (comme les transactions)
  let minuteur = 0, depart = null, avaler = false; const lacher = () => { clearTimeout(minuteur); depart = null; }, cartePressee = (e) => e.target.closest('#gr-grille .gr-carte[data-id]');
  ecran.addEventListener('pointerdown', (e) => { avaler = false; const k = cartePressee(e); if (!k || e.button || selection) return; lacher(); depart = [e.clientX, e.clientY]; minuteur = setTimeout(() => { lacher(); avaler = true; selection = new Set([k.dataset.id]); try { navigator.vibrate?.(15); } catch { /* ignoré */ } majSelection(); ecran.querySelectorAll('#gr-grille .gr-carte[data-id]').forEach((x) => x.setAttribute('aria-pressed', String(x === k))); }, 1000); });
  ecran.addEventListener('pointermove', (e) => { if (depart && Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 10) lacher(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) ecran.addEventListener(t, lacher);
  ecran.addEventListener('contextmenu', (e) => { if (cartePressee(e)) e.preventDefault(); }); ecran.addEventListener('dragstart', (e) => { if (cartePressee(e)) e.preventDefault(); });
  ecran.addEventListener('click', (e) => {
    const carte = e.target.closest('.gr-carte');
    if (avaler) { avaler = false; if (carte) return; }
    const groupe = selection && e.target.closest('.gr-titre-groupe');   // toucher le titre d'une catégorie : toute la catégorie
    if (groupe) { const l = [...groupe.parentElement.querySelectorAll('.gr-carte[data-id]')], tout = l.every((k) => selection.has(k.dataset.id)); for (const k of l) { if (tout) selection.delete(k.dataset.id); else selection.add(k.dataset.id); k.setAttribute('aria-pressed', String(!tout)); } return majSelection(); }
    if (carte && selection) {
      const id = carte.dataset.id;
      if (selection.has(id)) selection.delete(id); else selection.add(id);
      carte.setAttribute('aria-pressed', String(selection.has(id)));
      return majSelection();
    }
    if (e.target.closest('#gr-temps')) return ouvrirVille(svg, dessinerPropositions);
    if (e.target.closest('#gr-autres-propositions')) { decalage++; return dessinerPropositions(); }
    const prop = e.target.closest('[data-proposition]');
    if (prop) {
      const p = propositions[prop.dataset.proposition];
      return import('./tenue-du-jour.js').then((m) => m.ouvrirTenueDuJour(svg, p.tenue ? { tenue: p.tenue } : { pieces: p.pieces }));
    }
    if (carte) return ouvrirObjet(objets.find((o) => o.id === carte.dataset.id));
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
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    objets = await auDressing(); capsules = await capsulesVisibles(); for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); dessinerGrille();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  // tenue du jour notée, linge changé… : les propositions suivent
  const suivre = () => { if (!ecran.isConnected) return window.removeEventListener('gr-modifie', suivre); auDressing().then((l) => { objets = l; dessinerPropositions(); }); };
  window.addEventListener('gr-modifie', suivre);
  await dessinerGrille();
  { const v = ficheDemandee(objets); if (v) ouvrirObjet(v); }   // venu de la recherche ou des Finances
}

