// Garde-robe › Stats, calculées à partir du journal des tenues (bouton « Tenue du jour » du Dressing).
import { dansMaPalette, htmlPalettes } from './palettes.js';
import { echapper } from './commun.js';
import { objetsVisibles, journalVisible, tenuesVisibles, clesPhotos } from './donnees.js';
import { preparerFenetre, annulable } from './commun.js';
import { TEINTES_SAISON, pieceMaison, role, REGLAGES, HORS_STATS } from './listes.js';
import { ouvrirFicheObjet } from './fiche-objet.js';
import { aujourdhui, ouvrirTenueDuJour } from './tenue-du-jour.js';
import { cachePhotos } from './pieces.js';
import { auLinge, ouvrirLinge } from './linge.js';
import { achatsDesSpheres } from '../finances/liens.js';


const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n < 100 ? 2 : 0 });

// Compte les ports de chaque pièce (journal jusqu'à aujourd'hui ; « depuis » limite à une date)
function compterPorts(journal, depuis = '') {
  const n = new Map(); const fin = aujourdhui();
  // un habit porté plusieurs fois le même jour (plusieurs tenues) ne compte qu'une fois
  const parJour = new Map();
  for (const j of journal) if (j.date <= fin && j.date >= depuis) parJour.set(j.date, new Set([...(parJour.get(j.date) ?? []), ...(j.pieces ?? [])]));
  for (const ids of parJour.values()) for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
}


// Liste en barres (une seule teinte, longueur = valeur ; valeur écrite à droite)
function barres(lignes, max) {
  return `<ul class="gr-barres">${lignes.map((l) => `<li><span class="gr-barre-nom">${l.pastille ? `<i class="gr-pastille" style="--c:${l.pastille}"></i>` : ''}${echapper(l.nom)}</span>
    <span class="gr-barre-piste"><i style="inline-size:${max ? Math.max(2, (l.valeur / max) * 100) : 0}%${l.teinte ? `;background:${l.teinte}` : ''}"></i></span><b>${echapper(l.texte ?? l.valeur)}</b></li>`).join('')}</ul>`;
}

