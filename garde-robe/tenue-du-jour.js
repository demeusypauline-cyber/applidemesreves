// Garde-robe — fenêtre « Tenue du jour » : noter ce que je porte (une fiche par date), ce qui compte les ports.
// Les vêtements du dressing sont directement dans la fenêtre : un toucher les coche. Les vêtements épinglés
// (ceux que je mets presque tous les jours : chaussures, manteau…) sont en tête et déjà cochés pour un nouveau jour.
// Le + de l'en-tête ajoute un vêtement au dressing, coché aussitôt.
import { CATEGORIES, LINGE, lingeDe, aDuLinge } from './listes.js';
import { echapper, preparerFenetre, supprimerAnnulable, plat } from './commun.js';
import { objetsVisibles, tenuesVisibles, journalVisible, enregistrerObjet, supprimerObjet } from './donnees.js';
import { cachePhotos } from './pieces.js';
import { ouvrirFicheObjet } from './fiche-objet.js';

export const aujourdhui = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const AU_DRESSING = ['Dressing', 'À rajuster'];
export const OCCASIONS_TENUE = ['Journée', 'Cours', 'Sport', 'Pyjama', 'Soirée'];   // « Journée » = la tenue sans occasion (ancien enregistrement)
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cleOccasion = (o) => (o && o !== 'Journée' ? o : '');

