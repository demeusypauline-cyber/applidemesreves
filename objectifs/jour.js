// Les tâches du jour : une bulle par tâche faisable aujourd'hui, rangées par urgence, les tâches faites en bas.
// Montré en haut de l'onglet Objectifs et sur l'accueil de l'appli. Un toucher note ; le minuteur démarre puis s'arrête au second toucher.
import { echapper, annulable } from '../garde-robe/commun.js';
import { feter } from '../garde-robe/fete.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { situation, noter, pas, quantite, duree, apport, reporter, jalon } from './taches.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const R = 38, PERIM = 2 * Math.PI * R;
const NIVEAUX = [['derniere', 'Dernière chance'], ['aujourdhui', 'À faire aujourd’hui'], ['attendre', 'Peut attendre']];
const enMinutes = (t) => Math.max(1, Math.round((Date.now() - t.chrono.debut) / 60000));
function bulleTache(x, objectifs, svg) {
  const t = x.tache, part = Math.min(1, (x.fait ?? 0) / t.cible), parent = objectifs.find((o) => o.id === t.objectifId);
  const texte = x.etat === 'fait' ? '✓' : t.chrono ? duree(enMinutes(t)) : quantite(t, x.manque);
  return `<button type="button" class="ob-b" data-p="${t.priorite ?? 0}" data-tache="${t.id}" ${t.chrono ? 'data-chrono' : ''} aria-label="${echapper(t.nom)}, ${t.chrono ? 'minuteur en cours' : texte}">
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ob-b-piste" cx="50" cy="50" r="${R}"/><circle class="ob-b-arc" cx="50" cy="50" r="${R}" stroke-dasharray="${(PERIM * part).toFixed(1)} ${PERIM.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="${texte.length > 6 ? 55 : 56}" text-anchor="middle" style="font-size:${texte.length > 6 ? 13 : 16}px" data-texte>${echapper(texte)}</text></svg>
    <span class="ob-b-nom">${echapper(t.nom)}</span>${parent ? `<span class="ob-b-chemin">${echapper(parent.intitule)}</span>` : ''}</button>`;
}
function htmlJour(taches, objectifs, svg) {
  const actifs = taches.filter((t) => objectifs.some((o) => o.id === t.objectifId && o.statut === 'En cours'));
  const sits = actifs.map((t) => situation(t, aujourdhui()));
  const visibles = sits.filter((x) => x.etat === 'visible'), faites = sits.filter((x) => x.etat === 'fait');
  if (!visibles.length && !faites.length) return '';
  return `${NIVEAUX.map(([k, n]) => { const l = visibles.filter((x) => x.niveau === k).sort((a, b) => (b.tache.priorite ?? 0) - (a.tache.priorite ?? 0)); return l.length ? `<section class="ob-jour" data-n="${k}"><div class="gr-titre-groupe"><h2>${n}</h2><span>${l.length}</span></div><div class="ob-bulles">${l.map((x) => bulleTache(x, objectifs, svg)).join('')}</div></section>` : ''; }).join('')}
    ${faites.length ? `<section class="ob-jour ob-fait" data-n="fait"><div class="gr-titre-groupe"><h2>Fait aujourd’hui</h2><span>${faites.length}</span></div><div class="ob-bulles">${faites.map((x) => bulleTache(x, objectifs, svg)).join('')}</div></section>` : ''}`;
}
// Toucher une bulle : tâche simple ou compteur, +1 ; minuteur, démarre puis (au second toucher) s'arrête et note les minutes
async function toucherTache(t, objectifs) {   // renvoie vrai si un jalon de l'objectif est franchi, ou si la tâche vient d'être finie
  let nouvelle, fete = false;
  if (t.type === 'minuteur') {
    if (!t.chrono) { await enregistrerObjet({ ...t, chrono: { debut: Date.now() }, modifie: Date.now() }); return false; }
    nouvelle = noter(t, aujourdhui(), enMinutes(t)); delete nouvelle.chrono;
  } else nouvelle = noter(t, aujourdhui(), pas(t));
  delete nouvelle.reporteAu; await enregistrerObjet(nouvelle);
  if (situation(t, aujourdhui()).manque > 0 && situation(nouvelle, aujourdhui()).manque === 0) fete = true;
  const objectif = objectifs.find((o) => o.id === t.objectifId);
  if (t.alimente && objectif && objectif.cible > objectif.depart) {
    const delta = (nouvelle.journal.find((e) => e.date === aujourdhui())?.valeur ?? 0) - ((t.journal ?? []).find((e) => e.date === aujourdhui())?.valeur ?? 0);
    const val = Math.round(((objectif.actuel ?? objectif.depart) + apport(delta, t, objectif.unite)) * 100) / 100;
    const historique = [...(objectif.historique ?? []).filter((h) => h.date !== aujourdhui()), { date: aujourdhui(), valeur: val }];
    const atteint = val >= objectif.cible;
    const part = (v) => Math.max(0, Math.min(1, (v - objectif.depart) / (objectif.cible - objectif.depart))); if (jalon(part(val)) > jalon(part(objectif.actuel ?? objectif.depart))) fete = true;
    await enregistrerObjet({ ...objectif, actuel: val, historique, ...(atteint ? { statut: 'Atteint', atteintLe: aujourdhui() } : {}), modifie: Date.now() });
  }
  return fete;
}


