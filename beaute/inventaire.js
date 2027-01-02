// Beauté — inventaire de mes produits : Skin care, Maquillage, Parfums (un onglet chacun, même écran).
// Les produits sont rangés avec les objets de la garde-robe (nature « beaute ») : même base sur l'appareil,
// même synchronisation Drive et même sauvegarde, sans rien changer au programme Apps Script.
// La garde-robe ne les montre pas (elle n'affiche que les objets sans nature).
import { suivreTitre } from '../garde-robe/deviner.js';
import { deuxPhotos } from '../garde-robe/camera.js';
import { echapper, puces, preparerFenetre, supprimerAnnulable, annulable, plat, plusMois } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, enregistrerPhoto, nouvelId, reduirePhoto } from '../garde-robe/donnees.js';
import { cachePhotos } from '../garde-robe/pieces.js';
import { barresMois, douzeMois } from '../garde-robe/stats.js';
import { usages, coutParUsage } from './guide.js';
import { assister, apiPhoto, badgeLien, SANS_NOM } from '../garde-robe/photo-infos.js';
import { champContenance, brancherContenance, contenanceDuTexte, prixAux100 } from './contenance.js';
import { lireProduit, typeProduit, actifsDuTexte, lienProduit } from './lire-produit.js';
import { nomPropre } from './lire-flacon.js';
import { ficheDemandee } from '../garde-robe/cible.js';

export const RAYONS = {
  'Skin care': ['Démaquillant', 'Nettoyant', 'Exfoliant', 'Sérum', 'Crème hydratante', 'Crème solaire', 'Masque', 'Soin ciblé', 'Contour des yeux', 'Lèvres', 'Corps'],
  'Maquillage': ['Teint', 'Correcteur', 'Poudre', 'Blush', 'Bronzer', 'Highlighter', 'Fards à paupières', 'Eye-liner', 'Mascara', 'Sourcils', 'Lèvres', 'Pinceaux', 'Autre'],
  'Parfum': ['Eau de parfum', 'Eau de toilette', 'Extrait', 'Brume', 'Huile parfumée'],
};
export const ACTIFS = ['Niacinamide', 'Acide azélaïque', 'Rétinal', 'Rétinol', 'Acide glycolique', 'Acide mandélique', 'Acide salicylique', 'Alpha-arbutine',
  'Vitamine C', 'Acide tranexamique', 'Acide hyaluronique', 'Centella', 'Zinc', 'Céramides', 'SPF'];
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const ZONES = ['Visage', 'Corps'];
export const ETATS = ['En cours', 'En réserve', 'Fini'];
// Fin de vie : date d'ouverture + durée après ouverture (PAO, en mois) → « Périmé » ou « Bientôt » (30 jours)
const jourLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
export function peremption(o, auj = jourLocal()) {
  if (!o.ouverture || !Number(o.pao) || o.etat === 'Fini') return null;
  const fin = plusMois(o.ouverture, Math.round(Number(o.pao))), reste = Math.round((new Date(fin + 'T12:00:00') - new Date(auj + 'T12:00:00')) / 86400000);
  return { fin, reste, etat: reste < 0 ? 'perime' : reste <= 30 ? 'bientot' : 'ok' };
}
// Dépensé par mois (12 derniers mois) : le prix d'un produit compte au mois de son achat, sinon de son ouverture
export function depensesParMois(produits, mois) { return mois.map((m) => ({ mois: m, n: produits.filter((o) => o.prix > 0 && !o.offertPar && !o.offertParId && (o.dateAchat || o.ouverture || '').startsWith(m)).reduce((t, o) => t + o.prix, 0) })); }
export const LIEUX = ['Chez moi', 'Trousse de voyage'];
// les lieux de base + ceux que j'ai ajoutés moi-même à mes produits
const lieuxConnus = (produits) => [...new Set([...LIEUX, ...produits.map((o) => o.lieu).filter(Boolean)])];
const TITRES = { 'Skin care': 'produit', 'Maquillage': 'produit', 'Parfum': 'parfum' };

