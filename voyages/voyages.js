// Voyages : mon accueil des voyages (en cours en grand, à venir, ceux que j'aimerais faire, déjà faits) et la page d'un voyage
// (sa valise, son planning, son carnet). Une fiche par voyage (destination, dates, budget, notes, ce qu'il y a sur place).
import { echapper, voyages, nouveauVoyage, enregistrer, enregistrerObjet, supprimerObjet, tousLesObjets, aujourdhui, dateCourte, ecart, nbJours, SUR_PLACE } from './commun.js';
import { ACTIVITES } from './suggestions.js';
import { montrerChoisie, preparerFenetre, supprimerAnnulable, informer, suivreSynchro } from '../garde-robe/commun.js';
import { ficheDemandee } from '../garde-robe/cible.js';

// Une seule fois : le Japon, déjà dans mes projets (sans date), est proposé comme premier voyage
async function proposerJapon() {
  const tous = await tousLesObjets();
  if (tous.some((o) => o.id === 'voyage-reglage')) return;
  const t = Date.now();
  if (!tous.some((o) => o.nature === 'voyage' && !o.supprime)) await enregistrer({ ...(await nouveauVoyage()), id: 'voyage-japon', destination: 'Japon', notes: 'Fixer une période et un budget.' });
  await enregistrerObjet({ id: 'voyage-reglage', nature: 'voyage-reglage', cree: t, modifie: t });
}

// Où en est un voyage : en cours (aujourd'hui entre le départ et le retour), à venir, fait, ou une envie (pas encore de date)
export const etat = (v, auj = aujourdhui()) => (!v.debut ? 'envie' : (v.fin ?? v.debut) < auj ? 'fait' : v.debut > auj ? 'avenir' : 'cours');

