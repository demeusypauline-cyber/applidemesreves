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
    d.addEventListener('click', (e) => { if (e.target.closest('[data-fermer]')) d.close(); });   // bouton × de l'en-tête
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
