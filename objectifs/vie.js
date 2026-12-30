// Objectifs › Suivi : la grille de la vie. Une case par semaine, une ligne par année civile (52 cases à partir du
// 1er janvier, la dernière va jusqu'au 31 décembre), sur toute la largeur. La première ligne commence à la semaine
// de ma naissance (décalée vers la droite), la dernière s'arrête juste avant la même semaine. Les évènements importants (permis, rencontre…) sont épinglés sur leur semaine. Les semaines vécues sont pleines, la semaine en cours bat doucement. Je colorie des périodes
// par type de temps (École, Études…) : je choisis un type, je touche la première puis la dernière semaine ; ou par la
// fenêtre « Ajouter » : du … au …, certains jours seulement (ex. lundi à jeudi), répété pendant N années.
// Le temps se compte en jours : une case prend la teinte du type qui a le plus de jours dans la semaine.
// Pour réaliser le temps qui passe : semaines vécues, restantes, et le temps passé par type.
// Un seul enregistrement « vie-grille » (nature « vie ») rangé avec les objets de la garde-robe : synchronisation
// Drive et sauvegarde communes. Ma date de naissance se saisit dans l'appli et n'est écrite nulle part ailleurs.
import { annulable, echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

import { teinte } from './projets.js';
const TEINTES = ['var(--framboise)', 'var(--rose-doux)', 'var(--jaune-beurre)', 'var(--wine)', 'var(--blush)', 'var(--d-corail)', 'var(--d-miel)', 'var(--d-menthe)', 'var(--d-ciel)', 'var(--d-lavande)'];
const NOMS_TEINTES = ['Framboise', 'Rose doux', 'Rose bonbon', 'Wine', 'Blush', 'Corail', 'Miel', 'Menthe', 'Ciel', 'Lavande'];
const TYPES_DEPART = ['École', 'Études', 'Travail', 'Vacances', 'Projets perso'];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const plus = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const anniversaire = (naissance, an) => { const [a, m, j] = naissance.split('-').map(Number); const d = new Date(a + an, m - 1, j, 12); if (d.getMonth() !== m - 1) d.setDate(0); return iso(d); };
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

// Ligne an = année civile (année de naissance + an) ; case s (0 à 51) = 1er janvier + 7 s, la 52e va jusqu'au 31 décembre
const annee = (naissance, an) => Number(naissance.slice(0, 4)) + an;
export const debutCase = (naissance, an, s) => plus(`${annee(naissance, an)}-01-01`, s * 7);
export const finCase = (naissance, an, s) => (s < 51 ? plus(debutCase(naissance, an, s), 6) : `${annee(naissance, an)}-12-31`);
// Case d'une date : [ligne, semaine]
export function caseDe(naissance, date) {
  const jours = Math.round((new Date(date + 'T12:00:00') - new Date(date.slice(0, 4) + '-01-01T12:00:00')) / 864e5);
  return [Number(date.slice(0, 4)) - Number(naissance.slice(0, 4)), Math.min(51, Math.floor(jours / 7))];
}
const age = (naissance, date) => { const [a, m, j] = naissance.split('-'); const n = Number(date.slice(0, 4)) - Number(a); return date.slice(5) >= `${m}-${j}` ? n : n - 1; };
const jourSemaine = (d) => new Date(d + 'T12:00:00').getDay();   // 0 = dimanche
const JOURS = [[1, 'L', 'lun.'], [2, 'M', 'mar.'], [3, 'M', 'mer.'], [4, 'J', 'jeu.'], [5, 'V', 'ven.'], [6, 'S', 'sam.'], [0, 'D', 'dim.']];
// Même jour, n années plus tard (29 février → 28)
const decaler = (date, n) => anniversaire(date, n);
// Jours de chaque type dans [debut, fin] : la dernière période qui couvre un jour l'emporte
function joursParType(periodes, debut, fin, jusque = '9999') {
  const ps = periodes.filter((p) => p.debut <= fin && p.fin >= debut);
  const n = new Map();
  if (!ps.length) return n;
  for (let d = debut; d <= fin && d < jusque; d = plus(d, 1)) {
    let t = ''; const js = jourSemaine(d);
    for (const p of ps) if (p.debut <= d && d <= p.fin && (!p.jours || p.jours.includes(js))) t = p.type;
    if (t) n.set(t, (n.get(t) ?? 0) + 1);
  }
  return n;
}
const majoritaire = (n) => { let t = '', m = 0; for (const [k, v] of n) if (v >= m) { t = k; m = v; } return t; };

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
  const garderAnnulable = async (texte, avant) => { await garder(); dessiner(); annulable(texte, svg, async () => { g = { ...g, ...avant }; await garder(); if (ecran.isConnected) dessiner(); }); };

  function dessiner() {
    if (!g.naissance) {
      ecran.innerHTML = `<form class="gr-stat vie-depart" id="vie-depart"><label class="gr-champ">Ma date de naissance<input type="date" name="naissance" required max="${aujourdhui()}"></label>
        <button type="submit" class="gr-pilule">Voir ma vie en semaines</button></form>`;
      return;
    }
    const auj = aujourdhui();
    const [anAuj, sAuj] = caseDe(g.naissance, auj);
    const sNaiss = caseDe(g.naissance, g.naissance)[1];
    const teinte = new Map(g.types.map((t) => [t.id, t.teinte]));
    const lignes = [];
    const parType = new Map();   // jours vécus par type
    let vecues = 0, total = 0;
    for (let an = 0; an <= g.annees; an++) {
      const cases = [];
      const de = an === 0 ? sNaiss : 0, a = an === g.annees ? sNaiss : 52;
      if (de >= a) continue;
      for (let s = 0; s < de; s++) cases.push('<span aria-hidden="true"></span>');   // première ligne décalée
      for (let s = de; s < a; s++) {
        const debut = debutCase(g.naissance, an, s), fin = finCase(g.naissance, an, s);
        const jours = joursParType(g.periodes, debut, fin);
        const t = majoritaire(jours);
        total++; if (debut <= auj) vecues++;
        if (debut <= auj) for (const [k, v] of (fin < auj ? jours : joursParType(g.periodes, debut, fin, plus(auj, 1)))) parType.set(k, (parType.get(k) ?? 0) + v);
        const etat = an < anAuj || (an === anAuj && s < sAuj) ? 'vecue' : an === anAuj && s === sAuj ? 'maintenant' : '';
        const choisie = premier && premier === debut;
        const ev = g.evenements.some((x) => debut <= x.date && x.date <= fin);
        cases.push(`<i data-d="${debut}"${etat ? ` data-e="${etat}"` : ''}${ev ? ' data-ev' : ''}${t ? ` style="--c:${teinte.get(t)}"` : ''}${choisie ? ' data-premier' : ''}></i>`);
      }
      lignes.push(`<div class="vie-ligne"${an % 10 === 0 ? ` data-age="${an}"` : ''}>${cases.join('')}</div>`);
    }
    vecues = Math.max(0, vecues - 1);   // la semaine en cours n'est pas encore vécue
    const duree = (n) => (n >= 730 ? `${Math.round(n / 365.25 * 10) / 10} ans` : n >= 56 ? `${Math.round(n / 7)} sem.` : `${n} j`);
    ecran.innerHTML = `
      <section class="gr-tuiles vie-tuiles">
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('suivi')}</span><h2>Vécues</h2><b>${vecues.toLocaleString('fr-FR')}</b><span>${Math.round(vecues / total * 100)} %</span></div>
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--wine)"><span class="gr-tuile-icone">${svg('cible')}</span><h2>Restantes</h2><b>${(total - vecues).toLocaleString('fr-FR')}</b><span>jusqu’à ${g.annees} ans</span></div>
      </section>
      <section class="gr-stat vie-carte">
        <div class="vie-tete"><h2>Ma vie en semaines</h2><button type="button" class="gr-rond" id="vie-ajouter" aria-label="Ajouter une période ou un évènement">${svg('plus')}</button><button type="button" class="gr-icone gr-icone-discrete" id="vie-annee" aria-label="Mon année jour par jour" title="Mon année">${svg('planning')}</button><button type="button" class="gr-icone gr-icone-discrete" id="vie-image" aria-label="Enregistrer en image" title="Enregistrer en image">${svg('exporter')}</button><button type="button" class="gr-icone gr-icone-discrete" id="vie-reglages" aria-label="Réglages de la grille">${svg('crayon')}</button></div>
        <div class="vie-types" role="group" aria-label="Colorier">${g.types.map((t) => `<button type="button" class="gr-puce" data-type="${t.id}" aria-pressed="${type === t.id}"><i class="cy-pastille" style="background:${t.teinte}"></i>${echapper(t.nom)}${parType.get(t.id) ? `<small>${duree(parType.get(t.id))}</small>` : ''}</button>`).join('')}
          <button type="button" class="gr-puce" data-type="evenement" aria-pressed="${type === 'evenement'}">${svg('epingle')}Évènement</button>
          <button type="button" class="gr-puce" data-type="effacer" aria-pressed="${type === 'effacer'}">${svg('corbeille')}<span class="sr">Effacer</span></button></div>
        <p class="vie-etat" id="vie-etat" role="status">${type === 'evenement' ? 'Touche la semaine de l’évènement' : type ? (premier ? `Depuis le ${dateCourte(premier)} : touche la dernière semaine` : 'Touche la première semaine') : ''}</p>
        <div class="vie-grille" id="vie-grille" aria-label="Une case par semaine, une ligne par année">${lignes.join('')}</div>
      </section>
      ${g.evenements.length ? `<section class="gr-stat"><h2 class="bt-titre">Évènements</h2><ul class="vie-periodes vie-evenements">${[...g.evenements].sort((a, b) => a.date.localeCompare(b.date)).map((x) => `<li><span class="vie-epingle">${svg('epingle')}</span><span><b>${echapper(x.nom)}</b> ${dateCourte(x.date)} · ${age(g.naissance, x.date)} ans</span><button type="button" class="gr-icone gr-icone-discrete" data-retirer-ev="${x.id}" aria-label="Retirer">${svg('fermer')}</button></li>`).join('')}</ul></section>` : ''}
      ${g.periodes.length ? `<section class="gr-stat"><h2 class="bt-titre">Périodes</h2><ul class="vie-periodes">${[...g.periodes].sort((a, b) => a.debut.localeCompare(b.debut)).map((p) => {
        const t = g.types.find((x) => x.id === p.type);
        return `<li><i class="cy-pastille" style="background:${t?.teinte ?? 'var(--trait)'}"></i><span><b>${echapper(t?.nom ?? '')}</b> ${dateCourte(p.debut)} → ${dateCourte(p.fin)}${p.jours ? ` · ${JOURS.filter(([n]) => p.jours.includes(n)).map(([, , c]) => c).join(' ')}` : ''}</span><button type="button" class="gr-icone gr-icone-discrete" data-retirer="${p.id}" aria-label="Retirer">${svg('fermer')}</button></li>`;
      }).join('')}</ul></section>` : ''}`;
  }

  async function toucher(debut) {
    if (!type) {
      const [an, s] = caseDe(g.naissance, debut), fin = finCase(g.naissance, an, s);
      const evs = g.evenements.filter((x) => debut <= x.date && x.date <= fin).map((x) => x.nom);
      const jours = [...joursParType(g.periodes, debut, fin)].map(([k, v]) => `${g.types.find((x) => x.id === k)?.nom ?? ''} ${v} j`);
      ecran.querySelector('#vie-etat').textContent = [`${dateCourte(debut)} · ${age(g.naissance, debut)} ans, semaine ${s + 1}`, ...jours, ...evs].join(' · '); return;
    }
    if (type === 'evenement') return ouvrirEvenement(svg, debut, g.naissance, async (x) => { g.evenements = [...g.evenements, x]; await garder(); dessiner(); });
    if (!premier) { premier = debut; return dessiner(); }
    const [a, b] = premier <= debut ? [premier, debut] : [debut, premier];
    const [an, s] = caseDe(g.naissance, b), fin = finCase(g.naissance, an, s);
    const avant = { periodes: g.periodes };
    if (type === 'effacer') {
      // retire la plage de toutes les périodes (coupe celles qui débordent)
      g.periodes = g.periodes.flatMap((p) => {
        if (p.fin < a || p.debut > fin) return [p];
        return [p.debut < a && { ...p, id: nouvelId(), fin: plus(a, -1) }, p.fin > fin && { ...p, id: nouvelId(), debut: plus(fin, 1) }].filter(Boolean);
      });
    } else g.periodes = [...g.periodes, { id: nouvelId(), type, debut: a, fin }];
    premier = null; await garderAnnulable(type === 'effacer' ? 'Semaines effacées' : 'Semaines coloriées', avant);
  }

  ecran.addEventListener('submit', async (e) => {
    if (e.target.id !== 'vie-depart') return;
    e.preventDefault(); g = { ...g, naissance: e.target.naissance.value }; await garder(); dessiner();
  });
  ecran.addEventListener('click', async (e) => {
    const c = e.target.closest('.vie-grille i[data-d]'); if (c) return toucher(c.dataset.d);
    const t = e.target.closest('[data-type]'); if (t) { type = type === t.dataset.type ? null : t.dataset.type; premier = null; return dessiner(); }
    const re = e.target.closest('[data-retirer-ev]'); if (re) { const avant = { evenements: g.evenements }; g.evenements = g.evenements.filter((x) => x.id !== re.dataset.retirerEv); return garderAnnulable('Évènement retiré', avant); }
    const r = e.target.closest('[data-retirer]'); if (r) { const avant = { periodes: g.periodes }; g.periodes = g.periodes.filter((p) => p.id !== r.dataset.retirer); return garderAnnulable('Période retirée', avant); }
    if (e.target.closest('#vie-ajouter')) return ouvrirAjout(svg, g, async ({ periodes, evenement }) => {
      if (evenement) g.evenements = [...g.evenements, evenement]; else g.periodes = [...g.periodes, ...periodes];
      await garder(); dessiner();
    });
    if (e.target.closest('#vie-annee')) return ouvrirAnnee(svg, g);
    if (e.target.closest('#vie-image')) return enImage(ecran.querySelector('#vie-grille'));
    if (e.target.closest('#vie-reglages')) ouvrirReglages(svg, g, async (n) => { const avant = g; g = n; if (n.types.length < avant.types.length) return garderAnnulable('Type retiré', { types: avant.types, periodes: avant.periodes }); await garder(); dessiner(); });
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); g = await lireGrille(); dessiner(); };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}

