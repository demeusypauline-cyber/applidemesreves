// Loisir › Livres et Loisir › Films et séries : un même écran de collection.
// En haut : ce que j'ai fini cette année (avec mon objectif annuel pour les livres, 20 au départ) et ce qui est en cours.
// Puces par statut, puis une carte par titre : titre, auteur ou type, étoiles, et un geste rapide
// (« Fini » pour ce qui est en cours, « +1 épisode » pour une série en cours).
// Rangés avec les objets de la garde-robe (natures « livre » et « film ») : synchronisation Drive et sauvegarde communes.
// L'objectif annuel est dans l'enregistrement « loisir-reglages ».
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId, enregistrerPhoto, lirePhoto, reduirePhoto } from '../garde-robe/donnees.js';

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
  // Ma liste « à voir, lire, apprendre » (6 décembre 2026) : les livres
  ['Notre-Dame de Paris', 'Victor Hugo', 'À lire', null, null, null],
  ['La route non prise (poème)', 'Robert Frost', 'À lire', null, null, null],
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

// Mes webtoons (captures de mon application Webtoon, 9 décembre 2026), repris une seule fois, sans doublon.
// [titre, auteur, statut, dernier épisode lu, date de cette lecture, date de sortie]. « À lire » pour mes abonnements : à corriger si besoin.
const WEBTOONS = [
  ['Mez et les filles de Sar', '', 'En cours', 82, '2023-09-17'],
  ['Jackson\'s Diary', '', 'En cours', 107, '2023-08-30'],
  ['Just Friends', '', 'En cours', 74, '2026-11-11'],
  ['La Servante Secrète', '', 'En cours', 1, '2026-07-15'],
  ['Remora', '', 'En cours', 31, '2026-11-15'],
  ['La guerre des boutons', '', 'En cours', 6, '2026-12-04'],
  ['Osora', '', 'En cours', 107, '2026-12-04'],
  ['Mon Premier Rôle', '', 'En cours', 40, '2026-12-04'],
  ['Notre Relation', '', 'En cours', 72, '2026-12-03'],
  ['Tromper n\'est pas un crime', '', 'En cours', 56, '2026-12-08'],
  ['SubZero', 'Junepurrr', 'À lire', null, null],
  ['Leçons de natation pour une sirène', 'YongChan', 'À lire', null, null],
  ['Quelqu\'un de mieux', '', 'À lire', null, null],
  ['Sweet Dreams', '', 'À lire', null, null],
  ['Forbidden Pleasure', '', 'À lire', null, null],
  ['Maybe Meant to Be', '', 'À lire', null, null],
  ['Satisfaction', '', 'À lire', null, null],
  ['Trauma Center', '', 'À lire', null, null],
  ['Salad Days', '', 'À lire', null, null],
  ['Cursed Princess Club', '', 'À lire', null, null, '2019-02-24'],
  ['The kiss bet', '', 'À lire', null, null],
  ['Eleceed', '', 'À lire', null, null],
  ['My Fake Crush', '', 'À lire', null, null],
  ['Ex-Love Review', '', 'À lire', null, null],
  ['Pleure pour cette fleur', '', 'À lire', null, null],
  ['Love Bites', '', 'À lire', null, null],
  ['High School Mercenary', '', 'À lire', null, null],
];
export async function reprendreWebtoons() {
  const deja = new Set((await tousLesObjets()).map((o) => o.id));
  const t = Date.now();
  for (const [titre, auteur, statut, episode, dernierLu, sortie = null] of WEBTOONS) {
    const id = 'webtoon-import-' + simple(titre);
    if (deja.has(id)) continue;
    await ecrireObjet({ id, nature: 'webtoon', titre, auteur, statut, ...(episode ? { episode, dernierLu } : {}), debut: sortie, fin: null, cree: t, modifie: t });
  }
}

