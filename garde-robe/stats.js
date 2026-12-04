// Garde-robe › Stats, calculées à partir du journal des tenues (bouton « Tenue du jour » du Dressing).
import { echapper } from './commun.js';
import { objetsVisibles, journalVisible, tenuesVisibles, clesPhotos } from './donnees.js';
import { preparerFenetre } from './commun.js';
import { pieceMaison, role, REGLAGES } from './listes.js';
import { ouvrirFicheObjet } from './fiche-objet.js';
import { aujourdhui, ouvrirTenueDuJour } from './tenue-du-jour.js';
import { cachePhotos } from './pieces.js';


const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n < 100 ? 2 : 0 });

// Compte les ports de chaque pièce (journal jusqu'à aujourd'hui ; « depuis » limite à une date)
function compterPorts(journal, depuis = '') {
  const n = new Map(); const fin = aujourdhui();
  for (const j of journal) if (j.date <= fin && j.date >= depuis) for (const id of j.pieces ?? []) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
}

// Anneau des couleurs : familles à l'intérieur (Rose, Vert…), leurs nuances à l'extérieur, dans le même ordre.
// Chaque part est une couronne pleine avec un fin contour (le blanc reste visible) et un petit espace entre les parts.
function anneau(familles, nbPieces, { label = 'Répartition des couleurs du dressing', unite = 'pièces' } = {}) {
  const total = familles.reduce((t, f) => t + f.n, 0);
  const C = 60, ecart = familles.length > 1 ? 0.012 : 0;   // espace entre parts (en tours)
  const point = (r, t) => [C + r * Math.sin(t * 2 * Math.PI), C - r * Math.cos(t * 2 * Math.PI)].map((v) => v.toFixed(2)).join(' ');
  const part = (r1, r2, t0, t1, hex, titre, famille) => {
    const a = t0 + ecart / 2, b = Math.max(a + 0.001, t1 - ecart / 2), grand = b - a > 0.5 ? 1 : 0;
    const d = b - a >= 0.999
      ? `M${point(r2, 0)} A${r2} ${r2} 0 1 1 ${point(r2, 0.4999)} A${r2} ${r2} 0 1 1 ${point(r2, 0)} M${point(r1, 0)} A${r1} ${r1} 0 1 0 ${point(r1, 0.4999)} A${r1} ${r1} 0 1 0 ${point(r1, 0)}Z`
      : `M${point(r2, a)} A${r2} ${r2} 0 ${grand} 1 ${point(r2, b)} L${point(r1, b)} A${r1} ${r1} 0 ${grand} 0 ${point(r1, a)}Z`;
    return `<path d="${d}" style="fill:${hex}" fill-rule="evenodd" data-famille="${echapper(famille)}"><title>${echapper(titre)}</title></path>`;
  };
  let t = 0; const parts = [];
  for (const f of familles) {
    const t0 = t; parts.push(part(26, 40, t0, t0 + f.n / total, f.hex, `${f.nom} : ${f.n}`, f.nom));
    for (const n of f.nuances) { parts.push(part(43, 56, t, t + n.n / total, n.hex, `${n.nom} : ${n.n}`, f.nom)); t += n.n / total; }
  }
  const pc = (n) => `${Math.round((n / total) * 100)} %`;
  return `<div class="gr-anneau">
    <svg viewBox="0 0 120 120" role="img" aria-label="${label}">${parts.join('')}
      <text x="60" y="59" text-anchor="middle" class="gr-anneau-nombre">${nbPieces}</text><text x="60" y="71" text-anchor="middle" class="gr-anneau-unite">${unite}</text></svg>
    <ul class="gr-legende">${familles.map((f) => `<li><button type="button" class="gr-legende-famille" data-famille="${echapper(f.nom)}" aria-pressed="false">
      <i class="gr-pastille" style="--c:${f.hex}"></i><b>${echapper(f.nom)}</b><span>${pc(f.n)}</span></button>
      <span class="gr-legende-nuances">${f.nuances.map((n) => `<span><i class="gr-pastille" style="--c:${n.hex}"></i>${echapper(n.nom)} ${n.n}</span>`).join('')}</span></li>`).join('')}</ul>
  </div>`;
}

