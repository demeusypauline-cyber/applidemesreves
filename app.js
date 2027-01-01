// L'appli de mes rêves — squelette.
// Un écran principal avec une zone par sphère ; chaque sphère a sa propre barre d'onglets ;
// le bouton maison ramène à l'écran principal. Adresse : #/<sphère>/<onglet>.

import { icones } from './icones.js';
import './liste-deroulante.js';
import './garde-robe/cible.js';
import { appliquerLecture, groupesRanges, lireSpheres } from './garde-robe/appareil.js';
appliquerLecture();   // taille du texte, animations, contraste, vibrations

// Une fenêtre (pop-up) ne se ferme que par sa croix (ou ses boutons Enregistrer, Supprimer…) : ni Échap, ni retour, ni toucher à côté (Pauline, 6 décembre 2026)
// Retour du téléphone répété : le navigateur ferme quand même la fenêtre ; je passe alors par le ×, qui enregistre.
document.addEventListener('cancel', (e) => { if (!(e.target instanceof HTMLDialogElement)) return; if (e.cancelable) e.preventDefault(); else e.target.querySelector('[data-fermer]')?.click(); }, true);
// Mes données vivent sur l'appareil : je demande au navigateur de ne jamais les effacer pour gagner de la place.
navigator.storage?.persist?.().catch(() => {});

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
    { id: 'wishlist', nom: 'Wishlist', icone: 'coeurcadeau', vue: 'envies-relations' },
    { id: 'arbre', nom: 'Mon arbre', icone: 'arbre', vue: 'arbre-relations' },
    { id: 'agenda', nom: 'Agenda', icone: 'planning', vue: 'agenda-relations' },
  ] },
  { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe', couleur: 'var(--framboise)', onglets: [
    { id: 'dressing', nom: 'Dressing', icone: 'dressing', vue: 'dressing' },
    { id: 'tenues', nom: 'Tenues', icone: 'tenue', vue: 'tenues' },
    { id: 'stats', nom: 'Stats', icone: 'stats', vue: 'stats' },
    { id: 'wishlist', nom: 'Wishlist', icone: 'coeurcadeau', vue: 'wishlist' },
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
    { id: 'suivi', nom: 'Suivi', icone: 'stats', vue: 'cine-suivi' },
  ] },
  { id: 'voyages', nom: 'Voyages', icone: 'avion', couleur: 'var(--jaune-beurre)', onglets: [
    { id: 'liste', nom: 'Voyages', icone: 'avion', vue: 'voyages' },
    { id: 'valise-type', nom: 'Valise-type', icone: 'valise', vue: 'valise-type' },
  ] },
  { id: 'journal', nom: 'Journal', icone: 'journal', couleur: 'var(--framboise)', onglets: [
    { id: 'pages', nom: 'Journal', icone: 'journal', vue: 'journal' },
    { id: 'memos', nom: 'Mémos', icone: 'epingle', vue: 'memos' },
    { id: 'listes', nom: 'Listes', icone: 'afaire', vue: 'listes' },
    { id: 'idees', nom: 'Idées', icone: 'de', vue: 'idees' },
    { id: 'souvenirs', nom: 'Souvenirs', icone: 'livre', vue: 'souvenirs' },
    { id: 'explorer', nom: 'À explorer', icone: 'boussole', vue: 'explorer' },
  ] },
  { id: 'habitudes', nom: 'Habitudes', icone: 'flamme', couleur: 'var(--wine)', onglets: [
    { id: 'aujourdhui', nom: 'Aujourd’hui', icone: 'jour', vue: 'habitudes-jour' },
    { id: 'series', nom: 'Séries', icone: 'flamme', vue: 'habitudes-series' },
    { id: 'stats', nom: 'Stats', icone: 'stats', vue: 'habitudes-stats' },
  ] },
  { id: 'finances', nom: 'Finances', icone: 'portefeuille', couleur: 'var(--jaune-beurre)', onglets: [
    { id: 'budget', nom: 'Budget', icone: 'stats', vue: 'finances-budget' },
    { id: 'depenses', nom: 'Transactions', icone: 'ticket', vue: 'finances-depenses' },
    { id: 'abonnements', nom: 'Abonnements', icone: 'repetition', vue: 'finances-abonnements' },
    { id: 'dettes', nom: 'Dettes', icone: 'echange', vue: 'finances-dettes' },
    { id: 'epargne', nom: 'Épargne', icone: 'tirelire', vue: 'finances-epargne' },
  ] },
  { id: 'maison', nom: 'Maison', icone: 'foyer', couleur: 'var(--blush)', onglets: [
    { id: 'menage', nom: 'Ménage', icone: 'afaire', vue: 'maison-menage' },
    { id: 'courses', nom: 'Courses', icone: 'panier', vue: 'maison-courses' },
    { id: 'repas', nom: 'Repas', icone: 'couverts', vue: 'maison-repas' },
    { id: 'plantes', nom: 'Plantes', icone: 'feuille', vue: 'maison-plantes' },
    { id: 'objets', nom: 'Objets', icone: 'lampe', vue: 'maison-objets' },
  ] },
  { id: 'inspiration', nom: 'Inspiration', icone: 'etoile', couleur: 'var(--wine)', onglets: [
    { id: 'tableaux', nom: 'Tableaux', icone: 'photo', vue: 'inspiration-tableaux' },
    { id: 'idees', nom: 'Idées', icone: 'idee', vue: 'inspiration-idees' },
    { id: 'citations', nom: 'Citations', icone: 'citation', vue: 'inspiration-citations' },
  ] },
  { id: 'annee', nom: 'Mon année', icone: 'etoile', couleur: 'var(--framboise)', cache: true, onglets: [
    { id: 'bilan', nom: 'Mon année', icone: 'etoile', vue: 'annee' },
  ] },
  { id: 'parametres', nom: 'Paramètres', icone: 'reglages', couleur: 'var(--rose-doux)', cache: true, onglets: [
    { id: 'general', nom: 'Général', icone: 'reglages' },
    { id: 'apparence', nom: 'Apparence', icone: 'palette' },
    { id: 'accueil', nom: 'Accueil', icone: 'grille' },
    { id: 'garde-robe', nom: 'Garde-robe', icone: 'garderobe' },
    { id: 'methode-des-j', nom: 'Méthode des J', icone: 'methodej', mdj: 'set' },
    { id: 'puces', nom: 'Puces NFC', icone: 'nfc' },
    { id: 'synchro', nom: 'Synchronisation', icone: 'synchro' },
    { id: 'sauvegarde', nom: 'Sauvegarde', icone: 'donnees' },
  ] },
];

