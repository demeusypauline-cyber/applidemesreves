// Finances : lire un relevé de banque (.csv). Tout reste sur l'appareil. Fonctions pures, testées avec un relevé inventé.
const sans = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MOTS = [['Courses', /carrefour|leclerc|lidl|auchan|intermarche|monoprix|casino|franprix|aldi|super u|hyper u|biocoop|picard|boulang/], ['Sorties', /restaurant|resto|bar |cafe|burger|pizz|mcdo|kfc|sushi|cinema|ugc|pathe|deliveroo|uber ?eats/], ['Transport', /sncf|ratp|metro|bus |uber|bolt|essence|total ?energies|parking|peage|blablacar|velo/],
  ['Santé', /pharma|docteur|medecin|dentiste|opticien|mutuelle|labo/], ['Beauté', /sephora|nocibe|marionnaud|kiko|yves rocher|coiff/], ['Vêtements', /zara|h&m|mango|bershka|intimissimi|calzedonia|vinted|zalando|shein|asos|kiabi|besson/], ['Maison', /ikea|leroy|castorama|maisons du monde|action|gifi/],
  ['Voyages', /airbnb|booking|hotel|ryanair|easyjet|air france|transavia/], ['Loisirs', /fnac|cultura|decathlon|steam|livre|librairie|spotify|netflix/]];
export const categorieDuLibelle = (t) => MOTS.find(([, r]) => r.test(sans(t)))?.[0] ?? 'Autre';

// Une ligne de CSV, guillemets compris (« a;"b;c";d »)
function couper(ligne, sep) {
  const l = []; let c = '', dans = false;
  for (let i = 0; i < ligne.length; i++) { const x = ligne[i]; if (x === '"') { if (dans && ligne[i + 1] === '"') { c += '"'; i++; } else dans = !dans; } else if (x === sep && !dans) { l.push(c.trim()); c = ''; } else c += x; }
  return [...l, c.trim()];
}
const montantDe = (t) => { let s = String(t ?? '').replace(/[^\d,.\-−+]/g, '').replace('−', '-'); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = parseFloat(s); return Number.isFinite(n) ? n : null; };
const dateDe = (t) => { let m = String(t ?? '').match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; m = String(t ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : null; };

// Les dépenses d'un relevé : [{ date, montant, note, categorie }]. L'argent reçu est laissé de côté.
export function lireReleve(texte) {
  const lignes = String(texte).replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()); if (!lignes.length) return [];
  const sep = [';', '\t', ','].map((s) => [s, lignes.slice(0, 20).reduce((t, l) => t + couper(l, s).length, 0)]).sort((a, b) => b[1] - a[1])[0][0];
  const cases = lignes.map((l) => couper(l, sep)), tete = cases.findIndex((c) => c.some((x) => /^date/.test(sans(x))) && c.some((x) => /montant|debit|amount/.test(sans(x)))); if (tete < 0) return [];
  const noms = cases[tete].map(sans), col = (r) => noms.findIndex((n) => r.test(n)), iDate = col(/^date/), iDebit = col(/debit/), iMontant = col(/montant|amount/), iNote = [/libelle simpl/, /libelle|label|description|intitule|designation/, /nom|tiers/].map(col).find((i) => i >= 0) ?? -1;
  const debitSeul = iDebit >= 0, corps = cases.slice(tete + 1).map((c) => ({ date: dateDe(c[iDate]), n: montantDe(c[debitSeul ? iDebit : iMontant]), note: (c[iNote] ?? '').replace(/\s+/g, ' ') })).filter((x) => x.date && x.n);
  return corps.filter((x) => debitSeul || x.n < 0).map((x) => ({ date: x.date, montant: Math.round(Math.abs(x.n) * 100) / 100, note: x.note.slice(0, 120), categorie: categorieDuLibelle(x.note) }));
}
// Celles que je n'ai pas déjà : même date et même montant comptées autant de fois qu'elles existent (deux cafés le même jour restent deux cafés)
export function nouvellesDepenses(lues, existantes) {
  const cle = (d) => `${d.date}|${Number(String(d.montant).replace(',', '.')).toFixed(2)}`, stock = new Map();
  for (const d of existantes) stock.set(cle(d), (stock.get(cle(d)) ?? 0) + 1);
  return lues.filter((d) => { const n = stock.get(cle(d)) ?? 0; if (n) stock.set(cle(d), n - 1); return !n; });
}
export async function lireFichier(f) { const o = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(o); } catch { return new TextDecoder('windows-1252').decode(o); } }
