// Relations › Wishlist : des listes d'idées, chacune attribuée à une personne (moi ou n'importe quel contact).
// Une idée : titre, prix, photo, liens, notes. Coller un lien récupère le titre, le prix et la photo de la page,
// par mon script Drive (le navigateur n'a pas le droit de lire une autre page : voir garde-robe/drive-sync.gs, action « apercu »).
// Rangé comme le reste (objets « envie-liste » et « envie-idee », photos par idée) : synchro Drive et sauvegarde communes, rien dans le dépôt public.
import { echapper, preparerFenetre, supprimerAnnulable, annulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, reduirePhoto, supprimerObjet } from '../garde-robe/donnees.js';
import { contactsVisibles, nomComplet, avatar, aujourdhui } from './contacts.js';
import { apercuLien, completerLecture, enClair } from '../garde-robe/synchro.js';
import { SPHERES, lierIdee, suivreAchats, demanderAchat, categorieDe, sphereDe, sansBoutique } from './lier.js';
import { cadeaux, htmlCadeaux, ouvrirCadeau, champContact, contactDe } from './cadeaux.js';
import { CATEGORIES } from '../garde-robe/listes.js';
import { chargerReglages, ajouterCategorie } from '../garde-robe/reglages.js';
import { ficheDemandee } from '../garde-robe/cible.js';

const euro = (n) => `${(Math.round(n * 100) / 100).toFixed(Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2).replace('.', ',')} €`;
export const lienValide = (u) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(String(u ?? '').trim());
export const liensDe = (texte) => [...new Set(String(texte ?? '').split(/[\s,]+/).map((x) => x.trim()).filter(lienValide))];
export const domaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const MOI = 'moi';
// idée générale (« une ceinture ») ou précise (« la ceinture de chez Céline ») ; à défaut, précise si elle a un lien ou un prix
export const genreDe = (i) => i.genre ?? ((i.liens ?? []).length || i.prix ? 'precis' : 'general');
const GENRES = [['general', 'Inspiration'], ['precis', 'Idées'], ['cadeaux', 'Cadeaux']];   // les onglets du haut ; Cadeaux : ce que j'ai reçu et offert
// statut : Idée, Souhaité, Acheté. Pour mes propres listes, « idée » et « souhaité » reviennent au même : il n'y a pas « idée ».
const STATUTS = [['idee', 'Idée'], ['souhaite', 'Souhaité'], ['achete', 'Acheté']];
let listesConnues = new Map();   // identifiant de liste → liste
let photosLiees = new Set();     // fiches d'autres sphères qui ont une photo
// photo à montrer : celle de l'idée, sinon celle de sa fiche liée (rien n'est copié)
const photoDIdee = (i) => (i.photoMaj ? i.id : !i.photoUrl && photosLiees.has(i.lie) ? i.lie : null);
export const statutDe = (i) => i.statut ?? (i.offert ? 'achete' : listesConnues.get(i.liste)?.personne === MOI ? 'souhaite' : 'idee');
let genreVu = '', sphereVu = '', choix = null;   // onglet, filtre par sphère (aucun = tout), idées touchées pendant que je groupe (null : je ne groupe pas)
// Le groupe d'une idée : un identifiant, sans nom. Les anciens labels ne comptent pas (même recopiés un moment dans « groupe »).
const groupeDe = (i) => (i.groupe && !(i.tags ?? []).includes(i.groupe) ? i.groupe : '');
// les seuls filtres : toutes les sphères, même vides ; à droite, le bouton pour en choisir plusieurs
const pastilles = (svg) => `<div class="ev-barre"><div class="gr-puces ev-filtre" role="group" aria-label="Filtrer par sphère">${Object.entries(SPHERES).map(([c, x]) => `<button type="button" class="gr-puce" data-sphere-filtre="${c}" aria-pressed="${c === sphereVu}">${x.nom}</button>`).join('')}</div>
  <button type="button" class="gr-icone ev-grouper" data-grouper aria-pressed="${!!choix}" aria-label="${choix ? 'Annuler la sélection' : 'Sélectionner des idées'}">${svg(choix ? 'fermer' : 'groupes')}</button></div>`;