const svg = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icones[nom] ?? ''}</svg>`;
const $ = (sel) => document.querySelector(sel);

function lireAdresse() {
  const [, ancienId, ongletId] = location.hash.split('/');
  const sphereId = ancienId === 'loisir' ? 'cinematheque' : ancienId === 'beaute' && ongletId === 'cycle' ? 'sante' : ancienId;   // anciennes adresses : Cinémathèque, Cycle
  const sphere = spheres.find((s) => s.id === sphereId);
  if (!sphere) return { sphere: null, onglet: null };
  const ancienOnglet = sphere.id === 'sante' ? 'cycle' : sphere.id === 'relations' && ongletId === 'cadeaux' ? 'wishlist' : ongletId;   // Santé n'a qu'un écran : l'agenda (corps, sommeil, humeur et statistiques y sont)
  const onglet = sphere.onglets.find((o) => o.id === ancienOnglet) ?? sphere.onglets[0];
  return { sphere, onglet };
}

const CHEVRON = '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6l-6 6" /></svg>';

// ---------- Encadré du jour (accueil) : la date, puis ce qui est utile à cette heure-ci ----------
const dateLocale = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const hier = () => { const d = new Date(); d.setDate(d.getDate() - 1); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
async function dessinerRaccourcis() {
  const section = $('#raccourcis'), liste = $('#liste-raccourcis');
  if (!section || !liste) return;
  const aujourd = dateLocale();
  $('#bonjour').textContent = new Date().getHours() < 5 || new Date().getHours() >= 18 ? 'Bonsoir' : 'Bonjour'; dessinerAnnee();
  $('#jour-titre').textContent = majuscule(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
  const actions = [];
  const now = new Date(), h = now.getHours();   // seulement ce qui est utile à l'heure qu'il est
  let sommeil = null, nuitJour = {};   // etatSommeil garde sa valeur jusqu'au nouveau calcul : le curseur peut être utilisé pendant ce temps
  try {
    sommeil = await import('./sante/sommeil.js');
    await sommeil.verifierFinalisationSommeil();
    const cible = sommeil.jourDeLaNuit(aujourd, sommeil.heure(now)), nuits = await sommeil.lireNuits();
    const nuit = nuits.find((x) => x.date === cible) ?? {}, matin = nuits.find((x) => x.date === aujourd) ?? {};
    nuitJour = matin;
    const fait = (c) => (c === 'lever' ? matin : nuit)[c] && (c === 'lever' ? matin : nuit)[c + 'Reel'] !== false;
    // curseur à glisser : vers la droite je me couche, vers la gauche je me lève (heure réelle, rien d'inventé)
    const ok = (o, c) => o?.[c] && o[c + 'Reel'] !== false;
    const enCours = nuits.find((j) => j.siesteDebut);   // un sommeil commencé hier soir se termine aujourd'hui
    if (enCours) etatSommeil = { auLit: true, source: 'sieste', date: enCours.date, heure: enCours.siesteDebut };
    else if (h < 15 && ok(matin, 'coucher') && !ok(matin, 'lever')) etatSommeil = { auLit: true, source: 'matin', date: aujourd, heure: matin.coucher };
    else if (h >= 12 && ok(nuit, 'coucher')) etatSommeil = { auLit: true, source: 'soir', date: cible, heure: nuit.coucher };
    else etatSommeil = { auLit: false, source: ok(matin, 'lever') ? 'sieste-possible' : '', date: aujourd, heure: ok(matin, 'lever') ? ((matin.siestes ?? []).map((x) => x.lever).filter(Boolean).sort().pop() ?? matin.lever) : (nuits.filter((j) => ok(j, 'lever') || ok(j, 'coucher')).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null)?.[ok(nuits.filter((j) => ok(j, 'lever') || ok(j, 'coucher')).sort((a, b) => b.date.localeCompare(a.date))[0], 'lever') ? 'lever' : 'coucher'] ?? '' };   // l'heure affichée est le dernier réveil du jour, sieste comprise   // levée ce matin : tout sommeil commencé ensuite se classe à son réveil (traverse minuit = nuit, sinon ajouté à la nuit du jour)
  } catch { /* les raccourcis sommeil restent absents si les données ne sont pas accessibles */ }
  try {
    const { lireRoutine, journalBeaute, etapesDuJour } = await import('./beaute/routine.js');
    const [routine, journal] = await Promise.all([lireRoutine(), journalBeaute()]);
    // matin : de 6 h à midi ; soir : de 18 h à 3 h (après minuit, c'est encore le soir d'hier)
    for (const [moment, ouvert, date] of [['Matin', h >= 6 && h < 12, aujourd], ['Soir', h >= 18 || h < 3, h < 3 ? hier() : aujourd]]) {
      if (!ouvert) continue;
      const fiche = journal.find((x) => x.date === date), faits = new Set(fiche?.faits ?? []);
      const etapes = etapesDuJour(routine, fiche, date, moment);
      if (etapes.length && etapes.some((e) => !faits.has(e.id))) actions.push({ id: moment.toLowerCase(), titre: `Routine ${moment.toLowerCase()}`, detail: `${etapes.filter((e) => faits.has(e.id)).length}/${etapes.length}`, icone: 'routines' });
    }
  } catch { /* routine non configurée ou données indisponibles */ }
  try {
    const { journalVisible } = await import('./garde-robe/donnees.js');
    const ports = await journalVisible();
    if (!ports.some((x) => x.date === aujourd)) actions.push({ id: 'tenue', titre: 'Tenue du jour', icone: 'garderobe' });
  } catch { /* une donnée indisponible ne bloque pas l'accueil */ }
  let jours = [], cycle = null, ecritAuj = true;
  try {
    const { joursCycle, calculer } = await import('./beaute/cycle.js');
    jours = await joursCycle(); cycle = calculer(jours, aujourd);
    const ecart = (d) => Math.round((new Date(d + 'T12:00:00') - new Date(aujourd + 'T12:00:00')) / 864e5);
    if (cycle.prochainesRegles && ecart(cycle.prochainesRegles) <= 2 && !jours.some((x) => x.date === aujourd && x.regles)) {
      actions.push({ id: 'cycle', titre: 'Actualiser mon cycle', icone: 'jour' });
    }
  } catch { /* pas encore de données de cycle */ }
  try {   // habitudes restantes, ménage du jour, plantes à arroser
    const { tousLesObjets } = await import('./garde-robe/donnees.js');
    const tous = (await tousLesObjets()).filter((o) => !o.supprime);
    dessinerSerie(tous, aujourd);
    ecritAuj = tous.some((o) => o.nature === 'page-journal' && o.date === aujourd && (o.texte?.trim() || (o.lumieres ?? []).some((x) => x?.trim())));
    const [hb, ma] = await Promise.all([import('./habitudes/habitudes.js'), import('./maison/maison.js')]);
    const faitsDuJour = (await import('./habitudes/auto.js')).joursComplets(tous).get(aujourd) ?? {};   // celles qui se cochent toutes seules comprises
    const restantes = tous.filter((o) => o.nature === 'habitude' && (faitsDuJour[o.id] ?? 0) < hb.cible(o) && !hb.estRepos(o, aujourd)).length;
    if (restantes) actions.push({ id: 'habitudes', titre: 'Habitudes', detail: `${restantes} à faire`, icone: 'flamme' });
    const dues = tous.filter((o) => o.nature === 'tache-maison' && ma.joursRestants(o, aujourd) <= 0).length;
    if (dues) actions.push({ id: 'menage', titre: 'Ménage', detail: `${dues} à faire`, icone: 'afaire' });
    // anniversaires dans la semaine : le prénom et le nombre de jours, un toucher ouvre l'agenda
    const { evenements } = await import('./relations/dates.js');
    for (const { c, e } of tous.filter((o) => o.nature === 'contact').flatMap((c) => evenements(c).map((e) => ({ c, e }))).filter((x) => x.e.anniv && x.e.dans <= 7).sort((a, b) => a.e.dans - b.e.dans).slice(0, 3)) actions.unshift({ id: 'anniversaire', titre: `Anniversaire de ${c.prenom || c.nom}`, detail: e.dans ? (e.dans === 1 ? 'Demain' : `Dans ${e.dans} jours`) : 'Aujourd’hui', icone: 'gateau', alerte: true });
    const soif = tous.filter((o) => o.nature === 'plante' && ma.joursRestants({ ...o, debut: aujourd }, aujourd) <= 0).length;
    if (soif) actions.push({ id: 'plantes', titre: 'Plantes', detail: `${soif} à arroser`, icone: 'larme' });
    const { joursARendre, texteRendu, livresSepares, GENRES } = await import('./loisir/collection.js');   // livres empruntés à rendre : alerte à 3 jours ou moins
    const aRendre = tous.filter((o) => o.nature === 'livre').flatMap((o) => livresSepares(o, GENRES.livres)).map((o) => ({ o, n: joursARendre(o, aujourd) })).filter((x) => x.n !== null && x.n <= 3).sort((a, b) => a.n - b.n);
    const { sorties, pageDuTitre } = await import('./loisir/suivi.js');   // un film, une série, un livre que j'attends sort aujourd'hui
    for (const o of sorties(tous.filter((x) => ['film', 'livre', 'webtoon'].includes(x.nature)), aujourd).filter((x) => x.sortie === aujourd).slice(0, 2)) actions.unshift({ id: 'sortie', page: `#/cinematheque/${pageDuTitre(o)}`, titre: o.titre, detail: 'Sort aujourd’hui', icone: 'ticket' });
    for (const m of tous.filter((x) => x.nature === 'memo' && x.rappel && x.rappel <= aujourd).sort((a, b) => a.rappel.localeCompare(b.rappel)).slice(0, 3)) actions.unshift({ id: 'memo', page: '#/journal/memos', titre: m.titre || String(m.texte ?? '').replace(/[☐☑]\s*/g, '').split('\n')[0].slice(0, 40) || 'Mémo', detail: 'Rappel', icone: 'epingle', alerte: true });
    for (const { o, n } of aRendre) actions.unshift({ id: 'livre-rendre', livre: o.id, titre: `Rendre « ${o.titre} »`, detail: texteRendu(n), icone: 'attention', alerte: true });
  } catch { /* les nouvelles sphères n'ont pas encore de données */ }
  if (h >= 21 && !ecritAuj) actions.push({ id: 'soir-journal', page: '#/journal/pages', titre: 'Ma journée', detail: 'À écrire', icone: 'journal' });
  if (!section.isConnected) return;
  const { muettes } = lireSpheres(), DE = { matin: 'beaute', soir: 'beaute', tenue: 'garde-robe', cycle: 'sante', habitudes: 'habitudes', menage: 'maison', plantes: 'maison', anniversaire: 'relations', sortie: 'cinematheque', 'livre-rendre': 'cinematheque', memo: 'journal', dette: 'finances', 'soir-journal': 'journal' };   // rappels coupés dans Paramètres › Sphères
  if (muettes.length) for (let i = actions.length - 1; i >= 0; i--) if (muettes.includes(DE[actions[i].id])) actions.splice(i, 1);
  const sur = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);   // titres et prénoms écrits par moi
  for (const x of actions) { x.titre = sur(x.titre); x.detail = x.detail && sur(x.detail); }
  liste.innerHTML = actions.map((x) => x.id.startsWith('sommeil-')
    ? `<li class="raccourci-item-sommeil"><button type="button" class="raccourci raccourci-sommeil" data-raccourci="${x.id}" aria-label="${x.titre}" title="${x.titre}"><span class="raccourci-icone">${svg(x.icone)}</span></button></li>`
    : `<li><button type="button" class="raccourci${x.alerte ? ' raccourci-alerte' : ''}" data-raccourci="${x.id}"${x.page ? ` data-page="${x.page}"` : ''}${x.livre ? ` data-livre="${sur(x.livre)}"` : ''} aria-label="${x.titre}${x.detail ? ' : ' + x.detail : ''}" title="${x.titre}${x.detail ? ' : ' + x.detail : ''}"><span class="raccourci-icone">${svg(x.icone)}</span><span class="raccourci-texte"><b>${x.titre}</b>${x.detail ? `<small>${x.detail}</small>` : ''}</span></button></li>`).join('');
  liste.hidden = !actions.length;
  const g = $('#jour-glisse');
  if (g && !g.querySelector('.tire, .arrive')) g.innerHTML = sommeil ? `<div class="glisse${etatSommeil.auLit ? ' au-lit' : ''}" role="switch" tabindex="0" aria-checked="${etatSommeil.auLit}" aria-label="Glisser vers la droite pour me coucher, vers la gauche pour me lever"><span class="glisse-fond"><i>${svg('soleil')}</i>${etatSommeil.heure ? `<b>${etatSommeil.heure.replace(':', ' h ')}</b>` : '<b></b>'}<i>${svg('lune')}</i></span><span class="glisse-bouton">${svg(etatSommeil.auLit ? 'lune' : 'soleil')}</span></div>` : '';
  // comment je me suis réveillée : un réveil (obligée) ou de mon plein gré ; sert à trouver ma durée de sommeil idéale
  $('#jour-reveil').innerHTML = sommeil
    ? `<div class="jour-choix" role="group" aria-label="Réveil par une alarme"><button type="button" class="so-humeur" data-jour-reveil="alarme" title="Réveil par une alarme" aria-label="Réveil par une alarme" aria-pressed="${!etatSommeil.auLit && !!nuitJour.lever && sommeil.typeReveil(nuitJour) === 'alarme'}"${etatSommeil.auLit || !nuitJour.lever ? ' disabled' : ''}>${svg('reveil')}</button></div>` : '';
  // fatigue et humeur du jour : un toucher note, un second toucher sur le même choix efface
  if (sommeil) {
    const ligne = (champ, noms, dessin, nom) => `<div class="jour-choix" role="group" aria-label="${nom}">${noms.map((t, i) => `<button type="button" class="so-humeur" data-jour-${champ}="${i + 1}" title="${t}" aria-label="${t}" aria-pressed="${nuitJour[champ] === i + 1}">${dessin(i + 1)}</button>`).join('')}</div>`;
    $('#jour-forme').innerHTML = ligne('forme', sommeil.FORMES, (n) => sommeil.batterie(n), 'Ma fatigue');
    $('#jour-humeur').innerHTML = ligne('humeur', sommeil.HUMEURS, sommeil.visage, 'Mon humeur');
  }
  // mon cycle, de trois jours avant à trois jours après
  const zoneCycle = $('#jour-cycle');
  if (cycle && cycle.periodes.length) {
    const plusJ = (n) => { const d = new Date(aujourd + 'T12:00:00'); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
    zoneCycle.innerHTML = `<a class="jour-cycle" href="#/sante/cycle" aria-label="Mon cycle, de trois jours avant à trois jours après">${[-3, -2, -1, 0, 1, 2, 3].map((n) => {
      const d = plusJ(n), t = cycle.etat.get(d) ?? '', x = jours.find((j) => j.date === d);
      // mêmes bandes continues que dans l'agenda : règles et prévues en framboise/pointillé, fertile en blush
      const bandeDe = (dd) => { const tt = cycle.etat.get(dd) ?? ''; return tt === 'regles' || tt === 'prevues' ? 'r' : tt === 'fertile' || tt === 'ovulation' || tt === 'ovulation-prevue' ? 'f' : ''; };
      const bande = bandeDe(d), bandeAttr = bande ? `data-bande="${bande}" ${n === -3 || bandeDe(plusJ(n - 1)) !== bande ? 'data-rg' : ''} ${n === 3 || bandeDe(plusJ(n + 1)) !== bande ? 'data-rd' : ''}` : '';
      return `<span class="jour-cycle-j"><small>${new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'narrow' })}</small><span class="sa-j" data-t="${t}" ${bandeAttr} ${t === 'regles' && x?.regles && x.moment ? `data-p="${x.moment}"` : ''} ${n === 0 ? 'aria-current="date"' : ''}><span class="sa-n">${Number(d.slice(8))}</span></span></span>`;
    }).join('')}</a>`;
  } else zoneCycle.innerHTML = '';
  demanderBudget();
}

