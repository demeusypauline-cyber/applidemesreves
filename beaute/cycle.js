// Beauté › Cycle : calendrier des règles et de l'ovulation (inspiré des applis de suivi des règles).
// Je note les jours de règles, si je le sais le jour d'ovulation, les jours « humhum » (petit cœur), si j'ai pleuré (larme)
// et ma journée, bonne :) ou mauvaise :( ; l'appli calcule mon cycle moyen et prévoit
// les prochaines règles, l'ovulation (14 jours avant les règles suivantes) et la période fertile (5 jours avant, 1 après).
// Une fiche par jour noté (id « cycle-AAAA-MM-JJ », nature « cycle »), rangée avec les objets de la garde-robe :
// synchronisation Drive et sauvegarde communes. Rien n'est envoyé ailleurs.
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const plus = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const moyenne = (l, defaut) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : defaut);

export const joursCycle = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'cycle');

// Calcule les règles (suites de jours notés, un trou d'un jour est accepté), le cycle et la durée moyens
// (6 derniers cycles, entre 15 et 60 jours), puis les prévisions.
export function calculer(jours, fin = aujourdhui()) {
  const regles = jours.filter((j) => j.regles).map((j) => j.date).sort();
  const ovulationsNotees = new Set(jours.filter((j) => j.ovulation).map((j) => j.date));
  const periodes = [];
  for (const d of regles) {
    const der = periodes.at(-1);
    if (der && ecart(der.fin, d) <= 2) der.fin = d; else periodes.push({ debut: d, fin: d });
  }
  const longueurs = periodes.slice(1).map((p, i) => ecart(periodes[i].debut, p.debut)).filter((n) => n >= 15 && n <= 60).slice(-6);
  const cycle = moyenne(longueurs, 28);
  const duree = moyenne(periodes.slice(-6).map((p) => ecart(p.debut, p.fin) + 1), 5);
  const etat = new Map();   // date -> 'regles' | 'prevues' | 'ovulation' | 'ovulation-prevue' | 'fertile'
  const RANG = { fertile: 1, 'ovulation-prevue': 2, prevues: 3, ovulation: 4, regles: 5 };   // ce qui l'emporte sur un même jour
  const marquer = (d, t) => { if ((RANG[etat.get(d)] ?? 0) < RANG[t]) etat.set(d, t); };
  // ovulation et période fertile de chaque cycle (connu ou prévu) : 14 jours avant les règles suivantes, sauf si notée
  const debuts = periodes.map((p) => p.debut);
  const prochaine = debuts.length ? plus(debuts.at(-1), cycle) : null;
  const futurs = [];
  if (prochaine) { let d = prochaine; while (ecart(fin, d) < 0) d = plus(d, cycle); for (let i = 0; i < 3; i++) futurs.push(plus(d, i * cycle)); }
  const suivants = [...debuts.slice(1), ...futurs];
  [...debuts, ...futurs].slice(0, suivants.length).forEach((debut, i) => {
    const suivant = suivants[i];
    const notee = [...ovulationsNotees].find((o) => o > debut && o < suivant);
    const ovu = notee ?? plus(suivant, -14);
    for (let k = -5; k <= 1; k++) marquer(plus(ovu, k), 'fertile');
    if (!notee) marquer(ovu, 'ovulation-prevue');
  });
  for (const d of futurs) for (let k = 0; k < duree; k++) marquer(plus(d, k), 'prevues');
  for (const d of ovulationsNotees) marquer(d, 'ovulation');
  for (const d of regles) marquer(d, 'regles');
  // où j'en suis aujourd'hui
  const enCours = periodes.find((p) => p.debut <= fin && ecart(p.fin, fin) <= 0);
  const dernier = debuts.filter((d) => d <= fin).at(-1);
  const prochainesRegles = futurs.find((d) => d > fin) ?? null;
  const prochaineOvulation = [...etat].filter(([d, t]) => d >= fin && (t === 'ovulation' || t === 'ovulation-prevue')).map(([d]) => d).sort()[0] ?? null;
  return { periodes, cycle, duree, etat, jourDuCycle: dernier ? ecart(dernier, fin) + 1 : null, enCours: !!enCours, prochainesRegles, prochaineOvulation, connus: longueurs.length };
}

