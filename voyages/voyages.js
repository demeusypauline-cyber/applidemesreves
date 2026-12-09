// Voyages › Voyages : mes voyages à venir et passés ; une fiche par voyage (destination, dates, budget, notes, ce qu'il y a sur place).
import { echapper, voyages, nouveauVoyage, enregistrer, enregistrerObjet, supprimerObjet, tousLesObjets, aujourdhui, dateCourte, nbJours, SUR_PLACE } from './commun.js';
import { preparerFenetre } from '../garde-robe/commun.js';

// Une seule fois : le Japon, déjà dans mes projets (sans date), est proposé comme premier voyage
async function proposerJapon() {
  const tous = await tousLesObjets();
  if (tous.some((o) => o.id === 'voyage-reglage')) return;
  const t = Date.now();
  if (!tous.some((o) => o.nature === 'voyage' && !o.supprime)) await enregistrer({ ...(await nouveauVoyage()), id: 'voyage-japon', destination: 'Japon', notes: 'Fixer une période et un budget.' });
  await enregistrerObjet({ id: 'voyage-reglage', nature: 'voyage-reglage', cree: t, modifie: t });
}

export async function afficherVoyages(conteneur, svg) {
  await proposerJapon();
  async function dessiner() {
    const liste = await voyages(), auj = aujourdhui();
    const groupe = (titre, l) => l.length ? `<h2 class="vg-titre">${titre}</h2><ul class="vg-liste">${l.map(carte).join('')}</ul>` : '';
    const carte = (v) => `<li><button type="button" class="vg-carte" data-ouvrir="${v.id}"><b>${echapper(v.destination || 'Sans nom')}</b>
      <span>${v.debut ? `${dateCourte(v.debut)}${v.fin ? ' → ' + dateCourte(v.fin) : ''}${nbJours(v) ? ` · ${nbJours(v)} jour${nbJours(v) > 1 ? 's' : ''}` : ''}` : 'Dates pas encore fixées'}</span>${v.budget ? `<span>Budget ${v.budget.toLocaleString('fr-FR')} €</span>` : ''}</button></li>`;
    conteneur.innerHTML = `<div class="panneau vg">
      <div class="gr-actions"><span></span><button type="button" class="gr-pilule" id="vg-ajouter">${svg('plus')}<span>Voyage</span></button></div>
      ${groupe('À venir', liste.filter((v) => v.debut && (v.fin ?? v.debut) >= auj))}
      ${groupe('Pas encore fixés', liste.filter((v) => !v.debut))}
      ${groupe('Passés', liste.filter((v) => v.debut && (v.fin ?? v.debut) < auj).reverse())}
      ${liste.length ? '' : '<p class="vide">Aucun voyage pour l’instant.</p>'}</div>`;
  }
  conteneur.addEventListener('click', async (ev) => {
    if (ev.target.closest('#vg-ajouter')) return ouvrir(await nouveauVoyage(), false);
    const o = ev.target.closest('[data-ouvrir]'); if (o) ouvrir((await voyages()).find((v) => v.id === o.dataset.ouvrir), true);
  });
  function ouvrir(v, existe) {
    const dlg = preparerFenetre('vg-dlg');
    dlg.setAttribute('aria-labelledby', 'vg-titre-dlg');
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="vg-titre-dlg">${existe ? echapper(v.destination || 'Voyage') : 'Nouveau voyage'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Destination<input name="destination" required autocomplete="off" value="${echapper(v.destination)}"></label>
      <div class="gr-deux"><label class="gr-champ">Départ<input type="date" name="debut" value="${v.debut ?? ''}"></label><label class="gr-champ">Retour<input type="date" name="fin" value="${v.fin ?? ''}"></label></div>
      <label class="gr-champ">Budget (€)<input name="budget" inputmode="decimal" autocomplete="off" value="${v.budget ?? ''}"></label>
      <fieldset class="gr-groupe"><legend>Sur place</legend><div class="gr-puces">${SUR_PLACE.map(([k, nom]) => `<label class="gr-puce"><input type="checkbox" name="sur" value="${k}" ${v.surPlace?.[k] ? 'checked' : ''}>${nom}</label>`).join('')}</div></fieldset>
      <label class="gr-champ">Notes<textarea name="notes" rows="3">${echapper(v.notes ?? '')}</textarea></label>
      <div class="gr-actions">${existe ? `<button type="button" class="gr-icone gr-icone-discrete" id="vg-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
    const f = dlg.querySelector('form');
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const b = Number(String(f.budget.value).replace(',', '.'));
      await enregistrer({ ...v, destination: f.destination.value.trim(), debut: f.debut.value || null, fin: f.fin.value || null, budget: f.budget.value !== '' && b >= 0 ? b : null,
        notes: f.notes.value.trim(), surPlace: Object.fromEntries(SUR_PLACE.map(([k]) => [k, !!f.querySelector(`[name=sur][value=${k}]:checked`)])) });
      dlg.close(); dessiner();
    });
    dlg.querySelector('#vg-supprimer')?.addEventListener('click', async () => {
      if (!confirm(`Supprimer « ${v.destination || 'ce voyage'} » avec sa valise, son planning et son journal ?`)) return;
      await supprimerObjet(v.id); dlg.close(); dessiner();
    });
    dlg.showModal();
  }
  await dessiner();
}
