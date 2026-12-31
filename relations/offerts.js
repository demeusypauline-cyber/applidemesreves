// « On m'a offert » : un registre en texte, sans montant (un café, un repas…). Fiche « offert » {note, personne, date, heure}. Il se lit dans Wishlist › Cadeaux et dans la fiche de la personne.
// Les fiches venues de Cashew ont aussi un « montant » : il est gardé dans la fiche, jamais montré, et ne compte dans aucun solde.
import { echapper, supprimerAnnulable } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';
import { choixDonneurs, choisis, lireDonneurs } from './donneurs.js';
import { brancherIntitule } from '../finances/intitules.js';
import { lireCategories } from '../finances/categories.js';
import { aujourdhui } from './contacts.js';

export function ouvrirOffert(svg, o, gens, apres, lu = {}) {
  const v = o ?? lu, heure = new Date().toTimeString().slice(0, 5);
  fenetre(svg, 'fi-dlg-offert', 'On m’a offert', `<div class="fi-dates"><label class="gr-champ">Offert par${choixDonneurs(gens, (v.personnes?.length ? v.personnes : [v.personne]).filter(Boolean), 'personne')}</label><label class="gr-champ">Date<input name="date" type="date" required value="${echapper(v.date || aujourdhui())}"></label></div>`, { intitule: v.note ?? '', existant: !!o, apres, supprimer: () => supprimerAnnulable(o, 'Offert', svg),
    enregistrer: async (f) => { const note = f.note.value.trim(); if (!note) { f.dataset.refus = '1'; f.note.focus(); return false; } const ids = (await lireDonneurs(choisis(f.personne))).offertParIds; await enregistrerObjet({ ...(o ?? { id: nouvelId(), nature: 'offert', heure, cree: Date.now() }), note, date: f.date.value, personne: ids[0] ?? '', personnes: ids, modifie: Date.now() }); } });
  brancherIntitule(document.querySelector('#fi-dlg-offert form'), { svg, cats: lireCategories([]), genre: 'offert' });
}
