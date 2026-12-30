// Trouver la page d'un parfum quand le nom et la marque sont connus : Open Beauty Facts, base ouverte et gratuite, sans compte ni IA.
// Seuls le nom et la marque du parfum partent. Le lien trouvé n'est qu'une proposition « à vérifier » : il ne remplit et ne remplace rien.
import { plat } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';

const SERVICE = 'https://world.openbeautyfacts.org/', VIDES = new Set('eau de du parfum toilette cologne extrait brume spray vapo vaporisateur edp edt ml oz fl for women men femme homme pour the le la les l d by natural'.split(' '));
const mots = (t) => plat(String(t ?? '')).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
// Tous les mots du nom et de la marque doivent y être ; la page qui a le moins de mots en trop gagne (« Good Girl » avant « Good Girl Blush »)
export function meilleur(produits, nom, marque, enTrop = 1) {
  const n = mots(nom), m = mots(marque); if (!n.length || !m.length) return null; let mieux = null;
  for (const x of produits ?? []) {
    let url; try { url = new URL(x.url); } catch { continue; } if (url.origin + '/' !== SERVICE) continue;
    const titre = mots(x.product_name), tout = new Set([...titre, ...mots(x.brands)]);
    if (!n.every((w) => titre.includes(w)) || !m.every((w) => tout.has(w))) continue;
    const trop = titre.filter((w) => !n.includes(w) && !m.includes(w) && !VIDES.has(w) && !/^\d+(ml|oz)?$/.test(w)).length;
    if (!mieux || trop < mieux.trop) mieux = { url: url.href, titre: String(x.product_name).replace(/\s+/g, ' ').trim().slice(0, 120), trop };
  }
  return mieux && mieux.trop <= enTrop ? { url: mieux.url, titre: mieux.titre } : null;   // deux mots en trop : sans doute un autre parfum
}
export async function chercherLien(nom, marque, enTrop = 1) {
  const q = new URLSearchParams({ search_terms: [marque, nom].join(' '), search_simple: 1, action: 'process', json: 1, page_size: 20, fields: 'product_name,brands,url' });
  const r = await fetch(SERVICE + 'cgi/search.pl?' + q, { signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error('recherche ' + r.status);
  return meilleur((await r.json()).products, nom, marque, enTrop);
}
// Code-barres d'un produit : la base donne son nom, sa marque et sa page
export async function produitDuCode(code) {
  const r = await fetch(SERVICE + 'api/v2/product/' + encodeURIComponent(code) + '?fields=product_name,product_name_fr,brands', { signal: AbortSignal.timeout(12000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) return null;
  const p = (await r.json()).product, nom = (p?.product_name_fr || p?.product_name || '').trim(); if (!nom) return null;
  return { nom, marque: String(p.brands ?? '').split(',')[0].trim(), lien: { url: SERVICE + 'product/' + code, titre: nom } };
}
// Parfums sentis en magasin, nom et marque connus, sans lien : trois au plus par ouverture de l'écran, une seule recherche par parfum
let enCours = false;
export async function proposerLiens(parfums, apres) {
  if (enCours || !navigator.onLine) return; enCours = true; let trouve = false;
  try {
    for (const p of parfums.filter((x) => x.rapide && !x.sansNom && x.marque && !x.lien && !x.lienPropose && !x.lienCherche).slice(0, 3)) {
      const lien = await chercherLien(p.nom, p.marque), la = (await tousLesObjets()).find((x) => x.id === p.id && !x.supprime);
      if (!la || la.lien || la.nom !== p.nom || la.marque !== p.marque) continue;
      await enregistrerObjet({ ...la, lienCherche: Date.now(), ...(lien ? { lienPropose: lien } : {}), modifie: Date.now() }); trouve ||= !!lien;
    }
  } catch { /* pas de réseau : la prochaine fois */ } finally { enCours = false; }
  if (trouve) apres();
}
