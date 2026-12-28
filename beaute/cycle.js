// Santé › Agenda (ex Beauté › Cycle) : un seul calendrier pour le cycle, l'humeur, la forme et le sommeil. Calendrier des règles et de l'ovulation (inspiré des applis de suivi des règles).
// Je note les jours de règles, si je le sais le jour d'ovulation, les jours « humhum » (petit cœur), si j'ai pleuré (larme)
// et ma journée, bonne :) ou mauvaise :( ; l'appli calcule mon cycle moyen et prévoit
// les prochaines règles, l'ovulation (14 jours avant les règles suivantes) et la période fertile (5 jours avant, 1 après).
// Une fiche par jour noté (id « cycle-AAAA-MM-JJ », nature « cycle »), rangée avec les objets de la garde-robe :
// synchronisation Drive et sauvegarde communes. Rien n'est envoyé ailleurs.
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';
import { reprendreHumeurs, HUMEURS, FORMES, visage, batterie, lireNuits, ouvrirNuit, idNuit } from '../sante/sommeil.js';
import { afficherLigneCorps, ouvrirMesure } from '../sante/corps.js';
import { croisements, htmlScore, ouvrirExport } from '../sante/liens.js';
import { tousLesObjets as lireTout } from '../garde-robe/donnees.js';
import { htmlSommeil, htmlNote, htmlCycle } from '../sante/statistiques.js';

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
  const dureeMoy = (l) => moyenne(l.filter((p) => p.fin !== p.debut).map(reel), 5);   // une règle dont seul le premier jour est noté n'a pas de durée connue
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
  // en retard de moins d'un cycle : on garde la date prévue
  if (prochaine) { let d = prochaine; while (ecart(d, fin) >= cycle) d = plus(d, cycle); for (let i = 0; i < 3; i++) futurs.push(plus(d, i * cycle)); }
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
  const retard = futurs.length && !enCours && !enDebut && futurs[0] < fin ? ecart(futurs[0], fin) : 0;   // jours de retard sur la date prévue
  const prochainesRegles = retard ? futurs[0] : futurs.find((d) => d >= fin) ?? null;
  const prochaineOvulation = [...etat].filter(([d, t]) => d >= fin && (t === 'ovulation' || t === 'ovulation-prevue')).map(([d]) => d).sort()[0] ?? null;
  // pour les statistiques : seulement les cycles plausibles et les règles terminées, avec la moyenne exacte (non arrondie)
  const tousCycles = periodes.slice(1).map((p, i) => ({ n: ecart(periodes[i].debut, p.debut), d: p.debut })).filter((x) => x.n >= 15 && x.n <= 60), cyclesOk = tousCycles.slice(-6);
  const finies = (enDebut ? periodes.slice(0, -1) : periodes).filter((p) => p.fin !== p.debut).map((p) => ({ n: reel(p), d: p.debut })), reglesOk = finies.slice(-6);
  const exact = (l) => (l.length ? l.reduce((a, x) => a + x.n, 0) / l.length : null);
  const perdu = !!derniere && !enCours && !enDebut && ecart(derniere.debut, fin) > cycle + 60;   // plus de 60 jours de retard : la prévision n'a plus de sens
  return { perdu, tousCycles, toutesRegles: finies, cyclesOk, reglesOk, cycleExact: exact(cyclesOk), dureeExact: exact(reglesOk), periodes, cycle, duree, etat, jourDuCycle: dernier ? ecart(dernier, fin) + 1 : null, enCours: !!enCours || enDebut, prochainesRegles, retard, prochaineOvulation, connus: longueurs.length };
}

