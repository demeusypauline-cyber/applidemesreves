// La fenêtre Tricount : je nomme les gens, j'écris ce que chacun a dépensé, la part de chacun se calcule seule. Les calculs sont dans tableau.js.
import { echapper, informer, annulable } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';
import { MOI, bilan, repartirParts, versTricount, lignesDe } from './tableau.js';
import { champHeure, champCompte, lireHeureEtCompte } from './argent.js';
import { choixCategorie, brancherCategorie, categorieChoisie, montrerCategorie, retenir, vague } from './categories.js';
import { champOffert, brancherPartage, lireOfferts } from './partage.js';
import { brancherIntitule } from './intitules.js';
import { champType, brancherType, finirType, base } from './types.js';
import { etatDe, ecrireRendus, supprimerDettes, brute } from './rendu.js';
import { montrerOrigine, origineDe } from './origine.js';
import { BITCOIN } from './bitcoin.js';
import { charger, auj, listeArticles } from './finances.js';

const ecrire = (n) => String(Math.round(n * 1000) / 1000).replace('.', ',');
// Ce que seules les anciennes fiches portaient
const ANCIEN = Object.fromEntries(['sens', 'personne', 'personnes', 'qui', 'recuDe', 'compte', 'avec', 'pour', 'partDe', 'nb', 'mien', 'avecQui', 'offertA', 'offertParts', 'rendre', 'fige', 'recu', 'sorte'].map((k) => [k, undefined]));
// Tout le monde participe d'office (Pauline, 1er janvier 2027). « Je participe », à part du tableau, me retire du partage ; toucher un nom retire quelqu'un d'autre (il a payé sans participer). Sa part est alors écrite à 0
export const participe = (x) => !x.fixe || nombre(x.part) > 0;
// Une phrase (« repas avancé par Alix de 11 € ») ou un autre type déjà rempli, en lignes. J'ai payé, sauf si je dois
// à qui j'offre ma part : une dépense toute offerte devient un tricount où je participe, pour la même personne
export const pourDepart = (lu = {}) => { const l = lu.lignes?.length ? lu.lignes.filter((x) => x.offert).map((x) => x.personne) : null; return lu.pourA ? lu.pourA : lu.sens || lu.offertParts?.length ? [] : (lu.offertA ?? []).filter((p) => !l?.includes(p)); };
export function lignesDepart(lu = {}) {
  const montant = nombre(lu.montant), gens = (lu.personnes?.length ? lu.personnes : [lu.personne]).filter(Boolean), l = lu.lignes?.map((x) => ({ ...x }));
  if (l?.length) { const payeurs = l.filter((x) => nombre(x.paye) > 0), un = payeurs.length === 1 ? payeurs[0] : payeurs.length ? null : l[0], n = l.reduce((t, x) => t + nombre(x.paye), 0); if (un && montant && Math.abs(n - montant) > 0.0005) un.paye = montant; return l; }
  const neuve = (personne, paye, fixe = false) => ({ id: personne === MOI ? MOI : nouvelId(), personne, paye, part: 0, fixe });
  if (lu.sens === 'dois' && gens.length) return [neuve(MOI, 0), neuve(gens[0], montant, true)];
  const pour = pourDepart(lu), offerts = (lu.offertA ?? []).filter((p) => !pour.includes(p)), parts = lu.offertParts;   // une dépense dont j'offrais une partie
  return [neuve(MOI, montant, lu.sens === 'doit' || (offerts.length > 0 && !parts)), ...offerts.map((p) => ({ ...neuve(p, 0, !!parts), part: (parts?.find((x) => x.personne === p)?.k ?? 0) * montant, offert: true })), ...gens.filter((p) => !offerts.includes(p)).map((p) => neuve(p, 0))];
}

