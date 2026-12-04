// L'appli de mes rêves — squelette.
// Un écran principal avec une zone par sphère ; chaque sphère a sa propre barre d'onglets ;
// le bouton maison ramène à l'écran principal. Adresse : #/<sphère>/<onglet>.

import { icones } from './icones.js';

// Les sphères et leurs onglets. Les onglets sont provisoires : ils seront remplis sphère par sphère.
export const spheres = [
  { id: 'objectifs', nom: 'Objectifs', couleur: 'var(--jaune)', onglets: [
    { id: 'objectifs', nom: 'Objectifs', icone: 'cible' },
    { id: 'planning', nom: 'Planning', icone: 'planning', mdj: 'plan' },
    { id: 'suivi', nom: 'Suivi', icone: 'suivi' },
  ] },
  { id: 'relations', nom: 'Relations', couleur: 'var(--peche)', onglets: [
    { id: 'contacts', nom: 'Contacts', icone: 'contacts' },
    { id: 'tags', nom: 'Tags', icone: 'tag' },
  ] },
  { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', couleur: 'var(--rose-sphere)', onglets: [
    { id: 'dressing', nom: 'Dressing', icone: 'dressing', vue: 'dressing' },
    { id: 'tenues', nom: 'Tenues', icone: 'tenue', vue: 'tenues' },
    { id: 'stats', nom: 'Stats', icone: 'stats', vue: 'stats' },
    { id: 'wishlist', nom: 'Wishlist', icone: 'envie', vue: 'wishlist' },
    { id: 'vente', nom: 'Vente', icone: 'vente', vue: 'vente' },
  ] },
  { id: 'beaute', nom: 'Beauté', couleur: 'var(--lavande)', onglets: [
    { id: 'skin-care', nom: 'Skin care', icone: 'skincare' },
    { id: 'maquillage', nom: 'Maquillage', icone: 'maquillage' },
    { id: 'routines', nom: 'Routines', icone: 'routines' },
  ] },
  { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', couleur: 'var(--menthe)', onglets: [
    { id: 'tableau-de-bord', nom: 'Tableau de bord', icone: 'tableau', mdj: 'dash' },
    { id: 'a-faire', nom: 'À faire', icone: 'afaire', mdj: 'today' },
    { id: 'exos', nom: 'Exos', icone: 'exercice', mdj: 'exos' },
    { id: 'matieres', nom: 'Matières', icone: 'matieres', mdj: 'mats' },
  ] },
  // Paramètres : un seul endroit pour toute l'appli, une zone par onglet. Ouvert par l'engrenage de l'accueil.
  { id: 'parametres', nom: 'Paramètres', icone: 'reglages', couleur: 'var(--gris-sphere)', cache: true, onglets: [
    { id: 'general', nom: 'Général', icone: 'reglages' },
    { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', vue: 'parametres-garde-robe' },
    { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', mdj: 'set' },
  ] },
];

const svg = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icones[nom] ?? ''}</svg>`;
const $ = (sel) => document.querySelector(sel);

function lireAdresse() {
  const [, sphereId, ongletId] = location.hash.split('/');
  const sphere = spheres.find((s) => s.id === sphereId);
  if (!sphere) return { sphere: null, onglet: null };
  const onglet = sphere.onglets.find((o) => o.id === ongletId) ?? sphere.onglets[0];
  return { sphere, onglet };
}

function dessinerAccueil() {
  $('#bouton-parametres').innerHTML = svg('reglages');
  $('#zones').innerHTML = spheres.filter((s) => !s.cache).map((s, i) => `
    <li style="--i:${i}">
      <a class="zone" href="#/${s.id}" data-sphere="${s.id}" style="--couleur:${s.couleur}">
        <span class="zone-nom">${s.nom}</span>
        <span class="motif">${svg(s.icone ?? s.id)}</span>
      </a>
    </li>`).join('');
}

function dessinerSphere(sphere, onglet) {
  const vue = $('#sphere');
  vue.style.setProperty('--couleur', sphere.couleur);
  $('#titre-sphere').textContent = sphere.nom;
  $('#motif-sphere').innerHTML = svg(sphere.icone ?? sphere.id);
  $('#onglets').innerHTML = sphere.onglets.map((o) => `
    <a class="onglet" href="#/${sphere.id}/${o.id}" ${o.id === onglet.id ? 'aria-current="page"' : ''}>
      ${svg(o.icone)}<span>${o.nom}</span>
    </a>`).join('');
  if (onglet.mdj) {
    vue.classList.add('avec-appli');
    $('#contenu').hidden = true;
    $('#contenu').innerHTML = '';
    ouvrirMdj(onglet.mdj);
    return;
  }
  vue.classList.remove('avec-appli');
  cacherMdj();
  $('#contenu').hidden = false;
  if (sphere.id === 'parametres' && onglet.id === 'general') { dessinerGeneral(); return; }
  if (onglet.vue) { afficherVue(onglet.vue); return; }
  $('#contenu').innerHTML = `
    <div class="panneau" data-onglet="${onglet.id}">
      <h2>${onglet.nom}</h2>
      <p class="vide">À construire.</p>
    </div>`;
}

// ---------- Vues construites (chargées à la demande) ----------
// les écrans de la garde-robe chargent d'abord mes couleurs ajoutées
const avecCouleurs = (f) => () => Promise.all([import('./garde-robe/couleurs.js').then((m) => m.chargerCouleurs()), import('./garde-robe/reglages.js').then((m) => m.chargerReglages())]).then(f);
const VUES = {
  'dressing': avecCouleurs(() => import('./garde-robe/dressing.js').then((m) => m.afficherDressing($('#contenu'), svg))),
  'tenues': avecCouleurs(() => import('./garde-robe/tenues.js').then((m) => m.afficherTenues($('#contenu'), svg))),
  'stats': avecCouleurs(() => import('./garde-robe/stats.js').then((m) => m.afficherStats($('#contenu'), svg))),
  'wishlist': avecCouleurs(() => import('./garde-robe/wishlist.js').then((m) => m.afficherWishlist($('#contenu'), svg))),
  'vente': avecCouleurs(() => import('./garde-robe/vente.js').then((m) => m.afficherVente($('#contenu'), svg))),
  'parametres-garde-robe': () => dessinerParametresGardeRobe(),
};
function afficherVue(nom) {
  $('#contenu').innerHTML = '';
  Promise.resolve().then(() => VUES[nom]?.()).catch(() => { $('#contenu').innerHTML = '<div class="panneau"><p class="vide">Impossible d’ouvrir cette partie.</p></div>'; });
}

// ---------- Paramètres › Garde-robe : sauvegarde ----------
function dessinerParametresGardeRobe() {
  $('#contenu').innerHTML = `
    <div class="panneau" data-onglet="garde-robe-synchro">
      <h2>Synchronisation Drive</h2>
      <form class="gr-pile" id="gr-form-synchro">
        <label class="gr-champ">Adresse de synchronisation<input type="url" inputmode="url" id="gr-adresse" autocomplete="off" spellcheck="false"></label>
        <button type="submit" class="gr-pilule">${svg('synchro')}<span>Synchroniser maintenant</span></button>
        <p class="gr-message" id="gr-etat-synchro" role="status"></p>
      </form>
    </div>
    <div class="panneau" data-onglet="garde-robe">
      <h2>Sauvegarde</h2>
      <div class="gr-pile">
        <button type="button" class="gr-pilule" id="gr-exporter">${svg('exporter')}<span>Exporter ma garde-robe</span></button>
        <label class="gr-pilule gr-pilule-claire">${svg('importer')}<span>Importer une sauvegarde</span><input type="file" accept=".json,application/json" id="gr-importer" hidden></label>
        <p class="gr-message" id="gr-message" role="status"></p>
      </div>
    </div>
    <div id="gr-mes-listes"></div>`;
  import('./garde-robe/mes-listes.js').then((m) => m.afficherMesListes($('#gr-mes-listes'), svg));
  // synchronisation Drive
  import('./garde-robe/synchro.js').then((s) => {
    const etat = $('#gr-etat-synchro');
    const dire = () => { const d = s.derniereSynchro(); etat.textContent = d ? `Dernière synchronisation : ${new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : ''; };
    $('#gr-adresse').value = s.adresse(); dire();
    window.addEventListener('gr-synchro-faite', dire);
    $('#gr-form-synchro').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = $('#gr-adresse').value.trim();
      if (url !== s.adresse()) { s.changerAdresse(url); s.demarrerSynchroAuto(); }
      if (!url) { etat.textContent = ''; return; }
      etat.textContent = 'Synchronisation…';
      try { const r = await s.synchroniser(); if (r.etat === 'hors-ligne') etat.textContent = 'Pas de connexion Internet.'; else dire(); }
      catch { etat.textContent = 'La synchronisation a échoué. Vérifie l’adresse.'; }
    });
  });
  $('#gr-exporter').addEventListener('click', async () => {
    const { exporter } = await import('./garde-robe/donnees.js');
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(await exporter());
    lien.download = `garde-robe-${new Date().toISOString().slice(0, 10)}.json`;
    lien.click();
    $('#gr-message').textContent = 'Sauvegarde téléchargée.';
  });
  $('#gr-importer').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const { importer } = await import('./garde-robe/donnees.js');
    try { const n = await importer(f); $('#gr-message').textContent = `${n} objet${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}.`; }
    catch (err) { $('#gr-message').textContent = err.message; }
    e.target.value = '';
  });
}
// ---------- Paramètres › Général ----------
const THEMES = [['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']];
function lireTheme() { try { return localStorage.getItem('reves-theme') || 'auto'; } catch { return 'auto'; } }
function appliquerTheme(choix) {
  const racine = document.documentElement;
  if (choix === 'auto') delete racine.dataset.theme; else racine.dataset.theme = choix;
  try { localStorage.setItem('reves-theme', choix); } catch { /* préférence non gardée */ }
  // couleur de la barre d'état du téléphone
  const [clair, sombre] = document.querySelectorAll('meta[name="theme-color"]');
  clair.content = choix === 'sombre' ? '#1B1720' : '#FDF0F3';
  sombre.content = choix === 'clair' ? '#FDF0F3' : '#1B1720';
  // Méthode des J suit le même thème
  const lien = $('#mdj').contentDocument?.querySelector('link[href="style-reves-sombre.css"]');
  if (lien) lien.media = choix === 'sombre' ? 'all' : choix === 'clair' ? 'not all' : '(prefers-color-scheme: dark)';
  // Méthode des J recharge ses couleurs (le code qui dessine les graphiques a une version claire et une sombre)
  if ($('#mdj').getAttribute('src')) $('#mdj').contentWindow?.location.reload();
}
function dessinerGeneral() {
  const actuel = lireTheme();
  $('#contenu').innerHTML = `
    <div class="panneau" data-onglet="general">
      <h2>Thème</h2>
      <div class="choix" role="radiogroup" aria-label="Thème">
        ${THEMES.map(([v, nom]) => `<button type="button" role="radio" aria-checked="${v === actuel}" data-theme-choix="${v}">${nom}</button>`).join('')}
      </div>
    </div>`;
  $('#contenu').querySelectorAll('[data-theme-choix]').forEach((b) => b.addEventListener('click', () => {
    appliquerTheme(b.dataset.themeChoix);
    $('#contenu').querySelectorAll('[data-theme-choix]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  }));
}

// ---------- Méthode des J (version 197, copiée telle quelle dans methode-des-j/) ----------
// Un seul cadre pour toute l'appli : Méthode des J et Objectifs › Planning montrent la même instance,
// donc les données sont toujours à jour. Les onglets de la sphère appuient sur les boutons de vue de Méthode des J.
let vueMdj = null;
function piloterMdj(redessiner = false) {
  const doc = $('#mdj').contentDocument;
  const bouton = doc?.querySelector(`#tabs button[data-view="${vueMdj}"]`);
  // redessiner : en revenant dans Méthode des J, réappuyer sur la vue affichée pour que les graphiques
  // dessinés pendant qu'elle était cachée (largeur 0) soient refaits à la bonne taille.
  if (bouton && (redessiner || bouton.getAttribute('aria-pressed') !== 'true')) bouton.click();
}
function ouvrirMdj(vue) {
  const cadre = $('#mdj');
  // le Planning montre les tenues de la Garde-robe : lui demander de les relire
  if (vue === 'plan') try { cadre.contentWindow?.postMessage('reves-tenues', location.origin); } catch { /* ignoré */ }
  const revient = cadre.hidden;
  vueMdj = vue;
  cadre.hidden = false;
  if (!cadre.getAttribute('src')) {
    cadre.addEventListener('load', () => {
      piloterMdj();
      cadre.classList.add('pret');
      suivreMdj(cadre.contentDocument);
    });
    cadre.src = 'methode-des-j/index.html';
  } else {
    piloterMdj(revient);
  }
}
// Quand Méthode des J change de vue elle-même (ex. « Ouvrir À faire » depuis le Planning),
// les onglets de la sphère suivent.
function suivreMdj(doc) {
  const barre = doc?.querySelector('#tabs');
  if (!barre) return;
  new MutationObserver(() => {
    const v = barre.querySelector('button[aria-pressed="true"]')?.dataset.view;
    if (!v || v === vueMdj || $('#mdj').hidden) return;
    for (const s of spheres) {
      const o = s.onglets.find((x) => x.mdj === v);
      if (o) { vueMdj = v; remplacerAdresse(`#/${s.id}/${o.id}`); return; }
    }
  }).observe(barre, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
}

function cacherMdj() {
  const cadre = $('#mdj');
  if (cadre.hidden) return;
  cadre.hidden = true;
  // en quittant : fermer une fenêtre restée ouverte dans Méthode des J
  cadre.contentDocument?.querySelectorAll('dialog[open]').forEach((d) => d.close());
}

let etat = { sphere: null, onglet: null };

function appliquer(nouvel) {
  const accueil = $('#accueil');
  const vueSphere = $('#sphere');
  if (nouvel.sphere) {
    dessinerSphere(nouvel.sphere, nouvel.onglet);
    accueil.hidden = true;
    vueSphere.hidden = false;
  } else {
    cacherMdj();
    vueSphere.hidden = true;
    accueil.hidden = false;
  }
  etat = nouvel;
}

function naviguer() {
  const nouvel = lireAdresse();
  const avant = etat;
  const ouverture = !avant.sphere && nouvel.sphere;
  const fermeture = avant.sphere && !nouvel.sphere;
  const changeOnglet = avant.sphere && nouvel.sphere && avant.sphere === nouvel.sphere;

  let type = 'fondu';
  if (ouverture) type = 'ouverture';
  else if (fermeture) type = 'fermeture';
  else if (changeOnglet) {
    const ordre = (o) => nouvel.sphere.onglets.indexOf(o);
    type = ordre(nouvel.onglet) >= ordre(avant.onglet) ? 'avant' : 'arriere';
  }

  const focus = () => (nouvel.sphere ? (changeOnglet ? null : $('#titre-sphere')) : $('#titre-accueil'))?.focus({ preventScroll: true });

  if (!document.startViewTransition || document.visibilityState !== 'visible' || !avant.sphere && !nouvel.sphere) {
    appliquer(nouvel);
    focus();
    return;
  }

  // ouverture / fermeture : glissement doux ; changement d'onglet : le contenu glisse dans le sens de la barre
  const transition = document.startViewTransition({ update: () => appliquer(nouvel), types: [type] });
  transition.ready.catch(() => {});   // animation interrompue (page cachée, autre navigation) : sans conséquence
  transition.finished.finally(focus);
}

// Historique : toujours [accueil, sphère]. Changer d'onglet remplace l'entrée au lieu d'en ajouter une,
// donc le bouton retour du téléphone ramène à l'accueil, exactement comme le bouton maison.
$('#onglets').addEventListener('click', (e) => {
  const lien = e.target.closest('a.onglet');
  if (!lien) return;
  e.preventDefault();
  remplacerAdresse(lien.getAttribute('href'));
});

// Change d'adresse sans ajouter d'étape à l'historique, en gardant le repère « venu de l'accueil ».
function remplacerAdresse(adresse) {
  history.replaceState(history.state, '', adresse);
  naviguer();
}

$('#bouton-maison').addEventListener('click', () => {
  if (history.state?.depuisAccueil) history.back();
  else location.replace('#/');
});

window.addEventListener('hashchange', () => {
  // Une sphère ouverte depuis l'accueil : marquer l'entrée pour que le bouton maison fasse « retour ».
  if (lireAdresse().sphere && !etat.sphere) history.replaceState({ depuisAccueil: true }, '');
  naviguer();
});

dessinerAccueil();
if (lireTheme() !== 'auto') appliquerTheme(lireTheme());
// synchronisation Drive de la Garde-robe (seulement si une adresse a été donnée)
try { if (localStorage.getItem('reves-gr-sync')) import('./garde-robe/synchro.js').then((s) => s.demarrerSynchroAuto()); } catch { /* ignoré */ }
etat = lireAdresse();
// Ouverture directe sur une sphère : glisser l'accueil dessous, pour que « retour » y mène.
if (etat.sphere) {
  const adresse = location.hash;
  history.replaceState(null, '', '#/');
  history.pushState({ depuisAccueil: true }, '', adresse);
}
appliquer(etat);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
