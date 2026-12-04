// Objectifs › Suivi : la grille de la vie. Une case par semaine, une ligne par année d'âge (52 semaines), sur
// toute la largeur. Les évènements importants (permis, rencontre…) sont épinglés sur leur semaine. Les semaines vécues sont pleines, la semaine en cours bat doucement. Je colorie des périodes
// par type de temps (École, Études…) : je choisis un type, je touche la première puis la dernière semaine.
// Pour réaliser le temps qui passe : semaines vécues, restantes, et le temps passé par type.
// Un seul enregistrement « vie-grille » (nature « vie ») rangé avec les objets de la garde-robe : synchronisation
// Drive et sauvegarde communes. Ma date de naissance se saisit dans l'appli et n'est écrite nulle part ailleurs.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

import { teinte } from './projets.js';
const TEINTES = ['var(--framboise)', 'var(--rose-doux)', 'var(--jaune-beurre)', 'var(--framboise-profond)', 'var(--texte-2)'];
const NOMS_TEINTES = ['Framboise', 'Rose doux', 'Jaune beurre', 'Framboise profond', 'Prune'];
const TYPES_DEPART = ['École', 'Études', 'Travail', 'Vacances', 'Projets perso'];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const plus = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const anniversaire = (naissance, an) => { const [a, m, j] = naissance.split('-').map(Number); const d = new Date(a + an, m - 1, j, 12); if (d.getMonth() !== m - 1) d.setDate(0); return iso(d); };
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

// Début de la case (année d'âge, semaine 0 à 51)
export const debutCase = (naissance, an, s) => plus(anniversaire(naissance, an), s * 7);
// Case d'une date : [année d'âge, semaine]
export function caseDe(naissance, date) {
  let an = Number(date.slice(0, 4)) - Number(naissance.slice(0, 4));
  if (anniversaire(naissance, an) > date) an--;
  const jours = Math.round((new Date(date + 'T12:00:00') - new Date(anniversaire(naissance, an) + 'T12:00:00')) / 864e5);
  return [an, Math.min(51, Math.floor(jours / 7))];
}

async function lireGrille() {
  const g = (await tousLesObjets()).find((o) => o.id === 'vie-grille' && !o.supprime);
  if (g) g.types = g.types.map((t) => ({ ...t, teinte: teinte(t.teinte) }));
  return { evenements: [], ...(g ?? { id: 'vie-grille', nature: 'vie', naissance: '', annees: 80, types: TYPES_DEPART.map((nom, i) => ({ id: 't' + i, nom, teinte: TEINTES[i] })), periodes: [] }) };
}

