// Finances : une phrase remplit la fenêtre. « repas macdo avancé par Alix de 11 € » : 11 €, Restaurant, je le dois à Alix. Tout se passe sur l'appareil ; rien n'est enregistré avant la coche.
// comprendre() est pure et testée (tests/phrase.js) : { type: 'depense' | 'dette' | 'rendu' | 'revenu', montant, date, note, categorie, sous, sens, compte, personne }
import { couper, FOURRE_TOUT } from './categories.js';
import { classer } from './ticket.js';

// Du plus précis au plus large : le premier qui convient l'emporte
const MOTS = [['Dépenses fixes/Abonnement', /netflix|spotify|deezer|disney ?\+|\bprime\b|icloud|canal ?\+/], ['Transport/Frais', /contravention|\bamende|\bpv\b/], ['Loisir/Parc d’attraction', /manege|fete foraine|grand (huit|8)\b|walibi|parc asterix|labyrinthe/], ['Loisir/Autres sorties', /karting|laser ?game|escape ?game|trampoline|accrobranche|musee|\bzoo\b/], ['Loisir/Spectacles', /theatre|spectacle|opera\b|one man show|\bbal\b/], ['Loisir/Piscine', /thermes|aquapar[ck]|\bspa\b/],
  ['Manger/Fastfood', /\bmac ?deal|\bmc ?(deal|fl)|domino'?s|subway|\bbk\b|pokawa|tenders|\bnugg|panini|croque|\bbowl/], ['Manger/Resto', /ramen|\bthai|\bviet|creperie|buffet|brasserie|bistro|\bindien|\bchinois|\bjaponais|libanais/], ['Manger/Snacks', /\bglace|crepe|gaufre|churros|beignet|bretzel|donut|reglisse|m&m|bonbon|browni|cookie|gateau|biscuit|chips|petit pain|croissant|pain au choc|muffin|popcorn|mc ?flur/], ['Manger/Boisson', /canette|\bcoca|\bsoda|limonade|\bjus\b|granite|\bfanta|orangina|smoothie|milk ?shake|\bthe\b|chocolat chaud|cappuccino|\blatte\b/],
  ['Maison/Papeterie', /\bstylo|surligneur|cahier|classeur|papeterie|trousse|\bagenda/], ['Beauté & hygiène/Maquillage', /maquillage/], ['Beauté & hygiène/Soin cheveux', /cheveux/], ['Habillement/Haut', /\bblouse|bustier|\bpolo\b|\bbody\b|corset|crop ?top|cardigan|chemis/], ['Habillement/Chaussures', /chaussure|basket|bottine|\bbottes?\b|sandale|escarpin/], ['Habillement/Bijoux', /\bbijou|collier|bracelet|boucles? d.oreille|\bbague/],
  ['Courses/', /\bcourses?\b|supermarche/], ['Manger/Crous', /\bcrous\b|\bizly\b|cantine/], ['Manger/Fastfood', /\bma?c ?do|kebab|tacos|burger|\bkfc|\bquick\b|nugget|fast ?food/], ['Sorties/Restaurant', /repas|dejeuner|diner\b|\bresto|sushi|pizza|uber ?eats|deliveroo|brunch|sandwich|menu\b/], ['Sorties/Bar et café', /\bbar\b|\bcafe|\bverres?\b|\bbieres?\b|cocktail|apero|starbucks|\bboba|bubble tea/], ['Sorties/Cinéma', /\bcine/], ['Sorties/Concert', /concert|festival/],
  ['Transport/Train', /\btrain|sncf|\btgv|\bter\b/], ['Transport/Bus et métro', /\bbus\b|metro|tram\b|ratp|navigo/], ['Transport/Taxi', /taxi|\buber\b|\bbolt\b|\bvtc\b/], ['Transport/Essence', /essence|gasoil|carburant|plein\b/], ['Transport/', /peage|parking|blablacar|covoit/],
  ['Santé/Médecin', /medecin|docteur|dentiste|\bkine|consultation/], ['Santé/Pharmacie', /pharmacie|medicament/], ['Beauté/Coiffeur', /coiff/], ['Cadeaux/', /cadeau/], ['Voyages/Logement', /hotel|airbnb|auberge/], ['Voyages/Trajet', /avion|\bvol\b/], ['Voyages/', /voyage/], ['Loisirs/Livres', /\blivre|roman|\bmanga/], ['Loisir/Piscine', /piscine/], ['Loisir/Bowling', /bowling/], ['Loisir/Patinoire', /patin/], ['Loisir/Arcade', /arcade/], ['Loisir/Parc d’attraction', /parc d.attraction|europa ?park|disney/], ['Habillement/Ongles', /\bongles?\b|manucure/], ['Transport/Vélo', /\bvelo/], ['Dépenses fixes/Téléphone', /forfait|telephone|bouygues|\bsfr\b|\borange\b/], ['Dépenses fixes/Abonnement', /abonnement/], ['Loisirs/Sport', /badminton|\bsport|piscine|\bgym|salle de sport/], ['Loisirs/Jeux', /\bjeux?\b/], ['Maison/Loyer', /loyer/], ['Maison/Énergie', /electricite|\bedf\b|\bgaz\b/], ['Maison/Meubles', /meuble/]];
const NOMBRES = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100 };
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MOIS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
// Sans accent ni majuscule, à longueur égale : une position dans l'un vaut dans l'autre
const base = (t) => t.split('').map((c) => (c === '’' ? "'" : c.normalize('NFD')[0].toLowerCase())).join('');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const PAS_UN_NOM = /^(carte|cb|cheque|virement|especes|liquide|paypal|lydia|wero|internet|telephone|moi|nous|toi|il|elle|on|qui|ils|elles|personne|mois|an|erreur|le|la|les|un|une|emporter|payer|rembourser)$/;

