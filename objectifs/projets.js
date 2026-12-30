// Objectifs › Suivi › Projets : le temps passé sur chaque projet. Un chrono par projet (un seul tourne à la fois),
// le temps d'aujourd'hui et de la semaine (lundi à dimanche), et du temps ajouté à la main si j'ai oublié le chrono.
// Chaque projet est un objet de nature « projet » rangé avec les objets de la garde-robe (synchronisation Drive et
// sauvegarde communes) : { nom, teinte, archive, sessions: [{ id, debut, fin }] (en ms), enCours: ms ou null }.
import { annulable, echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

// Palette stricte (framboise, rose doux, jaune beurre, wine, blush) ; les anciennes teintes sont reprises
const TEINTES = [['Framboise', 'var(--framboise)'], ['Rose doux', 'var(--rose-doux)'], ['Rose bonbon', 'var(--jaune-beurre)'], ['Wine', 'var(--wine)'], ['Blush', 'var(--blush)'], ['Corail', 'var(--d-corail)'], ['Miel', 'var(--d-miel)'], ['Menthe', 'var(--d-menthe)'], ['Ciel', 'var(--d-ciel)'], ['Lavande', 'var(--d-lavande)']];
const ANCIENNES = { 'var(--rose-sphere)': 0, 'var(--bleu)': 1, 'var(--menthe)': 2, 'var(--peche)': 3, 'var(--lavande)': 4, 'var(--jaune)': 2, 'var(--framboise-profond)': 3, 'var(--texte-2)': 4 };
export const teinte = (t) => (t in ANCIENNES ? TEINTES[ANCIENNES[t]][1] : t);
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const minuit = (jour) => new Date(jour + 'T00:00:00').getTime();
const plusJours = (jour, n) => { const d = new Date(jour + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const lundi = (jour) => { const d = new Date(jour + 'T12:00:00'); return plusJours(jour, -((d.getDay() + 6) % 7)); };

// Le même écran sert aux hobbies (sphère Loisir) : seuls la nature et les mots changent.
export const PROJETS = { nature: 'projet', nouveau: 'Nouveau projet', premier: 'Mon premier projet', supprimer: 'Supprimer le projet' };
export const projetsVisibles = async (genre = PROJETS) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === genre.nature).map((p) => ({ ...p, teinte: teinte(p.teinte) }));

// Temps passé (ms) entre deux instants, chrono en cours compris ; une session à cheval sur minuit compte pour chaque jour
export function tempsEntre(p, a, b, maintenant = Date.now()) {
  const morceaux = [...(p.sessions ?? []), ...(p.enCours ? [{ debut: p.enCours, fin: maintenant }] : [])];
  return morceaux.reduce((t, s) => t + Math.max(0, Math.min(b, s.fin) - Math.max(a, s.debut)), 0);
}
export const tempsDuJour = (p, jour, maintenant) => tempsEntre(p, minuit(jour), minuit(plusJours(jour, 1)), maintenant);
export const tempsSemaine = (p, jour, maintenant) => { const l = lundi(jour); return tempsEntre(p, minuit(l), minuit(plusJours(l, 7)), maintenant); };

// 1 h 05, 12 min ; chrono : 1:05:09
export const duree = (ms) => { const m = Math.floor(ms / 6e4); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const chrono = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

// Lancer ou arrêter le chrono d'un projet ; lancer arrête celui qui tournait
export async function basculer(projets, id, maintenant = Date.now()) {
  const arreter = (p) => ({ ...p, enCours: null, modifie: maintenant, sessions: maintenant - p.enCours >= 5000 ? [...(p.sessions ?? []), { id: nouvelId(), debut: p.enCours, fin: maintenant }] : p.sessions ?? [] });
  const cible = projets.find((p) => p.id === id);
  for (const p of projets) if (p.enCours && p.id !== id) await enregistrerObjet(arreter(p));
  await enregistrerObjet(cible.enCours ? arreter(cible) : { ...cible, enCours: maintenant, modifie: maintenant });
}

export async function afficherProjets(conteneur, svg, genre = PROJETS) {
  let projets = await projetsVisibles(genre);
  conteneur.innerHTML = `<div class="gr pj"><section class="gr-tuiles" id="pj-resume"></section><div id="pj-liste"></div>
    <button type="button" class="gr-plus" id="pj-ajouter" aria-label="${genre.nouveau}">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.pj');

  function dessiner() {
    const jour = iso(new Date()), now = Date.now();
    const actifs = projets.filter((p) => !p.archive);
    const semaine = new Map(actifs.map((p) => [p.id, tempsSemaine(p, jour, now)]));
    const max = Math.max(1, ...semaine.values());
    const totalJour = actifs.reduce((t, p) => t + tempsDuJour(p, jour, now), 0);
    const totalSemaine = [...semaine.values()].reduce((a, b) => a + b, 0);
    const tuile = (nom, v, teinte, icone, live) => `<div class="gr-tuile gr-tuile-teinte" style="--t:${teinte}"><span class="gr-tuile-icone">${svg(icone)}</span><h2>${nom}</h2><b${live ? ` data-live="${live}"` : ''}>${duree(v)}</b></div>`;
    ecran.querySelector('#pj-resume').innerHTML = projets.length ? tuile('Aujourd’hui', totalJour, 'var(--jaune-beurre)', 'chrono', 'jour') + tuile('Cette semaine', totalSemaine, 'var(--rose-doux)', 'planning', 'semaine') : '';
    const archives = projets.filter((p) => p.archive);
    ecran.querySelector('#pj-liste').innerHTML = !projets.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${genre.premier}</span></button></div>`
      : `<ul class="pj-cartes">${[...actifs].sort((a, b) => (b.enCours ? 1 : 0) - (a.enCours ? 1 : 0) || semaine.get(b.id) - semaine.get(a.id) || a.nom.localeCompare(b.nom)).map((p) => `
          <li class="gr-stat pj-carte" data-id="${p.id}"${p.enCours ? ' data-actif' : ''} style="--c:${p.teinte}">
            <button type="button" class="pj-ouvrir" data-ouvrir="${p.id}"><b>${echapper(p.nom)}</b>
              <span class="pj-temps">${p.enCours ? `<span class="pj-live" data-live="${p.id}">${chrono(now - p.enCours)}</span>` : ''}<span>Aujourd’hui ${duree(tempsDuJour(p, jour, now))} · semaine ${duree(semaine.get(p.id))}</span></span>
              <span class="pj-barre" aria-hidden="true"><i style="inline-size:${semaine.get(p.id) / max * 100}%"></i></span></button>
            <button type="button" class="pj-chrono" data-chrono="${p.id}" aria-label="${p.enCours ? 'Arrêter' : 'Lancer'} le chrono : ${echapper(p.nom)}" aria-pressed="${!!p.enCours}">${svg(p.enCours ? 'pause' : 'lecture')}</button>
          </li>`).join('')}</ul>
        ${archives.length ? `<div class="gr-titre-groupe"><h2>Archivés</h2><span>${archives.length}</span></div><ul class="pj-archives">${archives.map((p) => `<li><button type="button" class="gr-puce" data-ouvrir="${p.id}"><i class="cy-pastille" style="background:${p.teinte}"></i>${echapper(p.nom)}</button></li>`).join('')}</ul>` : ''}`;
  }

  // le chrono en cours avance chaque seconde
  const minuterie = setInterval(() => {
    if (!ecran.isConnected) return clearInterval(minuterie);
    if (!projets.some((p) => p.enCours)) return;
    const now = Date.now(), jour = iso(now);
    for (const el of ecran.querySelectorAll('[data-live]')) {
      const k = el.dataset.live, actifs = projets.filter((p) => !p.archive);
      if (k === 'jour') el.textContent = duree(actifs.reduce((t, p) => t + tempsDuJour(p, jour, now), 0));
      else if (k === 'semaine') el.textContent = duree(actifs.reduce((t, p) => t + tempsSemaine(p, jour, now), 0));
      else { const p = projets.find((x) => x.id === k); if (p?.enCours) el.textContent = chrono(now - p.enCours); }
    }
  }, 1000);

  const recharger = async () => { if (!ecran.isConnected) return; projets = await projetsVisibles(genre); dessiner(); };
  ecran.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-chrono]'); if (c) { await basculer(projets, c.dataset.chrono); return recharger(); }
    if (e.target.closest('#pj-ajouter, [data-ajouter]')) return ouvrirProjet(svg, null, recharger, genre);
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirProjet(svg, projets.find((p) => p.id === o.dataset.ouvrir), recharger, genre);
  });
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  dessiner();
}