// Mes films et séries d'Obsidian (coffre, dossier « Films et séries ») et de Notion (base « Films & séries »),
// repris une seule fois le 5 décembre 2026, sans doublon. Les dramas sont des séries ; les animés (et Arcane) des animés.
// [titre, type, statut, note, saison, épisode, vu le, commencé le]. Vu sans date : ne compte pas dans l'année.
const S = 'Série', N = 'Animé', F = 'Film', V = 'Vu', C = 'En cours', A = 'À voir';
const FILMS = [
  // Notion (avec date de fin)
  ['Disclosure Day', F, V, 3, null, null, '2026-06-22', '2026-06-22'],
  ['Inception', F, V, 4, null, null, '2026-09-27', '2026-09-26'],
  ['Toy Story 5', F, V, 4, null, null, '2026-06-25', '2026-06-25'],
  ['Toy Story 1', F, A], ['Toy Story 2', F, A], ['Toy Story 3', F, A], ['Toy Story 4', F, A],
  ['Re:Zéro', N, C, 5, 3, 7, null, '2026-05-01'],
  // Obsidian : films
  ['La tour Montparnasse infernale', F, V, 1], ['Kiki, la petite sorcière', F, V, 2], ['American Sniper', F, A],
  // Ma liste « à voir, lire, apprendre » (6 décembre 2026) : les films et la série
  ['Le monde de Narnia', F, A], ['Reservoir Dogs', F, A], ['Le Hobbit', F, A], ['SOS Fantômes', F, A], ['Le père Noël est une ordure', F, A],
  ['The Big Bang Theory', S, A], ['La liste de Schindler', F, A], ['Star Wars', F, A], ['Bohemian Rhapsody (le film sur Queen)', F, A],
  ['Diamants sur canapé', F, A], ['Usual Suspects', F, A], ['Indiana Jones', F, A], ['Le seigneur des anneaux', F, A], ['La ligne verte', F, A],
  // Obsidian : séries et animés en cours
  ['Hunter X Hunter', N, C, 4, 1, 124], ['Demon Slayer', N, C, 5, 1, 10], ['L’Attaque des Titans (SNK)', N, C, 5, 1, 33],
  ['Jujutsu Kaisen', N, C, 4, 1, 26], ['Breaking Bad', S, C, 2, 1, 4], ['Arcane', N, C, 4, 1, 1], ['Docteur Stone', N, C, 4, 1, 24],
  ['Spy X Family', N, C, 4, 1, 25], ['Squid Game', S, C, 1, 2, 1],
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
const GENRES_COULEURS = { Romance: 0, Drame: 1, 'Comédie': 2, Aventure: 3, Fantastique: 4, 'Science-fiction': 5, Action: 6, Thriller: 7, Horreur: 8 };
const teinteTag = (v) => GENRES_COULEURS[v] ?? [...String(v)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9, 3);
export const GENRES_FILMS = ['Romance', 'Drame', 'Comédie', 'Aventure', 'Fantastique', 'Science-fiction', 'Action', 'Thriller', 'Horreur'];
const GENRE_DE = {
  'Disclosure Day': 'Science-fiction', 'Inception': 'Science-fiction', 'Re:Zéro': 'Fantastique',
  'Le monde de Narnia': 'Fantastique', 'Reservoir Dogs': 'Thriller', 'Le Hobbit': 'Fantastique', 'SOS Fantômes': 'Comédie',
  'Le père Noël est une ordure': 'Comédie', 'The Big Bang Theory': 'Comédie', 'La liste de Schindler': 'Drame', 'Star Wars': 'Science-fiction',
  'Bohemian Rhapsody (le film sur Queen)': 'Drame', 'Diamants sur canapé': 'Romance', 'Usual Suspects': 'Thriller', 'Indiana Jones': 'Aventure',
  'Le seigneur des anneaux': 'Fantastique', 'La ligne verte': 'Drame',
  'Toy Story 1': 'Comédie', 'Toy Story 2': 'Comédie', 'Toy Story 3': 'Comédie', 'Toy Story 4': 'Comédie', 'Toy Story 5': 'Comédie',
  'La tour Montparnasse infernale': 'Comédie', 'Kiki, la petite sorcière': 'Aventure', 'American Sniper': 'Action',
  'Hunter X Hunter': 'Aventure', 'Demon Slayer': 'Aventure', 'L’Attaque des Titans (SNK)': 'Drame', 'Jujutsu Kaisen': 'Aventure',
  'Breaking Bad': 'Drame', 'Arcane': 'Aventure', 'Docteur Stone': 'Aventure', 'Spy X Family': 'Comédie', 'Squid Game': 'Thriller',
  'Eternal yesterday': 'Drame', 'HIStory 3 : Prisonnier': 'Thriller', 'Zomvivor': 'Horreur', 'Weak hero class': 'Action',
  'Horror immortal species': 'Horreur',
};
const genreDe = (titre) => GENRE_DE[titre] ?? 'Romance';
// Étiquettes : « BL » pour mes dramas (fiches liées à « Liste drama » et ma liste à regarder), sauf ceux qui n'en sont pas.
const PAS_BL = new Set(['True beauty', 'Hidden love', 'Weak hero class']);
const etiquettesDe = (titre) => FILMS.findIndex((f) => f[0] === titre) >= FILMS.findIndex((f) => f[0] === '2gether') && !PAS_BL.has(titre) ? ['BL'] : [];
export async function reprendreFilms() {
  const deja = new Map((await tousLesObjets()).map((o) => [o.id, o]));
  const t = Date.now();
  for (const [titre, type, statut, note = null, saison = null, episode = null, fin = null, debut = null] of FILMS) {
    const id = 'film-import-' + simple(titre);
    const ancien = deja.get(id);
    // déjà repris avant les genres ou les dates de début : on ajoute seulement ce qui manque
    if (ancien) {
      const ajout = { ...(!('genre' in ancien) ? { genre: genreDe(titre) } : {}), ...(!('debut' in ancien) ? { debut } : {}),
        ...(!('etiquettes' in ancien) ? { etiquettes: etiquettesDe(titre) } : {}),
        ...(type === N && !ancien.typeRevu ? { type: ancien.type === S ? N : ancien.type, typeRevu: true } : {}) };
      if (!ancien.supprime && Object.keys(ajout).length) await ecrireObjet({ ...ancien, ...ajout, modifie: t });
      continue;
    }
    deja.set(id, {});
    await ecrireObjet({ id, nature: 'film', titre, type, ...(type === N ? { typeRevu: true } : {}), genre: genreDe(titre), etiquettes: etiquettesDe(titre), statut, note, ...(saison ? { saison, episode } : {}), debut, fin, cree: t, modifie: t });
  }
}

// Nombre d'épisodes de chaque saison, pour les séries que je connais déjà (repris une seule fois, le 9 décembre 2026).
// Seuls les chiffres sûrs : les autres se complètent dans la fiche. Pour une série « en cours », saison et épisode d'avant
// sont lus soit comme saison + épisode, soit (saison 1 et épisode plus grand que la saison) comme un numéro continu.
const SAISONS = {
  'Hunter X Hunter': [148], 'Demon Slayer': [26, 11, 11, 8], 'L’Attaque des Titans (SNK)': [25, 12, 22, 30], 'Jujutsu Kaisen': [24, 23],
  'Breaking Bad': [7, 13, 13, 13, 16], 'Arcane': [9, 9], 'Docteur Stone': [24, 11, 22], 'Spy X Family': [25, 12, 13],
  'Squid Game': [9, 7, 6], 'Re:Zéro': [25, 25, 16], 'The Big Bang Theory': [17, 23, 23, 24, 24, 24, 24, 24, 24, 24, 24, 24],
  '2gether': [13], 'KinnPorshe': [14], 'My school president': [12], 'Secret crush on you': [14], 'Love by chance 2': [13],
  'My personal weatherman': [8], 'Naughty baby': [8], 'Middleman’s love': [8],
  'Why R U': [13], 'I told the sunset about you': [5], 'Tokyo in April is…': [8], 'Cherry blossoms after winter': [8], 'Step by step': [12], 'Stay by my side': [10], 'HIStory 3 : Prisonnier': [20], 'Roommates of Poongduck 304': [8], 'Semantic error': [8], 'To my star': [9], 'The eighth sense': [10], 'At a distance, spring is green': [12], 'True beauty': [16], 'HIStory 3 : Make our days count': [20], 'Until we meet again': [17], 'Love by chance': [14], 'Not me': [14], 'Be my favorite': [12], 'Our dating sim': [8], 'Takara-kun & Amagi-kun': [8], 'Jack O’Frost': [6], 'To my star 2': [10], 'A Boss and a Babe': [12], 'Bed friends': [10], 'Love in the air': [13], 'Cutie Pie': [12], 'Cutie Pie 2': [4], 'Love syndrome': [12], 'The Eclipse': [12], 'A shoulder to cry on': [7], 'My only 12%': [14], 'Between us': [12], 'Tharntype': [12], 'Unintentional love story': [10], 'The end of the world with you': [8], 'Close friend saison 1': [6], 'Tharntype : 7 years of love': [12], 'Don’t say no': [12], 'My engineer': [14], 'The novelist': [6],
};
export function saisonsDepuis(eps, statut, saison, episode, debut = null) {
  const total = eps.reduce((a, n) => a + n, 0);
  let vus = statut === 'Vu' ? total : 0;
  if (statut === 'En cours') {
    const avant = eps.slice(0, Math.max(0, (saison || 1) - 1)).reduce((a, n) => a + n, 0);
    vus = (saison || 1) === 1 && (episode || 1) - 1 > eps[0] ? (episode || 1) - 1 : avant + (episode || 1) - 1;
    vus = Math.min(vus, total);
  }
  let reste = vus;
  return eps.map((n) => {
    const faits = Math.min(reste, n); reste -= faits;
    const fini = faits === n && n > 0;
    return { eps: n, statut: fini ? 'Vu' : faits > 0 || (statut === 'En cours' && reste === 0 && faits === 0 && vus > 0 && false) ? 'En cours' : 'À voir',
      debut: faits > 0 ? debut : null, fin: null, vus: Array.from({ length: faits }, (_, i) => i + 1) };
  });
}
export async function reprendreSaisons() {
  const t = Date.now();
  for (const o of await tousLesObjets()) {
    if (o.supprime || o.nature !== 'film' || 'saisons' in o || o.saisonsReprises) continue;
    const eps = SAISONS[o.titre]; if (!eps || !aEpisodes(o.type)) continue;
    const saisons = saisonsDepuis(eps, o.statut, o.saison, o.episode, o.debut ?? null);
    const suite = prochainEpisode({ saisons });
    await ecrireObjet({ ...o, saisons, saisonsReprises: true, ...(suite ? { saison: suite[0], episode: suite[1] } : {}), modifie: t });
  }
}

// Les sagas (plusieurs fiches pour un même titre) regroupées en une seule fiche à volumes, le 9 décembre 2026.
// Chaque ancienne fiche devient un volume : statut, dates et note repris tels quels, puis l'ancienne fiche est supprimée.
const SAGAS = [
  { id: 'saga-toy-story', nature: 'film', titre: 'Toy Story', volumes: 5, sources: [1, 2, 3, 4, 5].map((n) => 'film-import-toy-story-' + n) },
  { id: 'saga-harry-potter', nature: 'livre', titre: 'Harry Potter', volumes: 7, numeros: [1, 4],
    sources: ['livre-obsidian-' + simple('Harry Potter à l’école des sorciers'), 'livre-obsidian-' + simple('Harry Potter and the Goblet of Fire')] },
];
export async function regrouperSagas() {
  const tous = await tousLesObjets(), parId = new Map(tous.map((o) => [o.id, o]));
  const t = Date.now();
  for (const saga of SAGAS) {
    if (parId.has(saga.id)) continue;   // déjà fait (même supprimée, elle ne revient pas)
    const sources = saga.sources.map((id) => parId.get(id)).filter((o) => o && !o.supprime);
    if (!sources.length) continue;
    const fini = saga.nature === 'livre' ? 'Lu' : 'Vu', attente = saga.nature === 'livre' ? 'À lire' : 'À voir';
    const parties = {};
    saga.sources.forEach((id, i) => {
      const o = parId.get(id); if (!o || o.supprime) return;
      parties[saga.numeros?.[i] ?? i + 1] = { statut: o.statut, debut: o.debut ?? null, fin: o.fin ?? null, note: o.note ?? null };
    });
    const liste = Array.from({ length: saga.volumes }, (_, i) => parties[i + 1] ?? { statut: attente });
    const d = deduire(liste, fini, attente);
    const premier = sources[0];
    await ecrireObjet({ id: saga.id, nature: saga.nature, titre: saga.titre, ...(saga.nature === 'film' ? { type: 'Film', genre: premier.genre ?? null } : { auteur: premier.auteur ?? '' }),
      etiquettes: premier.etiquettes ?? [], volumes: saga.volumes, parties, statut: d.statut, debut: d.debut, fin: d.fin, note: null, cree: t, modifie: t });
    for (const o of sources) await supprimerObjet(o.id);
  }
}

// Titres des volumes des sagas (10 décembre 2026) : remplis une seule fois, ensuite c'est à moi de les changer.
const TITRES_VOLUMES = {
  'saga-toy-story': ['Toy Story', 'Toy Story 2', 'Toy Story 3', 'Toy Story 4', 'Toy Story 5'],
  'saga-harry-potter': ['Harry Potter à l’école des sorciers', 'Harry Potter et la Chambre des secrets', 'Harry Potter et le Prisonnier d’Azkaban', 'Harry Potter et la Coupe de feu', 'Harry Potter et l’Ordre du Phénix', 'Harry Potter et le Prince de sang-mêlé', 'Harry Potter et les Reliques de la Mort'],
};
export async function titrerSagas() {
  const tous = await tousLesObjets(); const t = Date.now();
  for (const [id, titres] of Object.entries(TITRES_VOLUMES)) {
    const o = tous.find((x) => x.id === id); if (!o || o.supprime || o.titresReprises || !o.volumes) continue;
    const parties = { ...(o.parties ?? {}) };
    titres.forEach((titre, i) => { if (i < o.volumes) parties[i + 1] = { statut: o.statut === 'Lu' ? 'Lu' : 'À lire', ...(parties[i + 1] ?? {}), titre: parties[i + 1]?.titre || titre }; });
    await ecrireObjet({ ...o, parties, titresReprises: true, modifie: t });
  }
}

// La Guerre des clans (10 décembre 2026) : les 42 volumes en poche, tous lus ; dates choisies au hasard entre fin 2016 et mi 2023,
// à peu près au rythme des sorties. Les titres que je n'ai pas pu vérifier sont « Cycle V · tome 1 » etc. : à renommer dans la fiche.
const GUERRE_DES_CLANS = [
  'Retour à l’état sauvage', 'À feu et à sang', 'Les Mystères de la forêt', 'Avant la tempête', 'Sur le sentier de la guerre', 'Une sombre prophétie',
  'Minuit', 'Clair de lune', 'Aurore', 'Nuit étoilée', 'Crépuscule', 'Coucher de soleil',
  'Vision', 'Rivière noire', 'Exil', 'Éclipse', 'Pénombre', 'Soleil levant',
  'La quatrième apprentie', 'Un écho lointain', 'Des murmures dans la nuit', 'L’empreinte de la lune', 'La guerrière oubliée', 'Le dernier espoir',
  'Cycle V · tome 1', 'Coup de tonnerre', 'La première bataille', 'L’étoile flamboyante', 'Une forêt divisée', 'Le sentier des étoiles',
  'La quête de l’apprenti', 'Ombre et tonnerre', 'Éclats de ciel', 'Péril nocturne', 'La rivière de feu', 'Au cœur de la tourmente',
  'Étoiles perdues', 'Cycle VII · tome 2', 'Cycle VII · tome 3', 'Cycle VII · tome 4', 'Cycle VII · tome 5', 'Une lueur dans la brume',
];
export async function reprendreGuerreDesClans() {
  const tous = await tousLesObjets(), t = Date.now();
  if (!tous.some((o) => o.id === 'saga-guerre-des-clans')) {   // une seule fois : même supprimée, elle ne revient pas
    const depart = new Date('2016-12-09T12:00:00'), arrivee = new Date('2023-06-01T12:00:00');
    const parties = {};
    GUERRE_DES_CLANS.forEach((titre, i) => {
      const d = new Date(depart.getTime() + ((arrivee - depart) * i) / (GUERRE_DES_CLANS.length - 1)), f = new Date(d.getTime() + 7 * 864e5);
      parties[i + 1] = { statut: 'Lu', titre, debut: iso(d), fin: iso(f), note: null };
    });
    await ecrireObjet({ id: 'saga-guerre-des-clans', nature: 'livre', titre: 'La Guerre des clans', auteur: 'Erin Hunter', etiquettes: [], volumes: GUERRE_DES_CLANS.length, parties,
      statut: 'Lu', debut: parties[1].debut, fin: parties[GUERRE_DES_CLANS.length].fin, note: null, titresReprises: true, cree: t, modifie: t });
  }
  // Harry Potter : le 7e volume, retiré sans faire exprès, est remis une seule fois
  const hp = tous.find((o) => o.id === 'saga-harry-potter');
  if (hp && !hp.supprime && !hp.hp7Remis) {
    if ((hp.volumes ?? 0) === 6) {
      const parties = { ...(hp.parties ?? {}), 7: { statut: 'À lire', titre: 'Harry Potter et les Reliques de la Mort' } };
      const d = deduire(Array.from({ length: 7 }, (_, i) => parties[i + 1] ?? { statut: 'À lire' }), 'Lu', 'À lire');
      await ecrireObjet({ ...hp, volumes: 7, parties, statut: d.statut, debut: d.debut, fin: d.fin, hp7Remis: true, modifie: t });
    } else await ecrireObjet({ ...hp, hp7Remis: true });
  }
}

export const GENRES = {
  livres: { nature: 'livre', statuts: ['En cours', 'À lire', 'Lu', 'Abandonné'], fini: 'Lu', attente: 'À lire', icone: 'livre', un: 'livre', nouveau: 'Nouveau livre', premier: 'Mon premier livre', finis: 'Lus', objectif: 'livresParAn', objectifDepart: 20 },
  webtoons: { nature: 'webtoon', statuts: ['En cours', 'En pause', 'À lire', 'Lu', 'Abandonné'], fini: 'Lu', attente: 'À lire', icone: 'webtoon', photo: true, un: 'webtoon', nouveau: 'Nouveau webtoon', premier: 'Mon premier webtoon', finis: 'Lus', objectif: 'webtoonsParAn', objectifDepart: null, sansParties: true },
  films: { nature: 'film', statuts: ['En cours', 'À voir', 'Vu', 'Abandonné'], fini: 'Vu', attente: 'À voir', icone: 'film', un: 'titre', nouveau: 'Nouveau film, série ou animé', premier: 'Mon premier film, série ou animé', finis: 'Vus', types: ['Film', 'Série', 'Animé'], objectif: 'filmsParAn', objectifDepart: null },
};
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export const elementsVisibles = async (genre) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === genre.nature);
async function lireReglages() {
  return (await tousLesObjets()).find((o) => o.id === 'loisir-reglages' && !o.supprime) ?? { id: 'loisir-reglages', nature: 'reglages-loisir' };
}
// Finis cette année (date de fin dans l'année en cours)
// Pour les livres, un volume lu = un livre lu : une saga compte autant de livres que de volumes lus cette année.
export const nbFinisCetteAnnee = (elements, genre, annee = aujourdhui().slice(0, 4)) => elements.reduce((n, e) => {
  if (genre.nature === 'livre' && e.volumes) return n + Object.values(e.parties ?? {}).filter((p) => p.statut === genre.fini && (p.fin ?? e.fin ?? '').startsWith(annee)).length;
  return n + (e.statut === genre.fini && (e.fin ?? '').startsWith(annee) ? 1 : 0);
}, 0);
export const finisCetteAnnee = (elements, genre, annee = aujourdhui().slice(0, 4)) => elements.filter((e) => e.statut === genre.fini && (e.fin ?? '').startsWith(annee));

