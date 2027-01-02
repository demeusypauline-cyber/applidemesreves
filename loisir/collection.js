// Loisir › Livres et Loisir › Films et séries : un même écran de collection.
// En haut : ce que j'ai fini cette année (avec mon objectif annuel pour les livres, 20 au départ) et ce qui est en cours.
// Puces par statut, puis une carte par titre : titre, auteur ou type, étoiles, et un geste rapide
// (« Fini » pour ce qui est en cours, « +1 épisode » pour une série en cours).
// Rangés avec les objets de la garde-robe (natures « livre » et « film ») : synchronisation Drive et sauvegarde communes.
// L'objectif annuel est dans l'enregistrement « loisir-reglages ».
import { deuxPhotos } from '../garde-robe/camera.js';
import { annulable, echapper, montrerChoisie, preparerFenetre, supprimerAnnulable, plat } from '../garde-robe/commun.js';
import { assister, apiPhoto } from '../garde-robe/photo-infos.js';
import { droite } from '../sante/statistiques.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId, enregistrerPhoto, lirePhoto, reduirePhoto, montrerPhotos } from '../garde-robe/donnees.js';
import { ficheDemandee } from '../garde-robe/cible.js';
import { choixDonneurs, choisis, idsDonneurs, donneursDe, lireDonneurs } from '../relations/donneurs.js';


// Genre de chaque titre : Romance par défaut (les dramas).
const GENRES_COULEURS = { Romance: 0, Drame: 1, 'Comédie': 2, Aventure: 3, Fantastique: 4, 'Science-fiction': 5, Action: 6, Thriller: 7, Horreur: 8 };
const teinteTag = (v) => GENRES_COULEURS[v] ?? [...String(v)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9, 3);
export const GENRES_FILMS = ['Romance', 'Drame', 'Comédie', 'Aventure', 'Fantastique', 'Science-fiction', 'Action', 'Thriller', 'Horreur'];

// Livre emprunté = livre que je n'ai pas (« Non possédé ») ; les anciennes fiches « Emprunté » sont lues pareil
export const possede = (e) => (e.origine ?? 'Bibliothèque') === 'Bibliothèque';
// Livre à rendre : jours avant la date de rendu (négatif = en retard) ; null si rien à rendre
export function joursARendre(e, aujourdhuiIso) {
  if (e?.nature !== 'livre' || possede(e) || !e.rendreLe) return null;
  return Math.round((new Date(e.rendreLe + 'T12:00:00') - new Date(aujourdhuiIso + 'T12:00:00')) / 864e5);
}
export const texteRendu = (n) => n < 0 ? `en retard de ${-n} j` : n === 0 ? 'à rendre aujourd\u2019hui' : n === 1 ? 'à rendre demain' : `à rendre dans ${n} j`;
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

export const GENRES = {
  livres: { nature: 'livre', photo: true, statuts: ['En cours', 'À lire', 'Lu', 'Abandonné'], fini: 'Lu', attente: 'À lire', icone: 'livre', un: 'livre', nouveau: 'Nouveau livre', premier: 'Mon premier livre', finis: 'Lus', objectif: 'livresParAn', objectifDepart: 20 },
  webtoons: { nature: 'webtoon', statuts: ['En cours', 'En pause', 'À lire', 'Lu', 'Abandonné'], fini: 'Lu', attente: 'À lire', icone: 'webtoon', photo: true, un: 'webtoon', nouveau: 'Nouveau webtoon', premier: 'Mon premier webtoon', finis: 'Lus', objectif: 'webtoonsParAn', objectifDepart: null, sansParties: true },
  films: { nature: 'film', photo: true, statuts: ['En cours', 'À voir', 'Vu', 'Abandonné'], fini: 'Vu', attente: 'À voir', icone: 'film', un: 'titre', nouveau: 'Nouveau film, série ou animé', premier: 'Mon premier film, série ou animé', finis: 'Vus', types: ['Film', 'Série', 'Animé'], objectif: 'filmsParAn', objectifDepart: null },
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

// Nombre de titres finis par mois sur les n derniers mois (du plus ancien au mois courant), d'après la date de fin.
export function finisParMois(elements, genre, mois = aujourdhui().slice(0, 7), n = 6) {
  const [a, m] = mois.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => { const d = new Date(a, m - 1 - (n - 1 - i), 1), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); return { mois: k, nb: elements.filter((e) => e.statut === genre.fini && (e.fin ?? '').startsWith(k)).length }; });
}
// Tirage au sort parmi une liste (indice injectable pour les tests).
export const auHasard = (liste, tirage = Math.random()) => (liste.length ? liste[Math.min(liste.length - 1, Math.floor(tirage * liste.length))] : null);

