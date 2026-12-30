// Paramètres › Garde-robe › Mes listes : catégories, occasions, règles de shopping et réglages chiffrés, modifiables ici.
import { annulable, echapper } from './commun.js';
import { listesActuelles, TYPES_CATEGORIE } from './listes.js';
import { chargerReglages, enregistrerReglages, compterUsage, renommerPartout } from './reglages.js';

const propre = (t) => t.trim().replace(/\s+/g, ' ');

export async function afficherMesListes(conteneur, svg) {
  await chargerReglages();
  let r = listesActuelles(), partie = 'categories', ouverte = null;   // une partie à la fois ; une ligne touchée s'ouvre pour être modifiée

  const ligneNom = (liste, i, x, avecType) => ouverte !== `${liste}:${x.nom}` ? `<li class="ml-ligne"><button type="button" data-ouvre="${echapper(`${liste}:${x.nom}`)}" aria-label="Modifier ${echapper(x.nom)}"><b>${echapper(x.nom)}</b>${x.horsStats ? svg('horsstats') : ''}${avecType ? `<small>${TYPES_CATEGORIE.find(([v]) => v === x.type)?.[1] ?? ''}</small>` : ''}</button></li>` : `<li class="gr-ligne-liste" data-liste="${liste}" data-i="${i}">
    <input type="text" class="gr-saisie" name="nom" value="${echapper(x.nom)}" aria-label="Nom" autocomplete="off">
    ${avecType ? `<select class="gr-saisie" name="type" aria-label="Type">${TYPES_CATEGORIE.map(([v, n]) => `<option value="${v}" ${x.type === v ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}
    <span class="gr-actions-liste">
      <button type="button" class="gr-icone gr-icone-discrete" data-action="hors" aria-pressed="${!!x.horsStats}" aria-label="Hors stats d’utilisation">${svg('horsstats')}</button>
      <button type="button" class="gr-icone gr-icone-discrete" data-action="monter" aria-label="Monter" ${i ? '' : 'disabled'}>${svg('monter')}</button>
      <button type="button" class="gr-icone gr-icone-discrete" data-action="supprimer" aria-label="Supprimer">${svg('corbeille')}</button>
    </span></li>`;
  const ligneRegle = (cote, i, texte) => `<li class="gr-ligne-liste" data-liste="regles-${cote}" data-i="${i}">
    <input type="text" class="gr-saisie" name="regle" value="${echapper(texte)}" aria-label="Règle" autocomplete="off">
    <span class="gr-actions-liste"><button type="button" class="gr-icone gr-icone-discrete" data-action="supprimer" aria-label="Supprimer">${svg('corbeille')}</button></span></li>`;
  const ajout = (liste, nom) => `<form class="gr-ajout-liste" data-liste="${liste}"><input type="text" class="gr-saisie" name="nouveau" aria-label="Ajouter : ${nom}" placeholder="${nom}" autocomplete="off" required><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('plus')}</button></form>`;

  function dessiner() {
    const liste = (l, vide, avecType) => `<ul class="gr-liste-modifiable">${r[l].map((x, i) => ligneNom(l, i, x, avecType)).join('')}</ul>${ajout(l, vide)}`;
    const corps = {
      categories: () => liste('categories', 'Nouvelle catégorie', true), occasions: () => liste('occasions', 'Nouvelle occasion', false),
      regles: () => [['haut', 'Hauts'], ['bas', 'Bas']].map(([cote, titre]) => `<h2 class="param-titre">${titre}</h2><ul class="gr-liste-modifiable">${r.regles[cote].map((x, i) => ligneRegle(cote, i, x)).join('')}</ul>${ajout('regles-' + cote, 'Nouvelle règle')}`).join(''),
      seuils: () => `<div class="param-deux"><label class="gr-champ">Objectif d’utilisation (%)<input type="number" name="objectif" min="50" max="100" step="1" inputmode="numeric" value="${r.objectif}"></label>
          <label class="gr-champ">À trier après (mois)<input type="number" name="moisTrier" min="1" max="24" step="1" inputmode="numeric" value="${r.moisTrier}"></label></div>`,
    };
    conteneur.innerHTML = `<div class="gr-puces ml-parties" role="group" aria-label="Partie">${[['categories', 'Catégories'], ['occasions', 'Occasions'], ['regles', 'Shopping'], ['seuils', 'Seuils']].map(([k, n]) => `<button type="button" class="gr-puce" data-partie="${k}" aria-pressed="${k === partie}"><span>${n}</span></button>`).join('')}</div>
      <div class="gr-mes-listes">${corps[partie]()}</div><p class="gr-message gr-message-listes" id="gr-etat-listes" role="status"></p>`;
  }
  const dire = (t) => { const e = conteneur.querySelector('#gr-etat-listes'); if (e) e.textContent = t; };
  const tableau = (liste) => (liste.startsWith('regles-') ? r.regles[liste.slice(7)] : r[liste]);
  const champ = (liste) => (liste === 'categories' ? 'categorie' : 'occasions');
  async function sauver(message = '') { await enregistrerReglages(r); r = listesActuelles(); dessiner(); dire(message); }
  const existe = (liste, nom, sauf = -1) => tableau(liste).some((x, i) => i !== sauf && (x.nom ?? x).toLowerCase() === nom.toLowerCase());

  conteneur.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-partie]'), l = e.target.closest('[data-ouvre]');
    if (p) { partie = p.dataset.partie; ouverte = null; dessiner(); return conteneur.querySelector(`[data-partie="${partie}"]`).focus(); }
    if (l) { ouverte = l.dataset.ouvre; dessiner(); return conteneur.querySelector('.gr-ligne-liste [name=nom]')?.focus({ preventScroll: true }); }
    const b = e.target.closest('[data-action]'); if (!b) return;
    const li = b.closest('[data-liste]'); const liste = li.dataset.liste; const i = Number(li.dataset.i); const t = tableau(liste);
    if (b.dataset.action === 'hors') { t[i].horsStats = !t[i].horsStats; return sauver(); }
    if (b.dataset.action === 'monter' && i > 0) { [t[i - 1], t[i]] = [t[i], t[i - 1]]; return sauver(); }
    if (b.dataset.action === 'supprimer') {
      if (!liste.startsWith('regles-')) {
        const n = await compterUsage(champ(liste), t[i].nom);
        if (n) return dire(`« ${t[i].nom} » sert encore à ${n} ${liste === 'categories' ? (n > 1 ? 'pièces' : 'pièce') : (n > 1 ? 'pièces ou tenues' : 'pièce ou tenue')} : change-les d’abord.`);
      }
      const [retire] = t.splice(i, 1); await sauver();
      return annulable(`${retire.nom ?? 'Règle'} : retiré`, svg, () => { tableau(liste).splice(i, 0, retire); sauver(); });
    }
  });
  conteneur.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.name === 'objectif' || el.name === 'moisTrier') {
      const v = Math.round(Number(el.value)); const min = Number(el.min), max = Number(el.max);
      if (!(v >= min && v <= max)) { el.value = r[el.name]; return dire(`Entre ${min} et ${max}.`); }
      r[el.name] = v; return sauver();
    }
    const li = el.closest('.gr-ligne-liste'); if (!li) return;
    const liste = li.dataset.liste; const i = Number(li.dataset.i); const t = tableau(liste);
    if (el.name === 'type') { t[i].type = el.value; return sauver(); }
    if (el.name === 'regle') { const v = propre(el.value); if (!v) { el.value = t[i]; return; } t[i] = v; return sauver(); }
    if (el.name === 'nom') {
      const ancien = t[i].nom; const nouveau = propre(el.value);
      if (!nouveau || nouveau === ancien) { el.value = ancien; return; }
      if (existe(liste, nouveau, i)) { el.value = ancien; return dire(`« ${nouveau} » existe déjà.`); }
      t[i].nom = nouveau; if (ouverte === `${liste}:${ancien}`) ouverte = `${liste}:${nouveau}`;
      const n = await renommerPartout(champ(liste), ancien, nouveau);
      return sauver(n ? `${n} fiche${n > 1 ? 's' : ''} mise${n > 1 ? 's' : ''} à jour.` : '');
    }
  });
  conteneur.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const liste = f.dataset.liste; const v = propre(f.nouveau.value); if (!v) return;
    if (existe(liste, v)) return dire(`« ${v} » existe déjà.`);
    if (liste.startsWith('regles-')) tableau(liste).push(v);
    else tableau(liste).push(liste === 'categories' ? { nom: v, type: 'autre', horsStats: false } : { nom: v, horsStats: false });
    await sauver();
    conteneur.querySelector(`.gr-ajout-liste[data-liste="${liste}"] input`)?.focus();
  });
  // une synchronisation peut apporter des listes modifiées ailleurs
  const recharger = () => { if (!conteneur.isConnected) return window.removeEventListener('gr-synchronise', recharger); chargerReglages().then(() => { r = listesActuelles(); dessiner(); }); };
  window.addEventListener('gr-synchronise', recharger);
  dessiner();
}
