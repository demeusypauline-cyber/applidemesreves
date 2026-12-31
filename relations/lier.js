// Wishlist → sphère : une idée peut être liée à une fiche d'une autre sphère (idée.sphere + idée.lie ↔ fiche.envie).
// Parfum, habit et livre existent dès le lien, comme non possédés (« Essayé », « Shopping », « Non possédé ») ; une fois achetés, ils passent dans mes affaires.
// Skin care, maquillage et maison n'ont pas d'état « non possédé » : leur fiche est créée à l'achat.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, supprimerObjet } from '../garde-robe/donnees.js';
import { CATEGORIES } from '../garde-robe/listes.js';
import { racine } from '../garde-robe/deviner.js';
import { photoAbsente } from '../garde-robe/synchro.js';
import { completerNotes, sansNotes } from '../beaute/notes-parfum.js';

const jour = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const beaute = (rayon, base) => ({
  cree: (i) => ({ nature: 'beaute', rayon, nom: i.titre, type: '', etat: 'En cours', ...base }),
  aMoi: (o) => o.etat === 'En cours',
});
export const SPHERES = {
  parfum: { nom: 'Parfum', icone: 'beaute', page: '#/beaute/parfums', avant: true, meme: (o, i) => o.nature === 'beaute' && o.rayon === 'Parfum' && (pareil(o.nom, i.titre) || compris(o.nom, i.titre)),
    ...beaute('Parfum', { type: 'Eau de parfum' }), acheter: () => ({ etat: 'En cours' }), rendre: () => ({ etat: 'Essayé' }) },
  habit: { nom: 'Habit', icone: 'garderobe', page: '#/garde-robe/dressing', pageAvant: '#/garde-robe/wishlist', avant: true,
    cree: (i) => ({ intitule: i.titre, type: ['Colliers', 'Boucles d\'oreilles'].includes(i.categorie) ? 'Bijou' : 'Vêtement', categorie: i.categorie ?? '', couleurs: [], saisons: [], occasions: [], marque: '' }),
    aMoi: (o) => !['Shopping', 'Rupture'].includes(o.statut), acheter: () => ({ statut: 'Dressing', achete: Date.now(), dateAchat: jour() }), rendre: () => ({ statut: 'Shopping', achete: null, dateAchat: null }) },
  livre: { nom: 'Livre', icone: 'livre', page: '#/cinematheque/livres', avant: true, meme: (o, i) => o.nature === 'livre' && !(o.volumes > 1) && pareil(o.titre, i.titre),
    cree: (i) => ({ nature: 'livre', titre: i.titre, statut: 'À lire' }), aMoi: (o) => (o.origine ?? 'Bibliothèque') === 'Bibliothèque', acheter: () => ({ origine: 'Bibliothèque', rendreLe: null }), rendre: () => ({ origine: 'Non possédé' }) },
  soin: { nom: 'Skin care', icone: 'skincare', page: '#/beaute/skin-care', ...beaute('Skin care', { actifs: [], zones: ['Visage'] }) },
  maquillage: { nom: 'Maquillage', icone: 'maquillage', page: '#/beaute/maquillage', ...beaute('Maquillage', {}) },
  maison: { nom: 'Maison', icone: 'foyer', page: '#/maison/objets', cree: (i) => ({ nature: 'objet-maison', nom: i.titre, piece: '', dateAchat: jour() }), aMoi: () => true },
};
const plat = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// « Jardin de nuit » dans « Maison Luna Eau de Parfum Jardin de Nuit » : c'est le même (deux mots au moins)
const compris = (court, long) => plat(court).split(' ').length > 1 && ` ${plat(long)} `.includes(` ${plat(court)} `);
const pareil = (a, b) => !!plat(a) && plat(a) === plat(b);
// catégorie d'habit lue dans le titre (« Robe longue fleurie » → Robe) : elle range la pièce dans la bonne ligne des tenues
const AUTRES_NOMS = { Jeans: 'jean|denim', Manteaux: 'manteau|coat|trench|doudoune|parka|caban', Vestes: 'veste|blazer|blouson|perfecto|jacket', Colliers: 'collier|necklace|pendentif|sautoir', "Boucles d'oreilles": "boucle d oreille|boucle oreille|earring|creole", Ceintures: 'ceinture|belt', Collants: 'collant|tights', Chaussures: 'chaussure|basket|botte|bottine|sandale|escarpin|mocassin|ballerine|sneaker|boot|shoe|espadrille|tong|claquette|mule|derbie|derby|loafer', Robe: 'dress|robette', Jupe: 'skirt', Pantalon: 'pantacourt|chino|cargo|trouser|pant', Pull: 'sweater|chandail', Sweat: 'hoodie|sweatshirt|sweat shirt', Cardigan: 'cardi', Short: 'bermuda|cycliste', Legging: 'leggin', Pyjama: 'nuisette|chemise de nuit|pajama|pyjashort', 'Maillot de bain': 'bikini|monokini|swimsuit', Débardeur: 'caraco|tank top|marcel', Blouse: 'tunique', Chemise: 'shirt|surchemise', Sac: 'sacoche|cabas|tote bag|bag|pochette|besace', 'Accessoires de cheveux': 'barrette|chouchou|serre tete|headband|pince a cheveux|pince cheveux', 'T-shirt': 'tee|tee shirt|top' };
const enRacines = (t) => plat(t).split(' ').map(racine).join(' ');
export function categorieDe(titre) {   // le nom d'habit écrit en premier dans le titre ; au même endroit, le plus long (« Jupe-short » avant « Jupe »)
  const t = ` ${enRacines(titre)} `, l = [...CATEGORIES.map((c) => [c, c]), ...Object.entries(AUTRES_NOMS).filter(([c]) => CATEGORIES.includes(c)).flatMap(([c, m]) => m.split('|').map((x) => [c, x]))];
  return l.map(([c, nom]) => ({ c, n: enRacines(nom) })).map((x) => ({ ...x, i: x.n ? t.indexOf(` ${x.n} `) : -1 })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i || b.n.length - a.n.length)[0]?.c ?? '';
}
// La sphère d'une idée ajoutée par lien : seulement si la boutique ou le titre ne laisse pas de doute, sinon aucune (je choisis alors moi-même)
const PARFUM = /\b(eau de (parfum|toilette|cologne)|extrait de parfum|parfum)\b/, MAQUILLAGE = /\b(mascara|rouge a levres|fond de teint|gloss|eye ?liner|blush|bronzer|highlighter|palette|fard|correcteur|anti ?cernes|crayon (yeux|levres)|poudre)\b/, SOIN = /\b(serum|creme (solaire|hydratante|visage|de jour|de nuit)|nettoyant|demaquillant|exfoliant|gommage|tonique|contour des yeux|spf ?\d*)\b/;
const BOUTIQUES = [[/(^|\.)(intimissimi|calzedonia|tezenis|zara|hm|mango|bershka|stradivarius|pullandbear|asos|vinted|zalando|shein|uniqlo|jennyfer|undiz|etam|promod|kiabi|besson-chaussures|sezane|na-kd)\./, 'habit'],
  [/(^|\.)(kikocosmetics|kikomilano|sephora|nocibe|marionnaud|lookfantastic|yves-rocher|typology|beautybay|yesstyle|stylevana)\./, 'beaute'], [/(^|\.)(babelio|decitre|furet|livredepoche|placedeslibraires)\./, 'livre'], [/(^|\.)(ikea|maisonsdumonde|leroymerlin|hemahome)\./, 'maison']];
