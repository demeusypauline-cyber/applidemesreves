// Relations › Wishlist : des listes d'idées, chacune attribuée à une personne (moi ou n'importe quel contact).
// Une idée : titre, prix, photo, liens, notes. Coller un lien récupère le titre, le prix et la photo de la page,
// par mon script Drive (le navigateur n'a pas le droit de lire une autre page : voir garde-robe/drive-sync.gs, action « apercu »).
// Rangé comme le reste (objets « envie-liste » et « envie-idee », photos par idée) : synchro Drive et sauvegarde communes, rien dans le dépôt public.
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, reduirePhoto, supprimerObjet } from '../garde-robe/donnees.js';
import { contactsVisibles, nomComplet, avatar, aujourdhui } from './contacts.js';
import { apercuLien } from '../garde-robe/synchro.js';

const euro = (n) => `${(Math.round(n * 100) / 100).toString().replace('.', ',')} €`;
export const lienValide = (u) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(String(u ?? '').trim());
export const liensDe = (texte) => [...new Set(String(texte ?? '').split(/[\s,]+/).map((x) => x.trim()).filter(lienValide))];
export const domaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const MOI = 'moi';
// idée générale (« une ceinture ») ou précise (« la ceinture de chez Céline ») ; à défaut, précise si elle a un lien ou un prix
export const genreDe = (i) => i.genre ?? ((i.liens ?? []).length || i.prix ? 'precis' : 'general');
const GENRES = [['general', 'Inspiration'], ['precis', 'Idées']];   // les deux onglets du haut
// statut : Idée, Souhaité, Acheté. Pour mes propres listes, « idée » et « souhaité » reviennent au même : il n'y a pas « idée ».
const STATUTS = [['idee', 'Idée'], ['souhaite', 'Souhaité'], ['achete', 'Acheté']];
let listesConnues = new Map();   // identifiant de liste → liste
export const statutDe = (i) => i.statut ?? (i.offert ? 'achete' : listesConnues.get(i.liste)?.personne === MOI ? 'souhaite' : 'idee');
let genreVu = '', statutVu = '', tagVu = '';   // filtres (aucun = tout)
// pastilles : statut, genre (précises / générales) puis les catégories présentes dans ce qu'on regarde
const pastilles = (svg, idees = [], tagsCrees = []) => {
  const sts = STATUTS.filter(([k]) => idees.some((i) => statutDe(i) === k));
  const bouton = (attr, k, t, vu) => `<button type="button" class="gr-puce" data-${attr}="${echapper(k)}" aria-pressed="${k === vu}">${echapper(t)}</button>`;
  const tags = [...new Set([...idees.flatMap((i) => i.tags ?? []), ...tagsCrees])].sort((x, y) => x.localeCompare(y, 'fr'));
  const creer = `<form class="re-ajout ev-form-tag" data-nouveau-tag><label class="gr-champ"><span class="sr">Créer un label</span><input name="tag" autocomplete="off" placeholder="Créer un label"></label><button type="submit" class="gr-rond" aria-label="Créer ce label">${svg('plus')}</button></form>`;
  return `${creer}<div class="gr-puces ev-filtre" role="group" aria-label="Filtrer les idées">${sts.length > 1 ? sts.map(([k, t]) => bouton('statut-filtre', k, t, statutVu)).join('') : ''}${tags.map((t) => bouton('tag', t, `#${t}`, tagVu)).join('')}</div>`;
};
const onglets = () => `<div class="sa-onglets ev-onglets" role="tablist" aria-label="Inspiration ou idées">${GENRES.map(([k, t]) => `<button type="button" role="tab" data-genre="${k}" aria-selected="${k === (genreVu || 'precis')}">${t}</button>`).join('')}</div>`;
const tagsCreesDe = (tous, personne) => tous.filter((o) => !o.supprime && o.nature === 'envie-tag' && o.personne === personne).map((o) => o.nom);
async function creerTag(nom, personne) {   // un tag créé reste à cette personne : il n'est pas proposé aux autres
  nom = String(nom ?? '').trim().replace(/^#/, ''); if (!nom) return false;
  const tous = await tousLesObjets();
  if (tagsCreesDe(tous, personne).some((x) => x.toLowerCase() === nom.toLowerCase())) return nom;
  const t = Date.now(); await enregistrerObjet({ id: nouvelId(), nature: 'envie-tag', nom, personne, cree: t, modifie: t });
  return nom;
}
const passeFiltres = (i) => genreDe(i) === (genreVu || 'precis') && (!statutVu || statutDe(i) === statutVu) && (!tagVu || (i.tags ?? []).includes(tagVu));
const ordre = (a, b) => (statutDe(a) === 'achete' ? 1 : 0) - (statutDe(b) === 'achete' ? 1 : 0) || (b.coeurs ?? 0) - (a.coeurs ?? 0) || (b.cree ?? 0) - (a.cree ?? 0);   // fiabilité d'abord, acheté en dernier
// anti-wishlist : ce qu'une personne ne veut pas (ou que je ne dois pas offrir), en quelques mots ; rangé par personne, pas par liste
const evitesDe = (tous, personne) => tous.filter((o) => !o.supprime && o.nature === 'envie-evite' && o.personne === personne).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
export const idee_a_eviter = (titre, evites) => evites.find((e) => String(titre).toLowerCase().includes(String(e.texte).toLowerCase()) && e.texte.trim());
const miniatures = new Map();
// grille de vignettes façon « favoris d'une marque » : la photo d'abord, puis le nom et le prix.
// Une idée générale montre son vision board (ses inspis en mosaïque) ; une idée précise dit à quelle idée elle répond.
// ctx : { inspis: idée → [identifiants de photos d'inspi], tous: toutes les idées, sous: ligne en plus }
const grille = (svg, liste, ctx = {}) => `<ul class="ev-grille">${liste.map((i) => {
  const general = genreDe(i) === 'general', vision = general ? (ctx.inspis?.get(i.id) ?? []) : [], achete = statutDe(i) === 'achete';
  const articles = general ? (ctx.tous ?? []).filter((x) => x.parent === i.id).length : 0, parent = !general && i.parent ? (ctx.tous ?? []).find((x) => x.id === i.parent) : null;
  const pour = listesConnues.get(i.liste)?.personne !== MOI ? (STATUTS.find(([k]) => k === statutDe(i))?.[1] ?? '') : '';
  const boutique = !general && lienValide(i.liens?.[0]) ? domaine(i.liens[0]) : '', baisse = i.prixAvant > i.prix && !achete ? Math.round((1 - i.prix / i.prixAvant) * 100) : 0;
  const sous = [pour, parent ? `Pour : ${parent.titre}` : '', articles ? `${articles} article${articles > 1 ? 's' : ''} trouvé${articles > 1 ? 's' : ''}` : '', boutique, ctx.sous?.(i) ?? ''].filter(Boolean).join(' · ');
  return `<li class="ev-carte${achete ? ' ev-pris' : ''}${general ? ' ev-general' : ''}"><button type="button" class="ev-vignette" data-idee="${i.id}" aria-label="${echapper(i.titre)}">
  <span class="ev-photo${i.photoMaj || i.photoUrl || vision.length ? '' : ' ev-sans'}${vision.length ? ' ev-mosaique' : ''}"${vision.length ? ` data-mosaique="${vision.slice(0, 4).join(',')}"` : i.photoMaj ? ` data-couv="${i.id}"` : i.photoUrl ? ` data-url="${echapper(i.photoUrl)}"` : ''}>${svg('cadeau')}</span>
  <span class="ev-legende"><b>${echapper(i.titre)}</b>${i.coeurs ? `<span class="ev-note ev-coeurs" role="img" aria-label="Préférence : ${i.coeurs} sur 3">${[1, 2, 3].map((k) => `<span${k <= i.coeurs ? ' data-pleine' : ''}>${svg('coeur')}</span>`).join('')}</span>` : ''}${i.prix ? `<small class="ev-prix">${baisse ? `<s>${euro(i.prixAvant)}</s> ` : ''}${euro(i.prix)}${baisse ? ` <span class="ev-baisse">−${baisse} %</span>` : ''}</small>` : ''}${sous ? `<small class="ev-sous">${echapper(sous)}</small>` : ''}</span></button>
  ${!general && lienValide(i.liens?.[0]) ? `<a class="ev-aller" href="${echapper(i.liens[0])}" target="_blank" rel="noopener noreferrer" aria-label="Voir sur le site : ${echapper(i.titre)}">${svg('lien')}</a>` : ''}
  ${general ? '' : `<label class="ev-pris-case"><input type="checkbox" data-pris="${i.id}" ${achete ? 'checked' : ''} aria-label="Acheté : ${echapper(i.titre)}"><span>${svg('coche')}</span></label>`}</li>`;
}).join('')}</ul>`;
const urlPhoto = async (id) => {
  let url = miniatures.get(id);
  if (!url) { const b = await lirePhoto(id).catch(() => null); if (b) { url = URL.createObjectURL(b); miniatures.set(id, url); } }
  return url;
};
// les inspis d'une idée : identifiants de leurs photos, dans l'ordre où je les ai ajoutées
const inspisParIdee = (tous) => {
  const m = new Map();
  for (const x of tous.filter((o) => !o.supprime && o.nature === 'envie-inspi' && o.photoMaj).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0))) m.set(x.idee, [...(m.get(x.idee) ?? []), x.id]);
  return m;
};
// Des listes importées par le nom de la personne (« Maman », « Mathis ») : je les rattache à la bonne fiche contact, ou j'en crée une.
export async function rattacherListes() {
  const tous = await tousLesObjets(), aRattacher = tous.filter((o) => !o.supprime && (o.nature === 'envie-liste' || o.nature === 'envie-evite') && o.personneNom && !o.personne);
  if (!aRattacher.length) return false;
  const contacts = tous.filter((o) => !o.supprime && o.nature === 'contact'), bas = (t) => String(t ?? '').trim().toLowerCase();
  for (const l of aRattacher) {
    const nom = bas(l.personneNom);
    const [complet, surnom, prenom] = [contacts.filter((c) => bas(nomComplet(c)) === nom), contacts.filter((c) => bas(c.surnom) === nom), contacts.filter((c) => bas(c.prenom) === nom)];
    let c = [complet, surnom, prenom].find((g) => g.length === 1)?.[0];
    if (!c) {
      const mots = String(l.personneNom).trim().split(/\s+/), t = Date.now();
      c = { id: nouvelId(), nature: 'contact', prenom: mots[0], nom: mots.slice(1).join(' '), tags: [], cadeaux: [], notes: [], cree: t, modifie: t };
      await enregistrerObjet(c); contacts.push(c);
    }
    const { personneNom, ...reste } = l;
    await enregistrerObjet({ ...reste, personne: c.id, modifie: Date.now() });
  }
  return true;
}

