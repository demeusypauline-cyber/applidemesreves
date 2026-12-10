// Voyages › Suggestions de valise : ce qu'il faut ajouter à la base selon mes activités, la saison (dates et hémisphère)
// et le pays (papiers, prise électrique, monnaie, tenue pour les lieux de culte, climat tropical).
// Une proposition à la fois à cocher : rien n'est ajouté sans mon accord.
import { nbJours, plus } from './commun.js';

export const ACTIVITES = ['Plage et baignade', 'Randonnée', 'Ville et visites', 'Soirées', 'Sport', 'Neige et ski', 'Travail ou études'];
const o = (nom, categorie = 'Vêtements', n = 1) => ({ nom, categorie, n });
const PAR_ACTIVITE = {
  'Plage et baignade': [o('Maillot de bain', 'Vêtements', 2), o('Serviette de plage', 'Toilette'), o('Crème solaire', 'Toilette'), o('Sandales')],
  'Randonnée': [o('Chaussures de marche'), o('Sac à dos de randonnée', 'Autre'), o('Gourde', 'Autre'), o('Veste imperméable')],
  'Ville et visites': [o('Petit sac du jour', 'Autre'), o('Batterie externe', 'Technique')],
  'Soirées': [o('Tenue de soirée'), o('Chaussures habillées'), o('Maquillage', 'Toilette')],
  'Sport': [o('Tenue de sport', 'Vêtements', 2), o('Baskets'), o('Gourde', 'Autre')],
  'Neige et ski': [o('Veste de ski'), o('Pantalon de ski'), o('Gants'), o('Bonnet'), o('Lunettes de ski', 'Autre'), o('Crème solaire', 'Toilette')],
  'Travail ou études': [o('Ordinateur et chargeur', 'Technique'), o('Cahier et stylos', 'Autre')],
};
const PAR_SAISON = {
  Hiver: [o('Manteau chaud'), o('Écharpe'), o('Gants'), o('Bonnet'), o('Collants', 'Vêtements', 2)],
  Printemps: [o('Veste légère'), o('Parapluie pliant', 'Autre')],
  'Été': [o('Lunettes de soleil', 'Autre'), o('Chapeau ou casquette'), o('Crème solaire', 'Toilette'), o('Robes ou shorts légers', 'Vêtements', 3)],
  Automne: [o('Veste mi-saison'), o('Parapluie pliant', 'Autre')],
};

// saison au milieu du voyage ; dans l'hémisphère sud les saisons sont inversées
export function saisonDuVoyage(v, coord) {
  const n = nbJours(v) ?? 1, milieu = plus(v.debut, Math.floor(n / 2));
  let m = Number(milieu.slice(5, 7));
  if (coord?.lat < 0) m = ((m + 5) % 12) + 1;
  return m === 12 || m <= 2 ? 'Hiver' : m <= 5 ? 'Printemps' : m <= 8 ? 'Été' : 'Automne';
}

const EURO = new Set(['AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES', 'BG']);
const EUROPE = new Set([...EURO, 'CZ', 'DK', 'HU', 'PL', 'RO', 'SE', 'NO', 'IS', 'LI', 'CH']);   // UE, EEE et Suisse : carte d'identité et carte européenne d'assurance maladie
const PRISE = { US: 'A/B', CA: 'A/B', JP: 'A/B', MX: 'A/B', GB: 'G', IE: 'G', MT: 'G', CY: 'G', SG: 'G', HK: 'G', MY: 'G', AU: 'I', NZ: 'I', AR: 'I', CN: 'A/C/I', CH: 'J', IN: 'D', BR: 'N', ZA: 'M', TH: 'A/B/C' };
const COUVRANT = new Set(['MA', 'TN', 'EG', 'TR', 'AE', 'JO', 'ID', 'IN', 'TH', 'KH', 'SA', 'OM', 'QA']);

function parPays(coord) {
  const code = coord?.codePays; if (!code) return [];
  const pays = coord.pays || code;
  const l = [];
  if (code !== 'FR') {
    if (EUROPE.has(code)) l.push({ ...o('Carte d’identité ou passeport', 'Papiers'), raisons: [pays] }, { ...o('Carte européenne d’assurance maladie', 'Papiers'), raisons: [pays] });
    else l.push({ ...o('Visa ou autorisation d’entrée (à vérifier)', 'Papiers'), raisons: [pays] });
    if (!EURO.has(code)) l.push({ ...o(`Monnaie locale (${pays})`, 'Papiers'), raisons: [pays] });
  }
  if (PRISE[code]) l.push({ ...o(`Adaptateur de prise (type ${PRISE[code]})`, 'Technique'), raisons: [pays] });
  if (COUVRANT.has(code)) l.push({ ...o('Foulard et vêtements couvrants (lieux de culte)'), raisons: [pays] });
  if (Math.abs(coord.lat ?? 90) < 23.5) l.push({ ...o('Anti-moustiques', 'Toilette'), raisons: ['Tropical'] }, { ...o('Poncho de pluie', 'Autre'), raisons: ['Tropical'] });
  return l;
}

const norme = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s*\(.*\)/, '').trim();
// propositions absentes de la valise : [{ nom, categorie, n, raisons }]
export function suggerer(v, coord, items) {
  const toutes = new Map();
  const ajouter = (x, raison) => {
    const cle = norme(x.nom), ex = toutes.get(cle);
    if (ex) { for (const r of x.raisons ?? [raison]) if (!ex.raisons.includes(r)) ex.raisons.push(r); }
    else toutes.set(cle, { ...x, raisons: [...(x.raisons ?? [raison])] });
  };
  for (const a of v.activites ?? []) for (const x of PAR_ACTIVITE[a] ?? []) ajouter(x, a);
  if (v.debut) { const s = saisonDuVoyage(v, coord); for (const x of PAR_SAISON[s]) ajouter(x, s); }
  for (const x of parPays(coord)) ajouter(x);
  const presents = items.map((i) => norme(i.nom));
  return [...toutes.values()].filter((x) => !presents.some((p) => p === norme(x.nom) || p.startsWith(norme(x.nom)) || norme(x.nom).startsWith(p) && p.length > 6));
}
