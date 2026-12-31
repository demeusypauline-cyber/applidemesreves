// Relations › Contacts et Relations › Tags (fiche « Appli contacts par tags » du second cerveau).
// Une fiche d'identité par personne : photo, prénom, nom, surnom, anniversaire (âge, dans combien de jours),
// téléphone, mail, réseaux, adresse, couleur préférée, caractère, ce qu'elle aime / n'aime pas, situation actuelle, description, tags (groupes d'amis, de classe…),
// idées cadeaux, notes datées (« le père de [[Alix]] va au Vietnam en avril » : [[Prénom]] ouvre sa fiche)
// et un rythme (« lui écrire toutes les semaines ») avec la date du dernier contact.
// Rangées avec les objets de la garde-robe (nature « contact ») : synchronisation Drive et sauvegarde communes.
// Ces données restent sur l'appareil et dans le Drive de Pauline : rien dans le dépôt GitHub.
import { deuxPhotos } from '../garde-robe/camera.js';
import { echapper, montrerChoisie, preparerFenetre, supprimerAnnulable, annulable, informer } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId, lirePhoto, ecrirePhoto, reduirePhoto } from '../garde-robe/donnees.js';
import { sectionsFiche, ouvrirLien, liensVisibles, momentDe, TYPES_PROCHES } from './liens.js';
import { ficheDemandee } from '../garde-robe/cible.js';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const RYTHMES = [[0, 'Aucun'], [2, 'Tous les 2 jours'], [7, 'Chaque semaine'], [14, 'Toutes les 2 semaines'], [30, 'Chaque mois'], [90, 'Tous les 3 mois']];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
export const jours = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export const contactsVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'contact');
export const nomComplet = (c) => [c.prenom, c.nom].filter(Boolean).join(' ');
// Un nom écrit dans une autre sphère : la fiche qui porte ce nom complet, sinon la seule qui porte ce prénom ou ce surnom.
const memeNom = (a, b) => String(a ?? '').trim().toLocaleLowerCase('fr') === String(b ?? '').trim().toLocaleLowerCase('fr');
export const trouverContact = (contacts, nom) => { if (!String(nom ?? '').trim()) return null; const exact = contacts.find((c) => memeNom(nomComplet(c), nom)), l = contacts.filter((c) => memeNom(c.prenom, nom) || memeNom(c.surnom, nom)); return exact ?? contacts.find((c) => c.autresNoms?.some((x) => memeNom(x, nom))) ?? (l.length === 1 ? l[0] : null); };
// … et si personne ne le porte, une fiche est créée : toutes les personnes de l'appli sont dans Contacts.
const enCreation = new Map();   // deux enregistrements rapprochés ne créent pas deux fiches
export function contactDeNom(nom) {
  const cle = String(nom).trim().toLocaleLowerCase('fr'); if (enCreation.has(cle)) return enCreation.get(cle);
  const p = (async () => { const deja = trouverContact(await contactsVisibles(), nom); return deja ?? nouveauContact(nom); })().finally(() => enCreation.delete(cle));
  enCreation.set(cle, p); return p;
}
export async function nouveauContact(nom) {
  const mots = String(nom).trim().split(/\s+/), t = Date.now(), c = { id: nouvelId(), nature: 'contact', prenom: mots[0], nom: mots.slice(1).join(' '), tags: [], cadeaux: [], notes: [], cree: t, modifie: t };
  await enregistrerObjet(c); return c;
}
// Les joueurs de badminton sont dans Contacts, en figurants (juste un nom), sauf si une fiche porte déjà ce nom ou ce prénom.
// Identifiant tiré du nom et date fixe : pas de doublon entre deux appareils, une fiche complétée n'est jamais écrasée, une fiche supprimée ne revient pas.
const idJoueur = (nom) => 'contact-joueur-' + String(nom).trim().toLocaleLowerCase('fr');
export async function joueursDansContacts() {
  const tous = await tousLesObjets(), ids = new Set(tous.map((o) => o.id)), contacts = tous.filter((o) => !o.supprime && o.nature === 'contact');
  const noms = [...new Set(tous.filter((o) => !o.supprime && o.nature === 'seance').flatMap((s) => [...(s.equipeA ?? []), ...(s.equipeB ?? [])]).map((n) => String(n ?? '').trim()))].filter((n) => n && !memeNom(n, 'moi')).sort((a, b) => a.localeCompare(b, 'fr', { caseFirst: 'upper' }));   // « Léa » avant « léa » : la majuscule est gardée
  let neufs = 0;
  for (const nom of noms) {
    if (ids.has(idJoueur(nom)) || trouverContact(contacts, nom)) continue;
    const c = { id: idJoueur(nom), nature: 'contact', prenom: nom, nom: '', figurant: true, tags: [], cadeaux: [], notes: [], cree: 1, modifie: 1 };
    await enregistrerObjet(c); contacts.push(c); ids.add(c.id); neufs++;
  }
  return neufs;
}
export async function joueurRenomme(ancien) {   // sa fiche jamais touchée part avec l'ancien nom ; la nouvelle est créée
  const c = (await tousLesObjets()).find((o) => o.id === idJoueur(ancien)); if (c && !c.supprime && c.modifie === 1) await supprimerObjet(c.id);
  await joueursDansContacts();
}
const initiales = (c) => ((c.prenom?.[0] ?? '') + (c.nom?.[0] ?? '')).toUpperCase() || '?';
const sansAccent = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const triNom = (a, b) => nomComplet(a).localeCompare(nomComplet(b), 'fr');
// la liste des contacts : par statut (dans l'ordre des statuts, sans statut à la fin), puis par nom
const rangStatut = (c) => { const k = STATUTS.findIndex(([x]) => x === c.statut); return k < 0 ? STATUTS.length : k; };
const triStatut = (a, b) => rangStatut(a) - rangStatut(b) || triNom(a, b);

