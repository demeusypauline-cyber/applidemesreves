// Lire un flacon ou une boîte de parfum en photo : marque, nom et type. Tout se passe sur l'appareil (le même lecteur que les tickets de caisse), la photo ne part nulle part.
// Les écritures d'un flacon sont souvent dorées, fines ou penchées : la lecture compare ce qu'elle voit à des marques et parfums connus.
// En cas de doute, rien : mieux vaut un nom vide qu'un nom faux.
import { lireLignes, preparerImage } from '../finances/ticket.js';

export const MARQUES = ['Acqua di Parma', 'Adopt', 'Armani', 'Azzaro', 'Balenciaga', 'Balmain', 'Boucheron', 'Bulgari', 'Burberry', 'Byredo', 'Cacharel', 'Calvin Klein', 'Carolina Herrera', 'Cartier', 'Caudalie', 'Chanel', 'Chloé', 'Chopard',
  'Clinique', 'Coach', 'Comptoir Sud Pacifique', 'Courrèges', 'Creed', 'Davidoff', 'Diesel', 'Dior', 'Diptyque', 'Dolce & Gabbana', 'Elie Saab', 'Elizabeth Arden', 'Escada', 'Essential Parfums', 'Estée Lauder', 'Etat Libre d’Orange', 'Ex Nihilo', 'Fragonard',
  'Givenchy', 'Goutal', 'Gucci', 'Guerlain', 'Guess', 'Hermès', 'Hugo Boss', 'Initio', 'Issey Miyake', 'Jean Paul Gaultier', 'Jil Sander', 'Jimmy Choo', 'Jo Malone', 'Juliette Has a Gun', 'Karl Lagerfeld', 'Kayali', 'Kenzo', 'Kilian', 'L’Artisan Parfumeur',
  'L’Occitane', 'Lacoste', 'Lalique', 'Lancôme', 'Lanvin', 'Lattafa', 'Le Labo', 'Loewe', 'Lolita Lempicka', 'Maison Francis Kurkdjian', 'Maison Margiela', 'Mancera', 'Marc Jacobs', 'Memo Paris', 'Michael Kors', 'Miu Miu', 'Moschino', 'Montale', 'Mugler', 'Narciso Rodriguez',
  'Nina Ricci', 'Nishane', 'Paco Rabanne', 'Parfums de Marly', 'Penhaligon’s', 'Phlur', 'Prada', 'Ralph Lauren', 'Réminiscence', 'Rituals', 'Rochas', 'Roger & Gallet', 'Sabrina Carpenter', 'Salvatore Ferragamo', 'Serge Lutens', 'Sisley', 'Sol de Janeiro', 'Solinotes', 'Swarovski',
  'Tiffany & Co', 'Tom Ford', 'Trussardi', 'Valentino', 'Van Cleef & Arpels', 'Versace', 'Viktor & Rolf', 'Xerjoff', 'Yves Rocher', 'Yves Saint Laurent', 'Zadig & Voltaire', 'Zara', 'Ariana Grande', 'Britney Spears', 'Billie Eilish', 'Matière Première', 'Bon Parfumeur', 'D’Orsay', 'Amouage', 'Frederic Malle'];
const AUTRES_ECRITURES = { YSL: 'Yves Saint Laurent', 'Yves Saintlaurent': 'Yves Saint Laurent', 'Giorgio Armani': 'Armani', 'Emporio Armani': 'Armani', 'Thierry Mugler': 'Mugler', 'Christian Dior': 'Dior', 'Miss Dior': 'Dior', Bvlgari: 'Bulgari', Rabanne: 'Paco Rabanne', 'Jean Paul': 'Jean Paul Gaultier', Gaultier: 'Jean Paul Gaultier', 'Viktor Rolf': 'Viktor & Rolf',
  'Dolce Gabbana': 'Dolce & Gabbana', 'Francis Kurkdjian': 'Maison Francis Kurkdjian', Margiela: 'Maison Margiela', 'Herrera': 'Carolina Herrera', 'Annick Goutal': 'Goutal', 'Van Cleef': 'Van Cleef & Arpels', 'Zadig Voltaire': 'Zadig & Voltaire', Narciso: 'Narciso Rodriguez', 'Hugo Boss Boss': 'Hugo Boss' };