let connues = [];   // étiquettes déjà utilisées, proposées dans la fiche
// Étiquettes et genres sont les mêmes dans toute la Cinémathèque (livres, webtoons, films, séries, animés).
let partage = { etiquettes: [], genres: [...GENRES_FILMS] };
let personnes = [];   // contacts de Relations : « Offert par » est relié à leur fiche
const nomPers = (c) => [c.prenom, c.nom].filter(Boolean).join(' ');
async function chargerPartage() {
  const complet = await tousLesObjets();
  personnes = complet.filter((o) => !o.supprime && o.nature === 'contact' && !o.figurant && nomPers(o)).sort((a, b) => nomPers(a).localeCompare(nomPers(b), 'fr'));
  const tous = complet.filter((o) => !o.supprime && ['livre', 'webtoon', 'film'].includes(o.nature));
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
// Bibliothèque : une saga se montre livre par livre (chacun avec son titre, son statut, ses dates et ses pages) ; l'identifiant reste celui de la saga, pour ouvrir la fiche générale.
// Couverture d'un tome : « couv » = l'identifiant de sa photo (une petite fiche « couverture », synchronisée comme les autres ; null = aucune). À défaut, le tome 1 garde la photo de la fiche.
const couvTome = (e, n) => { const c = e.parties?.[n]?.couv; return c !== undefined ? c : n === 1 && e.photoMaj ? e.id : null; };
// Série de films : l'affiche du prochain film à voir, sinon la première qui existe
const afficheDe = (e) => {
  if (aEpisodes(e.type) || !(e.volumes >= 1)) return e.photoMaj ? e.id : null;
  const l = Array.from({ length: e.volumes }, (_, i) => ({ c: couvTome(e, i + 1), vu: e.parties?.[i + 1]?.statut === 'Vu' })).filter((x) => x.c);
  return (l.find((x) => !x.vu) ?? l[0])?.c ?? null;
};
export function livresSepares(e, genre) {
  if (!(e.volumes > 1)) { const seul = e.volumes === 1 && e.parties?.[1]?.titre; return [{ ...e, couv: couvTome(e, 1), ...(seul ? { titre: seul } : {}) }]; }   // un seul tome, avec son propre titre : c'est lui qu'on lit sur le livre
  return Array.from({ length: e.volumes }, (_, i) => {
    const p = e.parties?.[i + 1] ?? {}, titre = p.titre || `${e.titre} ${i + 1}`;
    return { ...e, titre, ...(p.titre ? {} : { saga: e.titre, numero: i + 1 }), etiquette: p.titre ? `${titre}, ${e.titre} ${i + 1}` : titre, statut: p.statut ?? (e.statut === genre.fini || e.statut === 'Abandonné' ? e.statut : genre.attente), debut: p.debut ?? null, fin: p.fin ?? null, note: p.note ?? null, couv: couvTome(e, i + 1), pagesTotales: p.pages ?? null, pagesLues: p.page ?? null, volume: i + 1,
      ...(p.origine ? { origine: p.origine, rendreLe: p.rendreLe ?? null } : {}), ...('offertPar' in p ? donneursDe(p) : {}) };   // possédé et offert : réglés tome par tome, à défaut comme la saga
  });
}
const progression = (e) => {
  if (e.saisons?.length) { const t = e.saisons.reduce((a, x) => a + x.eps, 0); return t ? `${e.saisons.reduce((a, x) => a + (x.vus?.length ?? 0), 0)} / ${t} ép.` : ''; }
  return e.volumes > 1 ? `${Object.values(e.parties ?? {}).filter((p) => p.statut === genreFini(e)).length} / ${e.volumes} ${e.nature === 'film' ? 'films' : 'livres'}` : '';
};
// Une saison dont tous les épisodes sont vus est « Vue », même si le statut n'a pas suivi (compteur « +1 ép. », nombre d'épisodes saisi après coup).
export function saisonComplete(sa, fini, aujourdhuiIso) {
  const v = (sa.vus ?? []).length;
  if (sa.statut === 'Abandonné' || sa.statut === fini || !sa.eps || v < sa.eps) return sa;
  return { ...sa, statut: fini, debut: sa.debut ?? aujourdhuiIso, fin: sa.fin ?? aujourdhuiIso };
}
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
// Note globale d'un titre à plusieurs saisons ou volumes : moyenne des notes, pondérée par le nombre d'épisodes (volumes : poids égaux) ; sinon sa propre note
export function noteGlobale(e) {
  const l = e.saisons?.length ? e.saisons.map((x) => ({ n: x.note, w: x.eps || 1 })) : e.volumes > 1 ? Object.values(e.parties ?? {}).map((x) => ({ n: x.note, w: 1 })) : null;
  if (!l) return e.note || null;
  const n = l.filter((x) => x.n); const w = n.reduce((a, x) => a + x.w, 0);
  return w ? Math.round(n.reduce((a, x) => a + x.n * x.w, 0) / w * 10) / 10 : null;
}
const etoiles = (svg, n) => `<span class="lo-etoiles-lecture" role="img" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map((i) => { const f = Math.max(0, Math.min(1, n - (i - 1))); return `<span${f >= 1 ? ' data-pleine' : f > 0 ? ` data-part style="--f:${Math.round(f * 100)}%"` : ''}>${svg('etoile')}${f > 0 && f < 1 ? svg('etoile') : ''}</span>`; }).join('')}</span>`;

// Ce qui change quand j'avance d'un pas : l'épisode suivant (fin de saison : la saison d'après), ou « Vu » pour un film ; null si rien ne reste.
export function episodeSuivant(e, genre) {
  if (e.nature === 'webtoon') return { episode: (e.episode || 0) + 1, dernierLu: aujourdhui() };
  if (!aEpisodes(e.type)) return { statut: genre.fini, fin: aujourdhui(), ...(e.volumes === 1 && e.parties?.[1] ? { parties: { ...e.parties, 1: { ...e.parties[1], statut: genre.fini, fin: aujourdhui(), debut: e.parties[1].debut ?? aujourdhui() } } } : {}) };
  if (!e.saisons?.length) return { saison: e.saison || 1, episode: (e.episode || 1) + 1 };
  const p = prochainEpisode(e); if (!p) return null;
  const saisons = e.saisons.map((x, i) => i + 1 !== p[0] ? x : saisonComplete({ ...x, vus: [...(x.vus ?? []), p[1]], ...(x.statut === genre.attente ? { statut: 'En cours', debut: aujourdhui() } : {}) }, genre.fini, aujourdhui()));
  const q = prochainEpisode({ ...e, saisons }) ?? p, d = e.statut === 'Abandonné' ? null : deduire(saisons, genre.fini, genre.attente);
  return { saisons, saison: q[0], episode: q[1], ...(d ? { statut: d.statut, debut: d.debut ?? e.debut ?? null, fin: d.fin ?? (d.statut === genre.fini ? e.fin ?? null : null) } : {}) };
}

export async function afficherCollection(conteneur, svg, cle, typeImpose = null) {
  const genre = { ...GENRES[cle], ...(typeImpose ? { defaultType: typeImpose } : {}) };
  let elements = await elementsVisibles(genre), reglages = await lireReglages();
  // anciens titres dont tous les épisodes sont vus mais qui ne sont pas passés en « Vu » : remis à jour une fois
  for (const e of elements) {
    if (!e.saisons?.length || e.statut === 'Abandonné') continue;
    const sa = e.saisons.map((x) => saisonComplete(x, genre.fini, aujourdhui()));
    if (sa.every((x, i) => x === e.saisons[i])) continue;
    const d = deduire(sa, genre.fini, genre.attente);
    await enregistrerObjet({ ...e, saisons: sa, statut: d.statut, debut: d.debut ?? e.debut ?? null, fin: d.fin ?? e.fin ?? null, modifie: Date.now() });
  }
  if (elements.length) elements = await elementsVisibles(genre);
  await chargerPartage();
  let typeFiltre = typeImpose;
  connues = [];   // Films, Séries ou Animés ; null = tout
  let vueLivres = (() => { try { return localStorage.getItem('livres-vue') || 'etagere'; } catch { return 'etagere'; } })();   // bibliothèque ou liste
  let triNote = false;   // les finis : du plus récent, ou du mieux noté
  let filtreChoisi = false;   // tant que je n'ai rien choisi, un statut vide laisse la place au premier qui a des titres
  let filtre = null;   // statut affiché ; au départ : En cours s'il y en a, sinon le premier non vide
  conteneur.innerHTML = `<div class="gr lo${genre.nature === 'webtoon' ? ' lo-webtoon' : ''}"><section class="gr-tuiles" id="lo-resume"></section><div id="lo-liste"></div>
    <button type="button" class="gr-plus" id="lo-ajouter" aria-label="${genre.nouveau}">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.lo');

  const texteEmprunt = (l) => { const n = l.map((x) => joursARendre(x, aujourdhui())).filter((x) => x !== null); return n.length ? texteRendu(Math.min(...n)) : l.every((x) => !possede(x)) ? 'non possédé' : ''; };
  function carte(e) {
    const sousTitre = genre.types ? [aEpisodes(e.type) && e.statut === 'En cours' && e.saison ? `S${e.saison} · É${e.episode ?? 1}` : '', progression(e)].filter(Boolean).join(' · ')
      : [e.auteur, genre.sansParties && e.episode ? `Ép. ${e.episode}` : '', genre.sansParties && e.dernierLu && e.statut === 'En cours' ? `lu le ${dateCourte(e.dernierLu)}` : '', e.statut === 'En cours' && e.pagesTotales && !(e.volumes > 1) ? `p. ${e.pagesLues ?? 0} / ${e.pagesTotales}` : '', genre.nature === 'livre' ? texteEmprunt(livresSepares(e, genre)) : '', progression(e)].filter(Boolean).join(' · ');
    const geste = genre.types && aEpisodes(e.type) && e.statut === genre.fini ? `<button type="button" class="lo-geste" data-saison-plus="${e.id}" aria-label="Ajouter une saison : ${echapper(e.titre)}">${svg('plus')}<span>Saison</span></button>`
      : e.statut !== 'En cours' ? ''
      : genre.sansParties ? `<button type="button" class="lo-geste" data-webtoon-ep="${e.id}" aria-label="Épisode suivant : ${echapper(e.titre)}">${svg('plus')}<span>1 ép.</span></button>`
      : aEpisodes(e.type) ? `<button type="button" class="lo-geste" data-episode="${e.id}" aria-label="Épisode suivant : ${echapper(e.titre)}">${svg('plus')}<span>1 ép.</span></button>`
        : `<button type="button" class="lo-geste" data-fini="${e.id}" aria-label="${genre.fini} : ${echapper(e.titre)}">${svg('coche')}<span>${genre.fini}</span></button>`;
    const couv = !genre.photo ? null : genre.types ? afficheDe(e) : e.photoMaj ? e.id : null;
    return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${e.id}">
        <span class="lo-icone${couv ? ' lo-couv' : ''}"${couv ? ` data-couv="${couv}"` : ''}>${svg(e.type === 'Animé' ? 'anime' : aEpisodes(e.type) ? 'serie' : genre.icone)}</span>
        <span class="lo-texte"><b>${echapper(e.titre)}</b>${sousTitre ? `<small>${echapper(sousTitre)}</small>` : ''}${noteGlobale(e) || e.etiquettes?.length ? `<span class="lo-ligne">${noteGlobale(e) ? etoiles(svg, Math.round(noteGlobale(e))) + `<small class="lo-moyenne">${String(noteGlobale(e)).replace('.', ',')}</small>` : ''}${(e.etiquettes ?? []).map((t) => `<span class="lo-etiq">${echapper(t)}</span>`).join('')}</span>` : ''}</span></button>${geste}</li>`;
  }

  // Livres : une bibliothèque. En cours = couvertures de face ; À lire, Lus, Abandonnés = dos de livres rangés sur des étagères
  const COULEURS_DOS = [['var(--framboise)', '#fff'], ['var(--rose-doux)', '#000'], ['var(--jaune-beurre)', '#000'], ['var(--wine)', '#fff'], ['var(--blush)', '#000']];
  const graine = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  // ordre de lecture, de gauche à droite : lus dans l'ordre où je les ai finis, en cours dans l'ordre où je les ai commencés, à lire du plus ancien (le plus vieux de la pile) au plus récent
  const ordreEtagere = (st) => (a, b) => {
    const ref = (x) => st === genre.fini || st === 'Abandonné' ? (x.fin ?? x.debut ?? '') : st === 'En cours' ? (x.debut ?? '') : '';
    return ref(a).localeCompare(ref(b)) || (a.cree ?? 0) - (b.cree ?? 0);
  };
  const marque = (e) => { const n = joursARendre(e, aujourdhui()); if (n === null) return ''; return `<i class="lo-emprunt${n <= 3 ? ' lo-alerte' : ''}" title="${texteRendu(n)}">${svg(n <= 3 ? 'attention' : 'livre')}</i>`; };
  const nomDos = (e) => (e.numero ? `<em>${e.numero}</em><span${e.saga.includes(' ') && e.saga.length <= 24 ? ' class="lo-deux"' : ''}>${echapper(e.saga)}</span>` : `<span>${echapper(e.titre)}</span>`);   // le numéro reste visible même si le nom de la saga est coupé
  const pagesDe = (e) => e.pagesTotales || 100;   // sans nombre de pages : 100
  const largeurDos = (e) => Math.round(Math.min(56, Math.max(26, 24 + pagesDe(e) / 14)));
  // couleur : la suivante de la palette à la création (les anciens livres : selon leur rang de création)
  let rangs = new Map();
  const couleurDe = (e) => e.couleur ?? (rangs.get(e.id) ?? 0) % COULEURS_DOS.length;
  function etagere(visibles) {
    rangs = new Map([...elements].sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0)).map((x, i) => [x.id, i]));
    const largeur = Math.max(260, ecran.clientWidth || 340);
    const hautDe = (e) => e.hauteur ?? 120 + (graine(e.titre) >>> 3) % 25;
    const dos = (e) => { const [fond, texte] = COULEURS_DOS[couleurDe(e)], haut = hautDe(e), large = largeurDos(e);   // hauteur : 20 % d'écart au plus ; épaisseur : selon le nombre de pages
      return `<button type="button" class="lo-dos" data-ouvrir="${e.id}" aria-label="${echapper(e.etiquette ?? e.titre)}${e.auteur ? ', ' + echapper(e.auteur) : ''}" style="--f:${fond};--t:${texte};--h:${haut}px;--w:${large}px">${marque(e)}${nomDos(e)}</button>`; };
    // marque-page doré d'un livre en cours : il dépasse du livre, porte le numéro de la page et avance de gauche à droite avec la lecture ; un toucher change la page
    const marquePage = (e) => `<button type="button" class="lo-mp" data-page="${e.id}" data-volume="${e.volume ?? ''}" style="--p:${e.pagesLues && e.pagesTotales ? Math.min(1, e.pagesLues / e.pagesTotales).toFixed(3) : 0}" aria-label="${e.pagesLues ? `Page ${e.pagesLues}${e.pagesTotales ? ` sur ${e.pagesTotales}` : ''}` : 'Ajouter un marque-page'} : ${echapper(e.etiquette ?? e.titre)}"><span>${e.pagesLues || svg('plus')}</span></button>`;
    const couv = (e) => { const [fond, texte] = COULEURS_DOS[couleurDe(e)];
      return `<div class="lo-livre">${marquePage(e)}<button type="button" class="lo-couverture"${e.couv ? ` data-couv="${e.couv}"` : ''} data-ouvrir="${e.id}" aria-label="${echapper(e.etiquette ?? e.titre)}" style="--f:${fond};--t:${texte}">${marque(e)}<b>${echapper(e.titre)}</b>${e.auteur ? `<small>${echapper(e.auteur)}</small>` : ''}</button></div>`; };
    const epPlat = (e) => Math.round(Math.min(30, Math.max(14, 10 + pagesDe(e) / 25))), lgPlat = (e) => 120 + (graine(e.titre) >>> 5) % 21;
    const HAUT_MAX = 144;   // une pile ne dépasse pas le plus grand livre
    // livres que je n'ai pas : posés à plat, en pile (6 au plus par pile, 2 piles par étagère)
    const plat = (e) => { const [fond, texte] = COULEURS_DOS[couleurDe(e)], ep = epPlat(e), lg = lgPlat(e);
      return `<button type="button" class="lo-plat${ep >= 23 ? ' lo-plat-deux' : ''}" data-ouvrir="${e.id}" aria-label="${echapper(e.etiquette ?? e.titre)}, non possédé" style="--f:${fond};--t:${texte};--e:${ep}px;--l:${lg}px">${nomDos(e)}</button>`; };
    const pile = (liste) => `<div class="lo-pile">${liste.map(plat).join('')}</div>`;
    // une seule étagère par section, qui défile. Debout et à plat s'y suivent dans l'ordre de lecture : un livre emprunté ou non possédé
    // complète la dernière pile (tant qu'elle ne dépasse pas la hauteur d'un livre et qu'elle est encore à l'écran), sinon une nouvelle pile naît à la suite
    const ranger = (l) => {   // [{ html, w : place prise sur l'étagère }]
      const items = []; let p = null, depuis = 0;
      for (const e of l) {
        if (possede(e)) { items.push({ html: dos(e), w: largeurDos(e) + 4, h: hautDe(e) }); depuis += largeurDos(e) + 4; continue; }
        if (p && depuis < largeur - 160 && p.haut + epPlat(e) <= HAUT_MAX) { p.liste.push(e); p.haut += epPlat(e); continue; }
        p = { liste: [e], haut: epPlat(e) }; depuis = 0; items.push(p);
      }
      return items.map((x) => x.liste ? { html: pile(x.liste), liste: true, w: Math.max(...x.liste.map(lgPlat)) + 16, h: x.haut } : x);
    };
    const separes = visibles.flatMap((e) => livresSepares(e, genre));
    const ranges = new Map(genre.statuts.filter((st) => st !== 'En cours').map((st) => [st, ranger(separes.filter((e) => e.statut === st).sort(ordreEtagere(st)))]));
    const plusHaut = Math.max(0, ...[...ranges.values()].flat().map((x) => x.h));   // toutes les étagères ont la hauteur du plus grand livre, même là où il n'est pas
    const sections = genre.statuts.map((st) => {
      const l = separes.filter((e) => e.statut === st).sort(ordreEtagere(st));
      if (!l.length) return '';
      const face = st === 'En cours';
      return `<section class="lo-rayon"><h2 class="lo-rayon-titre"><span>${st}</span><small>${l.length}</small></h2><div class="lo-planche${face ? ' lo-planche-face' : ''}" data-etagere="${st}">${face ? l.map(couv).join('') : ranges.get(st).map((x) => x.html).join('')}</div></section>`;
    }).join('');
    return { sections: `<div class="lo-bibliotheque" style="--haut:${plusHaut}px">${sections}</div>`, ranger, finis: separes.filter((e) => e.statut === genre.fini).sort(ordreEtagere(genre.fini)) };
  }
  // chaque étagère s'ouvre sur ses livres les plus récents (au bout, à droite) ; après une modification, elle reste où je l'avais laissée
  const defilements = new Map();
  function placerEtageres() {
    ecran.querySelectorAll('[data-etagere]').forEach((x) => {
      x.scrollLeft = defilements.get(x.dataset.etagere) ?? x.scrollWidth;
      x.addEventListener('scroll', () => { if (x.isConnected) defilements.set(x.dataset.etagere, x.scrollLeft + x.clientWidth >= x.scrollWidth - 4 ? 1e6 : x.scrollLeft); }, { passive: true });
    });
  }
  // Aperçu : tous les livres lus sur une seule vue, sans les titres, du plus récent au plus ancien. Chaque année commence sur une nouvelle étagère, avec l'année écrite entre les étagères.
  // Mêmes couleurs et mêmes proportions que sur les étagères. Des étagères longues d'une quarantaine de livres moyens, remplies selon leur vraie épaisseur ; plus longues s'il le faut pour que tout tienne à l'écran.
  function ouvrirApercu() {
    const { ranger, finis } = etagere(elements), annees = new Map();
    for (const e of finis.reverse()) { const a = (e.fin ?? '').slice(0, 4) || 'Sans date'; annees.set(a, [...(annees.get(a) ?? []), e]); }
    const d = preparerFenetre('lo-dlg-apercu'); d.setAttribute('aria-labelledby', 'lo-titre-apercu');
    d.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="lo-titre-apercu">Mes livres lus</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="lo-mini"></div></div>`;
    d.showModal();
    const zone = d.querySelector('.lo-mini'), large = zone.clientWidth, haut = d.getBoundingClientRect().bottom - zone.getBoundingClientRect().top - 24, ANNEE = 32, ENTRE = 8, PLANCHE = 2;   // en pixels à l'écran : titre d'une année, écart entre deux étagères, épaisseur d'une étagère
    const groupes = [...annees].map(([a, l]) => [a, l.length, ranger(l)]);
    const plusHaut = Math.max(...groupes.flatMap(([, , items]) => items.map((x) => x.h)));   // même hauteur partout : celle du plus grand livre
    // largeurs et écarts calés sur des pixels entiers : sinon l'arrondi rend les écarts inégaux
    let rangees, echelle, point, ecart;
    const caler = (v) => Math.max(1, Math.round(v / point)) * point, px = (v) => (v + point * 0.004).toFixed(4) + 'px';
    const place1 = (x) => caler(x.liste ? x.w - 16 : x.w - 4) + ecart;
    for (let place = 40 * 46; ; place *= 1.08) {   // un livre moyen prend 46 px à taille réelle
      echelle = large / place; point = 1 / echelle; ecart = Math.max(1, Math.round(4 / point)) * point;
      rangees = groupes.map(([, , items]) => {
        const planches = [[]]; let reste = place - 12;
        for (const x of items) { const w = place1(x); if (planches.at(-1).length && w > reste) { planches.push([]); reste = place - 12; } planches.at(-1).push(x.html); reste -= w; }
        return planches;
      });
      if (rangees.flat().length * (plusHaut * echelle + PLANCHE + ENTRE) + rangees.length * ANNEE <= haut || echelle < 0.05) break;
    }
    zone.innerHTML = groupes.map(([a, nb], i) => `<section class="lo-annee"><h2>${a}<small>${nb}</small></h2>${rangees[i].map((x) => `<div class="lo-planche" inert style="zoom:${echelle};--haut:${plusHaut}px;--ecart:${px(ecart)};--bord:${px(caler(6))};--planche:${px(caler(PLANCHE / echelle))}">${x.join('').replace(/--([wl]):(\d+)px/g, (t, k, v) => `--${k}:${px(caler(Number(v)))}`)}</div>`).join('')}</section>`).join('');
  }

  function courbeFinis(visibles) {
    const mois = finisParMois(visibles, genre), maxi = Math.max(1, ...mois.map((x) => x.nb)), L = 300, H = 100, bas = 20;
    if (mois.filter((x) => x.nb > 0).length < 2) return '';
    const pts = mois.map((x, i) => [20 + i * (L - 40) / (mois.length - 1), H - bas - (x.nb / maxi) * (H - bas - 14)]);
    return `<section class="lo-courbe"><svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="${genre.finis} par mois">${droite(pts, L, H, 'sa-l1', H - bas)}${mois.map((x, i) => `<text class="sa-axe" x="${pts[i][0].toFixed(1)}" y="${H - 4}">${new Date(x.mois + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'short' })}</text>`).join('')}</svg></section>`;
  }
  function dessiner() {
    nbLivres = elements.length;
    connues = partage.etiquettes;
    const visibles = typeFiltre ? elements.filter((e) => e.type === typeFiltre) : elements;
    const parStatut = new Map(genre.statuts.map((s) => [s, visibles.filter((e) => e.statut === s)]));
    const enCours = (genre.nature === 'livre' ? visibles.flatMap((e) => livresSepares(e, genre)) : visibles).filter((e) => e.statut === genre.fini).length;   // total vus / lus (toutes années) ; une saga compte ses livres un par un
    if (!filtre || !genre.statuts.includes(filtre) || (!filtreChoisi && !parStatut.get(filtre).length)) filtre = genre.statuts.find((s) => parStatut.get(s).length) ?? genre.statuts[0];
    const finis = nbFinisCetteAnnee(visibles, genre);
    const but = reglages[genre.objectif] ?? genre.objectifDepart;
    const annee = aujourdhui().slice(0, 4);
    ecran.querySelector('#lo-resume').innerHTML = elements.length ? `
      <button type="button" class="gr-tuile gr-tuile-teinte lo-tuile-but" id="lo-but" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>${genre.finis} en ${annee}</h2>
        <b>${finis}${but ? ` / ${but}` : ''}</b>${but ? `<span class="pj-barre" aria-hidden="true"><i style="inline-size:${Math.min(1, finis / but) * 100}%;--c:var(--framboise)"></i></span>` : ''}</button>
      <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg(genre.icone)}</span><h2>${genre.finis === 'Lus' ? 'Total lus' : 'Total vus'}</h2><b>${enCours}</b></div>` : '';
    const liste = parStatut.get(filtre);
    const etagereActive = genre.nature === 'livre' && vueLivres === 'etagere' && elements.length;
    const tri = filtre === genre.fini && triNote ? (a, b) => (noteGlobale(b) ?? 0) - (noteGlobale(a) ?? 0) || (b.fin ?? '').localeCompare(a.fin ?? '') : filtre === genre.fini ? (a, b) => (b.fin ?? '').localeCompare(a.fin ?? '') : (a, b) => (b.modifie ?? 0) - (a.modifie ?? 0);
    ecran.querySelector('#lo-liste').innerHTML = !elements.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${genre.premier}</span></button></div>`
      : etagereActive ? `<div class="lo-bascule"><button type="button" class="gr-icone gr-icone-discrete" data-vue-livres="liste" aria-label="Voir en liste" title="Voir en liste">${svg('afaire')}</button>${enCours ? `<button type="button" class="gr-icone gr-icone-discrete" data-apercu aria-label="Aperçu de tous mes livres lus" title="Aperçu">${svg('etagere')}</button>` : ''}</div>${etagere(visibles).sections}`
      : `${genre.nature === 'livre' ? `<div class="lo-bascule"><button type="button" class="gr-icone gr-icone-discrete" data-vue-livres="etagere" aria-label="Voir la bibliothèque" title="Voir la bibliothèque">${svg('livre')}</button></div>` : ''}${genre.types && !typeImpose ? `<div class="gr-puces lo-types" role="group" aria-label="Type">${[null, ...genre.types].map((t) => `<button type="button" class="gr-puce" data-type="${t ?? ''}" aria-pressed="${t === typeFiltre}">${t ? PLURIEL[t] : 'Tout'}<small>${t ? elements.filter((e) => e.type === t).length : elements.length}</small></button>`).join('')}</div>` : ''}
         <div class="lo-statuts"><div class="lo-defile"><div class="gr-puces lo-filtres" role="group" aria-label="Statut">${genre.statuts.map((s) => `<button type="button" class="gr-puce" data-filtre="${s}" aria-pressed="${s === filtre}">${s}<small>${parStatut.get(s).length}</small></button>`).join('')}</div></div>${filtre === genre.attente && liste.length > 1 ? `<button type="button" class="gr-icone gr-icone-discrete" id="lo-hasard" aria-label="Tirer au sort un titre à ${genre.attente.toLowerCase()}">${svg('melanger')}</button>` : ''}</div>
         ${filtre === genre.fini && liste.some(noteGlobale) ? `<div class="lo-tri"><button type="button" class="gr-icone gr-icone-discrete" data-tri-note aria-pressed="${triNote}" aria-label="Les mieux notés d’abord" title="Les mieux notés d’abord">${svg('etoile')}</button></div>` : ''}${filtre === genre.fini ? courbeFinis(visibles) : ''}
         <ul class="lo-cartes">${[...liste].sort(tri).map(carte).join('')}</ul>`;
    montrerChoisie(ecran);
    placerEtageres();
    chargerPochettes();
  }
  // la pochette (image) d'un webtoon remplace l'icône ; elle reste sur l'appareil et mon Drive
  async function chargerPochettes() {
    await montrerPhotos(ecran, 'couv', (s, u) => { const img = `<img src="${u}" alt="" loading="lazy" decoding="async">`; if (s.matches('.lo-couverture')) { if (!s.querySelector('img')) s.insertAdjacentHTML('afterbegin', img); } else s.innerHTML = img; });   // couverture d'un livre : l'image se pose dessus, la marque d'emprunt reste
  }

  // livre supprimé depuis plus d'un jour : les couvertures de ses tomes partent aussi
  async function rangerCouvertures() {
    const tous = await tousLesObjets(), partis = new Set(tous.filter((o) => o.supprime && Date.now() - (o.modifie ?? 0) > 864e5).map((o) => o.id));
    for (const o of tous) if (o.nature === 'couverture' && !o.supprime && partis.has(o.livre)) await supprimerObjet(o.id);
  }
  if (genre.nature === 'livre' || genre.types) rangerCouvertures().catch(() => {});
  setTimeout(() => import('./genres.js').then((g) => g.remplirGenresVides()).catch(() => {}), 1500);

  const recharger = async () => { if (!ecran.isConnected) return; elements = await elementsVisibles(genre); reglages = await lireReglages(); await chargerPartage(); dessiner(); };
  const garder = async (e, changement) => {
    await enregistrerObjet({ ...e, ...changement, modifie: Date.now() }); await recharger();
    const apresE = { ...e, ...changement }, nouvelle = (apresE.saisons ?? []).findIndex((x, i) => x.statut === genre.fini && e.saisons?.[i]?.statut !== genre.fini && !x.note);
    if (nouvelle >= 0) await demanderNote(svg, genre, apresE, recharger, nouvelle + 1);   // une saison vient d'être finie : sa note et son avis
  };
  ecran.addEventListener('click', async (ev) => {
    if (ev.target.closest('#lo-hasard')) { const l = elements.filter((e) => e.statut === genre.attente && (!typeFiltre || e.type === typeFiltre)), t = auHasard(l); if (t) ecran.querySelector(`[data-ouvrir="${t.id}"]`)?.click(); return; }
    if (ev.target.closest('[data-apercu]')) return ouvrirApercu();
    const mp = ev.target.closest('[data-page]'); if (mp) return ouvrirMarquePage(svg, elements.find((x) => x.id === mp.dataset.page), Number(mp.dataset.volume) || null, garder);
    const bv = ev.target.closest('[data-vue-livres]'); if (bv) { vueLivres = bv.dataset.vueLivres; try { localStorage.setItem('livres-vue', vueLivres); } catch { /* choix non gardé */ } return dessiner(); }
    if (ev.target.closest('[data-tri-note]')) { triNote = !triNote; return dessiner(); }
    const f = ev.target.closest('[data-filtre]'); if (f) { filtre = f.dataset.filtre; filtreChoisi = true; return dessiner(); }
    const ty = ev.target.closest('[data-type]'); if (ty) { typeFiltre = ty.dataset.type || null; filtre = null; filtreChoisi = false; return dessiner(); }
    const ep = ev.target.closest('[data-episode], [data-webtoon-ep]');
    if (ep) { const e = elements.find((x) => x.id === (ep.dataset.episode ?? ep.dataset.webtoonEp)), m = episodeSuivant(e, genre); if (!m) return; await garder(e, m);
      if (m.saisons?.some((x, i) => x.statut === genre.fini && e.saisons[i]?.statut !== genre.fini)) return;   // saison finie : sa note est demandée
      return annulable(`${e.titre} : épisode ${genre.sansParties ? 'lu' : 'vu'}`, svg, async () => { const la = elements.find((x) => x.id === e.id); if (!la) return; const avant = Object.fromEntries(Object.keys(m).map((k) => [k, e[k] ?? null])); await enregistrerObjet({ ...la, ...avant, modifie: Date.now() }); recharger(); }); }
    const sp = ev.target.closest('[data-saison-plus]');
    if (sp) {   // série vue en entier : une nouvelle saison la remet en cours, et la fiche s'ouvre pour saisir le nombre d'épisodes
      const e = elements.find((x) => x.id === sp.dataset.saisonPlus), saisons = [...(e.saisons ?? []), { eps: 0, statut: genre.attente, vus: [] }], d = deduire(saisons, genre.fini, genre.attente);
      await enregistrerObjet({ ...e, saisons, statut: d.statut, fin: null, modifie: Date.now() }); filtre = d.statut; await recharger();
      return ouvrirElement(svg, genre, elements.find((x) => x.id === e.id), recharger);
    }
    const fi = ev.target.closest('[data-fini]');
    if (fi) { const e = elements.find((x) => x.id === fi.dataset.fini); await garder(e, { statut: genre.fini, fin: aujourdhui(), ...(e.volumes === 1 && e.parties?.[1] ? { parties: { ...e.parties, 1: { ...e.parties[1], statut: genre.fini, fin: aujourdhui(), debut: e.parties[1].debut ?? aujourdhui() } } } : {}) }); filtre = genre.fini; dessiner(); return ouvrirElement(svg, genre, elements.find((x) => x.id === e.id), recharger); }
    if (ev.target.closest('#lo-ajouter, [data-ajouter]')) return ouvrirElement(svg, genre, null, async (n) => { if (n) filtre = n.statut; await recharger(); });
    if (ev.target.closest('#lo-but')) return ouvrirBut(svg, genre, reglages, recharger);
    const o = ev.target.closest('[data-ouvrir]'); if (o) ouvrirElement(svg, genre, elements.find((x) => x.id === o.dataset.ouvrir), recharger);
  });
  const surSynchro = (ev) => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); if (ev.detail?.statut) filtre = ev.detail.statut; recharger(); };   // statut : un titre vient d'être partagé vers l'appli, je le montre
  window.addEventListener('gr-synchronise', surSynchro);
  dessiner();
  let aOuvrir = null; if (genre.nature === 'livre') try { aOuvrir = sessionStorage.getItem('reves-livre-ouvrir'); sessionStorage.removeItem('reves-livre-ouvrir'); } catch { /* rien à ouvrir */ }   // depuis l'alerte « à rendre » de l'accueil
  const la = (aOuvrir && elements.find((x) => x.id === aOuvrir)) || ficheDemandee(elements); if (la) ouvrirElement(svg, genre, la, recharger);
}