// Les idées importées avec un lien mais sans photo : je demande la photo (et le prix) à la page du lien, via le script Drive.
async function completerPhotos(idees, avancer) {
  let faites = 0, echecs = 0; const rates = [];
  for (const i of idees) {
    avancer?.(faites + echecs, idees.length);
    try {
      const r = await apercuLien(i.liens[0]), maj = {};
      if (r.data && !i.photoMaj) {
        const bin = atob(r.data), a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
        const blob = await reduirePhoto(new File([a], 'lien', { type: r.type || 'image/jpeg' }), 700);
        await enregistrerPhoto(i.id, blob); maj.photoMaj = Date.now();
      }
      const o = await relire(i.id); if (!o) continue;
      if (nombre(r.prix) && !o.prix) { maj.prix = nombre(r.prix); maj.prixVerifie = Date.now(); }
      if (Object.keys(maj).length) { await enregistrerObjet({ ...o, ...maj, modifie: Date.now() }); faites++; }
      if (!o.prix && !maj.prix) { echecs++; rates.push(i.titre); }
    } catch (err) { echecs++; rates.push(i.titre); if (/mis à jour|adresse|clé|synchro/i.test(err.message)) { echecs += idees.length - faites - echecs; throw err; } }
  }
  return { faites, echecs, rates };
}
async function remplirPhotos(racine) {
  for (const s of racine.querySelectorAll('[data-couv]')) { const url = await urlPhoto(s.dataset.couv); if (url && s.isConnected) s.innerHTML = `<img src="${url}" alt="">`; }
  for (const s of racine.querySelectorAll('[data-url]')) { if (!/^(https:|data:image\/)/.test(s.dataset.url)) continue; const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onload = () => { if (s.isConnected) s.replaceChildren(img); }; img.src = s.dataset.url; }
  for (const s of racine.querySelectorAll('[data-mosaique]')) {
    const urls = (await Promise.all(s.dataset.mosaique.split(',').map(urlPhoto))).filter(Boolean);
    if (urls.length && s.isConnected) s.innerHTML = urls.map((u) => `<img src="${u}" alt="">`).join('');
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
        notes: !url.length && x.lien ? String(x.lien).trim() : '', coeurs: Math.min(3, x.etoiles ?? 0), offert: !!x.offert, statut: x.offert ? 'achete' : 'idee', ...(x.offertLe ? { offertLe: x.offertLe } : {}), cree: t + k, modifie: t });
    }
    await enregistrerObjet({ ...c, cadeauxRepris: true, modifie: Date.now() }); fait = true;
  }
  return fait;
}

