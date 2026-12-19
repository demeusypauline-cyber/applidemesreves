// Garde-robe — vie des pièces et des tenues, lue dans le journal (Tenue du jour) jusqu'à aujourd'hui :
// nombre de ports et dernière date portée. Les tenues prévues (dates à venir) ne comptent pas.
import { journalVisible } from './donnees.js';

const aujourdhui = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

export async function lireVie() {
  const fin = aujourdhui();
  const pieces = new Map(), tenues = new Map();
  const noter = (m, id, date) => { const v = m.get(id) ?? { n: 0, derniere: '' }; v.n++; if (date > v.derniere) v.derniere = date; m.set(id, v); };
  const vus = new Set();   // un habit ou une tenue utilisé plusieurs fois le même jour ne compte qu'une fois
  for (const j of await journalVisible()) {
    if (!j.date || j.date > fin) continue;
    for (const id of new Set(j.pieces ?? [])) if (!vus.has('p|' + j.date + '|' + id)) { vus.add('p|' + j.date + '|' + id); noter(pieces, id, j.date); }
    if (j.tenue && !vus.has('t|' + j.date + '|' + j.tenue)) { vus.add('t|' + j.date + '|' + j.tenue); noter(tenues, j.tenue, j.date); }
  }
  return { pieces, tenues };
}

// « 12 nov. 2026 »
export const dateCourte = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// Statuts où une pièce est encore là pour composer une tenue
export const PRESENTE = ['Dressing', 'À rajuster'];
