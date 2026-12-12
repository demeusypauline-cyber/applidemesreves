// Santé › Agenda (ex Beauté › Cycle) : un seul calendrier pour le cycle, l'humeur, la forme et le sommeil. Calendrier des règles et de l'ovulation (inspiré des applis de suivi des règles).
// Je note les jours de règles, si je le sais le jour d'ovulation, les jours « humhum » (petit cœur), si j'ai pleuré (larme)
// et ma journée, bonne :) ou mauvaise :( ; l'appli calcule mon cycle moyen et prévoit
// les prochaines règles, l'ovulation (14 jours avant les règles suivantes) et la période fertile (5 jours avant, 1 après).
// Une fiche par jour noté (id « cycle-AAAA-MM-JJ », nature « cycle »), rangée avec les objets de la garde-robe :
// synchronisation Drive et sauvegarde communes. Rien n'est envoyé ailleurs.
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';
import { reprendreHumeurs, HUMEURS, FORMES, visage, batterie, lireNuits, ouvrirNuit, idNuit } from '../sante/sommeil.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const plus = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const moyenne = (l, defaut) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : defaut);

export const joursCycle = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'cycle');

// Calcule les règles (je note le premier et le dernier jour : tous les jours entre deux jours notés à 9 jours d'écart au plus se remplissent tout seuls), le cycle et la durée moyens
// (6 derniers cycles, entre 15 et 60 jours), puis les prévisions.
export function calculer(jours, fin = aujourdhui()) {
  const regles = jours.filter((j) => j.regles).map((j) => j.date).sort();
  const ovulationsNotees = new Set(jours.filter((j) => j.ovulation).map((j) => j.date));
  const periodes = [];
  for (const d of regles) {
    const der = periodes.at(-1);
    if (der && ecart(der.fin, d) <= 9) der.fin = d; else periodes.push({ debut: d, fin: d });
  }
  const longueurs = periodes.slice(1).map((p, i) => ecart(periodes[i].debut, p.debut)).filter((n) => n >= 15 && n <= 60).slice(-6);
  const cycle = moyenne(longueurs, 28);
  // une règle qui vient de commencer n'est pas finie : sa durée ne compte pas encore dans la moyenne
  // un premier jour commencé le soir ou un dernier jour fini le matin compte pour une demi-journée
  const parDate = new Map(jours.map((j) => [j.date, j]));
  const reel = (p) => ecart(p.debut, p.fin) + 1 - (parDate.get(p.debut)?.moment === 'soir' ? 0.5 : 0) - (parDate.get(p.fin)?.moment === 'matin' && p.fin !== p.debut ? 0.5 : 0);
  const dureeMoy = (l) => moyenne(l.map(reel), 5);
  const derniere = periodes.at(-1);
  const sansEnCours = periodes.slice(0, -1).slice(-6);
  const enDebut = !!derniere && ecart(derniere.debut, fin) >= 0 && ecart(derniere.debut, fin) < Math.max(dureeMoy(sansEnCours), 5) + 2;
  const duree = dureeMoy(enDebut ? sansEnCours : periodes.slice(-6));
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
  // règles en cours : les jours qui suivent ceux que j'ai notés sont prévus (rose clair) jusqu'à la durée habituelle
  // jusqu'à aujourd'hui : mêmes couleurs que les règles notées (pas besoin de les saisir) ; après : prévues
  // dès que plusieurs jours sont notés, le dernier noté est la fin : rien n'est ajouté après, même si la durée habituelle est plus longue
  if (enDebut && derniere.fin === derniere.debut) for (let k = 1; k <= ecart(derniere.debut, fin) || k < duree; k++) { const d = plus(derniere.debut, k); marquer(d, d <= fin ? 'regles' : 'prevues'); }
  for (const d of ovulationsNotees) marquer(d, 'ovulation');
  for (const d of regles) marquer(d, 'regles');
  for (const p of periodes) for (let k = 1; k < ecart(p.debut, p.fin); k++) marquer(plus(p.debut, k), 'regles');
  // où j'en suis aujourd'hui
  const enCours = periodes.find((p) => p.debut <= fin && ecart(p.fin, fin) <= 0);
  const dernier = debuts.filter((d) => d <= fin).at(-1);
  const prochainesRegles = futurs.find((d) => d > fin) ?? null;
  const prochaineOvulation = [...etat].filter(([d, t]) => d >= fin && (t === 'ovulation' || t === 'ovulation-prevue')).map(([d]) => d).sort()[0] ?? null;
  return { periodes, cycle, duree, etat, jourDuCycle: dernier ? ecart(dernier, fin) + 1 : null, enCours: !!enCours || enDebut, prochainesRegles, prochaineOvulation, connus: longueurs.length };
}

