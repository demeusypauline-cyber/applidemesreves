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
// Siestes d'un même jour : [{coucher, lever}] ; leur durée s'ajoute à la nuit, sans changer les horaires de la nuit.
export const dureeSiestes = (siestes) => Math.round((siestes ?? []).reduce((t, x) => t + (duree(x.coucher, x.lever) ?? 0), 0) * 10) / 10;
const ligneSieste = (x, i) => `<div class="gr-deux so-sieste"><label class="gr-champ">Début<input type="time" name="s-coucher-${i}" value="${x.coucher ?? ''}"></label><label class="gr-champ">Fin<input type="time" name="s-lever-${i}" value="${x.lever ?? ''}"></label></div>`;
// durée de la nuit en heures (arrondie au dixième), de l'heure de coucher à l'heure de lever, même après minuit
export function duree(coucher, lever) {
  if (!coucher || !lever) return null;
  const m = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const min = (m(lever) - m(coucher) + 1440) % 1440;
  if (min === 0) return null;   // même heure au coucher et au lever : pas une nuit de 0 h, une saisie à corriger
  return Math.round((min / 60) * 10) / 10;
}
// la nuit est rangée dans la fiche du jour où je me lève : couchée à partir de midi = fiche de demain
export const jourDeLaNuit = (date, h) => (Number(h.slice(0, 2)) >= 12 ? decaler(date, 1) : date);
export async function lireHoraires() {
  const o = (await tousLesObjets()).find((x) => x.id === 'sante-horaires' && !x.supprime);
  return { coucher: o?.coucher ?? HORAIRES_DEFAUT.coucher, lever: o?.lever ?? HORAIRES_DEFAUT.lever };
}

const SOLEIL = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>';
export const HUMEURS = ['Très mauvaise', 'Mauvaise', 'Moyenne', 'Bonne', 'Très bonne'];
export const FORMES = ['Épuisée', 'Fatiguée', 'Moyenne', 'En forme', 'Très en forme'];
const BOUCHES = ['M8 16.2 Q12 12 16 16.2', 'M8.5 15.6 Q12 13.4 15.5 15.6', 'M8.5 15 H15.5', 'M8.5 14 Q12 16.6 15.5 14', 'M8 13.4 Q12 18.4 16 13.4'];
export const visage = (n) => `<svg class="so-visage so-v${n}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.8v.01M15 9.8v.01"/><path d="${BOUCHES[n - 1]}"/></svg>`;

