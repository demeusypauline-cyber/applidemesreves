// Beauté › Routines : ma routine skin care du jour (matin, soir, corps) à cocher, avec un journal de remarques.
// La routine : un enregistrement « beaute-routine » (étapes : moment, nom, produit lié, jours de la semaine).
// Le journal : une fiche par date « beaute-jour-AAAA-MM-JJ » (étapes faites + remarque). Tout est rangé avec
// les objets de la garde-robe (synchronisation Drive et sauvegarde communes).
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, nouvelId } from '../garde-robe/donnees.js';
import { cachePhotos } from '../garde-robe/pieces.js';
import { produitsVisibles, reprendreNotion } from './inventaire.js';

export const MOMENTS = ['Matin', 'Soir', 'Corps'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const NOMS_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const TOUS = [0, 1, 2, 3, 4, 5, 6];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const decaler = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const jourSemaine = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7;   // 0 = lundi
const dateBarre = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const dateLongue = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

// Ma routine idéale de la page Skincare de Notion (visage matin et soir, corps zone par zone)
const N = (nom) => 'beaute-notion-' + nom;
const DEPART = [
  ['Matin', 'Nettoyant', null, TOUS],
  ['Matin', 'Acide azélaïque', N('acide-azelaique-nine-less'), TOUS],
  ['Matin', 'Crème solaire', N('creme-solaire-boj-beauty-of-joseon'), TOUS],
  ['Matin', 'Réapplication stick solaire', N('creme-solaire-stick-beauty-of-joseon'), TOUS],
  ['Soir', 'Huile démaquillante', N('huile-demaquillante-kore'), TOUS],
  ['Soir', 'Nettoyant', null, TOUS],
  ['Soir', 'Rétinal', N('retinal-the-ordinary'), [0, 2, 4]],
  ['Soir', 'BHA sur les zones', N('acide-salicylique-the-ordinary'), [1, 3]],
  ['Soir', 'Acide glycolique', N('acide-glycolique-the-ordinary'), [5]],
  ['Soir', 'Sérum rose', null, [6]],
  ['Soir', 'Crème hydratante', null, [0, 1, 2, 3, 4, 6]],
  ['Soir', 'Crème Madeca', N('madeca-cream-zero-centellian'), [5]],
  ['Corps', 'Dos, épaules, fesses : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 4]],
  ['Corps', 'Dos, épaules, fesses : acide salicylique', N('acide-salicylique-the-ordinary'), [2, 5]],
  ['Corps', 'Dos, épaules, fesses : niacinamide', N('niacinamide-the-ordinary'), TOUS],
  ['Corps', 'Jambes : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 4]],
  ['Corps', 'Jambes : niacinamide', N('niacinamide-the-ordinary'), TOUS],
  ['Corps', 'Coudes, genoux : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 2, 4]],
  ['Corps', 'Coudes, genoux : acide azélaïque', N('acide-azelaique-nine-less'), [1]],
  ['Corps', 'Coudes, genoux : alpha arbutine', N('alpha-arbutine-ha-the-ordinary'), [3, 5]],
  ['Corps', 'Coudes, genoux : masque rouge', N('masque-rouge-the-ordinary'), [6]],
  ['Corps', 'Coudes, genoux : niacinamide', N('niacinamide-the-ordinary'), [0, 1, 2, 4, 6]],
  ['Corps', 'Aisselles : acide glycolique', N('acide-glycolique-the-ordinary'), [0, 2, 4]],
  ['Corps', 'Aisselles : niacinamide', N('niacinamide-the-ordinary'), TOUS],
];

export async function lireRoutine() {
  const tous = await tousLesObjets();
  const r = tous.find((o) => o.id === 'beaute-routine');
  if (r) return r.supprime ? { id: 'beaute-routine', nature: 'beaute-routine', etapes: [] } : r;
  const t = Date.now();
  const routine = { id: 'beaute-routine', nature: 'beaute-routine', etapes: DEPART.map(([moment, nom, produit, jours], i) => ({ id: 'e' + i, moment, nom, produit, jours })), cree: t, modifie: t };
  await ecrireObjet(routine); window.dispatchEvent(new Event('gr-modifie'));
  return routine;
}
export const journalBeaute = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'beaute-jour');

export async function afficherRoutine(conteneur, svg) {
  let date = aujourdhui();
  await reprendreNotion();   // les étapes de départ renvoient vers les produits repris de Notion
  let [routine, journal, produits] = await Promise.all([lireRoutine(), journalBeaute(), produitsVisibles('Skin care')]);
  const { photo } = cachePhotos();
  conteneur.innerHTML = `
    <div class="gr bt-routine">
      <div class="bt-jour">
        <button type="button" class="gr-icone gr-icone-discrete" data-decaler="-1" aria-label="Jour précédent">${svg('monter')}</button>
        <h1 id="bt-date"></h1>
        <button type="button" class="gr-icone gr-icone-discrete" data-decaler="1" aria-label="Jour suivant">${svg('monter')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" id="bt-modifier-routine" aria-label="Modifier ma routine">${svg('crayon')}</button>
      </div>
      <div id="bt-moments" class="bt-moments"></div>
      <section class="gr-stat"><label class="gr-champ bt-remarque">Remarque<textarea id="bt-remarque" rows="3"></textarea></label></section>
      <section class="gr-stat"><h2 class="bt-titre">Journal</h2><ul class="gr-liste" id="bt-journal"></ul></section>
    </div>`;
  const ecran = conteneur.querySelector('.gr');
  const parId = () => new Map(produits.map((p) => [p.id, p]));
  const fiche = () => journal.find((j) => j.date === date);

  async function dessiner() {
    const j = fiche(); const faits = new Set(j?.faits ?? []);
    const jour = jourSemaine(date);
    ecran.querySelector('#bt-date').textContent = date === aujourdhui() ? `Aujourd’hui · ${dateBarre(date)}` : dateBarre(date);
    ecran.querySelector('[data-decaler="1"]').disabled = date >= aujourdhui();
    const pid = parId();
    const blocs = await Promise.all(MOMENTS.map(async (m) => {
      const etapes = routine.etapes.filter((e) => e.moment === m && e.jours?.includes(jour));
      if (!etapes.length) return '';
      const lignes = await Promise.all(etapes.map(async (e) => {
        const p = pid.get(e.produit); const u = p ? await photo(p.id) : '';
        const titre = p ? p.nom : e.nom, sous = p ? [e.nom.toLowerCase() === p.nom.toLowerCase() ? '' : e.nom, p.marque].filter(Boolean).join(' · ') : '';
        return `<li><label class="bt-etape"><input type="checkbox" value="${e.id}" ${faits.has(e.id) ? 'checked' : ''}>
          <span class="bt-photo" aria-hidden="true">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>
          <span class="gr-infos"><b>${echapper(titre)}</b>${sous ? `<span>${echapper(sous)}</span>` : ''}</span>
          <span class="bt-coche" aria-hidden="true"></span></label></li>`;
      }));
      const n = etapes.filter((e) => faits.has(e.id)).length;
      return `<section class="gr-stat bt-moment" data-moment="${m}"><div class="gr-titre-groupe"><h2>${m}</h2><span>${n}/${etapes.length}</span></div><ul class="bt-etapes">${lignes.join('')}</ul></section>`;
    }));
    ecran.querySelector('#bt-moments').innerHTML = blocs.join('') || '<p class="gr-vide">Aucune étape ce jour-là.</p>';
    const zone = ecran.querySelector('#bt-remarque');
    if (document.activeElement !== zone) zone.value = j?.remarque ?? '';
    // journal : les jours notés (étapes faites ou remarque), du plus récent au plus ancien
    const notes = journal.filter((x) => x.faits?.length || x.remarque).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    ecran.querySelector('#bt-journal').innerHTML = notes.length ? notes.map((x) => `<li><button type="button" class="gr-ligne gr-ligne-jour" data-date="${x.date}">
      <span class="gr-infos"><b>${dateLongue(x.date)}</b>${x.remarque ? `<span class="bt-texte">${echapper(x.remarque)}</span>` : ''}</span>
      <span class="gr-compte">${x.faits?.length ?? 0}</span></button></li>`).join('') : '<li class="gr-vide"><p>Rien de noté.</p></li>';
  }

  async function garder(changement) {
    const j = fiche() ?? { id: 'beaute-jour-' + date, nature: 'beaute-jour', date, faits: [], remarque: '', cree: Date.now() };
    const nouvelle = { ...j, ...changement, modifie: Date.now() };
    await enregistrerObjet(nouvelle);
    journal = [...journal.filter((x) => x.id !== nouvelle.id), nouvelle];
  }

  ecran.addEventListener('change', async (e) => {
    if (e.target.type !== 'checkbox') return;
    const faits = new Set(fiche()?.faits ?? []);
    if (e.target.checked) faits.add(e.target.value); else faits.delete(e.target.value);
    await garder({ faits: [...faits] }); dessiner();
  });
  let attente;
  ecran.querySelector('#bt-remarque').addEventListener('input', (e) => {
    clearTimeout(attente); const texte = e.target.value; const pour = date;
    attente = setTimeout(async () => { if (pour === date) { await garder({ remarque: texte.trim() }); dessiner(); } }, 600);
  });
  ecran.addEventListener('click', (e) => {
    const d = e.target.closest('[data-decaler]'); if (d) { date = decaler(date, Number(d.dataset.decaler)); return dessiner(); }
    const l = e.target.closest('[data-date]'); if (l) { date = l.dataset.date; ecran.scrollIntoView({ block: 'start' }); return dessiner(); }
    if (e.target.closest('#bt-modifier-routine')) ouvrirEditeur(svg, routine, produits, async (r) => { routine = r; dessiner(); });
  });
  const rafraichir = async () => {
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    [routine, journal, produits] = await Promise.all([lireRoutine(), journalBeaute(), produitsVisibles('Skin care')]); dessiner();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessiner();
}

// Modifier ma routine : par moment, une ligne par étape (nom, produit, jours, monter, supprimer) et une ligne d'ajout.
function ouvrirEditeur(svg, routine, produits, apres) {
  const dlg = preparerFenetre('bt-dlg-routine');
  let etapes = structuredClone(routine.etapes);
  const options = (choisi) => `<option value="">Sans produit</option>${produits.filter((p) => p.etat !== 'Fini' || p.id === choisi)
    .sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'))
    .map((p) => `<option value="${p.id}" ${p.id === choisi ? 'selected' : ''}>${echapper([p.nom, p.marque].filter(Boolean).join(' · '))}</option>`).join('')}`;
  dlg.setAttribute('aria-labelledby', 'bt-titre-routine');
  function dessiner() {
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="bt-titre-routine">Ma routine</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${MOMENTS.map((m) => `<fieldset class="gr-groupe bt-edit-moment"><legend>${m}</legend>
        ${etapes.filter((e) => e.moment === m).map((e) => `<div class="bt-edit-etape" data-id="${e.id}">
          <div class="bt-edit-haut"><input class="bt-edit-nom" value="${echapper(e.nom)}" aria-label="Étape" autocomplete="off">
            <button type="button" class="gr-icone gr-icone-discrete" data-monter aria-label="Monter">${svg('monter')}</button>
            <button type="button" class="gr-icone gr-icone-discrete" data-retirer aria-label="Supprimer">${svg('corbeille')}</button></div>
          <select class="bt-edit-produit" aria-label="Produit">${options(e.produit)}</select>
          <div class="bt-edit-jours" role="group" aria-label="Jours">${JOURS.map((l, i) => `<label class="gr-puce bt-puce-jour" title="${NOMS_JOURS[i]}"><input type="checkbox" value="${i}" ${e.jours?.includes(i) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        </div>`).join('')}
        <button type="button" class="gr-puce bt-ajout-etape" data-ajouter="${m}">${svg('plus')}<span>Étape</span></button>
      </fieldset>`).join('')}
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule" value="enregistrer">Enregistrer</button></div>
    </form>`;
  }
  // lit les champs dans les étapes avant de redessiner ou d'enregistrer
  const lire = () => {
    etapes = etapes.map((e) => {
      const b = dlg.querySelector(`.bt-edit-etape[data-id="${e.id}"]`); if (!b) return e;
      return { ...e, nom: b.querySelector('.bt-edit-nom').value.trim(), produit: b.querySelector('.bt-edit-produit').value || null,
        jours: [...b.querySelectorAll('.bt-edit-jours input:checked')].map((i) => Number(i.value)) };
    });
  };
  dlg.onclick = (e) => {
    const ajout = e.target.closest('[data-ajouter]');
    if (ajout) { lire(); etapes.push({ id: nouvelId(), moment: ajout.dataset.ajouter, nom: '', produit: null, jours: [...TOUS] }); dessiner(); dlg.querySelector(`.bt-edit-etape:last-of-type .bt-edit-nom`)?.focus(); return; }
    const b = e.target.closest('.bt-edit-etape'); if (!b) return;
    if (e.target.closest('[data-retirer]')) { lire(); etapes = etapes.filter((x) => x.id !== b.dataset.id); return dessiner(); }
    if (e.target.closest('[data-monter]')) {
      lire(); const i = etapes.findIndex((x) => x.id === b.dataset.id); const m = etapes[i].moment;
      let j = i - 1; while (j >= 0 && etapes[j].moment !== m) j--;
      if (j >= 0) [etapes[j], etapes[i]] = [etapes[i], etapes[j]];
      dessiner();
    }
  };
  // choisir un produit pour une étape sans nom lui donne le nom du produit
  dlg.onchange = (e) => {
    if (!e.target.classList.contains('bt-edit-produit')) return;
    const nom = e.target.closest('.bt-edit-etape').querySelector('.bt-edit-nom');
    if (!nom.value.trim() && e.target.value) nom.value = produits.find((p) => p.id === e.target.value)?.nom ?? '';
  };
  dlg.onsubmit = async (e) => {
    e.preventDefault(); lire();
    const r = { ...routine, etapes: etapes.filter((x) => x.nom), modifie: Date.now() };
    await enregistrerObjet(r); dlg.close(); apres(r);
  };
  dessiner();
  dlg.showModal();
}
