// Objectifs › Tâches : chaque objectif se découpe en tâches (simple, compteur ou minuteur) qui ont chacune leur rythme.
// Ce fichier ne touche pas à l'écran : il calcule, pour un jour donné, si une tâche est faisable, déjà faite ou cachée, et son urgence.
// Une tâche : { id, nature: 'tache', objectifId, nom, type: 'simple'|'compteur'|'minuteur', cible, unite,
//   periode: 'jour'|'semaine'|'mois'|'glissante', jours (pour « glissante » : tous les N jours), ecart (jours de pause entre deux fois, 0 ou plus),
//   joursSemaine (facultatif) : jours précis, 0 = lundi … 6 = dimanche ; avec joursMode « seulement » (défaut) la tâche n'est faisable que ces jours-là,
//   avec « sauf » elle est faisable tous les jours sauf ceux-là (ex. « tous les 8 jours sauf jeudi »),
//   debut, journal: [{ date, valeur }] }. Pour un minuteur, la cible et les valeurs sont en minutes.
// Rangées avec les objets de la garde-robe (nature « tache ») : synchronisation Drive et sauvegarde communes.

export const TYPES_TACHE = [['simple', 'Tâche'], ['compteur', 'Compteur'], ['minuteur', 'Minuteur']];
export const PERIODES = [['jour', 'par jour'], ['semaine', 'par semaine'], ['mois', 'par mois'], ['glissante', 'tous les … jours']];

export const JOURS_SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
// ---------- dates (AAAA-MM-JJ) ----------
const ms = (d) => { const [y, m, j] = d.split('-').map(Number); return Date.UTC(y, m - 1, j); };
export const plus = (d, n) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10);
export const ecartJours = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
export const jourDeSemaine = (d) => (new Date(ms(d)).getUTCDay() + 6) % 7;
// Ce jour est-il permis par les jours précis ?
export const jourPermis = (t, d) => !t.joursSemaine?.length || (t.joursMode === 'sauf' ? !t.joursSemaine.includes(jourDeSemaine(d)) : t.joursSemaine.includes(jourDeSemaine(d)));
const finDeMois = (d) => { const [y, m] = d.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };

const valeurDu = (t, jour) => (t.journal ?? []).filter((e) => e.date === jour).reduce((s, e) => s + (Number(e.valeur) || 0), 0);
const sommeEntre = (t, a, b) => (t.journal ?? []).filter((e) => e.date >= a && e.date <= b).reduce((s, e) => s + (Number(e.valeur) || 0), 0);
const dernierFait = (t, jusqu) => (t.journal ?? []).filter((e) => e.date <= jusqu && Number(e.valeur) > 0).map((e) => e.date).sort().pop() ?? null;

// Période qui contient le jour : { debut, fin } (la semaine va du lundi au dimanche)
export function periodeDu(t, jour) {
  if (t.periode === 'semaine') { const lundi = plus(jour, -((new Date(ms(jour)).getUTCDay() + 6) % 7)); return { debut: lundi, fin: plus(lundi, 6) }; }
  if (t.periode === 'mois') return { debut: jour.slice(0, 8) + '01', fin: finDeMois(jour) };
  if (t.periode === 'glissante') {
    const n = Math.max(1, t.jours || 1), dernier = dernierFait(t, jour);
    if (dernier && dernier < jour) return { debut: plus(dernier, 1), fin: plus(dernier, n) };
    const depart = t.debut ?? jour, k = Math.max(0, Math.floor(ecartJours(depart, jour) / n));
    return { debut: plus(depart, k * n), fin: plus(depart, k * n + n - 1) };
  }
  return { debut: jour, fin: jour };
}

