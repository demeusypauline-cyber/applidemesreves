// Objectifs › Objectifs : mes objectifs, formulés obligatoirement avec la méthode SMART
// (Spécifique, Mesurable, Atteignable, Réaliste, Temporel). Un objectif ne s'enregistre que si les cinq sont remplis.
// Ensuite je note où j'en suis ; l'appli compare à ce que je devrais avoir atteint aujourd'hui (progression régulière
// du départ à la date limite) et dit si je suis en avance ou en retard.
// Rangés avec les objets de la garde-robe (nature « objectif ») : synchronisation Drive et sauvegarde communes.
import { echapper, preparerFenetre, annulable, informer, plusMois } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { actualiserSuivis, objectifsEnPause, sourcesPossibles, enTexte, depuisTexte } from './auto.js';
import { TYPES_TACHE, PERIODES, JOURS_SEMAINE, tacheConseillee, situation, phrase, enfantsDe, parentsPossibles, cheminDe, partFaite, PRIORITES, reporter, jalon } from './taches.js';
import { feter } from '../garde-robe/fete.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const nombre = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR');
const STATUTS = ['En cours', 'Atteint', 'Abandonné'];
const LETTRES = [['S', 'Spécifique'], ['M', 'Mesurable'], ['A', 'Atteignable'], ['R', 'Réaliste'], ['T', 'Temporel']];

export const objectifsVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'objectif');
export const tachesVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'tache');

// Où j'en suis : part faite (0 à 1), part attendue aujourd'hui, jours restants, avance ou retard
// Un objectif qui a des sous-objectifs : sa part faite est la moyenne de la leur (tous = les autres objectifs)
const partPropre = (o) => { const total = o.cible - o.depart; return total ? Math.max(0, Math.min(1, ((o.actuel ?? o.depart) - o.depart) / total)) : 1; };
export function avancement(o, jour = aujourdhui(), tous = []) {
  const fait = enfantsDe(o.id, tous).length ? partFaite(o, tous, partPropre) : partPropre(o);
  const duree = Math.max(1, ecart(o.debut, o.echeance));
  const attendu = Math.max(0, Math.min(1, ecart(o.debut, jour) / duree));
  const restants = ecart(jour, o.echeance);
  const etat = o.statut !== 'En cours' ? o.statut : fait >= 1 ? 'Atteint' : restants < 0 ? 'Dépassé' : fait + 0.001 >= attendu ? 'En avance' : 'En retard';
  return { fait, attendu, restants, etat };
}

// Date d'arrivée si je continue au rythme observé depuis le départ (part faite ÷ jours écoulés) ; rien sans progrès ni recul de plus d'un jour
export function previsionFin(o, jour = aujourdhui(), fait = null) {
  if (o.statut !== 'En cours') return null;
  const part = fait ?? partPropre(o), ecoules = ecart(o.debut, jour);
  if (part >= 1) return jour;
  if (ecoules < 1 || part <= 0) return null;
  const reste = Math.ceil((1 - part) / (part / ecoules));
  const d = new Date(jour + 'T12:00:00'); d.setDate(d.getDate() + reste); return iso(d);
}

// Anneau d'avancement d'une bulle : l'arc montre la part faite, le petit trait la part attendue aujourd'hui.
const R = 42, PERIM = 2 * Math.PI * R;
export function anneau(a, enCours) {
  const pos = (x) => { const t = x * 2 * Math.PI - Math.PI / 2; return [50 + R * Math.cos(t), 50 + R * Math.sin(t)]; };
  const [x1, y1] = pos(a.attendu), [x2, y2] = [50 + (R - 9) * Math.cos(a.attendu * 2 * Math.PI - Math.PI / 2), 50 + (R - 9) * Math.sin(a.attendu * 2 * Math.PI - Math.PI / 2)];
  return `<svg class="ob-anneau" viewBox="0 0 100 100" role="img" aria-label="${Math.round(a.fait * 100)} % fait, ${Math.round(a.attendu * 100)} % attendu aujourd’hui">
    <circle class="ob-piste" cx="50" cy="50" r="${R}"/>
    <circle class="ob-arc" cx="50" cy="50" r="${R}" stroke-dasharray="${(PERIM * a.fait).toFixed(1)} ${PERIM.toFixed(1)}" transform="rotate(-90 50 50)"/>
    ${enCours ? `<line class="ob-attendu" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>` : ''}
    <text x="50" y="56" text-anchor="middle">${Math.round(a.fait * 100)} %</text></svg>`;
}