// Une année, jour par jour : une ligne par mois, un carré par jour, dans la couleur de son type.
const MOIS_COURTS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
export function joursDeLAnnee(g, an) {
  return Array.from({ length: 12 }, (_, m) => Array.from({ length: new Date(an, m + 1, 0).getDate() }, (_, j) => { const d = `${an}-${String(m + 1).padStart(2, '0')}-${String(j + 1).padStart(2, '0')}`; return { d, type: majoritaire(joursParType(g.periodes, d, d)), ev: g.evenements.filter((x) => x.date === d).map((x) => x.nom) }; }));
}
function ouvrirAnnee(svg, g) {
  const auj = aujourdhui(), a0 = Number(g.naissance.slice(0, 4)), teintes = new Map(g.types.map((t) => [t.id, t.teinte])); let an = Number(auj.slice(0, 4));
  const d = preparerFenetre('vie-dlg-annee'); d.setAttribute('aria-labelledby', 'vie-titre-annee');
  const dessiner = () => {
    const mois = joursDeLAnnee(g, an), evs = mois.flat().filter((x) => x.ev.length), n = new Map(); for (const x of mois.flat()) if (x.type && x.d <= auj) n.set(x.type, (n.get(x.type) ?? 0) + 1);
    d.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="vie-titre-annee">${an}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete an-avant" data-an="-1" aria-label="Année précédente" ${an > a0 ? '' : 'disabled'}>${svg('monter')}</button><button type="button" class="gr-icone gr-icone-discrete an-apres" data-an="1" aria-label="Année suivante" ${an < a0 + g.annees ? '' : 'disabled'}>${svg('monter')}</button><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="vie-an" role="img" aria-label="${an}, jour par jour">${mois.map((l, m) => `<b>${MOIS_COURTS[m]}</b><div>${l.map((x) => `<i data-j="${x.d}"${x.d < auj ? ' data-e="vecue"' : x.d === auj ? ' data-e="maintenant"' : ''}${x.ev.length ? ' data-ev' : ''}${x.type ? ` style="--c:${teintes.get(x.type)}"` : ''}></i>`).join('')}</div>`).join('')}</div>
      ${n.size ? `<ul class="pf-legende">${[...n].sort((x, y) => y[1] - x[1]).map(([k, v]) => `<li><i class="gr-pastille" style="--c:${teintes.get(k)}"></i>${echapper(g.types.find((t) => t.id === k)?.nom ?? '')} <small>${v} j</small></li>`).join('')}</ul>` : ''}
      ${evs.length ? `<ul class="ca-dates">${evs.map((x) => `<li><time datetime="${x.d}"><b>${Number(x.d.slice(8))}</b>${new Date(x.d + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' })}</time><span><b>${echapper(x.ev.join(', '))}</b></span></li>`).join('')}</ul>` : ''}</div>`;
  };
  d.onclick = (e) => { const b = e.target.closest('[data-an]'); if (b) { an += Number(b.dataset.an); dessiner(); d.querySelector(`[data-an="${b.dataset.an}"]:not(:disabled)`)?.focus(); } };
  dessiner(); d.showModal();
}
// La grille en image PNG, telle qu'elle est à l'écran (mêmes couleurs), prête à imprimer ou à garder
async function enImage(grille) {
  const lignes = [...grille.querySelectorAll('.vie-ligne')], C = 20, E = 4, M = 60, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = M * 2 + 52 * (C + E); c.height = M * 2 + lignes.length * (C + E);
  const fond = getComputedStyle(document.querySelector('#sphere')).backgroundColor, encre = getComputedStyle(grille).color;
  x.fillStyle = /rgba\(.*, 0\)/.test(fond) ? (getComputedStyle(document.documentElement).getPropertyValue('--sp-page').trim() || '#FFFFFF') : fond; x.fillRect(0, 0, c.width, c.height);
  x.font = '600 18px sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'right';
  lignes.forEach((l, i) => {
    if (l.dataset.age) { x.fillStyle = encre; x.fillText(l.dataset.age, M - 10, M + i * (C + E) + C / 2); }
    [...l.children].forEach((e, s) => { if (e.tagName !== 'I') return; const px = M + s * (C + E), py = M + i * (C + E); x.fillStyle = getComputedStyle(e).backgroundColor; x.beginPath(); x.roundRect(px, py, C, C, 4); x.fill(); if ('ev' in e.dataset) { x.strokeStyle = encre; x.lineWidth = 3; x.stroke(); } });
  });
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png')); (await import('../garde-robe/impression.js')).telecharger('ma-vie-en-semaines.png', blob, 'image/png');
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
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  };
  const lire = () => { types = types.map((t) => { const b = dlg.querySelector(`.vie-edit-type[data-id="${t.id}"]`); return b ? { ...t, nom: b.querySelector('.bt-edit-nom').value.trim() || t.nom, teinte: b.querySelector('.vie-teinte').value } : t; }); };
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
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  dlg.onsubmit = (e) => {
    e.preventDefault(); const f = dlg.querySelector('form'); const nom = f.nom.value.trim(); if (!nom) return;
    dlg.close(); apres({ id: nouvelId(), nom, date: f.date.value });
  };
  dlg.showModal(); dlg.querySelector('[name=nom]').focus();
}

// Ajouter par une fenêtre : un type de temps du … au …, certains jours, pendant N années ; ou un évènement
function ouvrirAjout(svg, g, apres) {
  const dlg = preparerFenetre('vie-dlg-ajout');
  dlg.setAttribute('aria-labelledby', 'vie-titre-ajout');
  const auj = aujourdhui();
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="vie-titre-ajout">Ajouter</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <fieldset class="gr-groupe"><legend>Quoi</legend><div class="gr-puces">${g.types.map((t, i) => `<label class="gr-puce"><input type="radio" name="quoi" value="${t.id}" ${i ? '' : 'checked'}><i class="cy-pastille" style="background:${t.teinte}"></i>${echapper(t.nom)}</label>`).join('')}
      <label class="gr-puce"><input type="radio" name="quoi" value="evenement">${svg('epingle')}Évènement</label></div></fieldset>
    <div class="vie-ajout-periode">
      <div class="gr-deux"><label class="gr-champ">Du<input type="date" name="du" min="${g.naissance}"></label><label class="gr-champ">Au<input type="date" name="au" min="${g.naissance}"></label></div>
      <fieldset class="gr-groupe"><legend>Jours</legend><div class="gr-puces vie-jours">${JOURS.map(([n, l, c]) => `<label class="gr-puce"><input type="checkbox" name="jours" value="${n}" checked><span aria-hidden="true">${l}</span><span class="sr">${c}</span></label>`).join('')}</div></fieldset>
      <label class="gr-champ">Pendant (années)<input type="number" name="fois" min="1" max="60" value="1" inputmode="numeric"></label>
    </div>
    <div class="vie-ajout-evenement" hidden>
      <label class="gr-champ">Quoi<input name="nom" autocomplete="off" placeholder="Permis, rencontre…"></label>
      <label class="gr-champ">Date<input type="date" name="date" value="${auj}" min="${g.naissance}"></label>
    </div>
    <p class="vie-erreur" role="alert"></p>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form');
  const evenement = () => f.quoi.value === 'evenement';
  dlg.onchange = (e) => {
    if (e.target.name === 'quoi') { dlg.querySelector('.vie-ajout-periode').hidden = evenement(); dlg.querySelector('.vie-ajout-evenement').hidden = !evenement(); }
    if (e.target.name === 'du' && (!f.au.value || f.au.value < f.du.value)) f.au.min = f.du.value;
  };
  dlg.onsubmit = (e) => {
    e.preventDefault();
    const erreur = (m) => { dlg.querySelector('.vie-erreur').textContent = m; if (f.du.value || f.au.value || f.nom.value.trim()) f.dataset.refus = '1'; };
    if (evenement()) {
      const nom = f.nom.value.trim(); if (!nom || !f.date.value) return erreur('Indique quoi et la date.');
      dlg.close(); return apres({ evenement: { id: nouvelId(), nom, date: f.date.value } });
    }
    const du = f.du.value, au = f.au.value, fois = Math.max(1, Math.min(60, Number(f.fois.value) || 1));
    const jours = [...f.querySelectorAll('[name=jours]:checked')].map((x) => Number(x.value));
    if (!du || !au || au < du) return erreur('Indique le début et la fin (la fin après le début).');
    if (!jours.length) return erreur('Choisis au moins un jour.');
    const periodes = Array.from({ length: fois }, (_, k) => ({ id: nouvelId(), type: f.quoi.value, debut: decaler(du, k), fin: decaler(au, k), ...(jours.length < 7 && { jours }) }));
    dlg.close(); apres({ periodes });
  };
  dlg.showModal();
}
