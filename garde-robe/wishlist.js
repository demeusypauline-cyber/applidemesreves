// Garde-robe › Wishlist : toutes mes envies, vêtements ou non (statut Shopping ou Rupture), comparées à mes règles de shopping (« M - Règles de shopping »).
// Puces par type (Vêtement, Tech, Maison…) dès qu'il y en a plusieurs.
import { annulable, echapper, montrerChoisie, preparerFenetre } from './commun.js';
import { objetsVisibles, journalVisible, enregistrerObjet } from './donnees.js';
import { cachePhotos } from './pieces.js';
import { ouvrirFicheObjet } from './fiche-objet.js';
import { aujourdhui } from './tenue-du-jour.js';
import { pieceMaison, reglesPour, REGLAGES, TYPES } from './listes.js';

const VUES = [['Shopping', 'Envies'], ['Rupture', 'Rupture']];

const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const jours = (t) => Math.max(0, Math.floor((Date.now() - t) / 864e5));
const depuis = (t) => { const j = jours(t); return j < 1 ? "aujourd'hui" : j < 60 ? `${j} j` : j < 730 ? `${Math.round(j / 30)} mois` : `${Math.round(j / 365)} ans`; };

// Utilisation du dressing sur un an (règle : objectif des réglages, 85 % au départ, avant d'acheter)
async function utilisation(objets) {
  const dressing = objets.filter((o) => o.statut === 'Dressing' && !pieceMaison(o));
  const auj = new Date(); auj.setMinutes(auj.getMinutes() - auj.getTimezoneOffset()); const fin = auj.toISOString().slice(0, 10), debut = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const portes = new Set();
  for (const j of await journalVisible()) if (j.date >= debut && j.date <= fin) for (const id of j.pieces ?? []) portes.add(id);
  return dressing.length ? Math.round((dressing.filter((o) => portes.has(o.id)).length / dressing.length) * 100) : 100;
}

