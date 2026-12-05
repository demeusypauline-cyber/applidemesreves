// Loisir › Livres et Loisir › Films et séries : un même écran de collection.
// En haut : ce que j'ai fini cette année (avec mon objectif annuel pour les livres, 20 au départ) et ce qui est en cours.
// Puces par statut, puis une carte par titre : titre, auteur ou type, étoiles, et un geste rapide
// (« Fini » pour ce qui est en cours, « +1 épisode » pour une série en cours).
// Rangés avec les objets de la garde-robe (natures « livre » et « film ») : synchronisation Drive et sauvegarde communes.
// L'objectif annuel est dans l'enregistrement « loisir-reglages ».
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

// Ma bibliothèque Obsidian (coffre, Jardin/Livres), reprise une seule fois le 4 décembre 2026, telle quelle.
// [titre, auteur, statut, note, pages lues, pages totales]. Lu sans date de fin : ne compte pas dans l'année.
const OBSIDIAN = [
  ['Harry Potter à l’école des sorciers', 'J.K. Rowling', 'Lu', 4, null, null],
  ['Harry Potter and the Goblet of Fire', 'J.K. Rowling', 'Lu', 1, null, null],
  ['Dune - Livre 1', '', 'En cours', 3, 75, 853],
  ['My absolute darling', 'Stephen King', 'En cours', 3, 2, 417],
  ['L’étranger', 'Albert Camus', 'En cours', 2, 86, 186],
  ['Biologie Campbell 11ème édition', 'Urry, Cain, Wasserman, Minorsky, Reece', 'En cours', 5, 82, 1411],
  ['Le grand Larousse du cerveau', 'Larousse', 'En cours', null, null, null],
];
const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export async function reprendreBibliotheque() {
  // chaque livre est écrit s'il n'a jamais existé (même supprimé) : une reprise coupée se termine la fois suivante
  const deja = new Set((await tousLesObjets()).map((o) => o.id));
  const t = Date.now();
  for (const [titre, auteur, statut, note, pagesLues, pagesTotales] of OBSIDIAN) {
    const id = 'livre-obsidian-' + simple(titre);
    if (deja.has(id)) continue;
    await ecrireObjet({ id, nature: 'livre', titre, auteur, statut, note, pagesLues, pagesTotales, fin: null, cree: t, modifie: t });
  }
}