// tout est affiché : les groupes d'abord, le reste ensuite, avec seulement un espace entre eux. Un groupe d'une seule idée n'en est pas un.
const parGroupe = (svg, liste, ctx) => {
  const m = new Map(); for (const i of liste) { const g = groupeDe(i); if (g) m.set(g, [...(m.get(g) ?? []), i]); }
  const groupes = [...m.values()].filter((l) => l.length > 1), dedans = new Set(groupes.flat()), reste = liste.filter((i) => !dedans.has(i));
  return [...groupes, reste].filter((l) => l.length).map((l) => grille(svg, l, ctx)).join('');
};
const onglets = () => `<div class="sa-onglets ev-onglets" role="tablist" aria-label="Inspiration, idées ou cadeaux">${GENRES.map(([k, t]) => `<button type="button" role="tab" data-genre="${k}" aria-selected="${k === (genreVu || 'precis')}">${t}</button>`).join('')}</div>`;
const passeFiltres = (i) => genreDe(i) === (genreVu || 'precis') && statutDe(i) !== 'achete' && dansFiltres(i);
const dansFiltres = (i) => !sphereVu || i.sphere === sphereVu;
const ordre = (a, b) => (statutDe(a) === 'achete' ? 1 : 0) - (statutDe(b) === 'achete' ? 1 : 0) || (b.coeurs ?? 0) - (a.coeurs ?? 0) || (b.cree ?? 0) - (a.cree ?? 0);   // fiabilité d'abord, acheté en dernier
// anti-wishlist : ce qu'une personne ne veut pas (ou que je ne dois pas offrir), en quelques mots ; rangé par personne, pas par liste
const evitesDe = (tous, personne) => tous.filter((o) => !o.supprime && o.nature === 'envie-evite' && o.personne === personne).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
export const idee_a_eviter = (titre, evites) => evites.find((e) => String(titre).toLowerCase().includes(String(e.texte).toLowerCase()) && e.texte.trim());
const miniatures = new Map();
// grille de vignettes façon « favoris d'une marque » : la photo d'abord, puis le nom et le prix.
// Une idée générale montre son vision board (ses inspis en mosaïque) ; une idée précise dit à quelle idée elle répond.
// ctx : { inspis: idée → [identifiants de photos d'inspi], tous: toutes les idées, sous: ligne en plus }
const titreCourt = (i) => sansBoutique(i.titre, i.liens?.[0]);   // le nom de la boutique est déjà écrit dessous
const grille = (svg, liste, ctx = {}) => `<ul class="ev-grille">${liste.map((i) => {
  const general = genreDe(i) === 'general', vision = general ? (ctx.inspis?.get(i.id) ?? []) : [], achete = statutDe(i) === 'achete';
  const articles = general ? (ctx.tous ?? []).filter((x) => x.parent === i.id).length : 0, parent = !general && i.parent ? (ctx.tous ?? []).find((x) => x.id === i.parent) : null;
  const pour = listesConnues.get(i.liste)?.personne !== MOI ? (STATUTS.find(([k]) => k === statutDe(i))?.[1] ?? '') : '';
  const boutique = !general && lienValide(i.liens?.[0]) ? domaine(i.liens[0]) : '', baisse = i.prixAvant > i.prix && !achete ? Math.round((1 - i.prix / i.prixAvant) * 100) : 0;
  const sous = [pour, parent ? `Pour : ${parent.titre}` : '', articles ? `${articles} article${articles > 1 ? 's' : ''} trouvé${articles > 1 ? 's' : ''}` : '', SPHERES[i.sphere] ? `Lié : ${SPHERES[i.sphere].nom}` : '', boutique, ctx.sous?.(i) ?? ''].filter(Boolean).join(' · ');
  return `<li class="ev-carte${achete ? ' ev-pris' : ''}${general ? ' ev-general' : ''}"><button type="button" class="ev-vignette" data-idee="${i.id}" aria-label="${echapper(i.titre)}">
  <span class="ev-photo${photoDIdee(i) || i.photoUrl || vision.length ? '' : ' ev-sans'}${vision.length ? ' ev-mosaique' : ''}"${vision.length ? ` data-mosaique="${vision.slice(0, 4).join(',')}"` : photoDIdee(i) ? ` data-couv="${photoDIdee(i)}"` : i.photoUrl ? ` data-url="${echapper(i.photoUrl)}"` : ''}>${svg('cadeau')}</span>
  <span class="ev-legende"><b>${echapper(titreCourt(i))}</b>${i.coeurs ? `<span class="ev-note ev-coeurs" role="img" aria-label="Préférence : ${i.coeurs} sur 3">${[1, 2, 3].map((k) => `<span${k <= i.coeurs ? ' data-pleine' : ''}>${svg('coeur')}</span>`).join('')}</span>` : ''}${i.prix ? `<small class="ev-prix">${baisse ? `<s>${euro(i.prixAvant)}</s> ` : ''}${euro(i.prix)}${baisse ? ` <span class="ev-baisse">−${baisse} %</span>` : ''}</small>` : ''}${sous ? `<small class="ev-sous">${echapper(sous)}</small>` : ''}</span></button>
  ${!general && lienValide(i.liens?.[0]) ? `<a class="ev-aller" href="${echapper(i.liens[0])}" target="_blank" rel="noopener noreferrer" aria-label="Voir sur le site : ${echapper(i.titre)}">${svg('lien')}</a>` : ''}
  ${general ? '' : `<label class="ev-pris-case"><input type="checkbox" data-pris="${i.id}" ${achete ? 'checked' : ''} aria-label="Acheté : ${echapper(i.titre)}"><span>${svg('panier')}</span></label>`}</li>`;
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
  await Promise.all([...racine.querySelectorAll('[data-couv]')].map(async (s) => { const url = await urlPhoto(s.dataset.couv); if (url && s.isConnected) s.innerHTML = `<img src="${url}" alt="">`; }));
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

// La même page pour ma wishlist et pour celle d'une personne (#/relations/wishlist/<id du contact>, depuis sa fiche)
let quiVu = '';
export async function afficherEnvies(conteneur, svg) {
  const demande = decodeURIComponent(location.hash.split('/')[3] ?? '');
  const personne = demande ? (await contactsVisibles()).find((c) => c.id === demande) : null, QUI = personne?.id ?? MOI;
  if (quiVu !== QUI) { quiVu = QUI; choix = null; sphereVu = ''; genreVu = ''; eviteOuvert = false; }
  let listes = [], idees = [], evites = [], vision = new Map(), vus = { recus: [], offerts: [] };
  const charger = async () => {
    await reprendreCadeaux(); await rattacherListes(); await suivreAchats(); await chargerReglages();
    const tous = await tousLesObjets();
    listes = tous.filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === QUI);   // celle d'une autre personne s'ouvre depuis sa fiche
    idees = tous.filter((o) => !o.supprime && o.nature === 'envie-idee');
    photosLiees = new Set(tous.filter((o) => !o.supprime && o.photoMaj && o.nature !== 'envie-idee').map((o) => o.id));
    vision = inspisParIdee(tous); listesConnues = new Map(listes.map((l) => [l.id, l]));
    if (personne) { const siennes = new Set(listes.map((l) => l.id)); idees = idees.filter((i) => siennes.has(i.liste)); evites = evitesDe(tous, QUI); }
  };
  pageEnvies = { conteneur };
  await charger();
  const rouvrir = () => afficherEnvies(conteneur, svg);
  conteneur.innerHTML = `<div class="gr lo ev"${personne ? ' id="ev-dlg-contenu" open' : ''}>
    ${personne ? `<div class="gr-entete"><h1>Wishlist ${echapper(/^[aeiouyàâäéèêëîïôöûü]/i.test(personne.prenom || nomComplet(personne)) ? 'd’' : 'de ')}${echapper(personne.prenom || nomComplet(personne))}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Retour à sa fiche">${svg('fermer')}</button></div>` : ''}
    <div id="ev-onglets">${onglets()}</div>
    ${barreLien(svg)}
    <div class="ev-completer" id="ev-completer" hidden><button type="button" class="gr-rond" id="ev-completer-bouton" aria-label="Récupérer les photos et les prix depuis les liens">${svg('photo')}</button><span id="ev-completer-etat" role="status"></span></div>
    <div id="ev-liste"></div>${personne ? '<div id="ev-zone-evite"></div>' : ''}
    <button type="button" class="gr-plus" id="ev-ajouter" data-ajouter-idee aria-label="Ajouter une idée">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.ev');
  async function dessiner() {
    // toutes ses idées réunies, quelle que soit leur liste
    const surCadeaux = genreVu === 'cadeaux';
    ecran.querySelector('#ev-ajouter').setAttribute('aria-label', surCadeaux ? 'Ajouter un cadeau' : 'Ajouter une idée');
    if (surCadeaux) {
      const c = await cadeaux(), lui = (l) => (personne ? l.filter((x) => x.personne === QUI) : l); vus = { recus: lui(c.recus), offerts: lui(c.offerts) };
      ecran.classList.add('ev-vue-cadeaux'); ecran.querySelector('#ev-onglets').innerHTML = onglets(); ecran.querySelector('#ev-liste').innerHTML = htmlCadeaux(svg, vus);
      return remplirPhotos(ecran);
    }
    { const c = await cadeaux(); vus = personne ? { offerts: c.offerts.filter((x) => x.personne === QUI) } : { recus: c.recus.filter((x) => x.idee) }; }   // sous les souhaits : ceux qu'on m'a offerts (ou que je lui ai offerts)
    const parListe = new Map(listes.map((l) => [l.id, l]));
    const aVoir = idees.filter((i) => parListe.has(i.liste) && statutDe(i) !== 'achete');   // acheté : rangé dans sa sphère, et dans les cadeaux si on me l'a offert
    const recusIci = [...(vus.recus ?? []), ...(vus.offerts ?? [])].map((x) => x.idee);
    for (const k in vus) vus[k] = vus[k].filter((x) => dansFiltres(x.idee));
    const liste = aVoir.filter(passeFiltres).sort(ordre);
    if (choix) for (const id of [...choix]) if (!liste.some((i) => i.id === id)) choix.delete(id);
    ecran.classList.toggle('ev-choix', !!choix); const plus = ecran.querySelector('#ev-ajouter'); plus.innerHTML = svg(choix ? 'coche' : 'plus'); if (choix) plus.setAttribute('aria-label', 'Que faire des idées touchées');
    ecran.classList.remove('ev-vue-cadeaux'); ecran.querySelector('#ev-onglets').innerHTML = onglets();
    ecran.querySelector('#ev-liste').innerHTML = `${pastilles(svg)}
      ${liste.length ? parGroupe(svg, liste, { inspis: vision, tous: idees, sous: () => '' }) : `<div class="gr-vide">${sphereVu ? `Rien dans ${SPHERES[sphereVu].nom}.` : `<button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>${personne ? 'Sa' : 'Ma'} première idée</span></button>`}</div>`}
      ${genreVu === 'general' || choix ? '' : htmlCadeaux(svg, vus, false)}`;
    if (choix) ecran.querySelectorAll('[data-idee]').forEach((b) => b.setAttribute('aria-pressed', choix.has(b.dataset.idee)));
    if (personne) ecran.querySelector('#ev-zone-evite').innerHTML = `<details class="ev-evite"${eviteOuvert ? ' open' : ''}><summary>${svg('attention')}<span>À éviter</span>${evites.length ? `<small>${evites.length}</small>` : ''}</summary>
        <div class="gr-puces">${evites.map((x) => `<span class="gr-puce ev-puce-evite">${echapper(x.texte)}<button type="button" data-retirer-evite="${x.id}" aria-label="Retirer ${echapper(x.texte)}">${svg('fermer')}</button></span>`).join('')}</div>
        <form class="re-ajout ev-form-evite" id="ev-form-evite"><label class="gr-champ"><span class="sr">À éviter</span><input name="texte" autocomplete="off" placeholder="À éviter"></label><button type="submit" class="gr-rond" aria-label="Ajouter à éviter">${svg('plus')}</button></form></details>`;
    await remplirPhotos(ecran);
  }
  const sansPhoto = () => idees.filter((i) => statutDe(i) !== 'achete' && lienValide(i.liens?.[0]) && ((!photoDIdee(i) && !i.photoUrl) || !i.prix) && !i.completeLe);
  const majCompleter = () => { const n = sansPhoto().length; ecran.querySelector('#ev-completer').hidden = !n; ecran.querySelector('#ev-completer-etat').textContent = n ? `${n} idée${n > 1 ? 's' : ''} sans photo ou sans prix` : ''; };
  const recharger = async () => { await charger(); await dessiner(); majCompleter(); };
  ecran.addEventListener('submit', async (e) => {
    if (e.target.id === 'ev-form-evite') {
      e.preventDefault(); const texte = e.target.texte.value.trim(); if (!texte) return;
      const t = Date.now(); eviteOuvert = true;
      await enregistrerObjet({ id: nouvelId(), nature: 'envie-evite', personne: QUI, texte, cree: t, modifie: t }); return recharger();
    }
    const f = e.target.closest('[data-colle]'); if (!f) return;
    e.preventDefault(); const etat = f.nextElementSibling, texte = f.lien.value; if (!texte.trim()) return;
    if (await ajouterParLien(texte, await listeDe(QUI), (m) => { etat.textContent = m; })) { f.lien.value = ''; miniatures.clear(); await recharger(); }
  });
  ecran.addEventListener('change', async (e) => {
    const p = e.target.closest('[data-pris]'); if (!p) return;
    const i = idees.find((x) => x.id === p.dataset.pris); if (i) { await marquerAchete(i, p.checked, svg); await recharger(); }
  });
  ecran.addEventListener('toggle', (e) => { if (e.target.matches('.ev-evite')) eviteOuvert = e.target.open; }, true);
  ecran.addEventListener('click', async (e) => {
    if (e.target.closest('[data-fermer]')) { try { sessionStorage.setItem('reves-contact-ouvrir', QUI); } catch { /* non gardé */ } location.hash = '#/relations/contacts'; return; }
    const re = e.target.closest('[data-retirer-evite]'); if (re) { eviteOuvert = true; const o = (await tousLesObjets()).find((x) => x.id === re.dataset.retirerEvite); if (o) await supprimerAnnulable(o, o.texte || 'À éviter', svg); return recharger(); }
    if (e.target.closest('[data-grouper]')) { choix = choix ? null : new Set(); return dessiner(); }
    if (choix) {   // je groupe : toucher une carte la choisit, ✓ demande quoi en faire
      const c = e.target.closest('[data-idee]'); if (c) { e.preventDefault(); const k = c.dataset.idee; if (!choix.delete(k)) choix.add(k); c.setAttribute('aria-pressed', choix.has(k)); return; }
      if (e.target.closest('#ev-ajouter')) return apresSelection();
    }
    const sf = e.target.closest('[data-sphere-filtre]'); if (sf) { sphereVu = sphereVu === sf.dataset.sphereFiltre ? '' : sf.dataset.sphereFiltre; return dessiner(); }
    const g = e.target.closest('[data-genre]'); if (g) { genreVu = g.dataset.genre; choix = null; ecran.classList.remove('ev-choix'); ecran.querySelector('#ev-ajouter').innerHTML = svg('plus'); return dessiner(); }
    const pg = e.target.closest('[data-page]'); if (pg) { location.hash = pg.dataset.page; return; }
    const of = e.target.closest('[data-offert]'); if (of) { const [{ ouvrirOffert }, contacts] = await Promise.all([import('./offerts.js'), contactsVisibles()]), x = (vus.recus ?? []).find((y) => y.id === of.dataset.offert); return ouvrirOffert(svg, x.fiche, contacts.map((c) => ({ id: c.id, nom: nomComplet(c) })), rouvrir); }
    const cd = e.target.closest('[data-cadeau]'); if (cd) { const x = [...(vus.recus ?? []), ...(vus.offerts ?? [])].find((y) => y.id === cd.dataset.cadeau); return ouvrirIdee(svg, x.idee, x.liste, async () => { miniatures.clear(); await rouvrir(); }); }
    const id = e.target.closest('[data-idee]'); if (id) { const i = idees.find((x) => x.id === id.dataset.idee); return ouvrirIdeeOuPlanche(svg, i, listes.find((l) => l.id === i?.liste), async () => { miniatures.clear(); await rouvrir(); }); }
    if (e.target.closest('#ev-completer-bouton')) {
      const etat = ecran.querySelector('#ev-completer-etat'), liste = sansPhoto();
      try {
        const r = await completerPhotos(liste, (k, n) => { etat.textContent = `Photos et prix : ${k}/${n}…`; });
        for (const i of liste) await enregistrerObjet({ ...(await tousLesObjets()).find((x) => x.id === i.id), completeLe: Date.now(), modifie: Date.now() });   // le bouton ne reste pas affiché pour une page qui ne donne rien
        miniatures.clear(); await recharger(); etat.textContent = `${r.faites} récupérée${r.faites > 1 ? 's' : ''}${r.rates.length ? `. Rien trouvé pour : ${r.rates.join(', ')}` : ''}`;
      } catch (err) { etat.textContent = err.message; }
      return;
    }
    if (e.target.closest('[data-partager]')) { const r = await partager(personne ? `Wishlist de ${nomComplet(personne)}` : 'Ma wishlist', idees.filter((i) => listes.some((l) => l.id === i.liste))); if (r === 'copie') ecran.querySelector('.ev-colle-etat').textContent = 'Liste copiée : colle-la dans un message.'; return; }
    if (e.target.closest('#ev-ajouter')) {
      if (genreVu === 'cadeaux') return ouvrirCadeau(svg, personne?.id, listeDe, async () => { miniatures.clear(); await rouvrir(); });
      const l = await listeDe(QUI); listesConnues.set(l.id, l);
      const t = Date.now(), filtre = genreVu === 'general' ? '' : sphereVu;   // la nouvelle idée prend la sphère affichée ; si j'en choisis une autre, le filtre s'enlève pour la montrer
      return ouvrirIdee(svg, null, l, async () => { if (filtre) { const n = (await tousLesObjets()).filter((x) => x.nature === 'envie-idee' && !x.supprime && x.cree >= t); if (n.length && !n.some((x) => x.sphere === filtre)) sphereVu = ''; } miniatures.clear(); await rouvrir(); }, filtre && QUI === MOI ? { sphere: filtre } : {});
    }
  });
  const sortent = (l) => { const g = [...new Set(l.map(groupeDe).filter(Boolean))]; return l.length < 2 || (g.length === 1 && l.every(groupeDe) && idees.filter((i) => groupeDe(i) === g[0] && statutDe(i) !== 'achete').every((i) => choix.has(i.id))); };
  // Les idées touchées forment un groupe. Avec des idées d'un seul groupe et d'autres sans groupe, elles le rejoignent.
  // Une seule idée, ou un groupe entier : elles sortent de leur groupe.
  async function grouper() {
    const l = idees.filter((i) => choix.has(i.id)), g = [...new Set(l.map(groupeDe).filter(Boolean))];
    const groupe = sortent(l) ? '' : g.length === 1 && l.some((i) => !groupeDe(i)) ? g[0] : nouvelId();
    for (const i of l) { const o = await relire(i.id); if (o && groupeDe(o) !== groupe) await enregistrerObjet({ ...o, groupe, modifie: Date.now() }); }
    choix = null; await recharger();
  }
  // plusieurs idées d'un coup dans une sphère ('' : dans aucune), comme « Lier à » dans chaque fiche
  async function attribuer(sphere) {
    const ids = [...choix]; choix = null;
    for (const id of ids) {
      const o = await relire(id); if (!o || (o.sphere ?? '') === sphere) continue;
      const n = { ...o, sphere: sphere || null, categorie: sphere === 'habit' ? categorieDe(o.titre) || null : null, modifie: Date.now() };
      if (n.categorie) await ajouterCategorie(n.categorie);
      await enregistrerObjet(n); await lierIdee(n, false, o, false);
    }
    miniatures.clear(); await recharger();
  }
  // ✓ : grouper, ou choisir une sphère. × : ma sélection reste.
  async function apresSelection() {
    if (!choix.size) { choix = null; return dessiner(); }
    const l = idees.filter((i) => choix.has(i.id)), d = preparerFenetre('ev-dlg-selection'), avecGroupe = l.some(groupeDe); d.setAttribute('aria-labelledby', 'ev-titre-selection');
    d.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="ev-titre-selection">${l.length} idée${l.length > 1 ? 's' : ''}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Revenir à ma sélection">${svg('fermer')}</button></div>
      ${l.length > 1 || avecGroupe ? `<button type="button" class="gr-pilule" data-faire-groupe>${svg('groupes')}<span>${sortent(l) ? 'Séparer' : 'Grouper'}</span></button>` : ''}
      ${genreVu === 'general' ? '' : `<fieldset class="gr-groupe"><legend>Ranger dans</legend><div class="pa-lieux ev-spheres">${Object.entries(SPHERES).map(([k, x]) => `<button type="button" class="pa-lieu" data-attribuer="${k}">${svg(x.icone)}<span>${x.nom}</span></button>`).join('')}</div></fieldset>
      ${l.some((i) => i.sphere) ? '<button type="button" class="gr-pilule gr-pilule-claire" data-attribuer="">Aucune sphère</button>' : ''}`}</div>`;
    d.firstElementChild.addEventListener('click', (e) => { const a = e.target.closest('[data-attribuer]'); if (a) { d.close(); attribuer(a.dataset.attribuer); } else if (e.target.closest('[data-faire-groupe]')) { d.close(); grouper(); } });
    d.showModal();
  }
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  const surPartage = async () => { if (!ecran.isConnected) return window.removeEventListener('envies-partage', surPartage); const etat = ecran.querySelector('.ev-colle-etat'); if (etat) etat.textContent = messagePartage; miniatures.clear(); await recharger(); };
  window.addEventListener('envies-partage', surPartage);
  await dessiner(); majCompleter();
  { const i = ficheDemandee(idees); if (i) ouvrirIdeeOuPlanche(svg, i, listes.find((l) => l.id === i.liste), async () => { miniatures.clear(); await rouvrir(); }); }   // venu de la recherche ou des Finances
  if (messagePartage) { ecran.querySelector('.ev-colle-etat').textContent = messagePartage; messagePartage = ''; }
  setTimeout(() => { if (ecran.isConnected) verifierPrix(() => ecran.isConnected && recharger()); }, 1500);
}

// La fiche liée (habit, livre) dit aussi de qui elle vient.
async function direDonneur(i) {
  const o = ['habit', 'livre', 'maison'].includes(i.sphere) && i.lie ? await relire(i.lie) : null; if (!o) return;
  await enregistrerObjet({ ...o, offertParId: i.offertParId ?? null, offertPar: i.offertPar ?? '', ...(['habit', 'maison'].includes(i.sphere) && i.offertLe ? { dateAchat: i.offertLe } : {}), modifie: i.sphere === 'maison' ? (o.modifie ?? 0) + 1 : Date.now() });   // maison : la fiche reste « intacte », pour qu'« annuler » l'enlève
}
// Le rond « acheté » : coché = Acheté ; décoché = le statut d'avant (à défaut : souhaité pour moi, idée pour les autres)
async function marquerAchete(i, achete, svg) {
  const fait = await changerAchat(i, achete, svg);
  if (achete && fait) annulable(`${i.titre} : acheté`, svg, async () => { const o = await relire(i.id); if (o) { await changerAchat(o, false, svg); miniatures.clear(); window.dispatchEvent(new CustomEvent('gr-synchronise')); } });   // la carte disparaît : un toucher par erreur se rattrape
}
async function changerAchat(i, achete, svg) {
  const aMoi = listesConnues.get(i.liste)?.personne === MOI, defaut = aMoi ? 'souhaite' : 'idee', acheteAvant = statutDe(i) === 'achete';
  const st = achete ? 'achete' : (i.avant && i.avant !== 'achete' ? i.avant : defaut);
  // la question d'abord : tant que je n'ai pas répondu, rien n'est enregistré ; × annule tout
  let choisie = null;
  if (aMoi && achete) {
    const bloc = document.createElement('div'); bloc.className = 'gr-deux ev-qui-quand'; bloc.append(champContact(await contactsVisibles(), i.offertParId, 'Offert par'));
    bloc.insertAdjacentHTML('beforeend', `<label class="gr-champ">Date<input name="offertLe" type="date" value="${aujourdhui()}"></label>`);
    const sphere = await demanderAchat(svg, i.titre, bloc, !SPHERES[i.sphere]); if (sphere === null) return false;
    const choix = bloc.querySelector('[name=contact]'), c = await contactDe((choix.conclure?.(), choix.value));   // un nom écrit mais pas touché compte aussi
    choisie = { offertLe: bloc.querySelector('[name=offertLe]').value || aujourdhui(), offertParId: c?.id ?? null, offertPar: c ? nomComplet(c) : null, ...(sphere ? { sphere, ...(sphere === 'habit' ? { categorie: categorieDe(i.titre) } : {}) } : {}) };
  }
  let n = { ...((await relire(i.id)) ?? i), statut: st, offert: achete, offertLe: achete ? aujourdhui() : null, ...(achete ? { avant: statutDe(i) } : { offertParId: null, offertPar: null }), ...choisie, modifie: Date.now() };
  await enregistrerObjet(n);
  if (!aMoi) return true;
  n = await lierIdee(n, achete, i, acheteAvant);
  if ((n.offertParId ?? null) !== (i.offertParId ?? null) || (achete && n.offertLe !== aujourdhui())) await direDonneur(n);
  return true;
}

// Dans la fiche d'un contact : un seul bouton, qui ouvre sa wishlist en plein écran (la même page que la mienne).
export async function wishlistDeContact(svg, c) {
  const tous = await tousLesObjets(), siennes = new Set(tous.filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === c.id).map((l) => l.id));
  const reste = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && siennes.has(o.liste) && statutDe(o) !== 'achete');
  const html = `<button type="button" class="re-bloc re-wishlist" data-wl-ouvrir>${svg('coeurcadeau')}<b>Wishlist</b>${reste.length ? `<small>${reste.length} idée${reste.length > 1 ? 's' : ''}</small>` : ''}</button>`;
  const gerer = (e) => {
    const b = e.target.closest('[data-wl-ouvrir]'); if (!b) return false;
    b.closest('dialog')?.close(); location.hash = `#/relations/wishlist/${encodeURIComponent(c.id)}`; return true;
  };
  return { html, gerer, idees: tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && siennes.has(o.liste)) };
}

