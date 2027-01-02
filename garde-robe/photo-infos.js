// Une fiche qui s'aide de sa photo et de son lien. La photo est lue sur l'appareil ; quand le nom et la marque sont connus, un lien est proposé « à vérifier ».
// Règle : un champ vide se remplit ; un champ déjà rempli a son bouton pour prendre la nouvelle valeur ou remettre l'ancienne. Rien n'est remplacé sans moi.
import { echapper, informer, plat } from './commun.js';
import { apercuLien, completerLecture } from './synchro.js';
import { tousLesObjets, enregistrerObjet, lirePhoto, reduirePhoto } from './donnees.js';

export const SANS_NOM = 'Sans nom';
const TITRES = { photo: 'Photo', nom: 'Nom', marque: 'Marque', type: 'Type', prix: 'Prix', auteur: 'Auteur', pages: 'Pages' };
// la photo d'une fiche : l'aperçu affiché, et ce qui sera enregistré (Blob, 'retirer' ou null)
export const apiPhoto = (apercu, o, lire, changer, montrer) => ({ voir: () => apercu.querySelector('img')?.src ?? '', lire: () => ({ photo: lire(), url: apercu.querySelector('img')?.src ?? '' }), fichier: () => lire() instanceof Blob ? lire() : lirePhoto(o.id).catch(() => null),
  poser: (v) => { const b = v instanceof Blob; changer(b ? v : v.photo); montrer(b ? URL.createObjectURL(v) : v.url); } });
const valide = (u) => /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(u);
export const badgeLien = (o) => (o.lienPropose && !o.lien ? '<small class="pf-a-verifier">Vérifier le lien</small>' : '');

