// Cinémathèque › Suivi : reprendre là où j'en suis, ce qui sort bientôt, et l'année en chiffres.
// Rien n'est enregistré ici : tout est lu dans les fiches (films, séries, animés, livres, webtoons).
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, lirePhoto } from '../garde-robe/donnees.js';
import { anneauSimple, barresMois } from '../garde-robe/stats.js';
import { verifierGenres, remplirGenresVides } from './genres.js';
import { GENRES, livresSepares, noteGlobale, episodeSuivant, ouvrirElement, ouvrirMarquePage, ouvrirBut, nbFinisCetteAnnee } from './collection.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const NATURES = { film: 'films', livre: 'livres', webtoon: 'webtoons' };
export const genreDuTitre = (e) => ({ ...GENRES[NATURES[e.nature]], ...(e.nature === 'film' ? { defaultType: e.type } : {}) });
const page = (e) => (e.nature === 'film' ? (e.type === 'Série' ? 'series' : e.type === 'Animé' ? 'animes' : 'films') : NATURES[e.nature]);
const iconeDe = (e) => (e.nature === 'film' ? (e.type === 'Série' ? 'serie' : e.type === 'Animé' ? 'anime' : 'film') : e.nature);

// Durée par défaut, en minutes, quand la fiche n'en donne pas : un film, un épisode de série, un épisode d'animé.
export const DUREES = { Film: 110, 'Série': 45, 'Animé': 24 };
const dans = (d, an) => !an || String(d ?? '').startsWith(an + '-');
// Temps devant l'écran : { minutes, estime } (estime : au moins une durée par défaut). Une série compte ses épisodes vus ; pour une année, ceux des saisons finies cette année-là.
export function tempsVu(titres, an = '') {
  let minutes = 0, estime = false;
  for (const e of titres) {
    if (e.nature !== 'film') continue;
    const type = e.type ?? 'Film', d = Number(e.duree) || DUREES[type] || DUREES.Film; let n = 0;
    if (type === 'Film') n = e.volumes > 1 ? Object.values(e.parties ?? {}).filter((p) => p.statut === 'Vu' && dans(p.fin ?? e.fin, an)).length : e.statut === 'Vu' && dans(e.fin, an) ? 1 : 0;
    else if (e.saisons?.length) n = e.saisons.filter((s) => !an || (s.statut === 'Vu' && dans(s.fin ?? e.fin, an))).reduce((t, s) => t + (s.vus?.length ?? 0), 0);
    if (n && !Number(e.duree)) estime = true;
    minutes += n * d;
  }
  return { minutes, estime };
}
// Titres finis, un par un (une saga compte ses livres) : { e, date }
export const finis = (titres) => titres.flatMap((e) => (e.nature === 'livre' ? livresSepares(e, GENRES.livres) : [e])).filter((e) => e.statut === genreDuTitre(e).fini && e.fin).map((e) => ({ e, date: e.fin }));
export const parMois = (l, an) => Array.from({ length: 12 }, (_, i) => { const mois = `${an}-${String(i + 1).padStart(2, '0')}`; return { mois, n: l.filter((x) => x.date.startsWith(mois)).length }; });
export function genresDe(l, max = 5) {
  const m = new Map(); for (const { e } of l) if (e.genre) m.set(e.genre, (m.get(e.genre) ?? 0) + 1);
  const t = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([nom, n]) => ({ nom, n }));
  return t.length <= max + 1 ? t : [...t.slice(0, max), { nom: 'Autres', n: t.slice(max).reduce((s, x) => s + x.n, 0) }];
}
const FAMILLES = [['Films', (e) => e.nature === 'film' && (e.type ?? 'Film') === 'Film'], ['Séries', (e) => e.nature === 'film' && e.type === 'Série'], ['Animés', (e) => e.nature === 'film' && e.type === 'Animé'], ['Livres', (e) => e.nature === 'livre'], ['Webtoons', (e) => e.nature === 'webtoon']];
export const notesMoyennes = (l) => FAMILLES.map(([nom, f]) => { const n = l.filter((x) => f(x.e)).map((x) => (x.e.nature === 'livre' ? x.e.note : noteGlobale(x.e))).filter(Boolean); return { nom, n: n.length, moyenne: n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length * 10) / 10 : 0 }; }).filter((x) => x.n);
export const sorties = (titres, auj = aujourdhui()) => titres.filter((e) => e.sortie && e.sortie >= auj && e.statut === genreDuTitre(e).attente).sort((a, b) => a.sortie.localeCompare(b.sortie) || a.titre.localeCompare(b.titre, 'fr'));
export const dansJours = (d, auj = aujourdhui()) => { const n = Math.round((new Date(d + 'T12:00:00') - new Date(auj + 'T12:00:00')) / 864e5); return n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} jours`; };

const TEINTES = ['var(--sp-choix)', 'var(--d-lavande)', 'var(--d-corail)', 'var(--d-menthe)', 'var(--d-miel)', 'var(--d-ciel)'];
const anneau = (svg, icone, nom, n, but) => { const C = 2 * Math.PI * 26, p = Math.min(1, n / but);
  return `<button type="button" class="ci-but" data-but="${nom}" aria-label="${nom} : ${n} sur ${but}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="ci-piste" cx="32" cy="32" r="26"/><circle class="ci-arc" cx="32" cy="32" r="26" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/></svg><span class="ci-but-ico">${svg(icone)}</span><b>${n} / ${but}</b><small>${nom}</small></button>`; };

