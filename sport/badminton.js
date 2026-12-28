// Sport › Séances et Sport › Matchs : mon badminton.
// Une séance : date, type (Entraînement, Cours, Jeu libre), durée, note ; un match ajoute
// simple, double ou 1 contre 2 (la partenaire et un adversaire sont facultatifs), gagné ou perdu, le score et avec qui je jouais.
// En haut : les séances de la semaine face à mon objectif (2 par semaine au départ), les heures du mois,
// et pour les matchs, gagnés / perdus.
// Rangées avec les objets de la garde-robe (nature « seance ») : synchronisation Drive et sauvegarde communes.
// L'objectif est dans l'enregistrement « sport-reglages ».
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { calculer } from './classement.js';

export const TYPES = ['Entraînement', 'Cours', 'Jeu libre', 'Match'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
// Lundi de la semaine d'une date (AAAA-MM-JJ)
export const lundi = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return iso(x); };
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
export const duree = (min) => !min ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}`;


// Résultat vu de mon côté : je suis « Moi » ; sans « Moi », l'équipe 1 est la mienne.
export const resultatPourMoi = (A, B, a, b) => { const moi = (n) => String(n).trim().toLocaleLowerCase('fr') === 'moi'; const jeSuisB = B.some(moi) && !A.some(moi); return (a > b) !== jeSuisB ? 'Gagné' : 'Perdu'; };

const seancesVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'seance');
async function lireReglages() {
  return (await tousLesObjets()).find((o) => o.id === 'sport-reglages' && !o.supprime) ?? { id: 'sport-reglages', nature: 'reglages-sport', seancesParSemaine: 2 };
}

// Les tuiles du haut
export function resume(seances, auj = aujourdhui()) {
  const semaine = seances.filter((s) => s.date >= lundi(auj) && s.date <= auj).length;
  const mois = seances.filter((s) => s.date.slice(0, 7) === auj.slice(0, 7));
  const matchs = seances.filter((s) => s.type === 'Match');
  return { semaine, minutesMois: mois.reduce((t, s) => t + (s.duree ?? 0), 0), seancesMois: mois.length,
    gagnes: matchs.filter((s) => s.resultat === 'Gagné').length, perdus: matchs.filter((s) => s.resultat === 'Perdu').length };
}

export async function afficherSport(conteneur, svg, vue = 'seances') {
  await heuresFictives();
  let seances = await seancesVisibles();
  let reglages = await lireReglages();
  window.__revesBadmintonJoueurs = [...new Set(seances.flatMap(s => [...(s.equipeA || []), ...(s.equipeB || []), ...(s.avec ? [s.avec] : [])]).map(n => String(n).trim()).filter(Boolean))];
  const matchs = vue === 'matchs';
  conteneur.innerHTML = `<div class="gr sp"><section class="gr-tuiles" id="sp-resume"></section><div id="sp-liste"></div>
    <button type="button" class="gr-plus" id="sp-ajouter" aria-label="${matchs ? 'Nouveau match' : 'Nouvelle séance'}">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.sp');

  const carte = (s) => {
    const equipes = s.equipeA?.length >= 1 && s.equipeB?.length >= 1 ? `${s.equipeA.join(' & ')} vs ${s.equipeB.join(' & ')}` : s.avec;
    const sous = s.type === 'Match' ? (s.score ?? '') : [duree(s.duree), s.note].filter(Boolean).join(' · ');
    return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${s.id}">${s.type === 'Match' && s.resultat ? `<span class="sp-resultat sp-resultat-${s.resultat === 'Gagné' ? 'gagne' : 'perdu'}" aria-label="${s.resultat}" title="${s.resultat}">${s.resultat === 'Gagné' ? '✓' : '×'}</span>` : ''}<span class="lo-texte"><b>${s.type === 'Match' ? echapper(equipes || 'Match') : echapper(dateCourte(s.date)) + ' · ' + echapper(s.type)}</b>${sous ? `<small>${echapper(sous)}</small>` : ''}</span></button></li>`;
  };

  function dessiner() {
    const r = resume(seances);
    const objectif = reglages.seancesParSemaine ?? 2;
    ecran.querySelector('#sp-resume').innerHTML = matchs
      ? `<div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('coche')}</span><h2>Gagnés</h2><b>${r.gagnes}</b></div>
         <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('fermer')}</span><h2>Perdus</h2><b>${r.perdus}</b></div>`
      : `<button type="button" class="gr-tuile gr-tuile-teinte" id="sp-objectif" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>Cette semaine</h2><b>${r.semaine} / ${objectif}</b></button>
         <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('chrono')}</span><h2>Ce mois</h2><b>${duree(r.minutesMois) || '0 h'}</b><span>${r.seancesMois} séance${r.seancesMois > 1 ? 's' : ''}</span></div>`;
    const liste = seances.filter((s) => !matchs || s.type === 'Match').sort((a, b) => b.date.localeCompare(a.date) || (b.heure ?? '').localeCompare(a.heure ?? '') || (b.cree ?? 0) - (a.cree ?? 0));
    if (!liste.length) {
      ecran.querySelector('#sp-liste').innerHTML = `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${matchs ? 'Mon premier match' : 'Ma première séance'}</span></button></div>`;
      return;
    }
    // groupées par mois
    const groupes = new Map();
    for (const s of liste) { const m = s.date.slice(0, 7); if (!groupes.has(m)) groupes.set(m, []); groupes.get(m).push(s); }
    ecran.querySelector('#sp-liste').innerHTML = [...groupes].map(([m, l]) => `<h2 class="sp-mois">${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)} <small>${l.length}</small></h2><ul class="lo-cartes">${l.map(carte).join('')}</ul>`).join('');
  }

  const recharger = async () => { if (!ecran.isConnected) return; await heuresFictives(); seances = await seancesVisibles(); reglages = await lireReglages(); window.__revesBadmintonJoueurs = [...new Set(seances.flatMap(s => [...(s.equipeA || []), ...(s.equipeB || []), ...(s.avec ? [s.avec] : [])]).map(n => String(n).trim()).filter(Boolean))]; dessiner(); };
  ecran.addEventListener('click', (e) => {
    if (e.target.closest('#sp-objectif')) return ouvrirObjectif(svg, reglages, recharger);
    if (e.target.closest('#sp-ajouter, [data-ajouter]')) return ouvrirSeance(svg, null, recharger, matchs ? 'Match' : 'Entraînement');
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirSeance(svg, seances.find((s) => s.id === o.dataset.ouvrir), recharger);
  });
  dessiner();
}

