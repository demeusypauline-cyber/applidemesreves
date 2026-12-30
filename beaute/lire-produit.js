// Lire un produit de beauté en photo : code-barres si l'appareil sait le lire, sinon la marque, le nom, le type et les actifs écrits dessus. Tout se lit sur l'appareil.
import { lireFlacon, nomPropre } from './lire-flacon.js';
import { chercherLien, produitDuCode } from './trouver-lien.js';

const MARQUES = ['The Ordinary', 'CeraVe', 'La Roche-Posay', 'Avène', 'Bioderma', 'Vichy', 'Eucerin', 'Nuxe', 'Caudalie', 'Garnier', 'Nivea', 'L’Oréal Paris', 'Neutrogena', 'Clinique', 'Estée Lauder', 'Kiehl’s', 'Paula’s Choice', 'COSRX', 'Beauty of Joseon', 'Anua', 'SKIN1004', 'Some By Mi', 'Isntree', 'Round Lab', 'Dr.Jart+', 'Laneige', 'Innisfree', 'Missha', 'Etude House', 'Torriden', 'Mixsoon', 'Medicube', 'Numbuzin', 'Haruharu Wonder', 'Purito', 'Klairs', 'Tirtir', 'Romand',
  'Typology', 'Respire', 'Uriage', 'SVR', 'Ducray', 'A-Derma', 'Weleda', 'Cattier', 'Mixa', 'Cadum', 'Dove', 'Sanex', 'Le Petit Marseillais', 'Yves Rocher', 'Sephora Collection', 'Embryolisse', 'Mustela', 'Topicrem', 'Aroma-Zone', 'Revox', 'Hada Labo', 'Byoma', 'Glow Recipe', 'Drunk Elephant', 'Sol de Janeiro', 'Tatcha', 'Rituals', 'The Inkey List', 'Q+A', 'Good Molecules', 'First Aid Beauty', 'Erborian', 'Clarins', 'Guerlain', 'Sisley', 'Shiseido', 'Biotherm', 'Lancôme', 'Dior', 'Chanel', 'Yves Saint Laurent', 'Filorga', 'Noreva', 'Isdin', 'Heliocare', 'Bioré', 'Labello', 'Carmex', 'Burt’s Bees', 'The Body Shop', 'Lush', 'Palmer’s', 'Aveeno', 'Cetaphil', 'Vaseline',
  'Kiko Milano', 'Maybelline', 'NYX', 'Rimmel', 'Bourjois', 'Essence', 'Catrice', 'MAC', 'NARS', 'Too Faced', 'Urban Decay', 'Benefit', 'Charlotte Tilbury', 'Rare Beauty', 'Fenty Beauty', 'Huda Beauty', 'Make Up For Ever', 'Anastasia Beverly Hills', 'Gucci', 'Givenchy', 'Bobbi Brown', 'Laura Mercier', 'Hourglass', 'Milk Makeup', 'Tarte', 'Merit', 'Glossier', 'Revolution', 'e.l.f.', 'Max Factor', 'Revlon', 'Real Techniques'];
