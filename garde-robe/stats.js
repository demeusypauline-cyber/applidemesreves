// Garde-robe › Stats. Bouton « Tenue du jour » : noter ce que je porte (une fiche par date), ce qui compte les ports.
import { echapper, preparerFenetre } from './commun.js';
import { objetsVisibles, tenuesVisibles, journalVisible, enregistrerObjet, supprimerObjet } from './donnees.js';
import { cachePhotos, htmlChampPieces, champPieces } from './pieces.js';

const aujourdhui = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n < 100 ? 2 : 0 });

// Compte les ports de chaque pièce (journal jusqu'à aujourd'hui ; « depuis » limite à une date)
function compterPorts(journal, depuis = '') {
  const n = new Map(); const fin = aujourdhui();
  for (const j of journal) if (j.date <= fin && j.date >= depuis) for (const id of j.pieces ?? []) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
}

// Liste en barres (une seule teinte, longueur = valeur ; valeur écrite à droite)
function barres(lignes, max) {
  return `<ul class="gr-barres">${lignes.map((l) => `<li><span class="gr-barre-nom">${l.pastille ? `<i class="gr-pastille" style="--c:${l.pastille}"></i>` : ''}${echapper(l.nom)}</span>
    <span class="gr-barre-piste"><i style="inline-size:${max ? Math.max(2, (l.valeur / max) * 100) : 0}%"></i></span><b>${echapper(l.texte ?? l.valeur)}</b></li>`).join('')}</ul>`;
}

export async function afficherStats(conteneur, svg) {
  conteneur.innerHTML = `<div class="gr gr-stats" id="gr-stats"></div>`;
  const ecran = conteneur.querySelector('#gr-stats');
  async function dessiner() {
    const { COULEURS } = await import('./listes.js');
    const [objets, journal] = await Promise.all([objetsVisibles(), journalVisible()]);
    const dressing = objets.filter((o) => o.statut === 'Dressing');
    const ports = compterPorts(journal);
    const ilYaUnAn = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const portsAn = compterPorts(journal, ilYaUnAn);
    const utilisees = dressing.filter((o) => portsAn.get(o.id)).length;
    const taux = dressing.length ? Math.round((utilisees / dressing.length) * 100) : 0;
    const avecPrix = dressing.filter((o) => o.prix != null);
    const valeur = avecPrix.reduce((t, o) => t + o.prix, 0);
    const portsPayes = avecPrix.reduce((t, o) => t + (ports.get(o.id) ?? 0), 0);
    const parPorts = dressing.map((o) => ({ o, n: ports.get(o.id) ?? 0 }));
    const plus = parPorts.filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
    const moins = [...parPorts].sort((a, b) => a.n - b.n || (a.o.intitule ?? '').localeCompare(b.o.intitule ?? '', 'fr')).slice(0, 5);
    const cout = avecPrix.filter((o) => ports.get(o.id)).map((o) => ({ o, c: o.prix / ports.get(o.id) })).sort((a, b) => b.c - a.c).slice(0, 5);
    const compte = (cle) => { const m = new Map(); for (const o of dressing) for (const v of [].concat(o[cle] ?? [])) if (v) m.set(v, (m.get(v) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const cats = compte('categorie'), coul = compte('couleurs');
    const maxN = Math.max(1, ...parPorts.map((x) => x.n));
    const carte = (titre, contenu) => `<section class="gr-stat"><h2>${titre}</h2>${contenu}</section>`;

    ecran.innerHTML = `
      <button type="button" class="gr-pilule gr-tenue-du-jour" id="gr-tenue-du-jour">${svg('tenue')}<span>Tenue du jour</span></button>
      <div class="gr-tuiles">
        <section class="gr-tuile gr-tuile-large"><h2>Utilisation sur un an</h2><b>${taux} %</b>
          <span class="gr-jauge" role="meter" aria-valuenow="${taux}" aria-valuemin="0" aria-valuemax="100" aria-label="Utilisation sur un an"><i style="inline-size:${taux}%"></i><s style="inset-inline-start:85%"></s></span>
          <span>${utilisees} sur ${dressing.length} · objectif 85 %</span></section>
        <section class="gr-tuile"><h2>Valeur du dressing</h2><b>${euros(valeur)}</b></section>
        <section class="gr-tuile"><h2>Coût par utilisation</h2><b>${portsPayes ? euros(valeur / portsPayes) : '—'}</b></section>
      </div>
      ${plus.length ? carte('Les plus portées', barres(plus.map((x) => ({ nom: x.o.intitule, valeur: x.n })), maxN)) : ''}
      ${moins.length ? carte('Les moins portées', barres(moins.map((x) => ({ nom: x.o.intitule, valeur: x.n })), maxN)) : ''}
      ${cout.length ? carte('Coût par utilisation le plus haut', barres(cout.map((x) => ({ nom: x.o.intitule, valeur: x.c, texte: euros(x.c) })), cout[0].c)) : ''}
      ${cats.length ? carte('Par catégorie', barres(cats.map(([nom, n]) => ({ nom, valeur: n })), cats[0][1])) : ''}
      ${coul.length ? carte('Par couleur', barres(coul.map(([nom, n]) => ({ nom, valeur: n, pastille: COULEURS[nom] ?? '#ccc' })), coul[0][1])) : ''}`;
    ecran.querySelector('#gr-tenue-du-jour').addEventListener('click', () => ouvrirTenueDuJour(svg));
  }
  // se redessine après une Tenue du jour ou une synchronisation
  let attente = null;
  const plusTard = () => { if (!ecran.isConnected) return arreter(); clearTimeout(attente); attente = setTimeout(dessiner, 150); };
  const arreter = () => { window.removeEventListener('gr-modifie', plusTard); window.removeEventListener('gr-synchronise', plusTard); };
  window.addEventListener('gr-modifie', plusTard);
  window.addEventListener('gr-synchronise', plusTard);
  await dessiner();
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
