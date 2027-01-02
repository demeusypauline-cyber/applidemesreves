// Partage vers l'appli (menu « Partager » du téléphone) : je choisis où ranger la page, puis la fiche se remplit seule.
// Livres : auteur et nombre de pages viennent d'Open Library (seuls l'ISBN ou le titre y sont envoyés). Titre et photo : lus sur la page par mon script Drive.
import { preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, reduirePhoto, nouvelId } from '../garde-robe/donnees.js';
import { apercuLien, completerLecture } from '../garde-robe/synchro.js';
import { liensDe, domaine } from '../relations/envies.js';
import { GENRES, ouvrirElement } from './collection.js';

const LIEUX = [
  { nom: 'Wishlist', icone: 'coeurcadeau' },
  { nom: 'Livre', icone: 'livre', onglet: 'livres', cle: 'livres' },
  { nom: 'Webtoon', icone: 'webtoon', onglet: 'webtoons', cle: 'webtoons' },
  { nom: 'Film', icone: 'film', onglet: 'films', cle: 'films', type: 'Film' },
  { nom: 'Série', icone: 'serie', onglet: 'series', cle: 'films', type: 'Série' },
  { nom: 'Animé', icone: 'anime', onglet: 'animes', cle: 'films', type: 'Animé' },
  { nom: 'Parfum', icone: 'beaute', beaute: 'parfums' },   // droit dans Beauté, sans passer par la wishlist (Pauline, 2 janvier 2027)
  { nom: 'Skin care', icone: 'skincare', beaute: 'skin-care', rayon: 'Skin care' },
  { nom: 'Maquillage', icone: 'maquillage', beaute: 'maquillage', rayon: 'Maquillage' },
];

// « Titre - Auteur - Boutique » → « Titre » ; « Titre (2010) - IMDb » → « Titre »
export function titreSeul(t) {
  return String(t ?? '').replace(/\s+/g, ' ').trim()
    .replace(/^(amazon\.\w+|fnac|babelio|allociné|imdb|netflix)\s*[-:|]\s*/i, '').replace(/^regarder\s+/i, '')
    .split(/\s+[-–—|•]\s+|\s*\|\s*|\s*:\s*amazon\.|\s+:\s+(?=[^:]+:\s*amazon\.)/i)[0]
    .replace(/\s*\((?:[^)]*\b)?(?:19|20)\d\d[^)]*\)\s*$/, '').replace(/\s+(en streaming|streaming vf)\b.*$/i, '').trim();
}
// ISBN écrit dans l'adresse (13 chiffres, ou 10 pour Amazon), vérifié par sa clé
export function isbnDe(lien) {
  let u; try { u = decodeURIComponent(lien); } catch { u = lien; }
  const treize = (u.replace(/(\d)-(?=\d)/g, '$1').match(/(?<!\d)97[89]\d{10}(?!\d)/g) ?? []).find((x) => [...x].reduce((s, c, i) => s + c * (i % 2 ? 3 : 1), 0) % 10 === 0);
  if (treize) return treize;
  const dix = u.match(/\/(?:dp|gp\/product|isbn)\/(\d{9}[\dX])(?![\dA-Z])/i)?.[1]?.toUpperCase();
  return dix && [...dix].reduce((s, c, i) => s + (c === 'X' ? 10 : +c) * (10 - i), 0) % 11 === 0 ? dix : null;
}
export const mots = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? [];
const memeTitre = (a, b) => { const x = mots(a).join(' '), y = mots(b).join(' '); return !!x && !!y && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };

export async function openLibrary(chemin) {
  const r = await fetch('https://openlibrary.org/' + chemin, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('Open Library'); return r.json();
}
export async function chercherLivre(isbn, titre, page) {
  if (isbn) {
    const l = Object.values(await openLibrary('api/books?format=json&jscmd=data&bibkeys=ISBN:' + isbn).catch(() => ({})))[0];
    if (l?.title) return { titre: l.title, auteur: (l.authors ?? []).map((a) => a.name).join(', '), pages: l.number_of_pages, fiche: l.cover && l.url };
  }
  if (!titre) return null;
  const { docs = [] } = await openLibrary('search.json?limit=8&fields=key,title,author_name,number_of_pages_median,cover_i&' + new URLSearchParams({ title: titre }));
  // le bon titre seulement, et de préférence l'auteur nommé sur la page : mieux vaut un champ vide qu'un faux livre
  const bons = docs.filter((d) => memeTitre(d.title, titre)), surPage = new Set(mots(page));
  const d = bons.find((x) => (x.author_name ?? []).some((n) => surPage.has(mots(n).at(-1)))) ?? (bons.length && new Set(bons.map((x) => x.author_name?.[0])).size === 1 ? bons[0] : null);
  return d ? { auteur: (d.author_name ?? []).slice(0, 2).join(', '), pages: d.number_of_pages_median, fiche: d.cover_i && 'https://openlibrary.org' + d.key } : null;
}
async function photoDe(r) {
  if (!r?.data) return null;
  const a = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0));
  return reduirePhoto(new File([a], 'lien', { type: r.type || 'image/jpeg' }), 600).catch(() => null);
}

