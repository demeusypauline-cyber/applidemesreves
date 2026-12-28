// Sphère Sport : mes sports et mon activité, puis une page par sport.
// Badminton (nature « seance ») et Calisthénie (« exo-sport ») ont leur espace ; un sport ajouté (« sport-perso ») a ses séances (« seance-sport » : sport, date, duree, intensite de 1 à 5, note).
// L'adresse dit où je suis (#/sport/sports/<sport>) : le retour du téléphone et la flèche ramènent à la liste.
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';
import { champIntensite, INTENSITES } from './seance.js';

const FIXES = [{ id: 'sport-badminton', nom: 'Badminton', icone: 'badminton' }, { id: 'sport-calisthenie', nom: 'Calisthénie', icone: 'gym' }];
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const plus = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
export const lundi = (d) => plus(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
const jour = (d) => { const t = new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const duree = (m) => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const quand = (d, auj) => { const n = Math.round((new Date(auj + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5); return n <= 0 ? 'Aujourd’hui' : n === 1 ? 'Hier' : n < 7 ? `Il y a ${n} jours` : new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(d.slice(0, 4) === auj.slice(0, 4) ? {} : { year: 'numeric' }) }); };

// Les jours où j'ai bougé, par sport : Map(sport → Set des dates)
export function joursParSport(objets) {
  const m = new Map(), noter = (s, d) => { if (!d) return; if (!m.has(s)) m.set(s, new Set()); m.get(s).add(d); };
  for (const o of objets) {
    if (o.supprime) continue;
    if (o.nature === 'seance') noter('sport-badminton', o.date);
    else if (o.nature === 'exo-sport') (o.essais ?? []).forEach((e) => noter('sport-calisthenie', e.date));
    else if (o.nature === 'seance-sport') noter(o.sport, o.date);
  }
  return m;
}
// Jours de sport de chacune des n dernières semaines (la dernière est celle en cours)
export function parSemaine(dates, auj, n = 12) {
  const debut = plus(lundi(auj), -7 * (n - 1)), t = Array(n).fill(0);
  for (const d of dates) if (d >= debut && d <= auj) t[Math.floor(Math.round((new Date(d + 'T12:00:00') - new Date(debut + 'T12:00:00')) / 864e5) / 7)]++;
  return t;
}
// Semaines d'affilée avec du sport ; la semaine en cours ne casse rien tant qu'elle n'est pas finie
export function semainesDAffilee(dates, auj) {
  const vues = new Set([...dates].filter((d) => d <= auj).map(lundi)); let s = lundi(auj), n = 0;
  if (!vues.has(s)) s = plus(s, -7);
  while (vues.has(s)) { n++; s = plus(s, -7); }
  return n;
}

// Charge d'entraînement par semaine : durée × intensité. Une séance sans intensité compte comme modérée (2) ; sans durée, elle ne compte pas.
export function charge(objets, auj, n = 12) {
  const debut = plus(lundi(auj), -7 * (n - 1)), t = Array(n).fill(0);
  for (const o of objets) if (!o.supprime && ['seance-sport', 'seance'].includes(o.nature) && o.duree > 0 && o.date >= debut && o.date <= auj) t[Math.floor(Math.round((new Date(o.date + 'T12:00:00') - new Date(debut + 'T12:00:00')) / 864e5) / 7)] += o.duree * (o.intensite ?? 2);
  return t;
}
// La charge double par rapport à la moyenne des 4 semaines d'avant (il en faut au moins 2 avec du sport) : mieux vaut ralentir
export function surcharge(semaines) { const avant = semaines.slice(-5, -1), actives = avant.filter(Boolean); return actives.length >= 2 && semaines.at(-1) > 2 * (avant.reduce((a, b) => a + b, 0) / avant.length); }

const lireSport = () => { try { return decodeURIComponent(location.hash.split('/')[3] ?? ''); } catch { return ''; } };
export async function afficherSports(conteneur, svg) {
  let objets = [];
  const charger = async () => { objets = (await tousLesObjets()).filter((o) => !o.supprime); };
  const sports = () => [FIXES[0], ...objets.filter((o) => o.nature === 'sport-perso' && !FIXES.some((f) => f.id === o.id)).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0)), FIXES[1]];
  await charger();
  const titre = (t) => { const h = document.querySelector('#titre-sphere'); if (h && conteneur.isConnected) { h.textContent = t; h.classList.toggle('titre-long', t.length > 13); } };
  const auj = iso(new Date());

  function dessiner() {
    const actif = sports().find((s) => s.id === lireSport());
    titre(actif ? actif.nom : 'Sport');
    if (actif) return dessinerSport(actif);
    const parSport = joursParSport(objets), tous = new Set([...parSport.values()].flatMap((s) => [...s])), semaines = parSemaine(tous, auj), max = Math.max(1, ...semaines);
    const mois = [...tous].filter((d) => d.slice(0, 7) === auj.slice(0, 7) && d <= auj).length, suite = semainesDAffilee(tous, auj), charges = charge(objets, auj), maxC = Math.max(...charges);
    const barres = (titre, l, mx, mot, plus_ = '') => `<section class="sp-activite"><h2>${titre}${plus_}</h2><ol class="sp-semaines">${l.map((n, i) => `<li style="--h:${Math.round(n / mx * 100)}%"${i === 11 ? ' class="sp-courante"' : ''}><span class="sr">${n} ${mot}${n > 1 ? 's' : ''}</span><b aria-hidden="true">${n || ''}</b><i></i></li>`).join('')}</ol></section>`;
    conteneur.innerHTML = `<div class="gr sp sp-accueil">
      ${tous.size ? `<section class="gr-tuiles"><div class="gr-tuile gr-tuile-teinte" style="--t:var(--framboise)"><h2>Ce mois</h2><b>${mois}</b><span>jour${mois > 1 ? 's' : ''} de sport</span></div>
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><h2>D’affilée</h2><b>${suite}</b><span>semaine${suite > 1 ? 's' : ''}</span></div></section>` : ''}
      <div class="sp-sports">${sports().map((s) => { const d = [...(parSport.get(s.id) ?? [])].filter((x) => x <= auj).sort().at(-1); return `<button type="button" class="sp-sport-carte" data-sport="${echapper(s.id)}">
        <span class="sp-sport-icone">${svg(s.icone || 'sport')}</span><span class="sp-sport-texte"><b>${echapper(s.nom)}</b>${d ? `<small>${quand(d, auj)}</small>` : ''}</span></button>`; }).join('')}</div>
      ${tous.size ? barres('12 dernières semaines', semaines, max, 'jour') : ''}
      ${maxC ? barres('Charge', charges, maxC, 'point', surcharge(charges) ? `<i class="sp-surcharge" role="img" aria-label="Ma charge a doublé : je ralentis" title="Ma charge a doublé : je ralentis">${svg('attention')}</i>` : '') : ''}
      <button type="button" class="gr-plus" id="sp-ajouter-sport" aria-label="Ajouter un sport">${svg('plus')}</button></div>`;
  }

  function dessinerSport(s) {
    if (s.id === 'sport-calisthenie') {
      conteneur.innerHTML = '<div class="sp"><div id="sp-calisthenie"></div></div>';
      import('./calisthenie.js').then((m) => m.afficherCalisthenie(conteneur.querySelector('#sp-calisthenie'), svg));
      return;
    }
    if (s.id !== 'sport-badminton') return dessinerPerso(s);
    conteneur.innerHTML = `<div class="sp sp-badminton"><div class="choix gr-segments" role="group" aria-label="Rubriques badminton"><button type="button" data-vue="matchs">Matchs</button><button type="button" data-vue="classement">Classement</button></div><div id="sp-badminton-contenu"></div></div>`;
    let vue = 'matchs'; try { if (sessionStorage.getItem('reves-badminton-vue') === 'classement') vue = 'classement'; } catch { /* vue par défaut */ }
    const cible = conteneur.querySelector('#sp-badminton-contenu');
    const ouvrir = (v) => {
      try { sessionStorage.setItem('reves-badminton-vue', v); } catch { /* non gardé */ }
      conteneur.querySelectorAll('[data-vue]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.vue === v); });
      const cadre = document.createElement('div'); cadre.className = 'cadre-vue'; cible.replaceChildren(cadre);
      if (v === 'classement') import('./classement.js').then((m) => m.afficherClassement(cadre, svg));
      else import('./badminton.js').then((m) => m.afficherSport(cadre, svg, v));
    };
    conteneur.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => ouvrir(b.dataset.vue)));
    ouvrir(vue);
  }

  // Un sport ajouté : ses séances, par mois
  function dessinerPerso(s) {
    const l = objets.filter((o) => o.nature === 'seance-sport' && o.sport === s.id).sort((a, b) => b.date.localeCompare(a.date) || (b.cree ?? 0) - (a.cree ?? 0)), duMois = l.filter((x) => x.date.slice(0, 7) === auj.slice(0, 7)), mois = [...new Set(l.map((x) => x.date.slice(0, 7)))];
    conteneur.innerHTML = `<div class="gr sp">${l.length ? `<section class="gr-tuiles"><div class="gr-tuile gr-tuile-teinte" style="--t:var(--framboise)"><h2>Ce mois</h2><b>${duMois.length}</b><span>séance${duMois.length > 1 ? 's' : ''}</span></div>
      <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><h2>Temps</h2><b>${duree(duMois.reduce((t, x) => t + (x.duree ?? 0), 0)) || '0 h'}</b><span>ce mois</span></div></section>
      ${mois.map((m) => `<h2 class="sp-mois">${MOIS[m.slice(5) - 1]} ${m.slice(0, 4)}</h2><ul class="lo-cartes">${l.filter((x) => x.date.slice(0, 7) === m).map((x) => `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-seance="${x.id}"><span class="sp-sport-texte"><b>${jour(x.date)}</b><small>${echapper([duree(x.duree), x.intensite ? INTENSITES[x.intensite - 1] : '', x.note].filter(Boolean).join(' · '))}</small></span></button></li>`).join('')}</ul>`).join('')}`
      : `<div class="gr-vide">${svg(s.icone || 'sport')}<button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>Ma première séance</span></button></div>`}
      <button type="button" class="gr-icone gr-icone-discrete sp-enlever" id="sp-enlever" aria-label="Supprimer ${echapper(s.nom)}">${svg('corbeille')}</button>
      <button type="button" class="gr-plus" id="sp-ajouter-seance" aria-label="Nouvelle séance">${svg('plus')}</button></div>`;
  }
  function ouvrirSeance(s, seance = null) {
    const x = seance ?? { id: nouvelId(), nature: 'seance-sport', sport: s.id, date: auj, duree: objets.filter((o) => o.nature === 'seance-sport' && o.sport === s.id).sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0))[0]?.duree ?? 60, cree: Date.now() };   // la durée de la dernière fois
    const dlg = preparerFenetre('sp-dlg-perso');
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>${echapper(s.nom)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-deux"><label class="gr-champ">Date<input name="date" type="date" required max="${auj}" value="${x.date}"></label><label class="gr-champ">Durée (min)<input name="duree" type="number" min="0" max="999" inputmode="numeric" value="${x.duree ?? ''}"></label></div>
      ${champIntensite(x.intensite)}
      <label class="gr-champ">Note<textarea name="note" rows="3">${echapper(x.note ?? '')}</textarea></label>
      <div class="gr-actions">${seance ? `<button type="button" class="gr-icone gr-icone-discrete" data-supprimer aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    const f = dlg.querySelector('form');
    f.addEventListener('submit', async (e) => { e.preventDefault(); await enregistrerObjet({ ...x, date: f.date.value, duree: Number(f.duree.value) || null, intensite: Number(f.intensite.value) || null, note: f.note.value.trim(), modifie: Date.now() }); dlg.close(); await redessiner(); });
    f.querySelector('[data-supprimer]')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(x, 'Séance', svg); await redessiner(); });
    dlg.showModal();
  }
  function ouvrirAjout() {
    const dlg = preparerFenetre('sp-dlg-ajout-sport');
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>Ajouter un sport</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div><label class="gr-champ">Nom du sport<input name="nom" required maxlength="50" autocomplete="off" placeholder="Ex. Tennis"></label><div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    const f = dlg.querySelector('form'), bas = (t) => t.trim().toLocaleLowerCase('fr');
    f.nom.addEventListener('input', () => f.nom.setCustomValidity(sports().some((s) => bas(s.nom) === bas(f.nom.value)) ? 'Ce sport est déjà dans ta liste' : ''));
    f.addEventListener('submit', async (e) => { e.preventDefault(); const nom = f.nom.value.trim(); if (!nom) return; await enregistrerObjet({ id: nouvelId(), nature: 'sport-perso', nom, icone: 'sport', cree: Date.now(), modifie: Date.now() }); dlg.close(); await redessiner(); });
    dlg.showModal();
  }
  const redessiner = async () => { if (!conteneur.isConnected) return; await charger(); dessiner(); };
  const quitter = () => { history.replaceState(history.state, '', '#/sport/sports'); };

  conteneur.addEventListener('click', async (e) => {
    const carte = e.target.closest('[data-sport]'), actif = sports().find((s) => s.id === lireSport());
    if (carte) { history.pushState({ depuisListe: true }, '', `#/sport/sports/${encodeURIComponent(carte.dataset.sport)}`); window.scrollTo(0, 0); return dessiner(); }
    if (e.target.closest('#sp-ajouter-sport')) return ouvrirAjout();
    if (!actif || FIXES.some((f) => f.id === actif.id)) return;
    if (e.target.closest('#sp-ajouter-seance, [data-plus]')) return ouvrirSeance(actif);
    const x = e.target.closest('[data-seance]'); if (x) return ouvrirSeance(actif, objets.find((o) => o.id === x.dataset.seance));
    if (e.target.closest('#sp-enlever')) { quitter(); await supprimerAnnulable(actif, actif.nom, svg); await redessiner(); }
  });
  const synchro = () => { if (!conteneur.isConnected) return window.removeEventListener('gr-synchronise', synchro); if (!document.querySelector('dialog[open]') && !FIXES.some((f) => f.id === lireSport())) redessiner(); };
  window.addEventListener('gr-synchronise', synchro);
  dessiner();
}
