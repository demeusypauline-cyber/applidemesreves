// Beauté › Routines : ma routine skin care du jour (matin, soir, corps) à cocher, avec un journal de remarques.
// La routine : un enregistrement « beaute-routine » (étapes : moment, nom, produit lié, jours de la semaine).
// Le journal : une fiche par date « beaute-jour-AAAA-MM-JJ » (étapes faites + remarque). Tout est rangé avec
// les objets de la garde-robe (synchronisation Drive et sauvegarde communes).
import { echapper, preparerFenetre, annulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, nouvelId } from '../garde-robe/donnees.js';
import { cachePhotos } from '../garde-robe/pieces.js';
import { produitsVisibles } from './inventaire.js';
import { ouvrirGuide } from './guide.js';

export const MOMENTS = ['Matin', 'Soir'];   // le corps est dans le matin et le soir (zone « Corps »)
export const ZONES = ['Visage', 'Corps'];
// Quand une étape s'affiche : toujours, seulement après une douche, seulement sans douche, ou seulement si je suis sortie dehors
export const CONDITIONS = [['', 'Toujours'], ['douche', 'Après la douche'], ['sans-douche', 'Sans douche'], ['dehors', 'Si je suis sortie']];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const NOMS_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const TOUS = [0, 1, 2, 3, 4, 5, 6];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const decaler = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const jourSemaine = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7;   // 0 = lundi
const dateBarre = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const dateLongue = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

// Routine proposée au premier lancement : visage matin et soir, corps zone par zone (à modifier dans « Modifier ma routine »).
// Les produits se relient ensuite depuis la fiche de chaque étape.
const DEPART = [
  ['Matin', 'Nettoyant', null, TOUS],
  ['Matin', 'Sérum du matin', null, TOUS],
  ['Matin', 'Crème solaire', null, TOUS],
  ['Matin', 'Réapplication solaire', null, TOUS],
  ['Soir', 'Démaquillant', null, TOUS],
  ['Soir', 'Nettoyant', null, TOUS],
  ['Soir', 'Soin actif du soir', null, [0, 2, 4]],
  ['Soir', 'Exfoliant doux', null, [1, 3]],
  ['Soir', 'Exfoliant renforcé', null, [5]],
  ['Soir', 'Sérum', null, [6]],
  ['Soir', 'Crème hydratante', null, [0, 1, 2, 3, 4, 6]],
  ['Soir', 'Crème apaisante', null, [5]],
  ['Corps', 'Dos et épaules : exfoliant', null, [0, 4]],
  ['Corps', 'Dos et épaules : soin doux', null, [2, 5]],
  ['Corps', 'Dos et épaules : hydratant', null, TOUS],
  ['Corps', 'Jambes : exfoliant', null, [0, 4]],
  ['Corps', 'Jambes : hydratant', null, TOUS],
  ['Corps', 'Coudes et genoux : exfoliant', null, [0, 2, 4]],
  ['Corps', 'Coudes et genoux : soin ciblé', null, [1]],
  ['Corps', 'Coudes et genoux : hydratant', null, [0, 1, 2, 4, 6]],
  ['Corps', 'Aisselles : exfoliant', null, [0, 2, 4]],
  ['Corps', 'Aisselles : hydratant', null, TOUS],
];

// Ma peau : symptômes notés chaque jour sur 3 niveaux (léger, moyen, fort), rangés dans le journal du jour (`peau: {symptôme: 1|2|3}`).
export const SYMPTOMES = [['front-mini', 'Front · mini boutons'], ['joues-gros', 'Joues · gros boutons'], ['nez-noirs', 'Nez · points noirs'], ['cicatrices', 'Cicatrices de boutons'], ['ride-matin', 'Ride du matin'], ['grasse', 'Peau grasse'], ['rougeurs', 'Rougeurs']].map(([id, nom]) => ({ id, nom }));
export const NIVEAUX = ['', 'léger', 'moyen', 'fort'];
// Un symptôme ajouté plus tard n'existe qu'à partir de sa date d'ajout (`ajoute`) : avant, il n'est ni affiché ni compté comme « vide ».
export const symptomeActif = (x, date) => !x.ajoute || date >= x.ajoute;
// Du plus courant au plus rare : part des jours notés (depuis l'ajout) où le symptôme est présent ; le jour affiché ne compte pas, pour que la liste ne bouge pas quand je touche un symptôme.
export function symptomesTries(symptomes, journal, ignorer = null) {
  const jours = journal.filter((j) => j.date !== ignorer);
  const premier = jours.map((j) => j.date).sort()[0] ?? null;
  const taux = (x) => {
    const depuis = x.ajoute ?? premier; if (!depuis) return [0, 0];
    const vus = jours.filter((j) => j.date >= depuis);
    const n = vus.filter((j) => (j.peau?.[x.id] ?? 0) > 0).length;
    return [vus.length ? n / vus.length : 0, n];
  };
  return symptomes.map((x, i) => ({ x, i, t: taux(x) })).sort((u, v) => v.t[0] - u.t[0] || v.t[1] - u.t[1] || u.i - v.i).map((e) => e.x);
}
export async function lireSymptomes() {
  const c = (await tousLesObjets()).find((o) => o.id === 'beaute-peau-config');
  return c && !c.supprime && Array.isArray(c.symptomes) ? c.symptomes : SYMPTOMES;
}