// Le même jour une autre année ; né·e un 29 février : le 28 les années sans 29
export const jourDeLAnnee = (an, mois, jour) => `${an}-${String(mois).padStart(2, '0')}-${String(Math.min(jour, new Date(an, mois, 0).getDate())).padStart(2, '0')}`;
// Anniversaire : { jour, mois (1-12), annee ou null }. Prochaine date, dans combien de jours, âge atteint ce jour-là.
export function prochainAnniversaire(c, auj = aujourdhui()) {
  const a = c.anniversaire; if (!a?.jour || !a?.mois || c.deces) return null;
  const an = Number(auj.slice(0, 4));
  let date = jourDeLAnnee(an, a.mois, a.jour);
  if (date < auj) date = jourDeLAnnee(an + 1, a.mois, a.jour);
  return { date, dans: jours(auj, date), age: a.annee ? Number(date.slice(0, 4)) - a.annee : null };
}
const ageActuel = (c, auj = aujourdhui()) => { const p = prochainAnniversaire(c, auj); return p?.age == null ? null : p.dans === 0 ? p.age : p.age - 1; };
const COURT = { 0: 'Aucune', 2: '2 jours', 7: '1 semaine', 14: '2 semaines', 30: '1 mois', 90: '3 mois' };   // « tous les… », sur la fiche
// Rythme : en retard si le dernier contact (ou jamais) dépasse le rythme choisi
export function retard(c, auj = aujourdhui()) {
  if (!c.rythme || c.deces) return null;
  if (!c.dernierContact) return { jours: null };
  const ecoule = jours(c.dernierContact, auj);
  return ecoule >= c.rythme ? { jours: ecoule } : null;
}
// Noter un échange : dernier contact + frise des 30 dernières dates (une seule entrée par jour).
export const noterContact = (c, date = aujourdhui()) => ({ dernierContact: date, historique: [...(c.historique ?? []).filter((d) => d !== date), date].slice(-30) });
export const dansTexte = (n) => (n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} j`);
const ilYa = (d) => { const n = jours(d, aujourdhui()); return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : `il y a ${n} j`; };

// Statut vis-à-vis de moi : un cœur de couleur (couleurs demandées par Pauline)
export const STATUTS = [
  ['copain-planete', 'Meilleur copain de la planète', '#F5E8AA', 'coeur', ''],
  ['crush', 'Crush', '#E0457B', 'coeurSensUnique', ''],
  ['mims', 'T’es trop mims', '#A0693E', 'ours', ''],
  ['ex', 'Ex', '#8A8A8A', 'coeur', ''],
  ['sugar', 'Sugar dady', '#C9A227', 'sous', ''],
  ['chiant', 'T’es chiant mais vas-y je t’aime quand même', '#D98E04', 'abeille', ''],
  ['famille', 'Famille', '#7EC8F2', 'coeur', ''],
  ['meilleur', 'Meilleure amie', '#D5306D', 'coeur', 'En général ne redescend plus dans le classement, sinon c’est qu’il y a eu erreur.'],
  ['ennemie', 'Ennemie jurée', '#3B4252', 'pique', 'Parce qu’il faut être plus proche de ses ennemis que de ses amies.'],
  ['tres-bon', 'Très bonne amie', '#F28C28', 'coeur', 'Personnes qui auront toujours une place dans ma vie. Ne devraient pas descendre en dessous de bleu.'],
  ['ami', 'Amie', '#F2C500', 'coeur', 'Bonne pote de classe, aime faire des sorties ensemble mais pas juste toutes les deux ; à voir si ça dure ou si ça se perd.'],
  ['copine', 'Copine', '#3FA34D', 'coeur', 'Contact régulier, bonne entente, mais pas envie de sortir avec elle ; ou contact irrégulier, ancienne très bonne pote qu’il faut que je revoie.'],
  ['pote', 'Pote', '#2F7DE1', 'coeur', 'Ancienne bonne amie sans vrai contact pour le moment, j’aimerais la revoir ; ou personne appréciable, peut-être qu’en se connaissant mieux on deviendrait amies.'],
  ['connaissance', 'Connaissance', '#8A4FD6', 'coeur', 'Personne appréciable mais je me fiche de la perdre de vue ou non ; ou ancienne amie perdue de vue que je reverrai peut-être un jour.'],
];
export const coeurStatut = (c, svg) => { const s = STATUTS.find(([k]) => k === c.statut); return s ? `<span class="re-statut" style="color:${s[2]}" title="${s[1]}" role="img" aria-label="${s[1]}">${svg(s[3])}</span>` : ''; };

// Avatar : la photo si elle existe, sinon les initiales dans un rond
const urls = new Map();
export async function avatar(c, classe = 'lo-icone re-avatar') {
  const cle = `${c.id}|${c.photoMaj ?? ''}`; let url = urls.get(cle);   // une photo changée sur l'autre appareil se voit aussi
  if (!url) { const b = c.photo || c.photoMaj ? await lirePhoto(c.id) : null; url = b ? URL.createObjectURL(b) : null; urls.set(cle, url); }
  return `<span class="${classe}" aria-hidden="true">${url ? `<img src="${url}" alt="">` : `<b>${echapper(initiales(c))}</b>`}</span>`;
}
const oublierPhoto = (id) => { for (const [k, u] of [...urls]) if (k.startsWith(id + '|')) { if (u) URL.revokeObjectURL(u); urls.delete(k); } };

const tousLesTags = (contacts) => [...new Set(contacts.flatMap((c) => c.tags ?? []))].sort((a, b) => a.localeCompare(b, 'fr'));

// ---------- Onglet Contacts ----------
export async function afficherContacts(conteneur, svg) {
  let contacts = await contactsVisibles();
  let tag = null, cherche = '';
  conteneur.innerHTML = `<div class="gr re"><section class="gr-tuiles" id="re-resume"></section>
    <div id="re-outils"></div><div id="re-liste"></div>
    <button type="button" class="gr-plus" id="re-ajouter" aria-label="Nouvelle personne">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.re'); let choisir = () => {};

  async function carte(c) {
    const p = prochainAnniversaire(c), r = retard(c);
    const sous = [(c.tags ?? []).join(', '), c.situation].filter(Boolean).join(' · ');
    return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${c.id}">${await avatar(c)}
      <span class="lo-texte"><b>${echapper(nomComplet(c))}${coeurStatut(c, svg)}</b>${sous ? `<small>${echapper(sous)}</small>` : ''}
      ${(p && p.dans <= 30) || r ? `<span class="lo-ligne">${p && p.dans <= 30 ? `<span class="lo-etiq re-etiq-anniv">${svg('gateau')}${dansTexte(p.dans)}</span>` : ''}${r ? `<span class="lo-etiq re-etiq-ecrire">${svg('message')}À écrire</span>` : ''}</span>` : ''}</span></button></li>`;
  }

  async function dessiner() {
    const tags = tousLesTags(contacts);
    if (tag && !tags.includes(tag)) tag = null;
    const annivs = contacts.map((c) => ({ c, p: prochainAnniversaire(c) })).filter((x) => x.p).sort((a, b) => a.p.dans - b.p.dans);
    const aEcrire = contacts.filter((c) => retard(c));
    const prochain = annivs[0];
    ecran.querySelector('#re-resume').innerHTML = contacts.length ? `
      ${prochain ? `<button type="button" class="gr-tuile gr-tuile-teinte" data-ouvrir="${prochain.c.id}" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('gateau')}</span><h2>Anniversaire</h2><b>${echapper(prochain.c.prenom)}</b><span>${dansTexte(prochain.p.dans)}</span></button>` : ''}
      <button type="button" class="gr-tuile gr-tuile-teinte" id="re-a-ecrire" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('message')}</span><h2>À écrire</h2><b>${aEcrire.length}</b></button>` : '';
    ecran.querySelector('#re-outils').innerHTML = contacts.length ? `
      <div class="re-barre"><label class="gr-recherche re-recherche"><span class="sr">Chercher</span>${svg('recherche')}<input type="search" id="re-chercher" placeholder="Rechercher" autocomplete="off" value="${echapper(cherche)}"></label><button type="button" class="gr-icone gr-icone-discrete" id="re-importer" aria-label="Importer des contacts (.vcf)">${svg('importer')}</button><input type="file" id="re-fichier" accept=".vcf,text/vcard,text/x-vcard" hidden></div>
      ${tags.length ? `<div class="lo-defile"><div class="gr-puces lo-filtres" role="group" aria-label="Tags">${[null, ...tags].map((t) => `<button type="button" class="gr-puce" data-tag="${echapper(t ?? '')}" aria-pressed="${t === tag}">${echapper(t ?? 'Tout')}<small>${t ? contacts.filter((c) => c.tags?.includes(t)).length : contacts.length}</small></button>`).join('')}</div></div>` : ''}` : '';
    montrerChoisie(ecran);
    await dessinerListe();
  }
  async function dessinerListe() {
    const mot = sansAccent(cherche.trim());
    const liste = contacts.filter((c) => (!tag || c.tags?.includes(tag)) && (!mot || sansAccent([nomComplet(c), c.surnom, c.situation, ...(c.autresNoms ?? []), ...(c.tags ?? [])].join(' ')).includes(mot))).sort(triStatut);
    ecran.querySelector('#re-liste').innerHTML = !contacts.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Ma première personne</span></button></div>`
      : `<ul class="lo-cartes">${(await Promise.all(liste.filter((c) => !c.figurant).map(carte))).join('')}</ul>
        ${liste.some((c) => c.figurant) ? `<section class="re-bloc re-figurants"><h2>${svg('contacts')}Figurants</h2><ul>${liste.filter((c) => c.figurant).map((c) => `<li><button type="button" class="re-figurant" data-ouvrir="${c.id}">${echapper(nomComplet(c))}</button></li>`).join('')}</ul></section>` : ''}`;
    choisir();
  }

  const recharger = async () => { if (!ecran.isConnected) return; contacts = await contactsVisibles(); await dessiner(); };
  choisir = (await import('./fusion.js')).brancherChoix(ecran, svg, { lire: () => contacts, recharger });   // appuyer 1 s : sélectionner pour fusionner
  joueursDansContacts().then((n) => { if (n) recharger(); });   // l'écran s'affiche sans attendre
  ecran.addEventListener('input', (e) => { if (e.target.id === 're-chercher') { cherche = e.target.value; dessinerListe(); } });
  ecran.addEventListener('click', (e) => { if (e.target.closest('#re-importer')) ecran.querySelector('#re-fichier').click(); });
  ecran.addEventListener('change', async (e) => {
    if (e.target.id !== 're-fichier' || !e.target.files[0]) return;
    const { lireVcf, sansDoublon } = await import('./vcard.js');
    const neufs = sansDoublon(lireVcf(await e.target.files[0].text()), contacts); e.target.value = '';
    for (const c of neufs) await enregistrerObjet({ id: nouvelId(), nature: 'contact', ...c, cree: Date.now(), modifie: Date.now() });
    await recharger();
  });
  ecran.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tag]'); if (t) { tag = t.dataset.tag || null; return dessiner(); }
    if (e.target.closest('#re-a-ecrire')) return ouvrirAEcrire(svg, contacts, recharger);
    if (e.target.closest('#re-ajouter, [data-ajouter]')) return ouvrirEdition(svg, null, contacts, async (n) => { if (n) { cherche = ''; if (tag && !n.tags.includes(tag)) tag = null; } await recharger(); if (n) ouvrirFiche(svg, n, await contactsVisibles(), recharger); }, tag);
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirFiche(svg, contacts.find((c) => c.id === o.dataset.ouvrir), contacts, recharger);
  });
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  await dessiner();
  // retour de la wishlist de quelqu'un : sa fiche se rouvre
  let id = null; try { id = sessionStorage.getItem('reves-contact-ouvrir'); sessionStorage.removeItem('reves-contact-ouvrir'); } catch { /* ignoré */ }
  const vu = (id && contacts.find((c) => c.id === id)) || ficheDemandee(contacts); if (vu) ouvrirFiche(svg, vu, contacts, recharger);
}

