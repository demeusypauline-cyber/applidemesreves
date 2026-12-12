// Santé › Humeur : une grille du mois (comme le calendrier des règles). On choisit un visage, puis on touche les jours.
// L'humeur se range dans la fiche du jour (id « sante-AAAA-MM-JJ », nature « sante-jour »), champ « humeur » de 1 à 5.
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { HUMEURS, visage, reprendreHumeurs } from './sommeil.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const fr = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

export async function afficherHumeur(conteneur, svg) {
  await reprendreHumeurs();
  let mois = aujourdhui().slice(0, 7), choix = 3, fiches = [];
  const lire = async () => { fiches = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'sante-jour'); };
  await lire();
  conteneur.innerHTML = `<div class="gr bt-cycle"><section class="gr-stat">
    <div class="bt-jour">
      <button type="button" class="gr-icone gr-icone-discrete" data-mois="-1" aria-label="Mois précédent">${svg('monter')}</button>
      <h1 id="hu-mois"></h1>
      <button type="button" class="gr-icone gr-icone-discrete" data-mois="1" aria-label="Mois suivant">${svg('monter')}</button>
    </div>
    <div class="cy-grille" role="grid" aria-labelledby="hu-mois"><div class="cy-entete" role="row">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => `<span role="columnheader">${j}</span>`).join('')}</div><div id="hu-jours" class="cy-jours"></div></div>
    <div class="so-humeurs" role="group" aria-label="Choisir une humeur">${HUMEURS.map((h, i) => `<button type="button" class="so-humeur" data-choix="${i + 1}" aria-pressed="false" title="${h}" aria-label="${h}">${visage(i + 1)}</button>`).join('')}</div>
    <div class="so-moyennes"><span><b id="hu-m7">—</b> sur 7 jours</span><span><b id="hu-m30">—</b> sur 30 jours</span></div>
  </section><ul class="co-liste" id="hu-histo"></ul></div>`;
  const ecran = conteneur.querySelector('.gr');
  function dessiner() {
    const [a, m] = mois.split('-').map(Number), auj = aujourdhui();
    ecran.querySelector('#hu-mois').textContent = new Date(a, m - 1, 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const par = new Map(fiches.filter((j) => j.humeur).map((j) => [j.date, j.humeur]));
    const decalage = (new Date(`${mois}-01T12:00:00`).getDay() + 6) % 7, nb = new Date(a, m, 0).getDate(), cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span class="cy-vide"></span>');
    for (let j = 1; j <= nb; j++) {
      const d = `${mois}-${String(j).padStart(2, '0')}`, h = par.get(d);
      cases.push(`<button type="button" class="cy-jour so-case" data-date="${d}" ${d === auj ? 'aria-current="date"' : ''} ${d > auj ? 'disabled' : ''} aria-label="${new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}${h ? ', ' + HUMEURS[h - 1] : ''}">${h ? visage(h) : j}</button>`);
    }
    ecran.querySelector('#hu-jours').innerHTML = cases.join('');
    ecran.querySelectorAll('[data-choix]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.choix) === choix)));
    const depuis = (n) => [...par].filter(([d]) => d >= iso(new Date(Date.now() - n * 864e5))).map(([, h]) => h);
    const m7 = moy(depuis(7)), m30 = moy(depuis(30));
    ecran.querySelector('#hu-histo').innerHTML = fiches.filter((j) => j.humeur).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 14).map((j) => `<li><span>${dateCourte(j.date)}</span><span>${HUMEURS[j.humeur - 1]}</span><span>${visage(j.humeur)}</span></li>`).join('');
    ecran.querySelector('#hu-m7').textContent = m7 ? fr(m7) + ' / 5' : '—';
    ecran.querySelector('#hu-m30').textContent = m30 ? fr(m30) + ' / 5' : '—';
  }
  async function noter(date) {
    const du = fiches.find((j) => j.date === date) ?? {}, t = Date.now();
    const humeur = du.humeur === choix ? null : choix;   // retoucher le même visage efface l'humeur du jour
    const n = { ...du, id: 'sante-' + date, nature: 'sante-jour', date, cree: du.cree ?? t, modifie: t };
    if (humeur) n.humeur = humeur; else delete n.humeur;
    await enregistrerObjet(n); await lire(); dessiner();
  }
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mois]');
    if (b) { const [a, m] = mois.split('-').map(Number), d = new Date(a, m - 1 + Number(b.dataset.mois), 15); mois = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return dessiner(); }
    const c = e.target.closest('[data-choix]'); if (c) { choix = Number(c.dataset.choix); return dessiner(); }
    const j = e.target.closest('.so-case'); if (j) noter(j.dataset.date);
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); await lire(); dessiner(); };
  window.addEventListener('gr-synchronise', rafraichir);
  dessiner();
}