export async function afficherSuivi(conteneur, svg) {
  conteneur.innerHTML = '<div class="gr ci"></div>';
  const ecran = conteneur.querySelector('.ci'), auj = aujourdhui(); let an = auj.slice(0, 4), titres = [], reglages = {}; const urls = [];
  const charger = async () => { const t = (await tousLesObjets()).filter((o) => !o.supprime); titres = t.filter((o) => NATURES[o.nature]); reglages = t.find((o) => o.id === 'loisir-reglages') ?? { id: 'loisir-reglages', nature: 'reglages-loisir' }; };
  function reprendre() {
    const l = titres.filter((e) => e.statut === 'En cours').sort((a, b) => (b.modifie ?? 0) - (a.modifie ?? 0)).slice(0, 3);
    return l.map((e) => {
      const tome = e.nature === 'livre' && e.volumes > 1 ? Object.entries(e.parties ?? {}).find(([, p]) => p.statut === 'En cours') : null, p = tome?.[1];
      const ou = e.nature === 'webtoon' ? `Épisode ${e.episode ?? 0}` : e.nature === 'livre' ? (p ? [p.titre || `Livre ${tome[0]}`, p.page ? `p. ${p.page}` : ''].filter(Boolean).join(' · ') : e.pagesLues ? `Page ${e.pagesLues}${e.pagesTotales ? ` / ${e.pagesTotales}` : ''}` : '') : (e.type === 'Série' || e.type === 'Animé') ? `S${e.saison ?? 1} · É${e.episode ?? 1}` : '';
      const film = e.nature === 'film' && (e.type ?? 'Film') === 'Film';
      return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${e.id}"><span class="lo-icone" ${e.photoMaj ? `data-couv="${e.id}"` : ''}>${svg(iconeDe(e))}</span><span class="lo-texte"><b>${echapper(e.titre)}</b>${ou ? `<small>${echapper(ou)}</small>` : ''}</span></button>
        <button type="button" class="gr-icone gr-icone-ronde" data-suite="${e.id}" data-tome="${tome?.[0] ?? ''}" aria-label="${film ? 'Vu' : e.nature === 'livre' ? 'Ma page' : 'Épisode suivant'} : ${echapper(e.titre)}">${svg(film ? 'coche' : e.nature === 'livre' ? 'crayon' : 'plus')}</button></li>`;
    }).join('');
  }
  function dessiner() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    if (!titres.length) { ecran.innerHTML = `<div class="gr-vide"><a class="gr-pilule" href="#/cinematheque/films">${svg('plus')}<span>Mon premier titre</span></a></div>`; return; }
    const tousFinis = finis(titres), annees = [...new Set([auj.slice(0, 4), ...tousFinis.map((x) => x.date.slice(0, 4))])].sort(); if (!annees.includes(an)) an = auj.slice(0, 4);
    const i = annees.indexOf(an), l = tousFinis.filter((x) => x.date.startsWith(an)), t = tempsVu(titres, an), g = genresDe(l), notes = notesMoyennes(l), so = sorties(titres, auj), re = reprendre();
    const buts = [['livres', 'Livres', 'livre'], ['films', 'Films', 'film'], ['webtoons', 'Webtoons', 'webtoon']].map(([k, nom, ic]) => { const G = GENRES[k], but = reglages[G.objectif] ?? G.objectifDepart; return but ? anneau(svg, ic, nom, nbFinisCetteAnnee(titres.filter((e) => e.nature === G.nature), G, an), but) : ''; }).join('');
    ecran.innerHTML = `${re ? `<section class="ci-bloc"><h2>Reprendre</h2><ul class="lo-cartes ci-reprendre">${re}</ul></section>` : ''}
      ${so.length ? `<section class="ci-bloc"><h2>Sorties</h2><ul class="ca-dates">${so.slice(0, 12).map((e) => `<li><button type="button" class="ci-sortie" data-ouvrir="${e.id}"><time datetime="${e.sortie}"><b>${Number(e.sortie.slice(8))}</b>${new Date(e.sortie + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' })}</time><span><b>${echapper(e.titre)}</b><small>${dansJours(e.sortie, auj)}</small></span></button></li>`).join('')}</ul></section>` : ''}
      <div class="an-tete ci-annee"><button type="button" class="gr-icone gr-icone-discrete an-avant" data-vers="${annees[i - 1] ?? ''}" aria-label="Année précédente" ${i > 0 ? '' : 'disabled'}>${svg('monter')}</button><h2>${an}</h2><button type="button" class="gr-icone gr-icone-discrete an-apres" data-vers="${annees[i + 1] ?? ''}" aria-label="Année suivante" ${annees[i + 1] ? '' : 'disabled'}>${svg('monter')}</button></div>
      <section class="gr-tuiles"><div class="gr-tuile gr-tuile-teinte" style="--t:var(--framboise)"><h2>Finis</h2><b>${l.length}</b></div><div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><h2>Devant l’écran</h2><b>${t.estime ? '≈ ' : ''}${Math.round(t.minutes / 60).toLocaleString('fr-FR')} h</b></div></section>
      ${buts ? `<div class="ci-buts">${buts}</div>` : ''}
      ${l.length ? `<section class="ci-bloc"><h2>Finis par mois</h2>${barresMois(parMois(l, an), (n) => `${n} titre${n > 1 ? 's' : ''}`)}</section>` : ''}
      ${`<section class="ci-bloc pf-familles"><div class="ci-g-tete"><h2>Genres</h2><button type="button" class="gr-icone gr-icone-discrete" data-verifier-genres aria-label="Vérifier les genres" title="Vérifier les genres">${svg('scanner')}</button></div>${g.length > 1 ? `<div class="gr-anneau-zoom"><div class="gr-anneau-vue">${anneauSimple(g.map((x, k) => ({ ...x, hex: TEINTES[k % 6] })), g.reduce((s, x) => s + x.n, 0), 'titres', 'Genres')}</div></div><ul class="pf-legende">${g.map((x, k) => `<li><i class="gr-pastille" style="--c:${TEINTES[k % 6]}"></i>${echapper(x.nom)}</li>`).join('')}</ul>` : ''}</section>`}
      ${notes.length ? `<section class="ci-bloc"><h2>Mes notes</h2><ul class="ci-notes">${notes.map((x) => `<li><span>${x.nom}</span><i><em style="inline-size:${x.moyenne * 20}%"></em></i><b>${String(x.moyenne).replace('.', ',')}</b></li>`).join('')}</ul></section>` : ''}`;
    for (const s of ecran.querySelectorAll('[data-couv]')) lirePhoto(s.dataset.couv).then((b) => { if (b && s.isConnected) { const u = URL.createObjectURL(b); urls.push(u); s.innerHTML = `<img src="${u}" alt="">`; } }).catch(() => {});
  }
  const recharger = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', recharger); await charger(); dessiner(); };
  ecran.addEventListener('click', async (ev) => {
    const v = ev.target.closest('[data-vers]'); if (v) { if (v.dataset.vers) { an = v.dataset.vers; dessiner(); } return; }
    if (ev.target.closest('[data-verifier-genres]')) return verifierGenres(svg, recharger);
    const b = ev.target.closest('[data-but]'); if (b) return ouvrirBut(svg, GENRES[b.dataset.but.toLowerCase()], reglages, recharger);
    const s = ev.target.closest('[data-suite]');
    if (s) {
      const e = titres.find((x) => x.id === s.dataset.suite), garder = async (x, m) => { await enregistrerObjet({ ...x, ...m, modifie: Date.now() }); await recharger(); };
      if (e.nature === 'livre') return ouvrirMarquePage(svg, e, Number(s.dataset.tome) || null, garder);
      const m = episodeSuivant(e, genreDuTitre(e)); if (!m) return;
      navigator.vibrate?.(15); await garder(e, m);
      if (m.statut === 'Vu') ouvrirElement(svg, genreDuTitre(e), { ...e, ...m }, recharger);
      return;
    }
    const o = ev.target.closest('[data-ouvrir]'); if (o) { const e = titres.find((x) => x.id === o.dataset.ouvrir); ouvrirElement(svg, genreDuTitre(e), e, recharger); }
  });
  window.addEventListener('gr-synchronise', recharger);
  await charger(); dessiner(); remplirGenresVides();
}
export { page as pageDuTitre };
