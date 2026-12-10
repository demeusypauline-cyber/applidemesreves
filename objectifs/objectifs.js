// Objectifs › Objectifs : mes objectifs, formulés obligatoirement avec la méthode SMART
// (Spécifique, Mesurable, Atteignable, Réaliste, Temporel). Un objectif ne s'enregistre que si les cinq sont remplis.
// Ensuite je note où j'en suis ; l'appli compare à ce que je devrais avoir atteint aujourd'hui (progression régulière
// du départ à la date limite) et dit si je suis en avance ou en retard.
// Rangés avec les objets de la garde-robe (nature « objectif ») : synchronisation Drive et sauvegarde communes.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const nombre = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR');
const STATUTS = ['En cours', 'Atteint', 'Abandonné'];
const LETTRES = [['S', 'Spécifique'], ['M', 'Mesurable'], ['A', 'Atteignable'], ['R', 'Réaliste'], ['T', 'Temporel']];

export const objectifsVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'objectif');

// Où j'en suis : part faite (0 à 1), part attendue aujourd'hui, jours restants, avance ou retard
export function avancement(o, jour = aujourdhui()) {
  const total = o.cible - o.depart;
  const fait = total ? Math.max(0, Math.min(1, ((o.actuel ?? o.depart) - o.depart) / total)) : 1;
  const duree = Math.max(1, ecart(o.debut, o.echeance));
  const attendu = Math.max(0, Math.min(1, ecart(o.debut, jour) / duree));
  const restants = ecart(jour, o.echeance);
  const etat = o.statut !== 'En cours' ? o.statut : fait >= 1 ? 'Atteint' : restants < 0 ? 'Dépassé' : fait + 0.001 >= attendu ? 'En avance' : 'En retard';
  return { fait, attendu, restants, etat };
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
  let objectifs = await objectifsVisibles();
  conteneur.innerHTML = `
    <div class="gr ob">
      <section class="gr-tuiles" id="ob-resume"></section>
      <div id="ob-liste" class="ob-liste"></div>
      <button type="button" class="gr-plus ob-plus" id="ob-ajouter" aria-label="Nouvel objectif">${svg('plus')}</button>
    </div>`;
  const ecran = conteneur.querySelector('.gr');

  function carte(o) {
    const a = avancement(o);
    const quand = o.statut !== 'En cours' ? dateCourte(o.echeance) : a.restants > 1 ? `${a.restants} jours restants` : a.restants === 1 ? 'Demain' : a.restants === 0 ? 'Aujourd’hui' : `Dépassé de ${-a.restants} j`;
    return `<li><button type="button" class="ob-carte ob-bulle" data-id="${o.id}" data-etat="${a.etat}">
      ${anneau(a, o.statut === 'En cours')}
      <b class="ob-nom">${echapper(o.intitule)}</b>
      <span class="gr-etiquette ob-etat" data-etat="${a.etat}">${a.etat}</span>
      <span class="ob-quand">${quand}</span>
      ${miniGrille(o, 7)}
    </button></li>`;
  }

  function dessiner() {
    const enCours = objectifs.filter((o) => o.statut === 'En cours').sort((a, b) => a.echeance.localeCompare(b.echeance));
    const finis = objectifs.filter((o) => o.statut !== 'En cours').sort((a, b) => (b.modifie ?? 0) - (a.modifie ?? 0));
    const etats = enCours.map((o) => avancement(o).etat);
    const tuile = (nom, n, teinte, icone) => `<div class="gr-tuile gr-tuile-teinte" style="--t:${teinte}"><span class="gr-tuile-icone">${svg(icone)}</span><h2>${nom}</h2><b>${n}</b></div>`;
    ecran.querySelector('#ob-resume').innerHTML = objectifs.length ? [
      tuile('En cours', enCours.length, 'var(--jaune-beurre)', 'cible'),
      tuile('En retard', etats.filter((e) => e === 'En retard' || e === 'Dépassé').length, 'var(--rose-doux)', 'suivi'),
      tuile('Atteints', objectifs.filter((o) => o.statut === 'Atteint').length, 'var(--framboise-profond)', 'afaire'),
    ].join('') : '';
    ecran.querySelector('#ob-liste').innerHTML = !objectifs.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Mon premier objectif</span></button></div>`
      : `${enCours.length ? `<ul class="ob-cartes">${enCours.map(carte).join('')}</ul>` : ''}
         ${finis.length ? `<div class="gr-titre-groupe"><h2>Terminés</h2><span>${finis.length}</span></div><ul class="ob-cartes">${finis.map(carte).join('')}</ul>` : ''}`;
  }

  const recharger = async () => { objectifs = await objectifsVisibles(); dessiner(); };
  ecran.addEventListener('click', (e) => {
    if (e.target.closest('#ob-ajouter, [data-ajouter]')) return ouvrirSmart(svg, null, recharger);
    const c = e.target.closest('.ob-carte'); if (c) ouvrirObjectif(svg, objectifs.find((o) => o.id === c.dataset.id), recharger);
  });
  const rafraichir = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); recharger(); };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}

// Formuler un objectif (nouveau ou modifié) : les cinq lettres SMART s'allument quand leur partie est remplie ;
// « Enregistrer » reste grisé tant que les cinq ne le sont pas.
export function ouvrirSmart(svg, objectif, apres) {
  const dlg = preparerFenetre('ob-dlg-smart');
  const nouveau = !objectif;
  const o = objectif ?? { id: nouvelId(), nature: 'objectif', statut: 'En cours', depart: 0, debut: aujourdhui(), historique: [] };
  const v = (x) => (x ?? '') === '' ? '' : echapper(String(x));
  dlg.setAttribute('aria-labelledby', 'ob-titre-smart');
  dlg.innerHTML = `<form method="dialog" class="gr-form ob-smart">
    <div class="gr-entete"><h1 id="ob-titre-smart">${nouveau ? 'Nouvel objectif' : 'Modifier'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="ob-lettres" aria-hidden="true">${LETTRES.map(([l]) => `<span data-lettre="${l}">${l}</span>`).join('')}</div>
    <fieldset class="gr-groupe ob-partie" data-partie="S"><legend><i>S</i>Spécifique</legend>
      <label class="gr-champ">Intitulé<input name="intitule" required autocomplete="off" value="${v(o.intitule)}"></label>
      <label class="gr-champ">Ce que je veux exactement<textarea name="specifique" rows="2" required>${v(o.specifique)}</textarea></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="M"><legend><i>M</i>Mesurable</legend>
      <div class="ob-trois">
        <label class="gr-champ">Départ<input name="depart" type="number" inputmode="decimal" step="any" required value="${v(o.depart)}"></label>
        <label class="gr-champ">Cible<input name="cible" type="number" inputmode="decimal" step="any" required value="${v(o.cible)}"></label>
        <label class="gr-champ">Unité<input name="unite" required autocomplete="off" value="${v(o.unite)}"></label>
      </div></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="A"><legend><i>A</i>Atteignable</legend>
      <label class="gr-champ">Comment j'y arrive<textarea name="atteignable" rows="2" required>${v(o.atteignable)}</textarea></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="R"><legend><i>R</i>Réaliste</legend>
      <label class="gr-champ">Pourquoi c'est important pour moi<textarea name="realiste" rows="2" required>${v(o.realiste)}</textarea></label></fieldset>
    <fieldset class="gr-groupe ob-partie" data-partie="T"><legend><i>T</i>Temporel</legend>
      <div class="gr-deux">
        <label class="gr-champ">Début<input name="debut" type="date" required value="${v(o.debut)}"></label>
        <label class="gr-champ">Date limite<input name="echeance" type="date" required value="${v(o.echeance)}"></label>
      </div></fieldset>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule" id="ob-enregistrer" disabled>Enregistrer</button></div>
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
    e.preventDefault(); verifier(); if (dlg.querySelector('#ob-enregistrer').disabled) return;
    const d = new FormData(form);
    const t = (k) => d.get(k).trim();
    const fiche = { ...o, intitule: t('intitule'), specifique: t('specifique'), depart: Number(d.get('depart')), cible: Number(d.get('cible')), unite: t('unite'),
      atteignable: t('atteignable'), realiste: t('realiste'), debut: d.get('debut'), echeance: d.get('echeance'),
      actuel: o.actuel ?? Number(d.get('depart')), cree: o.cree ?? Date.now(), modifie: Date.now() };
    await enregistrerObjet(fiche); dlg.close(); apres(fiche);
  });
  verifier();
  dlg.showModal();
  if (nouveau) form.intitule.focus();
}

