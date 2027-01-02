// Santé ↔ autres sphères : score de la nuit, ce qui va ensemble (sport, sommeil, humeur, habitudes, peau), export pour un médecin.
// Tout est calculé sur l'appareil à partir de mes notes ; ce sont mes propres jours, pas un avis médical.
import { HUMEURS, FORMES } from './sommeil.js';
import { suiviBesoin, typeReveil } from './statistiques.js';
import { joursParSport } from '../sport/index.js';
import { joursComplets } from '../habitudes/auto.js';
import { estRepos, estFait } from '../habitudes/habitudes.js';
import { preparerFenetre, echapper } from '../garde-robe/commun.js';
import { imprimer, telecharger } from '../garde-robe/impression.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const auj = () => iso(new Date());
const plus = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const depuisMidi = (h) => { const [a, b] = h.split(':').map(Number); return (a * 60 + b + 720) % 1440; };

// Score d'une nuit, de 0 à 100 : durée face à mon besoin (60 %), coucher proche de mes 7 nuits d'avant (25 %), réveil naturel (15 %).
// Ce qui n'est pas noté ne compte pas : le reste est ramené sur 100. null sans durée.
export function scoreNuit(nuit, nuits, besoin) {
  if (!nuit || !(nuit.sommeil > 0) || !(besoin > 0)) return null;
  const parts = [['Durée', 60, Math.max(0, Math.min(1, (nuit.sommeil / besoin - 0.4) / 0.6))]];
  const avant = nuits.filter((n) => n.coucher && n.date < nuit.date && n.date >= plus(nuit.date, -7)).map((n) => depuisMidi(n.coucher));
  if (nuit.coucher && avant.length >= 3) parts.push(['Régularité', 25, Math.max(0, 1 - Math.abs(depuisMidi(nuit.coucher) - moy(avant)) / 120)]);
  const r = typeReveil(nuit); if (r) parts.push(['Réveil', 15, r === 'spontane' ? 1 : 0.5]);
  const poids = parts.reduce((t, x) => t + x[1], 0);
  return { score: Math.round(100 * parts.reduce((t, x) => t + x[1] * x[2], 0) / poids), parts: parts.map(([nom, , v]) => ({ nom, part: Math.round(v * 100) })) };
}
export function htmlScore(nuits, svg) {
  const n = [...nuits].filter((x) => x.sommeil > 0 && x.date <= auj()).sort((a, b) => b.date.localeCompare(a.date))[0]; if (!n || n.date < plus(auj(), -2)) return '';
  const s = scoreNuit(n, nuits, suiviBesoin(nuits).besoin), P = 2 * Math.PI * 42;
  return `<section class="sa-carte sa-score"><h2>${svg('lune')}Ma nuit</h2><div class="sa-score-corps"><svg class="ob-anneau" viewBox="0 0 100 100" role="img" aria-label="Score de la nuit : ${s.score} sur 100"><circle class="ob-piste" cx="50" cy="50" r="42"/><circle class="ob-arc" cx="50" cy="50" r="42" stroke-dasharray="${(P * s.score / 100).toFixed(1)} ${P.toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="58" text-anchor="middle">${s.score}</text></svg>
    <ul class="sa-barres">${s.parts.map((x) => `<li><span>${x.nom}</span><span class="sa-piste"><i style="inline-size:${x.part}%"></i></span><b>${x.part} %</b></li>`).join('')}</ul></div></section>`;
}

// Deux groupes de jours comparés : rien n'est montré sans 14 jours au total et 3 jours dans chaque groupe
export function comparer(jours, valeur, groupe) {
  const l = jours.map((j) => [groupe(j), valeur(j)]).filter(([g, v]) => g !== null && v !== null && v !== undefined);
  const oui = l.filter((x) => x[0]).map((x) => x[1]), non = l.filter((x) => !x[0]).map((x) => x[1]);
  return l.length >= 14 && oui.length >= 3 && non.length >= 3 ? { oui: moy(oui), non: moy(non), n: l.length } : null;
}
// Droite de tendance (moindres carrés) d'un nuage de points [x, y] ; null sans variation
export function tendance(pts) {
  const mx = moy(pts.map((p) => p[0])), my = moy(pts.map((p) => p[1])), v = pts.reduce((t, p) => t + (p[0] - mx) ** 2, 0); if (!v) return null;
  const a = pts.reduce((t, p) => t + (p[0] - mx) * (p[1] - my), 0) / v; return { a, b: my - a * mx };
}
const COUL = { 5: 'var(--d-vert-pale)', 4: 'var(--jaune-beurre)', 3: 'var(--rose-doux)', 2: 'var(--framboise)', 1: 'var(--wine)' };
const carte = (titre, icone, corps, svg) => `<section class="sa-carte"><h2>${svg(icone)}${titre}</h2>${corps}</section>`;
const duo = (titre, icone, c, noms, max, svg) => (c ? carte(titre, icone, `<ul class="sa-barres sa-phases">${[[noms[0], c.oui], [noms[1], c.non]].map(([n, v]) => `<li><span>${n}</span><span class="sa-piste"><i style="inline-size:${Math.round(v / (max ?? (Math.max(c.oui, c.non) || 1)) * 100)}%;background:${max === 5 ? COUL[Math.min(5, Math.max(1, Math.round(v)))] : 'var(--framboise)'}"></i></span><b>${fr(v)}</b></li>`).join('')}</ul>`, svg) : '');

