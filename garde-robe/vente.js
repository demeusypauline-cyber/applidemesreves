// Garde-robe › Vente : ce que je vends ou dont je me débarrasse (statuts À vendre, Vinted, Vendu).
import { echapper } from './commun.js';
import { objetsVisibles } from './donnees.js';
import { cachePhotos } from './pieces.js';
import { ouvrirFicheObjet } from './fiche-objet.js';
import { dateCourte } from './vie.js';
import { ficheDemandee } from './cible.js';

const VUES = [['À vendre', 'À vendre'], ['Vinted', 'Vinted'], ['Vendu', 'Vendu']];
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });

// Part du prix d'achat récupérée à la revente (seulement les articles dont je connais le prix payé et le prix de vente)
export function partRecuperee(liste) {
  const l = liste.filter((o) => o.prix > 0 && o.prixVente >= 0 && o.prixVente !== null && o.prixVente !== undefined);
  if (!l.length) return null;
  return Math.round((l.reduce((t, o) => t + o.prixVente, 0) / l.reduce((t, o) => t + o.prix, 0)) * 100);
}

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
    const liste = objets.filter((o) => o.statut === vue).sort((a, b) => (vue === 'Vendu' ? (b.dateVente ?? '').localeCompare(a.dateVente ?? '') : 0) || (b.modifie ?? 0) - (a.modifie ?? 0));
    // Vendu : l'argent vraiment récupéré (prixVente) ; À vendre et Vinted : le prix que j'en espère (prixSuggere)
    const prixDe = (o) => (vue === 'Vendu' ? o.prixVente : o.prixSuggere);
    const total = liste.reduce((t, o) => t + (prixDe(o) ?? 0), 0);
    ecran.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
    const bilan = partRecuperee(liste);
    ecran.querySelector('#gr-total').innerHTML = `<h2>${total ? liste.length + ' article' : 'Article'}${liste.length > 1 ? 's' : ''}${total ? ` · ${vue === 'Vendu' ? 'récupéré' : 'à récupérer'}` : ''}</h2><b>${total ? euros(total) : liste.length}</b>${vue === 'Vendu' && bilan !== null ? `<span class="gr-bilan" title="Part du prix d’achat récupérée">${svg('vente')} ${bilan} %</span>` : ''}`;
    const ul = ecran.querySelector('#gr-liste');
    if (!liste.length) { ul.innerHTML = `<li class="gr-vide" role="status">${svg('plus')}<span class="sr">Rien ici.</span></li>`; return; }
    ul.innerHTML = (await Promise.all(liste.map(async (o) => {
      const u = await photo(o.id);
      return `<li><button type="button" class="gr-ligne" data-id="${o.id}">
        <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
        <span class="gr-infos"><b>${echapper(o.intitule)}</b><span>${(vue === 'Vendu' ? [o.plateforme, o.dateVente && dateCourte(o.dateVente)] : [o.marque, o.categorie, o.taille]).filter(Boolean).map(echapper).join(' · ')}</span></span>
        <b class="gr-prix">${prixDe(o) != null ? euros(prixDe(o)) : ''}</b>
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
  { const v = ficheDemandee(objets); if (v) fiche(v); }   // venu de la recherche ou des Finances
}