// Un objectif : avancement, « où j'en suis » à noter, historique, rappel du SMART, statut, modifier, supprimer.
function ouvrirObjectif(svg, o, apres) {
  const dlg = preparerFenetre('ob-dlg-objectif');
  const a = avancement(o);
  const restant = o.cible - (o.actuel ?? o.depart);
  const parJour = a.restants > 0 && o.statut === 'En cours' ? restant / a.restants : null;
  dlg.setAttribute('aria-labelledby', 'ob-titre-objectif');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="ob-titre-objectif">${echapper(o.intitule)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="gr-stat ob-carte ob-carte-fixe" data-etat="${a.etat}">
      <span class="ob-tete"><b>${nombre(o.actuel ?? o.depart)} / ${nombre(o.cible)} ${echapper(o.unite)}</b><span class="gr-etiquette ob-etat" data-etat="${a.etat}">${a.etat}</span></span>
      <span class="ob-barre"><i style="inline-size:${a.fait * 100}%"></i>${o.statut === 'En cours' ? `<em style="inset-inline-start:${a.attendu * 100}%"></em>` : ''}</span>
      <span class="ob-chiffres"><span>${Math.round(a.fait * 100)} %</span><span>${dateCourte(o.echeance)}</span></span>
      ${miniGrille(o, 35)}
      ${parJour != null && restant ? `<span class="ob-rythme">${nombre(Math.abs(parJour))} ${echapper(o.unite)} par jour jusqu’au ${dateCourte(o.echeance)}</span>` : ''}
    </div>
    ${o.statut === 'En cours' ? `<div class="ob-noter"><label class="gr-champ">Où j’en suis<input name="valeur" type="number" inputmode="decimal" step="any" value="${o.actuel ?? o.depart}"></label>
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
  dlg.querySelector('#ob-noter')?.addEventListener('click', () => {
    const val = Number(dlg.querySelector('[name=valeur]').value);
    const historique = [...(o.historique ?? []).filter((h) => h.date !== aujourdhui()), { date: aujourdhui(), valeur: val }];
    const atteint = (o.cible - o.depart) * (val - o.depart) > 0 && Math.abs(val - o.depart) >= Math.abs(o.cible - o.depart);
    garder({ actuel: val, historique, ...(atteint ? { statut: 'Atteint', atteintLe: aujourdhui() } : {}) });
  });
  dlg.querySelector('#ob-statut').addEventListener('change', (e) => garder({ statut: e.target.value }));
  dlg.querySelector('#ob-modifier').addEventListener('click', () => { dlg.close(); ouvrirSmart(svg, o, apres); });
  dlg.querySelector('#ob-supprimer').addEventListener('click', async () => { await supprimerObjet(o.id); dlg.close(); apres(); });
  dlg.showModal();
}
