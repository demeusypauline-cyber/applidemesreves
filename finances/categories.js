// Finances : catégories et sous-catégories, comme dans Cashew. Les miennes sont dans une seule fiche (« finance-categories ») ; sans elle, celles de départ.
// Une dépense garde la clé de sa catégorie, jamais son nom : renommer ne casse rien, et les achats des autres sphères tombent toujours au bon endroit.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

export const CATEGORIES = [['Courses', 'boutique', 'Fruits et légumes|Viande et poisson|Produits frais|Épicerie|Pain|Surgelés|Snacks|Boissons|Hygiène|Entretien'], ['Sorties', 'lieu', 'Restaurant|Bar et café|Cinéma|Concert'], ['Transport', 'avion', 'Train|Bus et métro|Essence|Taxi|Vélo'],
  ['Santé', 'sante', 'Médecin|Pharmacie|Mutuelle|Optique'], ['Beauté', 'beaute', 'Skin care|Maquillage|Parfum|Coiffeur'], ['Vêtements', 'garderobe', 'Habits|Chaussures|Lingerie|Accessoires|Bijoux'], ['Loisirs', 'loisir', 'Livres|Films et séries|Musique|Sport|Jeux'],
  ['Maison', 'foyer', 'Loyer|Énergie|Internet et téléphone|Meubles|Décoration'], ['Cadeaux', 'cadeau', 'Anniversaire|Noël'], ['Voyages', 'valise', 'Trajet|Logement|Activités'], ['Autre', 'etoile', 'Impôts|Banque|Études']];
const DEPART = CATEGORIES.map(([cle, icone, sous]) => ({ cle, nom: cle, icone, sous: sous.split('|').map((s) => ({ cle: s, nom: s })) }));
const ID = 'finance-categories';
export const plat = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9&]+/g, ' ').trim();

export function lireCategories(tous) {
  const fiche = tous.find((o) => o.id === ID && !o.supprime), liste = fiche?.liste ?? structuredClone(DEPART), de = (cle) => liste.find((c) => c.cle === cle) ?? DEPART.find((c) => c.cle === cle);
  const nom = (cle) => de(cle)?.nom ?? cle ?? 'Autre', nomSous = (cle, s) => (s ? de(cle)?.sous.find((x) => x.cle === s)?.nom ?? s : '');
  return { fiche, liste, regles: fiche?.regles ?? {}, nom, nomSous, icone: (cle) => de(cle)?.icone ?? 'etoile', texte: (cle, s) => [nom(cle), nomSous(cle, s)].filter(Boolean).join(' › ') };
}
const garder = async (plus) => { const c = lireCategories(await tousLesObjets()); await enregistrerObjet({ id: ID, nature: 'finance-categories', liste: c.liste, regles: c.regles, cree: c.fiche?.cree ?? Date.now(), ...plus(c), modifie: Date.now() }); };
// Une correction faite à la main est retenue : le même nom ira au même endroit la prochaine fois (500 au plus, les plus anciennes partent)
export const retenir = (couples) => { const l = couples.map(([n, v]) => [plat(n), v]).filter(([n]) => n.length > 2); return l.length ? garder((c) => ({ regles: Object.fromEntries([...Object.entries(c.regles).filter(([k]) => !l.some(([n]) => n === k)), ...l].slice(-500)) })) : Promise.resolve(); };

// ---------- Choisir ----------
const pucesSous = (cats, cle, sous) => { const l = [...(cats.liste.find((c) => c.cle === cle)?.sous ?? [])]; if (sous && !l.some((s) => s.cle === sous)) l.push({ cle: sous, nom: sous });
  return l.map((s) => `<label class="gr-puce"><input type="radio" name="sous" value="${echapper(s.cle)}"${s.cle === sous ? ' checked' : ''}><span>${echapper(s.nom)}</span></label>`).join(''); };
export function choixCategorie(svg, cats, cle, sous = '') {
  const l = cats.liste.some((c) => c.cle === cle) ? cats.liste : [...cats.liste, { cle, nom: cats.nom(cle), icone: cats.icone(cle) }];
  return `<fieldset class="gr-groupe fi-categories"><legend>Catégorie</legend><div class="gr-puces">${l.map((c) => `<label class="gr-puce" title="${echapper(c.nom)}"><input type="radio" name="categorie" value="${echapper(c.cle)}"${c.cle === cle ? ' checked' : ''}><span>${svg(c.icone)} ${echapper(c.nom)}</span></label>`).join('')}</div></fieldset>
    <fieldset class="gr-groupe fi-sous"><legend>Sous-catégorie</legend><div class="gr-puces">${pucesSous(cats, cle, sous)}</div></fieldset>`;
}
// À brancher une fois la fenêtre ouverte : les sous-catégories suivent la catégorie, retoucher la sienne la retire
export function brancherCategorie(form, cats) {
  const zone = form.querySelector('.fi-sous'), voir = () => { zone.hidden = !zone.querySelector('input'); }; let choisie = zone.querySelector(':checked')?.value ?? '';
  form.querySelector('.fi-categories').addEventListener('change', (e) => { zone.querySelector('.gr-puces').innerHTML = pucesSous(cats, e.target.value, ''); choisie = ''; voir(); });
  zone.addEventListener('click', (e) => { const r = e.target.closest('input'); if (!r) return; if (r.value === choisie) { r.checked = false; choisie = ''; } else choisie = r.value; });
  voir();
}
export const categorieChoisie = (form) => ({ categorie: form.querySelector('[name=categorie]:checked')?.value ?? 'Autre', sous: form.querySelector('[name=sous]:checked')?.value ?? '' });
// Toutes les catégories dans une seule liste (lignes d'un ticket) : la valeur est « catégorie/sous »
export const optionsCategories = (cats, valeur) => { const l = cats.liste.flatMap((c) => [[c.cle + '/', c.nom], ...c.sous.map((s) => [`${c.cle}/${s.cle}`, `${c.nom} › ${s.nom}`])]); if (!l.some(([v]) => v === valeur)) l.unshift([valeur, cats.texte(...couper(valeur))]);
  return l.map(([v, t]) => `<option value="${echapper(v)}"${v === valeur ? ' selected' : ''}>${echapper(t)}</option>`).join(''); };
