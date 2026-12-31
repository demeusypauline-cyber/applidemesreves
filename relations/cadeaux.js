// Cadeaux : la trace de tout ce que j'ai reçu et offert. Rien n'est enregistré à part : c'est lu dans les fiches.
// Reçu : ligne du registre « offert » (offerts.js), idée de ma wishlist avec « Offert par », ou habit, livre… qui porte déjà « Offert par ». Offert : idée « Acheté » dans la liste de quelqu'un.
import { deuxPhotos } from '../garde-robe/camera.js';
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, reduirePhoto, nouvelId } from '../garde-robe/donnees.js';
import { livresSepares, GENRES } from '../loisir/collection.js';
import { contactsVisibles, nomComplet, aujourdhui, trouverContact, nouveauContact } from './contacts.js';
import { choixDonneurs, choisis, lireDonneurs, idsDonneurs, donneursDe, enListe } from './donneurs.js';

const bas = (t) => String(t ?? '').trim().toLocaleLowerCase('fr');
const trier = (l) => l.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.titre.localeCompare(b.titre, 'fr'));
export const dateCadeau = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export async function cadeaux() {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime), contacts = new Map(tous.filter((o) => o.nature === 'contact').map((c) => [c.id, c])), listes = new Map(tous.filter((o) => o.nature === 'envie-liste').map((l) => [l.id, l]));
  const noter = (l, nom = '') => ({ personne: l[0]?.id ?? null, personnes: l.map((c) => c.id), qui: l.length ? enListe(l.map(nomComplet)) : nom });   // un cadeau à plusieurs : une seule ligne, chez chacun
  const donneurs = (o) => { const l = idsDonneurs(o).map((id) => contacts.get(id)).filter(Boolean), c = l.length ? null : trouverContact([...contacts.values()], o.offertPar); return c ? [c] : l; };
  const parId = new Map(tous.map((o) => [o.id, o])), recus = [], offerts = [], dejaVus = new Set();
  for (const i of tous) {
    if (i.nature !== 'envie-idee' || (i.statut ? i.statut !== 'achete' : !i.offert)) continue;
    const l = listes.get(i.liste); if (!l) continue;
    const q = l.personne === 'moi' ? donneurs(i) : [contacts.get(l.personne)].filter(Boolean); if (!q.length && !(l.personne === 'moi' && i.offertPar)) continue;
    const x = { id: i.id, idee: i, liste: l, titre: i.titre, date: i.offertLe ?? null, ...noter(q, i.offertPar), photo: i.photoMaj ? i.id : parId.get(i.lie)?.photoMaj ? i.lie : null, photoUrl: i.photoUrl };
    if (l.personne === 'moi') { recus.push(x); if (i.lie) dejaVus.add(i.lie); } else offerts.push(x);
  }
  for (const o of tous.flatMap((x) => (x.nature === 'livre' ? livresSepares(x, GENRES.livres) : [x]))) {   // une saga : chaque tome avec la personne qui l'a offert
    if (dejaVus.has(o.id) || o.nature === 'envie-idee' || o.nature === 'contact' || !(o.offertParId || o.offertPar) || !(o.intitule || ['livre', 'objet-maison'].includes(o.nature))) continue;
    recus.push({ id: o.id, page: o.nature === 'objet-maison' ? '#/maison/objets' : o.nature === 'livre' ? '#/cinematheque/livres' : '#/garde-robe/dressing', titre: o.intitule || o.etiquette || o.titre || o.nom, date: o.dateAchat || null, ...noter(donneurs(o), o.offertPar), photo: o.photoMaj ? o.id : null });
  }
  for (const o of tous) if (o.nature === 'offert') recus.push({ id: o.id, fiche: o, titre: o.note || 'Offert', date: o.date || null, ...noter((o.personnes?.length ? o.personnes : [o.personne]).map((id) => contacts.get(id)).filter(Boolean)) });   // le registre en texte
  return { recus: trier(recus), offerts: trier(offerts) };
}

// « De qui / à qui » : recherche dans mes contacts (prénom, nom ou surnom), et création si la personne n'existe pas (voir liste-deroulante.js).
export const optionsContacts = (contacts, choisi) => `<option value=""></option>${[...contacts].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), 'fr')).map((c) => `<option value="${c.id}" ${c.id === choisi ? 'selected' : ''}>${echapper(nomComplet(c))}${c.surnom ? ` (${echapper(c.surnom)})` : ''}</option>`).join('')}`;
// « Offert par » : le même champ que « De qui », où je choisis plusieurs personnes
export function champDonneurs(contacts, o, titre = 'Offert par') {
  const f = document.createElement('label'); f.className = 'gr-champ ev-contact'; f.innerHTML = `<span class="ev-contact-titre">${titre}</span>${choixDonneurs(contacts, idsDonneurs(o))}`; return f;
}
// la personne choisie (créée si elle est nouvelle), ou null
export async function contactDe(valeur) {
  if (!valeur) return null;
  const contacts = await contactsVisibles(); if (!valeur.startsWith('nouveau:')) return contacts.find((c) => c.id === valeur) ?? null;
  const nom = valeur.slice(8); return contacts.find((c) => bas(nomComplet(c)) === bas(nom)) ?? nouveauContact(nom);
}