let connues = [];   // étiquettes déjà utilisées, proposées dans la fiche
// Étiquettes et genres sont les mêmes dans toute la Cinémathèque (livres, webtoons, films, séries, animés).
let partage = { etiquettes: [], genres: [...GENRES_FILMS] };
async function chargerPartage() {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime && ['livre', 'webtoon', 'film'].includes(o.nature));
  const tri = (l) => [...new Set(l)].sort((x, y) => x.localeCompare(y, 'fr'));
  partage = { etiquettes: tri(tous.flatMap((o) => o.etiquettes ?? [])), genres: [...GENRES_FILMS, ...tri(tous.map((o) => o.genre).filter((g) => g && !GENRES_FILMS.includes(g)))] };
}
const aEpisodes = (type) => type === 'Série' || type === 'Animé';
// Chaque volume (film, livre) et chaque saison (série) est indépendant : son statut, ses dates.
// « volumes » = leur nombre, « parties » = { numéro: { statut, debut, fin } } ; « saisons » = [{ eps, statut, debut, fin, vus: [numéros d'épisodes] }].
export function prochainEpisode(e) {
  for (let s = 0; s < (e.saisons?.length ?? 0); s++) {
    const sa = e.saisons[s];
    for (let n = 1; n <= sa.eps; n++) if (!sa.vus?.includes(n)) return [s + 1, n];
  }
  return null;
}
const progression = (e) => {
  if (e.saisons?.length) { const t = e.saisons.reduce((a, x) => a + x.eps, 0); return t ? `${e.saisons.reduce((a, x) => a + (x.vus?.length ?? 0), 0)} / ${t} ép.` : ''; }
  return e.volumes > 1 ? `${Object.values(e.parties ?? {}).filter((p) => p.statut === genreFini(e)).length} / ${e.volumes} ${e.nature === 'film' ? 'films' : 'livres'}` : '';
};
// Statut du titre déduit de ses parties : Vu / Lu quand tout est fait, En cours dès que quelque chose est commencé.
// Dates : début = la plus ancienne, fin = la plus récente quand tout est fait.
export function deduire(parties, fini, attente) {
  if (!parties.length) return null;
  const tout = parties.every((x) => x.statut === fini);
  const statut = tout ? fini : parties.some((x) => x.statut === 'En cours') ? 'En cours' : parties.some((x) => x.statut === 'Abandonné') ? 'Abandonné' : parties.some((x) => x.statut === fini) ? 'En cours' : attente;
  const debuts = parties.map((x) => x.debut).filter(Boolean).sort(), fins = parties.map((x) => x.fin).filter(Boolean).sort();
  return { statut, debut: debuts[0] ?? null, fin: tout ? fins[fins.length - 1] ?? null : null };
}
const genreFini = (e) => (e.nature === 'livre' ? 'Lu' : 'Vu');
const PLURIEL = { Film: 'Films', Série: 'Séries', Animé: 'Animés' };
const etoiles = (svg, n) => `<span class="lo-etoiles-lecture" role="img" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map((i) => `<span${i <= n ? ' data-pleine' : ''}>${svg('etoile')}</span>`).join('')}</span>`;

