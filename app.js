// L'appli de mes rêves — squelette.
// Un écran principal avec une zone par sphère ; chaque sphère a sa propre barre d'onglets ;
// le bouton maison ramène à l'écran principal. Adresse : #/<sphère>/<onglet>.

import { icones } from './icones.js';

// Les sphères et leurs onglets. Les onglets sont provisoires : ils seront remplis sphère par sphère.
export const spheres = [
  { id: 'objectifs', nom: 'Objectifs', couleur: 'var(--sunlit)', onglets: [
    { id: 'objectifs', nom: 'Objectifs', icone: 'cible' },
    { id: 'planning', nom: 'Planning', icone: 'planning', mdj: 'plan' },
    { id: 'suivi', nom: 'Suivi', icone: 'suivi' },
  ] },
  { id: 'relations', nom: 'Relations', couleur: 'var(--peach-sorbet)', onglets: [
    { id: 'contacts', nom: 'Contacts', icone: 'contacts' },
    { id: 'tags', nom: 'Tags', icone: 'tag' },
  ] },
  { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', couleur: 'var(--bougie-blossom)', onglets: [
    { id: 'dressing', nom: 'Dressing', icone: 'dressing' },
    { id: 'tenues', nom: 'Tenues', icone: 'tenue' },
    { id: 'journal', nom: 'Journal', icone: 'journal' },
    { id: 'stats', nom: 'Stats', icone: 'stats' },
    { id: 'wishlist', nom: 'Wishlist', icone: 'envie' },
  ] },
  { id: 'beaute', nom: 'Beauté', couleur: 'var(--corail)', onglets: [
    { id: 'skin-care', nom: 'Skin care', icone: 'skincare' },
    { id: 'maquillage', nom: 'Maquillage', icone: 'maquillage' },
    { id: 'routines', nom: 'Routines', icone: 'routines' },
  ] },
  { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', couleur: 'var(--sea-mist)', onglets: [
    { id: 'tableau-de-bord', nom: 'Tableau de bord', icone: 'tableau', mdj: 'dash' },
    { id: 'a-faire', nom: 'À faire', icone: 'afaire', mdj: 'today' },
    { id: 'exos', nom: 'Exos', icone: 'exercice', mdj: 'exos' },
    { id: 'matieres', nom: 'Matières', icone: 'matieres', mdj: 'mats' },
    { id: 'reglages', nom: 'Réglages', icone: 'reglages', mdj: 'set' },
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
  $('#zones').innerHTML = spheres.map((s, i) => `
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
  $('#contenu').innerHTML = `
    <div class="panneau" data-onglet="${onglet.id}">
      <h2>${onglet.nom}</h2>
      <p class="vide">À construire.</p>
    </div>`;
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

// Nom de transition partagé entre la zone touchée et l'en-tête de la sphère :
// la sphère s'ouvre depuis sa zone et s'y referme (règles 10, 11 et 18).
function lierZone(sphereId) {
  const zone = document.querySelector(`.zone[data-sphere="${sphereId}"]`);
  if (zone) zone.style.viewTransitionName = 'sphere';
  return zone;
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

  if (!document.startViewTransition || !avant.sphere && !nouvel.sphere) {
    appliquer(nouvel);
    focus();
    return;
  }

  const entete = $('#entete-sphere');
  let zone = null;
  if (ouverture) zone = lierZone(nouvel.sphere.id);
  // Avant la capture de l'ancien état, l'en-tête porte le nom partagé.
  if (fermeture) entete.style.viewTransitionName = 'sphere';

  const transition = document.startViewTransition({
    update: () => {
      if (zone) zone.style.viewTransitionName = '';
      appliquer(nouvel);
      if (ouverture) entete.style.viewTransitionName = 'sphere';
      if (fermeture) {
        entete.style.viewTransitionName = '';
        zone = lierZone(avant.sphere.id);
      }
    },
    types: [type],
  });
  transition.finished.finally(() => {
    if (zone) zone.style.viewTransitionName = '';
    entete.style.viewTransitionName = '';
    focus();
  });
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