export async function afficherJour(zone, svg, { apres = () => {} } = {}) {
  let objectifs = [], taches = [];
  const charger = async () => { const tous = (await tousLesObjets()).filter((o) => !o.supprime); objectifs = tous.filter((o) => o.nature === 'objectif'); taches = tous.filter((o) => o.nature === 'tache'); };
  const dessiner = () => { zone.innerHTML = htmlJour(taches, objectifs, svg); };
  const recharger = async () => { await charger(); dessiner(); };
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('.ob-b'); if (!b) return;
    if (tire) { tire = false; return; }   // je viens de la faire glisser : ce n'est pas un toucher
    const id = b.dataset.tache, t = taches.find((x) => x.id === id); if (!t || enCours) return;
    const parent = objectifs.find((o) => o.id === t.objectifId), demarre = t.type === 'minuteur' && !t.chrono; let fete;
    enCours = true; try { fete = await toucherTache(t, objectifs); await recharger(); } finally { enCours = false; } apres();
    // un toucher de trop se rattrape : la tâche et son objectif reviennent comme avant
    if (!demarre) annulable(`Noté : ${t.nom}`, svg, async () => { await enregistrerObjet({ ...t, modifie: Date.now() }); if (t.alimente && parent) await enregistrerObjet({ ...parent, modifie: Date.now() }); await recharger(); apres(); });
    if (fete) feter(zone.querySelector(`[data-tache="${CSS.escape(id)}"] svg`));
  });
  // glisser une bulle vers la droite : reportée à demain (ou touche « r » au clavier)
  let tire = false, doigt = null, enCours = false;
  const remettre = async (id) => { const t = taches.find((x) => x.id === id); if (!t || t.chrono || situation(t, aujourdhui()).etat !== 'visible') return; await enregistrerObjet(reporter(t, aujourdhui())); await recharger(); apres();
    annulable(`${t.nom} : demain`, svg, async () => { const u = { ...t, modifie: Date.now() }; delete u.reporteAu; await enregistrerObjet(u); await recharger(); apres(); }); };
  zone.addEventListener('pointerdown', (e) => { tire = false; const b = e.target.closest('.ob-jour:not(.ob-fait) .ob-b:not([data-chrono])'); doigt = b && !e.button ? { b, x: e.clientX, y: e.clientY, id: e.pointerId } : null; });
  zone.addEventListener('pointermove', (e) => {
    if (!doigt || e.pointerId !== doigt.id) return; const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
    if (!doigt.va) { if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return; doigt.va = true; tire = true; try { doigt.b.setPointerCapture(e.pointerId); } catch { /* pas de capture */ } }
    doigt.dx = Math.max(0, dx); doigt.b.style.translate = `${doigt.dx}px 0`; doigt.b.style.opacity = String(1 - Math.min(.6, doigt.dx / 200));
  });
  const lacher = (e) => { const d = doigt; doigt = null; if (!d?.va) return; if (e.type === 'pointerup' && d.dx > 70) remettre(d.b.dataset.tache); else { d.b.style.translate = ''; d.b.style.opacity = ''; } setTimeout(() => { tire = false; }, 60); };
  zone.addEventListener('pointerup', lacher); zone.addEventListener('pointercancel', lacher);
  zone.addEventListener('keydown', (e) => { const b = e.key === 'r' && e.target.closest('.ob-b'); if (b) remettre(b.dataset.tache); });
  const rafraichir = () => { if (!zone.isConnected) { window.removeEventListener('gr-synchronise', rafraichir); window.removeEventListener('hashchange', rafraichir); return; } recharger(); };
  window.addEventListener('gr-synchronise', rafraichir); window.addEventListener('hashchange', rafraichir);
  // minuteur en cours : le temps affiché avance (calculé depuis l'heure de départ, donc juste même si l'écran s'est éteint)
  const horloge = setInterval(() => {
    if (!zone.isConnected) return clearInterval(horloge);
    for (const b of zone.querySelectorAll('.ob-b[data-chrono]')) { const t = taches.find((x) => x.id === b.dataset.tache); if (t?.chrono) b.querySelector('[data-texte]').textContent = duree(enMinutes(t)); }
  }, 15000);
  await recharger();
}
