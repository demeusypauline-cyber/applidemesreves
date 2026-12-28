// Garde-robe — tenues proposées à l'ouverture (en haut du Dressing, tant que la tenue du jour n'est pas notée).
// Seulement des pièces au dressing, propres (vêtements) et de la saison en cours (ou sans saison).
// D'abord mes tenues enregistrées, la moins récemment portée en premier ; puis des tenues composées
// (haut ou robe, bas, chaussures) avec les pièces les moins récemment portées. « Autres » décale les choix.
import { lingeDe, TYPE_DE, role } from './listes.js';
import { PRESENTE } from './vie.js';
import { saisonSelonTemps } from './ville.js';

export const saisonDuJour = () => ['Hiver', 'Hiver', 'Printemps', 'Printemps', 'Printemps', 'Été', 'Été', 'Été', 'Automne', 'Automne', 'Automne', 'Hiver'][new Date().getMonth()];
const NOMBRE = 3;

export function proposer({ objets, tenues, vie, decalage = 0, temps = null }) {
  const saison = temps ? saisonSelonTemps(temps) : saisonDuJour();   // le temps qu'il fait vraiment passe avant le calendrier
  const deSaison = (x) => !x.saisons?.length || x.saisons.includes(saison);
  const dispo = (o) => o && PRESENTE.includes(o.statut) && (o.type !== 'Vêtement' || lingeDe(o) === 'Propre') && deSaison(o);
  const parId = new Map(objets.map((o) => [o.id, o]));
  const derniere = (m, id) => m.get(id)?.derniere ?? '';   // '' = jamais portée : en premier

  // mes tenues dont toutes les pièces sont disponibles
  const enregistrees = tenues
    .filter((t) => t.pieces?.length && deSaison(t) && t.pieces.every((id) => dispo(parId.get(id))))
    .sort((a, b) => derniere(vie.tenues, a.id).localeCompare(derniere(vie.tenues, b.id)))
    .map((t) => ({ tenue: t.id, nom: t.intitule, pieces: t.pieces }));

  // tenues composées : chaque ligne triée de la moins récemment portée à la plus récente
  const ligne = (r) => objets.filter((o) => dispo(o) && role(o.categorie) === r)
    .sort((a, b) => derniere(vie.pieces, a.id).localeCompare(derniere(vie.pieces, b.id)));
  const hauts = ligne('haut'), bas = ligne('bas'), chaussures = ligne('chaussures');
  const composees = [];
  const deja = new Set(enregistrees.map((p) => [...p.pieces].sort().join()));
  for (let i = 0; i < hauts.length && composees.length < NOMBRE * 4; i++) {
    const h = hauts[i];
    const robe = TYPE_DE[h.categorie] === 'robe';
    // un bas qui partage une occasion avec le haut si possible, sinon le suivant dans l'ordre
    const assortis = bas.filter((x) => x.occasions?.some((oc) => h.occasions?.includes(oc)));
    const choix = assortis.length ? assortis : bas;
    const b = robe || !choix.length ? null : choix[i % choix.length];
    if (!robe && !b) continue;
    const c = chaussures.length ? chaussures[i % chaussures.length] : null;
    const pieces = [h.id, b?.id, c?.id].filter(Boolean);
    const cle = [...pieces].sort().join();
    if (deja.has(cle)) continue;
    deja.add(cle); composees.push({ pieces });
  }
  const toutes = [...enregistrees, ...composees];
  if (!toutes.length) return [];
  const debut = (decalage * NOMBRE) % toutes.length;
  return [...toutes.slice(debut), ...toutes.slice(0, debut)].slice(0, NOMBRE);
}