// Aussi pour planifier : une date à venir, c'est une tenue prévue (montrée dans le Planning).
export async function ouvrirTenueDuJour(svg, { date = aujourdhui(), tenue = null, pieces = null, occasion = '' } = {}) {
  let [objets, tenues, journal] = await Promise.all([objetsVisibles(), tenuesVisibles(), journalVisible()]);
  const cle = (d, o) => d + '|' + cleOccasion(o);
  const parDate = new Map(journal.map((j) => [cle(j.date, j.occasion), j]));
  const duJour = (d) => journal.filter((j) => j.date === d);
  let occ = cleOccasion(occasion);
  const { photo } = cachePhotos();
  const dlg = preparerFenetre('gr-dlg-jour');
  const triees = [...tenues].sort((a, b) => (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
  let choix = new Set();
  let recherche = '';

  dlg.setAttribute('aria-labelledby', 'gr-titre-jour');
  dlg.innerHTML = `
    <form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="gr-titre-jour">Tenue du jour</h1><span></span>
        <button type="button" class="gr-rond" id="gr-ajouter-vetement" aria-label="Ajouter un vêtement" title="Ajouter un vêtement">${svg('plus')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-puces gr-occasions" id="gr-occasions" role="group" aria-label="Occasion"></div>
      <label class="gr-champ" id="gr-occ-autre-champ" hidden>Nom de la tenue<input id="gr-occ-autre" autocomplete="off" placeholder="Mariage, randonnée…" enterkeyhint="done"></label>
      <div class="gr-jour-champs">
        <label class="gr-champ">Date<input name="date" type="date" required value="${date}"></label>
        <label class="gr-champ">Tenue<select name="tenue"><option value=""></option>${triees.map((t) => `<option value="${t.id}">${echapper(t.intitule)}</option>`).join('')}</select></label>
      </div>
      <label class="gr-recherche gr-recherche-fenetre">${svg('recherche')}<input type="search" id="gr-chercher-jour" aria-label="Rechercher un vêtement" placeholder="Rechercher" enterkeyhint="search"></label>
      <div id="gr-jour-vetements"></div>
      <div class="gr-actions gr-actions-collees">
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-effacer-jour" aria-label="Supprimer" hidden>${svg('corbeille')}</button>
        <b class="gr-compte" id="gr-compte-jour"></b>
        <span></span>
        <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button>
      </div>
    </form>`;
  const form = dlg.querySelector('form');
  const zone = dlg.querySelector('#gr-jour-vetements');
  const epingles = () => objets.filter((o) => o.epingle && AU_DRESSING.includes(o.statut)).map((o) => o.id);
  const rang = (o) => { const i = CATEGORIES.indexOf(o.categorie); return i < 0 ? 999 : i; };

  const compter = () => { dlg.querySelector('#gr-compte-jour').textContent = choix.size ? `${choix.size} choisi${choix.size > 1 ? 's' : ''}` : ''; };
  async function dessiner() {
    const f = plat(recherche);
    // le linge au lavage n'est pas proposé (sauf s'il est déjà coché)
    const possibles = objets.filter((o) => (AU_DRESSING.includes(o.statut) && !(o.type === 'Vêtement' && lingeDe(o) === 'Au lavage')) || choix.has(o.id))
      .filter((o) => !f || plat([o.intitule, o.marque, o.categorie, ...(o.couleurs ?? [])].join(' ')).includes(f))
      .sort((a, b) => rang(a) - rang(b) || (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
    const carte = async (o) => {
      const u = await photo(o.id);
      return `<li><label class="gr-carte gr-carte-choix"><input type="checkbox" value="${o.id}" ${choix.has(o.id) ? 'checked' : ''}>
        <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
        <span class="gr-infos"><b>${echapper(o.intitule)}</b>${o.categorie ? `<span>${echapper(o.categorie)}</span>` : ''}${o.type === 'Vêtement' && lingeDe(o) !== 'Propre' ? `<span class="gr-etiquette gr-linge" data-linge="${LINGE.indexOf(lingeDe(o))}">${lingeDe(o)}</span>` : ''}</span></label>
        <button type="button" class="gr-epingle" data-epingle="${o.id}" aria-pressed="${!!o.epingle}" aria-label="${o.epingle ? 'Désépingler' : 'Épingler'} ${echapper(o.intitule)}">${svg('epingle')}</button></li>`;
    };
    // les pièces choisies passent en haut, puis les épinglés, puis le reste du dressing
    const choisis = possibles.filter((o) => choix.has(o.id)), autres = possibles.filter((o) => !choix.has(o.id));
    // d'abord ce que j'ai porté la veille, puis le linge déjà porté, puis les épinglés, puis le reste
    const veille = new Date((form.date.value || date) + 'T12:00:00'); veille.setDate(veille.getDate() - 1);
    const hier = new Set(duJour(`${veille.getFullYear()}-${String(veille.getMonth() + 1).padStart(2, '0')}-${String(veille.getDate()).padStart(2, '0')}`).flatMap((j) => j.pieces ?? []));
    const portesHier = autres.filter((o) => hier.has(o.id)), apres = autres.filter((o) => !hier.has(o.id));
    const dejaPortes = apres.filter((o) => o.type === 'Vêtement' && lingeDe(o) === 'Déjà porté'), sans = apres.filter((o) => !dejaPortes.includes(o));
    const haut = sans.filter((o) => o.epingle), reste = sans.filter((o) => !o.epingle);
    const bloc = async (titre, liste) => liste.length ? `<h2 class="gr-jour-titre">${titre}</h2><ul class="gr-grille gr-choix">${(await Promise.all(liste.map(carte))).join('')}</ul>` : '';
    zone.innerHTML = (await bloc('Choisis', choisis)) + (await bloc('Portés hier', portesHier)) + (await bloc('Déjà portés', dejaPortes)) + (await bloc('Épinglés', haut)) + (await bloc(choisis.length || portesHier.length || dejaPortes.length || haut.length ? 'Dressing' : '', reste))
      || '<p class="gr-vide">Aucun vêtement.</p>';
    compter();
  }

  // une fiche par date : changer la date reprend ce qui a déjà été noté ce jour-là ; un nouveau jour démarre avec les épinglés
  function puces() {
    const jour = form.date.value || date, faites = new Set(duJour(jour).map((j) => cleOccasion(j.occasion)));
    const perso = [...new Set(journal.map((j) => cleOccasion(j.occasion)).filter((o) => o && !OCCASIONS_TENUE.includes(o)))];
    const liste = [...OCCASIONS_TENUE, ...perso, ...(occ && !OCCASIONS_TENUE.includes(occ) && !perso.includes(occ) ? [occ] : [])];
    dlg.querySelector('#gr-occasions').innerHTML = liste.map((o) => { const v = cleOccasion(o); return `<button type="button" class="gr-puce" data-occasion="${echapper(o)}" aria-pressed="${v === occ}">${echapper(o)}${faites.has(v) ? '<small>✓</small>' : ''}</button>`; }).join('')
      + `<button type="button" class="gr-puce" data-occasion-autre aria-label="Autre occasion">${svg('plus')}</button>`;
  }
  dlg.querySelector('#gr-occasions').addEventListener('click', (e) => {
    const b = e.target.closest('[data-occasion]'), a = e.target.closest('[data-occasion-autre]');
    if (a) { const c = dlg.querySelector('#gr-occ-autre-champ'); c.hidden = false; c.querySelector('input').focus(); return; }
    if (b) { occ = cleOccasion(b.dataset.occasion); charger(form.date.value); }
  });
  dlg.querySelector('#gr-occ-autre').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return; e.preventDefault();
    const n = e.target.value.trim(); if (!n) return;
    e.target.value = ''; dlg.querySelector('#gr-occ-autre-champ').hidden = true; occ = n; charger(form.date.value);
  });
  function charger(date) {
    puces();
    const j = parDate.get(cle(date, occ));
    form.tenue.value = j?.tenue && tenues.some((t) => t.id === j.tenue) ? j.tenue : '';
    choix = new Set(j ? (j.pieces ?? []) : occ === 'Pyjama' ? [] : epingles());
    dlg.querySelector('#gr-effacer-jour').hidden = !j;
    dlg.querySelector('#gr-titre-jour').textContent = (date > aujourdhui() ? 'Tenue prévue' : 'Tenue du jour') + (occ ? ' · ' + occ : '');
    dessiner();
  }
  form.date.addEventListener('change', () => charger(form.date.value));
  form.tenue.addEventListener('change', () => {
    const t = tenues.find((x) => x.id === form.tenue.value);
    if (t) { choix = new Set([...(t.pieces ?? []), ...epingles()]); dessiner(); }
  });
  dlg.querySelector('#gr-chercher-jour').addEventListener('input', (e) => { recherche = e.target.value.trim(); dessiner(); });
  zone.addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    if (e.target.checked) choix.add(e.target.value); else choix.delete(e.target.value);
    dessiner();
  });
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-epingle]'); if (!b) return;
    const o = objets.find((x) => x.id === b.dataset.epingle); if (!o) return;
    const fiche = { ...o, epingle: !o.epingle, modifie: Date.now() };
    await enregistrerObjet(fiche);
    objets = objets.map((x) => (x.id === o.id ? fiche : x));
    if (fiche.epingle) choix.add(o.id);
    dessiner();
  });
  // ajouter un vêtement au dressing sans quitter la tenue du jour : il est coché aussitôt
  dlg.querySelector('#gr-ajouter-vetement').addEventListener('click', () => ouvrirFicheObjet({ svg, objets, vignette: (o) => photo(o.id) }, null, {
    apres(fiche) { objets = [...objets.filter((x) => x.id !== fiche.id), fiche]; choix.add(fiche.id); dessiner(); },
    supprime() {},
  }));
  dlg.querySelector('#gr-effacer-jour').addEventListener('click', async () => {
    const jour = parDate.get(cle(form.date.value, occ)); dlg.close();
    if (jour) await supprimerAnnulable(jour, 'Tenue', svg);
  });
  // la croix sans avoir rien touché ne note pas une tenue
  let touche = !!(tenue || pieces);
  for (const g of ['change', 'click']) form.addEventListener(g, (e) => { if (!e.target.closest('[data-fermer]')) touche = true; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!e.submitter && !touche) return dlg.close();
    if (!e.submitter && !choix.size && !form.tenue.value && !parDate.has(cle(form.date.value, occ))) return dlg.close();
    const date = form.date.value;
    const ancien = parDate.get(cle(date, occ));
    const ordre = objets.filter((o) => choix.has(o.id)).sort((a, b) => rang(a) - rang(b)).map((o) => o.id);
    await enregistrerObjet({
      id: 'port-' + date + (occ ? '-' + slug(occ) : ''), nature: 'port', date, occasion: occ || null, tenue: form.tenue.value || null, pieces: ordre,
      cree: ancien?.cree ?? Date.now(), modifie: Date.now(),
    });
    // porté aujourd'hui : les vêtements propres passent à « Déjà porté » (pas ceux déjà au lavage) ; une tenue passée ne touche pas au linge
    if (date === aujourdhui()) {
      for (const o of objets.filter((x) => choix.has(x.id) && aDuLinge(x.type, x.categorie) && lingeDe(x) === 'Propre')) {
        await enregistrerObjet({ ...o, linge: 'Déjà porté', modifie: Date.now() });
      }
    }
    dlg.close();
  });
  dlg.showModal();
  charger(date);
  if (tenue && !parDate.has(cle(date, occ))) { form.tenue.value = tenue; form.tenue.dispatchEvent(new Event('change')); }
  else if (pieces && !parDate.has(cle(date, occ))) { choix = new Set([...pieces, ...epingles()]); dessiner(); }
}
