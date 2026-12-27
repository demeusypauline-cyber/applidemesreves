// Garde-robe — Mes listes (catégories, occasions, règles de shopping, réglages chiffrés) modifiables dans l'appli.
// Rangées avec les objets (nature « reglages », id « reglages-garde-robe ») : synchronisées comme le reste.
import { appliquerListes, listesActuelles } from './listes.js';
import { tousLesObjets, enregistrerObjet } from './donnees.js';

const ID = 'reglages-garde-robe';

// Applique mes listes enregistrées (appelé avant chaque écran de la garde-robe et après une synchronisation)
export async function chargerReglages() {
  const r = (await tousLesObjets()).find((o) => o.id === ID && !o.supprime);
  if (r) appliquerListes(r);
}
window.addEventListener('gr-synchronise', () => chargerReglages());

// Enregistre une nouvelle version des listes (r = listesActuelles() modifié)
export async function enregistrerReglages(r) {
  appliquerListes(r);
  await enregistrerObjet({ ...listesActuelles(), id: ID, nature: 'reglages', cree: Date.now(), modifie: Date.now() });
}

const utilise = (o, champ, nom) => (champ === 'categorie' ? o.categorie === nom : o.occasions?.includes(nom));

// Nombre de pièces (et de tenues, pour une occasion) qui utilisent ce nom
export async function compterUsage(champ, nom) {
  return (await tousLesObjets()).filter((o) => !o.supprime && (!o.nature || (champ === 'occasions' && o.nature === 'tenue')) && utilise(o, champ, nom)).length;
}

// Renommer : met à jour toutes les pièces (et les tenues pour une occasion) qui utilisent l'ancien nom
export async function renommerPartout(champ, ancien, nouveau) {
  const touches = (await tousLesObjets()).filter((o) => !o.supprime && (!o.nature || o.nature === 'tenue') && utilise(o, champ, ancien));
  for (const o of touches) {
    const maj = champ === 'categorie' ? { categorie: nouveau } : { occasions: o.occasions.map((x) => (x === ancien ? nouveau : x)) };
    await enregistrerObjet({ ...o, ...maj, modifie: Date.now() });
  }
  return touches.length;
}

// Catégorie écrite dans une fiche et qui n'existait pas : ajoutée à Mes listes (type « autre », à changer là-bas)
export async function ajouterCategorie(nom) {
  const r = listesActuelles(); if (!nom || r.categories.some((c) => c.nom === nom)) return;
  await enregistrerReglages({ ...r, categories: [...r.categories, { nom, type: 'autre', horsStats: false }] });
}