// Fiche d'un livre, d'un film ou d'une série
// Marque-page : la page où j'en suis (d'un livre, ou d'un volume d'une saga) ; la croix enregistre
export function ouvrirMarquePage(svg, e, n, garder) {
  const p = n ? e.parties?.[n] ?? {} : { page: e.pagesLues, pages: e.pagesTotales };
  const d = preparerFenetre('lo-dlg-page'); d.setAttribute('aria-labelledby', 'lo-titre-page');
  d.innerHTML = `<form class="gr-form"><div class="gr-entete"><h1 id="lo-titre-page">Mon marque-page</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="gr-deux"><label class="gr-champ">Page<input name="page" type="number" min="0" inputmode="numeric" value="${p.page ?? ''}"></label><label class="gr-champ">Sur<input name="pages" type="number" min="1" inputmode="numeric" value="${p.pages ?? ''}"></label></div></form>`;
  const f = d.querySelector('form'), nombre = (x) => Math.floor(Number(x.value)) || null;
  const fermer = async () => {
    const pages = nombre(f.pages), page = nombre(f.page) && Math.max(0, pages ? Math.min(pages, nombre(f.page)) : nombre(f.page));
    d.close();
    if (page === (p.page || null) && pages === (p.pages || null)) return;
    await garder(e, n ? { parties: { ...e.parties, [n]: { ...p, page, pages } } } : { pagesLues: page, pagesTotales: pages });
  };
  f.addEventListener('submit', (ev) => { ev.preventDefault(); fermer(); });
  f.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.matches('input')) { ev.preventDefault(); fermer(); } });
  f.querySelector('[data-fermer]').addEventListener('click', fermer);
  d.showModal(); f.page.select();
}
// Fenêtre « Ma note », ouverte quand un titre passe en Vu / Lu sans note ; la croix enregistre (un second toucher sur l'étoile choisie l'efface)
async function demanderNote(svg, genre, e, apres, sa = null) {   // sa : numéro de la saison ou du volume fini (1…), sinon la note du titre
  const cible = sa ? (e.saisons?.[sa - 1] ?? e.parties?.[sa] ?? {}) : e;
  const dlg = preparerFenetre('lo-dlg-note');
  dlg.innerHTML = `<form class="gr-form" id="lo-note-form"><div class="gr-entete"><h1>Ma note</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <p class="lo-note-titre"><b>${echapper(sa ? (cible.titre || `${e.titre} · ${sa}`) : e.titre)}</b></p>
    <div class="lo-etoiles" data-principal data-n="0">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="note" value="${i}"><span class="sr">${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div>
    <label class="gr-champ">Mon avis<textarea name="avis" rows="3">${echapper(cible.avis ?? '')}</textarea></label></form>`;
  const f = dlg.querySelector('form'), bloc = f.querySelector('.lo-etoiles');
  f.addEventListener('click', (ev) => { const i = ev.target.closest('.lo-etoiles input'); if (!i) return; if (i.value === bloc.dataset.n) { i.checked = false; bloc.dataset.n = 0; } else bloc.dataset.n = i.value; });
  dlg.querySelector('[data-fermer]').addEventListener('click', async () => {
    const note = Number(bloc.dataset.n) || null, avis = f.avis.value.trim();
    if (note || avis !== (cible.avis ?? '')) {
      const maj = sa ? (e.saisons ? { saisons: e.saisons.map((x, i) => i + 1 === sa ? { ...x, note, avis: avis || null } : x) } : { parties: { ...e.parties, [sa]: { ...e.parties[sa], note, avis: avis || null } } }) : { note, avis };
      await enregistrerObjet({ ...e, ...maj, modifie: Date.now() });
    }
    dlg.close(); await apres?.();
  });
  dlg.showModal();
}