// Phrase qui résume le rythme : « 3 h par semaine », « 1 fois tous les 4 jours, jamais 2 jours d’affilée »
export const duree = (m) => (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') : m + ' min');
export function quantite(t, n = t.cible) {
  return t.type === 'minuteur' ? duree(n) : t.type === 'compteur' ? `${n}${t.unite ? ' ' + t.unite : ''}` : n > 1 ? `${n} fois` : '1 fois';
}
export function phrase(t) {
  const rythme = t.periode === 'glissante' ? `tous les ${t.jours} jours` : t.periode === 'jour' ? 'par jour' : t.periode === 'mois' ? 'par mois' : 'par semaine';
  const liste = [...(t.joursSemaine ?? [])].sort((a, b) => a - b).map((j) => JOURS_SEMAINE[j]).join(', ');
  const precis = t.joursSemaine?.length ? (t.joursMode === 'sauf' ? ` (sauf ${liste})` : ` (${liste})`) : '';
  const pause = t.ecart > 0 ? (t.ecart === 1 ? ', jamais 2 jours d’affilée' : `, ${t.ecart} jours de pause entre deux fois`) : '';
  return `${quantite(t)} ${rythme}${precis}${pause}`;
}

// Situation d'une tâche pour un jour :
//   etat « visible » (à faire aujourd'hui), « fait » (fait aujourd'hui) ou « cache » (pas faisable aujourd'hui, avec la raison)
//   niveau « derniere » (dernière chance), « aujourdhui » ou « attendre » ; manque = ce qu'il reste à faire sur la période
// Priorité d'une tâche : 1 = haute, 0 = normale, -1 = basse
export const PRIORITES = [[1, 'Haute'], [0, 'Normale'], [-1, 'Basse']];
// Reporter : la tâche revient demain (ou à la date donnée) ; si je l'ai notée entre-temps, le report ne compte plus
export const reporter = (t, jour, n = 1) => ({ ...t, reporteAu: plus(jour, n), modifie: Date.now() });
// Jalons d'un objectif : les quarts atteints (0 à 4) pour une part faite
export const jalon = (part) => Math.min(4, Math.floor(part * 4 + 1e-9));
export function situation(t, jour) {
  const p = periodeDu(t, jour), par = ecartJours(p.debut, p.fin) + 1;
  const faitAuj = valeurDu(t, jour) > 0;
  const base = { tache: t, periode: p, par };
  if (t.periode === 'glissante' && dernierFait(t, jour) === jour) return { ...base, etat: 'fait', fait: t.cible, manque: 0, raison: 'fait aujourd’hui' };
  const fait = t.periode === 'glissante' ? 0 : sommeEntre(t, p.debut, jour), manque = Math.max(0, t.cible - fait);
  if (manque === 0) return { ...base, etat: faitAuj ? 'fait' : 'cache', fait, manque, raison: faitAuj ? 'fait aujourd’hui' : 'fait pour cette période' };
  if (t.reporteAu > jour && !faitAuj) return { ...base, etat: 'cache', fait, manque, raison: 'reporté' };
  if (t.ecart > 0 && sommeEntre(t, plus(jour, -t.ecart), plus(jour, -1)) > 0) return { ...base, etat: 'cache', fait, manque, raison: t.ecart === 1 ? 'fait hier, un jour de pause' : 'pause après la dernière fois' };
  // jours précis : la tâche n'est faisable que ces jours-là, et seuls ces jours-là comptent dans le temps qu'il reste
  const permis = (d) => jourPermis(t, d);
  if (!permis(jour)) return { ...base, etat: 'cache', fait, manque, raison: 'pas prévu aujourd’hui' };
  let restants = 0; for (let d = jour; d <= p.fin; d = plus(d, 1)) if (permis(d)) restants++;
  restants = Math.max(1, restants);
  const urgence = par === 1 ? 1 : (manque / t.cible) / (restants / par);
  const niveau = par > 1 && restants <= 1 ? 'derniere' : urgence >= 1 ? 'aujourdhui' : 'attendre';
  return { ...base, etat: 'visible', fait, manque, restants, urgence, niveau, raison: '' };
}

// Note un passage (une fois, une unité du compteur, des minutes) : renvoie la tâche mise à jour (une seule ligne par jour)
export function noter(t, jour, valeur) {
  const reste = (t.journal ?? []).filter((e) => e.date !== jour);
  const total = Math.max(0, valeurDu(t, jour) + valeur);
  return { ...t, journal: total > 0 ? [...reste, { date: jour, valeur: total }].sort((a, b) => (a.date < b.date ? -1 : 1)) : reste, modifie: Date.now() };
}
export const pas = (t) => (t.type === 'minuteur' ? 15 : 1);

// ---------- objectifs reliés : un objectif peut faire partie d'un autre (parentId), et ainsi de suite ----------
export const enfantsDe = (id, objectifs) => objectifs.filter((o) => o.parentId === id);
export function descendantsDe(id, objectifs) {
  const vus = new Set(), pile = [id];
  while (pile.length) for (const e of enfantsDe(pile.pop(), objectifs)) if (!vus.has(e.id)) { vus.add(e.id); pile.push(e.id); }
  return [...vus];
}
// Les objectifs qui peuvent devenir le parent de « id » : tous sauf lui et ses descendants (pas de boucle)
export const parentsPossibles = (id, objectifs) => { const exclus = new Set([id, ...descendantsDe(id, objectifs)]); return objectifs.filter((o) => !exclus.has(o.id)); };
export function cheminDe(o, objectifs) {
  const chemin = [], vus = new Set([o.id]); let c = objectifs.find((x) => x.id === o.parentId);
  while (c && !vus.has(c.id)) { chemin.unshift(c); vus.add(c.id); c = objectifs.find((x) => x.id === c.parentId); }
  return chemin;
}
// Part faite d'un objectif qui a des enfants : moyenne de leur part faite (chacun calculé de la même façon)
export function partFaite(o, objectifs, partPropre) {
  const enfants = enfantsDe(o.id, objectifs);
  if (!enfants.length) return partPropre(o);
  return enfants.reduce((s, e) => s + partFaite(e, objectifs, partPropre), 0) / enfants.length;
}

// ---------- lien avec l'objectif ----------
// Ce qu'une tâche apporte à son objectif, dans l'unité de l'objectif (des heures, des minutes, ou un simple nombre)
export function apport(valeur, t, unite = '') {
  if (t.type !== 'minuteur') return valeur;
  if (/^h(eures?)?$/i.test(unite.trim())) return valeur / 60;
  return valeur;   // minutes, ou une autre unité : on garde la valeur telle quelle
}
const arrondi = (n, pas) => Math.max(pas, Math.round(n / pas) * pas);
// Tâche conseillée d'après la partie « Mesurable » et « Temporel » : ce qu'il faut faire pour arriver à temps, dit simplement
export function tacheConseillee(o, jour) {
  const reste = Math.abs(o.cible - (o.actuel ?? o.depart)), jours = Math.max(1, ecartJours(jour, o.echeance));
  const parJour = reste / jours, heures = /^h(eures?)?$/i.test((o.unite ?? '').trim());
  const periode = parJour >= 1 ? 'jour' : parJour * 7 >= 1 ? 'semaine' : 'mois';
  const facteur = periode === 'jour' ? 1 : periode === 'semaine' ? 7 : 30;
  const quantiteParPeriode = parJour * facteur;
  if (heures) return { type: 'minuteur', cible: Math.round(arrondi(quantiteParPeriode, 0.5) * 60), unite: '', periode, nom: (o.intitule ?? '').slice(0, 40) };
  return { type: 'compteur', cible: arrondi(quantiteParPeriode, 1), unite: o.unite ?? '', periode, nom: (o.intitule ?? '').slice(0, 40) };
}
