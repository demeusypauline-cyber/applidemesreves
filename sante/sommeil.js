// Santé › Sommeil : les heures dormies la nuit passée et ma forme du jour (fatigue), une fiche par jour (id « sante-AAAA-MM-JJ », nature « sante-jour » ; l'humeur est à part, onglet Humeur, dans la même fiche).
// Les stats comparent la forme selon la durée de la nuit, pour repérer ma dose idéale. Ce sont mes propres jours, pas un avis médical.
// Rangé avec les objets de la garde-robe : synchronisation Drive et sauvegarde communes. Rien n'est envoyé ailleurs.
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';
import { preparerFenetre } from '../garde-robe/commun.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

// Horaires : coucher et lever, réglés par jour de la semaine dans Paramètres › Sommeil (23 h / 7 h tant que je n'ai rien réglé).
// Les raccourcis coucher et lever de l'accueil notent l'heure réelle ; sinon l'heure par défaut du jour sert à calculer la nuit.
export const JOURS_SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const HORAIRES_DEFAUT = { coucher: Array(7).fill('23:00'), lever: Array(7).fill('07:00') };
export const jourSem = (date) => (new Date(date + 'T12:00:00').getDay() + 6) % 7;   // 0 = lundi
const decaler = (date, n) => iso(new Date(new Date(date + 'T12:00:00').getTime() + n * 864e5));
export const heure = (d = new Date()) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
// durée de la nuit en heures (arrondie au dixième), de l'heure de coucher à l'heure de lever, même après minuit
export function duree(coucher, lever) {
  if (!coucher || !lever) return null;
  const m = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const min = (m(lever) - m(coucher) + 1440) % 1440;
  return Math.round((min / 60) * 10) / 10;
}
// la nuit est rangée dans la fiche du jour où je me lève : couchée à partir de midi = fiche de demain
export const jourDeLaNuit = (date, h) => (Number(h.slice(0, 2)) >= 12 ? decaler(date, 1) : date);
export async function lireHoraires() {
  const o = (await tousLesObjets()).find((x) => x.id === 'sante-horaires' && !x.supprime);
  return { coucher: o?.coucher ?? HORAIRES_DEFAUT.coucher, lever: o?.lever ?? HORAIRES_DEFAUT.lever };
}
// heures par défaut pour la nuit qui finit le matin de « date » : coucher du soir d'avant, lever de ce matin
export const parDefaut = (horaires, date) => ({ coucher: horaires.coucher[jourSem(decaler(date, -1))], lever: horaires.lever[jourSem(date)] });

const SOLEIL = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>';
export const HUMEURS = ['Très mauvaise', 'Mauvaise', 'Moyenne', 'Bonne', 'Très bonne'];
export const FORMES = ['Épuisée', 'Fatiguée', 'Moyenne', 'En forme', 'Très en forme'];
const BOUCHES = ['M8 16.2 Q12 12 16 16.2', 'M8.5 15.6 Q12 13.4 15.5 15.6', 'M8.5 15 H15.5', 'M8.5 14 Q12 16.6 15.5 14', 'M8 13.4 Q12 18.4 16 13.4'];
export const visage = (n) => `<svg class="so-visage so-v${n}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.8v.01M15 9.8v.01"/><path d="${BOUCHES[n - 1]}"/></svg>`;

export const batterie = (n) => `<svg class="so-visage" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21 11v3"/>${[1, 2, 3, 4, 5].slice(0, n).map((i) => `<path d="M${3.2 + i * 2.7} 10.5v4"/>`).join('')}</svg>`;

export const TRANCHES = [{ nom: 'Moins de 6 h', min: 0, max: 6 }, { nom: '6 à 7 h', min: 6, max: 7 }, { nom: '7 à 8 h', min: 7, max: 8 }, { nom: '8 à 9 h', min: 8, max: 9 }, { nom: '9 h et plus', min: 9, max: 99 }];