// « Colle un lien » : l'idée se crée toute seule (titre, prix, photo lus sur la page, si le script Drive est à jour).
const barreLien = (svg) => `<form class="ev-colle" data-colle><label class="ev-colle-champ"><span class="sr">Colle un lien</span>${svg('lien')}<input name="lien" inputmode="url" autocomplete="off" placeholder="Colle un lien de produit"></label><button type="submit" class="gr-rond" aria-label="Ajouter ce lien">${svg('plus')}</button><button type="button" class="gr-icone gr-icone-discrete" data-partager aria-label="Partager la liste">${svg('importer')}</button></form><p class="ev-colle-etat" role="status"></p>`;
const nombre = (x) => { const n = Number(String(x ?? '').replace(/[\s€]/g, '').replace(',', '.')); return n > 0 ? n : null; };
const relire = async (id) => (await tousLesObjets()).find((o) => o.id === id && !o.supprime);
const photoLue = (r) => reduirePhoto(new File([Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))], 'lien', { type: r.type || 'image/jpeg' }), 700);
async function ajouterParLien(texte, liste, dire, titre = '', lu = null) {   // lu : page déjà lue par le favori Chrome
  titre = enClair(titre); if (lu?.titre) lu = { ...lu, titre: enClair(lu.titre) };
  const lien = liensDe(texte)[0]; if (!lien) { dire('Colle une adresse qui commence par https://'); return null; }
  const deja = (await tousLesObjets()).find((o) => !o.supprime && o.nature === 'envie-idee' && o.liste === liste.id && (o.liens ?? []).includes(lien));
  if (deja) {   // déjà là : le favori complète ce qui manque et remet à jour le prix et la photo qu'il avait prise lui-même (jamais une photo choisie par moi)
    const sansPhoto = !deja.photoMaj;   // une photo seulement montrée depuis le site : je retente de la copier
    if (lu && ((sansPhoto && !lu.data) || (!deja.prix && !nombre(lu.prix)))) { dire('Je cherche ce qui manque…'); lu = await completerLecture(lu, lien, { photo: sansPhoto && !lu.data, prix: !deja.prix && !nombre(lu.prix) }); }
    const la = await relire(deja.id); if (!la) return deja.id;
    const maj = {}, trouve = [];
    if (!lu?.data && lu?.photoUrl && !la.photoMaj && !la.photoUrl) { maj.photoUrl = lu.photoUrl; trouve.push('photo'); }
    const parFavori = la.photoMaj && la.photoMaj - la.cree < 60000;   // photo arrivée dans la minute de l'ajout
    if (lu?.data && (!la.photoMaj || parFavori)) { await enregistrerPhoto(deja.id, await photoLue(lu)); maj.photoMaj = Date.now(); maj.photoUrl = null; trouve.push('photo'); }
    if (nombre(lu?.prix) && nombre(lu.prix) !== la.prix) { maj.prix = nombre(lu.prix); maj.prixVerifie = Date.now(); trouve.push('prix'); }
    if (lu && !la.sphere && liste.personne === MOI && (la.modifie ?? 0) - (la.cree ?? 0) < 60000) { const s = sphereDe(la.titre, lien); if (s) { maj.sphere = s; trouve.push('sphère'); } }   // jamais modifiée depuis l'ajout : la sphère peut encore se deviner
    if (trouve.length) { const n = { ...la, ...maj, modifie: Date.now() }; await enregistrerObjet(n); if (maj.sphere) await lierIdee(n, false, la, false); }
    dire(trouve.length ? `Mis à jour (${trouve.join(', ')}) : ${deja.titre}` : `Déjà dans la wishlist : ${deja.titre}`); return deja.id;
  }
  const t = Date.now(), provisoire = titre.trim() || domaine(lien);
  const i = { id: nouvelId(), nature: 'envie-idee', liste: liste.id, titre: provisoire, genre: 'precis', liens: [lien], notes: '', statut: liste.personne === MOI ? 'souhaite' : 'idee', coeurs: 0, tags: [], cree: t, modifie: t };
  if (!choix) { sphereVu = ''; genreVu = ''; }   // un filtre ou un autre onglet la cacherait
  await enregistrerObjet(i); dire('Ajouté. Je cherche la photo et le prix…');
  try {
    const r = lu ? await completerLecture(lu, lien) : await apercuLien(lien), maj = {};
    if (r.data) { await enregistrerPhoto(i.id, await photoLue(r)); maj.photoMaj = Date.now(); } else if (r.photoUrl) maj.photoUrl = r.photoUrl;
    const o = await relire(i.id); if (!o) return i.id;   // supprimée entre-temps : je ne la fais pas revenir
    if (r.titre && o.titre === provisoire) maj.titre = sansBoutique(r.titre, lien).slice(0, 160);
    if (nombre(r.prix) && !o.prix) { maj.prix = nombre(r.prix); maj.prixVerifie = Date.now(); }
    const n = { ...o, ...maj, modifie: Date.now() };
    if (liste.personne === MOI && !o.sphere) {   // la sphère se devine quand c'est sûr (Intimissimi → Habit, « Eau de parfum » → Parfum)
      n.sphere = sphereDe(n.titre, lien) || null; if (n.sphere === 'habit') { n.categorie = categorieDe(n.titre) || null; if (n.categorie) await ajouterCategorie(n.categorie); }
    }
    await enregistrerObjet(n); if (n.sphere && n.sphere !== o.sphere) await lierIdee(n, false, o, false);
    const manque = [!r.data && !r.photoUrl && 'photo', !nombre(r.prix) && 'prix'].filter(Boolean); dire(manque.length ? `Ajouté, sans ${manque.join(' ni ')} : la page ne les donne pas` : 'Ajouté');
  } catch (err) { dire(/boutique bloque/.test(err.message) ? 'Ajouté. Cette boutique bloque la lecture automatique : ouvre l’idée pour mettre la photo et le prix' : `Ajouté, sans photo ni prix : ${err.message}`); }
  return i.id;
}
// Partager une page web vers l'appli (menu « Partager » du téléphone) : l'idée se crée dans ma wishlist, puis la page est lue en arrière-plan (lien, titre, prix, photo).
let messagePartage = '';
const annoncer = (m) => { messagePartage = m; window.dispatchEvent(new CustomEvent('envies-partage')); };
const maListe = () => listeDe(MOI);
// Une idée venue d'une autre sphère (Inspiration, produit de beauté terminé…) : elle arrive dans ma wishlist
export async function ajouterAMaWishlist(titre, notes = '', plus = {}) {
  const l = await maListe(), t = Date.now(), i = { id: nouvelId(), nature: 'envie-idee', liste: l.id, titre, notes, statut: 'souhaite', genre: 'precis', liens: [], cree: t, modifie: t, ...plus };
  await enregistrerObjet(i); return i;
}
async function listeDe(qui) {   // sa liste la plus ancienne, créée au besoin
  let l = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'envie-liste' && o.personne === qui).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0))[0];
  if (!l) { const t = Date.now(); l = { id: nouvelId(), nature: 'envie-liste', nom: qui === MOI ? 'Ma wishlist' : 'Wishlist', personne: qui, cree: t, modifie: t }; await enregistrerObjet(l); }
  return l;
}
export async function recevoirPartage(texte, titre = '', lu = null) {
  if (!liensDe(texte).length) return annoncer('Pas de lien dans ce partage');
  return ajouterParLien(texte, await maListe(), annoncer, titre, lu);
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
      let r; try { r = await apercuLien(x.liens[0], { sansPhoto: true }); } catch (err) { if (/page répond|boutique bloque|lire ce lien/.test(err.message)) r = {}; else break; }
      const o = await relire(x.id); if (!o || o.liens?.[0] !== x.liens[0]) continue;
      const prix = !r.devise || r.devise === 'EUR' ? nombre(r.prix) : null, maj = { prixVerifie: Date.now() };
      if (prix && !o.prix) { maj.prix = prix; change = true; }   // prix jamais reçu : je le complète
      else if (prix && r.prixSur && prix !== o.prix) { const avant = Math.max(o.prixAvant ?? 0, o.prix); maj.prix = prix; maj.prixAvant = prix < avant ? avant : null; change = true; }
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
    const photos = inspisParIdee(tous).get(g.id) ?? [], objets = tous.filter((o) => !o.supprime && o.nature === 'envie-idee' && o.parent === g.id && statutDe(o) !== 'achete').sort(ordre);
    dlg.innerHTML = `<div class="gr-form ev-planche">
      <div class="gr-entete"><h1 id="ev-titre-planche">${echapper(g.titre)}</h1><button type="button" class="gr-icone gr-icone-discrete" data-modifier-planche aria-label="Modifier">${svg('crayon')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="${pageEnvies ? 'Retour' : 'Fermer'}">${iconeRetour(svg)}</button></div>
      <div class="ev-vision">${photos.map((id) => `<span class="ev-inspi-vignette"><span data-v="${id}"></span><button type="button" class="gr-icone gr-icone-discrete" data-retirer-inspi="${id}" aria-label="Retirer cette inspi">${svg('fermer')}</button></span>`).join('')}
        <label class="ev-ajout-inspi" aria-label="Ajouter des photos d’inspiration">${svg('photo')}<input type="file" accept="image/*" multiple id="ev-planche-fichier" hidden></label></div>
      ${objets.length ? grille(svg, objets, { inspis: new Map(), tous }) : '<div class="gr-vide">'+`<button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>Ajouter</span></button>`+'</div>'}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" data-ajouter-objet aria-label="Ajouter un objet dans cette planche">${svg('plus')}</button></div></div>`;
    for (const e of dlg.querySelectorAll('[data-v]')) { const u = await urlPhoto(e.dataset.v); if (u && e.isConnected) e.innerHTML = `<img src="${u}" alt="">`; }
    await remplirPhotos(dlg);
  }
  const fini = async () => { miniatures.clear(); await dessiner(); if (!pageEnvies) apres?.(); };
  dlg.onclick = async (e) => {
    if (e.target.closest('[data-fermer]')) { dlg.close(); return apres?.(); }
    const r = e.target.closest('[data-retirer-inspi]'); if (r) { const o = (await tousLesObjets()).find((x) => x.id === r.dataset.retirerInspi); if (o) await supprimerAnnulable(o, 'Photo', svg); return dessiner(); }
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
    const i = (await tousLesObjets()).find((x) => x.id === p.dataset.pris); if (i) { await marquerAchete(i, p.checked, svg); await fini(); }
  };
  await dessiner();
  if (!dlg.open) dlg.showModal();
}

