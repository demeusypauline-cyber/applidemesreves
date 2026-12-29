// Sphère Inspiration : un carnet d'idées avec étiquettes, et une collection de citations (favori, citation du jour).
// Natures : « idee » {titre, texte, etiquette} · « citation » {texte, auteur, favori}
import { echapper, supprimerAnnulable, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

export const ETIQUETTES = ['Déco', 'Projet', 'Cadeau', 'Tenue', 'Voyage', 'Autre'];
const charger = async (nature) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === nature);

// Citation du jour : une par jour, la même toute la journée (tirage déterministe sur la date) ; les favorites passent en premier.
export function citationDuJour(citations, date) {
  // les citations ajoutées aujourd'hui n'entrent pas dans le tirage : la citation du jour ne change pas quand on en ajoute une
  const debutJour = new Date(date + 'T00:00:00').getTime();
  const anciennes = citations.filter((c) => (c.cree ?? 0) < debutJour);
  if (!anciennes.length) return citations.length ? [...citations].sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0))[0] : null;
  const liste = [...anciennes].sort((a, b) => (a.id ?? '').localeCompare(b.id ?? ''));
  const graine = [...date].reduce((t, c) => t + c.charCodeAt(0) * 31, 0);
  const favorites = liste.filter((c) => c.favori);
  const bassin = favorites.length && graine % 2 === 0 ? favorites : liste;
  return bassin[graine % bassin.length];
}
const sans = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const filtrerIdees = (idees, etiquette, mot) => idees.filter((i) => (!etiquette || i.etiquette === etiquette) && (!mot || sans(`${i.titre ?? ''} ${i.texte ?? ''}`).includes(sans(mot))));

const jourLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const vide = (svg, texte) => `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${texte}</span></button></div>`;

// Une idée devient un voyage, un article de courses ou un objectif : le titre est repris, l'idée reste dans le carnet.
const TRANSFORMATIONS = [['voyage', 'avion', 'Voyage'], ['wishlist', 'cadeau', 'Wishlist'], ['objectif', 'cible', 'Objectif'], ['tache', 'afaire', 'Ménage'], ['courses', 'boutique', 'Courses'], ['film', 'film', 'Film'], ['serie', 'serie', 'Série'], ['livre', 'livre', 'Livre']];
export async function transformer(idee, vers, svg, apres) {
  const titre = (idee.titre ?? '').trim();
  if (vers === 'voyage') { const { nouveauVoyage, enregistrer } = await import('../voyages/commun.js'); await enregistrer({ ...(await nouveauVoyage()), destination: titre, notes: idee.texte ?? '' }); location.hash = '#/voyages/liste'; }
  else if (vers === 'wishlist') { const { ajouterAMaWishlist } = await import('../relations/envies.js'); await ajouterAMaWishlist(titre, idee.texte ?? ''); location.hash = '#/relations/wishlist'; }
  else if (vers === 'tache') { await enregistrerObjet({ id: nouvelId(), nature: 'tache-maison', nom: titre, piece: '', tous: 7, debut: jourLocal(), cree: Date.now(), modifie: Date.now() }); location.hash = '#/maison/menage'; }
  else if (vers === 'film' || vers === 'serie') { await enregistrerObjet({ id: nouvelId(), nature: 'film', titre, type: vers === 'film' ? 'Film' : 'Série', statut: 'À voir', cree: Date.now(), modifie: Date.now() }); location.hash = vers === 'film' ? '#/cinematheque/films' : '#/cinematheque/series'; }
  else if (vers === 'livre') { await enregistrerObjet({ id: nouvelId(), nature: 'livre', titre, statut: 'À lire', cree: Date.now(), modifie: Date.now() }); location.hash = '#/cinematheque/livres'; }
  else if (vers === 'idee') { await enregistrerObjet({ id: nouvelId(), nature: 'idee', titre, texte: idee.texte ?? '', etiquette: 'Autre', cree: Date.now(), modifie: Date.now() }); location.hash = '#/inspiration/idees'; }
  else if (vers === 'courses') { const { ajouterArticles } = await import('../maison/cuisine.js'); await ajouterArticles([titre.toLowerCase()]); location.hash = '#/maison/courses'; }
  else if (vers === 'objectif') { const { ouvrirSmart } = await import('../objectifs/objectifs.js'); await ouvrirSmart(svg, null, apres, { intitule: titre }); }
}

