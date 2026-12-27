// Cadeaux : la trace de tout ce que j'ai reçu et offert. Rien n'est enregistré à part : c'est lu dans les fiches.
// Reçu : idée de ma wishlist avec « Offert par », ou habit, livre… qui porte déjà « Offert par ». Offert : idée « Acheté » dans la liste de quelqu'un.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, reduirePhoto, nouvelId } from '../garde-robe/donnees.js';
import { livresSepares, GENRES } from '../loisir/collection.js';
import { contactsVisibles, nomComplet, aujourdhui } from './contacts.js';

const bas = (t) => String(t ?? '').trim().toLocaleLowerCase('fr');
const trier = (l) => l.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.titre.localeCompare(b.titre, 'fr'));
export const dateCadeau = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export async function cadeaux() {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime), contacts = new Map(tous.filter((o) => o.nature === 'contact').map((c) => [c.id, c])), listes = new Map(tous.filter((o) => o.nature === 'envie-liste').map((l) => [l.id, l]));
  const donneur = (o) => contacts.get(o.offertParId) ?? (o.offertPar ? [...contacts.values()].find((c) => bas(nomComplet(c)) === bas(o.offertPar)) : null);
  const parId = new Map(tous.map((o) => [o.id, o])), recus = [], offerts = [], dejaVus = new Set();
  for (const i of tous) {
    if (i.nature !== 'envie-idee' || (i.statut ? i.statut !== 'achete' : !i.offert)) continue;
    const l = listes.get(i.liste); if (!l) continue;
    const c = l.personne === 'moi' ? donneur(i) : contacts.get(l.personne); if (!c && !(l.personne === 'moi' && i.offertPar)) continue;
    const x = { id: i.id, idee: i, liste: l, titre: i.titre, date: i.offertLe ?? null, personne: c?.id ?? null, qui: c ? nomComplet(c) : i.offertPar, photo: i.photoMaj ? i.id : parId.get(i.lie)?.photoMaj ? i.lie : null, photoUrl: i.photoUrl };
    if (l.personne === 'moi') { recus.push(x); if (i.lie) dejaVus.add(i.lie); } else offerts.push(x);
  }
  for (const o of tous.flatMap((x) => (x.nature === 'livre' ? livresSepares(x, GENRES.livres) : [x]))) {   // une saga : chaque tome avec la personne qui l'a offert
    if (dejaVus.has(o.id) || o.nature === 'envie-idee' || o.nature === 'contact' || !(o.offertParId || o.offertPar) || !(o.intitule || o.nature === 'livre')) continue;
    const c = donneur(o);
    recus.push({ id: o.id, page: o.nature === 'livre' ? '#/cinematheque/livres' : '#/garde-robe/dressing', titre: o.intitule || o.etiquette || o.titre, date: o.dateAchat || null, personne: c?.id ?? null, qui: c ? nomComplet(c) : o.offertPar, photo: o.photoMaj ? o.id : null });
  }
  return { recus: trier(recus), offerts: trier(offerts) };
}

// menu « de qui / à qui » : mes contacts, par ordre alphabétique
export const optionsContacts = (contacts, choisi, vide) => `<option value="">${vide}</option>${[...contacts].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), 'fr')).map((c) => `<option value="${c.id}" ${c.id === choisi ? 'selected' : ''}>${echapper(nomComplet(c))}${c.surnom ? ` (${echapper(c.surnom)})` : ''}</option>`).join('')}`;