export async function afficherWishlist(conteneur, svg) {
  let objets = await objetsVisibles();
  let vue = 'Shopping', type = null;   // type : filtre des envies (Vêtement, Tech…)
  const { photo, vider } = cachePhotos();
  conteneur.innerHTML = `
    <div class="gr">
      <div class="choix gr-segments" role="group" aria-label="Wishlist">${VUES.map(([v, nom]) => `<button type="button" data-vue="${v}" aria-pressed="${v === vue}">${nom}</button>`).join('')}</div>
      <div id="gr-types"></div>
      <section class="gr-tuile" id="gr-total"></section>
      <ul class="gr-liste" id="gr-liste"></ul>
      <button type="button" class="gr-plus" id="gr-ajouter" aria-label="Ajouter une envie">${svg('plus')}</button>
    </div>`;
  const ecran = conteneur.querySelector('.gr');

  async function dessiner() {
    const deLaVue = objets.filter((o) => o.statut === vue);
    const types = TYPES.filter((t) => deLaVue.some((o) => (o.type ?? 'Vêtement') === t));
    if (type && !types.includes(type)) type = null;
    ecran.querySelector('#gr-types').innerHTML = types.length > 1 ? `<div class="lo-defile"><div class="gr-puces lo-filtres" role="group" aria-label="Types">${[null, ...types].map((t) => `<button type="button" class="gr-puce" data-type="${t ?? ''}" aria-pressed="${t === type}">${t ?? 'Tout'}<small>${t ? deLaVue.filter((o) => (o.type ?? 'Vêtement') === t).length : deLaVue.length}</small></button>`).join('')}</div></div>` : '';
    montrerChoisie(ecran);
    const liste = deLaVue.filter((o) => !type || (o.type ?? 'Vêtement') === type).sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
    const total = liste.reduce((t, o) => t + (o.prix ?? 0), 0);
    ecran.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    ecran.querySelector('#gr-total').innerHTML = `<h2>${liste.length} ${vue === 'Shopping' ? 'envie' : 'article'}${liste.length > 1 ? 's' : ''}</h2><b>${euros(total)}</b>`;
    const ul = ecran.querySelector('#gr-liste');
    if (!liste.length) { ul.innerHTML = `<li class="gr-vide"><p>${vue === 'Shopping' ? 'Aucune envie.' : 'Rien en rupture.'}</p></li>`; return; }
    const lignes = await Promise.all(liste.map(async (o) => {
      const u = await photo(o.id);
      const ecart = o.prix != null && o.prixSuggere != null ? o.prix - o.prixSuggere : 0;
      return `<li><button type="button" class="gr-ligne" data-id="${o.id}">
        <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('envie')}</span>
        <span class="gr-infos"><b>${echapper(o.intitule)}</b><span>${[o.marque || o.categorie || o.type, o.cree ? `envie depuis ${depuis(o.cree)}` : ''].filter(Boolean).map(echapper).join(' · ')}</span>
          ${ecart > 0 ? `<span class="gr-etiquette gr-depasse">+${euros(ecart)} sur mon prix</span>` : ''}</span>
        <b class="gr-prix">${o.prix ? euros(o.prix) : ''}</b>
      </button>${/^https?:\/\//i.test(o.lien ?? '') ? `<a class="gr-lien-boutique" href="${echapper(o.lien)}" target="_blank" rel="noopener" aria-label="Ouvrir la boutique : ${echapper(o.intitule)}">${svg('lien')}</a>` : ''}</li>`;
    }));
    ul.innerHTML = lignes.join('');
  }

  const fiche = (objet, defaut) => ouvrirFicheObjet({ svg, objets, vignette: (o) => photo(o.id) }, objet, {
    defaut,
    async apres() { objets = await objetsVisibles(); vider(); dessiner(); },
    async supprime() { objets = await objetsVisibles(); vider(); dessiner(); },
  });

  // ---------- avant d'acheter : mes règles de shopping ----------
  async function avantAchat(o) {
    const dlg = preparerFenetre('gr-dlg-achat');
    const regles = reglesPour(o.categorie)
      .filter((r, i, t) => t.indexOf(r) === i);
    const taux = await utilisation(objets);
    const u = await photo(o.id);
    dlg.setAttribute('aria-labelledby', 'gr-titre-achat');
    dlg.innerHTML = `
      <form method="dialog" class="gr-form">
        <div class="gr-entete-achat"><span class="gr-photo">${u ? `<img src="${u}" alt="">` : svg('envie')}</span>
          <div class="gr-entete-texte"><h1 id="gr-titre-achat">${echapper(o.intitule)}</h1><span>${o.prix ? euros(o.prix) : ''}${o.prixSuggere != null ? ` · mon prix ${euros(o.prixSuggere)}` : ''}</span></div>
          <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        ${regles.length ? `<fieldset class="gr-groupe"><legend>Mes règles</legend><div class="gr-regles">${regles.map((r) => `<label class="gr-regle"><input type="checkbox" name="regle"><span>${echapper(r)}</span></label>`).join('')}</div></fieldset>` : ''}
        <label class="gr-champ">Prix payé (€)<input name="prixPaye" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prix ?? ''}"></label>
        <p class="gr-alerte" data-ok="${taux >= REGLAGES.objectif}">Utilisation du dressing sur un an : <b>${taux} %</b>${taux < REGLAGES.objectif ? ' — trier ou vendre avant d’acheter' : ''}</p>
        <div class="gr-actions">
          <button type="button" class="gr-icone gr-icone-discrete" id="gr-modifier" aria-label="Modifier">${svg('crayon')}</button>
          <button type="button" class="gr-icone gr-icone-discrete" id="gr-rupture" aria-label="${o.statut === 'Rupture' ? 'Plus en rupture' : 'En rupture'}" aria-pressed="${o.statut === 'Rupture'}">${svg('rupture')}</button>
          <span></span>
          <button type="submit" class="gr-pilule" id="gr-acheter" ${regles.length ? 'disabled' : ''}>${svg('dressing')}<span>Je l’achète</span></button>
        </div>
      </form>`;
    const acheter = dlg.querySelector('#gr-acheter');
    // une seule règle non remplie : je n'achète pas
    dlg.querySelectorAll('[name=regle]').forEach((c) => c.addEventListener('change', () => {
      acheter.disabled = [...dlg.querySelectorAll('[name=regle]')].some((x) => !x.checked);
    }));
    const changer = async (champs) => { await enregistrerObjet({ ...o, ...champs, modifie: Date.now() }); objets = await objetsVisibles(); dlg.close(); dessiner(); };
    dlg.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      // le prix payé devient le prix de la pièce (stats, coût par utilisation) ; le prix affiché en boutique est gardé s'il diffère
      const v = e.target.prixPaye.value; const paye = v === '' ? o.prix ?? null : Number(v);
      changer({ statut: 'Dressing', achete: Date.now(), dateAchat: aujourdhui(), prix: paye, ...(o.prix != null && paye !== o.prix ? { prixAffiche: o.prix } : {}) }).then(() => annulable(`${o.intitule} : acheté`, svg, async () => { await enregistrerObjet({ ...o, modifie: Date.now() }); objets = await objetsVisibles(); if (ecran.isConnected) dessiner(); }));
    });
    dlg.querySelector('#gr-rupture').addEventListener('click', () => changer({ statut: o.statut === 'Rupture' ? 'Shopping' : 'Rupture' }));
    dlg.querySelector('#gr-modifier').addEventListener('click', () => { dlg.close(); fiche(o); });
    dlg.showModal();
  }

  ecran.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-vue]'); if (seg) { vue = seg.dataset.vue; return dessiner(); }
    const ty = e.target.closest('[data-type]'); if (ty) { type = ty.dataset.type || null; return dessiner(); }
    const ligne = e.target.closest('.gr-ligne'); if (ligne) return avantAchat(objets.find((o) => o.id === ligne.dataset.id));
  });
  ecran.querySelector('#gr-ajouter').addEventListener('click', () => fiche(null, { statut: vue, cree: Date.now(), ...(type ? { type } : {}) }));
  const rafraichir = async () => {
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    objets = await objetsVisibles(); vider(); dessiner();
  };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessiner();
}
