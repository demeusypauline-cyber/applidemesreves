// Finances : catégories et sous-catégories, comme dans Cashew. Les miennes sont dans une seule fiche (« finance-categories ») ; sans elle, celles de départ.
// Une dépense garde la clé de sa catégorie, jamais son nom : renommer ne casse rien, et les achats des autres sphères tombent toujours au bon endroit.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

// Les catégories de départ sont les miennes (celles de Cashew). « clé|icône|couleur », puis ses sous-catégories. Les noms de personnes et d'école n'y sont pas : ce dépôt est public.
const DEPART = [['Manger|couverts|#EF5350', 'Crous|assiette|#EF5350', 'Fastfood|burger|#8D6E63', 'Course|panier|#FFA726', 'Snacks|cookie|#FFFFFE', 'Resto|bol|#AB47BC', 'Boisson|boisson|#FFB427'],
  ['Habillement|garderobe|#FFA726', 'Chaussures|chaussure|#26A69A', 'Lingerie|femme|#42A5F5', 'Bijoux|diamant|#26C6DA', 'Ongles|pinceau|#EF5350', 'Haut|cintre|#8D6E63', 'Bas|chaussette|#FF7043', 'Robe|garderobe|#FFBA85', 'Veste|veste|#EF92C1'],
  ['Autres achats|boutique|#F48FB1'], ['Dépenses fixes|carteBancaire|#78909C', 'Autre|carteBancaire|#78909C', 'Téléphone|telephone|#CD98FF', 'Abonnement|repetition|#7E57C2'],
  ['Loisir|loisir|#26C6DA', 'Patinoire|patin|#42A5F5', 'Bowling|bowling|#AB47BC', 'Piscine|piscine|#26C6DA', 'Cinéma|film|#EF5350', 'Sortie organisée|sacados|#FF7043', 'Autres sorties|helico|#FFEE58', 'Livres|livre|#D5F6C2', 'Parc d’attraction|manege|#EF5350', 'Arcade|manette|#8D6E63', 'Spectacles|masques|#EF5350'],
  ['Maison|foyer|#C8BAE0', 'Papeterie|exercice|#26C6DA'], ['Beauté & hygiène|beaute|#EF5350', 'Maquillage|maquillage|#FF51B0', 'Hygiène|goutte|#D2A083', 'Skin care|skincare|#66BB6A', 'Soin cheveux|ciseaux|#8D6E63'],
  ['Transport|voiture|#FFA726', 'Vélo|velo|#42A5F5', 'Frais|ticket|#42A5F5', 'Train|train|#42A5F5', 'Transport en commun|tram|#EF5350'],
  ['Revenu|billets|#66BB6A', 'Occasionnel|pieces|#66BB6A', 'Salaire|billets|#FFA726']]
  .map((l) => { const [c, ...sous] = l.map((x) => { const [nom, icone, couleur] = x.split('|'); return { cle: nom, nom, icone, couleur }; }); return { ...c, sous, ...(c.cle === 'Revenu' ? { revenu: true } : {}) }; });   // « revenu » : proposée pour l'argent reçu, jamais pour une dépense
const COULEURS = ['#EF5350', '#FF51B0', '#EF92C1', '#FF7043', '#FFA726', '#FFB427', '#F48FB1', '#D5F6C2', '#66BB6A', '#26A69A', '#26C6DA', '#42A5F5', '#CD98FF', '#7E57C2', '#8D6E63', '#78909C'];
const ID = 'finance-categories';
export const FOURRE_TOUT = 'Autres achats';
export const plat = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9&]+/g, ' ').trim();

