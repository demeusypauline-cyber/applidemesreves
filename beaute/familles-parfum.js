// Familles olfactives : chaque note de parfum appartient à une famille ; la famille d'un parfum se lit dans ses notes.
export const FAMILLES = {
  Fraîche: ['Bergamote', 'Citron', 'Orange', 'Mandarine', 'Pamplemousse', 'Citron vert', 'Néroli', 'Lavande', 'Menthe', 'Thé', 'Sel marin', 'Accord aquatique', 'Herbe coupée', 'Frais', 'Propre'],
  Fruitée: ['Poire', 'Pomme', 'Pêche', 'Abricot', 'Litchi', 'Framboise', 'Cassis', 'Fruits rouges', 'Cerise', 'Fraise', 'Figue', 'Ananas', 'Coco', 'Fruité'],
  Florale: ['Rose', 'Jasmin', 'Fleur d’oranger', 'Pivoine', 'Muguet', 'Freesia', 'Iris', 'Violette', 'Ylang-ylang', 'Tubéreuse', 'Gardénia', 'Floral', 'Poudré'],
  Gourmande: ['Vanille', 'Caramel', 'Praliné', 'Chocolat', 'Café', 'Miel', 'Lait', 'Amande', 'Tonka', 'Sucré'],
  Boisée: ['Santal', 'Cèdre', 'Vétiver', 'Patchouli', 'Oud', 'Boisé'],
  Ambrée: ['Musc', 'Ambre', 'Cuir', 'Encens', 'Cannelle', 'Poivre rose', 'Gingembre', 'Cardamome', 'Épicé'],
};
const DE = new Map(Object.entries(FAMILLES).flatMap(([f, l]) => l.map((n) => [n.toLocaleLowerCase('fr'), f])));
export const familleDeNote = (n) => DE.get(String(n).toLocaleLowerCase('fr')) ?? null;
// Combien de notes de chaque famille dans un ensemble de listes de notes : [{nom, n}], la plus présente d'abord ; les notes inconnues ne comptent pas
export function compterFamilles(listes) {
  const m = new Map(); for (const n of listes.flat()) { const f = familleDeNote(n); if (f) m.set(f, (m.get(f) ?? 0) + 1); }
  return [...m].map(([nom, n]) => ({ nom, n })).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, 'fr'));
}