// ---------- Idées ----------
export async function afficherIdees(conteneur, svg) {
  let etiquette = '', mot = '';
  const toutes = async () => (await charger('idee')).sort((a, b) => (b.modifie ?? 0) - (a.modifie ?? 0));
  const dessiner = async () => {
    const idees = await toutes(), liste = filtrerIdees(idees, etiquette, mot);
    conteneur.innerHTML = `<div class="gr in"><label class="gr-recherche">${svg('recherche')}<input type="search" id="in-chercher" aria-label="Chercher" placeholder="Rechercher" value="${echapper(mot)}"></label>
      <div class="gr-puces" role="group" aria-label="Étiquette">${[['', 'Toutes'], ...ETIQUETTES.map((e) => [e, e])].map(([v, t]) => `<button type="button" class="gr-puce" data-etiquette="${v}" aria-pressed="${v === etiquette}"><span>${t}</span></button>`).join('')}</div>
      ${idees.length ? (liste.length ? `<ul class="in-cartes">${liste.map((i) => `<li><button type="button" class="in-carte" data-idee="${i.id}"><b>${echapper(i.titre || 'Sans titre')}</b>${i.texte ? `<span>${echapper(i.texte.slice(0, 140))}</span>` : ''}<small>${echapper(i.etiquette ?? '')}</small></button></li>`).join('')}</ul>` : '<div class="gr-vide"><p>Aucun résultat.</p></div>') : vide(svg, 'Ma première idée')}
      <button type="button" class="gr-plus" id="in-ajouter" aria-label="Ajouter une idée">${svg('plus')}</button></div>`;
    const ouvrir = (i) => fenetre(svg, 'in-dlg-idee', i ? 'Idée' : 'Nouvelle idée', `<label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(i?.titre ?? '')}"></label>
      <label class="gr-champ">Détails<textarea name="texte" rows="5">${echapper(i?.texte ?? '')}</textarea></label>
      <fieldset class="gr-groupe"><legend>Étiquette</legend><div class="gr-puces">${ETIQUETTES.map((e) => `<label class="gr-puce"><input type="radio" name="etiquette" value="${e}"${(i ? i.etiquette ?? 'Autre' : etiquette || 'Autre') === e ? ' checked' : ''}><span>${e}</span></label>`).join('')}</div></fieldset>
      ${i ? `<fieldset class="gr-groupe in-transformer"><legend>En faire…</legend><div class="gr-puces">${TRANSFORMATIONS.map(([k, ic, nom]) => `<button type="button" class="gr-puce" data-transformer="${k}">${svg(ic)}<span>${nom}</span></button>`).join('')}</div></fieldset>` : ''}`, {
      existant: !!i, apres: dessiner, supprimer: () => supprimerAnnulable(i, i.titre, svg),
      enregistrer: async (f) => { if (!f.titre.value.trim()) return false; await enregistrerObjet({ ...(i ?? { id: nouvelId(), nature: 'idee', cree: Date.now() }), titre: f.titre.value.trim(), texte: f.texte.value.trim(), etiquette: f.etiquette.value, modifie: Date.now() }); if (!i) { mot = ''; if (etiquette && f.etiquette.value !== etiquette) etiquette = ''; } } });   // la nouvelle idée prend l'étiquette affichée et se voit tout de suite
    conteneur.querySelectorAll('#in-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-idee]').forEach((b) => { b.onclick = () => { const i = idees.find((x) => x.id === b.dataset.idee); ouvrir(i); document.querySelector('#in-dlg-idee')?.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-transformer]'); if (!t) return; e.preventDefault(); document.querySelector('#in-dlg-idee').close(); await transformer(i, t.dataset.transformer, svg, dessiner); }); }; });
    conteneur.querySelectorAll('[data-etiquette]').forEach((b) => { b.onclick = () => { etiquette = b.dataset.etiquette; dessiner(); }; });
    const c = conteneur.querySelector('#in-chercher'); c.oninput = () => { mot = c.value; const pos = c.selectionStart; dessiner().then(() => { const n = conteneur.querySelector('#in-chercher'); n.focus(); n.setSelectionRange(pos, pos); }); };
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}

// ---------- Citations ----------
export async function afficherCitations(conteneur, svg) {
  const dessiner = async () => {
    const citations = (await charger('citation')).sort((a, b) => Number(!!b.favori) - Number(!!a.favori) || (b.cree ?? 0) - (a.cree ?? 0));
    const jour = citationDuJour(citations, jourLocal());
    conteneur.innerHTML = `<div class="gr in">${jour ? `<blockquote class="in-jour"><p>${echapper(jour.texte)}</p>${jour.auteur ? `<footer>${echapper(jour.auteur)}</footer>` : ''}</blockquote>` : ''}
      ${citations.length ? `<ul class="in-cartes">${citations.map((c) => `<li class="in-citation"><button type="button" class="in-carte" data-citation="${c.id}"><span>${echapper(c.texte)}</span>${c.auteur ? `<small>${echapper(c.auteur)}</small>` : ''}</button><button type="button" class="gr-icone gr-icone-discrete" data-favori="${c.id}" aria-pressed="${!!c.favori}" aria-label="Favori">${svg('coeur')}</button></li>`).join('')}</ul>` : vide(svg, 'Ma première citation')}
      <button type="button" class="gr-plus" id="in-ajouter" aria-label="Ajouter une citation">${svg('plus')}</button></div>`;
    const ouvrir = (c) => fenetre(svg, 'in-dlg-citation', c ? 'Citation' : 'Nouvelle citation', `<label class="gr-champ">Citation<textarea name="texte" required rows="4">${echapper(c?.texte ?? '')}</textarea></label><label class="gr-champ">Auteur<input name="auteur" autocomplete="off" value="${echapper(c?.auteur ?? '')}"></label>`, {
      existant: !!c, apres: dessiner, supprimer: () => supprimerAnnulable(c, 'Citation', svg),
      enregistrer: async (f) => { if (!f.texte.value.trim()) return false; await enregistrerObjet({ ...(c ?? { id: nouvelId(), nature: 'citation', cree: Date.now() }), texte: f.texte.value.trim(), auteur: f.auteur.value.trim(), modifie: Date.now() }); } });
    conteneur.querySelectorAll('#in-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-citation]').forEach((b) => { b.onclick = () => ouvrir(citations.find((x) => x.id === b.dataset.citation)); });
    conteneur.querySelectorAll('[data-favori]').forEach((b) => { b.onclick = async () => { const c = citations.find((x) => x.id === b.dataset.favori); await enregistrerObjet({ ...c, favori: !c.favori, modifie: Date.now() }); dessiner(); }; });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