export async function afficherVoyages(conteneur, svg) {
  await proposerJapon();
  let ouvert = null;   // id du voyage dont je vois la page
  let vue = 'valise';
  let ongletChoisi = false, onglet = null;   // onglet de la liste : À venir (avec le voyage en cours), J’aimerais bien, Déjà faits
  const dates = (v) => (v.debut ? `${dateCourte(v.debut)}${v.fin ? ' → ' + dateCourte(v.fin) : ''}${nbJours(v) ? ` · ${nbJours(v)} jour${nbJours(v) > 1 ? 's' : ''}` : ''}` : 'Dates pas encore fixées');

  async function dessiner() {
    if (ouvert) return dessinerVoyage();
    const liste = await voyages(), auj = aujourdhui();
    const de = (e) => liste.filter((v) => etat(v, auj) === e);
    const carte = (v, e) => `<li><button type="button" class="vg-carte" data-ouvrir="${v.id}"><span class="vg-rond">${svg('avion')}</span>
      <span class="vg-texte"><b>${echapper(v.destination || 'Sans nom')}</b><span>${dates(v)}</span>${v.budget ? `<span>Budget ${v.budget.toLocaleString('fr-FR')} €</span>` : ''}</span>
      ${e === 'avenir' ? `<span class="vg-quand">dans ${ecart(auj, v.debut)} j</span>` : ''}</button></li>`;
    const groupe = (titre, e) => de(e).length ? `<h2 class="vg-titre">${titre}</h2><ul class="vg-liste">${de(e).map((v) => carte(v, e)).join('')}</ul>` : '';
    const grand = (v) => {
      const total = nbJours(v), jour = ecart(v.debut, auj) + 1;
      return `<button type="button" class="vg-grand" data-ouvrir="${v.id}"><span class="vg-rond">${svg('avion')}</span>
        <b>${echapper(v.destination || 'Sans nom')}</b><span>${dates(v)}</span>
        ${total ? `<span class="vg-jauge" aria-hidden="true"><i style="inline-size:${Math.min(100, (jour / total) * 100)}%"></i></span><span>Jour ${jour} sur ${total}</span>` : ''}</button>`;
    };
    if (!onglet || (!ongletChoisi && onglet !== 'pays' && !de(onglet).length)) onglet = de('avenir').length ? 'avenir' : de('envie').length ? 'envie' : de('fait').length ? 'fait' : 'avenir';   // au départ : le premier onglet qui a des voyages
    const ONGLETS = [['avenir', 'À venir', de('avenir').length], ['envie', 'J’aimerais bien', de('envie').length], ['fait', 'Déjà faits', de('fait').length], ['pays', 'Pays', null]];
    const vide = { avenir: 'Aucun voyage prévu.', envie: 'Aucune envie de voyage pour l’instant.', fait: 'Aucun voyage fait.' }[onglet];
    if (onglet === 'pays') { conteneur.innerHTML = `<div class="panneau vg"><div class="lo-defile"><div class="gr-puces lo-filtres vg-onglets" role="group" aria-label="Voyages">${ONGLETS.map(([k, nom, n]) => `<button type="button" class="gr-puce" data-onglet="${k}" aria-pressed="${k === onglet}">${nom}${n === null ? '' : `<small>${n}</small>`}</button>`).join('')}</div></div><div id="vg-pays-zone"></div></div>`; montrerChoisie(conteneur); return (await import('./carte.js')).afficherPays(conteneur.querySelector('#vg-pays-zone'), svg); }
    const liste1 = de(onglet);
    conteneur.innerHTML = `<div class="panneau vg">
      ${de('cours').map(grand).join('')}
      <div class="lo-defile"><div class="gr-puces lo-filtres vg-onglets" role="group" aria-label="Voyages">${ONGLETS.map(([k, nom, n]) => `<button type="button" class="gr-puce" data-onglet="${k}" aria-pressed="${k === onglet}">${nom}${n === null ? '' : `<small>${n}</small>`}</button>`).join('')}</div></div>
      ${liste1.length ? `<ul class="vg-liste">${liste1.map((v) => carte(v, onglet)).join('')}</ul>` : ''}
      ${liste1.length || (onglet === 'avenir' && de('cours').length) ? '' : `<p class="vide">${vide}</p>`}
      <button type="button" class="gr-plus" id="vg-ajouter" aria-label="Nouveau voyage">${svg('plus')}</button></div>`;
    montrerChoisie(conteneur);
  }

  // La page d'un voyage : en-tête, puis sa valise, son planning ou son carnet
  async function dessinerVoyage() {
    const v = (await voyages()).find((x) => x.id === ouvert);
    if (!v) { ouvert = null; return dessiner(); }
    conteneur.innerHTML = `<div class="panneau vg">
      <div class="gr-entete"><button type="button" class="gr-icone gr-icone-discrete" id="vg-retour" aria-label="Tous les voyages">${svg('tableau')}</button><h1>${echapper(v.destination || 'Voyage')}</h1><span></span>
        <button type="button" class="gr-icone gr-icone-discrete" id="vg-modifier" aria-label="Modifier le voyage">${svg('crayon')}</button></div>
      <p class="vg-dates">${dates(v)}${v.budget ? ` · ${v.budget.toLocaleString('fr-FR')} €` : ''}</p>
      <div class="gr-puces vg-vues" role="group" aria-label="Voyage">${[['avant', 'afaire', 'Avant'], ['valise', 'valise', 'Valise'], ['planning', 'planning', 'Planning'], ['budget', 'portefeuille', 'Budget'], ['carnet', 'journal', 'Carnet']].map(([k, i, nom]) =>
        `<button type="button" class="gr-puce" data-vue="${k}" aria-pressed="${k === vue}">${svg(i)}<span>${nom}</span></button>`).join('')}</div>
      <div id="vg-contenu"></div></div>`;
    const sous = document.createElement('div');   // un conteneur neuf à chaque fois : les écrans y posent leurs propres écouteurs
    conteneur.querySelector('#vg-contenu').replaceChildren(sous);
    const options = { voyageId: v.id };
    if (vue === 'valise') (await import('./valise.js')).afficherValise(sous, svg, options);
    else if (vue === 'avant') (await import('./avant.js')).afficherAvant(sous, svg, options);
    else if (vue === 'budget') (await import('./budget.js')).afficherBudgetVoyage(sous, svg, options);
    else if (vue === 'planning') (await import('./planning.js')).afficherPlanning(sous, svg, options);
    else (await import('./journal.js')).afficherJournal(sous, svg, options);
  }

  conteneur.addEventListener('click', async (ev) => {
    if (ev.target.closest('#vg-ajouter')) return ouvrir(await nouveauVoyage(), false);
    if (ev.target.closest('#vg-retour')) { ouvert = null; return dessiner(); }
    if (ev.target.closest('#vg-modifier')) return ouvrir((await voyages()).find((v) => v.id === ouvert), true);
    const vu = ev.target.closest('[data-vue]'); if (vu) { vue = vu.dataset.vue; return dessinerVoyage(); }
    const on = ev.target.closest('[data-onglet]'); if (on) { onglet = on.dataset.onglet; ongletChoisi = true; return dessiner(); }
    const o = ev.target.closest('[data-ouvrir]'); if (o) { ouvert = o.dataset.ouvrir; vue = 'valise'; dessiner(); }
  });

  function ouvrir(v, existe) {
    const dlg = preparerFenetre('vg-dlg');
    dlg.setAttribute('aria-labelledby', 'vg-titre-dlg');
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="vg-titre-dlg">${existe ? echapper(v.destination || 'Voyage') : 'Nouveau voyage'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Destination<input name="destination" required autocomplete="off" value="${echapper(v.destination)}"></label>
      <div class="gr-deux"><label class="gr-champ">Départ<input type="date" name="debut" value="${v.debut ?? ''}"></label><label class="gr-champ">Retour<input type="date" name="fin" value="${v.fin ?? ''}"></label></div>
      <label class="gr-champ">Budget (€)<input name="budget" inputmode="decimal" autocomplete="off" value="${v.budget ?? ''}"></label>
      <div class="gr-deux"><label class="gr-champ">Monnaie sur place<input name="monnaie" autocomplete="off" maxlength="6" autocapitalize="characters" placeholder="¥" value="${echapper(v.monnaie ?? '')}"></label><label class="gr-champ">Pour 1 €<input name="taux" inputmode="decimal" autocomplete="off" value="${v.taux ? String(v.taux).replace('.', ',') : ''}"></label></div>
      <fieldset class="gr-groupe"><legend>Activités prévues</legend><div class="gr-puces">${ACTIVITES.map((a) => `<label class="gr-puce"><input type="checkbox" name="activite" value="${a}" ${(v.activites ?? []).includes(a) ? 'checked' : ''}>${a}</label>`).join('')}</div></fieldset>
      <fieldset class="gr-groupe"><legend>Sur place</legend><div class="gr-puces">${SUR_PLACE.map(([k, nom]) => `<label class="gr-puce"><input type="checkbox" name="sur" value="${k}" ${v.surPlace?.[k] ? 'checked' : ''}>${nom}</label>`).join('')}</div></fieldset>
      <label class="gr-champ">Notes<textarea name="notes" rows="3">${echapper(v.notes ?? '')}</textarea></label>
      <div class="gr-actions">${existe ? `<button type="button" class="gr-icone gr-icone-discrete" id="vg-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    const f = dlg.querySelector('form');
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const b = Number(String(f.budget.value).replace(/[\s€]/g, '').replace(',', '.'));
      if (f.debut.value && f.fin.value && f.fin.value < f.debut.value) return informer('Le retour est avant le départ');
      if (!f.debut.value && f.fin.value) return informer('Il manque la date de départ');
      await enregistrer({ ...v, destination: f.destination.value.trim(), debut: f.debut.value || null, fin: f.fin.value || null, budget: f.budget.value !== '' && b >= 0 ? b : null,
        monnaie: f.monnaie.value.trim() || null, taux: Number(f.taux.value.replace(',', '.')) > 0 ? Number(f.taux.value.replace(',', '.')) : null, notes: f.notes.value.trim(), activites: [...f.querySelectorAll('[name=activite]:checked')].map((x) => x.value), surPlace: Object.fromEntries(SUR_PLACE.map(([k]) => [k, !!f.querySelector(`[name=sur][value=${k}]:checked`)])) });
      if (!existe) { const e = etat({ debut: f.debut.value || null, fin: f.fin.value || null }); onglet = e === 'cours' ? 'avenir' : e; }   // la liste s'ouvre là où il vient d'être rangé
      dlg.close(); dessiner();
    });
    dlg.querySelector('#vg-supprimer')?.addEventListener('click', async () => {
      dlg.close(); ouvert = null; await supprimerAnnulable(v, v.destination || 'Voyage', svg); dessiner();
    });
    dlg.showModal();
  }
  { const v = ficheDemandee(await voyages()); if (v) { ouvert = v.id; vue = 'valise'; } }   // venu de la recherche ou des Finances
  await dessiner(); suivreSynchro(conteneur, () => { if (!ouvert) return dessiner(); });   // dans un voyage, la valise, le budget… se refont eux-mêmes
}