// Budget du jour : le même que « Aujourd'hui » dans Méthode des J. Méthode des J tourne dans un cadre caché et envoie ses chiffres ; rien n'y est modifié.
let cadreBudget = null;
function demanderBudget() {
  const envoyer = () => { try { cadreBudget.contentWindow.postMessage('reves-budget', location.origin); } catch { /* cadre pas prêt */ } };
  if (cadreBudget) return envoyer();
  cadreBudget = document.createElement('iframe');
  cadreBudget.title = 'Méthode des J (budget du jour)'; cadreBudget.hidden = true; cadreBudget.tabIndex = -1; cadreBudget.setAttribute('aria-hidden', 'true');
  cadreBudget.addEventListener('load', () => { envoyer(); setTimeout(envoyer, 600); setTimeout(envoyer, 1800); });
  cadreBudget.src = 'methode-des-j/index.html';
  document.body.append(cadreBudget);
}
// « Synchroniser maintenant » : la Méthode des J part avec le reste (elle fait elle-même sa fusion)
let synchroDemandee = null;   // synchro lancée depuis les Paramètres, encore en cours
async function synchroniserMdj() {
  if (!$('#mdj').contentWindow?.MDJ_SYNCHRO) demanderBudget();
  for (let i = 0; i < 40; i++) {
    const f = $('#mdj').contentWindow?.MDJ_SYNCHRO ?? cadreBudget?.contentWindow?.MDJ_SYNCHRO;
    if (f) return f();
    await new Promise((ok) => setTimeout(ok, 250));
  }
  return 'pas de réponse';
}
const hm = (m) => { m = Math.round(m); return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); };
let dernierBudget = null;
let etatSommeil = { auLit: false, source: '', date: '', heure: '' };
function dessinerBudget(b = dernierBudget) {
  if (!b) return; dernierBudget = b;
  document.querySelectorAll('.jour-budget').forEach((zone) => dessinerBudgetDans(zone, b));
}
function dessinerBudgetDans(zone, b) {
  const prevu = b.mix.reduce((p, s) => p + s.m, 0);
  if (!(b.fait + prevu + b.libre)) { zone.innerHTML = ''; return; }
  const hachure = (c) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='10'%3E%3Cpath d='M3 0Q0 2.5 3 5T3 10' fill='none' stroke='%23${c.slice(1)}' stroke-width='1.2'/%3E%3C/svg%3E")`;
  const seg = [b.fait > 0 ? `<i class="fait" style="flex:${b.fait}" title="Déjà fait : ${hm(b.fait)}"></i>` : '<i class="fait" style="flex:none" title="Rien de fait pour l’instant"></i>',   // un petit bout noir arrondi donne déjà l'effet de mouvement
    ...b.mix.map((s) => `<i style="flex:${s.m};background-color:${s.c};${s.h ? `background-image:${hachure(s.h)}` : ''}" title="${s.nom} : ${hm(s.m)}"></i>`),
    b.libre ? `<i class="libre" style="flex:${b.libre}" title="Libre : ${hm(b.libre)}"></i>` : ''].join('');
  const reste = b.budget === null ? prevu + b.libre : Math.max(0, b.budget - b.fait);   // le temps qu'il reste, écrit dans la barre
  zone.innerHTML = `<a class="jour-budget-lien" href="#/parametres/methode-des-j" aria-label="Budget du jour : il reste ${hm(reste)}. Modifier le planning"><div class="jour-barre-cadre"><div class="jour-barre" role="img" aria-label="Répartition du budget du jour">${seg}</div><span class="jour-barre-reste">${hm(reste)}</span></div></a>`;
}
window.addEventListener('message', (e) => { if (e.origin === location.origin && [...document.querySelectorAll('iframe')].some((fr) => fr.contentWindow === e.source) && e.data?.type === 'reves-budget') dessinerBudget(e.data.budget); });