// ---------- Onglet Tags : un groupe par tag, ses personnes en rangée ----------
export async function afficherTags(conteneur, svg) {
  conteneur.innerHTML = `<div class="gr re" id="re-tags"></div><button type="button" class="gr-plus" id="re-ajout-groupe" aria-label="Nouveau groupe">${svg('plus')}</button>`;
  const ecran = conteneur.querySelector('#re-tags');
  let contacts = [];
  joueursDansContacts().then((n) => { if (n && ecran.isConnected) dessiner(); });   // les joueurs sont comptés même si je n'ai pas encore ouvert l'onglet Contacts
  async function dessiner() {
    contacts = await contactsVisibles();
    const tags = tousLesTags(contacts);
    const sans = contacts.filter((c) => !c.tags?.length);
    const groupe = async (nom, membres) => `<section class="gr-stat re-groupe"><div class="re-groupe-tete"><h2>${echapper(nom)} <small>${membres.length}</small></h2>${nom === 'Sans tag' ? '' : `<button type="button" class="gr-icone gr-icone-discrete" data-groupe="${echapper(nom)}" aria-label="Modifier le groupe ${echapper(nom)}">${svg('crayon')}</button>`}</div>
      <ul class="re-rangee">${(await Promise.all(membres.sort(triNom).map(async (c) => `<li><button type="button" class="re-membre" data-ouvrir="${c.id}">${await avatar(c)}<span>${echapper(c.prenom || nomComplet(c))}</span></button></li>`))).join('')}</ul></section>`;
    ecran.innerHTML = !contacts.length ? `<div class="gr-vide"><a class="gr-pilule" href="#/relations/contacts">${svg('plus')}<span>Ma première personne</span></a></div>`
      : (await Promise.all([...tags.map((t) => groupe(t, contacts.filter((c) => c.tags?.includes(t)))), ...(sans.length ? [groupe('Sans tag', sans)] : [])])).join('');
  }
  ecran.addEventListener('click', (e) => {
    const g = e.target.closest('[data-groupe]'); if (g) return ouvrirGroupe(svg, g.dataset.groupe, contacts, dessiner);
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirFiche(svg, contacts.find((c) => c.id === o.dataset.ouvrir), contacts, dessiner);
  });
  conteneur.querySelector('#re-ajout-groupe').addEventListener('click', () => ouvrirGroupe(svg, null, contacts, dessiner));
  await dessiner();
}

// Groupe de personnes (le club de bad, les potes…) : un nom et les personnes qui en font partie ; c'est le tag des contacts, créé ou retiré en une fois. La croix enregistre.
function ouvrirGroupe(svg, nom, contacts, apres) {
  const dlg = preparerFenetre('re-dlg-groupe'), ancien = nom;
  const membres = new Set(nom ? contacts.filter((c) => c.tags?.includes(nom)).map((c) => c.id) : []);
  dlg.innerHTML = `<form class="gr-form" id="re-groupe-form"><div class="gr-entete"><h1>${nom ? 'Groupe' : 'Nouveau groupe'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom du groupe<input name="nom" autocomplete="off" value="${echapper(nom ?? '')}" placeholder="Club de bad, potes…"></label>
    <fieldset class="gr-groupe"><legend>Personnes</legend><div class="gr-puces re-choix-membres">${[...contacts].sort(triNom).map((c) => `<label class="gr-puce"><input type="checkbox" value="${c.id}" ${membres.has(c.id) ? 'checked' : ''}>${echapper(c.prenom || nomComplet(c))}</label>`).join('')}</div></fieldset>
    <div class="gr-actions">${nom ? `<button type="button" class="gr-icone gr-icone-discrete" id="re-groupe-suppr" aria-label="Supprimer le groupe">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form');
  const ecrire = async (nouveau) => {   // nouveau : nom du groupe ('' = supprimé)
    const choisis = new Set([...f.querySelectorAll('input[type=checkbox]:checked')].map((i) => i.value));
    for (const c of contacts) {
      const tags = (c.tags ?? []).filter((t) => t !== ancien && t !== nouveau); if (nouveau && choisis.has(c.id)) tags.push(nouveau);
      if (JSON.stringify(tags) !== JSON.stringify(c.tags ?? [])) await enregistrerObjet({ ...c, tags, modifie: Date.now() });
    }
  };
  dlg.querySelector('[data-fermer]').addEventListener('click', async () => { await ecrire(f.nom.value.trim() || ancien || ''); dlg.close(); await apres?.(); });   // un nom effacé par erreur garde l'ancien
  f.addEventListener('submit', (e) => { e.preventDefault(); dlg.querySelector('[data-fermer]').click(); });
  dlg.querySelector('#re-groupe-suppr')?.addEventListener('click', async () => {
    const avant = contacts.filter((c) => c.tags?.includes(ancien)).map((c) => c.id); await ecrire(''); dlg.close(); await apres?.();
    annulable(`${ancien} supprimé`, svg, async () => { for (const c of await contactsVisibles()) if (avant.includes(c.id) && !c.tags?.includes(ancien)) await enregistrerObjet({ ...c, tags: [...(c.tags ?? []), ancien], modifie: Date.now() }); await apres?.(); });
  });
  dlg.showModal();
}