export async function afficherCycle(conteneur, svg) {
  let jours = await joursCycle();
  let mois = aujourdhui().slice(0, 7);
  let mode = 'regles';
  conteneur.innerHTML = `
    <div class="gr bt-cycle">
      <section class="gr-tuiles" id="cy-resume"></section>
      <section class="gr-stat">
        <div class="bt-jour">
          <button type="button" class="gr-icone gr-icone-discrete" data-mois="-1" aria-label="Mois précédent">${svg('monter')}</button>
          <h1 id="cy-mois"></h1>
          <button type="button" class="gr-icone gr-icone-discrete" data-mois="1" aria-label="Mois suivant">${svg('monter')}</button>
        </div>
        <div class="cy-grille" role="grid" aria-labelledby="cy-mois"><div class="cy-entete" role="row">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => `<span role="columnheader">${j}</span>`).join('')}</div><div id="cy-jours" class="cy-jours"></div></div>
        <div class="cy-mode" role="group" aria-label="Noter">
          <button type="button" class="gr-puce" data-mode="regles" aria-pressed="true"><i class="cy-pastille" data-t="regles"></i>Règles</button>
          <button type="button" class="gr-puce" data-mode="ovulation" aria-pressed="false"><i class="cy-pastille" data-t="ovulation"></i>Ovulation</button>
          <button type="button" class="gr-puce" data-mode="humhum" aria-pressed="false" aria-label="Humhum"><i class="cy-coeur" aria-hidden="true">♥</i></button>
          <button type="button" class="gr-puce" data-mode="pleure" aria-pressed="false"><span class="cy-larme">${svg('larme')}</span>Pleuré</button>
          <button type="button" class="gr-puce cy-humeur" data-mode="bonne" aria-pressed="false" aria-label="Bonne journée">:)</button>
          <button type="button" class="gr-puce cy-humeur" data-mode="mauvaise" aria-pressed="false" aria-label="Mauvaise journée">:(</button>
        </div>
        <div class="cy-legende"><span><i class="cy-pastille" data-t="prevues"></i>Prévues</span><span><i class="cy-pastille" data-t="fertile"></i>Fertile</span><span><i class="cy-pastille" data-t="ovulation-prevue"></i>Ovulation prévue</span></div>
        <div class="cy-import">
          <label class="gr-pilule gr-pilule-claire"><span>Importer mon ancien calendrier</span><input id="cy-import-fichier" type="file" accept=".json,application/json" hidden></label>
          <p class="gr-message" id="cy-import-message" role="status"></p>
        </div>
      </section>
    </div>`;
  const ecran = conteneur.querySelector('.gr');

  function dessiner() {
    const c = calculer(jours);
    const auj = aujourdhui();
    const parDate = new Map(jours.map((x) => [x.date, x]));
    const tuile = (nom, valeur, sous, teinte, icone) => `<div class="gr-tuile gr-tuile-teinte" style="--t:${teinte}"><span class="gr-tuile-icone">${svg(icone)}</span><h2>${nom}</h2><b>${valeur}</b>${sous ? `<span>${sous}</span>` : ''}</div>`;
    const dans = (d) => { const n = ecart(auj, d); return n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} j`; };
    ecran.querySelector('#cy-resume').innerHTML = c.periodes.length ? [
      tuile(c.enCours ? 'Règles' : 'Prochaines règles', c.enCours ? `Jour ${c.jourDuCycle}` : c.prochainesRegles ? dans(c.prochainesRegles) : '—', c.enCours ? '' : c.prochainesRegles ? dateCourte(c.prochainesRegles) : '', 'var(--rose-sphere)', 'jour'),
      tuile('Ovulation', c.prochaineOvulation ? dans(c.prochaineOvulation) : '—', c.prochaineOvulation ? dateCourte(c.prochaineOvulation) : '', 'var(--rose-doux)', 'cible'),
      tuile('Cycle', `${c.cycle} j`, `règles ${c.duree} j`, 'var(--rose-doux)', 'routines'),
    ].join('') : '';
    const [a, m] = mois.split('-').map(Number);
    ecran.querySelector('#cy-mois').textContent = new Date(a, m - 1, 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const premier = `${mois}-01`;
    const decalage = (new Date(premier + 'T12:00:00').getDay() + 6) % 7;
    const nb = new Date(a, m, 0).getDate();
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span class="cy-vide"></span>');
    for (let j = 1; j <= nb; j++) {
      const d = plus(premier, j - 1);
      const t = c.etat.get(d) ?? '';
      const nom = { regles: 'règles', prevues: 'règles prévues', ovulation: 'ovulation', 'ovulation-prevue': 'ovulation prévue', fertile: 'période fertile' }[t];
      const x = parDate.get(d) ?? {};
      const marques = [x.humhum && '<i class="cy-coeur">♥</i>', x.pleure && `<i class="cy-larme">${svg('larme')}</i>`, x.humeur && `<i class="cy-h" data-humeur="${x.humeur}">${x.humeur === 'bonne' ? ':)' : ':('}</i>`].filter(Boolean);
      const dits = [nom, x.humhum && 'humhum', x.pleure && 'pleuré', x.humeur && (x.humeur === 'bonne' ? 'bonne journée' : 'mauvaise journée')].filter(Boolean);
      cases.push(`<button type="button" class="cy-jour" data-date="${d}" data-t="${t}" ${x.humhum ? 'data-h' : ''} ${d === auj ? 'aria-current="date"' : ''} aria-label="${dateCourte(d)}${dits.length ? ', ' + dits.join(', ') : ''}">${j}${marques.length ? `<span class="cy-marques" aria-hidden="true">${marques.join('')}</span>` : ''}</button>`);
    }
    ecran.querySelector('#cy-jours').innerHTML = cases.join('');
    ecran.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }

  async function basculer(date) {
    const j = jours.find((x) => x.date === date) ?? { id: 'cycle-' + date, nature: 'cycle', date, regles: false, ovulation: false, humhum: false, cree: Date.now() };
    // :) et :( : une seule humeur par jour ; toucher à nouveau la retire
    const n = mode === 'bonne' || mode === 'mauvaise' ? { ...j, humeur: j.humeur === mode ? null : mode, modifie: Date.now() } : { ...j, [mode]: !j[mode], modifie: Date.now() };
    if (n.regles || n.ovulation || n.humhum || n.pleure || n.humeur) { await enregistrerObjet(n); jours = [...jours.filter((x) => x.id !== n.id), n]; }
    else { await supprimerObjet(n.id); jours = jours.filter((x) => x.id !== n.id); }
    dessiner();
  }

  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mois]');
    if (b) { const [a, m] = mois.split('-').map(Number); const d = new Date(a, m - 1 + Number(b.dataset.mois), 15); mois = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return dessiner(); }
    const md = e.target.closest('[data-mode]'); if (md) { mode = md.dataset.mode; return dessiner(); }
    const j = e.target.closest('.cy-jour'); if (j) basculer(j.dataset.date);
  });
  ecran.querySelector('#cy-import-fichier').addEventListener('change', async (e) => {
    const fichier = e.target.files[0]; e.target.value = '';
    if (!fichier) return;
    const message = ecran.querySelector('#cy-import-message');
    try {
      const donnees = JSON.parse(await fichier.text());
      if (donnees.format === 'garde-robe-1' && Array.isArray(donnees.objets)) {
        donnees.jours = donnees.objets.filter((o) => o && o.nature === 'cycle').map((o) => ({ date: o.date, regles: o.regles, humhum: o.humhum }));
      } else if (donnees.format !== 'cycle-import-1' || !Array.isArray(donnees.jours)) throw new Error('Fichier de calendrier non reconnu.');
      const existants = new Map(jours.map((j) => [j.date, j]));
      let ajoutes = 0, enrichis = 0;
      for (const source of donnees.jours) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(source.date) || (!source.regles && !source.humhum)) continue;
        const ancien = existants.get(source.date);
        const nouveau = { id: 'cycle-' + source.date, nature: 'cycle', date: source.date, regles: !!(source.regles || ancien?.regles), ovulation: !!ancien?.ovulation, humhum: !!(source.humhum || ancien?.humhum), pleure: !!ancien?.pleure, humeur: ancien?.humeur ?? null, cree: ancien?.cree ?? Date.now(), modifie: Date.now() };
        if (!ancien || nouveau.regles !== !!ancien.regles || nouveau.humhum !== !!ancien.humhum) {
          await enregistrerObjet(nouveau);
          existants.set(source.date, nouveau);
          if (ancien) enrichis++; else ajoutes++;
        }
      }
      jours = [...existants.values()].sort((a, b) => a.date.localeCompare(b.date));
      dessiner();
      message.textContent = ajoutes + enrichis ? (ajoutes + enrichis) + ' journées importées ou complétées.' : 'Aucune nouvelle donnée à importer.';
    } catch (err) { message.textContent = err.message || 'Import impossible.'; }
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); jours = await joursCycle(); dessiner(); };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}