// Les anciennes étapes « Corps » passent dans le soir (zone Corps) ; chaque étape a une zone et une condition.
export function normaliser(e) {
  let { moment, zone, condition } = e;
  if (moment === 'Corps') { moment = 'Soir'; zone = 'Corps'; }
  zone = zone ?? 'Visage';
  if (condition === undefined) condition = zone === 'Corps' && /acide|masque|alpha/i.test(e.nom) ? 'douche' : moment === 'Matin' && e.nom === 'Nettoyant' ? 'sans-douche' : moment === 'Soir' && /huile démaquillante/i.test(e.nom) ? 'dehors' : '';
  return { ...e, moment, zone, condition };
}
const aNormaliser = (e) => e.moment === 'Corps' || e.zone === undefined || e.condition === undefined;
// Actifs qu'on évite de mettre dans la même séance sur le visage : un rétinoïde avec un acide exfoliant, ou avec la vitamine C.
const RETINOIDES = ['Rétinal', 'Rétinol'], ACIDES = ['Acide glycolique', 'Acide mandélique', 'Acide salicylique'];
export function incompatibilites(actifsParEtape) {
  const tous = new Set(actifsParEtape.flat());
  const ret = RETINOIDES.find((a) => tous.has(a)); if (!ret) return [];
  return [...ACIDES, 'Vitamine C'].filter((a) => tous.has(a)).map((a) => [ret, a]);
}
export function etapesDuJour(routine, fiche, date, moment) {
  const jour = jourSemaine(date), douche = !!fiche?.douche, dehors = !!fiche?.dehors;
  return routine.etapes.map(normaliser).filter((e) => e.moment === moment && e.jours?.includes(jour)
    && (!e.condition || (e.condition === 'douche' && douche) || (e.condition === 'sans-douche' && !douche) || (e.condition === 'dehors' && dehors)));
}
export async function lireRoutine() {
  const tous = await tousLesObjets();
  const r = tous.find((o) => o.id === 'beaute-routine');
  if (r && !r.supprime && r.etapes.some(aNormaliser)) {
    const nouvelle = { ...r, etapes: r.etapes.map(normaliser), modifie: Date.now() };
    await ecrireObjet(nouvelle); window.dispatchEvent(new Event('gr-modifie')); return nouvelle;
  }
  if (r) return r.supprime ? { id: 'beaute-routine', nature: 'beaute-routine', etapes: [] } : r;
  const t = Date.now();
  const routine = { id: 'beaute-routine', nature: 'beaute-routine', etapes: DEPART.map(([moment, nom, produit, jours], i) => normaliser({ id: 'e' + i, moment, nom, produit, jours })), cree: t, modifie: t };
  await ecrireObjet(routine); window.dispatchEvent(new Event('gr-modifie'));
  return routine;
}
export const journalBeaute = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'beaute-jour');

