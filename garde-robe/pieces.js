// Garde-robe — pièces du dressing partagées par Tenues et Journal : photos, mosaïque, choix des pièces.
import { echapper, preparerFenetre, plat } from './commun.js';
import { role, ENVIES } from './listes.js';
import { lirePhoto } from './donnees.js';

// Photos affichées (adresses gardées le temps de l'écran)
export function cachePhotos() {
  const urls = new Map();
  return {
    async photo(id) {
      if (!urls.has(id)) { const p = await lirePhoto(id); urls.set(id, p ? URL.createObjectURL(p) : ''); }
      return urls.get(id);
    },
    vider() { for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); },
  };
}

// Mosaïque de 1 à 4 photos
export async function mosaique({ photo, svg }, pieces) {
  const quatre = pieces.slice(0, 4);
  if (!quatre.length) return `<span class="gr-photo">${svg('tenue')}</span>`;
  const cases = await Promise.all(quatre.map(async (p) => {
    const u = await photo(p.id);
    return `<span>${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>`;
  }));
  return `<span class="gr-photo gr-mosaique" data-n="${quatre.length}">${cases.join('')}</span>`;
}

// Choix des pièces (fenêtre) : pièces au Dressing, plus celles déjà choisies.
// accepte (facultatif) : ne garde que ces pièces (ex. les accessoires) et ajoute les envies à acheter.
// unique : toucher une pièce la choisit et referme (une ligne du compositeur).
export function choisirPieces({ objets, photo, svg }, dejaChoisies, valider, accepte = null, unique = false) {
const dlgPieces = preparerFenetre('gr-dlg-pieces');
  const choisies = new Set(dejaChoisies);
  const possibles = objets.filter((o) => choisies.has(o.id) || (accepte ? accepte(o) && (o.statut === 'Dressing' || ENVIES.includes(o.statut)) : o.statut === 'Dressing'))
    .sort((a, b) => (a.categorie ?? '').localeCompare(b.categorie ?? '', 'fr') || (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
  dlgPieces.setAttribute('aria-labelledby', 'gr-titre-pieces');
  dlgPieces.innerHTML = `
    <form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="gr-titre-pieces">Pièces</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-recherche gr-recherche-fenetre">${svg('recherche')}<input type="search" id="gr-chercher-piece" aria-label="Rechercher une pièce" placeholder="Rechercher" enterkeyhint="search"></label>
      <ul class="gr-grille gr-choix" id="gr-choix"></ul>
      <div class="gr-actions">
        <b class="gr-compte" id="gr-compte"></b>
        <span></span>
        <button type="submit" class="gr-rond" aria-label="Valider">${svg('coche')}</button>
      </div>
    </form>`;
  const compter = () => { dlgPieces.querySelector('#gr-compte').textContent = `${choisies.size} choisie${choisies.size > 1 ? 's' : ''}`; };
  async function dessiner(filtre = '') {
    const f = plat(filtre);
    const liste = possibles.filter((o) => !f || plat([o.intitule, o.marque, o.categorie, ...(o.couleurs ?? [])].join(' ')).includes(f));
    const cartes = await Promise.all(liste.map(async (o) => {
      const u = await photo(o.id);
      return `<li><label class="gr-carte gr-carte-choix"><input type="checkbox" value="${o.id}" ${choisies.has(o.id) ? 'checked' : ''}>
        <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>
        <span class="gr-infos"><b>${echapper(o.intitule)}</b>${o.categorie ? `<span>${echapper(o.categorie)}</span>` : ''}${ENVIES.includes(o.statut) ? `<span class="gr-a-acheter">${svg('envie')}</span>` : ''}</span></label></li>`;
    }));
    dlgPieces.querySelector('#gr-choix').innerHTML = cartes.join('') || '<li class="gr-vide"><p>Aucune pièce.</p></li>';
  }
  dlgPieces.querySelector('#gr-choix').addEventListener('change', (e) => {
    if (unique) { dlgPieces.close(); return valider([e.target.value]); }
    if (e.target.checked) choisies.add(e.target.value); else choisies.delete(e.target.value);
    compter();
  });
  dlgPieces.querySelector('#gr-chercher-piece').addEventListener('input', (e) => dessiner(e.target.value.trim()));
  dlgPieces.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    // garder l'ordre déjà choisi, puis les nouvelles
    valider([...dejaChoisies.filter((id) => choisies.has(id)), ...[...choisies].filter((id) => !dejaChoisies.includes(id))]);
    dlgPieces.close();
  });
  compter(); dessiner();
  dlgPieces.showModal();
}

