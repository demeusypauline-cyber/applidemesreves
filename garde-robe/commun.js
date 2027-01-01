// Garde-robe — petits outils partagés par les écrans (Dressing, Tenues…).
import { COULEURS, FAMILLES, TEINTES_SAISON } from './listes.js';

export const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Puces cochables (cases à cocher ou boutons radio stylés en pilule)
export function puces(nom, options, choisis = [], { type = 'checkbox', pastilles = false } = {}) {
  return `<div class="gr-puces" role="group">${options.map((o) => `
    <label class="gr-puce"${nom === 'saisons' && TEINTES_SAISON[o] ? ` data-teinte style="--teinte:${TEINTES_SAISON[o]}"` : ''}><input type="${type}" name="${nom}" value="${echapper(o)}" ${choisis.includes(o) ? 'checked' : ''}>
      ${pastilles ? `<i class="gr-pastille" style="--c:${COULEURS[o] ?? FAMILLES[o]}"></i>` : ''}<span>${echapper(o)}</span></label>`).join('')}</div>`;
}

// Fenêtre native (dialog), créée une seule fois ; fermée par le bouton retour ou un toucher à côté.
// Le nom de la chose s'écrit directement à la place du titre de la fenêtre (« Nouvelle idée »), sans champ « Titre » en dessous.
// Une personne a deux cases : prénom et nom.
function titreEnHaut(d) {
  const f = d.querySelector(':scope > form'), h = f?.querySelector('.gr-entete > h1'); if (!h || f.querySelector('.gr-titre-saisi')) return;
  const champ = (n) => f.querySelector(`.gr-champ > input[name=${n}]:not([type])`) ?? f.querySelector(`.gr-champ > input[name=${n}][type=text]`);
  const premier = ['titre', 'nom', 'intitule', 'destination'].map(champ).find(Boolean); if (!premier) return;
  const cases = champ('prenom') && premier.name === 'nom' ? [champ('prenom'), premier] : [premier], actif = document.activeElement;
  const zone = document.createElement('span'); zone.className = 'gr-titre-saisi';
  for (const c of cases) {
    const e = c.closest('.gr-champ'), nom = [...e.childNodes].filter((x) => x !== c).map((x) => x.textContent).join(' ').trim();
    c.setAttribute('aria-label', nom || h.textContent.trim());
    c.placeholder = cases.length > 1 || c.value ? nom : h.textContent.trim();
    const taille = () => { zone.dataset.long = String(Math.max(...cases.map((x) => x.value.length)) > (cases.length > 1 ? 9 : 16)); };
    c.addEventListener('input', taille); const parent = e.parentElement; zone.append(c); taille(); e.remove();
    if (parent.matches('.gr-deux') && !parent.children.length) parent.remove();
  }
  h.after(zone); h.classList.add('sr');
  if (cases.includes(actif)) actif.focus();
}
export function preparerFenetre(id) {
  let d = document.getElementById(id);
  if (!d) {
    d = document.createElement('dialog'); d.id = id; d.className = 'gr-fenetre'; d.setAttribute('closedby', 'none'); document.body.appendChild(d);
    const montrer = d.showModal; d.showModal = () => { titreEnHaut(d); montrer.call(d); };
    new MutationObserver(() => titreEnHaut(d)).observe(d, { childList: true });   // contenu redessiné pendant que la fenêtre est ouverte
    // La fenêtre ne se ferme que par le ×, qui enregistre d'abord (si le formulaire est valide).
    d.addEventListener('cancel', (e) => e.preventDefault());
    d.addEventListener('click', (e) => {
      if (!e.target.closest('[data-fermer]')) return;
      const f = d.querySelector(':scope > form');
      if (f && f.querySelector('[type=submit]') && !f.dataset.jetable) {
        if (!f.checkValidity()) {
          // les champs obligatoires sont vides : rien à enregistrer, on ferme ; une saisie invalide est signalée et la fenêtre reste ouverte
          if ([...f.elements].filter((x) => x.willValidate && !x.checkValidity()).every((x) => !String(x.value ?? '').trim())) { d.close(); return; }
          f.reportValidity(); return;
        }
        delete f.dataset.refus; f.dataset.croix = '1'; f.requestSubmit(); delete f.dataset.croix;
        if (f.dataset.refus && !f.dataset.averti) { f.dataset.averti = '1'; return; }   // il manque quelque chose : un message le dit, la saisie n'est pas perdue ; la croix une seconde fois ferme
        if (d.open) d.close();
      } else d.close();
    });
  }
  return d;
}

// Texte à plat pour chercher : sans accents ni majuscules (« creme » trouve « Crème »)
// Une date + n mois, sans déborder : 31 janvier + 1 mois = 28 février, pas 3 mars
export function plusMois(date, n) { const [a, m, j] = date.split('-').map(Number), dernier = new Date(Date.UTC(a, m + n, 0)).getUTCDate(); return new Date(Date.UTC(a, m - 1 + n, Math.min(j, dernier))).toISOString().slice(0, 10); }
export const plat = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Filtres gardés sur l'appareil
export function lireFiltres(cle, defaut) {
  try { return JSON.parse(localStorage.getItem(cle)) ?? structuredClone(defaut); } catch { return structuredClone(defaut); }
}
export function garderFiltres(cle, f) { try { localStorage.setItem(cle, JSON.stringify(f)); } catch { /* préférence non gardée */ } }