// L'ancien rangement de l'appli (avant le 30 décembre 2026) et celui des rayons d'un magasin : où chaque ligne va maintenant. Rien n'est réécrit, tout est rangé à la lecture.
const ANCIENNES = { Courses: 'Fruits et légumes|Viande et poisson|Produits frais|Épicerie|Pain|Surgelés|Snacks|Boissons|Hygiène|Entretien', Sorties: 'Restaurant|Bar et café|Cinéma|Concert', Transport: 'Train|Bus et métro|Essence|Taxi|Vélo', Santé: 'Médecin|Pharmacie|Mutuelle|Optique', Beauté: 'Skin care|Maquillage|Parfum|Coiffeur', Vêtements: 'Habits|Chaussures|Lingerie|Accessoires|Bijoux', Loisirs: 'Livres|Films et séries|Musique|Sport|Jeux', Maison: 'Loyer|Énergie|Internet et téléphone|Meubles|Décoration', Cadeaux: 'Anniversaire|Noël', Voyages: 'Trajet|Logement|Activités', Autre: 'Impôts|Banque|Études' };
const OU = { 'Courses/': 'Manger/Course', 'Courses/Snacks': 'Manger/Snacks', 'Courses/Boissons': 'Manger/Boisson', 'Courses/Hygiène': 'Beauté & hygiène/Hygiène', 'Courses/Entretien': 'Maison/', 'Sorties/': 'Loisir/Autres sorties', 'Sorties/Restaurant': 'Manger/Resto', 'Sorties/Bar et café': 'Manger/Boisson', 'Sorties/Cinéma': 'Loisir/Cinéma', 'Sorties/Concert': 'Loisir/Spectacles',
  'Transport/': 'Transport/', 'Transport/Bus et métro': 'Transport/Transport en commun', 'Transport/Essence': 'Transport/Frais', 'Santé/': 'Autres achats/', 'Beauté/': 'Beauté & hygiène/', 'Beauté/Skin care': 'Beauté & hygiène/Skin care', 'Beauté/Maquillage': 'Beauté & hygiène/Maquillage', 'Beauté/Coiffeur': 'Beauté & hygiène/Soin cheveux', 'Vêtements/': 'Habillement/', 'Vêtements/Chaussures': 'Habillement/Chaussures', 'Vêtements/Lingerie': 'Habillement/Lingerie', 'Vêtements/Bijoux': 'Habillement/Bijoux', 'Vêtements/Robe': 'Habillement/Robe', 'Vêtements/Haut': 'Habillement/Haut', 'Vêtements/Bas': 'Habillement/Bas', 'Vêtements/Veste': 'Habillement/Veste',
  'Loisirs/': 'Loisir/', 'Loisirs/Livres': 'Loisir/Livres', 'Maison/': 'Maison/', 'Maison/Loyer': 'Dépenses fixes/Autre', 'Maison/Énergie': 'Dépenses fixes/Autre', 'Maison/Internet et téléphone': 'Dépenses fixes/Téléphone', 'Cadeaux/': 'Autres achats/', 'Voyages/': 'Loisir/Autres sorties', 'Autre/': 'Autres achats/', 'Autre/Impôts': 'Dépenses fixes/Autre', 'Autre/Banque': 'Dépenses fixes/Autre', 'Autre/Études': 'Dépenses fixes/' };
export const vague = (o) => !o.categorie || (o.categorie === FOURRE_TOUT && !o.sous);   // pas encore vraiment rangée : le titre peut choisir
export const couper = (v) => { const i = String(v).indexOf('/'); return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)]; };

