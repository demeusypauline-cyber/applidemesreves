// Garde-robe — listes reprises de la garde-robe Notion de Pauline (fiche « Appli garde-robe »).

// Une seule wishlist pour toutes mes envies (Pauline, 6 décembre 2026) : d'où Beauté, Maison, Tech, Loisir et Autre
export const TYPES = ['Vêtement', 'Bijou', 'Papeterie', 'Beauté', 'Maison', 'Tech', 'Loisir', 'Autre'];

// Linge (vêtements seulement, jamais les chaussures, les ceintures ni les sacs) : état choisi par moi, sans délai fixe ; sans état = Propre
// Un seul état « Au lavage » (panier et machine fusionnés le 12 décembre 2026) ; l'ancien « En lavage » devient « Au lavage »
export const LINGE = ['Propre', 'Déjà porté', 'Au lavage'];
// type et catégorie tels qu'ils sont dans la fiche ; les chaussures se reconnaissent au type de leur catégorie (Mes listes)
export const aDuLinge = (type, categorie) => type === 'Vêtement' && TYPE_DE[categorie] !== 'chaussures' && !/^(ceinture|sac)s?(?![\p{L}\d])/iu.test((categorie ?? '').trim());
export const lingeDe = (o) => (!aDuLinge(o.type, o.categorie) ? 'Propre' : o.linge === 'En lavage' ? 'Au lavage' : LINGE.includes(o.linge) ? o.linge : 'Propre');
export const STATUTS = ['Shopping', 'Rupture', 'Dressing', 'À rajuster', 'À vendre', 'Vinted', 'Vendu', 'Jeté'];

export const CATEGORIES = ['Body', 'Bustier', 'Blouse', 'Chemise', 'Chemisette', 'Corset', 'Débardeur', 'Maillot', 'Polo', 'Pull polaire', 'Pull',
  'Sweat', 'T-shirt côtelé', 'Top dos-nu', 'T-shirt', 'Robe', 'Pantalon', 'Pantalon fluide', 'Jeans', 'Jogging', 'Jupe', 'Jupe-short', 'Short',
  'Legging', 'Maillot de bain', 'Short sport', 'Manteaux', 'Gilet', 'Cardigan', 'Vestes', 'Pyjama', 'Colliers', 'Ceintures', 'Chaussures', 'Sac', 'Collants',
  'Ongles', "Boucles d'oreilles", 'Accessoires de cheveux'];

// nom -> couleur de la pastille
export const COULEURS = {
  'Noir': '#1f1d22', 'Gris': '#9e9aa3', 'Blanc': '#ffffff', 'Écru': '#f1e8d6', 'Brun': '#7b5232', 'Beige': '#d9c2a0', 'Rose': '#f4a6be',
  'Framboise': '#c8285f', 'Fuchsia': '#e0218a', 'Rose clair': '#f9d3df', 'Saumon': '#f6a38e', 'Bordeaux': '#6e1230', 'Rouge': '#d62828',
  'Camel': '#c19a6b', 'Orange': '#f39237', 'Corail': '#f88379', 'Jaune': '#f6d743', 'Vert clair': '#a8d8a0', 'Vert foncé': '#2f6b3b',
  'Vert kaki': '#7a7a46', 'Turquoise': '#3fc1c9', 'Bleu': '#2f6fd1', 'Bleu marine': '#1f2a55', 'Bleu clair': '#a7c7ef', 'Violet': '#8e5cc5',
  'Doré': '#d4af37', 'Argenté': '#c0c0c0',
};

// Familles de couleurs (les nuances ci-dessus y sont rangées ; une couleur ajoutée est rangée d'après sa teinte)
export const FAMILLES = {
  'Noir': '#1f1d22', 'Blanc': '#ffffff', 'Gris': '#9e9aa3', 'Marron': '#8a5a36', 'Rose': '#f4a6be', 'Rouge': '#d62828',
  'Orange': '#f39237', 'Jaune': '#f6d743', 'Vert': '#4f9a5a', 'Bleu': '#2f6fd1', 'Violet': '#8e5cc5', 'Métallisé': '#d4af37',
};
const FAMILLE_DE = {
  'Noir': 'Noir', 'Gris': 'Gris', 'Blanc': 'Blanc', 'Écru': 'Blanc', 'Brun': 'Marron', 'Beige': 'Marron', 'Camel': 'Marron',
  'Rose': 'Rose', 'Framboise': 'Rose', 'Fuchsia': 'Rose', 'Rose clair': 'Rose', 'Saumon': 'Rose', 'Bordeaux': 'Rouge', 'Rouge': 'Rouge',
  'Orange': 'Orange', 'Corail': 'Orange', 'Jaune': 'Jaune', 'Vert clair': 'Vert', 'Vert foncé': 'Vert', 'Vert kaki': 'Vert',
  'Turquoise': 'Bleu', 'Bleu': 'Bleu', 'Bleu marine': 'Bleu', 'Bleu clair': 'Bleu', 'Violet': 'Violet', 'Doré': 'Métallisé', 'Argenté': 'Métallisé',
};
// Famille d'une teinte (#rrggbb), d'après sa clarté, sa saturation et sa teinte
export function familleDeTeinte(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (l < 0.13) return 'Noir';
  if (s < 0.12) return l > 0.9 ? 'Blanc' : 'Gris';
  if (h < 12 || h >= 345) return l > 0.7 ? 'Rose' : 'Rouge';
  if (h < 42) return s < 0.55 || l < 0.4 ? 'Marron' : 'Orange';
  if (h < 66) return s < 0.6 ? 'Marron' : 'Jaune';
  if (h < 170) return 'Vert';
  if (h < 255) return 'Bleu';
  if (h < 310) return 'Violet';
  return 'Rose';
}
export const familleDe = (nuance) => FAMILLE_DE[nuance] ?? (COULEURS[nuance] ? familleDeTeinte(COULEURS[nuance]) : 'Gris');
// Les nuances rangées par famille (ordre des familles, puis ordre de la liste)
export const nuancesRangees = () => Object.keys(COULEURS).sort((a, b) => {
  const f = Object.keys(FAMILLES); return f.indexOf(familleDe(a)) - f.indexOf(familleDe(b));
});