// Mes films et séries d'Obsidian (coffre, dossier « Films et séries ») et de Notion (base « Films & séries »),
// repris une seule fois le 5 décembre 2026, sans doublon. Les animés et les dramas sont des séries.
// [titre, type, statut, note, saison, épisode, vu le]. Vu sans date : ne compte pas dans l'année.
const S = 'Série', F = 'Film', V = 'Vu', C = 'En cours', A = 'À voir';
const FILMS = [
  // Notion (avec date de fin)
  ['Disclosure Day', F, V, 3, null, null, '2026-06-22'],
  ['Inception', F, V, 4, null, null, '2026-09-27'],
  ['Toy Story 5', F, V, 4, null, null, '2026-06-25'],
  ['Toy Story 1', F, A], ['Toy Story 2', F, A], ['Toy Story 3', F, A], ['Toy Story 4', F, A],
  ['Re:Zéro', S, C, 5, 3, 7],
  // Obsidian : films
  ['La tour Montparnasse infernale', F, V, 1], ['Kiki, la petite sorcière', F, V, 2], ['American Sniper', F, A],
  // Obsidian : séries et animés en cours
  ['Hunter X Hunter', S, C, 4, 1, 124], ['Demon Slayer', S, C, 5, 1, 10], ['L’Attaque des Titans (SNK)', S, C, 5, 1, 33],
  ['Jujutsu Kaisen', S, C, 4, 1, 26], ['Breaking Bad', S, C, 2, 1, 4], ['Arcane', S, C, 4, 1, 1], ['Docteur Stone', S, C, 4, 1, 24],
  ['Spy X Family', S, C, 4, 1, 25], ['Squid Game', S, C, 1, 2, 1],
  // Obsidian : dramas
  ['2gether', S, V, 5], ['Why R U', S, V, 2], ['Stay with me', S, V, 5], ['I told the sunset about you', S, V, 5],
  ['My personal weatherman', S, C, 5, 1, 1], ['Love by chance 2', S, C, 1, 1, 1], ['Tokyo in April is…', S, V, 4],
  ['Cherry blossoms after winter', S, V, 4], ['Step by step', S, V, 2], ['Stay by my side', S, V, 3],
  ['HIStory 3 : Prisonnier', S, V, 4], ['Roommates of Poongduck 304', S, V, 3], ['Semantic error', S, V, 4],
  ['To my star', S, V, 4], ['The eighth sense', S, V, 4], ['At a distance, spring is green', S, V, 4], ['True beauty', S, V, 5],
  ['HIStory 3 : Make our days count', S, V, 3], ['Until we meet again', S, V, 5], ['Love by chance', S, V, 4], ['Not me', S, V, 4],
  ['Be my favorite', S, V, 2], ['Our dating sim', S, V, 4], ['Eternal yesterday', S, V, 4], ['Takara-kun & Amagi-kun', S, V, 5],
  ['Jack O’Frost', S, V, 4], ['To my star 2', S, V, 3], ['A Boss and a Babe', S, V, 3], ['Bed friends', S, V, 5],
  ['Love in the air', S, V, 5], ['Cutie Pie', S, V, 4], ['Cutie Pie 2', S, V, 3], ['Love syndrome', S, V, 2], ['The Eclipse', S, V, 2],
  ['Still together', S, V, 3], ['A shoulder to cry on', S, V, 4], ['My only 12%', S, V, 4], ['Between us', S, V, 4],
  ['Middleman’s love', S, C, 4, 1, 1], ['Tharntype', S, V, 5], ['Unintentional love story', S, V, 3],
  ['The end of the world with you', S, V, 3], ['Close friend saison 1', S, V, 3], ['Tharntype : 7 years of love', S, V, 4],
  ['Don’t say no', S, V, 5], ['Naughty baby', S, C, 4, 1, 1], ['Secret crush on you', S, C, 1, 1, 3], ['My school president', S, C, 1, 1, 9],
  ['KinnPorshe', S, C, 3, 1, 13], ['My engineer', S, V, 3], ['The novelist', S, V, 2],
  ['Zomvivor', S, A], ['The Next Prince', S, A], ['Love upon a time', S, A], ['Remember me', S, A],
  // Obsidian : ma liste de dramas à regarder
  ...['2moons', '609 Bedtime story', 'About Youth', 'Cherry Magic', 'Enigma', 'Hidden love', 'HIStory 4', 'HIStory 5', 'House of star',
    'Gaya Sa pelikula', 'Gen Y', 'I promise you the moon', 'Life Senjou no Bokura', 'Long time no see', 'Lovely writer', 'Love class',
    'Love mate', 'Mr Heart', 'My oxygen', 'Starstruck', 'Tien Bromance', 'Together with me', 'Triage', 'Two worlds',
    'Yu Jian Ni Di Na Yi Tian', 'War of Y', 'Wish you : your melody from my heart', 'Individual circumstances', 'Vian', 'Love tractor',
    'The miracle Teddy', 'Ailongnhai', 'The mysterious class', 'Weak hero class', 'Dinosaur love', 'Be mine superstar', 'The morning after',
    'Candy color paradox', 'Chains of heart', 'The promise', 'Plus and minus', 'The warp effect', 'Sky in your heart', 'Theory of love',
    'Low frequency', 'To sir with love', 'Laws of attraction', 'A first love story', 'Cupid’s last wish', 'Future', 'Chocolate milkshake',
    'Ghost house', 'Wedding plan', 'Home school', 'The luminous solution', 'Minato’s laundromat', 'Horror immortal species',
    'Be loved in house', 'For him', 'Dark Blue Kiss', 'Life: Love on the Line', 'Color rush', 'The hidden character', 'Oh my sunshine !',
    'My Bromance', 'Be my boy', 'Hidden agenda', 'My Engineer 2', 'After sundown', 'Unforgotten night', 'Our skyy', 'Our skyy 2',
    'Puppy Honey', 'Edge Of 17', 'Cause You Are My Boy', 'Kiss Me Again', 'Sotus', 'A Tale of Thousand Stars', 'Never Let me Go',
    'Star and Sky: Star in My Mind', 'Vice Versa', 'Bad Buddy', 'Y destiny', 'Big Dragons', 'Manner of death', 'Hit bite',
    'The day I loved you', 'My beautiful man 1', 'My beautiful man 2', 'Our dining table', 'Moonlight chicken'].map((t) => [t, S, A]),
];
// Genre de chaque titre : Romance par défaut (les dramas), sinon d'après Obsidian, Notion ou le titre.
export const GENRES_FILMS = ['Romance', 'Drame', 'Comédie', 'Aventure', 'Fantastique', 'Science-fiction', 'Action', 'Thriller', 'Horreur'];
const GENRE_DE = {
  'Disclosure Day': 'Science-fiction', 'Inception': 'Science-fiction', 'Re:Zéro': 'Fantastique',
  'Toy Story 1': 'Comédie', 'Toy Story 2': 'Comédie', 'Toy Story 3': 'Comédie', 'Toy Story 4': 'Comédie', 'Toy Story 5': 'Comédie',
  'La tour Montparnasse infernale': 'Comédie', 'Kiki, la petite sorcière': 'Aventure', 'American Sniper': 'Action',
  'Hunter X Hunter': 'Aventure', 'Demon Slayer': 'Aventure', 'L’Attaque des Titans (SNK)': 'Drame', 'Jujutsu Kaisen': 'Aventure',
  'Breaking Bad': 'Drame', 'Arcane': 'Aventure', 'Docteur Stone': 'Aventure', 'Spy X Family': 'Comédie', 'Squid Game': 'Thriller',
  'Eternal yesterday': 'Drame', 'HIStory 3 : Prisonnier': 'Thriller', 'Zomvivor': 'Horreur', 'Weak hero class': 'Action',
  'Horror immortal species': 'Horreur',
};
const genreDe = (titre) => GENRE_DE[titre] ?? 'Romance';
export async function reprendreFilms() {
  const deja = new Map((await tousLesObjets()).map((o) => [o.id, o]));
  const t = Date.now();
  for (const [titre, type, statut, note = null, saison = null, episode = null, fin = null] of FILMS) {
    const id = 'film-import-' + simple(titre);
    const ancien = deja.get(id);
    // déjà repris avant les genres : on ajoute seulement le genre
    if (ancien) { if (!ancien.supprime && !('genre' in ancien)) await ecrireObjet({ ...ancien, genre: genreDe(titre), modifie: t }); continue; }
    deja.set(id, {});
    await ecrireObjet({ id, nature: 'film', titre, type, genre: genreDe(titre), statut, note, ...(saison ? { saison, episode } : {}), fin, cree: t, modifie: t });
  }
}