// colore = true : le corps de la pile prend la couleur du niveau (statistiques)
const COUL_PILE = { 1: 'var(--wine)', 2: 'var(--framboise)', 3: 'var(--rose-doux)', 4: 'var(--jaune-beurre)', 5: 'var(--jaune-beurre)' };
export const batterie = (n, colore = false) => `<svg class="so-visage" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="16" height="9" rx="2"${colore ? ` style="fill:${COUL_PILE[n]}"` : ''}/><path d="M21 11v3"/>${[1, 2, 3, 4, 5].slice(0, n).map((i) => `<path d="M${3.2 + i * 2.7} 10.5v4"/>`).join('')}</svg>`;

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
  // lever à minuit ou quelques minutes après un coucher du soir : une erreur, le coucher est annulé et rien n'est gardé
  if (champ === 'lever' && ancien.coucher && Number(ancien.coucher.slice(0, 2)) >= 12 && ((duree(ancien.coucher, h) ?? 24) < 0.25 || h < '01:00')) { await annulerCoucher(date); return null; }
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, [champ]: h, [champ + 'Reel']: true, cree: ancien.cree ?? t, modifie: t };
  if (nuit.coucher && nuit.lever && (ancien.sommeilAuto === true || ancien.sommeil == null)) { nuit.sommeil = Math.round(((duree(nuit.coucher, nuit.lever) ?? 0) + dureeSiestes(nuit.siestes)) * 10) / 10; nuit.sommeilAuto = true; }   // une durée saisie à la main n'est jamais écrasée
  if (champ === 'lever' && nuit.reveil === undefined) nuit.reveil = 'spontane';   // sans réveil noté, le lever compte comme naturel ; seul le réveil par alarme se note à part
  await enregistrerObjet(nuit); return nuit;
}
// Sieste depuis l'accueil : le curseur note le début (siesteDebut) puis la fin ; la sieste s'ajoute à la durée du jour, la nuit garde ses horaires.
const recalculer = (nuit) => { if (nuit.sommeilAuto !== false && nuit.coucher && nuit.lever) { nuit.sommeil = Math.round(((duree(nuit.coucher, nuit.lever) ?? 0) + dureeSiestes(nuit.siestes)) * 10) / 10; nuit.sommeilAuto = true; } return nuit; };
export async function commencerSieste(instant = new Date()) {
  const date = iso(instant), ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, siesteDebut: heure(instant), cree: ancien.cree ?? instant.getTime(), modifie: instant.getTime() };
  await enregistrerObjet(nuit); return nuit;
}
// Règle unique : tout sommeil qui traverse minuit est une nuit (rangée au jour du réveil) ; les autres s'additionnent à la nuit de leur jour
// (sans nuit ce jour-là, le sommeil devient la nuit). Les horaires de la nuit ne changent jamais.
export function ajouterPeriode(fiche, coucher, lever, date) {
  const base = { ...fiche, id: idNuit(date), nature: 'sante-jour', date };
  if (base.coucher && base.lever) base.siestes = [...(base.siestes ?? []), { coucher, lever }];
  else { base.coucher = coucher; base.lever = lever; base.coucherReel = true; base.leverReel = true; }
  if (base.sommeilAuto !== false) { base.sommeil = Math.round(((duree(base.coucher, base.lever) ?? 0) + dureeSiestes(base.siestes)) * 10) / 10; base.sommeilAuto = true; }
  return base;
}
// Période qui traverse minuit : c'est la nuit du jour du réveil ; une nuit déjà là (sans minuit) passe dans les siestes.
export function placerNuit(fiche, coucher, lever, date) {
  const base = { ...fiche, id: idNuit(date), nature: 'sante-jour', date };
  if (base.coucher && base.lever) base.siestes = [...(base.siestes ?? []), { coucher: base.coucher, lever: base.lever }];
  base.coucher = coucher; base.lever = lever; base.coucherReel = true; base.leverReel = true;
  if (base.sommeilAuto !== false) { base.sommeil = Math.round(((duree(coucher, lever) ?? 0) + dureeSiestes(base.siestes)) * 10) / 10; base.sommeilAuto = true; }
  return base;
}
export async function finirSieste(instant = new Date()) {
  const nuits = await lireNuits(), ancien = nuits.find((j) => j.siesteDebut); if (!ancien) return null;
  const { siesteDebut, ...reste } = ancien, fin = heure(instant), date = iso(instant), t = instant.getTime();
  if (duree(siesteDebut, fin) === null) { await enregistrerObjet({ ...reste, modifie: t }); return reste; }
  if (ancien.date === date) { const n = { ...ajouterPeriode(reste, siesteDebut, fin, date), modifie: t }; await enregistrerObjet(n); return n; }
  await enregistrerObjet({ ...reste, modifie: t });   // le sommeil a traversé minuit : c'est la nuit du jour du réveil
  const n = { ...placerNuit(nuits.find((j) => j.date === date) ?? { cree: t }, siesteDebut, fin, date), modifie: t };
  await enregistrerObjet(n); return n;
}
// Coucher noté « le soir » (à partir de midi) puis lever le même jour calendaire : pas de minuit, ce n'était pas une nuit.
export async function finirSommeilDuSoir(dateNuit, instant = new Date()) {
  const nuits = await lireNuits(), jourCoucher = iso(new Date(new Date(dateNuit + 'T12:00:00').getTime() - 864e5)), date = iso(instant);
  if (date !== jourCoucher) return enregistrerHeureSommeil('lever', instant);
  const nuit = nuits.find((j) => j.date === dateNuit); if (!nuit?.coucher) return null;
  const c = nuit.coucher; await annulerCoucher(dateNuit);
  if ((duree(c, heure(instant)) ?? 24) < 0.25) return null;   // lever tout de suite après le coucher : une erreur, rien n'est gardé
  const n = { ...ajouterPeriode(nuits.find((j) => j.date === date) ?? { cree: instant.getTime() }, c, heure(instant), date), modifie: instant.getTime() };
  await enregistrerObjet(n); return n;
}
export async function annulerSieste(date) {
  const ancien = (await lireNuits()).find((j) => j.date === date); if (!ancien?.siesteDebut) return null;
  const { siesteDebut, ...nuit } = ancien; await enregistrerObjet({ ...nuit, modifie: Date.now() }); return nuit;
}
// le coucher noté par erreur : je le retire (la durée calculée aussi)
export async function annulerCoucher(date) {
  const ancien = (await lireNuits()).find((j) => j.date === date); if (!ancien) return null;
  const nuit = { ...ancien, modifie: Date.now() };
  delete nuit.coucher; delete nuit.coucherReel; if (nuit.sommeilAuto !== false) { delete nuit.sommeil; delete nuit.sommeilAuto; }
  await enregistrerObjet(nuit); return nuit;
}
// forme ou humeur du jour : un toucher note, un second toucher sur le même choix efface
export async function noterJour(champ, n, date = aujourdhui()) {
  const t = Date.now(), ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, cree: ancien.cree ?? t, modifie: t };
  if (ancien[champ] === n) delete nuit[champ]; else nuit[champ] = n;
  await enregistrerObjet(nuit); return nuit;
}
// réveil : 'spontane' (naturel) ou 'alarme' (réveillée par autre chose : pas naturel) ; retoucher le même choix l'efface
export const typeReveil = (j) => (j.reveil === true || j.reveil === 'exterieur' ? 'alarme' : j.reveil === false ? 'spontane' : j.reveil || null);   // l'ancien choix « extérieur » compte comme un réveil : pas naturel
// Accueil : un seul bouton « réveil par une alarme » ; allumé = alarme, éteint = réveil naturel
export async function basculerAlarme(date = aujourdhui()) {
  const ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  return noterReveil(typeReveil(ancien) === 'alarme' ? 'spontane' : 'alarme', date);
}
export async function noterReveil(valeur, date = aujourdhui()) {
  const t = Date.now(), ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, cree: ancien.cree ?? t, modifie: t };
  if (typeReveil(ancien) === valeur) delete nuit.reveil; else nuit.reveil = valeur;
  await enregistrerObjet(nuit); return nuit;
}
export async function enregistrerForme(n, date = aujourdhui()) {
  const t = Date.now(), ancien = (await lireNuits()).find((j) => j.date === date) ?? {};
  const nuit = { ...ancien, id: idNuit(date), nature: 'sante-jour', date, forme: n, cree: ancien.cree ?? t, modifie: t };
  await enregistrerObjet(nuit); return nuit;
}
// Finalisation à 18 h : complète uniquement le lever manquant d'une nuit ayant un coucher.
export async function finaliserNuit(date = aujourdhui()) {
  const ancien = (await lireNuits()).find((j) => j.date === date);
  if (!ancien?.coucher || ancien.finalisee) return false;
  // plus d'horaire par défaut : sans lever noté, la nuit reste sans durée (rien n'est inventé)
  const nuit = { ...ancien, finalisee: true, modifie: Date.now() };
  await enregistrerObjet(nuit); return true;
}
// Toutes les nuits passées restées sans lever (jour sauté, appli non ouverte) sont terminées avec les heures par défaut.
export async function verifierFinalisationSommeil(instant = new Date()) {
  // réparation : un « lever » noté à minuit, quelques minutes après un coucher du soir, est impossible : on l'enlève, le coucher reste
  for (const n of (await lireNuits()).filter((j) => j.coucher && j.lever && j.leverReel !== false && Number(j.coucher.slice(0, 2)) >= 12 && ((duree(j.coucher, j.lever) ?? 24) < 0.25 || j.lever < '01:00'))) {
    const { lever, leverReel, ...reste } = n;
    await enregistrerObjet({ ...reste, ...(n.sommeilAuto ? { sommeil: null, sommeilAuto: false } : {}), modifie: Date.now() });
  }
  const jour = iso(instant), limite = instant.getHours() >= 18 ? jour : decaler(jour, -1);
  let fait = false;
  for (const n of (await lireNuits()).filter((j) => j.coucher && !j.finalisee && j.date <= limite).sort((a, b) => (a.date < b.date ? -1 : 1))) fait = (await finaliserNuit(n.date)) || fait;
  return fait;
}
// Fenêtre « Modifier la nuit » (utilisée par l'agenda de Santé)
export async function ouvrirNuit(svg, dateInitiale, apres) {
  const lire = lireNuits, nuit = (await lire()).find((j) => j.date === dateInitiale) ?? { date: dateInitiale };
  const dlg = preparerFenetre('so-dlg-edition');
  dlg.innerHTML = `<form class="gr-form" id="so-edition"><div class="gr-entete"><h1>Modifier la nuit</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div><label class="gr-champ">Jour de réveil<input type="date" name="date" value="${nuit.date}" required></label><div class="gr-deux"><label class="gr-champ">Coucher<input type="time" name="coucher" value="${nuit.coucher ?? ''}"></label><label class="gr-champ">Lever<input type="time" name="lever" value="${nuit.lever ?? ''}"></label></div><div class="so-duree-ligne"><label class="gr-champ">Durée<input name="sommeil" inputmode="decimal" value="${nuit.sommeil ?? ''}"></label><div class="so-reveil" role="group" aria-label="Réveil par une alarme"><button type="button" class="gr-puce" data-reveil="alarme" aria-pressed="${typeReveil(nuit) === 'alarme'}" title="Réveil par une alarme" aria-label="Réveil par une alarme">${svg('reveil')}</button></div></div></div>
    <fieldset class="gr-groupe so-siestes"><legend>Autres sommeils du jour</legend><div id="so-siestes">${(nuit.siestes ?? []).map((x, i) => ligneSieste(x, i)).join('')}</div><button type="button" class="gr-icone gr-icone-discrete" id="so-ajouter-sieste" aria-label="Ajouter une sieste">${svg('plus')}</button></fieldset>
    <div class="so-humeurs so-forme" role="group" aria-label="Ma forme">${FORMES.map((h, i) => `<button type="button" class="so-humeur" data-forme="${i + 1}" aria-pressed="${nuit.forme === i + 1}" title="${h}" aria-label="${h}">${batterie(i + 1)}</button>`).join('')}</div><p class="gr-message" id="so-erreur"></p><div class="gr-actions"><span></span><button type="button" class="gr-pilule" id="so-sauver">Enregistrer</button></div></form>`;
  const ef = dlg.querySelector('#so-edition');
  dlg.querySelector('[data-fermer]').addEventListener('click', () => dlg.close());
  let forme = nuit.forme ?? null;   // la forme du jour se note avec le sommeil ; un second toucher l'efface
  dlg.querySelectorAll('[data-forme]').forEach((b) => b.addEventListener('click', () => {
    const v = Number(b.dataset.forme); forme = forme === v ? null : v;
    dlg.querySelectorAll('[data-forme]').forEach((x) => x.setAttribute('aria-pressed', String(forme === Number(x.dataset.forme))));
  }));
  let reveil = typeReveil(nuit);   // un second toucher sur le même choix l'efface
  dlg.querySelectorAll('[data-reveil]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.reveil; reveil = reveil === v ? null : v;
    dlg.querySelectorAll('[data-reveil]').forEach((x) => x.setAttribute('aria-pressed', String(reveil === x.dataset.reveil)));
  }));
  dlg.querySelector('#so-ajouter-sieste').addEventListener('click', () => { const z = dlg.querySelector('#so-siestes'); z.insertAdjacentHTML('beforeend', ligneSieste({}, z.children.length)); });
  const sauver = async () => {
    const nouvelleDate = ef.date.value, coucher = ef.coucher.value || null, lever = ef.lever.value || null, raw = ef.sommeil.value.trim(), n = Number(raw.replace(',', '.'));
    const siestes = [...ef.querySelectorAll('.so-sieste')].map((l) => ({ coucher: l.querySelector('[name^=s-coucher]').value, lever: l.querySelector('[name^=s-lever]').value })).filter((x) => duree(x.coucher, x.lever) !== null), plusSiestes = dureeSiestes(siestes);
    const total = (nuitSeule) => (nuitSeule === null && !plusSiestes ? null : Math.round(((nuitSeule ?? 0) + plusSiestes) * 10) / 10);
    const manuel = raw && Number.isFinite(n) && n > 0 && n <= 24 && !(nuit.sommeilAuto !== false && n === nuit.sommeil);   // la durée affichée au départ n'est pas une saisie : elle se recalcule
    const sommeil = manuel ? n : total(coucher && lever ? duree(coucher, lever) : null);
    const conflit = (await lire()).find((j) => j.date === nouvelleDate && nouvelleDate !== dateInitiale);
    if (conflit) { dlg.querySelector('#so-erreur').textContent = 'Une nuit existe déjà à cette date. Aucune entrée n’a été écrasée.'; return false; }
    const t = Date.now(), calculee = total(coucher && lever ? duree(coucher, lever) : null);
    const modifiee = { ...nuit, id: idNuit(nouvelleDate), nature: 'sante-jour', date: nouvelleDate, coucher, lever, sommeil, coucherReel: coucher ? nuit.coucherReel ?? true : false, leverReel: lever ? nuit.leverReel ?? true : false, sommeilAuto: !manuel, finalisee: false, modifie: t };
    if (forme === null) delete modifiee.forme; else modifiee.forme = forme;
    if (reveil === null) delete modifiee.reveil; else modifiee.reveil = reveil;
    if (siestes.length) modifiee.siestes = siestes; else delete modifiee.siestes;
    if (nouvelleDate !== dateInitiale) await supprimerObjet(idNuit(dateInitiale));
    await enregistrerObjet(modifiee); dlg.close(); await apres?.(nouvelleDate); return true;
  };
  dlg.querySelector('#so-sauver').addEventListener('click', sauver);
  // le × enregistre d'abord ; la fenêtre reste ouverte si un champ est invalide ou si la date est déjà prise
  dlg.querySelector('[data-fermer]').addEventListener('click', async (ev) => {
    ev.stopPropagation();
    if (!ef.checkValidity()) { ef.reportValidity(); return; }
    if (!(await sauver())) return;
  });
  dlg.showModal();
}