// Champ « Pièces » d'un formulaire : liste (photo, intitulé, × pour retirer) et bouton pour choisir.
export const htmlChampPieces = (svg, titre = 'Pièces') => `<section class="gr-groupe gr-accessoires" aria-label="${titre}">
  <div class="gr-entete"><h2>${titre}</h2><span></span><button type="button" class="gr-icone gr-icone-ronde" id="gr-choisir" aria-label="Choisir des ${titre.toLowerCase()}">${svg('plus')}</button></div>
  <ul class="gr-pieces" id="gr-pieces"></ul>
  <div class="gr-collants" id="gr-collants" hidden></div>
</section>`;
export function champPieces(ctx, racine, parId, depart, accepte = null) {
  const { photo, svg } = ctx;
  let choix = depart.filter((id) => parId.has(id));
  async function dessiner() {
    const items = await Promise.all(choix.map(async (id) => {
      const p = parId.get(id); const u = await photo(id);
      return `<li><span class="gr-photo">${u ? `<img src="${u}" alt="">` : svg('garderobe')}</span><span>${echapper(p.intitule)}</span>
        <button type="button" class="gr-retirer" data-retirer="${id}" aria-label="Retirer ${echapper(p.intitule)}">×</button></li>`;
    }));
    racine.querySelector('#gr-pieces').innerHTML = items.join('');
  }
  racine.querySelector('#gr-pieces').addEventListener('click', (e) => {
    const b = e.target.closest('[data-retirer]'); if (!b) return;
    choix = choix.filter((id) => id !== b.dataset.retirer); dessiner(); racine.dispatchEvent(new CustomEvent('gr-pieces-changees'));
  });
  racine.querySelector('#gr-choisir').addEventListener('click', () => choisirPieces(ctx, choix, (n) => { choix = n; dessiner(); racine.dispatchEvent(new CustomEvent('gr-pieces-changees')); }, accepte));
  dessiner();
  return { ids: () => [...choix], changer(ids) { choix = ids.filter((id) => parId.has(id)); dessiner(); racine.dispatchEvent(new CustomEvent('gr-pieces-changees')); } };
}

// Les pièces d'une tenue rangées : les 3 habits principaux (le premier de chaque) et les accessoires.
export function ranger(pieces) {
  const principaux = {}; const accessoires = [];
  for (const p of pieces) { const r = role(p.categorie); if (r !== 'accessoire' && !principaux[r]) principaux[r] = p; else accessoires.push(p); }
  return { principaux, accessoires };
}

// Silhouette d'une tenue : haut, bas et chaussures empilés en long, accessoires en petits ronds de chaque côté.
export async function silhouette({ photo, svg }, pieces) {
  const { principaux, accessoires } = ranger(pieces);
  const image = async (p) => { const u = await photo(p.id); return u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe'); };
  const corps = await Promise.all(['haut', 'bas', 'chaussures'].filter((r) => principaux[r]).map(async (r) => `<span class="gr-sil-${r}">${await image(principaux[r])}</span>`));
  const ronds = await Promise.all(accessoires.slice(0, 6).map(async (p) => `<span>${await image(p)}</span>`));
  const gauche = ronds.filter((_, i) => i % 2 === 0), droite = ronds.filter((_, i) => i % 2 === 1);
  if (!corps.length && !ronds.length) return `<span class="gr-photo">${svg('tenue')}</span>`;
  return `<span class="gr-silhouette"><span class="gr-sil-acc">${gauche.join('')}</span><span class="gr-sil-corps">${corps.join('')}</span><span class="gr-sil-acc">${droite.join('')}</span></span>`;
}
