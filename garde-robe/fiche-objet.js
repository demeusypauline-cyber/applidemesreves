// Garde-robe — fiche d'un objet, partagée par le Dressing et la Wishlist.
import { assister, apiPhoto, SANS_NOM } from './photo-infos.js';
import { ajouterCategorie } from './reglages.js';
import { TYPES, STATUTS, CATEGORIES, SAISONS, OCCASIONS, MARQUES, LINGE, lingeDe, aDuLinge, nuancesRangees } from './listes.js';
import { echapper, puces, preparerFenetre, supprimerAnnulable, informer } from './commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, reduirePhoto, tenuesVisibles } from './donnees.js';
import { lireVie, dateCourte } from './vie.js';
import { detourer, cleOrigine } from './fond.js';
import { ajouterCouleur } from './couleurs.js';
import { htmlMatieres, brancherMatieres, lireMatieres } from './matieres.js';

// Fiche d'un objet (fenêtre) : utilisée par le Dressing et la Wishlist.
// apres(fiche, nouveau) après Enregistrer ; supprime(id) après Supprimer ; defaut : valeurs d'un nouvel objet.
export function ouvrirFicheObjet({ svg, objets, vignette }, objet, { apres, supprime, defaut = {} }) {
const dlgObjet = preparerFenetre('gr-dlg-objet');
const o = objet ?? { id: nouvelId(), type: 'Vêtement', statut: 'Dressing', couleurs: [], saisons: [], occasions: [], ...defaut };
  const nouveau = !objet;
  let personnes = [];   // personnes de Relations : « Offert par » est relié à leur fiche
  const nomPers = (c) => [c.prenom, c.nom].filter(Boolean).join(' ');
  let photo = null;   // nouvelle photo choisie (Blob), ou 'retirer'
  const offerts = [...new Set(objets.map((x) => x.offertPar).filter(Boolean))];
  const marques = [...new Set([...MARQUES, ...objets.map((x) => x.marque).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'fr'));
  dlgObjet.innerHTML = `
    <form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="gr-titre-objet">${nouveau ? 'Nouvel objet' : 'Modifier'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <div class="gr-zone-photo">
        <span class="gr-photo grande" id="gr-apercu">${svg('garderobe')}</span>
        <label class="gr-pilule gr-pilule-claire">${svg('photo')}<span id="gr-texte-photo">Ajouter une photo</span><input type="file" accept="image/*" id="gr-fichier" hidden></label>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-fond" aria-label="Enlever le fond" title="Enlever le fond" aria-pressed="false" hidden>${svg('fond')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button>
      </div>
      ${nouveau ? '' : '<section class="gr-vie" id="gr-vie" aria-label="Vie de la pièce"></section>'}
      <fieldset class="gr-groupe gr-groupe-linge" id="gr-linge" ${aDuLinge(o.type, o.categorie) ? '' : 'hidden'}><legend>Linge</legend>${puces('linge', LINGE, [lingeDe(o)], { type: 'radio' })}</fieldset>
      <label class="gr-champ">Intitulé<input name="intitule" autocomplete="off" value="${echapper(o.sansNom ? '' : o.intitule)}"></label>
      <fieldset class="gr-groupe"><legend>Type</legend>${puces('type', TYPES, [o.type], { type: 'radio' })}</fieldset>
      <div class="gr-deux">
        <label class="gr-champ">Catégorie<select name="categorie" data-recherche data-creer="texte"><option value=""></option>${[...CATEGORIES, ...(o.categorie && !CATEGORIES.includes(o.categorie) ? [o.categorie] : [])].map((c) => `<option ${o.categorie === c ? 'selected' : ''}>${echapper(c)}</option>`).join('')}</select></label>
        <label class="gr-champ">Statut<select name="statut" data-liste>${STATUTS.map((s) => `<option ${o.statut === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      </div>
      <fieldset class="gr-groupe gr-groupe-couleurs"><legend>Couleurs</legend>
        <div class="gr-nouvelle-couleur" id="gr-nouvelle-couleur" hidden>
          <input type="color" id="gr-teinte" value="#f4a6be" aria-label="Teinte">
          <input id="gr-nom-couleur" autocomplete="off" placeholder="Nom de la couleur" aria-label="Nom de la couleur" enterkeyhint="done">
          <button type="button" class="gr-pilule" id="gr-valider-couleur" disabled>Ajouter</button>
        </div>
        ${puces('couleurs', nuancesRangees(), o.couleurs, { pastilles: true }).replace(/<\/div>$/, `<button type="button" class="gr-puce gr-ajout-couleur" id="gr-ajout-couleur" aria-label="Ajouter une couleur" aria-expanded="false">${svg('plus')}</button></div>`)}</fieldset>
      ${htmlMatieres(svg, o)}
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
      <div class="gr-champs-vente" id="gr-champs-vente" ${o.statut === 'Vendu' ? '' : 'hidden'}>
        <div class="gr-deux">
          <label class="gr-champ">Prix récupéré (€)<input name="prixVente" type="number" inputmode="decimal" min="0" step="0.01" value="${o.prixVente ?? ''}"></label>
          <label class="gr-champ">Date de vente<input name="dateVente" type="date" value="${echapper(o.dateVente ?? '')}"></label>
        </div>
        <label class="gr-champ">Vendu sur<input name="plateforme" list="gr-plateformes" autocomplete="off" value="${echapper(o.plateforme)}"></label>
      </div>
      <div class="gr-deux">
        <label class="gr-champ">Date d’achat<input name="dateAchat" type="date" value="${echapper(o.dateAchat ?? '')}"></label>
        <label class="gr-champ">Offert par<input name="offertPar" list="gr-offerts" autocomplete="off" value="${echapper(o.offertPar)}"></label>
      </div>
      <label class="gr-champ">Lien<input name="lien" type="url" inputmode="url" autocomplete="off" value="${echapper(o.lien)}"></label>
      <datalist id="gr-marques">${marques.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
      <datalist id="gr-plateformes">${[...new Set(['Vinted', 'Leboncoin', 'Vide-dressing', ...objets.map((x) => x.plateforme).filter(Boolean)])].map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
      <datalist id="gr-offerts">${offerts.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
      <div class="gr-actions">
        ${nouveau ? '' : `<button type="button" class="gr-icone gr-icone-discrete" id="gr-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>`}
        <span></span>
        <button type="submit" class="gr-rond" value="enregistrer" aria-label="Enregistrer">${svg('coche')}</button>
      </div>
    </form>`;
  dlgObjet.setAttribute('aria-labelledby', 'gr-titre-objet');
  brancherMatieres(dlgObjet, svg);
  // le linge ne concerne que les vêtements, pas les chaussures
  dlgObjet.querySelectorAll('[name=type], [name=categorie]').forEach((r) => r.addEventListener('change', () => { const f = dlgObjet.querySelector('form'); dlgObjet.querySelector('#gr-linge').hidden = !aDuLinge(f.type.value, f.categorie.value); }));
  // statut Vendu : prix récupéré, date de vente (aujourd'hui au départ) et plateforme
  const champsVente = dlgObjet.querySelector('#gr-champs-vente');
  dlgObjet.querySelector('[name=statut]').addEventListener('change', (e) => {
    champsVente.hidden = e.target.value !== 'Vendu';
    const date = dlgObjet.querySelector('[name=dateVente]');
    if (!champsVente.hidden && !date.value) { const j = new Date(); j.setMinutes(j.getMinutes() - j.getTimezoneOffset()); date.value = j.toISOString().slice(0, 10); }
  });
  // vie de la pièce : ports, dernière fois, coût par utilisation, tenues où elle est ; « Composer avec cette pièce »
  const zoneVie = dlgObjet.querySelector('#gr-vie');
  if (zoneVie) Promise.all([lireVie(), tenuesVisibles()]).then(([vie, tenues]) => {
    if (!zoneVie.isConnected) return;
    const v = vie.pieces.get(o.id) ?? { n: 0, derniere: '' };
    const avec = tenues.filter((t) => t.pieces?.includes(o.id));
    const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });
    const chiffre = (titre, valeur) => `<div class="gr-vie-chiffre"><b>${valeur}</b><span>${titre}</span></div>`;
    zoneVie.innerHTML = `<div class="gr-vie-chiffres">${chiffre('portée', `${v.n}×`)}${chiffre('dernière fois', v.derniere ? dateCourte(v.derniere) : '—')}${chiffre('par utilisation', o.prix != null && v.n ? euros(o.prix / v.n) : '—')}</div>
      <div class="gr-vie-tenues">${avec.map((t) => `<span class="gr-puce-anneau gr-puce-info">${svg('tenue')}${echapper(t.intitule || 'Tenue')}</span>`).join('')}
        <button type="button" class="gr-puce-anneau" id="gr-composer">${svg('plus')}Composer avec cette pièce</button></div>`;
    zoneVie.querySelector('#gr-composer').addEventListener('click', () => {
      try { sessionStorage.setItem('reves-tenue-brouillon', JSON.stringify([o.id])); } catch { /* ignoré */ }
      dlgObjet.close();
      if (location.hash === '#/garde-robe/tenues') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/garde-robe/tenues';
    });
  });
  // ajouter une couleur à la liste (nom + teinte) : elle est cochée pour cet objet et proposée partout ensuite
  const boutonCouleur = dlgObjet.querySelector('#gr-ajout-couleur'), zoneCouleur = dlgObjet.querySelector('#gr-nouvelle-couleur');
  const nomCouleur = dlgObjet.querySelector('#gr-nom-couleur'), validerCouleur = dlgObjet.querySelector('#gr-valider-couleur');
  boutonCouleur.addEventListener('click', () => {
    zoneCouleur.hidden = !zoneCouleur.hidden; boutonCouleur.setAttribute('aria-expanded', String(!zoneCouleur.hidden));
    if (!zoneCouleur.hidden) nomCouleur.focus();
  });
  nomCouleur.addEventListener('input', () => { validerCouleur.disabled = !nomCouleur.value.trim(); });
  nomCouleur.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); validerCouleur.click(); } });
  validerCouleur.addEventListener('click', async () => {
    if (!nomCouleur.value.trim()) return;
    const teinte = dlgObjet.querySelector('#gr-teinte').value;
    const nom = await ajouterCouleur(nomCouleur.value, teinte);
    const deja = [...dlgObjet.querySelectorAll('.gr-groupe-couleurs input[name=couleurs]')].find((i) => i.value === nom);
    if (deja) { deja.checked = true; deja.parentElement.querySelector('.gr-pastille').style.setProperty('--c', teinte); }
    else {
      boutonCouleur.insertAdjacentHTML('beforebegin', puces('couleurs', [nom], [nom], { pastilles: true }).replace(/^<div[^>]*>|<\/div>$/g, ''));
    }
    nomCouleur.value = ''; validerCouleur.disabled = true; zoneCouleur.hidden = true; boutonCouleur.setAttribute('aria-expanded', 'false');
  });
  const apercu = dlgObjet.querySelector('#gr-apercu');
  const montrerPhoto = (url) => {
    apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('garderobe');
    dlgObjet.querySelector('#gr-texte-photo').textContent = url ? 'Changer la photo' : 'Ajouter une photo';
    dlgObjet.querySelector('#gr-retirer-photo').hidden = !url; boutonFond.hidden = !url;
  };
  // le fond : une nouvelle photo le perd toute seule quand il est uni ; le bouton l'enlève ou le remet
  const boutonFond = dlgObjet.querySelector('#gr-fond'); let origine = null, tour = 0; const marquer = (oui) => { boutonFond.setAttribute('aria-pressed', String(oui)); const t = oui ? 'Remettre le fond' : 'Enlever le fond'; boutonFond.setAttribute('aria-label', t); boutonFond.title = t; };
  marquer(!!o.photoOrigine);
  const sansFond = async (blob, seul) => { const n = ++tour; boutonFond.setAttribute('aria-busy', 'true'); const r = await detourer(blob).catch(() => null); if (n !== tour) return; boutonFond.removeAttribute('aria-busy'); if (!r) { if (!seul) informer('Fond trop chargé pour l’enlever'); return; } origine = blob; photo = r; montrerPhoto(URL.createObjectURL(r)); marquer(true); };
  const changerPhoto = (v) => { tour++; photo = v; origine = null; boutonFond.removeAttribute('aria-busy'); marquer(false); if (v instanceof Blob) sansFond(v, true); };
  boutonFond.addEventListener('click', async () => {
    if (boutonFond.getAttribute('aria-pressed') === 'true') { const p = origine ?? await lirePhoto(cleOrigine(o.id)); if (!p) return informer('Photo d’origine sur l’autre appareil'); tour++; photo = p; origine = null; montrerPhoto(URL.createObjectURL(p)); return marquer(false); }
    const p = photo instanceof Blob ? photo : await lirePhoto(o.id); if (p) sansFond(p, false);
  });
  const aide = assister(dlgObjet.querySelector('form'), svg, { o, champs: { nom: 'intitule', marque: 'marque', prix: 'prix' }, entree: dlgObjet.querySelector('#gr-fichier'), photo: apiPhoto(apercu, o, () => photo, changerPhoto, montrerPhoto) });
  vignette(o).then((u) => { if (!nouveau && u && !photo) montrerPhoto(u); });
  dlgObjet.querySelector('#gr-fichier').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const p = await reduirePhoto(f); montrerPhoto(URL.createObjectURL(p)); changerPhoto(p);
  });
  dlgObjet.querySelector('#gr-retirer-photo').addEventListener('click', () => { changerPhoto('retirer'); montrerPhoto(''); });
  dlgObjet.querySelector('#gr-supprimer')?.addEventListener('click', async () => {
    dlgObjet.close(); await supprimerAnnulable(o, o.intitule || 'Objet', svg); supprime(o.id);
  });
  dlgObjet.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    if (nouveau && !photo && !['intitule', 'marque', 'lien', 'taille', 'prix'].some((k) => d.get(k)?.trim())) return dlgObjet.close();   // rien de rempli : rien à garder
    const nombre = (k) => (d.get(k) === '' ? null : Number(d.get(k)));
    const fiche = {
      ...o, intitule: d.get('intitule').trim() || SANS_NOM, sansNom: !d.get('intitule').trim(), type: d.get('type'), categorie: d.get('categorie'), statut: d.get('statut'), linge: aDuLinge(d.get('type'), d.get('categorie')) ? d.get('linge') ?? lingeDe(o) : o.linge,
      couleurs: d.getAll('couleurs'), matieres: lireMatieres(dlgObjet), saisons: d.getAll('saisons'), occasions: d.getAll('occasions'),
      marque: d.get('marque').trim(), taille: d.get('taille').trim(), prix: nombre('prix'), prixSuggere: nombre('prixSuggere'),
      prixVente: nombre('prixVente'), dateVente: d.get('dateVente') || null, plateforme: d.get('plateforme').trim(),
      offertPar: d.get('offertPar').trim(), offertParId: personnes.find((c) => nomPers(c).toLocaleLowerCase('fr') === d.get('offertPar').trim().toLocaleLowerCase('fr'))?.id ?? null, dateAchat: d.get('dateAchat') || null, lien: d.get('lien').trim(), cree: o.cree ?? Date.now(), modifie: Date.now(),
      ...(photo ? { photoMaj: Date.now() } : {}),
    };
    if (photo) fiche.photoOrigine = origine ? cleOrigine(o.id) : null;
    if (photo && origine) await enregistrerPhoto(cleOrigine(o.id), origine);
    if (photo === 'retirer') await enregistrerPhoto(o.id, null);
    else if (photo) await enregistrerPhoto(o.id, photo);
    if (fiche.offertPar && !fiche.offertParId) { const c = await (await import('../relations/contacts.js')).contactDeNom(fiche.offertPar); fiche.offertParId = c.id; fiche.offertPar = nomPers(c); }   // toute personne nommée a sa fiche dans Contacts
    if (fiche.categorie) await ajouterCategorie(fiche.categorie);
    await enregistrerObjet(fiche);
    dlgObjet.close(); apres(fiche, nouveau);
  });
  tousLesObjets().then((l) => {   // la liste « Offert par » propose aussi les personnes de Relations
    personnes = l.filter((x) => !x.supprime && x.nature === 'contact' && !x.figurant);
    const dl = dlgObjet.querySelector('#gr-offerts'); if (!dl) return;
    const deja = new Set([...dl.querySelectorAll('option')].map((x) => x.value));
    for (const c of personnes) { const n = nomPers(c); if (n && !deja.has(n)) dl.insertAdjacentHTML('beforeend', `<option value="${echapper(n)}">`); }
  });
  dlgObjet.showModal();
  if (nouveau) dlgObjet.querySelector('[name=intitule]').focus();
}