// ---------- Onglet Agenda : les anniversaires et mes dates importantes des 12 prochains mois, mois par mois ----------
export async function afficherAgenda(conteneur, svg) {
  const { evenements } = await import('./dates.js');
  let contacts = await contactsVisibles();
  let vue = 'annee', annee = new Date().getFullYear(), moisOuvert = null;
  conteneur.innerHTML = `<div class="gr re"><div class="choix gr-segments re-vues" role="group" aria-label="Affichage"><button type="button" data-vue="annee" aria-pressed="true">Année</button><button type="button" data-vue="liste" aria-pressed="false">Liste</button></div><div id="re-agenda"></div></div><button type="button" class="gr-plus" id="re-ajout-date" aria-label="Nouvelle date importante">${svg('plus')}</button>`;
  const ecran = conteneur.querySelector('#re-agenda');
  // Année : 12 petits mois ; un jour avec un anniversaire ou une date importante est coloré, les autres sont gris ; un toucher sur un mois détaille ses jours
  function dessinerAnnee() {
    const par = new Map();   // 'MM-JJ' -> [{ c, nom }]
    const noter = (c, mois, jour, nom) => { const k = jourDeLAnnee(annee, mois, jour).slice(5); if (!par.has(k)) par.set(k, []); par.get(k).push({ c, nom }); };
    for (const c of contacts) {
      if (c.anniversaire?.jour && c.anniversaire?.mois && !c.deces) noter(c, c.anniversaire.mois, c.anniversaire.jour, 'Anniversaire');
      for (const d of c.dates ?? []) { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d.date ?? ''); if (m) noter(c, Number(m[1]), Number(m[2]), d.nom); }
    }
    const auj = new Date(), estAuj = (m, j) => auj.getFullYear() === annee && auj.getMonth() + 1 === m && auj.getDate() === j;
    const mini = (m) => {
      const nb = new Date(annee, m, 0).getDate(), dec = (new Date(annee, m - 1, 1).getDay() + 6) % 7;
      const cases = [...Array(dec)].map(() => '<i class="re-an-vide"></i>');
      for (let j = 1; j <= nb; j++) { const ev = par.get(`${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`); cases.push(`<i class="${ev ? 're-an-ev' : 're-an-j'}${estAuj(m, j) ? ' re-an-auj' : ''}"></i>`); }
      const total = [...par].filter(([k]) => k.startsWith(String(m).padStart(2, '0') + '-')).reduce((t, [, l]) => t + l.length, 0);
      return `<button type="button" class="gr-stat re-an-mois" data-mois="${m}" aria-pressed="${moisOuvert === m}"><b>${new Date(annee, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long' })}</b><span class="re-an-grille">${cases.join('')}</span><small>${total ? `${total} date${total > 1 ? 's' : ''}` : '&nbsp;'}</small></button>`;
    };
    let detail = '';
    if (moisOuvert) {
      const lignes = [...par].filter(([k]) => k.startsWith(String(moisOuvert).padStart(2, '0') + '-')).sort(([a], [b]) => a.localeCompare(b)).flatMap(([k, l]) => l.map((x) => ({ jour: Number(k.slice(3)), ...x })));
      detail = `<section class="gr-stat re-groupe"><h2>${new Date(annee, moisOuvert - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2>${lignes.length ? `<ul class="re-agenda-liste">${lignes.map((e) => `<li><button type="button" class="re-agenda-ligne" data-ouvrir="${e.c.id}"><span class="re-agenda-jour"><b>${e.jour}</b></span><span class="re-agenda-texte"><b>${echapper(nomComplet(e.c))}</b><small>${echapper(e.nom)}</small></span></button></li>`).join('')}</ul>` : '<p class="gr-vide">Rien ce mois-ci.</p>'}</section>`;
    }
    ecran.innerHTML = `<div class="bt-jour"><button type="button" class="gr-icone gr-icone-discrete" data-annee="-1" aria-label="Année précédente">${svg('monter')}</button><h1>${annee}</h1><button type="button" class="gr-icone gr-icone-discrete" data-annee="1" aria-label="Année suivante">${svg('monter')}</button></div>
      <div class="re-an-annee">${[...Array(12)].map((_, i) => mini(i + 1)).join('')}</div>${detail}`;
  }
  async function dessiner() {
    if (vue === 'annee') return dessinerAnnee();
    const tous = contacts.flatMap((c) => evenements(c).map((e) => ({ ...e, c }))).filter((e) => e.dans <= 365).sort((x, y) => x.dans - y.dans || nomComplet(x.c).localeCompare(nomComplet(y.c), 'fr'));
    if (!tous.length) { ecran.innerHTML = `<div class="gr-vide"><button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>Ma première date</span></button></div>`; return; }
    const mois = new Map();
    for (const e of tous) { const m = new Date(e.date + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); if (!mois.has(m)) mois.set(m, []); mois.get(m).push(e); }
    ecran.innerHTML = [...mois].map(([m, l]) => `<section class="gr-stat re-groupe"><h2>${echapper(m)} <small>${l.length}</small></h2><ul class="re-agenda-liste">${l.map((e) => {
      const d = new Date(e.date + 'T12:00:00');
      return `<li><button type="button" class="re-agenda-ligne" data-ouvrir="${e.c.id}"><span class="re-agenda-jour"><b>${d.getDate()}</b><small>${echapper(d.toLocaleDateString('fr-FR', { month: 'short' }))}</small></span>
        <span class="re-agenda-texte"><b>${echapper(nomComplet(e.c))}</b><small>${echapper(e.nom)}${e.anniv ? (e.annees ? ` · ${e.annees} ans` : '') : (e.annees ? ` · ${e.annees} an${e.annees > 1 ? 's' : ''}` : '')}</small></span>
        <span class="lo-etiq${e.dans <= 7 ? ' re-etiq-anniv' : ''}">${dansTexte(e.dans)}</span></button></li>`; }).join('')}</ul></section>`).join('');
  }
  conteneur.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vue]'); if (v) { vue = v.dataset.vue; conteneur.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b === v))); return dessiner(); }
    const a = e.target.closest('[data-annee]'); if (a) { annee += Number(a.dataset.annee); moisOuvert = null; return dessiner(); }
    const m = e.target.closest('[data-mois]'); if (m) { moisOuvert = moisOuvert === Number(m.dataset.mois) ? null : Number(m.dataset.mois); return dessiner(); }
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirFiche(svg, contacts.find((c) => c.id === o.dataset.ouvrir), contacts, async () => { contacts = await contactsVisibles(); dessiner(); });
  });
  // ma propre date importante (« notre rencontre »…) : une personne, un nom, une date ; elle revient chaque année
  conteneur.querySelector('#re-ajout-date').addEventListener('click', () => { if (contacts.length) ouvrirDate(svg, contacts, null, async () => { contacts = await contactsVisibles(); dessiner(); }); });
  const surSynchro = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); contacts = await contactsVisibles(); dessiner(); };
  window.addEventListener('gr-synchronise', surSynchro);
  await dessiner();
}

// Ajouter une date importante : depuis l'agenda (je choisis la personne) ou depuis une fiche (personne déjà choisie)
function ouvrirDate(svg, contacts, qui, apres) {
  const dlg = preparerFenetre('re-dlg-date');
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>Date importante</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${qui ? '' : `<label class="gr-champ">Personne<select name="personne" data-recherche data-creer="contact"><option value=""></option>${[...contacts].sort(triNom).map((x) => `<option value="${x.id}">${echapper(nomComplet(x))}${x.surnom ? ` (${echapper(x.surnom)})` : ''}</option>`).join('')}</select></label>`}
    <label class="gr-champ">Nom<input name="nom" autocomplete="off"></label>
    <label class="gr-champ">Date<input name="date" type="date"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  dlg.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault(); const f = ev.target, nom = f.nom.value.trim();
    if (!nom || !f.date.value) { if (nom || f.date.value) f.dataset.refus = '1'; return informer(nom ? 'Il manque la date' : 'Il manque le nom'); }
    const p = qui ?? await (await import('./cadeaux.js')).contactDe(f.personne.value); if (!p) { f.querySelector('.lo-cherche').focus(); return; }
    const n = { ...p, dates: [...(p.dates ?? []), { id: nouvelId(), nom, date: f.date.value }], modifie: Date.now() };
    await enregistrerObjet(n); dlg.close(); await apres(n);
  });
  dlg.showModal(); if (qui) dlg.querySelector('[name=nom]').focus();
}