export async function afficherVie(conteneur, svg) {
  let g = await lireGrille();
  let type = null, premier = null;   // coloriage : type choisi et première semaine touchée
  conteneur.innerHTML = `<div class="gr vie"></div>`;
  const ecran = conteneur.querySelector('.gr');
  const garder = async () => { g = { ...g, cree: g.cree ?? Date.now(), modifie: Date.now() }; await enregistrerObjet(g); };

  function dessiner() {
    if (!g.naissance) {
      ecran.innerHTML = `<form class="gr-stat vie-depart" id="vie-depart"><label class="gr-champ">Ma date de naissance<input type="date" name="naissance" required max="${aujourdhui()}"></label>
        <button type="submit" class="gr-pilule">Voir ma vie en semaines</button></form>`;
      return;
    }
    const auj = aujourdhui();
    const [anAuj, sAuj] = caseDe(g.naissance, auj);
    const teinte = new Map(g.types.map((t) => [t.id, t.teinte]));
    // type de chaque case : la dernière période qui la couvre l'emporte
    const couleurDe = (debut) => { let c = ''; for (const p of g.periodes) if (p.debut <= debut && debut <= p.fin) c = p.type; return c; };
    const lignes = [];
    for (let an = 0; an < g.annees; an++) {
      const cases = [];
      for (let s = 0; s < 52; s++) {
        const debut = debutCase(g.naissance, an, s);
        const t = couleurDe(debut);
        const etat = an < anAuj || (an === anAuj && s < sAuj) ? 'vecue' : an === anAuj && s === sAuj ? 'maintenant' : '';
        const choisie = premier && premier === debut;
        const ev = g.evenements.some((x) => debut <= x.date && x.date <= plus(debut, 6));
        cases.push(`<i data-d="${debut}"${etat ? ` data-e="${etat}"` : ''}${ev ? ' data-ev' : ''}${t ? ` style="--c:${teinte.get(t)}"` : ''}${choisie ? ' data-premier' : ''}></i>`);
      }
      lignes.push(`<div class="vie-ligne"${an % 10 === 0 ? ` data-age="${an}"` : ''}>${cases.join('')}</div>`);
    }
    const vecues = anAuj * 52 + sAuj, total = g.annees * 52;
    // temps passé par type (semaines vécues seulement)
    const parType = new Map();
    for (let an = 0; an <= anAuj; an++) for (let s = 0; s < 52 && (an < anAuj || s < sAuj); s++) { const t = couleurDe(debutCase(g.naissance, an, s)); if (t) parType.set(t, (parType.get(t) ?? 0) + 1); }
    const duree = (n) => (n >= 104 ? `${Math.round(n / 52 * 10) / 10} ans` : `${n} sem.`);
    ecran.innerHTML = `
      <section class="gr-tuiles vie-tuiles">
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('suivi')}</span><h2>Vécues</h2><b>${vecues.toLocaleString('fr-FR')}</b><span>${Math.round(vecues / total * 100)} %</span></div>
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--framboise-profond)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>Restantes</h2><b>${(total - vecues).toLocaleString('fr-FR')}</b><span>jusqu’à ${g.annees} ans</span></div>
      </section>
      <section class="gr-stat vie-carte">
        <div class="vie-tete"><h2>Ma vie en semaines</h2><button type="button" class="gr-icone gr-icone-discrete" id="vie-reglages" aria-label="Réglages de la grille">${svg('crayon')}</button></div>
        <div class="vie-types" role="group" aria-label="Colorier">${g.types.map((t) => `<button type="button" class="gr-puce" data-type="${t.id}" aria-pressed="${type === t.id}"><i class="cy-pastille" style="background:${t.teinte}"></i>${echapper(t.nom)}${parType.get(t.id) ? `<small>${duree(parType.get(t.id))}</small>` : ''}</button>`).join('')}
          <button type="button" class="gr-puce" data-type="evenement" aria-pressed="${type === 'evenement'}">${svg('epingle')}Évènement</button>
          <button type="button" class="gr-puce" data-type="effacer" aria-pressed="${type === 'effacer'}">${svg('corbeille')}<span class="sr">Effacer</span></button></div>
        <p class="vie-etat" id="vie-etat" role="status">${type === 'evenement' ? 'Touche la semaine de l’évènement' : type ? (premier ? `Depuis le ${dateCourte(premier)} : touche la dernière semaine` : 'Touche la première semaine') : ''}</p>
        <div class="vie-grille" id="vie-grille" aria-label="Une case par semaine, une ligne par année">${lignes.join('')}</div>
      </section>
      ${g.evenements.length ? `<section class="gr-stat"><h2 class="bt-titre">Évènements</h2><ul class="vie-periodes vie-evenements">${[...g.evenements].sort((a, b) => a.date.localeCompare(b.date)).map((x) => `<li><span class="vie-epingle">${svg('epingle')}</span><span><b>${echapper(x.nom)}</b> ${dateCourte(x.date)} · ${caseDe(g.naissance, x.date)[0]} ans</span><button type="button" class="gr-icone gr-icone-discrete" data-retirer-ev="${x.id}" aria-label="Retirer">${svg('fermer')}</button></li>`).join('')}</ul></section>` : ''}
      ${g.periodes.length ? `<section class="gr-stat"><h2 class="bt-titre">Périodes</h2><ul class="vie-periodes">${[...g.periodes].sort((a, b) => a.debut.localeCompare(b.debut)).map((p) => {
        const t = g.types.find((x) => x.id === p.type);
        return `<li><i class="cy-pastille" style="background:${t?.teinte ?? 'var(--trait)'}"></i><span><b>${echapper(t?.nom ?? '')}</b> ${dateCourte(p.debut)} → ${dateCourte(p.fin)}</span><button type="button" class="gr-icone gr-icone-discrete" data-retirer="${p.id}" aria-label="Retirer">${svg('fermer')}</button></li>`;
      }).join('')}</ul></section>` : ''}`;
  }

  async function toucher(debut) {
    if (!type) {
      const [an, s] = caseDe(g.naissance, debut);
      const evs = g.evenements.filter((x) => debut <= x.date && x.date <= plus(debut, 6)).map((x) => x.nom);
      ecran.querySelector('#vie-etat').textContent = `${dateCourte(debut)} · ${an} ans, semaine ${s + 1}${evs.length ? ' · ' + evs.join(', ') : ''}`; return;
    }
    if (type === 'evenement') return ouvrirEvenement(svg, debut, g.naissance, async (x) => { g.evenements = [...g.evenements, x]; await garder(); dessiner(); });
    if (!premier) { premier = debut; return dessiner(); }
    const [a, b] = premier <= debut ? [premier, debut] : [debut, premier];
    const fin = plus(b, 6);
    if (type === 'effacer') {
      // retire la plage de toutes les périodes (coupe celles qui débordent)
      g.periodes = g.periodes.flatMap((p) => {
        if (p.fin < a || p.debut > fin) return [p];
        return [p.debut < a && { ...p, id: nouvelId(), fin: plus(a, -1) }, p.fin > fin && { ...p, id: nouvelId(), debut: plus(fin, 1) }].filter(Boolean);
      });
    } else g.periodes = [...g.periodes, { id: nouvelId(), type, debut: a, fin }];
    premier = null; await garder(); dessiner();
  }

  ecran.addEventListener('submit', async (e) => {
    if (e.target.id !== 'vie-depart') return;
    e.preventDefault(); g = { ...g, naissance: e.target.naissance.value }; await garder(); dessiner();
  });
  ecran.addEventListener('click', async (e) => {
    const c = e.target.closest('.vie-grille i[data-d]'); if (c) return toucher(c.dataset.d);
    const t = e.target.closest('[data-type]'); if (t) { type = type === t.dataset.type ? null : t.dataset.type; premier = null; return dessiner(); }
    const re = e.target.closest('[data-retirer-ev]'); if (re) { g.evenements = g.evenements.filter((x) => x.id !== re.dataset.retirerEv); await garder(); return dessiner(); }
    const r = e.target.closest('[data-retirer]'); if (r) { g.periodes = g.periodes.filter((p) => p.id !== r.dataset.retirer); await garder(); return dessiner(); }
    if (e.target.closest('#vie-reglages')) ouvrirReglages(svg, g, async (n) => { g = n; await garder(); dessiner(); });
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); g = await lireGrille(); dessiner(); };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}

