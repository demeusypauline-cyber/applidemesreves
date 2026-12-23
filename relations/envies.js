// Relations › Wishlist : des listes d'idées, chacune attribuée à une personne (moi ou n'importe quel contact).
// Une idée : titre, prix, photo, liens, notes. Coller un lien récupère le titre, le prix et la photo de la page,
// par mon script Drive (le navigateur n'a pas le droit de lire une autre page : voir garde-robe/drive-sync.gs, action « apercu »).
// Rangé comme le reste (objets « envie-liste » et « envie-idee », photos par idée) : synchro Drive et sauvegarde communes, rien dans le dépôt public.
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, reduirePhoto } from '../garde-robe/donnees.js';
import { contactsVisibles, nomComplet, avatar } from './contacts.js';
import { apercuLien } from '../garde-robe/synchro.js';

const euro = (n) => `${(Math.round(n * 100) / 100).toString().replace('.', ',')} €`;
export const lienValide = (u) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(String(u ?? '').trim());
export const liensDe = (texte) => [...new Set(String(texte ?? '').split(/[\s,]+/).map((x) => x.trim()).filter(lienValide))];
export const domaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const MOI = 'moi';
// idée générale (« une ceinture ») ou précise (« la ceinture de chez Céline ») ; à défaut, précise si elle a un lien ou un prix
export const genreDe = (i) => i.genre ?? ((i.liens ?? []).length || i.prix ? 'precis' : 'general');
const GENRES = [['precis', 'Précises'], ['general', 'Générales']];
// vraie idée (à offrir) ou inspi (une envie, un style, sans l'intention d'acheter) : les inspis ne comptent ni dans le nombre d'idées ni dans le total
export const sorteDe = (i) => i.sorte ?? 'idee';
const SORTES = [['idee', 'Idées'], ['inspi', 'Inspis']];
let genreVu = '', sorteVu = '';   // filtres (aucun = tout)
const pastillesGenre = () => `<div class="gr-puces ev-filtre" role="group" aria-label="Filtrer les idées">${SORTES.map(([k, t]) => `<button type="button" class="gr-puce" data-sorte="${k}" aria-pressed="${k === sorteVu}">${t}</button>`).join('')}${GENRES.map(([k, t]) => `<button type="button" class="gr-puce" data-genre="${k}" aria-pressed="${k === genreVu}">${t}</button>`).join('')}</div>`;
const miniatures = new Map();
// grille de vignettes façon « favoris d'une marque » : la photo d'abord, puis le nom et le prix
const grille = (svg, liste, sous = () => '') => `<ul class="ev-grille">${liste.map((i) => `<li class="ev-carte${i.offert ? ' ev-pris' : ''}${genreDe(i) === 'general' ? ' ev-general' : ''}${sorteDe(i) === 'inspi' ? ' ev-inspi' : ''}"><button type="button" class="ev-vignette" data-idee="${i.id}" aria-label="${echapper(i.titre)}">
  <span class="ev-photo${i.photoMaj ? '' : ' ev-sans'}"${i.photoMaj ? ` data-couv="${i.id}"` : ''}>${svg('cadeau')}</span>${sorteDe(i) === 'inspi' ? `<span class="ev-marque" role="img" aria-label="Inspi">${svg('etoile')}</span>` : ''}
  <span class="ev-legende"><b>${echapper(i.titre)}</b>${i.prix ? `<small>${euro(i.prix)}</small>` : ''}${sous(i) ? `<small class="ev-sous">${echapper(sous(i))}</small>` : ''}</span></button>
  <label class="ev-pris-case"><input type="checkbox" data-pris="${i.id}" ${i.offert ? 'checked' : ''} aria-label="Pris : ${echapper(i.titre)}"><span>${svg('coche')}</span></label></li>`).join('')}</ul>`;
async function remplirPhotos(racine) {
  for (const s of racine.querySelectorAll('[data-couv]')) {
    let url = miniatures.get(s.dataset.couv);
    if (!url) { const b = await lirePhoto(s.dataset.couv).catch(() => null); if (b) { url = URL.createObjectURL(b); miniatures.set(s.dataset.couv, url); } }
    if (url && s.isConnected) s.innerHTML = `<img src="${url}" alt="">`;
  }
}

