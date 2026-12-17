// Garde-robe — mes couleurs ajoutées dans l'appli (en plus de la liste de base de listes.js).
// Rangées avec les objets (nature « couleur », id « couleur-<nom simplifié> ») : synchronisées comme le reste.
import { COULEURS } from './listes.js';
import { couleursVisibles, enregistrerObjet } from './donnees.js';

const simplifier = (nom) => nom.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Ajoute mes couleurs à la liste (appelé avant chaque écran de la garde-robe et après une synchronisation)
export async function chargerCouleurs() {
  for (const c of await couleursVisibles()) if (c.nom && c.hex) COULEURS[c.nom] = c.hex;
}
window.addEventListener('gr-synchronise', () => chargerCouleurs());

// Nouvelle couleur : rend le nom tel qu'il est rangé (une couleur de même nom garde son nom et prend la nouvelle teinte)
export async function ajouterCouleur(nom, hex) {
  nom = nom.trim().replace(/\s+/g, ' ');
  const existant = Object.keys(COULEURS).find((c) => simplifier(c) === simplifier(nom));
  if (existant) nom = existant;
  await enregistrerObjet({ id: 'couleur-' + simplifier(nom), nature: 'couleur', nom, hex, cree: Date.now(), modifie: Date.now() });
  COULEURS[nom] = hex;
  return nom;
}