// champs : { nom: 'intitule', marque: 'marque'… } (nom du champ dans le formulaire) ; photo : { voir() → adresse affichée, lire(), poser(blob ou valeur lue) }
// lire(fichier) → { nom, marque, type, prix, lien, ... } ; trouver(nom, marque) → { url, titre } ou null ; plus(r) → ce qui a été rempli en plus ; nettoyer(titre, marque)
export function assister(form, svg, { o, champs, photo, entree, lire, trouver, plus, enrichir, nettoyer = (t) => t, typeDe, marques = [], recherche = '' }) {
  const lien = form.elements.lien, ligne = document.createElement('span'); let propose = o.lien ? null : o.lienPropose ?? null, cherche = o.lienCherche ?? null, enCours = null, original = null;
  ligne.className = 'ev-lien-ligne'; lien.before(ligne); if (!lien.placeholder) lien.placeholder = 'Colle un lien';
  const rond = (nom, dit) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'gr-rond'; b.innerHTML = svg(nom); b.setAttribute('aria-label', dit); b.title = dit; return b; };
  const loupe = rond('recherche', 'Chercher un lien'), relire = rond('synchro', 'Lire ce lien : photo et infos'); ligne.append(lien, loupe, relire);
  const zone = document.createElement('div'); zone.className = 'pi-zone';
  zone.innerHTML = '<p class="ev-statut" role="status" aria-live="polite" hidden></p><div class="pf-verifier" hidden></div><fieldset class="gr-groupe pf-remplacer" hidden><legend>Remplacer</legend><div class="gr-puces"></div></fieldset>';
  const sousLien = ligne.closest('label'), sousPhoto = entree?.closest('.lo-zone-photo, .gr-zone-photo, .gr-photo-champ') ?? entree?.closest('label')?.parentElement;
  const placer = (ici) => { if (ici && zone.previousElementSibling !== ici) ici.after(zone); };   // la réponse s'écrit à côté de ce que je viens de toucher
  sousLien.after(zone); const etat = zone.children[0], boite = zone.children[1], choix = zone.children[2], dire = (t) => { etat.hidden = !t; etat.textContent = t; };
  const ouvert = () => form.isConnected && !!form.closest('dialog')?.open;
  const el = (k) => form.elements[champs[k]], val = (k) => (k === 'photo' ? photo?.voir() : String(el(k)?.value ?? '').trim());
  const ecrire = (k, v) => { if (k === 'photo') return photo.poser(v); const e = el(k); if (e.tagName === 'SELECT' && v && ![...e.options].some((x) => x.value === v)) e.add(new Option(v, v)); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const montrerLien = () => {
    boite.hidden = !propose; if (!propose) return boite.replaceChildren();
    boite.innerHTML = `<b>Vérifie le lien</b><span>${echapper(propose.titre)}</span><a class="gr-rond" href="${echapper(propose.url)}" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le lien">${svg('lien')}</a><button type="button" class="gr-rond" data-lien="oui" aria-label="Garder ce lien">${svg('coche')}</button><button type="button" class="gr-rond" data-lien="non" aria-label="Refuser ce lien">${svg('fermer')}</button>`;
  };
  boite.addEventListener('click', (e) => { const b = e.target.closest('[data-lien]'); if (!b) return; const l = propose; propose = null; montrerLien(); if (b.dataset.lien === 'oui') { lien.value = l.url; lien.dispatchEvent(new Event('change', { bubbles: true })); } });

  const proposer = (r) => {
    const puces = choix.lastElementChild, trouve = []; puces.replaceChildren();
    for (const k of ['photo', ...Object.keys(champs)]) {
      const neuf = r[k]; if (!neuf || (k === 'photo' ? !photo : !el(k))) continue; const avant = val(k), garde = k === 'photo' ? photo.lire() : avant;
      if (!avant) { ecrire(k, neuf); trouve.push(TITRES[k].toLowerCase()); continue; }
      if (k !== 'photo' && (plat(avant) === plat(String(neuf)) || (k === 'prix' && Number(avant.replace(',', '.')) === Number(neuf)))) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'gr-puce'; b.dataset.remplacer = k; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = `<span>${TITRES[k]}${k === 'photo' ? '' : ' : ' + echapper(k === 'prix' ? String(neuf).replace('.', ',') + ' €' : neuf)}</span>`;
      b.addEventListener('click', () => { const oui = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(oui)); ecrire(k, oui ? neuf : garde); }); puces.append(b);
    }
    choix.hidden = !puces.childElementCount; return [...trouve, ...(plus?.(r) ?? [])];
  };
  const lancer = (b, f) => { if (enCours) return enCours; b?.setAttribute('aria-busy', 'true'); return enCours = f().catch((e) => { if (ouvert()) dire(e.message); }).finally(() => { enCours = null; b?.removeAttribute('aria-busy'); }); };

  // ---------- le lien ----------
  const googler = (texte) => { const q = [val('marque'), val('nom'), recherche].filter(Boolean).join(' '); etat.hidden = false; etat.innerHTML = `${texte} <a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(q)}">Chercher sur Google</a>`; };
  async function chercher(seul) {   // seul : l'appli cherche d'elle-même, sans rien dire si elle ne trouve pas
    const nom = val('nom'), marque = champs.marque ? val('marque') : champs.auteur ? val('auteur') : '';
    if (!nom && !marque) { if (!seul) informer('Écris d’abord le nom'); return; }
    if (!trouver || !nom || (champs.marque && !marque)) { if (!seul) googler(''); return; }
    if (!seul) dire('Je cherche un lien…'); let l = null, panne = false; try { l = await trouver(nom, marque); cherche = Date.now(); } catch { panne = true; }
    if (l) { propose = l; if (!seul) dire(''); return montrerLien(); } if (!seul) googler(panne ? 'La recherche ne répond pas.' : 'Aucun lien sûr trouvé.');
  }
  loupe.addEventListener('click', () => { if (!enCours) placer(sousLien); lancer(loupe, () => chercher(false)); });
  // lu : une page déjà lue (favori de Chrome) ; titre : ce que le partage a donné, si la boutique ne répond pas
  const lireLien = ({ lu, titre = '' } = {}) => { if (!enCours) placer(sousLien); return lancer(relire, async () => {
    const url = lien.value.trim(); if (!valide(url)) return dire('Colle une adresse qui commence par https://'); dire('Je regarde le lien…');
    const r = lu ? await completerLecture(lu, url) : await apercuLien(url, {}).catch((e) => { if (!titre) throw e; return { titre }; }); let neuf = { ...r, type: typeDe?.(r.titre ?? '') ?? null, nom: r.titre ? nettoyer(r.titre, r.marque).slice(0, 160) : '', prix: Number(r.prix) > 0 ? r.prix : '', texte: r.titre ?? '' };
    if (r.data && photo) neuf.photo = await reduirePhoto(new File([Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))], 'lien', { type: r.type || 'image/jpeg' }), 900);
    if (enrichir) neuf = await enrichir(neuf, url);
    if (!ouvert()) return; const t = proposer(neuf); dire(t.length ? `Trouvé : ${t.join(', ')}` : choix.hidden ? 'Rien de nouveau sur cette page' : '');
  }); };
  relire.addEventListener('click', () => lireLien());

  // ---------- la photo ----------
  const scanner = lire && rond('scanner', 'Lire la photo'); if (scanner) { scanner.className = 'gr-icone pi-lire'; scanner.hidden = true; (entree.parentElement.parentElement.querySelector('[data-camera]') ?? entree.closest('label')).after(scanner); }
  const majScanner = () => { if (scanner) scanner.hidden = !photo.voir(); };
  async function lireLaPhoto(seul) {
    placer(sousPhoto); dire('Je lis la photo…'); const f = original ?? await photo.fichier?.(); const r = f && await lire(f, [...marques]);
    if (!ouvert()) return r && completerApres(r); if (!r || !['nom', 'marque', 'type', 'auteur'].some((k) => r[k])) return dire(seul ? '' : 'Rien de lisible sur cette photo');
    const t = proposer(r); dire(t.length ? `Trouvé : ${t.join(', ')}` : choix.hidden ? (seul ? '' : 'Rien de nouveau sur cette photo') : '');
    if (r.lien && !lien.value.trim()) { propose = r.lien; cherche = Date.now(); montrerLien(); } else if (!lien.value.trim() && !propose && trouver) await chercher(true);
  }
  // la fiche a été enregistrée et fermée avant la fin de la lecture : ce qui est vide se remplit quand même
  async function completerApres(r) {
    const la = (await tousLesObjets()).find((x) => x.id === o.id && !x.supprime); if (!la) return; const maj = {};
    if (la.sansNom && r.nom) Object.assign(maj, { [champs.nom]: r.nom, sansNom: false }); for (const k of ['marque', 'type', 'auteur', 'pages']) if (champs[k] && !la[champs[k]] && r[k]) maj[champs[k]] = r[k];
    const nom = maj[champs.nom] ?? (la.sansNom ? '' : la[champs.nom]), marque = maj.marque ?? la.marque;
    if (!la.lien && !la.lienPropose) { const l = r.lien ?? (trouver && nom && marque ? await trouver(nom, marque).catch(() => null) : null); if (l) maj.lienPropose = l; }
    if (Object.keys(maj).length) { await enregistrerObjet({ ...la, ...maj, modifie: Date.now() }); window.dispatchEvent(new CustomEvent('gr-synchronise')); }
  }
  if (lire) { entree.addEventListener('change', () => { original = entree.files[0] ?? original; setTimeout(majScanner, 400); if (entree.files[0]) lancer(scanner, () => lireLaPhoto(true)); }); scanner.addEventListener('click', () => lancer(scanner, () => lireLaPhoto(false))); setTimeout(majScanner, 500); }
  montrerLien();
  return { majScanner, lireLien, fini: () => enCours, garder: () => (lien.value.trim() ? { lienPropose: null } : { lienPropose: propose, lienCherche: cherche }) };
}