export async function afficherCollection(conteneur, svg, cle, typeImpose = null) {
  const genre = { ...GENRES[cle], ...(typeImpose ? { defaultType: typeImpose } : {}) };
  if (cle === 'livres') { await reprendreBibliotheque(); await regrouperSagas(); await titrerSagas(); await reprendreGuerreDesClans(); }
  if (cle === 'webtoons') await reprendreWebtoons();
  if (cle === 'films') { await reprendreFilms(); await reprendreSaisons(); await regrouperSagas(); await titrerSagas(); }
  let elements = await elementsVisibles(genre), reglages = await lireReglages();
  await chargerPartage();
  let typeFiltre = typeImpose;
  connues = [];   // Films, Séries ou Animés ; null = tout
  let filtre = null;   // statut affiché ; au départ : En cours s'il y en a, sinon le premier non vide
  conteneur.innerHTML = `<div class="gr lo"><section class="gr-tuiles" id="lo-resume"></section><div id="lo-liste"></div>
    <button type="button" class="gr-plus" id="lo-ajouter" aria-label="${genre.nouveau}">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.lo');

  function carte(e) {
    const sousTitre = genre.types ? [e.type, e.genre, aEpisodes(e.type) && e.statut === 'En cours' && e.saison ? `S${e.saison} · É${e.episode ?? 1}` : '', progression(e)].filter(Boolean).join(' · ')
      : [e.auteur, genre.sansParties && e.episode ? `Ép. ${e.episode}` : '', genre.sansParties && e.dernierLu && e.statut === 'En cours' ? `lu le ${dateCourte(e.dernierLu)}` : '', e.statut === 'En cours' && e.pagesTotales ? `p. ${e.pagesLues ?? 0} / ${e.pagesTotales}` : '', progression(e)].filter(Boolean).join(' · ');
    const geste = e.statut !== 'En cours' ? ''
      : genre.sansParties ? `<button type="button" class="lo-geste" data-webtoon-ep="${e.id}" aria-label="Épisode suivant : ${echapper(e.titre)}">${svg('plus')}<span>1 ép.</span></button>`
      : aEpisodes(e.type) ? `<button type="button" class="lo-geste" data-episode="${e.id}" aria-label="Épisode suivant : ${echapper(e.titre)}">${svg('plus')}<span>1 ép.</span></button>`
        : `<button type="button" class="lo-geste" data-fini="${e.id}" aria-label="${genre.fini} : ${echapper(e.titre)}">${svg('coche')}<span>${genre.fini}</span></button>`;
    return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${e.id}">
        <span class="lo-icone${genre.photo && e.photoMaj ? ' lo-couv' : ''}"${genre.photo && e.photoMaj ? ` data-couv="${e.id}"` : ''}>${svg(e.type === 'Animé' ? 'anime' : aEpisodes(e.type) ? 'serie' : genre.icone)}</span>
        <span class="lo-texte"><b>${echapper(e.titre)}</b>${sousTitre ? `<small>${echapper(sousTitre)}</small>` : ''}${e.note || e.etiquettes?.length ? `<span class="lo-ligne">${e.note ? etoiles(svg, e.note) : ''}${(e.etiquettes ?? []).map((t) => `<span class="lo-etiq">${echapper(t)}</span>`).join('')}</span>` : ''}</span></button>${geste}</li>`;
  }

  function dessiner() {
    connues = partage.etiquettes;
    const visibles = typeFiltre ? elements.filter((e) => e.type === typeFiltre) : elements;
    const parStatut = new Map(genre.statuts.map((s) => [s, visibles.filter((e) => e.statut === s)]));
    const enCours = visibles.filter((e) => e.statut === 'En cours').length;
    if (!filtre || !genre.statuts.includes(filtre)) filtre = genre.statuts.find((s) => parStatut.get(s).length) ?? genre.statuts[0];
    const finis = nbFinisCetteAnnee(visibles, genre);
    const but = reglages[genre.objectif] ?? genre.objectifDepart;
    const annee = aujourdhui().slice(0, 4);
    ecran.querySelector('#lo-resume').innerHTML = elements.length ? `
      <button type="button" class="gr-tuile gr-tuile-teinte lo-tuile-but" id="lo-but" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>${genre.finis} en ${annee}</h2>
        <b>${finis}${but ? ` / ${but}` : ''}</b>${but ? `<span class="pj-barre" aria-hidden="true"><i style="inline-size:${Math.min(1, finis / but) * 100}%;--c:var(--framboise)"></i></span>` : ''}</button>
      <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg(genre.icone)}</span><h2>En cours</h2><b>${enCours}</b></div>` : '';
    const liste = parStatut.get(filtre);
    const tri = filtre === genre.fini ? (a, b) => (b.fin ?? '').localeCompare(a.fin ?? '') : (a, b) => (b.modifie ?? 0) - (a.modifie ?? 0);
    ecran.querySelector('#lo-liste').innerHTML = !elements.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${genre.premier}</span></button></div>`
      : `${genre.types && !typeImpose ? `<div class="gr-puces lo-types" role="group" aria-label="Type">${[null, ...genre.types].map((t) => `<button type="button" class="gr-puce" data-type="${t ?? ''}" aria-pressed="${t === typeFiltre}">${t ? PLURIEL[t] : 'Tout'}<small>${t ? elements.filter((e) => e.type === t).length : elements.length}</small></button>`).join('')}</div>` : ''}
         <div class="gr-puces lo-filtres" role="group" aria-label="Statut">${genre.statuts.map((s) => `<button type="button" class="gr-puce" data-filtre="${s}" aria-pressed="${s === filtre}">${s}<small>${parStatut.get(s).length}</small></button>`).join('')}</div>
         <ul class="lo-cartes">${[...liste].sort(tri).map(carte).join('')}</ul>`;
    chargerPochettes();
  }
  // la pochette (image) d'un webtoon remplace l'icône ; elle reste sur l'appareil et mon Drive
  async function chargerPochettes() {
    for (const s of ecran.querySelectorAll('[data-couv]')) {
      const blob = await lirePhoto(s.dataset.couv).catch(() => null);
      if (blob && s.isConnected) s.innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="" loading="lazy">`;
    }
  }

  const recharger = async () => { if (!ecran.isConnected) return; elements = await elementsVisibles(genre); reglages = await lireReglages(); await chargerPartage(); dessiner(); };
  const garder = async (e, changement) => { await enregistrerObjet({ ...e, ...changement, modifie: Date.now() }); await recharger(); };
  ecran.addEventListener('click', async (ev) => {
    const f = ev.target.closest('[data-filtre]'); if (f) { filtre = f.dataset.filtre; return dessiner(); }
    const ty = ev.target.closest('[data-type]'); if (ty) { typeFiltre = ty.dataset.type || null; filtre = null; return dessiner(); }
    const wep = ev.target.closest('[data-webtoon-ep]');
    if (wep) { const e = elements.find((x) => x.id === wep.dataset.webtoonEp); return garder(e, { episode: (e.episode || 0) + 1, dernierLu: aujourdhui() }); }
    const ep = ev.target.closest('[data-episode]');
    if (ep) {
      const e = elements.find((x) => x.id === ep.dataset.episode);
      if (!e.saisons?.length) return garder(e, { saison: e.saison || 1, episode: (e.episode || 1) + 1 });
      const p = prochainEpisode(e); if (!p) return;
      const saisons = e.saisons.map((x, i) => i + 1 !== p[0] ? x : { ...x, vus: [...(x.vus ?? []), p[1]], ...(x.statut === genre.attente ? { statut: 'En cours', debut: aujourdhui() } : {}) });
      const q = prochainEpisode({ ...e, saisons }) ?? p;
      const d = e.statut === 'Abandonné' ? null : deduire(saisons, genre.fini, genre.attente);
      return garder(e, { saisons, saison: q[0], episode: q[1], ...(d ? { statut: d.statut, debut: d.debut ?? e.debut ?? null, fin: d.fin ?? (d.statut === genre.fini ? e.fin ?? null : null) } : {}) });
    }
    const fi = ev.target.closest('[data-fini]');
    if (fi) { const e = elements.find((x) => x.id === fi.dataset.fini); await garder(e, { statut: genre.fini, fin: aujourdhui(), ...(e.volumes === 1 && e.parties?.[1] ? { parties: { ...e.parties, 1: { ...e.parties[1], statut: genre.fini, fin: aujourdhui(), debut: e.parties[1].debut ?? aujourdhui() } } } : {}) }); filtre = genre.fini; dessiner(); return ouvrirElement(svg, genre, elements.find((x) => x.id === e.id), recharger); }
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
  const e = element ? structuredClone(element) : { id: nouvelId(), nature: genre.nature, titre: '', statut: genre.attente, ...(genre.types ? { type: genre.defaultType ?? 'Film' } : {}), cree: Date.now() };
  dlg.setAttribute('aria-labelledby', 'lo-titre-dlg');
  const puces = (nom, valeurs, choisie, replie = false) => `<div class="gr-puces${replie ? ' lo-choix' : ''}">${valeurs.map((v) => `<label class="gr-puce"${replie ? ` data-c="${teinteTag(v)}"` : ''}><input type="radio" name="${nom}" value="${v}" ${v === choisie ? 'checked' : ''}>${v}</label>`).join('')}${replie ? `<label class="gr-recherche lo-cherche-champ">${svg('recherche')}<input type="search" class="lo-cherche" data-cherche autocomplete="off" placeholder="Chercher" aria-label="Chercher"></label>` : ''}</div>`;
  dlg.innerHTML = `<form method="dialog" class="gr-form${genre.sansParties ? ' lo-sans-parties' : ''}">
    <div class="gr-entete"><h1 id="lo-titre-dlg">${element ? echapper(e.titre) : genre.nouveau}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(e.titre)}"></label>
    ${genre.photo ? `<div class="lo-zone-photo"><span class="lo-couv lo-apercu" id="lo-apercu">${svg(genre.icone)}</span>
      <label class="gr-icone lo-ajout-photo" aria-label="Ajouter ou changer la pochette">${svg('photo')}<input type="file" accept="image/*" id="lo-fichier" hidden></label>
      <button type="button" class="gr-icone gr-icone-discrete" id="lo-retirer-photo" aria-label="Retirer la pochette" hidden>${svg('corbeille')}</button></div>` : ''}
    ${genre.types ? `<fieldset class="gr-groupe"><legend>Type</legend>${puces('type', genre.types, e.type)}</fieldset>`
      : `<label class="gr-champ">Auteur<input name="auteur" autocomplete="off" value="${echapper(e.auteur ?? '')}"></label>`}
    <fieldset class="gr-groupe"><legend>Genre</legend>${puces('genre', [...new Set([...partage.genres, ...(e.genre ? [e.genre] : [])])], e.genre, true)}</fieldset>
    <fieldset class="gr-groupe lo-statut-global"><legend>Statut</legend>${puces('statut', genre.statuts, e.statut)}</fieldset>
    <fieldset class="gr-groupe lo-etiquettes"><legend>Étiquettes</legend><div class="gr-puces lo-choix">${[...new Set([...connues, ...(e.etiquettes ?? [])])].map((t) => `<label class="gr-puce" data-c="${teinteTag(t)}"><input type="checkbox" name="etiquette" value="${echapper(t)}" ${(e.etiquettes ?? []).includes(t) ? 'checked' : ''}>${echapper(t)}</label>`).join('')}</div>
      <label class="gr-recherche lo-nouvelle"><span class="sr">Chercher ou ajouter une étiquette</span>${svg('recherche')}<input type="search" name="nouvelleEtiquette" data-cherche autocomplete="off" placeholder="Chercher ou ajouter"></label></fieldset>
    ${genre.types ? `<div class="gr-deux lo-episodes"><label class="gr-champ">Saison<input name="saison" type="number" min="1" inputmode="numeric" value="${e.saison ?? 1}"></label>
      <label class="gr-champ">Épisode<input name="episode" type="number" min="1" inputmode="numeric" value="${e.episode ?? 1}"></label></div>`
      : `${genre.sansParties ? `<label class="gr-champ lo-dernier-ep">Dernier épisode lu<input name="dernierEp" type="number" min="0" inputmode="numeric" value="${e.episode ?? ''}"></label>` : ''}<div class="gr-deux lo-pages"><label class="gr-champ">Pages lues<input name="pagesLues" type="number" min="0" inputmode="numeric" value="${e.pagesLues ?? ''}"></label>
      <label class="gr-champ">Pages totales<input name="pagesTotales" type="number" min="1" inputmode="numeric" value="${e.pagesTotales ?? ''}"></label></div>`}
    <div class="lo-grilles"></div>
    <div class="gr-deux lo-dates"><label class="gr-champ lo-debut">Commencé le<input name="debut" type="date" value="${e.debut ?? ''}"></label>
      <label class="gr-champ lo-fin"><span>${genre.finis === 'Lus' ? 'Fini le' : 'Vu le'}</span><input name="fin" type="date" value="${e.fin ?? ''}"></label></div>
    <fieldset class="gr-groupe lo-note-globale"><legend>Ma note</legend><div class="lo-etoiles" data-principal data-n="${e.note ?? 0}">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="note" value="${i}" ${e.note === i ? 'checked' : ''}><span class="sr">${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div></fieldset>
    <label class="gr-champ">Mon avis<textarea name="avis" rows="3">${echapper(e.avis ?? '')}</textarea></label>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="lo-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="button" class="gr-pilule gr-pilule-claire" id="lo-annuler">Annuler</button></div></form>`;
  const form = dlg.querySelector('form');
  // genre et étiquettes : on ne voit que ce qui est choisi ; « Choisir » déplie la liste, dans le décor de l'appli
  const rafraichirChoix = (c) => {
    const ouvert = c.classList.contains('ouvert'), n = c.querySelectorAll('input:checked').length;
    c.closest('fieldset')?.classList.toggle('ouvert', ouvert);
  };
  // la loupe ouvre la liste : on tape pour filtrer, Entrée ajoute une étiquette qui n'existe pas encore
  const filtrer = (c, q) => {
    const m = q.trim().toLowerCase();
    c.querySelectorAll('.gr-puce').forEach((l) => { l.hidden = !!m && !l.textContent.toLowerCase().includes(m) && !l.querySelector('input:checked'); });
  };
  form.querySelectorAll('.lo-choix').forEach((c) => {
    const champ = c.querySelector('[data-cherche]') ?? c.closest('fieldset')?.querySelector('[data-cherche]');
    champ?.addEventListener('input', () => { filtrer(c, champ.value); c.classList.toggle('ouvert', !!champ.value.trim() || document.activeElement === champ); rafraichirChoix(c); });
    champ?.addEventListener('focus', () => { c.classList.add('ouvert'); rafraichirChoix(c); });
    champ?.addEventListener('blur', () => setTimeout(() => { if (!champ.value.trim() && !c.contains(document.activeElement)) { c.classList.remove('ouvert'); rafraichirChoix(c); } }, 150));
    champ?.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      const nom = champ.value.trim(); if (!nom || c.querySelector('input[type=radio]')) return;
      const deja = [...c.querySelectorAll('.gr-puce')].find((l) => l.textContent.trim().toLowerCase() === nom.toLowerCase());
      if (deja) deja.querySelector('input').checked = true;
      else {
        const l = document.createElement('label'); l.className = 'gr-puce'; l.dataset.c = teinteTag(nom);
        l.innerHTML = '<input type="checkbox" name="etiquette" checked>'; l.querySelector('input').value = nom; l.append(nom);
        c.append(l);
      }
      champ.value = ''; filtrer(c, ''); rafraichirChoix(c);
    });
    rafraichirChoix(c);
    c.addEventListener('change', () => { if (c.querySelector('input[type=radio]')) c.classList.remove('ouvert'); rafraichirChoix(c); });
  });
  // volumes (films, livres) ou saisons (séries) : une grille de numéros ; chacun a son statut et ses dates
  let volumes = e.volumes ?? 0, saisons = structuredClone(e.saisons ?? []), parties = structuredClone(e.parties ?? {}), ouverte = 0;
  // corbeille : un volume ou une saison retiré reste récupérable 7 jours
  const SEMAINE = 7 * 24 * 3600 * 1000;
  let corbeille = (e.corbeille ?? []).filter((c) => Date.now() - c.le < SEMAINE);
  const zone = dlg.querySelector('.lo-grilles');
  const typeActuel = () => genre.types ? form.type.value : 'Livre';
  const classe = (st) => st === genre.fini ? 'fini' : st === 'En cours' ? 'cours' : st === 'Abandonné' ? 'abandon' : 'attente';
  const partie = () => aEpisodes(typeActuel()) ? saisons[ouverte - 1] : (parties[ouverte] ??= { statut: genre.attente });
  const nbParties = () => aEpisodes(typeActuel()) ? saisons.length : volumes;
  const motPartie = () => (aEpisodes(typeActuel()) ? 'Saison' : genre.nature === 'film' ? 'Film' : 'Livre');   // « Film 1, Film 2… » à la place de « Volume 1 »
  const nomPartie = (n) => `${motPartie()} ${n}`;
  const etoiles = (n, nom, valeur) => nom
    ? `<div class="lo-etoiles" data-n="${valeur ?? 0}" role="group" aria-label="Note">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="${nom}" value="${i}" ${valeur === i ? 'checked' : ''}><span class="sr">${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div>`
    : `<div class="lo-etoiles lo-etoiles-lecture-seule" data-n="${valeur ?? 0}" aria-hidden="true">${[1, 2, 3, 4, 5].map(() => `<label>${svg('etoile')}</label>`).join('')}</div>`;
  function eps(n) {
    const g = zone.querySelector(`.lo-grille-ep[data-n="${n}"]`); if (!g) return;
    const sa = saisons[n - 1];
    const cpt = zone.querySelector(`.lo-compteur[data-n="${n}"]`); if (cpt) cpt.textContent = `${(sa.vus ?? []).length} / ${sa.eps} ép.`;
    g.innerHTML = Array.from({ length: sa.eps }, (_, i) => `<button type="button" class="lo-num lo-ep" data-ep="${i + 1}" data-s="${sa.vus?.includes(i + 1) ? 'fini' : 'attente'}" aria-pressed="${!!sa.vus?.includes(i + 1)}" aria-label="Épisode ${i + 1}">${i + 1}</button>`).join('');
  }
  // un encadré par saison (série) ou par volume (film, livre) : titre, statut, dates, note, et la grille des épisodes
  // un film ou un livre seul a toujours un volume 1 : c'est là que se règlent son statut, ses dates et sa note
  function assurerVolume() {
    if (genre.sansParties || saisons.length) return;
    if (!aEpisodes(typeActuel()) && volumes) return;
    // une série ou un animé ajouté commence avec sa saison 1 (dont le nombre d'épisodes se renseigne dans l'encadré)
    if (aEpisodes(typeActuel())) { if (!element) saisons = [{ eps: 0, statut: form.statut.value || genre.attente, vus: [], ...(form.debut.value ? { debut: form.debut.value } : {}), ...(form.fin.value ? { fin: form.fin.value } : {}), ...(Number(form.note.value) ? { note: Number(form.note.value) } : {}) }]; return; }
    volumes = 1;
    parties[1] = { statut: form.statut.value, ...(form.debut.value ? { debut: form.debut.value } : {}), ...(form.fin.value ? { fin: form.fin.value } : {}), ...(Number(form.note.value) ? { note: Number(form.note.value) } : {}) };
  }
  function zoneGrilles() {
    const serie = aEpisodes(typeActuel());
    const total = nbParties();
    form.classList.toggle('lo-decoupe', total > 0);
    const carte = (n) => {
      const p = serie ? saisons[n - 1] : (parties[n] ??= { statut: genre.attente });
      const nom = p.titre || nomPartie(n);
      if (n !== ouverte) {   // encadré fermé : titre, statut, dates et note d'un coup d'œil ; un toucher l'ouvre
        const fin = p.statut === 'Abandonné' ? 'Arrêté' : genre.finis === 'Lus' ? 'Fini' : 'Vu';
        return `<div class="lo-encadre" data-carte="${n}"><button type="button" class="lo-resume" data-ouvrir-partie="${n}" aria-label="${echapper(nom)} : ${p.statut}. Modifier">
          <b>${echapper(nom)}</b>
          <span class="gr-puce lo-pastille" data-s="${classe(p.statut)}" aria-hidden="true"><input type="checkbox" checked disabled tabindex="-1">${p.statut}</span>
          ${p.debut || p.fin ? `<span class="lo-dates-mini">${p.debut ? `<i>${dateCourte(p.debut)}</i>` : ''}${p.fin ? `<i>${fin} ${dateCourte(p.fin)}</i>` : ''}</span>` : ''}
          <span class="lo-note-mini" role="img" aria-label="${p.note ? p.note + ' sur 5' : 'pas de note'}">${etoiles(p.note, null, p.note)}</span>
          </button>
          ${serie && p.eps ? `<div class="lo-grille-num lo-grille-ep" data-n="${n}"></div>` : ''}</div>`;
      }
      return `<div class="lo-encadre lo-encadre-ouvert" data-carte="${n}">
        <div class="lo-encadre-haut"><input class="lo-titre-partie" name="ptitre" autocomplete="off" aria-label="Titre" placeholder="${nomPartie(n)}" value="${echapper(p.titre ?? nomPartie(n))}"><button type="button" class="gr-icone gr-icone-discrete" data-fermer-partie aria-label="Réduire">${svg('monter')}</button><button type="button" class="gr-icone gr-icone-discrete" data-retirer-partie aria-label="Retirer ${echapper(nom)}">${svg('corbeille')}</button></div>
        <div class="gr-puces">${genre.statuts.map((st) => `<label class="gr-puce"><input type="radio" name="pstatut-${n}" value="${st}" ${st === p.statut ? 'checked' : ''}>${st}</label>`).join('')}</div>
        <div class="gr-deux"><label class="gr-champ lo-pdebut">Commencé le<input name="pdebut" type="date" value="${p.debut ?? ''}"></label><label class="gr-champ lo-pfin"><span>${p.statut === 'Abandonné' ? 'Arrêté le' : genre.finis === 'Lus' ? 'Fini le' : 'Vu le'}</span><input name="pfin" type="date" value="${p.fin ?? ''}"></label></div>
        <div class="lo-note-ep">${etoiles(p.note, 'pnote-' + n, p.note)}
        ${serie ? `<label class="lo-boite"><span>Épisodes</span><input name="nbEp" type="number" min="0" max="500" inputmode="numeric" value="${p.eps || ''}"></label>` : ''}</div>
        ${serie ? `<div class="lo-grille-num lo-grille-ep" data-n="${n}"></div>` : ''}</div>`;
    };
    zone.innerHTML = `${Array.from({ length: total }, (_, i) => carte(i + 1)).join('')}
      <div class="gr-actions lo-saisons-actions"><button type="button" class="gr-pilule gr-pilule-claire" data-partie-plus>${svg('plus')}<span>${motPartie()}</span></button></div>
      ${corbeille.length ? `<div class="lo-corbeille">${svg('corbeille')}${corbeille.map((c, i) => `<button type="button" class="gr-pilule gr-pilule-claire" data-remettre="${i}"><span>Remettre ${echapper(c.partie.titre || `${c.saison ? 'Saison' : motPartie()} ${c.numero}`)}</span></button>`).join('')}</div>` : ''}`;
    if (serie) for (let n = 1; n <= total; n++) eps(n);
  }
  // le statut et les dates du titre suivent ses parties (sauf « Abandonné », choisi à la main)
  function deduireFiche() {
    const liste = aEpisodes(typeActuel()) ? saisons : Array.from({ length: volumes }, (_, i) => parties[i + 1] ?? { statut: genre.attente });
    const d = deduire(liste, genre.fini, genre.attente);
    if (!d) return;
    form.statut.value = d.statut; form.debut.value = d.debut ?? ''; form.fin.value = d.fin ?? '';
    ajuster();
  }
  const carteDe = (ev) => { const c = ev.target.closest('[data-carte]'); return c ? Number(c.dataset.carte) : null; };
  const partieN = (n) => aEpisodes(typeActuel()) ? saisons[n - 1] : (parties[n] ??= { statut: genre.attente });
  form.addEventListener('click', (ev) => {   // un deuxième clic sur l'étoile choisie remet la note à 0
    const i = ev.target.closest('.lo-etoiles input'); if (!i) return;
    const bloc = i.closest('.lo-etoiles');
    if (i.value !== bloc.dataset.n) return;
    i.checked = false; bloc.dataset.n = 0;
    if (i.name.startsWith('pnote')) { const c = i.closest('[data-carte]'); const p = c && partieN(Number(c.dataset.carte)); if (p) p.note = null; }
  });
  // épisodes : on coche ou décoche d'un toucher, ou en glissant le doigt sur plusieurs numéros (même geste que le premier touché)
  const majEp = (n, k, vu) => {
    const sa = saisons[n - 1]; const deja = sa.vus?.includes(k);
    if (vu && !deja) sa.vus = [...(sa.vus ?? []), k]; else if (!vu && deja) sa.vus = sa.vus.filter((x) => x !== k);
    const b = zone.querySelector(`[data-carte="${n}"] .lo-ep[data-ep="${k}"]`); if (b) { b.dataset.s = vu ? 'fini' : 'attente'; b.setAttribute('aria-pressed', String(vu)); }
  };
  // le statut de la saison suit les épisodes vus : aucun = à voir, quelques-uns = en cours, tous = vu (« Abandonné » reste à la main)
  function finEps(n) {
    const sa = saisons[n - 1], v = (sa.vus ?? []).length;
    if (sa.statut !== 'Abandonné') {
      if (!v) { if (sa.statut === 'En cours' || sa.statut === genre.fini) { sa.statut = genre.attente; sa.fin = null; } }
      else if (sa.eps && v >= sa.eps) { sa.statut = genre.fini; sa.debut ||= aujourdhui(); sa.fin ||= aujourdhui(); }
      else { sa.statut = 'En cours'; sa.debut ||= aujourdhui(); sa.fin = null; }
    }
    zoneGrilles(); deduireFiche();
  }
  let glisse = null;
  zone.addEventListener('pointerdown', (ev) => {
    const ep = ev.target.closest('.lo-ep'); const n = ep && carteDe(ev); if (!ep || !n || ev.button) return;
    const k = Number(ep.dataset.ep), vu = !saisons[n - 1].vus?.includes(k);
    glisse = { n, vu, dernier: k }; majEp(n, k, vu);
  });
  zone.addEventListener('pointermove', (ev) => {
    if (!glisse) return;
    const ep = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.lo-ep'); if (!ep || carteDe({ target: ep }) !== glisse.n) return;
    const k = Number(ep.dataset.ep);
    for (let i = Math.min(k, glisse.dernier); i <= Math.max(k, glisse.dernier); i++) majEp(glisse.n, i, glisse.vu);
    glisse.dernier = k;
  });
  const fin = () => { if (!glisse) return; const { n } = glisse; glisse = null; finEps(n); };
  zone.addEventListener('pointerup', fin); zone.addEventListener('pointercancel', fin);
  zone.addEventListener('click', (ev) => {
    const n = carteDe(ev);
    const ep = ev.target.closest('[data-ep]');
    if (ep && n) {   // la souris et le doigt passent par pointerdown (voir plus bas) ; ici seulement le clavier (détail 0)
      if (ev.detail !== 0) return;
      const sa = saisons[n - 1], k = Number(ep.dataset.ep); majEp(n, k, !sa.vus?.includes(k)); return finEps(n);
    }
    const op = ev.target.closest('[data-ouvrir-partie]'); if (op) { ouverte = Number(op.dataset.ouvrirPartie); return zoneGrilles(); }
    if (ev.target.closest('[data-fermer-partie]')) { ouverte = 0; return zoneGrilles(); }
    if (ev.target.closest('[data-partie-plus]')) {
      if (aEpisodes(typeActuel())) saisons.push({ eps: 0, statut: genre.attente, vus: [] }); else volumes++;
      ouverte = nbParties(); zoneGrilles(); deduireFiche(); return zone.querySelector(`[data-carte="${ouverte}"] [name=ptitre]`)?.focus();
    }
    if (ev.target.closest('[data-retirer-partie]')) {
      const n = ouverte, serie = aEpisodes(typeActuel()), p = partieN(n);
      if (!confirm(`Retirer « ${p.titre || nomPartie(n)} » ? Tu pourras le remettre pendant 7 jours.`)) return;
      corbeille.push({ numero: n, saison: serie, partie: structuredClone(p), le: Date.now() });
      if (serie) saisons.splice(n - 1, 1);
      else { for (let k = n; k < volumes; k++) parties[k] = parties[k + 1]; delete parties[volumes]; volumes = Math.max(0, volumes - 1); }
      ouverte = 0; zoneGrilles(); return deduireFiche();
    }
    const rem = ev.target.closest('[data-remettre]');
    if (rem) {
      const [c] = corbeille.splice(Number(rem.dataset.remettre), 1), serie = aEpisodes(typeActuel());
      if (!!c.saison !== serie) { corbeille.push(c); return; }
      if (serie) { saisons.splice(Math.min(c.numero, saisons.length + 1) - 1, 0, c.partie); ouverte = Math.min(c.numero, saisons.length); }
      else { const n = Math.min(c.numero, volumes + 1); for (let k = volumes; k >= n; k--) parties[k + 1] = parties[k]; parties[n] = c.partie; volumes++; ouverte = n; }
      zoneGrilles(); return deduireFiche();
    }
  });
  zone.addEventListener('change', (ev) => {
    ev.stopPropagation();
    const n = carteDe(ev); if (!n) return;
    const p = partieN(n); if (!p) return;
    if (ev.target.name?.startsWith('pstatut')) {
      p.statut = ev.target.value;
      if (p.statut === 'En cours' && !p.debut) p.debut = aujourdhui();
      if ((p.statut === genre.fini || p.statut === 'Abandonné') && !p.fin) p.fin = aujourdhui();
      if (p.fin && !p.debut) p.debut = p.fin;   // vu sans date de début : même jour que la fin
      if (p.statut === 'En cours' || p.statut === genre.attente) p.fin = null;   // pas de date de fin tant que ce n'est pas fini
      zoneGrilles(); return deduireFiche();
    }
    if (ev.target.name?.startsWith('pnote')) { p.note = Number(ev.target.value) || null; ev.target.closest('.lo-etoiles').dataset.n = p.note ?? 0; return; }
    if (ev.target.name === 'pdebut') { p.debut = ev.target.value || null; deduireFiche(); }
    if (ev.target.name === 'pfin') {
      const avant = p.fin; p.fin = ev.target.value || null;
      if (p.fin && (!p.debut || p.debut === avant)) p.debut = p.fin;   // pas de date de début, ou début qui suivait la fin : même jour que la fin
      if (p.fin && p.statut !== genre.fini && p.statut !== 'Abandonné') { p.statut = genre.fini; zoneGrilles(); }   // une date de fin : Vu / Lu tout seul
      deduireFiche();
    }
  });
  zone.addEventListener('input', (ev) => {
    const n = carteDe(ev); if (!n) return;
    if (ev.target.name === 'ptitre') { const v = ev.target.value.trim(); partieN(n).titre = !v || v === nomPartie(n) ? null : v; return; }
    if (ev.target.name === 'nbEp') { const v = Math.max(0, Math.min(500, Math.floor(Number(ev.target.value) || 0))); saisons[n - 1].eps = v; saisons[n - 1].vus = (saisons[n - 1].vus ?? []).filter((x) => x <= v); return eps(n); }
  });
  // champs utiles seulement : dates selon le statut, saison et épisode pour une série
  const ajuster = (ev) => {
    const statut = form.statut.value, type = form.type?.value;
    // dates : début dès que commencé, fin si fini ou abandonné ; aujourd'hui proposé quand on change de statut
    const avecFin = statut === genre.fini || statut === 'Abandonné';
    dlg.querySelector('.lo-fin span').textContent = statut === 'Abandonné' ? 'Arrêté le' : genre.finis === 'Lus' ? 'Fini le' : 'Vu le';
    if (ev?.target?.name === 'fin' && form.fin.value && statut !== genre.fini && statut !== 'Abandonné') {   // une date de fin : Vu / Lu tout seul
      form.statut.value = genre.fini; return ajuster();
    }
    if (ev?.target?.name === 'statut') {
      if (statut === 'En cours' && !form.debut.value) form.debut.value = aujourdhui();
      if (avecFin && !form.fin.value) form.fin.value = aujourdhui();
    }
    const ep = dlg.querySelector('.lo-episodes'); if (ep) ep.hidden = !aEpisodes(type) || statut !== 'En cours' || saisons.length > 0;
    if (ev?.target?.name === 'type') { assurerVolume(); zoneGrilles(); }
    const pg = dlg.querySelector('.lo-pages'); if (pg) pg.hidden = statut !== 'En cours';
    // vu sans date de début : même jour que la fin (et il suit la fin tant qu'on n'a pas choisi un autre début)
    const f = form.fin.value;
    if (f && (!form.debut.value || form.debut.value === form.fin.dataset.avant)) form.debut.value = f;
    form.fin.dataset.avant = f;
    dlg.querySelector('[data-principal]').dataset.n = form.note.value || 0;
  };
  // ne garde que ce qui existe encore ; pour une série, saison et épisode = le prochain à voir
  function sauverGrilles() {
    if (aEpisodes(typeActuel())) {
      const suite = prochainEpisode({ saisons });
      return { saisons: saisons.length ? saisons : null, volumes: null, parties: null, ...(saisons.length ? { saison: (suite ?? [saisons.length, 1])[0], episode: (suite ?? [saisons.length, saisons[saisons.length - 1].eps || 1])[1] } : {}) };
    }
    const gardees = Object.fromEntries(Object.entries(parties).filter(([k]) => Number(k) >= 1 && Number(k) <= volumes));
    return { volumes: volumes || null, parties: volumes ? gardees : null, saisons: null };
  }
  form.addEventListener('change', ajuster);
  // pochette : choisie dans mes photos, réduite, gardée avec le titre
  let pochette = null;   // nouvelle image (Blob), ou 'retirer'
  if (genre.photo) {
    const apercu = form.querySelector('#lo-apercu'), retirer = form.querySelector('#lo-retirer-photo');
    const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg(genre.icone); retirer.hidden = !url; };
    if (e.photoMaj) lirePhoto(e.id).then((b) => { if (b) montrer(URL.createObjectURL(b)); }).catch(() => {});
    form.querySelector('#lo-fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (!f) return; pochette = await reduirePhoto(f, 600); montrer(URL.createObjectURL(pochette)); });
    retirer.addEventListener('click', () => { pochette = 'retirer'; montrer(''); });
  }
  // tout s'enregistre tout seul à chaque modification ; « Annuler » remet la fiche comme elle était à l'ouverture
  const depart = element ? structuredClone(element) : null;
  let annule = false, minuteur = null, sauvee = false;
  function construire() {
    const titre = form.titre.value.trim(); if (!titre) return null;
    const statut = form.statut.value;
    const seul = !genre.sansParties && !aEpisodes(typeActuel()) && volumes === 1;
    const n = { ...e, titre, statut, note: seul ? (parties[1]?.note ?? null) : Number(form.note.value) || null, avis: form.avis.value.trim(), modifie: Date.now(),
      genre: form.genre.value || null, ...(genre.types ? { type: form.type.value, saison: Number(form.saison.value) || 1, episode: Number(form.episode.value) || 1 } : { auteur: form.auteur.value.trim(), pagesLues: form.pagesLues.value === '' ? null : Number(form.pagesLues.value), pagesTotales: Number(form.pagesTotales.value) || null }),
      ...sauverGrilles(), corbeille: corbeille.length ? corbeille : null,
      etiquettes: [...new Set([...[...form.querySelectorAll('[name=etiquette]:checked')].map((c) => c.value), ...form.nouvelleEtiquette.value.split(',').map((t) => t.trim()).filter(Boolean)])],
      debut: form.debut.value || null, fin: form.fin.value || null,
      ...(genre.sansParties ? { episode: form.dernierEp.value === '' ? null : Number(form.dernierEp.value), ...(Number(form.dernierEp.value) !== (e.episode ?? 0) ? { dernierLu: aujourdhui() } : {}) } : {}),
      ...(pochette === 'retirer' ? { photoMaj: null } : pochette ? { photoMaj: Date.now() } : {}) };
    return n;
  }
  async function sauver() {
    if (annule) return;
    const n = construire(); if (!n) return;
    await enregistrerObjet(n); sauvee = true;
    Object.assign(e, n);
  }
  const planifier = () => { clearTimeout(minuteur); minuteur = setTimeout(sauver, 400); };
  form.addEventListener('input', planifier); form.addEventListener('change', planifier); form.addEventListener('click', planifier);
  form.addEventListener('pointerup', planifier);
  form.addEventListener('submit', (ev) => { ev.preventDefault(); dlg.close(); });   // Entrée : on ferme, tout est déjà gardé
  dlg.onclose = async () => {   // la croix ou Entrée : on garde ce qui est écrit (et la photo choisie), puis la liste se met à jour
    clearTimeout(minuteur);
    if (!annule) { await sauver(); if (!annule && (pochette === 'retirer' || pochette)) { if (pochette === 'retirer') await enregistrerPhoto(e.id, null); else await enregistrerPhoto(e.id, pochette); } }
    apres(sauvee ? e : undefined);
  };
  form.querySelector('#lo-annuler').addEventListener('click', async () => {
    clearTimeout(minuteur); annule = true;
    if (depart) await enregistrerObjet({ ...depart, modifie: Date.now() }); else if (sauvee) await supprimerObjet(e.id);
    dlg.close();
  });
  dlg.querySelector('#lo-supprimer')?.addEventListener('click', async () => { if (!confirm(`Supprimer « ${e.titre} » ?`)) return; clearTimeout(minuteur); annule = true; await supprimerObjet(e.id); dlg.close(); });
  assurerVolume(); if ((volumes === 1 || saisons.length === 1) && !element) ouverte = 1;
  zoneGrilles();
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
