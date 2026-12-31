// Garde-robe — fenêtre « Tenue du jour » : noter ce que je porte (une fiche par date), ce qui compte les ports.
// Les vêtements du dressing sont directement dans la fenêtre : un toucher les coche. Les vêtements épinglés
// (ceux que je mets presque tous les jours : chaussures, manteau…) sont en tête et déjà cochés pour un nouveau jour.
// Chaque occasion a ses propres épinglés : ceux du sport ne sont pas ceux du pyjama (demande de Pauline, 31 décembre 2026).
// Le + de l'en-tête ajoute un vêtement au dressing, coché aussitôt.
import { CATEGORIES, LINGE, OCCASIONS_TENUE, cleOccasion, epinglesDe, lingeDe, aDuLinge } from './listes.js';
import { echapper, preparerFenetre, supprimerAnnulable, plat } from './commun.js';
import { objetsVisibles, tenuesVisibles, journalVisible, enregistrerObjet, supprimerObjet } from './donnees.js';
import { cachePhotos } from './pieces.js';
import { ouvrirFicheObjet } from './fiche-objet.js';

export const aujourdhui = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const AU_DRESSING = ['Dressing', 'À rajuster'];
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const epinglee = (o, occ) => epinglesDe(o).includes(occ || 'Journée');

// Aussi pour planifier : une date à venir, c'est une tenue prévue (montrée dans le Planning).
export async function ouvrirTenueDuJour(svg, { date = aujourdhui(), tenue = null, pieces = null, occasion = '' } = {}) {
  let [objets, tenues, journal] = await Promise.all([objetsVisibles(), tenuesVisibles(), journalVisible()]);
  const cle = (d, o) => d + '|' + cleOccasion(o);
  // une occasion supprimée (« Cours ») se range dans Sortie : ses pièces rejoignent celles de la sortie de ce jour ; restes = les fiches réunies, effacées à l'enregistrement
  const parDate = new Map();
  for (const j of [...journal].sort((a, b) => !OCCASIONS_TENUE.includes(a.occasion || 'Journée') - !OCCASIONS_TENUE.includes(b.occasion || 'Journée'))) { const k = cle(j.date, j.occasion), a = parDate.get(k); parDate.set(k, a ? { ...a, tenue: a.tenue || j.tenue, pieces: [...new Set([...(a.pieces ?? []), ...(j.pieces ?? [])])], restes: [...(a.restes ?? []), j.id] } : j); }
  const duJour = (d) => journal.filter((j) => j.date === d);
  let occ = cleOccasion(occasion);
  const { photo } = cachePhotos();
  const dlg = preparerFenetre('gr-dlg-jour');
  const triees = [...tenues].sort((a, b) => (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
  let choix = new Set();
  // les occasions du jour affiché : leurs pièces cochées restent en mémoire quand je passe de l'une à l'autre
  const brouillons = new Map(), changees = new Set();
  let recherche = '';

  dlg.setAttribute('aria-labelledby', 'gr-titre-jour');
  dlg.innerHTML = `
    <form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="gr-titre-jour">Tenue du jour</h1><span></span>
        <button type="button" class="gr-rond" id="gr-ajouter-vetement" aria-label="Ajouter un vêtement" title="Ajouter un vêtement">${svg('plus')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-puces gr-occasions" id="gr-occasions" role="group" aria-label="Occasion"></div>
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
  const epingles = () => objets.filter((o) => epinglee(o, occ) && AU_DRESSING.includes(o.statut)).map((o) => o.id);
  const rang = (o) => { const i = CATEGORIES.indexOf(o.categorie); return i < 0 ? 999 : i; };

  const compter = () => { puces(); dlg.querySelector('#gr-compte-jour').textContent = choix.size ? `${choix.size} choisi${choix.size > 1 ? 's' : ''}` : ''; };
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
        <button type="button" class="gr-epingle" data-epingle="${o.id}" aria-pressed="${epinglee(o, occ)}" aria-label="${epinglee(o, occ) ? 'Désépingler' : 'Épingler'} ${echapper(o.intitule)} pour ${echapper(occ || 'Journée')}">${svg('epingle')}</button></li>`;
    };
    // les pièces choisies passent en haut, puis les épinglés, puis le reste du dressing
    const choisis = possibles.filter((o) => choix.has(o.id)), autres = possibles.filter((o) => !choix.has(o.id));
    // d'abord ce que j'ai porté la veille, puis le linge déjà porté, puis les épinglés, puis le reste
    const veille = new Date((form.date.value || date) + 'T12:00:00'); veille.setDate(veille.getDate() - 1);
    const hier = new Set(duJour(`${veille.getFullYear()}-${String(veille.getMonth() + 1).padStart(2, '0')}-${String(veille.getDate()).padStart(2, '0')}`).flatMap((j) => j.pieces ?? []));
    const portesHier = autres.filter((o) => hier.has(o.id)), apres = autres.filter((o) => !hier.has(o.id));
    const dejaPortes = apres.filter((o) => o.type === 'Vêtement' && lingeDe(o) === 'Déjà porté'), sans = apres.filter((o) => !dejaPortes.includes(o));
    const haut = sans.filter((o) => epinglee(o, occ)), reste = sans.filter((o) => !epinglee(o, occ));
    const bloc = async (titre, liste) => liste.length ? `<h2 class="gr-jour-titre">${titre}</h2><ul class="gr-grille gr-choix">${(await Promise.all(liste.map(carte))).join('')}</ul>` : '';
    zone.innerHTML = (await bloc('Choisis', choisis)) + (await bloc('Portés hier', portesHier)) + (await bloc('Déjà portés', dejaPortes)) + (await bloc('Épinglés', haut)) + (await bloc(choisis.length || portesHier.length || dejaPortes.length || haut.length ? 'Dressing' : '', reste))
      || '<p class="gr-vide">Aucun vêtement.</p>';
    compter();
  }

  // une fiche par date : changer la date reprend ce qui a déjà été noté ce jour-là ; un nouveau jour démarre avec les épinglés
  const pareil = (j, b) => (j.tenue ?? '') === b.tenue && [...(j.pieces ?? [])].sort().join() === [...b.choix].sort().join();
  // sur chaque occasion : ✓ = déjà notée ; un chiffre = pièces cochées, notées à la prochaine validation
  function puces() {
    const jour = form.date.value || date;
    dlg.querySelector('#gr-occasions').innerHTML = OCCASIONS_TENUE.map((o) => {
      const v = cleOccasion(o), j = parDate.get(cle(jour, v)), b = v === occ ? { choix, tenue: form.tenue.value } : brouillons.get(v), attente = b?.choix.size && !(j && pareil(j, b));
      return `<button type="button" class="gr-puce" data-occasion="${echapper(o)}" aria-pressed="${v === occ}">${echapper(o)}${attente ? `<small class="gr-attente" aria-label="${b.choix.size} à valider">${b.choix.size}</small>` : j ? '<small aria-label="déjà notée">✓</small>' : ''}</button>`;
    }).join('');
  }
  dlg.querySelector('#gr-occasions').addEventListener('click', (e) => {
    const b = e.target.closest('[data-occasion]');
    if (b) { garder(); occ = cleOccasion(b.dataset.occasion); charger(form.date.value); }
  });
  const garder = () => brouillons.set(occ, { choix, tenue: form.tenue.value });
  function charger(date) {
    const j = parDate.get(cle(date, occ)), b = brouillons.get(occ), t = b ? b.tenue : j?.tenue;
    form.tenue.value = t && tenues.some((x) => x.id === t) ? t : '';
    choix = b ? b.choix : new Set(j ? (j.pieces ?? []) : epingles());
    dlg.querySelector('#gr-effacer-jour').hidden = !j;
    dlg.querySelector('#gr-titre-jour').textContent = date > aujourdhui() ? 'Tenue prévue' : 'Tenue du jour';   // l'occasion se lit sur son bouton
    dessiner();
  }
  form.date.addEventListener('change', () => { brouillons.clear(); changees.clear(); charger(form.date.value); });
  form.tenue.addEventListener('change', () => {
    changees.add(occ);
    const t = tenues.find((x) => x.id === form.tenue.value);
    if (t) { choix = new Set([...(t.pieces ?? []), ...epingles()]); dessiner(); }
  });
  dlg.querySelector('#gr-chercher-jour').addEventListener('input', (e) => { recherche = e.target.value.trim(); dessiner(); });
  zone.addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    changees.add(occ);
    if (e.target.checked) choix.add(e.target.value); else choix.delete(e.target.value);
    dessiner();
  });
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-epingle]'); if (!b) return;
    const o = objets.find((x) => x.id === b.dataset.epingle); if (!o) return;
    const ici = occ || 'Journée', l = epinglesDe(o), epingles = l.includes(ici) ? l.filter((x) => x !== ici) : [...l, ici];
    const fiche = { ...o, epingles, epingle: epingles.length > 0, modifie: Date.now() };
    await enregistrerObjet(fiche);
    objets = objets.map((x) => (x.id === o.id ? fiche : x));
    if (epingles.includes(ici)) { choix.add(o.id); changees.add(occ); }
    dessiner();
  });
  // ajouter un vêtement au dressing sans quitter la tenue du jour : il est coché aussitôt
  dlg.querySelector('#gr-ajouter-vetement').addEventListener('click', () => ouvrirFicheObjet({ svg, objets, vignette: (o) => photo(o.id) }, null, {
    apres(fiche) { objets = [...objets.filter((x) => x.id !== fiche.id), fiche]; choix.add(fiche.id); changees.add(occ); dessiner(); },
    supprime() {},
  }));
  dlg.querySelector('#gr-effacer-jour').addEventListener('click', async () => {
    const jour = parDate.get(cle(form.date.value, occ)); await enregistrer([...changees].filter((o) => o !== occ)); dlg.close();
    if (!jour) return; const { restes = [], ...fiche } = jour; for (const id of restes) await supprimerObjet(id); await supprimerAnnulable(fiche, 'Tenue', svg);
  });
  // une seule validation pour toute la journée : chaque occasion ouverte est enregistrée avec ses pièces cochées (Pauline, 31 décembre 2026)
  async function enregistrer(lesquelles) {
    const jour = form.date.value; garder();
    for (const o of lesquelles) {
      const b = brouillons.get(o); if (!b) continue;
      const ancien = parDate.get(cle(jour, o)), pieces = objets.filter((x) => b.choix.has(x.id)).sort((a, c) => rang(a) - rang(c)).map((x) => x.id);
      if (!pieces.length && !b.tenue && !ancien && o !== occ) continue;   // ouverte sans rien cocher
      if (!ancien || ancien.restes || !pareil(ancien, b)) await enregistrerObjet({
        id: ancien?.id ?? 'port-' + jour + (o ? '-' + slug(o) : ''), nature: 'port', date: jour, occasion: o || null, tenue: b.tenue || null, pieces,
        cree: ancien?.cree ?? Date.now(), modifie: Date.now(),
      });
      for (const id of ancien?.restes ?? []) await supprimerObjet(id);   // leurs pièces sont maintenant dans celle-ci
      // porté aujourd'hui : les vêtements propres passent à « Déjà porté » (pas ceux déjà au lavage) ; une tenue passée ne touche pas au linge
      if (jour === aujourdhui()) for (const x of objets.filter((y) => b.choix.has(y.id) && aDuLinge(y.type, y.categorie) && lingeDe(y) === 'Propre')) {
        const porte = { ...x, linge: 'Déjà porté', modifie: Date.now() }; objets = objets.map((y) => (y.id === x.id ? porte : y)); await enregistrerObjet(porte);
      }
    }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // la croix : seulement ce que j'ai changé ; la coche : toutes les occasions ouvertes
    garder(); await enregistrer(e.submitter ? [...brouillons.keys()] : changees);
    dlg.close();
  });
  dlg.showModal();
  charger(date);
  if (tenue && !parDate.has(cle(date, occ))) { form.tenue.value = tenue; form.tenue.dispatchEvent(new Event('change')); }
  else if (pieces && !parDate.has(cle(date, occ))) { choix = new Set([...pieces, ...epingles()]); changees.add(occ); dessiner(); }
}