export const htmlCadeaux = (svg, { recus, offerts }) => [['Reçus', recus, 'De'], ['Offerts', offerts, 'Pour']].map(([nom, l, mot]) => `<section class="ev-cadeaux"><h2>${nom}</h2>${l.length ? `<ul class="ev-grille">${l.map((x) => `<li class="ev-carte"><button type="button" class="ev-vignette" ${x.idee ? `data-cadeau="${x.id}"` : `data-page="${x.page}"`} aria-label="${echapper(x.titre)}">
  <span class="ev-photo${x.photo || x.photoUrl ? '' : ' ev-sans'}"${x.photo ? ` data-couv="${x.photo}"` : x.photoUrl ? ` data-url="${echapper(x.photoUrl)}"` : ''}>${svg('cadeau')}</span>
  <span class="ev-legende"><b>${echapper(x.titre)}</b><small class="ev-sous">${mot === 'De' && /^[aeiouyàâäéèêëîïôöûü]/i.test(x.qui) ? 'D’' : `${mot} `}${echapper(x.qui)}</small>${x.date ? `<small class="ev-sous">${dateCadeau(x.date)}</small>` : ''}</span></button></li>`).join('')}</ul>` : '<p class="gr-vide">Rien de noté : appuie sur +.</p>'}</section>`).join('');

// + : noter un cadeau qui n'était dans aucune wishlist. listeDe(personne) donne la liste où le ranger.
export async function ouvrirCadeau(svg, personne, listeDe, apres) {
  const d = preparerFenetre('ev-dlg-cadeau'), contacts = await contactsVisibles(); let photo = null; d.setAttribute('aria-labelledby', 'ev-titre-cadeau');
  d.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="ev-titre-cadeau">Nouveau cadeau</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="gr-puces" role="group" aria-label="Sens"><label class="gr-puce"><input type="radio" name="sens" value="recu" checked>Reçu</label><label class="gr-puce"><input type="radio" name="sens" value="offert">Offert</label></div>
    <label class="gr-champ">Cadeau<input name="titre" required autocomplete="off"></label>
    <div class="lo-zone-photo"><span class="lo-couv lo-apercu" id="ev-cadeau-apercu">${svg('cadeau')}</span><label class="gr-icone lo-ajout-photo" aria-label="Ajouter une photo">${svg('photo')}<input type="file" accept="image/*" id="ev-cadeau-fichier" hidden></label></div>
    <label class="gr-champ"><span id="ev-cadeau-qui">Offert par</span><select name="qui" aria-label="Personne">${optionsContacts(contacts, personne, 'Choisir')}</select></label>
    <label class="gr-champ">Date<input name="date" type="date" value="${aujourdhui()}"></label>
    <p class="ev-statut" role="status" hidden></p>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = d.querySelector('form'), etat = f.querySelector('[role=status]');
  f.addEventListener('change', async (e) => {
    if (e.target.name === 'sens') f.querySelector('#ev-cadeau-qui').textContent = f.sens.value === 'recu' ? 'Offert par' : 'Offert à';
    if (e.target.name === 'qui') etat.hidden = true;
    if (e.target.id === 'ev-cadeau-fichier' && e.target.files[0]) { photo = await reduirePhoto(e.target.files[0], 700); f.querySelector('#ev-cadeau-apercu').innerHTML = `<img src="${URL.createObjectURL(photo)}" alt="">`; }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (f.dataset.envoi) return;
    const c = contacts.find((x) => x.id === f.qui.value), titre = f.titre.value.trim(); if (!titre) return;
    if (!c) { etat.hidden = false; etat.textContent = 'Choisis une personne'; return; }
    f.dataset.envoi = '1';
    const recu = f.sens.value === 'recu', l = await listeDe(recu ? 'moi' : c.id), t = Date.now(), id = nouvelId();
    await enregistrerObjet({ id, nature: 'envie-idee', liste: l.id, titre, genre: 'precis', liens: [], notes: '', statut: 'achete', offert: true, offertLe: f.date.value || null, ...(recu ? { offertParId: c.id, offertPar: nomComplet(c) } : {}), coeurs: 0, tags: [], ...(photo ? { photoMaj: t } : {}), cree: t, modifie: t });
    if (photo) await enregistrerPhoto(id, photo);
    d.close(); apres?.();
  });
  d.showModal(); f.titre.focus();
}
