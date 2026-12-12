// Beauté › Routines : ma routine skin care du jour (matin, soir, corps) à cocher, avec un journal de remarques.
// La routine : un enregistrement « beaute-routine » (étapes : moment, nom, produit lié, jours de la semaine).
// Le journal : une fiche par date « beaute-jour-AAAA-MM-JJ » (étapes faites + remarque). Tout est rangé avec
// les objets de la garde-robe (synchronisation Drive et sauvegarde communes).
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, nouvelId } from '../garde-robe/donnees.js';
import { cachePhotos } from '../garde-robe/pieces.js';
import { produitsVisibles, reprendreNotion } from './inventaire.js';

export const MOMENTS = ['Matin', 'Soir', 'Corps'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const NOMS_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const TOUS = [0, 1, 2, 3, 4, 5, 6];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const decaler = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const jourSemaine = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7;   // 0 = lundi
const dateBarre = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const dateLongue = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

// Ma routine idéale de la page Skincare de Notion (visage matin et soir, corps zone par zone)
const N = (nom) => 'beaute-notion-' + nom;
const DEPART = [
  ['Matin', 'Nettoyant', null, TOUS],
  ['Matin', 'Acide azélaïque', N('acide-azelaique-nine-less'), TOUS],
  ['Matin', 'Crème solaire', N('creme-solaire-boj-beauty-of-joseon'), TOUS],
  ['Matin', 'Réapplication stick solaire', N('creme-solaire-stick-beauty-of-joseon'), TOUS],
  ['Soir', 'Huile démaquillante', N('huile-demaquillante-kore'), TOUS],
  ['Soir', 'Nettoyant', null, TOUS],
  ['Soir', 'Rétinal', N('retinal-the-ordinary'), [0, 2, 4]],
  ['Soir', 'BHA sur les zones', N('acide-salicylique-the-ordinary'), [1, 3]],
  ['Soir', 'Acide glycolique', N('acide-glycolique-the-ordinary'), [5]],
  ['Soir', 'Sérum rose', null, [6]],
  ['Soir', 'Crème hydratante', null, [0, 1, 2, 3, 4, 6]],
  ['Soir', 'Crème Madeca', N('madeca-cream-zero-centellian'), [5]],
  ['Corps', 'Dos, épaules, fesses : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 4]],
  ['Corps', 'Dos, épaules, fesses : acide salicylique', N('acide-salicylique-the-ordinary'), [2, 5]],
  ['Corps', 'Dos, épaules, fesses : niacinamide', N('niacinamide-the-ordinary'), TOUS],
  ['Corps', 'Jambes : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 4]],
  ['Corps', 'Jambes : niacinamide', N('niacinamide-the-ordinary'), TOUS],
  ['Corps', 'Coudes, genoux : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 2, 4]],
  ['Corps', 'Coudes, genoux : acide azélaïque', N('acide-azelaique-nine-less'), [1]],
  ['Corps', 'Coudes, genoux : alpha arbutine', N('alpha-arbutine-ha-the-ordinary'), [3, 5]],
  ['Corps', 'Coudes, genoux : masque rouge', N('masque-rouge-the-ordinary'), [6]],
  ['Corps', 'Coudes, genoux : niacinamide', N('niacinamide-the-ordinary'), [0, 1, 2, 4, 6]],
  ['Corps', 'Aisselles : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 2, 4]],
  ['Corps', 'Aisselles : niacinamide', N('niacinamide-the-ordinary'), TOUS],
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

export async function lireRoutine() {
  const tous = await tousLesObjets();
  const r = tous.find((o) => o.id === 'beaute-routine');
  if (r) return r.supprime ? { id: 'beaute-routine', nature: 'beaute-routine', etapes: [] } : r;
  const t = Date.now();
  const routine = { id: 'beaute-routine', nature: 'beaute-routine', etapes: DEPART.map(([moment, nom, produit, jours], i) => ({ id: 'e' + i, moment, nom, produit, jours })), cree: t, modifie: t };
  await ecrireObjet(routine); window.dispatchEvent(new Event('gr-modifie'));
  return routine;
}
export const journalBeaute = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'beaute-jour');

export async function afficherRoutine(conteneur, svg) {
  let date = aujourdhui();
  let vue = 'jour';
  await reprendreNotion();   // les étapes de départ renvoient vers les produits repris de Notion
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
      <div id="bt-contexte" class="bt-contexte" role="group" aria-label="Ma journée"></div>
      <div id="bt-moments" class="bt-moments"></div>
      <section class="gr-stat bt-bas" id="bt-extras-bloc"><div class="gr-titre-groupe"><h2>Hors routine</h2><button type="button" class="gr-icone" id="bt-ajouter-extra" aria-label="Ajouter un produit hors routine">${svg('plus')}</button></div><ul class="bt-etapes" id="bt-extras"></ul></section>
      <section class="gr-stat bt-bas" id="bt-peau-bloc"><div class="gr-titre-groupe"><h2>Ma peau</h2><button type="button" class="gr-icone" id="bt-ajouter-symptome" aria-label="Ajouter un symptôme">${svg('plus')}</button></div><ul class="bt-peau" id="bt-peau"></ul></section>
      <section class="gr-stat bt-bas"><label class="gr-champ bt-remarque">Remarque<textarea id="bt-remarque" rows="3"></textarea></label></section>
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

  // Planning : 3 jours à la fois, on défile vers le futur ; matin, soir et corps en listes de produits par jour.
  // Appui long puis glisser (ou simple toucher) pour déplacer un produit vers un autre jour : la routine se met à jour.
  const NB_JOURS = 84;
  async function dessinerSemaine() {
    const auj = aujourdhui();
    const debut = decaler(auj, -jourSemaine(auj));   // lundi de cette semaine
    const jours = Array.from({ length: NB_JOURS }, (_, i) => decaler(debut, i));
    const zonePlan = ecran.querySelector('#bt-semaine');
    const avant = zonePlan.querySelector('.bt-plan')?.scrollLeft ?? null;
    const extras = new Map();
    for (const x of journal) for (const e of x.extras ?? []) { if (!extras.has(x.date)) extras.set(x.date, []); extras.get(x.date).push(e); }
    const mini = async (p) => { const u = p ? await photo(p.id) : ''; return `<span class="bt-mini">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>`; };
    const cache = new Map();
    const vignette = async (p) => { if (!p) return await mini(null); if (!cache.has(p.id)) cache.set(p.id, await mini(p)); return cache.get(p.id); };
    const colonnes = await Promise.all(jours.map(async (d) => {
      const jour = jourSemaine(d);
      const blocs = await Promise.all(MOMENTS.map(async (m) => {
        const groupes = new Map();
        for (const e of routine.etapes.filter((x) => x.moment === m && x.jours?.includes(jour))) {
          const cle = e.produit ?? 'n' + e.nom.toLowerCase();
          if (!groupes.has(cle)) groupes.set(cle, []);
          groupes.get(cle).push(e);
        }
        const lignes = await Promise.all([...groupes.values()].map(async (es) => {
          const p = parId().get(es[0].produit);
          // moment conseillé du produit : soleil / lune ; un avertissement si je le place à l'autre moment
          const conseil = (p?.moments ?? []).filter((x) => x === 'Matin' || x === 'Soir');
          const alerte = (m === 'Matin' || m === 'Soir') && conseil.length && !conseil.includes(m);
          const ico = conseil.length ? `<span class="bt-conseil" aria-hidden="true">${conseil.map(forme).join('')}</span>` : '';
          const avert = alerte ? `<span class="bt-alerte" role="img" aria-label="Conseillé plutôt le ${conseil.join(' et le ').toLowerCase()}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9.5 16.5h-19z" stroke-linejoin="round"/><path d="M12 10v4.5M12 17.2v.1" stroke-linecap="round"/></svg></span>` : '';
          return `<li class="bt-puce-plan" ${alerte ? 'data-alerte="true"' : ''} data-etapes="${es.map((e) => e.id).join(',')}" data-jour="${d}" data-moment="${m}" tabindex="0">${avert}${await vignette(p)}<b>${echapper(p ? p.nom : es[0].nom)}</b>${ico}</li>`;
        }));
        const hors = await Promise.all((extras.get(d) ?? []).filter((e) => e.moment === m).map(async (e) => {
          const p = parId().get(e.produit);
          return `<li class="bt-puce-plan bt-puce-extra" data-moment="${m}" title="Hors routine">${await vignette(p)}<b>${echapper(p?.nom ?? e.nom ?? 'Produit')}</b></li>`;
        }));
        const tout = [...lignes, ...hors];
        return tout.length ? `<section class="bt-plan-moment" data-moment="${m}"><h3 aria-label="${m}">${forme(m)}</h3><ul>${tout.join('')}</ul></section>` : '';
      }));
      return `<div class="bt-plan-jour" data-colonne="${d}" data-aujourdhui="${d === auj}">
        <button type="button" class="bt-tete-jour" data-ouvrir="${d}" data-aujourdhui="${d === auj}" aria-label="${dateLongue(d)}"><span>${NOMS_JOURS[jour].slice(0, 3)}.</span><b>${Number(d.slice(8))}</b></button>
        ${blocs.join('') || '<p class="bt-plan-vide" aria-hidden="true">·</p>'}</div>`;
    }));
    zonePlan.innerHTML = `<div class="bt-plan" tabindex="0" aria-label="Planning des produits">${colonnes.join('')}</div>`;
    const plan = zonePlan.querySelector('.bt-plan');
    const largeur = () => plan.firstElementChild.getBoundingClientRect().width + 8;
    const titre = () => {
      const i = Math.min(NB_JOURS - 1, Math.round(plan.scrollLeft / largeur()));
      ecran.querySelector('#bt-date').textContent = new Date(jours[i] + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    };
    plan.addEventListener('scroll', titre, { passive: true });
    const aller = avant ?? (jours.indexOf(auj) * largeur());
    plan.scrollLeft = aller; titre();
    ecran.querySelector('[data-decaler="1"]').disabled = false;
    brancherDeplacement(plan);
  }

  // déplacer un produit vers un autre jour = changer ses jours dans la routine
  async function deplacer(etapes, de, vers) {
    const src = jourSemaine(de), cible = jourSemaine(vers);
    if (src === cible) return;
    const ids = new Set(etapes);
    routine = { ...routine, etapes: routine.etapes.map((e) => ids.has(e.id) ? { ...e, jours: [...new Set([...(e.jours ?? []).filter((x) => x !== src), cible])].sort() } : e), modifie: Date.now() };
    await enregistrerObjet(routine); dessiner();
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
      choisirJour(el.querySelector('b').textContent, el.dataset.etapes.split(','), el.dataset.jour);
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
    const jour = jourSemaine(date);
    ecran.querySelector('#bt-date').textContent = date === aujourdhui() ? `Aujourd’hui · ${dateBarre(date)}` : dateBarre(date);
    ecran.querySelector('[data-decaler="1"]').disabled = date >= aujourdhui();
    // douche prise ? sortie dehors ? (ça change ce que je mets sur ma peau : nettoyant, crème solaire, salicylique…)
    ecran.querySelector('#bt-contexte').innerHTML = `<button type="button" class="gr-puce bt-ctx" data-ctx="douche" aria-pressed="${!!j?.douche}" aria-label="J’ai pris une douche" title="Douche prise">${svg('douche')}</button>
      <button type="button" class="gr-puce bt-ctx" data-ctx="dehors" aria-pressed="${!!j?.dehors}" aria-label="Je suis sortie dehors" title="Sortie dehors">${svg('nuageSoleil')}</button>`;
    const pid = parId();
    const blocs = await Promise.all(MOMENTS.map(async (m) => {
      const etapes = routine.etapes.filter((e) => e.moment === m && e.jours?.includes(jour));
      if (!etapes.length) return '';
      const lignes = await Promise.all(etapes.map(async (e) => {
        const p = pid.get(e.produit); const u = p ? await photo(p.id) : '';
        const titre = p ? p.nom : e.nom, sous = p ? [e.nom.toLowerCase() === p.nom.toLowerCase() ? '' : e.nom, p.marque].filter(Boolean).join(' · ') : '';
        return `<li><label class="bt-etape"><input type="checkbox" value="${e.id}" ${faits.has(e.id) ? 'checked' : ''}>
          <span class="bt-coche" aria-hidden="true"></span>
          <span class="bt-photo" aria-hidden="true">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>
          <span class="gr-infos"><b>${echapper(titre)}</b>${sous ? `<span>${echapper(sous)}</span>` : ''}</span></label></li>`;
      }));
      const n = etapes.filter((e) => faits.has(e.id)).length;
      return `<section class="gr-stat bt-moment" data-moment="${m}"><div class="gr-titre-groupe"><h2>${m}</h2><span>${n}/${etapes.length}</span></div><ul class="bt-etapes">${lignes.join('')}</ul></section>`;
    }));
    ecran.querySelector('#bt-moments').innerHTML = blocs.join('') || '<p class="gr-vide">Aucune étape ce jour-là.</p>';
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
    const zone = ecran.querySelector('#bt-remarque');
    if (document.activeElement !== zone) zone.value = j?.remarque ?? '';
    // journal : les jours notés (étapes faites ou remarque), du plus récent au plus ancien
    const notes = journal.filter((x) => x.faits?.length || x.remarque).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    ecran.querySelector('#bt-journal').innerHTML = notes.length ? notes.map((x) => `<li><button type="button" class="gr-ligne gr-ligne-jour" data-date="${x.date}">
      <span class="gr-infos"><b>${dateLongue(x.date)}</b>${x.remarque ? `<span class="bt-texte">${echapper(x.remarque)}</span>` : ''}</span>
      <span class="gr-compte">${x.faits?.length ?? 0}</span></button></li>`).join('') : '<li class="gr-vide"><p>Rien de noté.</p></li>';
  }

  async function garder(changement, pour = date) {
    const j = journal.find((x) => x.date === pour) ?? { id: 'beaute-jour-' + pour, nature: 'beaute-jour', date: pour, faits: [], remarque: '', cree: Date.now() };
    const nouvelle = { ...j, ...changement, modifie: Date.now() };
    await enregistrerObjet(nouvelle);
    journal = [...journal.filter((x) => x.id !== nouvelle.id), nouvelle];
  }

  ecran.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ctx]'); if (!b) return;
    await garder({ [b.dataset.ctx]: !fiche()?.[b.dataset.ctx] }); dessiner();
  });
  ecran.addEventListener('change', async (e) => {
    if (e.target.type !== 'checkbox') return;
    const faits = new Set(fiche()?.faits ?? []);
    if (e.target.checked) faits.add(e.target.value); else faits.delete(e.target.value);
    await garder({ faits: [...faits] }); dessiner();
  });
  let attente;
  ecran.querySelector('#bt-remarque').addEventListener('input', (e) => {
    clearTimeout(attente); const texte = e.target.value; const pour = date;
    attente = setTimeout(async () => { if (pour === date) { await garder({ remarque: texte.trim() }); dessiner(); } }, 600);
  });
  ecran.addEventListener('click', (e) => {
    const sy = e.target.closest('[data-symptome]'); if (sy) {
      const peau = { ...(fiche()?.peau ?? {}) }; const n = ((peau[sy.dataset.symptome] ?? 0) + 1) % 4;
      if (n) peau[sy.dataset.symptome] = n; else delete peau[sy.dataset.symptome];
      return garder({ peau }).then(dessiner);
    }
    if (e.target.closest('#bt-ajouter-symptome')) return ouvrirSymptome(svg, symptomes, async (liste) => { symptomes = liste; dessiner(); });
    const rx = e.target.closest('[data-retirer-extra]'); if (rx) return garder({ extras: (fiche()?.extras ?? []).filter((x) => x.id !== rx.dataset.retirerExtra) }).then(dessiner);
    if (e.target.closest('#bt-ajouter-extra')) return ouvrirExtra(svg, produits, FORMES, async (x) => { await garder({ extras: [...(fiche()?.extras ?? []), x] }); dessiner(); });
    const v = e.target.closest('[data-vue]'); if (v) { vue = v.dataset.vue; return dessiner(); }
    const o = e.target.closest('[data-ouvrir]'); if (o) { date = o.dataset.ouvrir; vue = 'jour'; return dessiner(); }
    const d = e.target.closest('[data-decaler]'); if (d) { if (vue === 'semaine') { const pl = ecran.querySelector('.bt-plan'); pl?.scrollBy({ left: Number(d.dataset.decaler) * (pl.firstElementChild.getBoundingClientRect().width + 8) * 3, behavior: 'smooth' }); return; }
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
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule" value="ajouter">Ajouter</button></div></form>`;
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
    <label class="gr-champ">Produit<select name="produit" required><option value="">Choisir…</option>${liste.map((p) => `<option value="${p.id}">${echapper([p.nom, p.marque].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>
    <fieldset class="gr-groupe"><legend>Moment</legend><div class="gr-puces" role="group">${MOMENTS.map((m, i) => `<label class="gr-puce bt-puce-moment"><input type="radio" name="moment" value="${m}" ${i === 0 ? 'checked' : ''}><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FORMES[m]}</svg>${m}</span></label>`).join('')}</div></fieldset>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule" value="ajouter">Ajouter</button></div></form>`;
  // le moment conseillé du produit est proposé d'office
  dlg.querySelector('[name=produit]').onchange = (e) => {
    const m = liste.find((p) => p.id === e.target.value)?.moments?.[0];
    if (m) dlg.querySelector(`[name=moment][value="${m}"]`).checked = true;
  };
  dlg.onsubmit = (e) => {
    e.preventDefault(); const d = new FormData(dlg.querySelector('form'));
    if (!d.get('produit')) return;
    dlg.close(); apres({ id: nouvelId(), produit: d.get('produit'), moment: d.get('moment') });
  };
  dlg.showModal();
}

// Modifier ma routine : par moment, une ligne par étape (nom, produit, jours, monter, supprimer) et une ligne d'ajout.
function ouvrirEditeur(svg, routine, produits, apres) {
  const dlg = preparerFenetre('bt-dlg-routine');
  let etapes = structuredClone(routine.etapes);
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
          <div class="bt-edit-jours" role="group" aria-label="Jours">${JOURS.map((l, i) => `<label class="gr-puce bt-puce-jour" title="${NOMS_JOURS[i]}"><input type="checkbox" value="${i}" ${e.jours?.includes(i) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        </div>`).join('')}
        <button type="button" class="gr-puce bt-ajout-etape" data-ajouter="${m}">${svg('plus')}<span>Étape</span></button>
      </fieldset>`).join('')}
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule" value="enregistrer">Enregistrer</button></div>
    </form>`;
  }
  // lit les champs dans les étapes avant de redessiner ou d'enregistrer
  const lire = () => {
    etapes = etapes.map((e) => {
      const b = dlg.querySelector(`.bt-edit-etape[data-id="${e.id}"]`); if (!b) return e;
      return { ...e, nom: b.querySelector('.bt-edit-nom').value.trim(), produit: b.querySelector('.bt-edit-produit').value || null,
        jours: [...b.querySelectorAll('.bt-edit-jours input:checked')].map((i) => Number(i.value)) };
    });
  };
  dlg.onclick = (e) => {
    const ajout = e.target.closest('[data-ajouter]');
    if (ajout) { lire(); etapes.push({ id: nouvelId(), moment: ajout.dataset.ajouter, nom: '', produit: null, jours: [...TOUS] }); dessiner(); dlg.querySelector(`.bt-edit-etape:last-of-type .bt-edit-nom`)?.focus(); return; }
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
