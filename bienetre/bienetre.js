// Sphère Bien-être : respirer (cercle animé), méditer (minuteur et cloche douce), gratitude (trois lignes par jour).
// Natures (chiffrées avant l'envoi vers Drive, jamais dans la recherche) :
//   « seance-bien-etre » {type respirer|mediter, secondes, date, exercice} · « gratitude » {id « grat-AAAA-MM-JJ », date, lignes[3]}
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets, ecrireObjet, nouvelId } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const auj = () => iso(new Date());
const veille = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - 1); return iso(x); };
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- calculs (purs) ----------
// Exercices : phases [libellé, secondes, gonflé ?]. Un cycle = la somme des phases.
export const EXERCICES = [
  { id: 'coherence', nom: 'Cohérence 5-5', phases: [['Inspire', 5, true], ['Expire', 5, false]] },
  { id: 'carre', nom: 'Carré 4-4-4-4', phases: [['Inspire', 4, true], ['Retiens', 4, true], ['Expire', 4, false], ['Pause', 4, false]] },
  { id: '478', nom: '4-7-8', phases: [['Inspire', 4, true], ['Retiens', 7, true], ['Expire', 8, false]] },
];
export const dureeCycle = (ex) => ex.phases.reduce((t, p) => t + p[1], 0);
// Nombre de cycles entiers qui tiennent dans une durée (le dernier cycle est toujours terminé).
export const cyclesPour = (ex, secondes) => Math.max(1, Math.round(secondes / dureeCycle(ex)));
// Série : jours d'affilée avec au moins une séance, aujourd'hui compris s'il y en a une, sinon à partir d'hier.
export function serieJours(dates, aujourdhui) {
  const s = new Set(dates); let d = s.has(aujourdhui) ? aujourdhui : veille(aujourdhui), n = 0;
  while (s.has(d)) { n++; d = veille(d); }
  return n;
}
export const minutes = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const seances = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'seance-bien-etre');
const noter = (type, secondes, exercice) => ecrireObjet({ id: nouvelId(), nature: 'seance-bien-etre', type, secondes, exercice, date: auj(), cree: Date.now(), modifie: Date.now() });
const puces = (nom, valeurs, courante) => `<div class="gr-puces" role="group">${valeurs.map(([v, t]) => `<button type="button" class="gr-puce" data-${nom}="${v}" aria-pressed="${String(v) === String(courante)}"><span>${t}</span></button>`).join('')}</div>`;

// ---------- Respirer ----------
export async function afficherRespirer(conteneur, svg) {
  let ex = EXERCICES[0], duree = 180, minuteurs = [], actif = false;
  const toutes = await seances();
  conteneur.innerHTML = `<div class="gr be"><div class="be-choix">${puces('ex', EXERCICES.map((e) => [e.id, e.nom]), ex.id)}${puces('duree', [[60, '1 min'], [180, '3 min'], [300, '5 min']], duree)}</div>
    <div class="be-scene"><div class="be-cercle" id="be-cercle" aria-hidden="true"></div><p class="be-texte" id="be-texte" aria-live="polite">Prêt</p><p class="be-reste" id="be-reste"></p></div>
    <button type="button" class="gr-rond be-go" id="be-go" aria-label="Commencer">${svg('lecture')}</button>
    <p class="be-total">${toutes.filter((s) => s.type === 'respirer').length} séances de respiration</p></div>`;
  const cercle = conteneur.querySelector('#be-cercle'), texte = conteneur.querySelector('#be-texte'), reste = conteneur.querySelector('#be-reste'), go = conteneur.querySelector('#be-go');
  const arreter = (fini) => { minuteurs.forEach(clearTimeout); minuteurs = []; actif = false; cercle.style.transitionDuration = '0s'; cercle.style.transform = ''; go.innerHTML = svg('lecture'); go.setAttribute('aria-label', 'Commencer'); texte.textContent = fini ? 'Bien joué' : 'Prêt'; reste.textContent = ''; if (fini) noter('respirer', duree, ex.id); };
  conteneur.firstElementChild.addEventListener('click', (e) => {
    const pe = e.target.closest('[data-ex]'), pd = e.target.closest('[data-duree]');
    if (pe && !actif) { ex = EXERCICES.find((x) => x.id === pe.dataset.ex); conteneur.querySelectorAll('[data-ex]').forEach((b) => b.setAttribute('aria-pressed', String(b === pe))); }
    if (pd && !actif) { duree = Number(pd.dataset.duree); conteneur.querySelectorAll('[data-duree]').forEach((b) => b.setAttribute('aria-pressed', String(b === pd))); }
    if (!e.target.closest('#be-go')) return;
    if (actif) return arreter(false);
    actif = true; go.innerHTML = svg('pause'); go.setAttribute('aria-label', 'Arrêter');
    const total = cyclesPour(ex, duree) * dureeCycle(ex), debut = Date.now();
    let t = 0;
    for (let c = 0; c < cyclesPour(ex, duree); c++) for (const [nom, s, gonfle] of ex.phases) {
      const quand = t; t += s;
      minuteurs.push(setTimeout(() => {
        texte.textContent = nom;
        if (!reduit()) { cercle.style.transitionDuration = s + 's'; cercle.style.transform = gonfle ? 'scale(1)' : 'scale(.55)'; }
        if (navigator.vibrate) navigator.vibrate(20);
      }, quand * 1000));
    }
    cercle.style.transform = 'scale(.55)';
    const tic = setInterval(() => { if (!actif) return clearInterval(tic); reste.textContent = minutes(Math.max(0, total - (Date.now() - debut) / 1000)); }, 250);
    minuteurs.push(setTimeout(() => { clearInterval(tic); arreter(true); }, total * 1000));
  });
}