// d : un tricount, ou un ancien prêt, emprunt ou partage, montré dans le tableau sans rien changer tant que je ne touche à rien
export async function ouvrirTricount(svg, d, apres, { lu, ou, remplace } = {}) {
  const tout = await charger(), { comptes, cats, gens, dettes, reglage } = tout, natif = d?.nature === 'tricount', liees = d?.nature === 'depense' ? dettes.filter((x) => x.avec === d.id) : [], tenus = d && !natif ? dettes.filter((x) => x.pour === d.id) : [], fiche = natif ? await brute(d) : d;
  const v = natif ? fiche : d ? versTricount(d, liees, tenus, nouvelId) : { ...ou, ...lu, lignes: lignesDepart(lu), pourA: pourDepart(lu) }, reels = comptes.filter((c) => c.id !== BITCOIN), nomDe = (id) => (id === MOI ? 'Moi' : !id ? 'Autres' : id.startsWith('nouveau:') ? id.slice(8) : gens.find((g) => g.id === id)?.nom ?? '?');
  const l = v.lignes.map((x) => { const e = d && etatDe(tout, x.de ?? x.id); return { ...x, rendu: { oui: !!e?.fini, date: e?.fini ? e.date : auj(), sur: e?.fini ? e.sur : '', e } }; });
  // des parts égales ne sont pas écrites à la main : elles suivent le total. La colonne « Sa part » est là dès qu'on est deux (Pauline, 2 janvier 2027)
  const egales = l.map((x) => ({ ...x, fixe: !participe(x) })); if (repartirParts(egales).lignes.every((x, i) => Math.abs(x.part - repartirParts(l).lignes[i].part) < 0.0006)) l.forEach((x, i) => { x.fixe = egales[i].fixe; });
  // « Emprunt » ou « Prêt », en haut : l'autre a tout payé et je lui dois tout, ou l'inverse ; un nom, un montant, c'est tout. Rien de coché, d'office : le tableau entier (Pauline, 2 janvier 2027)
  const depuis = bilan({ lignes: l }), seulPret = depuis.gens.length > 0 && !(depuis.dois > 0) && depuis.paye > 0 && Math.abs(depuis.du - depuis.total) < 0.002 && !v.pourA?.length && !l.some((x) => x.tampon || x.offert);
  let sorte = v.sorte ?? ((d && depuis.emprunt && !v.pourA?.length && !l.some((x) => x.offert)) || lu?.sens === 'dois' ? 'emprunt' : (d && seulPret) || lu?.sens === 'doit' ? 'pret' : ''), report = 0;
  const moi = l.find((x) => x.personne === MOI), eux = () => l.filter((x) => x !== moi);
  const regler = () => { if (!sorte) return; const emprunt = sorte === 'emprunt'; for (const x of eux()) Object.assign(x, { paye: emprunt ? x.somme : 0, part: emprunt ? 0 : x.somme, fixe: true, tampon: false, offert: false }); Object.assign(moi, { paye: emprunt ? 0 : eux().reduce((t, x) => t + x.somme, 0), part: 0, fixe: !emprunt }); };
  const compter = () => { for (const x of eux()) x.somme = nombre(sorte === 'emprunt' ? x.paye : x.part); regler(); }; if (sorte) compter();
  // « Je participe » décoché : ma ligne s'en va
  let la = participe(moi) || nombre(moi.paye) > 0, paye = 0;
  // « Dépense », quand je ne fais qu'emprunter : allumé, c'est une dépense de ma part, avec sa catégorie ; éteint, de l'argent reçu que je dois, sur un de mes portefeuilles (Pauline, 2 janvier 2027)
  let depensee = d ? !v.recu : lu?.depensee ?? (lu?.sens === 'dois' || remplace?.d?.nature === 'depense'), offert; const recue = () => sorte === 'emprunt' && !depensee, faire = () => bilan({ lignes: l, pourA: pourA(), recu: recue() }), pourA = () => sorte === 'pret' ? [] : offert?.personnes() ?? v.pourA ?? [];
  fenetre(svg, 'fi-dlg-tricount', d ? 'Tricount' : 'Nouveau tricount', `${champType(svg, 'tricount')}<div class="fi-sens">${[['emprunt', 'Emprunt'], ['pret', 'Prêt']].map(([k, nom]) => `<button type="button" class="gr-puce" data-sorte="${k}" aria-pressed="${sorte === k}">${svg(k)}<span>${nom}</span></button>`).join('')}</div><div class="fi-dates"><label class="gr-champ">Date<input name="date" type="date" required value="${v.date ?? auj()}"></label>${champHeure(v, !!d)}</div>
    <div class="fi-tri"><div class="fi-tri-haut"><button type="button" class="gr-puce fi-je" data-moi aria-pressed="true">${svg('coche')}<span>Je participe</span></button><div class="fi-tri-compte">${champCompte(comptes, v.sur, 'sur', 'J’ai payé avec', 'Payé avec')}</div></div><label class="gr-champ">Qui a participé ?<select name="qui" data-recherche data-creer="contact"><option value=""></option>${[...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}">${echapper(g.nom)}</option>`).join('')}</select></label><div class="fi-tableau" role="table" aria-label="Qui a dépensé, et la part de chacun"></div><ul class="fi-parts-liste fi-comptes-faits"></ul><button type="button" class="gr-puce fi-depensee" data-depensee aria-pressed="false" hidden>${svg('ticket')}<span>Dépense</span></button></div>${champOffert()}
    ${choixCategorie(svg, cats, v.categorie || 'Manger', v.sous)}<label class="gr-champ">Note<textarea name="detail" rows="2" autocomplete="off">${echapper(v.detail ?? '')}</textarea></label>${listeArticles(fiche, reglage.masquer)}`, {
    intitule: v.note ?? '', existant: !!d, apres, supprimer: () => supprimerDettes(natif ? [fiche] : [d, ...liees, ...tenus], 'Tricount', svg, apres),
    enregistrer: async (f) => {
      const refus = (texte) => { f.dataset.refus = '1'; informer(texte); return false; }, t = Date.now(), seul = !l.some((x) => x.personne !== MOI);
      if (d && !remplace && empreinte() === depart) return undefined;
      if (sorte && seul) return f.dataset.croix ? false : refus(sorte === 'emprunt' ? 'Choisis à qui tu dois' : 'Choisis qui te doit');
      let b = faire(); if (!(b.total > 0)) return f.dataset.croix ? false : refus(sorte ? 'Écris le montant' : 'Écris qui a dépensé');   // la croix d'un tableau vide ferme sans rien dire
      if (!l.some(participe)) return refus('Coche qui a participé'); if (Math.abs(b.ecart) > 0.002) return refus('Les parts ne font pas le total'); if (!b.paye && !b.depense && !b.gens.length) return refus('Il n’y a rien pour toi dans ce tricount');
      for (const x of l) if (x.personne.startsWith('nouveau:')) x.personne = (await (await import('../relations/contacts.js')).contactDeNom(x.personne.slice(8)))?.id ?? '';
      b = faire(); const pour = await lireOfferts(offert);   // avec les contacts créés
      const racine = d ? await brute(d) : base(remplace), note = f.note.value.trim(), choix = categorieChoisie(f), avant = remplace ? [remplace.d, ...remplace.liees.filter((x) => x.avec)] : natif ? [fiche] : d ? [v] : [], enBtc = avant.length && avant.every((x) => nombre(x.btc)) ? avant.reduce((s, x) => s + nombre(x.btc), 0) / avant.reduce((s, x) => s + nombre(x.montant), 0) * b.total : undefined;
      const tous = (await tousLesObjets()).filter((o) => !o.supprime), cibles = new Set([racine.id, ...liees.map((x) => x.id), ...tenus.map((x) => x.id), ...l.flatMap((x) => [x.id, x.de]), ...(remplace?.liees ?? []).map((x) => x.id)]), rendus = tous.filter((o) => o.nature === 'reglement' && o.dette && cibles.has(o.dette)), gardes = new Set();
      const commun = { ...racine, ...ANCIEN, ...origineDe(f.dataset), note, detail: f.detail.value.trim(), date: f.date.value, ...lireHeureEtCompte(f), ...(b.recu ? { categorie: '', sous: '' } : choix), recu: b.recu ? true : undefined, montant: b.total, btc: enBtc, modifie: t };
      // personne d'autre que moi : ce n'est qu'une dépense
      await enregistrerObjet(seul ? { ...commun, nature: 'depense', sorte: undefined, lignes: undefined, pourA: undefined, offertA: pour } : { ...commun, nature: 'tricount', sorte, pourA: pour.length && !b.recu && sorte !== 'pret' ? pour : undefined, lignes: b.lignes.map(({ id, personne, paye, part, fixe, tampon, offert, sur }) => ({ id, personne, paye, part, fixe: !!fixe, ...(sur === undefined ? {} : { sur }), ...(tampon ? { tampon } : {}), ...(offert ? { offert } : {}) })) });
      for (const x of [...liees, ...tenus]) await supprimerObjet(x.id);
      // les remboursements déjà notés suivent leur ligne ; ceux d'une personne qui ne doit plus rien s'en vont
      for (const r of rendus) { const g = !seul && b.gens.find((y) => (y.ligne.de ?? y.ligne.id) === r.dette || y.ligne.id === r.dette); if (!g) { if (!remplace) await supprimerObjet(r.id); continue; } gardes.add(r.id); if (r.dette !== g.ligne.id || r.sens !== g.sens || r.personne !== l.find((x) => x.id === g.ligne.id).personne) await enregistrerObjet({ ...r, dette: g.ligne.id, sens: g.sens, personne: l.find((x) => x.id === g.ligne.id).personne, modifie: t }); }
      const aRendre = seul ? [] : b.gens.map((g) => ({ g, r: l.find((x) => x.id === g.ligne.id).rendu })).filter(({ g, r }) => (r.oui ? !r.e?.fini || Math.abs(r.e.total - g.montant) > 0.0005 || r.e.date !== r.date || (r.sur && r.sur !== r.e.sur) : r.e?.fini));
      if (aRendre.length) { const remettre = await ecrireRendus(aRendre.map(({ g, r }) => ({ id: g.ligne.id, montant: r.oui ? g.montant : 0, tout: r.oui, date: r.date, sur: r.sur || f.sur?.value || '' }))), change = aRendre.find(({ r }) => r.oui !== !!r.e?.fini); if (d && !remplace && change) annulable(change.r.oui ? 'Remboursé' : 'Plus remboursé', svg, async () => { await remettre(); apres(); }, 5000); }
      await finirType(svg, remplace, apres, [racine.id], gardes);
      if (v.categorie && note && !v.ticket && (choix.categorie !== v.categorie || choix.sous !== (v.sous ?? ''))) await retenir([[note, `${choix.categorie}/${choix.sous}`]]);
    } });
  const f = document.querySelector('#fi-dlg-tricount form'), table = f.querySelector('.fi-tableau'), je = f.querySelector('.fi-je'), qui = f.qui.closest('.gr-champ').firstChild, dus = f.querySelector('.fi-comptes-faits'), prenom = (x) => { const n = nomDe(x.personne), p = n.split(' ')[0]; return l.some((y) => y !== x && nomDe(y.personne).split(' ')[0] === p) ? n : p; };
  // tampon : seulement pour qui doit de l'argent à quelqu'un d'autre que moi
  const avancable = (x, b) => x.personne !== MOI && !x.offert && nombre(x.paye) < b.lignes.find((y) => y.id === x.id).part && b.lignes.some((y) => y.personne !== MOI && y.paye > (y.offert ? 0 : y.part) + 0.0005);
  const coche = (x, i, quoi, icone, nom) => `<button type="button" class="gr-icone gr-icone-discrete fi-coche" data-${quoi}="${i}" aria-pressed="${!!x[quoi]}" aria-label="${nom}" title="${nom}">${svg(icone)}</button>`;
  const poche = f.querySelector('.fi-tri-compte'), bouton = f.querySelector('.fi-depensee'), nommerPoche = (nom) => { const o = poche.querySelector('option[hidden]'); if (o && o.textContent !== nom) o.textContent = nom; poche.querySelector('.ld-bouton')?.setAttribute('aria-label', nom); };
  bouton.onclick = () => { depensee = !depensee; suivre(); };
  const dessiner = () => {
    const seul = !!sorte || l.length < 2; f.querySelector('.fi-tri').classList.toggle('fi-tri-seul', seul); je.hidden = !!sorte; table.hidden = sorte && l.length < 2; qui.textContent = { emprunt: 'À qui je dois ?', pret: 'Qui me doit ?' }[sorte] ?? 'Qui a participé ?';
    f.querySelectorAll('[data-sorte]').forEach((c) => c.setAttribute('aria-pressed', c.dataset.sorte === sorte));
    table.innerHTML = `<div role="row" class="fi-tri-tete"><span role="columnheader">Qui</span><span role="columnheader">${sorte ? 'Montant' : 'Dépensé'}</span><span role="columnheader" class="fi-tri-p">Sa part</span><span role="columnheader" class="fi-tri-t">Tampon</span><span role="columnheader">Offrir</span></div>${l.map((x, i) => { const nom = echapper(nomDe(x.personne)), moi = x.personne === MOI; if (moi && (sorte || !la)) return ''; return `<div role="row" data-i="${i}"><span role="cell" class="fi-tri-nom">${moi ? '<b>Moi</b>' : sorte ? `<b>${echapper(prenom(x))}</b>` : `<button type="button" class="fi-present" data-present="${i}" aria-pressed="${participe(x)}" aria-label="${nom} participe" title="${nom} participe"><b>${echapper(prenom(x))}</b></button>`}${moi ? '' : `<button type="button" class="fi-sans" data-sans="${i}" aria-label="Retirer ${nom}" title="Retirer ${nom}">${svg('fermer')}</button>`}</span>
      <input data-paye inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${sorte ? 'Montant :' : 'Dépensé par'} ${nom}" value="${((n) => (n ? ecrire(n) : ''))(nombre(sorte ? x.somme : x.paye))}"><input data-part class="fi-tri-p" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Part de ${nom}" value="">${moi ? '<span class="fi-tri-t"></span><span></span>' : `<span class="fi-tri-t">${coche(x, i, 'tampon', 'tampon', `J’avance la part de ${nom}`)}</span><span>${coche(x, i, 'offert', 'cadeau', `J’offre sa part à ${nom}`)}</span>`}</div>`; }).join('')}<div role="row" class="fi-tri-total"${sorte && l.length < 3 ? ' hidden' : ''}><span role="cell">Total</span><b role="cell"></b><b role="cell" class="fi-tri-p"></b><span class="fi-tri-t"></span><span></span></div>`;
    suivre();
  };
  // à chaque chiffre écrit : les parts, les totaux, qui doit quoi, le compte et la catégorie
  const suivre = () => {
    const b = faire(), { lignes: p } = repartirParts(l); let tampons = false;
    table.querySelectorAll('[data-i]').forEach((li) => { const i = Number(li.dataset.i), c = li.querySelector('[data-part]'); if (!l[i]) return; if (document.activeElement !== c || !l[i].fixe) c.value = b.total || l[i].fixe ? ecrire(p[i].part) : ''; c.classList.toggle('fi-ecrite', !!l[i].fixe);
      const t = li.querySelector('[data-tampon]'), oui = !sorte && avancable(l[i], b); if (t) { t.hidden = !oui; if (!oui) { l[i].tampon = false; t.setAttribute('aria-pressed', 'false'); } tampons ||= oui; } });
    f.querySelector('.fi-tri').classList.toggle('fi-tri-avances', tampons); je.setAttribute('aria-pressed', la); table.querySelectorAll('[data-present]').forEach((c) => { const x = l[c.dataset.present]; if (!x) return; const oui = participe(x), o = table.querySelector(`[data-offert="${c.dataset.present}"]`); c.setAttribute('aria-pressed', oui); if (o) o.hidden = !oui; });
    f.querySelector('.fi-tri').classList.toggle('fi-tri-parts', !sorte && l.length > 1);
    const [a, z] = table.querySelectorAll('.fi-tri-total b'); a.textContent = `${ecrire(b.total)} €`; z.textContent = `${ecrire(b.total - b.ecart)} €`; z.toggleAttribute('data-faux', Math.abs(b.ecart) > 0.002);
    const html = b.gens.map(({ ligne, sens, montant }) => { const i = l.findIndex((x) => x.id === ligne.id), x = l[i], nom = echapper(nomDe(x.personne)), deja = x.rendu.e && !x.rendu.e.fini && x.rendu.e.rendu > 0 ? ` <small>${ecrire(x.rendu.e.rendu)} € déjà rendus</small>` : ''; return `<li data-sens="${sens}"><span>${sens === 'doit' ? `${nom} me doit` : `Je dois à ${nom}`}${deja}</span><b>${ecrire(montant)} €</b><button type="button" class="gr-icone gr-icone-discrete fi-coche" data-rendu="${i}" aria-pressed="${x.rendu.oui}" aria-label="Remboursé : ${nom}" title="Remboursé">${svg('coche')}</button></li>${x.rendu.oui ? `<li class="fi-rendu-plus" data-de="${i}"><div class="fi-dates"><label class="gr-champ">Rendu le<input name="rendule-${i}" type="date" value="${x.rendu.date}"></label>${reels.length > 1 ? champCompte(reels, x.rendu.sur, `rendusur-${i}`, 'Rendu sur') : ''}</div></li>` : ''}`; }).join('');
    if (dus.dataset.vu !== html) { dus.dataset.vu = html; dus.innerHTML = html; } dus.hidden = !html;
    bouton.hidden = sorte !== 'emprunt'; bouton.setAttribute('aria-pressed', depensee); f.querySelector('.fi-parts:has([name=offert])').hidden = recue() || sorte === 'pret'; poche.hidden = !sorte && !b.paye && !b.dois; nommerPoche(recue() ? 'Reçu sur' : b.paye || sorte === 'pret' ? 'Payé avec' : 'Déduit de'); montrerCategorie(f, b.mien > 0.0005 || (!b.total && !recue() && !pourA().length && !(l[0].fixe && !l[0].part)), !!v.categorie);
  };
  f.qui.addEventListener('change', () => { const p = f.qui.value; if (!p) return; if (!l.some((x) => x.personne === p)) l.push({ id: nouvelId(), personne: p, paye: 0, part: 0, fixe: false, somme: report, rendu: { oui: false, date: auj(), sur: '' } }); report = 0; regler(); f.qui.value = ''; dessiner(); });
  table.addEventListener('input', (e) => { e.stopPropagation(); const x = l[e.target.closest('[data-i]')?.dataset.i]; if (!x) return; if (sorte) { x.somme = nombre(e.target.value); regler(); suivre(); return; } if ('paye' in e.target.dataset) x.paye = nombre(e.target.value); else { x.fixe = !!e.target.value.trim(); x.part = nombre(e.target.value); } if (!x.fixe && 'part' in e.target.dataset) { const garde = e.target; suivre(); garde.value = ''; return; } suivre(); });
  table.addEventListener('focusout', () => suivre());
  table.addEventListener('click', (e) => { const sans = e.target.closest('[data-sans]'), t = e.target.closest('[data-tampon]'), o = e.target.closest('[data-offert]'); if (sans) { l.splice(Number(sans.dataset.sans), 1); regler(); dessiner(); return; }
    const x = l[(t ?? o)?.dataset[t ? 'tampon' : 'offert']]; if (!x) return; const quoi = t ? 'tampon' : 'offert'; x[quoi] = !x[quoi]; if (quoi === 'offert' && x.offert) x.tampon = false; (t ?? o).setAttribute('aria-pressed', x[quoi]); suivre(); });
  const basculer = (i) => { const x = l[i]; x.fixe = participe(x); x.part = 0; if (x.fixe) { x.offert = false; table.querySelector(`[data-offert="${i}"]`)?.setAttribute('aria-pressed', 'false'); } suivre(); };
  je.onclick = () => { la = !la; if (!la) paye = nombre(moi.paye); Object.assign(moi, { paye: la ? paye : 0, part: 0, fixe: !la }); dessiner(); };
  f.querySelectorAll('[data-sorte]').forEach((c) => { c.onclick = () => {
    const avant = sorte, { total, lignes } = repartirParts(l); sorte = avant === c.dataset.sorte ? '' : c.dataset.sorte; la = true;
    if (!sorte) { for (const x of l) Object.assign(x, { part: 0, fixe: false }); if (!total && report) { moi.paye = report; } report = 0; }   // le tableau entier, à parts égales
    else if (!avant) { const gens = eux(), payes = gens.reduce((t, x) => t + nombre(x.paye), 0); const part = (x) => lignes.find((y) => y.id === x.id).part, parts = gens.reduce((t, x) => t + part(x), 0); let reste = total;
      gens.forEach((x, i) => { x.somme = gens.length === 1 ? total : sorte === 'emprunt' ? (payes ? nombre(x.paye) : 0) : i === gens.length - 1 ? Math.round(reste * 1000) / 1000 : Math.round(total * (parts ? part(x) / parts : 1 / gens.length) * 1000) / 1000; reste -= x.somme; }); report = gens.length ? 0 : total; }
    regler(); dessiner(); }; });
  table.addEventListener('click', (e) => { const p = e.target.closest('[data-present]'); if (p) basculer(p.dataset.present); });
  dus.addEventListener('click', (e) => { const r = e.target.closest('[data-rendu]'); if (!r) return; const x = l[r.dataset.rendu]; x.rendu.oui = !x.rendu.oui; suivre(); });
  dus.addEventListener('change', (e) => { const x = l[e.target.closest('[data-de]')?.dataset.de]; if (!x) return; if (e.target.type === 'date') x.rendu.date = e.target.value || auj(); else x.rendu.sur = e.target.value; });
  dessiner(); montrerOrigine(f, svg, tout, d ?? v);
  offert = brancherPartage(f, { svg, gens, nom: 'offert', montants: false, parts: (v.pourA ?? []).map((personne) => ({ personne })), change: () => { if (offert) suivre(); } });
  brancherIntitule(f, { svg, cats, genre: 'pret', suivre: v.categorie && !vague(v) ? null : brancherCategorie(f, cats) }); if (v.categorie && !vague(v)) brancherCategorie(f, cats);
  brancherType(f, { svg, d, remplace, apres, etat: () => { const b = faire(); const offerts = b.lignes.filter((x) => x.offert && x.part > 0), k = b.total || 1, prete = b.emprunt;   // juste un emprunt : en Revenu, « À rendre » est coché, à la bonne personne (Pauline, 2 janvier 2027)
    return { depensee, sorte, aRendre: prete, ...(prete ? { personne: b.gens[0].ligne.personne } : {}), pourA: pourA().length ? pourA() : undefined, montant: b.total, offertA: [...new Set([...offerts.map((x) => x.personne), ...pourA()])], offertParts: offerts.length && !pourA().length && offerts.reduce((t, x) => t + x.part, 0) < b.total - 0.002 ? offerts.map((x) => ({ personne: x.personne, k: x.part / k })) : undefined, lignes: b.lignes.map(({ rendu, ...x }) => x), personnes: l.filter((x) => x.personne !== MOI).map((x) => x.personne) }; } });
  const empreinte = () => JSON.stringify([sorte, depensee, f.note.value.trim(), f.date.value, f.heure.value, f.detail.value.trim(), f.sur?.value, categorieChoisie(f), pourA(), l.map((x) => [x.personne, nombre(x.paye), x.fixe ? nombre(x.part) : null, !!x.tampon, !!x.offert, x.rendu.oui, x.rendu.oui && [x.rendu.date, x.rendu.sur]])]), depart = empreinte();
}