// Mini-grille de suivi : une case par jour (les n derniers), pleine si j'ai noté où j'en suis ce jour-là.
export function miniGrille(o, n) {
  const notes = new Set((o.historique ?? []).map((h) => h.date)), fin = aujourdhui();
  const cases = Array.from({ length: n }, (_, i) => {
    const d = new Date(fin + 'T12:00:00'); d.setDate(d.getDate() - (n - 1 - i)); const jour = iso(d);
    return `<i ${notes.has(jour) ? 'data-fait' : ''} ${jour === fin ? 'data-auj' : ''} title="${dateCourte(jour)}"></i>`;
  });
  return `<span class="ob-grille${n > 7 ? ' ob-grille-large' : ''}" role="img" aria-label="${cases.filter((c) => c.includes('data-fait')).length} jours notés sur les ${n} derniers">${cases.join('')}</span>`;
}

export async function afficherObjectifs(conteneur, svg) {
  await actualiserSuivis().catch(() => {});
  let objectifs = await objectifsVisibles(), taches = await tachesVisibles();
  conteneur.innerHTML = `
    <div class="gr ob">
      <div id="ob-jour" class="ob-jour-zone"></div>
      <section class="gr-tuiles" id="ob-resume"></section>
      <div id="ob-revue"></div>
      <div id="ob-liste" class="ob-liste"></div>
      <button type="button" class="gr-plus ob-plus" id="ob-ajouter" aria-label="Nouvel objectif">${svg('plus')}</button>
    </div>`;
  const ecran = conteneur.querySelector('.gr');

  function carte(o) {
    const a = avancement(o, undefined, objectifs);
    const nbS = enfantsDe(o.id, objectifs).length, nbT = taches.filter((t) => t.objectifId === o.id).length;
    const quand = o.statut !== 'En cours' ? dateCourte(o.echeance) : a.restants > 1 ? `${a.restants} jours restants` : a.restants === 1 ? 'Demain' : a.restants === 0 ? 'Aujourd’hui' : `Dépassé de ${-a.restants} j`;
    return `<li><button type="button" class="ob-carte ob-bulle" data-id="${o.id}" data-etat="${a.etat}">
      ${anneau(a, o.statut === 'En cours')}
      <b class="ob-nom">${echapper(o.intitule)}</b>
      <span class="gr-etiquette ob-etat" data-etat="${a.etat}">${a.etat}</span>
      <span class="ob-quand">${quand}</span>
      ${nbS || nbT ? `<span class="ob-contenu">${[nbS ? `${nbS} sous-objectif${nbS > 1 ? 's' : ''}` : '', nbT ? `${nbT} tâche${nbT > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}</span>` : ''}
      ${miniGrille(o, 7)}
    </button></li>`;
  }

  function dessiner() {
    const racines = objectifs.filter((o) => !objectifs.some((x) => x.id === o.parentId));
    const enCours = racines.filter((o) => o.statut === 'En cours').sort((a, b) => a.echeance.localeCompare(b.echeance));
    const finis = racines.filter((o) => o.statut !== 'En cours').sort((a, b) => (b.modifie ?? 0) - (a.modifie ?? 0));
    const etats = enCours.map((o) => avancement(o, undefined, objectifs).etat);
    const tuile = (nom, n, teinte, icone, ton) => `<div class="gr-tuile gr-tuile-teinte" style="--t:${teinte}"><span class="gr-tuile-icone">${svg(icone)}</span><h2>${nom}</h2><b${ton && n ? ` data-ton="${ton}"` : ''}>${n}</b></div>`;
    ecran.querySelector('#ob-resume').innerHTML = objectifs.length ? [
      tuile('En cours', enCours.length, 'var(--jaune-beurre)', 'cible'),
      tuile('En retard', etats.filter((e) => e === 'En retard' || e === 'Dépassé').length, 'var(--rose-doux)', 'suivi', 'mal'),
      tuile('Atteints', objectifs.filter((o) => o.statut === 'Atteint').length, 'var(--framboise-profond)', 'afaire', 'bien'),
    ].join('') : '';
    const pause = objectifsEnPause(objectifs, taches, aujourdhui());
    ecran.querySelector('#ob-revue').innerHTML = pause.length ? `<div class="gr-titre-groupe"><h2>En pause</h2><span>${pause.length}</span></div><ul class="hb-liste ob-revue">${pause.map((o) => `<li class="hb-ligne"><button type="button" class="hb-nom ob-revue-nom" data-revoir="${o.id}">${echapper(o.intitule)}</button>
      <button type="button" class="gr-icone gr-icone-discrete" data-revue="continuer" data-de="${o.id}" aria-label="Je continue : ${echapper(o.intitule)}" title="Je continue">${svg('lecture')}</button><button type="button" class="gr-icone gr-icone-discrete" data-revue="reporter" data-de="${o.id}" aria-label="Reporter d’un mois : ${echapper(o.intitule)}" title="Reporter d’un mois">${svg('planning')}</button><button type="button" class="gr-icone gr-icone-discrete" data-revue="abandonner" data-de="${o.id}" aria-label="Abandonner : ${echapper(o.intitule)}" title="Abandonner">${svg('fermer')}</button></li>`).join('')}</ul>` : '';
    ecran.querySelector('#ob-liste').innerHTML = !objectifs.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Mon premier objectif</span></button></div>`
      : `${enCours.length ? `<ul class="ob-cartes">${enCours.map(carte).join('')}</ul>` : ''}
         ${finis.length ? `<div class="gr-titre-groupe"><h2>Terminés</h2><span>${finis.length}</span></div><ul class="ob-cartes">${finis.map(carte).join('')}</ul>` : ''}`;
  }

  const recharger = async () => { [objectifs, taches] = await Promise.all([objectifsVisibles(), tachesVisibles()]); dessiner(); };
  ecran.addEventListener('click', async (e) => {
    const rv = e.target.closest('[data-revue]');
    if (rv) {
      const o = objectifs.find((x) => x.id === rv.dataset.de), geste = rv.dataset.revue, mois = plusMois(o.echeance > aujourdhui() ? o.echeance : aujourdhui(), 1);
      await enregistrerObjet({ ...o, revu: aujourdhui(), ...(geste === 'reporter' ? { echeance: mois } : geste === 'abandonner' ? { statut: 'Abandonné' } : {}), modifie: Date.now() }); await recharger();
      return annulable(geste === 'reporter' ? `Reporté au ${dateCourte(mois)}` : geste === 'abandonner' ? 'Objectif abandonné' : 'Je continue', svg, async () => { await enregistrerObjet({ ...o, modifie: Date.now() }); recharger(); });
    }
    const nom = e.target.closest('[data-revoir]'); if (nom) return ouvrirObjectif(svg, objectifs.find((o) => o.id === nom.dataset.revoir), recharger);
    if (e.target.closest('#ob-ajouter, [data-ajouter]')) return ouvrirSmart(svg, null, recharger);
    const c = e.target.closest('.ob-carte'); if (c) ouvrirObjectif(svg, objectifs.find((o) => o.id === c.dataset.id), recharger);
  });
  const rafraichir = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); recharger(); };
  window.addEventListener('gr-synchronise', rafraichir);
  // les tâches du jour (bulles) : même module que sur l'accueil de l'appli
  import('./jour.js').then((m) => m.afficherJour(ecran.querySelector('#ob-jour'), svg, { apres: recharger }));
  dessiner();
}