// parfums très connus, par marque : le nom lu à moitié est retrouvé en entier
export const CONNUS = {
  Lancôme: ['La Vie Est Belle', 'Trésor', 'Idôle', 'La Nuit Trésor', 'Hypnôse', 'Ô de Lancôme', 'Miracle', 'Poême'], 'Yves Saint Laurent': ['Black Opium', 'Libre', 'Mon Paris', 'Opium', 'Cinéma', 'Manifesto', 'Paris', 'Y'],
  Dior: ['Miss Dior', 'J’adore', 'Sauvage', 'Hypnotic Poison', 'Poison', 'Pure Poison', 'Dior Addict', 'Joy', 'Fahrenheit', 'Diorissimo', 'Dune'], Chanel: ['Coco Mademoiselle', 'N°5', 'Chance', 'Chance Eau Tendre', 'Chance Eau Fraîche', 'Chance Eau Splendide', 'Gabrielle', 'Bleu de Chanel', 'Allure', 'Coco', 'Coco Noir', 'Cristalle'],
  Guerlain: ['La Petite Robe Noire', 'Shalimar', 'Mon Guerlain', 'Aqua Allegoria', 'L’Instant', 'Insolence', 'Samsara', 'Mitsouko', 'L’Heure Bleue'], Givenchy: ['L’Interdit', 'Irresistible', 'Ange ou Démon', 'Very Irrésistible', 'Amarige', 'Organza', 'Ysatis'],
  'Paco Rabanne': ['Lady Million', 'Olympéa', 'Fame', '1 Million', 'Invictus', 'Phantom', 'Black XS'], 'Carolina Herrera': ['Good Girl', 'Very Good Girl', '212 VIP', 'Bad Boy', 'CH'], 'Jean Paul Gaultier': ['Scandal', 'Classique', 'La Belle', 'Le Mâle', 'Gaultier Divine', 'So Scandal'],
  Armani: ['Sì', 'My Way', 'Acqua di Gioia', 'Acqua di Giò', 'In Love With You', 'Because It’s You', 'Code'], Mugler: ['Angel', 'Alien', 'Aura', 'Angel Nova', 'Alien Goddess', 'Angel Elixir', 'Womanity'], Valentino: ['Donna Born in Roma', 'Born in Roma', 'Voce Viva', 'Valentina'],
  Gucci: ['Flora Gorgeous Gardenia', 'Flora Gorgeous Jasmine', 'Flora Gorgeous Magnolia', 'Flora Gorgeous Orchid', 'Gucci Bloom', 'Gucci Guilty', 'Gucci Rush', 'Bamboo'], Prada: ['Paradoxe', 'Candy', 'Infusion d’Iris', 'La Femme', 'L’Homme'], 'Miu Miu': ['Miutine', 'L’Eau Bleue', 'Twist'],
  Hermès: ['Twilly d’Hermès', 'Terre d’Hermès', 'Un Jardin sur le Nil', 'Un Jardin en Méditerranée', 'Un Jardin sur le Toit', 'Kelly Calèche', 'Barénia', 'Eau des Merveilles', 'Jour d’Hermès', '24 Faubourg'], Kenzo: ['Flower by Kenzo', 'L’Eau Kenzo', 'Kenzo World', 'Kenzo Amour'],
  'Narciso Rodriguez': ['For Her', 'Pure Musc', 'Musc Noir', 'Narciso', 'All of Me'], 'Viktor & Rolf': ['Flowerbomb', 'Bonbon', 'Good Fortune', 'Spicebomb'], Cacharel: ['Amor Amor', 'Anaïs Anaïs', 'Noa', 'Loulou', 'Yes I Am', 'Scarlett', 'Eden'], 'Nina Ricci': ['Nina', 'L’Extase', 'L’Air du Temps', 'Les Belles de Nina', 'Ricci Ricci'],
  'Dolce & Gabbana': ['Light Blue', 'The One', 'L’Impératrice', 'Dolce', 'Devotion', 'The Only One', 'Q'], Burberry: ['Burberry Her', 'My Burberry', 'Burberry Goddess', 'Brit', 'Weekend', 'Burberry Body'], Versace: ['Bright Crystal', 'Eros', 'Crystal Noir', 'Dylan Blue', 'Dylan Purple', 'Dylan Turquoise', 'Yellow Diamond', 'Versense'],
  'Marc Jacobs': ['Daisy', 'Perfect', 'Daisy Love', 'Daisy Eau So Fresh', 'Decadence', 'Lola'], Chloé: ['Nomade', 'Love Story', 'Atelier des Fleurs', 'L’Eau de Chloé'], 'Maison Margiela': ['Lazy Sunday Morning', 'By the Fireplace', 'Beach Walk', 'Jazz Club', 'Bubble Bath', 'Sailing Day', 'Coffee Break', 'Under the Lemon Trees', 'Flower Market', 'When the Rain Stops', 'On a Date', 'Afternoon Delight', 'Whispers in the Library', 'Springtime in a Park', 'Autumn Vibes', 'Matcha Meditation'],
  'Maison Francis Kurkdjian': ['Baccarat Rouge 540', 'Aqua Universalis', 'À la Rose', 'Grand Soir', 'Gentle Fluidity', 'Oud Satin Mood', 'Petit Matin'], 'Le Labo': ['Santal 33', 'Another 13', 'Rose 31', 'The Noir 29', 'Bergamote 22', 'The Matcha 26', 'Fleur d’Oranger 27'], Byredo: ['Gypsy Water', 'Bal d’Afrique', 'Mojave Ghost', 'Blanche', 'Rose of No Man’s Land', 'Bibliothèque', 'La Tulipe', 'Eleventh Hour'],
  Diptyque: ['Philosykos', 'Do Son', 'Eau Rose', 'L’Ombre dans l’Eau', 'Fleur de Peau', 'Orphéon', 'Tam Dao', 'Eau des Sens', 'Eau Capitale', 'L’Eau Papier', 'Eau Duelle'], 'Tom Ford': ['Black Orchid', 'Lost Cherry', 'Tobacco Vanille', 'Oud Wood', 'Soleil Blanc', 'Bitter Peach', 'Neroli Portofino', 'Rose Prick', 'Vanilla Sex', 'White Suede', 'Velvet Orchid'],
  'Jo Malone': ['English Pear & Freesia', 'Peony & Blush Suede', 'Wood Sage & Sea Salt', 'Lime Basil & Mandarin', 'Nectarine Blossom & Honey', 'Blackberry & Bay', 'Myrrh & Tonka', 'Red Roses', 'Orange Blossom'], 'Parfums de Marly': ['Delina', 'Delina Exclusif', 'Valaya', 'Cassili', 'Oriana', 'Meliora', 'Layton', 'Palatine', 'Althaïr'],
  Kayali: ['Vanilla 28', 'Eden Juicy Apple', 'Yum Pistachio Gelato', 'Invite Only Amber', 'Déjà Vu White Flower', 'Yum Boujee Marshmallow'], 'Sol de Janeiro': ['Cheirosa 62', 'Cheirosa 68', 'Cheirosa 71', 'Cheirosa 40', 'Cheirosa 59'], 'Ariana Grande': ['Cloud', 'Thank U Next', 'Ari', 'God Is a Woman', 'Mod Vanilla', 'R.E.M.', 'Sweet Like Candy'],
  'Juliette Has a Gun': ['Not a Perfume', 'Another Oud', 'Lust for Sun', 'Miss Charming', 'Pear Inc', 'Vanilla Vibes', 'Lady Vengeance', 'Musc Invisible'], 'Zadig & Voltaire': ['This Is Her', 'Girls Can Do Anything', 'This Is Him', 'Girls Can Be Crazy'], 'Lolita Lempicka': ['Mon Premier Parfum', 'Oh ma Biche', 'Sweet'], 'Issey Miyake': ['L’Eau d’Issey', 'A Drop d’Issey', 'Nectar d’Issey'],
  'Calvin Klein': ['CK One', 'Euphoria', 'Eternity', 'Obsession', 'CK Everyone'], 'Estée Lauder': ['Pleasures', 'Beautiful', 'Modern Muse', 'Bronze Goddess', 'Beautiful Magnolia'], 'Elie Saab': ['Girl of Now', 'In White'], 'Sabrina Carpenter': ['Sweet Tooth', 'Caramel Dream', 'Cherry Baby'], 'Billie Eilish': ['Eilish', 'Your Turn'], Bulgari: ['Omnia Crystalline', 'Rose Goldea', 'Omnia Améthyste', 'Allegra'], Lattafa: ['Yara', 'Khamrah', 'Asad', 'Eclaire', 'Ana Abiyedh'],
  Goutal: ['Petite Chérie', 'Eau d’Hadrien', 'Rose Pompon'], Rochas: ['Eau de Rochas', 'Mademoiselle Rochas', 'Byzance', 'Girl'], Azzaro: ['Wanted Girl', 'Chrome', 'Mademoiselle'], Moschino: ['Toy 2', 'Toy Boy', 'Cheap and Chic', 'Toy 2 Bubble Gum'], 'Britney Spears': ['Fantasy', 'Midnight Fantasy', 'Curious'], Creed: ['Aventus', 'Aventus for Her', 'Silver Mountain Water', 'Love in White'], Montale: ['Roses Musk', 'Intense Café', 'Chocolate Greedy', 'Arabians Tonka'], Mancera: ['Roses Vanille', 'Cedrat Boise', 'Instant Crush'] };