export function croisements(vue, objets, svg) {
  const la = objets.filter((o) => !o.supprime), fiches = la.filter((o) => o.nature === 'sante-jour' && o.date <= auj()), sport = new Set([...joursParSport(la).values()].flatMap((s) => [...s])), debutSport = [...sport].sort()[0] ?? '9999';
  if (vue === 'sommeil') {
    const complets = fiches.filter((j) => j.sommeil > 0 && j.forme > 0), L = 320, H = 150; let nuage = '';
    if (complets.length >= 14) {
      const pts = complets.map((j) => [j.sommeil, j.forme]), t = tendance(pts), x0 = Math.floor(Math.min(...pts.map((p) => p[0]))), x1 = Math.ceil(Math.max(...pts.map((p) => p[0]))), X = (h) => 14 + ((h - x0) / Math.max(1, x1 - x0)) * (L - 28), Y = (f) => H - 24 - ((f - 1) / 4) * (H - 40), dans = (f) => Math.min(5, Math.max(1, f));
      nuage = carte('Ma forme et mes nuits', 'zzz', `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Forme selon la durée de la nuit, ${complets.length} jours">${[1, 3, 5].map((f) => `<line class="sa-grad" x1="10" x2="${L - 10}" y1="${Y(f)}" y2="${Y(f)}"/>`).join('')}
        ${pts.map((p) => `<circle class="sa-nuage" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="5"/>`).join('')}${t ? `<line class="sa-ligne sa-l1" x1="${X(x0)}" x2="${X(x1)}" y1="${Y(dans(t.a * x0 + t.b)).toFixed(1)}" y2="${Y(dans(t.a * x1 + t.b)).toFixed(1)}"/>` : ''}
        <text class="sa-axe sa-axe-g" x="10" y="${H - 5}">${x0} h</text><text class="sa-axe sa-axe-d" x="${L - 10}" y="${H - 5}">${x1} h</text></svg>`, svg);
    }
    const besoin = fiches.length ? suiviBesoin(fiches).besoin : 8, parDate = new Map(fiches.map((j) => [j.date, j])), peau = la.filter((o) => o.nature === 'beaute-jour' && (o.peau || o.faits?.length) && parDate.get(o.date)?.sommeil > 0);
    return nuage + duo('Ma forme après le sport', 'sport', comparer(fiches.filter((j) => j.date > debutSport), (j) => j.forme || null, (j) => sport.has(plus(j.date, -1))), ['Sport la veille', 'Sans sport'], 5, svg)
      + duo('Ma peau et mes nuits', 'skincare', comparer(peau, (o) => Object.values(o.peau ?? {}).reduce((t, n) => t + n, 0), (o) => parDate.get(o.date).sommeil >= besoin - 0.5), ['Bonnes nuits', 'Nuits courtes'], null, svg);
  }
  if (vue === 'humeur') {
    const habitudes = la.filter((o) => o.nature === 'habitude'), faits = habitudes.length ? joursComplets(la) : new Map();
    const tenues = (d) => { const l = habitudes.filter((h) => (h.debut ?? '') <= d && !estRepos(h, d)); return l.length ? l.filter((h) => estFait(h, faits, d)).length / l.length >= 0.5 : null; };
    return duo('Mon humeur et le sport', 'sport', comparer(fiches.filter((j) => j.date >= debutSport), (j) => j.humeur || null, (j) => sport.has(j.date)), ['Avec sport', 'Sans sport'], 5, svg)
      + duo('Mon humeur et mes habitudes', 'flamme', comparer(fiches, (j) => j.humeur || null, (j) => tenues(j.date)), ['Tenues', 'Moins tenues'], 5, svg);
  }
  return '';
}