// Fenêtre d'un projet (ou nouveau projet) : nom, teinte ; ajouter du temps, dernières sessions ; archiver, supprimer
function ouvrirProjet(svg, projet, apres, genre) {
  const dlg = preparerFenetre('pj-dlg-projet');
  dlg.setAttribute('aria-labelledby', 'pj-titre');
  let p = projet ? structuredClone(projet) : { id: nouvelId(), nature: genre.nature, nom: '', teinte: TEINTES[0][1], archive: false, sessions: [], enCours: null, cree: Date.now() };
  const garder = async () => { await enregistrerObjet({ ...p, modifie: Date.now() }); await apres(); };
  const dessiner = () => {
    const sessions = [...p.sessions].sort((a, b) => b.debut - a.debut).slice(0, 15);
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="pj-titre">${projet ? echapper(p.nom) : genre.nouveau}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(p.nom)}"></label>
      <fieldset class="gr-groupe"><legend>Teinte</legend><div class="gr-puces">${TEINTES.map(([nom, c]) => `<label class="gr-puce"><input type="radio" name="teinte" value="${c}" ${c === p.teinte ? 'checked' : ''}><i class="cy-pastille" style="background:${c}"></i>${nom}</label>`).join('')}</div></fieldset>
      ${projet ? `<fieldset class="gr-groupe"><legend>Ajouter du temps</legend><div class="pj-ajout">
          <input type="date" name="jour" value="${iso(new Date())}" aria-label="Jour"><input type="number" name="minutes" min="1" max="1440" inputmode="numeric" placeholder="min" aria-label="Minutes">
          <button type="button" class="gr-rond" id="pj-ajout-temps" aria-label="Ajouter">${svg('plus')}</button></div></fieldset>
        ${sessions.length ? `<ul class="vie-periodes pj-sessions">${sessions.map((s) => `<li><span>${new Date(s.debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · <b>${duree(s.fin - s.debut)}</b></span><button type="button" class="gr-icone gr-icone-discrete" data-retirer-session="${s.id}" aria-label="Retirer">${svg('fermer')}</button></li>`).join('')}</ul>` : ''}` : ''}
      <div class="gr-actions">${projet ? `<button type="button" class="gr-icone gr-icone-discrete" id="pj-supprimer" aria-label="${genre.supprimer}">${svg('corbeille')}</button>
        <button type="button" class="gr-puce" id="pj-archiver">${p.archive ? 'Réactiver' : 'Archiver'}</button>` : '<span></span><span></span>'}
        <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  };
  const lire = () => { const f = dlg.querySelector('form'); p.nom = f.nom.value.trim() || projet?.nom || ''; p.teinte = f.teinte.value; };
  dlg.onclick = async (e) => {
    if (e.target.closest('#pj-ajout-temps')) {
      const f = dlg.querySelector('form'); const m = Number(f.minutes.value); if (!(m > 0) || !f.jour.value) return;
      lire(); const debut = new Date(f.jour.value + 'T12:00:00').getTime();
      p.sessions = [...p.sessions, { id: nouvelId(), debut, fin: debut + m * 6e4, main: true }];
      await garder(); dessiner(); return;
    }
    const r = e.target.closest('[data-retirer-session]');
    if (r) { lire(); const avant = p.sessions; p.sessions = p.sessions.filter((s) => s.id !== r.dataset.retirerSession); await garder(); dessiner(); annulable('Temps retiré', svg, async () => { p.sessions = avant; await garder(); if (dlg.open) { lire(); dessiner(); } }); return; }
    if (e.target.closest('#pj-archiver')) { lire(); p.archive = !p.archive; if (p.archive && p.enCours) { p.sessions.push({ id: nouvelId(), debut: p.enCours, fin: Date.now() }); p.enCours = null; } dlg.close(); await garder(); return; }
    if (e.target.closest('#pj-supprimer')) { dlg.close(); const { supprimerAnnulable } = await import('../garde-robe/commun.js'); await supprimerAnnulable(p, p.nom, svg); await apres(); }
  };
  dlg.onsubmit = async (e) => { e.preventDefault(); lire(); if (!p.nom) return; dlg.close(); await garder(); };
  dessiner();
  dlg.showModal();
}
