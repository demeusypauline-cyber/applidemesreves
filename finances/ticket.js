// Finances : scanner un ticket de caisse. La photo est lue sur l'appareil (Tesseract, dossier ocr/) : elle ne part nulle part et n'est pas gardée.
// 1. preparerImage : gris, ombres effacées. 2. lireTexte. 3. analyserTicket et classer : fonctions pures, testées avec des tickets inventés. 4. la fenêtre de vérification, puis une dépense par sous-catégorie.
import { echapper, preparerFenetre, informer, annulable } from '../garde-robe/commun.js';
import { champCompte, maintenant } from './argent.js';
import { sansPortefeuille } from '../garde-robe/formulaire.js';
import { ecrireObjet, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { categorieDuLibelle } from './csv.js';
import { plat, optionsCategories, couper, retenir } from './categories.js';
import { nombre } from './comptes.js';
import { choixPersonne, personneChoisie } from './dettes.js';
import { charger, euros, auj } from './finances.js';

const rond = (n) => Math.round(n * 100) / 100;

// ---------- Classer ----------
const ENSEIGNES = ['Carrefour', 'E.Leclerc|leclerc', 'Lidl', 'Auchan', 'Intermarché|intermarche', 'Monoprix', 'Casino', 'Franprix', 'Aldi', 'Super U|super u|hyper u|u express|systeme u', 'Biocoop', 'Picard', 'Naturalia', 'Grand Frais|grand frais', 'Cora', 'Netto', 'Sephora', 'Nocibé|nocibe', 'Marionnaud', 'Kiko', 'Yves Rocher|yves rocher', 'Zara', 'H&M|h&m|h & m', 'Mango', 'Bershka', 'Intimissimi', 'Calzedonia', 'Kiabi', 'Primark', 'Besson', 'Ikea', 'Leroy Merlin|leroy merlin', 'Castorama', 'Maisons du Monde|maisons du monde', 'Action', 'Gifi', 'Fnac', 'Cultura', 'Decathlon', 'McDonald’s|mcdonald|mcdo', 'Burger King|burger king', 'KFC', 'Starbucks'].map((x) => { const [nom, mots] = x.split('|').length > 1 ? [x.split('|')[0], x.split('|').slice(1)] : [x, [x]]; return { nom, r: new RegExp(`(^| )(${mots.map(plat).join('|')})( |$)`) }; });
const SOUS_MAGASIN = [[/picard/, 'Courses/Surgelés'], [/boulang|patiss/, 'Courses/Pain'], [/burger king|mcdo|mcdonald|kfc|quick|kebab|tacos/, 'Manger/Fastfood'], [/restaurant|resto|burger|pizz|sushi|brasserie|bistro/, 'Sorties/Restaurant'], [/crous|izly/, 'Manger/Crous'], [/cafe|starbucks|( |^)bar( |$)/, 'Sorties/Bar et café'], [/cinema|ugc|pathe/, 'Sorties/Cinéma'], [/pharma/, 'Santé/Pharmacie'], [/optic/, 'Santé/Optique'], [/station|total ?energies|essence|carburant/, 'Transport/Essence'], [/coiff/, 'Beauté/Coiffeur'], [/primark/, 'Vêtements/Habits'], [/besson|chauss/, 'Vêtements/Chaussures'], [/intimissimi|calzedonia/, 'Vêtements/Lingerie'], [/librairie/, 'Loisirs/Livres'], [/decathlon/, 'Loisirs/Sport'], [/naturalia|grand frais|cora|netto|supermarche|epicerie|primeur|marche/, 'Courses/']];
// Débuts de mots (sans accent) ; le premier rayon qui convient l'emporte, donc les cas particuliers d'abord
const RAYONS = [
  ['Courses/Entretien', 'lessive|adoucissant|liquide vaiss|vaisselle|eponge|sopalin|essuie tout|javel|nettoyant|degraissant|detartrant|sac poubelle|sacs poubelle|pastille lave|tablette lave|desodorisant|insecticide|papier alu|film alim|papier cuisson|ajax|cif |skip|ariel|soupline|pile |piles|ampoule|allumette|bougie|sac cabas|sac kraft|sac caisse'],
  ['Courses/Hygiène', 'shamp|savon|gel douche|gel dche|dentifrice|brosse a dent|brosse dent|deo |deodorant|papier toil|ph |pq |mouchoir|coton|serviette hyg|serviettes hyg|tampon|protege slip|rasoir|mousse a raser|creme main|demaquill|colgate|signal|dove|sanex|nivea|nana |always|lotus|kleenex|pansement|preservatif|masque|creme jour|apres shamp|lingette'],
  ['Beauté/Maquillage', 'mascara|rouge a levre|fond de teint|fard|eyeliner|vernis|blush|correcteur|gloss'], ['Beauté/Parfum', 'eau de parfum|eau de toilette|edp|edt'], ['Beauté/Skin care', 'serum|creme visage|creme solaire|hydratant|contour des yeux'],
  ['Courses/Surgelés', 'surgel|glace|sorbet|magnum|cornetto|frites|pizza surg|surg |cong'],
  ['Courses/Snacks', 'chips|biscuit|gateau|cookie|chocolat|choc |bonbon|haribo|kinder|nutella|oreo|cacahuete|cajou|amande|pistache|barre cereal|madeleine|brownie|crackers|aperitif|pop corn|popcorn|gaufre|milka|granola|prince|bn |pringles|curly|tuc |kitkat|snickers|twix|mars |confiserie|chewing'],
  ['Courses/Boissons', 'eau |eaux|cristaline|evian|vittel|volvic|badoit|perrier|san pellegrino|jus|coca|cola|pepsi|orangina|ice tea|icetea|lipton|oasis|sirop|limonade|soda|schweppes|sprite|fanta|red bull|biere|vin |vins|rose |champagne|cidre|prosecco|rhum|vodka|cafe|the |thes|infusion|tisane|capsule|dosette|smoothie'],
  ['Courses/Pain', 'pain|baguette|brioche|croissant|viennois|tradition|chocolatine|flute|tortilla|wrap|bun |buns|burger bun'],
  ['Courses/Viande et poisson', 'poulet|dinde|boeuf|steak|porc|veau|agneau|jambon|lardon|saucisse|saucisson|chorizo|merguez|escalope|filet|cuisse|roti|canard|viande|hache|bacon|knack|saumon|thon|cabillaud|colin|crevette|poisson|surimi|moule|sardine|maquereau|truite|merlu|lieu noir|rillette|pate de camp|charcut'],
  ['Courses/Produits frais', 'lait|yaourt|yaou|yt |yrt|fromage|frge|from |beurre|creme|crem |oeuf|emmental|comte|mozza|feta|camembert|brie |chevre|gruyere|parmesan|raclette|mascarpone|ricotta|skyr|petit suisse|danone|danette|activia|tofu|houmous|tarama|pate feuil|pate bris|pates fraiches|quiche|pizza|salade compo|sandwich|dessert|compote fr|kiri|babybel|margarine'],
  ['Courses/Fruits et légumes', 'pomme|poire|banane|orange|citron|clementine|mandarine|raisin|fraise|framboise|myrtille|cerise|peche|nectarine|abricot|melon|pasteque|ananas|mangue|kiwi|avocat|tomate|tom |salade|laitue|concombre|courgette|aubergine|poivron|carotte|oignon|ail |echalote|patate|pdt|poireau|chou|brocoli|haricot|epinard|champignon|radis|betterave|endive|fenouil|mache|roquette|persil|basilic|coriandre|menthe|gingembre|fruit|legume|courge|potiron|navet|celeri|artichaut|asperge|figue|prune|grenade|litchi|herbes'],
  ['Courses/Épicerie', 'pates|pate |spaghetti|penne|coquillette|riz|semoule|quinoa|lentille|pois chiche|farine|sucre|sel |poivre|huile|vinaigre|moutarde|mayo|ketchup|sauce|bouillon|soupe|conserve|mais |miel|confiture|cereale|muesli|flocon|epice|levure|compote|nouille|curry|olive|cornichon|bouil|puree|gnocchi|ravioli|tapioca|lait coco'],
  ['Loisirs/Livres', 'livre|roman|manga|bd |magazine|tome'], ['Vêtements/Chaussures', 'chaussure|basket|bottine|bottes|sandale|escarpin'], ['Vêtements/Lingerie', 'culotte|soutien|collant|chaussette|slip|boxer|string|brassiere'], ['Vêtements/Bijoux', 'collier|bracelet|boucle|bague'], ['Vêtements/Robe', 'robe'], ['Vêtements/Bas', 'jean|jupe|pantalon|short|legging|jogging'], ['Vêtements/Veste', 'veste|manteau|gilet|blazer'], ['Vêtements/Haut', 't shirt|tshirt|tee shirt|pull|chemis|debardeur|sweat|top '], ['Vêtements/Habits', 'pyjama'],
  ['Santé/Pharmacie', 'doliprane|ibuprof|spasfon|medic|ordonnance|comprime|gelule|strepsil|sirop toux'], ['Maison/Décoration', 'vase|cadre|coussin|plaid|rideau|plante|fleur|bouquet'], ['Maison/Meubles', 'chaise|table|etagere|meuble|lampe'],
].map(([v, mots]) => [v, new RegExp(` (${mots})`)]);
// Où va cet article : ce que j'ai déjà corrigé, sinon le rayon deviné, sinon le magasin
export function categorieMagasin(magasin) { const m = plat(magasin), s = SOUS_MAGASIN.find(([r]) => r.test(m)); return s ? s[1] : categorieDuLibelle(magasin) + '/'; }
export function classer(nom, magasin = '', regles = {}) {
  const n = plat(nom); if (regles[n]) return regles[n];
  const base = categorieMagasin(magasin), [cat] = couper(base), v = RAYONS.find(([, r]) => r.test(` ${n} `))?.[0];
  return v && (['Courses', 'Maison', 'Autre'].includes(cat) || couper(v)[0] === cat) ? v : base;
}

// ---------- Comprendre le texte ----------
const PRIX = /([-−–]\s?)?(?<![\d.,])(\d{1,4})\s?[.,]\s?(\d{2})(?![\d%]|\s?%)(\s?-)?/g;
const FIN = /(?:€|eur|e)?\s*[a-z0-9*]{0,2}\s*$/i;   // après le prix : €, code de TVA
const prixDe = (l) => [...l.matchAll(PRIX)].map((m) => ({ v: (m[1] || m[4] ? -1 : 1) * Number(`${m[2]}.${m[3]}`), i: m.index, f: m.index + m[0].length }));
const HORS = /( |^)(tva|t v a|ht|tel|telephone|siret|siren|naf|rcs|www|http|merci|bienvenue|caisse|caissier|hotesse|ticket|facture|rendu|monnaie|especes|carte bancaire|cb|visa|mastercard|cheque|solde|points?|fidelite|cagnott\w*|economi\w*|dont|nombre|nb|avoir|sans contact|debit|credit|taux|horaires?|ouvert|autorisation|transaction|emv|aid|tickets? restaurant)( |$)/;
const TOTAL = /( |^)(total|a payer|net a payer|montant du|montant ttc|montant reel|total ttc)( |$)/, PAS_TOTAL = /sous total|total (ht|tva|remise|eco|article|avantage|points)|s total/, REMISE = /remise|reduc|promo|rabais|bon d achat|coupon|immediate/, PAYE = /( |^)(cb|carte|visa|mastercard|especes|paiement|regle)( |$)/;
const QUANTITE = /^\s*\(?\s*\d+(?:[.,]\d+)?\s*(?:kg|g|l|pcs?|u)?\s*[x×*]\s*\d+\s?[.,]\s?\d{2}/i;
const propre = (t) => { const x = t.replace(/^[\s*#>|.:;_'"~-]+/, '').replace(/^\d{5,}\s+/, '').replace(/^\d{1,2}\s*[x×]\s+(?=\p{L})/iu, '').replace(/\d+(?:[.,]\d+)?\s*[x×*]\s*$/i, '').replace(/[\s*#|.:;_'"~€=-]+$/, '').replace(/\s+/g, ' ').trim(); return x === x.toUpperCase() ? x.charAt(0) + x.slice(1).toLowerCase() : x; };
const lettres = (t) => (t.match(/\p{L}/gu) ?? []).length;
const MOIS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
function dateDuTicket(texte, aujourdhui) {
  const l = [...texte.matchAll(/(?<!\d)(\d{1,2})\s?[/.\-]\s?(\d{1,2})\s?[/.\-]\s?(20\d{2}|\d{2})(?!\d)/g)].map((m) => [m[3], m[2], m[1]]);
  for (const m of texte.matchAll(/(?<!\d)(\d{2})[^\d\n]{0,3}(\d{2})[^\d\n]{0,3}(20\d{2})(?!\d)/g)) l.push([m[3], m[2], m[1]]);   // tirets mal lus
  for (const m of plat(texte).matchAll(/(?:^| )(\d{1,2}) (janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]* (20\d{2})/g)) l.push([m[3], MOIS.indexOf(m[2]) + 1, m[1]]);
  const an = Number(aujourdhui.slice(0, 4));
  for (const [a, m, j] of l) { const y = Number(a) < 100 ? 2000 + Number(a) : Number(a), d = `${y}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`; if (m >= 1 && m <= 12 && j >= 1 && j <= 31 && y >= an - 3 && d <= aujourdhui) return d; }
  return null;
}
// { magasin, date, total, articles: [{ nom, prix }], ecart } ; ecart : ce que les articles lus n'expliquent pas
export function analyserTicket(texte, aujourdhui) {
  const lignes = String(texte).split(/\r?\n/).map((l) => l.replace(/[|]/g, ' ').replace(/(\d)\s*[oO](?=\d|\b)/g, '$10').replace(/(?<=[.,]\s?)[oO](\d)/g, '0$1').trim()).filter(Boolean);
  const net = (l) => plat(l).replace(/\bt[o0]t[a4][l1i]\b/g, 'total'), articles = []; let total = null, solide = false, paye = null, fini = false, attente = '', dernierTotal = -9;
  lignes.forEach((l, i) => {
    const t = net(l), prix = prixDe(l), bout = prix.at(-1) && FIN.test(l.slice(prix.at(-1).f)) && l.slice(prix.at(-1).f).trim().length <= 6 ? prix.at(-1) : null;
    if (PAS_TOTAL.test(t)) { fini = true; attente = ''; return; }
    if (TOTAL.test(t)) { fini = true; dernierTotal = i; const sur = /payer|montant (du|reel)/.test(t); if (bout && bout.v > 0 && (total === null || (sur && !solide))) { total = bout.v; solide = sur; } return; }
    if (total === null && i - dernierTotal === 1 && bout && lettres(l.slice(0, bout.i)) < 4) { total = bout.v; return; }
    if (PAYE.test(t) && bout && bout.v > 0) paye ??= bout.v;
    if (fini) return;
    const nom = bout ? propre(l.slice(0, prix.length > 1 && /[x×*]\s*$/.test(l.slice(0, prix.at(-2).i)) ? prix.at(-2).i : bout.i)) : '';
    if (QUANTITE.test(l) || (bout && lettres(nom) < 3 && /[x×*]/.test(l))) {   // « 2 x 1,50 3,00 » : le détail de la ligne du dessus
      const q = l.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|g|l|pcs?|u)?\s*[x×*]\s*(\d+\s?[.,]\s?\d{2})/i);
      if (attente && q) { articles.push({ nom: propre(attente), prix: prix.length > 1 ? prix.at(-1).v : rond(nombre(q[1]) * nombre(q[2])) }); attente = ''; }
      return;
    }
    if (HORS.test(t) || /\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{1,2}[:h]\d{2}/.test(l)) { attente = ''; return; }
    if (!bout) { attente = lettres(l) >= 3 ? l : ''; return; }
    if (bout.v < 0 || REMISE.test(t)) { const d = articles.at(-1); if (d) d.remise = rond((d.remise ?? 0) + Math.abs(bout.v)); return; }
    if (lettres(nom) >= 2 && bout.v > 0) articles.push({ nom, prix: bout.v }); else if (attente && bout.v > 0) articles.push({ nom: propre(attente), prix: bout.v });
    attente = '';
  });
  if (total === null) total = paye;
  // les remises : enlevées si le ticket tombe plus juste avec elles
  const somme = (r) => rond(articles.reduce((t, a) => t + a.prix - (r ? a.remise ?? 0 : 0), 0)), avec = total === null || Math.abs(total - somme(true)) <= Math.abs(total - somme(false));
  const l = articles.map((a) => ({ nom: a.nom, prix: avec && a.remise && a.remise <= a.prix ? rond(a.prix - a.remise) : a.prix })).filter((a) => a.prix > 0), lu = rond(l.reduce((t, a) => t + a.prix, 0));
  const tete = lignes.slice(0, 8), connue = ENSEIGNES.find((e) => lignes.some((x, i) => (i < 8 || i > lignes.length - 6) && e.r.test(plat(x))));
  const magasin = connue?.nom ?? propre(tete.find((x) => lettres(x) >= 4 && lettres(x) >= x.length * 0.6 && !prixDe(x).length && !HORS.test(plat(x)) && !/( |^)(rue|avenue|boulevard|place|cedex)( |$)/.test(plat(x))) ?? '').slice(0, 40);
  if (total === null) total = lu;
  return { magasin, date: dateDuTicket(texte, aujourdhui), total, articles: l, ecart: rond(total - lu) };
}

// ---------- Lire la photo ----------
// Gris, puis chaque point comparé à la clarté autour de lui : les ombres et le papier froissé disparaissent
export async function preparerImage(fichier, inverse = false) {   // inverse : écriture claire sur fond foncé (flacons de parfum)
  const im = await createImageBitmap(fichier, { imageOrientation: 'from-image' }), long = Math.max(im.width, im.height), e = Math.min(2.5, 2600 / long, Math.max(1, 1400 / im.width)), L = Math.round(im.width * e), H = Math.round(im.height * e);
  const c = document.createElement('canvas'); c.width = L; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, L, H); im.close?.();
  const px = g.getImageData(0, 0, L, H), d = px.data, gris = new Uint8Array(L * H), W = L + 1, S = new Float64Array(W * (H + 1)), r = Math.max(12, Math.round(L / 40));
  for (let y = 0, k = 0; y < H; y++) { let s = 0; for (let x = 0; x < L; x++, k++) { gris[k] = (d[k * 4] * 77 + d[k * 4 + 1] * 150 + d[k * 4 + 2] * 29) >> 8; if (inverse) gris[k] = 255 - gris[k]; s += gris[k]; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + s; } }
  for (let y = 0, k = 0; y < H; y++) { const a = Math.max(0, y - r), b = Math.min(H, y + r + 1); for (let x = 0; x < L; x++, k++) { const u = Math.max(0, x - r), v = Math.min(L, x + r + 1), moy = (S[b * W + v] - S[a * W + v] - S[b * W + u] + S[a * W + u]) / ((b - a) * (v - u)); d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = Math.max(0, Math.min(255, (gris[k] / (moy || 1) - 0.55) * 700)); d[k * 4 + 3] = 255; } }
  g.putImageData(px, 0, 0); return c;
}
let lecteur = null, suivre = () => {};
async function preparerLecteur(mode, avance) {
  suivre = avance; const T = (await import('./ocr/tesseract.esm.min.js')).default, base = new URL('./ocr/', import.meta.url).href;
  lecteur ??= T.createWorker('fra', 1, { workerPath: base + 'worker.min.js', workerBlobURL: false, corePath: base + 'tesseract-core-simd-lstm.wasm.js', langPath: base.replace(/\/$/, ''), cacheMethod: 'none', logger: (m) => { if (m.status === 'recognizing text') suivre(m.progress); } }).catch((e) => { lecteur = null; throw e; });
  const w = await lecteur; await w.setParameters({ tessedit_pageseg_mode: mode, preserve_interword_spaces: '1' }); return w;
}
const lireTexte = async (image, mode, avance) => (await (await preparerLecteur(mode, avance)).recognize(image)).data.text;
// les lignes avec leur place, leur taille et leur confiance (flacons de parfum)
export const lireLignes = async (image, mode) => { const r = (await (await preparerLecteur(mode, () => {})).recognize(image, {}, { blocks: true })).data; return (r.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)); };
export async function lireTicket(fichier, avance = () => {}) {
  const image = await preparerImage(fichier); let mieux = null;
  // deux façons de découper la page ; la deuxième seulement si le compte n'y est pas
  for (const [i, mode] of ['6', '4'].entries()) { const r = analyserTicket(await lireTexte(image, mode, (p) => avance((i + p) / 2)), auj()); if (!mieux || (r.articles.length && Math.abs(r.ecart) < Math.abs(mieux.ecart)) || !mieux.articles.length) mieux = r; if (mieux.articles.length && Math.abs(mieux.ecart) < 0.005) break; }
  return mieux;
}

// ---------- Vérifier, puis enregistrer ----------
// Les articles rangés par sous-catégorie. Une remise ou un reste négatif s'enlève du plus gros groupe : le total est toujours celui du ticket.
export function grouper(articles) {
  const m = new Map(); for (const a of articles) { const g = m.get(a.ou) ?? { ou: a.ou, montant: 0, articles: [] }; g.montant = rond(g.montant + a.prix); g.articles.push({ nom: a.nom, prix: a.prix }); m.set(a.ou, g); }
  const l = [...m.values()].sort((a, b) => b.montant - a.montant); while (l.length > 1 && l.at(-1).montant <= 0) { const n = l.pop(); l[0].montant = rond(l[0].montant + n.montant); l[0].articles.push(...n.articles); l.sort((a, b) => b.montant - a.montant); }
  return l.filter((g) => g.montant > 0);
}
export async function scannerTicket(svg, fichier, apres) {
  const dlg = preparerFenetre('fi-dlg-ticket'); dlg.setAttribute('aria-labelledby', 'fi-ticket-t'); dlg.onclick = dlg.oninput = dlg.onchange = null; let ferme = false; dlg.addEventListener('close', () => { ferme = true; }, { once: true });
  const entete = `<div class="gr-entete"><h1 id="fi-ticket-t">Ticket</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>`;
  dlg.innerHTML = `<div class="gr-form">${entete}<div class="fi-lecture" role="status">${svg('ticket')}<span class="fi-piste"><i class="fi-rempli" style="inline-size:4%"></i></span><span class="sr">Lecture du ticket</span></div></div>`; dlg.showModal();
  let t; try { t = await lireTicket(fichier, (p) => { const b = dlg.querySelector('.fi-lecture .fi-rempli'); if (b) b.style.inlineSize = `${Math.max(4, Math.round(p * 100))}%`; }); } catch (e) { console.warn('Ticket :', e); if (!ferme) dlg.close(); return informer('Ce ticket n’a pas pu être lu'); }
  if (ferme) return;
  const { cats, gens, comptes } = await charger(), regles = cats.regles, connue = cats.deviner;
  const l = t.articles.map((a) => { const ou = connue(classer(a.nom, t.magasin, regles)); return { ...a, ou, devine: ou }; });
  dlg.innerHTML = `<form method="dialog" class="gr-form">${entete}<label class="gr-champ">Magasin<input name="magasin" autocomplete="off" value="${echapper(t.magasin)}"></label>
    <div class="fi-dates"><label class="gr-champ">Date<input name="date" type="date" required value="${t.date ?? auj()}"></label><label class="gr-champ">Total<input name="montant" required inputmode="decimal" autocomplete="off" value="${t.total ? t.total.toFixed(2).replace('.', ',') : ''}"></label></div>
    <ul class="fi-ticket"></ul><div class="gr-actions"><span></span><span></span><button type="button" class="gr-icone gr-icone-discrete" id="fi-article-plus" aria-label="Ajouter un article">${svg('plus')}</button></div>
    ${champCompte(comptes)}${choixPersonne(gens, '', 'Quelqu’un a payé pour moi')}<div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form'), ul = f.querySelector('.fi-ticket'), reste = { nom: 'Non lu', ou: connue(categorieMagasin(t.magasin)), reste: true };
  const ligne = (a, i) => `<li data-i="${i}"${a.reste ? ' class="fi-non-lu"' : ''}>${a.reste ? '<b>Non lu</b>' : `<input data-nom aria-label="Article" autocomplete="off" value="${echapper(a.nom)}">`}${a.reste ? `<b class="fi-reste-prix"></b><span></span>` : `<input data-prix aria-label="Prix" inputmode="decimal" autocomplete="off" value="${a.prix ? a.prix.toFixed(2).replace('.', ',') : ''}"><button type="button" class="gr-icone gr-icone-discrete" data-oter aria-label="Retirer ${echapper(a.nom)}">${svg('fermer')}</button>`}<select data-ou data-liste aria-label="Catégorie">${optionsCategories(cats, a.ou)}</select></li>`;
  const ecart = () => rond(nombre(f.montant.value) - l.reduce((s, a) => s + (nombre(a.prix) || 0), 0));
  const compter = () => { const e = ecart(), li = ul.querySelector('.fi-non-lu'); li.hidden = Math.abs(e) < 0.005; li.querySelector('b').textContent = e < 0 ? 'Remise' : 'Non lu'; li.querySelector('.fi-reste-prix').textContent = euros(e); };
  const dessiner = () => { ul.innerHTML = l.map(ligne).join('') + ligne(reste, 'reste'); compter(); };
  const de = (e) => { const i = e.target.closest('[data-i]')?.dataset.i; return i === undefined ? null : i === 'reste' ? reste : l[i]; };
  ul.oninput = (e) => { const a = de(e); if (!a) return; if ('nom' in e.target.dataset) a.nom = e.target.value; if ('prix' in e.target.dataset) { a.prix = nombre(e.target.value); compter(); } };
  ul.onchange = (e) => { if ('ou' in e.target.dataset) de(e).ou = e.target.value; };
  ul.onclick = (e) => { if (!e.target.closest('[data-oter]')) return; l.splice(l.indexOf(de(e)), 1); dessiner(); };
  f.montant.oninput = compter; f.querySelector('#fi-article-plus').onclick = () => { l.push({ nom: '', prix: 0, ou: reste.ou, devine: reste.ou }); dessiner(); [...ul.querySelectorAll('[data-nom]')].at(-1).focus(); };
  dessiner();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const total = nombre(f.montant.value); if (!(total > 0)) { f.dataset.refus = '1'; informer('Il manque le total'); return; }
    if (sansPortefeuille(f)) return;   // même payé par quelqu'un : ma dépense est déduite de ce portefeuille
    if (f.dataset.fait) return; f.dataset.fait = '1';
    const e = ecart(), tout = l.filter((a) => nombre(a.prix) > 0).map((a) => ({ ...a, nom: a.nom.trim() || 'Article' })); if (Math.abs(e) >= 0.005) tout.push({ nom: e < 0 ? 'Remise' : 'Non lu', prix: e, ou: reste.ou });
    const personne = await personneChoisie(f), ticket = nouvelId(), n = Date.now(), note = f.magasin.value.trim() || 'Ticket';
    const fiches = grouper(tout).map((g, i) => ({ id: nouvelId(), nature: 'depense', montant: g.montant, categorie: couper(g.ou)[0], sous: couper(g.ou)[1], date: f.date.value, heure: maintenant(), sur: f.sur?.value ?? '', note, ticket, articles: g.articles, ...(personne ? { nature: 'dette', sens: 'dois', compte: true, personne } : {}), cree: n + i, modifie: n }));
    for (const d of fiches.slice(1)) await ecrireObjet(d); if (fiches[0]) await enregistrerObjet(fiches[0]);
    await retenir(l.filter((a) => a.ou !== a.devine).map((a) => [a.nom, a.ou]));
    dlg.close(); await apres(); annulable('Ticket ajouté', svg, async () => { for (const d of fiches) await supprimerObjet(d.id); apres(); });
  });
}
