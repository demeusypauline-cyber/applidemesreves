// Finances : mes comptes (Banque, Argent liquide…), les virements, et les corrections de solde. (Ce qu'on m'a offert est un registre en texte : relations/offerts.js.)
// Natures : « compte-argent » {nom} · « virement » {de, vers, montant, date, heure} · « correction » {sur, montant (+ ou −), date, heure, note}
// Chaque dépense, revenu, dette, remboursement et abonnement dit son compte dans « sur ». Le solde se recalcule à chaque fois (mouvements, dans comptes.js).
import { offerteEnPartie } from './partage.js';
import { enListe } from '../relations/donneurs.js';
import { echapper, supprimerAnnulable, preparerFenetre, informer } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';
import { pastille } from './categories.js';
import { charger, euros, auj, montantEtDate, erreurMontant } from './finances.js';
import { champType, brancherType, finirType, base } from './types.js';
import { BITCOIN, suivreCours, coursEnDirect, montrerCours, valeurBitcoin, detailBitcoin, modifierBitcoin, ouvrirUnite, montantEcrit } from './bitcoin.js';
import { brute } from './rendu.js';

export const maintenant = () => new Date().toTimeString().slice(0, 5);
const jour = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) });
export const quand = (x) => [jour(x.date), x.heure].filter(Boolean).join(' · ');
export const signe = (n, m) => `${n < 0 ? '−' : '+'} ${euros(Math.abs(n), m)}`;

// ---------- L'heure et le compte, dans chaque fenêtre ----------
const options = (comptes, choisi) => comptes.map((c) => `<option value="${c.id}" data-icone="${c.icone ?? (c.id === BITCOIN ? 'bitcoin' : 'portefeuille')}"${c.id === choisi ? ' selected' : ''}>${echapper(c.nom)}</option>`).join('');
// Je dis toujours le portefeuille (Pauline, 2 janvier 2027) : rien n'est choisi à ma place, et « data-exige » refuse la coche tant que c'est vide (formulaire.js). Avec un seul portefeuille, il n'y a rien à choisir
export const champCompte = (comptes, choisi, nom = 'sur', titre = 'Portefeuille', vide = 'Choisir') => { if (!comptes.length) return ''; const c = comptes.find((x) => x.id === choisi) ?? (comptes.length === 1 ? comptes[0] : null); return `<label class="gr-champ">${titre}<select name="${nom}" data-liste data-exige>${c ? '' : `<option value="" data-icone="portefeuille" disabled hidden selected>${vide}</option>`}${options(comptes, c?.id)}</select></label>`; };
// Un geste sans fenêtre (remboursé, fichier de dépenses) : on touche le portefeuille, et c'est fait. Fermé : null
export const demanderCompte = (svg, comptes, titre) => (comptes.length < 2 ? Promise.resolve(comptes[0]?.id ?? '') : new Promise((fini) => {
  const dlg = preparerFenetre('fi-dlg-poche'); dlg.setAttribute('aria-labelledby', 'fi-poche-t'); let choix = null;
  dlg.innerHTML = `<div class="gr-form">${entete(svg, 'fi-poche-t', titre)}<ul class="fi-liste fi-poches">${comptes.map((c) => `<li><button type="button" class="fi-ligne" data-poche="${c.id}">${svg(c.icone ?? 'portefeuille')}<span>${echapper(c.nom)}</span></button></li>`).join('')}</ul></div>`;
  dlg.querySelectorAll('[data-poche]').forEach((b) => { b.onclick = () => { choix = b.dataset.poche; dlg.close(); }; });
  dlg.addEventListener('close', () => fini(choix), { once: true }); dlg.showModal();
}));
export const champHeure = (v, existant) => `<label class="gr-champ">Heure<input name="heure" type="time" value="${v?.heure ?? (existant ? '' : maintenant())}"></label>`;
export const heureEtCompte = (comptes, v, existant) => `<div class="fi-dates">${champCompte(comptes, v?.sur)}${champHeure(v, existant)}</div>`;
export const lireHeureEtCompte = (f) => ({ heure: f.heure?.value ?? '', sur: f.sur?.value ?? '' });

