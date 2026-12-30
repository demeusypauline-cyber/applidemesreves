// Voyages › Journal : un petit compte rendu par jour, à télécharger en souvenir (un fichier HTML qui s'ouvre partout et s'imprime en PDF).
// Pas de photos ici : elles restent dans ma galerie.
import { suivreSynchro } from '../garde-robe/commun.js';
import { echapper, voyages, enregistrer, aujourdhui, dateLongue, dateCourte, plus, nbJours, choixVoyage, voyageActifId, garderVoyageActif, vide } from './commun.js';

import { visage, HUMEURS } from '../sante/sommeil.js';
import { tousLesObjets } from '../garde-robe/donnees.js';

// Le carnet complet d'un voyage : pour chaque jour, ce qui était prévu et ce que j'ai écrit
export function carnetHtml(v) {
  const jours = nbJours(v) ? Array.from({ length: nbJours(v) }, (_, i) => plus(v.debut, i)) : Object.keys(v.journal ?? {}).sort();
  const corps = jours.map((d, i) => {
    const prevu = (v.planning?.[d] ?? []).map((x) => `<li${x.fait ? ' class="fait"' : ''}>${x.heure ? `<b>${echapper(x.heure)}</b> ` : ''}${echapper(x.texte)}</li>`).join('');
    const texte = (v.journal?.[d] ?? '').trim();
    return `<section><h2>Jour ${i + 1} · ${echapper(dateLongue(d))}</h2>${prevu ? `<ul>${prevu}</ul>` : ''}${texte ? `<p>${echapper(texte).replace(/\n/g, '<br>')}</p>` : '<p class="vide">—</p>'}</section>`;
  }).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${echapper(v.destination)} · carnet de voyage</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#000;background:#fff}h1{margin:0 0 .25rem}h2{font-size:1.05rem;margin:1.8rem 0 .4rem;padding-top:1rem;border-top:2px solid #FF7FAE}.dates{color:#555;margin:0 0 1rem}ul{padding-left:1.2rem}.fait{text-decoration:line-through;color:#555}.vide{color:#999}</style></head>
<body><h1>${echapper(v.destination)}</h1><p class="dates">${v.debut ? `${echapper(dateCourte(v.debut))}${v.fin ? ' → ' + echapper(dateCourte(v.fin)) : ''}` : ''}</p>${v.notes ? `<p>${echapper(v.notes)}</p>` : ''}${corps}</body></html>`;
}

export async function afficherJournal(conteneur, svg, { voyageId = null } = {}) {
  let choix = voyageId ?? voyageActifId();
  async function dessiner() {
    const liste = await voyages();
    if (!liste.length) { conteneur.innerHTML = vide('Ajoute d’abord un voyage dans l’onglet Voyages.'); return; }
    const v = liste.find((x) => x.id === choix) ?? (voyageId ? null : liste[0]); if (!v) { conteneur.innerHTML = vide('Voyage introuvable.'); return; } choix = v.id;
    const auj = aujourdhui();
    const humeurs = new Map((await tousLesObjets()).filter((o) => o.nature === 'sante-jour' && !o.supprime && o.humeur).map((o) => [o.date, o.humeur]));   // montrée ici seulement : le carnet téléchargé peut être partagé, il ne contient rien de Santé
    const jours = nbJours(v) ? Array.from({ length: nbJours(v) }, (_, i) => plus(v.debut, i)).filter((d) => d <= auj) : [];
    conteneur.innerHTML = `<div class="panneau vg">${voyageId ? '' : choixVoyage(liste, v)}
      <div class="gr-actions vg-carnet-outils"><span></span><button type="button" class="gr-icone gr-icone-discrete" id="vg-telecharger" aria-label="Télécharger le carnet" title="Télécharger le carnet">${svg('exporter')}</button></div>
      ${jours.length ? jours.slice().reverse().map((d) => `<label class="gr-champ vg-jour-j"><span class="vg-jour-t">${echapper(dateLongue(d))}${humeurs.has(d) ? `<i class="jo-humeur" role="img" aria-label="Humeur : ${HUMEURS[humeurs.get(d) - 1]}">${visage(humeurs.get(d))}</i>` : ''}</span><textarea rows="3" data-jour="${d}" placeholder="Ce que j’ai fait aujourd’hui">${echapper(v.journal?.[d] ?? '')}</textarea></label>`).join('')
        : '<p class="vide">Le journal s’ouvre dès le premier jour du voyage (dates à fixer dans l’onglet Voyages).</p>'}</div>`;
  }
  const actuel = async () => (await voyages()).find((x) => x.id === choix);
  conteneur.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.name === 'voyage-actif') { choix = t.value; garderVoyageActif(choix); return dessiner(); }
    if (t.dataset.jour) garderJour(t);
  });
  // le texte se garde pendant que j'écris, et tout de suite si l'appli passe en arrière-plan en pleine phrase
  const garderJour = async (t) => { clearTimeout(attente); enCours = null; const v = await actuel(); if (v && (v.journal?.[t.dataset.jour] ?? '') !== t.value) await enregistrer({ ...v, journal: { ...v.journal, [t.dataset.jour]: t.value } }); };
  let attente = 0, enCours = null;
  conteneur.addEventListener('input', (ev) => { if (!ev.target.dataset.jour) return; enCours = ev.target; clearTimeout(attente); attente = setTimeout(() => garderJour(ev.target), 1200); });
  document.addEventListener('visibilitychange', function partir() { if (!conteneur.isConnected) return document.removeEventListener('visibilitychange', partir); if (document.hidden && enCours) garderJour(enCours); });
  conteneur.addEventListener('click', async (ev) => {
    if (!ev.target.closest('#vg-telecharger')) return;
    const v = await actuel();
    const blob = new Blob([carnetHtml(v)], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `carnet-${(v.destination || 'voyage').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
