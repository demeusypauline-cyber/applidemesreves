// Journal : la question du jour (modifiable), les modèles (gratitude, bilan de semaine) et l'export d'une période.
import { echapper } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { imprimer, telecharger } from '../garde-robe/impression.js';

export const QUESTIONS = ['Qu’est-ce qui m’a fait sourire aujourd’hui ?', 'De quoi suis-je fière ?', 'Qu’ai-je appris ?', 'Qui m’a fait du bien ?', 'Qu’est-ce que je laisse derrière moi ce soir ?', 'Quel moment je voudrais revivre ?', 'Qu’est-ce qui m’a pesé ?', 'De quoi ai-je envie demain ?', 'Qu’est-ce que j’ai fait pour moi ?', 'Quelle petite chose m’a surprise ?'];
const plus = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const questionDuJour = (liste, date) => (liste.length ? liste[Math.round(new Date(date + 'T12:00:00Z') / 864e5) % liste.length] : '');
export async function lireQuestions() { return (await tousLesObjets()).find((o) => o.id === 'journal-questions' && !o.supprime)?.questions ?? QUESTIONS; }
export function ouvrirQuestions(svg, questions, apres) {
  fenetre(svg, 'jo-dlg-questions', 'Mes questions', `<label class="gr-champ"><span class="sr">Une question par ligne</span><textarea name="questions" rows="14">${echapper(questions.join('\n'))}</textarea></label>`, { apres,
    enregistrer: async (f) => { const l = [...new Set(f.questions.value.split('\n').map((x) => x.trim()).filter(Boolean))]; await enregistrerObjet({ id: 'journal-questions', nature: 'reglages-journal', questions: l, cree: Date.now(), modifie: Date.now() }); } });
}

const s = (n, un, des = un + 's') => `${n} ${n > 1 ? des : un}`;
// la semaine du bilan : celle en cours, ou celle d'avant si on est lundi
const semaine = (d) => (new Date(d + 'T12:00:00').getDay() === 1 ? [plus(d, -7), plus(d, -1)] : [lundi(d), d]);
const lundi = (d) => plus(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
const court = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
// Ce que les autres sphères savent déjà de ma semaine, en une ligne (lecture seule)
export function faitsDeSemaine(objets, jour) {
  const [a, z] = semaine(jour), dans = (d) => d && d >= a && d <= z, la = objets.filter((o) => !o.supprime), l = [];
  const sport = new Set(la.filter((o) => o.nature === 'seance' && dans(o.date)).map((o) => o.date)).size; if (sport) l.push(s(sport, 'jour de sport', 'jours de sport'));
  const nuits = la.filter((o) => o.nature === 'sante-jour' && dans(o.date) && o.sommeil > 0).map((o) => o.sommeil); if (nuits.length) { const m = Math.round(nuits.reduce((x, y) => x + y, 0) / nuits.length * 60); l.push(`nuits de ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`); }
  const finis = la.filter((o) => ['film', 'livre', 'webtoon'].includes(o.nature) && ['Vu', 'Lu'].includes(o.statut) && dans(o.fin)).map((o) => o.titre); if (finis.length) l.push('fini : ' + finis.slice(0, 3).join(', '));
  return l.join(' · ');
}
export function modele(quoi, objets, jour) {
  if (quoi === 'gratitude') return 'Aujourd’hui, merci pour :\n• \n• \n• ';
  const faits = faitsDeSemaine(objets, jour);
  return `Ma semaine du ${semaine(jour).map(court).join(' au ')}${faits ? '\n' + faits : ''}\n\nCe qui m’a fait du bien :\n\nCe qui a été dur :\n\nLa semaine prochaine :\n`;
}

const ecrite = (p) => p.texte?.trim() || (p.lumieres ?? []).some((x) => x?.trim());
export const pagesEntre = (pages, de, a) => pages.filter((p) => ecrite(p) && (!de || p.date >= de) && (!a || p.date <= a)).sort((x, y) => x.date.localeCompare(y.date));
const longue = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const enTexte = (pages) => pages.map((p) => [longue(p.date), (p.texte ?? '').trim(), ...(p.lumieres ?? []).filter((x) => x?.trim()).map((x) => '* ' + x.trim())].filter(Boolean).join('\n')).join('\n\n----\n\n') + '\n';
export function ouvrirExport(svg, pages, auj) {
  const bouton = (k, ic, nom) => `<button type="button" class="gr-icone" data-export="${k}" aria-label="${nom}" title="${nom}">${svg(ic)}</button>`;
  fenetre(svg, 'jo-dlg-export', 'Exporter', `<div class="gr-deux"><label class="gr-champ">Du<input name="de" type="date" max="${auj}" value="${auj.slice(0, 8)}01"></label><label class="gr-champ">Au<input name="a" type="date" max="${auj}" value="${auj}"></label></div>
    <p class="jo-export-nb" role="status"></p><div class="jo-export">${bouton('pdf', 'livre', 'Imprimer ou enregistrer en PDF')}${bouton('texte', 'exporter', 'Télécharger en texte')}</div>`, { apres: () => {}, enregistrer: () => false });
  const d = document.querySelector('#jo-dlg-export'), f = d.querySelector('form'), choix = () => pagesEntre(pages, f.de.value, f.a.value);
  d.querySelector('.gr-actions').remove();
  const maj = () => { const n = choix().length; d.querySelector('.jo-export-nb').textContent = n ? s(n, 'page') : 'Aucune page'; d.querySelectorAll('[data-export]').forEach((b) => { b.disabled = !n; }); };
  f.addEventListener('input', maj); maj();
  d.querySelector('.jo-export').addEventListener('click', (e) => {
    const b = e.target.closest('[data-export]'); if (!b) return; const l = choix(), nom = `Mon journal ${f.de.value || l[0].date} ${f.a.value || auj}`;
    if (b.dataset.export === 'texte') telecharger(nom.replace(/ /g, '-').toLowerCase() + '.txt', enTexte(l), 'text/plain;charset=utf-8');
    else imprimer(nom, `<h1>Mon journal</h1>${l.map((p) => `<h2>${longue(p.date)}</h2>${(p.texte ?? '').trim().split(/\n{2,}/).map((x) => `<p>${echapper(x).replace(/\n/g, '<br>')}</p>`).join('')}${(p.lumieres ?? []).some((x) => x?.trim()) ? `<ul>${p.lumieres.filter((x) => x?.trim()).map((x) => `<li>${echapper(x)}</li>`).join('')}</ul>` : ''}`).join('')}`);
    d.close();
  });
}
