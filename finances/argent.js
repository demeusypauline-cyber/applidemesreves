// Finances : mes comptes (Banque, Argent liquide…), les virements, les corrections de solde, et ce qu'on m'a offert.
// Natures : « compte-argent » {nom} · « virement » {de, vers, montant, date, heure} · « correction » {sur, montant (+ ou −), date, heure, note} · « offert » {note, montant, personne, date, heure, detail}
// Chaque dépense, revenu, dette, remboursement et abonnement dit son compte dans « sur ». Le solde se recalcule à chaque fois (mouvements, dans comptes.js).
import { echapper, supprimerAnnulable, preparerFenetre, informer } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';
import { lireCategories } from './categories.js';
import { brancherIntitule } from './intitules.js';
import { charger, euros, auj, montantEtDate, erreurMontant } from './finances.js';
import { carteBitcoin, brancherBitcoin } from './bitcoin.js';
import { choixPersonne, personneChoisie } from './dettes.js';

export const maintenant = () => new Date().toTimeString().slice(0, 5);
const jour = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) });
export const quand = (x) => [jour(x.date), x.heure].filter(Boolean).join(' · ');
const signe = (n, m) => `${n < 0 ? '−' : '+'} ${euros(Math.abs(n), m)}`;

// ---------- L'heure et le compte, dans chaque fenêtre ----------
const options = (comptes, choisi) => comptes.map((c) => `<option value="${c.id}"${c.id === choisi ? ' selected' : ''}>${echapper(c.nom)}</option>`).join('');
export const champCompte = (comptes, choisi, nom = 'sur', titre = 'Compte') => (comptes.length ? `<label class="gr-champ">${titre}<select name="${nom}" data-liste>${options(comptes, choisi ?? comptes[0].id)}</select></label>` : '');
export const champHeure = (v, existant) => `<label class="gr-champ">Heure<input name="heure" type="time" value="${v?.heure ?? (existant ? '' : maintenant())}"></label>`;
export const heureEtCompte = (comptes, v, existant) => `<div class="fi-dates">${champCompte(comptes, v?.sur)}${champHeure(v, existant)}</div>`;
export const lireHeureEtCompte = (f) => ({ heure: f.heure?.value ?? '', sur: f.sur?.value ?? '' });

// ---------- La rangée de l'écran Budget ----------
export const rangeeComptes = (svg, { comptes, soldesComptes, offerts, reglage, bitcoin }) => { const m = reglage.masquer, carte = (attr, icone, nom, n) => `<button type="button" class="fi-compte" ${attr}>${svg(icone)}<span>${echapper(nom)}</span><b>${euros(n, m)}</b></button>`;
  return `<section class="fi-comptes">${comptes.map((c) => carte(`data-compte="${c.id}"`, c.icone ?? 'portefeuille', c.nom, soldesComptes.get(c.id) ?? 0)).join('')}${carteBitcoin(svg, bitcoin, euros, m)}${carte('id="fi-offerts"', 'cadeau', 'Offert', offerts.reduce((t, o) => t + nombre(o.montant), 0))}</section>`; };
export function brancherComptes(conteneur, svg, tout, apres) {
  brancherBitcoin(conteneur, svg, tout.bitcoin, euros, tout.reglage.masquer, apres);
  conteneur.querySelectorAll('[data-compte]').forEach((b) => { b.onclick = () => ouvrirCompte(svg, b.dataset.compte, apres); });
  const o = conteneur.querySelector('#fi-offerts'); if (o) o.onclick = () => ouvrirOfferts(svg, apres);
}