// « Gens » n'est plus une catégorie (demande de Pauline, 30 décembre 2026) : la personne qui servait de sous-catégorie devient un contact de la ligne, ou son nom si elle n'a pas de fiche
export const GENS = 'Gens';
function sansGens(o, contacts, place) {
  const [categorie, sous] = couper(place), nom = /^autres?$/.test(plat(o.sous)) ? '' : (o.sous ?? '').trim(), n = plat(nom), entier = contacts.find((c) => n && plat([c.prenom, c.nom].filter(Boolean).join(' ')) === n), l = contacts.filter((c) => n && [c.prenom, c.surnom].some((x) => plat(x) === n)), c = entier ?? (l.length === 1 ? l[0] : null);
  return { ...o, categorie, sous, ...(!nom ? {} : o.nature === 'depense' ? { offertA: [c?.id ?? 'nouveau:' + nom] } : o.personne ? {} : c ? { personne: c.id } : { qui: nom }) };   // une dépense « Gens › Alix » : dépensée pour Alix
}
// Une fiche d'avant : ses catégories de départ partent, celles que j'avais ajoutées ou renommées restent
function remplacer(liste) {
  const l = structuredClone(DEPART);
  for (const c of liste) {
    if (!ANCIENNES[c.cle] || c.nom !== c.cle) { if (!l.some((x) => x.cle === c.cle)) l.push(c); continue; }
    const miennes = (c.sous ?? []).filter((s) => !ANCIENNES[c.cle].split('|').includes(s.cle) || s.nom !== s.cle), x = l.find((y) => y.cle === couper(OU[c.cle + '/'])[0]);
    for (const s of miennes) if (!x.sous.some((y) => plat(y.nom) === plat(s.nom))) x.sous.push(s);
  }
  return l;
}
export function lireCategories(tous) {
  const fiche = tous.find((o) => o.id === ID && !o.supprime), toutes = (!fiche ? structuredClone(DEPART) : fiche.v === 3 ? fiche.liste : fiche.v === 2 ? [...fiche.liste, ...structuredClone(DEPART.filter((c) => c.revenu && !fiche.liste.some((x) => x.cle === c.cle)))] : remplacer(fiche.liste ?? [])).filter((c) => c.cle !== GENS && plat(c.nom) !== 'gens'), liste = toutes.filter((c) => !c.revenu), de = (cle) => toutes.find((c) => c.cle === cle) ?? DEPART.find((c) => c.cle === cle);
  const nom = (cle) => de(cle)?.nom ?? cle ?? FOURRE_TOUT, sousDe = (cle, s) => de(cle)?.sous.find((x) => x.cle === s), nomSous = (cle, s) => (s ? sousDe(cle, s)?.nom ?? s : ''), la = (c, s) => { const x = toutes.find((y) => y.cle === c); return x && (!s || x.sous.some((y) => y.cle === s)); };
  // « catégorie/sous » : telle quelle si je l'ai encore, sinon sa nouvelle place
  const loger = (v) => { const [c, s] = couper(v || 'Autre/'); if (la(c, s)) return `${c}/${s}`; const n = (s && OU[`${c}/${s}`]) || (ANCIENNES[c] && !(la(c) && !ANCIENNES[c].split('|').includes(s)) ? OU[c + '/'] : null); if (!n) return v; const [c2, s2] = couper(n); return la(c2, s2) ? n : la(c2) ? c2 + '/' : la(FOURRE_TOUT) ? FOURRE_TOUT + '/' : `${liste.at(-1)?.cle ?? c}/`; };
  // un rangement deviné : toujours dans une catégorie que j'ai
  const deviner = (v) => { const x = loger(v), [c, s] = couper(x); return la(c, s) ? x : la(c) ? c + '/' : la(FOURRE_TOUT) ? FOURRE_TOUT + '/' : `${liste[0]?.cle ?? c}/`; };
  const contacts = tous.filter((o) => o.nature === 'contact' && !o.supprime), regles = fiche?.regles ?? {};
  const ranger = (o) => { if (o.categorie === GENS) return sansGens(o, contacts, regles[plat(o.note)] ? deviner(regles[plat(o.note)]) : (o.nature === 'revenu' ? 'Revenu/' : deviner(FOURRE_TOUT + '/'))); const [categorie, sous] = couper(loger(`${o.categorie || 'Autre'}/${o.sous ?? ''}`)); return categorie === o.categorie && sous === (o.sous ?? '') ? o : { ...o, categorie, sous }; };
  return { fiche, liste, toutes, regles: Object.fromEntries(Object.entries(fiche?.regles ?? {}).map(([k, v]) => [k, loger(v)])), nom, nomSous, loger, deviner, ranger, icone: (cle, s) => sousDe(cle, s)?.icone ?? de(cle)?.icone ?? 'etoile', couleur: (cle, s) => { const c = sousDe(cle, s)?.couleur ?? de(cle)?.couleur ?? '#F48FB1'; return c === '#F5E8AA' ? '#F48FB1' : c; }, texte: (cle, s) => [nom(cle), nomSous(cle, s)].filter(Boolean).join(' › ') };
}
// Son icône dans un carré à sa couleur
export const pastille = (svg, cats, cle, s) => `<span class="fi-case" style="--c:${echapper(cats.couleur(cle, s))}">${svg(cats.icone(cle, s))}</span>`;
export const garder = async (plus) => { const c = lireCategories(await tousLesObjets()); await enregistrerObjet({ id: ID, nature: 'finance-categories', v: 3, liste: c.toutes, regles: c.regles, cree: c.fiche?.cree ?? Date.now(), ...plus(c), modifie: Date.now() }); };
// Une correction faite à la main est retenue : le même nom ira au même endroit la prochaine fois (500 au plus, les plus anciennes partent)
export const retenir = (couples) => { const l = couples.map(([n, v]) => [plat(n), v]).filter(([n]) => n.length > 2); return l.length ? garder((c) => ({ regles: Object.fromEntries([...Object.entries(c.regles).filter(([k]) => !l.some(([n]) => n === k)), ...l].slice(-500)) })) : Promise.resolve(); };