export function sphereDe(titre, lien) {
  const t = plat(titre); let h = ''; try { h = new URL(lien).hostname; } catch { /* pas d'adresse */ }
  const boutique = BOUTIQUES.find(([r]) => r.test(h))?.[1] ?? '';
  if (boutique && boutique !== 'beaute') return boutique;
  if (PARFUM.test(t) && !/\b(sans|bougie|creme|gel|lait|deodorant)\b/.test(t)) return 'parfum';
  if (boutique === 'beaute') return MAQUILLAGE.test(t) ? 'maquillage' : SOIN.test(t) ? 'soin' : '';
  return '';
}
// « Robe longue - Rouge | Intimissimi » : le nom de la boutique en fin de titre s'enlève (il est déjà dans le lien)
export function sansBoutique(titre, lien) {
  let h = ''; try { h = new URL(lien).hostname.replace(/^www\./, ''); } catch { return titre; }
  const nom = h.split('.').slice(0, -1).map((x) => x.replace(/[^a-z0-9]/g, '')), m = String(titre).match(/^(.{3,}?)\s*[|–—-]\s*([^|–—-]{2,40})$/), fin = m && plat(m[2]).replace(/ (com|fr|france|paris|officiel)\b/g, '').replace(/ /g, '');
  return fin && nom.some((x) => x.length > 1 && (x === fin || (fin.length > 3 && x.startsWith(fin)) || fin === x + 'fr')) ? m[1].trim() : titre;
}
// fiche créée par le lien et jamais modifiée depuis (l'envoi de la photo ajoute 1 à « modifie »)
const intacte = (o) => (o.modifie ?? 0) - (o.cree ?? 0) < 10;

