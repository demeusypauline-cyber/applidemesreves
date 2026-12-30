// Trouver tout seul le genre d'un livre, d'un film, d'une série, d'un animé ou d'un webtoon : Wikidata (base ouverte, gratuite, sans compte). Seul le titre part.
// Règle : un genre vide se remplit ; un genre déjà choisi n'est jamais remplacé sans moi (fenêtre « Vérifier les genres »).
// Deux œuvres du même titre qui n'ont pas de genre commun : rien n'est proposé, mieux vaut un champ vide qu'un faux genre.
import { echapper, informer, plat, preparerFenetre } from '../garde-robe/commun.js';
import { enregistrerObjet, tousLesObjets } from '../garde-robe/donnees.js';

const API = 'https://www.wikidata.org/w/api.php?format=json&origin=*&', CLE = 'reves-genres-cherches', PAUSE = 1500;
// du plus parlant au plus vague : « comédie romantique » est une romance, « drame » ne sert que s'il n'y a rien d'autre
const COMMUNS = [['Horreur', /horreur|epouvante|slasher|zombie/], ['Science-fiction', /science.fiction|dystopi|cyberpunk|space opera|post.?apocaly/], ['Fantastique', /fantas|merveilleux|surnaturel|magie|vampire|super.?heros|isekai/], ['Romance', /romance|romantique|sentimental|d.amour|\bshojo|\byaoi|\byuri/],
  ['Thriller', /thriller|suspense|polici|crim|espion|mystere|enigme|de casse|noir\b|detective/]];
const LIVRES = [['Biographie', /biograph|memoires/], ['Historique', /histori/]], FIN_LIVRES = [['Théâtre', /theatr|tragedie/], ['Poésie', /poesi|poeme/], ['Essai', /essai|philosoph|developpement personnel/], ['Jeunesse', /jeunesse|enfan|\bcontes?\b/]];
const SUITE = [['Comédie', /comedie(?! musicale)|humour|humorist|sitcom|parodi|comique/], ['Action', /\baction|arts martiaux/], ['Aventure', /aventure|western|pirate/]], DRAME = [['Drame', /drame|dramatique|melodrame/]];
const TYPES = { Film: /^(?!.*(serie|jeu|roman|livre)).*film/, 'Série': /^(?!.*(roman|litterair|livre|manga|bande dessinee|jeu|film)).*(serie|feuilleton|drama|emission)/, 'Animé': /^(?!.*(jeu|roman|livre)).*(anime|animation|film|serie televisee)/,
  livre: /^(?!.*(film|televis|jeu|album|musical)).*(roman|livre|litter|nouvelle|\bcontes?\b|essai|recueil|manga|bande dessinee|ecrit|poe|piece de theatre|biograph)/, webtoon: /^(?!.*(film|televis|jeu)).*(webtoon|manhwa|manga|manhua|bande dessinee|comic|roman)/ };