const de = (qui) => (/^[aeiouyàâäéèêëîïôöûü]/i.test(qui) ? 'D’' : 'De ') + qui;
// ce qui est noté en texte seulement : une ligne, sans photo ni montant
const enTexte = (svg, l) => (l.length ? `<ul class="fi-liste">${l.map((x) => `<li><button type="button" class="fi-ligne" data-offert="${x.id}">${svg('cadeau')}<span>${echapper(x.titre)}<small>${echapper([x.qui && de(x.qui), dateCadeau(x.date)].filter(Boolean).join(' · '))}</small></span></button></li>`).join('')}</ul>` : '');
const DEUX = [['recus', 'Reçus', 'De'], ['offerts', 'Offerts', 'Pour']];
// les groupes demandés seulement ; un groupe vide n'apparaît que dans l'onglet Cadeaux (vide = true). Du plus récent (en haut) au plus ancien (en bas).
export const htmlCadeaux = (svg, groupes, vide = true) => DEUX.map(([k, nom, mot]) => [nom, groupes[k], mot]).filter(([, l]) => l && (vide || l.length)).map(([nom, l, mot]) => `<section class="ev-cadeaux"><h2>${nom}</h2>${l.length ? `${enTexte(svg, l.filter((x) => x.fiche))}${l.some((x) => !x.fiche) ? `<ul class="ev-grille">${l.filter((x) => !x.fiche).map((x) => `<li class="ev-carte"><button type="button" class="ev-vignette" ${x.idee ? `data-cadeau="${x.id}"` : `data-page="${x.page}"`} aria-label="${echapper(x.titre)}">
  <span class="ev-photo${x.photo || x.photoUrl ? '' : ' ev-sans'}"${x.photo ? ` data-couv="${x.photo}"` : x.photoUrl ? ` data-url="${echapper(x.photoUrl)}"` : ''}>${svg('cadeau')}</span>
  <span class="ev-legende"><b>${echapper(x.titre)}</b><small class="ev-sous">${echapper(mot === 'De' ? de(x.qui) : `${mot} ${x.qui}`)}</small>${x.date ? `<small class="ev-sous">${dateCadeau(x.date)}</small>` : ''}</span></button></li>`).join('')}</ul>` : ''}` : '<p class="gr-vide">Rien de noté : appuie sur +.</p>'}</section>`).join('');

// + : noter un cadeau qui n'était dans aucune wishlist. listeDe(personne) donne la liste où le ranger.
export async function ouvrirCadeau(svg, personne, listeDe, apres) {
  const d = preparerFenetre('ev-dlg-cadeau'), contacts = await contactsVisibles(); let photo = null; d.setAttribute('aria-labelledby', 'ev-titre-cadeau');
  d.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="ev-titre-cadeau">Nouveau cadeau</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="gr-puces" role="group" aria-label="Sens"><label class="gr-puce"><input type="radio" name="sens" value="recu" checked>Reçu</label><label class="gr-puce"><input type="radio" name="sens" value="offert">Offert</label></div>
    <label class="gr-champ">Cadeau<input name="titre" required autocomplete="off"></label>
    <div class="lo-zone-photo lo-zone-carree"><span class="lo-couv lo-apercu" id="ev-cadeau-apercu">${svg('cadeau')}</span>${deuxPhotos(svg, 'id="ev-cadeau-fichier"', { format: '1/1' })}</div>
    <div class="gr-deux ev-qui-quand"><div id="ev-cadeau-qui"></div>
    <label class="gr-champ">Date<input name="date" type="date" value="${aujourdhui()}"></label></div>
    <p class="ev-statut" role="status" hidden></p>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  d.querySelector('#ev-cadeau-qui').replaceWith(champDonneurs(contacts, { offertParId: personne }));
  const f = d.querySelector('form'), etat = f.querySelector('[role=status]');
  f.addEventListener('change', async (e) => {
    if (e.target.name === 'sens') f.querySelector('.ev-contact-titre').textContent = f.sens.value === 'recu' ? 'Offert par' : 'Offert à';
    if (e.target.closest('.ev-contact')) etat.hidden = true;
    if (e.target.id === 'ev-cadeau-fichier' && e.target.files[0]) { photo = await reduirePhoto(e.target.files[0], 700); f.querySelector('#ev-cadeau-apercu').innerHTML = `<img src="${URL.createObjectURL(photo)}" alt="">`; }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (f.dataset.envoi) return;
    const titre = f.titre.value.trim(); if (!titre) return;
    if (!f.contact.value) { etat.hidden = false; etat.textContent = 'Choisis une personne'; return; }
    f.dataset.envoi = '1'; const qui = await lireDonneurs(choisis(f.contact)), ids = qui.offertParIds; if (!ids.length) { delete f.dataset.envoi; return; }
    const recu = f.sens.value === 'recu'; if (recu && !photo) { await enregistrerObjet({ id: nouvelId(), nature: 'offert', note: titre, personne: ids[0], personnes: ids, date: f.date.value || aujourdhui(), heure: new Date().toTimeString().slice(0, 5), cree: Date.now(), modifie: Date.now() }); d.close(); apres?.(); return; }   // sans photo : une ligne du registre
    for (const [n, qui2] of (recu ? ['moi'] : ids).entries()) {   // offert à plusieurs : dans la liste de chacun
    const l = await listeDe(qui2), t = Date.now() + n, id = nouvelId();
    await enregistrerObjet({ id, nature: 'envie-idee', liste: l.id, titre, genre: 'precis', liens: [], notes: '', statut: 'achete', offert: true, offertLe: f.date.value || null, ...(recu ? donneursDe(qui) : {}), coeurs: 0, tags: [], ...(photo ? { photoMaj: t } : {}), cree: t, modifie: t });
    if (photo) await enregistrerPhoto(id, photo);
    }
    d.close(); apres?.();
  });
  d.showModal(); f.titre.focus();
}
