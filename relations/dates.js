// Relations : ce qui revient chaque année pour une personne, son anniversaire et les dates importantes que je nomme moi-même
// (« notre rencontre »…). Rangé dans la fiche du contact (`dates`) : synchro Drive et sauvegarde communes.
import { jourDeLAnnee, prochainAnniversaire, aujourdhui, jours } from './contacts.js';

// date importante « AAAA-MM-JJ » : prochaine occurrence, dans combien de jours, nombre d'années écoulées
export function prochaineDate(d, auj = aujourdhui()) {
  if (!d?.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return null;
  const an = Number(auj.slice(0, 4)), [, m, j] = d.date.split('-').map(Number);
  let date = jourDeLAnnee(an, m, j);
  if (date < auj) date = jourDeLAnnee(an + 1, m, j);
  return { date, dans: jours(auj, date), annees: Number(date.slice(0, 4)) - Number(d.date.slice(0, 4)) };
}
// tout ce qui revient chaque année pour une personne : son anniversaire et mes dates importantes, du plus proche au plus lointain
export function evenements(c, auj = aujourdhui()) {
  const l = [];
  const a = prochainAnniversaire(c, auj);
  if (a) l.push({ nom: 'Anniversaire', dans: a.dans, date: a.date, annees: a.age, anniv: true });
  for (const d of c.dates ?? []) { const p = prochaineDate(d, auj); if (p) l.push({ id: d.id, nom: d.nom, ...p }); }
  return l.sort((x, y) => x.dans - y.dans);
}