export async function afficherEnvies(conteneur, svg) {
  let listes = [], idees = [], contacts = [], vision = new Map();
  const charger = async () => {
    await reprendreCadeaux(); await rattacherListes();
    const tous = await tousLesObjets();
    listes = tous.filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === MOI);   // les listes des autres sont dans la fiche de chaque contact
    idees = tous.filter((o) => !o.supprime && o.nature === 'envie-idee');
    vision = inspisParIdee(tous); listesConnues = new Map(listes.map((l) => [l.id, l]));
    contacts = await contactsVisibles();
  };
  pageEnvies = { conteneur };
  // une liste demandée depuis la fiche d'un contact s'ouvre en page, puis le retour ramène à l'écran d'où je viens
  const lire = (k) => { try { const v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch { return null; } };
  const demande = lire('reves-envies-ouvrir'), retour = lire('reves-envies-retour');
  if (demande) return ouvrirContenu(svg, demande, () => (retour ? (location.hash = retour) : afficherEnvies(conteneur, svg)));
  await charger();
  const rouvrir = () => afficherEnvies(conteneur, svg);
  const vue = 'tout';   // ma wishlist s'affiche tout de suite, sans choisir d'onglet
  conteneur.innerHTML = `<div class="gr lo ev">
    <div id="ev-onglets">${onglets()}</div>
    ${barreLien(svg)}
    <div class="ev-completer" id="ev-completer" hidden><button type="button" class="gr-rond" id="ev-completer-bouton" aria-label="Récupérer les photos et les prix depuis les liens">${svg('photo')}</button><span id="ev-completer-etat" role="status"></span></div>
    <div id="ev-liste"></div>
    <button type="button" class="gr-plus" id="ev-ajouter" aria-label="Ajouter une idée">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.ev');
  const nomPersonne = (id) => (id === MOI ? 'Moi' : (contacts.find((c) => c.id === id) ? nomComplet(contacts.find((c) => c.id === id)) : 'Sans personne'));

  async function dessinerTout() {
    // toutes les idées réunies, de toutes les listes ; des pastilles pour ne garder qu'une personne
    const parListe = new Map(listes.map((l) => [l.id, l]));
    const aVoir = idees.filter((i) => parListe.has(i.liste));
    if (tagVu && !aVoir.some((i) => (i.tags ?? []).includes(tagVu)) && !tagsCreesDe(await tousLesObjets(), MOI).includes(tagVu)) tagVu = '';
    const liste = aVoir.filter(passeFiltres).sort(ordre);
    const tagsCrees = tagsCreesDe(await tousLesObjets(), MOI);
    ecran.querySelector('#ev-onglets').innerHTML = onglets();
    ecran.querySelector('#ev-liste').innerHTML = `${pastilles(svg, aVoir, tagsCrees)}
      ${liste.length ? grille(svg, liste, { inspis: vision, tous: idees, sous: () => '' }) : '<p class="gr-vide">Ma première idée : appuie sur +.</p>'}`;
    await remplirPhotos(ecran);
  }
  async function dessiner() {
    return dessinerTout();
    const groupes = new Map();
    for (const l of listes) { const k = contacts.some((c) => c.id === l.personne) || l.personne === MOI ? l.personne : ''; groupes.set(k, [...(groupes.get(k) ?? []), l]); }
    const ordre = [...groupes.keys()].sort((a, b) => (a === MOI ? -1 : b === MOI ? 1 : a === '' ? 1 : b === '' ? -1 : nomPersonne(a).localeCompare(nomPersonne(b), 'fr')));
    ecran.querySelector('#ev-liste').innerHTML = ordre.length ? (await Promise.all(ordre.map(async (k) => {
      const c = contacts.find((x) => x.id === k);
      return `<section class="ev-personne"><h2>${c ? await avatar(c, 'ev-avatar re-avatar') : ''}<span>${echapper(nomPersonne(k))}</span></h2><ul class="lo-cartes">${groupes.get(k).sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0)).map((l) => {
        const mes = idees.filter((i) => i.liste === l.id), reste = mes.filter((i) => statutDe(i) !== 'achete'), total = reste.reduce((t, i) => t + (i.prix || 0), 0);
        return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-liste="${l.id}"><span class="lo-icone">${svg('cadeau')}</span>
          <span class="lo-texte"><b>${echapper(l.nom)}</b><small>${[reste.length ? `${reste.length} idée${reste.length > 1 ? 's' : ''}` : mes.length ? 'Tout est pris' : 'Aucune idée', total ? euro(total) : ''].filter(Boolean).join(' · ')}</small></span></button></li>`;
      }).join('')}</ul></section>`;
    }))).join('') : '<p class="gr-vide">Ma première liste : appuie sur +.</p>';
  }
  const sansPhoto = () => idees.filter((i) => lienValide(i.liens?.[0]) && ((!i.photoMaj && !i.photoUrl) || !i.prix) && !i.completeLe);
  const majCompleter = () => { const n = sansPhoto().length; ecran.querySelector('#ev-completer').hidden = !n; ecran.querySelector('#ev-completer-etat').textContent = n ? `${n} idée${n > 1 ? 's' : ''} sans photo ou sans prix` : ''; };
  const recharger = async () => { await charger(); await dessiner(); majCompleter(); };
  ecran.addEventListener('submit', async (e) => {
    const ft = e.target.closest('[data-nouveau-tag]');
    if (ft) { e.preventDefault(); if (await creerTag(ft.tag.value, MOI)) await dessiner(); return; }
    const f = e.target.closest('[data-colle]'); if (!f) return;
    e.preventDefault(); const etat = f.nextElementSibling, texte = f.lien.value; if (!texte.trim()) return;
    if (await ajouterParLien(texte, await maListe(), (m) => { etat.textContent = m; })) { f.lien.value = ''; miniatures.clear(); await recharger(); }
  });
  ecran.addEventListener('change', async (e) => {
    const p = e.target.closest('[data-pris]'); if (!p) return;
    const i = idees.find((x) => x.id === p.dataset.pris); if (i) { await marquerAchete(i, p.checked); await recharger(); }
  });
  ecran.addEventListener('click', async (e) => {
    const sf = e.target.closest('[data-statut-filtre]'); if (sf) { statutVu = statutVu === sf.dataset.statutFiltre ? '' : sf.dataset.statutFiltre; return dessiner(); }
    const tg = e.target.closest('[data-tag]'); if (tg) { tagVu = tagVu === tg.dataset.tag ? '' : tg.dataset.tag; return dessiner(); }
    const g = e.target.closest('[data-genre]'); if (g) { genreVu = g.dataset.genre; return dessiner(); }
    const id = e.target.closest('[data-idee]'); if (id) { const i = idees.find((x) => x.id === id.dataset.idee); return ouvrirIdeeOuPlanche(svg, i, listes.find((l) => l.id === i?.liste), async () => { miniatures.clear(); await rouvrir(); }); }
    const l = e.target.closest('[data-liste]'); if (l) return ouvrirContenu(svg, l.dataset.liste, recharger);
    if (e.target.closest('#ev-completer-bouton')) {
      const etat = ecran.querySelector('#ev-completer-etat'), liste = sansPhoto();
      try {
        const r = await completerPhotos(liste, (k, n) => { etat.textContent = `Photos et prix : ${k}/${n}…`; });
        for (const i of liste) await enregistrerObjet({ ...(await tousLesObjets()).find((x) => x.id === i.id), completeLe: Date.now(), modifie: Date.now() });   // le bouton ne reste pas affiché pour une page qui ne donne rien
        miniatures.clear(); await recharger(); etat.textContent = `${r.faites} récupérée${r.faites > 1 ? 's' : ''}${r.rates.length ? `. Rien trouvé pour : ${r.rates.join(', ')}` : ''}`;
      } catch (err) { etat.textContent = err.message; }
      return;
    }
    if (e.target.closest('[data-partager]')) { const r = await partager('Ma wishlist', idees.filter((i) => listes.some((l) => l.id === i.liste))); if (r === 'copie') ecran.querySelector('.ev-colle-etat').textContent = 'Liste copiée : colle-la dans un message.'; return; }
    if (e.target.closest('#ev-ajouter')) {
      const l = await maListe();
      return ouvrirIdeeOuPlanche(svg, null, l, async () => { miniatures.clear(); await rouvrir(); });
    }
  });
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  const surPartage = async () => { if (!ecran.isConnected) return window.removeEventListener('envies-partage', surPartage); miniatures.clear(); await recharger(); ecran.querySelector('.ev-colle-etat').textContent = messagePartage; };
  window.addEventListener('envies-partage', surPartage);
  await dessiner(); majCompleter();
  if (messagePartage) { ecran.querySelector('.ev-colle-etat').textContent = messagePartage; messagePartage = ''; }
  setTimeout(() => { if (ecran.isConnected) verifierPrix(() => ecran.isConnected && recharger()); }, 1500);
}