// ---------- La rangée de l'écran Budget ----------
export const rangeeComptes = (svg, { comptes, soldesComptes, reglage, bitcoin }) => { const m = reglage.masquer, carte = (attr, icone, nom, n) => `<button type="button" class="fi-compte" ${attr}>${svg(icone)}<span>${echapper(nom)}</span><b>${typeof n === 'string' ? n : euros(n, m)}</b></button>`;
  return `<section class="fi-comptes">${comptes.filter((c) => c.id !== BITCOIN).map((c) => carte(`data-compte="${c.id}"`, c.icone ?? 'portefeuille', c.nom, soldesComptes.get(c.id) ?? 0)).join('')}${carte(`data-compte="${BITCOIN}" id="fi-bitcoin"`, 'bitcoin', bitcoin.nom, valeurBitcoin(bitcoin, euros, m))}</section>`; };
export function brancherComptes(conteneur, svg, tout, apres) {
  const btc = conteneur.querySelector('#fi-bitcoin'); if (btc) suivreCours(btc, () => { btc.querySelector('b').textContent = valeurBitcoin(tout.bitcoin, euros, tout.reglage.masquer); }, apres);
  conteneur.querySelectorAll('[data-compte]').forEach((b) => { b.onclick = () => ouvrirCompte(svg, b.dataset.compte, apres); });
}