export const couper = (v) => { const i = String(v).indexOf('/'); return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)]; };

// ---------- Modifier mes catégories ----------
const ICONES = ['boutique', 'panier', 'couverts', 'lieu', 'avion', 'valise', 'sante', 'beaute', 'garderobe', 'loisir', 'livre', 'film', 'gym', 'foyer', 'lampe', 'cadeau', 'telephone', 'eclair', 'ours', 'feuille', 'soleil', 'tirelire', 'portefeuille', 'coeur', 'trophee', 'etoile'];
export async function ouvrirCategories(svg, apres) {
  const dlg = preparerFenetre('fi-dlg-cats'); dlg.setAttribute('aria-labelledby', 'fi-cats-t');
  const dessiner = async () => {
    const cats = lireCategories(await tousLesObjets());
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="fi-cats-t">Catégories</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <ul class="fi-liste">${cats.liste.map((c) => `<li><button type="button" class="fi-ligne" data-cat="${echapper(c.cle)}">${svg(c.icone)}<span>${echapper(c.nom)}${c.sous.length ? `<small>${c.sous.map((s) => echapper(s.nom)).join(', ')}</small>` : ''}</span></button></li>`).join('')}</ul>
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-cat-neuve" aria-label="Nouvelle catégorie">${svg('plus')}</button></div></div>`;
    dlg.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => modifier(cats.liste.find((c) => c.cle === b.dataset.cat)); });
    dlg.querySelector('#fi-cat-neuve').onclick = () => modifier(null);
  };
  const suite = async () => { if (dlg.open) await dessiner(); apres(); };
  const modifier = (c) => {
    let sous = structuredClone(c?.sous ?? []);
    fenetre(svg, 'fi-dlg-cat', c ? 'Catégorie' : 'Nouvelle catégorie', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(c?.nom ?? '')}"></label>
      <fieldset class="gr-groupe"><legend>Sous-catégories</legend><ul class="fi-sous-liste"></ul><div class="fi-sous-ajout"><input id="fi-sous-neuve" autocomplete="off" aria-label="Nouvelle sous-catégorie" placeholder="Ajouter"><button type="button" class="gr-rond" id="fi-sous-plus" aria-label="Ajouter la sous-catégorie">${svg('plus')}</button></div></fieldset>
      <fieldset class="gr-groupe fi-icones"><legend>Icône</legend><div class="gr-puces">${ICONES.map((i) => `<label class="gr-puce"><input type="radio" name="icone" value="${i}" aria-label="${i}"${i === (c?.icone ?? 'etoile') ? ' checked' : ''}>${svg(i)}</label>`).join('')}</div></fieldset>`, {
      existant: !!c, apres: suite,
      enregistrer: async (f) => { ajouter(); const nom = f.nom.value.trim(), neuve = { cle: c?.cle ?? nom, nom, icone: f.icone.value, sous: sous.filter((s) => s.nom.trim()).map((s) => ({ ...s, nom: s.nom.trim() })) }; if (!nom) return false;
        await garder((x) => { if (!c && x.liste.some((y) => y.cle === neuve.cle)) neuve.cle = nouvelId(); return { liste: c ? x.liste.map((y) => (y.cle === c.cle ? neuve : y)) : [...x.liste, neuve] }; }); },
      supprimer: () => garder((x) => ({ liste: x.liste.filter((y) => y.cle !== c.cle) })) });
    const d = document.getElementById('fi-dlg-cat'), ul = d.querySelector('.fi-sous-liste'), champ = d.querySelector('#fi-sous-neuve');
    const montrer = () => { ul.innerHTML = sous.map((s, i) => `<li><input data-s="${i}" autocomplete="off" aria-label="Sous-catégorie" value="${echapper(s.nom)}"><button type="button" class="gr-icone gr-icone-discrete" data-oter="${i}" aria-label="Retirer ${echapper(s.nom)}">${svg('fermer')}</button></li>`).join(''); };
    const ajouter = () => { const n = champ.value.trim(); if (!n) return; champ.value = ''; if (!sous.some((s) => plat(s.nom) === plat(n))) sous.push({ cle: sous.some((s) => s.cle === n) ? nouvelId() : n, nom: n }); montrer(); };
    ul.oninput = (e) => { if (e.target.dataset.s) sous[e.target.dataset.s].nom = e.target.value; };
    ul.onclick = (e) => { const b = e.target.closest('[data-oter]'); if (b) { sous = sous.filter((_, i) => i !== Number(b.dataset.oter)); montrer(); } };
    d.querySelector('#fi-sous-plus').onclick = ajouter; champ.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } };
    montrer();
  };
  await dessiner(); dlg.showModal();
}
