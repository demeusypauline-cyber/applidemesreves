// Sport › Séances et Sport › Matchs : mon badminton.
// Une séance : date, type (Entraînement, Cours, Jeu libre, Match), durée, note ; un match ajoute
// simple / double / mixte, gagné ou perdu, le score et avec qui je jouais.
// En haut : les séances de la semaine face à mon objectif (2 par semaine au départ), les heures du mois,
// et pour les matchs, gagnés / perdus.
// Rangées avec les objets de la garde-robe (nature « seance ») : synchronisation Drive et sauvegarde communes.
// L'objectif est dans l'enregistrement « sport-reglages ».
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

export const TYPES = ['Entraînement', 'Cours', 'Jeu libre', 'Match'];
export const FORMATS = ['Simple', 'Double', 'Mixte'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
// Lundi de la semaine d'une date (AAAA-MM-JJ)
export const lundi = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return iso(x); };
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
export const duree = (min) => !min ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}`;


/**
 * Intègre une seule fois les six matchs du récapitulatif du 7 décembre 2026.
 * Les équipes restent dans l'ordre du tableau source ; « resultat » est calculé
 * du point de vue de Pauline (« Moi »), indépendamment de l'ordre des équipes.
 */
export async function importerMatchsDuRecapitulatif() {
  const idImport = 'badminton-recap-2026-12-07';
  const objets = await tousLesObjets();
  if (objets.some(o => o.id === idImport && !o.supprime)) return 0;
  const matchs = [
  ];
  const date = '2026-12-07';
  for (let i = 0; i < matchs.length; i++) {
    const m = matchs[i];
    const id = `badminton-recap-2026-12-07-${i + 1}`;
    if (objets.some(o => o.id === id && !o.supprime)) continue;
    await enregistrerObjet({
      id, nature: 'seance', type: 'Match', format: 'Double', date, duree: null,
      note: 'Importé automatiquement depuis le récapitulatif des matchs',
      score: `${m.pointsA}-${m.pointsB}`, pointsA: m.pointsA, pointsB: m.pointsB,
      equipeA: m.equipeA, equipeB: m.equipeB, resultat: m.resultat,
      cree: Date.parse(`${date}T12:00:00`) + i, modifie: Date.now(),
    });
  }
  await enregistrerObjet({ id: idImport, nature: 'import-sport', modifie: Date.now() });
  return matchs.length;
}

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
  if (vue === 'matchs') await importerMatchsDuRecapitulatif();
  let seances = await seancesVisibles();
  let reglages = await lireReglages();
  const matchs = vue === 'matchs';
  conteneur.innerHTML = `<div class="gr sp"><section class="gr-tuiles" id="sp-resume"></section><div id="sp-liste"></div>
    ${matchs ? '<div class="sp-import-zone"><button type="button" class="gr-pilule" id="sp-importer">Importer des matchs</button><input id="sp-fichier-matchs" type="file" accept="application/json,.json" hidden></div>' : ''}
    <button type="button" class="gr-plus" id="sp-ajouter" aria-label="${matchs ? 'Nouveau match' : 'Nouvelle séance'}">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.sp');

  const carte = (s) => {
    const equipes = s.equipeA?.length === 2 && s.equipeB?.length === 2 ? `${s.equipeA.join(' & ')} vs ${s.equipeB.join(' & ')}` : s.avec;
    const sous = s.type === 'Match' ? [s.format, s.score, equipes].filter(Boolean).join(' · ') : [duree(s.duree), s.note].filter(Boolean).join(' · ');
    return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${s.id}">
      <span class="lo-texte"><b>${echapper(dateCourte(s.date))} · ${echapper(s.type)}</b>${sous ? `<small>${echapper(sous)}</small>` : ''}
      ${s.type === 'Match' && s.resultat ? `<span class="lo-ligne"><span class="lo-etiq sp-${s.resultat === 'Gagné' ? 'gagne' : 'perdu'}">${svg(s.resultat === 'Gagné' ? 'coche' : 'fermer')}${s.resultat}</span></span>` : ''}</span></button></li>`;
  };

  function dessiner() {
    const r = resume(seances);
    const objectif = reglages.seancesParSemaine ?? 2;
    ecran.querySelector('#sp-resume').innerHTML = matchs
      ? `<div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('coche')}</span><h2>Gagnés</h2><b>${r.gagnes}</b></div>
         <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('fermer')}</span><h2>Perdus</h2><b>${r.perdus}</b></div>`
      : `<button type="button" class="gr-tuile gr-tuile-teinte" id="sp-objectif" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>Cette semaine</h2><b>${r.semaine} / ${objectif}</b></button>
         <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('chrono')}</span><h2>Ce mois</h2><b>${duree(r.minutesMois) || '0 h'}</b><span>${r.seancesMois} séance${r.seancesMois > 1 ? 's' : ''}</span></div>`;
    const liste = seances.filter((s) => !matchs || s.type === 'Match').sort((a, b) => b.date.localeCompare(a.date) || (b.cree ?? 0) - (a.cree ?? 0));
    if (!liste.length) {
      ecran.querySelector('#sp-liste').innerHTML = `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${matchs ? 'Mon premier match' : 'Ma première séance'}</span></button></div>`;
      return;
    }
    // groupées par mois
    const groupes = new Map();
    for (const s of liste) { const m = s.date.slice(0, 7); if (!groupes.has(m)) groupes.set(m, []); groupes.get(m).push(s); }
    ecran.querySelector('#sp-liste').innerHTML = [...groupes].map(([m, l]) => `<h2 class="sp-mois">${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)} <small>${l.length}</small></h2><ul class="lo-cartes">${l.map(carte).join('')}</ul>`).join('');
  }

  const recharger = async () => { if (!ecran.isConnected) return; seances = await seancesVisibles(); reglages = await lireReglages(); dessiner(); };
  if (matchs) {
    const fichier = ecran.querySelector('#sp-fichier-matchs');
    ecran.querySelector('#sp-importer')?.addEventListener('click', () => fichier.click());
    fichier?.addEventListener('change', async () => {
      const file = fichier.files?.[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data.format !== 'badminton-import-1' || !Array.isArray(data.matchs)) throw new Error('Format non reconnu.');
        const cle = m => [m.date, ...(m.equipeA || []), ...(m.equipeB || []), m.score].join('|').toLocaleLowerCase('fr');
        const existants = new Set(seances.filter(s => s.type === 'Match' && s.equipeA && s.equipeB).map(cle));
        let ajoutes = 0;
        for (const m of data.matchs) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date) || !Array.isArray(m.equipeA) || !Array.isArray(m.equipeB) || m.equipeA.length !== 2 || m.equipeB.length !== 2 || [...m.equipeA, ...m.equipeB].some(n => typeof n !== 'string' || !n.trim()) || new Set([...m.equipeA, ...m.equipeB].map(n => n.trim().toLocaleLowerCase('fr'))).size !== 4) throw new Error('Un match contient une date ou une équipe invalide.');
          const score = String(m.score || '').match(/^(\d+)\s*[-–:]\s*(\d+)$/);
          if (!score || Number(score[1]) === Number(score[2])) throw new Error('Un score est invalide.');
          const match = {...m, score: `${Number(score[1])}-${Number(score[2])}`};
          const k = cle(match); if (existants.has(k)) continue;
          existants.add(k);
          await enregistrerObjet({id:nouvelId(), nature:'seance', type:'Match', format:'Double', date:match.date, duree:null, note:'Importé depuis un récapitulatif', score:match.score, pointsA:Number(score[1]), pointsB:Number(score[2]), equipeA:match.equipeA.map(n=>n.trim()), equipeB:match.equipeB.map(n=>n.trim()), resultat:Number(score[1])>Number(score[2])?'Gagné':'Perdu', cree:Date.now()+ajoutes, modifie:Date.now()});
          ajoutes++;
        }
        alert(ajoutes ? `${ajoutes} match${ajoutes>1?'s':''} importé${ajoutes>1?'s':''}.` : 'Ces matchs sont déjà présents.');
        await recharger();
      } catch (err) { alert(`Import impossible : ${err.message}`); }
      fichier.value = '';
    });
  }
  ecran.addEventListener('click', (e) => {
    if (e.target.closest('#sp-objectif')) return ouvrirObjectif(svg, reglages, recharger);
    if (e.target.closest('#sp-ajouter, [data-ajouter]')) return ouvrirSeance(svg, null, recharger, matchs ? 'Match' : 'Entraînement');
    const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirSeance(svg, seances.find((s) => s.id === o.dataset.ouvrir), recharger);
  });
  dessiner();
}

function ouvrirSeance(svg, seance, apres, type = 'Entraînement') {
  const dlg = preparerFenetre('sp-dlg-seance');
  const s = seance ?? { id: nouvelId(), nature: 'seance', date: aujourdhui(), type, duree: 90, cree: Date.now() };
  dlg.setAttribute('aria-labelledby', 'sp-titre-seance');
  const puces = (nom, liste, valeur) => `<div class="gr-puces">${liste.map((v) => `<label class="gr-puce"><input type="radio" name="${nom}" value="${v}" ${valeur === v ? 'checked' : ''}>${v}</label>`).join('')}</div>`;
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="sp-titre-seance">${seance ? 'Séance' : s.type === 'Match' ? 'Nouveau match' : 'Nouvelle séance'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="gr-deux"><label class="gr-champ">Date<input name="date" type="date" required value="${s.date}"></label>
      <label class="gr-champ">Durée (min)<input name="duree" type="number" min="0" step="5" inputmode="numeric" value="${s.duree ?? ''}"></label></div>
    <fieldset class="gr-groupe"><legend>Type</legend>${puces('type', TYPES, s.type)}</fieldset>
    <div class="sp-match" ${s.type === 'Match' ? '' : 'hidden'}>
      <fieldset class="gr-groupe"><legend>Format</legend>${puces('format', FORMATS, s.format ?? 'Simple')}</fieldset>
      <fieldset class="gr-groupe"><legend>Résultat</legend>${puces('resultat', ['Gagné', 'Perdu'], s.resultat)}</fieldset>
      <label class="gr-champ">Score<input name="score" autocomplete="off" placeholder="21-15" value="${echapper(s.score ?? '')}"></label>
      <label class="gr-champ">Avec / contre<input name="avec" autocomplete="off" value="${echapper(s.avec ?? '')}" placeholder="Facultatif"></label>
      <div class="sp-equipes" ${['Double','Mixte'].includes(s.format) ? '' : 'hidden'}>
        <p class="sp-equipe-titre">Équipe 1 · moi et mon/ma partenaire</p>
        <div class="gr-deux"><label class="gr-champ">Joueur 1<input name="a1" autocomplete="off" value="${echapper(s.equipeA?.[0] ?? '')}" placeholder="Ton prénom"></label><label class="gr-champ">Joueur 2<input name="a2" autocomplete="off" value="${echapper(s.equipeA?.[1] ?? '')}" placeholder="Partenaire"></label></div>
        <p class="sp-equipe-titre">Équipe 2 · adversaires</p>
        <div class="gr-deux"><label class="gr-champ">Joueur 1<input name="b1" autocomplete="off" value="${echapper(s.equipeB?.[0] ?? '')}" placeholder="Adversaire"></label><label class="gr-champ">Joueur 2<input name="b2" autocomplete="off" value="${echapper(s.equipeB?.[1] ?? '')}" placeholder="Adversaire"></label></div>
        <small class="sp-cl-note">Les quatre noms alimentent le classement individuel Elo.</small>
      </div></div>
    <label class="gr-champ">Note<textarea name="note" rows="3" placeholder="Ce que j’ai travaillé, ce qui a marché">${echapper(s.note ?? '')}</textarea></label>
    <div class="gr-actions">${seance ? `<button type="button" class="gr-icone gr-icone-discrete" id="sp-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  const form = dlg.querySelector('form');
  const blocMatch = dlg.querySelector('.sp-match');
  form.addEventListener('change', (e) => { if (e.target.name === 'type') blocMatch.hidden = e.target.value !== 'Match'; if (e.target.name === 'format') dlg.querySelector('.sp-equipes').hidden = !['Double','Mixte'].includes(e.target.value); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.date.value) return;
    const t = form.type.value || 'Entraînement';
    let match = t === 'Match' ? { format: form.format.value || 'Simple', resultat: form.resultat.value || null, score: form.score.value.trim(), avec: form.avec.value.trim(), equipeA: null, equipeB: null } : { format: null, resultat: null, score: '', avec: '', equipeA: null, equipeB: null };
    if (t === 'Match' && ['Double','Mixte'].includes(match.format)) {
      const A=[form.a1.value.trim(),form.a2.value.trim()], B=[form.b1.value.trim(),form.b2.value.trim()];
      if ([...A,...B].some(x=>!x) || new Set([...A,...B].map(x=>x.toLocaleLowerCase('fr'))).size!==4) { alert('Renseigne quatre joueurs différents pour classer ce match.'); return; }
      match.equipeA=A; match.equipeB=B;
      const score=match.score.match(/^(\d+)\s*[-–:]\s*(\d+)$/);
      if (!score) { alert('Pour le classement, indique le score du match sous la forme 21-15.'); return; }
      match.resultat=Number(score[1])>Number(score[2])?'Gagné':'Perdu';
    }
    await enregistrerObjet({ ...s, date: form.date.value, type: t, duree: Number(form.duree.value) || null, note: form.note.value.trim(), ...match, modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.querySelector('#sp-supprimer')?.addEventListener('click', async () => {
    if (!confirm('Supprimer cette séance ?')) return;
    await supprimerObjet(s.id); dlg.close(); apres();
  });
  dlg.showModal();
}

function ouvrirObjectif(svg, reglages, apres) {
  const dlg = preparerFenetre('sp-dlg-objectif');
  dlg.setAttribute('aria-labelledby', 'sp-titre-objectif');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="sp-titre-objectif">Objectif</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Séances par semaine<input name="n" type="number" min="1" max="14" inputmode="numeric" required value="${reglages.seancesParSemaine ?? 2}"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  dlg.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await enregistrerObjet({ ...reglages, seancesParSemaine: Number(e.target.n.value) || 2, modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.showModal();
}
