// Les tâches du jour : une bulle par tâche faisable aujourd'hui, rangées par urgence, les tâches faites en bas.
// Montré en haut de l'onglet Objectifs et sur l'accueil de l'appli. Un toucher note ; le minuteur démarre puis s'arrête au second toucher.
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { situation, noter, pas, quantite, duree, apport } from './taches.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const R = 38, PERIM = 2 * Math.PI * R;
const NIVEAUX = [['derniere', 'Dernière chance'], ['aujourdhui', 'À faire aujourd’hui'], ['attendre', 'Peut attendre']];
const enMinutes = (t) => Math.max(1, Math.round((Date.now() - t.chrono.debut) / 60000));
function bulleTache(x, objectifs, svg) {
  const t = x.tache, part = Math.min(1, (x.fait ?? 0) / t.cible), parent = objectifs.find((o) => o.id === t.objectifId);
  const texte = x.etat === 'fait' ? '✓' : t.chrono ? duree(enMinutes(t)) : quantite(t, x.manque);
  return `<button type="button" class="ob-b" data-tache="${t.id}" ${t.chrono ? 'data-chrono' : ''} aria-label="${echapper(t.nom)}, ${t.chrono ? 'minuteur en cours' : texte}">
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ob-b-piste" cx="50" cy="50" r="${R}"/><circle class="ob-b-arc" cx="50" cy="50" r="${R}" stroke-dasharray="${(PERIM * part).toFixed(1)} ${PERIM.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="${texte.length > 6 ? 55 : 56}" text-anchor="middle" style="font-size:${texte.length > 6 ? 13 : 16}px" data-texte>${echapper(texte)}</text></svg>
    <span class="ob-b-nom">${echapper(t.nom)}</span>${parent ? `<span class="ob-b-chemin">${echapper(parent.intitule)}</span>` : ''}</button>`;
}
function htmlJour(taches, objectifs, svg) {
  const actifs = taches.filter((t) => objectifs.some((o) => o.id === t.objectifId && o.statut === 'En cours'));
  const sits = actifs.map((t) => situation(t, aujourdhui()));
  const visibles = sits.filter((x) => x.etat === 'visible'), faites = sits.filter((x) => x.etat === 'fait');
  if (!visibles.length && !faites.length) return '';
  return `${NIVEAUX.map(([k, n]) => { const l = visibles.filter((x) => x.niveau === k); return l.length ? `<section class="ob-jour" data-n="${k}"><div class="gr-titre-groupe"><h2>${n}</h2><span>${l.length}</span></div><div class="ob-bulles">${l.map((x) => bulleTache(x, objectifs, svg)).join('')}</div></section>` : ''; }).join('')}
    ${faites.length ? `<section class="ob-jour ob-fait" data-n="fait"><div class="gr-titre-groupe"><h2>Fait aujourd’hui</h2><span>${faites.length}</span></div><div class="ob-bulles">${faites.map((x) => bulleTache(x, objectifs, svg)).join('')}</div></section>` : ''}`;
}
// Toucher une bulle : tâche simple ou compteur, +1 ; minuteur, démarre puis (au second toucher) s'arrête et note les minutes
async function toucherTache(t, objectifs) {
  let nouvelle;
  if (t.type === 'minuteur') {
    if (!t.chrono) return enregistrerObjet({ ...t, chrono: { debut: Date.now() }, modifie: Date.now() });
    nouvelle = noter(t, aujourdhui(), enMinutes(t)); delete nouvelle.chrono;
  } else nouvelle = noter(t, aujourdhui(), pas(t));
  await enregistrerObjet(nouvelle);
  const objectif = objectifs.find((o) => o.id === t.objectifId);
  if (t.alimente && objectif && objectif.cible > objectif.depart) {
    const delta = (nouvelle.journal.find((e) => e.date === aujourdhui())?.valeur ?? 0) - (t.journal.find((e) => e.date === aujourdhui())?.valeur ?? 0);
    const val = Math.round(((objectif.actuel ?? objectif.depart) + apport(delta, t, objectif.unite)) * 100) / 100;
    const historique = [...(objectif.historique ?? []).filter((h) => h.date !== aujourdhui()), { date: aujourdhui(), valeur: val }];
    const atteint = val >= objectif.cible;
    await enregistrerObjet({ ...objectif, actuel: val, historique, ...(atteint ? { statut: 'Atteint', atteintLe: aujourdhui() } : {}), modifie: Date.now() });
  }
}


export async function afficherJour(zone, svg, { apres = () => {} } = {}) {
  let objectifs = [], taches = [];
  const charger = async () => { const tous = (await tousLesObjets()).filter((o) => !o.supprime); objectifs = tous.filter((o) => o.nature === 'objectif'); taches = tous.filter((o) => o.nature === 'tache'); };
  const dessiner = () => { zone.innerHTML = htmlJour(taches, objectifs, svg); };
  const recharger = async () => { await charger(); dessiner(); };
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('.ob-b'); if (!b) return;
    await toucherTache(taches.find((t) => t.id === b.dataset.tache), objectifs); await recharger(); apres();
  });
  const rafraichir = () => { if (!zone.isConnected) { window.removeEventListener('gr-synchronise', rafraichir); window.removeEventListener('hashchange', rafraichir); return; } recharger(); };
  window.addEventListener('gr-synchronise', rafraichir); window.addEventListener('hashchange', rafraichir);
  // minuteur en cours : le temps affiché avance (calculé depuis l'heure de départ, donc juste même si l'écran s'est éteint)
  const horloge = setInterval(() => {
    if (!zone.isConnected) return clearInterval(horloge);
    for (const b of zone.querySelectorAll('.ob-b[data-chrono]')) { const t = taches.find((x) => x.id === b.dataset.tache); if (t?.chrono) b.querySelector('[data-texte]').textContent = duree(enMinutes(t)); }
  }, 15000);
  await recharger();
}