// Formuler un objectif (nouveau ou modifié) : les cinq lettres SMART s'allument quand leur partie est remplie ;
// « Enregistrer » reste grisé tant que les cinq ne le sont pas.
export async function ouvrirSmart(svg, objectif, apres, depuis = {}) {
  const [tous, objets] = await Promise.all([objectifsVisibles(), tousLesObjets()]);
  const dlg = preparerFenetre('ob-dlg-smart');
  const nouveau = !objectif;
  const parent = depuis.parentId ? tous.find((x) => x.id === depuis.parentId) : null;
  const o = objectif ?? { id: nouvelId(), nature: 'objectif', statut: 'En cours', depart: 0, debut: aujourdhui(), historique: [], parentId: parent?.id, echeance: parent?.echeance, intitule: depuis.intitule };
  const possibles = parentsPossibles(o.id, tous).filter((x) => x.statut === 'En cours');
  const v = (x) => (x ?? '') === '' ? '' : echapper(String(x));
  dlg.setAttribute('aria-labelledby', 'ob-titre-smart');
  dlg.innerHTML = `<form method="dialog" class="gr-form ob-smart">
    <div class="gr-entete"><h1 id="ob-titre-smart">${nouveau ? 'Nouvel objectif' : 'Modifier'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="ob-lettres" aria-hidden="true">${LETTRES.map(([l]) => `<span data-lettre="${l}">${l}</span>`).join('')}</div>
    ${possibles.length ? `<label class="gr-champ">Fait partie de<select name="parentId"><option value="">Rien (objectif principal)</option>${possibles.map((x) => `<option value="${x.id}" ${o.parentId === x.id ? 'selected' : ''}>${echapper(x.intitule)}</option>`).join('')}</select></label>` : ''}
    <fieldset class="gr-groupe ob-partie" data-partie="S"><legend><i>S</i>Spécifique</legend>
      <label class="gr-champ">Intitulé<input name="intitule" required autocomplete="off" value="${v(o.intitule)}"></label>
      <label class="gr-champ">Ce que je veux exactement<textarea name="specifique" rows="2" required>${v(o.specifique)}</textarea></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="M"><legend><i>M</i>Mesurable</legend>
      <div class="ob-trois">
        <label class="gr-champ">Départ<input name="depart" type="number" inputmode="decimal" step="any" required value="${v(o.depart)}"></label>
        <label class="gr-champ">Cible<input name="cible" type="number" inputmode="decimal" step="any" required value="${v(o.cible)}"></label>
        <label class="gr-champ">Unité<input name="unite" required autocomplete="off" value="${v(o.unite)}"></label>
      </div>
      <label class="gr-champ">Suivi par<select name="suit"><option value="">Moi</option>${sourcesPossibles(objets).map(([k, n]) => `<option value="${k}" ${enTexte(o.suit) === k ? 'selected' : ''}>${echapper(n)}</option>`).join('')}</select></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="A"><legend><i>A</i>Atteignable</legend>
      <label class="gr-champ">Comment j'y arrive<textarea name="atteignable" rows="2" required>${v(o.atteignable)}</textarea></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="R"><legend><i>R</i>Réaliste</legend>
      <label class="gr-champ">Pourquoi c'est important pour moi<textarea name="realiste" rows="2" required>${v(o.realiste)}</textarea></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="T"><legend><i>T</i>Temporel</legend>
      <div class="gr-deux">
        <label class="gr-champ">Début<input name="debut" type="date" required value="${v(o.debut)}"></label>
        <label class="gr-champ">Date limite<input name="echeance" type="date" required value="${v(o.echeance)}"></label>
      </div></fieldset>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" id="ob-enregistrer" disabled aria-label="Enregistrer">${svg('coche')}</button></div>
  </form>`;
  const form = dlg.querySelector('form');
  const remplie = {
    S: () => form.intitule.value.trim() && form.specifique.value.trim(),
    M: () => form.depart.value !== '' && form.cible.value !== '' && Number(form.cible.value) !== Number(form.depart.value) && form.unite.value.trim(),
    A: () => form.atteignable.value.trim(),
    R: () => form.realiste.value.trim(),
    T: () => form.debut.value && form.echeance.value && form.echeance.value > form.debut.value,
  };
  const verifier = () => {
    let tout = true;
    for (const [l] of LETTRES) {
      const ok = !!remplie[l]();
      dlg.querySelector(`[data-lettre="${l}"]`).toggleAttribute('data-ok', ok);
      dlg.querySelector(`[data-partie="${l}"]`).toggleAttribute('data-ok', ok);
      tout &&= ok;
    }
    dlg.querySelector('#ob-enregistrer').disabled = !tout;
  };
  form.addEventListener('input', verifier);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); verifier();
    if (dlg.querySelector('#ob-enregistrer').disabled) { form.dataset.refus = '1'; informer(!remplie.T() ? 'La date limite vient après le début' : !remplie.M() ? 'La cible est différente du départ' : 'Il manque une partie'); return; }
    const d = new FormData(form);
    const t = (k) => d.get(k).trim();
    const fiche = { ...o, intitule: t('intitule'), specifique: t('specifique'), depart: Number(d.get('depart')), cible: Number(d.get('cible')), unite: t('unite'),
      atteignable: t('atteignable'), realiste: t('realiste'), debut: d.get('debut'), echeance: d.get('echeance'),
      parentId: d.get('parentId') || undefined, actuel: o.actuel ?? Number(d.get('depart')), suit: depuisTexte(d.get('suit')), cree: o.cree ?? Date.now(), modifie: Date.now() };
    await enregistrerObjet(fiche); await actualiserSuivis(); dlg.close(); apres(fiche);
  });
  verifier();
  dlg.showModal();
  if (nouveau) form.intitule.focus();
}

