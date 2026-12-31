// Maison › Objets : ce que j'ai chez moi (déco, meubles, cuisine…), rangé par pièce. Un achat de la wishlist lié à « Maison » arrive ici.
// Nature « objet-maison » {nom, piece, prix, dateAchat, offertParId, offertPar, lien, note, photoMaj, envie}
import { assister, apiPhoto, SANS_NOM } from '../garde-robe/photo-infos.js';
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, reduirePhoto, montrerPhotos } from '../garde-robe/donnees.js';
import { champContact, contactDe } from '../relations/cadeaux.js';
import { contactsVisibles, nomComplet } from '../relations/contacts.js';
import { lienValide } from '../relations/envies.js';
import { ficheDemandee } from '../garde-robe/cible.js';

const PIECES = ['Salon', 'Chambre', 'Cuisine', 'Salle de bain', 'Bureau', 'Entrée', 'Extérieur'];
const euros = (n) => `${(Math.round(n * 100) / 100).toFixed(Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2).replace('.', ',')} €`;

export async function afficherObjets(conteneur, svg) {
  let objets = [], recherche = '', piece = null;
  const charger = async () => { objets = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'objet-maison').sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0)); };
  await charger();
  conteneur.innerHTML = `<div class="gr lo ma-objets"><label class="gr-recherche">${svg('recherche')}<input type="search" id="mo-recherche" aria-label="Rechercher un objet" placeholder="Rechercher" enterkeyhint="search"></label>
    <div id="mo-pieces"></div><div id="lo-liste"></div><button type="button" class="gr-plus" id="ma-ajouter" aria-label="Ajouter un objet">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.ma-objets');
  async function dessiner() {
    const pieces = [...new Set(objets.map((o) => o.piece).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')); if (!pieces.includes(piece)) piece = null;
    ecran.querySelector('#mo-pieces').innerHTML = pieces.length ? `<div class="lo-defile"><div class="gr-puces lo-filtres" role="group" aria-label="Pièce">${pieces.map((x) => `<button type="button" class="gr-puce" data-piece="${echapper(x)}" aria-pressed="${x === piece}">${echapper(x)}</button>`).join('')}</div></div>` : '';
    const plat = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), f = plat(recherche.trim()), liste = objets.filter((o) => (!piece || o.piece === piece) && (!f || [o.nom, o.piece, o.note].some((t) => plat(t).includes(f))));
    ecran.querySelector('#lo-liste').innerHTML = liste.length ? `<ul class="lo-cartes">${liste.map((o) => { const sous = [o.piece, o.prix ? euros(o.prix) : ''].filter(Boolean).join(' · ');
      return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${o.id}"><span class="lo-icone${o.photoMaj ? ' lo-couv' : ''}"${o.photoMaj ? ` data-couv="${o.id}"` : ''}>${svg('lampe')}</span>
        <span class="lo-texte"><b>${echapper(o.nom)}</b>${sous ? `<small>${echapper(sous)}</small>` : ''}</span></button></li>`; }).join('')}</ul>` : `<div class="gr-vide">${objets.length ? 'Aucun objet ne correspond.' : `<button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>Mon premier objet</span></button>`}</div>`;
    await montrerPhotos(ecran);
  }
  const recharger = async () => { await charger(); await dessiner(); };
  ecran.querySelector('#mo-recherche').addEventListener('input', (e) => { recherche = e.target.value; dessiner(); });
  ecran.addEventListener('click', (e) => {
    const p = e.target.closest('[data-piece]'); if (p) { piece = piece === p.dataset.piece ? null : p.dataset.piece; return dessiner(); }
    const o = e.target.closest('[data-ouvrir]'); if (o) return ouvrirObjet(svg, objets.find((x) => x.id === o.dataset.ouvrir), objets, recharger);
    if (e.target.closest('#ma-ajouter')) ouvrirObjet(svg, null, objets, (n) => { if (n) { recherche = ecran.querySelector('#mo-recherche').value = ''; if (piece && n.piece !== piece) piece = null; } recharger(); }, piece);   // le nouvel objet prend la pièce affichée et se voit tout de suite
  });
  const surSynchro = () => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  await dessiner();
  { const v = ficheDemandee(objets); if (v) ouvrirObjet(svg, v, objets, recharger); }   // venu de la recherche ou des Finances
}

async function ouvrirObjet(svg, element, objets, apres, piece = null) {
  const o = element ?? { id: nouvelId(), nature: 'objet-maison', nom: '', ...(piece ? { piece } : {}), cree: Date.now() }, contacts = await contactsVisibles();
  const pieces = [...new Set([...PIECES, ...objets.map((x) => x.piece)].filter(Boolean))], dlg = preparerFenetre('mo-dlg');
  dlg.setAttribute('aria-labelledby', 'mo-titre');
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="mo-titre">${element ? echapper(o.nom) : 'Nouvel objet'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" autocomplete="off" value="${echapper(o.sansNom ? '' : o.nom)}"></label>
    <div class="lo-zone-photo"><span class="lo-couv lo-apercu" id="mo-apercu">${svg('lampe')}</span>
      <label class="gr-icone lo-ajout-photo" aria-label="Ajouter ou changer la photo">${svg('photo')}<input type="file" accept="image/*" id="mo-fichier" hidden></label>
      <button type="button" class="gr-icone gr-icone-discrete" id="mo-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button></div>
    <label class="gr-champ">Pièce<select name="piece" data-recherche data-creer="texte"><option value=""></option>${pieces.map((x) => `<option ${o.piece === x ? 'selected' : ''}>${echapper(x)}</option>`).join('')}</select></label>
    <div class="gr-deux ev-qui-quand"><div data-contact></div><label class="gr-champ">Date<input name="dateAchat" type="date" value="${o.dateAchat ?? ''}"></label></div>
    <label class="gr-champ mo-prix">Prix (€)<input name="prix" autocomplete="off" inputmode="decimal" value="${o.prix ? String(o.prix).replace('.', ',') : ''}"></label>
    <label class="gr-champ">Lien<input name="lien" autocomplete="off" inputmode="url" placeholder="Colle un lien" value="${echapper(o.lien ?? '')}"></label>
    ${lienValide(o.lien ?? '') ? `<a class="gr-pilule gr-pilule-claire" href="${echapper(o.lien)}" target="_blank" rel="noopener noreferrer">${svg('lien')}<span>Ouvrir le lien</span></a>` : ''}
    <label class="gr-champ">Note<textarea name="note" rows="3">${echapper(o.note ?? '')}</textarea></label>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="mo-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  dlg.querySelector('[data-contact]').replaceWith(champContact(contacts, o.offertParId, 'Offert par'));
  const form = dlg.querySelector('form'), apercu = form.querySelector('#mo-apercu'), retirer = form.querySelector('#mo-retirer-photo'); let photo = null;   // nouvelle image (Blob) ou 'retirer'
  const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('lampe'); retirer.hidden = !url; };
  const aide = assister(form, svg, { o, champs: { nom: 'nom', prix: 'prix' }, entree: form.querySelector('#mo-fichier'), photo: apiPhoto(apercu, o, () => photo, (v) => { photo = v; }, montrer) });
  if (o.photoMaj) lirePhoto(o.id).then((b) => { if (b && !photo) montrer(URL.createObjectURL(b)); }).catch(() => {});
  form.querySelector('#mo-fichier').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; photo = await reduirePhoto(f, 600); montrer(URL.createObjectURL(photo)); });
  retirer.addEventListener('click', () => { photo = 'retirer'; montrer(''); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const nom = form.nom.value.trim(); if (!element && !nom && !photo && !form.lien.value.trim() && !form.note.value.trim()) return dlg.close(); if (form.dataset.envoi) return; form.dataset.envoi = '1';
    const c = await contactDe(form.contact.value), prix = Number(form.prix.value.replace(/[^\d,.]/g, '').replace(',', '.')) || null;
    if (photo === 'retirer') await enregistrerPhoto(o.id, null); else if (photo) await enregistrerPhoto(o.id, photo);
    const fiche = { ...o, nom: nom || SANS_NOM, sansNom: !nom, piece: form.piece.value.trim(), prix, dateAchat: form.dateAchat.value || null, offertParId: c?.id ?? null, offertPar: c ? nomComplet(c) : '', lien: form.lien.value.trim(), note: form.note.value.trim(),
      ...(photo === 'retirer' ? { photoMaj: null } : photo ? { photoMaj: Date.now() } : {}), modifie: Date.now() };
    await enregistrerObjet(fiche); dlg.close(); apres(element ? undefined : fiche);
  });
  dlg.querySelector('#mo-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(o, 'Objet', svg); apres(); });
  dlg.showModal(); if (!element) form.nom.focus();
}