// Créer ou modifier une liste : nom et personne
export function ouvrirListe(svg, liste, contacts, apres, pour = null) {
  const dlg = preparerFenetre('ev-dlg-liste');
  dlg.setAttribute('aria-labelledby', 'ev-titre-liste');
  const l = liste ? structuredClone(liste) : { id: nouvelId(), nature: 'envie-liste', nom: '', personne: pour ?? MOI, cree: Date.now() };
  const choix = [{ id: MOI, nom: 'Moi' }, ...contacts.map((c) => ({ id: c.id, nom: nomComplet(c) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))];
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ev-titre-liste">${liste ? echapper(l.nom) : 'Nouvelle liste'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" placeholder="Ex. Noël, Anniversaire" value="${echapper(l.nom)}"></label>
    <fieldset class="gr-groupe ev-personnes" ${pour ? 'hidden' : ''}><legend>Pour qui</legend><div class="gr-puces lo-choix">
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
    const n = { ...l, nom, personne: pour ?? form.querySelector('[name=personne]:checked')?.value ?? MOI, modifie: Date.now() };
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

// Le rond « acheté » : coché = Acheté ; décoché = le statut d'avant (à défaut : souhaité pour moi, idée pour les autres)
async function marquerAchete(i, achete) {
  const defaut = listesConnues.get(i.liste)?.personne === MOI ? 'souhaite' : 'idee';
  const st = achete ? 'achete' : (i.avant && i.avant !== 'achete' ? i.avant : defaut);
  await enregistrerObjet({ ...i, statut: st, offert: achete, offertLe: achete ? aujourdhui() : null, ...(achete ? { avant: statutDe(i) } : {}), modifie: Date.now() });
}

// Le contenu d'une liste : ses idées
export async function ouvrirContenu(svg, listeId, apres) {
  const dlg = fenetre('ev-dlg-contenu');
  const rafraichir = () => { if (!pageEnvies) apres?.(); };   // en page, « apres » ramène à l'écran d'avant, seulement à la fermeture
  dlg.setAttribute('aria-labelledby', 'ev-titre-contenu');
  let l, contacts = await contactsVisibles();
  async function dessiner() {
    const tous = await tousLesObjets();
    l = tous.find((o) => o.id === listeId && !o.supprime); if (!l) return dlg.open && dlg.close();
    listesConnues = new Map(tous.filter((o) => !o.supprime && o.nature === 'envie-liste').map((x) => [x.id, x]));
    const evites = evitesDe(tous, l.personne);
    const toutes = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === l.id), vue = inspisParIdee(tous);
    if (tagVu && !toutes.some((i) => (i.tags ?? []).includes(tagVu)) && !tagsCreesDe(tous, l.personne).includes(tagVu)) tagVu = '';
    const mes = toutes.filter(passeFiltres).sort(ordre);
    const c = contacts.find((x) => x.id === l.personne);
    dlg.innerHTML = `<div class="gr-form ev-contenu">
      <div class="gr-entete"><h1 id="ev-titre-contenu">${echapper(l.nom)}</h1><button type="button" class="gr-icone gr-icone-discrete" data-modifier-liste aria-label="Modifier la liste">${svg('crayon')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="${pageEnvies ? 'Retour' : 'Fermer'}">${iconeRetour(svg)}</button></div>
      ${onglets()}
      <p class="ev-pour">Pour <b>${echapper(l.personne === MOI ? 'moi' : c ? nomComplet(c) : '—')}</b></p>
      ${barreLien(svg)}
      <details class="ev-evite"${eviteOuvert ? ' open' : ''}><summary>${svg('attention')}<span>À éviter</span>${evites.length ? `<small>${evites.length}</small>` : ''}</summary>
        <div class="gr-puces">${evites.map((x) => `<span class="gr-puce ev-puce-evite">${echapper(x.texte)}<button type="button" data-retirer-evite="${x.id}" aria-label="Retirer ${echapper(x.texte)}">${svg('fermer')}</button></span>`).join('')}</div>
        <form class="re-ajout ev-form-evite" id="ev-form-evite"><label class="gr-champ"><span class="sr">À éviter</span><input name="texte" autocomplete="off" placeholder="Ce qu’elle ne veut pas"></label><button type="submit" class="gr-rond" aria-label="Ajouter à éviter">${svg('plus')}</button></form></details>
      ${pastilles(svg, toutes, tagsCreesDe(tous, l.personne))}
      ${mes.length ? grille(svg, mes, { inspis: vue, tous }) : '<p class="gr-vide">Aucune idée : appuie sur +.</p>'}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" data-ajouter-idee aria-label="Ajouter une idée">${svg('plus')}</button></div></div>`;
    await remplirPhotos(dlg);
    return mes;
  }
  dlg.addEventListener('toggle', (e) => { if (e.target.matches('.ev-evite')) eviteOuvert = e.target.open; }, true);
  dlg.onsubmit = async (e) => {
    const ft = e.target.closest('[data-nouveau-tag]');
    if (ft) { e.preventDefault(); if (await creerTag(ft.tag.value, l.personne)) { await dessiner(); } return; }
    const colle = e.target.closest('[data-colle]');
    if (colle) {
      e.preventDefault(); const etat = colle.nextElementSibling; if (!colle.lien.value.trim()) return;
      if (await ajouterParLien(colle.lien.value, l, (m) => { etat.textContent = m; })) { miniatures.clear(); if (pageEnvies) return ouvrirContenu(svg, l.id, apres); await dessiner(); rafraichir(); }
      return;
    }
    if (e.target.id !== 'ev-form-evite') return;
    e.preventDefault(); const texte = e.target.texte.value.trim(); if (!texte) return;
    const t = Date.now(); eviteOuvert = true;
    await enregistrerObjet({ id: nouvelId(), nature: 'envie-evite', personne: l.personne, texte, cree: t, modifie: t }); await dessiner();
  };
  dlg.onclick = async (e) => {
    if (e.target.closest('[data-partager]')) { const tous = await tousLesObjets(); const r = await partager(l.nom + (contacts.find((x) => x.id === l.personne) ? ` — ${nomComplet(contacts.find((x) => x.id === l.personne))}` : ''), tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === l.id)); if (r === 'copie') dlg.querySelector('.ev-colle-etat').textContent = 'Liste copiée : colle-la dans un message.'; return; }
    const re = e.target.closest('[data-retirer-evite]'); if (re) { eviteOuvert = true; await supprimerObjet(re.dataset.retirerEvite); return dessiner(); }
    if (e.target.closest('[data-fermer]')) { dlg.close(); return apres?.(); }
    const sf = e.target.closest('[data-statut-filtre]'); if (sf) { statutVu = statutVu === sf.dataset.statutFiltre ? '' : sf.dataset.statutFiltre; return dessiner(); }
    const tg = e.target.closest('[data-tag]'); if (tg) { tagVu = tagVu === tg.dataset.tag ? '' : tg.dataset.tag; return dessiner(); }
    const g = e.target.closest('[data-genre]'); if (g) { genreVu = g.dataset.genre; return dessiner(); }
    if (e.target.closest('[data-modifier-liste]')) return ouvrirListe(svg, l, contacts, async (n) => { if (!n) return apres?.(); await dessiner(); rafraichir(); });
    if (e.target.closest('[data-ajouter-idee]')) return ouvrirIdee(svg, null, l, async () => { miniatures.clear(); if (pageEnvies) return ouvrirContenu(svg, l.id, apres); await dessiner(); rafraichir(); });
    const o = e.target.closest('[data-idee]');
    if (o) return ouvrirIdeeOuPlanche(svg, (await tousLesObjets()).find((x) => x.id === o.dataset.idee), l, async () => { miniatures.clear(); if (pageEnvies) return ouvrirContenu(svg, l.id, apres); await dessiner(); rafraichir(); });
  };
  dlg.onchange = async (e) => {
    const p = e.target.closest('[data-pris]'); if (!p) return;
    const i = (await tousLesObjets()).find((x) => x.id === p.dataset.pris); if (!i) return;
    await marquerAchete(i, p.checked); await dessiner(); rafraichir();
  };
  await dessiner();
  if (!dlg.open) dlg.showModal();
}