// Une idée : titre, prix, photo, liens, notes. Générale (« une ceinture ») : un vision board d'inspis et les articles trouvés pour elle.
// Précise (« la ceinture de chez Céline ») : elle peut répondre à une idée générale.
async function ouvrirIdee(svg, element, liste, apres, predef = {}) {
  const dlg = preparerFenetre('ev-dlg-idee');
  dlg.setAttribute('aria-labelledby', 'ev-titre-idee');
  const i = element ? structuredClone(element) : { id: nouvelId(), nature: 'envie-idee', liste: liste.id, titre: '', liens: [], genre: genreVu === 'general' ? 'general' : 'precis', statut: liste.personne === MOI ? 'souhaite' : 'idee', cree: Date.now(), ...predef };
  const tous = await tousLesObjets();
  const evites = evitesDe(tous, liste.personne);
  const statuts = STATUTS.filter(([k]) => !(liste.personne === MOI && k === 'idee'));
  if (!statuts.some(([k]) => k === statutDe(i))) i.statut = 'souhaite';
  const lie = SPHERES[i.sphere] && i.lie ? tous.find((o) => o.id === i.lie && !o.supprime) : null;   // sa fiche dans une autre sphère
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ev-titre-idee">${element ? echapper(i.titre) : 'Nouvelle idée'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <input type="hidden" name="genre" value="${genreDe(i)}">
    <label class="gr-champ">Titre<input name="titre" required autocomplete="off" value="${echapper(i.titre)}"></label>
    <fieldset class="gr-groupe ev-objet" ${genreDe(i) === 'general' ? 'hidden' : ''}><legend>Statut</legend><div class="gr-puces">${statuts.map(([k, t]) => `<label class="gr-puce"><input type="radio" name="statut" value="${k}" ${statutDe(i) === k ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
    <div class="ev-objet ev-offert${liste.personne === MOI ? ' gr-deux ev-qui-quand' : ''}">${liste.personne === MOI ? '<div data-contact></div>' : ''}
      <label class="gr-champ">${liste.personne === MOI ? 'Date' : 'Offert le'}<input name="offertLe" type="date" value="${i.offertLe ?? (statutDe(i) === 'achete' ? '' : aujourdhui())}"></label></div>
    <div class="lo-zone-photo ev-objet" ${genreDe(i) === 'general' ? 'hidden' : ''}><span class="lo-couv lo-apercu" id="ev-apercu">${svg('cadeau')}</span>
      <label class="gr-icone lo-ajout-photo" aria-label="Ajouter ou changer la photo">${svg('photo')}<input type="file" accept="image/*" id="ev-fichier" hidden></label>
      <button type="button" class="gr-icone gr-icone-discrete" id="ev-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button></div>
    <label class="gr-champ ev-objet" ${genreDe(i) === 'general' ? 'hidden' : ''}>Lien<span class="ev-lien-ligne"><textarea name="liens" rows="2" autocomplete="off" inputmode="url" placeholder="Colle un lien (un par ligne)">${echapper((i.liens ?? []).join('\n'))}</textarea>
      <button type="button" class="gr-rond" id="ev-recuperer" aria-label="Récupérer le titre, le prix et la photo du lien">${svg('synchro')}</button></span></label>
    <p class="ev-statut" id="ev-statut" role="status" aria-live="polite" hidden></p>
    <label class="gr-champ" id="ev-champ-prix" hidden>Prix (€)<input name="prix" autocomplete="off" inputmode="decimal" value="${i.prix ? String(i.prix).replace('.', ',') : ''}"></label>
    ${liste.personne === MOI ? `<fieldset class="gr-groupe ev-objet" id="ev-sphere" ${genreDe(i) === 'general' ? 'hidden' : ''}><legend>Lier à</legend><div class="gr-puces">${[['', 'Rien'], ...Object.entries(SPHERES).map(([k, s]) => [k, s.nom])].map(([k, t]) => `<label class="gr-puce"><input type="radio" name="sphere" value="${k}" ${(i.sphere ?? '') === k ? 'checked' : ''}>${t}</label>`).join('')}</div>
      <label class="gr-champ" id="ev-categorie" ${i.sphere === 'habit' ? '' : 'hidden'}>Catégorie<select name="categorie" data-recherche data-creer="texte"><option value=""></option>${[...new Set([...CATEGORIES, i.categorie].filter(Boolean))].map((c) => `<option ${i.categorie === c ? 'selected' : ''}>${echapper(c)}</option>`).join('')}</select></label>
      ${lie ? `<button type="button" class="gr-pilule gr-pilule-claire" id="ev-voir-lie">${svg(SPHERES[i.sphere].icone)}<span>Ouvrir la fiche</span></button>` : ''}</fieldset>` : ''}
    <div class="ev-envie"><button type="button" class="re-etoiles ev-coeurs" id="ev-coeurs" aria-label="Préférence : ${i.coeurs ?? 0} sur 3">${[1, 2, 3].map((k) => `<span${k <= (i.coeurs ?? 0) ? ' data-pleine' : ''}>${svg('coeur')}</span>`).join('')}</button></div>
    <label class="gr-champ">Note<textarea name="notes" rows="3">${echapper(i.notes ?? '')}</textarea></label>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="ev-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  dlg.querySelector('[data-contact]')?.replaceWith(champContact(tous.filter((o) => !o.supprime && o.nature === 'contact'), i.offertParId, 'Offert par'));
  const form = dlg.querySelector('form'), statut = form.querySelector('#ev-statut');
  let coeurs = i.coeurs ?? 0, photo = null;   // photo : nouvelle image (Blob) ou 'retirer'
  const genreChoisi = () => form.genre.value || 'general';
  const montrerSelonGenre = () => {
    form.querySelectorAll('.ev-objet').forEach((x) => { x.hidden = genreChoisi() === 'general'; });
    form.querySelector('.ev-offert').hidden = genreChoisi() === 'general' || form.querySelector('[name=statut]:checked')?.value !== 'achete';   // de qui et quand : seulement une fois que c'est à moi, ou offert
    form.querySelector('#ev-champ-prix').hidden = genreChoisi() === 'general' || !prixAMain;
  };
  // le prix vient du lien ; je ne peux l'écrire que s'il manque (boutique qui bloque la lecture, page sans prix)
  let prixAMain = !!element && !i.prix; montrerSelonGenre();
  const demanderPrix = () => { if (!form.prix.value.trim()) { prixAMain = true; montrerSelonGenre(); } };
  form.querySelector('#ev-coeurs').addEventListener('click', (e) => {
    coeurs = (coeurs + 1) % 4; const b = e.currentTarget; b.setAttribute('aria-label', `Préférence : ${coeurs} sur 3`);
    b.querySelectorAll('span').forEach((x, k) => { if (k < coeurs) x.setAttribute('data-pleine', ''); else x.removeAttribute('data-pleine'); });
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'statut') montrerSelonGenre(); });
  form.querySelector('#ev-sphere')?.addEventListener('change', (e) => {
    if (e.target.name !== 'sphere') return; const habit = e.target.value === 'habit';
    form.querySelector('#ev-categorie').hidden = !habit; if (habit && !form.categorie.value) form.categorie.value = categorieDe(form.titre.value);
  });
  form.querySelector('#ev-voir-lie')?.addEventListener('click', async () => {
    if (!(await enregistrer())) return; dlg.close();
    if (i.sphere === 'parfum') try { sessionStorage.setItem('reves-parfum-ouvrir', i.lie); } catch { /* non gardé */ }
    const s = SPHERES[i.sphere]; location.hash = s.pageAvant && !s.aMoi(lie) ? s.pageAvant : s.page;
  });
  // photo de l'idée
  const apercu = form.querySelector('#ev-apercu'), retirer = form.querySelector('#ev-retirer-photo');
  const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="" referrerpolicy="no-referrer">` : svg('cadeau'); retirer.hidden = !url; };
  if (!i.photoMaj && /^https:/.test(i.photoUrl ?? '')) montrer(echapper(i.photoUrl));
  if (i.photoMaj) lirePhoto(i.id).then((b) => { if (b) montrer(URL.createObjectURL(b)); }).catch(() => {});
  // sans photo à elle : celle de la fiche liée, que le lien peut toujours remplacer
  const montrerLiee = () => { if (lie?.photoMaj) lirePhoto(lie.id).then((b) => { if (b && !apercu.querySelector('img')) { montrer(URL.createObjectURL(b)); apercu.firstChild.dataset.liee = ''; retirer.hidden = true; } }).catch(() => {}); };
  if (!i.photoMaj && !i.photoUrl) montrerLiee();
  form.querySelector('#ev-fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; if (!f) return; photo = await reduirePhoto(f, 700); montrer(URL.createObjectURL(photo)); });
  retirer.addEventListener('click', () => { photo = 'retirer'; montrer(''); montrerLiee(); });

  // une idée avec un lien devient précise, sauf si j'ai déjà choisi moi-même
  let choisi = !!element;
  const preciser = () => { if (!choisi && liensDe(form.liens.value).length) { form.genre.value = 'precis'; montrerSelonGenre(); } };
  form.liens.addEventListener('input', preciser);
  // à éviter : un mot de l'anti-wishlist dans le titre, et je le dis tout de suite
  form.titre.addEventListener('input', () => { const e = idee_a_eviter(form.titre.value, evites); if (e) dire(`À éviter : « ${e.texte} »`); else if (/^À éviter/.test(statut.textContent)) dire(''); });
  // lien collé : titre, prix et photo de la page, sans jamais écraser ce que j'ai déjà écrit
  let dernier = '', lecture = null;   // lecture du lien en cours : enregistrer l'attend, sinon la photo serait perdue
  const dire = (t) => { statut.hidden = !t; statut.textContent = t; };
  const recuperer = (force) => {
    if (force && lecture) return lecture;
    const bouton = form.querySelector('#ev-recuperer'); bouton.setAttribute('aria-busy', 'true');
    const l = lireLien(force).finally(() => { if (lecture === l) { lecture = null; bouton.removeAttribute('aria-busy'); } });
    return (lecture = l);
  };
  async function lireLien(force) {
    const url = liensDe(form.liens.value)[0]; if (!url && force) dire('Colle d’abord un lien'); if (!url || (url === dernier && !force)) return;
    dernier = url; dire('Je regarde le lien…');
    try {
      const r = await apercuLien(url), trouve = [];
      if (r.titre && !form.titre.value.trim()) { form.titre.value = r.titre.slice(0, 160); trouve.push('titre'); }
      if (r.prix && !form.prix.value.trim()) { form.prix.value = String(r.prix).replace('.', ','); trouve.push('prix'); }
      if (r.data && (!photo || (force && photo === 'retirer')) && !apercu.querySelector('img:not([data-liee])')) {
        const bin = atob(r.data), a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
        photo = await reduirePhoto(new File([a], 'lien', { type: r.type || 'image/jpeg' }), 700); montrer(URL.createObjectURL(photo)); trouve.push('photo');
      }
      preciser();
      dire(trouve.length ? `Trouvé : ${trouve.join(', ')}` : 'Rien de nouveau trouvé sur cette page');
    } catch (err) { dire(err.message); dernier = ''; }
    demanderPrix();
  }
  form.liens.addEventListener('change', () => recuperer(false));
  form.liens.addEventListener('paste', () => setTimeout(() => recuperer(false), 50));
  form.querySelector('#ev-recuperer').addEventListener('click', () => recuperer(true));

  async function enregistrer() {
    if (lecture) await Promise.race([lecture, new Promise((k) => setTimeout(k, 20000))]);
    if (!dlg.open || !form.isConnected) return null;   // fermé avec × pendant l'attente
    const titre = form.titre.value.trim(); if (!titre) return null;
    const prix = Number(String(form.prix.value).replace(/\s/g, '').replace(',', '.')), genre = genreChoisi(), st = form.querySelector('[name=statut]:checked')?.value ?? 'souhaite';
    const donneur = st === 'achete' && liste.personne === MOI ? await contactDe(form.contact.value) : null;
    const n = { ...i, titre, prix: prix > 0 ? prix : null, liens: liensDe(form.liens.value), notes: form.notes.value.trim(), coeurs, genre, statut: st, offert: st === 'achete', offertLe: (st === 'achete' && form.offertLe.value) || null, ...(liste.personne === MOI ? { offertParId: donneur?.id ?? null, offertPar: donneur ? nomComplet(donneur) : null } : {}),
      parent: genre === 'precis' ? (i.parent || null) : null, modifie: Date.now(),
      ...(form.querySelector('#ev-sphere') ? { sphere: (genre === 'precis' && form.sphere.value) || null, categorie: (form.sphere.value === 'habit' && form.categorie.value) || null } : {}),
      ...(photo === 'retirer' ? { photoMaj: null, photoUrl: null } : photo ? { photoMaj: Date.now() } : {}) };
    if (n.categorie) await ajouterCategorie(n.categorie);
    await enregistrerObjet(n);
    if (photo === 'retirer') await enregistrerPhoto(i.id, null); else if (photo) await enregistrerPhoto(i.id, photo);
    if (liste.personne !== MOI) return n;
    const apresLien = await lierIdee(n, st === 'achete', element ?? {}, !!element && statutDe(element) === 'achete');
    if ((n.offertParId ?? null) !== (element?.offertParId ?? null)) await direDonneur(apresLien);
    return apresLien;
  }
  form.addEventListener('submit', async (ev) => { ev.preventDefault(); if (form.dataset.envoi) return; form.dataset.envoi = '1'; const n = dlg.open && await enregistrer(); delete form.dataset.envoi; if (n) { dlg.close(); await apres?.(); if (!element && n.genre === 'general') ouvrirPlanche(svg, n.id, liste, apres); } });
  dlg.querySelector('#ev-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(i, 'Idée', svg); apres?.(); });
  dlg.showModal();
  if (!element) form.titre.focus();
}