let nbLivres = 0;   // pour donner à chaque nouveau livre la couleur suivante de la palette
export function ouvrirElement(svg, genre, element, apres) {
  const dlg = preparerFenetre('lo-dlg');
  const e = element ? structuredClone(element) : { id: nouvelId(), nature: genre.nature, titre: '', statut: genre.attente, ...(genre.nature === 'livre' ? { couleur: nbLivres % 5, hauteur: 120 + Math.floor(Math.random() * 25) } : {}), ...(genre.types ? { type: genre.defaultType ?? 'Film' } : {}), cree: Date.now() };
  dlg.setAttribute('aria-labelledby', 'lo-titre-dlg');
  const puces = (nom, valeurs, choisie, replie = false) => `<div class="gr-puces${replie ? ' lo-choix' : ''}"${replie ? ` data-seul="${nom}"` : ''}>${valeurs.map((v) => `<label class="gr-puce"${replie ? ` data-c="${teinteTag(v)}"` : ''}><input type="radio" name="${nom}" value="${echapper(v)}" ${v === choisie ? 'checked' : ''}>${echapper(v)}</label>`).join('')}${replie ? `<label class="gr-recherche lo-cherche-champ">${svg('recherche')}<input type="search" class="lo-cherche" data-cherche autocomplete="off" placeholder="Chercher ou ajouter" aria-label="Chercher ou ajouter"></label>` : ''}</div>`;
  // Possédé, date de rendu, offert par : en haut de la fiche pour un livre seul, dans chaque tome pour une saga
  const noms = { origine: 'origine', rendre: 'rendreLe', offert: 'offertPar' }, nomsTome = { origine: 'porigine', rendre: 'prendre', offert: 'poffert' };
  const blocOrigine = (o, k) => { const aMoi = possede(o); return `<fieldset class="gr-groupe lo-origine"><legend>Possédé</legend>${puces(k.origine, ['Bibliothèque', 'Non possédé'], aMoi ? 'Bibliothèque' : 'Non possédé')}
      <div class="lo-rendre" ${aMoi ? 'hidden' : ''}><label class="gr-champ">À rendre le<input name="${k.rendre}" type="date" value="${o.rendreLe ?? ''}"></label><button type="button" class="gr-icone gr-icone-discrete" data-rendu aria-label="Livre rendu" title="Rendu"${o.rendreLe ? '' : ' hidden'}>${svg('coche')}</button></div></fieldset>
    <fieldset class="gr-groupe lo-offert" ${aMoi ? '' : 'hidden'}><legend>Offert par</legend>${choixDonneurs(personnes, idsDonneurs(o), k.offert)}</fieldset>`; };
  const lireOrigine = (bloc, k) => {
    const v = (n) => bloc.querySelector(`[name=${n}]:checked`)?.value, aMoi = v(k.origine) !== 'Non possédé', ids = aMoi ? choisis(bloc.querySelector(`[name=${k.offert}]`)) : [];
    bloc.querySelector('.lo-rendre').hidden = aMoi; bloc.querySelector('.lo-offert').hidden = !aMoi;
    return { origine: v(k.origine) || 'Bibliothèque', rendreLe: (!aMoi && bloc.querySelector(`[name=${k.rendre}]`).value) || null, offertPar: ids.length ? '?' : '', offertParId: ids[0] ?? null, offertParIds: ids, offertParNoms: [] };   // les noms, et la fiche d'une personne nouvelle : à l'enregistrement
  };
  // « Rendu » : la date s'efface, l'alerte de l'accueil avec elle
  dlg.onclick = (ev) => { const b = ev.target.closest('[data-rendu]'); if (!b) return; const i = b.parentElement.querySelector('input'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); };
  dlg.oninput = (ev) => { const l = ev.target.closest('.lo-rendre'); if (l) l.querySelector('[data-rendu]').hidden = !ev.target.value; };
  dlg.innerHTML = `<form method="dialog" class="gr-form${genre.sansParties ? ' lo-sans-parties' : ''}">
    <div class="gr-entete"><h1 id="lo-titre-dlg">${element ? echapper(e.titre) : genre.nouveau.replace(' film, série ou animé', ' titre')}</h1>${element && noteGlobale(e) ? `<span class="lo-moyenne-dlg" title="Note globale">${svg('etoile')}${String(noteGlobale(e)).replace('.', ',')}</span>` : '<span></span>'}<button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(e.titre)}"></label>
    ${genre.photo ? `<div class="lo-zone-photo lo-zone-affiche"><span class="lo-couv lo-apercu" id="lo-apercu">${svg(genre.icone)}</span>
      ${deuxPhotos(svg, 'id="lo-fichier"', { format: '2/3' })}
      <button type="button" class="gr-icone gr-icone-discrete" id="lo-retirer-photo" aria-label="Retirer la pochette" hidden>${svg('corbeille')}</button></div>` : ''}
    ${genre.types ? `<fieldset class="gr-groupe"><legend>Type</legend>${puces('type', genre.types, e.type)}</fieldset>`
      : `<label class="gr-champ">Auteur<input name="auteur" autocomplete="off" value="${echapper(e.auteur ?? '')}"></label>`}
    <fieldset class="gr-groupe"><legend>Genre</legend>${puces('genre', [...new Set([...partage.genres, ...(e.genre ? [e.genre] : [])])], e.genre, true)}</fieldset>
    <fieldset class="gr-groupe lo-statut-global"><legend>Statut</legend>${puces('statut', genre.statuts, e.statut)}</fieldset>
    ${genre.nature === 'livre' ? `<div class="lo-possession">${blocOrigine(e, noms)}</div>` : ''}
    <fieldset class="gr-groupe lo-etiquettes"><legend>Étiquettes</legend><div class="gr-puces lo-choix">${[...new Set([...connues, ...(e.etiquettes ?? [])])].map((t) => `<label class="gr-puce" data-c="${teinteTag(t)}"><input type="checkbox" name="etiquette" value="${echapper(t)}" ${(e.etiquettes ?? []).includes(t) ? 'checked' : ''}>${echapper(t)}</label>`).join('')}</div>
      <label class="gr-recherche lo-nouvelle"><span class="sr">Chercher ou ajouter une étiquette</span>${svg('recherche')}<input type="search" name="nouvelleEtiquette" data-cherche autocomplete="off" placeholder="Chercher ou ajouter"></label></fieldset>
    ${genre.types ? `<div class="gr-deux lo-episodes"><label class="gr-champ">Saison<input name="saison" type="number" min="1" inputmode="numeric" value="${e.saison ?? 1}"></label>
      <label class="gr-champ">Épisode<input name="episode" type="number" min="1" inputmode="numeric" value="${e.episode ?? 1}"></label></div>`
      : `${genre.sansParties ? `<label class="gr-champ lo-dernier-ep">Dernier épisode lu<input name="dernierEp" type="number" min="0" inputmode="numeric" value="${e.episode ?? ''}"></label>` : ''}<div class="gr-deux lo-pages"><label class="gr-champ lo-pages-lues">Pages lues<input name="pagesLues" type="number" min="0" inputmode="numeric" value="${e.pagesLues ?? ''}"></label>
      <label class="gr-champ">Nombre de pages<input name="pagesTotales" type="number" min="1" inputmode="numeric" value="${e.pagesTotales ?? ''}"></label></div>`}
    <div class="lo-grilles"></div>
    <div class="gr-deux lo-dates"><label class="gr-champ lo-debut">Commencé le<input name="debut" type="date" value="${e.debut ?? ''}"></label>
      <label class="gr-champ lo-fin"><span>${genre.finis === 'Lus' ? 'Fini le' : 'Vu le'}</span><input name="fin" type="date" value="${e.fin ?? ''}"></label></div>
    <div class="gr-deux lo-en-plus"><label class="gr-champ lo-sortie">Sort le<input name="sortie" type="date" value="${e.sortie ?? ''}"></label>${genre.types ? `<label class="gr-champ">Durée (min)<input name="duree" type="number" min="1" max="999" inputmode="numeric" value="${e.duree ?? ''}"></label>` : ''}</div>
    <label class="gr-champ">Lien<input name="lien" type="url" inputmode="url" autocomplete="off" value="${echapper(e.lien ?? '')}"></label>
    ${genre.types ? `<div class="lo-avec"><label class="gr-champ">Avec<select name="avec" data-recherche data-creer="contact"><option value=""></option>${personnes.map((c) => `<option value="${c.id}">${echapper(nomPers(c))}</option>`).join('')}</select></label><div class="gr-puces lo-avec-liste"></div></div>` : ''}
    <div class="lo-global">    <fieldset class="gr-groupe lo-note-globale"><legend>Ma note</legend><div class="lo-etoiles" data-principal data-n="${e.note ?? 0}">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="note" value="${i}" ${e.note === i ? 'checked' : ''}><span class="sr">${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div></fieldset>
    <label class="gr-champ">Mon avis<textarea name="avis" rows="3">${echapper(e.avis ?? '')}</textarea></label></div>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="lo-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  // vu avec : les personnes choisies, une pastille chacune (un toucher la retire)
  let avec = [...(e.avec ?? [])];
  const zoneAvec = form.querySelector('.lo-avec-liste');
  const montrerAvec = () => { if (zoneAvec) zoneAvec.innerHTML = avec.map((id) => personnes.find((c) => c.id === id)).filter(Boolean).map((c) => `<button type="button" class="gr-puce" data-sans="${c.id}" aria-label="Retirer ${echapper(nomPers(c))}">${echapper(nomPers(c))}${svg('fermer')}</button>`).join(''); };
  montrerAvec();
  zoneAvec?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sans]'); if (b) { avec = avec.filter((x) => x !== b.dataset.sans); montrerAvec(); } });
  form.querySelector('[name=avec]')?.addEventListener('change', async (ev) => {
    ev.stopPropagation(); let v = ev.target.value; if (!v) return;
    if (v.startsWith('nouveau:')) { const c = await (await import('../relations/contacts.js')).contactDeNom(v.slice(8)); if (!c) return; if (!personnes.some((x) => x.id === c.id)) personnes.push(c); v = c.id; }
    if (!avec.includes(v)) avec = [...avec, v]; ev.target.value = ''; montrerAvec(); planifier();
  });
  const possession = form.querySelector('.lo-possession');
  possession?.addEventListener('change', () => lireOrigine(possession, noms));   // selon « Possédé » : date de rendu, ou qui me l'a offert (rien : je l'ai acheté)
  // genre et étiquettes : on ne voit que ce qui est choisi ; « Choisir » déplie la liste, dans le décor de l'appli
  const rafraichirChoix = (c) => {
    const ouvert = c.classList.contains('ouvert'), n = c.querySelectorAll('input:checked').length;
    c.closest('fieldset')?.classList.toggle('ouvert', ouvert);
  };
  // la loupe ouvre la liste : on tape pour filtrer, Entrée ajoute une étiquette qui n'existe pas encore
  const filtrer = (c, q) => {
    const m = plat(q.trim()), existe = [...c.querySelectorAll('.gr-puce')].some((l) => l.textContent.trim().toLowerCase() === q.trim().toLowerCase());
    c.querySelector('[data-creer]')?.remove();
    if (m && !existe) { const b = document.createElement('button'); b.type = 'button'; b.className = 'lo-creer'; b.dataset.creer = ''; b.innerHTML = `${svg('plus')}<span></span>`; b.lastElementChild.textContent = q.trim(); c.append(b); }   // un genre ou une étiquette qui n'existe pas encore : un toucher l'ajoute
    if (c.dataset.seul) { c.querySelectorAll('.gr-puce').forEach((l) => { l.hidden = !!m && !( plat(l.textContent).includes(m)) && !l.querySelector('input:checked'); }); return; }
    c.querySelectorAll('.gr-puce').forEach((l) => { l.hidden = !l.querySelector('input:checked') && !(m.length >= 2 && plat(l.textContent).includes(m)); });   // étiquettes : suggestions dès 2 lettres
  };
  const brancherChoix = (c) => {
    const champ = c.querySelector('[data-cherche]') ?? c.closest('fieldset')?.querySelector('[data-cherche]');
    champ?.addEventListener('input', () => { filtrer(c, champ.value); c.classList.toggle('ouvert', !!champ.value.trim() || document.activeElement === champ); rafraichirChoix(c); });
    champ?.addEventListener('focus', () => { c.classList.add('ouvert'); rafraichirChoix(c); });
    champ?.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== champ && !c.contains(document.activeElement)) { champ.value = ''; filtrer(c, ''); c.classList.remove('ouvert'); rafraichirChoix(c); } }, 150));
    const ajouter = () => {
      const nom = champ.value.trim(), seul = c.dataset.seul; if (!nom) return;
      let l = [...c.querySelectorAll('.gr-puce')].find((x) => x.textContent.trim().toLowerCase() === nom.toLowerCase());
      if (!l) {
        l = document.createElement('label'); l.className = 'gr-puce'; l.dataset.c = teinteTag(nom);
        l.innerHTML = `<input type="${seul ? 'radio' : 'checkbox'}" name="${seul || 'etiquette'}">`; l.querySelector('input').value = nom; l.append(nom);
        c.append(l);
      }
      const i = l.querySelector('input'); i.checked = true;
      champ.value = ''; filtrer(c, ''); rafraichirChoix(c); i.dispatchEvent(new Event('change', { bubbles: true })); planifier();
    };
    champ?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ajouter(); } });
    c.addEventListener('pointerdown', (ev) => { if (ev.target.closest('[data-creer]')) ev.preventDefault(); });   // le champ garde la main : la liste ne se referme pas avant le toucher
    c.addEventListener('click', (ev) => { if (ev.target.closest('[data-creer]')) ajouter(); });
    rafraichirChoix(c);
    c.addEventListener('mousedown', (ev) => { if (ev.target.closest('.gr-puce')) ev.preventDefault(); });   // le champ garde la main jusqu'à la fin du toucher
    c.addEventListener('change', (ev) => { if (ev.target === champ) return; if (c.dataset.seul) { c.classList.remove('ouvert'); champ.value = ''; filtrer(c, ''); champ.blur(); } else if (champ && ev.target !== champ) { champ.value = ''; filtrer(c, ''); champ.focus(); } rafraichirChoix(c); });
    filtrer(c, '');
  };
  form.querySelectorAll('.lo-choix').forEach(brancherChoix);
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
    : `<div class="lo-etoiles lo-etoiles-lecture-seule" data-n="${Math.floor(valeur ?? 0)}" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => { const f = Math.max(0, Math.min(1, (valeur ?? 0) - (i - 1))); return f > 0 && f < 1 ? `<label data-part style="--f:${Math.round(f * 100)}%">${svg('etoile')}${svg('etoile')}</label>` : `<label>${svg('etoile')}</label>`; }).join('')}</div>`;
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
  // nombre de pages : en haut de la fiche pour un livre seul, dans chaque livre pour une saga
  let pochette = null;   // nouvelle image de la fiche (Blob), ou 'retirer'
  let etaitSaga = volumes > 1;
  function placerPages() {
    const bloc = form.querySelector('.lo-pages'), saga = volumes > 1 && !aEpisodes(typeActuel());
    if (!bloc) {   // films : une affiche par film ; un film seul ou une série garde celle de la fiche
      const z = form.querySelector('.lo-zone-photo'); if (z && genre.types) { z.hidden = saga; if (!saga && etaitSaga) voirPochette(); }
      etaitSaga = saga; return;
    }
    if (saga && !etaitSaga) (parties[1] ??= { statut: genre.attente }).pages ??= Number(form.pagesTotales.value) || null;
    if (!saga && etaitSaga) form.pagesTotales.value = parties[1]?.pages ?? '';
    if (saga && !etaitSaga && possession) {   // devient une saga : ce qui était noté va au premier tome
      const o = lireOrigine(possession, noms), p = parties[1] ??= { statut: genre.attente }; if (!p.origine) Object.assign(p, o);
      const s = possession.querySelector('[name=offertPar]'); for (const x of s.options) x.selected = false; s.selectedIndex = -1;
    }
    if (!saga && etaitSaga && possession) { possession.innerHTML = blocOrigine({ ...e, ...(parties[1]?.origine ? parties[1] : {}) }, noms); possession.querySelectorAll('.lo-choix').forEach(brancherChoix); }
    if (possession) { possession.hidden = saga; form.querySelector('.lo-zone-photo').hidden = saga; if (!saga && etaitSaga) voirPochette(); }   // une saga : une couverture par tome
    etaitSaga = saga; bloc.hidden = saga;
  }
  // couvertures des tomes : chaque photo choisie est une nouvelle petite fiche ; celles qui ne servent plus partent à la fermeture
  const nouvelles = []; let photoEnCours = null, voirPochette = () => {};
  const photoTome = async (n) => { const c = couvTome({ ...e, parties, photoMaj: pochette ? pochette !== 'retirer' : e.photoMaj }, n); return !c ? null : c === e.id && pochette ? (pochette === 'retirer' ? null : pochette) : lirePhoto(c).catch(() => null); };
  const fixerPremiere = () => { const p = parties[1]; if (!aEpisodes(typeActuel()) && p && p.couv === undefined) p.couv = couvTome({ ...e, photoMaj: pochette ? pochette !== 'retirer' : e.photoMaj }, 1); };   // avant de déplacer les tomes : la photo de la fiche reste au bon tome
  async function choisirPhotoTome(p, fichier) {
    const blob = await reduirePhoto(fichier, 600), id = nouvelId(), t = Date.now();
    await enregistrerPhoto(id, blob); await enregistrerObjet({ id, nature: 'couverture', livre: e.id, photoMaj: t, cree: t, modifie: t });
    nouvelles.push(id); p.couv = id;
  }
  async function voirPhotoTome() {
    const bloc = zone.querySelector('.lo-photo-tome'), n = ouverte; if (!bloc) return;
    const b = await photoTome(n); if (!bloc.isConnected) return;
    bloc.querySelector('.lo-apercu').innerHTML = b ? `<img src="${URL.createObjectURL(b)}" alt="">` : svg(genre.icone);
    bloc.querySelector('[data-retirer-photo]').hidden = !b;
  }
  const couvertures = (o) => [...Object.values(o?.parties ?? {}), ...(o?.corbeille ?? []).map((c) => c.partie)].map((p) => p?.couv).filter((c) => c && c !== e.id);
  function zoneGrilles() {
    placerPages();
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
        ${!serie && volumes > 1 ? `<div class="lo-zone-photo lo-zone-affiche lo-photo-tome"><span class="lo-couv lo-apercu">${svg(genre.icone)}</span>
          ${deuxPhotos(svg, 'name="pphoto"', { format: '2/3' })}
          <button type="button" class="gr-icone gr-icone-discrete" data-retirer-photo aria-label="Retirer la couverture" hidden>${svg('corbeille')}</button></div>` : ''}
        <div class="gr-puces">${genre.statuts.map((st) => `<label class="gr-puce"><input type="radio" name="pstatut-${n}" value="${st}" ${st === p.statut ? 'checked' : ''}>${st}</label>`).join('')}</div>
        <div class="gr-deux"><label class="gr-champ lo-pdebut">Commencé le<input name="pdebut" type="date" value="${p.debut ?? ''}"></label><label class="gr-champ lo-pfin"><span>${p.statut === 'Abandonné' ? 'Arrêté le' : genre.finis === 'Lus' ? 'Fini le' : 'Vu le'}</span><input name="pfin" type="date" value="${p.fin ?? ''}"></label></div>
        ${genre.nature === 'livre' && volumes > 1 ? `<div class="lo-possession">${blocOrigine({ ...e, ...p, origine: p.origine ?? e.origine }, nomsTome)}</div>` : ''}
        <label class="gr-champ">Mon avis<textarea name="pavis" rows="2">${echapper(p.avis ?? '')}</textarea></label>
        <div class="lo-note-ep">${etoiles(p.note, 'pnote-' + n, p.note)}
        ${serie ? `<label class="lo-boite"><span>Épisodes</span><input name="nbEp" type="number" min="0" max="500" inputmode="numeric" value="${p.eps || ''}"></label>` : genre.nature === 'livre' && volumes > 1 ? `<label class="lo-boite"><span>Pages</span><input name="ppages" type="number" min="1" inputmode="numeric" value="${p.pages ?? ''}"></label>` : ''}</div>
        ${serie ? `<div class="lo-grille-num lo-grille-ep" data-n="${n}"></div>` : ''}</div>`;
    };
    zone.innerHTML = `${Array.from({ length: total }, (_, i) => carte(i + 1)).join('')}
      <div class="gr-actions lo-saisons-actions"><button type="button" class="gr-pilule gr-pilule-claire" data-partie-plus>${svg('plus')}<span>${motPartie()}</span></button></div>
      ${corbeille.length ? `<div class="lo-corbeille">${svg('corbeille')}${corbeille.map((c, i) => `<button type="button" class="gr-pilule gr-pilule-claire" data-remettre="${i}"><span>Remettre ${echapper(c.partie.titre || `${c.saison ? 'Saison' : motPartie()} ${c.numero}`)}</span></button>`).join('')}</div>` : ''}`;
    if (serie) for (let n = 1; n <= total; n++) eps(n);
    zone.querySelectorAll('.lo-choix').forEach(brancherChoix);
    voirPhotoTome();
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
      if (!v) { if (sa.statut === 'En cours' || sa.statut === genre.fini) { sa.statut = genre.attente; sa.debut = null; sa.fin = null; } }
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
    if (n && ev.target.closest('[data-retirer-photo]')) { partieN(n).couv = null; voirPhotoTome(); return planifier(); }
    if (ev.target.closest('[data-retirer-partie]')) {
      fixerPremiere();
      const n = ouverte, serie = aEpisodes(typeActuel()), p = partieN(n);
      corbeille.push({ numero: n, saison: serie, partie: structuredClone(p), le: Date.now() });
      if (serie) saisons.splice(n - 1, 1);
      else { for (let k = n; k < volumes; k++) parties[k] = parties[k + 1]; delete parties[volumes]; volumes = Math.max(0, volumes - 1); if (n === 1 && parties[1] && parties[1].couv === undefined) parties[1].couv = null; }
      ouverte = 0; zoneGrilles(); return deduireFiche();
    }
    const rem = ev.target.closest('[data-remettre]');
    if (rem) {
      const [c] = corbeille.splice(Number(rem.dataset.remettre), 1), serie = aEpisodes(typeActuel());
      if (!!c.saison !== serie) { corbeille.push(c); return; }
      if (serie) { saisons.splice(Math.min(c.numero, saisons.length + 1) - 1, 0, c.partie); ouverte = Math.min(c.numero, saisons.length); }
      else { fixerPremiere(); const n = Math.min(c.numero, volumes + 1); for (let k = volumes; k >= n; k--) parties[k + 1] = parties[k]; parties[n] = c.partie; volumes++; ouverte = n; }
      zoneGrilles(); return deduireFiche();
    }
  });
  zone.addEventListener('change', (ev) => {
    ev.stopPropagation();
    const n = carteDe(ev); if (!n) return;
    const p = partieN(n); if (!p) return;
    if (ev.target.name === 'pphoto') { const f = ev.target.files[0]; if (f) photoEnCours = choisirPhotoTome(p, f).then(() => { voirPhotoTome(); planifier(); }).catch(() => {}); return; }
    const poss = ev.target.closest('.lo-possession'); if (poss) { Object.assign(p, lireOrigine(poss, nomsTome)); return planifier(); }
    if (ev.target.name?.startsWith('pstatut')) {
      p.statut = ev.target.value;
      if (p.statut === 'En cours' && !p.debut) p.debut = aujourdhui();
      if ((p.statut === genre.fini || p.statut === 'Abandonné') && !p.fin) p.fin = aujourdhui();
      if (p.statut === 'En cours' || p.statut === genre.attente) p.fin = null;   // pas de date de fin tant que ce n'est pas fini
      if (p.statut === genre.attente) p.debut = null;   // pas commencé : aucune date
      if (p.fin && !p.debut) p.debut = p.fin;   // vu sans date de début : même jour que la fin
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
    if (ev.target.name === 'ppages') { partieN(n).pages = Number(ev.target.value) || null; return; }
    if (ev.target.name === 'pavis') { partieN(n).avis = ev.target.value.trim() || null; return; }
    if (ev.target.name === 'ptitre') { const v = ev.target.value.trim(); partieN(n).titre = !v || v === nomPartie(n) ? null : v; return; }
    if (ev.target.name === 'nbEp') { const v = Math.max(0, Math.min(500, Math.floor(Number(ev.target.value) || 0))); saisons[n - 1].eps = v; saisons[n - 1].vus = (saisons[n - 1].vus ?? []).filter((x) => x <= v); finEps(n); return eps(n); }
  });
  // champs utiles seulement : dates selon le statut, saison et épisode pour une série
  const ajuster = (ev) => {
    const statut = form.statut.value, type = form.type?.value;
    dlg.querySelector('.lo-global').hidden = aEpisodes(typeActuel()) || volumes > 1;   // série ou plusieurs volumes : une note et un avis par saison ou volume, pas de global
    // dates : début dès que commencé, fin si fini ou abandonné ; aujourd'hui proposé quand on change de statut
    const avecFin = statut === genre.fini || statut === 'Abandonné';
    dlg.querySelector('.lo-fin span').textContent = statut === 'Abandonné' ? 'Arrêté le' : genre.finis === 'Lus' ? 'Fini le' : 'Vu le';
    if (ev?.target?.name === 'fin' && form.fin.value && statut !== genre.fini && statut !== 'Abandonné') {   // une date de fin : Vu / Lu tout seul
      form.statut.value = genre.fini; return ajuster();
    }
    if (ev?.target?.name === 'statut') {
      if (statut === 'En cours' && !form.debut.value) form.debut.value = aujourdhui();
      if (avecFin && !form.fin.value) form.fin.value = aujourdhui();
      if (!avecFin) form.fin.value = '';   // pas fini : pas de date de fin
      if (statut === genre.attente) form.debut.value = '';   // pas commencé : aucune date
    }
    dlg.querySelector('.lo-sortie').hidden = statut !== genre.attente;
    const ep = dlg.querySelector('.lo-episodes'); if (ep) ep.hidden = !aEpisodes(type) || statut !== 'En cours' || saisons.length > 0;
    if (ev?.target?.name === 'type') { assurerVolume(); zoneGrilles(); }
    const pg = dlg.querySelector('.lo-pages-lues'); if (pg) pg.hidden = statut !== 'En cours';   // le nombre de pages se note toujours ; « pages lues » seulement pendant la lecture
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
  // genre trouvé tout seul dès que le titre est écrit (et l'auteur, pour un livre) ; un genre déjà choisi reste
  const blocGenre = form.querySelector('[data-seul=genre]'); let genreCherche = '';
  const chercherGenre = async () => {
    const titre = form.titre.value.trim(), type = genre.types ? form.type.value : null, auteur = form.auteur?.value.trim() ?? '', cle = [titre, type, auteur].join('|');
    if (!titre || form.querySelector('[name=genre]:checked') || cle === genreCherche || navigator.onLine === false) return; genreCherche = cle;
    const r = await import('./genres.js').then((g) => g.trouverGenre({ nature: genre.nature, type, titre, auteur })).catch(() => { genreCherche = ''; return null; });
    if (!r || !dlg.open || !form.isConnected || genreCherche !== cle || form.querySelector('[name=genre]:checked')) return;
    let i = [...blocGenre.querySelectorAll('[name=genre]')].find((x) => x.value === r.genre);
    if (!i) { const l = document.createElement('label'); l.className = 'gr-puce'; l.dataset.c = teinteTag(r.genre); l.innerHTML = '<input type="radio" name="genre">'; i = l.firstChild; i.value = r.genre; l.append(r.genre); blocGenre.append(l); }
    i.checked = true; rafraichirChoix(blocGenre); planifier();
  };
  form.addEventListener('change', (ev) => { if (['titre', 'type', 'auteur'].includes(ev.target.name)) chercherGenre(); });
  // pochette : choisie dans mes photos, réduite, gardée avec le titre
  let aide = null, lireTitre = (t) => t;
  if (genre.photo) {
    const apercu = form.querySelector('#lo-apercu'), retirer = form.querySelector('#lo-retirer-photo');
    const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg(genre.icone); retirer.hidden = !url; };
    aide = assister(form, svg, { o: e, champs: genre.nature === 'livre' ? { nom: 'titre', auteur: 'auteur', pages: 'pagesTotales' } : { nom: 'titre' }, entree: form.querySelector('#lo-fichier'), recherche: genre.nature === 'livre' ? 'livre' : genre.types ? '' : 'webtoon',
      photo: apiPhoto(apercu, e, () => pochette, (v) => { pochette = v; if (parties[1]) delete parties[1].couv; }, montrer), nettoyer: (t) => lireTitre(t),
      ...(genre.nature === 'livre' ? { lire: async (f) => (await import('./lire-couverture.js')).lireCouverture(f), trouver: async (t, a) => (await import('./lire-couverture.js')).lienLivre(t, a),
        enrichir: async (n, url) => { const p = await import('./partage.js'), l = await p.chercherLivre(p.isbnDe(url), n.nom, n.texte).catch(() => null); return l ? { ...n, nom: l.titre || n.nom, auteur: l.auteur, pages: l.pages } : n; } } : {}) });
    import('./partage.js').then((p) => { lireTitre = p.titreSeul; });
    voirPochette = () => photoTome(1).then((b) => montrer(b ? URL.createObjectURL(b) : '')); voirPochette();
    form.querySelector('#lo-fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (!f) return; pochette = await reduirePhoto(f, 600); if (parties[1]) delete parties[1].couv; montrer(URL.createObjectURL(pochette)); });
    retirer.addEventListener('click', () => { pochette = 'retirer'; if (parties[1]) delete parties[1].couv; montrer(''); });
  }
  // tout s'enregistre tout seul à chaque modification ; un nouveau titre attend ✓ (Pauline, 2 janvier 2027 : un bouton pour enregistrer plutôt qu'« Annuler »)
  const depart = element ? structuredClone(element) : null;
  let retire = false, annule = false, minuteur = null, sauvee = false;
  function construire() {
    const titre = form.titre.value.trim(); if (!titre) return null;
    const statut = form.statut.value;
    const seul = !genre.sansParties && !aEpisodes(typeActuel()) && volumes === 1;
    const n = { ...e, titre, statut, note: seul ? (parties[1]?.note ?? null) : (aEpisodes(typeActuel()) || volumes > 1) ? noteGlobale({ saisons: aEpisodes(typeActuel()) ? saisons : null, volumes, parties }) : Number(form.note.value) || null, avis: seul ? (parties[1]?.avis ?? '') : form.avis.value.trim(), modifie: Date.now(),
      genre: form.genre.value || null, ...(genre.nature === 'livre' ? lireOrigine(possession, noms) : {}), ...(genre.types ? { type: form.type.value, saison: Number(form.saison.value) || 1, episode: Number(form.episode.value) || 1 } : { auteur: form.auteur.value.trim(), pagesLues: form.pagesLues.value === '' ? null : Number(form.pagesLues.value), pagesTotales: Number(form.pagesTotales.value) || null }),
      ...sauverGrilles(), corbeille: corbeille.length ? corbeille : null,
      etiquettes: [...new Set([...[...form.querySelectorAll('[name=etiquette]:checked')].map((c) => c.value), ...form.nouvelleEtiquette.value.split(',').map((t) => t.trim()).filter(Boolean)])],
      debut: form.debut.value || null, fin: form.fin.value || null, sortie: form.sortie.value || null, lien: form.lien.value.trim(), ...(aide?.garder() ?? {}), ...(genre.types ? { duree: Number(form.duree.value) || null, avec } : {}),
      ...(genre.sansParties ? { episode: form.dernierEp.value === '' ? null : Number(form.dernierEp.value), ...(Number(form.dernierEp.value) !== (e.episode ?? 0) ? { dernierLu: aujourdhui() } : {}) } : {}),
      ...(pochette === 'retirer' ? { photoMaj: null } : pochette ? { photoMaj: Date.now() } : {}) };
    return n;
  }
  async function sauver() {
    if (annule) return;
    const n = construire(); if (!n) return;
    for (const x of [n, ...Object.values(n.parties ?? {})]) if (x && (x.offertParId || x.offertPar) && (!x.offertParNoms?.length || idsDonneurs(x).some((id) => id.startsWith('nouveau:')))) { const l = await lireDonneurs(idsDonneurs(x)); if (l.offertParId) Object.assign(x, l); }   // toute personne nommée a sa fiche dans Contacts
    await enregistrerObjet(n); sauvee = true;
    Object.assign(e, n);
  }
  const planifier = () => { clearTimeout(minuteur); if (!element) return; minuteur = setTimeout(sauver, 400); };
  form.addEventListener('input', planifier); form.addEventListener('change', planifier); form.addEventListener('click', planifier);
  form.addEventListener('pointerup', planifier);
  form.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.matches('input')) ev.preventDefault(); });   // Entrée dans un champ ne ferme pas la fiche
  form.addEventListener('submit', (ev) => { ev.preventDefault(); dlg.close(); });   // ✓ : on garde
  dlg.onclose = async () => {   // la croix ou Entrée : on garde ce qui est écrit (et la photo choisie), puis la liste se met à jour
    await photoEnCours; clearTimeout(minuteur);
    if (!annule) { await sauver(); if (!annule && (pochette === 'retirer' || pochette)) { if (pochette === 'retirer') await enregistrerPhoto(e.id, null); else await enregistrerPhoto(e.id, pochette); } }
    const utiles = new Set([...couvertures(annule ? depart : e), ...(retire ? couvertures(e) : [])]); for (const c of new Set([...nouvelles, ...couvertures(depart)])) if (!utiles.has(c)) await supprimerObjet(c);
    apres(sauvee ? e : undefined);
  };
  form.dataset.jetable = '1';   // la croix ferme sans valider : un nouveau titre n'est gardé qu'avec ✓, une fiche existante garde ses changements (comme partout)
  if (!element) form.querySelector('[data-fermer]').addEventListener('click', () => { annule = true; });
  dlg.querySelector('#lo-supprimer')?.addEventListener('click', async () => { clearTimeout(minuteur); annule = retire = true; dlg.close(); await supprimerAnnulable(e, e.titre, svg); });
  assurerVolume(); if ((volumes === 1 || saisons.length === 1) && !element) ouverte = 1;
  zoneGrilles();
  ajuster();
  dlg.showModal();
  if (!element) form.titre.focus();
}

// Objectif de l'année (ex. 20 livres) ; vide = pas d'objectif
export function ouvrirBut(svg, genre, reglages, apres) {
  const dlg = preparerFenetre('lo-dlg-but');
  const but = reglages[genre.objectif] ?? genre.objectifDepart ?? '';
  dlg.setAttribute('aria-labelledby', 'lo-titre-but');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="lo-titre-but">Mon objectif</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">${genre.finis} cette année<input name="but" type="number" min="1" inputmode="numeric" value="${but}"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  dlg.onsubmit = async (ev) => {
    ev.preventDefault(); const v = Number(dlg.querySelector('[name=but]').value) || null;
    await enregistrerObjet({ ...reglages, [genre.objectif]: v, modifie: Date.now() }); dlg.close(); apres();
  };
  dlg.showModal();
}