// Une seule fois : les anciens matchs n'ont pas d'heure ; on leur en donne une factice (9 h, 9 h 30, 10 h…) dans l'ordre où ils ont été saisis, jour par jour
async function heuresFictives() {
  try { if (localStorage.getItem('sport-heures-fictives')) return; } catch { return; }
  const sans = (await seancesVisibles()).filter((m) => m.type === 'Match' && !m.heure).sort((a, b) => a.date.localeCompare(b.date) || (a.cree ?? 0) - (b.cree ?? 0));
  const parJour = new Map();
  for (const m of sans) {
    const n = parJour.get(m.date) ?? 0; parJour.set(m.date, n + 1);
    const min = 9 * 60 + n * 30, h = String(Math.min(23, Math.floor(min / 60))).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
    await enregistrerObjet({ ...m, heure: h, heureFictive: true, modifie: Date.now() });
  }
  try { localStorage.setItem('sport-heures-fictives', '1'); } catch { /* refait la prochaine fois : sans effet, les matchs ont déjà une heure */ }
}

async function ouvrirSeance(svg, seance, apres, type = 'Entraînement') {
  const dlg = preparerFenetre('sp-dlg-seance');
  const s = seance ?? { id: nouvelId(), nature: 'seance', date: aujourdhui(), type, duree: 90, cree: Date.now() };
  const joueurs = window.__revesBadmintonJoueurs ?? [];
  dlg.setAttribute('aria-labelledby', 'sp-titre-seance');
  const puces = (nom, liste, valeur) => `<div class="gr-puces">${liste.map((v) => `<label class="gr-puce"><input type="radio" name="${nom}" value="${v}" ${valeur === v ? 'checked' : ''}>${v}</label>`).join('')}</div>`;
  // Un match s'affiche toujours avec moi dans l'équipe 1 : si « Moi » est dans l'équipe 2 (match importé), on inverse équipes et points.
  const estMoi = (n) => String(n ?? '').trim().toLocaleLowerCase('fr') === 'moi';
  const lu = String(s.score ?? '').match(/^(\d+)\s*[-–:]\s*(\d+)$/);
  let A = s.equipeA ?? [], B = s.equipeB ?? [], pA = s.pointsA ?? (lu ? Number(lu[1]) : ''), pB = s.pointsB ?? (lu ? Number(lu[2]) : '');
  if (B.some(estMoi) && !A.some(estMoi)) [A, B, pA, pB] = [B, A, pB, pA];
  const partenaire = A.find((n) => !estMoi(n)) ?? '';   // facultatif : sans partenaire, c'est un simple ou un 1 contre 2
  // « Moi » n'est pas dans la liste des joueurs.
  const listeJoueurs = [...new Set([...joueurs, s.equipeA?.[0], s.equipeA?.[1], s.equipeB?.[0], s.equipeB?.[1]].map(n => String(n ?? '').trim()).filter(n => n && n.toLocaleLowerCase('fr') !== 'moi'))].sort((a,b)=>a.localeCompare(b,'fr'));
  const autresMatchs = (await seancesVisibles()).filter((x) => x.id !== s.id);
  let detailElo = [];   // l'Elo de chacun avant le match et ce qu'il gagne ou perd
  const selectJoueur = (nom, valeur, libelle) => `<div class="sp-ligne"><div class="sp-joueur sp-bande"><span class="sr">${libelle}</span><input name="${nom}" data-joueur type="text" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="${libelle}" value="${echapper(valeur ?? '')}"><span class="sp-bande-elo" aria-live="polite"></span><ul class="sp-sugg" hidden></ul></div><span class="sp-delta" aria-live="polite"></span></div>`;
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="sp-titre-seance">${seance ? (s.type === 'Match' ? echapper(dateCourte(s.date)) + (s.heure ? ' · ' + echapper(s.heure.replace(':', ' h ')) : '') : 'Séance') : s.type === 'Match' ? 'Nouveau match' : 'Nouvelle séance'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="${s.type === 'Match' ? 'gr-deux' : 'gr-deux'}"><label class="gr-champ">Date<input name="date" type="date" required value="${s.date}"></label>
      ${s.type === 'Match' ? `<label class="gr-champ">Heure<input name="heure" type="time" value="${s.heure ?? ''}"></label>` : ''}
      ${s.type !== 'Match' ? `<label class="gr-champ">Durée (min)<input name="duree" type="number" min="0" step="5" inputmode="numeric" value="${s.duree ?? ''}"></label>` : ''}</div>
    ${s.type !== 'Match' ? `<fieldset class="gr-groupe"><legend>Type</legend>${puces('type', TYPES, s.type)}</fieldset>` : ''}
    <div class="sp-match" ${s.type === 'Match' ? '' : 'hidden'}>
      <div class="sp-match-saisie">
        <div class="sp-scores" aria-label="Score du match">
          <label class="sp-score sp-score-a"><span class="sr">Mes points</span><input name="scoreA" type="number" min="0" max="99" inputmode="numeric" placeholder="21" value="${pA}"></label>
          <span class="sp-score-separateur">–</span>
          <label class="sp-score sp-score-b"><span class="sr">Points adverses</span><input name="scoreB" type="number" min="0" max="99" inputmode="numeric" placeholder="15" value="${pB}"></label>
        </div>
        <div class="sp-equipes">
          <section class="sp-equipe sp-equipe-a" aria-label="Mon équipe"><p class="sp-equipe-titre">${svg('contacts')}<span>Avec moi</span><small class="sp-moy" data-moy="A"></small></p>
            <div class="sp-ligne"><div class="sp-bande sp-bande-moi"><b>Moi</b><span class="sp-bande-elo" data-moi></span></div><span class="sp-delta" data-delta-moi aria-live="polite"></span></div>
            ${selectJoueur('a2', partenaire, 'Partenaire')}</section>
          <section class="sp-equipe sp-equipe-b" aria-label="Adversaires"><p class="sp-equipe-titre">${svg('badminton')}<span>Contre</span><small class="sp-moy" data-moy="B"></small></p>
            ${selectJoueur('b1', B[0] ?? '', 'Adversaire 1')}
            ${selectJoueur('b2', B[1] ?? '', 'Adversaire 2')}</section>
        </div>
      </div></div>
    <label class="gr-champ">Note<textarea name="note" rows="2" placeholder="Ce que j’ai travaillé, ce qui a marché">${echapper(s.note ?? '')}</textarea></label>
    <div class="gr-actions">${seance ? `<button type="button" class="gr-icone gr-icone-discrete" id="sp-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond sp-valider" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  // je tape quelques lettres, la liste se réduit ; un nom inconnu devient un nouveau joueur
  const sugg = (champ) => {
    const ul = champ.parentElement.querySelector('.sp-sugg'), q = champ.value.trim().toLocaleLowerCase('fr');
    const autres = new Set([...form.querySelectorAll('[data-joueur]')].filter((c) => c !== champ).map((c) => c.value.trim().toLocaleLowerCase('fr')).filter(Boolean));
    const l = listeJoueurs.filter((n) => !autres.has(n.toLocaleLowerCase('fr')) && n.toLocaleLowerCase('fr').includes(q) && n.toLocaleLowerCase('fr') !== q).slice(0, 6);
    ul.innerHTML = l.map((n) => `<li><button type="button" data-choisir="${echapper(n)}">${echapper(n)}</button></li>`).join('') + (q && !listeJoueurs.some((n) => n.toLocaleLowerCase('fr') === q) ? `<li><button type="button" data-choisir="${echapper(champ.value.trim())}" class="sp-sugg-nouveau">${svg('plus')}<span>${echapper(champ.value.trim())}</span></button></li>` : '');
    ul.hidden = !ul.children.length;
  };
  form.addEventListener('input', (e) => { if (e.target.matches('[data-joueur]')) sugg(e.target); majBandes(); });
  form.addEventListener('change', () => majBandes());
  form.addEventListener('focusin', (e) => { if (e.target.matches('[data-joueur]')) sugg(e.target); });
  form.addEventListener('focusout', (e) => { if (e.target.matches('[data-joueur]')) setTimeout(() => { const u = e.target.parentElement.querySelector('.sp-sugg'); if (u) u.hidden = true; }, 150); });
  form.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-choisir]')) e.preventDefault(); });
  form.addEventListener('click', (e) => { const b = e.target.closest('[data-choisir]'); if (!b) return; const c = b.closest('.sp-joueur').querySelector('[data-joueur]'); c.value = b.dataset.choisir; b.closest('.sp-sugg').hidden = true; });
  const classementActuel = calculer(await seancesVisibles());
  const notesElo = new Map(classementActuel.map(p => [p.nom.toLocaleLowerCase('fr'), Math.round(p.elo)]));
  // dans chaque bande : l'Elo du joueur ; pour un match déjà joué, son Elo avant, après, et ce qu'il gagne ou perd
  const majBandes = () => {
    // recalcul en direct : le match tel qu'il est saisi (noms, score, date) pris à sa place dans l'historique
    const nom = (n) => form.elements.namedItem(n)?.value.trim() ?? '';
    const A = ['Moi', nom('a2')].filter(Boolean), B = [nom('b1'), nom('b2')].filter(Boolean), pa = form.scoreA.value, pb = form.scoreB.value;
    detailElo = []; let moy = null;
    if (B.length && pa !== '' && pb !== '' && Number(pa) !== Number(pb) && form.date.value) {
      calculer([...autresMatchs, { ...s, type: 'Match', date: form.date.value, heure: form.heure?.value || null, equipeA: A, equipeB: B, pointsA: Number(pa), pointsB: Number(pb), score: `${pa}-${pb}` }]);
      detailElo = calculer.detail.get(s.id) ?? []; moy = calculer.moyennes.get(s.id) ?? null;
    }
    const ecrire = (cote, v) => { const e = dlg.querySelector(`[data-moy="${cote}"]`); if (e) e.textContent = v === null ? '' : 'Elo équipe ' + Math.round(v); };
    if (!moy) {   // match pas encore complet : moyenne simple des Elo actuels
      const m = (l) => l.length ? l.reduce((t, n) => t + (notesElo.get(n.toLocaleLowerCase('fr')) ?? 1000), 0) / l.length : null;
      moy = { A: m(A), B: m(B) };
    }
    ecrire('A', moy.A); ecrire('B', moy.B);
    const ligne = (nom) => {
      const k = nom.trim().toLocaleLowerCase('fr'); if (!k) return ['', ''];
      const d = detailElo.find((x) => x.nom.toLocaleLowerCase('fr') === k);
      if (d) return [`${Math.round(d.avant)} → ${Math.round(d.avant + d.delta)}`, `<em class="${d.delta >= 0 ? 'gain' : 'perte'}">${d.delta >= 0 ? '+' : '−'}${Math.abs(Math.round(d.delta * 10) / 10).toString().replace('.', ',')}</em>`];
      return [String(notesElo.get(k) ?? 1000), ''];
    };
    const [em, dm] = ligne('Moi'); dlg.querySelector('[data-moi]').innerHTML = em; dlg.querySelector('[data-delta-moi]').innerHTML = dm;
    form.querySelectorAll('[data-joueur]').forEach((c) => { const [e, d] = ligne(c.value); c.parentElement.querySelector('.sp-bande-elo').innerHTML = e; c.closest('.sp-ligne').querySelector('.sp-delta').innerHTML = d; });
  };
  const actualiserElo = () => dlg.querySelectorAll('[data-elo-for]').forEach(aide => {
    const champ = form.elements.namedItem(aide.dataset.eloFor);
    const nom = champ?.value?.trim();
    const elo = nom ? notesElo.get(nom.toLocaleLowerCase('fr')) : null;
    aide.textContent = nom ? (elo === undefined ? 'ELO · 1000' : 'ELO · ' + elo) : '';
  });
  form.addEventListener('change', e => {
    const select=e.target.closest('select[data-joueur-select]');
    if (!select) { actualiserElo(); return; }
    if (select.value === '__nouveau__') {
      const nom=prompt('Prénom du nouveau joueur :')?.trim();
      if (!nom) { select.value=''; return; }
      const existant=[...form.querySelectorAll('select[data-joueur-select] option')].find(o=>o.value.toLocaleLowerCase('fr')===nom.toLocaleLowerCase('fr'));
      const valeur=existant?.value ?? nom;
      form.querySelectorAll('select[data-joueur-select]').forEach(sel=>{
        if (![...sel.options].some(o=>o.value===valeur)) {
          const option=document.createElement('option'); option.value=valeur; option.textContent=nom;
          sel.insertBefore(option,sel.querySelector('option[value="__nouveau__"]'));
        }
      });
      select.value=valeur;
    }
    actualiserElo();
  });
  actualiserElo(); majBandes();
  form.addEventListener('click', () => setTimeout(majBandes, 0));
  // Score : si je tape moins de 21 dans une case, l'autre est 21 d'office ; à 21 ou plus, je ne sais pas, je ne mets rien.
  const auto = new Set();
  for (const [nom, autre] of [['scoreA', 'scoreB'], ['scoreB', 'scoreA']]) {
    form.elements.namedItem(nom).addEventListener('input', (e) => {
      auto.delete(nom);
      const v = e.target.value, o = form.elements.namedItem(autre);
      if (v === '') { if (auto.has(autre)) { o.value = ''; auto.delete(autre); } return; }
      if (Number(v) < 21) { if (o.value === '' || auto.has(autre)) { o.value = '21'; auto.add(autre); } }
      else if (auto.has(autre)) { o.value = ''; auto.delete(autre); }
    });
  }
  const blocMatch = dlg.querySelector('.sp-match');
  form.addEventListener('change', (e) => { if (e.target.name === 'type') blocMatch.hidden = e.target.value !== 'Match'; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.date.value) return;
    const t = s.type === 'Match' ? 'Match' : (form.type.value || 'Entraînement');
    let match = t === 'Match' ? { format: 'Double', resultat: null, pointsA: Number(form.scoreA.value), pointsB: Number(form.scoreB.value), score: `${form.scoreA.value}-${form.scoreB.value}`, avec: '', equipeA: null, equipeB: null } : { format: null, resultat: null, score: '', avec: '', equipeA: null, equipeB: null };
    if (t === 'Match') {
      const A=['Moi',form.a2.value.trim()].filter(Boolean), B=[form.b1.value.trim(),form.b2.value.trim()].filter(Boolean);
      if (!B.length || new Set([...A,...B].map(x=>x.toLocaleLowerCase('fr'))).size!==A.length+B.length) { alert('Renseigne au moins un adversaire, avec des joueurs tous différents.'); return; }
      const score=[match.pointsA,match.pointsB];
      if (form.scoreA.value === '' || form.scoreB.value === '' || score[0] === score[1]) { alert('Indique un score valide avec un gagnant.'); return; }
      match.equipeA=A; match.equipeB=B; match.format = A.length === B.length ? (A.length === 1 ? 'Simple' : 'Double') : 'Inégal';
      match.resultat=resultatPourMoi(A, B, score[0], score[1]);
    }
    await enregistrerObjet({ ...s, date: form.date.value, type: t, duree: t === 'Match' ? null : (Number(form.duree.value) || null), note: form.note.value.trim(), ...(t === 'Match' ? { heure: form.heure?.value || null } : {}), ...match, modifie: Date.now() });
    if (t === 'Match') await (await import('../relations/contacts.js')).joueursDansContacts();
    dlg.close(); apres();
  });
  dlg.querySelector('#sp-supprimer')?.addEventListener('click', async () => {
    dlg.close(); await supprimerAnnulable(s, 'Séance', svg); apres();
  });
  dlg.showModal();
}

function ouvrirObjectif(svg, reglages, apres) {
  const dlg = preparerFenetre('sp-dlg-objectif');
  dlg.setAttribute('aria-labelledby', 'sp-titre-objectif');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="sp-titre-objectif">Objectif</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Séances par semaine<input name="n" type="number" min="1" max="14" inputmode="numeric" required value="${reglages.seancesParSemaine ?? 2}"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  dlg.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await enregistrerObjet({ ...reglages, seancesParSemaine: Number(e.target.n.value) || 2, modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.showModal();
}