export function genresConnus(noms, livre = false) {   // noms français des genres de la base → mes genres, le plus parlant d'abord
  const l = noms.map(plat); return [...COMMUNS, ...(livre ? LIVRES : []), ...SUITE, ...(livre ? FIN_LIVRES : []), ...DRAME].filter(([, r]) => l.some((n) => r.test(n))).map(([g]) => g);
}
const net = (t) => plat(t).replace(/œ/g, 'oe').match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? '';
const lire = async (q) => {
  const r = await fetch(API + new URLSearchParams(q), { signal: AbortSignal.timeout(15000), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error('Wikidata ' + r.status); const j = await r.json(); if (j.error) throw new Error(j.error.code); return j;
};
const ids = (e, p) => { const l = (e.claims?.[p] ?? []).filter((s) => s.rank !== 'deprecated'); return l.map((s) => s.mainsnak?.datavalue?.value?.id).filter(Boolean); };

// → { genre, tous } ou null si rien de sûr ; une erreur veut dire « réessayer plus tard »
export async function trouverGenre({ nature, type, titre, auteur }) {
  const cherche = String(titre ?? '').replace(/\s*[-–:,(]?\s*saisons?\s*\d+\)?\s*$/i, '').trim(), t = net(cherche); if (!t) return null;
  const pages = (await lire({ action: 'query', formatversion: '2', uselang: 'fr', generator: 'search', gsrsearch: cherche.replace(/[^\p{L}\p{N}'’ ]+/gu, ' ').trim() + ' haswbstatement:P136', gsrlimit: '15', prop: 'entityterms', wbetterms: 'label|alias' })).query?.pages ?? [];
  const par = (k) => pages.filter((p) => (p.entityterms?.[k] ?? []).some((n) => net(n) === t)); let bons = par('label'); if (!bons.length) bons = par('alias'); if (!bons.length) return null;
  const choisis = bons.sort((a, b) => a.index - b.index).slice(0, 8).map((p) => p.title), fiches = Object.values((await lire({ action: 'wbgetentities', ids: choisis.join('|'), props: 'claims' })).entities ?? {});
  const besoin = [...new Set(fiches.flatMap((f) => [...ids(f, 'P31'), ...ids(f, 'P136'), ...ids(f, 'P50')]))], noms = {};
  for (let i = 0; i < besoin.length; i += 50) for (const [q, x] of Object.entries((await lire({ action: 'wbgetentities', ids: besoin.slice(i, i + 50).join('|'), props: 'labels', languages: 'fr|en|mul' })).entities ?? {})) noms[q] = x.labels?.fr?.value ?? x.labels?.mul?.value ?? x.labels?.en?.value ?? '';
  const genre = TYPES[nature === 'film' ? type ?? 'Film' : nature] ?? TYPES.Film, livre = nature === 'livre', nomAuteur = net(auteur).split(' ').at(-1);
  let oeuvres = fiches.filter((f) => ids(f, 'P31').some((q) => genre.test(plat(noms[q] ?? ''))));
  if (nomAuteur && nature !== 'film') { const siens = oeuvres.filter((f) => ids(f, 'P50').some((q) => net(noms[q]).split(' ').includes(nomAuteur))); if (siens.length || livre) oeuvres = siens; }   // l'auteur doit être le bon
  const listes = oeuvres.map((f) => genresConnus(ids(f, 'P136').map((q) => noms[q] ?? ''), livre)).filter((l) => l.length); if (!listes.length) return null;
  const tous = listes[0].filter((g) => listes.every((l) => l.includes(g))); return tous.length ? { genre: tous[0], tous } : null;
}

// ---------- mémoire de l'appareil : un titre cherché ne l'est plus pendant un mois ----------
const memoire = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
const empreinte = (e) => [e.titre, e.auteur ?? '', e.type ?? ''].join('|');
const connu = (m, e) => { const x = m[e.id]; return x && x.t === empreinte(e) && Date.now() - x.q < 30 * 864e5 ? x : null; };
async function chercherUn(e) {   // → liste de genres (vide si rien de sûr) ; retient la réponse, jamais une panne
  const c = connu(memoire(), e); if (c) return { l: c.g, neuf: false };
  const r = await trouverGenre(e), l = r?.tous ?? [], m = memoire(); m[e.id] = { t: empreinte(e), q: Date.now(), g: l }; try { localStorage.setItem(CLE, JSON.stringify(m)); } catch { /* place pleine : cherché une autre fois */ }
  return { l, neuf: true };
}
const attendre = (ms) => new Promise((k) => setTimeout(k, ms));
const titres = async () => (await tousLesObjets()).filter((o) => !o.supprime && ['livre', 'film', 'webtoon'].includes(o.nature) && o.titre);
const poser = async (id, genre, si) => { const la = (await tousLesObjets()).find((o) => o.id === id && !o.supprime); if (!la || !si(la)) return false; await enregistrerObjet({ ...la, genre, modifie: Date.now() }); return true; };

let enRoute = false;
export async function remplirGenresVides() {   // en arrivant dans la Cinémathèque : les fiches sans genre, une par une, sans rien demander
  if (enRoute || navigator.onLine === false) return 0; enRoute = true; let n = 0;
  try {
    for (const e of (await titres()).filter((o) => !o.genre)) {
      const { l, neuf } = await chercherUn(e); if (l[0] && await poser(e.id, l[0], (x) => !x.genre && x.titre === e.titre)) n++;
      if (neuf) await attendre(PAUSE);
    }
  } catch { /* hors ligne ou base occupée : la prochaine fois */ } finally { enRoute = false; }
  if (n) { informer(n > 1 ? `${n} genres trouvés` : 'Un genre trouvé'); window.dispatchEvent(new CustomEvent('gr-synchronise')); }
  return n;
}

// ---------- « Vérifier les genres » : ceux que j'ai déjà, comparés à la base ; rien ne change sans mon toucher ----------
export async function verifierGenres(svg, apres) {
  const dlg = preparerFenetre('lo-genres'); let ferme = false, change = false; dlg.setAttribute('aria-labelledby', 'lo-genres-t');
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="lo-genres-t">Vérifier les genres</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <p class="lo-g-etat" role="status" aria-live="off"></p><progress class="sr" max="1" value="0" aria-label="Titres vérifiés"></progress><ul class="lo-g-liste"></ul></div>`;
  const etat = dlg.querySelector('.lo-g-etat'), barre = dlg.querySelector('progress'), liste = dlg.querySelector('ul');
  dlg.addEventListener('close', () => { ferme = true; if (change) apres?.(); }, { once: true });
  liste.addEventListener('change', async (ev) => { const li = ev.target.closest('li'); if (!li) return; if (await poser(li.dataset.id, ev.target.value, () => true)) change = true; });
  dlg.showModal();
  const tous = (await titres()).filter((e) => e.genre).sort((a, b) => a.titre.localeCompare(b.titre, 'fr')); let vus = 0, differents = 0; barre.max = Math.max(1, tous.length);
  const dire = (fin = '') => { etat.textContent = fin || `${vus} / ${tous.length}`; barre.value = vus; }; dire();
  try {
    for (const e of tous) {
      if (ferme) return; const { l, neuf } = await chercherUn(e); vus++;
      if (l.length && !l.includes(e.genre) && l[0] !== 'Drame') {   // « Drame » seul est trop vague pour contredire mon choix
        differents++; const li = document.createElement('li'); li.dataset.id = e.id;
        li.innerHTML = `<b>${echapper(e.titre)}</b><div class="gr-puces" role="radiogroup" aria-label="Genre de ${echapper(e.titre)}">${[e.genre, ...l.slice(0, 2)].map((g, i) => `<label class="gr-puce"><input type="radio" name="g-${echapper(e.id)}" value="${echapper(g)}" ${i ? '' : 'checked'}>${echapper(g)}</label>`).join('')}</div>`; liste.append(li);
      }
      dire(); if (neuf) await attendre(PAUSE);
    }
    dire(differents ? `${differents} à regarder` : 'Tout correspond');
  } catch { if (!ferme) dire(`${vus} / ${tous.length} · la base ne répond plus, la suite reprendra ici`); }
}
