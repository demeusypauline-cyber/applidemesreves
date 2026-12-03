// Garde-robe › Vente : ce que je vends ou dont je me débarrasse (statuts À vendre, Vinted, Vendu).
import { echapper } from './commun.js';
import { objetsVisibles } from './donnees.js';
import { cachePhotos } from './pieces.js';
import { ouvrirFicheObjet } from './fiche-objet.js';

const VUES = [['À vendre', 'À vendre'], ['Vinted', 'Vinted'], ['Vendu', 'Vendu']];
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });

export async function afficherVente(conteneur, svg) {
  let objets = await objetsVisibles();
  let vue = 'À vendre';
  const { photo, vider } = cachePhotos();
  conteneur.innerHTML = `
    <div class="gr">
      <div class="choix gr-segments" role="group" aria-label="Vente">${VUES.map(([v, nom]) => `<button type="button" data-vue="${v}" aria-pressed="${v === vue}">${nom}</button>`).join('')}</div>
      <section class="gr-tuile" id="gr-total"></section>
      <ul class="gr-liste" id="gr-liste"></ul>
    </div>`;
  const ecran = conteneur.querySelector('.gr');

  async function dessiner() {
    const liste = objets.filter((o) => o.statut === vue).sort((a, b) => (b.modifie ?? 0) - (a.modifie ?? 0));
    const total = liste.reduce((t, o) => t + (o.prixSuggere ?? 0), 0);
    ecran.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    ecran.querySelector('#gr-total').innerHTML = `<h2>${liste.length} article${liste.length > 1 ? 's' : ''} · ${vue === 'Vendu' ? 'récupéré' : 'à récupérer'}</h2><b>${euros(total)}</b>`;
    const ul = ecran.querySelector('#gr-liste');
    if (!liste.length) { ul.innerHTML = `<li class="gr-vide"><p>Rien ici.</p></li>`; return; }
    ul.innerHTML = (await Promise.all(liste.map(async (o) => {
      const u = await photo(o.id);
      return `<li><button type="button" class="gr-ligne" data-id="${o.id}">
        <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
        <span class="gr-infos"><b>${echapper(o.intitule)}</b><span>${[o.marque, o.categorie, o.taille].filter(Boolean).map(echapper).join(' · ')}</span></span>
        <b class="gr-prix">${o.prixSuggere != null ? euros(o.prixSuggere) : ''}</b>
      </button></li>`;
    }))).join('');
  }

  const recharger = async () => { objets = await objetsVisibles(); vider(); dessiner(); };
  const fiche = (objet) => ouvrirFicheObjet({ svg, objets, vignette: (o) => photo(o.id) }, objet, { apres: recharger, supprime: recharger });

  ecran.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-vue]'); if (seg) { vue = seg.dataset.vue; return dessiner(); }
    const ligne = e.target.closest('.gr-ligne'); if (ligne) fiche(objets.find((o) => o.id === ligne.dataset.id));
  });
  const rafraichir = async () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); recharger(); };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessiner();
}
