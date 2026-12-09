// Santé › Humeur : mon humeur du jour, à part du sommeil (on peut être de bonne humeur et très fatiguée).
// Elle se range dans la même fiche du jour (id « sante-AAAA-MM-JJ », nature « sante-jour »), champ « humeur » de 1 à 5.
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { HUMEURS, visage, reprendreHumeurs } from './sommeil.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const fr = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

export async function afficherHumeur(conteneur, svg) {
  await reprendreHumeurs();
  let date = aujourdhui();
  async function dessiner() {
    const tous = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'sante-jour');
    const jours = tous.filter((j) => j.humeur).sort((a, b) => (a.date < b.date ? 1 : -1));
    const du = tous.find((j) => j.date === date) ?? {};
    const depuis = (n) => jours.filter((j) => j.date >= iso(new Date(Date.now() - n * 864e5))).map((j) => j.humeur);
    const m7 = moy(depuis(7)), m30 = moy(depuis(30));
    conteneur.innerHTML = `<div class="panneau so">
      <form class="gr-pile" id="hu-form">
        <label class="gr-champ">Jour<input type="date" name="date" value="${date}" max="${aujourdhui()}"></label>
        <fieldset class="gr-groupe"><legend>Mon humeur du jour</legend>
          <div class="so-humeurs">${HUMEURS.map((h, i) => `<label class="so-humeur" title="${h}"><input type="radio" name="humeur" value="${i + 1}" ${du.humeur === i + 1 ? 'checked' : ''}><span class="sr">${h}</span>${visage(i + 1)}</label>`).join('')}</div>
        </fieldset>
        <div class="gr-actions"><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div>
      </form>
      <section class="gr-stat so-stats"><h2>Mon humeur</h2>
        <div class="so-moyennes"><span><b>${m7 ? fr(m7) + ' / 5' : '—'}</b> sur 7 jours</span><span><b>${m30 ? fr(m30) + ' / 5' : '—'}</b> sur 30 jours</span></div>
      </section>
      ${jours.length ? `<ul class="co-liste">${jours.slice(0, 14).map((j) => `<li><span>${dateCourte(j.date)}</span><span>${HUMEURS[j.humeur - 1]}</span><span>${visage(j.humeur)}</span></li>`).join('')}</ul>` : ''}
    </div>`;
    const f = conteneur.querySelector('#hu-form');
    f.date.addEventListener('change', () => { date = f.date.value || aujourdhui(); dessiner(); });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const humeur = Number(f.humeur.value) || null, t = Date.now();
      if (!humeur) return;
      await enregistrerObjet({ ...du, id: 'sante-' + date, nature: 'sante-jour', date, humeur, cree: du.cree ?? t, modifie: t });
      dessiner();
    });
  }
  await dessiner();
}
