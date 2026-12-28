// Sport › Calisthénie (débutante) : une carte par exercice, avec mes stats datées.
// Le niveau affiché est celui de mon dernier test ; plus il date, plus la jauge de fraîcheur baisse,
// jusqu'à « à retester ». Rangé avec les objets de la garde-robe (nature « exo-sport ») : synchronisation et sauvegarde communes.
import { annulable, echapper, preparerFenetre, supprimerAnnulable, informer } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';
import { droite } from '../sante/statistiques.js';

const R = 'répétitions', S = 'secondes';
// [identifiant, nom, famille, unité]
export const EXERCICES = [
  ['pompes-genoux', 'Pompes sur les genoux', 'Pompes', R], ['pompes-inclinees', 'Pompes inclinées (mains surélevées)', 'Pompes', R],
  ['pompes', 'Pompes classiques', 'Pompes', R], ['pompes-larges', 'Pompes mains écartées', 'Pompes', R],
  ['pompes-diamant', 'Pompes diamant', 'Pompes', R], ['pompes-declinees', 'Pompes déclinées (pieds surélevés)', 'Pompes', R],
  ['pompes-negatives', 'Pompes négatives (descente lente)', 'Pompes', S],
  ['suspension', 'Suspension à la barre', 'Tractions', S], ['tractions-australiennes', 'Tractions australiennes', 'Tractions', R],
  ['tractions-negatives', 'Tractions négatives (descente lente)', 'Tractions', S], ['tractions-elastique', 'Tractions avec élastique', 'Tractions', R],
  ['tractions', 'Tractions', 'Tractions', R], ['tractions-supination', 'Tractions mains vers moi', 'Tractions', R],
  ['dips-chaise', 'Dips sur chaise', 'Dips', R], ['dips', 'Dips aux barres', 'Dips', R],
  ['squats', 'Squats', 'Jambes', R], ['fentes', 'Fentes', 'Jambes', R], ['squat-bulgare', 'Squat bulgare', 'Jambes', R], ['chaise', 'La chaise (mur)', 'Jambes', S],
  ['pont-fessier', 'Pont fessier', 'Jambes', R],
  ['planche', 'Planche', 'Gainage', S], ['planche-laterale', 'Planche latérale', 'Gainage', S], ['superman', 'Superman', 'Gainage', S],
  ['hollow-body', 'Hollow body', 'Gainage', S], ['releves-jambes', 'Relevés de jambes', 'Gainage', R],
];

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const jours = (d, auj = aujourdhui()) => Math.max(0, Math.round((new Date(auj + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5));
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
export const ilYa = (n) => n === 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 30 ? `il y a ${n} jours` : n < 365 ? `il y a ${Math.round(n / 30)} mois` : `il y a ${Math.round(n / 365)} an${n >= 730 ? 's' : ''}`;
const unite = (u) => u === S ? 's' : u === R ? '' : u;
// Fraîcheur du niveau : 100 % le jour du test, 0 % au bout de 12 semaines.
export const fraicheur = (n) => Math.max(0, Math.round(100 - (n / 84) * 100));
export const etat = (n) => n < 28 ? 'ok' : n < 56 ? 'attention' : 'retester';
export const dernierEssai = (e) => [...(e.essais ?? [])].sort((a, b) => b.date.localeCompare(a.date) || (b.cree ?? 0) - (a.cree ?? 0))[0] ?? null;

// Record : mon meilleur test (le plus ancien s'il est égalé) ; un seul test n'est pas encore un record
export const record = (e) => (e.essais?.length > 1 ? [...e.essais].sort((a, b) => b.valeur - a.valeur || a.date.localeCompare(b.date))[0] : null);
// Ma progression : un point par test, dans l'ordre des dates
function progression(e) {
  const l = [...(e.essais ?? [])].sort((a, b) => a.date.localeCompare(b.date) || (a.cree ?? 0) - (b.cree ?? 0)); if (l.length < 2) return '';
  const L = 320, H = 110, v = l.map((x) => x.valeur), mn = Math.min(...v), mx = Math.max(...v), pts = l.map((x, i) => [14 + (i / (l.length - 1)) * (L - 28), H - 18 - ((x.valeur - mn) / ((mx - mn) || 1)) * (H - 42)]);
  return `<svg class="sa-svg ca-progression" viewBox="0 0 ${L} ${H}" role="img" aria-label="Ma progression, de ${v[0]} à ${v.at(-1)}">${droite(pts, L, H, 'sa-l1', H - 18)}${pts.map((p, i) => (i === 0 || i === l.length - 1 || v[i] === mx ? `<text class="sa-val" x="${p[0].toFixed(1)}" y="${(p[1] - 8).toFixed(1)}">${v[i]}</text>` : '')).join('')}</svg>`;
}

async function lireExercices() {
  const stockes = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'exo-sport');
  const parId = new Map(stockes.map((o) => [o.id, o]));
  const base = EXERCICES.map(([k, nom, famille, u]) => parId.get('exo-' + k) ?? { id: 'exo-' + k, nature: 'exo-sport', nom, famille, unite: u, essais: [] });
  const perso = stockes.filter((o) => o.perso);
  return [...base, ...perso];
}

export async function afficherCalisthenie(conteneur, svg) {
  let exos = await lireExercices();
  conteneur.innerHTML = `<div class="ca-exos"><button type="button" class="gr-pilule ca-seances" id="ca-seances">${svg('lecture')}<span>Séances</span></button><div id="ca-liste"></div>
    <button type="button" class="sp-sport-ajouter" id="ca-ajouter">${svg('plus')}<span>Ajouter un exercice</span></button></div>`;
  const liste = conteneur.querySelector('#ca-liste');

  const carte = (e) => {
    const d = dernierEssai(e), n = d ? jours(d.date) : null, u = unite(e.unite);
    return `<button type="button" class="ca-carte${d ? ' ca-' + etat(n) : ''}" data-exo="${e.id}">
      <span class="ca-nom">${echapper(e.nom)}</span>
      ${d ? `<span class="ca-valeur"><b>${d.valeur}</b>${u ? `<small>${u}</small>` : ''}${record(e)?.valeur === d.valeur ? `<i class="ca-trophee" role="img" aria-label="Mon record" title="Mon record">${svg('trophee')}</i>` : ''}</span>
        <span class="ca-piste" aria-hidden="true"><i style="inline-size:${fraicheur(n)}%"></i></span>
        <span class="ca-quand">${etat(n) === 'retester' ? `${svg('chrono')} À retester · ` : ''}${ilYa(n)}</span>`
      : `<span class="ca-valeur ca-vide">${svg('plus')}</span><span class="ca-quand">Pas encore testé</span>`}</button>`;
  };
  function dessiner() {
    const familles = [...new Set(exos.map((e) => e.famille))];
    liste.innerHTML = familles.map((f) => `<section class="ca-famille"><h2>${echapper(f)}</h2><div class="ca-grille">${exos.filter((e) => e.famille === f).map(carte).join('')}</div></section>`).join('');
  }

  function ouvrirExo(id) {
    let e = exos.find((x) => x.id === id); if (!e) return;
    const dlg = preparerFenetre('ca-dlg-exo');
    const u = () => unite(e.unite);
    function remplir() {
      const essais = [...(e.essais ?? [])].sort((a, b) => b.date.localeCompare(a.date) || (b.cree ?? 0) - (a.cree ?? 0));
      const d = essais[0], n = d ? jours(d.date) : null;
      dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>${echapper(e.nom)}</h1><span></span>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        ${d ? `<p class="ca-niveau"><b>${d.valeur}</b>${u() ? ` ${u()}` : ''}<small>${etat(n) === 'retester' ? 'à retester · ' : ''}${ilYa(n)}</small></p>
          <span class="ca-piste" aria-hidden="true"><i style="inline-size:${fraicheur(n)}%"></i></span>` : '<p class="ca-niveau"><small>Pas encore testé</small></p>'}
        ${progression(e)}
        <div class="gr-deux"><label class="gr-champ">Date<input name="date" type="date" value="${aujourdhui()}" required></label>
          <label class="gr-champ">${e.unite === S ? 'Secondes' : e.unite === R ? 'Répétitions' : echapper(e.unite)}<input name="valeur" type="number" min="0" step="any" inputmode="decimal" required></label></div>
        <label class="gr-champ"><span class="sr">Note</span><input name="note" autocomplete="off" placeholder="Note (facultatif)"></label>
        <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Ajouter ce test</button></div>
        ${essais.length ? `<ul class="co-liste ca-histo">${essais.map((x, i) => { const avant = essais[i + 1]; const diff = avant ? x.valeur - avant.valeur : null;
          return `<li><span><b>${dateCourte(x.date)}</b>${x.note ? `<small>${echapper(x.note)}</small>` : ''}</span>${record(e)?.id === x.id ? `<i class="ca-trophee" role="img" aria-label="Mon record" title="Mon record">${svg('trophee')}</i>` : ''}<span class="ca-stat">${x.valeur}${u() ? ` ${u()}` : ''}${diff ? `<small>${diff > 0 ? '+' : ''}${Math.round(diff * 100) / 100}</small>` : ''}</span>
          <button type="button" class="gr-icone gr-icone-discrete" data-retirer="${x.id}" aria-label="Retirer ce test">${svg('fermer')}</button></li>`; }).join('')}</ul>` : ''}
        ${e.perso ? `<div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" id="ca-supprimer" aria-label="Supprimer l’exercice">${svg('corbeille')}</button><span></span><span></span></div>` : ''}</form>`;
      dlg.querySelector('form').addEventListener('submit', async (ev) => {
        ev.preventDefault(); const f = ev.target, v = Number(f.valeur.value); if (!f.date.value || !Number.isFinite(v)) return;
        const avant = Math.max(-Infinity, ...(e.essais ?? []).map((x) => x.valeur));
        e = { ...e, essais: [...(e.essais ?? []), { id: nouvelId(), date: f.date.value, valeur: v, note: f.note.value.trim(), cree: Date.now() }], modifie: Date.now() };
        await enregistrerObjet(e); exos = exos.map((x) => (x.id === e.id ? e : x)); dessiner(); remplir();
        if (Number.isFinite(avant) && v > avant) { dlg.classList.add('ca-battu'); setTimeout(() => dlg.classList.remove('ca-battu'), 700); if (navigator.vibrate) navigator.vibrate([20, 60, 20]); informer(`Nouveau record : ${v}`); }
      });
      dlg.querySelectorAll('[data-retirer]').forEach((b) => b.addEventListener('click', async () => {
        const essais = e.essais, garder = async (l) => { e = { ...e, essais: l, modifie: Date.now() }; await enregistrerObjet(e); exos = exos.map((x) => (x.id === e.id ? e : x)); dessiner(); if (dlg.open) remplir(); };
        await garder(essais.filter((x) => x.id !== b.dataset.retirer)); annulable('Test retiré', svg, () => garder(essais));
      }));
      dlg.querySelector('#ca-supprimer')?.addEventListener('click', async () => {
        const copie = { ...e }; await enregistrerObjet({ ...e, supprime: true, modifie: Date.now() }); exos = exos.filter((x) => x.id !== e.id); dessiner(); dlg.close();
        await supprimerAnnulable(copie, e.nom, svg, { dejaSupprime: true });
      });
    }
    remplir(); dlg.showModal(); dlg.querySelector('[name=valeur]')?.focus();
  }

  function ouvrirAjout() {
    const dlg = preparerFenetre('ca-dlg-ajout');
    const familles = [...new Set(exos.map((x) => x.famille))];
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>Nouvel exercice</h1><span></span>
      <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Nom<input name="nom" autocomplete="off" required></label>
      <label class="gr-champ">Famille<input name="famille" list="ca-familles" autocomplete="off" required><datalist id="ca-familles">${familles.map((f) => `<option value="${echapper(f)}">`).join('')}</datalist></label>
      <fieldset class="gr-groupe"><legend>Je compte en</legend><div class="gr-puces">
        <label class="gr-puce"><input type="radio" name="unite" value="${R}" checked>Répétitions</label><label class="gr-puce"><input type="radio" name="unite" value="${S}">Secondes</label></div></fieldset>
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('coche')}</button></div></form>`;
    dlg.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault(); const f = ev.target, nom = f.nom.value.trim(), famille = f.famille.value.trim(); if (!nom || !famille) return;
      const o = { id: 'exo-perso-' + nouvelId(), nature: 'exo-sport', perso: true, nom, famille, unite: f.unite.value, essais: [], modifie: Date.now() };
      await enregistrerObjet(o); exos = [...exos, o]; dessiner(); dlg.close();
    });
    dlg.showModal(); dlg.querySelector('[name=nom]').focus();
  }

  conteneur.addEventListener('click', (ev) => {
    const c = ev.target.closest('[data-exo]'); if (c) return ouvrirExo(c.dataset.exo);
    if (ev.target.closest('#ca-seances')) return import('./seance.js').then((m) => m.ouvrirProgrammes(svg, exos, () => {}));
    if (ev.target.closest('#ca-ajouter')) ouvrirAjout();
  });
  const surSynchro = async () => { if (!liste.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); if (document.querySelector('dialog[open]')) return; exos = await lireExercices(); dessiner(); };
  window.addEventListener('gr-synchronise', surSynchro);
  dessiner();
}