// ---------- Fiche d'identité ----------
// Texte riche : une ligne qui finit par « : » devient un sous-titre (MUSIQUE :), les autres des puces
function riche(t, contacts) {
  const out = []; let liste = [];
  const fermer = () => { if (liste.length) out.push(`<ul>${liste.join('')}</ul>`); liste = []; };
  for (const l of lignes(t)) { if (/:\s*$/.test(l)) { fermer(); out.push(`<h3>${echapper(l.replace(/\s*:\s*$/, ''))}</h3>`); } else liste.push(`<li>${lier(l, contacts)}</li>`); }
  fermer(); return out.join('');
}
const lignes = (t) => String(t ?? '').split('\n').map((x) => x.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean);
// Texte d'une note : [[Prénom]] ou [[Prénom Nom]] devient un lien vers la fiche de cette personne
function lier(texte, contacts) {
  return echapper(texte).replace(/\[\[([^\]]+)\]\]/g, (m, nom) => {
    const n = nom.trim().toLowerCase();
    const c = contacts.find((x) => nomComplet(x).toLowerCase() === n) ?? contacts.find((x) => (x.prenom ?? '').toLowerCase() === n);
    return c ? `<button type="button" class="re-lien" data-ouvrir="${c.id}">${echapper(nom)}</button>` : echapper(nom);
  });
}