$('#raccourcis').addEventListener('click', async (e) => {
  const rv = e.target.closest('[data-jour-reveil]');
  if (rv) { const sommeil = await import('./sante/sommeil.js'); await sommeil.basculerAlarme(); return dessinerRaccourcis(); }
  const c = e.target.closest('[data-jour-forme],[data-jour-humeur]');
  if (c) {
    const sommeil = await import('./sante/sommeil.js'), champ = c.dataset.jourForme ? 'forme' : 'humeur';
    await sommeil.noterJour(champ, Number(c.dataset.jourForme ?? c.dataset.jourHumeur));
    return dessinerRaccourcis();
  }
});
async function changerSommeil(course) {   // course : fin du mouvement du curseur, à laisser se terminer avant de redessiner
  const m = await import('./sante/sommeil.js'), e = etatSommeil;
  try {
    if (!e.auLit) await (e.source === 'sieste-possible' ? m.commencerSieste(new Date()) : m.enregistrerHeureSommeil('coucher', new Date()));
    else if (e.source === 'sieste') await m.finirSieste(new Date());
    else if (e.source === 'soir') await m.finirSommeilDuSoir(e.date, new Date());   // moins de 15 min : erreur, le coucher est annulé ; sinon un sommeil sans minuit
    else await m.enregistrerHeureSommeil('lever', new Date());
    navigator.vibrate?.(30);
  } catch (err) { console.error('Enregistrement sommeil impossible', err); }
  await course; document.querySelector('.glisse-bouton.arrive')?.classList.remove('arrive');
  await dessinerRaccourcis();
}
(() => {
  const zone = $('#jour-glisse'); let depart = null, max = 0, bouton = null, auLit = false;
  zone.addEventListener('pointerdown', (ev) => {
    if (depart !== null || zone.querySelector('.arrive') || !ev.target.closest('.glisse-bouton')) return;
    bouton = ev.target.closest('.glisse-bouton');
    const piste = bouton.parentElement; auLit = piste.classList.contains('au-lit'); max = piste.clientWidth - bouton.offsetWidth - 8; depart = ev.clientX; bouton.setPointerCapture(ev.pointerId); bouton.classList.add('tire');
  });
  zone.addEventListener('pointermove', (ev) => {
    if (depart === null) return;
    const dx = ev.clientX - depart, x = auLit ? Math.min(0, Math.max(-max, dx)) : Math.max(0, Math.min(max, dx));
    bouton.style.transform = `translateX(${x}px)`; bouton.dataset.x = x;
    bouton.closest('.glisse').classList.toggle('decolle', Math.abs(x) > 6);   // le curseur a quitté sa forme : elle perd sa couleur
    // en glissant, le bouton prend le soleil (jaune) ou la lune (bordeaux) selon le côté où il se trouve
    const lune = (Math.abs(x) > max / 2) !== auLit, pos = bouton.parentElement.querySelectorAll('.glisse-fond i')[lune ? 1 : 0];
    if (bouton.dataset.c !== (lune ? 'lune' : 'soleil')) { bouton.dataset.c = lune ? 'lune' : 'soleil'; bouton.innerHTML = pos.innerHTML; }
  });
  const fin = async () => {
    if (depart === null) return;
    const x = Math.abs(Number(bouton.dataset.x || 0)), assez = max > 0 && x > max * 0.6; depart = null;
    bouton.classList.remove('tire'); delete bouton.dataset.x;
    if (assez) {   // il finit sa course du côté choisi et y reste pendant l'enregistrement ; le nouveau dessin le remplace au même endroit
      bouton.classList.add('arrive'); bouton.style.transform = `translateX(${auLit ? -max : max}px)`;
      return changerSommeil(new Promise((ok) => setTimeout(ok, 200)));
    }
    bouton.closest('.glisse')?.classList.remove('decolle'); bouton.style.transform = '';
    if (bouton.dataset.c) { delete bouton.dataset.c; bouton.innerHTML = bouton.parentElement.querySelectorAll('.glisse-fond i')[auLit ? 1 : 0].innerHTML; }
  };
  zone.addEventListener('pointerup', fin); zone.addEventListener('pointercancel', fin);
  zone.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest('.glisse')) { ev.preventDefault(); changerSommeil(); } });
})();
$('#liste-raccourcis').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-raccourci]'); if (!b) return;
  const id = b.dataset.raccourci; if (b.dataset.page) { location.hash = b.dataset.page; return; }
  if (id === 'tenue') {
    const { ouvrirTenueDuJour } = await import('./garde-robe/tenue-du-jour.js');
    await ouvrirTenueDuJour(svg);
    document.querySelector('#gr-dlg-jour')?.addEventListener('close', dessinerRaccourcis, { once: true });
  } else if (id === 'matin' || id === 'soir') {
    // la routine s'ouvre sur ce seul moment de la journée
    try { sessionStorage.setItem('routine-moment', id === 'matin' ? 'Matin' : 'Soir'); } catch { /* ignoré */ }
    location.hash = '#/beaute/routines';
  } else if (id === 'habitudes' || id === 'menage' || id === 'plantes') {
    location.hash = id === 'habitudes' ? '#/habitudes/aujourdhui' : id === 'menage' ? '#/maison/menage' : '#/maison/plantes';
  } else if (id === 'anniversaire') {
    location.hash = '#/relations/agenda';
  } else if (id === 'cycle') {
    location.hash = '#/sante/cycle';
  } else if (id === 'livre-rendre') {
    try { sessionStorage.setItem('reves-livre-ouvrir', b.dataset.livre); } catch { /* la liste s'ouvre seule */ }
    location.hash = '#/cinematheque/livres';
  }
});

function dessinerAccueil() {
  import('./objectifs/jour.js').then((m) => m.afficherJour($('#taches-accueil'), svg));
  $('#bouton-parametres').innerHTML = svg('reglages');
  $('#bouton-recherche').innerHTML = svg('recherche');
  $('#bouton-recherche').onclick = () => import('./garde-robe/recherche.js').then((m) => m.ouvrirRecherche(svg, spheres));
  // une tuile par sphère, comme une icône d'application : l'icône seule (le nom reste en info-bulle et pour la lecture d'écran)
  // sphères réunies en groupes repliables (l'état replié est gardé) ; une sphère hors groupe va dans « Autres »
  const { masquees } = lireSpheres(), groupes = groupesRanges(spheres).map(([nom, l]) => [nom, l.filter((x) => !masquees.includes(x.id))]);
  let replies = []; try { replies = JSON.parse(localStorage.getItem('reves-accueil-replies') ?? '[]'); } catch { /* ignoré */ }
  let rang = 0;
  $('#zones').innerHTML = groupes.filter(([, l]) => l.length).map(([nom, liste], g) => `
    <section class="groupe" data-groupe="${g}">
      <h2 class="groupe-titre"><button type="button" class="groupe-bascule" aria-expanded="${!replies.includes(nom)}" data-nom="${nom}"><span>${nom}</span>${svg('monter')}</button></h2>
      <ul class="zones" style="--n:${liste.length}"${replies.includes(nom) ? ' hidden' : ''}>${liste.map((s) => `
        <li style="--i:${rang}" data-c="${rang++ % 5}">
          <a class="zone" href="#/${s.id}" data-sphere="${s.id}" style="--couleur:${s.couleur}" aria-label="${s.nom}" title="${s.nom}">
            <span class="motif">${svg(s.icone ?? s.id)}</span>
            <span class="zone-nom">${s.nom}</span>
          </a>
        </li>`).join('')}</ul>
    </section>`).join('');
  $('#zones').onclick = (e) => {
    const b = e.target.closest('.groupe-bascule'); if (!b) return;
    const ferme = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(!ferme)); b.closest('.groupe').querySelector('.zones').hidden = ferme;
    replies = ferme ? [...replies, b.dataset.nom] : replies.filter((n) => n !== b.dataset.nom);
    try { localStorage.setItem('reves-accueil-replies', JSON.stringify(replies)); } catch { /* ignoré */ }
  };
}