// Une seule fois par personne : ses idées de l'ancien onglet Cadeaux deviennent une liste « Idées » dans la Wishlist.
// Identifiants fixes (pas de doublon, même si deux appareils le font) ; l'ancienne fiche n'est pas modifiée, elle est seulement marquée.
export async function reprendreCadeaux() {
  let fait = false;
  for (const c of await contactsVisibles()) {
    if (c.cadeauxRepris || !(c.cadeaux ?? []).length) continue;
    const t = Date.now(), liste = `envie-liste-${c.id}`;
    await enregistrerObjet({ id: liste, nature: 'envie-liste', nom: 'Idées', personne: c.id, cree: t, modifie: t });
    for (const [k, x] of c.cadeaux.entries()) {
      const url = lienValide(x.lien) ? [x.lien.trim()] : [];
      await enregistrerObjet({ id: `envie-idee-${c.id}-${k}`, nature: 'envie-idee', liste, titre: String(x.texte ?? '').trim() || 'Idée', prix: x.prix > 0 ? x.prix : null, liens: url,
        notes: !url.length && x.lien ? String(x.lien).trim() : '', etoiles: x.etoiles ?? 0, offert: !!x.offert, ...(x.offertLe ? { offertLe: x.offertLe } : {}), cree: t + k, modifie: t });
    }
    await enregistrerObjet({ ...c, cadeauxRepris: true, modifie: Date.now() }); fait = true;
  }
  return fait;
}