export const GENRES = {
  livres: { nature: 'livre', statuts: ['En cours', 'À lire', 'Lu', 'Abandonné'], fini: 'Lu', attente: 'À lire', icone: 'livre', un: 'livre', nouveau: 'Nouveau livre', premier: 'Mon premier livre', finis: 'Lus', objectif: 'livresParAn', objectifDepart: 20 },
  films: { nature: 'film', statuts: ['En cours', 'À voir', 'Vu', 'Abandonné'], fini: 'Vu', attente: 'À voir', icone: 'film', un: 'titre', nouveau: 'Nouveau film ou série', premier: 'Mon premier film ou ma première série', finis: 'Vus', types: ['Film', 'Série'], objectif: 'filmsParAn', objectifDepart: null },
};
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export const elementsVisibles = async (genre) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === genre.nature);
async function lireReglages() {
  return (await tousLesObjets()).find((o) => o.id === 'loisir-reglages' && !o.supprime) ?? { id: 'loisir-reglages', nature: 'reglages-loisir' };
}
// Finis cette année (date de fin dans l'année en cours)
export const finisCetteAnnee = (elements, genre, annee = aujourdhui().slice(0, 4)) => elements.filter((e) => e.statut === genre.fini && (e.fin ?? '').startsWith(annee));