// ---------- Méditer ----------
function cloche() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = 528; g.gain.setValueAtTime(.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(.3, a.currentTime + .05); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + 3);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 3.1);
  } catch { /* pas de son : tant pis */ }
}
export async function afficherMediter(conteneur, svg) {
  let minutesChoisies = 10, fin = 0, tic = null, son = localStorage.getItem('reves-be-son') !== '0';
  const toutes = (await seances()).filter((s) => s.type === 'mediter');
  conteneur.innerHTML = `<div class="gr be"><div class="be-choix">${puces('min', [[5, '5 min'], [10, '10 min'], [15, '15 min'], [20, '20 min']], minutesChoisies)}</div>
    <div class="be-scene"><p class="be-chrono" id="be-chrono">${minutes(minutesChoisies * 60)}</p></div>
    <div class="gr-actions"><span></span><button type="button" class="gr-rond be-go" id="be-go" aria-label="Commencer">${svg('lecture')}</button><button type="button" class="gr-icone gr-icone-discrete" id="be-son" aria-pressed="${son}" aria-label="Cloche">${svg('reveil')}</button></div>
    <p class="be-total">Série : ${serieJours(toutes.map((s) => s.date), auj())} j · ${toutes.length} séances</p></div>`;
  const chrono = conteneur.querySelector('#be-chrono'), go = conteneur.querySelector('#be-go');
  const stop = (fini) => { clearInterval(tic); tic = null; go.innerHTML = svg('lecture'); go.setAttribute('aria-label', 'Commencer'); chrono.textContent = minutes(minutesChoisies * 60); if (fini) { if (son) cloche(); noter('mediter', minutesChoisies * 60); chrono.textContent = 'Bien joué'; } };
  conteneur.firstElementChild.addEventListener('click', (e) => {
    const p = e.target.closest('[data-min]'); if (p && !tic) { minutesChoisies = Number(p.dataset.min); chrono.textContent = minutes(minutesChoisies * 60); conteneur.querySelectorAll('[data-min]').forEach((b) => b.setAttribute('aria-pressed', String(b === p))); }
    const s = e.target.closest('#be-son'); if (s) { son = !son; localStorage.setItem('reves-be-son', son ? '1' : '0'); s.setAttribute('aria-pressed', String(son)); }
    if (!e.target.closest('#be-go')) return;
    if (tic) return stop(false);
    fin = Date.now() + minutesChoisies * 60000; go.innerHTML = svg('pause'); go.setAttribute('aria-label', 'Arrêter');
    tic = setInterval(() => { if (!conteneur.isConnected) return clearInterval(tic); const r = (fin - Date.now()) / 1000; if (r <= 0) stop(true); else chrono.textContent = minutes(r); }, 500);
  });
}

// ---------- Gratitude ----------
export async function afficherGratitude(conteneur, svg) {
  const toutes = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'gratitude');
  const id = 'grat-' + auj(), aujourdhui = toutes.find((o) => o.id === id) ?? { id, nature: 'gratitude', date: auj(), lignes: ['', '', ''], cree: Date.now() };
  conteneur.innerHTML = `<div class="gr be"><h2 class="be-titre">Ma gratitude du jour</h2>
    ${[0, 1, 2].map((i) => `<label class="gr-champ"><span class="sr">Ligne ${i + 1}</span><input class="be-ligne" data-i="${i}" autocomplete="off" maxlength="140" value="${echapper(aujourdhui.lignes[i] ?? '')}" placeholder="${i + 1}."></label>`).join('')}
    <div class="gr-actions"><span></span><button type="button" class="gr-pilule" id="be-hasard" aria-label="Un souvenir heureux">${svg('etoile')}<span>Un souvenir</span></button></div>
    <blockquote class="be-souvenir" id="be-souvenir" aria-live="polite" hidden></blockquote></div>`;
  let minuteur;
  conteneur.firstElementChild.addEventListener('input', (e) => {
    const c = e.target.closest('.be-ligne'); if (!c) return;
    aujourdhui.lignes[Number(c.dataset.i)] = c.value;
    clearTimeout(minuteur); minuteur = setTimeout(() => ecrireObjet({ ...aujourdhui, modifie: Date.now() }), 400);
  });
  conteneur.querySelector('#be-hasard').onclick = () => {
    const anciennes = toutes.filter((o) => o.id !== id).flatMap((o) => o.lignes.filter(Boolean).map((l) => ({ l, d: o.date })));
    const q = conteneur.querySelector('#be-souvenir'); q.hidden = false;
    if (!anciennes.length) { q.textContent = '…'; return; }
    const p = anciennes[Math.floor(Math.random() * anciennes.length)];
    q.textContent = `${p.l} — ${new Date(p.d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
  };
}