const lettres = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').toLowerCase().replace(/[^a-z0-9]/g, '');
const simple = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ');

export function typeDuTexte(texte) {
  const t = simple(texte);
  if (/extrait( de parfum)?\b|\bparfum extract\b|\bextrait\b/.test(t)) return 'Extrait';
  if (/eau de parfum|\be\.?d\.?p\b/.test(t)) return 'Eau de parfum';
  if (/eau de toilette|\be\.?d\.?t\b/.test(t)) return 'Eau de toilette';
  if (/\bbrume\b|\b(body|hair|fragrance|perfume) mist\b/.test(t)) return 'Brume';
  if (/huile (parfumee|de parfum)|parfum(ed)? oil|perfume oil/.test(t)) return 'Huile parfumée';
  const c = lettres(t); return approche('eaudeparfum', c) <= 1 ? 'Eau de parfum' : approche('eaudetoilette', c) <= 1 ? 'Eau de toilette' : null;
}
// Le nom sans la marque, le type, la contenance ni le reste du titre d'une boutique
export function nomPropre(titre, marque = '') {
  let t = String(titre ?? '').replace(/\s*[|•·].*$/, '').replace(/\b\d+([.,]\d+)?\s*(ml|fl\.? ?oz|oz)\b\.?/gi, ' ').replace(/\b(eau de (parfum|toilette)|extrait de parfum|edp|edt|(body|hair) mist)\b/gi, ' ').replace(/\b(vaporisateur|spray|natural spray)\b/gi, ' ');
  const avant = t;
  if (marque) { const m = marque.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]"); t = t.replace(new RegExp(`^\\s*${m}(?![\\p{L}\\d])\\s*[-–—:,]?|[-–—:,]\\s*${m}\\s*$|\\s(de|by|par)\\s+${m}\\s*$`, 'giu'), ' '); }
  if (simple(t).replace(/[^a-z' ]/g, ' ').trim().split(/\s+/).every((w) => DECOR.test(w))) t = avant;   // « Eau de Rochas » reste entier
  t = t.replace(/\s+/g, ' ').replace(/^[\s\-–—:,()]+|[\s\-–—:,()]+$/g, '').replace(/\s[-–—]\s[-–—]\s/g, ' - ');
  return /\p{L}|\d/u.test(t) ? t : String(titre ?? '').trim();
}
// plus petite différence entre un mot connu et n'importe quel morceau du texte lu
function approche(mot, texte) {
  let avant = new Array(texte.length + 1).fill(0);
  for (let i = 1; i <= mot.length; i++) { const l = [i]; for (let j = 1; j <= texte.length; j++) l[j] = Math.min(avant[j] + 1, l[j - 1] + 1, avant[j - 1] + (mot[i - 1] === texte[j - 1] ? 0 : 1)); avant = l; }
  return Math.min(...avant);
}
const tolerance = (n) => (n < 6 ? 0 : n < 9 ? 1 : n < 14 ? 2 : 3);
// lignes : [{ texte, taille (hauteur des lettres), sur (confiance de 0 à 100) }]
function chercher(noms, lignes, marque = '') {   // marque : « Chanel » lu de travers n'est pas « Chance »
  const mk = lettres(marque);
  const morceaux = [...lignes.map((l) => l.texte), ...lignes.slice(1).map((l, i) => lignes[i].texte + ' ' + l.texte), ...lignes.slice(2).map((l, i) => lignes[i].texte + ' ' + lignes[i + 1].texte + ' ' + l.texte)]; let mieux = null;
  for (const nom of noms) {
    const m = lettres(nom); if (m.length < 2) continue;
    for (const t of morceaux) {
      const c = lettres(t); let d;
      if (m.length < 6) d = simple(t).split(/[^a-z0-9]+/).includes(m) || c === m ? 0 : 99;   // un nom court doit être lu en entier, seul
      else d = c.length < m.length - 2 ? 99 : approche(m, c);
      if (d > tolerance(m.length) || (d && mk && !m.includes(mk) && approche(m, mk) <= tolerance(m.length) + 1)) continue;
      const score = m.length - d * 3; if (!mieux || score > mieux.score) mieux = { nom, score, d };
    }
  }
  return mieux;
}
const DECOR = /^(eau|de|parfum|parfums|toilette|paris|london|new york|milano|natural|spray|vaporisateur|naturel|made in.*|pour (femme|homme)|for (her|him|women|men)|ml|fl|oz|e|intense|extrait|brume|testeur|tester|not for sale|perfume|fragrance|the|le|la|by)$/;
const titreCasse = (t) => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (x, a, l) => a + l.toUpperCase()) : t);

export function analyserFlacon(lignes, mesMarques = [], { connues = MARQUES, autres = AUTRES_ECRITURES, parfums = CONNUS, joindre = false, seules = [] } = {}) {   // seules : marques qui sont aussi un mot courant, crues seulement si elles ont leur propre ligne
  const l = lignes.filter((x) => lettres(x.texte).length > 1), tout = l.map((x) => x.texte).join('\n'), type = typeDuTexte(tout);
  const ecritures = new Map([...connues.map((m) => [m, m]), ...Object.entries(autres), ...mesMarques.map((m) => [m, m])]);
  for (const x of seules) if (!l.some((y) => lettres(y.texte) === lettres(x))) ecritures.delete(x);
  const m = chercher([...ecritures.keys()], l); let marque = m ? ecritures.get(m.nom) : '';
  let nom = '';
  if (marque) nom = chercher(parfums[marque] ?? [], l, marque)?.nom ?? '';
  // sans marque sûre : un parfum connu au nom assez long pour ne pas être un hasard
  if (!marque) for (const [k, noms] of Object.entries(parfums)) { const x = chercher(noms.filter((n) => lettres(n).length >= 7), l); if (x && (!nom || x.score > lettres(nom).length)) { nom = x.nom; marque = k; } }
  if (!nom) {   // parfum inconnu : la plus grande écriture bien lue qui n'est ni la marque, ni le type, ni du décor
    const mk = lettres(m?.nom);
    const c = l.filter((x) => { const t = simple(x.texte).replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim(), nu = lettres(t);
      return x.sur >= (joindre ? 50 : 70) && nu.length >= 4 && nu.length <= 32 && /[aeiouy]/.test(nu) && nu.replace(/\d/g, '').length >= nu.length * 0.6 && !DECOR.test(t) && !t.split(' ').every((w) => DECOR.test(w)) && !typeDuTexte(t) && !/\b\d+ ?(ml|fl|oz)\b|www|http|\d{5}/.test(t) && !(mk && (approche(nu, mk) <= tolerance(nu.length) || approche(mk, nu) <= tolerance(mk.length) && nu.length <= mk.length + 3)); });
    const g = c.sort((a, b) => b.taille * b.sur - a.taille * a.sur)[0]; if (g) {   // un nom écrit sur deux ou trois lignes de même taille
      const suite = joindre ? c.filter((x) => x.vue === g.vue && x.taille >= g.taille * 0.7 && x.taille <= g.taille * 1.4 && Math.abs(x.y - g.y) <= g.taille * 3.4).sort((a, b) => a.y - b.y).slice(0, 3) : [g];
      nom = titreCasse(suite.map((x) => x.texte).join(' ').replace(/[^\p{L}\d'’&°%+ -]/gu, ' ').replace(/\s+/g, ' ').trim());
    }
  }
  return { nom, marque, type };
}

export async function lireFlacon(fichier, mesMarques = [], options = {}) {
  const vues = []; let r = { nom: '', marque: '', type: null };
  for (const inverse of [false, true]) {   // écriture foncée, puis écriture claire ou dorée sur fond foncé
    const lues = await lireLignes(await preparerImage(fichier, inverse), '11'); vues.push(...lues.map((x) => ({ texte: x.text.trim(), taille: x.bbox.y1 - x.bbox.y0, y: x.bbox.y0, vue: inverse, sur: x.confidence })).filter((x) => x.sur >= 30));
    r = { ...analyserFlacon(vues, mesMarques, options), texte: vues.map((x) => x.texte).join('\n') }; if (r.marque && r.type && r.nom && (CONNUS[r.marque] ?? []).includes(r.nom)) break;
  }
  return r;
}