const FAMILLE = /^(mamie|mamy|mami|meme|papi|papy|pepe|maman|papa|tata|tatie|tonton|parrain|marraine)$/, ORGA = /^(caf|apl|crous|banque|etat|impots?|secu|mutuelle|bourse|boulot|travail|patron|patronne|ecole|fac|mairie|assurance)$/;

export function comprendre(texte, { gens = [], cats, auj }) {
  let t = String(texte).normalize('NFC').replace(/\s+/g, ' ').trim(), montant = null, date = null;
  const oter = (r) => { const m = base(t).match(r); if (m) t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim(); return m; };
  // 1. la date
  const il = (n) => { const d = new Date(auj + 'T12:00:00'); d.setDate(d.getDate() - n); return iso(d); }, S = '(?: (?:soir|midi|matin|dernier|apres-midi))?'; let m;
  if (oter(new RegExp(`\\bavant[- ]hier${S}\\b`))) date = il(2); else if (oter(new RegExp(`\\bhier${S}\\b`))) date = il(1); else if (oter(/\b(?:aujourd'hui|ce (?:soir|midi|matin)|cet apres-midi)\b/)) date = il(0);
  else if ((m = oter(/(?:\ble )?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/)) || (m = oter(/(?:\ble )?\b(\d{1,2})(?:er)? (janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]*(?: (20\d{2}))?\b/)) || (m = oter(/\ble (\d{1,2})(?:er)?\b(?! ?(?:€|eur|[.,]\d))/))) {
    const [a, mo] = auj.split('-').map(Number), M = m[2] ? (Number(m[2]) || MOIS.indexOf(m[2]) + 1) : mo, A = m[3] ? Number(m[3]) % 100 + 2000 : a, d = new Date(A, M - 1, Number(m[1]), 12);
    if (iso(d) > auj) { if (!m[2]) d.setMonth(d.getMonth() - 1); else if (!m[3]) d.setFullYear(A - 1); } if (d.getDate() === Number(m[1]) && iso(d) <= auj) date = iso(d);
  } else if ((m = oter(new RegExp(`\\b(${JOURS.join('|')})${S}\\b`)))) date = il((new Date(auj + 'T12:00:00').getDay() - JOURS.indexOf(m[1]) + 7) % 7);
  // 2. le montant
  const DE = "(?:\\b(?:de|pour|a|d') ?)?";
  if ((m = oter(new RegExp(`${DE}(?<![\\d.,])(\\d+) ?(?:€|euros?) ?(\\d{2})(?!\\d)`)))) montant = Number(`${m[1]}.${m[2]}`);
  else if ((m = oter(new RegExp(`${DE}(?<![\\d.,])(\\d{1,3}(?: \\d{3})+|\\d+)(?:[.,](\\d{1,2}))? ?(?:€|(?:euros?|eur|balles|e)\\b)`))) || (m = oter(new RegExp(`${DE}(?<![\\d.,])(\\d+)(?:[.,](\\d{1,2}))?(?![\\d.,]|\\w)(?!.*\\d)`)))) montant = Number(`${m[1].replace(/ /g, '')}.${m[2] ?? 0}`);
  else if ((m = oter(new RegExp(`${DE}\\b(${Object.keys(NOMBRES).join('|')}) euros?\\b`)))) montant = NOMBRES[m[1]];
  oter(/\b(?:(?:paye|regle)e?s? )?(?:par|en) (?:carte(?: bancaire)?|cb|cheque|virement|especes|liquide|paypal)\b/); oter(/\bpour (?:moi|nous)\b/);
  // 3. qui, et dans quel sens
  const s = base(t), noms = gens.flatMap((g) => { const n = base(g.nom), p = n.split(' ')[0]; return n === p ? [[n, g.id]] : [[n, g.id], [p, g.id]]; }).filter(([n]) => n.length > 1).sort((a, b) => b[0].length - a[0].length);
  const lequel = (n) => { const l = [...new Set(noms.filter(([x]) => x === n).map(([, id]) => id))]; return l.length === 1 ? l[0] : ''; };   // deux contacts du même prénom : je ne devine pas
  const majuscule = (x) => x && x[0] !== x[0].toLowerCase(), nouveau = (x) => 'nouveau:' + x.split(' ').map((y) => y[0].toUpperCase() + y.slice(1)).join(' ');
  const apresNom = (i, connu) => { const saut = s.slice(i).match(/^(?:mon |ma |mes )?/)[0].length; i += saut; const k = noms.find(([n]) => s.startsWith(n, i) && !/[a-z0-9-]/.test(s[i + n.length] ?? '')); if (k) return { id: lequel(k[0]), i: i - saut, f: i + k[0].length };
    const [a, b] = t.slice(i).split(' '), x = (a ?? '').replace(/[,.;:!?]+$/, ''); if (connu || !/^\p{L}[\p{L}'’-]+$/u.test(x) || PAS_UN_NOM.test(base(x))) return null; const deux = majuscule(x) && majuscule(b) && x === a && /^\p{L}+$/u.test(b) ? `${x} ${b}` : x; return { id: nouveau(deux), i: i - saut, f: i + deux.length }; };
  const avantNom = (f) => { const k = noms.find(([n]) => s.slice(0, f).endsWith(n) && !/[a-z0-9-]/.test(s[f - n.length - 1] ?? '')); if (k) return { id: lequel(k[0]), i: f - k[0].length, f };
    const l = t.slice(0, f).split(' '), x = l.at(-1), y = l.at(-2); if (!/^\p{L}[\p{L}'’-]+$/u.test(x) || PAS_UN_NOM.test(base(x))) return null; const deux = majuscule(x) && majuscule(y) && /^\p{L}+$/u.test(y) && l.length > 2 ? `${y} ${x}` : x; return { id: nouveau(deux), i: f - deux.length, f }; };
  const PAYE = '(?:avance|paye|regle)(?:e?s?|r)', MOI = "(?:(?:j'ai|je lui ai|je) )?";
  // [phrase, côté du nom, ce que ça veut dire, contact déjà connu exigé]
  const RECU = s.match(/(?:^|\b(?:j'ai|on m'a) )(?:recu|gagne|touche|encaisse|donne|verse|vire|vendu)\b|^(?:salaire|paie|bourse|argent de poche|apl|caf)\b/);
  const regles = [
    [/ (?:qui )?m'a(?:vait)? rembourse\b/, 'avant', { type: 'rendu', sens: 'doit' }], [/\brembourse(?:e?s?)( .*?)? par /, 'apres', { type: 'rendu', sens: 'doit' }], [new RegExp(`${MOI}\\brembourse(?:r|e?s?)( .*?)? a `), 'apres', { type: 'rendu', sens: 'dois' }], [new RegExp(`${MOI}\\brembourse(?:r|e?s?)( )`), 'apres', { type: 'rendu', sens: 'dois' }, true],
    [/ (?:qui )?m'a(?:vait)? offert\b/, 'avant', { type: 'offert' }], [/\boffert(?:e?s?)( .*?)? par /, 'apres', { type: 'offert' }],
    [/ (?:qui )?m'a(?:vait)? prete\b/, 'avant', { sens: 'dois', compte: false }], [/\bprete(?:e?s?)( .*?)? par /, 'apres', { sens: 'dois', compte: false }], [new RegExp(`${MOI}\\bemprunte(?:e?s?)( .*?)? a `), 'apres', { sens: 'dois', compte: false }], [new RegExp(`${MOI}\\bprete(?:e?s?)( .*?)? a `), 'apres', { sens: 'doit' }],
    [new RegExp(` (?:qui )?(?:m'a|m'avait|a|avait|nous a) (?:tout )?${PAYE}\\b`), 'avant', { sens: 'dois' }], [/ me doit\b/, 'avant', { sens: 'doit' }], [new RegExp(`\\b${PAYE}( .*?)? par `), 'apres', { sens: 'dois' }], [/\b(?:je )?dois( .*?)? a /, 'apres', { sens: 'dois' }], [/\b(?:je )?dois( )/, 'apres', { sens: 'dois' }, true],
    [new RegExp(`${MOI}\\bavance(?:e?s?|r)( .*?)? a `), 'apres', { sens: 'doit' }], [new RegExp(`${MOI}\\b${PAYE}( .*?)? pour `), 'apres', { sens: 'doit' }, true],
  ];
  let sens = null, reste = t;
  for (const [r, cote, dit, connu] of regles) { const x = s.match(r); if (!x) continue; const f = x.index + x[0].length, n = cote === 'avant' ? avantNom(x.index) : apresNom(f, connu); if (!n) continue;
    const entre = x[1] ? t.slice(x.index + x[0].indexOf(x[1]), x.index + x[0].indexOf(x[1]) + x[1].length) : ''; reste = `${t.slice(0, cote === 'avant' ? n.i : x.index)} ${entre} ${t.slice(cote === 'avant' ? f : n.f)}`; sens = { type: 'dette', compte: dit.sens === 'dois', ...dit, personne: n.id }; break; }
  if (!sens && !RECU) { const x = s.match(/ m'a (?:donne|offert|verse|vire)\b/); if (x && montant) { sens = { type: 'revenu' }; const n = avantNom(x.index), qui = n?.id && !ORGA.test(s.slice(n.i, n.f)); if (qui) sens.personnes = [n.id]; reste = `${qui ? t.slice(0, n.i).replace(/(?:^|\s)(?:ma|mon|mes)\s*$/i, '') : t.slice(0, x.index)} ${t.slice(x.index + x[0].length)}`; } }
  if (!sens && RECU) {
    sens = { type: 'revenu' };
    // de qui : « de Mamie » à la fin, ou un nom connu en dernier
    const debut = Math.max(s.lastIndexOf(' de '), s.lastIndexOf(' par ')), saut = debut < 0 ? 0 : s.startsWith(' par ', debut) ? 5 : 4, travail = /salaire|paie|bourse|apl|caf|vendu/.test(RECU[0]);
    const a = debut < 0 ? null : apresNom(debut + saut), z = avantNom(s.length), sur = (n) => n?.id && (!n.id.startsWith('nouveau:') || (!travail && FAMILLE.test(base(n.id.slice(8)))));
    const n = a?.f === s.length && (sur(a) || (a.id && !travail && majuscule(t.slice(a.f - a.id.slice(8).length)) && !ORGA.test(base(a.id.slice(8))))) ? { ...a, i: debut } : sur(z) && z.i > RECU.index ? z : null;
    if (n) { sens.personnes = [n.id]; t = t.slice(0, n.i).replace(/(?:^|\s)(?:de |par )?(?:ma|mon|mes)\s*$/i, ''); reste = t; }
    if (!/salaire|paie|bourse|argent|apl|caf|vendu/.test(RECU[0])) reste = t.slice(0, RECU.index) + t.slice(RECU.index + RECU[0].length);
  }
  // 4. le reste dit pour quoi, et donc où le ranger
  let note = reste.replace(/\s+/g, ' ').replace(/^[\s,.;:!?-]+|[\s,;:!?-]+$/g, ''); const FIN = /^(?:(?:j'ai|je lui|c'est|pour|de|du|des|d'|la|le|les|l'|un|une|a|au|aux|en|et|paye|payer|depense|achete|acheter)(?=\s|$)\s*|(?:l'|d'))/, QUEUE = /\s+(?:pour|de|du|a|en|et|le|la|que|qui|c'est)$/;
  for (let x; note && (x = base(note).match(FIN));) note = note.slice(x[0].length); for (let x; (x = base(note).match(QUEUE));) note = note.slice(0, x.index); note = note.trim(); note = note.charAt(0).toUpperCase() + note.slice(1);
  const appris = cats?.regles?.[base(note).replace(/[^a-z0-9&]+/g, ' ').trim()]; let [categorie, sous] = couper(appris ?? MOTS.find(([, r]) => r.test(base(note)))?.[0] ?? classer(note, note, cats?.regles ?? {}));
  if (cats) [categorie, sous] = couper(cats.deviner(`${categorie}/${sous}`));
  if (sens?.type === 'offert' && !note) sens = { type: 'revenu', personnes: [sens.personne].filter(Boolean) };   // « mamie m'a offert 50 € » : de l'argent, pas quelque chose
  if (sens?.type === 'revenu' && !appris) {   // de l'argent reçu n'est jamais une course ou un resto
    const v = /^(?:salaire|paie)\b/.test(base(note)) ? 'Revenu/Salaire' : sens.personnes?.length || /argent de poche/.test(base(note)) ? 'Revenu/Occasionnel' : 'Revenu/'; [categorie, sous] = couper(cats ? cats.deviner(v) : v); }
  return { type: 'depense', montant, date: date ?? auj, note, categorie, sous, ...sens };
}