export async function ouvrirFiche(svg, contact, contacts, apres) {
  if (!contact) return;
  const dlg = preparerFenetre('re-dlg-fiche');
  let c = contact;
  dlg.setAttribute('aria-labelledby', 're-titre-fiche');
  const garder = async (changement) => { c = { ...c, ...changement, modifie: Date.now() }; await enregistrerObjet(c); await dessiner(); apres?.(); };
  const noter = async (changement) => { c = { ...c, ...changement, modifie: Date.now() }; await enregistrerObjet(c); apres?.(); };   // sans redessiner : ce que j'écris ne bouge pas
  const retirer = async (nom, changement) => { const avant = Object.fromEntries(Object.keys(changement).map((k) => [k, c[k]])); await garder(changement); annulable(`${nom} retiré${/e$/.test(nom) ? 'e' : ''}`, svg, () => garder(avant)); };
  let liens = [];
  const apresLien = async () => { contacts = await contactsVisibles(); await dessiner(); apres?.(); };

  let wl = { html: '', gerer: () => false, idees: [] };
  async function dessiner() {
    const p = prochainAnniversaire(c), age = ageActuel(c), r = retard(c);
    const a = c.anniversaire;
    const ligne = (icone, etiquette, valeur, lien) => valeur ? `<li><span class="re-ico">${svg(icone)}</span><span><small>${etiquette}</small>${lien ? (/^(https?:|mailto:|tel:)/.test(lien) ? `<a href="${echapper(lien)}" ${lien.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>${echapper(valeur)}</a>` : echapper(valeur)) : echapper(valeur)}</span></li>` : '';
    const pseudo = (v) => String(v ?? '').replace(/^@/, '');
    const coord = [
      ligne('telephone', 'Téléphone', c.telephone, c.telephone && `tel:${c.telephone.replace(/[^\d+]/g, '')}`),
      ligne('mail', 'Mail', c.mail, c.mail && `mailto:${c.mail}`),
      ligne('instagram', 'Instagram', c.instagram && '@' + pseudo(c.instagram), c.instagram && `https://instagram.com/${encodeURIComponent(pseudo(c.instagram))}`),
      ligne('message', 'Snapchat', c.snapchat && '@' + pseudo(c.snapchat), c.snapchat && `https://snapchat.com/add/${encodeURIComponent(pseudo(c.snapchat))}`),
      ligne('lien', 'Autre réseau', c.reseau),
      ligne('lieu', 'Adresse', c.adresse),
    ].join('');
    // idées classées par envie (0 à 3 étoiles, touchées pour changer), puis les cadeaux déjà offerts
    wl = await (await import('./envies.js')).wishlistDeContact(svg, c);
    const { htmlBudget } = await import('./budget.js');
    const cadeaux = (c.cadeaux ?? []).map((x, i) => ({ ...x, i }));
    const idees = cadeaux.filter((x) => !x.offert).sort((a, b) => (b.etoiles ?? 0) - (a.etoiles ?? 0));
    const offerts = cadeaux.filter((x) => x.offert);
    const ligneCadeau = (x) => `<li><label><input type="checkbox" data-offert="${x.i}" ${x.offert ? 'checked' : ''} aria-label="Offert : ${echapper(x.texte)}"><span${x.offert ? ' class="re-offert"' : ''}>${echapper(x.texte)}</span></label>
      ${x.offert ? '' : `<button type="button" class="re-etoiles" data-etoiles="${x.i}" data-n="${x.etoiles ?? 0}" aria-label="Envie : ${x.etoiles ?? 0} sur 3">${[1, 2, 3].map((k) => `<span${k <= (x.etoiles ?? 0) ? ' data-pleine' : ''}>${svg('etoile')}</span>`).join('')}</button>`}
      <button type="button" class="gr-icone gr-icone-discrete" data-retirer-cadeau="${x.i}" aria-label="Retirer ${echapper(x.texte)}">${svg('fermer')}</button></li>`;
    const notes = [...(c.notes ?? [])].sort((x, y) => (y.date ?? '').localeCompare(x.date ?? ''));
    liens = await liensVisibles();
    const { cadeaux: lireCadeaux, dateCadeau } = await import('./cadeaux.js'), echanges = await lireCadeaux();
    // famille (arbre autour de la personne), amis, dates importantes
    const { htmlArbre, parentsDe, lienParents, centrer, zoomer } = await import('./arbre.js');
    const { evenements } = await import('./dates.js');
    const pl = parentsDe(c.id, lienParents(liens, contacts));
    const arbre = pl.length ? await htmlArbre(contacts, pl, c.id, svg) : null;
    const parId = new Map(contacts.map((x) => [x.id, x]));
    const amis = [...new Set(liens.filter((l) => !TYPES_PROCHES.includes(l.type) && (l.a === c.id || l.b === c.id)).map((l) => (l.a === c.id ? l.b : l.a)))].map((i) => parId.get(i)).filter(Boolean)
      .sort((x, y) => (x.prenom ?? '').localeCompare(y.prenom ?? '', 'fr'));
    const dates = evenements(c);
    // badminton : les matchs joués avec cette personne et contre elle (le nom du match est relié à la fiche comme partout)
    const { partenaires, adversaires } = await import('../sport/classement.js'), matchs = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'seance' && o.type === 'Match');
    const jeu = [['Ensemble', partenaires(matchs)], ['Face à face', adversaires(matchs)]].map(([nom, l]) => { const x = l.filter((y) => trouverContact(contacts, y.nom)?.id === c.id); return { nom, joues: x.reduce((t, y) => t + y.joues, 0), gagnes: x.reduce((t, y) => t + y.gagnes, 0) }; }).filter((x) => x.joues);
    const souvenirs = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'souvenir' && (o.avec ?? []).includes(c.id)).sort((x, y) => y.date.localeCompare(x.date));
    const ensemble = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'film' && (o.avec ?? []).includes(c.id)).sort((x, y) => (y.fin ?? '').localeCompare(x.fin ?? ''));
    const { charger: comptes, euros, recuDe } = await import('../finances/finances.js'), argentTout = await comptes(), argent = argentTout.soldes.find((x) => x.personne === c.id), donne = argentTout.revenus.filter((r) => recuDe(r).includes(c.id)), partages = argentTout.abonnements.filter((x) => x.personne === c.id || x.parts?.some((y) => y.personne === c.id));
    dlg.innerHTML = `<div class="gr-form re-fiche">
      <div class="gr-entete"><h1 id="re-titre-fiche">${echapper(nomComplet(c))}</h1>
        <button type="button" class="gr-icone gr-icone-discrete" id="re-modifier" aria-label="Modifier">${svg('crayon')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <section class="re-identite">${await avatar(c, 're-portrait')}
        <div>${coeurStatut(c, svg) ? `<p class="re-anniv">${coeurStatut(c, svg)}<span>${STATUTS.find(([k]) => k === c.statut)[1]}</span></p>` : ''}${c.surnom ? `<p class="re-surnom">« ${echapper(c.surnom)} »</p>` : ''}
          ${a?.jour ? `<p class="re-anniv">${svg('gateau')}<span>${a.jour} ${MOIS[a.mois - 1]}${a.annee ? ` ${a.annee}` : ''}${age != null ? ` · ${age} ans` : ''}${p?.dans === 0 ? ' · c’est aujourd’hui !' : ''}</span></p>` : ''}
          ${c.deces?.annee ? `<p class="re-anniv"><span>Décès : ${[c.deces.jour, c.deces.mois && MOIS[c.deces.mois - 1], c.deces.annee].filter(Boolean).join(' ')}${a?.annee ? ` · ${c.deces.annee - a.annee} ans` : ''}</span></p>` : ''}
          ${c.tags?.length ? `<div class="re-tags">${c.tags.map((t) => `<span class="lo-etiq">${echapper(t)}</span>`).join('')}</div>` : ''}</div></section>
      ${coord ? `<ul class="re-coord">${coord}</ul>` : ''}
      <section class="re-bloc re-perso"><label class="gr-champ">Couleur préférée<input id="re-couleur" autocomplete="off" value="${echapper(c.couleur ?? '')}"></label>
        ${c.caractere ? `<div><small>Caractère</small><div class="re-tags">${c.caractere.split(/\s+-\s+|,|\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<span class="lo-etiq">${echapper(x)}</span>`).join('')}</div></div>` : ''}</section>
      ${c.aime ? `<section class="re-bloc re-gouts"><div class="re-riche"><h2>${svg('envie')}Aime</h2>${riche(c.aime, contacts)}</div></section>` : ''}
      <section class="re-bloc re-manger"><h2>Goûts alimentaires</h2><div class="re-manger-colonnes">${[['mangeAime', 'J’aime', 'envie'], ['mangeAimePas', 'J’aime pas', 'rupture']].map(([k, nom, ic]) => `<label class="gr-champ"><b>${svg(ic)}${nom}</b><textarea data-manger="${k}" rows="4">${echapper([].concat(c[k] ?? []).join('\n'))}</textarea></label>`).join('')}</div>
        <label class="gr-champ re-a-noter"><b>À noter</b><textarea data-manger="aNoter" rows="3">${echapper(c.aNoter ?? '')}</textarea></label></section>
      ${c.situation ? `<section class="re-bloc"><h2>Situation actuelle</h2><p>${lier(c.situation, contacts)}</p></section>` : ''}
      ${c.description ? `<section class="re-bloc"><h2>Description</h2><p>${lier(c.description, contacts)}</p></section>` : ''}
      ${arbre ? `<section class="re-bloc re-famille"><h2>${svg('relations')}Famille</h2>${arbre.html}</section>` : ''}
      ${amis.length ? `<section class="re-bloc re-amis"><h2>${svg('contacts')}Amis</h2><ul class="re-arbre-liste">${(await Promise.all(amis.map(async (x) => `<li><button type="button" class="re-arbre-ami${x.figurant ? ' re-arbre-figurant' : ''}" data-ouvrir="${x.id}">${x.figurant ? '' : await avatar(x)}<span>${echapper(x.prenom || nomComplet(x))}</span></button></li>`))).join('')}</ul></section>` : ''}
      ${jeu.length ? `<section class="re-bloc re-jeu"><h2>${svg('badminton')}Badminton</h2><ul class="re-arbre-liste">${jeu.map((x) => `<li>${echapper(x.nom)} <small>${x.joues} match${x.joues > 1 ? 's' : ''}, ${x.gagnes} gagné${x.gagnes > 1 ? 's' : ''}</small></li>`).join('')}</ul></section>` : ''}
      ${argent || donne.length || partages.length ? `<section class="re-bloc re-argent"><h2>${svg('portefeuille')}Argent</h2>${argent ? `<button type="button" class="fi-ligne" id="re-dettes"><span>${argent.net > 0 ? 'Me doit' : argent.net < 0 ? 'Je lui dois' : 'Quitte'}</span><b>${argent.net ? euros(Math.abs(argent.net), argentTout.reglage.masquer) : svg('coche')}</b></button>` : ''}${donne.length ? `<button type="button" class="fi-ligne" id="re-donne"><span>M’a donné</span><b>${euros(donne.reduce((t, r) => t + Number(r.montant || 0), 0), argentTout.reglage.masquer)}</b></button>` : ''}${partages.length ? `<ul class="re-arbre-liste">${partages.map((x) => `<li>${echapper(x.nom)}</li>`).join('')}</ul>` : ''}</section>` : ''}
      ${souvenirs.length ? `<section class="re-bloc re-souvenirs"><h2>${svg('photo')}Souvenirs</h2><ul class="re-arbre-liste">${souvenirs.map((x) => `<li>${echapper(x.titre)} <small>${dateCourte(x.date)}</small></li>`).join('')}</ul></section>` : ''}
      ${ensemble.length ? `<section class="re-bloc re-vus"><h2>${svg('film')}Vus ensemble</h2><ul class="re-arbre-liste">${ensemble.map((x) => `<li>${echapper(x.titre)}${x.fin ? ` <small>${dateCourte(x.fin)}</small>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${[['M’a offert', echanges.recus], ['Je lui ai offert', echanges.offerts]].map(([nom, l]) => [nom, l.filter((x) => (x.personnes ?? [x.personne]).includes(c.id))]).filter(([, l]) => l.length).map(([nom, l]) => `<section class="re-bloc re-offerts"><h2>${svg('cadeau')}${nom}</h2><ul class="re-arbre-liste">${l.map((x) => `<li>${echapper(x.titre)}${x.date ? ` <small>${dateCadeau(x.date)}</small>` : ''}</li>`).join('')}</ul></section>`).join('')}
      <section class="re-bloc re-dates"><h2>${svg('cadeau')}Dates importantes</h2>${dates.length ? `<ul class="ca-dates">${dates.map((d) => `<li><time datetime="${d.date}"><b>${Number(d.date.slice(8))}</b>${MOIS_COURTS[Number(d.date.slice(5, 7)) - 1]}</time><span><b>${echapper(d.nom)}</b><small>${dansTexte(d.dans)}${d.annees ? ` · ${d.annees} ans` : ''}</small></span>${d.id ? `<button type="button" class="gr-icone gr-icone-discrete" data-retirer-date="${d.id}" aria-label="Retirer ${echapper(d.nom)}">${svg('fermer')}</button>` : ''}</li>`).join('')}</ul>` : ''}
        <button type="button" class="gr-rond" id="re-nouvelle-date" aria-label="Ajouter une date importante">${svg('plus')}</button></section>
      ${sectionsFiche(svg, c, contacts, liens)}
      <section class="re-bloc re-rythme"><h2>${svg('message')}Fréquence de contact</h2>
        <div class="re-frequence" role="group" aria-label="Fréquence de contact">${RYTHMES.map(([n, nom]) => `<button type="button" class="gr-puce" data-rythme="${n}" aria-pressed="${(c.rythme ?? 0) === n}" aria-label="${nom}">${COURT[n]}</button>`).join('')}</div>
        <p>${c.dernierContact ? `Dernier contact ${ilYa(c.dernierContact)}` : 'Pas encore de contact noté'}${r ? ' · <b>à écrire</b>' : ''}</p>
        ${(c.historique ?? []).length > 1 ? `<ul class="re-frise" aria-label="Derniers échanges">${[...c.historique].slice(-6).reverse().map((d) => `<li>${dateCourte(d)}</li>`).join('')}</ul>` : ''}
        <button type="button" class="gr-pilule" id="re-contacte">${svg('coche')}<span>Contacté aujourd’hui</span></button></section>
      ${wl.html}
      ${htmlBudget(svg, c, wl.idees, aujourdhui())}
      <section class="re-bloc"><h2>${svg('crayon')}Notes</h2>
        <form class="re-ajout" id="re-form-note"><label class="gr-champ"><span class="sr">Nouvelle note</span><input name="texte" autocomplete="off" placeholder="Ce qu’il ou elle m’a dit…"></label><button type="submit" class="gr-rond" aria-label="Ajouter la note">${svg('plus')}</button></form>
        ${notes.length ? `<ul class="re-notes">${notes.map((n) => `<li><small>${dateCourte(n.date)}</small><p>${lier(n.texte, contacts)}</p><button type="button" class="gr-icone gr-icone-discrete" data-retirer-note="${echapper(n.id)}" aria-label="Retirer la note">${svg('fermer')}</button></li>`).join('')}</ul>` : ''}</section>
    </div>`;
    zoomer(dlg.querySelector('.re-arbre-defile'));
  }
  dlg.onclick = async (e) => {
    if (wl.gerer(e)) return;
    if (e.target.closest('#re-modifier')) { dlg.close(); return ouvrirEdition(svg, c, contacts, async (n) => { await apres?.(); if (n) ouvrirFiche(svg, n, await contactsVisibles(), apres); }); }
    if (e.target.closest('#re-donne')) { dlg.close(); location.hash = '#/finances/depenses/' + encodeURIComponent('cherche:revenu ' + nomComplet(c)); return; }
    if (e.target.closest('#re-dettes')) return (await import('../finances/dettes.js')).ouvrirPersonne(svg, c.id, dessiner);
    if (e.target.closest('#re-contacte')) return garder(noterContact(c));
    if (e.target.closest('#re-nouvelle-date')) return ouvrirDate(svg, contacts, c, async (n) => { c = n; contacts = await contactsVisibles(); await dessiner(); apres?.(); });
    if (e.target.closest('#re-nouveau-lien')) return ouvrirLien(svg, { depuis: c.id, contacts }, apresLien);
    const li = e.target.closest('[data-lien]'); if (li) return ouvrirLien(svg, { lien: liens.find((l) => l.id === li.dataset.lien), depuis: c.id, contacts }, apresLien);
    const rd = e.target.closest('[data-retirer-date]'); if (rd) return retirer('Date', { dates: (c.dates ?? []).filter((d) => d.id !== rd.dataset.retirerDate) });
    const ry = e.target.closest('[data-rythme]'); if (ry) return garder({ rythme: Number(ry.dataset.rythme) || null });
    const rm = e.target.closest('[data-retirer-moment]'); if (rm) return retirer('Moment', { moments: (c.moments ?? []).filter((m) => m.id !== rm.dataset.retirerMoment) });
    const et = e.target.closest('[data-etoiles]'); if (et) return garder({ cadeaux: (c.cadeaux ?? []).map((x, i) => (i === Number(et.dataset.etoiles) ? { ...x, etoiles: ((x.etoiles ?? 0) + 1) % 4 } : x)) });
    const rc = e.target.closest('[data-retirer-cadeau]'); if (rc) return retirer('Cadeau', { cadeaux: (c.cadeaux ?? []).filter((_, i) => i !== Number(rc.dataset.retirerCadeau)) });
    const rn = e.target.closest('[data-retirer-note]'); if (rn) { return retirer('Note', { notes: (c.notes ?? []).filter((n) => n.id !== rn.dataset.retirerNote) }); }
    const l = e.target.closest('.re-lien[data-ouvrir], .re-arbre-pers[data-ouvrir], .re-arbre-ami[data-ouvrir]'); if (l) { const autre = contacts.find((x) => x.id === l.dataset.ouvrir); if (autre) { c = autre; await dessiner(); } }
  };
  dlg.onchange = (e) => { if (e.target.dataset.budget) return garder({ budgets: { ...(c.budgets ?? {}), [e.target.dataset.budget]: Number(e.target.value) || null } }); if (e.target.id === 're-couleur') return noter({ couleur: e.target.value.trim() }); if (e.target.dataset.manger) return noter({ [e.target.dataset.manger]: e.target.value.trim() }); const o = e.target.closest('[data-offert]'); if (o) garder({ cadeaux: (c.cadeaux ?? []).map((x, i) => (i === Number(o.dataset.offert) ? { ...x, offert: o.checked } : x)) }); };
  dlg.onsubmit = (e) => {
    e.preventDefault();
    if (e.target.id === 're-form-moment') { const m = momentDe(e.target); if (m) garder({ moments: [...(c.moments ?? []), m] }); return; }
    const texte = e.target.texte?.value.trim(); if (!texte) return;
    if (e.target.id === 're-form-cadeau') garder({ cadeaux: [...(c.cadeaux ?? []), { texte, offert: false }] });
    if (e.target.id === 're-form-note') garder({ notes: [...(c.notes ?? []), { id: nouvelId(), date: aujourdhui(), texte }] });
  };
  await dessiner();
  if (!dlg.open) dlg.showModal();
}

// ---------- Modifier ou créer une fiche ----------
export function ouvrirEdition(svg, contact, contacts, apres, tag = null) {   // tag : celui affiché dans la liste, coché d'office pour une nouvelle personne
  const dlg = preparerFenetre('re-dlg-edition');
  const c = contact ? structuredClone(contact) : { id: nouvelId(), nature: 'contact', prenom: '', tags: tag ? [tag] : [], cree: Date.now() };
  const a = c.anniversaire ?? {};
  const connus = tousLesTags(contacts);
  let photo = null;   // nouvelle photo choisie
  dlg.setAttribute('aria-labelledby', 're-titre-edition');
  const champ = (nom, etiquette, type = 'text', extra = '') => `<label class="gr-champ">${etiquette}<input name="${nom}" type="${type}" autocomplete="off" value="${echapper(c[nom] ?? '')}" ${extra}></label>`;
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="re-titre-edition">${contact ? echapper(nomComplet(c)) : 'Nouvelle personne'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="re-choix-photo"><span class="re-portrait" id="re-apercu">${svg('contacts')}</span><div class="gr-boutons-photo">${deuxPhotos(svg, 'name="photo"')}</div></div>
    <div class="gr-deux">${champ('prenom', 'Prénom', 'text', 'required')}${champ('nom', 'Nom')}</div>
    ${champ('surnom', 'Surnom')}
    <fieldset class="gr-groupe"><legend>Naissance (anniversaire)</legend><div class="re-trois">
      <label class="gr-champ"><span class="sr">Jour</span><input name="jour" type="number" min="1" max="31" inputmode="numeric" placeholder="Jour" value="${a.jour ?? ''}"></label>
      <label class="gr-champ"><span class="sr">Mois</span><select name="mois" data-liste><option value="">Mois</option>${MOIS.map((m, i) => `<option value="${i + 1}" ${a.mois === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <label class="gr-champ"><span class="sr">Année</span><input name="annee" type="number" min="1900" max="2100" inputmode="numeric" placeholder="Année" value="${a.annee ?? ''}"></label></div></fieldset>
    <fieldset class="gr-groupe"><legend>Décès</legend><div class="re-trois">
      <label class="gr-champ"><span class="sr">Jour</span><input name="djour" type="number" min="1" max="31" inputmode="numeric" placeholder="Jour" value="${c.deces?.jour ?? ''}"></label>
      <label class="gr-champ"><span class="sr">Mois</span><select name="dmois" data-liste><option value="">Mois</option>${MOIS.map((m, i) => `<option value="${i + 1}" ${c.deces?.mois === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <label class="gr-champ"><span class="sr">Année</span><input name="dannee" type="number" min="1800" max="2100" inputmode="numeric" placeholder="Année" value="${c.deces?.annee ?? ''}"></label></div></fieldset>
    ${champ('telephone', 'Téléphone', 'tel', 'inputmode="tel"')}
    ${champ('mail', 'Mail', 'email', 'inputmode="email"')}
    <div class="gr-deux">${champ('instagram', 'Instagram')}${champ('snapchat', 'Snapchat')}</div>
    ${champ('reseau', 'Autre réseau')}
    ${champ('adresse', 'Adresse')}
    ${champ('couleur', 'Couleur préférée')}
    ${champ('caractere', 'Caractère', 'text', 'placeholder="gentille - joyeuse"')}
    <label class="gr-champ">Aime (une chose par ligne)<textarea name="aime" rows="3">${echapper(c.aime ?? '')}</textarea></label>
    <label class="gr-champ">Situation actuelle<textarea name="situation" rows="2">${echapper(c.situation ?? '')}</textarea></label>
    <label class="gr-champ">Description<textarea name="description" rows="3">${echapper(c.description ?? '')}</textarea></label>
    <div class="gr-puces"><label class="gr-puce"><input type="checkbox" name="figurant" ${c.figurant ? 'checked' : ''}>Figurant·e : juste un nom</label></div>
    <fieldset class="gr-groupe"><legend>Tags</legend><div class="gr-puces">${[...new Set([...connus, ...(c.tags ?? [])])].map((t) => `<label class="gr-puce"><input type="checkbox" name="tag" value="${echapper(t)}" ${(c.tags ?? []).includes(t) ? 'checked' : ''}>${echapper(t)}</label>`).join('')}</div>
      <label class="gr-champ"><span class="sr">Nouveau tag</span><input name="nouveauTag" autocomplete="off" placeholder="Nouveau tag (ex. Famille, Classe 2A)"></label></fieldset>
    <fieldset class="gr-groupe"><legend>Pour moi, c’est…</legend><div class="re-statuts"><label class="gr-puce"><input type="radio" name="statut" value="" ${!c.statut ? 'checked' : ''}>Aucun</label>${STATUTS.map(([k, nom, col, ico, aide]) => `<label class="gr-puce"><input type="radio" name="statut" value="${k}" ${c.statut === k ? 'checked' : ''}><span class="re-statut" style="color:${col}">${svg(ico)}</span><span>${nom}${aide ? `<small>${aide}</small>` : ''}</span></label>`).join('')}</div></fieldset>
    <fieldset class="gr-groupe"><legend>Lui écrire</legend><div class="gr-puces">${RYTHMES.map(([n, nom]) => `<label class="gr-puce"><input type="radio" name="rythme" value="${n}" ${(c.rythme ?? 0) === n ? 'checked' : ''}>${nom}</label>`).join('')}</div></fieldset>
    <div class="gr-actions">${contact ? `<button type="button" class="gr-icone gr-icone-discrete" id="re-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  const apercu = dlg.querySelector('#re-apercu');
  if (c.photo) lirePhoto(c.id).then((b) => { if (b) apercu.innerHTML = `<img src="${URL.createObjectURL(b)}" alt="">`; });
  form.photo.addEventListener('change', async () => {
    const f = form.photo.files[0]; if (!f) return;
    photo = await reduirePhoto(f, 600);
    apercu.innerHTML = `<img src="${URL.createObjectURL(photo)}" alt="">`;
  });
  // « 59 » veut dire 1959, « 04 » 2004
  for (const x of [form.annee, form.dannee]) x.addEventListener('change', () => { const n = Number(x.value), an = new Date().getFullYear(); if (x.value !== '' && n >= 0 && n < 100) x.value = n > an % 100 ? 1900 + n : 2000 + n; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prenom = form.prenom.value.trim(); if (!prenom) return;
    const jour = Number(form.jour.value) || null, mois = Number(form.mois.value) || null, annee = Number(form.annee.value) || null;
    // une date à moitié remplie ne se perd pas en silence
    if (!!jour !== !!mois || (annee && !jour)) { form.dataset.refus = '1'; return informer(jour ? 'Il manque le mois de naissance' : 'Il manque le jour de naissance'); }
    if (jour > new Date(annee ?? 2000, mois, 0).getDate()) { form.dataset.refus = '1'; return informer('Ce jour n’existe pas dans ce mois'); }
    if ((form.djour.value || form.dmois.value) && !form.dannee.value) { form.dataset.refus = '1'; return informer('Il manque l’année du décès'); }
    const v = (n) => form[n].value.trim();
    const n = { ...c, prenom, nom: v('nom'), surnom: v('surnom'), telephone: v('telephone'), mail: v('mail'), instagram: v('instagram'), snapchat: v('snapchat'),
      reseau: v('reseau'), adresse: v('adresse'), couleur: v('couleur'), caractere: v('caractere'), aime: v('aime'), situation: v('situation'), description: v('description'),
      anniversaire: jour && mois ? { jour, mois, annee } : null,
      deces: Number(form.dannee.value) ? { jour: Number(form.djour.value) || null, mois: Number(form.dmois.value) || null, annee: Number(form.dannee.value) } : null,
      tags: [...new Set([...[...form.querySelectorAll('[name=tag]:checked')].map((x) => x.value), ...form.nouveauTag.value.split(',').map((t) => t.trim()).filter(Boolean)])],
      rythme: Number(form.rythme.value) || null, statut: form.statut.value || null, figurant: form.figurant.checked, modifie: Date.now() };
    if (photo) { await ecrirePhoto(c.id, photo); n.photo = true; n.photoMaj = Date.now(); oublierPhoto(c.id); }
    await enregistrerObjet(n); dlg.close(); apres(n);
  });
  dlg.querySelector('#re-supprimer')?.addEventListener('click', async () => {
    dlg.close(); await supprimerAnnulable(c, nomComplet(c), svg); oublierPhoto(c.id); apres();
  });
  dlg.showModal();
  if (!contact) form.prenom.focus();
}

// Personnes à qui écrire (rythme dépassé)
async function ouvrirAEcrire(svg, contacts, apres) {
  const dlg = preparerFenetre('re-dlg-ecrire');
  dlg.setAttribute('aria-labelledby', 're-titre-ecrire');
  const dessiner = async (liste) => {
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="re-titre-ecrire">À écrire</h1><b class="gr-compte">${liste.length}</b>
      <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${liste.length ? `<ul class="lo-cartes">${(await Promise.all(liste.map(async (c) => `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${c.id}">${await avatar(c)}<span class="lo-texte"><b>${echapper(nomComplet(c))}</b><small>${c.dernierContact ? `dernier contact ${ilYa(c.dernierContact)}` : 'jamais'}</small></span></button>
        <button type="button" class="lo-geste" data-contacte="${c.id}" aria-label="Contacté aujourd’hui : ${echapper(nomComplet(c))}">${svg('coche')}</button></li>`))).join('')}</ul>` : '<p class="vide">Personne à relancer.</p>'}</div>`;
  };
  dlg.onclick = async (e) => {
    const k = e.target.closest('[data-contacte]');
    if (k) { const c = contacts.find((x) => x.id === k.dataset.contacte); await enregistrerObjet({ ...c, ...noterContact(c), modifie: Date.now() }); contacts = await contactsVisibles(); await dessiner(contacts.filter((x) => retard(x))); return apres(); }
    const o = e.target.closest('[data-ouvrir]'); if (o) { dlg.close(); ouvrirFiche(svg, contacts.find((x) => x.id === o.dataset.ouvrir), contacts, apres); }
  };
  await dessiner(contacts.filter((x) => retard(x)).sort(triNom));
  dlg.showModal();
}
