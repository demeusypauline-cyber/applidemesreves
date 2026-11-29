// L'appli de mes rêves — squelette.
// Un écran principal avec une zone par sphère ; chaque sphère a sa propre barre d'onglets ;
// le bouton maison ramène à l'écran principal. Adresse : #/<sphère>/<onglet>.

const icones = {
  objectifs: '<circle cx="10" cy="14" r="7.5"/><circle cx="10" cy="14" r="3.8"/><path d="M10 14 19.5 4.5M19.5 4.5h2.5M19.5 4.5V2M17.5 6.5h2.5M17.5 6.5V4"/>',
  relations: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .8 3.2 2.5 3.5 5.2"/>',
  garderobe: '<path d="M12 5.5a2 2 0 1 1 2 2c-1 0-2 .7-2 1.6v.4l8.6 6.2A1.8 1.8 0 0 1 19.6 19H4.4a1.8 1.8 0 0 1-1-3.3L12 9.5"/>',
  methodej: '<path d="M3.5 20.5Q13 19.5 19.5 5"/><path d="M16 6.2 19.5 5l1.2 3.4"/><circle cx="3.5" cy="20.5" r="1.4"/><circle cx="9" cy="19.2" r="1.4"/><circle cx="14.6" cy="15" r="1.4"/>',
  liste: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/>',
  suivi: '<path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7"/>',
  tag: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1 1 0 0 1 0 1.4l-7.7 7.7a1 1 0 0 1-1.4 0z"/><circle cx="8" cy="8" r="1.3"/>',
  tenue: '<path d="M9 3.5 4 6l1.5 4.5L7.5 10v10.5h9V10l2 .5L20 6l-5-2.5a3 3 0 0 1-6 0z"/>',
  journal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/>',
  stats: '<path d="M5 20v-6M10 20V9M15 20v-9M20 20V4"/>',
  envie: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  exercice: '<path d="M14.5 4.5 19.5 9.5 9 20H4v-5z"/><path d="m12.5 6.5 5 5"/>',
  tableau: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
};

// Les sphères et leurs onglets. Les onglets sont provisoires : ils seront remplis sphère par sphère.
export const spheres = [
  { id: 'objectifs', nom: 'Objectifs', couleur: 'var(--sunlit)', onglets: [
    { id: 'objectifs', nom: 'Objectifs', icone: 'objectifs' },
    { id: 'planning', nom: 'Planning', icone: 'journal' },
    { id: 'suivi', nom: 'Suivi', icone: 'suivi' },
  ] },
  { id: 'relations', nom: 'Relations', couleur: 'var(--peach-sorbet)', onglets: [
    { id: 'contacts', nom: 'Contacts', icone: 'relations' },
    { id: 'tags', nom: 'Tags', icone: 'tag' },
  ] },
  { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', couleur: 'var(--bougie-blossom)', onglets: [
    { id: 'dressing', nom: 'Dressing', icone: 'liste' },
    { id: 'tenues', nom: 'Tenues', icone: 'tenue' },
    { id: 'journal', nom: 'Journal', icone: 'journal' },
    { id: 'stats', nom: 'Stats', icone: 'stats' },
    { id: 'wishlist', nom: 'Wishlist', icone: 'envie' },
  ] },
  { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', couleur: 'var(--sea-mist)', onglets: [
    { id: 'exercices', nom: 'Exercices', icone: 'exercice' },
    { id: 'tableau-de-bord', nom: 'Tableau de bord', icone: 'tableau' },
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
  $('#contenu').innerHTML = `
    <div class="panneau" data-onglet="${onglet.id}">
      <h2>${onglet.nom}</h2>
      <p class="vide">À construire.</p>
    </div>`;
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

$('#bouton-maison').addEventListener('click', () => {
  location.hash = '#/';
});

window.addEventListener('hashchange', naviguer);

dessinerAccueil();
etat = lireAdresse();
appliquer(etat);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
