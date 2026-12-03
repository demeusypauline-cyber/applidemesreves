// Garde-robe — fiche d'un objet, partagée par le Dressing et la Wishlist.
import { TYPES, STATUTS, CATEGORIES, COULEURS, SAISONS, OCCASIONS, MARQUES } from './listes.js';
import { echapper, puces, preparerFenetre } from './commun.js';
import { enregistrerObjet, supprimerObjet, enregistrerPhoto, nouvelId, reduirePhoto } from './donnees.js';

// Fiche d'un objet (fenêtre) : utilisée par le Dressing et la Wishlist.
// apres(fiche, nouveau) après Enregistrer ; supprime(id) après Supprimer ; defaut : valeurs d'un nouvel objet.
export function ouvrirFicheObjet({ svg, objets, vignette }, objet, { apres, supprime, defaut = {} }) {
const dlgObjet = preparerFenetre('gr-dlg-objet');
const o = objet ?? { id: nouvelId(), type: 'Vêtement', statut: 'Dressing', couleurs: [], saisons: [], occasions: [], ...defaut };
  const nouveau = !objet;
  let photo = null;   // nouvelle photo choisie (Blob), ou 'retirer'
  const offerts = [...new Set(objets.map((x) => x.offertPar).filter(Boolean))];
  const marques = [...new Set([...MARQUES, ...objets.map((x) => x.marque).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'fr'));
  dlgObjet.innerHTML = `
    <form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="gr-titre-objet">${nouveau ? 'Nouvel objet' : 'Modifier'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-zone-photo">
        <span class="gr-photo grande" id="gr-apercu">${svg('garderobe')}</span>
        <label class="gr-pilule gr-pilule-claire">${svg('photo')}<span id="gr-texte-photo">Ajouter une photo</span><input type="file" accept="image/*" id="gr-fichier" hidden></label>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button>
      </div>
      <label class="gr-champ">Intitulé<input name="intitule" required autocomplete="off" value="${echapper(o.intitule)}"></label>
      <fieldset class="gr-groupe"><legend>Type</legend>${puces('type', TYPES, [o.type], { type: 'radio' })}</fieldset>
      <div class="gr-deux">
        <label class="gr-champ">Catégorie<select name="categorie"><option value=""></option>${CATEGORIES.map((c) => `<option ${o.categorie === c ? 'selected' : ''}>${echapper(c)}</option>`).join('')}</select></label>
        <label class="gr-champ">Statut<select name="statut">${STATUTS.map((s) => `<option ${o.statut === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      </div>
      <fieldset class="gr-groupe"><legend>Couleurs</legend>${puces('couleurs', Object.keys(COULEURS), o.couleurs, { pastilles: true })}</fieldset>
      <fieldset class="gr-groupe"><legend>Saisons</legend>${puces('saisons', SAISONS, o.saisons)}</fieldset>
      <fieldset class="gr-groupe"><legend>Occasions</legend>${puces('occasions', OCCASIONS, o.occasions)}</fieldset>
      <div class="gr-deux">
        <label class="gr-champ">Marque<input name="marque" list="gr-marques" autocomplete="off" value="${echapper(o.marque)}"></label>
        <label class="gr-champ">Taille<input name="taille" autocomplete="off" value="${echapper(o.taille)}"></label>
      </div>
      <div class="gr-deux">
        <label class="gr-champ">Prix (€)<input name="prix" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prix ?? ''}"></label>
        <label class="gr-champ">Prix suggéré (€)<input name="prixSuggere" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prixSuggere ?? ''}"></label>
      </div>
      <label class="gr-champ">Offert par<input name="offertPar" list="gr-offerts" autocomplete="off" value="${echapper(o.offertPar)}"></label>
      <label class="gr-champ">Lien<input name="lien" type="url" inputmode="url" autocomplete="off" value="${echapper(o.lien)}"></label>
      <datalist id="gr-marques">${marques.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
      <datalist id="gr-offerts">${offerts.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
      <div class="gr-actions">
        ${nouveau ? '' : `<button type="button" class="gr-icone gr-icone-discrete" id="gr-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>`}
        <span></span>
        <button type="submit" class="gr-pilule" value="enregistrer">Enregistrer</button>
      </div>
    </form>`;
  dlgObjet.setAttribute('aria-labelledby', 'gr-titre-objet');
  const apercu = dlgObjet.querySelector('#gr-apercu');
  const montrerPhoto = (url) => {
    apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('garderobe');
    dlgObjet.querySelector('#gr-texte-photo').textContent = url ? 'Changer la photo' : 'Ajouter une photo';
    dlgObjet.querySelector('#gr-retirer-photo').hidden = !url;
  };
  vignette(o).then((u) => { if (!nouveau && u) montrerPhoto(u); });
  dlgObjet.querySelector('#gr-fichier').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    photo = await reduirePhoto(f); montrerPhoto(URL.createObjectURL(photo));
  });
  dlgObjet.querySelector('#gr-retirer-photo').addEventListener('click', () => { photo = 'retirer'; montrerPhoto(''); });
  dlgObjet.querySelector('#gr-supprimer')?.addEventListener('click', async () => {
    await supprimerObjet(o.id); dlgObjet.close(); supprime(o.id);
  });
  dlgObjet.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    const nombre = (k) => (d.get(k) === '' ? null : Number(d.get(k)));
    const fiche = {
      ...o, intitule: d.get('intitule').trim(), type: d.get('type'), categorie: d.get('categorie'), statut: d.get('statut'),
      couleurs: d.getAll('couleurs'), saisons: d.getAll('saisons'), occasions: d.getAll('occasions'),
      marque: d.get('marque').trim(), taille: d.get('taille').trim(), prix: nombre('prix'), prixSuggere: nombre('prixSuggere'),
      offertPar: d.get('offertPar').trim(), lien: d.get('lien').trim(), cree: o.cree ?? Date.now(), modifie: Date.now(),
      ...(photo ? { photoMaj: Date.now() } : {}),
    };
    if (photo === 'retirer') await enregistrerPhoto(o.id, null);
    else if (photo) await enregistrerPhoto(o.id, photo);
    await enregistrerObjet(fiche);
    dlgObjet.close(); apres(fiche, nouveau);
  });
  dlgObjet.showModal();
  if (nouveau) dlgObjet.querySelector('[name=intitule]').focus();
}