// Ma série : les jours d'affilée où j'ai noté quelque chose (habitude, page, tenue, routine, séance, tâche). Jamais punitive : après un jour manqué elle est en pause pendant une semaine, puis disparaît.
function serieDuQuotidien(objets, auj) {
  const jours = new Set(), avant = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };
  for (const o of objets) {
    if (o.supprime) continue;
    if (o.date && (o.nature === 'habitude-jour' ? Object.values(o.faits ?? {}).some((n) => n > 0) : o.nature === 'page-journal' ? o.texte?.trim() || (o.lumieres ?? []).some(Boolean) : o.nature === 'beaute-jour' ? o.faits?.length : ['port', 'seance', 'seance-sport'].includes(o.nature))) jours.add(o.date);
    if (o.nature === 'tache') for (const x of o.journal ?? []) if (x.date) jours.add(x.date);
  }
  let k = 0; while (k < 8 && !jours.has(avant(auj, k))) k++;
  if (k > 7) return { n: 0, pause: false };
  let n = 0; while (jours.has(avant(auj, k + n))) n++;
  return { n, pause: k > 1 };
}
function dessinerSerie(objets, auj) {
  const { n, pause } = serieDuQuotidien(objets, auj), h = $('#jour-titre'); h.querySelector('.jour-serie')?.remove(); if (n < 3) return;
  h.insertAdjacentHTML('beforeend', `<span class="jour-serie" role="img" aria-label="${pause ? `Série de ${n} jours en pause` : `${n} jours d’affilée`}" title="${pause ? 'En pause' : 'Jours d’affilée'}">${svg(pause ? 'pause' : 'flamme')}${n}</span>`);
}
// Du 15 décembre au 31 janvier, l'accueil propose ma rétrospective ; le reste de l'année, elle est dans Journal › Souvenirs.
function dessinerAnnee() {
  const zone = $('#annee-accueil'), j = dateLocale(), saison = j.slice(5) >= '12-15' || j.slice(5) <= '01-31'; if (!zone) return;
  const an = j.slice(5) <= '01-31' ? Number(j.slice(0, 4)) - 1 : Number(j.slice(0, 4)); zone.hidden = !saison;
  zone.innerHTML = saison ? `<a class="annee-carte" href="#/annee/bilan/${an}"><b>${an}</b><span>Mon année</span>${CHEVRON}</a>` : '';
}
function dessinerSphere(sphere, onglet) {
  const vue = $('#sphere');
  vue.style.setProperty('--couleur', sphere.couleur);
  $('#titre-sphere').textContent = sphere.nom;
  $('#titre-sphere').classList.toggle('titre-long', sphere.nom.length > 13);   // un nom long tient sur une ligne
  $('#motif-sphere').innerHTML = svg(sphere.icone ?? sphere.id);
  $('#onglets').hidden = sphere.id === 'sport' || sphere.id === 'parametres' || sphere.onglets.length < 2;   // Paramètres, Sport, Santé : un seul écran, pas de barre d'onglets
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
  // Relations : une fiche d'identité par personne, rangées par tags
  'contacts': (c) => import('./relations/contacts.js').then((m) => m.afficherContacts(c, svg)),
  'agenda-relations': (c) => import('./relations/contacts.js').then((m) => m.afficherAgenda(c, svg)),
  'arbre-relations': (c) => import('./relations/arbre.js').then((m) => m.afficherArbre(c, svg)),
  'envies-relations': (c) => import('./relations/envies.js').then((m) => m.afficherEnvies(c, svg)),
  'tags-relations': (c) => import('./relations/contacts.js').then((m) => m.afficherTags(c, svg)),
  // Objectifs : mes objectifs SMART
  'objectifs': (c) => import('./objectifs/objectifs.js').then((m) => m.afficherObjectifs(c, svg)),
  'suivi': (c) => import('./objectifs/suivi.js').then((m) => m.afficherSuivi(c, svg)),
  // Cinémathèque : livres, films, séries et animés (même écran de collection)
  'cine-suivi': (c) => import('./loisir/suivi.js').then((m) => m.afficherSuivi(c, svg)),
  'livres': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'livres')),
  'films': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'films', 'Film')),
  'series': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'films', 'Série')),
  'webtoons': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'webtoons')),
  'animes': (c) => import('./loisir/collection.js').then((m) => m.afficherCollection(c, svg, 'films', 'Animé')),
  // Journal : mon bullet journal
  'annee': (c) => import('./journal/annee.js').then((m) => m.afficherAnnee(c, svg)),
  'journal': (c) => import('./journal/journal.js').then((m) => m.afficherJournal(c, svg)),
  'habitudes-jour': (c) => import('./habitudes/habitudes.js').then((m) => m.afficherHabitudesJour(c, svg)),
  'habitudes-series': (c) => import('./habitudes/habitudes.js').then((m) => m.afficherHabitudesSeries(c, svg)),
  'habitudes-stats': (c) => import('./habitudes/habitudes.js').then((m) => m.afficherHabitudesStats(c, svg)),
  'finances-budget': (c) => import('./finances/finances.js').then((m) => m.afficherBudget(c, svg)),
  'finances-depenses': (c) => import('./finances/finances.js').then((m) => m.afficherDepenses(c, svg)),
  'finances-abonnements': (c) => import('./finances/finances.js').then((m) => m.afficherAbonnements(c, svg)),
  'finances-dettes': (c) => import('./finances/dettes.js').then((m) => m.afficherDettes(c, svg)),
  'finances-epargne': (c) => import('./finances/finances.js').then((m) => m.afficherEpargne(c, svg)),
  'maison-menage': (c) => import('./maison/maison.js').then((m) => m.afficherMenage(c, svg)),
  'maison-courses': (c) => import('./maison/maison.js').then((m) => m.afficherCourses(c, svg)),
  'maison-repas': (c) => import('./maison/maison.js').then((m) => m.afficherRepas(c, svg)),
  'maison-objets': (c) => import('./maison/objets.js').then((m) => m.afficherObjets(c, svg)),
  'maison-plantes': (c) => import('./maison/maison.js').then((m) => m.afficherPlantes(c, svg)),
  'inspiration-idees': (c) => import('./inspiration/inspiration.js').then((m) => m.afficherIdees(c, svg)),
  'inspiration-tableaux': (c) => import('./inspiration/tableaux.js').then((m) => m.afficherTableaux(c, svg)),
  'inspiration-citations': (c) => import('./inspiration/inspiration.js').then((m) => m.afficherCitations(c, svg)),
  'memos': (c) => import('./journal/journal.js').then((m) => m.afficherMemos(c, svg)),
  'listes': (c) => import('./journal/journal.js').then((m) => m.afficherListes(c, svg)),
  'idees': (c) => import('./journal/envies.js').then((m) => m.afficherIdees(c, svg)),
  'souvenirs': (c) => import('./journal/envies.js').then((m) => m.afficherSouvenirs(c, svg)),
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
  'parfums': (c) => import('./beaute/parfums.js').then((m) => m.afficherParfums(c, svg)),
};
// Chaque vue dessine dans son propre cadre : si on change vite d'onglet, un ancien chargement qui finit en retard
// dessine dans un cadre déjà retiré de la page et ne remplace pas l'onglet affiché.
function afficherVue(nom) {
  const cadre = document.createElement('div'); cadre.className = 'cadre-vue';
  $('#contenu').replaceChildren(cadre);
  Promise.resolve().then(() => VUES[nom]?.(cadre)).catch(() => { cadre.innerHTML = '<div class="panneau"><p class="vide">Impossible d’ouvrir cette partie.</p></div>'; });
}