// Dans la fiche d'un contact : ses listes de souhaits (celles des autres ne sont pas dans l'onglet Wishlist, qui ne montre que les miennes).
export async function wishlistDeContact(svg, c, apres) {
  const tous = await tousLesObjets(), listes = tous.filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === c.id).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
  listesConnues = new Map(tous.filter((o) => !o.supprime && o.nature === 'envie-liste').map((x) => [x.id, x]));
  const html = `<section class="re-bloc re-wishlist"><h2>${svg('cadeau')}Wishlist</h2>
    ${listes.length ? `<ul class="lo-cartes">${listes.map((l) => {
      const mes = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === l.id), reste = mes.filter((i) => statutDe(i) !== 'achete'), total = reste.reduce((t, i) => t + (i.prix || 0), 0);
      return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-wl-liste="${l.id}"><span class="lo-icone">${svg('cadeau')}</span><span class="lo-texte"><b>${echapper(l.nom)}</b><small>${[reste.length ? `${reste.length} idée${reste.length > 1 ? 's' : ''}` : mes.length ? 'Tout est pris' : 'Aucune idée', total ? euro(total) : ''].filter(Boolean).join(' · ')}</small></span></button></li>`;
    }).join('')}</ul>` : '<p class="gr-vide">Aucune liste pour l’instant.</p>'}
    <button type="button" class="gr-rond" data-wl-ajouter aria-label="Ajouter une idée pour ${echapper(c.prenom || 'cette personne')}">${svg('plus')}</button></section>`;
  const versListe = (e, id) => {   // la fiche se ferme, la liste s'ouvre en page dans l'onglet Wishlist
    try { sessionStorage.setItem('reves-envies-ouvrir', id); sessionStorage.setItem('reves-envies-retour', '#/relations/contacts'); } catch { /* non gardé */ }
    e.target.closest('dialog')?.close(); location.hash = '#/relations/wishlist';
  };
  const gerer = (e) => {
    const l = e.target.closest('[data-wl-liste]'); if (l) { versListe(e, l.dataset.wlListe); return true; }
    if (e.target.closest('[data-wl-ajouter]')) {   // pas de nouvelle liste : l'idée va dans la liste de la personne (créée au besoin)
      (async () => {
        let l = listes[0];
        if (!l) { const t = Date.now(); l = { id: nouvelId(), nature: 'envie-liste', nom: 'Wishlist', personne: c.id, cree: t, modifie: t }; await enregistrerObjet(l); }
        listesConnues.set(l.id, l);
        await ouvrirIdee(svg, null, l, () => versListe(e, l.id));
      })();
      return true;
    }
    return false;
  };
  return { html, gerer };
}

// « Colle un lien » : l'idée se crée toute seule (titre, prix, photo lus sur la page, si le script Drive est à jour).
const barreLien = (svg) => `<form class="ev-colle" data-colle><label class="ev-colle-champ"><span class="sr">Colle un lien</span>${svg('lien')}<input name="lien" inputmode="url" autocomplete="off" placeholder="Colle un lien de produit"></label><button type="submit" class="gr-rond" aria-label="Ajouter ce lien">${svg('plus')}</button><button type="button" class="gr-icone gr-icone-discrete" data-partager aria-label="Partager la liste">${svg('importer')}</button></form><p class="ev-colle-etat" role="status"></p>`;
const nombre = (x) => { const n = Number(String(x ?? '').replace(',', '.')); return n > 0 ? n : null; };
const relire = async (id) => (await tousLesObjets()).find((o) => o.id === id && !o.supprime);
async function ajouterParLien(texte, liste, dire, titre = '') {
  const lien = liensDe(texte)[0]; if (!lien) { dire('Colle une adresse qui commence par https://'); return null; }
  const deja = (await tousLesObjets()).find((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === liste.id && (o.liens ?? []).includes(lien));
  if (deja) { dire(`Déjà dans la wishlist : ${deja.titre}`); return deja.id; }
  const t = Date.now(), provisoire = titre.trim() || domaine(lien);
  const i = { id: nouvelId(), nature: 'envie-idee', liste: liste.id, titre: provisoire, genre: 'precis', liens: [lien], notes: '', statut: liste.personne === MOI ? 'souhaite' : 'idee', coeurs: 0, tags: [], cree: t, modifie: t };
  await enregistrerObjet(i); dire('Ajouté. Je cherche la photo et le prix…');
  try {
    const r = await apercuLien(lien), maj = {};
    if (r.data) { const bin = atob(r.data), a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k); await enregistrerPhoto(i.id, await reduirePhoto(new File([a], 'lien', { type: r.type || 'image/jpeg' }), 700)); maj.photoMaj = Date.now(); }
    const o = await relire(i.id); if (!o) return i.id;   // supprimée entre-temps : je ne la fais pas revenir
    if (r.titre && o.titre === provisoire) maj.titre = r.titre.slice(0, 160);
    if (nombre(r.prix) && !o.prix) { maj.prix = nombre(r.prix); maj.prixVerifie = Date.now(); }
    await enregistrerObjet({ ...o, ...maj, modifie: Date.now() });
    const manque = [!r.data && 'photo', !nombre(r.prix) && 'prix'].filter(Boolean); dire(manque.length ? `Ajouté, sans ${manque.join(' ni ')} : la page ne les donne pas` : 'Ajouté');
  } catch (err) { dire(`Ajouté, sans photo ni prix : ${err.message}`); }
  return i.id;
}
// Partager une page web vers l'appli (menu « Partager » du téléphone) : l'idée se crée dans ma wishlist, puis la page est lue en arrière-plan (lien, titre, prix, photo).
let messagePartage = '';
const annoncer = (m) => { messagePartage = m; window.dispatchEvent(new CustomEvent('envies-partage')); };
async function maListe() {
  let l = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === MOI).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0))[0];
  if (!l) { const t = Date.now(); l = { id: nouvelId(), nature: 'envie-liste', nom: 'Ma wishlist', personne: MOI, cree: t, modifie: t }; await enregistrerObjet(l); }
  return l;
}
export async function recevoirPartage(texte, titre = '') {
  if (!liensDe(texte).length) return annoncer('Pas de lien dans ce partage');
  return ajouterParLien(texte, await maListe(), annoncer, titre);
}
// Baisses de prix : une fois par jour et par idée, le script relit le prix de la page. L'ancien prix reste barré tant que le nouveau est plus bas.
let verification = false;
async function verifierPrix(fini) {
  if (verification || !navigator.onLine) return; verification = true;
  try {
    const tous = await tousLesObjets(), miennes = new Set(tous.filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === MOI).map((l) => l.id));
    const aVoir = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && miennes.has(o.liste) && genreDe(o) !== 'general' && statutDe(o) !== 'achete' && lienValide(o.liens?.[0]) && Date.now() - (o.prixVerifie ?? 0) > 864e5)
      .sort((a, b) => !!a.prix - !!b.prix || (a.prixVerifie ?? 0) - (b.prixVerifie ?? 0)).slice(0, 20);
    let change = false;
    for (const x of aVoir) {
      let r; try { r = await apercuLien(x.liens[0], { sansPhoto: true }); } catch (err) { if (/page répond|lire ce lien/.test(err.message)) r = {}; else break; }
      const o = await relire(x.id); if (!o || o.liens?.[0] !== x.liens[0]) continue;
      const prix = !r.devise || r.devise === 'EUR' ? nombre(r.prix) : null, maj = { prixVerifie: Date.now() };
      if (prix && !o.prix) { maj.prix = prix; change = true; }   // prix jamais reçu : je le complète
      else if (prix && prix !== o.prix) { const avant = Math.max(o.prixAvant ?? 0, o.prix); maj.prix = prix; maj.prixAvant = prix < avant ? avant : null; change = true; }
      await enregistrerObjet({ ...o, ...maj, modifie: Date.now() });
    }
    if (change) fini();
  } finally { verification = false; }
}
// Partager une liste : un texte simple (nom, prix, lien) via le partage du téléphone, sinon copié.
async function partager(titre, idees) {
  const lignes = idees.filter((i) => statutDe(i) !== 'achete' && genreDe(i) !== 'general').sort(ordre).map((i) => `• ${i.titre}${i.prix ? ` (${euro(i.prix)})` : ''}${i.liens?.[0] ? `\n  ${i.liens[0]}` : ''}`);
  const texte = `${titre}\n\n${lignes.join('\n') || 'Rien pour l’instant.'}`;
  try { if (navigator.share) return await navigator.share({ title: titre, text: texte }); await navigator.clipboard.writeText(texte); return 'copie'; } catch { return null; }
}

// Les listes et les planches sont des pages (pas des pop-up) : elles remplacent l'écran de l'onglet ; les petits formulaires restent des fenêtres.
let pageEnvies = null, eviteOuvert = false;   // « À éviter » reste ouvert quand la page se redessine
function fenetre(id) {
  if (!pageEnvies) return preparerFenetre(id);
  const hote = pageEnvies.conteneur; hote.innerHTML = `<div class="gr lo ev ev-page" id="${id}" open></div>`;
  const page = hote.firstElementChild;
  page.close = () => page.removeAttribute('open'); page.showModal = () => {};
  Object.defineProperty(page, 'open', { get() { return this.hasAttribute('open'); } });
  window.scrollTo(0, 0); return page;
}
const iconeRetour = (svg) => (pageEnvies ? svg('maison') : svg('fermer'));

// Une idée générale est une planche (une catégorie : « les ceintures ») : un vision board de photos d'inspiration, puis les objets précis trouvés dedans.
const ouvrirIdeeOuPlanche = (svg, i, liste, apres) => (i && genreDe(i) === 'general' ? ouvrirPlanche(svg, i.id, liste, apres) : ouvrirIdee(svg, i, liste, apres));
async function ouvrirPlanche(svg, ideeId, liste, apres) {
  const dlg = fenetre('ev-dlg-planche');
  dlg.setAttribute('aria-labelledby', 'ev-titre-planche');
  let g = null;
  async function dessiner() {
    const tous = await tousLesObjets();
    listesConnues = new Map(tous.filter((o) => !o.supprime && o.nature === 'envie-liste').map((x) => [x.id, x]));
    g = tous.find((o) => o.id === ideeId && !o.supprime); if (!g) return dlg.open && dlg.close();
    const photos = inspisParIdee(tous).get(g.id) ?? [], objets = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && o.parent === g.id).sort(ordre);
    dlg.innerHTML = `<div class="gr-form ev-planche">
      <div class="gr-entete"><h1 id="ev-titre-planche">${echapper(g.titre)}</h1><button type="button" class="gr-icone gr-icone-discrete" data-modifier-planche aria-label="Modifier">${svg('crayon')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="${pageEnvies ? 'Retour' : 'Fermer'}">${iconeRetour(svg)}</button></div>
      ${(g.tags ?? []).length ? `<p class="ev-pour">${(g.tags ?? []).map((t) => `#${t}`).map((t) => `<b>${echapper(t)}</b>`).join(' · ')}</p>` : ''}
      <div class="ev-vision">${photos.map((id) => `<span class="ev-inspi-vignette"><span data-v="${id}"></span><button type="button" class="gr-icone gr-icone-discrete" data-retirer-inspi="${id}" aria-label="Retirer cette inspi">${svg('fermer')}</button></span>`).join('')}
        <label class="ev-ajout-inspi" aria-label="Ajouter des photos d’inspiration">${svg('photo')}<input type="file" accept="image/*" multiple id="ev-planche-fichier" hidden></label></div>
      ${objets.length ? grille(svg, objets, { inspis: new Map(), tous }) : '<p class="gr-vide">Aucun objet : appuie sur +.</p>'}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" data-ajouter-objet aria-label="Ajouter un objet dans cette planche">${svg('plus')}</button></div></div>`;
    for (const e of dlg.querySelectorAll('[data-v]')) { const u = await urlPhoto(e.dataset.v); if (u && e.isConnected) e.innerHTML = `<img src="${u}" alt="">`; }
    await remplirPhotos(dlg);
  }
  const fini = async () => { miniatures.clear(); await dessiner(); if (!pageEnvies) apres?.(); };
  dlg.onclick = async (e) => {
    if (e.target.closest('[data-fermer]')) { dlg.close(); return apres?.(); }
    const r = e.target.closest('[data-retirer-inspi]'); if (r) { await supprimerObjet(r.dataset.retirerInspi); return dessiner(); }
    if (e.target.closest('[data-modifier-planche]')) return ouvrirIdee(svg, g, liste, fini);
    if (e.target.closest('[data-ajouter-objet]')) return ouvrirIdee(svg, null, liste, fini, { genre: 'precis', parent: g.id });
    const o = e.target.closest('[data-idee]'); if (o) return ouvrirIdee(svg, (await tousLesObjets()).find((x) => x.id === o.dataset.idee), liste, fini);
  };
  dlg.onchange = async (e) => {
    if (e.target.id === 'ev-planche-fichier') {
      let k = 0;
      for (const f of e.target.files) {
        const id = nouvelId(), blob = await reduirePhoto(f, 700), t = Date.now() + k++;
        await enregistrerObjet({ id, nature: 'envie-inspi', idee: g.id, photoMaj: t, cree: t, modifie: t }); await enregistrerPhoto(id, blob);
      }
      return fini();
    }
    const p = e.target.closest('[data-pris]'); if (!p) return;
    const i = (await tousLesObjets()).find((x) => x.id === p.dataset.pris); if (i) { await marquerAchete(i, p.checked); await fini(); }
  };
  await dessiner();
  if (!dlg.open) dlg.showModal();
}

// Une idée : titre, prix, photo, liens, notes. Générale (« une ceinture ») : un vision board d'inspis et les articles trouvés pour elle.
// Précise (« la ceinture de chez Céline ») : elle peut répondre à une idée générale.
async function ouvrirIdee(svg, element, liste, apres, predef = {}) {
  const dlg = preparerFenetre('ev-dlg-idee');
  dlg.setAttribute('aria-labelledby', 'ev-titre-idee');
  const i = element ? structuredClone(element) : { id: nouvelId(), nature: 'envie-idee', liste: liste.id, titre: '', liens: [], genre: genreVu || 'precis', statut: liste.personne === MOI ? 'souhaite' : 'idee', cree: Date.now(), ...predef };
  const tous = await tousLesObjets();
  const listesDeLaPersonne = new Set(tous.filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === liste.personne).map((o) => o.id));   // les tags ne passent pas d'une personne à l'autre
  const tagsConnus = [...new Set([...tagsCreesDe(tous, liste.personne), ...tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && listesDeLaPersonne.has(o.liste)).flatMap((o) => o.tags ?? []), ...(i.tags ?? [])])].sort((x, y) => x.localeCompare(y, 'fr'));
  const evites = evitesDe(tous, liste.personne);
  const statuts = STATUTS.filter(([k]) => !(liste.personne === MOI && k === 'idee'));
  if (!statuts.some(([k]) => k === statutDe(i))) i.statut = 'souhaite';
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ev-titre-idee">${element ? echapper(i.titre) : 'Nouvelle idée'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <input type="hidden" name="genre" value="${genreDe(i)}"><input type="hidden" name="prix" value="${i.prix ? String(i.prix).replace('.', ',') : ''}">
    <label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(i.titre)}"></label>
    <fieldset class="gr-groupe ev-objet" ${genreDe(i) === 'general' ? 'hidden' : ''}><legend>Statut</legend><div class="gr-puces">${statuts.map(([k, t]) => `<label class="gr-puce"><input type="radio" name="statut" value="${k}" ${statutDe(i) === k ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
    <div class="lo-zone-photo ev-objet" ${genreDe(i) === 'general' ? 'hidden' : ''}><span class="lo-couv lo-apercu" id="ev-apercu">${svg('cadeau')}</span>
      <label class="gr-icone lo-ajout-photo" aria-label="Ajouter ou changer la photo">${svg('photo')}<input type="file" accept="image/*" id="ev-fichier" hidden></label>
      <button type="button" class="gr-icone gr-icone-discrete" id="ev-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button></div>
    <label class="gr-champ ev-objet" ${genreDe(i) === 'general' ? 'hidden' : ''}>Lien<span class="ev-lien-ligne"><textarea name="liens" rows="2" autocomplete="off" inputmode="url" placeholder="Colle un lien (un par ligne)">${echapper((i.liens ?? []).join('\n'))}</textarea>
      <button type="button" class="gr-rond" id="ev-recuperer" aria-label="Récupérer le titre, le prix et la photo du lien">${svg('synchro')}</button></span></label>
    <p class="ev-statut" id="ev-statut" role="status" aria-live="polite" hidden></p>
    <fieldset class="gr-groupe"><legend>Labels</legend><div class="gr-puces" id="ev-tags">${tagsConnus.map((t) => `<label class="gr-puce"><input type="checkbox" name="tag" value="${echapper(t)}" ${(i.tags ?? []).includes(t) ? 'checked' : ''}>#${echapper(t)}</label>`).join('')}
      <label class="gr-recherche lo-cherche-champ">${svg('recherche')}<input type="search" class="lo-cherche" id="ev-autre-tag" autocomplete="off" placeholder="Ajouter un label" aria-label="Ajouter un label"></label></div></fieldset>
    <div class="ev-envie"><span>Préférence</span><button type="button" class="re-etoiles ev-coeurs" id="ev-coeurs" aria-label="Préférence : ${i.coeurs ?? 0} sur 3">${[1, 2, 3].map((k) => `<span${k <= (i.coeurs ?? 0) ? ' data-pleine' : ''}>${svg('coeur')}</span>`).join('')}</button></div>
    <label class="gr-champ">Note<textarea name="notes" rows="3">${echapper(i.notes ?? '')}</textarea></label>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="ev-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form'), statut = form.querySelector('#ev-statut');
  let coeurs = i.coeurs ?? 0, photo = null;   // photo : nouvelle image (Blob) ou 'retirer'
  const genreChoisi = () => form.genre.value || 'general';
  const montrerSelonGenre = () => {
    form.querySelectorAll('.ev-objet').forEach((x) => { x.hidden = genreChoisi() === 'general'; });
  };
  form.querySelector('#ev-coeurs').addEventListener('click', (e) => {
    coeurs = (coeurs + 1) % 4; const b = e.currentTarget; b.setAttribute('aria-label', `Préférence : ${coeurs} sur 3`);
    b.querySelectorAll('span').forEach((x, k) => { if (k < coeurs) x.setAttribute('data-pleine', ''); else x.removeAttribute('data-pleine'); });
  });
  form.querySelector('#ev-autre-tag').addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return; ev.preventDefault();
    const nom = ev.target.value.trim().replace(/^#/, ''); if (!nom) return;
    const deja = [...form.querySelectorAll('[name=tag]')].find((r) => r.value.toLowerCase() === nom.toLowerCase());
    if (deja) deja.checked = true;
    else { const l = document.createElement('label'); l.className = 'gr-puce'; l.innerHTML = '<input type="checkbox" name="tag">'; const r = l.querySelector('input'); r.value = nom; r.checked = true; l.append('#' + nom); ev.target.closest('label').before(l); }
    ev.target.value = '';
  });
  // photo de l'idée
  const apercu = form.querySelector('#ev-apercu'), retirer = form.querySelector('#ev-retirer-photo');
  const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('cadeau'); retirer.hidden = !url; };
  if (!i.photoMaj && /^https:/.test(i.photoUrl ?? '')) montrer(echapper(i.photoUrl));
  if (i.photoMaj) lirePhoto(i.id).then((b) => { if (b) montrer(URL.createObjectURL(b)); }).catch(() => {});
  form.querySelector('#ev-fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (!f) return; photo = await reduirePhoto(f, 700); montrer(URL.createObjectURL(photo)); });
  retirer.addEventListener('click', () => { photo = 'retirer'; montrer(''); });

  // une idée avec un lien devient précise, sauf si j'ai déjà choisi moi-même
  let choisi = !!element;
  const preciser = () => { if (!choisi && liensDe(form.liens.value).length) { form.genre.value = 'precis'; montrerSelonGenre(); } };
  form.liens.addEventListener('input', preciser);
  // à éviter : un mot de l'anti-wishlist dans le titre, et je le dis tout de suite
  form.titre.addEventListener('input', () => { const e = idee_a_eviter(form.titre.value, evites); if (e) dire(`À éviter : « ${e.texte} »`); else if (/^À éviter/.test(statut.textContent)) dire(''); });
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

  async function enregistrer() {
    const titre = form.titre.value.trim(); if (!titre) return null;
    const prix = Number(String(form.prix.value).replace(/\s/g, '').replace(',', '.')), genre = genreChoisi(), st = form.querySelector('[name=statut]:checked')?.value ?? 'souhaite';
    const n = { ...i, titre, prix: prix > 0 ? prix : null, liens: liensDe(form.liens.value), notes: form.notes.value.trim(), coeurs, tags: [...form.querySelectorAll('[name=tag]:checked')].map((x) => x.value), genre, statut: st, offert: st === 'achete',
      parent: genre === 'precis' ? (i.parent || null) : null, modifie: Date.now(),
      ...(photo === 'retirer' ? { photoMaj: null, photoUrl: null } : photo ? { photoMaj: Date.now() } : {}) };
    await enregistrerObjet(n);
    if (photo === 'retirer') await enregistrerPhoto(i.id, null); else if (photo) await enregistrerPhoto(i.id, photo);
    return n;
  }
  form.addEventListener('submit', async (ev) => { ev.preventDefault(); const n = await enregistrer(); if (n) { dlg.close(); await apres?.(); if (!element && n.genre === 'general') ouvrirPlanche(svg, n.id, liste, apres); } });
  dlg.querySelector('#ev-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(i, 'Idée', svg); apres?.(); });
  dlg.showModal();
  if (!element) form.titre.focus();
}
