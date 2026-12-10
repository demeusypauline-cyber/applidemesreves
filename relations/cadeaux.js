// Relations › Cadeaux : une page par contact avec sa propre wishlist (idées classées par envie, prix, lien, déjà offerts)
// et ses dates importantes que je nomme moi-même (« notre rencontre », « notre premier voyage »…), revenant chaque année.
// Rangé dans la fiche du contact (`cadeaux`, `dates`) : synchro Drive et sauvegarde communes, rien dans le dépôt public.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';
import { contactsVisibles, nomComplet, prochainAnniversaire, aujourdhui, avatar, dansTexte, jours, dateCourte } from './contacts.js';

// date importante « AAAA-MM-JJ » : prochaine occurrence, dans combien de jours, nombre d'années écoulées
export function prochaineDate(d, auj = aujourdhui()) {
  if (!d?.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return null;
  const an = Number(auj.slice(0, 4)), mj = d.date.slice(4);
  let date = `${an}${mj}`;
  if (date < auj) date = `${an + 1}${mj}`;
  return { date, dans: jours(auj, date), annees: Number(date.slice(0, 4)) - Number(d.date.slice(0, 4)) };
}
// tout ce qui revient chaque année pour une personne : son anniversaire et mes dates importantes, du plus proche au plus lointain
export function evenements(c, auj = aujourdhui()) {
  const l = [];
  const a = prochainAnniversaire(c, auj);
  if (a) l.push({ nom: 'Anniversaire', dans: a.dans, date: a.date, annees: a.age, anniv: true });
  for (const d of c.dates ?? []) { const p = prochaineDate(d, auj); if (p) l.push({ id: d.id, nom: d.nom, ...p }); }
  return l.sort((x, y) => x.dans - y.dans);
}
const euro = (n) => `${String(n).replace('.', ',')} €`;

export async function afficherCadeaux(conteneur, svg) {
  let contacts = await contactsVisibles();
  conteneur.innerHTML = '<div class="gr re"><ul class="lo-cartes" id="ca-liste"></ul></div>';
  const liste = conteneur.querySelector('#ca-liste');
  async function dessiner() {
    const tri = contacts.map((c) => ({ c, ev: evenements(c)[0] })).sort((x, y) => (x.ev?.dans ?? 9999) - (y.ev?.dans ?? 9999) || (x.c.prenom ?? '').localeCompare(y.c.prenom ?? '', 'fr'));
    liste.innerHTML = tri.length ? (await Promise.all(tri.map(async ({ c, ev }) => {
      const n = (c.cadeaux ?? []).filter((x) => !x.offert).length;
      return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-wish="${c.id}">${await avatar(c)}
        <span class="lo-texte"><b>${echapper(nomComplet(c))}</b><small>${n ? `${n} idée${n > 1 ? 's' : ''}` : 'Aucune idée'}</small>
        ${ev && ev.dans <= 60 ? `<span class="lo-ligne"><span class="lo-etiq re-etiq-anniv">${svg(ev.anniv ? 'gateau' : 'cadeau')}${echapper(ev.nom)} ${dansTexte(ev.dans)}</span></span>` : ''}</span></button></li>`;
    }))).join('') : '<li class="gr-vide">Ajoute d’abord des personnes dans Contacts.</li>';
  }
  liste.addEventListener('click', (e) => { const b = e.target.closest('[data-wish]'); if (b) ouvrirWishlist(svg, contacts.find((x) => x.id === b.dataset.wish), async () => { contacts = await contactsVisibles(); await dessiner(); }); });
  await dessiner();
}

export async function ouvrirWishlist(svg, contact, apres) {
  if (!contact) return;
  const dlg = preparerFenetre('ca-dlg-wishlist');
  dlg.setAttribute('aria-labelledby', 'ca-titre');
  let c = contact;
  const garder = async (ch) => { c = { ...c, ...ch, modifie: Date.now() }; await enregistrerObjet(c); await dessiner(); apres?.(); };
  const cad = () => (c.cadeaux ?? []).map((x, i) => ({ ...x, i }));
  async function dessiner() {
    const ev = evenements(c);
    const idees = cad().filter((x) => !x.offert).sort((a, b) => (b.etoiles ?? 0) - (a.etoiles ?? 0));
    const offerts = cad().filter((x) => x.offert).sort((a, b) => (b.offertLe ?? '').localeCompare(a.offertLe ?? ''));
    const ligne = (x) => `<li><label><input type="checkbox" data-offert="${x.i}" ${x.offert ? 'checked' : ''} aria-label="Offert : ${echapper(x.texte)}"><span class="ca-texte"><b${x.offert ? ' class="re-offert"' : ''}>${echapper(x.texte)}</b>
        ${x.prix || x.lien || x.offertLe ? `<small>${[x.prix ? euro(x.prix) : '', x.offertLe ? 'offert le ' + dateCourte(x.offertLe) : ''].filter(Boolean).join(' · ')}${x.lien ? ` ${/^https?:\/\//.test(x.lien) ? `<a href="${echapper(x.lien)}" target="_blank" rel="noopener">lien</a>` : echapper(x.lien)}` : ''}</small>` : ''}</span></label>
      ${x.offert ? '' : `<button type="button" class="re-etoiles" data-etoiles="${x.i}" aria-label="Envie : ${x.etoiles ?? 0} sur 3">${[1, 2, 3].map((k) => `<span${k <= (x.etoiles ?? 0) ? ' data-pleine' : ''}>${svg('etoile')}</span>`).join('')}</button>`}
      <button type="button" class="gr-icone gr-icone-discrete" data-retirer="${x.i}" aria-label="Retirer ${echapper(x.texte)}">${svg('fermer')}</button></li>`;
    dlg.innerHTML = `<div class="gr-form re-fiche">
      <div class="gr-entete"><h1 id="ca-titre">${svg('cadeau')} Wishlist de ${echapper(c.prenom ?? nomComplet(c))}</h1><span></span>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <section class="re-bloc"><h2>${svg('gateau')}Dates importantes</h2>
        ${ev.length ? `<ul class="re-notes ca-dates">${ev.map((e) => `<li><span class="ca-texte"><b>${echapper(e.nom)}</b><small>${dateCourte(e.date)}${e.annees ? ` · ${e.annees} an${e.annees > 1 ? 's' : ''}` : ''} · ${e.dans === 0 ? 'c’est aujourd’hui !' : dansTexte(e.dans)}</small></span>${e.id ? `<button type="button" class="gr-icone gr-icone-discrete" data-retirer-date="${e.id}" aria-label="Retirer ${echapper(e.nom)}">${svg('fermer')}</button>` : ''}</li>`).join('')}</ul>` : ''}
        <form class="re-ajout re-ajout-moment" id="ca-form-date"><label class="gr-champ"><span class="sr">Nom de la date</span><input name="nom" autocomplete="off" placeholder="Ex. notre rencontre"></label>
          <label class="gr-champ re-date-moment"><span class="sr">Date</span><input type="date" name="date" max="${aujourdhui()}"></label>
          <button type="submit" class="gr-icone" aria-label="Ajouter la date">${svg('plus')}</button></form></section>
      <section class="re-bloc"><h2>${svg('envie')}Idées</h2>
        ${idees.length ? `<ul class="re-cadeaux">${idees.map(ligne).join('')}</ul>` : ''}
        <form class="re-ajout ca-form-idee" id="ca-form-idee"><label class="gr-champ"><span class="sr">Nouvelle idée</span><input name="texte" autocomplete="off" placeholder="Nouvelle idée"></label>
          <label class="gr-champ ca-prix"><span class="sr">Prix</span><input name="prix" inputmode="decimal" autocomplete="off" placeholder="€"></label>
          <label class="gr-champ"><span class="sr">Lien</span><input name="lien" autocomplete="off" placeholder="Lien"></label>
          <button type="submit" class="gr-icone" aria-label="Ajouter l’idée">${svg('plus')}</button></form></section>
      ${offerts.length ? `<section class="re-bloc"><h2>${svg('coche')}Déjà offerts</h2><ul class="re-cadeaux">${offerts.map(ligne).join('')}</ul></section>` : ''}</div>`;
  }
  dlg.onclick = (e) => {
    const et = e.target.closest('[data-etoiles]'); if (et) return garder({ cadeaux: (c.cadeaux ?? []).map((x, i) => (i === Number(et.dataset.etoiles) ? { ...x, etoiles: ((x.etoiles ?? 0) + 1) % 4 } : x)) });
    const r = e.target.closest('[data-retirer]'); if (r) return garder({ cadeaux: (c.cadeaux ?? []).filter((_, i) => i !== Number(r.dataset.retirer)) });
    const rd = e.target.closest('[data-retirer-date]'); if (rd) return garder({ dates: (c.dates ?? []).filter((d) => d.id !== rd.dataset.retirerDate) });
  };
  dlg.onchange = (e) => { const o = e.target.closest('[data-offert]'); if (o) garder({ cadeaux: (c.cadeaux ?? []).map((x, i) => (i === Number(o.dataset.offert) ? { ...x, offert: o.checked, offertLe: o.checked ? aujourdhui() : null } : x)) }); };
  dlg.onsubmit = (e) => {
    e.preventDefault();
    if (e.target.id === 'ca-form-date') { const nom = e.target.nom.value.trim(), date = e.target.date.value; if (nom && date) garder({ dates: [...(c.dates ?? []), { id: nouvelId(), nom, date }] }); return; }
    if (e.target.id === 'ca-form-idee') {
      const texte = e.target.texte.value.trim(); if (!texte) return;
      const prix = Number(String(e.target.prix.value).replace(',', '.')), lien = e.target.lien.value.trim();
      garder({ cadeaux: [...(c.cadeaux ?? []), { texte, offert: false, ...(prix > 0 ? { prix } : {}), ...(lien ? { lien } : {}) }] });
    }
  };
  await dessiner();
  if (!dlg.open) dlg.showModal();
}