// ---------- Paramètres › Synchronisation : un seul endroit pour toutes les sphères ----------
function dessinerParametresSynchro(c) {
  c.innerHTML = `
      <form class="gr-pile" id="gr-form-synchro">
        <label class="gr-champ">Adresse de synchronisation<input type="url" inputmode="url" id="gr-adresse" autocomplete="off" spellcheck="false"></label>
        <label class="gr-champ">Clé secrète<input type="password" id="gr-cle" autocomplete="off" spellcheck="false"></label>
        <button type="submit" class="gr-pilule">${svg('synchro')}<span>Synchroniser maintenant</span></button>
        <button type="button" class="gr-pilule gr-pilule-claire" id="gr-copier-script">${svg('copier')}<span>Copier le script Drive</span></button>
        <p class="gr-message" id="gr-etat-synchro" role="status"></p>
      </form>`;
  // mon script, tel qu'il doit être collé sur script.google.com : tout d'un coup
  $('#gr-copier-script').onclick = async () => { const { informer } = await import('./garde-robe/commun.js'); try { const r = await fetch('garde-robe/drive-sync.gs', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); await navigator.clipboard.writeText(await r.text()); informer('Script copié'); } catch { informer('Copie impossible'); } };
  // synchronisation Drive
  import('./garde-robe/synchro.js').then((s) => {
    if (!c.isConnected) return;
    const etat = $('#gr-etat-synchro');
    const dire = () => { if (!etat.isConnected) { window.removeEventListener('gr-synchro-faite', dire); return; } const d = s.derniereSynchro(); etat.textContent = d ? `Dernière synchronisation : ${new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : ''; };
    // clé déjà enregistrée : des points le montrent (son texte n'est jamais réaffiché)
    const points = () => { $('#gr-cle').placeholder = s.cleSecrete() ? '••••••••••••' : ''; };
    $('#gr-adresse').value = s.adresse(); dire(); points();
    window.addEventListener('gr-synchro-faite', dire);
    const garder = () => {
      const url = $('#gr-adresse').value.trim();
      if ($('#gr-cle').value.trim()) s.changerCle($('#gr-cle').value);
      // une adresse qui n'est pas celle du script : refusée, l'ancienne reste (mes données et ma clé ne partent nulle part ailleurs)
      if (url && url !== s.adresse() && !/^https:\/\/script\.google\.com\/\S+\/exec$/.test(url)) { points(); etat.textContent = 'Cette adresse n’est pas celle du script : elle commence par https://script.google.com et finit par /exec.'; return false; }
      if (url !== s.adresse()) { s.changerAdresse(url); if (url) s.demarrerSynchroAuto(); }
      if (etat.textContent.startsWith('Cette adresse')) dire();
      points(); return true;
    };
    // la synchro continue si on quitte les Paramètres ; en revenant, on retrouve son état
    const suivre = async () => {
      etat.textContent = 'Synchronisation…';
      synchroDemandee ??= (async () => { const r = await s.synchroniser(); return r.etat === 'hors-ligne' ? { hors: true } : { j: await synchroniserMdj() }; })().finally(() => { synchroDemandee = null; });
      try { const r = await synchroDemandee; dire(); if (r.hors) etat.textContent = 'Pas de connexion Internet.'; else if (r.j) etat.textContent += ` · Méthode des J : ${r.j}`; }
      catch (err) { etat.textContent = /Clé/.test(err.message) ? 'La clé secrète est refusée (ou absente du script Drive).' : /^Script/.test(err.message) ? err.message : 'La synchronisation a échoué. Vérifie l’adresse.'; }
    };
    if (synchroDemandee) suivre();
    $('#gr-form-synchro').addEventListener('change', garder);   // gardé dès la saisie, même sans toucher le bouton
    $('#gr-form-synchro').addEventListener('submit', (e) => { e.preventDefault(); if (!garder()) return; if (s.adresse()) suivre(); else etat.textContent = ''; });
  });
}
// ---------- Paramètres › Sauvegarde : un fichier avec toute l'appli ----------
function dessinerParametresSauvegarde(c, apres) {
  c.innerHTML = `
      <div class="gr-pile">
        <label class="gr-champ">Mot de passe du fichier<input type="password" id="gr-mdp" placeholder="Facultatif" autocomplete="new-password" spellcheck="false"></label>
        <div class="param-deux"><button type="button" class="gr-pilule" id="gr-exporter">${svg('exporter')}<span>Exporter</span></button>
        <label class="gr-pilule gr-pilule-claire">${svg('importer')}<span>Importer</span><input type="file" accept=".json,application/json" id="gr-importer" hidden></label></div>
        <p class="gr-message" id="gr-message" role="status"></p>
      </div>`;
  $('#gr-exporter').addEventListener('click', async () => {
    const { exporter } = await import('./garde-robe/donnees.js');
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(await exporter($('#gr-mdp').value));
    lien.download = `appli-de-mes-reves-${dateLocale()}.json`;
    lien.click();
    $('#gr-message').textContent = 'Sauvegarde téléchargée.'; (await import('./garde-robe/appareil.js')).noterSauvegarde(); apres();
  });
  // Importer : on ajoute toujours à la garde-robe (fusion, le plus récent l'emporte) ; jamais de remplacement
  $('#gr-importer').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const { importer } = await import('./garde-robe/donnees.js');
    try {
      const infos = {}, n = await importer(f, $('#gr-mdp').value, infos);
      $('#gr-message').textContent = `${n} objet${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}. ${infos.messages.join(' ')}`.trim();
      if (infos.recharger) setTimeout(() => location.reload(), 2500);
    } catch (err) { $('#gr-message').textContent = err.message; }
  });
}
// ---------- Paramètres › Général ----------
const THEMES = [['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']];
const NUIT = matchMedia('(prefers-color-scheme: dark)');
NUIT.addEventListener('change', () => { if (lireTheme() === 'auto') appliquerTheme('auto'); });
function lireTheme() { try { return localStorage.getItem('reves-theme') || 'auto'; } catch { return 'auto'; } }
function appliquerTheme(choix) {
  const racine = document.documentElement;
  racine.dataset.theme = choix !== 'auto' ? choix : NUIT.matches ? 'sombre' : 'clair';   // Automatique : le thème du téléphone, écrit en clair pour que tous les styles le suivent
  try { localStorage.setItem('reves-theme', choix); } catch { /* préférence non gardée */ }
  // couleur de la barre d'état du téléphone
  const [clair, sombre] = document.querySelectorAll('meta[name="theme-color"]');
  clair.content = choix === 'sombre' ? '#000000' : '#FFFFFF';
  sombre.content = choix === 'clair' ? '#FFFFFF' : '#000000';
  // Méthode des J suit le même thème
  const lien = $('#mdj').contentDocument?.querySelector('link[href="style-reves-sombre.css"]');
  if (lien) lien.media = choix === 'sombre' ? 'all' : choix === 'clair' ? 'not all' : '(prefers-color-scheme: dark)';
  // Méthode des J recharge ses couleurs (le code qui dessine les graphiques a une version claire et une sombre)
  if ($('#mdj').getAttribute('src')) $('#mdj').contentWindow?.location.reload();
}
// Paramètres : un menu court, une page par sujet. Chaque ligne dit déjà où j'en suis ; la flèche ramène au menu.
function dessinerParametres(page) {
  const c = $('#contenu'), o = etatOnglet('parametres', page), reglages = import('./garde-robe/appareil.js');
  c.innerHTML = `<div class="param-page" data-page="${page}"></div>`; const z = c.firstElementChild;
  if (page === 'general') return dessinerMenuParametres(z, reglages);
  $('#titre-sphere').textContent = o.nom; $('#titre-sphere').classList.toggle('titre-long', o.nom.length > 13); $('#motif-sphere').innerHTML = svg(o.icone);
  if (page === 'apparence') {
    z.innerHTML = `<h2 class="param-titre">Thème</h2><div class="choix" role="radiogroup" aria-label="Thème">
      ${THEMES.map(([v, nom]) => `<button type="button" role="radio" aria-checked="${v === lireTheme()}" data-theme-choix="${v}">${nom}</button>`).join('')}</div><h2 class="param-titre">Texte</h2><div id="param-le"></div>`;
    z.querySelectorAll('[data-theme-choix]').forEach((b) => b.addEventListener('click', () => {
      appliquerTheme(b.dataset.themeChoix); z.querySelectorAll('[data-theme-choix]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    }));
    reglages.then((m) => m.afficherLecture($('#param-le'), svg));
  } else if (page === 'accueil') {
    z.innerHTML = '<div id="param-sp"></div>'; reglages.then((m) => m.afficherSpheres($('#param-sp'), svg, spheres, () => { dessinerAccueil(); dessinerRaccourcis(); }));
  } else if (page === 'garde-robe') {
    z.innerHTML = '<div id="gr-mes-listes"></div>'; const l = z.firstElementChild; import('./garde-robe/mes-listes.js').then((m) => { if (l.isConnected) m.afficherMesListes(l, svg); });
  } else if (page === 'puces') { z.innerHTML = '<div></div>'; const l = z.firstElementChild; import('./garde-robe/nfc.js').then((m) => { if (l.isConnected) m.afficherPuces(l, svg); });
  } else if (page === 'synchro') dessinerParametresSynchro(z);
  else {
    z.innerHTML = '<div id="param-sy"></div><h2 class="param-titre">Données</h2><div id="param-do"></div>';
    const chiffres = () => reglages.then((m) => { if (z.isConnected) m.afficherDonnees($('#param-do'), svg, spheres); }); dessinerParametresSauvegarde($('#param-sy'), chiffres); chiffres();
  }
}
const etatOnglet = (sphere, id) => spheres.find((s) => s.id === sphere).onglets.find((o) => o.id === id);
async function dessinerMenuParametres(z, reglages) {
  const detail = { apparence: THEMES.find(([v]) => v === lireTheme())?.[1] ?? '', 'garde-robe': 'Catégories, occasions, règles', puces: 'Coucher et lever', 'methode-des-j': 'Planning, niveaux et règles' };
  const quand = (t, sinon) => { if (!t) return sinon; const d = new Date(t), j = d.toDateString() === new Date().toDateString(); return j ? `Aujourd’hui à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : `Le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`; };
  z.innerHTML = `<ul class="param-menu">${spheres.find((s) => s.id === 'parametres').onglets.filter((o) => o.id !== 'general').map((o) => `<li><a href="#/parametres/${o.id}" data-param="${o.id}">${svg(o.icone)}<span><b>${o.nom}</b><small>${detail[o.id] ?? '&nbsp;'}</small></span>${CHEVRON}</a></li>`).join('')}</ul><div id="param-ve"></div>`;
  z.onclick = (e) => { const a = e.target.closest('a[data-param]'); if (!a || e.ctrlKey || e.metaKey) return; e.preventDefault(); history.pushState({ depuisListe: true }, '', a.getAttribute('href')); naviguer(); window.scrollTo(0, 0); };
  const dire = (id, t) => { const s = z.querySelector(`[data-param="${id}"] small`); if (s) s.textContent = t; };
  const [m, s] = await Promise.all([reglages, import('./garde-robe/synchro.js')]); if (!z.isConnected) return;
  const n = spheres.filter((x) => !x.cache).length, caches = m.lireSpheres().masquees.length;
  dire('accueil', caches ? `${n - caches} sphères, ${caches} cachée${caches > 1 ? 's' : ''}` : `${n} sphères`);
  dire('synchro', s.adresse() ? quand(s.derniereSynchro(), 'Jamais faite') : 'À configurer'); dire('sauvegarde', quand(m.derniereSauvegarde(), 'Jamais faite'));
  m.afficherVersion(z.querySelector('#param-ve'), svg);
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

// Mise en page « Spotify » (spotify.css), aux couleurs de l'appli, claire ou sombre selon le thème choisi.
const STYLE_SPOTIFY = true;   // toutes les sphères et l'accueil ; false = le style d'avant
function appliquerStyle() {
  const racine = document.documentElement, avant = racine.dataset.style, choix = lireTheme(), oui = STYLE_SPOTIFY;
  if (oui) racine.dataset.style = 'spotify'; else delete racine.dataset.style;
  if (!oui && !avant) return;
  const [clair, sombre] = document.querySelectorAll('meta[name="theme-color"]'), [c, n] = oui ? ['#FF9CC5', '#C2185F'] : ['#FFFFFF', '#000000'];   // la barre du téléphone continue le haut de la page
  clair.content = choix === 'sombre' ? n : c; sombre.content = choix === 'clair' ? c : n;
}

// Écran vide, le même partout : la grande icône de l'onglet et un seul bouton. Les écrans disent seulement quoi ajouter ; l'icône est posée ici.
new MutationObserver(() => {
  for (const v of document.querySelectorAll('#contenu .gr-vide:not([data-pret])')) {
    v.dataset.pret = ''; const plus = v.querySelector('.gr-pilule');
    if (plus && etat.onglet && !v.querySelector('[data-tout]')) plus.insertAdjacentHTML('beforebegin', `<span class="vide-icone">${svg(etat.sphere.onglets.length > 1 ? etat.onglet.icone : etat.sphere.icone ?? etat.sphere.id)}</span>`);
  }
}).observe($('#contenu'), { childList: true, subtree: true });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-plus]'); if (b) (b.closest('dialog') ?? $('#contenu')).querySelector('.gr-plus')?.click(); });

function appliquer(nouvel) {
  appliquerStyle();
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
  if (barre && !document.documentElement.dataset.style && document.documentElement.dataset.theme !== 'sombre') barre.content = nouvel.sphere ? '#FFFFFF' : '#FFFFFF';
  if (nouvel.sphere) document.documentElement.dataset.sphere = nouvel.sphere.id; else delete document.documentElement.dataset.sphere;   // le rose de la sphère (rose.css)
  appliquerStyle();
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
  if (etat.sphere?.id === 'parametres' && etat.onglet?.id !== 'general') { if (history.state?.depuisListe) history.back(); else remplacerAdresse('#/parametres/general'); return; }   // d'une page de réglages vers le menu
  if (etat.sphere?.id === 'sport' && location.hash.split('/')[3]) { if (history.state?.depuisListe) history.back(); else remplacerAdresse('#/sport/sports'); return; }   // d'un sport vers la liste
  if (history.state?.depuisAccueil) history.back();
  else location.replace('#/');
});

// Une fenêtre ouverte ne se ferme que par sa croix : le retour du téléphone laisse la page où elle est. Un lien vers une autre page, lui, referme la fenêtre (en enregistrant).
document.addEventListener('click', (e) => { const l = e.target.closest?.('dialog[open] a[href^="#/"]'); if (l) l.closest('dialog').querySelector('[data-fermer]')?.click(); });
const montrerFenetre = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () { this.ouverteA = performance.now(); return montrerFenetre.call(this); };
let etape = window.navigation?.currentEntry?.index ?? 0, remise = false;
window.addEventListener('hashchange', () => {
  const avant = etape, dlg = [...document.querySelectorAll('dialog[open]')].at(-1); etape = window.navigation?.currentEntry?.index ?? 0;
  if (remise) { remise = false; return; }
  if (dlg && etape < avant && performance.now() - (dlg.ouverteA ?? 0) > 400) { remise = true; history.go(avant - etape); return; }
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
// un autre appareil (téléphone, tablette) a changé le sommeil : le curseur soleil / lune et l'accueil se remettent à jour dès la synchronisation
// La synchro redessine l'écran : les listes que j'avais fait glisser sur le côté restent où elles étaient (jusqu'à mon prochain geste).
window.addEventListener('gr-synchronise', () => {
  const E = document.querySelector('#sphere .contenu'), avant = new Map(), vus = new WeakSet(); if (!E) return;
  const cle = (e, r) => { const n = e.id || e.classList[0]; if (!n) return null; r[n] = (r[n] ?? -1) + 1; return n + r[n]; };
  const defile = (f) => { const r = {}; for (const e of E.querySelectorAll('*')) { const c = cle(e, r); if (c) f(e, c); } };
  defile((e, c) => { vus.add(e); if (e.scrollLeft > 4) avant.set(c, e.scrollLeft); }); if (!avant.size) return;
  const remettre = () => defile((e, c) => { if (vus.has(e) || !avant.has(c) || e.scrollWidth <= e.clientWidth) return; vus.add(e); e.scrollLeft = avant.get(c); });
  const guet = new MutationObserver(() => requestAnimationFrame(() => requestAnimationFrame(remettre))); guet.observe(E, { childList: true, subtree: true });
  const fin = () => { guet.disconnect(); avant.clear(); for (const g of ['pointerdown', 'keydown', 'wheel', 'hashchange']) window.removeEventListener(g, fin, true); };
  for (const g of ['pointerdown', 'keydown', 'wheel', 'hashchange']) window.addEventListener(g, fin, { capture: true, passive: true }); setTimeout(fin, 3000);
}, true);
window.addEventListener('gr-synchronise', () => { if (document.querySelector('#jour-glisse')) dessinerRaccourcis(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifierSommeilAccueil(); });
// Je retrouve l'écran exact que j'ai quitté. Seulement le lendemain (et après deux heures au moins), l'appli revient à l'accueil ; une fenêtre ouverte se ferme d'abord par sa croix, qui enregistre
let quitteA = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { quitteA = Date.now(); return; }
  verifierSommeilAccueil();
  if (quitteA && Date.now() - quitteA > 72e5 && new Date(quitteA).toDateString() !== new Date().toDateString()) {
    document.querySelectorAll('dialog[open]').forEach((d) => d.querySelector('[data-fermer]')?.click());
    if (location.hash && location.hash !== '#/' && location.hash !== '#') location.replace('#/');
  }
  quitteA = 0;
});
function programmerFinalisationSommeil() {
  const maintenant = new Date(), prochain = new Date(maintenant); prochain.setHours(18, 0, 0, 0);
  if (prochain <= maintenant) prochain.setDate(prochain.getDate() + 1);
  setTimeout(async () => { await verifierSommeilAccueil(); programmerFinalisationSommeil(); }, prochain - maintenant);
}
programmerFinalisationSommeil();
if (lireTheme() !== 'auto') appliquerTheme(lireTheme());
// synchronisation Drive de la Garde-robe (seulement si une adresse a été donnée)
try { if (localStorage.getItem('reves-gr-sync')) import('./garde-robe/synchro.js').then((s) => s.demarrerSynchroAuto()).then(() => { if (!$('#mdj').contentWindow?.MDJ_SYNCHRO) demanderBudget(); }); } catch { /* ignoré */ }
// Ma banque, si je l'ai reliée : ses nouvelles transactions, une fois les appareils d'accord entre eux
window.addEventListener('gr-synchro-faite', async () => {
  const { tousLesObjets } = await import('./garde-robe/donnees.js'); if ((await tousLesObjets()).some((o) => o.id === 'banque-reglage' && !o.supprime)) (await import('./finances/banque.js')).suivreBanque();
});
// Partage vers l'appli : une page web envoyée depuis le navigateur ; je choisis où la ranger (wishlist, livre, film…)
{
  const q = new URLSearchParams(location.search);
  if (q.has('state') && (q.has('code') || q.has('error'))) {   // retour de ma banque
    history.replaceState(null, '', location.pathname + '#/finances/depenses');
    if (q.has('code')) import('./finances/banque.js').then((m) => m.finirBanque(svg, q.get('code'), q.get('state'))).catch((e) => console.error('Banque', e));
  } else if (q.has('url') || q.has('texte') || q.has('titre')) {
    const texte = [q.get('url'), q.get('texte')].filter(Boolean).join(' '), titre = q.get('titre') ?? '';
    history.replaceState(null, '', location.pathname + '#/');
    import('./loisir/partage.js').then((m) => m.choisirPartage(svg, texte, titre)).catch(() => { /* le lien reste dans le navigateur */ });
  }
}
// Favori « wishlist » de Chrome (outils/favori-wishlist.txt) : la page que je regarde arrive déjà lue (titre, prix, photo), utile quand la boutique bloque le script.
function recevoirFavori() {
  if (!location.hash.startsWith('#favori=')) return;
  let f = null; try { f = JSON.parse(decodeURIComponent(location.hash.slice(8))); } catch { /* adresse abîmée */ }
  history.replaceState(null, '', location.pathname + '#/');
  if (f) import('./loisir/partage.js').then((m) => m.choisirFavori(svg, f)).catch(() => { /* rien n'est ajouté */ });
}
recevoirFavori(); window.addEventListener('hashchange', recevoirFavori);
// Puce NFC : l'adresse dit quoi faire ; elle s'efface tout de suite, pour qu'un retour ou une reprise ne la rejoue pas
function recevoirPuce() {
  const id = location.hash.match(/^#\/nfc\/([a-z]+)$/)?.[1]; if (!id) return;
  history.replaceState(null, '', location.pathname + '#/'); try { localStorage.removeItem('reves-reprise'); } catch { /* aucune reprise */ }
  import('./garde-robe/nfc.js').then((m) => m.executer(id, svg, dessinerRaccourcis)).catch((e) => console.error('Puce', e));
}
recevoirPuce(); window.addEventListener('hashchange', recevoirPuce);
// Reprise : si l'appli a été fermée par le téléphone, on rouvre sur le dernier écran et à la même hauteur de défilement
const CLE_REPRISE = 'reves-reprise';
let reprise = null;
try { reprise = JSON.parse(localStorage.getItem(CLE_REPRISE) ?? 'null'); } catch { /* aucune reprise */ }
if (reprise?.hash && (!location.hash || location.hash === '#/' || location.hash === '#') && reprise.hash !== '#/' && Date.now() - reprise.t < 36e5 * 36 && (matchMedia('(display-mode: standalone)').matches || Date.now() - reprise.t > 20000)) history.replaceState(null, '', reprise.hash);
else reprise = null;
// … et sur le même sous-onglet, les mêmes filtres et la même recherche (seulement ce qui choisit l'affichage, jamais un bouton qui change une fiche)
const CHOIX_GARDES = ['vue', 'onglet', 'genre', 'filtre', 'tag', 'type', 'lieu', 'piece', 'categorie', 'etiquette', 'magasin', 'sphereFiltre'], DE_SESSION = ['reves-etat-agenda', 'reves-voyage-actif', 'reves-onglet-parfums', 'reves-badminton-vue'];
const choixVue = () => [...document.querySelectorAll('#sphere .contenu :is(.gr-puces, .gr-segments, .sa-onglets, .bt-vues) button:is([aria-pressed], [aria-selected])')].filter((b) => !b.closest('dialog')).map((b) => ({ b, c: CHOIX_GARDES.find((v) => v in b.dataset) })).filter((x) => x.c);
const choisi = (b) => (b.getAttribute('aria-pressed') ?? b.getAttribute('aria-selected')) === 'true';
const recherches = () => [...document.querySelectorAll('#sphere .contenu input[type=search][id]')].filter((i) => !i.closest('dialog'));
const lireVues = () => ({ choix: choixVue().filter((x) => choisi(x.b)).map((x) => [x.c, x.b.dataset[x.c]]), cherche: recherches().filter((i) => i.value).map((i) => [i.id, i.value]) });
let vuesGardees = null;
try { const r = JSON.parse(localStorage.getItem(CLE_REPRISE) ?? 'null'), memeJour = r && new Date(r.t).toDateString() === new Date().toDateString();
  if (r?.vues && memeJour && r.hash === location.hash && (reprise || performance.getEntriesByType('navigation')[0]?.type === 'reload')) { vuesGardees = r.vues; for (const [c, v] of r.session ?? []) if (sessionStorage.getItem(c) === null) sessionStorage.setItem(c, v); } } catch { /* vue par défaut */ }
etat = lireAdresse();
const garderReprise = () => { if (vuesGardees) return; try { localStorage.setItem(CLE_REPRISE, JSON.stringify({ hash: location.hash || '#/', y: Math.round(window.scrollY), t: Date.now(), vues: lireVues(), session: DE_SESSION.map((c) => [c, sessionStorage.getItem(c)]).filter((x) => x[1] !== null) })); } catch { /* non gardé */ } };
let minuteurReprise = null;
window.addEventListener('scroll', () => { clearTimeout(minuteurReprise); minuteurReprise = setTimeout(garderReprise, 400); }, { passive: true });
window.addEventListener('hashchange', () => setTimeout(garderReprise, 50));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') garderReprise(); });
window.addEventListener('pagehide', garderReprise);

// Ouverture directe sur une sphère : glisser l'accueil dessous, pour que « retour » y mène.
if (etat.sphere) {
  const adresse = location.hash;
  history.replaceState(null, '', '#/');
  history.pushState({ depuisAccueil: true }, '', adresse);
}
appliquer(etat);
// remettre les choix un par un, à mesure que l'écran se dessine ; un geste de ma part arrête tout
const remettreVues = () => new Promise((fini) => {
  if (!vuesGardees) return fini(); const { choix, cherche } = vuesGardees, page = location.hash; let essais = 0;
  const arret = (geste) => { clearInterval(iv); vuesGardees = null; for (const g of ['pointerdown', 'keydown', 'hashchange']) window.removeEventListener(g, arret, true); fini(!!geste?.type); };
  const iv = setInterval(() => {
    if (location.hash !== page || (!choix.length && !cherche.length) || ++essais > 80) return arret();
    while (choix.length) { const x = choixVue().find((y) => y.c === choix[0][0] && y.b.dataset[y.c] === choix[0][1]); if (!x) break; choix.shift(); if (!choisi(x.b)) { x.b.click(); return; } }
    if (choix.length && essais < 32) return; choix.length = 0;   // un filtre qui n'existe plus : on passe
    const i = cherche.length && recherches().find((y) => y.id === cherche[0][0]); if (i) { i.value = cherche.shift()[1]; i.dispatchEvent(new Event('input', { bubbles: true })); }
  }, 30);
  for (const g of ['pointerdown', 'keydown', 'hashchange']) window.addEventListener(g, arret, true);
});
document.addEventListener('click', () => { clearTimeout(minuteurReprise); minuteurReprise = setTimeout(garderReprise, 400); });
// remonter à la hauteur où j'étais (le contenu se dessine en plusieurs temps : on réessaie un moment)
const hauteur = reprise?.y; remettreVues().then((touche) => { if (!(hauteur > 0) || touche) return; const y = hauteur; let essais = 0; const iv = setInterval(() => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) < 4 || ++essais > 12) clearInterval(iv); }, 250); for (const g of ['pointerdown', 'wheel', 'hashchange']) window.addEventListener(g, () => clearInterval(iv), { once: true, passive: true }); });