export async function afficherRoutine(conteneur, svg) {
  let date = aujourdhui();
  let vue = 'jour';
  let debutSemaine = decaler(aujourdhui(), -jourSemaine(aujourdhui()));   // lundi de la semaine affichée
  let seul = null;   // « Routine matin » ou « Routine soir » de l'accueil : un seul moment à la fois
  try { seul = sessionStorage.getItem('routine-moment'); sessionStorage.removeItem('routine-moment'); } catch { /* ignoré */ }
  let [routine, journal, produits] = await Promise.all([lireRoutine(), journalBeaute(), produitsVisibles('Skin care')]);
  let symptomes = await lireSymptomes();
  const { photo } = cachePhotos();
  conteneur.innerHTML = `
    <div class="gr bt-routine">
      <div class="bt-jour">
        <button type="button" class="gr-icone gr-icone-discrete" data-decaler="-1" aria-label="Jour précédent">${svg('monter')}</button>
        <h1 id="bt-date"></h1>
        <button type="button" class="gr-icone gr-icone-discrete" data-decaler="1" aria-label="Jour suivant">${svg('monter')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" id="bt-modifier-routine" aria-label="Modifier ma routine">${svg('crayon')}</button>
      </div>
      <div class="bt-vues" role="group" aria-label="Affichage">
        <button type="button" class="gr-icone" data-vue="jour" aria-pressed="true" aria-label="Jour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 10h6M9 14h4"/></svg></button>
        <button type="button" class="gr-icone" data-vue="semaine" aria-pressed="false" aria-label="Semaine"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M9.2 5v14M14.8 5v14M3.5 12h17"/></svg></button>
      </div>
      <div id="bt-semaine" class="bt-semaine" hidden></div>
      <div id="bt-moments" class="bt-moments"></div>
      <section class="gr-stat bt-bas" id="bt-extras-bloc"><div class="gr-titre-groupe"><h2>Hors routine</h2><button type="button" class="gr-rond" id="bt-ajouter-extra" aria-label="Ajouter un produit hors routine">${svg('plus')}</button></div><ul class="bt-etapes" id="bt-extras"></ul></section>
      <section class="gr-stat bt-bas" id="bt-peau-bloc"><div class="gr-titre-groupe"><h2>Ma peau</h2><button type="button" class="gr-rond" id="bt-ajouter-symptome" aria-label="Ajouter un symptôme">${svg('plus')}</button></div><ul class="bt-peau" id="bt-peau"></ul></section>
      <section class="gr-stat bt-bas"><h2 class="bt-titre">Journal</h2><ul class="gr-liste" id="bt-journal"></ul></section>
    </div>`;
  const ecran = conteneur.querySelector('.gr');
  const parId = () => new Map(produits.map((p) => [p.id, p]));
  const fiche = () => journal.find((j) => j.date === date);

  const FORMES = {
    Matin: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/>',
    Soir: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    Corps: '<rect x="4.5" y="4.5" width="15" height="15" rx="4"/>',
  };
  const forme = (m) => `<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${FORMES[m]}</svg>`;

  // Semainier : une semaine, juste les photos des produits (comme le dressing), matin et soir.
  // Un jour déjà passé ne montre que les produits réellement mis ; aujourd'hui et la suite montrent ce qui est prévu.
  // Appui long puis glisser (ou simple toucher) pour déplacer un produit vers un autre jour : la routine se met à jour.
  async function dessinerSemaine() {
    const auj = aujourdhui();
    const jours = Array.from({ length: 7 }, (_, i) => decaler(debutSemaine, i));
    const zonePlan = ecran.querySelector('#bt-semaine');
    const mini = async (p) => { const u = p ? await photo(p.id) : ''; return `<span class="bt-mini">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>`; };
    const cache = new Map();
    const vignette = async (p) => { if (!p) return await mini(null); if (!cache.has(p.id)) cache.set(p.id, await mini(p)); return cache.get(p.id); };
    const colonnes = await Promise.all(jours.map(async (d) => {
      const jour = jourSemaine(d), passe = d < auj, f = journal.find((x) => x.date === d);
      const blocs = await Promise.all(MOMENTS.map(async (m) => {
        const toutes = routine.etapes.map(normaliser).filter((x) => x.moment === m && x.jours?.includes(jour));
        // passé : seulement ce qui a vraiment été fait ; sinon ce qui est prévu ce jour-là
        const etapes = passe ? toutes.filter((x) => f?.faits?.includes(x.id)) : toutes.filter((x) => !x.condition || x.condition === 'douche' || x.condition === 'dehors' || (x.condition === 'sans-douche' && !f?.douche));
        const groupes = new Map();
        for (const e of etapes) {
          const cle = e.produit ?? 'n' + e.nom.toLowerCase();
          if (!groupes.has(cle)) groupes.set(cle, []);
          groupes.get(cle).push(e);
        }
        const lignes = await Promise.all([...groupes.values()].map(async (es) => {
          const p = parId().get(es[0].produit), nom = p ? p.nom : es[0].nom;
          const conseil = (p?.moments ?? []).filter((x) => x === 'Matin' || x === 'Soir');
          const alerte = !passe && conseil.length && !conseil.includes(m);
          return `<li class="bt-puce-plan" ${alerte ? 'data-alerte="true"' : ''} ${passe ? '' : `data-etapes="${es.map((e) => e.id).join(',')}" data-jour="${d}" data-moment="${m}" tabindex="0"`} title="${echapper(nom)}" aria-label="${echapper(nom)}">${await vignette(p)}</li>`;
        }));
        const hors = await Promise.all((f?.extras ?? []).filter((e) => e.moment === m).map(async (e) => {
          const p = parId().get(e.produit), nom = p?.nom ?? e.nom ?? 'Produit';
          return `<li class="bt-puce-plan bt-puce-extra" title="${echapper(nom)} (hors routine)" aria-label="${echapper(nom)}, hors routine">${await vignette(p)}</li>`;
        }));
        const tout = [...lignes, ...hors];
        return tout.length ? `<section class="bt-plan-moment" data-moment="${m}"><h3 aria-label="${m}">${forme(m)}</h3><ul>${tout.join('')}</ul></section>` : '';
      }));
      return `<div class="bt-plan-jour" data-colonne="${d}" data-aujourdhui="${d === auj}">
        <button type="button" class="bt-tete-jour" data-ouvrir="${d}" data-aujourdhui="${d === auj}" aria-label="${dateLongue(d)}"><span>${NOMS_JOURS[jour].slice(0, 1)}</span><b>${Number(d.slice(8))}</b></button>
        ${blocs.join('') || '<p class="bt-plan-vide" aria-hidden="true">·</p>'}</div>`;
    }));
    zonePlan.innerHTML = `<div class="bt-plan" aria-label="Semainier des produits">${colonnes.join('')}</div>`;
    ecran.querySelector('#bt-date').textContent = new Date(jours[3] + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    ecran.querySelector('[data-decaler="1"]').disabled = false;
    brancherDeplacement(zonePlan.querySelector('.bt-plan'));
  }

  // déplacer un produit vers un autre jour = changer ses jours dans la routine
  async function deplacer(etapes, de, vers) {
    const src = jourSemaine(de), cible = jourSemaine(vers);
    if (src === cible) return;
    const ids = new Set(etapes), avant = routine.etapes;
    routine = { ...routine, etapes: routine.etapes.map((e) => ids.has(e.id) ? { ...e, jours: [...new Set([...(e.jours ?? []).filter((x) => x !== src), cible])].sort() } : e), modifie: Date.now() };
    await enregistrerObjet(routine); dessiner();
    annulable(`Déplacé au ${NOMS_JOURS[cible]}`, svg, async () => { routine = { ...routine, etapes: avant, modifie: Date.now() }; await enregistrerObjet(routine); if (ecran.isConnected) dessiner(); });
  }
  function brancherDeplacement(plan) {
    let prise = null;
    const colonneSous = (x) => [...plan.querySelectorAll('[data-colonne]')].find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right; });
    plan.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.bt-puce-plan[data-etapes]'); if (!el) return;
      const depart = { x: e.clientX, y: e.clientY };
      prise = { el, minuteur: setTimeout(() => {
        prise.actif = true; el.classList.add('bt-soulevee'); plan.classList.add('bt-deplace'); el.setPointerCapture?.(e.pointerId); navigator.vibrate?.(15);
      }, 350), depart };
    });
    plan.addEventListener('pointermove', (e) => {
      if (!prise) return;
      if (!prise.actif) { if (Math.hypot(e.clientX - prise.depart.x, e.clientY - prise.depart.y) > 8) { clearTimeout(prise.minuteur); prise = null; } return; }
      e.preventDefault();
      prise.el.style.translate = `${e.clientX - prise.depart.x}px ${e.clientY - prise.depart.y}px`;
      plan.querySelectorAll('.bt-cible').forEach((c) => c.classList.remove('bt-cible'));
      colonneSous(e.clientX, e.clientY)?.classList.add('bt-cible');
    });
    const fin = async (e) => {
      if (!prise) return; clearTimeout(prise.minuteur);
      const { el, actif } = prise; prise = null;
      el.style.translate = ''; el.classList.remove('bt-soulevee'); plan.classList.remove('bt-deplace');
      plan.querySelectorAll('.bt-cible').forEach((c) => c.classList.remove('bt-cible'));
      if (e.type === 'pointercancel') return;
      if (actif) {
        const col = colonneSous(e.clientX, e.clientY); el.dataset.glisse = '1';
        if (col) await deplacer(el.dataset.etapes.split(','), el.dataset.jour, col.dataset.colonne);
      }
    };
    plan.addEventListener('pointerup', fin); plan.addEventListener('pointercancel', fin);
    plan.addEventListener('touchmove', (e) => { if (prise?.actif) e.preventDefault(); }, { passive: false });
    plan.addEventListener('contextmenu', (e) => { if (e.target.closest('.bt-puce-plan')) e.preventDefault(); });
    // simple toucher (ou Entrée) : choisir le jour d'arrivée
    plan.addEventListener('click', (e) => {
      const el = e.target.closest('.bt-puce-plan[data-etapes]'); if (!el) return;
      if (el.dataset.glisse) { delete el.dataset.glisse; return; }
      choisirJour(el.getAttribute('aria-label'), el.dataset.etapes.split(','), el.dataset.jour);
    });
    plan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.bt-puce-plan[data-etapes]')) e.target.click(); });
  }
  function choisirJour(nom, etapes, de) {
    const dlg = preparerFenetre('bt-dlg-deplacer');
    const src = jourSemaine(de);
    dlg.setAttribute('aria-labelledby', 'bt-titre-deplacer');
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="bt-titre-deplacer">${echapper(nom)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <p>Déplacer vers :</p>
      <div class="gr-puces" role="group">${NOMS_JOURS.map((n, i) => `<button type="button" class="gr-puce" data-vers="${i}" ${i === src ? 'disabled' : ''}><span>${n}</span></button>`).join('')}</div></form>`;
    dlg.onclick = async (e) => {
      const b = e.target.closest('[data-vers]'); if (!b) return;
      dlg.close(); await deplacer(etapes, de, decaler(de, Number(b.dataset.vers) - src));
    };
    dlg.showModal();
  }

  async function dessiner() {
    ecran.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    ecran.querySelector('#bt-semaine').hidden = vue !== 'semaine';
    ecran.querySelector('#bt-moments').hidden = vue !== 'jour';
    ecran.querySelectorAll('.bt-bas').forEach((x) => { x.hidden = vue !== 'jour'; });
    if (vue === 'semaine') return dessinerSemaine();
    const j = fiche(); const faits = new Set(j?.faits ?? []);
    ecran.querySelector('#bt-date').textContent = date === aujourdhui() ? `Aujourd’hui · ${dateBarre(date)}` : dateBarre(date);
    ecran.querySelector('[data-decaler="1"]').disabled = date >= aujourdhui();
    const pid = parId();
    // douche prise : dans la liste du matin ; sortie dehors : dans la liste du soir (elles changent les étapes affichées)
    const CTX = { Matin: ['douche', 'douche', 'J’ai pris une douche'], Soir: ['dehors', 'nuageSoleil', 'Je suis sortie dehors'] };
    const blocs = await Promise.all(MOMENTS.filter((m) => !seul || m === seul).map(async (m) => {
      const etapes = etapesDuJour(routine, j, date, m);
      const [ctx, icone, nomCtx] = CTX[m];
      const ligne = async (e) => {
        const p = pid.get(e.produit); const u = p ? await photo(p.id) : '';
        const titre = p ? p.nom : e.nom, sous = p ? [e.nom.toLowerCase() === p.nom.toLowerCase() ? '' : e.nom, p.marque].filter(Boolean).join(' · ') : '';
        return `<li><label class="bt-etape"><input type="checkbox" value="${e.id}" ${faits.has(e.id) ? 'checked' : ''}>
          <span class="bt-coche" aria-hidden="true"></span>
          <span class="bt-photo" aria-hidden="true">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>
          <span class="gr-infos"><b>${echapper(titre)}</b>${sous ? `<span>${echapper(sous)}</span>` : ''}</span></label></li>`;
      };
      const parZone = await Promise.all(ZONES.map(async (z) => ({ z, l: await Promise.all(etapes.filter((e) => e.zone === z).map(ligne)) })));
      const plusieurs = parZone.filter((x) => x.l.length).length > 1;
      const n = etapes.filter((e) => faits.has(e.id)).length;
      const conflits = incompatibilites(etapes.filter((e) => e.zone === 'Visage').map((e) => pid.get(e.produit)?.actifs ?? []));
      const alerte = conflits.length ? `<span class="bt-conflit" role="img" aria-label="À éviter ensemble : ${conflits.map((c) => c.join(' + ')).join(', ')}" title="${conflits.map((c) => c.join(' + ')).join(', ')}">${svg('eclair')}</span>` : '';
      return `<section class="gr-stat bt-moment" data-moment="${m}"><div class="gr-titre-groupe"><h2>${m}</h2>
        <button type="button" class="gr-puce bt-ctx" data-ctx="${ctx}" aria-pressed="${!!j?.[ctx]}" aria-label="${nomCtx}" title="${nomCtx}">${svg(icone)}</button>${n < etapes.length ? `<button type="button" class="gr-icone gr-icone-discrete bt-guider" data-guide="${m}" aria-label="Routine guidée du ${m.toLowerCase()}" title="Routine guidée">${svg('lecture')}</button>` : ''}${alerte}<span>${n}/${etapes.length}</span></div>
        ${etapes.length ? parZone.filter((x) => x.l.length).map((x) => `${plusieurs ? `<p class="bt-zone">${x.z}</p>` : ''}<ul class="bt-etapes">${x.l.join('')}</ul>`).join('') : `<p class="gr-vide" role="status">${svg('routines')}<span class="sr">Aucune étape.</span></p>`}</section>`;
    }));
    ecran.querySelector('#bt-moments').innerHTML = (seul ? `<button type="button" class="gr-icone gr-icone-discrete bt-tout" data-tout aria-label="Voir toute la routine">${svg('routines')}</button>` : '') + blocs.join('');
    // l'accueil n'ouvre que le moment demandé : le matin garde mes symptômes, le soir seulement la liste et le hors routine
    ecran.querySelector('#bt-peau-bloc').hidden = seul === 'Soir';
    const extras = j?.extras ?? [];
    ecran.querySelector('#bt-extras').innerHTML = (await Promise.all(extras.map(async (x) => {
      const p = parId().get(x.produit); const u = p ? await photo(p.id) : '';
      return `<li class="bt-etape bt-extra"><span class="bt-photo" aria-hidden="true">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>
        <span class="gr-infos"><b>${echapper(p?.nom ?? x.nom ?? 'Produit')}</b><span class="bt-moment-ico" aria-label="${x.moment}">${forme(x.moment)} ${x.moment}</span></span>
        <button type="button" class="gr-icone gr-icone-discrete" data-retirer-extra="${x.id}" aria-label="Retirer">${svg('corbeille')}</button></li>`;
    }))).join('') || '';
    const peau = j?.peau ?? {};
    ecran.querySelector('#bt-peau').innerHTML = symptomesTries(symptomes.filter((x) => symptomeActif(x, date)), journal, date).map((x) => { const n = peau[x.id] ?? 0; return `<li><button type="button" class="bt-symptome" data-symptome="${x.id}" data-niveau="${n}" aria-label="${echapper(x.nom)}${n ? ', ' + NIVEAUX[n] : ', rien'}">
      <b>${echapper(x.nom)}</b><span class="bt-niveau" aria-hidden="true"><i></i><i></i><i></i></span></button></li>`; }).join('');
    // journal : les jours notés (étapes faites ou remarque), du plus récent au plus ancien
    const notes = journal.filter((x) => x.faits?.length || x.remarque || x.extras?.length || x.douche || x.dehors || Object.keys(x.peau ?? {}).length).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
    const nomSympt = new Map(symptomes.map((x) => [x.id, x.nom]));
    ecran.querySelector('#bt-journal').innerHTML = notes.length ? notes.map((x) => {
      const peau = Object.entries(x.peau ?? {}).map(([id, n]) => `${nomSympt.get(id) ?? id} (${NIVEAUX[n]})`).join(', ');
      return `<li><button type="button" class="gr-ligne gr-ligne-jour" data-date="${x.date}">
      <span class="gr-infos"><b>${dateLongue(x.date)}</b>${peau ? `<span class="bt-texte">${echapper(peau)}</span>` : ''}${x.remarque ? `<span class="bt-texte">${echapper(x.remarque)}</span>` : ''}</span>
      <span class="gr-compte">${x.faits?.length ?? 0}</span></button></li>`; }).join('') : `<li class="gr-vide" role="status">${svg('plus')}<span class="sr">Rien de noté.</span></li>`;
  }

  async function garder(changement, pour = date) {
    const j = journal.find((x) => x.date === pour) ?? { id: 'beaute-jour-' + pour, nature: 'beaute-jour', date: pour, faits: [], remarque: '', cree: Date.now() };
    const nouvelle = { ...j, ...changement, modifie: Date.now() };
    await enregistrerObjet(nouvelle);
    journal = [...journal.filter((x) => x.id !== nouvelle.id), nouvelle];
  }

  async function guider(moment) {
    const pour = date, faits = new Set(fiche()?.faits ?? []), pid = parId(), reste = etapesDuJour(routine, fiche(), date, moment).filter((e) => !faits.has(e.id)).sort((a, b) => ZONES.indexOf(a.zone) - ZONES.indexOf(b.zone));
    const etapes = await Promise.all(reste.map(async (e) => { const p = pid.get(e.produit); return { id: e.id, titre: p?.nom ?? e.nom, minutes: e.pose ?? null, photo: p ? await photo(p.id) : '' }; }));
    ouvrirGuide(svg, moment, etapes, (id) => garder({ faits: [...new Set([...(journal.find((j) => j.date === pour)?.faits ?? []), id])] }, pour), dessiner);
  }
  ecran.addEventListener('click', async (e) => {
    const g = e.target.closest('[data-guide]'); if (g) return guider(g.dataset.guide);
    if (e.target.closest('[data-tout]')) { seul = null; return dessiner(); }
    const b = e.target.closest('[data-ctx]'); if (!b) return;
    await garder({ [b.dataset.ctx]: !fiche()?.[b.dataset.ctx] }); dessiner();
  });
  ecran.addEventListener('change', async (e) => {
    if (e.target.type !== 'checkbox') return;
    const faits = new Set(fiche()?.faits ?? []);
    if (e.target.checked) faits.add(e.target.value); else faits.delete(e.target.value);
    await garder({ faits: [...faits] }); dessiner();
  });
  ecran.addEventListener('click', (e) => {
    const sy = e.target.closest('[data-symptome]'); if (sy) {
      const peau = { ...(fiche()?.peau ?? {}) }; const n = ((peau[sy.dataset.symptome] ?? 0) + 1) % 4;
      if (n) peau[sy.dataset.symptome] = n; else delete peau[sy.dataset.symptome];
      return garder({ peau }).then(dessiner);
    }
    if (e.target.closest('#bt-ajouter-symptome')) return ouvrirSymptome(svg, symptomes, async (liste) => { symptomes = liste; dessiner(); });
    const rx = e.target.closest('[data-retirer-extra]'); if (rx) {
      const l = fiche()?.extras ?? [], parti = l.find((x) => x.id === rx.dataset.retirerExtra), jour = date;
      return garder({ extras: l.filter((x) => x !== parti) }).then(dessiner).then(() => parti && annulable('Retiré', svg, async () => { await garder({ extras: [...(journal.find((x) => x.date === jour)?.extras ?? []), parti] }, jour); if (ecran.isConnected) dessiner(); }));
    }
    if (e.target.closest('#bt-ajouter-extra')) return ouvrirExtra(svg, produits, FORMES, async (x) => { await garder({ extras: [...(fiche()?.extras ?? []), x] }); dessiner(); });
    const v = e.target.closest('[data-vue]'); if (v) { vue = v.dataset.vue; return dessiner(); }
    const o = e.target.closest('[data-ouvrir]'); if (o) { date = o.dataset.ouvrir; vue = 'jour'; return dessiner(); }
    const d = e.target.closest('[data-decaler]'); if (d) { if (vue === 'semaine') { debutSemaine = decaler(debutSemaine, 7 * Number(d.dataset.decaler)); return dessiner(); }
      date = decaler(date, Number(d.dataset.decaler)); return dessiner(); }
    const l = e.target.closest('[data-date]'); if (l) { date = l.dataset.date; ecran.scrollIntoView({ block: 'start' }); return dessiner(); }
    if (e.target.closest('#bt-modifier-routine')) ouvrirEditeur(svg, routine, produits, async (r) => { routine = r; dessiner(); });
  });
  const rafraichir = async () => {
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    [routine, journal, produits, symptomes] = await Promise.all([lireRoutine(), journalBeaute(), produitsVisibles('Skin care'), lireSymptomes()]); dessiner();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessiner();
}

// Ajouter un symptôme à ma liste (la liste est rangée avec le reste, synchronisée par le Drive).
function ouvrirSymptome(svg, symptomes, apres) {
  const dlg = preparerFenetre('bt-dlg-symptome');
  dlg.setAttribute('aria-labelledby', 'bt-titre-symptome');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="bt-titre-symptome">Nouveau symptôme</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" placeholder="Menton · boutons"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" value="ajouter" aria-label="Ajouter">${svg('coche')}</button></div></form>`;
  dlg.onsubmit = async (e) => {
    e.preventDefault(); const nom = new FormData(dlg.querySelector('form')).get('nom').trim(); if (!nom) return;
    if (symptomes.some((x) => x.nom.toLowerCase() === nom.toLowerCase())) { dlg.close(); return; }
    const liste = [...symptomes, { id: nouvelId(), nom, ajoute: aujourdhui() }];
    const t = Date.now(); const ancien = (await tousLesObjets()).find((o) => o.id === 'beaute-peau-config');
    await enregistrerObjet({ id: 'beaute-peau-config', nature: 'beaute-peau-config', symptomes: liste, cree: ancien?.cree ?? t, modifie: t });
    dlg.close(); apres(liste);
  };
  dlg.showModal();
}

// Hors routine : un produit utilisé un jour sans être dans ma routine (produit + moment), rangé dans le journal du jour.
function ouvrirExtra(svg, produits, FORMES, apres) {
  const dlg = preparerFenetre('bt-dlg-extra');
  const liste = produits.filter((p) => p.etat !== 'Fini').sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'));
  dlg.setAttribute('aria-labelledby', 'bt-titre-extra');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="bt-titre-extra">Hors routine</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Produit<select name="produit" required data-recherche><option value="">Choisir…</option>${liste.map((p) => `<option value="${p.id}">${echapper([p.nom, p.marque].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>
    <fieldset class="gr-groupe" hidden><legend>Moment</legend><div class="gr-puces" role="group">${MOMENTS.map((m, i) => `<label class="gr-puce bt-puce-moment"><input type="radio" name="moment" value="${m}" ${i === 0 ? 'checked' : ''}><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FORMES[m]}</svg>${m}</span></label>`).join('')}</div></fieldset>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" value="ajouter" aria-label="Ajouter">${svg('coche')}</button></div></form>`;
  // le moment conseillé du produit est proposé d'office
  dlg.querySelector('[name=produit]').onchange = (e) => {
    const m = liste.find((p) => p.id === e.target.value)?.moments?.[0];
    if (m) dlg.querySelector(`[name=moment][value="${m}"]`).checked = true;
  };
  dlg.onsubmit = (e) => {
    e.preventDefault(); const d = new FormData(dlg.querySelector('form'));
    if (!d.get('produit')) return;
    dlg.close(); apres({ id: nouvelId(), produit: d.get('produit'), moment: new Date().getHours() < 15 ? 'Matin' : 'Soir' });
  };
  dlg.showModal();
}

// Modifier ma routine : par moment, une ligne par étape (nom, produit, jours, monter, supprimer) et une ligne d'ajout.
function ouvrirEditeur(svg, routine, produits, apres) {
  const dlg = preparerFenetre('bt-dlg-routine');
  let etapes = structuredClone(routine.etapes).map(normaliser);
  const options = (choisi) => `<option value="">Sans produit</option>${produits.filter((p) => p.etat !== 'Fini' || p.id === choisi)
    .sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'))
    .map((p) => `<option value="${p.id}" ${p.id === choisi ? 'selected' : ''}>${echapper([p.nom, p.marque].filter(Boolean).join(' · '))}</option>`).join('')}`;
  dlg.setAttribute('aria-labelledby', 'bt-titre-routine');
  function dessiner() {
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="bt-titre-routine">Ma routine</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${MOMENTS.map((m) => `<fieldset class="gr-groupe bt-edit-moment"><legend>${m}</legend>
        ${etapes.filter((e) => e.moment === m).map((e) => `<div class="bt-edit-etape" data-id="${e.id}">
          <div class="bt-edit-haut"><input class="bt-edit-nom" value="${echapper(e.nom)}" aria-label="Étape" autocomplete="off">
            <button type="button" class="gr-icone gr-icone-discrete" data-monter aria-label="Monter">${svg('monter')}</button>
            <button type="button" class="gr-icone gr-icone-discrete" data-retirer aria-label="Supprimer">${svg('corbeille')}</button></div>
          <select class="bt-edit-produit" aria-label="Produit">${options(e.produit)}</select>
          <div class="bt-edit-deux"><select class="bt-edit-zone" aria-label="Zone">${ZONES.map((z) => `<option ${z === (e.zone ?? 'Visage') ? 'selected' : ''}>${z}</option>`).join('')}</select>
          <select class="bt-edit-condition" aria-label="Quand">${CONDITIONS.map(([v, n]) => `<option value="${v}" ${v === (e.condition ?? '') ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <label class="gr-champ bt-edit-champ-pose">Temps de pose (min)<input class="bt-edit-pose" type="number" min="0" max="120" inputmode="numeric" value="${e.pose ?? ''}"></label></div>
          <div class="bt-edit-jours" role="group" aria-label="Jours">${JOURS.map((l, i) => `<label class="gr-puce bt-puce-jour" title="${NOMS_JOURS[i]}"><input type="checkbox" value="${i}" ${e.jours?.includes(i) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        </div>`).join('')}
        <button type="button" class="gr-puce bt-ajout-etape" data-ajouter="${m}">${svg('plus')}<span>Étape</span></button>
      </fieldset>`).join('')}
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" value="enregistrer" aria-label="Enregistrer">${svg('coche')}</button></div>
    </form>`;
  }
  // lit les champs dans les étapes avant de redessiner ou d'enregistrer
  const lire = () => {
    etapes = etapes.map((e) => {
      const b = dlg.querySelector(`.bt-edit-etape[data-id="${e.id}"]`); if (!b) return e;
      return { ...e, nom: b.querySelector('.bt-edit-nom').value.trim(), produit: b.querySelector('.bt-edit-produit').value || null, zone: b.querySelector('.bt-edit-zone').value, condition: b.querySelector('.bt-edit-condition').value, pose: Math.max(0, Number(b.querySelector('.bt-edit-pose').value) || 0) || null,
        jours: [...b.querySelectorAll('.bt-edit-jours input:checked')].map((i) => Number(i.value)) };
    });
  };
  dlg.onclick = (e) => {
    const ajout = e.target.closest('[data-ajouter]');
    if (ajout) { lire(); etapes.push({ id: nouvelId(), moment: ajout.dataset.ajouter, zone: 'Visage', condition: '', nom: '', produit: null, jours: [...TOUS] }); dessiner(); dlg.querySelector(`.bt-edit-etape:last-of-type .bt-edit-nom`)?.focus(); return; }
    const b = e.target.closest('.bt-edit-etape'); if (!b) return;
    if (e.target.closest('[data-retirer]')) { lire(); etapes = etapes.filter((x) => x.id !== b.dataset.id); return dessiner(); }
    if (e.target.closest('[data-monter]')) {
      lire(); const i = etapes.findIndex((x) => x.id === b.dataset.id); const m = etapes[i].moment;
      let j = i - 1; while (j >= 0 && etapes[j].moment !== m) j--;
      if (j >= 0) [etapes[j], etapes[i]] = [etapes[i], etapes[j]];
      dessiner();
    }
  };
  // choisir un produit pour une étape sans nom lui donne le nom du produit
  dlg.onchange = (e) => {
    if (!e.target.classList.contains('bt-edit-produit')) return;
    const nom = e.target.closest('.bt-edit-etape').querySelector('.bt-edit-nom');
    if (!nom.value.trim() && e.target.value) nom.value = produits.find((p) => p.id === e.target.value)?.nom ?? '';
  };
  dlg.onsubmit = async (e) => {
    e.preventDefault(); lire();
    const r = { ...routine, etapes: etapes.filter((x) => x.nom), modifie: Date.now() };
    await enregistrerObjet(r); dlg.close(); apres(r);
  };
  dessiner();
  dlg.showModal();
}