// ---- Composants visuels ----
// Anneau à deux niveaux (Par couleur : familles puis couleurs précises ; Par catégorie : types puis catégories) ; toucher une part ou une puce montre le détail.
// Pas de légende détaillée : seulement des puces cliquables (‹ pour revenir ; dans une famille, une puce met sa couleur en avant).
// une part blanche ou presque se perdrait sur la carte blanche : elle garde un contour fin
const clarte = (hex) => { const m = /^#([0-9a-f]{6})$/i.exec(hex ?? ''); if (!m) return null; const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const tresClair = (hex) => (clarte(hex) ?? 0) > 235, tresFonce = (hex) => (clarte(hex) ?? 255) < 50;   // ces parts ont un fin contour, sinon elles se perdent dans la page
export function anneauSimple(parts, centre, unite, label) {
  const total = parts.reduce((t, x) => t + x.n, 0) || 1;
  const C = 60, ecart = parts.length > 1 ? 0.006 : 0;
  const point = (r, t) => [C + r * Math.sin(t * 2 * Math.PI), C - r * Math.cos(t * 2 * Math.PI)].map((v) => v.toFixed(2)).join(' ');
  let t = 0;
  const chemins = parts.map((x) => {
    const t0 = t; t += x.n / total;
    const a = t0 + ecart / 2, b = Math.max(a + 0.001, t - ecart / 2), grand = b - a > 0.5 ? 1 : 0, r1 = 32, r2 = 56;
    const d = b - a >= 0.999
      ? `M${point(r2, 0)} A${r2} ${r2} 0 1 1 ${point(r2, 0.4999)} A${r2} ${r2} 0 1 1 ${point(r2, 0)} M${point(r1, 0)} A${r1} ${r1} 0 1 0 ${point(r1, 0.4999)} A${r1} ${r1} 0 1 0 ${point(r1, 0)}Z`
      : `M${point(r2, a)} A${r2} ${r2} 0 ${grand} 1 ${point(r2, b)} L${point(r1, b)} A${r1} ${r1} 0 ${grand} 0 ${point(r1, a)}Z`;
    return `<path d="${d}" style="fill:${x.hex}"${tresClair(x.hex) ? ' class="gr-part-claire"' : tresFonce(x.hex) ? ' class="gr-part-foncee"' : ''} fill-rule="evenodd" data-part="${echapper(x.nom)}" data-n="${x.n}" tabindex="0" role="button" aria-label="${echapper(x.nom)} : ${x.n}"><title>${echapper(x.nom)} : ${x.n}</title></path>`;
  });
  // au centre : le total ; toucher une part y montre son nombre, son nom et son pourcentage (en gris clair)
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${echapper(label)}" data-centre="${centre}" data-unite="${echapper(unite)}">${chemins.join('')}
    <text x="60" y="61" text-anchor="middle" class="gr-anneau-nombre">${centre}</text><text x="60" y="73" text-anchor="middle" class="gr-anneau-unite">${echapper(unite)}</text><text x="60" y="84" text-anchor="middle" class="gr-anneau-pct" aria-live="polite"></text></svg>`;
}
function anneauZoom(familles, nbPieces, { label }) {
  return `<div class="gr-anneau-zoom"><div class="gr-anneau-vue" data-vue="">${anneauSimple(familles, nbPieces, 'pièces', label)}</div></div>`;
}

// Pages d'anneaux qui défilent de côté (Pauline, 6 décembre 2026) : 1. l'anneau général (familles ou types, un toucher zoome),
// 2. l'anneau détaillé (les N premières couleurs ou catégories, le reste dans « Autres ») ; petits points dessous pour la page affichée
const TEINTES_DETAIL = ['var(--framboise)', 'var(--wine)', 'var(--rose-doux)', 'var(--jaune-beurre)', 'var(--blush)'];
function detailAnneau(familles, max, { teintes = null, autres = 'var(--gr-autres)' } = {}) {
  const toutes = familles.flatMap((f) => f.nuances).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, 'fr'));
  const n = toutes.length > max ? max - 1 : max;   // garde une place pour « Autres »
  const parts = toutes.slice(0, n).map((x, i) => ({ ...x, hex: teintes ? teintes[i % teintes.length] : x.hex }));
  const reste = toutes.slice(n).reduce((t, x) => t + x.n, 0);
  if (reste) parts.push({ nom: 'Autres', n: reste, hex: autres });
  return parts;
}
function pagesAnneau(general, parts, nbPieces, label) {
  const detail = `<div class="gr-anneau-zoom"><div class="gr-anneau-vue" data-vue="detail">${anneauSimple(parts, nbPieces, 'pièces', label)}</div></div>`;
  return `<div class="gr-pages-anneau"><div class="gr-pages" tabindex="0" aria-label="Glisser pour voir le détail"><div class="gr-page">${general}</div><div class="gr-page">${detail}</div></div>
    <div class="gr-points" role="group" aria-label="Pages"><button type="button" class="gr-point" data-page="0" aria-current="true" aria-label="Vue générale"></button><button type="button" class="gr-point" data-page="1" aria-label="Vue détaillée"></button></div></div>`;
}

// Par occasion : anneau des occasions (part des pièces) ; toucher une occasion (part ou puce) montre en barres sa part des pièces possédées (rose) et sa part des ports (bleu).
// palette stricte : les six couleurs puis le noir, sans mélange (au-delà, on recommence)
const TEINTES_OCCASION = ['var(--framboise)', 'var(--wine)', 'var(--rose-doux)', 'var(--jaune-beurre)', 'var(--blush)', '#000'];
function anneauOccasions(occasions, nbPieces) {
  const parts = occasions.map((o, i) => ({ ...o, hex: TEINTES_OCCASION[i % TEINTES_OCCASION.length] }));
  return `<div class="gr-anneau-zoom">
    <div class="gr-anneau-vue" data-vue="">${anneauSimple(parts, nbPieces, 'pièces', 'Occasions du dressing')}</div>
    ${parts.map((o) => `<div class="gr-vue-barres" data-barres="${echapper(o.nom)}" hidden>${barresPossedePorte(o)}</div>`).join('')}</div>`;
}

// Possédé vs porté en barres, une ligne à la fois : une puce par ligne (ex. saison), seules les barres de la puce choisie s'affichent
const barresPossedePorte = (o) => {
  const max = Math.max(1, o.a, o.b);
  const barre = (nom, v, cls) => `<li><span class="gr-barre-nom">${nom}</span><span class="gr-barre-piste ${cls}"><i style="inline-size:${v ? Math.max(2, (v / max) * 100) : 0}%"></i></span><b>${v} %</b></li>`;
  return `<ul class="gr-barres">${barre('Possédé', o.a, 'gr-c-a')}${barre('Porté', o.b, 'gr-c-b')}</ul>`;
};
// mini anneau double (Par saison) : arc extérieur = part possédée, arc intérieur = part portée (en %)
const miniAnneau = (o) => {
  const arc = (r, v, couleur) => { const c = 2 * Math.PI * r; return `<circle cx="40" cy="40" r="${r}" fill="none" stroke="var(--sp-voile, #F8D8E6)" stroke-width="9"/><circle cx="40" cy="40" r="${r}" fill="none" stroke="${couleur}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(c * Math.min(100, v) / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/>`; };
  return `<div class="gr-mini-anneau"><svg viewBox="0 0 80 80" role="img" aria-label="Possédé ${o.a} %, porté ${o.b} %">${arc(34, o.a, 'var(--framboise)')}${arc(22, o.b, 'var(--gr-porte, var(--wine))')}</svg>
    <ul><li><i style="background:var(--framboise)"></i>Possédé <b>${o.a} %</b></li><li><i style="background:var(--gr-porte, var(--wine))"></i>Porté <b>${o.b} %</b></li></ul></div>`;
};
function choixBarres(lignes, defaut) {
  const choisi = lignes.some((l) => l.nom === defaut) ? defaut : lignes[0].nom;
  return `<div class="gr-choix-barres gr-vue-barres">
    <div class="gr-puces-anneau">${lignes.map((l) => `<button type="button" class="gr-puce-anneau"${TEINTES_SAISON[l.nom] ? ` data-teinte style="--teinte:${TEINTES_SAISON[l.nom]}"` : ''} data-choix="${echapper(l.nom)}" aria-pressed="${l.nom === choisi}">${echapper(l.nom)}</button>`).join('')}</div>
    ${lignes.map((l) => `<div data-ligne="${echapper(l.nom)}" ${l.nom === choisi ? '' : 'hidden'}>${miniAnneau(l)}</div>`).join('')}</div>`;
}
const saisonDuJour = () => ['Hiver', 'Hiver', 'Printemps', 'Printemps', 'Printemps', 'Été', 'Été', 'Été', 'Automne', 'Automne', 'Automne', 'Hiver'][new Date().getMonth()];

// Anneau d'utilisation : arc rose = % porté, repère à l'objectif (modifiable), % au centre (texte « objectif » retiré)
function anneauUtilisation(taux, objectif = REGLAGES.objectif) {
  const r = 46, c = 2 * Math.PI * r, a = (objectif / 100) * 2 * Math.PI;
  const x1 = 60 + 38 * Math.sin(a), y1 = 60 - 38 * Math.cos(a), x2 = 60 + 56 * Math.sin(a), y2 = 60 - 56 * Math.cos(a);
  return `<svg class="gr-anneau-utilisation" viewBox="0 0 120 120" role="meter" aria-valuenow="${taux}" aria-valuemin="0" aria-valuemax="100" aria-label="Utilisation sur un an">
    <circle cx="60" cy="60" r="${r}" class="gr-piste-anneau"/>
    <circle cx="60" cy="60" r="${r}" class="gr-arc-anneau" stroke-dasharray="${((taux / 100) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>
    <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="gr-repere-anneau"/>
    <text x="60" y="66" text-anchor="middle" class="gr-anneau-nombre">${taux} %</text></svg>`;
}

// Tuile avec icône et fond pastel
const tuile = (svg, titre, valeur, { icone, teinte = 'var(--accent)', sous = '' } = {}) => `<section class="gr-tuile gr-tuile-teinte" style="--t:${teinte}">
  <span class="gr-tuile-icone">${svg(icone)}</span><h2>${titre}</h2><b>${valeur}</b>${sous ? `<span>${sous}</span>` : ''}</section>`;
const tuiles = (...t) => `<div class="gr-tuiles">${t.join('')}</div>`;

// Rangée de vignettes qui défile de côté : photo (ou nom sur fond pastel), pastille avec le chiffre ; un toucher ouvre la fiche
const PASTELS = ['var(--accent)', 'var(--framboise-profond)', 'var(--rose-doux)', 'var(--blush)', 'var(--texte-2)', 'var(--jaune-beurre)'];
const pastel = (texte) => PASTELS[[...String(texte ?? '')].reduce((t, ch) => t + ch.charCodeAt(0), 0) % PASTELS.length];
async function rangee(items, photo) {
  const v = await Promise.all(items.map(async ({ o, badge }) => {
    const u = await photo(o.id);
    return `<li><button type="button" class="gr-vignette" data-ouvrir="${o.id}" aria-label="${echapper(o.intitule)} : ${echapper(badge)}">
      <span class="gr-vignette-photo" style="--t:${pastel(o.categorie)}">${u ? `<img src="${u}" alt="" loading="lazy">` : `<span>${echapper(o.intitule)}</span>`}</span>
      <b class="gr-vignette-badge">${echapper(badge)}</b><span class="gr-vignette-nom">${echapper(o.intitule)}</span></button></li>`;
  }));
  return `<ul class="gr-rangee">${v.join('')}</ul>`;
}

// Une barre coupée en parts (valeur : dressing, à vendre, vendu), montants dessous
function barreEmpilee(parts) {
  const total = parts.reduce((t, x) => t + x.valeur, 0) || 1;
  return `<div class="gr-empilee" role="img" aria-label="${parts.map((x) => `${x.nom} ${x.texte}`).join(', ')}">${parts.map((x) => `<i style="flex-grow:${x.valeur / total};--t:${x.teinte}"></i>`).join('')}</div>
    <ul class="gr-empilee-legende">${parts.map((x) => `<li><i class="gr-pastille" style="--c:${x.teinte}"></i><span>${x.nom}</span><b>${x.texte}</b></li>`).join('')}</ul>`;
}

// Catégories colorées par rôle (hauts, bas, chaussures, autres)
const ROLES_COULEUR = { haut: ['Hauts', 'var(--accent)'], bas: ['Bas', 'var(--framboise-profond)'], chaussures: ['Chaussures', 'var(--rose-doux)'], accessoire: ['Autres', 'var(--jaune-beurre)'] };


// Blocs repliables (Utilisation, Répartition, Argent) ; l'appareil se souvient de ceux qui sont ouverts (Utilisation ouvert au départ)
// Groupes de stats (Utilisation, Répartition, Argent) : un titre simple, toujours ouvert ; sur tablette les cartes se rangent côte à côte
// Groupe de stats sans titre (Pauline, 6 décembre 2026 : pas de titres comme « Utilisation ») ; le nom reste pour les lecteurs d'écran
const bloc = (cle, titre, contenu) => `<section class="gr-groupe-stats" data-bloc="${cle}" aria-label="${titre}"><div class="gr-groupe-corps">${contenu}</div></section>`;
// Les 12 derniers mois (AAAA-MM), le plus ancien d'abord
export const douzeMois = (auj) => Array.from({ length: 12 }, (_, i) => { const d = new Date(Number(auj.slice(0, 4)), Number(auj.slice(5, 7)) - 12 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
// Pièces portées par mois : un habit porté plusieurs fois le même jour ne compte qu'une fois
export function portsParMois(journal, auj, garde = () => true) {
  const vus = new Set(journal.filter((j) => j.date <= auj).flatMap((j) => (j.pieces ?? []).filter(garde).map((id) => j.date + '|' + id))), m = new Map();
  for (const x of vus) m.set(x.slice(0, 7), (m.get(x.slice(0, 7)) ?? 0) + 1);
  return douzeMois(auj).map((k) => ({ mois: k, n: m.get(k) ?? 0 }));
}
export const barresMois = (l, dire) => { const max = Math.max(1, ...l.map((x) => x.n)); return `<ol class="sp-semaines gr-mois-barres">${l.map((x, i) => `<li style="--h:${Math.round((x.n / max) * 100)}%"${i === 11 ? ' class="sp-courante"' : ''}><span class="sr">${new Date(x.mois + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} : ${dire(x.n)}</span><b aria-hidden="true">${x.n ? Math.round(x.n) : ''}</b><i></i><small aria-hidden="true">${new Date(x.mois + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'narrow' })}</small></li>`).join('')}</ol>`; };
const local = (t) => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const ilYa = (jours) => local(Date.now() - jours * 864e5);

// Tuiles d'action en tête des stats : un chiffre qui mène à la liste ou à la page concernée. Une tuile n'apparaît que s'il y a quelque chose à faire.
// « À trier » : pièces du dressing pas portées depuis 6 mois, seulement si je les avais déjà et que je note mes tenues depuis 6 mois.
function aFaire({ dressing, journal, photos, objets, tenues = [], svg }) {
  const fin = aujourdhui(), debut = ilYa(Math.round(REGLAGES.moisTrier * 30.4));
  const notes = journal.filter((j) => j.date <= fin).map((j) => j.date).sort();
  const recents = new Set(journal.filter((j) => j.date <= fin && j.date >= debut).flatMap((j) => j.pieces ?? []));
  const connue = (o) => (o.dateAchat ?? local(o.cree ?? Date.now()));
  const aTrier = notes[0] && notes[0] <= debut ? dressing.filter((o) => !pieceMaison(o) && !recents.has(o.id) && connue(o) <= debut) : [];
  const sansPhoto = dressing.filter((o) => !photos.has(o.id));
  const aPoster = objets.filter((o) => o.statut === 'À vendre');
  // pièces du dressing qui sont dans au moins une tenue enregistrée (hors Maison, comme les autres stats d'utilisation)
  const enTenue = new Set(tenues.flatMap((t) => t.pieces ?? []));
  const candidates = dressing.filter((o) => !pieceMaison(o));
  const avecTenue = candidates.filter((o) => enTenue.has(o.id)), sansTenue = candidates.filter((o) => !enTenue.has(o.id));
  const enPalette = candidates.filter(dansMaPalette), horsPalette = candidates.filter((o) => !dansMaPalette(o));
  const linge = auLinge(dressing);
  const lignes = [
    !notes.includes(fin) && { cle: 'jour', icone: 'jour', nom: 'Tenue du jour', n: 'À noter', teinte: 'var(--rose-doux)' },
    linge.length && { cle: 'linge', icone: 'linge', nom: 'Linge', n: linge.length, teinte: 'var(--blush)' },
    aTrier.length && { cle: 'trier', icone: 'filtre', nom: 'À trier', n: aTrier.length, teinte: 'var(--texte-2)' },
    candidates.length && { cle: 'tenue', icone: 'tenue', nom: 'Dans une tenue', n: `${avecTenue.length} / ${candidates.length}`, teinte: 'var(--rose-doux)' },
    candidates.length && { cle: 'palette', icone: 'etoile', nom: 'Dans ma palette', n: `${enPalette.length} / ${candidates.length}`, teinte: 'var(--jaune-beurre)' },
    aPoster.length && { cle: 'vinted', icone: 'vente', nom: 'À vendre', n: aPoster.length, teinte: 'var(--jaune-beurre)' },
    sansPhoto.length && { cle: 'photos', icone: 'photo', nom: 'Sans photo', n: sansPhoto.length, teinte: 'var(--framboise-profond)' },
  ].filter(Boolean);
  const listes = { trier: aTrier, photos: sansPhoto, tenue: sansTenue, avecTenue, palette: horsPalette, enPalette };
  // tuiles du quotidien (tenue du jour, linge) en haut ; celles du mois (à trier, à vendre, sans photo) plus bas
  const rangee = (ls) => ls.length ? `<div class="gr-tuiles gr-tuiles-liens">${ls.map((l) => `<button type="button" class="gr-tuile gr-tuile-teinte gr-tuile-lien" data-afaire="${l.cle}" style="--t:${l.teinte}">
    <span class="gr-tuile-icone">${svg(l.icone)}</span><h2>${l.nom}</h2><b>${l.n}</b></button>`).join('')}</div>` : '';
  const jour = ['jour', 'linge'];
  return { jour: rangee(lignes.filter((l) => jour.includes(l.cle))), mois: rangee(lignes.filter((l) => !jour.includes(l.cle))), listes };
}

// Liste des pièces d'une ligne « À faire » ; toucher une pièce ouvre sa fiche
async function ouvrirListe(titre, pieces, { svg, objets, photo, suite = null, entete = '', vendre = null }) {
  const dlg = preparerFenetre('gr-dlg-afaire');
  dlg.setAttribute('aria-labelledby', 'gr-titre-afaire');
  const ligne = async (o) => { const u = await photo(o.id); return `<li${vendre ? ' class="gr-trier"' : ''}><button type="button" class="gr-ligne" data-id="${o.id}">
    <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
    <span class="gr-infos"><b>${echapper(o.intitule)}</b><span>${[o.marque, o.categorie].filter(Boolean).map(echapper).join(' · ')}</span></span></button>${vendre ? `<button type="button" class="gr-icone gr-icone-discrete" data-vendre="${o.id}" aria-label="Mettre à vendre : ${echapper(o.intitule)}">${svg('vente')}</button>` : ''}</li>`; };
  const trier = (l) => [...l].sort((a, b) => (a.categorie ?? '').localeCompare(b.categorie ?? '', 'fr') || (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
  const triees = trier(pieces);
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="gr-titre-afaire">${titre}</h1><b class="gr-compte">${pieces.length}</b>
    <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${entete}<ul class="gr-liste">${(await Promise.all(triees.map(ligne))).join('')}</ul>
    ${suite ? `<h2 class="gr-titre-liste">${suite.titre}<b class="gr-compte">${suite.pieces.length}</b></h2><ul class="gr-liste">${(await Promise.all(trier(suite.pieces).map(ligne))).join('')}</ul>` : ''}</div>`;
  dlg.addEventListener('click', async (e) => {
    const v = e.target.closest('[data-vendre]');
    if (v) {   // la pièce part dans « À vendre » et quitte la liste ; la flèche du message la remet
      const o = objets.find((x) => x.id === v.dataset.vendre), li = v.closest('li'), compte = dlg.querySelector('.gr-compte'),
              suivant = li.nextElementSibling, liste = li.parentElement, compter = () => { compte.textContent = dlg.querySelectorAll('.gr-trier').length; };
      li.remove(); compter(); await vendre(o, () => { liste.insertBefore(li, suivant?.isConnected ? suivant : null); compter(); });
      if (!dlg.querySelector('.gr-trier')) dlg.close();
      return;
    }
    const b = e.target.closest('[data-id]'); if (!b) return;
    const o = objets.find((x) => x.id === b.dataset.id); dlg.close();
    ouvrirFicheObjet({ svg, objets, vignette: (x) => photo(x.id) }, o, { apres() {}, supprime() {} });
  });
  dlg.showModal();
}

export async function afficherStats(conteneur, svg) {
  conteneur.innerHTML = `<div class="gr gr-stats"><div class="gr" id="gr-stats"></div><section class="gr-stat gr-marques" id="gr-marques"></section></div>`;
  const ecran = conteneur.querySelector('#gr-stats');
  // les marques sont une carte de Stats (plus d'onglet Marques)
  import('./marques.js').then((m) => m.afficherMarques(conteneur.querySelector('#gr-marques'), svg));
  const { photo, vider } = cachePhotos();
  let listesAFaire = {}, objetsCourants = [];
  ecran.addEventListener('click', (e) => {
    const a = e.target.closest('[data-afaire]'); if (!a) return;
    const cle = a.dataset.afaire;
    if (cle === 'jour') ouvrirTenueDuJour(svg);
    else if (cle === 'vinted') location.hash = '#/garde-robe/vente';
    else if (cle === 'linge') ouvrirLinge({ svg, photo });
    else if (cle === 'palette') ouvrirListe('Hors de ma palette', listesAFaire.palette ?? [], { svg, objets: objetsCourants, photo, entete: htmlPalettes(), suite: { titre: 'Dans ma palette', pieces: listesAFaire.enPalette ?? [] } });
    else if (cle === 'tenue') ouvrirListe('Sans tenue', listesAFaire.tenue ?? [], { svg, objets: objetsCourants, photo, suite: { titre: 'Dans une tenue', pieces: listesAFaire.avecTenue ?? [] } });
    else ouvrirListe(cle === 'trier' ? 'À trier' : 'Sans photo', listesAFaire[cle] ?? [], { svg, objets: objetsCourants, photo, vendre: cle === 'trier' ? async (o, remettre) => {
      const { enregistrerObjet, tousLesObjets } = await import('./donnees.js'), relire = async () => (await tousLesObjets()).find((x) => x.id === o.id) ?? o, avant = o.statut;
      await enregistrerObjet({ ...await relire(), statut: 'À vendre', modifie: Date.now() });
      annulable(`${o.intitule} : à vendre`, svg, async () => { await enregistrerObjet({ ...await relire(), statut: avant, modifie: Date.now() }); remettre(); window.dispatchEvent(new Event('gr-synchronise')); });
    } : null });
  });
  async function dessiner() {
    vider();
    const { COULEURS, FAMILLES, familleDe, SAISONS, OCCASIONS } = await import('./listes.js');
    const [objets, journal, listeTenues] = await Promise.all([objetsVisibles(), journalVisible(), tenuesVisibles()]);
    const photos = new Set(await clesPhotos());
    const dressingVu = objets.filter((o) => ['Dressing', 'À rajuster'].includes(o.statut));
    const afaire = aFaire({ dressing: dressingVu, journal, photos, objets, tenues: listeTenues, svg });
    listesAFaire = afaire.listes; objetsCourants = objets;
    // Comme les statistiques Notion (Pauline, 6 décembre 2026 : « sers-toi de Notion ») : vêtements seulement,
    // et « dressing » = groupe En cours de Notion, donc Dressing + À rajuster
    const dressing = objets.filter((o) => (o.type ?? 'Vêtement') === 'Vêtement' && ['Dressing', 'À rajuster'].includes(o.statut));
    // Couleurs et saisons : Notion écarte les pièces liées à l'occasion Maison
    const horsMaisonNotion = dressing.filter((o) => !(o.occasions ?? []).some((x) => HORS_STATS.occasions.has(x)));
    const ports = compterPorts(journal);
    const ilYaUnAn = ilYa(365);
    const portsAn = compterPorts(journal, ilYaUnAn);
    // jours notés sur l'année : dit sur combien de jours le taux d'utilisation repose
    const joursNotes = new Set(journal.filter((j) => j.date <= aujourdhui() && j.date >= ilYaUnAn && j.pieces?.length).map((j) => j.date)).size;
    const horsMaison = dressing.filter((o) => !pieceMaison(o));
    const utilisees = horsMaison.filter((o) => portsAn.get(o.id)).length;
    const taux = horsMaison.length ? Math.round((utilisees / horsMaison.length) * 100) : 0;
    const avecPrix = dressing.filter((o) => o.prix != null);
    const valeur = avecPrix.reduce((t, o) => t + o.prix, 0);
    const portsPayes = avecPrix.reduce((t, o) => t + (ports.get(o.id) ?? 0), 0);
    const parPorts = dressing.map((o) => ({ o, n: ports.get(o.id) ?? 0 }));
    const plus = parPorts.filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
    const moins = parPorts.filter((x) => !pieceMaison(x.o)).sort((a, b) => a.n - b.n || (a.o.intitule ?? '').localeCompare(b.o.intitule ?? '', 'fr')).slice(0, 5);
    const cout = avecPrix.filter((o) => ports.get(o.id)).map((o) => ({ o, c: o.prix / ports.get(o.id) })).sort((a, b) => b.c - a.c).slice(0, 5);
    const compte = (cle, liste = dressing) => { const m = new Map(); for (const o of liste) for (const v of [].concat(o[cle] ?? [])) if (v) m.set(v, (m.get(v) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    // couleurs vraiment portées : chaque port compte pour chaque couleur de la pièce
    const parFamille = new Map(); for (const o of horsMaisonNotion) { const n = ports.get(o.id) ?? 0; if (n) for (const fa of new Set((o.couleurs ?? []).map(familleDe))) parFamille.set(fa, (parFamille.get(fa) ?? 0) + n); }
    const portees = [...parFamille].filter(([nom]) => FAMILLES[nom]).map(([nom, n]) => ({ nom, n, hex: FAMILLES[nom], nuances: [] })).sort((a, b) => b.n - a.n);
    const mois = portsParMois(journal, aujourdhui());
    const { tousLesObjets } = await import('./donnees.js'), achats = achatsDesSpheres(await tousLesObjets()).filter((x) => x.categorie === 'Vêtements'), depense = douzeMois(aujourdhui()).map((k) => ({ mois: k, n: achats.filter((x) => x.date.startsWith(k)).reduce((t, x) => t + x.montant, 0) }));
    const cats = compte('categorie'), coul = compte('couleurs', horsMaisonNotion);
    // couleurs : familles (avec leurs nuances), de la plus présente à la moins présente
    const familles = Object.entries(FAMILLES).map(([nom, hex]) => {
      const nuances = coul.filter(([c]) => familleDe(c) === nom).map(([c, n]) => ({ nom: c, hex: COULEURS[c] ?? hex, n }));
      return { nom, hex, n: nuances.reduce((t, x) => t + x.n, 0), nuances };
    }).filter((f) => f.n).sort((a, b) => b.n - a.n);
    // repris des statistiques Notion : saisons, occasions (possédé / porté), dressing gardé / sorti, aspect financier
    const totalOcc = dressing.reduce((t, o) => t + (o.occasions?.length ?? 0), 0);
    const portsOcc = new Map(); let totalPortsOcc = 0;
    for (const o of dressing) for (const oc of o.occasions ?? []) { const n = ports.get(o.id) ?? 0; portsOcc.set(oc, (portsOcc.get(oc) ?? 0) + n); totalPortsOcc += n; }
    const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);
    // saisons : part des pièces possédées vs part des ports, comme les occasions
    const totalSai = horsMaisonNotion.reduce((t, o) => t + (o.saisons?.length ?? 0), 0);
    const portsSai = new Map(); let totalPortsSai = 0;
    for (const o of horsMaisonNotion) for (const sa of o.saisons ?? []) { const n = ports.get(o.id) ?? 0; portsSai.set(sa, (portsSai.get(sa) ?? 0) + n); totalPortsSai += n; }
    const saisons = SAISONS.map((sa) => ({ nom: sa, a: pct(horsMaisonNotion.filter((o) => o.saisons?.includes(sa)).length, totalSai), b: pct(portsSai.get(sa) ?? 0, totalPortsSai) })).filter((x) => x.a || x.b);
    const occasions = OCCASIONS.map((oc) => ({ nom: oc, n: dressing.filter((o) => o.occasions?.includes(oc)).length, a: pct(dressing.filter((o) => o.occasions?.includes(oc)).length, totalOcc), b: pct(portsOcc.get(oc) ?? 0, totalPortsOcc) })).filter((x) => x.n || x.b);
    const vetements = objets.filter((o) => (o.type ?? 'Vêtement') === 'Vêtement');
    const gardes = vetements.filter((o) => ['Dressing', 'À rajuster'].includes(o.statut)).length;
    const sortis = vetements.filter((o) => ['À vendre', 'Vinted', 'Vendu', 'Jeté'].includes(o.statut)).length;
    const somme = (statuts) => objets.filter((o) => statuts.includes(o.statut) && o.prix != null).reduce((t, o) => t + o.prix, 0);
    const nombre = (statuts) => objets.filter((o) => statuts.includes(o.statut)).length;
    const pieces = (n) => `${n} pièce${n > 1 ? 's' : ''}`;
    const valeurs = [['Dressing', ['Dressing', 'À rajuster']], ['À vendre', ['À vendre', 'Vinted']], ['Vendu', ['Vendu']]]
      .map(([nom, st]) => ({ nom, valeur: somme(st), n: nombre(st) })).filter((x) => x.valeur)
      .map((x) => ({ ...x, texte: `${pieces(x.n)} · ${euros(x.valeur)}` }));
    const cheres = [...avecPrix].sort((a, b) => b.prix - a.prix).slice(0, 5);
    const carte = (titre, contenu) => `<section class="gr-stat"><h2>${titre}</h2>${contenu}</section>`;

    const nb = (n) => `${n}×`;
    const rangees = {
      plus: plus.length ? await rangee(plus.map((x) => ({ o: x.o, badge: nb(x.n) })), photo) : '',
      moins: moins.length ? await rangee(moins.map((x) => ({ o: x.o, badge: nb(x.n) })), photo) : '',
      cout: cout.length ? await rangee(cout.map((x) => ({ o: x.o, badge: euros(x.c) })), photo) : '',
      cheres: cheres.length ? await rangee(cheres.map((o) => ({ o, badge: euros(o.prix) })), photo) : '',
    };
    // anneau des catégories : au centre les types (Hauts, Bas…), autour leurs catégories en nuances de la même teinte
    const typesAnneau = Object.entries(ROLES_COULEUR).map(([r, [nom, hex]]) => {
      const nuances = cats.filter(([c]) => role(c) === r).map(([c, n], i) => ({ nom: c, n, hex }));   // même couleur que le type (palette stricte, pas de nuance inventée)
      return { nom, hex, n: nuances.reduce((t, x) => t + x.n, 0), nuances };
    }).filter((f) => f.n);
    const teinteValeur = { 'Dressing': 'var(--accent)', 'À vendre': 'var(--jaune-beurre)', 'Vendu': 'var(--rose-doux)' };
    // Rangé par fréquence d'usage (Pauline, 6 décembre 2026) : chaque jour, chaque semaine, chaque mois, chaque année
    const anneauCat = cats.length ? carte('Par catégorie', pagesAnneau(anneauZoom(typesAnneau, dressing.filter((o) => o.categorie).length, { label: 'Types du dressing' }), detailAnneau(typesAnneau, 6, { teintes: TEINTES_DETAIL }), dressing.filter((o) => o.categorie).length, 'Catégories du dressing')) : '';
    const anneauCoul = familles.length ? carte('Par couleur', pagesAnneau(anneauZoom(familles, dressing.filter((o) => o.couleurs?.length).length, { label: 'Couleurs du dressing' }), detailAnneau(familles, 11, { autres: '#A7A0A3' }), dressing.filter((o) => o.couleurs?.length).length, 'Couleurs précises du dressing')) : '';
    ecran.innerHTML = `
      ${bloc('jour', 'Chaque jour', afaire.jour)}
      ${bloc('semaine', 'Chaque semaine', `
        ${rangees.plus ? carte('Les plus portées', rangees.plus) : ''}
        ${rangees.moins ? carte('Les moins portées', rangees.moins) : ''}
        ${occasions.length ? carte('Par occasion', anneauOccasions(occasions, dressing.filter((o) => o.occasions?.length).length)) : ''}`)}
      ${bloc('mois', 'Chaque mois', `
        ${afaire.mois}
        ${tuiles(tuile(svg, 'Valeur du dressing', euros(valeur), { icone: 'vente', teinte: 'var(--jaune-beurre)', sous: pieces(dressing.length) }), tuile(svg, 'Coût par utilisation', portsPayes ? euros(valeur / portsPayes) : '—', { icone: 'tag', teinte: 'var(--framboise-profond)' }))}
        ${saisons.length ? carte('Par saison', choixBarres(saisons, saisonDuJour())) : ''}
        ${valeurs.length ? carte('Valeur', barreEmpilee(valeurs.map((x) => ({ ...x, teinte: teinteValeur[x.nom] })))) : ''}
        ${mois.some((x) => x.n) ? carte('Pièces portées par mois', barresMois(mois, (n) => `${n} port${n > 1 ? 's' : ''}`)) : ''}
        ${depense.some((x) => x.n) ? carte('Dépensé en vêtements par mois', barresMois(depense, euros)) : ''}
        ${rangees.cout ? carte('Coût par utilisation le plus haut', rangees.cout) : ''}`)}
      ${bloc('annee', 'Chaque année', `
        <section class="gr-stat gr-utilisation">${anneauUtilisation(taux)}
          <div><h2>Utilisation sur un an</h2><b>${utilisees} sur ${horsMaison.length}</b><span>pièces portées · ${joursNotes} jour${joursNotes > 1 ? 's' : ''} noté${joursNotes > 1 ? 's' : ''}</span></div></section>
        ${tuiles(tuile(svg, 'Au dressing', dressing.length, { icone: 'garderobe', teinte: 'var(--accent)' }), tuile(svg, 'Gardés', `${pct(gardes, gardes + sortis)} %`, { icone: 'dressing', teinte: 'var(--rose-doux)', sous: `${sortis} sorti${sortis > 1 ? 's' : ''}` }), tuile(svg, 'Prix moyen', avecPrix.length ? euros(valeur / avecPrix.length) : '—', { icone: 'boutique', teinte: 'var(--blush)' }))}
        ${anneauCat}${anneauCoul}${portees.length ? carte('Couleurs portées', `<div class="gr-anneau-zoom"><div class="gr-anneau-vue">${anneauSimple(portees, portees.reduce((t, x) => t + x.n, 0), 'ports', 'Couleurs portées')}</div></div>`) : ''}
        ${rangees.cheres ? carte('Les plus chères', rangees.cheres) : ''}`)}`;
  }
  ecran.addEventListener('click', (e) => {
    const v = e.target.closest('[data-ouvrir]'); if (!v) return;
    const o = objetsCourants.find((x) => x.id === v.dataset.ouvrir);
    if (o) ouvrirFicheObjet({ svg, objets: objetsCourants, vignette: (x) => photo(x.id) }, o, { apres() {}, supprime() {} });
  });
  // Par saison : une puce choisit la saison dont on voit les barres
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-choix-barres [data-choix]'); if (!b) return;
    const zone = b.closest('.gr-choix-barres');
    zone.querySelectorAll('[data-choix]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    zone.querySelectorAll('[data-ligne]').forEach((x) => { x.hidden = x.dataset.ligne !== b.dataset.choix; });
  });
  // Anneaux : toucher une part la met en avant et montre au centre son nombre, son nom et son pourcentage ; la retoucher revient au total.
  // Par occasion, ses barres possédé / porté apparaissent dessous.
  const choisirPart = (part) => {
    const svgA = part.closest('svg'), zone = part.closest('.gr-anneau-zoom');
    const actif = !part.classList.contains('gr-choisie');
    svgA.querySelectorAll('path[data-part]').forEach((p) => { p.classList.toggle('gr-choisie', actif && p === part); p.classList.toggle('gr-pale', actif && p !== part); });
    const total = +svgA.dataset.centre || 1, n = +part.dataset.n;
    svgA.querySelector('.gr-anneau-nombre').textContent = actif ? n : svgA.dataset.centre;
    svgA.querySelector('.gr-anneau-unite').textContent = actif ? part.dataset.part : svgA.dataset.unite;
    svgA.querySelector('.gr-anneau-pct').textContent = actif ? `${Math.round((n / total) * 100)} %` : '';
    zone.querySelectorAll('[data-barres]').forEach((b) => { b.hidden = !(actif && b.dataset.barres === part.dataset.part); });
  };
  ecran.addEventListener('click', (e) => { const part = e.target.closest('.gr-anneau-vue path[data-part]'); if (part) choisirPart(part); });
  ecran.addEventListener('keydown', (e) => { const part = e.target.closest?.('.gr-anneau-vue path[data-part]'); if (part && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choisirPart(part); } });
  // pages d'anneaux : les points suivent le défilement ; toucher un point fait défiler
  ecran.addEventListener('scroll', (e) => {
    const pages = e.target.closest?.('.gr-pages'); if (!pages) return;
    const i = Math.round(pages.scrollLeft / pages.clientWidth);
    pages.parentElement.querySelectorAll('.gr-point').forEach((p) => p.setAttribute('aria-current', String(+p.dataset.page === i)));
  }, true);
  ecran.addEventListener('click', (e) => {
    const p = e.target.closest('.gr-point'); if (!p) return;
    const pages = p.closest('.gr-pages-anneau').querySelector('.gr-pages');
    pages.scrollTo({ left: +p.dataset.page * pages.clientWidth, behavior: 'smooth' });
  });
  // se redessine après une Tenue du jour ou une synchronisation
  let attente = null;
  const plusTard = () => { if (!ecran.isConnected) return arreter(); clearTimeout(attente); attente = setTimeout(dessiner, 150); };
  const arreter = () => { window.removeEventListener('gr-modifie', plusTard); window.removeEventListener('gr-synchronise', plusTard); };
  window.addEventListener('gr-modifie', plusTard);
  window.addEventListener('gr-synchronise', plusTard);
  // reprise du Journal des tenues de Notion (une fois par jour et par pièce ; sans effet ensuite)
  await dessiner();
}