// Forme moyenne selon la durée de la nuit. Une dose idéale n'est annoncée qu'avec assez de jours : 10 jours complets au total, 3 par tranche.
export function dose(jours) {
  const complets = jours.filter((j) => j.sommeil > 0 && j.forme >= 1);
  const parTranche = TRANCHES.map((t) => { const l = complets.filter((j) => j.sommeil >= t.min && j.sommeil < t.max); return { ...t, n: l.length, forme: moy(l.map((j) => j.forme)) }; });
  const fiables = parTranche.filter((t) => t.n >= 3);
  const ideale = complets.length >= 10 && fiables.length >= 2 ? fiables.reduce((a, b) => (b.forme > a.forme || (b.forme === a.forme && b.n > a.n) ? b : a)) : null;
  return { complets: complets.length, parTranche, ideale };
}

// une seule fois : l'humeur notée avant dans le Cycle (:) et :( ) passe ici
export async function reprendreHumeurs() {
  const tous = await tousLesObjets(), t = Date.now();
  if (tous.some((o) => o.id === 'sante-humeurs-reprises')) return;
  for (const c of tous.filter((o) => !o.supprime && o.nature === 'cycle' && o.humeur)) {
    if (tous.some((o) => o.id === 'sante-' + c.date)) continue;
    await enregistrerObjet({ id: 'sante-' + c.date, nature: 'sante-jour', date: c.date, sommeil: null, humeur: c.humeur === 'bonne' ? 4 : 2, cree: t, modifie: t });
  }
  await enregistrerObjet({ id: 'sante-humeurs-reprises', nature: 'sante-reglage', cree: t, modifie: t });
}