// Réglages : date de naissance, nombre d'années, types de temps (nom, teinte ; ajouter, retirer)
function ouvrirReglages(svg, g, apres) {
  const dlg = preparerFenetre('vie-dlg-reglages');
  let types = structuredClone(g.types);
  dlg.setAttribute('aria-labelledby', 'vie-titre-reglages');
  const dessiner = () => {
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="vie-titre-reglages">Ma grille</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-deux"><label class="gr-champ">Naissance<input type="date" name="naissance" required value="${g.naissance}"></label>
        <label class="gr-champ">Années<input type="number" name="annees" min="50" max="110" required value="${g.annees}"></label></div>
      <fieldset class="gr-groupe vie-edit-types"><legend>Types de temps</legend>
        ${types.map((t) => `<div class="vie-edit-type" data-id="${t.id}"><select aria-label="Teinte" class="vie-teinte" style="background:${t.teinte}">${TEINTES.map((c, i) => `<option value="${c}" ${c === t.teinte ? 'selected' : ''}>${NOMS_TEINTES[i]}</option>`).join('')}</select>
          <input class="bt-edit-nom" value="${echapper(t.nom)}" aria-label="Nom" autocomplete="off"><button type="button" class="gr-icone gr-icone-discrete" data-retirer-type aria-label="Retirer">${svg('corbeille')}</button></div>`).join('')}
        <button type="button" class="gr-puce bt-ajout-etape" id="vie-ajout-type">${svg('plus')}<span>Type</span></button></fieldset>
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  };
  const lire = () => { types = types.map((t) => { const b = dlg.querySelector(`.vie-edit-type[data-id="${t.id}"]`); return b ? { ...t, nom: b.querySelector('.bt-edit-nom').value.trim(), teinte: b.querySelector('.vie-teinte').value } : t; }); };
  dlg.onchange = (e) => { if (e.target.classList.contains('vie-teinte')) e.target.style.background = e.target.value; };
  dlg.onclick = (e) => {
    if (e.target.closest('#vie-ajout-type')) { lire(); types.push({ id: nouvelId(), nom: '', teinte: TEINTES[types.length % TEINTES.length] }); dessiner(); return; }
    const r = e.target.closest('[data-retirer-type]'); if (r) { lire(); types = types.filter((t) => t.id !== r.closest('.vie-edit-type').dataset.id); dessiner(); }
  };
  dlg.onsubmit = (e) => {
    e.preventDefault(); lire();
    const f = dlg.querySelector('form'); const gardes = types.filter((t) => t.nom); const ids = new Set(gardes.map((t) => t.id));
    dlg.close();
    apres({ ...g, naissance: f.naissance.value, annees: Number(f.annees.value), types: gardes, periodes: g.periodes.filter((p) => ids.has(p.type)) });
  };
  dessiner();
  dlg.showModal();
}

// Un évènement important : un nom et sa date (proposée : le début de la semaine touchée)
function ouvrirEvenement(svg, debut, naissance, apres) {
  const dlg = preparerFenetre('vie-dlg-evenement');
  dlg.setAttribute('aria-labelledby', 'vie-titre-evenement');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="vie-titre-evenement">Évènement</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Quoi<input name="nom" required autocomplete="off" placeholder="Permis, rencontre…"></label>
    <label class="gr-champ">Date<input type="date" name="date" required value="${debut}" min="${naissance}"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  dlg.onsubmit = (e) => {
    e.preventDefault(); const f = dlg.querySelector('form'); const nom = f.nom.value.trim(); if (!nom) return;
    dlg.close(); apres({ id: nouvelId(), nom, date: f.date.value });
  };
  dlg.showModal(); dlg.querySelector('[name=nom]').focus();
}