// ---------- Choisir ----------
let dessin = null;
// Un carré : l'icône sur sa couleur, le nom dessous
const carre = (svg, cats, champ, cle, s, choisi) => { dessin = svg ?? dessin; const nom = s ? s.nom : cats.nom(cle); return `<label class="fi-carre" title="${echapper(nom)}"><input type="radio" name="${champ}" value="${echapper(s ? s.cle : cle)}"${choisi ? ' checked' : ''}>${pastille(dessin, cats, cle, s?.cle)}<span>${echapper(nom)}</span></label>`; };
const pucesSous = (cats, cle, sous) => { const l = [...(cats.toutes.find((c) => c.cle === cle)?.sous ?? [])]; if (sous && !l.some((s) => s.cle === sous)) l.push({ cle: sous, nom: sous });
  return l.map((s) => carre(null, cats, 'sous', cle, s, s.cle === sous)).join('') + carreNeuf('sous', 'Nouvelle sous-catégorie'); };
// Le dernier carré ajoute une catégorie sans quitter la fenêtre (Pauline, 31 décembre 2026)
const carreNeuf = (quoi, nom) => `<button type="button" class="fi-carre fi-carre-neuf" data-neuve="${quoi}" aria-label="${nom}" title="${nom}"><span class="fi-case">${dessin('plus')}</span><span>Ajouter</span></button>`;
const carresCategories = (cats, cle, revenu) => { const base = revenu ? [...cats.toutes.filter((c) => c.revenu), ...cats.liste] : cats.liste, l = base.some((c) => c.cle === cle) ? base : [...base, { cle, nom: cats.nom(cle), icone: cats.icone(cle) }];
  return l.map((c) => carre(null, cats, 'categorie', c.cle, null, c.cle === cle)).join('') + carreNeuf('categorie', 'Nouvelle catégorie'); };