export const produitsVisibles = async (rayon) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'beaute' && (!rayon || o.rayon === rayon));

export async function afficherInventaire(conteneur, svg, rayon) {
  let produits = await produitsVisibles(rayon);
  let recherche = '', lieu = '';   // lieu : '' = tous, sinon « Chez moi » ou « Trousse de voyage »
  const { photo, vider } = cachePhotos();
  conteneur.innerHTML = `
    <div class="gr bt">
      <div class="gr-barre">
        <label class="gr-recherche">${svg('recherche')}<input type="search" id="bt-recherche" aria-label="Rechercher" placeholder="Rechercher" enterkeyhint="search"></label>
      </div>
      <div class="gr-puces bt-lieux" role="group" aria-label="Rangement">${[['', 'Tous'], ...lieuxConnus(produits).map((l) => [l, l])].map(([v, t]) => `<button type="button" class="gr-puce" data-lieu="${echapper(v)}" aria-pressed="${v === lieu}"><span>${echapper(t)}</span></button>`).join('')}</div>
      <ul class="gr-grille" id="bt-grille"></ul>
      <section class="gr-stat" id="bt-depenses" hidden></section>
      <button type="button" class="gr-plus" id="bt-ajouter" aria-label="Ajouter un ${TITRES[rayon]}">${svg('plus')}</button>
    </div>`;
  const ecran = conteneur.querySelector('.gr');

  async function dessiner() {
    const grille = ecran.querySelector('#bt-grille');
    const f = plat(recherche);
    ecran.querySelectorAll('[data-lieu]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lieu === lieu)));
    const liste = produits.filter((o) => !lieu || (o.lieu ?? 'Chez moi') === lieu).filter((o) => !f || plat([o.nom, o.marque, o.type, o.teinte, o.notes, ...(o.actifs ?? [])].join(' ')).includes(f))
      .sort((a, b) => (a.nom ?? '').localeCompare(b.nom ?? '', 'fr'));
    if (!produits.length) { grille.innerHTML = `<li class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Ajouter</span></button></li>`; return; }
    if (!liste.length) { grille.innerHTML = `<li class="gr-vide" role="status">${svg('recherche')}<span class="sr">Aucun résultat.</span></li>`; return; }
    const carte = async (o) => {
      const u = await photo(o.id);
      return `<li><button type="button" class="gr-carte gr-carte-photo" data-id="${o.id}">
        <span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg(rayon === 'Parfum' ? 'beaute' : rayon === 'Maquillage' ? 'maquillage' : 'skincare')}</span>
        <span class="gr-infos"><b>${echapper(o.nom)}</b>${badgeLien(o)}${prixAux100(o) ? `<small class="bt-aux100">${prixAux100(o)}</small>` : ''}${o.etat === 'En réserve' ? '<span class="gr-etiquette bt-reserve">En réserve</span>' : ''}${(o.achats ?? 1) > 1 ? `<span class="gr-etiquette" aria-label="Acheté ${o.achats} fois">×${o.achats}</span>` : ''}${peremption(o)?.etat === 'perime' ? '<span class="gr-etiquette" data-statut="2">Périmé</span>' : peremption(o)?.etat === 'bientot' ? '<span class="gr-etiquette" data-statut="1">Bientôt</span>' : ''}${o.lieu === 'Trousse de voyage' ? '<span class="gr-etiquette">Trousse</span>' : ''}${o.mini ? '<span class="gr-etiquette">Mini</span>' : ''}${o.marque ? `<span>${echapper(o.marque)}</span>` : ''}</span>
      </button></li>`;
    };
    // une ligne qui défile par type, dans l'ordre de la liste ; les produits finis à la fin
    const types = RAYONS[rayon];
    const urgents = liste.map((o) => [o, peremption(o)]).filter(([, p]) => p && p.etat !== 'ok').sort((a, b) => a[1].reste - b[1].reste).map(([o]) => o);   // périmés et moins de 30 jours
    const enCours = liste.filter((o) => o.etat !== 'Fini');
    const groupes = [...types, ''].map((t) => [t || 'Autres', enCours.filter((o) => (types.includes(o.type) ? o.type : '') === t)]);
    if (urgents.length) groupes.unshift(['À finir bientôt', urgents]);
    groupes.push(['Finis', liste.filter((o) => o.etat === 'Fini')]);
    grille.innerHTML = (await Promise.all(groupes.filter(([, l]) => l.length).map(async ([titre, l]) => `<li class="gr-rangee">
      <div class="gr-titre-groupe"><h2>${echapper(titre)}</h2><span>${l.length}</span></div>
      <ul class="gr-defile">${(await Promise.all(l.map(carte))).join('')}</ul></li>`))).join('');
  }

  function dessinerDepenses() {
    const z = ecran.querySelector('#bt-depenses'), l = depensesParMois(produits, douzeMois(new Date().toLocaleDateString('sv-SE'))); z.hidden = !l.some((x) => x.n);
    z.innerHTML = z.hidden ? '' : `<h2>Dépensé par mois</h2>${barresMois(l, euros)}`;
  }
  const recharger = async () => { produits = await produitsVisibles(rayon); vider(); dessiner(); dessinerDepenses(); };
  const fiche = (o) => ouvrirFicheProduit({ svg, rayon, produits, photo, lieu }, o, (n) => { if (n && !o) { recherche = ecran.querySelector('#bt-recherche').value = ''; if (lieu && n.lieu !== lieu) lieu = ''; } recharger(); });   // le nouveau produit prend le lieu affiché et se voit tout de suite
  ecran.querySelector('#bt-recherche').addEventListener('input', (e) => { recherche = e.target.value.trim(); dessiner(); });
  ecran.addEventListener('click', (e) => {
    const lx = e.target.closest('[data-lieu]'); if (lx) { lieu = lx.dataset.lieu; return dessiner(); }
    if (e.target.closest('#bt-ajouter, [data-ajouter]')) return fiche(null);
    const c = e.target.closest('.gr-carte'); if (c) fiche(produits.find((o) => o.id === c.dataset.id));
  });
  const rafraichir = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir); recharger(); };
  window.addEventListener('gr-synchronise', rafraichir);
  await dessiner(); dessinerDepenses();
  { const v = ficheDemandee(produits); if (v) fiche(v); }   // venu de la recherche ou des Finances
}