// Un objet passe-t-il les filtres (valeur simple ou liste) ?
export function passeFiltres(objet, filtres) {
  for (const [cle, valeurs] of Object.entries(filtres)) {
    if (!valeurs?.length) continue;
    const v = objet[cle];
    if (Array.isArray(v) ? !v.some((x) => valeurs.includes(x)) : !valeurs.includes(v)) return false;
  }
  return true;
}

// Un message se pose dans la fenêtre ouverte (sinon elle le recouvre et il ne se touche pas) ; si elle se ferme, il passe sur la page.
function poserMessage(t) {
  const d = [...document.querySelectorAll('dialog[open]')].at(-1); (d ?? document.body).appendChild(t);
  d?.addEventListener('close', () => { if (t.isConnected) document.body.appendChild(t); }, { once: true });
}
// Suppression annulable : l'objet disparaît tout de suite, un message avec une flèche « annuler » reste 5 secondes (pas de confirmation bloquante).
export async function supprimerAnnulable(objet, nom, svg, { dejaSupprime = false } = {}) {
  const { supprimerObjet, ecrireObjet, lirePhoto, ecrirePhoto } = await import('./donnees.js');
  const photo = await lirePhoto(objet.id).catch(() => null);
  if (!dejaSupprime) await supprimerObjet(objet.id);
  document.getElementById('gr-toast')?.remove();
  const t = document.createElement('div'); t.id = 'gr-toast'; t.className = 'gr-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
  t.innerHTML = `<span>Supprimé : ${echapper(nom)}</span><button type="button" class="gr-icone" aria-label="Annuler la suppression">${svg('annuler')}</button>`;
  poserMessage(t);
  const fin = setTimeout(() => t.remove(), 5000);
  t.querySelector('button').addEventListener('click', async () => {
    clearTimeout(fin); t.remove();
    const { supprime, ...reste } = objet; const maintenant = Date.now();
    await ecrireObjet({ ...reste, modifie: maintenant, ...(photo ? { photoMaj: maintenant } : {}) });   // sans photo, la fiche n'en annonce pas
    if (photo) await ecrirePhoto(objet.id, photo);
    window.dispatchEvent(new Event('gr-modifie')); window.dispatchEvent(new Event('gr-synchronise'));
  });
}

// Un autre appareil a changé quelque chose : l'écran affiché se refait tout seul, en gardant où j'en suis (mois, jour, filtre).
// Si j'écris ou si une fenêtre est ouverte, il attend que j'aie fini. Un seul suivi par cadre : le dernier demandé.
const suivis = new WeakMap();
export const occupe = () => !!document.querySelector('dialog[open]') || !!document.activeElement?.matches?.('input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]');
export function suivreSynchro(cadre, refaire) {
  const deja = suivis.has(cadre); suivis.set(cadre, refaire); if (deja) return;
  let attente = null;
  const venir = async () => {
    if (!cadre.isConnected) { window.removeEventListener('gr-synchronise', venir); return; }
    if (attente) return;
    if (occupe()) { attente = setTimeout(() => { attente = null; venir(); }, 1500); return; }
    const y = window.scrollY; await suivis.get(cadre)(); if (cadre.isConnected && Math.abs(window.scrollY - y) > 4) window.scrollTo(0, y);
  };
  window.addEventListener('gr-synchronise', venir);
}

// Un simple message, sans bouton, qui s'en va tout seul
export function informer(texte) {
  document.getElementById('gr-toast')?.remove();
  const t = document.createElement('div'); t.id = 'gr-toast'; t.className = 'gr-toast'; t.setAttribute('role', 'alert'); t.innerHTML = `<span>${echapper(texte)}</span>`;
  poserMessage(t); setTimeout(() => t.remove(), 4000);
}

// Un geste qui fait disparaître quelque chose : message avec « annuler » pendant 3 secondes
export function annulable(texte, svg, annuler, duree = 3000) {
  document.getElementById('gr-toast')?.remove();
  const t = document.createElement('div'); t.id = 'gr-toast'; t.className = 'gr-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
  t.innerHTML = `<span>${echapper(texte)}</span><button type="button" class="gr-icone" aria-label="Annuler">${svg('annuler')}</button>`;
  poserMessage(t);
  const fin = setTimeout(() => t.remove(), duree); t.querySelector('button').addEventListener('click', () => { clearTimeout(fin); t.remove(); annuler(); });
}

// Barre de filtres qui défile : la pastille choisie reste visible après un nouveau dessin
export function montrerChoisie(racine) {
  const d = racine.querySelector('.lo-defile'), b = d?.querySelector('[aria-pressed="true"]'); if (!b) return;
  const z = d.getBoundingClientRect(), r = b.getBoundingClientRect(); d.scrollLeft += r.left - z.left - (z.width - r.width) / 2;
}
