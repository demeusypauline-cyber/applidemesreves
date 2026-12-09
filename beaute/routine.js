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
  let vue = 'jour';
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
      <div class="bt-vues" role="group" aria-label="Affichage">
        <button type="button" class="gr-icone" data-vue="jour" aria-pressed="true" aria-label="Jour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 10h6M9 14h4"/></svg></button>
        <button type="button" class="gr-icone" data-vue="semaine" aria-pressed="false" aria-label="Semaine"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M9.2 5v14M14.8 5v14M3.5 12h17"/></svg></button>
      </div>
      <div id="bt-semaine" class="bt-semaine" hidden></div>
      <div id="bt-moments" class="bt-moments"></div>
      <section class="gr-stat bt-bas" id="bt-extras-bloc"><div class="gr-titre-groupe"><h2>Hors routine</h2><button type="button" class="gr-icone" id="bt-ajouter-extra" aria-label="Ajouter un produit hors routine">${svg('plus')}</button></div><ul class="bt-etapes" id="bt-extras"></ul></section>
      <section class="gr-stat bt-bas"><label class="gr-champ bt-remarque">Remarque<textarea id="bt-remarque" rows="3"></textarea></label></section>
      <section class="gr-stat bt-bas"><h2 class="bt-titre">Journal</h2><ul class="gr-liste" id="bt-journal"></ul></section>
    </div>`;
  const ecran = conteneur.querySelector('.gr');
  const parId = () => new Map(produits.map((p) => [p.id, p]));
  const fiche = () => journal.find((j) => j.date === date);

  const FORMES = {
    Matin: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/>',
    Soir: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    Corps: '<rect x="4.5" y="4.5" width="15" height="15" rx="4"/>',
  };
  const forme = (m) => `<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${FORMES[m]}</svg>`;

  // Semaine : un agenda, une ligne par produit, une colonne par jour ; les formes disent le moment (soleil, lune, carré)
  async function dessinerSemaine() {
    const lundi = decaler(date, -jourSemaine(date));
    const jours = Array.from({ length: 7 }, (_, i) => decaler(lundi, i));
    const fin = decaler(lundi, 6), auj = aujourdhui();
    const court = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', o);
    ecran.querySelector('#bt-date').textContent = `${court(lundi, { day: 'numeric', month: lundi.slice(5, 7) === fin.slice(5, 7) ? undefined : 'short' })} – ${court(fin, { day: 'numeric', month: 'short' })}`;
    ecran.querySelector('[data-decaler="1"]').disabled = fin >= auj;
    const faitsDe = new Map(journal.map((x) => [x.date, new Set(x.faits ?? [])]));
    const lignes = new Map();   // clé produit (ou nom) -> { titre, produit, etapes }
    for (const e of routine.etapes) {
      const p = parId().get(e.produit); const cle = p ? 'p' + p.id : 'n' + e.nom.toLowerCase();
      if (!lignes.has(cle)) lignes.set(cle, { titre: p ? p.nom : e.nom, produit: p, etapes: [] });
      lignes.get(cle).etapes.push(e);
    }
    const extrasSemaine = journal.filter((x) => x.date >= lundi && x.date <= fin).flatMap((x) => (x.extras ?? []).map((e) => ({ ...e, date: x.date })));
    for (const e of extrasSemaine) {
      const p = parId().get(e.produit); const cle = p ? 'p' + p.id : 'n' + (e.nom ?? '').toLowerCase();
      if (!lignes.has(cle)) lignes.set(cle, { titre: p ? p.nom : e.nom ?? 'Produit', produit: p, etapes: [], seulementExtras: true });
    }
    const ordre = (l) => l.seulementExtras ? 9 : Math.min(...l.etapes.map((e) => MOMENTS.indexOf(e.moment)));
    const rangees = await Promise.all([...lignes.values()].sort((a, b) => ordre(a) - ordre(b)).map(async (l) => {
      const u = l.produit ? await photo(l.produit.id) : '';
      const cases = jours.map((d, i) => {
        const ex = extrasSemaine.filter((e) => e.date === d && (l.produit ? e.produit === l.produit.id : (e.nom ?? '').toLowerCase() === l.titre.toLowerCase()));
        const marques = MOMENTS.map((m) => [m, l.etapes.filter((e) => e.moment === m && e.jours?.includes(i))]).filter(([, es]) => es.length);
        return `<span class="bt-case" data-aujourdhui="${d === auj}">${marques.map(([m, es]) => {
          const ids = es.map((e) => e.id); const fait = ids.every((id) => faitsDe.get(d)?.has(id));
          return `<button type="button" class="bt-marque" data-moment="${m}" data-fait="${fait}" data-etape="${ids.join(',')}" data-jour="${d}" ${d > auj ? 'disabled' : ''} aria-pressed="${fait}" aria-label="${echapper(l.titre)}, ${m.toLowerCase()}, ${dateLongue(d)}">${forme(m)}</button>`;
        }).join('')}${ex.map((e) => `<span class="bt-marque bt-marque-extra" data-moment="${e.moment}" data-fait="true" title="Hors routine" aria-label="${echapper(l.titre)}, hors routine, ${e.moment.toLowerCase()}, ${dateLongue(d)}">${forme(e.moment)}</span>`).join('')}</span>`;
      }).join('');
      return `<div class="bt-rang"><span class="bt-rang-nom">${u ? `<span class="bt-mini"><img src="${u}" alt="" loading="lazy"></span>` : ''}<b>${echapper(l.titre)}</b></span><div class="bt-cases">${cases}</div></div>`;
    }));
    ecran.querySelector('#bt-semaine').innerHTML = `
      <div class="bt-rang-tete"><div class="bt-cases">${jours.map((d, i) => `<button type="button" class="bt-tete-jour" data-ouvrir="${d}" data-aujourdhui="${d === auj}" aria-label="${dateLongue(d)}"><span>${JOURS[i]}</span><b>${Number(d.slice(8))}</b></button>`).join('')}</div></div>
      ${rangees.join('')}
      <div class="bt-legende" aria-hidden="true">${MOMENTS.map((m) => `<span class="bt-marque" data-moment="${m}" data-fait="true">${forme(m)}</span><i>${m}</i>`).join('')}</div>`;
  }

  async function dessiner() {
    ecran.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    ecran.querySelector('#bt-semaine').hidden = vue !== 'semaine';
    ecran.querySelector('#bt-moments').hidden = vue !== 'jour';
    ecran.querySelectorAll('.bt-bas').forEach((x) => { x.hidden = vue !== 'jour'; });
    if (vue === 'semaine') return dessinerSemaine();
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
          <span class="bt-coche" aria-hidden="true"></span>
          <span class="bt-photo" aria-hidden="true">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>
          <span class="gr-infos"><b>${echapper(titre)}</b>${sous ? `<span>${echapper(sous)}</span>` : ''}</span></label></li>`;
      }));
      const n = etapes.filter((e) => faits.has(e.id)).length;
      return `<section class="gr-stat bt-moment" data-moment="${m}"><div class="gr-titre-groupe"><h2>${m}</h2><span>${n}/${etapes.length}</span></div><ul class="bt-etapes">${lignes.join('')}</ul></section>`;
    }));
    ecran.querySelector('#bt-moments').innerHTML = blocs.join('') || '<p class="gr-vide">Aucune étape ce jour-là.</p>';
    const extras = j?.extras ?? [];
    ecran.querySelector('#bt-extras').innerHTML = (await Promise.all(extras.map(async (x) => {
      const p = parId().get(x.produit); const u = p ? await photo(p.id) : '';
      return `<li class="bt-etape bt-extra"><span class="bt-photo" aria-hidden="true">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('skincare')}</span>
        <span class="gr-infos"><b>${echapper(p?.nom ?? x.nom ?? 'Produit')}</b><span class="bt-moment-ico" aria-label="${x.moment}">${forme(x.moment)} ${x.moment}</span></span>
        <button type="button" class="gr-icone gr-icone-discrete" data-retirer-extra="${x.id}" aria-label="Retirer">${svg('corbeille')}</button></li>`;
    }))).join('') || '';
    const zone = ecran.querySelector('#bt-remarque');
    if (document.activeElement !== zone) zone.value = j?.remarque ?? '';
    // journal : les jours notés (étapes faites ou remarque), du plus récent au plus ancien
    const notes = journal.filter((x) => x.faits?.length || x.remarque).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    ecran.querySelector('#bt-journal').innerHTML = notes.length ? notes.map((x) => `<li><button type="button" class="gr-ligne gr-ligne-jour" data-date="${x.date}">
      <span class="gr-infos"><b>${dateLongue(x.date)}</b>${x.remarque ? `<span class="bt-texte">${echapper(x.remarque)}</span>` : ''}</span>
      <span class="gr-compte">${x.faits?.length ?? 0}</span></button></li>`).join('') : '<li class="gr-vide"><p>Rien de noté.</p></li>';
  }

  async function garder(changement, pour = date) {
    const j = journal.find((x) => x.date === pour) ?? { id: 'beaute-jour-' + pour, nature: 'beaute-jour', date: pour, faits: [], remarque: '', cree: Date.now() };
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
    const rx = e.target.closest('[data-retirer-extra]'); if (rx) return garder({ extras: (fiche()?.extras ?? []).filter((x) => x.id !== rx.dataset.retirerExtra) }).then(dessiner);
    if (e.target.closest('#bt-ajouter-extra')) return ouvrirExtra(svg, produits, FORMES, async (x) => { await garder({ extras: [...(fiche()?.extras ?? []), x] }); dessiner(); });
    const v = e.target.closest('[data-vue]'); if (v) { vue = v.dataset.vue; return dessiner(); }
    const o = e.target.closest('[data-ouvrir]'); if (o) { date = o.dataset.ouvrir; vue = 'jour'; return dessiner(); }
    const m = e.target.closest('.bt-marque[data-etape]'); if (m) {
      const f = new Set(journal.find((x) => x.date === m.dataset.jour)?.faits ?? []); const ids = m.dataset.etape.split(',');
      if (ids.every((id) => f.has(id))) ids.forEach((id) => f.delete(id)); else ids.forEach((id) => f.add(id));
      return garder({ faits: [...f] }, m.dataset.jour).then(dessiner);
    }
    const d = e.target.closest('[data-decaler]'); if (d) { date = decaler(date, Number(d.dataset.decaler) * (vue === 'semaine' ? 7 : 1)); return dessiner(); }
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

// Hors routine : un produit utilisé un jour sans être dans ma routine (produit + moment), rangé dans le journal du jour.
function ouvrirExtra(svg, produits, FORMES, apres) {
  const dlg = preparerFenetre('bt-dlg-extra');
  const liste = produits.filter((p) => p.etat !== 'Fini').sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'));
  dlg.setAttribute('aria-labelledby', 'bt-titre-extra');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="bt-titre-extra">Hors routine</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Produit<select name="produit" required><option value="">Choisir…</option>${liste.map((p) => `<option value="${p.id}">${echapper([p.nom, p.marque].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>
    <fieldset class="gr-groupe"><legend>Moment</legend><div class="gr-puces" role="group">${MOMENTS.map((m, i) => `<label class="gr-puce bt-puce-moment"><input type="radio" name="moment" value="${m}" ${i === 0 ? 'checked' : ''}><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FORMES[m]}</svg>${m}</span></label>`).join('')}</div></fieldset>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule" value="ajouter">Ajouter</button></div></form>`;
  // le moment conseillé du produit est proposé d'office
  dlg.querySelector('[name=produit]').onchange = (e) => {
    const m = liste.find((p) => p.id === e.target.value)?.moments?.[0];
    if (m) dlg.querySelector(`[name=moment][value="${m}"]`).checked = true;
  };
  dlg.onsubmit = (e) => {
    e.preventDefault(); const d = new FormData(dlg.querySelector('form'));
    if (!d.get('produit')) return;
    dlg.close(); apres({ id: nouvelId(), produit: d.get('produit'), moment: d.get('moment') });
  };
  dlg.showModal();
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