// ---------- Un compte : son solde, ses mouvements ----------
const entete = (svg, id, titre) => `<div class="gr-entete"><h1 id="${id}">${echapper(titre)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>`;
const GENRES = { depense: 'ticket', revenu: 'billets', dette: 'portefeuille', reglement: 'coche', virement: 'echange', correction: 'crayon', abonnement: 'repetition' };
export async function ouvrirCompte(svg, id, apres) {
  const dlg = preparerFenetre('fi-dlg-compte'); dlg.setAttribute('aria-labelledby', 'fi-compte-t'); let montres = 60;
  const dessiner = async () => {
    const d = await charger(), m = d.reglage.masquer, c = d.comptes.find((x) => x.id === id); if (!c) { if (dlg.open) dlg.close(); return; }
    const l = d.mouvements.filter((x) => x.sur === id).sort((a, b) => b.date.localeCompare(a.date) || (b.heure ?? '').localeCompare(a.heure ?? '')), haut = dlg.querySelector('.gr-form')?.scrollTop ?? 0;
    dlg.innerHTML = `<div class="gr-form">${entete(svg, 'fi-compte-t', c.nom)}
      <section class="fi-solde"><b>${euros(d.soldesComptes.get(id) ?? 0, m)}</b><div class="fi-gestes">${d.comptes.length > 1 ? `<button type="button" class="gr-icone gr-icone-discrete" id="fi-virer" aria-label="Faire un virement" title="Faire un virement">${svg('echange')}</button>` : ''}<button type="button" class="gr-icone gr-icone-discrete" id="fi-compte-modifier" aria-label="Modifier le compte" title="Modifier le compte">${svg('crayon')}</button></div></section>
      <ul class="fi-liste">${l.slice(0, montres).map((x) => { const dedans = `${svg(GENRES[x.genre] ?? 'ticket')}<span>${echapper(x.note || (x.categorie ? d.cats.texte(x.categorie, x.sous) : ''))}<small>${quand(x)}</small></span><b>${signe(x.montant, m)}</b>`; return ['virement', 'correction'].includes(x.genre) ? `<li><button type="button" class="fi-ligne" data-mouvement="${x.id}">${dedans}</button></li>` : `<li class="fi-ligne">${dedans}</li>`; }).join('')}</ul>${l.length > montres ? '<div id="fi-compte-suite"></div>' : ''}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-compte-plus" aria-label="Ajouter un compte">${svg('plus')}</button></div></div>`;
    dlg.querySelector('.gr-form').scrollTop = haut;
    const suite = async () => { await dessiner(); apres(); }, s = dlg.querySelector('#fi-compte-suite');
    if (s) new IntersectionObserver((e, o) => { if (!e.some((x) => x.isIntersecting)) return; o.disconnect(); montres += 60; if (s.isConnected) dessiner(); }, { root: dlg.querySelector('.gr-form'), rootMargin: '400px' }).observe(s);
    const virer = dlg.querySelector('#fi-virer'); if (virer) virer.onclick = () => ouvrirVirement(svg, null, d.comptes, id, suite);
    dlg.querySelector('#fi-compte-modifier').onclick = () => modifierCompte(svg, c, d.soldesComptes.get(id) ?? 0, suite);
    dlg.querySelector('#fi-compte-plus').onclick = () => modifierCompte(svg, null, 0, suite);
    dlg.querySelectorAll('[data-mouvement]').forEach((b) => { b.onclick = () => { const v = d.virements.find((x) => x.id === b.dataset.mouvement), k = d.corrections.find((x) => x.id === b.dataset.mouvement); if (v) ouvrirVirement(svg, v, d.comptes, id, suite); else if (k) ouvrirCorrection(svg, k, suite); }; });
  };
  await dessiner(); if (dlg.innerHTML && !dlg.open) dlg.showModal();
}
// Le nom et le solde : un solde changé à la main se note comme une correction, l'historique reste vrai
export function modifierCompte(svg, c, solde, apres) {
  const avant = Math.round(solde * 100) / 100;
  fenetre(svg, 'fi-dlg-compte-fiche', c ? 'Compte' : 'Nouveau compte', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(c?.nom ?? '')}"></label><label class="gr-champ">Solde<input name="solde" inputmode="text" autocomplete="off" value="${c ? String(avant).replace('.', ',') : ''}"></label>`, {
    existant: !!c, apres, supprimer: () => supprimerAnnulable(c, c.nom, svg),
    enregistrer: async (f) => { const nom = f.nom.value.trim(), t = Date.now(); if (!nom) return false; const id = c?.id ?? nouvelId(), n = nombre(f.solde.value);
      await enregistrerObjet({ ...(c ?? { id, nature: 'compte-argent', cree: t }), nom, modifie: t });
      if (f.solde.value.trim() && Math.abs(n - avant) >= 0.005) await enregistrerObjet({ id: nouvelId(), nature: 'correction', sur: id, montant: Math.round((n - solde) * 1e6) / 1e6, note: 'Solde corrigé', date: auj(), heure: maintenant(), cree: t, modifie: t }); } });
}
function ouvrirCorrection(svg, k, apres) {
  fenetre(svg, 'fi-dlg-correction', 'Solde corrigé', montantEtDate(k.montant, k.date), { existant: true, apres, supprimer: () => supprimerAnnulable(k, 'Correction', svg),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!montant) return erreurMontant(f); await enregistrerObjet({ ...k, montant, date: f.date.value, modifie: Date.now() }); } });
}
function ouvrirVirement(svg, v, comptes, de, apres) {
  fenetre(svg, 'fi-dlg-virement', 'Virement', `${montantEtDate(v?.montant, v?.date)}<div class="fi-dates">${champCompte(comptes, v?.de ?? de, 'de', 'De')}${champCompte(comptes, v?.vers ?? comptes.find((c) => c.id !== de)?.id, 'vers', 'Vers')}</div>`, { existant: !!v, apres, supprimer: () => supprimerAnnulable(v, 'Virement', svg),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0)) return erreurMontant(f); if (f.de.value === f.vers.value) { f.dataset.refus = '1'; informer('Choisis deux comptes différents'); return false; }
      await enregistrerObjet({ ...(v ?? { id: nouvelId(), nature: 'virement', heure: maintenant(), cree: Date.now() }), montant, de: f.de.value, vers: f.vers.value, date: f.date.value, modifie: Date.now() }); } });
}

