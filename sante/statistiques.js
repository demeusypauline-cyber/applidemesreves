// Santé › Agenda : les statistiques s'affichent sous l'agenda, selon le bouton choisi
// (sommeil, humeur, forme ; sinon le cycle). Des cartes de chiffres clés d'abord, puis des graphiques plus détaillés.
// Tout est calculé à partir de ce que je note dans l'agenda ; rien n'est stocké ici. Ce sont mes propres jours, pas un avis médical.
import { dose, TRANCHES, HUMEURS, FORMES, visage, batterie } from './sommeil.js';
import { imc, lireCorps, profilCorps } from './corps.js';
import { calculer } from '../beaute/cycle.js';
import { rappelActif } from './rappel-coucher.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const plus = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const ecartType = (l) => { const m = moy(l); return Math.sqrt(moy(l.map((x) => (x - m) ** 2))); };
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const lettre = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'narrow' });
const minutes = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
// le coucher se compte depuis minuit du jour où la nuit commence (01:00 → 25 h), le lever le lendemain matin
const coucherMin = (h) => { const m = minutes(h); return m < 12 * 60 ? m + 1440 : m; };
const hhmm = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ' h ' + String(x % 60).padStart(2, '0'); };
const hdec = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

const tuile = (nom, valeur, sous, icone, svg) => `<div class="sa-tuile"><span class="sa-ico">${svg(icone)}</span><h3>${nom}</h3><b>${valeur}</b>${sous ? `<small>${sous}</small>` : ''}</div>`;
const carte = (titre, corps, icone, svg) => `<section class="sa-carte"><h2>${icone ? svg(icone) : ''}${titre}</h2>${corps}</section>`;
// état vide : trois points, le message reste pour les lecteurs d'écran (aucune phrase affichée)
const vide = (t) => `<p class="sa-vide" role="status"><svg class="sa-vide-svg" viewBox="0 0 40 8" aria-hidden="true"><circle cx="8" cy="4" r="2.6"/><circle cx="20" cy="4" r="2.6"/><circle cx="32" cy="4" r="2.6"/></svg><span class="sr">${t}</span></p>`;