if ('serviceWorker' in navigator) {
  const avait = !!navigator.serviceWorker.controller;   // première visite : rien à recharger
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    // à chaque retour dans l'appli, on cherche une nouvelle version
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg?.update?.()?.catch?.(() => {}); });
    reg?.update?.()?.catch?.(() => {});
  }).catch(() => {});
  let recharge = false, attente = null;   // une nouvelle version vient de prendre la main : je recharge une fois pour l'afficher (la page où j'étais est gardée)
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!avait || recharge) return; recharge = true;
    const libre = () => { if (document.querySelector('dialog[open]') || document.activeElement?.matches?.('input, textarea, [contenteditable]')) return; clearInterval(attente); location.reload(); };   // jamais pendant que j'écris
    attente = setInterval(libre, 2000); libre(); });
}
import('./sante/rappel-coucher.js').then((m) => m.surveillerRappel()).catch(() => {});   // rappel de coucher (si je l'ai activé)

// une sphère laissée ouverte passe au nouveau jour (jamais pendant que j'écris ; la Méthode des J s'en occupe elle-même)
{ let jourVu = new Date().toDateString(); const nouveauJour = () => { const j = new Date().toDateString(); if (j === jourVu || document.hidden || document.querySelector('dialog[open]') || document.activeElement?.matches?.('input, textarea, [contenteditable]')) return; jourVu = j; if (!etat.sphere || etat.onglet?.mdj) return; const y = window.scrollY; appliquer(etat); setTimeout(() => window.scrollTo(0, y), 400); };
  setInterval(nouveauJour, 30000); document.addEventListener('visibilitychange', nouveauJour); }