// ---------- Un compte : son solde et ses gestes ----------
const entete = (svg, id, titre) => `<div class="gr-entete"><h1 id="${id}">${echapper(titre)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>`;
// Le type d'une ligne de Transactions : une flèche dans un rond de couleur, sur l'icône de la catégorie ; rien pour une simple dépense
const TYPE = { tricount: ['Tricount', 'gens'], revenu: ['Revenu', 'entree'], emprunt: ['À rendre', 'entree'], pret: ['Prêt', 'sortie'], reglement: ['Remboursement', 'annuler'], virement: ['Virement', 'echange'], correction: ['Correction', 'crayon'], abonnement: ['Abonnement', 'repetition'] };
export const typeDe = (d) => (d.tri ? 'tricount' : d.recu ? 'revenu' : d.dette || ((!d.mouvement || d.genre === 'depense') && offerteEnPartie(d)) ? 'tricount' : d.abo ? 'abonnement' : !d.mouvement ? (d.avance ? 'tricount' : 'depense') : d.genre === 'dette' ? ((d.sens ? d.sens === 'dois' : d.montant > 0) ? 'emprunt' : 'tricount') : d.genre);   // les anciens prêts et partages s'ouvrent en tricount ; emprunt : de l'argent reçu, à rendre
// La case à gauche : l'icône de la catégorie et son rond ; sans catégorie, la flèche seule ; un cadeau quand j'ai tout offert (Pauline, 1er janvier 2027)
export const caseCadeau = (svg) => `<span class="fi-case fi-cadeau" role="img" aria-label="Offert" title="Offert">${svg('cadeau')}</span>`;
// Ce que je prête n'a pas de catégorie : le logo d'un prêt
export const casePret = (svg) => `<span class="fi-case" role="img" aria-label="Prêté" title="Prêté" style="--c:var(--d-ciel)">${svg('pret')}</span>`;
export const caseEmprunt = (svg) => `<span class="fi-case" role="img" aria-label="Emprunt" title="Emprunt" style="--c:var(--d-miel)">${svg('emprunt')}</span>`;
export function caseType(svg, cats, d) {
  const t = typeDe(d), [nom, fleche] = TYPE[t] ?? [], rond = (cl) => `<i class="${cl}" role="img" aria-label="${nom}" title="${nom}">${svg(fleche)}</i>`;
  if (d.prete) return `<span class="fi-tete" data-genre="${t}">${casePret(svg)}</span>`; if (d.emprunte) return `<span class="fi-tete" data-genre="${t}">${caseEmprunt(svg)}</span>`;
  return d.offerte || d.categorie || t === 'depense' ? `<span class="fi-tete" data-genre="${t}">${d.offerte ? caseCadeau(svg) : pastille(svg, cats, d.categorie || 'Autres achats', d.sous)}${nom ? rond('fi-genre') : ''}</span>` : `<span class="fi-tete" data-genre="${t}">${rond('fi-signe')}</span>`;
}
// Les deux textes d'une ligne : l'intitulé et la sous-catégorie, rien d'autre (Pauline, 31 décembre 2026). Sans intitulé : la personne, les deux comptes, ou la catégorie.
export function textesLigne(d, { cats, qui, nomCompte, ici }) {   // ici : le portefeuille déjà choisi, inutile de le redire
  const vide = !d.note || ['Prêt', 'Emprunt', 'Remboursement', 'Virement'].includes(d.note), t = typeDe(d);
  const de = t === 'revenu' && enListe((d.recuDe ?? []).map(qui).filter(Boolean));   // sans intitulé : qui me l'a donné
  const pour = enListe((d.pourQui ?? []).map(qui).filter(Boolean));
  const titre = (vide && (pour || de || (t === 'tricount' && enListe((d.avecEux ?? []).map(qui).filter(Boolean))) || (t === 'virement' ? d.trajet?.map(nomCompte).filter(Boolean).join(' → ') : (d.mouvement || t === 'revenu') && qui(d.personne)))) || d.note || (d.categorie ? cats.nom(d.categorie) : TYPE[t]?.[0] ?? cats.nom('Autres achats'));
  const sous = d.sansCategorie ? pour : cats.nomSous(d.categorie, d.sous) || (d.categorie && d.categorie !== 'Autres achats' ? cats.nom(d.categorie) : '') || (t === 'correction' && d.sur !== ici && nomCompte(d.sur)) || ''; return [titre, sous === titre || sous === TYPE[t]?.[0] ? '' : sous];
}
export async function ouvrirCompte(svg, id, apres) {
  const dlg = preparerFenetre('fi-dlg-compte'); dlg.setAttribute('aria-labelledby', 'fi-compte-t');   // les transactions ne sont pas ici : le bouton ouvre la liste des dépenses, filtrée sur ce compte
  const dessiner = async () => {
    const d = await charger(), m = d.reglage.masquer, btc = id === BITCOIN, c = btc ? d.bitcoin : d.comptes.find((x) => x.id === id); if (!c) { if (dlg.open) dlg.close(); return; }
    dlg.innerHTML = `<div class="gr-form">${entete(svg, 'fi-compte-t', c.nom)}
      <section class="fi-solde"><b>${btc ? valeurBitcoin(c, euros, m) : euros(d.soldesComptes.get(id) ?? 0, m)}</b>${btc ? `<p id="fi-btc-detail">${detailBitcoin(c, euros, m)}</p>${coursEnDirect(euros)}` : ''}<div class="fi-gestes">${d.comptes.length > 1 ? `<button type="button" class="gr-icone gr-icone-discrete" id="fi-virer" aria-label="Faire un virement" title="Faire un virement">${svg('echange')}</button>` : ''}<button type="button" class="gr-icone gr-icone-discrete" id="fi-compte-modifier" aria-label="Modifier le compte" title="Modifier le compte">${svg('crayon')}</button>${btc ? '' : `<button type="button" class="gr-icone gr-icone-discrete" id="fi-banque" aria-label="Relier à ma banque" title="Relier à ma banque">${svg('banque')}</button>`}</div><a class="gr-pilule" id="fi-voir" href="#/finances/depenses/${encodeURIComponent(id)}">${svg('ticket')}<span>Voir les transactions</span></a></section>
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="fi-compte-plus" aria-label="Ajouter un compte">${svg('plus')}</button></div></div>`;
    const suite = async () => { await dessiner(); apres(); };
    const virer = dlg.querySelector('#fi-virer'); if (virer) virer.onclick = () => ouvrirVirement(svg, null, d.comptes, id, suite);
    const cadre = dlg.querySelector('.fi-solde'); if (btc) suivreCours(cadre, (k, direct) => { cadre.querySelector('b').textContent = valeurBitcoin(c, euros, m); cadre.querySelector('#fi-btc-detail').textContent = detailBitcoin(c, euros, m); montrerCours(cadre, k, direct, euros); }, dessiner);
    dlg.querySelector('#fi-compte-modifier').onclick = () => btc ? modifierBitcoin(svg, c, auj(), maintenant(), suite) : modifierCompte(svg, c, d.soldesComptes.get(id) ?? 0, suite);
    const banque = dlg.querySelector('#fi-banque'); if (banque) banque.onclick = async () => { banque.disabled = true; try { await (await import('./banque.js')).ouvrirBanque(svg, suite); } finally { banque.disabled = false; } };
    dlg.querySelector('#fi-compte-plus').onclick = () => modifierCompte(svg, null, 0, suite);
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
export function ouvrirMouvement(svg, d, mouvement, id, apres) {
  const v = d.virements.find((x) => x.id === mouvement), k = d.corrections.find((x) => x.id === mouvement); if (v) ouvrirVirement(svg, v, d.comptes, id, apres); else if (k) ouvrirCorrection(svg, k, apres);
}
export async function ouvrirCorrection(svg, k, apres) {
  const { comptes } = await charger(), connu = comptes.some((c) => c.id === k.sur);   // de quel portefeuille (Pauline, 31 décembre 2026)
  fenetre(svg, 'fi-dlg-correction', 'Solde corrigé', `${champType(svg, 'correction')}${connu ? champCompte(comptes, k.sur) : ''}${montantEtDate(k.montant, k.date)}`, { intitule: k.note === 'Solde corrigé' ? '' : k.note ?? '', existant: true, apres, supprimer: () => brute(k).then((o) => supprimerAnnulable(o, 'Correction', svg)),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!montant) return erreurMontant(f); await enregistrerObjet({ ...k, ...montantEcrit(f, k), note: f.note.value.trim() || 'Solde corrigé', sur: f.sur?.value ?? k.sur, date: f.date.value, modifie: Date.now() }); } });
  ouvrirUnite(document.querySelector('#fi-dlg-correction form'), k.btc); brancherType(document.querySelector('#fi-dlg-correction form'), { svg, d: k, apres });
}
export function ouvrirVirement(svg, v, comptes, de, apres, { lu, remplace } = {}) {
  const x = v ?? lu; fenetre(svg, 'fi-dlg-virement', 'Virement', `${v || remplace ? champType(svg, 'virement') : ''}${montantEtDate(x?.montant, x?.date)}<div class="fi-dates">${champCompte(comptes, v?.de ?? de, 'de', 'De')}${champCompte(comptes, x?.vers, 'vers', 'Vers')}</div>`, { intitule: x?.note === 'Virement' ? '' : x?.note ?? '', existant: !!v, apres, supprimer: () => brute(v).then((o) => supprimerAnnulable(o, 'Virement', svg)),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0)) return erreurMontant(f); if (f.de.value === f.vers.value) { f.dataset.refus = '1'; informer('Choisis deux comptes différents'); return false; }
      await enregistrerObjet({ ...(v ?? { heure: maintenant(), ...base(remplace), nature: 'virement' }), note: f.note.value.trim(), ...montantEcrit(f, v), de: f.de.value, vers: f.vers.value, date: f.date.value, modifie: Date.now() }); await finirType(svg, remplace, apres); } });
  ouvrirUnite(document.querySelector('#fi-dlg-virement form'), v?.btc); brancherType(document.querySelector('#fi-dlg-virement form'), { svg, d: v, remplace, apres });
}

// ---------- Le + : d'abord ce que c'est ----------
export const TYPES = { depense: ['Dépense', 'ticket'], revenu: ['Revenu', 'billets'], tricount: ['Tricount', 'gens'] };
export function choisirType(svg, types, choisir) {
  const dlg = preparerFenetre('fi-dlg-quoi'); dlg.setAttribute('aria-labelledby', 'fi-quoi-t');
  dlg.innerHTML = `<div class="gr-form">${entete(svg, 'fi-quoi-t', 'Ajouter')}<div class="fi-types">${types.map((t) => `<button type="button" class="fi-type" data-type="${t}">${svg(TYPES[t][1])}<span>${TYPES[t][0]}</span></button>`).join('')}</div></div>`;
  dlg.querySelectorAll('[data-type]').forEach((b) => { b.onclick = () => { dlg.close(); choisir(b.dataset.type); }; });
  dlg.showModal();
}