export async function afficherCycle(conteneur, svg) {
  await reprendreHumeurs();   // l'humeur est passée dans Santé › Sommeil
  let jours = await joursCycle();
  let fiches = await lireNuits();   // fiches du jour de Santé : humeur, forme, coucher, lever
  let mois = aujourdhui().slice(0, 7);
  let mode = 'regles', choixH = 3, choixF = 3;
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
          <button type="button" class="gr-puce" data-mode="humhum" aria-pressed="false" aria-label="Humhum"><i class="cy-coeur" aria-hidden="true">♥</i></button>
          <button type="button" class="gr-puce" data-mode="pleure" aria-pressed="false" aria-label="Pleuré"><span class="cy-larme">${svg('larme')}</span></button>
          <button type="button" class="gr-puce" data-mode="mal" aria-pressed="false" aria-label="Douleur"><span class="cy-mal">${svg('eclair')}</span></button>
          <button type="button" class="gr-puce" data-mode="humeur" aria-pressed="false" aria-label="Humeur" title="Humeur">${visage(4)}</button>
          <button type="button" class="gr-puce" data-mode="forme" aria-pressed="false" aria-label="Forme" title="Forme">${batterie(4)}</button>
          <button type="button" class="gr-puce" data-mode="sommeil" aria-pressed="false" aria-label="Sommeil : coucher et lever" title="Sommeil">${svg('lune')}</button>
        </div>
        <div class="so-humeurs cy-choix" id="cy-choix" role="group" hidden></div>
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
      const x = parDate.get(d) ?? {}, sj = fiches.find((f) => f.date === d) ?? {};
      const marques = [x.humhum && '<i class="cy-coeur">♥</i>', x.pleure && `<i class="cy-larme">${svg('larme')}</i>`, x.mal && `<i class="cy-mal">${svg('eclair')}</i>`].filter(Boolean);
      const dits = [nom && (t === 'regles' && x.moment === 'soir' ? nom + ' (le soir)' : t === 'regles' && x.moment === 'matin' ? nom + ' (le matin)' : nom), x.humhum && 'humhum', x.pleure && 'pleuré', x.mal && 'douleur', sj.humeur && 'humeur ' + HUMEURS[sj.humeur - 1].toLowerCase(), sj.forme && 'forme ' + FORMES[sj.forme - 1].toLowerCase(), sj.coucher && `couché à ${sj.coucher}`, sj.lever && `levé à ${sj.lever}`].filter(Boolean);
      cases.push(`<button type="button" class="cy-jour" data-date="${d}" data-t="${t}" ${t === 'regles' && x.regles && x.moment ? `data-p="${x.moment}"` : ''} ${x.humhum ? 'data-h' : ''} ${d === auj ? 'aria-current="date"' : ''} aria-label="${dateCourte(d)}${dits.length ? ', ' + dits.join(', ') : ''}">${j}${marques.length ? `<span class="cy-marques" aria-hidden="true">${marques.join('')}</span>` : ''}${sj.humeur ? `<span class="cy-mini cy-mini-h" aria-hidden="true">${visage(sj.humeur)}</span>` : ''}${sj.forme ? `<span class="cy-mini cy-mini-f" aria-hidden="true">${batterie(sj.forme)}</span>` : ''}${sj.sommeil || sj.coucher ? '<i class="cy-lune" aria-hidden="true"></i>' : ''}</button>`);
    }
    ecran.querySelector('#cy-jours').innerHTML = cases.join('');
    ecran.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const choix = ecran.querySelector('#cy-choix');
    choix.hidden = mode !== 'humeur' && mode !== 'forme';
    choix.innerHTML = mode === 'humeur' ? HUMEURS.map((h, i) => `<button type="button" class="so-humeur" data-choix-h="${i + 1}" aria-pressed="${choixH === i + 1}" title="${h}" aria-label="${h}">${visage(i + 1)}</button>`).join('')
      : mode === 'forme' ? FORMES.map((h, i) => `<button type="button" class="so-humeur" data-choix-f="${i + 1}" aria-pressed="${choixF === i + 1}" title="${h}" aria-label="${h}">${batterie(i + 1)}</button>`).join('') : '';
  }

  async function noterSante(date, champ, valeur) {
    const du = fiches.find((j) => j.date === date) ?? {}, t = Date.now();
    const n = { ...du, id: idNuit(date), nature: 'sante-jour', date, cree: du.cree ?? t, modifie: t };
    if (du[champ] === valeur) delete n[champ]; else n[champ] = valeur;   // retoucher le même choix l'efface
    await enregistrerObjet(n); fiches = await lireNuits(); dessiner();
  }

  async function basculer(date) {
    if (mode === 'humeur') return noterSante(date, 'humeur', choixH);
    if (mode === 'forme') return noterSante(date, 'forme', choixF);
    if (mode === 'sommeil') return ouvrirNuit(svg, date, async () => { fiches = await lireNuits(); dessiner(); });
    const j = jours.find((x) => x.date === date) ?? { id: 'cycle-' + date, nature: 'cycle', date, regles: false, ovulation: false, humhum: false, cree: Date.now() };
    // règles : un toucher = le matin, un deuxième = le soir, un troisième = rien (les jours entre le premier et le dernier jour noté se remplissent tout seuls)
    const n = mode === 'regles' && j.regles ? (j.moment === 'soir' ? { ...j, regles: false, moment: null, modifie: Date.now() } : { ...j, moment: 'soir', modifie: Date.now() })
      : mode === 'regles' ? { ...j, regles: true, moment: 'matin', modifie: Date.now() }
      : { ...j, [mode]: !j[mode], modifie: Date.now() };
    if (n.regles || n.ovulation || n.humhum || n.pleure || n.mal) { await enregistrerObjet(n); jours = [...jours.filter((x) => x.id !== n.id), n]; }
    else { await supprimerObjet(n.id); jours = jours.filter((x) => x.id !== n.id); }
    dessiner();
  }

  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mois]');
    if (b) { const [a, m] = mois.split('-').map(Number); const d = new Date(a, m - 1 + Number(b.dataset.mois), 15); mois = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return dessiner(); }
    const md = e.target.closest('[data-mode]'); if (md) { mode = mode === md.dataset.mode ? 'regles' : md.dataset.mode; return dessiner(); }   // sans pastille choisie, un toucher note les règles ; retoucher la pastille active la désactive
    const h = e.target.closest("[data-choix-h]"); if (h) { choixH = Number(h.dataset.choixH); return dessiner(); }
    const f = e.target.closest("[data-choix-f]"); if (f) { choixF = Number(f.dataset.choixF); return dessiner(); }
    const j = e.target.closest('.cy-jour'); if (j) basculer(j.dataset.date);
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); jours = await joursCycle(); fiches = await lireNuits(); dessiner(); };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}