// ---------- Offert : ce qu'on m'a payé et que je n'ai pas à rendre ----------
export function ouvrirOffert(svg, o, gens, apres, lu = {}) {
  const v = o ?? lu;
  fenetre(svg, 'fi-dlg-offert', o ? 'Offert' : 'On m’a offert', `${montantEtDate(v.montant, v.date)}${choixPersonne(gens, v.personne, 'Offert par')}`, { intitule: v.note ?? '', existant: !!o, apres, supprimer: () => supprimerAnnulable(o, 'Offert', svg),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0)) return erreurMontant(f); await enregistrerObjet({ ...(o ?? { id: nouvelId(), nature: 'offert', heure: maintenant(), cree: Date.now() }), note: f.note.value.trim(), montant, date: f.date.value, personne: await personneChoisie(f), modifie: Date.now() }); } });
  brancherIntitule(document.querySelector('#fi-dlg-offert form'), { svg, cats: lireCategories([]), genre: 'offert' });
}
export async function ouvrirOfferts(svg, apres) {
  const dlg = preparerFenetre('fi-dlg-offerts'); dlg.setAttribute('aria-labelledby', 'fi-offerts-t');
  const dessiner = async () => {
    const { offerts, gens, reglage } = await charger(), m = reglage.masquer, qui = (id) => gens.find((g) => g.id === id)?.nom ?? 'Quelqu’un', par = new Map(); for (const o of offerts) par.set(o.personne ?? '', (par.get(o.personne ?? '') ?? 0) + nombre(o.montant));
    const l = [...offerts].sort((a, b) => b.date.localeCompare(a.date) || (b.heure ?? '').localeCompare(a.heure ?? ''));
    dlg.innerHTML = `<div class="gr-form">${entete(svg, 'fi-offerts-t', 'Offert')}<section class="fi-solde"><b>${euros(l.reduce((t, o) => t + nombre(o.montant), 0), m)}</b></section>
      ${par.size ? `<section class="fi-comptes">${[...par].sort((a, b) => b[1] - a[1]).map(([p, n]) => `<div class="fi-compte">${svg('coeur')}<span>${echapper(qui(p))}</span><b>${euros(n, m)}</b></div>`).join('')}</section>` : ''}
      <ul class="fi-liste">${l.map((o) => `<li><button type="button" class="fi-ligne" data-offert="${o.id}">${svg('cadeau')}<span>${echapper(o.note || 'Offert')}<small>${echapper([qui(o.personne), quand(o)].join(' · '))}</small></span><b>${euros(nombre(o.montant), m)}</b></button></li>`).join('')}</ul>
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-offert-plus" aria-label="Ajouter">${svg('plus')}</button></div></div>`;
    const suite = async () => { await dessiner(); apres(); };
    dlg.querySelector('#fi-offert-plus').onclick = () => ouvrirOffert(svg, null, gens, suite);
    dlg.querySelectorAll('[data-offert]').forEach((b) => { b.onclick = () => ouvrirOffert(svg, offerts.find((o) => o.id === b.dataset.offert), gens, suite); });
  };
  await dessiner(); if (!dlg.open) dlg.showModal();
}

// ---------- Le + : d'abord ce que c'est ----------
export const TYPES = { depense: ['Dépense', 'ticket'], revenu: ['Revenu', 'billets'], emprunt: ['Emprunt', 'emprunt'], pret: ['Prêt', 'pret'] };
export function choisirType(svg, types, choisir) {
  const dlg = preparerFenetre('fi-dlg-quoi'); dlg.setAttribute('aria-labelledby', 'fi-quoi-t');
  dlg.innerHTML = `<div class="gr-form">${entete(svg, 'fi-quoi-t', 'Ajouter')}<div class="fi-types">${types.map((t) => `<button type="button" class="fi-type" data-type="${t}">${svg(TYPES[t][1])}<span>${TYPES[t][0]}</span></button>`).join('')}</div></div>`;
  dlg.querySelectorAll('[data-type]').forEach((b) => { b.onclick = () => { dlg.close(); choisir(b.dataset.type); }; });
  dlg.showModal();
}
