// L'appli de mes rêves — squelette.
// Un écran principal avec une zone par sphère ; chaque sphère a sa propre barre d'onglets ;
// le bouton maison ramène à l'écran principal. Adresse : #/<sphère>/<onglet>.

import { icones } from './icones.js';

// Une fenêtre (pop-up) ne se ferme que par sa croix (ou ses boutons Enregistrer, Supprimer…) : ni Échap, ni retour, ni toucher à côté (Pauline, 6 décembre 2026)
document.addEventListener('cancel', (e) => { if (e.target instanceof HTMLDialogElement) e.preventDefault(); }, true);

// Les sphères et leurs onglets. Sur l'accueil, les 5 couleurs se répètent dans l'ordre, de gauche à droite et de haut en bas
// (Pauline, 6 décembre 2026) : jaune beurre, blush, framboise, rose doux, wine, puis jaune beurre, blush, framboise…
// Les onglets sont provisoires : ils seront remplis sphère par sphère.
export const spheres = [
  { id: 'objectifs', nom: 'Objectifs', couleur: 'var(--jaune-beurre)', onglets: [
    { id: 'objectifs', nom: 'Objectifs', icone: 'cible', vue: 'objectifs' },
    { id: 'planning', nom: 'Planning', icone: 'planning', mdj: 'plan' },
    { id: 'suivi', nom: 'Suivi', icone: 'suivi', vue: 'suivi' },
  ] },
  { id: 'relations', nom: 'Relations', couleur: 'var(--blush)', onglets: [
    { id: 'contacts', nom: 'Contacts', icone: 'contacts', vue: 'contacts' },
    { id: 'tags', nom: 'Tags', icone: 'tag', vue: 'tags-relations' },
    { id: 'cadeaux', nom: 'Cadeaux', icone: 'cadeau', vue: 'cadeaux-relations' },
    { id: 'arbre', nom: 'Mon arbre', icone: 'arbre', vue: 'arbre-relations' },
    { id: 'agenda', nom: 'Agenda', icone: 'planning', vue: 'agenda-relations' },
  ] },
  { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', couleur: 'var(--framboise)', onglets: [
    { id: 'dressing', nom: 'Dressing', icone: 'dressing', vue: 'dressing' },
    { id: 'tenues', nom: 'Tenues', icone: 'tenue', vue: 'tenues' },
    { id: 'stats', nom: 'Stats', icone: 'stats', vue: 'stats' },
    { id: 'wishlist', nom: 'Wishlist', icone: 'envie', vue: 'wishlist' },
    { id: 'vente', nom: 'Vente', icone: 'vente', vue: 'vente' },
  ] },
  { id: 'beaute', nom: 'Beauté', couleur: 'var(--rose-doux)', onglets: [
    { id: 'skin-care', nom: 'Skin care', icone: 'skincare', vue: 'skin-care' },
    { id: 'maquillage', nom: 'Maquillage', icone: 'maquillage', vue: 'maquillage' },
    { id: 'parfums', nom: 'Parfums', icone: 'beaute', vue: 'parfums' },
    { id: 'routines', nom: 'Routines', icone: 'routines', vue: 'routines' },
  ] },
  { id: 'sante', nom: 'Santé', couleur: 'var(--blush)', onglets: [
    { id: 'cycle', nom: 'Agenda', icone: 'jour', vue: 'cycle' },
    { id: 'corps', nom: 'Corps', icone: 'sante', vue: 'corps' },
    { id: 'stats-sante', nom: 'Statistiques', icone: 'stats', vue: 'stats-sante' },
  ] },
  { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', couleur: 'var(--wine)', onglets: [
    { id: 'tableau-de-bord', nom: 'Tableau de bord', icone: 'tableau', mdj: 'dash' },
    { id: 'a-faire', nom: 'À faire', icone: 'afaire', mdj: 'today' },
    { id: 'exos', nom: 'Exos', icone: 'exercice', mdj: 'exos' },
    { id: 'matieres', nom: 'Matières', icone: 'matieres', mdj: 'mats' },
  ] },
  // Paramètres : un seul endroit pour toute l'appli, une zone par onglet. Ouvert par l'engrenage de l'accueil.
  { id: 'sport', nom: 'Sport', icone: 'sport', couleur: 'var(--jaune-beurre)', onglets: [
    { id: 'sports', nom: 'Mes sports', icone: 'sport', vue: 'sports' },
  ] },
  { id: 'cinematheque', nom: 'Cinémathèque', icone: 'camera', couleur: 'var(--blush)', onglets: [
    { id: 'livres', nom: 'Livres', icone: 'livre', vue: 'livres' },
    { id: 'webtoons', nom: 'Webtoons', icone: 'webtoon', vue: 'webtoons' },
    { id: 'films', nom: 'Films', icone: 'film', vue: 'films' },
    { id: 'series', nom: 'Séries', icone: 'serie', vue: 'series' },
    { id: 'animes', nom: 'Animés', icone: 'anime', vue: 'animes' },
  ] },
  { id: 'voyages', nom: 'Voyages', icone: 'avion', couleur: 'var(--jaune-beurre)', onglets: [
    { id: 'liste', nom: 'Voyages', icone: 'avion', vue: 'voyages' },
    { id: 'valise-type', nom: 'Valise-type', icone: 'valise', vue: 'valise-type' },
  ] },
  { id: 'journal', nom: 'Journal', icone: 'journal', couleur: 'var(--framboise)', onglets: [
    { id: 'pages', nom: 'Journal', icone: 'journal', vue: 'journal' },
    { id: 'memos', nom: 'Mémos', icone: 'epingle', vue: 'memos' },
    { id: 'listes', nom: 'Listes', icone: 'afaire', vue: 'listes' },
    { id: 'explorer', nom: 'À explorer', icone: 'boussole', vue: 'explorer' },
  ] },
  { id: 'parametres', nom: 'Paramètres', icone: 'reglages', couleur: 'var(--rose-doux)', cache: true, onglets: [
    { id: 'general', nom: 'Général', icone: 'reglages' },
    { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', vue: 'parametres-garde-robe' },
    { id: 'sommeil', nom: 'Sommeil', icone: 'lune', vue: 'parametres-sommeil' },
    { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', mdj: 'set' },
  ] },
];

const svg = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icones[nom] ?? ''}</svg>`;
const $ = (sel) => document.querySelector(sel);

function lireAdresse() {
  const [, ancienId, ongletId] = location.hash.split('/');
  const sphereId = ancienId === 'loisir' ? 'cinematheque' : ancienId === 'beaute' && ongletId === 'cycle' ? 'sante' : ancienId;   // anciennes adresses : Cinémathèque, Cycle
  const sphere = spheres.find((s) => s.id === sphereId);
  if (!sphere) return { sphere: null, onglet: null };
  const ancienOnglet = sphere.id === 'sante' && ['sommeil', 'humeur'].includes(ongletId) ? 'cycle' : ongletId;   // Sommeil et Humeur sont dans l'agenda
  const onglet = sphere.onglets.find((o) => o.id === ancienOnglet) ?? sphere.onglets[0];
  return { sphere, onglet };
}

const CHEVRON = '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6l-6 6" /></svg>';

// ---------- Raccourcis automatiques de l'accueil ----------
const dateLocale = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
async function dessinerRaccourcis() {
  const section = $('#raccourcis'), liste = $('#liste-raccourcis');
  if (!section || !liste) return;
  const aujourd = dateLocale();
  const actions = [];
  try {
    const sommeil = await import('./sante/sommeil.js');
    await sommeil.verifierFinalisationSommeil();
    const now = new Date(), cible = sommeil.jourDeLaNuit(aujourd, sommeil.heure(now));
    const nuit = (await sommeil.lireNuits()).find((x) => x.date === cible) ?? {};
    const matin = (await sommeil.lireNuits()).find((x) => x.date === aujourd) ?? {}, fait = (c) => (c === 'lever' ? matin : nuit)[c] && (c === 'lever' ? matin : nuit)[c + 'Reel'] !== false;
    const h = now.getHours();   // seulement ce qui est utile à l'heure qu'il est
    if (!fait('coucher') && (h >= 18 || h < 5)) actions.push({ id: 'sommeil-coucher', titre: 'Enregistrer le coucher', detail: 'Sommeil', icone: 'lune' });
    if (!fait('lever') && h >= 4 && h < 18) actions.push({ id: 'sommeil-lever', titre: 'Enregistrer le lever', detail: 'Sommeil', icone: 'soleil' });
    if (!matin.forme && h >= 4 && h < 18) actions.push({ id: 'sommeil-forme', titre: 'Noter ma forme', detail: 'Sommeil', html: sommeil.batterie(3) });
  } catch { /* les raccourcis sommeil restent absents si les données ne sont pas accessibles */ }
  try {
    const { journalVisible } = await import('./garde-robe/donnees.js');
    const ports = await journalVisible();
    if (!ports.some((x) => x.date === aujourd)) actions.push({ id: 'tenue', titre: 'Noter ma tenue', detail: 'Garde-robe · aujourd’hui', icone: 'garderobe' });
  } catch { /* une donnée indisponible ne bloque pas l'accueil */ }
  try {
    const { lireRoutine, journalBeaute, jourSemaine } = await import('./beaute/routine.js');
    const [routine, journal] = await Promise.all([lireRoutine(), journalBeaute()]);
    const jour = jourSemaine(aujourd), faits = new Set(journal.find((x) => x.date === aujourd)?.faits ?? []);
    const heure = new Date().getHours();
    for (const moment of ['Matin', 'Soir']) {
      if (moment === 'Matin' ? heure >= 12 : heure < 18) continue;   // matin jusqu'à midi, soir à partir de 18 h
      const etapes = (routine.etapes ?? []).filter((e) => e.moment === moment && e.jours?.includes(jour));
      if (etapes.length && etapes.some((e) => !faits.has(e.id))) actions.push({
        id: moment.toLowerCase(), titre: `Routine ${moment.toLowerCase()}`, detail: `Beauté · ${etapes.filter((e) => faits.has(e.id)).length}/${etapes.length} étapes`, icone: 'routines'
      });
    }
  } catch { /* routine non configurée ou données indisponibles */ }
  try {
    const { joursCycle, calculer } = await import('./beaute/cycle.js');
    const jours = await joursCycle(), cycle = calculer(jours, aujourd);
    const ecart = (d) => Math.round((new Date(d + 'T12:00:00') - new Date(aujourd + 'T12:00:00')) / 864e5);
    if (cycle.prochainesRegles && ecart(cycle.prochainesRegles) >= 0 && ecart(cycle.prochainesRegles) <= 2 && !jours.some((x) => x.date === aujourd && x.regles)) {
      actions.push({ id: 'cycle', titre: 'Actualiser mon cycle', detail: 'Une période de règles est bientôt prévue', icone: 'jour' });
    }
  } catch { /* pas encore de données de cycle */ }
  if (!section.isConnected) return;
  liste.innerHTML = actions.map((x) => x.id.startsWith('sommeil-') ? `<li class="raccourci-item-sommeil"><button type="button" class="raccourci raccourci-sommeil" data-raccourci="${x.id}" aria-label="${x.titre}" title="${x.titre}"><span class="raccourci-icone">${x.html ?? svg(x.icone)}</span></button></li>` : `<li><button type="button" class="raccourci" data-raccourci="${x.id}"><span class="raccourci-icone">${svg(x.icone)}</span><span class="raccourci-texte"><b>${x.titre}</b><small>${x.detail}</small></span><span class="raccourci-fleche" aria-hidden="true">›</span></button></li>`).join('');
  section.hidden = !actions.length;
}
$('#liste-raccourcis').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-raccourci]'); if (!b) return;
  const id = b.dataset.raccourci;
  if (id === 'sommeil-forme') {
    const sommeil = await import('./sante/sommeil.js');
    await sommeil.ouvrirForme(svg, dessinerRaccourcis);
  } else if (id === 'sommeil-coucher' || id === 'sommeil-lever') {
    const champ = id === 'sommeil-coucher' ? 'coucher' : 'lever';
    const input = document.createElement('input'); input.type = 'time'; input.className = 'so-choix-heure'; input.setAttribute('aria-label', champ === 'coucher' ? 'Heure de coucher' : 'Heure de lever');
    document.body.append(input);
    const fermer = () => input.remove();
    input.addEventListener('change', async () => {
      if (!input.value) return fermer();
      const [h, m] = input.value.split(':').map(Number), instant = new Date(); instant.setHours(h, m, 0, 0);
      try { const sommeil = await import('./sante/sommeil.js'); await sommeil.enregistrerHeureSommeil(champ, instant); await dessinerRaccourcis(); }
      catch (err) { console.error('Enregistrement sommeil impossible', err); }
      fermer();
    }, { once: true });
    input.addEventListener('cancel', fermer, { once: true });
    try { if (input.showPicker) input.showPicker(); else input.click(); } catch { input.click(); }
  } else if (id === 'tenue') {
    const { ouvrirTenueDuJour } = await import('./garde-robe/tenue-du-jour.js');
    await ouvrirTenueDuJour(svg);
    document.querySelector('#gr-dlg-jour')?.addEventListener('close', dessinerRaccourcis, { once: true });
  } else if (id === 'matin' || id === 'soir') {
    location.hash = '#/beaute/routines';
  } else if (id === 'cycle') {
    location.hash = '#/sante/cycle';
  }
});

function dessinerAccueil() {
  import('./objectifs/jour.js').then((m) => m.afficherJour($('#taches-accueil'), svg));
  $('#bouton-parametres').innerHTML = svg('reglages');
  // une carte par sphère : icône au-dessus, nom et chevron ; chaque sphère a son aplat (voir design-system.css)
  $('#zones').innerHTML = spheres.filter((s) => !s.cache).map((s, i) => `
    <li style="--i:${i}">
      <a class="zone" href="#/${s.id}" data-sphere="${s.id}" style="--couleur:${s.couleur}">
        <span class="motif">${svg(s.icone ?? s.id)}</span>
        <span class="zone-nom">${s.nom}${CHEVRON}</span>
      </a>
    </li>`).join('');
}

function dessinerSphere(sphere, onglet) {
  const vue = $('#sphere');
  vue.style.setProperty('--couleur', sphere.couleur);
  $('#titre-sphere').textContent = sphere.nom;
  $('#titre-sphere').classList.toggle('titre-long', sphere.nom.length > 13);   // un nom long tient sur une ligne
  $('#motif-sphere').innerHTML = svg(sphere.icone ?? sphere.id);
  $('#onglets').hidden = sphere.id === 'sport' || sphere.id === 'parametres';   // Paramètres : une seule liste défilante, pas d'onglets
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
  if (sphere.id === 'parametres' && !onglet.mdj) { dessinerParametres(onglet.id); return; }
  if (onglet.vue) { afficherVue(onglet.vue); return; }
  $('#contenu').innerHTML = `
    <div class="panneau" data-onglet="${onglet.id}">
      <h2>${onglet.nom}</h2>
      <p class="vide">À construire.</p>
    </div>`;
}

// ---------- Vues construites (chargées à la demande) ----------
// les écrans de la garde-robe chargent d'abord mes couleurs ajoutées
const avecCouleurs = (f) => (c) => Promise.all([import('./garde-robe/couleurs.js').then((m) => m.chargerCouleurs()), import('./garde-robe/reglages.js').then((m) => m.chargerReglages())]).then(() => f(c));
const VUES = {
  'dressing': avecCouleurs((c) => import('./garde-robe/dressing.js').then((m) => m.afficherDressing(c, svg))),
  'tenues': avecCouleurs((c) => import('./garde-robe/tenues.js').then((m) => m.afficherTenues(c, svg))),
  'stats': avecCouleurs((c) => import('./garde-robe/stats.js').then((m) => m.afficherStats(c, svg))),
  'wishlist': avecCouleurs((c) => import('./garde-robe/wishlist.js').then((m) => m.afficherWishlist(c, svg))),
  'vente': avecCouleurs((c) => import('./garde-robe/vente.js').then((m) => m.afficherVente(c, svg))),
  'parametres-garde-robe': (c) => dessinerParametresGardeRobe(c),
  'parametres-sommeil': (c) => import('./sante/sommeil.js').then((m) => m.afficherReglagesSommeil(c, svg)),
  // Relations : une fiche d'identité par personne, rangées par tags
  'contacts': (c) => import('./relations/contacts.js').then((m) => m.afficherContacts(c, svg)),
  'agenda-relations': (c) => import('./relations/contacts.js').then((m) => m.afficherAgenda(c, svg)),
  'arbre-relations': (c) => import('./relations/arbre.js').then((m) => m.afficherArbre(c, svg)),
  'cadeaux-relations': (c) => import('./relations/cadeaux.js').then((m) => m.afficherCadeaux(c, svg)),
  'tags-relations': (c) => import('./relations/contacts.js').then((m) => m.afficherTags(c, svg)),
  // Objectifs : mes objectifs SMART
  'objectifs': (c) => import('./objectifs/objectifs.js').then((m) => m.afficherObjectifs(c, svg)),
  'suivi': (c) => import('./objectifs/suivi.js').then((m) => m.afficherSuivi(c, svg)),
  // Cinémathèque : livres, films, séries et animés (même écran de collection)
  'livres': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'livres')),
  'films': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'films', 'Film')),
  'series': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'films', 'Série')),
  'webtoons': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'webtoons')),
  'animes': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'films', 'Animé')),
  // Journal : mon bullet journal
  'journal': (c) => import('./journal/journal.js').then((m) => m.afficherJournal(c, svg)),
  'memos': (c) => import('./journal/journal.js').then((m) => m.afficherMemos(c, svg)),
  'listes': (c) => import('./journal/journal.js').then((m) => m.afficherListes(c, svg)),
  // Sport : catalogue des sports, puis espace dédié au badminton
  'sports': (c) => import('./sport/index.js').then((m) => m.afficherSports(c, svg)),
  'seances': (c) => import('./sport/badminton.js').then((m) => m.afficherSport(c, svg, 'seances')),
  'matchs': (c) => import('./sport/badminton.js').then((m) => m.afficherSport(c, svg, 'matchs')),
  'classement': (c) => import('./sport/classement.js').then((m) => m.afficherClassement(c, svg)),
  'explorer': (c) => import('./loisir/explorer.js').then((m) => m.afficherExplorer(c, svg)),
  // Beauté : inventaire de mes produits, un écran par rayon
  'skin-care': (c) => import('./beaute/inventaire.js').then((m) => m.afficherInventaire(c, svg, 'Skin care')),
  'maquillage': (c) => import('./beaute/inventaire.js').then((m) => m.afficherInventaire(c, svg, 'Maquillage')),
  'routines': (c) => import('./beaute/routine.js').then((m) => m.afficherRoutine(c, svg)),
  'cycle': (c) => import('./beaute/cycle.js').then((m) => m.afficherCycle(c, svg)),
  'voyages': (c) => import('./voyages/voyages.js').then((m) => m.afficherVoyages(c, svg)),
  'valise-type': (c) => import('./voyages/valise.js').then((m) => m.afficherValise(c, svg, { type: true })),
  'corps': (c) => import('./sante/corps.js').then((m) => m.afficherCorps(c, svg)),
  'stats-sante': (c) => import('./sante/statistiques.js').then((m) => m.afficherStatistiquesSante(c, svg)),
  'parfums': (c) => import('./beaute/parfums.js').then((m) => m.afficherParfums(c, svg)),
};
// Chaque vue dessine dans son propre cadre : si on change vite d'onglet, un ancien chargement qui finit en retard
// dessine dans un cadre déjà retiré de la page et ne remplace pas l'onglet affiché.
function afficherVue(nom) {
  const cadre = document.createElement('div'); cadre.className = 'cadre-vue';
  $('#contenu').replaceChildren(cadre);
  Promise.resolve().then(() => VUES[nom]?.(cadre)).catch(() => { cadre.innerHTML = '<div class="panneau"><p class="vide">Impossible d’ouvrir cette partie.</p></div>'; });
}

// ---------- Paramètres › Garde-robe : sauvegarde ----------
function dessinerParametresGardeRobe(c) {
  const cibleListes = c.querySelector('#gr-mes-listes');
  import('./garde-robe/mes-listes.js').then((m) => { if (cibleListes.isConnected) m.afficherMesListes(cibleListes, svg); });
}
// Paramètres › Synchronisation et sauvegarde : un seul endroit pour toutes les sphères
function dessinerParametresSynchro(c) {
  c.innerHTML = `
    <div class="panneau">
      <h2>Synchronisation Drive (toutes les sphères sauf Méthode des J)</h2>
      <form class="gr-pile" id="gr-form-synchro">
        <label class="gr-champ">Adresse de synchronisation<input type="url" inputmode="url" id="gr-adresse" autocomplete="off" spellcheck="false"></label>
        <button type="submit" class="gr-pilule">${svg('synchro')}<span>Synchroniser maintenant</span></button>
        <p class="gr-message" id="gr-etat-synchro" role="status"></p>
      </form>
    </div>
    <div class="panneau">
      <h2>Sauvegarde de toutes les sphères</h2>
      <div class="gr-pile">
        <button type="button" class="gr-pilule" id="gr-exporter">${svg('exporter')}<span>Exporter ma garde-robe</span></button>
        <label class="gr-pilule gr-pilule-claire">${svg('importer')}<span>Importer une sauvegarde</span><input type="file" accept=".json,application/json" id="gr-importer" hidden></label>
        <p class="gr-message" id="gr-message" role="status"></p>
      </div>
    </div>
    <div class="panneau">
      <h2>Méthode des J</h2>
      <a class="param-ligne" href="#/parametres/methode-des-j"><span>Sa propre synchronisation et ses sauvegardes</span>${CHEVRON}</a>
    </div>`;
  // synchronisation Drive
  import('./garde-robe/synchro.js').then((s) => {
    if (!c.isConnected) return;
    const etat = $('#gr-etat-synchro');
    const dire = () => { if (!etat.isConnected) { window.removeEventListener('gr-synchro-faite', dire); return; } const d = s.derniereSynchro(); etat.textContent = d ? `Dernière synchronisation : ${new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : ''; };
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
  // Importer : choisir entre ajouter (fusion, le plus récent l'emporte) et remplacer tout (restauration exacte, après confirmation)
  $('#gr-importer').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const [{ importer, restaurer }, { preparerFenetre }] = await Promise.all([import('./garde-robe/donnees.js'), import('./garde-robe/commun.js')]);
    const dlg = preparerFenetre('gr-dlg-import');
    dlg.setAttribute('aria-labelledby', 'gr-titre-import');
    const entete = `<div class="gr-entete"><h1 id="gr-titre-import">Importer</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>`;
    dlg.innerHTML = `<div class="gr-form">${entete}<div class="gr-pile">
        <button type="button" class="gr-pilule" data-choix="ajouter">${svg('importer')}<span>Ajouter à ma garde-robe</span></button>
        <button type="button" class="gr-pilule gr-pilule-claire" data-choix="remplacer">${svg('synchro')}<span>Remplacer tout</span></button></div></div>`;
    const lancer = async (choix) => {
      dlg.close();
      try {
        const n = await (choix === 'ajouter' ? importer(f) : restaurer(f));
        $('#gr-message').textContent = `${n} objet${n > 1 ? 's' : ''} ${choix === 'ajouter' ? 'importé' : 'restauré'}${n > 1 ? 's' : ''}.`;
      } catch (err) { $('#gr-message').textContent = err.message; }
    };
    dlg.onclick = (ev) => {
      const b = ev.target.closest('[data-choix]'); if (!b) return;
      if (b.dataset.choix === 'remplacer') {   // confirmation dans la même fenêtre : c'est la seule action qui supprime
        dlg.innerHTML = `<div class="gr-form">${entete}<p class="gr-alerte" data-ok="false">Ce qui n’est pas dans la sauvegarde sera supprimé, ici et sur les autres appareils.</p>
          <div class="gr-pile"><button type="button" class="gr-pilule" data-choix="confirmer">${svg('synchro')}<span>Remplacer tout</span></button></div></div>`;
      } else lancer(b.dataset.choix === 'confirmer' ? 'remplacer' : 'ajouter');
    };
    dlg.showModal();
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
  clair.content = choix === 'sombre' ? '#201820' : '#FFFFFF';
  sombre.content = choix === 'clair' ? '#FFFFFF' : '#201820';
  // Méthode des J suit le même thème
  const lien = $('#mdj').contentDocument?.querySelector('link[href="style-reves-sombre.css"]');
  if (lien) lien.media = choix === 'sombre' ? 'all' : choix === 'clair' ? 'not all' : '(prefers-color-scheme: dark)';
  // Méthode des J recharge ses couleurs (le code qui dessine les graphiques a une version claire et une sombre)
  if ($('#mdj').getAttribute('src')) $('#mdj').contentWindow?.location.reload();
}
// Paramètres : une seule liste défilante, des titres et des traits entre les zones (plus d'onglets)
function dessinerParametres(ancre) {
  const actuel = lireTheme();
  const zone = (id, titre, corps) => `<section class="param-zone" id="param-${id}" aria-labelledby="param-t-${id}"><h2 class="param-titre" id="param-t-${id}">${titre}</h2>${corps}</section>`;
  $('#contenu').innerHTML = `<div class="param-liste">
    ${zone('apparence', 'Apparence', `<div class="choix" role="radiogroup" aria-label="Thème">
      ${THEMES.map(([v, nom]) => `<button type="button" role="radio" aria-checked="${v === actuel}" data-theme-choix="${v}">${nom}</button>`).join('')}
    </div>`)}
    ${zone('synchro', 'Synchronisation et sauvegarde', '<div id="param-sy"></div>')}
    ${zone('garde-robe', 'Garde-robe', '<div id="param-gr"><div id="gr-mes-listes"></div></div>')}
    ${zone('sommeil', 'Sommeil', '<div id="param-so"></div>')}
    ${zone('methode-des-j', 'Méthode des J', `<a class="param-ligne" href="#/parametres/methode-des-j"><span>Planning, niveaux, apparence et règles</span>${CHEVRON}</a>`)}
  </div>`;
  $('#contenu').querySelectorAll('[data-theme-choix]').forEach((b) => b.addEventListener('click', () => {
    appliquerTheme(b.dataset.themeChoix);
    $('#contenu').querySelectorAll('[data-theme-choix]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  }));
  dessinerParametresSynchro($('#param-sy'));
  dessinerParametresGardeRobe($('#param-gr'));
  import('./sante/sommeil.js').then((m) => { const c = $('#param-so'); if (c) return m.afficherReglagesSommeil(c, svg); });
  if (ancre && ancre !== 'general') requestAnimationFrame(() => $('#param-' + (ancre === 'garde-robe' ? 'synchro' : ancre))?.scrollIntoView({ block: 'start' }));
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
    dessinerRaccourcis();
  }
  // barre d'état claire : gris dans les sphères (fond gris), blanc sur l'accueil (pas d'encadré blanc)
  const barre = document.querySelector('meta[name="theme-color"]');
  if (barre && document.documentElement.dataset.theme !== 'sombre') barre.content = nouvel.sphere ? '#F0EDEE' : '#FFFFFF';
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
  if (etat.sphere?.id === 'parametres' && etat.onglet?.mdj) { remplacerAdresse('#/parametres/general'); return; }   // des réglages de Méthode des J vers la liste
  if (history.state?.depuisAccueil) history.back();
  else location.replace('#/');
});

window.addEventListener('hashchange', () => {
  // Une sphère ouverte depuis l'accueil : marquer l'entrée pour que le bouton maison fasse « retour ».
  if (lireAdresse().sphere && !etat.sphere) history.replaceState({ depuisAccueil: true }, '');
  naviguer();
  // (rappel « À ne pas oublier » retiré le 5 décembre 2026)
});

dessinerAccueil();
// Rattrapage de la finalisation à 18 h et vérification au retour dans l'application.
async function verifierSommeilAccueil() { try { const m = await import('./sante/sommeil.js'); await m.verifierFinalisationSommeil(); await dessinerRaccourcis(); } catch { /* stockage indisponible */ } }
verifierSommeilAccueil();
// à minuit, l'accueil passe au nouveau jour même si l'appli reste ouverte
(function minuit() { const n = new Date(), p = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5); setTimeout(() => { verifierSommeilAccueil(); minuit(); }, p - n); })();
window.addEventListener('focus', verifierSommeilAccueil);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifierSommeilAccueil(); });
function programmerFinalisationSommeil() {
  const maintenant = new Date(), prochain = new Date(maintenant); prochain.setHours(18, 0, 0, 0);
  if (prochain <= maintenant) prochain.setDate(prochain.getDate() + 1);
  setTimeout(async () => { await verifierSommeilAccueil(); programmerFinalisationSommeil(); }, prochain - maintenant);
}
programmerFinalisationSommeil();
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

// l'accueil se met à jour quand on passe midi (routine du matin) et 18 h (routine du soir)
{ let derniere = new Date().getHours(); setInterval(() => { const h = new Date().getHours(); if (h !== derniere) { derniere = h; if ([4, 5, 12, 18].includes(h)) dessinerRaccourcis(); } }, 60000); }