// ---------- Export pour un médecin ----------
// Une ligne par jour noté sur la période ; colonnes vides laissées vides
export function tableauSante(objets, depuis, jusque = auj()) {
  const la = objets.filter((o) => !o.supprime && o.date >= depuis && o.date <= jusque), jours = new Map(), de = (d) => { if (!jours.has(d)) jours.set(d, {}); return jours.get(d); };
  for (const o of la) {
    if (o.nature === 'cycle') Object.assign(de(o.date), { regles: o.regles ? 'oui' : '', douleur: o.mal ? 'oui' : '' });
    if (o.nature === 'sante-jour') Object.assign(de(o.date), { coucher: o.coucher ?? '', lever: o.lever ?? '', sommeil: o.sommeil > 0 ? fr(o.sommeil) : '', humeur: o.humeur ? HUMEURS[o.humeur - 1] : '', forme: o.forme ? FORMES[o.forme - 1] : '' });
    if (o.nature === 'corps' && o.poids) de(o.date).poids = fr(o.poids);
  }
  return [...jours].filter(([, x]) => Object.values(x).some(Boolean)).sort((a, b) => a[0].localeCompare(b[0])).map(([date, x]) => ({ date, ...x }));
}
const COLONNES = [['regles', 'Règles'], ['douleur', 'Douleur'], ['coucher', 'Coucher'], ['lever', 'Lever'], ['sommeil', 'Sommeil (h)'], ['humeur', 'Humeur'], ['forme', 'Forme'], ['poids', 'Poids (kg)']];
const jolie = (d) => d.split('-').reverse().join('/');
const cellule = (t) => { const x = String(t ?? ''); return /[;"\n]/.test(x) ? `"${x.replaceAll('"', '""')}"` : x; };
export const csvSante = (lignes, colonnes = COLONNES.map((c) => c[0])) => '\uFEFF' + [['Date', ...COLONNES.filter((c) => colonnes.includes(c[0])).map((c) => c[1])], ...lignes.map((l) => [jolie(l.date), ...COLONNES.filter((c) => colonnes.includes(c[0])).map((c) => l[c[0]])])].map((l) => l.map(cellule).join(';')).join('\r\n');
const GROUPES = [['Cycle', ['regles', 'douleur']], ['Sommeil', ['coucher', 'lever', 'sommeil']], ['Humeur', ['humeur']], ['Forme', ['forme']], ['Poids', ['poids']]];
export async function ouvrirExport(svg) {
  const { tousLesObjets } = await import('../garde-robe/donnees.js'), objets = await tousLesObjets(), dlg = preparerFenetre('sa-dlg-export'); dlg.setAttribute('aria-labelledby', 'sa-dlg-export-t');
  dlg.innerHTML = `<form class="gr-form"><div class="gr-entete"><h1 id="sa-dlg-export-t">Pour un médecin</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <fieldset class="gr-groupe"><legend>Période</legend><div class="gr-puces">${[[3, '3 mois'], [6, '6 mois'], [12, '1 an']].map(([n, t]) => `<label class="gr-puce"><input type="radio" name="mois" value="${n}"${n === 6 ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <fieldset class="gr-groupe"><legend>Contenu</legend><div class="gr-puces">${GROUPES.map(([n], i) => `<label class="gr-puce"><input type="checkbox" name="quoi" value="${i}" checked><span>${n}</span></label>`).join('')}</div></fieldset>
    <div class="gr-puces sa-export-actions"><button type="button" class="gr-pilule" data-export="pdf">${svg('journal')}<span>PDF</span></button><button type="button" class="gr-pilule" data-export="csv">${svg('exporter')}<span>Tableau</span></button></div></form>`;
  const f = dlg.querySelector('form'); f.addEventListener('submit', (e) => e.preventDefault());
  dlg.querySelectorAll('[data-export]').forEach((b) => { b.onclick = () => {
    const d = new Date(); d.setMonth(d.getMonth() - Number(f.mois.value)); const cles = [...f.querySelectorAll('[name=quoi]:checked')].flatMap((x) => GROUPES[x.value][1]);
    const lignes = tableauSante(objets, iso(d)).filter((l) => cles.some((k) => l[k])); if (!cles.length || !lignes.length) return import('../garde-robe/commun.js').then((m) => m.informer('Rien de noté sur cette période'));
    dlg.close(); if (b.dataset.export === 'csv') return telecharger(`sante-${auj()}.csv`, csvSante(lignes, cles), 'text/csv;charset=utf-8');
    const cols = COLONNES.filter((c) => cles.includes(c[0]));
    imprimer(`sante-${auj()}`, `<h1>Suivi de santé</h1><p>Du ${jolie(iso(d))} au ${jolie(auj())}</p><table><thead><tr><th>Date</th>${cols.map((c) => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${lignes.map((l) => `<tr><td>${jolie(l.date)}</td>${cols.map((c) => `<td>${echapper(l[c[0]] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  }; });
  dlg.showModal();
}
