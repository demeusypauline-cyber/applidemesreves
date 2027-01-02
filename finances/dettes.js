// Finances › Dettes, comme les « Loans » de Cashew mais par personne : ce que je dois, ce qu'on me doit, les remboursements. Les calculs sont dans comptes.js.
import { echapper, supprimerAnnulable, informer, annulable, preparerFenetre, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet } from '../garde-robe/donnees.js';
import { champCompte, caseType, casePret, caseEmprunt } from './argent.js';
import { vague } from './categories.js';
import { champType, brancherType } from './types.js';
import { dessinerAuCours } from './bitcoin.js';
import { nombre, reglementsPour } from './comptes.js';
import { ecrireRendus, basculerRendu } from './rendu.js';
import { charger, euros, auj, montantEtDate, vide, erreurMontant, ouvrirRevenu } from './finances.js';

const jourCourt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) });
export const choixPersonne = (gens, choisie, titre) => `<label class="gr-champ">${titre}<select name="personne" data-recherche data-creer="contact"><option value=""></option>${[...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}"${g.id === choisie ? ' selected' : ''}>${echapper(g.nom)}</option>`).join('')}${choisie && !gens.some((g) => g.id === choisie) ? `<option value="${echapper(choisie)}" selected>${choisie.startsWith('nouveau:') ? echapper(choisie.slice(8)) : '?'}</option>` : ''}</select></label>`;
export async function personneChoisie(form) {   // un nom nouveau crée sa fiche dans Contacts
  const v = form.personne?.value ?? ''; if (!v.startsWith('nouveau:')) return v;
  return (await (await import('../relations/contacts.js')).contactDeNom(v.slice(8)))?.id ?? '';
}
const phrase = (net) => (net > 0 ? 'Me doit' : 'Je lui dois');

// Ouvrir une dette : son tricount ; un ancien prêt ou emprunt se montre dans le même tableau ; de l'argent qu'on m'a prêté est un revenu à rendre
export async function ouvrirDette(svg, d, apres, plus = {}) {
  const { depenses, dettes, tricounts } = await charger(), T = await import('./tricount.js');
  if (!d) return plus.compte === false ? ouvrirRevenu(svg, null, apres, { lu: { ...plus, ...(vague(plus) ? { categorie: undefined } : {}), aRendre: true } }) : T.ouvrirTricount(svg, null, apres, { lu: plus });
  const o = tricounts.find((x) => x.id === (d.tri ?? d.id)) ?? depenses.find((x) => x.id === d.avec) ?? dettes.find((x) => x.id === d.pour) ?? d;
  return o.nature === 'dette' && o.sens === 'dois' && o.compte === false ? ouvrirRevenu(svg, o, apres) : T.ouvrirTricount(svg, o, apres);
}
// Un remboursement qui ne vise pas un prêt précis : tout, ou une somme, qui éteint les plus anciens d'abord. Aucune ligne en plus.
export async function rembourser(svg, p, apres, lu = {}) {
  const { comptes } = await charger();
  fenetre(svg, 'fi-dlg-rendre', 'Remboursement', `${montantEtDate(lu.montant ?? (Math.abs(p.net) || ''), lu.date)}${champCompte(comptes)}`, { existant: false, apres, enregistrer: async (f) => {
    const montant = nombre(f.montant.value), entier = montant >= Math.abs(p.net) - 0.005; if (!(montant > 0) && p.net) return erreurMontant(f);
    const reste = new Map(reglementsPour(p, montant).map((r) => [r.sens, r.montant])), cibles = [];
    for (const x of [...p.lignes].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.cree ?? 0) - (b.cree ?? 0))) { const n = entier ? x.reste : Math.min(x.reste, reste.get(x.sens) ?? 0); if (n < 0.0005) continue; reste.set(x.sens, (reste.get(x.sens) ?? 0) - n); cibles.push({ id: x.id, montant: nombre(x.montant) - x.reste + n, tout: n > x.reste - 0.0005, date: f.date.value, sur: f.sur?.value ?? '' }); }
    const remettre = await ecrireRendus(cibles); annulable('Remboursé', svg, async () => { await remettre(); apres(); }, 5000);
  } });
  if (!p.net) { const m = document.querySelector('#fi-dlg-rendre [name=montant]'); m.required = false; m.value = '0'; }
}
// Un remboursement resté seul (sa dette n'est notée nulle part) : son intitulé, son montant, sa date, son compte, son type
export async function ouvrirReglement(svg, r, apres) {
  const { comptes, gens } = await charger();
  fenetre(svg, 'fi-dlg-reglement', 'Remboursement', `${champType(svg, 'reglement')}${montantEtDate(r.montant, r.date)}${choixPersonne(gens, r.personne, 'Avec')}${champCompte(comptes, r.sur)}`, { intitule: r.note === 'Remboursement' ? '' : r.note ?? '', existant: true, apres, supprimer: () => supprimerAnnulable(r, 'Remboursement', svg),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0) && nombre(r.montant)) return erreurMontant(f); const personne = await personneChoisie(f);
      if (!personne && r.personne) { f.dataset.refus = '1'; informer('Choisis une personne'); return false; }
      await enregistrerObjet({ ...r, personne, montant, note: f.note.value.trim(), sur: f.sur?.value ?? r.sur ?? '', date: f.date.value, modifie: Date.now() }); } });
  brancherType(document.querySelector('#fi-dlg-reglement form'), { svg, d: r, apres, gens: () => [document.querySelector('#fi-dlg-reglement form').personne.value] });
}
// La page d'une personne : ses dettes, ses remboursements, et le bouton pour en noter un
export async function ouvrirPersonne(svg, id, apres) {
  let rendusOuverts = false; const dlg = preparerFenetre('fi-dlg-personne'); dlg.setAttribute('aria-labelledby', 'fi-personne-t');
  const dessiner = async () => {
    const { soldes, reglements, gens, dettes, reglage, cats, partsRendues, dues } = await charger(), m = reglage.masquer, p = soldes.find((x) => x.personne === id); if (!p) { if (dlg.open) dlg.close(); return; }
    const nom = gens.find((g) => g.id === id)?.nom ?? (id ? '?' : 'Autres'), tri = (a, b) => b.quand.localeCompare(a.quand) || (b.cree ?? 0) - (a.cree ?? 0), miens = reglements.filter((r) => r.personne === id && !dues.some((d) => d.id === r.dette) && nombre(r.montant) - partsRendues.filter((x) => x.id === r.id).reduce((t, x) => t + x.montant, 0) > 0.0005);   // miens : les remboursements restés seuls
    // ce qui reste à rendre d'abord ; ce qui est rendu tient sur une ligne, avec son intitulé, dans un groupe replié
    const fini = (x) => !(x.reste > 0.0005), jours = (x) => partsRendues.filter((y) => y.dette.id === x.id).map((y) => y.date).sort();
    const ouvertes = p.lignes.filter((x) => !fini(x)).map((x) => ({ ...x, quand: x.date })).sort(tri), rendus = [...p.lignes.filter(fini).map((x) => ({ ...x, quand: jours(x).at(-1) ?? x.date, rendu: jours(x).length > 0 })), ...miens.map((r) => ({ ...r, quand: r.date, seul: true }))].sort(tri);
    const icone = (x) => (x.seul ? caseType(svg, cats, { mouvement: true, genre: 'reglement' }) : x.sens === 'doit' ? casePret(svg) : caseEmprunt(svg));   // ici, seulement le logo prêt ou emprunt, jamais la catégorie (Pauline, 1er janvier 2027)
    const ligne = (x) => {
      const plus = x.sens === 'doit', titre = x.seul ? x.note && x.note !== 'Remboursement' ? x.note : (plus ? 'On m’a remboursé' : 'J’ai remboursé') : x.note || (plus ? 'Prêt' : 'Emprunt'), petit = `${x.rendu ? 'Rendu le ' : ''}${jourCourt(x.quand)}${!x.seul && !fini(x) && x.reste < nombre(x.montant) ? ` · reste ${euros(x.reste, m)}` : ''}`, clos = !x.seul && fini(x);
      const dedans = `${icone(x)}<span>${echapper(titre)}<small>${petit}</small></span><b${clos ? '' : ` data-ton="${x.seul ? (plus ? 'bien' : 'mal') : plus ? 'pret' : 'emprunt'}"`}>${clos ? '' : plus ? '+ ' : '− '}${euros(nombre(x.montant), m)}</b>`, retour = x.seul ? '' : `<button type="button" class="gr-icone gr-icone-discrete" data-rendre="${x.id}" data-oui="${clos ? '' : 1}" aria-label="${clos ? 'Plus remboursé' : 'Remboursé'}" title="${clos ? 'Plus remboursé' : 'Remboursé'}">${svg(clos ? 'annuler' : 'coche')}</button>`;
      return `<li${retour ? ' class="fi-rendu"' : ''}>${`<button type="button" class="fi-ligne" ${x.seul ? `data-reglement="${x.id}"` : x.auto ? `data-abo="${x.abo}"` : `data-dette="${x.id}"`}>${dedans}</button>`}${retour}</li>`; };
    const message = dlg.querySelector('#gr-toast');   // « annuler » reste là quand la page se redessine
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="fi-personne-t">${echapper(nom)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <section class="fi-solde"><p>${p.net ? phrase(p.net) : 'Quitte'}</p><b${p.net ? ` data-ton="${p.net < 0 ? 'emprunt' : 'pret'}"` : ''}>${euros(Math.abs(p.net), m)}</b>${p.dois || p.doit ? `<button type="button" class="gr-pilule" id="fi-rendre">${svg('coche')}<span>Remboursé</span></button>` : ''}</section>
      ${ouvertes.length ? `<ul class="fi-liste">${ouvertes.map(ligne).join('')}</ul>` : ''}${rendus.length ? `<details class="fi-rendus"${rendusOuverts ? ' open' : ''}><summary><span>Remboursés</span><small>${rendus.length}</small>${svg('monter')}</summary><ul class="fi-liste">${rendus.map(ligne).join('')}</ul></details>` : ''}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-dette-plus" aria-label="Ajouter une dette">${svg('plus')}</button></div></div>`;
    if (message) dlg.append(message);
    dlg.querySelector('.fi-rendus')?.addEventListener('toggle', (e) => { rendusOuverts = e.target.open; });
    const suite = async () => { await dessiner(); apres(); };
    dlg.querySelector('#fi-rendre')?.addEventListener('click', () => rembourser(svg, p, suite));
    dlg.querySelector('#fi-dette-plus').onclick = () => ouvrirDette(svg, null, suite, { personne: id });
    dlg.querySelectorAll('[data-dette]').forEach((b) => { b.onclick = () => ouvrirDette(svg, dettes.find((d) => d.id === b.dataset.dette), suite); });
    dlg.querySelectorAll('[data-reglement]').forEach((b) => { b.onclick = () => ouvrirReglement(svg, reglements.find((r) => r.id === b.dataset.reglement), suite); });
    dlg.querySelectorAll('[data-abo]').forEach((b) => { b.onclick = () => { dlg.close(); location.hash = '#/finances/abonnements'; }; });
    dlg.querySelectorAll('[data-rendre]').forEach((b) => { b.onclick = () => basculerRendu([b.dataset.rendre], !!b.dataset.oui, svg, suite); });
  };
  await dessiner(); if (dlg.innerHTML && !dlg.open) dlg.showModal();
}
export async function afficherDettes(conteneur, svg) {
  const { avatar } = await import('../relations/contacts.js');
  const dessiner = async () => {
    const { soldes, gens, contacts, reglage } = await charger(), m = reglage.masquer, dois = soldes.reduce((t, p) => t + Math.max(0, -p.net), 0), doit = soldes.reduce((t, p) => t + Math.max(0, p.net), 0);
    const lignes = await Promise.all(soldes.map(async (p) => { const c = contacts.find((x) => x.id === p.personne);
      return `<li><button type="button" class="fi-ligne${p.net ? '' : ' fi-solde-fait'}" data-personne="${p.personne}">${c ? await avatar(c) : `<span class="lo-icone re-avatar" aria-hidden="true">${svg('contacts')}</span>`}<span>${echapper(gens.find((g) => g.id === p.personne)?.nom ?? (p.personne ? '?' : 'Autres'))}<small>${p.net ? phrase(p.net) : 'Quitte'}</small></span><b data-ton="${p.net ? (p.net < 0 ? 'emprunt' : 'pret') : 'bien'}">${p.net ? euros(Math.abs(p.net), m) : svg('coche')}</b></button></li>`; }));
    conteneur.innerHTML = `<div class="gr fi">${soldes.length ? `<section class="fi-reste fi-deux" style="--n:${Math.max(euros(dois, m).length, euros(doit, m).length)}"><div><p>Je dois</p><b${dois ? ' data-ton="emprunt"' : ''}>${euros(dois, m)}</b></div><div><p>On me doit</p><b${doit ? ' data-ton="pret"' : ''}>${euros(doit, m)}</b></div></section><ul class="fi-liste">${lignes.join('')}</ul>` : vide(svg, 'Ma première dette')}
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter une dette">${svg('plus')}</button></div>`;
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrirDette(svg, null, dessiner); });
    conteneur.querySelectorAll('[data-personne]').forEach((b) => { b.onclick = () => ouvrirPersonne(svg, b.dataset.personne, dessiner); });
  };
  await dessinerAuCours(conteneur, dessiner); suivreSynchro(conteneur, dessiner);
}
