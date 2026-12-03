// Garde-robe › Stats. Bouton « Tenue du jour » : noter ce que je porte (une fiche par date), ce qui compte les ports.
import { echapper, preparerFenetre } from './commun.js';
import { objetsVisibles, tenuesVisibles, journalVisible, enregistrerObjet, supprimerObjet } from './donnees.js';
import { cachePhotos, htmlChampPieces, champPieces } from './pieces.js';

const aujourdhui = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

export async function afficherStats(conteneur, svg) {
  conteneur.innerHTML = `
    <div class="gr">
      <button type="button" class="gr-pilule gr-tenue-du-jour" id="gr-tenue-du-jour">${svg('tenue')}<span>Tenue du jour</span></button>
    </div>`;
  conteneur.querySelector('#gr-tenue-du-jour').addEventListener('click', () => ouvrirTenueDuJour(svg));
}

// Aussi pour planifier : une date à venir, c'est une tenue prévue (montrée dans le Planning).
export async function ouvrirTenueDuJour(svg, { date = aujourdhui(), tenue = null } = {}) {
  const [objets, tenues, journal] = await Promise.all([objetsVisibles(), tenuesVisibles(), journalVisible()]);
  const parId = new Map(objets.map((o) => [o.id, o]));
  const parDate = new Map(journal.map((j) => [j.date, j]));
  const { photo } = cachePhotos();
  const ctx = { objets, photo, svg };
  const dlg = preparerFenetre('gr-dlg-jour');
  const triees = [...tenues].sort((a, b) => (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));

  dlg.setAttribute('aria-labelledby', 'gr-titre-jour');
  dlg.innerHTML = `
    <form method="dialog" class="gr-form">
      <h1 id="gr-titre-jour">Tenue du jour</h1>
      <label class="gr-champ">Date<input name="date" type="date" required value="${date}"></label>
      <label class="gr-champ">Tenue<select name="tenue"><option value=""></option>${triees.map((t) => `<option value="${t.id}">${echapper(t.intitule)}</option>`).join('')}</select></label>
      ${htmlChampPieces(svg)}
      <div class="gr-actions">
        <button type="button" class="gr-pilule gr-danger" id="gr-effacer-jour" hidden>Supprimer</button>
        <span></span>
        <button type="button" class="gr-pilule gr-pilule-claire" id="gr-annuler-jour">Annuler</button>
        <button type="submit" class="gr-pilule">Enregistrer</button>
      </div>
    </form>`;
  const champ = champPieces(ctx, dlg, parId, []);
  const form = dlg.querySelector('form');

  // une fiche par date : changer la date reprend ce qui a déjà été noté ce jour-là
  function charger(date) {
    const j = parDate.get(date);
    form.tenue.value = j?.tenue && tenues.some((t) => t.id === j.tenue) ? j.tenue : '';
    champ.changer(j?.pieces ?? []);
    dlg.querySelector('#gr-effacer-jour').hidden = !j;
    dlg.querySelector('#gr-titre-jour').textContent = date > aujourdhui() ? 'Tenue prévue' : 'Tenue du jour';
  }
  form.date.addEventListener('change', () => charger(form.date.value));
  form.tenue.addEventListener('change', () => {
    const t = tenues.find((x) => x.id === form.tenue.value);
    if (t) champ.changer(t.pieces ?? []);
  });
  dlg.querySelector('#gr-annuler-jour').addEventListener('click', () => dlg.close());
  dlg.querySelector('#gr-effacer-jour').addEventListener('click', async () => {
    await supprimerObjet('port-' + form.date.value); dlg.close();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = form.date.value;
    const ancien = parDate.get(date);
    await enregistrerObjet({
      id: 'port-' + date, nature: 'port', date, tenue: form.tenue.value || null, pieces: champ.ids(),
      cree: ancien?.cree ?? Date.now(), modifie: Date.now(),
    });
    dlg.close();
  });
  charger(date);
  if (tenue && !parDate.has(date)) { form.tenue.value = tenue; form.tenue.dispatchEvent(new Event('change')); }
  dlg.showModal();
}