export async function afficherCycle(conteneur, svg) {
  await reprendreHumeurs();   // l'humeur est passée dans Santé › Sommeil
  let jours = await joursCycle();
  let fiches = await lireNuits();   // fiches du jour de Santé : humeur, forme, coucher, lever
  let mois = aujourdhui().slice(0, 7);
  // ce que j'ai choisi à l'écran (onglet des statistiques, bouton de saisie, mois) reste après une actualisation
  const CLE_ETAT = 'reves-etat-agenda'; let garde = {}; try { garde = JSON.parse(sessionStorage.getItem(CLE_ETAT) || '{}'); } catch { /* rien de gardé */ }
  mois = garde.mois ?? mois;
  let vueStats = garde.vueStats ?? null, mode = garde.mode ?? 'regles', choixH = garde.choixH ?? 3, choixF = garde.choixF ?? 3, periode = garde.periode ?? 7, derniere = null;
  const garder = () => { try { sessionStorage.setItem(CLE_ETAT, JSON.stringify({ mois, vueStats, mode, choixH, choixF, periode })); } catch { /* non gardé */ } };
  conteneur.innerHTML = `
    <div class="gr bt-cycle sa">
      <div id="sa-corps"></div>
      <section class="sa-tuiles" id="cy-resume"></section>
      <section class="sa-agenda">
        <div class="bt-jour">
          <button type="button" class="gr-icone gr-icone-discrete" data-mois="-1" aria-label="Mois précédent">${svg('monter')}</button>
          <h1 id="cy-mois"></h1>
          <button type="button" class="gr-icone gr-icone-discrete" data-mois="1" aria-label="Mois suivant">${svg('monter')}</button>
        </div>
        <div class="sa-grille" role="grid" aria-labelledby="cy-mois"><div class="sa-entete" role="row">${['LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.', 'DIM.'].map((j) => `<span role="columnheader">${j}</span>`).join('')}</div><div id="cy-jours" class="sa-jours"></div></div>
        <div class="cy-legende" aria-label="Légende">${[['regles', 'Règles'], ['prevues', 'Prévues'], ['ovulation', 'Ovulation'], ['fertile', 'Fertile']].map(([t, n]) => `<span><i class="cy-pastille" data-t="${t}"></i>${n}</span>`).join('')}</div>
        <div class="sa-modes cy-mode" role="group" aria-label="Noter">
          <button type="button" class="sa-mode" data-mode="humhum" aria-pressed="false" aria-label="Humhum" title="Humhum"><span class="sa-i-coeur">${svg('coeur')}</span></button>
          <button type="button" class="sa-mode" data-mode="pleure" aria-pressed="false" aria-label="Pleuré" title="Pleuré"><span class="sa-i-larme">${svg('larme')}</span></button>
          <button type="button" class="sa-mode" data-mode="mal" aria-pressed="false" aria-label="Douleur" title="Douleur"><span class="sa-i-eclair">${svg('eclair')}</span></button>
          <button type="button" class="sa-mode" data-mode="humeur" aria-pressed="false" aria-label="Humeur" title="Humeur">${visage(4)}</button>
          <button type="button" class="sa-mode" data-mode="forme" aria-pressed="false" aria-label="Forme" title="Forme">${batterie(3)}</button>
        </div>
        <div class="so-humeurs cy-choix" id="cy-choix" role="group" hidden></div>
      </section>
      <div id="sa-stats" class="sa-stats"></div>
    </div>`;
  const ecran = conteneur.querySelector('.gr');
  let numero = 0;   // un redessin lent ne doit pas écraser un plus récent

  async function dessinerStats() {
    const moi = ++numero, zone = ecran.querySelector('#sa-stats');
    const vue = vueStats ?? 'cycle';   // les onglets des statistiques ne dépendent plus de la pastille choisie dans l'agenda
    const liens = vue === 'sommeil' || vue === 'humeur' ? croisements(vue, await lireTout(), svg) : '';
    const corps = vue === 'sommeil' ? htmlScore(fiches, svg) + htmlSommeil(fiches, svg, periode) + htmlNote('forme', fiches, svg, jours) : vue === 'humeur' ? htmlNote('humeur', fiches, svg, jours) : vue === 'forme' ? htmlNote('forme', fiches, svg, jours) : await htmlCycle(jours, svg, vue === 'poids' ? 'poids' : 'cycle');
    const onglets = `<div class="sa-onglets" role="tablist" aria-label="Statistiques">${[['cycle', 'Cycle'], ['humeur', 'Humeur'], ['sommeil', 'Sommeil'], ['poids', 'Poids']].map(([k, t]) => `<button type="button" role="tab" data-vue="${k}" aria-selected="${vue === k}">${t}</button>`).join('')}</div>`;
    const plus = vue === 'sommeil' || vue === 'poids' ? `<div class="sa-ajout-ligne"><button type="button" class="gr-plus" id="sa-plus" aria-label="${vue === 'sommeil' ? 'Ajouter ou modifier une nuit' : 'Ajouter un poids ou une taille'}" title="${vue === 'sommeil' ? 'Ajouter ou modifier une nuit' : 'Ajouter un poids ou une taille'}">${svg('plus')}</button></div>` : '';
    const html = onglets + plus + corps + liens + `<div class="gr-actions sa-exporter"><span></span><span></span><button type="button" class="gr-icone gr-icone-discrete" id="sa-export" aria-label="Exporter pour un médecin" title="Exporter pour un médecin">${svg('exporter')}</button></div>`;
    if (moi === numero && zone.isConnected) { zone.innerHTML = html; zone.querySelectorAll('.sa-courbe-defile').forEach((e) => { e.scrollLeft = e.scrollWidth; }); zone.querySelectorAll('.sa-defile').forEach((e) => { e.scrollTop = e.scrollHeight; }); zone.querySelectorAll('.sa-col-defile').forEach((e) => { e.scrollLeft = e.scrollWidth; e.addEventListener('scrollend', () => { const pas = e.clientWidth / 7, cible = Math.round(e.scrollLeft / pas) * pas; if (Math.abs(cible - e.scrollLeft) > 1) e.scrollTo({ left: cible, behavior: 'smooth' }); }); }); }
  }

  function dessiner() {
    const c = calculer(jours);
    const auj = aujourdhui();
    const parDate = new Map(jours.map((x) => [x.date, x]));
    const tuile = (nom, valeur, sous, icone) => `<div class="sa-tuile"><span class="sa-ico">${svg(icone)}</span><h3>${nom}</h3><b>${valeur}</b>${sous ? `<small>${sous}</small>` : ''}</div>`;
    // premier jour : « soir » = seulement le soir (sinon rempli) ; dernier jour : « matin » = seulement le matin (sinon rempli)
    const moitie = (d, m) => { const per = c.periodes.find((q) => d >= q.debut && d <= q.fin); if (!per || !m) return ''; if (per.debut === per.fin) return m; if (d === per.debut) return m === 'soir' ? 'soir' : ''; if (d === per.fin) return m === 'matin' ? 'matin' : ''; return ''; };
    const dans = (d) => { const n = ecart(auj, d); return n < 0 ? `Retard de ${-n} j` : n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} j`; };
    ecran.querySelector('#cy-resume').innerHTML = c.periodes.length ? [
      tuile(c.enCours ? 'Règles' : 'Prochaines règles', c.enCours ? `Jour ${c.jourDuCycle}` : c.perdu ? 'À recalculer' : c.prochainesRegles ? dans(c.prochainesRegles) : '—', c.enCours ? '' : c.perdu ? 'Dernières : ' + dateCourte(c.periodes.at(-1).debut) : c.prochainesRegles ? dateCourte(c.prochainesRegles) : '', 'jour'),
      tuile('Ovulation', c.prochaineOvulation ? dans(c.prochaineOvulation) : '—', c.prochaineOvulation ? dateCourte(c.prochaineOvulation) : '', 'cible'),
    ].join('') : '';
    const [a, m] = mois.split('-').map(Number);
    ecran.querySelector('#cy-mois').textContent = new Date(a, m - 1, 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const premier = `${mois}-01`;
    const decalage = (new Date(premier + 'T12:00:00').getDay() + 6) % 7;
    const nb = new Date(a, m, 0).getDate();
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span class="sa-vide-case"></span>');
    for (let j = 1; j <= nb; j++) {
      const d = plus(premier, j - 1);
      const t = c.etat.get(d) ?? '';
      const bandeDe = (dd) => { const tt = c.etat.get(dd) ?? ''; return tt === 'regles' || tt === 'prevues' ? 'r' : tt === 'fertile' || tt === 'ovulation' || tt === 'ovulation-prevue' ? 'f' : ''; };
      const bande = bandeDe(d), colonne = (decalage + j - 1) % 7;
      const bandeAttr = bande ? `data-bande="${bande}" ${colonne === 0 || bandeDe(plus(d, -1)) !== bande || j === 1 ? 'data-rg' : ''} ${colonne === 6 || bandeDe(plus(d, 1)) !== bande || j === nb ? 'data-rd' : ''}` : '';
      const nom = { regles: 'règles', prevues: 'règles prévues', ovulation: 'ovulation', 'ovulation-prevue': 'ovulation prévue', fertile: 'période fertile' }[t];
      const x = parDate.get(d) ?? {}, sj = fiches.find((f) => f.date === d) ?? {};
      // en haut : cœur, larme (bleue), éclair (jaune) ; en bas : humeur, sommeil, forme
      const haut = [x.humhum && `<i class="sa-i-coeur">${svg('coeur')}</i>`, x.pleure && `<i class="sa-i-larme">${svg('larme')}</i>`, x.mal && `<i class="sa-i-eclair">${svg('eclair')}</i>`].filter(Boolean);
      const bas = [sj.humeur && `<i class="sa-mini cy-mini-h">${visage(sj.humeur)}</i>`, (sj.coucher || sj.lever || sj.sommeil || sj.forme) && `<i class="sa-mini sa-mini-s">${batterie(sj.forme || 3)}</i>`, ].filter(Boolean);
      const dits = [nom && (t === 'regles' && x.moment === 'soir' ? nom + ' (le soir)' : t === 'regles' && x.moment === 'matin' ? nom + ' (le matin)' : nom), x.humhum && 'humhum', x.pleure && 'pleuré', x.mal && 'douleur', sj.humeur && 'humeur ' + HUMEURS[sj.humeur - 1].toLowerCase(), sj.forme && 'forme ' + FORMES[sj.forme - 1].toLowerCase(), sj.coucher && `couché à ${sj.coucher}`, sj.lever && `levé à ${sj.lever}`, sj.sommeil && `${sj.sommeil} h de sommeil`].filter(Boolean);
      cases.push(`<button type="button" class="sa-j" data-date="${d}" data-t="${t}" ${bandeAttr} ${t === 'regles' && x.regles && moitie(d, x.moment) ? `data-p="${moitie(d, x.moment)}"` : ''} ${d === auj ? 'aria-current="date"' : ''} ${d === derniere ? 'data-flash' : ''} aria-label="${dateCourte(d)}${dits.length ? ', ' + dits.join(', ') : ''}"><span class="sa-marques" aria-hidden="true">${haut.join('')}</span><span class="sa-n">${j}</span><span class="sa-bas" aria-hidden="true">${bas.join('')}</span></button>`);
    }
    ecran.querySelector('#cy-jours').innerHTML = cases.join('');
    ecran.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const choix = ecran.querySelector('#cy-choix');
    choix.hidden = mode !== 'humeur' && mode !== 'forme';
    choix.innerHTML = mode === 'humeur' ? HUMEURS.map((h, i) => `<button type="button" class="so-humeur" data-choix-h="${i + 1}" aria-pressed="${choixH === i + 1}" title="${h}" aria-label="${h}">${visage(i + 1)}</button>`).join('')
      : mode === 'forme' ? FORMES.map((h, i) => `<button type="button" class="so-humeur" data-choix-f="${i + 1}" aria-pressed="${choixF === i + 1}" title="${h}" aria-label="${h}">${batterie(i + 1)}</button>`).join('') : '';
    dessinerStats();
  }

  async function noterSante(date, champ, valeur) {
    const du = fiches.find((j) => j.date === date) ?? {}, t = Date.now();
    const n = { ...du, id: idNuit(date), nature: 'sante-jour', date, cree: du.cree ?? t, modifie: t };
    if (du[champ] === valeur) delete n[champ]; else n[champ] = valeur;   // retoucher le même choix l'efface
    await enregistrerObjet(n); fiches = await lireNuits(); derniere = date; dessiner();
    setTimeout(() => { if (derniere === date) derniere = null; }, 1500);
  }

  async function basculer(date) {
    if (mode === 'humeur') return noterSante(date, 'humeur', choixH);
    if (mode === 'forme') return noterSante(date, 'forme', choixF);
    const j = jours.find((x) => x.date === date) ?? { id: 'cycle-' + date, nature: 'cycle', date, regles: false, ovulation: false, humhum: false, cree: Date.now() };
    // règles : un toucher = le matin, un deuxième = le soir, un troisième = rien (les jours entre le premier et le dernier jour noté se remplissent tout seuls)
    const n = mode === 'regles' && j.regles ? (j.moment === 'soir' ? { ...j, regles: false, moment: null, modifie: Date.now() } : { ...j, moment: 'soir', modifie: Date.now() })
      : mode === 'regles' ? { ...j, regles: true, moment: 'matin', modifie: Date.now() }
      : { ...j, [mode]: !j[mode], modifie: Date.now() };
    if (n.regles || n.ovulation || n.humhum || n.pleure || n.mal) { await enregistrerObjet(n); jours = [...jours.filter((x) => x.id !== n.id), n]; }
    else { await supprimerObjet(n.id); jours = jours.filter((x) => x.id !== n.id); }
    derniere = date; dessiner(); setTimeout(() => { if (derniere === date) derniere = null; }, 1500);
  }

  ecran.addEventListener('click', () => setTimeout(garder, 0));
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mois]');
    if (b) { const [a, m] = mois.split('-').map(Number); const d = new Date(a, m - 1 + Number(b.dataset.mois), 15); mois = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return dessiner(); }
    const md = e.target.closest('[data-mode]'); if (md) { mode = mode === md.dataset.mode ? 'regles' : md.dataset.mode; return dessiner(); }
    const vu = e.target.closest('[data-vue]'); if (vu) { vueStats = vu.dataset.vue; return dessinerStats(); }   // sans bouton choisi, un toucher note les règles et les statistiques sont celles du cycle
    const h = e.target.closest("[data-choix-h]"); if (h) { choixH = Number(h.dataset.choixH); return dessiner(); }
    const f = e.target.closest("[data-choix-f]"); if (f) { choixF = Number(f.dataset.choixF); return dessiner(); }
    const pe = e.target.closest('[data-periode]'); if (pe) { periode = Number(pe.dataset.periode); return dessinerStats(); }
    const nuit = mode === 'regles' && e.target.closest('.sa-mini-s'); if (nuit) return ouvrirNuit(svg, nuit.closest('.sa-j').dataset.date, async () => { fiches = await lireNuits(); dessiner(); });   // toucher la batterie d'un jour : sa nuit (coucher, lever, durée)
    const j = e.target.closest('.sa-j'); if (j) basculer(j.dataset.date);
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); jours = await joursCycle(); fiches = await lireNuits(); dessiner(); };
  window.addEventListener('gr-synchronise', rafraichir);
  afficherLigneCorps(ecran.querySelector('#sa-corps'), svg, dessinerStats);
  ecran.addEventListener('click', (e) => {   // bouton + des statistiques : une nuit (sommeil) ou une mesure (poids, taille, naissance), à n'importe quelle date
    if (e.target.closest('#sa-rappel')) return import('../sante/rappel-coucher.js').then((m) => m.basculerRappel()).then(() => dessinerStats());
    if (e.target.closest('#sa-export')) return ouvrirExport(svg);
    if (!e.target.closest('#sa-plus')) return;
    if ((vueStats ?? 'cycle') === 'sommeil') ouvrirNuit(svg, aujourdhui(), async () => { fiches = await lireNuits(); dessiner(); dessinerStats(); });
    else ouvrirMesure(svg, dessinerStats);
  });
  dessiner();
}
