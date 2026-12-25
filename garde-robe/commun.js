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
export function preparerFenetre(id) {
  let d = document.getElementById(id);
  if (!d) {
    d = document.createElement('dialog'); d.id = id; d.className = 'gr-fenetre'; d.setAttribute('closedby', 'none'); document.body.appendChild(d);
    // La fenêtre ne se ferme que par le ×, qui enregistre d'abord (si le formulaire est valide).
    d.addEventListener('cancel', (e) => e.preventDefault());
    d.addEventListener('click', (e) => {
      if (!e.target.closest('[data-fermer]')) return;
      const f = d.querySelector(':scope > form');
      if (f && f.querySelector('[type=submit]')) {
        if (!f.checkValidity()) {
          // les champs obligatoires sont vides : rien à enregistrer, on ferme ; une saisie invalide est signalée et la fenêtre reste ouverte
          if ([...f.elements].filter((x) => x.willValidate && !x.checkValidity()).every((x) => !String(x.value ?? '').trim())) { d.close(); return; }
          f.reportValidity(); return;
        }
        f.requestSubmit(); if (d.open) d.close();
      } else d.close();
    });
  }
  return d;
}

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

// Suppression annulable : l'objet disparaît tout de suite, un message avec une flèche « annuler » reste 5 secondes (pas de confirmation bloquante).
export async function supprimerAnnulable(objet, nom, svg, { dejaSupprime = false } = {}) {
  const { supprimerObjet, ecrireObjet, lirePhoto, ecrirePhoto } = await import('./donnees.js');
  const photo = await lirePhoto(objet.id).catch(() => null);
  if (!dejaSupprime) await supprimerObjet(objet.id);
  document.getElementById('gr-toast')?.remove();
  const t = document.createElement('div'); t.id = 'gr-toast'; t.className = 'gr-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
  t.innerHTML = `<span>${echapper(nom)} supprimé</span><button type="button" class="gr-icone" aria-label="Annuler la suppression">${svg('annuler')}</button>`;
  document.body.appendChild(t);
  const fin = setTimeout(() => t.remove(), 5000);
  t.querySelector('button').addEventListener('click', async () => {
    clearTimeout(fin); t.remove();
    const { supprime, ...reste } = objet; const maintenant = Date.now();
    await ecrireObjet({ ...reste, modifie: maintenant, photoMaj: maintenant });
    if (photo) await ecrirePhoto(objet.id, photo);
    window.dispatchEvent(new Event('gr-synchronise'));
  });
}

// Barre de filtres qui défile : la pastille choisie reste visible après un nouveau dessin
export function montrerChoisie(racine) {
  const d = racine.querySelector('.lo-defile'), b = d?.querySelector('[aria-pressed="true"]'); if (!b) return;
  const z = d.getBoundingClientRect(), r = b.getBoundingClientRect(); d.scrollLeft += r.left - z.left - (z.width - r.width) / 2;
}
