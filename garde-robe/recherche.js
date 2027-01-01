// Recherche globale de l'accueil : une fenêtre, un champ ; trouve sphères, onglets et fiches (jamais la santé : elle reste privée).
import { tousLesObjets } from './donnees.js';
import { preparerFenetre, echapper } from './commun.js';

const INTERDITS = new Set(['sante-jour', 'sante-reglage', 'cycle', 'corps', 'chiffre', 'reglages', 'reglages-loisir', 'reglages-sport', 'beaute-jour', 'beaute-peau-config', 'beaute-routine', 'voyage-reglage', 'voyage-type', 'marque', 'couleur', 'port']);
const routeDe = (o) => {
  switch (o.nature) {
    case undefined: case null: return ['À vendre', 'Vinted', 'Vendu'].includes(o.statut) ? ['#/garde-robe/vente', 'Vente'] : ['#/garde-robe/dressing', 'Dressing'];
    case 'tenue': return ['#/garde-robe/tenues', 'Tenues'];
    case 'beaute': return [o.rayon === 'Parfum' ? '#/beaute/parfums' : o.rayon === 'Maquillage' ? '#/beaute/maquillage' : '#/beaute/skin-care', 'Beauté'];
    case 'contact': return ['#/relations/contacts', 'Contacts'];
    case 'livre': return ['#/cinematheque/livres', 'Livres'];
    case 'webtoon': return ['#/cinematheque/webtoons', 'Webtoons'];
    case 'film': return [o.type === 'Série' ? '#/cinematheque/series' : o.type === 'Animé' ? '#/cinematheque/animes' : '#/cinematheque/films', o.type ?? 'Film'];
    case 'voyage': return ['#/voyages/liste', 'Voyages'];
    case 'memo': return ['#/journal/memos', 'Mémos'];
    case 'page-journal': return ['#/journal/pages', 'Journal'];
    case 'liste-perso': return ['#/journal/listes', 'Listes'];
    case 'sujet': return ['#/journal/explorer', 'À explorer'];
    case 'objectif': case 'projet': case 'tache': return ['#/objectifs/objectifs', 'Objectifs'];
    case 'objet-maison': return ['#/maison/objets', 'Maison'];
    case 'plante': return ['#/maison/plantes', 'Plantes'];
    case 'tache-maison': return ['#/maison/menage', 'Ménage'];
    case 'envie-idee': return ['#/relations/wishlist', 'Wishlist'];
    case 'recette': return ['#/maison/repas', 'Recettes'];
    case 'article': return ['#/maison/courses', 'Courses'];
    case 'depense': case 'revenu': case 'dette': case 'tricount': case 'virement': case 'reglement': case 'correction': return ['#/finances/depenses', 'Transactions'];
    case 'offert': return ['#/relations/wishlist', 'Cadeaux'];
    case 'abonnement': return ['#/finances/abonnements', 'Abonnements'];
    case 'epargne': return ['#/finances/epargne', 'Épargne'];
    case 'planche': return ['#/inspiration/tableaux/' + encodeURIComponent(o.id), 'Tableaux'];
    case 'capsule': return ['#/garde-robe/tenues', 'Capsules'];
    case 'programme-sport': return ['#/sport/sports', 'Programmes'];
    case 'sport-perso': return ['#/sport/sports/' + encodeURIComponent(o.id), 'Sport'];
    case 'idee': return ['#/inspiration/idees', 'Idées'];
    case 'citation': return ['#/inspiration/citations', 'Citations'];
    case 'habitude': return ['#/habitudes/aujourdhui', 'Habitudes'];
    case 'lien': return ['#/relations/contacts', 'Liens'];
    default: return null;
  }
};
const ARGENT = new Set(['depense', 'revenu', 'dette', 'tricount', 'virement', 'reglement', 'correction']);
const nomDe = (o) => (o.nature === 'contact' ? [o.prenom, o.nom].filter(Boolean).join(' ') || o.surnom : null) ?? o.nom ?? o.titre ?? o.destination ?? o.prenom ?? o.intitule ?? (ARGENT.has(o.nature) && o.nature !== 'revenu' ? o.note || o.categorie : o.nature === 'revenu' ? o.note || 'Argent reçu' : null) ?? o.texte?.slice(0, 40) ?? '';
const texteDe = (o) => Object.values(o).filter((v) => typeof v === 'string' && !v.startsWith('data:')).join(' ').toLowerCase();
const sans = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Mes 5 dernières recherches, sur l'appareil seulement
const CLE = 'reves-recherches', dernieres = () => { try { const l = JSON.parse(localStorage.getItem(CLE) ?? '[]'); return Array.isArray(l) ? l.slice(0, 5).map(String) : []; } catch { return []; } };
const noter = (t) => { if (t.length < 2) return; try { localStorage.setItem(CLE, JSON.stringify([t, ...dernieres().filter((x) => sans(x) !== sans(t))].slice(0, 5))); } catch { /* non gardé */ } };