export const SAISONS = ['Printemps', 'Été', 'Automne', 'Hiver'];
// Une couleur par saison, hors DA (demande de Pauline, 9 décembre 2026) : vert clair, jaune beurre, orange doux, bleu bébé
export const TEINTES_SAISON = { 'Printemps': 'var(--saison-printemps)', 'Été': 'var(--saison-ete)', 'Automne': 'var(--saison-automne)', 'Hiver': 'var(--saison-hiver)' };

export const OCCASIONS = ['Études', 'Sortie en ville', 'Sortie chic', 'Sortie nocturne', 'Soirées en boîte', 'Gala', 'Sport', 'Baignade', 'Maison', 'Lingerie'];

// « Tenue du jour » : les occasions proposées
export const OCCASIONS_TENUE = ['Journée', 'Sortie', 'Sport', 'Soirée', 'Pyjama'];   // les seules (Pauline, 31 décembre 2026) ; « Journée » = la tenue sans occasion (ancien enregistrement)
export const cleOccasion = (o) => (!o || o === 'Journée' ? '' : OCCASIONS_TENUE.includes(o) ? o : 'Sortie');   // une occasion supprimée (« Cours »…) compte comme Sortie (Pauline, 31 décembre 2026)
// Les occasions où cette pièce est épinglée. Une épingle d'avant valait partout sauf Pyjama : elle continue ainsi tant que je n'y touche pas.
export const epinglesDe = (o) => o.epingles ?? (o.epingle ? OCCASIONS_TENUE.filter((x) => x !== 'Pyjama') : []);

// Pièces hors des stats d'utilisation (taux sur un an, moins portées, à trier) : catégorie cochée « hors stats » (Pyjama),
// ou pièce rattachée seulement à des occasions cochées « hors stats » (Maison). Modifiable dans Paramètres › Garde-robe › Mes listes.
export const HORS_STATS = { categories: new Set(['Pyjama']), occasions: new Set(['Maison']) };
export const pieceMaison = (o) => HORS_STATS.categories.has(o.categorie) || (o.occasions?.length > 0 && o.occasions.every((x) => HORS_STATS.occasions.has(x)));

// Règles de shopping (« M - Règles de shopping ») : celles des hauts, celles des bas ; une robe a les deux
export const REGLES = {
  haut: ['Vraiment bien cintré', 'Col rond, bateau, bardot ou carré', 'Couleur dans ma palette, ou blanc ou noir'],
  bas: ['Bien ajusté à la taille et aux fesses', 'Coupe wide leg ou droite'],
};
// Réglages chiffrés : objectif d'utilisation sur un an (%) et délai « à trier » (mois sans être portée)
export const REGLAGES = { objectif: 85, moisTrier: 6 };

export const MARQUES = ['Adidas', 'Bershka', 'C&A', 'Cache cache', 'Calzedonia', 'Caval', 'Collection U', 'Décathlon', 'Ersa Nails', 'Eula by Sieulag',
  'Freeman T. Porter', 'Gémo', 'H&M', 'Hindbag', 'Jennyfer', 'Kiabi', 'La Halle', 'Lacoste', 'Le temps des cerises', 'Mamie bourgeoise', 'Mango',
  'Maty', 'MIMS clothes', 'Molly Bracken', 'Morgan', 'Motel Rocks', 'NA-KD', 'New Yorker', 'Nike', 'Normal', 'Omarashoes', 'Pimkie', 'Pohésia',
  'Pull&Bear', 'Roxy nails', 'Shein', 'Stradivarius', 'Tally Weijl', 'Tamaris', 'Tifai', 'Tommy Hilfiger', 'Undiz', 'Whoo', 'Zara'];