export async function afficherEnvies(conteneur, svg) {
  let listes = [], idees = [], contacts = [];
  const charger = async () => {
    await reprendreCadeaux();
    const tous = await tousLesObjets();
    listes = tous.filter((o) => !o.supprime && o.nature === 'envie-liste');
    idees = tous.filter((o) => !o.supprime && o.nature === 'envie-idee');
    contacts = await contactsVisibles();
  };
  await charger();
  let vue = 'listes', filtre = '';
  try { vue = sessionStorage.getItem('reves-onglet-envies') || 'listes'; } catch { /* par défaut */ }
  conteneur.innerHTML = `<div class="gr lo ev"><div class="sa-onglets" role="tablist" aria-label="Wishlist">${[['listes', 'Listes'], ['tout', 'Tout']].map(([k, t]) => `<button type="button" role="tab" data-vue="${k}" aria-selected="${k === vue}">${t}</button>`).join('')}</div>
    <div id="ev-liste"></div>
    <button type="button" class="gr-plus" id="ev-ajouter" aria-label="Ajouter une liste">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.ev');
  const nomPersonne = (id) => (id === MOI ? 'Moi' : (contacts.find((c) => c.id === id) ? nomComplet(contacts.find((c) => c.id === id)) : 'Sans personne'));

  async function dessinerTout() {
    // toutes les idées réunies, de toutes les listes ; des pastilles pour ne garder qu'une personne
    const parListe = new Map(listes.map((l) => [l.id, l]));
    const aVoir = idees.filter((i) => parListe.has(i.liste));
    const personnes = [...new Set(aVoir.map((i) => parListe.get(i.liste).personne))].filter((k) => k === MOI || contacts.some((c) => c.id === k)).sort((a, b) => (a === MOI ? -1 : b === MOI ? 1 : nomPersonne(a).localeCompare(nomPersonne(b), 'fr')));
    if (!personnes.includes(filtre)) filtre = '';
    const liste = aVoir.filter((i) => !filtre || parListe.get(i.liste).personne === filtre).filter((i) => !genreVu || genreDe(i) === genreVu).filter((i) => !sorteVu || sorteDe(i) === sorteVu)
      .sort((a, b) => (a.offert ? 1 : 0) - (b.offert ? 1 : 0) || (b.etoiles ?? 0) - (a.etoiles ?? 0) || (b.cree ?? 0) - (a.cree ?? 0));
    ecran.querySelector('#ev-liste').innerHTML = `${pastillesGenre()}${personnes.length > 1 ? `<div class="gr-puces ev-filtre" role="group" aria-label="Pour qui">${personnes.map((k) => `<button type="button" class="gr-puce" data-pour="${echapper(k)}" aria-pressed="${k === filtre}">${echapper(nomPersonne(k))}</button>`).join('')}</div>` : ''}
      ${liste.length ? grille(svg, liste, (i) => `${nomPersonne(parListe.get(i.liste).personne)} · ${parListe.get(i.liste).nom}`) : '<p class="gr-vide">Aucune idée pour l’instant.</p>'}`;
    await remplirPhotos(ecran);
  }
  async function dessiner() {
    ecran.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-selected', b.dataset.vue === vue));
    ecran.querySelector('#ev-ajouter').hidden = vue === 'tout';
    if (vue === 'tout') return dessinerTout();
    const groupes = new Map();
    for (const l of listes) { const k = contacts.some((c) => c.id === l.personne) || l.personne === MOI ? l.personne : ''; groupes.set(k, [...(groupes.get(k) ?? []), l]); }
    const ordre = [...groupes.keys()].sort((a, b) => (a === MOI ? -1 : b === MOI ? 1 : a === '' ? 1 : b === '' ? -1 : nomPersonne(a).localeCompare(nomPersonne(b), 'fr')));
    ecran.querySelector('#ev-liste').innerHTML = ordre.length ? (await Promise.all(ordre.map(async (k) => {
      const c = contacts.find((x) => x.id === k);
      return `<section class="ev-personne"><h2>${c ? await avatar(c, 'ev-avatar re-avatar') : ''}<span>${echapper(nomPersonne(k))}</span></h2><ul class="lo-cartes">${groupes.get(k).sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0)).map((l) => {
        const mes = idees.filter((i) => i.liste === l.id && sorteDe(i) === 'idee'), reste = mes.filter((i) => !i.offert), total = reste.reduce((t, i) => t + (i.prix || 0), 0);
        return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-liste="${l.id}"><span class="lo-icone">${svg('cadeau')}</span>
          <span class="lo-texte"><b>${echapper(l.nom)}</b><small>${[reste.length ? `${reste.length} idée${reste.length > 1 ? 's' : ''}` : mes.length ? 'Tout est pris' : 'Aucune idée', total ? euro(total) : ''].filter(Boolean).join(' · ')}</small></span></button></li>`;
      }).join('')}</ul></section>`;
    }))).join('') : '<p class="gr-vide">Ma première liste : appuie sur +.</p>';
  }
  const recharger = async () => { await charger(); await dessiner(); };
  ecran.addEventListener('change', async (e) => {
    const p = e.target.closest('[data-pris]'); if (!p) return;
    const i = idees.find((x) => x.id === p.dataset.pris); if (!i) return;
    await enregistrerObjet({ ...i, offert: p.checked, modifie: Date.now() }); await recharger();
  });
  ecran.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vue]'); if (v) { vue = v.dataset.vue; try { sessionStorage.setItem('reves-onglet-envies', vue); } catch { /* non gardé */ } return dessiner(); }
    const so = e.target.closest('[data-sorte]'); if (so) { sorteVu = sorteVu === so.dataset.sorte ? '' : so.dataset.sorte; return dessiner(); }
    const g = e.target.closest('[data-genre]'); if (g) { genreVu = genreVu === g.dataset.genre ? '' : g.dataset.genre; return dessiner(); }
    const pour = e.target.closest('[data-pour]'); if (pour) { filtre = filtre === pour.dataset.pour ? '' : pour.dataset.pour; return dessiner(); }
    const id = e.target.closest('[data-idee]'); if (id) { const i = idees.find((x) => x.id === id.dataset.idee); return ouvrirIdee(svg, i, listes.find((l) => l.id === i?.liste), async () => { miniatures.clear(); await recharger(); }); }
    const l = e.target.closest('[data-liste]'); if (l) return ouvrirContenu(svg, l.dataset.liste, recharger);
    if (e.target.closest('#ev-ajouter')) return ouvrirListe(svg, null, contacts, async (n) => { await recharger(); ouvrirContenu(svg, n.id, recharger); });
  });
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  await dessiner();
}