// Une nuit est indexée par son jour de réveil, quelle que soit la date civile du coucher.
export const idNuit = (date) => 'sante-' + date;
export async function lireNuits() { return (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'sante-jour'); }
export async function enregistrerHeureSommeil(champ, instant = new Date()) {
  if (champ !== 'coucher' && champ !== 'lever') throw new Error('Heure inconnue.');
  const t = instant.getTime(), h = heure(instant), date = champ === 'coucher' ? jourDeLaNuit(iso(instant), h) : iso(instant);
  const ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, [champ]: h, [champ + 'Reel']: true, cree: ancien.cree ?? t, modifie: t };
  if (nuit.coucher && nuit.lever && ancien.sommeilAuto !== false) { nuit.sommeil = duree(nuit.coucher, nuit.lever); nuit.sommeilAuto = true; }
  await enregistrerObjet(nuit); return nuit;
}
export async function enregistrerForme(n, date = aujourdhui()) {
  const t = Date.now(), ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, forme: n, cree: ancien.cree ?? t, modifie: t };
  await enregistrerObjet(nuit); return nuit;
}
// Fenêtre « Ma forme aujourd'hui » : cinq batteries, sans texte (le nom reste en info-bulle)
export async function ouvrirForme(svg, apres) {
  const actuelle = (await lireNuits()).find((j) => j.date === aujourdhui())?.forme;
  const dlg = preparerFenetre('so-dlg-forme');
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div><div class="so-humeurs">${FORMES.map((h, i) => `<button type="button" class="so-humeur" data-forme="${i + 1}" title="${h}" aria-label="${h}"${actuelle === i + 1 ? ' aria-pressed="true"' : ''}>${batterie(i + 1)}</button>`).join('')}</div></div>`;
  dlg.querySelector('[data-fermer]').addEventListener('click', () => dlg.close());
  dlg.querySelectorAll('[data-forme]').forEach((b) => b.addEventListener('click', async () => { await enregistrerForme(Number(b.dataset.forme)); dlg.close(); if (apres) await apres(); }));
  dlg.showModal();
}
// Finalisation à 18 h : complète uniquement le lever manquant d'une nuit ayant un coucher.
export async function finaliserNuit(date = aujourdhui()) {
  const ancien = (await lireNuits()).find((j) => j.date === date);
  if (!ancien?.coucher || ancien.finalisee) return false;
  const horaires = await lireHoraires(), lever = ancien.lever && ancien.leverReel !== false ? ancien.lever : parDefaut(horaires, date).lever;
  const nuit = { ...ancien, lever, leverReel: !!ancien.leverReel, sommeil: ancien.sommeilAuto === false ? ancien.sommeil : duree(ancien.coucher, lever), sommeilAuto: ancien.sommeilAuto !== false, finalisee: true, modifie: Date.now() };
  await enregistrerObjet(nuit); return true;
}
// Toutes les nuits passées restées sans lever (jour sauté, appli non ouverte) sont terminées avec les heures par défaut.
export async function verifierFinalisationSommeil(instant = new Date()) {
  const jour = iso(instant), limite = instant.getHours() >= 18 ? jour : decaler(jour, -1);
  let fait = false;
  for (const n of (await lireNuits()).filter((j) => j.coucher && !j.finalisee && j.date <= limite).sort((a, b) => (a.date < b.date ? -1 : 1))) fait = (await finaliserNuit(n.date)) || fait;
  return fait;
}
export async function afficherSommeil(conteneur, svg) {
  const lire = lireNuits;
  await reprendreHumeurs();
  await verifierFinalisationSommeil();
  let date = aujourdhui();
  async function dessiner() {
    const tous = await lire();
    const jours = tous.filter((j) => j.sommeil || j.forme || j.coucher || j.lever).sort((a, b) => (a.date < b.date ? 1 : -1));
    const du = tous.find((j) => j.date === date) ?? {};
    const maintenant = new Date(), hh = heure(maintenant);
    const d = dose(jours);
    const depuis = (n) => jours.filter((j) => j.sommeil > 0 && j.date >= iso(new Date(Date.now() - n * 864e5)));
    const m7 = moy(depuis(7).map((j) => j.sommeil)), m30 = moy(depuis(30).map((j) => j.sommeil));
    const barres = d.parTranche.map((t) => `<li class="so-barre${d.ideale?.nom === t.nom ? ' so-ideale' : ''}"><span>${t.nom}</span><span class="so-piste"><i style="inline-size:${t.forme ? (t.forme / 5) * 100 : 0}%"></i></span><b>${t.forme ? fr(t.forme) + ' / 5' : '—'}</b><small>${t.n} jour${t.n > 1 ? 's' : ''}</small></li>`).join('');
    conteneur.innerHTML = `<div class="panneau so">
      <form class="gr-pile" id="so-form">
        <div class="gr-deux">
          <label class="gr-champ">Jour<input type="date" name="date" value="${date}" max="${aujourdhui()}"></label>
          <label class="gr-champ">Sommeil (heures)<input name="sommeil" inputmode="decimal" autocomplete="off" placeholder="7,5" value="${du.sommeil ?? ''}"></label>
        </div>
        <div class="gr-deux">
          <label class="gr-champ">Coucher<span class="so-champ-h"><input type="time" name="coucher" value="${du.coucher ?? ''}"><button type="button" class="gr-icone so-maintenant" data-maintenant="coucher" aria-label="Coucher : heure actuelle">${svg('lune')}</button></span></label>
          <label class="gr-champ">Lever<span class="so-champ-h"><input type="time" name="lever" value="${du.lever ?? ''}"><button type="button" class="gr-icone so-maintenant" data-maintenant="lever" aria-label="Lever : heure actuelle">${SOLEIL}</button></span></label>
        </div>
        <fieldset class="gr-groupe"><legend>Ma forme aujourd’hui</legend>
          <div class="so-humeurs">${FORMES.map((h, i) => `<label class="so-humeur" title="${h}"><input type="radio" name="forme" value="${i + 1}" ${du.forme === i + 1 ? 'checked' : ''}><span class="sr">${h}</span>${batterie(i + 1)}</label>`).join('')}</div>
        </fieldset>
        <div class="gr-actions"><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div>
      </form>
      <section class="gr-stat so-stats"><h2>Ma dose de sommeil</h2>
        <div class="so-moyennes"><span><b>${m7 ? fr(m7) + ' h' : '—'}</b> sur 7 jours</span><span><b>${m30 ? fr(m30) + ' h' : '—'}</b> sur 30 jours</span></div>
        <ul class="so-barres">${barres}</ul>
        <p class="so-phrase" id="so-phrase">${d.ideale ? `Tu es le plus en forme avec ${d.ideale.nom.toLowerCase()} de sommeil.` : `Encore ${Math.max(0, 10 - d.complets)} jour${10 - d.complets > 1 ? 's' : ''} avec sommeil et forme pour trouver ta dose.`}</p>
      </section>
      ${jours.length ? `<section class="gr-stat so-historique"><h2>Historique</h2><ul class="co-liste">${jours.map((j) => `<li><span class="so-h-date">${dateCourte(j.date)}</span><span class="so-h-info">${j.sommeil ? `<b>${fr(j.sommeil)} h</b>` : ''}${j.coucher || j.lever ? `<span class="so-h-heures">${j.coucher ?? '—'}→${j.lever ?? '—'}</span>` : ''}</span><button type="button" class="gr-icone" data-editer-nuit="${j.date}" aria-label="Modifier la nuit du ${dateCourte(j.date)}">${svg('crayon')}</button></li>`).join('')}</ul></section>` : ''}
    </div>`;
    const f = conteneur.querySelector('#so-form');
    conteneur.querySelectorAll('[data-editer-nuit]').forEach((b) => b.addEventListener('click', () => editerNuit(b.dataset.editerNuit)));
    async function editerNuit(dateInitiale) {
      const nuit = (await lire()).find((j) => j.date === dateInitiale); if (!nuit) return;
      const dlg = preparerFenetre('so-dlg-edition');
      dlg.innerHTML = `<form class="gr-form" id="so-edition"><div class="gr-entete"><h1>Modifier la nuit</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div><label class="gr-champ">Jour de réveil<input type="date" name="date" value="${nuit.date}" required></label><div class="gr-deux"><label class="gr-champ">Coucher<input type="time" name="coucher" value="${nuit.coucher ?? ''}"></label><label class="gr-champ">Lever<input type="time" name="lever" value="${nuit.lever ?? ''}"></label></div><label class="gr-champ">Durée (heures)<input name="sommeil" inputmode="decimal" value="${nuit.sommeil ?? ''}"></label><p class="gr-message" id="so-erreur"></p><div class="gr-actions"><button type="button" class="gr-pilule gr-danger" id="so-supprimer">Supprimer</button><span></span><button type="button" class="gr-pilule" id="so-sauver">Enregistrer</button></div></form>`;
      const ef = dlg.querySelector('#so-edition');
      dlg.querySelector('[data-fermer]').addEventListener('click', () => dlg.close());
      dlg.querySelector('#so-supprimer').addEventListener('click', async () => { await supprimerObjet(idNuit(dateInitiale)); dlg.close(); await dessiner(); });
      dlg.querySelector('#so-sauver').addEventListener('click', async () => {
        const nouvelleDate = ef.date.value, coucher = ef.coucher.value || null, lever = ef.lever.value || null, raw = ef.sommeil.value.trim(), n = Number(raw.replace(',', '.'));
        const sommeil = raw && Number.isFinite(n) && n > 0 && n <= 24 ? n : (coucher && lever ? duree(coucher, lever) : null);
        const conflit = (await lire()).find((j) => j.date === nouvelleDate && nouvelleDate !== dateInitiale);
        if (conflit) { dlg.querySelector('#so-erreur').textContent = 'Une nuit existe déjà à cette date. Aucune entrée n’a été écrasée.'; return; }
        const t = Date.now(), calculee = coucher && lever ? duree(coucher, lever) : null;
        const modifiee = { ...nuit, id: idNuit(nouvelleDate), nature: 'sante-jour', date: nouvelleDate, coucher, lever, sommeil, coucherReel: coucher ? nuit.coucherReel ?? true : false, leverReel: lever ? nuit.leverReel ?? true : false, sommeilAuto: !raw || Number.isFinite(n) && n === calculee, finalisee: false, modifie: t };
        if (nouvelleDate !== dateInitiale) await supprimerObjet(idNuit(dateInitiale));
        await enregistrerObjet(modifiee); date = nouvelleDate; dlg.close(); await dessiner();
      });
      dlg.showModal();
    }
    const majDuree = () => { const d = duree(f.coucher.value, f.lever.value); if (d) f.sommeil.value = String(d).replace('.', ','); };
    f.querySelectorAll('[data-maintenant]').forEach((b) => b.addEventListener('click', () => { f[b.dataset.maintenant].value = heure(new Date()); majDuree(); }));
    async function enregistrerChampForm(champ) {
      const t = Date.now(), anciens = await lire(), ancien = anciens.find((j) => j.date === date) ?? {};
      const valeur = f[champ].value || null, nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, [champ]: valeur, [champ + 'Reel']: !!valeur, cree: ancien.cree ?? t, modifie: t };
      if (nuit.coucher && nuit.lever && ancien.sommeilAuto !== false) { nuit.sommeil = duree(nuit.coucher, nuit.lever); nuit.sommeilAuto = true; }
      await enregistrerObjet(nuit); await dessiner();
    }
    f.coucher.addEventListener('change', async () => { majDuree(); await enregistrerChampForm('coucher'); });
    f.lever.addEventListener('change', async () => { majDuree(); await enregistrerChampForm('lever'); });
    f.date.addEventListener('change', () => { date = f.date.value || aujourdhui(); dessiner(); });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const h = Number(String(f.sommeil.value).replace(',', '.')), sommeil = f.sommeil.value !== '' && h > 0 && h <= 24 ? h : null;
      const forme = Number(f.forme.value) || null, t = Date.now();
      const coucher = f.coucher.value || null, lever = f.lever.value || null;
      if (!sommeil && !forme && !coucher && !lever) return;
      await enregistrerObjet({ ...du, id: 'sante-' + date, nature: 'sante-jour', date, sommeil, forme, coucher, lever, coucherReel: coucher ? (coucher === du.coucher ? du.coucherReel ?? false : true) : false, leverReel: lever ? (lever === du.lever ? du.leverReel ?? false : true) : false,
        sommeilAuto: !!sommeil && sommeil === duree(coucher, lever), cree: du.cree ?? t, modifie: t });
      dessiner();
    });
  }
  await dessiner();
}

// Paramètres › Sommeil : heure de coucher et de lever par défaut, pour chaque jour de la semaine
export async function afficherReglagesSommeil(conteneur, svg) {
  const h = await lireHoraires();
  conteneur.innerHTML = `<div class="panneau so so-reglages"><form class="gr-pile" id="so-horaires">
    <div class="so-ligne-h so-entete-h"><span></span><span>${svg('lune')}<span class="sr">Coucher</span></span><span>${SOLEIL}<span class="sr">Lever</span></span></div>
    ${JOURS_SEMAINE.map((j, i) => `<div class="so-ligne-h"><b>${j}</b>
      <input type="time" name="coucher${i}" value="${h.coucher[i]}" aria-label="Coucher le ${j} soir"><input type="time" name="lever${i}" value="${h.lever[i]}" aria-label="Lever le ${j} matin"></div>`).join('')}
    <div class="gr-actions"><span></span><button type="button" class="gr-pilule gr-pilule-claire" id="so-pareil">Même heure toute la semaine</button></div></form></div>`;
  const f = conteneur.querySelector('#so-horaires');
  const sauver = async () => {
    const t = Date.now(), ancien = (await tousLesObjets()).find((o) => o.id === 'sante-horaires');
    const lire7 = (n) => Array.from({ length: 7 }, (_, i) => f[n + i].value || HORAIRES_DEFAUT[n][i]);
    await enregistrerObjet({ id: 'sante-horaires', nature: 'sante-reglage', coucher: lire7('coucher'), lever: lire7('lever'), cree: ancien?.cree ?? t, modifie: t });
  };
  f.addEventListener('change', sauver);
  f.querySelector('#so-pareil').addEventListener('click', async () => { for (let i = 1; i < 7; i++) { f['coucher' + i].value = f.coucher0.value; f['lever' + i].value = f.lever0.value; } await sauver(); });
}