export function choixCategorie(svg, cats, cle, sous = '', revenu = false) {
  dessin = svg;
  return `<fieldset class="gr-groupe fi-categories"${revenu ? ' data-revenu' : ''}><legend>Catégorie</legend><div class="fi-carres">${carresCategories(cats, cle, revenu)}</div></fieldset>
    <fieldset class="gr-groupe fi-sous"><legend>Sous-catégorie</legend><div class="fi-carres">${pucesSous(cats, cle, sous)}</div></fieldset>`;
}
// À brancher une fois la fenêtre ouverte : les sous-catégories suivent la catégorie, retoucher la sienne la retire
export function brancherCategorie(form, cats) {
  const zone = form.querySelector('.fi-sous'), haut = form.querySelector('.fi-categories'); let touche = false; let choisie = zone.querySelector(':checked')?.value ?? '';
  form.querySelector('.fi-categories').addEventListener('change', (e) => { touche = true; zone.querySelector('.fi-carres').innerHTML = pucesSous(cats, e.target.value, ''); choisie = ''; });
  zone.addEventListener('click', (e) => { const r = e.target.closest('input'); if (!r) return; if (r.value === choisie) { r.checked = false; choisie = ''; } else choisie = r.value; });
  // + : la nouvelle catégorie (ou sous-catégorie) est créée, puis choisie ici
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-neuve]'); if (!b) return; const revenu = 'revenu' in haut.dataset, mere = b.dataset.neuve === 'sous' ? form.querySelector('[name=categorie]:checked')?.value : null; if (mere && !cats.toutes.some((c) => c.cle === mere)) return;
    modifierCategorie(dessin, null, { revenu, mere: mere && cats.toutes.find((c) => c.cle === mere), apres: async (cle) => {
      if (!cle) return; Object.assign(cats, lireCategories(await tousLesObjets())); touche = true; choisie = mere ? cle : '';
      if (!mere) haut.querySelector('.fi-carres').innerHTML = carresCategories(cats, cle, revenu); zone.querySelector('.fi-carres').innerHTML = pucesSous(cats, mere ?? cle, choisie);
      form.querySelector(`[name=${mere ? 'sous' : 'categorie'}]:checked`)?.focus();
    } });
  });
  haut.addEventListener('change', () => { haut.dataset.sue = '1'; });
  return (cle, s) => { const r = [...form.querySelectorAll('[name=categorie]')].find((x) => x.value === cle); if (touche || !r) return; r.checked = true; haut.dataset.sue = '1'; zone.querySelector('.fi-carres').innerHTML = pucesSous(cats, cle, s); choisie = s; };
}
// La catégorie ne se demande que si je dépense pour moi plus de 0 € (Pauline, 1er janvier 2027). Cachée, elle garde ce qu'elle avait ou ce que le titre a fait deviner (« sue ») ; sinon, le fourre-tout.
export function montrerCategorie(form, oui, connue) { const haut = form.querySelector('.fi-categories'); if (connue) haut.dataset.sue = '1'; haut.hidden = form.querySelector('.fi-sous').hidden = !oui; }
export const categorieChoisie = (form) => (form.querySelector('.fi-categories[hidden]:not([data-sue])') ? { categorie: FOURRE_TOUT, sous: '' } : { categorie: form.querySelector('[name=categorie]:checked')?.value ?? FOURRE_TOUT, sous: form.querySelector('[name=sous]:checked')?.value ?? '' });
// Toutes les catégories dans une seule liste (lignes d'un ticket) : la valeur est « catégorie/sous »
export const optionsCategories = (cats, valeur) => { const l = cats.liste.flatMap((c) => [[c.cle + '/', c.nom], ...c.sous.map((s) => [`${c.cle}/${s.cle}`, `${c.nom} › ${s.nom}`])]); if (!l.some(([v]) => v === valeur)) l.unshift([valeur, cats.texte(...couper(valeur))]);
  return l.map(([v, t]) => `<option value="${echapper(v)}"${v === valeur ? ' selected' : ''}>${echapper(t)}</option>`).join(''); };