const AUTRES = { 'L’Oréal': 'L’Oréal Paris', 'Eau Thermale Avène': 'Avène', 'Yves Saintlaurent': 'Yves Saint Laurent', Kiko: 'Kiko Milano', 'Maybelline New York': 'Maybelline', 'La Roche Posay': 'La Roche-Posay', 'Makeup Revolution': 'Revolution', Sephora: 'Sephora Collection' };
const simple = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
const TYPES = {
  'Skin care': [['Démaquillant', /demaquill|micellaire|micellar|cleansing (oil|balm)|make-?up remover/], ['Contour des yeux', /contour des yeux|\beye (cream|serum|contour|gel)|\byeux\b/], ['Crème solaire', /solaire|sunscreen|\bsun (cream|fluid|milk|stick)|\bspf ?\d+/], ['Masque', /\bmasque|\bmask\b/], ['Exfoliant', /exfolia|\bpeel|gommage|\bscrub\b|\b[ab]ha\b/], ['Nettoyant', /nettoyant|cleanser|cleansing|gel lavant|gel moussant|moussant|face wash|\bmousse\b/],
    ['Lèvres', /\blevres\b|\blips?\b/], ['Corps', /\bcorps\b|\bbody\b/], ['Sérum', /serum|\bessence\b|ampoule|booster|concentre/], ['Soin ciblé', /anti-?imperfections|\bspot\b|\bpatch/], ['Crème hydratante', /\bcreme\b|\bcream\b|moistur|hydrat|\blotion\b|\bbaume?\b|\bbalm\b|\bfluide?\b|emulsion/]],
  Maquillage: [['Mascara', /mascara/], ['Correcteur', /correcteur|concealer|anti-?cernes/], ['Sourcils', /sourcil|\bbrows?\b/], ['Eye-liner', /eye-?liner|\bliner\b|\bkhol\b|\bkohl\b/], ['Fards à paupières', /\bfards?\b|eye ?shadow|paupieres|palette/], ['Highlighter', /highlight|enlumineur|illuminat/], ['Bronzer', /bronz/], ['Blush', /\bblush\b|\bjoues?\b/], ['Teint', /fond de teint|foundation|cushion|\bbb cream|\bcc cream|\bteint\b|skin tint/], ['Poudre', /poudre|powder/], ['Lèvres', /levres|\blips?\b|lipstick|gloss|\brouge\b/], ['Pinceaux', /pinceau|\bbrush/]] };
export const typeProduit = (rayon, texte) => { const t = simple(texte); return TYPES[rayon]?.find(([, r]) => r.test(t))?.[0] ?? null; };
const ACTIFS = { Niacinamide: /niacinamide|vitamin(e)? b3/, 'Acide azélaïque': /azelai/, Rétinal: /\bretinal(dehyde)?\b/, Rétinol: /\bretinol\b/, 'Acide glycolique': /glycoli/, 'Acide mandélique': /mandeli/, 'Acide salicylique': /salicyli|\bbha\b/, 'Alpha-arbutine': /arbutin/, 'Vitamine C': /vitamin(e)? c\b|ascorbi/, 'Acide tranexamique': /tranexami/, 'Acide hyaluronique': /hyaluron/, Centella: /centella|\bcica|madecassos/, Zinc: /\bzinc\b/, Céramides: /ceramide/, SPF: /\bspf\b|\buv(a|b|mune)?\b/ };
export const actifsDuTexte = (texte) => { const t = simple(texte); return Object.entries(ACTIFS).filter(([, r]) => r.test(t)).map(([n]) => n); };

// Code-barres : seulement si le navigateur sait le lire (Chrome sur Android)
export async function lireCode(fichier) {
  if (!('BarcodeDetector' in window)) return null;
  try { const i = await createImageBitmap(fichier), c = await new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }).detect(i); return c.map((x) => x.rawValue).find((x) => /^\d{8,14}$/.test(x)) ?? null; } catch { return null; }
}
export async function lireProduit(rayon, fichier, marques) {
  const code = await lireCode(fichier), p = code && navigator.onLine ? await produitDuCode(code).catch(() => null) : null;
  if (p) return { ...p, nom: nomPropre(p.nom, p.marque), type: typeProduit(rayon, p.nom), texte: p.nom };
  const r = await lireFlacon(fichier, marques, { connues: MARQUES, autres: AUTRES, parfums: {}, joindre: true, seules: ['Essence', 'Revolution', 'Merit', 'Respire', 'Tarte', 'Benefit', 'Dove', 'Lush', 'Anua', 'MAC', 'NYX'] });
  return { ...r, type: typeProduit(rayon, r.texte) };
}
export const lienProduit = (nom, marque) => chercherLien(nom, marque, 5);   // une page plus détaillée que le nom lu suffit : je vérifie moi-même
