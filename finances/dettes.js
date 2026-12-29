// Finances › Dettes, comme les « Loans » de Cashew mais par personne : ce que je dois, ce qu'on me doit, les remboursements. Les calculs sont dans comptes.js.
import { echapper, supprimerAnnulable, informer, annulable, preparerFenetre, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { choixCategorie, brancherCategorie, categorieChoisie, retenir } from './categories.js';
import { nombre, reglementsPour } from './comptes.js';
import { charger, euros, auj, champMontant, vide, erreurMontant } from './finances.js';

const jourCourt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) });
export const choixPersonne = (gens, choisie, titre) => `<label class="gr-champ">${titre}<select name="personne" data-recherche data-creer="contact"><option value=""></option>${[...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}"${g.id === choisie ? ' selected' : ''}>${echapper(g.nom)}</option>`).join('')}${choisie && !gens.some((g) => g.id === choisie) ? `<option value="${echapper(choisie)}" selected>${choisie.startsWith('nouveau:') ? echapper(choisie.slice(8)) : '?'}</option>` : ''}</select></label>`;
export async function personneChoisie(form) {   // un nom nouveau crée sa fiche dans Contacts
  const v = form.personne?.value ?? ''; if (!v.startsWith('nouveau:')) return v;
  return (await (await import('../relations/contacts.js')).contactDeNom(v.slice(8)))?.id ?? '';
}
const phrase = (net) => (net > 0 ? 'Me doit' : 'Je lui dois');

export async function ouvrirDette(svg, d, apres, plus = {}) {
  const { gens, cats } = await charger(), v0 = d ?? plus, sens = v0.sens ?? 'dois', compte = sens === 'doit' || v0.compte !== false;   // plus : ce qu'une phrase ou une page a déjà rempli
  fenetre(svg, 'fi-dlg-dette', d ? 'Dette' : 'Nouvelle dette', `<fieldset class="gr-groupe"><legend>Sens</legend><div class="gr-puces">${[['dois', 'Je dois'], ['doit', 'On me doit']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="sens" value="${v}"${v === sens ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    ${champMontant(v0.montant)}${choixPersonne(gens, v0.personne, 'Personne')}<label class="gr-champ">Pour quoi<input name="note" autocomplete="off" value="${echapper(v0.note ?? '')}"></label>
    <div class="fi-si-dois"><fieldset class="gr-groupe"><legend>C’est</legend><div class="gr-puces">${[['oui', 'Une dépense'], ['non', 'De l’argent prêté']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="compte" value="${v}"${(v === 'oui') === compte ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset><div class="fi-si-compte">${choixCategorie(svg, cats, v0.categorie || 'Courses', v0.sous)}</div></div>
    <label class="gr-champ">Date<input name="date" type="date" required value="${v0.date ?? auj()}"></label><label class="gr-champ">À rendre avant le<input name="rendre" type="date" value="${d?.rendre ?? ''}"></label>`, {
    existant: !!d, apres, supprimer: () => supprimerAnnulable(d, 'Dette', svg),
    enregistrer: async (f) => {
      const montant = nombre(f.montant.value); if (!(montant > 0)) return erreurMontant(f);
      const personne = await personneChoisie(f); if (!personne) { f.dataset.refus = '1'; informer('Choisis une personne'); return false; }
      const s = f.sens.value; await enregistrerObjet({ ...(d ?? { id: nouvelId(), nature: 'dette', cree: Date.now() }), sens: s, montant, personne, note: f.note.value.trim(), date: f.date.value, rendre: f.rendre.value || '', compte: s === 'dois' && f.compte.value === 'oui', ...(s === 'dois' && f.compte.value === 'oui' ? categorieChoisie(f) : { categorie: '', sous: '' }), modifie: Date.now() });
      const c = categorieChoisie(f), note = f.note.value.trim(); if (!d && plus.categorie && note && s === 'dois' && (c.categorie !== plus.categorie || c.sous !== (plus.sous ?? ''))) await retenir([[note, `${c.categorie}/${c.sous}`]]);
    } });
  const f = document.querySelector('#fi-dlg-dette form'), voir = () => { f.querySelector('.fi-si-dois').hidden = f.sens.value !== 'dois'; f.querySelector('.fi-si-compte').hidden = f.compte.value !== 'oui'; };
  brancherCategorie(f, cats); f.addEventListener('change', voir); voir();
}
export function rembourser(svg, p, apres, lu = {}) {
  fenetre(svg, 'fi-dlg-rendre', 'Remboursement', `${champMontant(lu.montant ?? (Math.abs(p.net) || ''))}<label class="gr-champ">Date<input name="date" type="date" required value="${lu.date ?? auj()}"></label>`, { apres, enregistrer: async (f) => {
    const montant = nombre(f.montant.value); if (!(montant > 0) && p.net) return erreurMontant(f);
    const t = Date.now(), l = reglementsPour(p, montant).map((r, i) => ({ id: nouvelId(), nature: 'reglement', personne: p.personne, ...r, date: f.date.value, cree: t + i, modifie: t }));
    for (const r of l) await enregistrerObjet(r);
    annulable('Remboursement noté', svg, async () => { for (const r of l) await supprimerObjet(r.id); apres(); });
  } });
  if (!p.net) { const m = document.querySelector('#fi-dlg-rendre [name=montant]'); m.required = false; m.value = '0'; }
}
// La page d'une personne : ses dettes, ses remboursements, et le bouton pour en noter un
export async function ouvrirPersonne(svg, id, apres) {
  const dlg = preparerFenetre('fi-dlg-personne'); dlg.setAttribute('aria-labelledby', 'fi-personne-t');
  const dessiner = async () => {
    const { soldes, reglements, gens, dettes, reglage } = await charger(), m = reglage.masquer, p = soldes.find((x) => x.personne === id); if (!p) { if (dlg.open) dlg.close(); return; }
    const nom = gens.find((g) => g.id === id)?.nom ?? '?', l = [...p.lignes, ...reglements.filter((r) => r.personne === id).map((r) => ({ ...r, rendu: true }))].sort((a, b) => b.date.localeCompare(a.date) || (b.cree ?? 0) - (a.cree ?? 0));
    const montant = (x) => `<b>${(x.sens === 'doit') === !x.rendu ? '+' : '−'} ${euros(nombre(x.montant), m)}</b>`;
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="fi-personne-t">${echapper(nom)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <section class="fi-solde"><p>${p.net ? phrase(p.net) : 'Quitte'}</p><b>${euros(Math.abs(p.net), m)}</b>${p.dois || p.doit ? `<button type="button" class="gr-pilule" id="fi-rendre">${svg('coche')}<span>Remboursé</span></button>` : ''}</section>
      <ul class="fi-liste">${l.map((x) => { const texte = `<span>${echapper(x.rendu ? 'Remboursement' : x.note || (x.sens === 'doit' ? 'On me doit' : 'Je dois'))}<small>${jourCourt(x.date)}${!x.rendu && x.reste > 0 && x.reste < nombre(x.montant) ? ` · reste ${euros(x.reste, m)}` : ''}</small></span>`;
        return x.rendu ? `<li class="fi-ligne fi-rendu">${svg('coche')}${texte}${montant(x)}<button type="button" class="gr-icone gr-icone-discrete" data-oter="${x.id}" aria-label="Retirer ce remboursement">${svg('fermer')}</button></li>`
          : `<li><button type="button" class="fi-ligne${x.reste ? '' : ' fi-solde-fait'}" ${x.auto ? `data-abo="${x.abo}"` : `data-dette="${x.id}"`}>${svg(x.auto ? 'repetition' : x.reste ? 'portefeuille' : 'coche')}${texte}${montant(x)}</button></li>`; }).join('')}</ul>
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-dette-plus" aria-label="Ajouter une dette">${svg('plus')}</button></div></div>`;
    const suite = async () => { await dessiner(); apres(); };
    dlg.querySelector('#fi-rendre')?.addEventListener('click', () => rembourser(svg, p, suite));
    dlg.querySelector('#fi-dette-plus').onclick = () => ouvrirDette(svg, null, suite, { personne: id, sens: p.net > 0 ? 'doit' : 'dois' });
    dlg.querySelectorAll('[data-dette]').forEach((b) => { b.onclick = () => ouvrirDette(svg, dettes.find((d) => d.id === b.dataset.dette), suite); });
    dlg.querySelectorAll('[data-abo]').forEach((b) => { b.onclick = () => { dlg.close(); location.hash = '#/finances/abonnements'; }; });
    dlg.querySelectorAll('[data-oter]').forEach((b) => { b.onclick = async () => { await supprimerAnnulable(reglements.find((r) => r.id === b.dataset.oter), 'Remboursement', svg); suite(); }; });
  };
  await dessiner(); if (dlg.innerHTML && !dlg.open) dlg.showModal();
}
export async function afficherDettes(conteneur, svg) {
  const { avatar } = await import('../relations/contacts.js');
  const dessiner = async () => {
    const { soldes, gens, contacts, reglage } = await charger(), m = reglage.masquer, dois = soldes.reduce((t, p) => t + Math.max(0, -p.net), 0), doit = soldes.reduce((t, p) => t + Math.max(0, p.net), 0);
    const lignes = await Promise.all(soldes.map(async (p) => { const c = contacts.find((x) => x.id === p.personne), rendre = p.lignes.filter((x) => x.reste && x.rendre).map((x) => x.rendre).sort()[0];
      return `<li><button type="button" class="fi-ligne${p.net ? '' : ' fi-solde-fait'}" data-personne="${p.personne}">${c ? await avatar(c) : svg('contacts')}<span>${echapper(gens.find((g) => g.id === p.personne)?.nom ?? '?')}<small>${p.net ? phrase(p.net) : 'Quitte'}${rendre ? ` · avant le ${jourCourt(rendre)}` : ''}</small></span><b>${p.net ? euros(Math.abs(p.net), m) : svg('coche')}</b></button></li>`; }));
    conteneur.innerHTML = `<div class="gr fi">${soldes.length ? `<section class="fi-reste fi-deux"><div><p>Je dois</p><b>${euros(dois, m)}</b></div><div><p>On me doit</p><b>${euros(doit, m)}</b></div></section><ul class="fi-liste">${lignes.join('')}</ul>` : vide(svg, 'Ma première dette')}
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter une dette">${svg('plus')}</button></div>`;
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrirDette(svg, null, dessiner); });
    conteneur.querySelectorAll('[data-personne]').forEach((b) => { b.onclick = () => ouvrirPersonne(svg, b.dataset.personne, dessiner); });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
