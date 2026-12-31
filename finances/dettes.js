// Finances › Dettes, comme les « Loans » de Cashew mais par personne : ce que je dois, ce qu'on me doit, les remboursements. Les calculs sont dans comptes.js.
import { echapper, supprimerAnnulable, informer, annulable, preparerFenetre, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';
import { champHeure, champCompte, choisirType, maintenant, caseType } from './argent.js';
import { champPartage, brancherPartage, champOffert, lireOfferts } from './partage.js';
import { choixCategorie, brancherCategorie, categorieChoisie, retenir, vague } from './categories.js';
import { brancherIntitule } from './intitules.js';
import { champType, brancherType, finirType, base } from './types.js';
import { ouvrirUnite, montantEcrit, partEcrite, dessinerAuCours } from './bitcoin.js';
import { nombre, reglementsPour } from './comptes.js';
import { champRendu, brancherRendu, etatDe, ecrireRendus, basculerRendu, supprimerDettes } from './rendu.js';
import { charger, euros, auj, montantEtDate, vide, erreurMontant } from './finances.js';

const jourCourt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) });
export const choixPersonne = (gens, choisie, titre) => `<label class="gr-champ">${titre}<select name="personne" data-recherche data-creer="contact"><option value=""></option>${[...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}"${g.id === choisie ? ' selected' : ''}>${echapper(g.nom)}</option>`).join('')}${choisie && !gens.some((g) => g.id === choisie) ? `<option value="${echapper(choisie)}" selected>${choisie.startsWith('nouveau:') ? echapper(choisie.slice(8)) : '?'}</option>` : ''}</select></label>`;
export async function personneChoisie(form) {   // un nom nouveau crée sa fiche dans Contacts
  const v = form.personne?.value ?? ''; if (!v.startsWith('nouveau:')) return v;
  return (await (await import('../relations/contacts.js')).contactDeNom(v.slice(8)))?.id ?? '';
}
const phrase = (net) => (net > 0 ? 'Me doit' : 'Je lui dois');

export async function ouvrirDette(svg, d, apres, plus = {}) {
  const tout = await charger(), { gens, cats, comptes } = tout, etat = d && etatDe(tout, d.id), v0 = d ?? plus, sens = v0.sens ?? 'dois', compte = sens === 'doit' || v0.compte !== false, pret = sens === 'doit', argent = !pret && !compte; let partage, offert, finirRendu;   // plus : ce qu'une phrase ou une page a déjà rempli
  // Un prêt n'est pas mon achat : des contacts, pas de catégorie. Un emprunt est quand même une de mes dépenses : des contacts et sa catégorie.
  const titre = pret ? 'À qui' : 'À qui je dois', qui = d ? choixPersonne(gens, v0.personne, titre) : champPartage(titre), puces = `<fieldset class="gr-groupe"><legend>C’est</legend><div class="gr-puces">${[['oui', 'Une dépense'], ['non', 'De l’argent prêté']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="compte" value="${v}"${(v === 'oui') === compte ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  fenetre(svg, 'fi-dlg-dette', pret ? (d ? 'Prêt' : 'Nouveau prêt') : d ? 'Emprunt' : 'Nouvel emprunt', `${d || plus.remplace ? champType(pret ? 'pret' : 'emprunt', comptes) : ''}${montantEtDate(v0.montant, v0.date)}${qui}${(pret && (!d || comptes.length > 1)) || argent ? champCompte(comptes, v0.sur) : ''}${etat ? champRendu(svg, etat, comptes) : ''}
    ${pret ? '' : `${argent ? puces : ''}<div class="fi-si-compte">${choixCategorie(svg, cats, v0.categorie || 'Manger', v0.sous)}${champOffert()}</div>${champHeure(v0, !!d)}<label class="gr-champ">Note<textarea name="detail" rows="2" autocomplete="off">${echapper(v0.detail ?? '')}</textarea></label>`}`, {
    intitule: v0.note ?? '', existant: !!d, apres, supprimer: () => supprimerDettes([d], pret ? 'Prêt' : 'Emprunt', svg, apres),
    enregistrer: async (f) => {
      const refus = (texte) => { f.dataset.refus = '1'; informer(texte); return false; }, montant = nombre(f.montant.value), t = Date.now(); if (!(montant > 0)) return erreurMontant(f);
      if (partage?.trop()) return refus('Les parts dépassent le montant');
      const l = partage ? await partage.lire() : [{ personne: await personneChoisie(f), part: montant }]; if (!l.length || (!l[0].personne && (!d || d.personne))) return refus('Choisis une personne');
      const achat = !pret && (!argent || f.compte.value === 'oui'), note = f.note.value.trim(), ecrit = montantEcrit(f, d), k = (x, i) => (l.length === 1 ? 1 : i === l.length - 1 && Math.abs(l.reduce((s, y) => s + y.part, 0) - montant) < 0.002 ? 1 - l.slice(0, -1).reduce((s, y) => s + y.part / montant, 0) : x.part / montant), rang = achat ? categorieChoisie(f) : { categorie: d?.categorie ?? '', sous: d?.sous ?? '' };
      const crees = []; for (const [i, x] of l.entries()) { const o = d ?? { heure: maintenant(), ...(i ? { id: nouvelId() } : {}), ...(i ? { cree: t + i } : base(plus.remplace)), nature: 'dette' }; crees.push(o.id); await enregistrerObjet({ ...o, sens, ...partEcrite(ecrit, k(x, i), x.part), personne: x.personne, note, date: f.date.value, ...(pret ? { sur: f.sur?.value ?? d?.sur ?? comptes[0]?.id ?? '' } : { offertA: achat ? await lireOfferts(offert) : [], detail: f.detail.value.trim(), heure: f.heure.value, ...(f.sur ? { sur: f.sur.value } : {}) }), compte: achat, ...rang, modifie: t }); }   // une ligne par personne
      await finirRendu?.(svg, apres); await finirType(svg, plus.remplace, apres, crees);
      if (!d && plus.categorie && note && achat && (rang.categorie !== plus.categorie || rang.sous !== (plus.sous ?? ''))) await retenir([[note, `${rang.categorie}/${rang.sous}`]]);
    } });
  const f = document.querySelector('#fi-dlg-dette form'); if (etat) finirRendu = brancherRendu(f, etat); if (!d) partage = brancherPartage(f, { svg, gens, moi: false, parts: (v0.personnes ?? [v0.personne]).filter(Boolean).map((personne) => ({ personne, part: 0, fixe: false })) }); ouvrirUnite(f, !etat?.rendu && d?.btc); brancherType(f, { svg, d, remplace: plus.remplace, apres, gens: () => partage?.personnes() ?? [f.personne.value] }); if (!pret) offert = brancherPartage(f, { svg, gens, nom: 'offert', montants: false, parts: (v0.offertA ?? []).map((personne) => ({ personne })) }); if (pret) return void brancherIntitule(f, { svg, cats, genre: 'pret' });
  const voir = () => { f.querySelector('.fi-si-compte').hidden = argent && f.compte.value !== 'oui'; }, suivre = brancherCategorie(f, cats);
  brancherIntitule(f, { svg, cats, genre: 'depense', suivre: v0.categorie && !vague(v0) ? null : suivre }); f.addEventListener('change', voir); voir();
}
// Un remboursement qui ne vise pas un prêt précis : tout, ou une somme, qui éteint les plus anciens d'abord. Aucune ligne en plus.
export async function rembourser(svg, p, apres, lu = {}) {
  const { comptes } = await charger();
  fenetre(svg, 'fi-dlg-rendre', 'Remboursement', `${montantEtDate(lu.montant ?? (Math.abs(p.net) || ''), lu.date)}${champCompte(comptes)}`, { apres, enregistrer: async (f) => {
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
  fenetre(svg, 'fi-dlg-reglement', 'Remboursement', `${champType('reglement', comptes)}${montantEtDate(r.montant, r.date)}${choixPersonne(gens, r.personne, 'Avec')}${champCompte(comptes, r.sur || undefined)}`, { intitule: r.note === 'Remboursement' ? '' : r.note ?? '', existant: true, apres, supprimer: () => supprimerAnnulable(r, 'Remboursement', svg),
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
    const icone = (x) => caseType(svg, cats, x.seul ? { mouvement: true, genre: 'reglement' } : x.auto ? { abo: x.abo } : { mouvement: true, genre: 'dette', montant: x.sens === 'doit' ? -1 : 1, categorie: x.categorie, sous: x.sous });
    const ligne = (x) => {
      const plus = x.sens === 'doit', titre = x.seul ? x.note && x.note !== 'Remboursement' ? x.note : (plus ? 'On m’a remboursé' : 'J’ai remboursé') : x.note || (plus ? 'Prêt' : 'Emprunt'), petit = `${x.rendu ? 'Rendu le ' : ''}${jourCourt(x.quand)}${!x.seul && !fini(x) && x.reste < nombre(x.montant) ? ` · reste ${euros(x.reste, m)}` : ''}`, clos = !x.seul && fini(x);
      const dedans = `${icone(x)}<span>${echapper(titre)}<small>${petit}</small></span><b${clos ? '' : ` data-ton="${plus ? 'bien' : 'mal'}"`}>${clos ? '' : plus ? '+ ' : '− '}${euros(nombre(x.montant), m)}</b>`, retour = x.seul ? '' : `<button type="button" class="gr-icone gr-icone-discrete" data-rendre="${x.id}" data-oui="${clos ? '' : 1}" aria-label="${clos ? 'Plus remboursé' : 'Remboursé'}" title="${clos ? 'Plus remboursé' : 'Remboursé'}">${svg(clos ? 'annuler' : 'coche')}</button>`;
      return `<li${retour ? ' class="fi-rendu"' : ''}>${`<button type="button" class="fi-ligne" ${x.seul ? `data-reglement="${x.id}"` : x.auto ? `data-abo="${x.abo}"` : `data-dette="${x.id}"`}>${dedans}</button>`}${retour}</li>`; };
    const message = dlg.querySelector('#gr-toast');   // « annuler » reste là quand la page se redessine
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="fi-personne-t">${echapper(nom)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <section class="fi-solde"><p>${p.net ? phrase(p.net) : 'Quitte'}</p><b${p.net ? ` data-ton="${p.net < 0 ? 'mal' : 'bien'}"` : ''}>${euros(Math.abs(p.net), m)}</b>${p.dois || p.doit ? `<button type="button" class="gr-pilule" id="fi-rendre">${svg('coche')}<span>Remboursé</span></button>` : ''}</section>
      ${ouvertes.length ? `<ul class="fi-liste">${ouvertes.map(ligne).join('')}</ul>` : ''}${rendus.length ? `<details class="fi-rendus"${rendusOuverts ? ' open' : ''}><summary><span>Remboursés</span><small>${rendus.length}</small>${svg('monter')}</summary><ul class="fi-liste">${rendus.map(ligne).join('')}</ul></details>` : ''}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-dette-plus" aria-label="Ajouter une dette">${svg('plus')}</button></div></div>`;
    if (message) dlg.append(message);
    dlg.querySelector('.fi-rendus')?.addEventListener('toggle', (e) => { rendusOuverts = e.target.open; });
    const suite = async () => { await dessiner(); apres(); };
    dlg.querySelector('#fi-rendre')?.addEventListener('click', () => rembourser(svg, p, suite));
    dlg.querySelector('#fi-dette-plus').onclick = () => choisirType(svg, ['emprunt', 'pret'], (t) => ouvrirDette(svg, null, suite, { personne: id, sens: t === 'pret' ? 'doit' : 'dois' }));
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
      return `<li><button type="button" class="fi-ligne${p.net ? '' : ' fi-solde-fait'}" data-personne="${p.personne}">${c ? await avatar(c) : `<span class="lo-icone re-avatar" aria-hidden="true">${svg('contacts')}</span>`}<span>${echapper(gens.find((g) => g.id === p.personne)?.nom ?? (p.personne ? '?' : 'Autres'))}<small>${p.net ? phrase(p.net) : 'Quitte'}</small></span><b data-ton="${p.net < 0 ? 'mal' : 'bien'}">${p.net ? euros(Math.abs(p.net), m) : svg('coche')}</b></button></li>`; }));
    conteneur.innerHTML = `<div class="gr fi">${soldes.length ? `<section class="fi-reste fi-deux" style="--n:${Math.max(euros(dois, m).length, euros(doit, m).length)}"><div><p>Je dois</p><b${dois ? ' data-ton="mal"' : ''}>${euros(dois, m)}</b></div><div><p>On me doit</p><b${doit ? ' data-ton="bien"' : ''}>${euros(doit, m)}</b></div></section><ul class="fi-liste">${lignes.join('')}</ul>` : vide(svg, 'Ma première dette')}
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter une dette">${svg('plus')}</button></div>`;
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => choisirType(svg, ['emprunt', 'pret'], (t) => ouvrirDette(svg, null, dessiner, { sens: t === 'pret' ? 'doit' : 'dois' })); });
    conteneur.querySelectorAll('[data-personne]').forEach((b) => { b.onclick = () => ouvrirPersonne(svg, b.dataset.personne, dessiner); });
  };
  await dessinerAuCours(conteneur, dessiner); suivreSynchro(conteneur, dessiner);
}