// Tenues (comme dans Notion : Not started, In progress, Done)
// Statut d'une tenue : automatique (plus de statut à choisir). « À acheter » dès qu'une pièce est une envie (Shopping, Rupture), sinon « Dressing ».
export const STATUTS_TENUE = ['À acheter', 'Dressing'];
export const ENVIES = ['Shopping', 'Rupture'];
export const statutTenue = (pieces) => (pieces.some((p) => ENVIES.includes(p.statut)) ? 'À acheter' : 'Dressing');
// Accessoires d'une tenue : bijoux, ceintures, sacs, collants… (pas les vêtements de base)
export const ACCESSOIRES = ['Colliers', 'Ceintures', 'Sac', "Boucles d'oreilles", 'Accessoires de cheveux', 'Collants'];
export const estCollant = (o) => /collant/i.test(`${o.categorie ?? ''} ${o.intitule ?? ''}`);
export const estAccessoire = (o) => o.type === 'Bijou' || ACCESSOIRES.includes(o.categorie) || estCollant(o);

// Marques (comme dans Notion : Reco, In progress, 4 et 5 étoiles)
export const STATUTS_MARQUE = ['Recommandée', 'En essai', '★★★★', '★★★★★'];

// Place d'une pièce dans une tenue : les 3 habits principaux (haut, bas, chaussures), le reste en accessoires.
// Une robe compte comme le haut (la ligne Bas reste alors sur « Aucun »).
// Type de chaque catégorie (modifiable dans Mes listes) : haut, bas, robe (haut et bas), chaussures, autre.
export const TYPES_CATEGORIE = [['haut', 'Haut'], ['bas', 'Bas'], ['robe', 'Robe'], ['chaussures', 'Chaussures'], ['autre', 'Autre']];
export const TYPE_DE = {};
['Body', 'Bustier', 'Blouse', 'Chemise', 'Chemisette', 'Corset', 'Débardeur', 'Maillot', 'Polo', 'Pull polaire', 'Pull', 'Sweat', 'T-shirt côtelé', 'Top dos-nu', 'T-shirt'].forEach((c) => { TYPE_DE[c] = 'haut'; });
['Pantalon', 'Pantalon fluide', 'Jeans', 'Jogging', 'Jupe', 'Jupe-short', 'Short', 'Legging', 'Short sport'].forEach((c) => { TYPE_DE[c] = 'bas'; });
TYPE_DE['Robe'] = 'robe'; TYPE_DE['Chaussures'] = 'chaussures';
export const ROLES = [['haut', 'Haut'], ['bas', 'Bas'], ['chaussures', 'Chaussures']];
export const role = (categorie) => { const t = TYPE_DE[categorie]; return t === 'haut' || t === 'robe' ? 'haut' : t === 'bas' ? 'bas' : t === 'chaussures' ? 'chaussures' : 'accessoire'; };
export const reglesPour = (categorie) => { const t = TYPE_DE[categorie]; return [...(t === 'haut' || t === 'robe' ? REGLES.haut : []), ...(t === 'bas' || t === 'robe' ? REGLES.bas : [])]; };

// Mes listes (Paramètres › Garde-robe) : état actuel, et application d'un enregistrement (les tableaux sont changés sur place).
export function listesActuelles() {
  return {
    categories: CATEGORIES.map((nom) => ({ nom, type: TYPE_DE[nom] ?? 'autre', horsStats: HORS_STATS.categories.has(nom) })),
    occasions: OCCASIONS.map((nom) => ({ nom, horsStats: HORS_STATS.occasions.has(nom) })),
    regles: { haut: [...REGLES.haut], bas: [...REGLES.bas] },
    objectif: REGLAGES.objectif, moisTrier: REGLAGES.moisTrier,
  };
}
export function appliquerListes(r) {
  if (Array.isArray(r.categories)) {
    CATEGORIES.splice(0, CATEGORIES.length, ...r.categories.map((c) => c.nom));
    for (const k of Object.keys(TYPE_DE)) delete TYPE_DE[k];
    HORS_STATS.categories.clear();
    for (const c of r.categories) { TYPE_DE[c.nom] = c.type ?? 'autre'; if (c.horsStats) HORS_STATS.categories.add(c.nom); }
  }
  if (Array.isArray(r.occasions)) {
    OCCASIONS.splice(0, OCCASIONS.length, ...r.occasions.map((o) => o.nom));
    HORS_STATS.occasions.clear();
    for (const o of r.occasions) if (o.horsStats) HORS_STATS.occasions.add(o.nom);
  }
  if (r.regles) { REGLES.haut = [...(r.regles.haut ?? [])]; REGLES.bas = [...(r.regles.bas ?? [])]; }
  if (r.objectif) REGLAGES.objectif = r.objectif;
  if (r.moisTrier) REGLAGES.moisTrier = r.moisTrier;
}
