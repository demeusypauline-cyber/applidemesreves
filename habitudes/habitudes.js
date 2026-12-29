// Sphère Habitudes : cocher ses petites actions du jour, voir sa régularité (séries) et ses stats.
// Données (natures rangées avec les objets de la garde-robe : synchro Drive et sauvegarde communes) :
//   « habitude »      : id, nom, moment (matin | journee | soir), cible (1 = case à cocher, plus = compteur), repos (jours de la semaine 0 = dimanche), debut (AAAA-MM-JJ)
//     auto (facultatif) : d'où elle se coche toute seule (sport | routine | journal | reviser | coucher), avant (heure du coucher à tenir)
//   « habitude-jour » : id « hab-AAAA-MM-JJ », date, faits { idHabitude: nombre }
import { echapper, preparerFenetre, supprimerAnnulable, suivreSynchro } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';
import { SOURCES, joursComplets } from './auto.js';

export const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
export const decaler = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
const MOMENTS = [['matin', 'Matin'], ['journee', 'Journée'], ['soir', 'Soir']];
const JOURS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// ---------- calculs (purs : testés avec des données inventées) ----------
export const cible = (h) => Math.max(1, Number(h.cible) || 1);
export const estFait = (h, jours, d) => (jours.get(d)?.[h.id] ?? 0) >= cible(h);
export const estRepos = (h, d) => (h.repos ?? []).includes(new Date(d + 'T12:00:00').getDay());
// Série en cours : jours faits d'affilée, un jour de repos prévu ne la casse pas, la journée d'aujourd'hui ne la casse pas tant qu'elle n'est pas finie.
export function serieEnCours(h, jours, auj) {
  let d = estFait(h, jours, auj) ? auj : decaler(auj, -1), n = 0;
  while (d >= (h.debut ?? auj)) {
    if (estFait(h, jours, d)) n++; else if (!estRepos(h, d)) break;
    d = decaler(d, -1);
  }
  return n;
}
export function record(h, jours, auj) {
  let run = 0, max = 0;
  for (let d = h.debut ?? auj; d <= auj; d = decaler(d, 1)) {
    if (estFait(h, jours, d)) { run++; max = Math.max(max, run); } else if (!estRepos(h, d) && d !== auj) run = 0;
  }
  return max;
}
// Taux de réussite d'une semaine (lundi à dimanche contenant « lundi ») : jours faits / jours attendus (hors repos, jusqu'à aujourd'hui).
export function tauxSemaine(habitudes, jours, lundi, auj) {
  let faits = 0, attendus = 0;
  for (const h of habitudes) for (let i = 0; i < 7; i++) {
    const d = decaler(lundi, i);
    if (d > auj || d < (h.debut ?? d) || estRepos(h, d)) continue;
    attendus++; if (estFait(h, jours, d)) faits++;
  }
  return attendus ? faits / attendus : null;
}
// Combien d'habitudes cochées à chaque heure de la journée (les heures gardées au moment où je coche)
export function heuresDe(objets) {
  const l = Array(24).fill(0); for (const o of objets) if (o.nature === 'habitude-jour' && !o.supprime) for (const h of Object.values(o.heures ?? {})) if (h >= 0 && h < 24) l[h]++;
  return l;
}
export const lundiDe = (d) => { const j = new Date(d + 'T12:00:00').getDay(); return decaler(d, -((j + 6) % 7)); };

// ---------- accès ----------
async function charger() {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime);
  const habitudes = tous.filter((o) => o.nature === 'habitude').sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
  return { habitudes, jours: joursComplets(tous), heures: heuresDe(tous) };
}
async function ecrireFait(date, id, n) {
  const objets = (await tousLesObjets()).find((o) => o.id === 'hab-' + date && !o.supprime);
  const faits = { ...(objets?.faits ?? {}), [id]: n };
  const heures = { ...(objets?.heures ?? {}) }; if (n > 0 && date === aujourdhui()) heures[id] = new Date().getHours(); else if (!n) delete heures[id];   // pour connaître ma meilleure heure
  await enregistrerObjet({ ...(objets ?? { id: 'hab-' + date, nature: 'habitude-jour', date, cree: Date.now() }), faits, heures, modifie: Date.now() });
}