// Fiche d'un produit (fenêtre) : photo, nom, marque, type, état ; actifs et zones (skin care) ; teinte (maquillage) ;
// date d'ouverture, prix, lien, notes.
// page : { lien, titre, lu }, une page de boutique partagée vers l'appli : la fiche neuve se remplit avec elle
export function ouvrirFicheProduit({ svg, rayon, produits, photo: vignette, lieu = '', page }, produit, apres) {
  const dlg = preparerFenetre('bt-dlg-produit');
  const nouveau = !produit;
  const o = produit ?? { id: nouvelId(), nature: 'beaute', rayon, etat: 'En cours', ...(lieu ? { lieu } : {}), actifs: [], zones: rayon === 'Skin care' ? ['Visage'] : [] };
  let photo = null;
  const marques = [...new Set(produits.map((x) => x.marque).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const types = [...RAYONS[rayon], ...(o.type && !RAYONS[rayon].includes(o.type) ? [o.type] : [])];
  dlg.setAttribute('aria-labelledby', 'bt-titre-produit');
  dlg.innerHTML = `
    <form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="bt-titre-produit">${nouveau ? (rayon === 'Parfum' ? 'Nouveau parfum' : 'Nouveau produit') : 'Modifier'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-zone-photo">
        <span class="gr-photo grande" id="bt-apercu">${svg('skincare')}</span>
        <div class="gr-boutons-photo">${deuxPhotos(svg, 'id="bt-fichier"')}<button type="button" class="gr-icone gr-icone-discrete" id="bt-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button></div>
      </div>
      <label class="gr-champ">Nom<input name="nom" autocomplete="off" value="${echapper(o.sansNom ? '' : o.nom)}"></label>
      <div class="gr-deux">
        <label class="gr-champ">Marque<input name="marque" list="bt-marques" autocomplete="off" value="${echapper(o.marque)}"></label>
        <label class="gr-champ">Type<select name="type" data-recherche data-creer="texte"><option value=""></option>${types.map((t) => `<option ${o.type === t ? 'selected' : ''}>${echapper(t)}</option>`).join('')}</select></label>
      </div>
      <fieldset class="gr-groupe"><legend>Rangé</legend>${puces('lieu', lieuxConnus([...produits, o]), [o.lieu ?? 'Chez moi'], { type: 'radio' })}
        <label class="gr-champ"><span class="sr">Autre lieu</span><input name="nouveauLieu" autocomplete="off" placeholder="Autre lieu (ex. Valise, Salle de bain)"></label>
        <div class="gr-puces"><label class="gr-puce"><input type="checkbox" name="mini" value="1" ${o.mini ? 'checked' : ''}><span>Format voyage (mini)</span></label></div></fieldset>
      <fieldset class="gr-groupe"><legend>État</legend>${puces('etat', ETATS, [o.etat ?? 'En cours'], { type: 'radio' })}</fieldset>
      ${rayon === 'Skin care' ? `<fieldset class="gr-groupe"><legend>Actifs</legend>${puces('actifs', [...new Set([...ACTIFS, ...(o.actifs ?? [])])].sort((a, b) => a.localeCompare(b, 'fr')), o.actifs ?? [])}</fieldset>
      <fieldset class="gr-groupe"><legend>Moment conseillé</legend><div class="gr-puces bt-moment-conseille" role="group">
        <label class="gr-puce" title="Matin"><input type="checkbox" name="moments" value="Matin" ${o.moments?.includes('Matin') ? 'checked' : ''}><span aria-label="Matin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/></svg></span></label>
        <label class="gr-puce" title="Soir"><input type="checkbox" name="moments" value="Soir" ${o.moments?.includes('Soir') ? 'checked' : ''}><span aria-label="Soir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></svg></span></label></div></fieldset>
      <fieldset class="gr-groupe"><legend>Zone</legend>${puces('zones', ZONES, o.zones ?? [])}</fieldset>` : ''}
      ${rayon === 'Maquillage' ? `<label class="gr-champ">Teinte<input name="teinte" autocomplete="off" value="${echapper(o.teinte)}"></label>` : ''}
      <div class="gr-deux">
        <label class="gr-champ">Ouvert le<input name="ouverture" type="date" value="${echapper(o.ouverture ?? '')}"></label>
        <label class="gr-champ">Prix (€)<input name="prix" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prix ?? ''}"></label>
      </div>
      ${champContenance(o)}
      <div class="gr-champ bt-achats"><span>Achats</span><div class="bt-pas">
        <button type="button" class="gr-icone gr-icone-discrete" id="bt-achats-moins" aria-label="Un achat de moins">${svg('moins')}</button>
        <output id="bt-achats-n" aria-live="polite">${o.achats ?? 1}</output>
        <button type="button" class="gr-icone gr-icone-discrete" id="bt-achats-plus" aria-label="Un achat de plus">${svg('plus')}</button></div></div>
      <p class="bt-cout" id="bt-cout" hidden></p>
      <label class="gr-champ">Durée après ouverture (mois)<input name="pao" type="number" inputmode="numeric" min="1" max="60" step="1" value="${o.pao ?? ''}"></label>
      <label class="gr-champ">Notes<textarea name="notes" rows="2">${echapper(o.notes)}</textarea></label>
      <label class="gr-champ">Lien<input name="lien" type="url" inputmode="url" autocomplete="off" value="${echapper(o.lien)}"></label>
      <datalist id="bt-marques">${marques.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
      <div class="gr-actions">
        ${nouveau ? '' : `<button type="button" class="gr-icone gr-icone-discrete" id="bt-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>`}
        <button type="button" class="gr-icone gr-icone-discrete" id="bt-racheter" aria-label="Ajouter aux courses" ${nouveau ? 'hidden' : ''}>${svg('boutique')}</button>
        <button type="submit" class="gr-rond" value="enregistrer" aria-label="Enregistrer">${svg('coche')}</button>
      </div>
    </form>`;
  const apercu = dlg.querySelector('#bt-apercu');
  const montrer = (url) => {
    apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('skincare');
    dlg.querySelector('#bt-retirer-photo').hidden = !url;
  };
  const form = dlg.querySelector('form'); brancherContenance(form);
  const aide = assister(form, svg, { o, champs: { nom: 'nom', marque: 'marque', type: 'type', prix: 'prix' }, entree: dlg.querySelector('#bt-fichier'), marques, recherche: '',
    photo: apiPhoto(apercu, o, () => photo, (v) => { photo = v; }, montrer), lire: (f, l) => lireProduit(rayon, f, l), trouver: lienProduit, nettoyer: nomPropre, typeDe: (t) => typeProduit(rayon, t),
    plus: (r) => {   // les actifs et la contenance écrits sur le produit
      const fait = [], ml = contenanceDuTexte(r.texte); if (ml && !form.contenance.value) { form.contenance.value = ml.n; form.unite.value = ml.u; form.contenance.dispatchEvent(new Event('input', { bubbles: true })); fait.push('contenance'); }
      const cases = [...form.querySelectorAll('[name=actifs]')]; if (cases.length && !cases.some((c) => c.checked)) { const a = actifsDuTexte(r.texte); for (const c of cases) if (a.includes(c.value)) c.checked = true; if (a.length) fait.push('actifs'); }
      return fait;
    } });
  suivreTitre(form.nom, form.type, (t) => typeProduit(rayon, t));   // le type suit le nom, tant que je ne l'ai pas choisi
  if (!nouveau) vignette(o.id).then((u) => { if (u && !photo) { montrer(u); aide.majScanner(); } });
  dlg.querySelector('#bt-fichier').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    photo = await reduirePhoto(f); montrer(URL.createObjectURL(photo));
  });
  dlg.querySelector('#bt-retirer-photo').addEventListener('click', () => { photo = 'retirer'; montrer(''); });
  if (!nouveau && o.prix > 0) tousLesObjets().then((tous) => { const n = usages(o, tous.find((x) => x.id === 'beaute-routine' && !x.supprime), tous.filter((x) => !x.supprime && x.nature === 'beaute-jour')), c = coutParUsage(o, n), z = dlg.querySelector('#bt-cout'); if (c && z) { z.hidden = false; z.innerHTML = `<b>${euros(c)}</b> par usage · ${n} fois`; } });
  let achats = o.achats ?? 1;   // nombre de fois que ce produit a été acheté
  const majAchats = (n) => { achats = Math.min(99, Math.max(1, n)); dlg.querySelector('#bt-achats-n').textContent = achats; };
  dlg.querySelector('#bt-achats-moins').addEventListener('click', () => majAchats(achats - 1));
  dlg.querySelector('#bt-achats-plus').addEventListener('click', () => majAchats(achats + 1));
  dlg.querySelector('#bt-racheter')?.addEventListener('click', async (e) => {   // un produit à racheter part dans Maison › Courses
    const bouton = e.currentTarget; if (bouton.dataset.fait) return; bouton.dataset.fait = '1';
    const nom = [o.nom, o.marque].filter(Boolean).join(' · ');
    const dejaLa = (await tousLesObjets()).some((x) => x.nature === 'article' && !x.supprime && !x.coche && x.nom === nom);
    if (!dejaLa) await enregistrerObjet({ id: nouvelId(), nature: 'article', nom, coche: false, cree: Date.now(), modifie: Date.now() });
    bouton.setAttribute('aria-pressed', 'true'); bouton.innerHTML = svg('coche');
  });
  dlg.querySelector('#bt-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(o, o.nom || 'Produit', svg); apres(); });
  dlg.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    if (page && aide.fini()) { if (f.dataset.envoi) return; f.dataset.envoi = '1'; await Promise.race([aide.fini(), new Promise((k) => setTimeout(k, 20000))]); delete f.dataset.envoi; if (!dlg.open || !f.isConnected) return; }   // la page se lit encore : sa photo serait perdue
    const d = new FormData(f);
    const texte = (k) => (d.get(k) ?? '').trim();
    if (nouveau && !photo && !['nom', 'marque', 'lien', 'notes', 'prix'].some(texte)) return dlg.close();   // rien de rempli : rien à garder
    const fiche = {
      ...o, nom: texte('nom') || SANS_NOM, sansNom: !texte('nom'), ...aide.garder(), contenance: Number(texte('contenance')) || null, unite: d.get('unite') || 'ml', marque: texte('marque'), type: d.get('type'), lieu: texte('nouveauLieu') || d.get('lieu') || 'Chez moi', mini: d.get('mini') === '1', etat: d.get('etat') ?? 'En cours',
      ...(rayon === 'Skin care' ? { actifs: d.getAll('actifs'), zones: d.getAll('zones'), moments: d.getAll('moments') } : {}),
      ...(rayon === 'Maquillage' ? { teinte: texte('teinte') } : {}),
      ouverture: d.get('ouverture') || null, pao: d.get('pao') === '' ? null : Number(d.get('pao')), achats, prix: d.get('prix') === '' ? null : Number(d.get('prix')),
      notes: texte('notes'), lien: texte('lien'), cree: o.cree ?? Date.now(), modifie: Date.now(),
      ...(photo ? { photoMaj: Date.now() } : {}),
    };
    if (photo === 'retirer') await enregistrerPhoto(o.id, null);
    else if (photo) await enregistrerPhoto(o.id, photo);
    await enregistrerObjet(fiche);
    dlg.close(); apres(fiche);
    // produit fini, sans autre exemplaire : il se note tout seul dans Maison › Courses (annulable)
    if (fiche.etat === 'Fini' && !nouveau && (o.etat ?? 'En cours') !== 'Fini') {
      const tous = (await tousLesObjets()).filter((x) => !x.supprime), nom = [fiche.nom, fiche.marque].filter(Boolean).join(' · '), meme = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
      if (tous.some((x) => x.id !== fiche.id && x.nature === 'beaute' && x.etat !== 'Fini' && meme(x.nom, fiche.nom) && meme(x.marque, fiche.marque)) || tous.some((x) => x.nature === 'article' && !x.coche && meme(x.nom, nom))) return;
      const id = nouvelId(), t = Date.now(); await enregistrerObjet({ id, nature: 'article', nom, coche: false, cree: t, modifie: t });
      annulable('Ajouté aux courses', svg, () => supprimerObjet(id));
    }
  });
  dlg.showModal();
  if (page) { form.lien.value = page.lien; aide.lireLien(page); } else if (nouveau) dlg.querySelector('[name=nom]').focus();
}
export async function recevoirProduit(svg, rayon, page) {
  const produits = await produitsVisibles(rayon), deja = produits.find((o) => o.lien === page.lien), dire = () => window.dispatchEvent(new CustomEvent('gr-synchronise'));
  ouvrirFicheProduit({ svg, rayon, produits, photo: cachePhotos().photo, page: deja ? undefined : page }, deja ?? null, dire);   // déjà notée : sa fiche s'ouvre, pas de doublon
}