// ---------- Modifier mes catégories ----------
const ICONES = ['couverts', 'assiette', 'burger', 'bol', 'cookie', 'boisson', 'panier', 'boutique', 'garderobe', 'cintre', 'veste', 'chaussure', 'chaussette', 'femme', 'diamant', 'beaute', 'maquillage', 'skincare', 'pinceau', 'ciseaux', 'goutte', 'flacon', 'sante', 'voiture', 'velo', 'train', 'tram', 'avion', 'valise', 'helico', 'sacados', 'ticket', 'billets', 'pieces', 'tirelire', 'carteBancaire', 'portefeuille', 'telephone', 'repetition', 'eclair', 'foyer', 'lampe', 'exercice', 'ecole', 'loisir', 'film', 'livre', 'musique', 'masques', 'manette', 'manege', 'bowling', 'patin', 'piscine', 'gym', 'badminton', 'echecs', 'gens', 'coeur', 'cadeau', 'ours', 'papillon', 'fleur', 'chien', 'neigebonhomme', 'feuille', 'soleil', 'lieu', 'trophee', 'etoile'];
export async function ouvrirCategories(svg, apres) {
  const dlg = preparerFenetre('fi-dlg-cats'); dlg.setAttribute('aria-labelledby', 'fi-cats-t');
  const dessiner = async () => {
    const cats = lireCategories(await tousLesObjets()), haut = dlg.querySelector('.fi-liste')?.parentElement.scrollTop ?? 0;
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="fi-cats-t">Catégories</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <ul class="fi-liste">${cats.toutes.map((c, i) => `<li class="fi-cat"><button type="button" class="fi-ligne" data-cat="${echapper(c.cle)}">${pastille(svg, cats, c.cle)}<span>${echapper(c.nom)}${c.sous.length ? `<small>${c.sous.map((s) => echapper(s.nom)).join(', ')}</small>` : ''}</span></button><button type="button" class="gr-icone gr-icone-discrete" data-monter="${echapper(c.cle)}" aria-label="Monter ${echapper(c.nom)}"${i ? '' : ' disabled'}>${svg('monter')}</button></li>`).join('')}</ul>
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-cat-neuve" aria-label="Nouvelle catégorie">${svg('plus')}</button></div></div>`;
    dlg.querySelector('.gr-form').scrollTop = haut;
    dlg.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => modifier(cats.toutes.find((c) => c.cle === b.dataset.cat)); });
    dlg.querySelectorAll('[data-monter]').forEach((b) => { b.onclick = async () => { await garder((x) => { const l = [...x.toutes], i = l.findIndex((c) => c.cle === b.dataset.monter); if (i > 0) l.splice(i - 1, 0, ...l.splice(i, 1)); return { liste: l }; }); await suite(); }; });
    dlg.querySelector('#fi-cat-neuve').onclick = () => modifier(null);
  };
  const suite = async () => { if (dlg.open) await dessiner(); apres(); };
  const modifier = (c) => modifierCategorie(svg, c, { apres: suite });
  await dessiner(); dlg.showModal();
}
// c : la catégorie à modifier, sinon une neuve ; mere : une neuve sous-catégorie de celle-ci ; apres(clé créée)
function modifierCategorie(svg, c, { apres, revenu = false, mere = null }) {
  // l'icône et la couleur sont celles de la catégorie, ou de la sous-catégorie dont j'ai touché le carré
  const moi = { nom: c?.nom ?? '', icone: c?.icone ?? mere?.icone ?? 'etoile', couleur: c?.couleur ?? mere?.couleur ?? '#EF92C1' }; let creee = null, sous = structuredClone(c?.sous ?? []), cible = moi;
  const couleurs = () => [...new Set([...COULEURS, moi.couleur, ...sous.map((s) => s.couleur).filter(Boolean)])];
  fenetre(svg, 'fi-dlg-cat', c ? 'Catégorie' : mere ? 'Sous-catégorie' : 'Nouvelle catégorie', `<div class="fi-cat-nom"><button type="button" class="fi-case" id="fi-cat-case" aria-label="Icône de la catégorie"></button><label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(moi.nom)}"></label></div>
    <fieldset class="gr-groupe"${mere ? ' hidden' : ''}><legend>Sous-catégories</legend><ul class="fi-sous-liste"></ul><div class="fi-sous-ajout"><input id="fi-sous-neuve" autocomplete="off" aria-label="Nouvelle sous-catégorie" placeholder="Ajouter"><button type="button" class="gr-rond" id="fi-sous-plus" aria-label="Ajouter la sous-catégorie">${svg('plus')}</button></div></fieldset>
    <fieldset class="gr-groupe fi-teintes"><legend>Couleur</legend><div class="gr-puces"></div></fieldset>
    <fieldset class="gr-groupe fi-icones"><legend>Icône</legend><div class="gr-puces">${ICONES.map((i) => `<label class="gr-puce"><input type="radio" name="icone" value="${i}" aria-label="${i}">${svg(i)}</label>`).join('')}</div></fieldset>`, {
    existant: !!c, apres: () => apres(creee),
    enregistrer: async (f) => { ajouter(); const nom = f.nom.value.trim(), neuve = { cle: c?.cle ?? nom, nom, icone: moi.icone, couleur: moi.couleur, ...(c?.revenu || (revenu && !mere) ? { revenu: true } : {}), sous: sous.filter((s) => s.nom.trim()).map((s) => ({ ...s, nom: s.nom.trim() })) }; if (!nom) return false;
    if (mere) { await garder((x) => ({ liste: x.toutes.map((y) => { if (y.cle !== mere.cle) return y; const deja = y.sous.find((s) => plat(s.nom) === plat(nom)); creee = deja?.cle ?? (y.sous.some((s) => s.cle === nom) ? nouvelId() : nom); return deja ? y : { ...y, sous: [...y.sous, { cle: creee, nom, icone: moi.icone, couleur: moi.couleur }] }; }) })); return; }
      await garder((x) => { if (!c && x.toutes.some((y) => y.cle === neuve.cle)) neuve.cle = nouvelId(); creee = neuve.cle; return { liste: c ? x.toutes.map((y) => (y.cle === c.cle ? neuve : y)) : [...x.toutes, neuve] }; }); },
    supprimer: () => garder((x) => ({ liste: x.toutes.filter((y) => y.cle !== c.cle) })) });
  const d = document.getElementById('fi-dlg-cat'), ul = d.querySelector('.fi-sous-liste'), champ = d.querySelector('#fi-sous-neuve'), teintes = d.querySelector('.fi-teintes .gr-puces'), icones = d.querySelector('.fi-icones'), grand = d.querySelector('#fi-cat-case');
  const montrer = () => {
    ul.innerHTML = sous.map((s, i) => `<li><button type="button" class="fi-case" data-case="${i}" aria-pressed="${s === cible}" aria-label="Icône de ${echapper(s.nom)}" style="--c:${echapper(s.couleur ?? moi.couleur)}">${svg(s.icone ?? moi.icone)}</button><input data-s="${i}" autocomplete="off" aria-label="Sous-catégorie" value="${echapper(s.nom)}"><button type="button" class="gr-icone gr-icone-discrete" data-oter="${i}" aria-label="Retirer ${echapper(s.nom)}">${svg('fermer')}</button></li>`).join('');
    grand.style.setProperty('--c', moi.couleur); grand.innerHTML = svg(moi.icone); grand.setAttribute('aria-pressed', cible === moi);
    const de = cible === moi ? '' : ` · ${cible.nom}`; d.querySelector('.fi-teintes legend').textContent = 'Couleur' + de; icones.querySelector('legend').textContent = 'Icône' + de;
    teintes.innerHTML = couleurs().map((x) => `<label class="gr-puce" style="--c:${echapper(x)}"><input type="radio" name="couleur" value="${echapper(x)}" aria-label="${echapper(x)}"${x === (cible.couleur ?? moi.couleur) ? ' checked' : ''}><i></i></label>`).join('');
    for (const i of icones.querySelectorAll('input')) i.checked = i.value === (cible.icone ?? moi.icone);
  };
  const ajouter = () => { const n = champ.value.trim(); if (!n) return; champ.value = ''; if (!sous.some((s) => plat(s.nom) === plat(n))) sous.push({ cle: sous.some((s) => s.cle === n) ? nouvelId() : n, nom: n }); montrer(); };
  ul.oninput = (e) => { if (e.target.dataset.s) sous[e.target.dataset.s].nom = e.target.value; };
  ul.onclick = (e) => { const b = e.target.closest('[data-oter]'), r = e.target.closest('[data-case]'); if (r) { const s = sous[r.dataset.case]; cible = cible === s ? moi : s; montrer(); d.querySelector('.fi-teintes').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } if (b) { const [x] = sous.splice(Number(b.dataset.oter), 1); if (x === cible) cible = moi; montrer(); } };
  grand.onclick = () => { cible = moi; montrer(); };
  teintes.onchange = (e) => { cible.couleur = e.target.value; montrer(); }; icones.onchange = (e) => { cible.icone = e.target.value; montrer(); };
  d.querySelector('#fi-sous-plus').onclick = ajouter; champ.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } };
  montrer(); if (!c) d.querySelector('[name=nom]')?.focus();
}