async function creerTitre(lieu, lien, titrePartage, lu) {
  const genre = GENRES[lieu.cle], t = Date.now();
  const deja = (await tousLesObjets()).find((o) => !o.supprime && o.nature === genre.nature && o.lien === lien); if (deja) return deja;
  const e = { id: nouvelId(), nature: genre.nature, titre: titreSeul(titrePartage) || domaine(lien), statut: genre.attente, lien, ...(lieu.type ? { type: lieu.type } : {}), cree: t, modifie: t };
  await enregistrerObjet(e);   // gardé tout de suite : la recherche peut échouer ou être coupée
  const page = lu ? await completerLecture(lu, lien, { prix: false }) : await apercuLien(lien).catch(() => null);
  if (page?.titre && (!titrePartage.trim() || e.titre === domaine(lien))) e.titre = titreSeul(page.titre) || e.titre;
  let photo = await photoDe(page);
  if (genre.nature === 'livre') {
    const connu = e.titre !== domaine(lien), l = await chercherLivre(isbnDe(lien), connu && e.titre, `${titrePartage} ${page?.titre ?? ''}`).catch(() => null);
    if (l) {
      if (l.titre && !connu) e.titre = l.titre;
      if (l.auteur) e.auteur = l.auteur;
      if (l.pages) e.pagesTotales = l.pages;
      if (!photo && l.fiche) photo = await photoDe(await apercuLien(l.fiche).catch(() => null));
    }
  }
  if (photo) { await enregistrerPhoto(e.id, photo); e.photoMaj = Date.now(); }
  const la = (await tousLesObjets()).find((o) => o.id === e.id);
  if (!la || la.supprime) return null;   // supprimé pendant la recherche : je ne le fais pas revenir
  if (la.modifie !== t) return la;       // déjà modifié à la main pendant la recherche : je n'écrase rien
  await enregistrerObjet({ ...e, modifie: Date.now() });
  return e;
}

// Page déjà lue par le favori Chrome. L'adresse peut venir de n'importe où : je ne garde que du texte court, un prix et une image JPEG, et rien n'est ajouté sans mon choix.
// La boutique interdit de copier sa photo (YesStyle) : l'appli la montre alors depuis son adresse. Mêmes sites que « img-src » dans index.html.
const imageSure = (u) => /^https:\/\/(d1flfk77wl2xk4\.cloudfront\.net|www\.lecreuset\.fr|www\.intimissimi\.com|asset\.swarovski\.com)\/[^\s"'<>]{1,500}$/.test(String(u ?? ''));
export function choisirFavori(svg, f) {
  let lien = ''; try { const u = new URL(String(f.lien)); for (const k of [...u.searchParams.keys()]) if (/^(utm_|gclid|fbclid|srsltid|gad_|gbraid|wbraid)/.test(k)) u.searchParams.delete(k); u.hash = ''; lien = u.href.replace(/,/g, '%2C'); } catch { /* pas une adresse */ }
  const photo = String(f.photo ?? '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/)?.[1] ?? '', brut = document.createElement('textarea'); brut.innerHTML = String(f.titre ?? '');   // « l&eacute;ger » → « léger »
  const titre = brut.value.replace(/\s+/g, ' ').trim().slice(0, 200);
  let prix = String(f.prix ?? '').replace(/[^\d.,]/g, ''); if (/,.*\./.test(prix)) prix = prix.replace(/,/g, ''); else if (/\..*,/.test(prix)) prix = prix.replace(/\./g, '');
  choisirPartage(svg, lien, titre, { titre, prix, ...(photo && photo.length < 4e5 ? { data: photo, type: 'image/jpeg' } : imageSure(f.image) ? { photoUrl: f.image } : {}) });
}
export function choisirPartage(svg, texte, titre, lu = null) {
  const lien = liensDe(texte)[0], d = preparerFenetre('pa-dlg'); d.setAttribute('aria-labelledby', 'pa-titre');
  d.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="pa-titre">${lien ? 'Ajouter à' : 'Pas de lien'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${lien ? `<div class="pa-lieux">${LIEUX.map((l, i) => `<button type="button" class="pa-lieu" data-lieu="${i}">${svg(l.icone)}<span>${l.nom}</span></button>`).join('')}</div>` : ''}<p class="pa-etat" role="status"></p></div>`;
  d.querySelector('.pa-lieux')?.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-lieu]'); if (!b) return;
    const lieu = LIEUX[b.dataset.lieu];
    if (lieu.beaute) {
      d.close(); location.hash = '#/beaute/' + lieu.beaute; const page = { lien, titre, lu };
      return lieu.rayon ? (await import('../beaute/inventaire.js')).recevoirProduit(svg, lieu.rayon, page) : (await import('../beaute/parfums.js')).recevoirParfum(svg, page);
    }
    if (!lieu.cle) { d.close(); location.hash = '#/relations/wishlist'; return (await import('../relations/envies.js')).recevoirPartage(texte, titre, lu); }
    d.querySelectorAll('.pa-lieu').forEach((x) => { x.disabled = true; }); b.setAttribute('aria-pressed', 'true');
    d.querySelector('.pa-etat').textContent = 'Je remplis la fiche…';
    location.hash = '#/cinematheque/' + lieu.onglet;
    const e = await creerTitre(lieu, lien, titre, lu), ouverte = d.open;
    if (ouverte) d.close();
    const montrer = (x) => window.dispatchEvent(new CustomEvent('gr-synchronise', { detail: { statut: x?.statut } }));   // la liste affichée se met à jour, sur le statut du titre
    montrer(e);
    if (e && ouverte) ouvrirElement(svg, { ...GENRES[lieu.cle], ...(lieu.type ? { defaultType: lieu.type } : {}) }, e, montrer);
  });
  d.showModal();
}
