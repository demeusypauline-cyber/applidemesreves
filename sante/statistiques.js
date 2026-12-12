// Santé › Statistiques : ma dose de sommeil, mon humeur, mon poids rapporté à ma taille (IMC) dans le temps, et mon cycle.
// Tout est calculé à partir de ce que je note dans l'agenda et dans Corps ; rien n'est stocké ici.
import { tousLesObjets } from '../garde-robe/donnees.js';
import { dose, lireNuits } from './sommeil.js';
import { imc } from './corps.js';
import { calculer, joursCycle } from '../beaute/cycle.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

// courbe en fonction du temps : un point par date, graduations de dates en bas
function courbe(points, nom, unite) {
  if (points.length < 2) return `<p class="st-vide">Pas assez de mesures pour tracer ${nom}.</p>`;
  const L = 320, H = 130, mx = 12, my = 16, t0 = new Date(points[0].date + 'T12:00:00').getTime(), t1 = new Date(points.at(-1).date + 'T12:00:00').getTime() || t0 + 1;
  const min = Math.min(...points.map((p) => p.v)), max = Math.max(...points.map((p) => p.v)), pas = max - min || 1;
  const xy = points.map((p) => [mx + ((new Date(p.date + 'T12:00:00').getTime() - t0) / ((t1 - t0) || 1)) * (L - 2 * mx), H - my - ((p.v - min) / pas) * (H - 2 * my)]);
  return `<svg class="st-courbe" viewBox="0 0 ${L} ${H + 14}" role="img" aria-label="Courbe : ${nom}">
    <polyline fill="none" stroke="var(--framboise)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${xy.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>
    ${xy.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="var(--wine)"/>`).join('')}
    <text x="${mx}" y="12" class="st-axe">${fr(max)} ${unite}</text><text x="${mx}" y="${H - 2}" class="st-axe">${fr(min)} ${unite}</text>
    <text x="${mx}" y="${H + 12}" class="st-axe">${dateCourte(points[0].date)}</text><text x="${L - mx}" y="${H + 12}" text-anchor="end" class="st-axe">${dateCourte(points.at(-1).date)}</text></svg>`;
}

export async function afficherStatistiquesSante(conteneur, svg) {
  const [nuits, tous, jours] = await Promise.all([lireNuits(), tousLesObjets(), joursCycle()]);
  const corps = tous.filter((o) => !o.supprime && o.nature === 'corps');
  const taille = corps.find((o) => o.id === 'corps-profil')?.taille ?? null;
  const pesees = corps.filter((o) => o.id !== 'corps-profil' && o.poids).sort((a, b) => (a.date < b.date ? -1 : 1));
  const auj = iso(new Date());
  const depuis = (l, champ, n) => l.filter((j) => j[champ] > 0 && j.date >= iso(new Date(Date.now() - n * 864e5))).map((j) => j[champ]);

  // sommeil
  const d = dose(nuits.filter((j) => j.sommeil || j.forme || j.coucher || j.lever));
  const m7 = moy(depuis(nuits, 'sommeil', 7)), m30 = moy(depuis(nuits, 'sommeil', 30));
  const barres = d.parTranche.map((t) => `<li class="so-barre${d.ideale?.nom === t.nom ? ' so-ideale' : ''}"><span>${t.nom}</span><span class="so-piste"><i style="inline-size:${t.forme ? (t.forme / 5) * 100 : 0}%"></i></span><span>${t.n ? t.n + ' j' : '—'}</span></li>`).join('');
  const phrase = d.ideale ? `Tu es la plus en forme avec ${d.ideale.nom.toLowerCase()} de sommeil.` : `Encore ${Math.max(0, 10 - d.complets)} jour${10 - d.complets > 1 ? 's' : ''} avec sommeil et forme notés pour trouver ta dose idéale.`;

  // humeur
  const h7 = moy(depuis(nuits, 'humeur', 7)), h30 = moy(depuis(nuits, 'humeur', 30));

  // poids / taille : l'IMC (poids ÷ taille²) donne le poids rapporté à la taille
  const pointsImc = taille ? pesees.map((p) => ({ date: p.date, v: imc(p.poids, taille) })) : [];
  const pointsPoids = pesees.map((p) => ({ date: p.date, v: p.poids }));
  const dernier = pesees.at(-1), premier = pesees[0];

  // cycle
  const c = calculer(jours, auj);
  const longueurs = c.periodes.slice(1).map((p, i) => ecart(c.periodes[i].debut, p.debut));
  const maxL = Math.max(...longueurs, 1);
  const reg = longueurs.length > 1 ? Math.max(...longueurs) - Math.min(...longueurs) : null;

  conteneur.innerHTML = `<div class="gr st">
    <section class="gr-stat so-stats"><h2>${svg('lune')}Ma dose de sommeil</h2>
      <div class="so-moyennes"><span><b>${m7 ? fr(m7) + ' h' : '—'}</b> sur 7 jours</span><span><b>${m30 ? fr(m30) + ' h' : '—'}</b> sur 30 jours</span></div>
      <ul class="so-barres">${barres}</ul><p class="so-phrase" id="so-phrase">${phrase}</p></section>
    <section class="gr-stat"><h2>${svg('humeur')}Mon humeur</h2>
      <div class="so-moyennes"><span><b>${h7 ? fr(h7) + ' / 5' : '—'}</b> sur 7 jours</span><span><b>${h30 ? fr(h30) + ' / 5' : '—'}</b> sur 30 jours</span></div></section>
    <section class="gr-stat" id="st-poids"><h2>${svg('sante')}Mon poids et ma taille</h2>
      ${dernier ? `<div class="so-moyennes"><span><b>${fr(dernier.poids)} kg</b> dernière pesée</span>${taille ? `<span><b>IMC ${fr(imc(dernier.poids, taille))}</b> pour ${fr(taille, 0)} cm</span>` : ''}${premier !== dernier ? `<span><b>${dernier.poids - premier.poids > 0 ? '+' : ''}${fr(dernier.poids - premier.poids)} kg</b> depuis le ${dateCourte(premier.date)}</span>` : ''}</div>` : ''}
      ${taille ? `<h3>IMC (poids ÷ taille²) dans le temps</h3>${courbe(pointsImc, 'l’IMC', '')}` : '<p class="st-vide">Note ta taille dans Corps pour voir ton poids rapporté à ta taille.</p>'}
      <h3>Poids dans le temps</h3>${courbe(pointsPoids, 'le poids', 'kg')}</section>
    <section class="gr-stat" id="st-cycle"><h2>${svg('jour')}Mon cycle</h2>
      ${c.periodes.length ? `<div class="so-moyennes"><span><b>${c.cycle} j</b> cycle moyen</span><span><b>${c.duree} j</b> règles en moyenne</span><span><b>${c.periodes.length}</b> période${c.periodes.length > 1 ? 's' : ''} notée${c.periodes.length > 1 ? 's' : ''}</span>${reg != null ? `<span><b>${reg} j</b> d’écart entre le plus court et le plus long</span>` : ''}</div>
        ${longueurs.length ? `<h3>Longueur des derniers cycles</h3><ul class="so-barres">${longueurs.slice(-8).map((n, i, l) => `<li class="so-barre"><span>${dateCourte(c.periodes[c.periodes.length - l.length + i].debut)}</span><span class="so-piste"><i style="inline-size:${(n / maxL) * 100}%"></i></span><span>${n} j</span></li>`).join('')}</ul>` : ''}`
      : '<p class="st-vide">Note tes règles dans l’agenda pour voir les statistiques de ton cycle.</p>'}</section>
  </div>`;
}