// Ce qui manque à la fiche liée et que l'idée connaît : photo, prix, lien. Rien n'est remplacé (une photo retirée exprès, null, reste retirée).
async function completer(o, i) {
  const m = {};
  if (o.prix == null && i.prix) m.prix = i.prix;
  if (!o.lien && i.liens?.[0]) m.lien = i.liens[0];
  if (i.photoMaj && (o.photoMaj === undefined || (o.photoMaj && photoAbsente(o.id))) && !(await lirePhoto(o.id).catch(() => null))) {
    const photo = await lirePhoto(i.id).catch(() => null);
    if (photo) { await enregistrerPhoto(o.id, photo); m.photoMaj = Date.now(); }
  }
  if (Object.keys(m).length) await enregistrerObjet({ ...o, ...m, modifie: Date.now() });
}

// À appeler après chaque enregistrement d'une idée. « avant » : l'idée telle qu'elle était. Rend l'idée à jour.
export async function lierIdee(idee, achete, avant = {}, acheteAvant = false) {
  let i = idee; const tous = await tousLesObjets(), vivant = (id) => (id ? tous.find((o) => o.id === id && !o.supprime) : null);
  const garder = async (champs) => { i = { ...i, ...champs, modifie: Date.now() }; await enregistrerObjet(i); };
  let o = vivant(i.lie);
  if (avant.sphere && avant.sphere !== i.sphere) {   // autre sphère : la fiche d'avant part si je n'y ai pas touché, sinon elle reste, sans lien
    if (o?.envie === i.id) { if (intacte(o)) await supprimerObjet(o.id); else await enregistrerObjet({ ...o, envie: null, modifie: Date.now() }); }
    o = null; if (i.lie) await garder({ lie: null });
  }
  const s = SPHERES[i.sphere]; if (!s) return i;
  const change = achete !== acheteAvant, maj = async (champs) => enregistrerObjet({ ...o, ...champs, modifie: Date.now() });
  if (!o) {
    if (!(s.avant || achete) || (i.lie && !change)) return i;   // fiche supprimée exprès : elle ne revient pas toute seule
    o = s.meme && tous.find((x) => !x.supprime && s.meme(x, i));   // déjà notée dans la sphère : je la relie, sans doublon
    if (o) { if (achete && !s.aMoi(o)) await maj({ ...s.acheter(), envie: i.id }); else if (!achete && (!s.aMoi(o) || i.sphere === 'parfum')) await maj({ ...(s.aMoi(o) ? s.rendre() : {}), envie: i.id }); }   // un parfum encore dans ma wishlist n'est pas à moi : « Essayé »
    else {
      const t = Date.now(), photo = i.photoMaj ? await lirePhoto(i.id).catch(() => null) : null;
      o = { id: nouvelId(), ...s.cree(i), ...(achete ? s.acheter?.() : s.rendre?.()), prix: i.prix ?? null, lien: i.liens?.[0] ?? '', envie: i.id, ...(photo ? { photoMaj: t } : {}), cree: t, modifie: t };
      if (photo) await enregistrerPhoto(o.id, photo);
      await enregistrerObjet(o);
    }
    await garder({ lie: o.id });
    const f = (await tousLesObjets()).find((x) => x.id === o.id); if (f?.envie === i.id) await completer(f, i);
    if (i.sphere === 'parfum' && i.liens?.[0] && (sansNotes(o) || !o.marque)) completerNotes(o.id, i.liens[0]).catch(() => {});   // en arrière-plan ; à défaut, le bouton de sa fiche
    return i;
  }
  if (change && achete && s.acheter && !s.aMoi(o)) await maj({ ...s.acheter(), prix: o.prix ?? i.prix ?? null, envie: i.id });
  else if (change && !achete && o.envie === i.id) {
    if (s.rendre) { if (s.aMoi(o) && (i.sphere !== 'habit' || o.statut === 'Dressing')) await maj(s.rendre()); }
    else if (intacte(o)) { await supprimerObjet(o.id); await garder({ lie: null }); }
  }
  if (i.sphere === 'habit' && i.categorie && i.categorie !== avant.categorie && avant.lie) { o = (await tousLesObjets()).find((x) => x.id === o.id); if (o.categorie !== i.categorie) await maj({ categorie: i.categorie }); }
  return i;
}
// L'inverse : une fiche liée passée dans mes affaires depuis sa propre sphère → son idée devient « Acheté ». Rend vrai si quelque chose a changé.
export async function suivreAchats() {
  const tous = await tousLesObjets(), parId = new Map(tous.filter((o) => !o.supprime).map((o) => [o.id, o])); let fait = false;
  for (const i of tous) {
    if (i.supprime || i.nature !== 'envie-idee' || !i.lie || i.statut === 'achete') continue;
    const s = SPHERES[i.sphere], o = parId.get(i.lie); if (!s?.avant || !o) continue;
    if (!s.aMoi(o)) { if (o.envie !== i.id) await enregistrerObjet({ ...o, envie: i.id, modifie: Date.now() }); continue; }   // déjà notée « En cours » au moment du lien, puis passée à « Essayé »
    if (i.sphere === 'parfum' && !o.envie) { await enregistrerObjet({ ...o, ...s.rendre(), envie: i.id, modifie: Date.now() }); continue; }   // relié par la première version, resté « En cours »
    if (o.envie !== i.id) continue;   // livre possédé avant le lien : je veux le racheter
    await enregistrerObjet({ ...i, statut: 'achete', offert: true, offertLe: jour(), avant: i.statut ?? 'souhaite', modifie: Date.now() }); fait = true;
  }
  for (const i of await tousLesObjets()) {   // photo arrivée après le lien, ou fiche reliée par une ancienne version
    if (i.supprime || i.nature !== 'envie-idee' || !i.lie) continue;
    const o = (await tousLesObjets()).find((x) => x.id === i.lie && !x.supprime && x.envie === i.id); if (o) await completer(o, i);
  }
  return fait;
}
// Acheté : qui me l'a offert et quand (bloc) et, si l'idée n'est liée à rien, où la ranger. ✓ valide : rend la sphère touchée, ou '' (aucune) ; × annule : rend null.
export function demanderAchat(svg, titre, bloc, avecSphere) {
  return new Promise((ok) => {
    const d = preparerFenetre('ev-dlg-sphere'); let choix = '', valide = false; d.setAttribute('aria-labelledby', 'ev-titre-sphere');
    d.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="ev-titre-sphere">Acheté</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Annuler : ${echapper(titre)} n’est pas acheté">${svg('fermer')}</button></div>
      ${avecSphere ? `<fieldset class="gr-groupe"><legend>Ranger dans</legend><div class="pa-lieux ev-spheres">${Object.entries(SPHERES).map(([k, s]) => `<button type="button" class="pa-lieu" data-sphere="${k}" aria-pressed="false">${svg(s.icone)}<span>${s.nom}</span></button>`).join('')}</div></fieldset>` : ''}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" data-valider aria-label="Enregistrer l’achat">${svg('coche')}</button></div></div>`;   // pas un formulaire : la croix d'un formulaire enregistre, ici elle annule
    const form = d.firstElementChild; form.querySelector('.gr-entete').after(bloc);
    form.querySelector('.ev-spheres')?.addEventListener('click', (e) => { const b = e.target.closest('[data-sphere]'); if (!b) return; choix = choix === b.dataset.sphere ? '' : b.dataset.sphere; form.querySelectorAll('[data-sphere]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.sphere === choix)); });
    form.querySelector('[data-valider]').addEventListener('click', () => { valide = true; d.close(); });
    d.addEventListener('close', () => ok(valide ? choix : null), { once: true });
    d.showModal();
  });
}