// Un objectif : avancement, « où j'en suis » à noter, historique, rappel du SMART, statut, modifier, supprimer.
async function ouvrirObjectif(svg, o, apres) {
  const [tous, toutesTaches] = await Promise.all([objectifsVisibles(), tachesVisibles()]);
  const dlg = preparerFenetre('ob-dlg-objectif');
  const a = avancement(o, undefined, tous);
  const enfants = enfantsDe(o.id, tous), mesTaches = toutesTaches.filter((t) => t.objectifId === o.id), chemin = cheminDe(o, tous);
  const etatTache = (t) => { const x = situation(t, aujourdhui()); return x.etat === 'visible' ? 'À faire' : x.etat === 'fait' ? 'Fait' : x.raison; };
  const restant = o.cible - (o.actuel ?? o.depart);
  const parJour = a.restants > 0 && o.statut === 'En cours' ? restant / a.restants : null;
  dlg.setAttribute('aria-labelledby', 'ob-titre-objectif');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ob-titre-objectif">${echapper(o.intitule)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${chemin.length ? `<p class="ob-chemin">${chemin.map((c) => `<button type="button" class="ob-lien" data-ouvrir="${c.id}">${echapper(c.intitule)}</button>`).join(' › ')}</p>` : ''}
    <div class="gr-stat ob-carte ob-carte-fixe" data-etat="${a.etat}">
      <span class="ob-tete"><b>${nombre(o.actuel ?? o.depart)} / ${nombre(o.cible)} ${echapper(o.unite)}</b><span class="gr-etiquette ob-etat" data-etat="${a.etat}">${a.etat}</span></span>
      <span class="ob-barre ob-jalons" data-jalon="${jalon(a.fait)}"><i style="inline-size:${a.fait * 100}%"></i>${[25, 50, 75].map((x) => `<u style="inset-inline-start:${x}%"${a.fait * 100 >= x ? ' data-ok' : ''}></u>`).join('')}${o.statut === 'En cours' ? `<em style="inset-inline-start:${a.attendu * 100}%"></em>` : ''}</span>
      <span class="ob-chiffres"><span>${Math.round(a.fait * 100)} %</span><span>${dateCourte(o.echeance)}</span></span>
      ${miniGrille(o, 35)}
      ${(() => { const f = previsionFin(o, undefined, a.fait); return f ? `<span class="ob-prevision" data-retard="${f > o.echeance}" title="Date d’arrivée à ce rythme">${svg('planning')} ${dateCourte(f)}</span>` : ''; })()}
      ${parJour != null && restant ? `<span class="ob-rythme">${nombre(Math.abs(parJour))} ${echapper(o.unite)} par jour jusqu’au ${dateCourte(o.echeance)}</span>` : ''}
    </div>
    <section class="ob-section" id="ob-sous"><div class="gr-titre-groupe"><h2>Sous-objectifs</h2><span>${enfants.length}</span></div>
      <ul class="ob-mini">${enfants.map((e) => { const x = avancement(e, undefined, tous); return `<li><button type="button" class="ob-mini-ligne" data-ouvrir="${e.id}" data-etat="${x.etat}"><b>${echapper(e.intitule)}</b><span>${Math.round(x.fait * 100)} %</span></button></li>`; }).join('')}</ul>
      <button type="button" class="gr-pilule gr-pilule-claire" id="ob-ajouter-sous">${svg('plus')}<span>Sous-objectif</span></button></section>
    <section class="ob-section" id="ob-taches"><div class="gr-titre-groupe"><h2>Tâches</h2><span>${mesTaches.length}</span></div>
      <ul class="ob-mini">${mesTaches.map((t) => `<li><button type="button" class="ob-mini-ligne" data-tache="${t.id}"><b>${echapper(t.nom)}</b><span>${etatTache(t)}</span><small>${echapper(phrase(t))}</small></button></li>`).join('')}</ul>
      <button type="button" class="gr-pilule gr-pilule-claire" id="ob-ajouter-tache">${svg('plus')}<span>Tâche</span></button>
      ${!mesTaches.length && o.statut === 'En cours' && !enfants.length && a.restants > 0 ? `<button type="button" class="gr-pilule" id="ob-proposer">${svg('eclair')}<span>Proposer une tâche</span></button>` : ''}</section>
    ${o.statut === 'En cours' && !enfants.length && !o.suit ? `<div class="ob-noter"><label class="gr-champ">Où j’en suis<input name="valeur" type="number" inputmode="decimal" step="any" value="${o.actuel ?? o.depart}"></label>
      <button type="button" class="gr-pilule" id="ob-noter">Noter</button></div>` : ''}
    ${o.historique?.length ? `<ul class="ob-historique">${[...o.historique].reverse().slice(0, 10).map((h) => `<li><span>${dateCourte(h.date)}</span><b>${nombre(h.valeur)} ${echapper(o.unite)}</b></li>`).join('')}</ul>` : ''}
    <dl class="ob-rappel">${[['S', o.specifique], ['A', o.atteignable], ['R', o.realiste]].map(([l, t]) => `<div><dt>${l}</dt><dd>${echapper(t)}</dd></div>`).join('')}</dl>
    <div class="gr-actions">
      <button type="button" class="gr-icone gr-icone-discrete" id="ob-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>
      <button type="button" class="gr-icone gr-icone-discrete" id="ob-modifier" aria-label="Modifier">${svg('crayon')}</button>
      <select id="ob-statut" aria-label="Statut" class="ob-statut">${STATUTS.map((s) => `<option ${o.statut === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    </div>
  </form>`;
  const garder = async (changement) => { const n = { ...o, ...changement, modifie: Date.now() }; await enregistrerObjet(n); dlg.close(); apres(n); };
  const rouvrir = async () => { const nouveaux = (await objectifsVisibles()).find((x) => x.id === o.id); dlg.close(); apres(); if (nouveaux) ouvrirObjectif(svg, nouveaux, apres); };
  dlg.addEventListener('click', async (e) => {
    const l = e.target.closest('[data-ouvrir]'); if (l) { dlg.close(); return ouvrirObjectif(svg, tous.find((x) => x.id === l.dataset.ouvrir), apres); }
    const t = e.target.closest('[data-tache]'); if (t) return ouvrirTache(svg, o, mesTaches.find((x) => x.id === t.dataset.tache), rouvrir);
    if (e.target.closest('#ob-ajouter-tache')) return ouvrirTache(svg, o, null, rouvrir);
    if (e.target.closest('#ob-proposer')) return ouvrirTache(svg, o, null, rouvrir, tacheConseillee(o, aujourdhui()));
    if (e.target.closest('#ob-ajouter-sous')) { dlg.close(); ouvrirSmart(svg, null, apres, { parentId: o.id }); }
  });
  const noterValeur = () => {
    const champ = dlg.querySelector('[name=valeur]'), val = Number(champ.value); if (champ.value.trim() === '' || !Number.isFinite(val)) return;
    const historique = [...(o.historique ?? []).filter((h) => h.date !== aujourdhui()), { date: aujourdhui(), valeur: val }];
    const atteint = (o.cible - o.depart) * (val - o.depart) > 0 && Math.abs(val - o.depart) >= Math.abs(o.cible - o.depart);
    const passe = jalon(Math.max(0, Math.min(1, (val - o.depart) / (o.cible - o.depart)))) > jalon(a.fait);
    garder({ actuel: val, historique, ...(atteint ? { statut: 'Atteint', atteintLe: aujourdhui() } : {}) }).then(() => { if (passe) setTimeout(() => feter(document.querySelector(`.ob-carte[data-id="${CSS.escape(o.id)}"] svg`)), 150); });   // un quart de plus
  };
  dlg.querySelector('#ob-noter')?.addEventListener('click', noterValeur);
  dlg.querySelector('[data-fermer]').addEventListener('click', () => { const c = dlg.querySelector('[name=valeur]'); if (c && Number(c.value) !== (o.actuel ?? o.depart)) noterValeur(); });   // une valeur tapée n'est pas perdue
  dlg.querySelector('#ob-statut').addEventListener('change', (e) => garder({ statut: e.target.value }));
  dlg.querySelector('#ob-modifier').addEventListener('click', () => { dlg.close(); ouvrirSmart(svg, o, apres); });
  dlg.querySelector('#ob-supprimer').addEventListener('click', async () => { for (const e of enfants) await enregistrerObjet({ ...e, parentId: o.parentId, modifie: Date.now() }); for (const t of mesTaches) await supprimerObjet(t.id); await supprimerObjet(o.id); dlg.close(); await apres();
    annulable('Objectif supprimé', svg, async () => { for (const x of [o, ...mesTaches, ...enfants]) await enregistrerObjet({ ...x, modifie: Date.now() }); apres(); }); });
  dlg.showModal();
}

// Une tâche d'un objectif : type, quantité, rythme (par jour, semaine, mois ou tous les N jours), jours précis, pause entre deux fois.
export function ouvrirTache(svg, objectif, tache, apres, propose = null) {
  const dlg = preparerFenetre('ob-dlg-tache');
  const nouvelle = !tache;
  const t = tache ?? { id: nouvelId(), nature: 'tache', objectifId: objectif.id, type: 'simple', cible: 1, periode: 'semaine', jours: 4, ecart: 0, joursSemaine: [], debut: aujourdhui(), journal: [], alimente: objectif.cible > objectif.depart, ...propose };
  const cibleAffichee = t.type === 'minuteur' ? t.cible / 60 : t.cible;
  dlg.setAttribute('aria-labelledby', 'ob-titre-tache');
  dlg.innerHTML = `<form method="dialog" class="gr-form ob-tache">
    <div class="gr-entete"><h1 id="ob-titre-tache">${nouvelle ? 'Nouvelle tâche' : 'Tâche'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(t.nom ?? '')}"></label>
    <div class="gr-puces" role="radiogroup" aria-label="Type">${TYPES_TACHE.map(([k, n]) => `<label class="gr-puce"><input type="radio" name="type" value="${k}" ${t.type === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <fieldset class="gr-groupe"><legend>Je veux le faire</legend>
      <div class="ob-trois">
        <label class="gr-champ"><span data-libelle-cible>Combien</span><input name="cible" type="number" inputmode="decimal" step="any" min="0.01" required value="${cibleAffichee}"></label>
        <label class="gr-champ" data-champ-unite>Unité<input name="unite" autocomplete="off" placeholder="pages, verres…" value="${echapper(t.unite ?? '')}"></label>
        <label class="gr-champ">Rythme<select name="periode">${PERIODES.map(([k, n]) => `<option value="${k}" ${t.periode === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <label class="gr-champ" data-champ-jours>Tous les … jours<input name="jours" type="number" inputmode="numeric" min="1" value="${t.jours ?? 4}"></label>
    </fieldset>
    <fieldset class="gr-groupe"><legend>Jours précis (facultatif)</legend>
      <div class="gr-puces" role="radiogroup" aria-label="Sens">${[['seulement', 'Seulement'], ['sauf', 'Sauf']].map(([k, n]) => `<label class="gr-puce"><input type="radio" name="joursMode" value="${k}" ${(t.joursMode ?? 'seulement') === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <div class="gr-puces">${JOURS_SEMAINE.map((j, i) => `<label class="gr-puce"><input type="checkbox" name="joursSemaine" value="${i}" ${t.joursSemaine?.includes(i) ? 'checked' : ''}><span>${j.slice(0, 3)}</span></label>`).join('')}</div>
    </fieldset>
    ${objectif.cible > objectif.depart ? `<label class="gr-puce ob-pause"><input type="checkbox" name="alimente" ${t.alimente ? 'checked' : ''}><span>Fait avancer l’objectif (${echapper(objectif.unite)})</span></label>` : ''}
    <label class="gr-puce ob-pause"><input type="checkbox" name="ecart" ${t.ecart > 0 ? 'checked' : ''}><span>Jamais 2 jours d’affilée</span></label>
    <fieldset class="gr-groupe"><legend>Priorité</legend><div class="gr-puces">${PRIORITES.map(([k, n]) => `<label class="gr-puce"><input type="radio" name="priorite" value="${k}" ${(t.priorite ?? 0) === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
    <p class="ob-phrase" id="ob-phrase" aria-live="polite"></p>
    <div class="gr-actions">${nouvelle ? '<span></span>' : `<button type="button" class="gr-icone gr-icone-discrete" id="ob-supprimer-tache" aria-label="Supprimer">${svg('corbeille')}</button>`}${nouvelle ? '<span></span>' : `<button type="button" class="gr-icone gr-icone-discrete" id="ob-reporter" aria-label="Reporter à demain" title="Reporter à demain">${svg('suivant')}</button>`}<button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div>
  </form>`;
  const form = dlg.querySelector('form');
  const lire = () => {
    const d = new FormData(form), type = d.get('type'), cible = Number(d.get('cible')) || 0;
    return { ...t, nom: d.get('nom').trim(), type, cible: type === 'minuteur' ? Math.round(cible * 60) : cible, unite: type === 'compteur' ? d.get('unite').trim() : '', periode: d.get('periode'),
      jours: Math.max(1, Number(d.get('jours')) || 1), priorite: Number(d.get('priorite')) || 0, ecart: d.get('ecart') ? 1 : 0, alimente: !!d.get('alimente'), joursSemaine: d.getAll('joursSemaine').map(Number).sort((a, b) => a - b), joursMode: d.get('joursMode') === 'sauf' ? 'sauf' : 'seulement' };
  };
  const majForme = () => {
    const x = lire();
    dlg.querySelector('[data-libelle-cible]').textContent = x.type === 'minuteur' ? 'Combien d’heures' : x.type === 'simple' ? 'Combien de fois' : 'Combien';
    dlg.querySelector('[data-champ-unite]').hidden = x.type !== 'compteur';
    dlg.querySelector('[data-champ-jours]').hidden = x.periode !== 'glissante';
    dlg.querySelector('#ob-phrase').textContent = x.nom || x.cible ? 'Soit : ' + phrase(x) : '';
  };
  form.addEventListener('input', majForme);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const x = lire(); if (!x.nom || !(x.cible > 0)) { form.dataset.refus = '1'; informer(x.nom ? 'La quantité est plus grande que zéro' : 'Il manque le nom'); return; }
    await enregistrerObjet({ ...x, cree: t.cree ?? Date.now(), modifie: Date.now() }); dlg.close(); apres();
  });
  dlg.querySelector('#ob-reporter')?.addEventListener('click', async () => { await enregistrerObjet(reporter(t, aujourdhui())); dlg.close(); apres(); });
  dlg.querySelector('#ob-supprimer-tache')?.addEventListener('click', async () => { await supprimerObjet(t.id); dlg.close(); await apres(); annulable('Tâche supprimée', svg, async () => { await enregistrerObjet({ ...t, modifie: Date.now() }); window.dispatchEvent(new Event('gr-synchronise')); }); });
  majForme();
  dlg.showModal();
  if (nouvelle) form.nom.focus();
}