export async function ouvrirRecherche(svg, spheres) {
  const d = preparerFenetre('gr-recherche-globale');
  d.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1>Rechercher</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-recherche">${svg('recherche')}<input type="search" id="rg-champ" aria-label="Rechercher" placeholder="Rechercher partout" autocomplete="off" enterkeyhint="search"></label>
    <ul class="rg-resultats" id="rg-liste"></ul></form>`;
  const tous = await tousLesObjets(), prenoms = new Map(tous.filter((o) => o.nature === 'contact' && !o.supprime).map((o) => [o.id, o.prenom || o.surnom || o.nom]));
  const objets = tous.filter((o) => !o.supprime && !INTERDITS.has(o.nature) && !(o.nature === 'reglement' && o.dette)).map((o) => ({ o, r: routeDe(o), t: sans(texteDe(o)) })).filter((x) => x.r);
  const portes = spheres.filter((s) => !s.cache).flatMap((s) => [{ nom: s.nom, lien: '#/' + s.id, genre: 'Sphère' }, ...s.onglets.map((t) => ({ nom: t.nom, lien: `#/${s.id}/${t.id}`, genre: s.nom }))]);
  const liste = d.querySelector('#rg-liste'), champ = d.querySelector('#rg-champ');
  const dessiner = () => {
    const q = sans(champ.value.trim());
    if (!q) { liste.innerHTML = dernieres().map((t) => `<li><button type="button" class="rg-ligne rg-avant" data-encore="${echapper(t)}">${svg('repetition')}<b>${echapper(t)}</b></button></li>`).join(''); return; }
    const a = portes.filter((p) => sans(p.nom).includes(q)).slice(0, 5);
    const mots = q.split(/\s+/), dans = (t) => mots.every((w) => t.includes(w)), rang = (x) => (dans(sans(String(nomDe(x.o)))) ? 0 : 1), quand = (x) => String(x.o.date ?? '');
    // le nom d'abord, puis le plus récent ; une transaction ouvre la page avec la recherche déjà faite
    const nom = (x) => nomDe(x.o) || (x.o.nature === 'lien' && [x.o.a, x.o.b].map((i) => prenoms.get(i)).filter(Boolean).join(' et ')) || { virement: 'Virement', reglement: 'Remboursement', dette: x.o.sens === 'dois' ? 'Emprunt' : 'Prêt' }[x.o.nature] || '(sans nom)', vus = new Map(), b = [];
    // dix fois le même intitulé dans les transactions : une seule ligne, avec leur nombre
    for (const x of objets.filter((y) => dans(y.t)).sort((y, z) => rang(y) - rang(z) || quand(z).localeCompare(quand(y)))) {
      if (!ARGENT.has(x.o.nature)) { b.push({ nom: nom(x), lien: x.r[0], genre: x.r[1], cible: x.o.nature === 'lien' ? x.o.a : x.o.id }); continue; }
      const cle = sans(nom(x)), deja = vus.get(cle); if (deja) { deja.n++; continue; }
      const l = { nom: nom(x), genre: x.r[1], n: 1, lien: `#/finances/depenses/cherche:${encodeURIComponent(champ.value.trim())}` }; vus.set(cle, l); b.push(l);
    }
    b.splice(25);
    const tout = [...a, ...b];
    liste.innerHTML = tout.length ? tout.map((x) => `<li><a class="rg-ligne" href="${x.lien}"${x.cible ? ` data-cible="${echapper(x.cible)}"` : ''}><b>${echapper(x.nom)}</b><span>${echapper(x.genre)}${x.n > 1 ? ` · ${x.n}` : ''}</span></a></li>`).join('') : `<li class="gr-vide" role="status">${svg('recherche')}<span class="sr">Aucun résultat</span></li>`;
  };
  champ.addEventListener('input', dessiner);
  d.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
  liste.addEventListener('click', (e) => { const x = e.target.closest('[data-encore]'); if (x) { champ.value = x.dataset.encore; dessiner(); champ.focus(); return; } if (e.target.closest('a')) { noter(champ.value.trim()); d.close(); } });
  dessiner();
  d.showModal(); champ.focus();
}