// Créer ou modifier une liste : nom et personne
function ouvrirListe(svg, liste, contacts, apres) {
  const dlg = preparerFenetre('ev-dlg-liste');
  dlg.setAttribute('aria-labelledby', 'ev-titre-liste');
  const l = liste ? structuredClone(liste) : { id: nouvelId(), nature: 'envie-liste', nom: '', personne: MOI, cree: Date.now() };
  const choix = [{ id: MOI, nom: 'Moi' }, ...contacts.map((c) => ({ id: c.id, nom: nomComplet(c) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))];
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ev-titre-liste">${liste ? echapper(l.nom) : 'Nouvelle liste'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" placeholder="Ex. Noël, Anniversaire" value="${echapper(l.nom)}"></label>
    <fieldset class="gr-groupe ev-personnes"><legend>Pour qui</legend><div class="gr-puces lo-choix">
      ${choix.map((c) => `<label class="gr-puce"><input type="radio" name="personne" value="${echapper(c.id)}" ${c.id === l.personne ? 'checked' : ''}>${echapper(c.nom)}</label>`).join('')}
      <label class="gr-recherche lo-cherche-champ">${svg('recherche')}<input type="search" class="lo-cherche" data-cherche autocomplete="off" placeholder="Chercher une personne" aria-label="Chercher une personne"></label></div></fieldset>
    <div class="gr-actions">${liste ? `<button type="button" class="gr-icone gr-icone-discrete" id="ev-supprimer-liste" aria-label="Supprimer la liste">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form'), c = form.querySelector('.lo-choix'), champ = c.querySelector('[data-cherche]');
  // seule la personne choisie est visible ; taper un nom montre les autres
  const filtrer = (q) => { const m = q.trim().toLowerCase(); c.querySelectorAll('.gr-puce').forEach((x) => { x.hidden = !x.querySelector('input:checked') && x.querySelector('input').value !== MOI && !(m.length >= 1 && x.textContent.toLowerCase().includes(m)); }); };
  filtrer('');
  champ.addEventListener('input', () => { filtrer(champ.value); c.classList.add('ouvert'); });
  champ.addEventListener('focus', () => c.classList.add('ouvert'));
  champ.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== champ && !c.contains(document.activeElement)) { champ.value = ''; filtrer(''); c.classList.remove('ouvert'); } }, 150));
  c.addEventListener('change', (ev) => { if (ev.target !== champ) { champ.value = ''; filtrer(''); c.classList.remove('ouvert'); } });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const nom = form.nom.value.trim(); if (!nom) return;
    const n = { ...l, nom, personne: form.querySelector('[name=personne]:checked')?.value ?? MOI, modifie: Date.now() };
    await enregistrerObjet(n); dlg.close(); apres?.(n);
  });
  dlg.querySelector('#ev-supprimer-liste')?.addEventListener('click', async () => {
    const idees = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === l.id);
    dlg.close(); document.getElementById('ev-dlg-contenu')?.close();
    for (const i of idees) await (await import('../garde-robe/donnees.js')).supprimerObjet(i.id);
    await supprimerAnnulable(l, 'Liste', svg); apres?.(null);
  });
  dlg.showModal();
  if (!liste) form.nom.focus();
}

// Le contenu d'une liste : ses idées
async function ouvrirContenu(svg, listeId, apres) {
  const dlg = preparerFenetre('ev-dlg-contenu');
  dlg.setAttribute('aria-labelledby', 'ev-titre-contenu');
  let l, contacts = await contactsVisibles();
  async function dessiner() {
    const tous = await tousLesObjets();
    l = tous.find((o) => o.id === listeId && !o.supprime); if (!l) return dlg.open && dlg.close();
    const mes = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === l.id)
      .filter((i) => !genreVu || genreDe(i) === genreVu).filter((i) => !sorteVu || sorteDe(i) === sorteVu)
      .sort((a, b) => (a.offert ? 1 : 0) - (b.offert ? 1 : 0) || (b.etoiles ?? 0) - (a.etoiles ?? 0) || (b.cree ?? 0) - (a.cree ?? 0));
    const c = contacts.find((x) => x.id === l.personne);
    dlg.innerHTML = `<div class="gr-form ev-contenu">
      <div class="gr-entete"><h1 id="ev-titre-contenu">${echapper(l.nom)}</h1><button type="button" class="gr-icone gr-icone-discrete" data-modifier-liste aria-label="Modifier la liste">${svg('crayon')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <p class="ev-pour">Pour <b>${echapper(l.personne === MOI ? 'moi' : c ? nomComplet(c) : '—')}</b></p>
      ${pastillesGenre()}
      ${mes.length ? grille(svg, mes) : '<p class="gr-vide">Aucune idée : appuie sur +.</p>'}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" data-ajouter-idee aria-label="Ajouter une idée">${svg('plus')}</button></div></div>`;
    await remplirPhotos(dlg);
    return mes;
  }
  dlg.onclick = async (e) => {
    if (e.target.closest('[data-fermer]')) { dlg.close(); return apres?.(); }
    const so = e.target.closest('[data-sorte]'); if (so) { sorteVu = sorteVu === so.dataset.sorte ? '' : so.dataset.sorte; return dessiner(); }
    const g = e.target.closest('[data-genre]'); if (g) { genreVu = genreVu === g.dataset.genre ? '' : g.dataset.genre; return dessiner(); }
    if (e.target.closest('[data-modifier-liste]')) return ouvrirListe(svg, l, contacts, async (n) => { if (!n) return apres?.(); await dessiner(); apres?.(); });
    if (e.target.closest('[data-ajouter-idee]')) return ouvrirIdee(svg, null, l, async () => { miniatures.clear(); await dessiner(); apres?.(); });
    const o = e.target.closest('[data-idee]');
    if (o) return ouvrirIdee(svg, (await tousLesObjets()).find((x) => x.id === o.dataset.idee), l, async () => { miniatures.clear(); await dessiner(); apres?.(); });
  };
  dlg.onchange = async (e) => {
    const p = e.target.closest('[data-pris]'); if (!p) return;
    const i = (await tousLesObjets()).find((x) => x.id === p.dataset.pris); if (!i) return;
    await enregistrerObjet({ ...i, offert: p.checked, modifie: Date.now() }); await dessiner(); apres?.();
  };
  await dessiner();
  if (!dlg.open) dlg.showModal();
}

// Une idée : titre, prix, photo, liens, notes
function ouvrirIdee(svg, element, liste, apres) {
  const dlg = preparerFenetre('ev-dlg-idee');
  dlg.setAttribute('aria-labelledby', 'ev-titre-idee');
  const i = element ? structuredClone(element) : { id: nouvelId(), nature: 'envie-idee', liste: liste.id, titre: '', liens: [], genre: 'general', cree: Date.now() };
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ev-titre-idee">${element ? echapper(i.titre) : 'Nouvelle idée'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <fieldset class="gr-groupe"><legend>Nature</legend><div class="gr-puces">${[['idee', 'Vraie idée'], ['inspi', 'Inspi']].map(([k, t]) => `<label class="gr-puce"><input type="radio" name="sorte" value="${k}" ${sorteDe(i) === k ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
    <fieldset class="gr-groupe"><legend>Type d’idée</legend><div class="gr-puces">${[['general', 'Générale'], ['precis', 'Précise']].map(([k, t]) => `<label class="gr-puce"><input type="radio" name="genre" value="${k}" ${genreDe(i) === k ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
    <label class="gr-champ">Lien<span class="ev-lien-ligne"><textarea name="liens" rows="2" autocomplete="off" inputmode="url" placeholder="Colle un lien (un par ligne)">${echapper((i.liens ?? []).join('\n'))}</textarea>
      <button type="button" class="gr-rond" id="ev-recuperer" aria-label="Récupérer le titre, le prix et la photo du lien">${svg('synchro')}</button></span></label>
    <p class="ev-statut" id="ev-statut" role="status" aria-live="polite" hidden></p>
    <label class="gr-champ">Idée<input name="titre" required autocomplete="off" value="${echapper(i.titre)}"></label>
    <label class="gr-champ">Prix<input name="prix" inputmode="decimal" autocomplete="off" placeholder="€" value="${i.prix ? String(i.prix).replace('.', ',') : ''}"></label>
    <div class="lo-zone-photo"><span class="lo-couv lo-apercu" id="ev-apercu">${svg('cadeau')}</span>
      <label class="gr-icone lo-ajout-photo" aria-label="Ajouter ou changer la photo">${svg('photo')}<input type="file" accept="image/*" id="ev-fichier" hidden></label>
      <button type="button" class="gr-icone gr-icone-discrete" id="ev-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button></div>
    <label class="gr-champ">Notes<textarea name="notes" rows="3">${echapper(i.notes ?? '')}</textarea></label>
    <div class="ev-envie"><span>Envie</span><button type="button" class="re-etoiles" id="ev-etoiles" aria-label="Envie : ${i.etoiles ?? 0} sur 3">${[1, 2, 3].map((k) => `<span${k <= (i.etoiles ?? 0) ? ' data-pleine' : ''}>${svg('etoile')}</span>`).join('')}</button></div>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="ev-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form'), statut = form.querySelector('#ev-statut');
  let etoiles = i.etoiles ?? 0, photo = null;   // photo : nouvelle image (Blob) ou 'retirer'
  form.querySelector('#ev-etoiles').addEventListener('click', (e) => {
    etoiles = (etoiles + 1) % 4; const b = e.currentTarget; b.setAttribute('aria-label', `Envie : ${etoiles} sur 3`);
    b.querySelectorAll('span').forEach((s, k) => { if (k < etoiles) s.setAttribute('data-pleine', ''); else s.removeAttribute('data-pleine'); });
  });
  const apercu = form.querySelector('#ev-apercu'), retirer = form.querySelector('#ev-retirer-photo');
  const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('cadeau'); retirer.hidden = !url; };
  if (i.photoMaj) lirePhoto(i.id).then((b) => { if (b) montrer(URL.createObjectURL(b)); }).catch(() => {});
  form.querySelector('#ev-fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (!f) return; photo = await reduirePhoto(f, 700); montrer(URL.createObjectURL(photo)); });
  retirer.addEventListener('click', () => { photo = 'retirer'; montrer(''); });

  // une idée avec un lien devient précise, sauf si j'ai déjà choisi moi-même
  let choisi = !!element;
  form.querySelectorAll('[name=genre]').forEach((r) => r.addEventListener('change', () => { choisi = true; }));
  const preciser = () => { if (!choisi && liensDe(form.liens.value).length) form.querySelector('[name=genre][value=precis]').checked = true; };
  form.liens.addEventListener('input', preciser);
  // lien collé : titre, prix et photo de la page, sans jamais écraser ce que j'ai déjà écrit
  let dernier = '';
  const dire = (t) => { statut.hidden = !t; statut.textContent = t; };
  async function recuperer(force) {
    const url = liensDe(form.liens.value)[0]; if (!url || (url === dernier && !force)) return;
    dernier = url; dire('Je regarde le lien…');
    try {
      const r = await apercuLien(url), trouve = [];
      if (r.titre && !form.titre.value.trim()) { form.titre.value = r.titre.slice(0, 160); trouve.push('titre'); }
      if (r.prix && !form.prix.value.trim()) { form.prix.value = String(r.prix).replace('.', ','); trouve.push('prix'); }
      if (r.data && !photo && !apercu.querySelector('img')) {
        const bin = atob(r.data), a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
        photo = await reduirePhoto(new File([a], 'lien', { type: r.type || 'image/jpeg' }), 700); montrer(URL.createObjectURL(photo)); trouve.push('photo');
      }
      preciser();
      dire(trouve.length ? `Trouvé : ${trouve.join(', ')}` : 'Rien de nouveau trouvé sur cette page');
    } catch (err) { dire(err.message); dernier = ''; }
  }
  form.liens.addEventListener('change', () => recuperer(false));
  form.liens.addEventListener('paste', () => setTimeout(() => recuperer(false), 50));
  form.querySelector('#ev-recuperer').addEventListener('click', () => recuperer(true));

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const titre = form.titre.value.trim(); if (!titre) return;
    const prix = Number(String(form.prix.value).replace(/\s/g, '').replace(',', '.'));
    const n = { ...i, titre, prix: prix > 0 ? prix : null, liens: liensDe(form.liens.value), notes: form.notes.value.trim(), etoiles, genre: form.querySelector('[name=genre]:checked')?.value ?? 'general', sorte: form.querySelector('[name=sorte]:checked')?.value ?? 'idee', modifie: Date.now(),
      ...(photo === 'retirer' ? { photoMaj: null } : photo ? { photoMaj: Date.now() } : {}) };
    await enregistrerObjet(n);
    if (photo === 'retirer') await enregistrerPhoto(i.id, null); else if (photo) await enregistrerPhoto(i.id, photo);
    dlg.close(); apres?.();
  });
  dlg.querySelector('#ev-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(i, 'Idée', svg); apres?.(); });
  dlg.showModal();
  if (!element) form.liens.focus();
}