// l'accueil se met à jour quand on passe midi (routine du matin) et 18 h (routine du soir)
{ let derniere = new Date().getHours(); setInterval(() => { const h = new Date().getHours(); if (h !== derniere) { derniere = h; if ([3, 4, 5, 6, 12, 18, 21].includes(h)) dessinerRaccourcis(); } }, 60000); }
// « / » : la recherche globale s'ouvre au clavier, sauf pendant que j'écris
document.addEventListener('keydown', (e) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return; e.preventDefault(); import('./garde-robe/recherche.js').then((m) => m.ouvrirRecherche(svg, spheres)); });

import('./garde-robe/camera.js').then((m) => m.brancherAppareil(svg)).catch(() => {});   // la caméra dans l'appli, partout où une photo s'ajoute

// Double appui sur « enregistrer », dans toutes les fenêtres : le même formulaire avec les mêmes réponses ne part qu'une fois par demi-seconde.
const dernierEnvoi = new WeakMap();
document.addEventListener('submit', (e) => {
  const f = e.target, contenu = JSON.stringify([...new FormData(f)].map(([k, v]) => [k, v?.name ?? v])), avant = dernierEnvoi.get(f), t = performance.now();
  if (avant && t - avant.t < 500 && avant.contenu === contenu) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  dernierEnvoi.set(f, { t, contenu });
}, true);
