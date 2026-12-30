// Lire la couverture d'un livre en photo : le texte se lit sur l'appareil, puis Open Library (base ouverte, sans compte) donne le titre exact, l'auteur, les pages et la page du livre.
// Un livre n'est accepté que si tous les mots de son titre et le nom de son auteur sont écrits sur la photo : mieux vaut ne rien remplir qu'un faux livre.
import { lireLignes, preparerImage } from '../finances/ticket.js';
import { lireCode } from '../beaute/lire-produit.js';
import { chercherLivre, mots, openLibrary } from './partage.js';

const LIENS = new Set('the and les des une dans pour roman tome edition editions livre folio poche'.split(' '));
export function livreSurPhoto(docs, texte) {
  const la = new Set(mots(texte)); let mieux = null;
  for (const d of docs ?? []) {
    const t = mots(d.title), a = (d.author_name ?? []).find((n) => la.has(mots(n).at(-1))); if (!a || !t.length || !t.every((w) => la.has(w))) continue;
    const n = t.join('').length + (d.cover_i ? 0.5 : 0); if (!mieux || n > mieux.n) mieux = { n, d, a };
  }
  return mieux && { nom: mieux.d.title, auteur: mieux.a, pages: mieux.d.number_of_pages_median || '', lien: mieux.d.key ? { url: 'https://openlibrary.org' + mieux.d.key, titre: `${mieux.d.title} · ${mieux.a}` } : null };
}
export async function lireCouverture(fichier) {
  const code = await lireCode(fichier); if (/^97[89]\d{10}$/.test(code ?? '')) { const l = await chercherLivre(code, '', '').catch(() => null); if (l?.titre) return { nom: l.titre, auteur: l.auteur, pages: l.pages || '', lien: { url: 'https://openlibrary.org/isbn/' + code, titre: l.titre } }; }
  const lignes = [];
  for (const inverse of [false, true]) {   // écriture foncée, puis claire
    lignes.push(...(await lireLignes(await preparerImage(fichier, inverse), '11')).filter((x) => x.confidence >= 45).map((x) => ({ t: x.text.trim(), h: x.bbox.y1 - x.bbox.y0 })));
    const texte = lignes.map((x) => x.t).join(' '), vus = new Set(), q = lignes.slice().sort((a, b) => b.h - a.h).flatMap((x) => mots(x.t)).filter((w) => w.length > 2 && !LIENS.has(w) && !vus.has(w) && vus.add(w)).slice(0, 7); if (q.length < 2) continue;
    for (const essai of [q, q.slice(0, 4)]) { const l = livreSurPhoto((await openLibrary('search.json?limit=15&fields=key,title,author_name,number_of_pages_median,cover_i&' + new URLSearchParams({ q: essai.join(' ') }))).docs, texte); if (l) return l; }
  }
  return null;
}
export async function lienLivre(titre, auteur) {
  const l = livreSurPhoto((await openLibrary('search.json?limit=10&fields=key,title,author_name,number_of_pages_median,cover_i&' + new URLSearchParams({ title: titre, ...(auteur ? { author: auteur } : {}) }))).docs, `${titre} ${auteur}`); return l?.lien ?? null;
}