// courbe lissée en tracé de Bézier (Catmull-Rom) pour la courbe de présence au lit
function lisse(pts) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const bas = Math.max(p1[1], p2[1]), haut = Math.min(p1[1], p2[1]), borne = (y) => Math.min(bas, Math.max(haut, y));   // la courbe ne dépasse jamais ses deux points : pas de bosse au-dessus de 100 % ni sous 0 %
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${borne(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${borne(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
// courbe droite (peu lissée, pour garder la précision) ; les jours sans mesure ne sont pas reliés.
// Sous chaque tronçon : le même dégradé doux que la courbe de présence au lit (couleur de la courbe → transparent, jusqu'à la base).
export function droite(pts, L, H, couleur = 'sa-l1', base = H - 18, lisser = false, paliers = null, sansPoints = false) {
  let d = '', depuis = null; const troncons = []; let cours = [];
  for (const p of pts) { if (p === null) { depuis = null; if (cours.length) troncons.push(cours); cours = []; continue; } d += `${depuis ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`; depuis = p; cours.push(p); }
  if (cours.length) troncons.push(cours);
  const teinte = couleur === 'sa-l2' ? 'var(--sa-l2)' : 'var(--framboise)', id = 'sa-degrade-' + couleur + (paliers ? '-humeur' : '');
  if (lisser) d = troncons.map((t) => lisse(t)).join('');
  const aires = troncons.filter((t) => t.length > 1).map((t) => `<path d="${lisser ? lisse(t) : t.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('')}L${t.at(-1)[0].toFixed(1)},${base}L${t[0][0].toFixed(1)},${base}Z" fill="url(#${id})" stroke="none"/>`).join('');
  return `<defs>${paliers ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${paliers.haut}" x2="0" y2="${paliers.bas}">${paliers.couleurs.map((c, i, t) => `<stop offset="${(i / (t.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>` : `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${teinte}" stop-opacity="1"/><stop offset="1" stop-color="${teinte}" stop-opacity=".45"/></linearGradient>`}</defs>${aires}<path class="sa-ligne ${couleur}" d="${d}"/>${pts.map((p, i) => p && (!sansPoints || (!pts[i - 1] && !pts[i + 1])) ? `<circle class="sa-pt ${couleur}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6"/>` : '').join('')}`;
}

/* ----- Sommeil ----- */
// type de réveil : 'spontane' | 'alarme' (l'ancien « exterieur » compte comme alarme) (anciens choix : true = alarme, false = spontané)
export const typeReveil = (j) => (j.reveil === true ? 'alarme' : j.reveil === false ? 'spontane' : j.reveil || null);
const BESOIN_DEFAUT = 8.5, FENETRE = 30, HORIZON_DETTE = 14, MIN_NUITS = 5, POIDS = 0.1;
const mediane = (l) => { const t = [...l].sort((a, b) => a - b), m = Math.floor(t.length / 2); return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
// médiane pondérée : une nuit de poids 5 compte comme 5 nuits identiques
const medianePonderee = (l) => { const t = [...l].sort((a, b) => a.h - b.h), tot = t.reduce((a, x) => a + x.w, 0); let c = 0; for (let i = 0; i < t.length; i++) { c += t[i].w; if (c > tot / 2) return t[i].h; if (c === tot / 2) return (t[i].h + t[i + 1].h) / 2; } return t.at(-1).h; };
// Besoin estimé, dette théorique et récupération : tout est recalculé jour après jour depuis mes nuits
// (donc toute modification d'horaire met l'historique à jour). Une nuit manquante n'est jamais comptée comme 0 h.
//   écart du jour = besoin − sommeil obtenu ; dette théorique = somme des écarts des 14 derniers jours ; négative, c'est une avance de sommeil
//   (une nuit plus longue que le besoin la réduit) ; ce n'est pas une mesure physiologique exacte.
//   besoin(j) = 0,9 × besoin(j−1) + 0,1 × médiane pondérée par la forme des 30 dernières nuits notées, après répartition de la dette sur les jours de forme faible (ou de l'avance sur les bons jours).
export function suiviBesoin(nuits, auj = aujourdhui(), depart = BESOIN_DEFAUT) {
  const par = new Map(nuits.filter((j) => j.sommeil > 0).map((j) => [j.date, j]));
  const formes = new Map(nuits.filter((j) => j.forme).map((j) => [j.date, j.forme]));
  const dates = [...par.keys()].filter((d) => d <= auj).sort();
  let besoin = depart, nbMed = 0, source = 'defaut';
  const ecarts = [], donnees = [], atteint = new Map();
  let dette = 0;
  if (dates.length) for (let d = dates[0]; d <= auj; d = plus(d, 1)) {
    const j = par.get(d);
    if (j) {
      const avant = Math.max(0, ecarts.filter((e) => e.date > plus(d, -HORIZON_DETTE)).reduce((a, e) => a + e.ecart, 0));
      ecarts.push({ date: d, ecart: besoin - j.sommeil });
      atteint.set(d, j.sommeil >= besoin);
      donnees.push({ date: d, h: j.sommeil, f: j.forme || 3 });
      const w = donnees.slice(-FENETRE).map((e) => ({ ...e }));   // les 30 dernières nuits notées
      if (w.length >= MIN_NUITS) {
        // une seule itération par jour : la dette de la fenêtre (par rapport au besoin de la veille) est répartie à parts égales sur les jours de forme < 3
        // si elle est positive, retirée aux jours de forme > 3 si elle est négative ; puis médiane pondérée par la forme ; le besoin avance de 10 % vers cette médiane
        const D = w.reduce((a, e) => a + (besoin - e.h), 0), cibles = w.filter((e) => (D > 0 ? e.f < 3 : e.f > 3));
        if (cibles.length) cibles.forEach((e) => { e.h = Math.max(0, e.h + D / cibles.length); });   // seule limite : pas de nuit négative
        const cible = medianePonderee(w.map((e) => ({ h: e.h, w: e.f })));
        besoin = (1 - POIDS) * besoin + POIDS * cible; nbMed = w.length; source = 'donnees';
      }
    }
    dette = ecarts.filter((e) => e.date > plus(d, -HORIZON_DETTE)).reduce((a, e) => a + e.ecart, 0);
  }
  // récupération probable : 3 journées de suite à 5/5 de forme, après des nuits qui ont atteint le besoin ; la dette n'est pas remise à zéro
  const fin = formes.has(auj) ? auj : plus(auj, -1), trois = [0, 1, 2].map((i) => plus(fin, -i));
  const recuperation = trois.every((d) => formes.get(d) === 5 && atteint.get(d) === true);
  return { besoin: Math.round(besoin * 100) / 100, source, nbMed, dette: dates.length ? dette : null, recuperation, joursForme5: trois.filter((d) => formes.get(d) === 5).length };
}
export function bilanSommeil(nuits, auj = aujourdhui()) {
  const dans = (n) => nuits.filter((j) => j.date > plus(auj, -n) && j.date <= auj);
  const n30 = dans(30).filter((j) => j.sommeil > 0), h30 = dans(30).filter((j) => j.coucher && j.lever);
  const moyenne = moy(n30.map((j) => j.sommeil));
  const sd = h30.length >= 3 ? (ecartType(h30.map((j) => coucherMin(j.coucher))) + ecartType(h30.map((j) => minutes(j.lever)))) / 2 : null;
  const regularite = sd === null ? null : Math.round(100 * Math.max(0, 1 - sd / 90));
  const suivi = suiviBesoin(nuits, auj), ideale = suivi.besoin;
  const d = dose(nuits.filter((j) => j.sommeil || j.forme));
  const leverMoy = h30.length ? moy(h30.map((j) => minutes(j.lever))) : null;
  const coucherIdeal = leverMoy !== null ? leverMoy + 1440 - ideale * 60 : null;
  return { n30, h30, moyenne, regularite, ideale, source: suivi.source, nbMed: suivi.nbMed, leverMoy, coucherIdeal, dette: suivi.dette, recuperation: suivi.recuperation, joursForme5: suivi.joursForme5, dose: d };
}

function histoSept(nuits, ideale, auj) {
  const jours = Array.from({ length: 7 }, (_, i) => plus(auj, i - 6)), L = 320, H = 150, bas = 22, haut = 18;
  const vals = jours.map((d) => nuits.find((j) => j.date === d)?.sommeil ?? null);
  const max = Math.max(10, Math.ceil(Math.max(...vals.filter(Boolean), ideale ?? 0) + 1)), y = (v) => H - bas - (v / max) * (H - bas - haut), w = (L - 20) / 7;
  return `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Heures dormies ces 7 derniers jours">
    ${ideale ? `<line class="sa-ideal" x1="8" x2="${L - 8}" y1="${y(ideale).toFixed(1)}" y2="${y(ideale).toFixed(1)}"/><text class="sa-axe sa-axe-d" x="${L - 8}" y="${(y(ideale) - 4).toFixed(1)}">idéal ${fr(ideale)} h</text>` : ''}
    ${jours.map((d, i) => { const v = vals[i], x = 10 + i * w + w * 0.15;
      return `${v ? `<rect class="sa-barre" style="fill:${coulNuit(v, ideale)}" x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${(w * 0.7).toFixed(1)}" height="${(H - bas - y(v)).toFixed(1)}" rx="6"/><text class="sa-val" x="${(x + w * 0.35).toFixed(1)}" y="${(H - bas - y(v) < 20 ? y(v) - 4 : y(v) + 14).toFixed(1)}"${H - bas - y(v) < 20 ? '' : ` style="fill:${/framboise|wine/.test(coulNuit(v, ideale)) ? '#fff' : '#000'} !important"`}>${fr(v)}</text>` : `<circle class="sa-vide-pt" cx="${(x + w * 0.35).toFixed(1)}" cy="${H - bas - 3}" r="2"/>`}<text class="sa-axe" x="${(x + w * 0.35).toFixed(1)}" y="${H - 6}">${lettre(d)}</text>`; }).join('')}</svg>`;
}
function dureeLongue(nuits, ideale, auj, nb) {
  const L = 320, H = 150, bas = 20, haut = 14, annee = nb > 100;
  const jours = Array.from({ length: nb }, (_, i) => plus(auj, i - nb + 1));
  let valeurs;   // l'année est résumée par la moyenne de chaque semaine pour tenir sans défilement
  if (annee) { const sem = []; for (let i = 0; i < nb; i += 7) { const l = jours.slice(i, i + 7).map((d) => nuits.find((j) => j.date === d)?.sommeil).filter(Boolean); sem.push(l.length ? moy(l) : null); } valeurs = sem; }
  else valeurs = jours.map((d) => nuits.find((j) => j.date === d)?.sommeil ?? null);
  const pleins = valeurs.filter((v) => v !== null);
  if (pleins.length < 2) return vide('Pas encore assez de nuits notées sur cette période.');
  const max = Math.max(10, Math.ceil(Math.max(...pleins, ideale ?? 0) + 1)), min = Math.max(0, Math.floor(Math.min(...pleins, ideale ?? 99) - 1));
  const x = (i) => 10 + (i / (valeurs.length - 1)) * (L - 20), y = (v) => H - bas - ((v - min) / (max - min)) * (H - bas - haut);
  const pts = valeurs.map((v, i) => (v === null ? null : [x(i), y(v)]));
  return `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Sommeil sur ${annee ? 'l’année' : 'le mois'}">
    <text class="sa-axe sa-axe-g" x="8" y="${haut}">${max} h</text><text class="sa-axe sa-axe-g" x="8" y="${H - bas - 3}">${min} h</text>
    ${ideale ? `<line class="sa-ideal" x1="8" x2="${L - 8}" y1="${y(ideale).toFixed(1)}" y2="${y(ideale).toFixed(1)}"/>` : ''}
    ${droite(pts, L, H, 'sa-l1', H - bas)}
    <text class="sa-axe sa-axe-g" x="10" y="${H - 5}">${dateCourte(jours[0])}</text><text class="sa-axe sa-axe-d" x="${L - 10}" y="${H - 5}">${dateCourte(jours.at(-1))}</text></svg>`;
}
function horairesSemaine(h30) {
  const L = 320, H = 120, haut = 16, bas = 18;
  const jours = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], jourSem = (d) => (new Date(d + 'T12:00:00').getDay() + 6) % 7;
  const par = (f) => jours.map((_, i) => { const l = h30.filter((j) => jourSem(j.date) === i).map(f); return l.length ? moy(l) : null; });
  const dessin = (valeurs, cls, nom) => {
    const pleins = valeurs.filter((v) => v !== null);
    if (pleins.length < 2) return '';
    const mn = Math.min(...pleins) - 20, mx = Math.max(...pleins) + 20, x = (i) => 24 + (i / 6) * (L - 48), y = (v) => H - bas - ((v - mn) / (mx - mn)) * (H - bas - haut);
    const pts = valeurs.map((v, i) => (v === null ? null : [x(i), y(v)]));
    return `<h3 class="sa-sous">${nom}</h3><svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="${nom}">${droite(pts, L, H, cls, H - bas)}
      ${valeurs.map((v, i) => `<text class="sa-axe" x="${x(i)}" y="${H - 4}">${jours[i]}</text>${v === null ? '' : `<text class="sa-val" x="${x(i)}" y="${(y(v) - 7).toFixed(1)}">${hhmm(v).replace(' h ', 'h')}</text>`}`).join('')}</svg>`;
  };
  return dessin(par((j) => coucherMin(j.coucher)), 'sa-l1', 'Coucher') + dessin(par((j) => minutes(j.lever)), 'sa-l2', 'Lever');
}
const COUL_SOMM = ['var(--wine)', 'var(--framboise)', 'var(--rose-doux)', 'var(--blush)', 'var(--jaune-beurre)'];   // du plus court au plus long
const coulNuit = (h, besoin) => { const r = h / (besoin || 8.5); return r >= 1 ? 'var(--jaune-beurre)' : r >= 0.85 ? 'var(--rose-doux)' : r >= 0.7 ? 'var(--framboise)' : 'var(--wine)'; };   // barres des nuits : couleurs bien visibles sur fond blanc
function repartition(nuits, auj) {
  const l = nuits.filter((j) => j.date > plus(auj, -90) && j.date <= auj && j.sommeil > 0);
  if (!l.length) return vide('Note quelques nuits pour voir la répartition.');
  return `<ul class="sa-barres">${TRANCHES.map((t, k) => { const n = l.filter((j) => j.sommeil >= t.min && j.sommeil < t.max).length, p = Math.round((n / l.length) * 100); return `<li><span>${t.nom}</span><span class="sa-piste"><i style="inline-size:${p}%;background:${COUL_SOMM[k] || COUL_SOMM[4]}"></i></span><b>${p} %</b></li>`; }).join('')}</ul>`;
}
// Part des nuits où j'étais couchée à l'instant t (minutes depuis 0 h de la veille du lever : 20 h = 1200, 6 h le lendemain = 1800).
// Un coucher avant midi compte pour la nuit suivante (après minuit) ; un lever est toujours le lendemain du coucher du soir.
export function probaAuLit(nuits, t) {
  if (!nuits.length) return 0;
  // la durée additionne les siestes, mais ici on garde les vrais horaires : la nuit et chaque sieste comptent à leur heure
  const couvre = (x) => { if (!x?.coucher || !x?.lever) return false; const c = coucherMin(x.coucher), v = minutes(x.lever) + (minutes(x.lever) + 1440 > c ? 1440 : 2880); return c <= t && v > t; };
  return nuits.filter((j) => couvre(j) || (j.siestes ?? []).some(couvre)).length / nuits.length;
}
function presenceAuLit(h30) {
  const l = h30.filter((j) => j.coucher && j.lever);
  if (l.length < 3) return vide('Il faut au moins 3 nuits avec coucher et lever pour tracer cette courbe.');
  const L = 320, H = 150, bas = 22, haut = 16, t0 = 20 * 60, t1 = 36 * 60;
  const proba = (t) => probaAuLit(l, t);
  const pts = []; for (let t = t0; t <= t1; t += 15) pts.push([10 + ((t - t0) / (t1 - t0)) * (L - 20), H - bas - proba(t) * (H - bas - haut)]);
  const d = lisse(pts), base = H - bas;
  const heures = [20, 22, 24, 26, 28, 30, 32, 34, 36];
  return `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Probabilité d’être couchée selon l’heure">
    <defs><linearGradient id="sa-degrade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--framboise)" stop-opacity="1"/><stop offset="1" stop-color="var(--rose-doux)" stop-opacity=".45"/></linearGradient></defs>
    <text class="sa-axe sa-axe-g" x="8" y="${haut - 3}">100 %</text><text class="sa-axe sa-axe-g" x="8" y="${base - 3}">0 %</text>
    <path d="${d}L${pts.at(-1)[0].toFixed(1)},${base}L${pts[0][0].toFixed(1)},${base}Z" fill="url(#sa-degrade)"/><path class="sa-ligne sa-l1" d="${d}"/>
    ${heures.map((h) => `<text class="sa-axe" x="${(10 + ((h * 60 - t0) / (t1 - t0)) * (L - 20)).toFixed(1)}" y="${H - 6}">${h % 24}h</text>`).join('')}</svg>`;
}

export function htmlSommeil(nuits, svg, periode = 7) {
  const auj = aujourdhui(), b = bilanSommeil(nuits, auj);
  if (!b.n30.length) return carte('Mon sommeil', vide('Note quelques nuits (coucher et lever) pour voir tes statistiques.'), 'lune', svg);
  const tuiles = [
    tuile('Durée moyenne', b.moyenne ? hdec(b.moyenne) : '—', '30 derniers jours', 'lune', svg),
    tuile('Régularité', b.regularite === null ? '—' : b.regularite + ' %', 'des horaires', 'cible', svg),
    tuile('Besoin de sommeil', hdec(b.ideale), b.source === 'donnees' ? `selon ta forme, ${b.nbMed} nuits` : 'estimation de départ', 'zzz', svg),
    tuile('Coucher idéal', b.coucherIdeal === null ? '—' : hhmm(b.coucherIdeal), b.leverMoy === null ? '' : 'pour se lever à ' + hhmm(b.leverMoy), 'lune', svg).replace(/<\/div>$/, `<button type="button" class="gr-icone gr-icone-discrete sa-rappel" id="sa-rappel" aria-pressed="${rappelActif()}" aria-label="Me prévenir à l’heure du coucher" title="Me prévenir à l’heure du coucher">${svg('cloche')}</button></div>`),
    tuile(b.dette !== null && b.dette < -0.01 ? 'Avance théorique' : 'Dette théorique', b.dette === null ? '—' : b.dette < -0.01 ? '+ ' + hdec(-b.dette) : b.dette > 0.01 ? hdec(b.dette) : '0 h', '14 derniers jours', 'reveil', svg),
  ].join('');
  const sel = [[7, '7 j'], [30, 'Mois'], [365, 'Année']].map(([n, t]) => `<button type="button" class="gr-puce" data-periode="${n}" aria-pressed="${n === periode}">${t}</button>`).join('');
  const aide = '';
  return `<div class="sa-tuiles">${tuiles}</div>${aide}
    ${carte('Temps dormi', `<div class="sa-periode" role="group" aria-label="Période">${sel}</div>${periode === 7 ? histoSept(nuits, b.ideale, auj) : dureeLongue(nuits, b.ideale, auj, periode)}`, 'stats', svg)}
    ${carte('Horaires selon le jour de la semaine', horairesSemaine(b.h30) || vide('Pas assez de nuits avec coucher et lever.'), 'jour', svg)}
    ${carte('Durée des nuits', repartition(nuits, auj), 'stats', svg)}
    ${carte('Couchée selon l’heure', presenceAuLit(b.h30), 'lune', svg)}`;
}

/* ----- Humeur et forme ----- */
// Phase du cycle d'un jour : règles, avant l'ovulation, ovulation (± 1 jour, 14 jours avant les règles suivantes), après l'ovulation.
// Seuls comptent les jours d'un cycle connu (dernière règle notée il y a moins d'un cycle + 7 jours).
// fiabilité de la tendance : on compare les cycles entre eux. Pour chaque cycle, la phase est comparée à la moyenne de ce même cycle
// (une mauvaise semaine isolée ne compte donc qu'une fois). 50 % = du hasard, 100 % = la phase s'écarte pareil à chaque cycle.
const phi = (z) => { const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x), e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return z >= 0 ? 0.5 + e / 2 : 0.5 - e / 2; };
const fiabilite = (ecarts) => {
  if (ecarts.length < 2) return null;   // un seul cycle : impossible de comparer
  const m = moy(ecarts), se = Math.max(0.1, ecartType(ecarts) / Math.sqrt(ecarts.length - 1));
  const df = ecarts.length - 1, tt = Math.abs(m) / se;   // peu de cycles : loi de Student (approchée), plus prudente que la loi normale
  return Math.round(phi((tt * (1 - 1 / (4 * df))) / Math.sqrt(1 + (tt * tt) / (2 * df))) * 100);
};
export const PHASES = [['regles', 'Menstruelle'], ['avant', 'Folliculaire'], ['ovulation', 'Ovulatoire'], ['apres', 'Lutéale']];
export function phaseDuJour(date, periodes, cycle) {
  const p = [...periodes].reverse().find((x) => x.debut <= date); if (!p) return null;
  const n = Math.round((new Date(date + 'T12:00:00') - new Date(p.debut + 'T12:00:00')) / 864e5);
  if (n < 0 || n >= cycle + 7) return null;
  if (date <= p.fin) return 'regles';
  const ov = cycle - 14;
  return n < ov - 1 ? 'avant' : n <= ov + 1 ? 'ovulation' : 'apres';
}
// moyenne d'une note (humeur ou forme, de 1 à 5) par phase ; une phase n'est donnée qu'avec au moins 3 jours notés
export function moyenneParPhase(champ, fiches, periodes, cycle) {
  const debuts = periodes.map((p) => p.debut), idCycle = (d) => debuts.filter((x) => x <= d).at(-1);
  const notes = fiches.filter((j) => j[champ] > 0 && idCycle(j.date));
  const parCycle = new Map(); notes.forEach((j) => { const k = idCycle(j.date); if (!parCycle.has(k)) parCycle.set(k, []); parCycle.get(k).push(j); });
  return PHASES.map(([cle, nom]) => {
    const l = notes.filter((j) => phaseDuJour(j.date, periodes, cycle) === cle), v = l.map((j) => j[champ]);
    const ecarts = [];
    for (const jours of parCycle.values()) { const p = jours.filter((j) => phaseDuJour(j.date, periodes, cycle) === cle); if (p.length >= 2) ecarts.push(moy(p.map((j) => j[champ])) - moy(jours.map((j) => j[champ]))); }
    return { cle, nom, n: l.length, moyenne: l.length >= 3 ? moy(v) : null, fiabilite: l.length >= 3 ? fiabilite(ecarts) : null };
  });
}
export function htmlNote(champ, nuits, svg, joursCycle = []) {
  const noms = champ === 'humeur' ? HUMEURS : FORMES, dessin = champ === 'humeur' ? visage : batterie, titre = champ === 'humeur' ? 'Mon humeur' : 'Ma forme', auj = aujourdhui();
  const depuis = (n) => nuits.filter((j) => j[champ] > 0 && j.date > plus(auj, -n) && j.date <= auj);
  const l30 = depuis(30), l7 = depuis(7);
  if (!l30.length) return carte(titre, vide(`Note ${champ === 'humeur' ? 'ton humeur' : 'ta forme'} dans l’agenda pour voir tes statistiques.`), champ === 'humeur' ? 'humeur' : 'sante', svg);
  const m7 = moy(l7.map((j) => j[champ])), m30 = moy(l30.map((j) => j[champ]));
  const vm = (m) => `<span class="sa-moy"><span class="sa-mini">${champ === 'forme' ? batterie(Math.min(5, Math.max(1, Math.round(m))), true) : dessin(Math.min(5, Math.max(1, Math.round(m))))}</span>${fr(m)}</span>`;
  const bons = Math.round((l30.filter((j) => j[champ] >= 4).length / l30.length) * 100);
  const L = 320, H = 110, bas = 16, haut = 10, jours = Array.from({ length: 30 }, (_, i) => plus(auj, i - 29));
  // les jours non notés sont sautés : la courbe relie les points, sauf après plus de 3 jours sans note
  const pts = []; let dernierI = null;
  jours.forEach((d, i) => { const v = nuits.find((j) => j.date === d)?.[champ]; if (!v) return; if (dernierI !== null && i - dernierI > 4) pts.push(null); pts.push([10 + (i / 29) * (L - 20), H - bas - ((v - 1) / 4) * (H - bas - haut)]); dernierI = i; });
  // courbe plus douce : chaque point est mêlé à ses voisins (hors coupures), deux fois
  for (let r = 0; r < 2; r++) { const y = pts.map((p) => p && p[1]); pts.forEach((p, k) => { if (!p) return; const a = pts[k - 1] ? y[k - 1] : y[k], b = pts[k + 1] ? y[k + 1] : y[k]; p[1] = a * 0.25 + y[k] * 0.5 + b * 0.25; }); }
  const bars = [5, 4, 3, 2, 1].map((n) => { const p = Math.round((l30.filter((j) => j[champ] === n).length / l30.length) * 100); return `<li><span class="sa-mini">${dessin(n)}</span><span class="sa-piste"><i style="inline-size:${p}%"></i></span><b>${p} %</b></li>`; }).join('');
  const COUL = { 5: 'var(--jaune-beurre)', 4: 'var(--blush)', 3: 'var(--rose-doux)', 2: 'var(--framboise)', 1: 'var(--wine)' };
  const parNiveau = [5, 4, 3, 2, 1].map((n) => ({ n, p: l30.filter((j) => j[champ] === n).length / l30.length }));
  const barreReg = (nom, l) => `<div class="sa-reg-ligne"><span>${nom}</span><div class="sa-reg-barre">${[1, 2, 3, 4, 5].map((n) => [n, l.filter((j) => j[champ] === n).length]).filter((x) => x[1]).map((x) => `<i style="flex:${x[1]};background:${COUL[x[0]]}"></i>`).join('')}</div></div>`;
  const notes = nuits.filter((j) => j[champ] > 0 && j.date <= auj).map((j) => j.date).sort(), premier = notes[0] && notes[0] < jours[0] ? notes[0] : jours[0], tous = [];
  for (let d = premier; d <= auj && tous.length < 731; d = plus(d, 1)) tous.push(d);
  const parDate = new Map(nuits.filter((j) => j[champ] > 0).map((j) => [j.date, j[champ]]));
  const mois = new Map(); tous.forEach((d) => { const k = d.slice(0, 7); if (!mois.has(k)) mois.set(k, []); mois.get(k).push(d); });
  const regularite = `<div class="sa-reg-defile" role="img" aria-label="Humeur jour après jour, une ligne par mois">${[...mois.values()].reverse().map((l) => `<div class="sa-reg">${'<span class="sa-reg-c" aria-hidden="true"></span>'.repeat(Number(l[0].slice(8)) - 1)}${l.map((d) => { const v = parDate.get(d); return v ? `<span class="sa-reg-c">${dessin(v)}</span>` : '<span class="sa-reg-c sa-reg-vide"></span>'; }).join('')}</div>`).join('')}</div>
    ${barreReg('30 j', l30)}${barreReg('Tout', nuits.filter((j) => j[champ] > 0))}`;
  let plus_ = '';
  if (champ === 'forme') {
    const d = dose(nuits);
    // fiabilité : confiance que la forme de cette tranche s'écarte vraiment de ma forme moyenne (50 % = hasard) ; il faut au moins 2 jours
    const tousF = nuits.filter((j) => j.sommeil > 0 && j.forme >= 1), mF = moy(tousF.map((j) => j.forme));
    const fiaTr = (t) => fiabilite(tousF.filter((j) => j.sommeil >= t.min && j.sommeil < t.max).map((j) => j.forme - mF));
    plus_ = carte('Forme selon la durée de la nuit', `<ul class="sa-barres sa-phases">${d.parTranche.map((t) => `<li class="${d.ideale?.nom === t.nom ? 'sa-ideale' : ''}"><span>${t.nom}</span><span class="sa-piste"><i style="inline-size:${t.forme ? (t.forme / 5) * 100 : 0}%;background:${t.forme ? COUL[Math.min(5, Math.max(1, Math.round(t.forme)))] : 'transparent'}"></i></span><b>${t.forme ? fr(t.forme) : '—'}${(() => { const f = fiaTr(t); return t.forme ? `<small>${f === null ? t.n + ' j' : f + ' %'}</small>` : ''; })()}</b></li>`).join('')}</ul>`, 'lune', svg);
  }
  const c = joursCycle.length ? calculer(joursCycle, auj) : null;
  const phases = champ === 'humeur' && c && c.periodes.length ? moyenneParPhase(champ, nuits, c.periodes, c.cycle) : [];
  // une barre par phase, de la couleur de l'humeur moyenne ; à droite la moyenne et, en %, la fiabilité de la tendance (50 % = du hasard)
  const phasesHtml = phases.some((x) => x.moyenne !== null)
    ? carte(titre + ' selon la phase du cycle', `<ul class="sa-barres sa-phases">${phases.map((x) => `<li><span>${x.nom}</span><span class="sa-piste"><i style="inline-size:${x.moyenne === null ? 0 : (x.moyenne / 5) * 100}%;background:${x.moyenne === null ? 'transparent' : COUL[Math.min(5, Math.max(1, Math.round(x.moyenne)))]}"></i></span><b>${x.moyenne === null ? '—' : fr(x.moyenne)}${x.moyenne === null ? '' : `<small>${x.fiabilite === null ? '1 cycle' : x.fiabilite + ' %'}</small>`}</b></li>`).join('')}</ul>`, 'jour', svg) : '';
  // humeur moyenne les jours où la forme était à tel niveau (au moins 3 jours par niveau)
  let selonForme = '';
  if (champ === 'humeur') {
    const niv = [5, 4, 3, 2, 1].map((n) => { const l = nuits.filter((j) => j.forme === n && j.humeur > 0); return { n, m: l.length >= 3 ? moy(l.map((j) => j.humeur)) : null }; });
    if (niv.some((x) => x.m !== null)) selonForme = carte('Mon humeur selon ma forme', `<ul class="sa-barres sa-phases">${niv.map((x) => `<li><span class="sa-mini">${batterie(x.n)}</span><span class="sa-piste"><i style="inline-size:${x.m === null ? 0 : (x.m / 5) * 100}%;background:${x.m === null ? 'transparent' : COUL[Math.min(5, Math.max(1, Math.round(x.m)))]}"></i></span><b>${x.m === null ? '—' : fr(x.m)}</b></li>`).join('')}</ul>`, 'sante', svg);
  }
  return `<div class="sa-tuiles">${tuile('7 derniers jours', m7 ? vm(m7) : '—', '', champ === 'humeur' ? 'humeur' : 'sante', svg)}${tuile('30 derniers jours', vm(m30), '', 'stats', svg)}${tuile('Bons jours', bons + ' %', 'niveau 4 ou 5', 'coeur', svg)}</div>
    ${carte(titre + ' sur 30 jours', `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="${titre} sur 30 jours">${[1, 2, 3, 4, 5].map((n) => { const yy = (H - bas - ((n - 1) / 4) * (H - bas - haut)).toFixed(1); return `<line class="sa-grad" x1="10" x2="${L - 10}" y1="${yy}" y2="${yy}"/>`; }).join('')}${droite(pts, L, H, 'sa-l1', H - bas, champ === 'humeur', null, champ === 'humeur')}<text class="sa-axe sa-axe-g" x="10" y="${H - 3}">${dateCourte(jours[0])}</text><text class="sa-axe sa-axe-d" x="${L - 10}" y="${H - 3}">${dateCourte(auj)}</text></svg>`, null, svg)}
    ${carte('Répartition', champ === 'humeur' ? regularite : `${barreReg('Tout', nuits.filter((j) => j[champ] > 0))}${barreReg('30 j', l30)}`, null, svg)}${plus_}${phasesHtml}${selonForme}`;
}

/* ----- Cycle et corps ----- */
// moyenne mobile : à chaque pesée, la moyenne de celles des 7 derniers jours
export const moyenneMobile = (pesees, n = 7) => pesees.map((p) => ({ date: p.date, v: moy(pesees.filter((q) => q.date > plus(p.date, -n) && q.date <= p.date).map((q) => q.poids)) }));
// Mon poids sur un an : une pesée = un point, la ligne = la moyenne mobile, la bande = la zone que je vise
function poidsAnnee(pesees, profil, svg) {
  const l = pesees.filter((p) => p.date > plus(aujourdhui(), -365) && p.date <= aujourdhui()); if (l.length < 2) return '';
  const L = 320, H = 150, haut = 14, bas = 20, T = (d) => new Date(d + 'T12:00:00').getTime(), t0 = T(l[0].date), t1 = T(l.at(-1).date), v = [...l.map((p) => p.poids), ...(profil.zoneMin ? [profil.zoneMin, profil.zoneMax] : [])], mn = Math.min(...v), mx = Math.max(...v), pas = mx - mn || 1;
  const X = (d) => 44 + ((T(d) - t0) / ((t1 - t0) || 1)) * (L - 56), Y = (k) => H - bas - ((k - mn) / pas) * (H - bas - haut), p = l.map((x) => x.poids);
  return carte('Mon poids', `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Poids sur un an, de ${fr(Math.min(...p))} à ${fr(Math.max(...p))} kilos">${profil.zoneMin ? `<rect class="sa-zone" x="40" width="${L - 48}" y="${Y(profil.zoneMax).toFixed(1)}" height="${(Y(profil.zoneMin) - Y(profil.zoneMax)).toFixed(1)}" rx="6"/>` : ''}
    ${[...new Set([mn, mx])].map((k) => `<text class="sa-axe sa-axe-g" x="6" y="${(Y(k) + 4).toFixed(1)}">${fr(k)}</text>`).join('')}${l.map((x) => `<circle class="sa-nuage" cx="${X(x.date).toFixed(1)}" cy="${Y(x.poids).toFixed(1)}" r="3.5"/>`).join('')}
    <path class="sa-ligne sa-l1" d="${moyenneMobile(l).map((x, i) => `${i ? 'L' : 'M'}${X(x.date).toFixed(1)},${Y(x.v).toFixed(1)}`).join('')}"/><text class="sa-axe sa-axe-g" x="44" y="${H - 4}">${dateCourte(l[0].date)}</text><text class="sa-axe sa-axe-d" x="${L - 8}" y="${H - 4}">${dateCourte(l.at(-1).date)}</text></svg>
    <ul class="sa-minmax"><li><span>Minimum</span><b>${fr(Math.min(...p))} kg</b></li><li><span>Maximum</span><b>${fr(Math.max(...p))} kg</b></li></ul>`, 'sante', svg);
}
// colonnes des 6 dernières valeurs (cycle ou règles) : la valeur dans la colonne, le mois dessous, une ligne en pointillé derrière pour la moyenne
function colonnes(l, moy, couleur = 'var(--framboise)') {
  const v = l.slice(-60), VIS = 7, N = Math.max(v.length, VIS), L = N * 46, larg = v.length < VIS ? L / v.length : 46, H = 150, bas = 22, haut = 22, mx = Math.max(...v.map((x) => x.n), moy || 0, 1), y = (n) => H - bas - (n / mx) * (H - bas - haut);
  return `<div class="sa-col-defile"><svg class="sa-svg" viewBox="0 0 ${L} ${H}" style="inline-size:${N * 100 / VIS}%" role="img" aria-label="Moyenne ${fr(moy)} jours">${moy ? `<line class="sa-ideal" x1="0" x2="${L}" y1="${y(moy).toFixed(1)}" y2="${y(moy).toFixed(1)}"/>` : ''}${v.map((x, i) => { const cx = larg * i + larg / 2, w = Math.min(34, larg * 0.6); return `<rect x="${(cx - w / 2).toFixed(1)}" y="${y(x.n).toFixed(1)}" width="${w.toFixed(1)}" height="${(H - bas - y(x.n)).toFixed(1)}" rx="8" fill="${couleur}" stroke="none"/><text class="sa-axe" x="${cx.toFixed(1)}" y="${(H - bas - y(x.n) < 24 ? y(x.n) - 6 : y(x.n) + 15).toFixed(1)}" text-anchor="middle" style="font-weight:700${H - bas - y(x.n) < 24 ? '' : `;fill:${/jaune/.test(couleur) ? '#000' : '#fff'} !important`}">${fr(x.n)}</text><text class="sa-axe" x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${dateCourte(x.d).split(' ').slice(-1)[0]}</text>`; }).join('')}</svg></div>`;
}
export async function htmlCycle(jours, svg, partie = 'tout') {
  const auj = aujourdhui(), c = calculer(jours, auj);
  const longueurs = c.cyclesOk.map((x) => x.n);
  const reg = longueurs.length > 1 ? Math.max(...longueurs) - Math.min(...longueurs) : null;
  const cycle = c.periodes.length ? `<div class="sa-tuiles sa-tuiles-cycle">${tuile('Cycle moyen', (c.cycleExact === null ? c.cycle : fr(c.cycleExact)) + ' j', '', 'jour', svg)}${tuile('Règles', (c.dureeExact === null ? c.duree : fr(c.dureeExact)) + ' j', 'en moyenne', 'jour', svg)}${tuile('Régularité', reg === null ? '—' : reg + ' j', reg === null ? '' : 'd’écart', 'cible', svg)}</div>
    ${c.tousCycles.length ? carte('Durée du cycle', colonnes(c.tousCycles, c.cycleExact ?? c.cycle, 'var(--jaune-beurre)'), 'jour', svg) : ''}
    ${c.toutesRegles.length ? carte('Durée des règles', colonnes(c.toutesRegles, c.dureeExact ?? c.duree, 'var(--framboise)'), 'jour', svg) : ''}`
    : carte('Mon cycle', vide('Note tes règles dans l’agenda pour voir les statistiques de ton cycle.'), 'jour', svg);
  const tout = await lireCorps(), tailleSaisie = profilCorps(tout).taille, taille = tailleSaisie >= 100 && tailleSaisie <= 250 ? tailleSaisie : ([...tout].filter((o) => o.id !== 'corps-profil' && o.taille >= 100 && o.taille <= 250 && o.date).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.taille ?? null);   // une ancienne taille hors 100-250 cm est ignorée
  const pesees = tout.filter((o) => o.id !== 'corps-profil' && o.poids).sort((a, b) => (a.date < b.date ? -1 : 1));
  const X = (p) => p.x ?? new Date(p.date + 'T12:00:00').getTime(), lib = (p, an) => p.lib ?? (an ? new Date(p.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : dateCourte(p.date));
  const courbe = (points, nom, unite) => {
    if (points.length < 2) return vide(`Pas assez de mesures pour tracer ${nom}.`);
    const L = Math.min(3000, Math.max(320, 70 + points.length * 14)), H = 130, my = 18, t0 = X(points[0]), t1 = X(points.at(-1)) || t0 + 1;
    const mn = Math.min(...points.map((p) => p.v)), mx = Math.max(...points.map((p) => p.v)), pas = mx - mn || 1;
    const pts = points.map((p) => [58 + ((X(p) - t0) / ((t1 - t0) || 1)) * (L - 70), H - my - ((p.v - mn) / pas) * (H - 2 * my)]);
    const yv = (v) => H - my - ((v - mn) / pas) * (H - 2 * my), niv = [mn, (mn + mx) / 2, mx];   // graduations grises, comme pour l'humeur
    const k = Math.floor((L - 70) / 110), repères = Array.from({ length: Math.max(0, k - 1) }, (_, i) => { const f = (i + 1) / k, t = t0 + (t1 - t0) * f, x = 58 + f * (L - 70); return `<text class="sa-axe" text-anchor="middle" x="${x.toFixed(1)}" y="${H + 8}">${points[0].x !== undefined ? fr(t, 0) + ' ans' : lib({ date: new Date(t).toISOString().slice(0, 10) }, t1 - t0 > 300 * 864e5)}</text>`; }).join('');
    const axeG = `<svg class="sa-axe-fixe" viewBox="0 0 54 ${H + 14}" aria-hidden="true">${niv.map((v) => `<text class="sa-axe sa-axe-g" x="10" y="${(yv(v) + 4).toFixed(1)}">${fr(v)}${unite ? ' ' + unite : ''}</text>`).join('')}</svg>`;
    return `<div class="sa-courbe">${axeG}<div class="sa-courbe-defile"><svg class="sa-svg" style="inline-size:${L - 54}px" viewBox="54 0 ${L - 54} ${H + 14}" role="img" aria-label="${nom}">${niv.map((v) => `<line class="sa-grad" x1="54" x2="${L - 10}" y1="${yv(v).toFixed(1)}" y2="${yv(v).toFixed(1)}"/>`).join('')}${droite(pts, L, H, 'sa-l1', H - my, true)}<text class="sa-axe sa-axe-g" x="58" y="${H + 8}">${lib(points[0], t1 - t0 > 300 * 864e5)}</text><text class="sa-axe sa-axe-d" x="${L - 10}" y="${H + 8}">${lib(points.at(-1), t1 - t0 > 300 * 864e5)}</text>${repères}</svg></div></div>`;
  };
  const dernier = pesees.at(-1);
  // poids affiché = moyenne des pesées des 10 derniers jours (à défaut, la dernière pesée)
  const recentes = pesees.filter((p) => p.date > plus(aujourdhui(), -10) && p.date <= aujourdhui()), poidsMoyen = recentes.length ? recentes.reduce((a, p) => a + p.poids, 0) / recentes.length : dernier?.poids;
  // évolution sur 30 jours : poids moyen des 10 derniers jours moins celui des 10 jours qui finissaient il y a 30 jours
  const avant30 = pesees.filter((p) => p.date > plus(aujourdhui(), -40) && p.date <= plus(aujourdhui(), -30)), mAvant = avant30.length ? avant30.reduce((a, p) => a + p.poids, 0) / avant30.length : null;
  const dif = mAvant !== null && recentes.length ? Math.round((poidsMoyen - mAvant) * 10) / 10 : null;
  const evolution = dif === null ? '' : tuile('Évolution', (dif > 0 ? '+ ' : dif < 0 ? '− ' : '') + fr(Math.abs(dif)) + ' kg', '30 derniers jours', 'stats', svg);
  const corps = pesees.length ? `<div class="sa-tuiles">${tuile(recentes.length > 1 ? 'Poids moyen · 10 j' : 'Poids', fr(Math.round(poidsMoyen * 10) / 10) + ' kg', '', 'sante', svg)}${taille ? tuile(recentes.length > 1 ? 'IMC · 10 j' : 'IMC', fr(imc(poidsMoyen, taille)), '', 'cible', svg) : ''}${evolution}</div>` : '';
  // selon l'âge : il faut la date de naissance (saisie avec le bouton +)
  const naiss = profilCorps(tout).naissance, age = (d) => (new Date(d + 'T12:00:00') - new Date(naiss + 'T12:00:00')) / (365.25 * 864e5);
  const tailles = [...new Map(tout.filter((o) => o.id !== 'corps-profil' && o.taille >= 30 && o.taille <= 250 && o.date).map((o) => [o.date, o])).values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  const pointAge = (o, v) => ({ x: age(o.date), v, lib: fr(age(o.date), 0) + ' ans' });
  const sansNaissance = !naiss && (pesees.length || tailles.length) ? vide('Ajoute ta date de naissance avec le bouton + pour voir tes courbes.') : '';
  const selonAge = naiss && (pesees.length || tailles.length)
    ? `${pesees.length ? carte('Poids selon l’âge', courbe(pesees.filter((p) => age(p.date) >= 0).map((p) => pointAge(p, p.poids)), 'le poids', 'kg'), 'sante', svg) : ''}${tailles.length ? carte('Taille selon l’âge', courbe(tailles.filter((p) => age(p.date) >= 0).map((p) => pointAge(p, p.taille)), 'la taille', 'cm'), 'sante', svg) : ''}` : '';

  return partie === 'poids' ? ((corps + poidsAnnee(pesees, profilCorps(tout), svg) + selonAge + sansNaissance) || vide('Note ton poids pour voir ta courbe.')) : partie === 'cycle' ? cycle : cycle + corps;
}