// Date lisible : Aujourd'hui, Hier, Demain, sinon « jeu. 3 déc. »
function quand(iso) {
  const j = aujourdhui(), d = new Date(iso + 'T12:00'), ecart = Math.round((d - new Date(j + 'T12:00')) / 864e5);
  if (ecart === 0) return 'Aujourd’hui'; if (ecart === -1) return 'Hier'; if (ecart === 1) return 'Demain';
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

// Liste en barres (une seule teinte, longueur = valeur ; valeur écrite à droite)
function barres(lignes, max) {
  return `<ul class="gr-barres">${lignes.map((l) => `<li><span class="gr-barre-nom">${l.pastille ? `<i class="gr-pastille" style="--c:${l.pastille}"></i>` : ''}${echapper(l.nom)}</span>
    <span class="gr-barre-piste"><i style="inline-size:${max ? Math.max(2, (l.valeur / max) * 100) : 0}%${l.teinte ? `;background:${l.teinte}` : ''}"></i></span><b>${echapper(l.texte ?? l.valeur)}</b></li>`).join('')}</ul>`;
}

// Deux barres par ligne (ex. part des pièces possédées / part des ports pour chaque occasion), en %
function barresDoubles(lignes, legende) {
  const max = Math.max(1, ...lignes.flatMap((l) => [l.a, l.b]));
  const piste = (v, cls) => `<span class="gr-barre-piste ${cls}"><i style="inline-size:${v ? Math.max(2, (v / max) * 100) : 0}%"></i></span>`;
  return `<p class="gr-legende-double"><span><i class="gr-pastille gr-c-a"></i>${legende[0]}</span><span><i class="gr-pastille gr-c-b"></i>${legende[1]}</span></p>
    <ul class="gr-barres gr-barres-doubles">${lignes.map((l) => `<li><span class="gr-barre-nom">${echapper(l.nom)}</span>
      <span class="gr-pistes">${piste(l.a, 'gr-c-a')}${piste(l.b, 'gr-c-b')}</span><b>${l.a} %<br>${l.b} %</b></li>`).join('')}</ul>`;
}

// ---- Composants visuels ----
// Par couleur : anneau des couleurs globales (familles) ; toucher une famille (part ou puce) montre l'anneau de ses couleurs précises.
// Pas de légende détaillée : seulement des puces cliquables (‹ pour revenir ; dans une famille, une puce met sa couleur en avant).
function anneauSimple(parts, centre, unite, label) {
  const total = parts.reduce((t, x) => t + x.n, 0) || 1;
  const C = 60, ecart = parts.length > 1 ? 0.012 : 0;
  const point = (r, t) => [C + r * Math.sin(t * 2 * Math.PI), C - r * Math.cos(t * 2 * Math.PI)].map((v) => v.toFixed(2)).join(' ');
  let t = 0;
  const chemins = parts.map((x) => {
    const t0 = t; t += x.n / total;
    const a = t0 + ecart / 2, b = Math.max(a + 0.001, t - ecart / 2), grand = b - a > 0.5 ? 1 : 0, r1 = 32, r2 = 56;
    const d = b - a >= 0.999
      ? `M${point(r2, 0)} A${r2} ${r2} 0 1 1 ${point(r2, 0.4999)} A${r2} ${r2} 0 1 1 ${point(r2, 0)} M${point(r1, 0)} A${r1} ${r1} 0 1 0 ${point(r1, 0.4999)} A${r1} ${r1} 0 1 0 ${point(r1, 0)}Z`
      : `M${point(r2, a)} A${r2} ${r2} 0 ${grand} 1 ${point(r2, b)} L${point(r1, b)} A${r1} ${r1} 0 ${grand} 0 ${point(r1, a)}Z`;
    return `<path d="${d}" style="fill:${x.hex}" fill-rule="evenodd" data-part="${echapper(x.nom)}"><title>${echapper(x.nom)} : ${x.n}</title></path>`;
  });
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${echapper(label)}">${chemins.join('')}
    <text x="60" y="61" text-anchor="middle" class="gr-anneau-nombre">${centre}</text><text x="60" y="73" text-anchor="middle" class="gr-anneau-unite">${echapper(unite)}</text></svg>`;
}
function anneauCouleurs(familles, nbPieces) {
  const puce = (x, attr) => `<button type="button" class="gr-puce-anneau" ${attr} aria-pressed="false"><i class="gr-pastille" style="--c:${x.hex}"></i>${echapper(x.nom)}</button>`;
  return `<div class="gr-anneau-couleurs">
    <div class="gr-anneau-vue" data-vue="">${anneauSimple(familles, nbPieces, 'pièces', 'Couleurs du dressing')}
      <div class="gr-puces-anneau">${familles.map((f) => puce(f, `data-zoom="${echapper(f.nom)}"`)).join('')}</div></div>
    ${familles.map((f) => `<div class="gr-anneau-vue" data-vue="${echapper(f.nom)}" hidden>${anneauSimple(f.nuances, f.n, f.nom, `Couleurs précises : ${f.nom}`)}
      <div class="gr-puces-anneau"><button type="button" class="gr-puce-anneau" data-zoom="" aria-label="Toutes les couleurs">‹</button>${f.nuances.map((n) => puce(n, `data-nuance="${echapper(n.nom)}"`)).join('')}</div></div>`).join('')}
  </div>`;
}

// Anneau d'utilisation : arc rose = % porté, repère à l'objectif (85 % au départ, modifiable), % au centre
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
const PASTELS = ['var(--accent)', 'var(--bleu)', 'var(--menthe)', 'var(--peche)', 'var(--lavande)', 'var(--jaune)'];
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
const ROLES_COULEUR = { haut: ['Hauts', 'var(--accent)'], bas: ['Bas', 'var(--bleu)'], chaussures: ['Chaussures', 'var(--peche)'], accessoire: ['Autres', 'var(--lavande)'] };


// Blocs repliables (Utilisation, Répartition, Argent) ; l'appareil se souvient de ceux qui sont ouverts (Utilisation ouvert au départ)
// Groupes de stats (Utilisation, Répartition, Argent) : un titre simple, toujours ouvert ; sur tablette les cartes se rangent côte à côte
const bloc = (cle, titre, contenu) => `<section class="gr-groupe-stats" data-bloc="${cle}"><h2 class="gr-titre-groupe">${titre}</h2><div class="gr-groupe-corps">${contenu}</div></section>`;
const ilYa = (jours) => new Date(Date.now() - jours * 864e5).toISOString().slice(0, 10);

// Tuiles d'action en tête des stats : un chiffre qui mène à la liste ou à la page concernée. Une tuile n'apparaît que s'il y a quelque chose à faire.
// « À trier » : pièces du dressing pas portées depuis 6 mois, seulement si je les avais déjà et que je note mes tenues depuis 6 mois.
function aFaire({ dressing, journal, photos, objets, svg }) {
  const fin = aujourdhui(), debut = ilYa(Math.round(REGLAGES.moisTrier * 30.4));
  const notes = journal.filter((j) => j.date <= fin).map((j) => j.date).sort();
  const recents = new Set(journal.filter((j) => j.date <= fin && j.date >= debut).flatMap((j) => j.pieces ?? []));
  const connue = (o) => (o.dateAchat ?? new Date(o.cree ?? Date.now()).toISOString().slice(0, 10));
  const aTrier = notes[0] && notes[0] <= debut ? dressing.filter((o) => !pieceMaison(o) && !recents.has(o.id) && connue(o) <= debut) : [];
  const sansPhoto = dressing.filter((o) => !photos.has(o.id));
  const aPoster = objets.filter((o) => o.statut === 'À vendre');
  const lignes = [
    !notes.includes(fin) && { cle: 'jour', icone: 'jour', nom: 'Tenue du jour', n: 'À noter', teinte: 'var(--menthe)' },
    aTrier.length && { cle: 'trier', icone: 'filtre', nom: 'À trier', n: aTrier.length, teinte: 'var(--lavande)' },
    aPoster.length && { cle: 'vinted', icone: 'vente', nom: 'À vendre', n: aPoster.length, teinte: 'var(--jaune)' },
    sansPhoto.length && { cle: 'photos', icone: 'photo', nom: 'Sans photo', n: sansPhoto.length, teinte: 'var(--bleu)' },
  ].filter(Boolean);
  const listes = { trier: aTrier, photos: sansPhoto };
  const html = lignes.length ? `<div class="gr-tuiles gr-tuiles-liens">${lignes.map((l) => `<button type="button" class="gr-tuile gr-tuile-teinte gr-tuile-lien" data-afaire="${l.cle}" style="--t:${l.teinte}">
    <span class="gr-tuile-icone">${svg(l.icone)}</span><h2>${l.nom}</h2><b>${l.n}</b></button>`).join('')}</div>` : '';
  return { html, listes };
}

// Liste des pièces d'une ligne « À faire » ; toucher une pièce ouvre sa fiche
async function ouvrirListe(titre, pieces, { svg, objets, photo }) {
  const dlg = preparerFenetre('gr-dlg-afaire');
  dlg.setAttribute('aria-labelledby', 'gr-titre-afaire');
  const ligne = async (o) => { const u = await photo(o.id); return `<li><button type="button" class="gr-ligne" data-id="${o.id}">
    <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
    <span class="gr-infos"><b>${echapper(o.intitule)}</b><span>${[o.marque, o.categorie].filter(Boolean).map(echapper).join(' · ')}</span></span></button></li>`; };
  const triees = [...pieces].sort((a, b) => (a.categorie ?? '').localeCompare(b.categorie ?? '', 'fr') || (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="gr-titre-afaire">${titre}</h1><b class="gr-compte">${pieces.length}</b>
    <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <ul class="gr-liste">${(await Promise.all(triees.map(ligne))).join('')}</ul></div>`;
  dlg.addEventListener('click', (e) => {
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
  // Journal : les tenues du jour notées (et prévues), de la plus récente à la plus ancienne ; un toucher rouvre la fenêtre
  async function journalHtml(journal, parId, tenues) {
    const fin = aujourdhui();
    const prevues = journal.filter((j) => j.date > fin).sort((a, b) => a.date.localeCompare(b.date));
    const passees = journal.filter((j) => j.date <= fin).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
    const ligne = async (j) => {
      const pieces = (j.pieces ?? []).map((id) => parId.get(id)).filter(Boolean);
      const ronds = await Promise.all(pieces.slice(0, 5).map(async (p) => { const u = await photo(p.id); return `<span class="gr-rond">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>`; }));
      const nom = tenues.get(j.tenue)?.intitule;
      return `<li><button type="button" class="gr-ligne gr-ligne-jour" data-date="${j.date}">
        <span class="gr-infos"><b>${quand(j.date)}</b><span>${[nom, `${pieces.length} pièce${pieces.length > 1 ? 's' : ''}`].filter(Boolean).map(echapper).join(' · ')}</span></span>
        <span class="gr-ronds">${ronds.join('')}${pieces.length > 5 ? `<span class="gr-rond gr-rond-plus">+${pieces.length - 5}</span>` : ''}</span></button></li>`;
    };
    return `<section class="gr-stat gr-journal"><div class="gr-marques-tete"><h2>Tenues du jour</h2>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-noter-jour" aria-label="Tenue du jour">${svg('jour')}</button></div>
      ${prevues.length ? `<h3 class="gr-jour-titre">Prévues</h3><ul class="gr-liste">${(await Promise.all(prevues.map(ligne))).join('')}</ul>` : ''}
      ${passees.length ? `<ul class="gr-liste">${(await Promise.all(passees.map(ligne))).join('')}</ul>` : ''}
    </section>`;
  }
  let listesAFaire = {}, objetsCourants = [];
  ecran.addEventListener('click', (e) => {
    const a = e.target.closest('[data-afaire]'); if (!a) return;
    const cle = a.dataset.afaire;
    if (cle === 'jour') ouvrirTenueDuJour(svg);
    else if (cle === 'vinted') location.hash = '#/garde-robe/vente';
    else ouvrirListe(cle === 'trier' ? 'À trier' : 'Sans photo', listesAFaire[cle] ?? [], { svg, objets: objetsCourants, photo });
  });
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-date], #gr-noter-jour'); if (!b) return;
    ouvrirTenueDuJour(svg, b.dataset.date ? { date: b.dataset.date } : {});
  });

  async function dessiner() {
    vider();
    const { COULEURS, FAMILLES, familleDe, SAISONS, OCCASIONS } = await import('./listes.js');
    const [objets, journal, listeTenues] = await Promise.all([objetsVisibles(), journalVisible(), tenuesVisibles()]);
    const photos = new Set(await clesPhotos());
    const dressingVu = objets.filter((o) => ['Dressing', 'À rajuster'].includes(o.statut));
    const afaire = aFaire({ dressing: dressingVu, journal, photos, objets, svg });
    listesAFaire = afaire.listes; objetsCourants = objets;
    const journalCarte = await journalHtml(journal, new Map(objets.map((o) => [o.id, o])), new Map(listeTenues.map((t) => [t.id, t])));
    const dressing = objets.filter((o) => o.statut === 'Dressing');
    const ports = compterPorts(journal);
    const ilYaUnAn = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const portsAn = compterPorts(journal, ilYaUnAn);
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
    const compte = (cle) => { const m = new Map(); for (const o of dressing) for (const v of [].concat(o[cle] ?? [])) if (v) m.set(v, (m.get(v) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const cats = compte('categorie'), coul = compte('couleurs');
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
    const totalSai = dressing.reduce((t, o) => t + (o.saisons?.length ?? 0), 0);
    const portsSai = new Map(); let totalPortsSai = 0;
    for (const o of dressing) for (const sa of o.saisons ?? []) { const n = ports.get(o.id) ?? 0; portsSai.set(sa, (portsSai.get(sa) ?? 0) + n); totalPortsSai += n; }
    const saisons = SAISONS.map((sa) => ({ nom: sa, a: pct(dressing.filter((o) => o.saisons?.includes(sa)).length, totalSai), b: pct(portsSai.get(sa) ?? 0, totalPortsSai) })).filter((x) => x.a || x.b);
    const occasions = OCCASIONS.map((oc) => ({ nom: oc, a: pct(dressing.filter((o) => o.occasions?.includes(oc)).length, totalOcc), b: pct(portsOcc.get(oc) ?? 0, totalPortsOcc) })).filter((x) => x.a || x.b);
    const vetements = objets.filter((o) => (o.type ?? 'Vêtement') === 'Vêtement');
    const gardes = vetements.filter((o) => ['Dressing', 'À rajuster'].includes(o.statut)).length;
    const sortis = vetements.filter((o) => ['À vendre', 'Vinted', 'Vendu'].includes(o.statut)).length;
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
      const nuances = cats.filter(([c]) => role(c) === r).map(([c, n], i) => ({ nom: c, n, hex: `color-mix(in oklch, ${hex} ${[100, 62, 38][i % 3]}%, var(--surface))` }));
      return { nom, hex, n: nuances.reduce((t, x) => t + x.n, 0), nuances };
    }).filter((f) => f.n);
    const teinteValeur = { 'Dressing': 'var(--accent)', 'À vendre': 'var(--jaune)', 'Vendu': 'var(--menthe)' };
    ecran.innerHTML = `${afaire.html}${journalCarte}
      ${bloc('utilisation', 'Utilisation', `
        <section class="gr-stat gr-utilisation">${anneauUtilisation(taux)}
          <div><h2>Utilisation sur un an</h2><b>${utilisees} sur ${horsMaison.length}</b><span>pièces portées</span><span class="gr-objectif">objectif ${REGLAGES.objectif} %</span></div></section>
        ${rangees.plus ? carte('Les plus portées', rangees.plus) : ''}
        ${rangees.moins ? carte('Les moins portées', rangees.moins) : ''}
        ${occasions.length ? carte('Par occasion', barresDoubles(occasions, ['Possédé', 'Porté'])) : ''}`)}
      ${bloc('repartition', 'Répartition', `
        ${tuiles(tuile(svg, 'Au dressing', dressing.length, { icone: 'garderobe', teinte: 'var(--accent)' }), tuile(svg, 'Gardés', `${pct(gardes, gardes + sortis)} %`, { icone: 'dressing', teinte: 'var(--menthe)', sous: `${sortis} sorti${sortis > 1 ? 's' : ''}` }))}
        ${cats.length ? carte('Par catégorie', anneau(typesAnneau, dressing.filter((o) => o.categorie).length, { label: 'Répartition des catégories du dressing' })) : ''}
        ${familles.length ? carte('Par couleur', anneauCouleurs(familles, dressing.filter((o) => o.couleurs?.length).length)) : ''}
        ${saisons.length ? carte('Par saison', barresDoubles(saisons, ['Possédé', 'Porté'])) : ''}`)}
      ${bloc('argent', 'Argent', `
        ${tuiles(tuile(svg, 'Valeur du dressing', euros(valeur), { icone: 'vente', teinte: 'var(--jaune)', sous: pieces(dressing.length) }), tuile(svg, 'Coût par utilisation', portsPayes ? euros(valeur / portsPayes) : '—', { icone: 'tag', teinte: 'var(--bleu)' }), tuile(svg, 'Prix moyen', avecPrix.length ? euros(valeur / avecPrix.length) : '—', { icone: 'boutique', teinte: 'var(--peche)' }))}
        ${valeurs.length ? carte('Valeur', barreEmpilee(valeurs.map((x) => ({ ...x, teinte: teinteValeur[x.nom] })))) : ''}
        ${rangees.cout ? carte('Coût par utilisation le plus haut', rangees.cout) : ''}
        ${rangees.cheres ? carte('Les plus chères', rangees.cheres) : ''}`)}`;
  }
  ecran.addEventListener('click', (e) => {
    const v = e.target.closest('[data-ouvrir]'); if (!v) return;
    const o = objetsCourants.find((x) => x.id === v.dataset.ouvrir);
    if (o) ouvrirFicheObjet({ svg, objets: objetsCourants, vignette: (x) => photo(x.id) }, o, { apres() {}, supprime() {} });
  });
  // Par couleur : toucher une famille (part ou puce) ouvre ses couleurs précises ; ‹ revient ; une puce de couleur précise la met en avant
  ecran.addEventListener('click', (e) => {
    const zone = e.target.closest('.gr-anneau-couleurs'); if (!zone) return;
    const part = e.target.closest('[data-vue=""] path[data-part]');
    const z = e.target.closest('[data-zoom]');
    if (z || part) {
      const nom = z ? z.dataset.zoom : part.dataset.part;
      zone.querySelectorAll('.gr-anneau-vue').forEach((v) => { v.hidden = v.dataset.vue !== nom; });
      zone.querySelectorAll('.gr-pale').forEach((p) => p.classList.remove('gr-pale'));
      zone.querySelectorAll('[data-nuance]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      return;
    }
    const n = e.target.closest('[data-nuance]') ?? e.target.closest('.gr-anneau-vue:not([data-vue=""]) path[data-part]');
    if (!n) return;
    const vue = n.closest('.gr-anneau-vue'); const nom = n.dataset.nuance ?? n.dataset.part;
    const actif = vue.querySelector(`[data-nuance="${CSS.escape(nom)}"]`).getAttribute('aria-pressed') !== 'true';
    vue.querySelectorAll('[data-nuance]').forEach((b) => b.setAttribute('aria-pressed', String(actif && b.dataset.nuance === nom)));
    vue.querySelectorAll('path').forEach((p) => p.classList.toggle('gr-pale', actif && p.dataset.part !== nom));
  });
  // toucher une famille de la légende la met en avant dans l'anneau (toucher à nouveau : tout revient)
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-legende-famille'); if (!b) return;
    const actif = b.getAttribute('aria-pressed') !== 'true';
    const zone = b.closest('.gr-anneau');
    zone.querySelectorAll('.gr-legende-famille').forEach((x) => x.setAttribute('aria-pressed', String(actif && x === b)));
    zone.querySelectorAll('path').forEach((p) => p.classList.toggle('gr-pale', actif && p.dataset.famille !== b.dataset.famille));
  });
  // se redessine après une Tenue du jour ou une synchronisation
  let attente = null;
  const plusTard = () => { if (!ecran.isConnected) return arreter(); clearTimeout(attente); attente = setTimeout(dessiner, 150); };
  const arreter = () => { window.removeEventListener('gr-modifie', plusTard); window.removeEventListener('gr-synchronise', plusTard); };
  window.addEventListener('gr-modifie', plusTard);
  window.addEventListener('gr-synchronise', plusTard);
  await dessiner();
}