const etoiles = (svg, n) => `<span class="lo-etoiles-lecture" role="img" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map((i) => `<span${i <= n ? ' data-pleine' : ''}>${svg('etoile')}</span>`).join('')}</span>`;

export async function afficherCollection(conteneur, svg, cle) {
  const genre = GENRES[cle];
  if (cle === 'livres') await reprendreBibliotheque();
  if (cle === 'films') await reprendreFilms();
  let elements = await elementsVisibles(genre), reglages = await lireReglages();
  let filtre = null;   // statut affiché ; au départ : En cours s'il y en a, sinon le premier non vide
  conteneur.innerHTML = `<div class="gr lo"><section class="gr-tuiles" id="lo-resume"></section><div id="lo-liste"></div>
    <button type="button" class="gr-plus" id="lo-ajouter" aria-label="${genre.nouveau}">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.lo');

  function carte(e) {
    const sousTitre = genre.types ? [e.type, e.genre, e.type === 'Série' && e.statut === 'En cours' && e.saison ? `S${e.saison} · É${e.episode ?? 1}` : ''].filter(Boolean).join(' · ')
      : [e.auteur, e.statut === 'En cours' && e.pagesTotales ? `p. ${e.pagesLues ?? 0} / ${e.pagesTotales}` : ''].filter(Boolean).join(' · ');
    const geste = e.statut !== 'En cours' ? ''
      : e.type === 'Série' ? `<button type="button" class="lo-geste" data-episode="${e.id}" aria-label="Épisode suivant : ${echapper(e.titre)}">${svg('plus')}<span>1 ép.</span></button>`
        : `<button type="button" class="lo-geste" data-fini="${e.id}" aria-label="${genre.fini} : ${echapper(e.titre)}">${svg('coche')}<span>${genre.fini}</span></button>`;
    return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${e.id}">
        <span class="lo-icone">${svg(e.type === 'Série' ? 'serie' : genre.icone)}</span>
        <span class="lo-texte"><b>${echapper(e.titre)}</b>${sousTitre ? `<small>${echapper(sousTitre)}</small>` : ''}${e.note ? etoiles(svg, e.note) : ''}</span></button>${geste}</li>`;
  }

  function dessiner() {
    const parStatut = new Map(genre.statuts.map((s) => [s, elements.filter((e) => e.statut === s)]));
    if (!filtre || !genre.statuts.includes(filtre)) filtre = genre.statuts.find((s) => parStatut.get(s).length) ?? genre.statuts[0];
    const finis = finisCetteAnnee(elements, genre).length;
    const but = reglages[genre.objectif] ?? genre.objectifDepart;
    const annee = aujourdhui().slice(0, 4);
    ecran.querySelector('#lo-resume').innerHTML = elements.length ? `
      <button type="button" class="gr-tuile gr-tuile-teinte lo-tuile-but" id="lo-but" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>${genre.finis} en ${annee}</h2>
        <b>${finis}${but ? ` / ${but}` : ''}</b>${but ? `<span class="pj-barre" aria-hidden="true"><i style="inline-size:${Math.min(1, finis / but) * 100}%;--c:var(--framboise)"></i></span>` : ''}</button>
      <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg(genre.icone)}</span><h2>En cours</h2><b>${parStatut.get('En cours').length}</b></div>` : '';
    const liste = parStatut.get(filtre);
    const tri = filtre === genre.fini ? (a, b) => (b.fin ?? '').localeCompare(a.fin ?? '') : (a, b) => (b.modifie ?? 0) - (a.modifie ?? 0);
    ecran.querySelector('#lo-liste').innerHTML = !elements.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${genre.premier}</span></button></div>`
      : `<div class="gr-puces lo-filtres" role="group" aria-label="Statut">${genre.statuts.map((s) => `<button type="button" class="gr-puce" data-filtre="${s}" aria-pressed="${s === filtre}">${s}<small>${parStatut.get(s).length}</small></button>`).join('')}</div>
         <ul class="lo-cartes">${[...liste].sort(tri).map(carte).join('')}</ul>`;
  }

  const recharger = async () => { if (!ecran.isConnected) return; elements = await elementsVisibles(genre); reglages = await lireReglages(); dessiner(); };
  const garder = async (e, changement) => { await enregistrerObjet({ ...e, ...changement, modifie: Date.now() }); await recharger(); };
  ecran.addEventListener('click', async (ev) => {
    const f = ev.target.closest('[data-filtre]'); if (f) { filtre = f.dataset.filtre; return dessiner(); }
    const ep = ev.target.closest('[data-episode]');
    if (ep) { const e = elements.find((x) => x.id === ep.dataset.episode); return garder(e, { saison: e.saison || 1, episode: (e.episode || 1) + 1 }); }
    const fi = ev.target.closest('[data-fini]');
    if (fi) { const e = elements.find((x) => x.id === fi.dataset.fini); await garder(e, { statut: genre.fini, fin: aujourdhui() }); filtre = genre.fini; dessiner(); return ouvrirElement(svg, genre, elements.find((x) => x.id === e.id), recharger); }
    if (ev.target.closest('#lo-ajouter, [data-ajouter]')) return ouvrirElement(svg, genre, null, async (n) => { if (n) filtre = n.statut; await recharger(); });
    if (ev.target.closest('#lo-but')) return ouvrirBut(svg, genre, reglages, recharger);
    const o = ev.target.closest('[data-ouvrir]'); if (o) ouvrirElement(svg, genre, elements.find((x) => x.id === o.dataset.ouvrir), recharger);
  });
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  dessiner();
}

// Fiche d'un livre, d'un film ou d'une série
function ouvrirElement(svg, genre, element, apres) {
  const dlg = preparerFenetre('lo-dlg');
  const e = element ? structuredClone(element) : { id: nouvelId(), nature: genre.nature, titre: '', statut: genre.attente, ...(genre.types ? { type: 'Film' } : {}), cree: Date.now() };
  dlg.setAttribute('aria-labelledby', 'lo-titre-dlg');
  const puces = (nom, valeurs, choisie) => `<div class="gr-puces">${valeurs.map((v) => `<label class="gr-puce"><input type="radio" name="${nom}" value="${v}" ${v === choisie ? 'checked' : ''}>${v}</label>`).join('')}</div>`;
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="lo-titre-dlg">${element ? echapper(e.titre) : genre.nouveau}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(e.titre)}"></label>
    ${genre.types ? `<fieldset class="gr-groupe"><legend>Type</legend>${puces('type', genre.types, e.type)}</fieldset>
      <fieldset class="gr-groupe"><legend>Genre</legend>${puces('genre', GENRES_FILMS, e.genre)}</fieldset>`
      : `<label class="gr-champ">Auteur<input name="auteur" autocomplete="off" value="${echapper(e.auteur ?? '')}"></label>`}
    <fieldset class="gr-groupe"><legend>Statut</legend>${puces('statut', genre.statuts, e.statut)}</fieldset>
    ${genre.types ? `<div class="gr-deux lo-episodes"><label class="gr-champ">Saison<input name="saison" type="number" min="1" inputmode="numeric" value="${e.saison ?? 1}"></label>
      <label class="gr-champ">Épisode<input name="episode" type="number" min="1" inputmode="numeric" value="${e.episode ?? 1}"></label></div>`
      : `<div class="gr-deux lo-pages"><label class="gr-champ">Pages lues<input name="pagesLues" type="number" min="0" inputmode="numeric" value="${e.pagesLues ?? ''}"></label>
      <label class="gr-champ">Pages totales<input name="pagesTotales" type="number" min="1" inputmode="numeric" value="${e.pagesTotales ?? ''}"></label></div>`}
    <label class="gr-champ lo-fin">${genre.finis === 'Lus' ? 'Fini le' : 'Vu le'}<input name="fin" type="date" value="${e.fin ?? aujourdhui()}"></label>
    <fieldset class="gr-groupe"><legend>Ma note</legend><div class="lo-etoiles" data-n="${e.note ?? 0}">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="note" value="${i}" ${e.note === i ? 'checked' : ''}><span class="sr">${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div></fieldset>
    <label class="gr-champ">Mon avis<textarea name="avis" rows="3">${echapper(e.avis ?? '')}</textarea></label>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="lo-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  const form = dlg.querySelector('form');
  // champs utiles seulement : date de fin si fini, saison et épisode pour une série
  const ajuster = () => {
    const statut = form.statut.value, type = form.type?.value;
    dlg.querySelector('.lo-fin').hidden = statut !== genre.fini;
    const ep = dlg.querySelector('.lo-episodes'); if (ep) ep.hidden = type !== 'Série' || statut !== 'En cours';
    const pg = dlg.querySelector('.lo-pages'); if (pg) pg.hidden = statut !== 'En cours';
    dlg.querySelector('.lo-etoiles').dataset.n = form.note.value || 0;
  };
  form.addEventListener('change', ajuster);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const titre = form.titre.value.trim(); if (!titre) return;
    const statut = form.statut.value;
    const n = { ...e, titre, statut, note: Number(form.note.value) || null, avis: form.avis.value.trim(), modifie: Date.now(),
      ...(genre.types ? { type: form.type.value, genre: form.genre.value || null, saison: Number(form.saison.value) || 1, episode: Number(form.episode.value) || 1 } : { auteur: form.auteur.value.trim(), pagesLues: form.pagesLues.value === '' ? null : Number(form.pagesLues.value), pagesTotales: Number(form.pagesTotales.value) || null }),
      fin: statut === genre.fini ? form.fin.value || aujourdhui() : null };
    await enregistrerObjet(n); dlg.close(); apres(n);
  });
  dlg.querySelector('#lo-supprimer')?.addEventListener('click', async () => { if (!confirm(`Supprimer « ${e.titre} » ?`)) return; await supprimerObjet(e.id); dlg.close(); apres(); });
  ajuster();
  dlg.showModal();
  if (!element) form.titre.focus();
}

// Objectif de l'année (ex. 20 livres) ; vide = pas d'objectif
function ouvrirBut(svg, genre, reglages, apres) {
  const dlg = preparerFenetre('lo-dlg-but');
  const but = reglages[genre.objectif] ?? genre.objectifDepart ?? '';
  dlg.setAttribute('aria-labelledby', 'lo-titre-but');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="lo-titre-but">Mon objectif de l’année</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">${genre.finis} cette année<input name="but" type="number" min="1" inputmode="numeric" value="${but}"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  dlg.onsubmit = async (ev) => {
    ev.preventDefault(); const v = Number(dlg.querySelector('[name=but]').value) || null;
    await enregistrerObjet({ ...reglages, [genre.objectif]: v, modifie: Date.now() }); dlg.close(); apres();
  };
  dlg.showModal();
}