// ---------- Aujourd'hui ----------
export async function afficherHabitudesJour(conteneur, svg) {
  conteneur.innerHTML = '<div class="gr hb"><div id="hb-contenu"></div><button type="button" class="gr-plus" id="hb-ajouter" aria-label="Ajouter une habitude">' + svg('plus') + '</button></div>';
  const ecran = conteneur.querySelector('.hb');
  let etat = await charger();
  let auj = aujourdhui();   // le jour affiché : aujourd'hui, ou un jour passé si j'ai oublié de cocher
  function dessiner() {
    const { jours } = etat, ce = aujourdhui(), premier = etat.habitudes.map((h) => h.debut ?? ce).sort()[0] ?? ce, habitudes = etat.habitudes.filter((h) => auj === ce || (h.debut ?? auj) <= auj);
    if (!habitudes.length) { ecran.querySelector('#hb-contenu').innerHTML = `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Ma première habitude</span></button></div>`; return; }
    const attendues = habitudes.filter((h) => !estRepos(h, auj) || estFait(h, jours, auj)), faites = attendues.filter((h) => estFait(h, jours, auj)).length;   // un jour de repos ne compte pas
    const nomJour = auj === ce ? 'Aujourd’hui' : auj === decaler(ce, -1) ? 'Hier' : new Date(auj + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const groupes = MOMENTS.map(([id, nom]) => [nom, habitudes.filter((h) => (h.moment ?? 'journee') === id)]).filter(([, l]) => l.length);
    ecran.querySelector('#hb-contenu').innerHTML = (premier < ce ? `<div class="bt-jour"><button type="button" class="gr-icone gr-icone-discrete" data-decaler="-1" aria-label="Jour précédent"${auj > premier ? '' : ' disabled'}>${svg('monter')}</button><h1>${nomJour}</h1><button type="button" class="gr-icone gr-icone-discrete" data-decaler="1" aria-label="Jour suivant"${auj < ce ? '' : ' disabled'}>${svg('monter')}</button></div>` : '')
      + `<p class="hb-bilan" aria-live="polite"><b>${faites}</b> sur ${attendues.length}${premier < ce ? '' : ' aujourd’hui'}</p>`
      + groupes.map(([nom, liste]) => `<section class="hb-groupe"><h2>${nom}</h2><ul class="hb-liste">${liste.map((h) => {
        const n = jours.get(auj)?.[h.id] ?? 0, fait = n >= cible(h), s = serieEnCours(h, jours, auj);
        return `<li class="hb-ligne${fait ? ' hb-fait' : estRepos(h, auj) ? ' hb-jour-repos' : ''}"><button type="button" class="hb-coche" data-coche="${h.id}" aria-pressed="${fait}" aria-label="${echapper(h.nom)}${cible(h) > 1 ? ` : ${n} sur ${cible(h)}` : ''}">${fait ? svg('coche') : cible(h) > 1 ? `<span>${n}</span>` : ''}</button>
          <span class="hb-nom">${echapper(h.nom)}${cible(h) > 1 ? `<small>${n} / ${cible(h)}</small>` : ''}</span>
          ${s ? `<span class="hb-serie" title="Série en cours">${svg('flamme')}${s}</span>` : ''}
          <button type="button" class="gr-icone gr-icone-discrete" data-modifier="${h.id}" aria-label="Modifier ${echapper(h.nom)}">${svg('crayon')}</button></li>`;
      }).join('')}</ul></section>`).join('');
  }
  const recharger = async () => { if (!ecran.isConnected) return; etat = await charger(); dessiner(); };
  ecran.addEventListener('click', async (e) => {
    if (e.target.closest('#hb-ajouter, [data-ajouter]')) return ouvrirHabitude(svg, null, recharger);
    const m = e.target.closest('[data-modifier]'); if (m) return ouvrirHabitude(svg, etat.habitudes.find((x) => x.id === m.dataset.modifier), recharger);
    const dj = e.target.closest('[data-decaler]'); if (dj) { auj = decaler(auj, Number(dj.dataset.decaler)); return dessiner(); }
    const c = e.target.closest('[data-coche]'); if (!c) return;
    const h = etat.habitudes.find((x) => x.id === c.dataset.coche), n = etat.jours.get(auj)?.[h.id] ?? 0;
    const suivant = n >= cible(h) ? 0 : n + 1;   // au bout de la cible, un toucher de plus remet à zéro
    etat.jours.set(auj, { ...(etat.jours.get(auj) ?? {}), [h.id]: suivant });
    dessiner(); if (suivant >= cible(h) && navigator.vibrate) navigator.vibrate(15);
    await ecrireFait(auj, h.id, suivant);
  });
  dessiner(); suivreSynchro(conteneur, recharger);
}

function ouvrirHabitude(svg, habitude, apres) {
  const dlg = preparerFenetre('hb-dlg');
  const h = habitude ?? { id: nouvelId(), nature: 'habitude', nom: '', moment: 'journee', cible: 1, repos: [], debut: aujourdhui(), cree: Date.now() };
  dlg.setAttribute('aria-labelledby', 'hb-titre');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="hb-titre">${habitude ? 'Habitude' : 'Nouvelle habitude'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(h.nom)}" placeholder="Boire de l’eau"></label>
    <fieldset class="gr-groupe"><legend>Moment</legend><div class="gr-puces">${MOMENTS.map(([id, nom]) => `<label class="gr-puce"><input type="radio" name="moment" value="${id}"${(h.moment ?? 'journee') === id ? ' checked' : ''}><span>${nom}</span></label>`).join('')}</div></fieldset>
    <fieldset class="gr-groupe"><legend>Coché par</legend><div class="gr-puces">${SOURCES.map(([id, nom]) => `<label class="gr-puce"><input type="radio" name="auto" value="${id}"${(h.auto ?? '') === id ? ' checked' : ''}><span>${nom}</span></label>`).join('')}</div></fieldset>
    <label class="gr-champ" id="hb-avant">Au lit avant<input name="avant" type="time" value="${h.avant ?? '23:30'}"></label>
    <label class="gr-champ" id="hb-fois">Fois par jour<input name="cible" type="number" inputmode="numeric" min="1" max="20" step="1" value="${cible(h)}"></label>
    <fieldset class="gr-groupe"><legend>Jours de repos</legend><div class="gr-puces">${[1, 2, 3, 4, 5, 6, 0].map((j) => `<label class="gr-puce" title="${NOMS_JOURS[j]}"><input type="checkbox" name="repos" value="${j}"${(h.repos ?? []).includes(j) ? ' checked' : ''}><span>${JOURS[j]}</span></label>`).join('')}</div></fieldset>
    <div class="gr-actions">${habitude ? `<button type="button" class="gr-icone gr-icone-discrete" id="hb-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  const selonSource = () => { form.querySelector('#hb-avant').hidden = form.auto.value !== 'coucher'; form.querySelector('#hb-fois').hidden = !!form.auto.value; };
  form.addEventListener('change', selonSource); selonSource();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = form.nom.value.trim(); if (!nom) return;
    const repos = [...form.querySelectorAll('[name=repos]:checked')].map((x) => Number(x.value));
    await enregistrerObjet({ ...h, nom, moment: form.moment.value, cible: form.auto.value ? 1 : Math.min(20, Math.max(1, Number(form.cible.value) || 1)), auto: form.auto.value, avant: form.auto.value === 'coucher' ? form.avant.value || '23:30' : '', repos, modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.querySelector('#hb-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(h, h.nom, svg); apres(); });
  dlg.showModal();
}

// ---------- Séries ----------
export async function afficherHabitudesSeries(conteneur, svg) {
  suivreSynchro(conteneur, () => afficherHabitudesSeries(conteneur, svg));
  const { habitudes, jours } = await charger(), auj = aujourdhui();
  if (!habitudes.length) { conteneur.innerHTML = `<div class="gr hb"><div class="gr-vide"><a class="gr-pilule" href="#/habitudes/aujourdhui">${svg('plus')}<span>Ma première habitude</span></a></div></div>`; return; }
  const lundi = lundiDe(auj), debut = decaler(lundi, -11 * 7);
  const cases = (h) => {
    let s = '';
    for (let i = 0; i < 12 * 7; i++) {
      const d = decaler(debut, i), etat = d > auj ? 'futur' : estFait(h, jours, d) ? 'fait' : estRepos(h, d) ? 'repos' : 'vide';
      s += `<i class="hb-case hb-${etat}" title="${d}"></i>`;
    }
    return s;
  };
  conteneur.innerHTML = `<div class="gr hb"><ul class="hb-series">${habitudes.map((h) => `<li class="hb-carte"><h2>${echapper(h.nom)}</h2>
    <p class="hb-chiffres"><span>${svg('flamme')}<b>${serieEnCours(h, jours, auj)}</b> en cours</span><span><b>${record(h, jours, auj)}</b> record</span></p>
    <div class="hb-annee" role="img" aria-label="12 dernières semaines">${cases(h)}</div></li>`).join('')}</ul></div>`;
}

// ---------- Stats ----------
// Réussite selon le jour de la semaine (lundi = 0) sur les n dernières semaines : jours faits / jours attendus (hors repos, depuis le début de l'habitude)
export function tauxParJour(habitudes, jours, auj, n = 12) {
  const faits = Array(7).fill(0), attendus = Array(7).fill(0);
  for (const h of habitudes) for (let i = 0; i < n * 7; i++) {
    const d = decaler(auj, -i);
    if (d < (h.debut ?? d) || estRepos(h, d) || (d === auj && !estFait(h, jours, d))) continue;
    const k = (new Date(d + 'T12:00:00').getDay() + 6) % 7;
    attendus[k]++; if (estFait(h, jours, d)) faits[k]++;
  }
  return attendus.map((a, k) => (a ? faits[k] / a : null));
}
export async function afficherHabitudesStats(conteneur, svg) {
  suivreSynchro(conteneur, () => afficherHabitudesStats(conteneur, svg));
  const { habitudes, jours, heures } = await charger(), auj = aujourdhui();
  if (!habitudes.length) { conteneur.innerHTML = `<div class="gr hb"><div class="gr-vide"><a class="gr-pilule" href="#/habitudes/aujourdhui">${svg('plus')}<span>Ma première habitude</span></a></div></div>`; return; }
  const semaines = [];
  for (let i = 7; i >= 0; i--) { const l = decaler(lundiDe(auj), -7 * i); semaines.push([l, tauxSemaine(habitudes, jours, l, auj)]); }
  conteneur.innerHTML = `<div class="gr hb"><h2 class="hb-titre-graphe">Réussite par semaine</h2>
    <div class="hb-barres" role="img" aria-label="Taux de réussite des 8 dernières semaines">${semaines.map(([l, t]) => `<div class="hb-barre"><span class="hb-valeur">${t == null ? '' : Math.round(t * 100) + ' %'}</span><span class="hb-piste"><span class="hb-rempli" style="block-size:${t == null ? 0 : Math.round(t * 100)}%"></span></span><small>${new Date(l + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small></div>`).join('')}</div>
    <h2 class="hb-titre-graphe">${svg('jour')}<span class="sr">Réussite selon le jour de la semaine</span></h2>
    <div class="hb-barres" role="img" aria-label="Réussite selon le jour de la semaine">${(() => { const t = tauxParJour(habitudes, jours, auj), connus = t.filter((x) => x !== null), faible = connus.length > 1 ? t.indexOf(Math.min(...connus)) : -1; return t.map((x, k) => `<div class="hb-barre${k === faible ? ' hb-faible' : ''}"><span class="hb-valeur">${x == null ? '' : Math.round(x * 100) + ' %'}</span><span class="hb-piste"><span class="hb-rempli" style="block-size:${x == null ? 0 : Math.round(x * 100)}%"></span></span><small>${['L', 'M', 'M', 'J', 'V', 'S', 'D'][k]}</small></div>`).join(''); })()}</div>${(() => { const n = heures.reduce((x, y) => x + y, 0); if (n < 5) return ''; const max = Math.max(...heures), k = heures.indexOf(max), a = heures.findIndex(Boolean), z = 23 - [...heures].reverse().findIndex(Boolean);   // l'heure à laquelle je coche le plus
      return `<h2 class="hb-titre-graphe">${svg('reveil')}<span>${k} h</span><span class="sr">, ma meilleure heure</span></h2><div class="hb-barres hb-heures" role="img" aria-label="Habitudes cochées par heure, surtout à ${k} heures">${heures.slice(a, z + 1).map((x, i) => `<div class="hb-barre${a + i === k ? ' hb-forte' : ''}"><span class="hb-valeur">${x || ''}</span><span class="hb-piste"><span class="hb-rempli" style="block-size:${Math.round(x / max * 100)}%"></span></span><small>${(a + i) % (z - a > 9 ? 3 : 1) ? '' : a + i}</small></div>`).join('')}</div>`; })()}</div>`;
}
