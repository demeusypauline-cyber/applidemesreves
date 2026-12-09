// Santé › Sommeil : les heures dormies la nuit passée et ma forme du jour (fatigue), une fiche par jour (id « sante-AAAA-MM-JJ », nature « sante-jour » ; l'humeur est à part, onglet Humeur, dans la même fiche).
// Les stats comparent la forme selon la durée de la nuit, pour repérer ma dose idéale. Ce sont mes propres jours, pas un avis médical.
// Rangé avec les objets de la garde-robe : synchronisation Drive et sauvegarde communes. Rien n'est envoyé ailleurs.
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

export const HUMEURS = ['Très mauvaise', 'Mauvaise', 'Moyenne', 'Bonne', 'Très bonne'];
export const FORMES = ['Épuisée', 'Fatiguée', 'Moyenne', 'En forme', 'Très en forme'];
const BOUCHES = ['M8 16.2 Q12 12 16 16.2', 'M8.5 15.6 Q12 13.4 15.5 15.6', 'M8.5 15 H15.5', 'M8.5 14 Q12 16.6 15.5 14', 'M8 13.4 Q12 18.4 16 13.4'];
export const visage = (n) => `<svg class="so-visage" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.8v.01M15 9.8v.01"/><path d="${BOUCHES[n - 1]}"/></svg>`;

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

export async function afficherSommeil(conteneur, svg) {
  const lire = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'sante-jour');
  await reprendreHumeurs();
  let date = aujourdhui();
  async function dessiner() {
    const tous = await lire();
    const jours = tous.filter((j) => j.sommeil || j.forme).sort((a, b) => (a.date < b.date ? 1 : -1));
    const du = tous.find((j) => j.date === date) ?? {};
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
      ${jours.length ? `<ul class="co-liste">${jours.slice(0, 14).map((j) => `<li><span>${dateCourte(j.date)}</span><span>${j.sommeil ? fr(j.sommeil) + ' h' : ''}</span><span>${j.forme ? batterie(j.forme) : ''}</span></li>`).join('')}</ul>` : ''}
    </div>`;
    const f = conteneur.querySelector('#so-form');
    f.date.addEventListener('change', () => { date = f.date.value || aujourdhui(); dessiner(); });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const h = Number(String(f.sommeil.value).replace(',', '.')), sommeil = f.sommeil.value !== '' && h > 0 && h <= 24 ? h : null;
      const forme = Number(f.forme.value) || null, t = Date.now();
      if (!sommeil && !forme) return;
      await enregistrerObjet({ ...du, id: 'sante-' + date, nature: 'sante-jour', date, sommeil, forme, cree: du.cree ?? t, modifie: t });
      dessiner();
    });
  }
  await dessiner();
}
