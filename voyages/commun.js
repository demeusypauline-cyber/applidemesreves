// Voyages : données et petits outils communs aux quatre onglets (Voyages, Valise, Planning, Journal).
// Une fiche par voyage (id « voyage-… », nature « voyage ») et une valise-type (id « voyage-valise-type », nature « voyage-type »),
// rangées avec les objets de la garde-robe : synchronisation Drive et sauvegarde communes. Aucune photo ici. Seule la météo (meteo.js) interroge un service extérieur, avec le nom de la destination et les dates.
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { echapper } from '../garde-robe/commun.js';
export { echapper, enregistrerObjet, supprimerObjet, nouvelId, tousLesObjets };

export const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
export const plus = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
export const dateLongue = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
export const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

// Combien de jours dure le voyage (début et fin comprises) ; null tant que les dates ne sont pas fixées
export const nbJours = (v) => (v.debut && v.fin && v.fin >= v.debut ? ecart(v.debut, v.fin) + 1 : null);

export const SUR_PLACE = [['lavelinge', 'Lave-linge'], ['draps', 'Draps fournis'], ['serviettes', 'Serviettes fournies'], ['seche', 'Sèche-cheveux']];
export const CATEGORIES = ['Vêtements', 'Toilette', 'Technique', 'Papiers', 'Maison', 'Autre'];

// La valise-type de départ : quantité fixe, ou « par jour » (n par jour + une marge), plafonnée à une semaine s'il y a un lave-linge.
// « sans » : retiré de la valise quand c'est fourni sur place.
export const VALISE_DE_DEPART = [
  { nom: 'Culottes', categorie: 'Vêtements', mode: 'jour', n: 1, plus: 2 },
  { nom: 'Chaussettes', categorie: 'Vêtements', mode: 'jour', n: 1, plus: 1 },
  { nom: 'Hauts', categorie: 'Vêtements', mode: 'jour', n: 1, plus: 0 },
  { nom: 'Pantalons', categorie: 'Vêtements', mode: 'fixe', n: 2 },
  { nom: 'Pull', categorie: 'Vêtements', mode: 'fixe', n: 2 },
  { nom: 'Pyjama', categorie: 'Vêtements', mode: 'fixe', n: 1 },
  { nom: 'Chaussures confortables', categorie: 'Vêtements', mode: 'fixe', n: 1 },
  { nom: 'Trousse de toilette', categorie: 'Toilette', mode: 'fixe', n: 1 },
  { nom: 'Brosse à dents', categorie: 'Toilette', mode: 'fixe', n: 1 },
  { nom: 'Sèche-cheveux', categorie: 'Toilette', mode: 'fixe', n: 1, sans: 'seche' },
  { nom: 'Serviette', categorie: 'Toilette', mode: 'fixe', n: 1, sans: 'serviettes' },
  { nom: 'Draps', categorie: 'Maison', mode: 'fixe', n: 1, sans: 'draps' },
  { nom: 'Chargeur de téléphone', categorie: 'Technique', mode: 'fixe', n: 1 },
  { nom: 'Adaptateur de prise', categorie: 'Technique', mode: 'fixe', n: 1 },
  { nom: 'Passeport et papiers', categorie: 'Papiers', mode: 'fixe', n: 1 },
  { nom: 'Médicaments', categorie: 'Toilette', mode: 'fixe', n: 1 },
  { nom: 'Sac pour le linge sale', categorie: 'Maison', mode: 'fixe', n: 1 },
];

// Quantité d'un objet de la valise pour ce voyage : s'ajuste à la durée et à ce qu'il y a sur place ; null = retiré (fourni sur place)
export function quantite(item, voyage) {
  if (item.sans && voyage.surPlace?.[item.sans]) return null;
  if (item.mode !== 'jour') return item.n ?? 1;
  const jours = nbJours(voyage);
  if (!jours) return (item.n ?? 1) + (item.plus ?? 0);
  const utiles = voyage.surPlace?.lavelinge ? Math.min(jours, 7) : jours;
  return Math.ceil(utiles * (item.n ?? 1)) + (item.plus ?? 0);
}

export async function voyages() {
  return (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'voyage').sort((a, b) => ((a.debut ?? '9999') < (b.debut ?? '9999') ? -1 : 1));
}
export async function valiseType() {
  const t = (await tousLesObjets()).find((o) => o.id === 'voyage-valise-type' && !o.supprime);
  return t ?? { id: 'voyage-valise-type', nature: 'voyage-type', items: VALISE_DE_DEPART.map((i, n) => ({ id: 'type-' + n, ...i })), cree: Date.now(), modifie: Date.now() };
}
export const nouveauVoyage = async () => {
  const t = await valiseType(), now = Date.now();
  return { id: 'voyage-' + nouvelId(), nature: 'voyage', destination: '', debut: null, fin: null, budget: null, notes: '', surPlace: {},
    controles: [{ id: 'depart', nom: 'Départ' }, { id: 'retour', nom: 'Retour' }],
    valise: t.items.map((i) => ({ ...i, id: nouvelId(), coches: {} })), planning: {}, journal: {}, cree: now, modifie: now };
};
export const enregistrer = (v) => enregistrerObjet({ ...v, modifie: Date.now() });

// Le voyage affiché dans les onglets Valise, Planning et Journal : gardé le temps de la session
const CLE = 'reves-voyage-actif';
export const voyageActifId = () => { try { return sessionStorage.getItem(CLE); } catch { return null; } };
export const garderVoyageActif = (id) => { try { sessionStorage.setItem(CLE, id); } catch { /* non gardé */ } };

// Rangée de puces pour choisir le voyage affiché
export function choixVoyage(liste, actif) {
  return `<div class="gr-puces vg-choix" role="radiogroup" aria-label="Voyage">${liste.map((v) => `<label class="gr-puce"><input type="radio" name="voyage-actif" value="${v.id}" ${v.id === actif?.id ? 'checked' : ''}>${echapper(v.destination || 'Sans nom')}</label>`).join('')}</div>`;
}
export const vide = (texte) => `<div class="panneau"><p class="vide">${texte}</p></div>`;
