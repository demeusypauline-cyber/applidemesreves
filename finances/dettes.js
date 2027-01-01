// Finances › Dettes, comme les « Loans » de Cashew mais par personne : ce que je dois, ce qu'on me doit, les remboursements. Les calculs sont dans comptes.js.
import { echapper, supprimerAnnulable, informer, annulable, preparerFenetre, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { champHeure, champCompte, choisirType, maintenant, caseType } from './argent.js';
import { champPartage, brancherPartage, champOffert, partsOffertes, lirePartsOffertes, offertsEcrits, enregistrerTransaction } from './partage.js';
import { choixCategorie, brancherCategorie, categorieChoisie, montrerCategorie, retenir, vague, FOURRE_TOUT } from './categories.js';
import { brancherIntitule } from './intitules.js';
import { champType, brancherType, finirType, base } from './types.js';
import { BITCOIN, ouvrirUnite, montantEcrit, partEcrite, dessinerAuCours } from './bitcoin.js';
import { nombre, reglementsPour } from './comptes.js';
import { champRendu, brancherRendu, etatDe, ecrireRendus, basculerRendu, supprimerDettes, avecRendus } from './rendu.js';
import { charger, euros, auj, montantEtDate, vide, erreurMontant, listeArticles } from './finances.js';

const jourCourt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) });
export const choixPersonne = (gens, choisie, titre) => `<label class="gr-champ">${titre}<select name="personne" data-recherche data-creer="contact"><option value=""></option>${[...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}"${g.id === choisie ? ' selected' : ''}>${echapper(g.nom)}</option>`).join('')}${choisie && !gens.some((g) => g.id === choisie) ? `<option value="${echapper(choisie)}" selected>${choisie.startsWith('nouveau:') ? echapper(choisie.slice(8)) : '?'}</option>` : ''}</select></label>`;
export async function personneChoisie(form) {   // un nom nouveau crée sa fiche dans Contacts
  const v = form.personne?.value ?? ''; if (!v.startsWith('nouveau:')) return v;
  return (await (await import('../relations/contacts.js')).contactDeNom(v.slice(8)))?.id ?? '';
}
const phrase = (net) => (net > 0 ? 'Me doit' : 'Je lui dois');

// Partagé : le montant est celui de toute la somme. Prêt : les autres me doivent leur part, la mienne est ma dépense (rangée à part, les prêts sont « avec » elle).
// Emprunt partagé : chaque nom montre sa propre part, « Moi » la mienne (Pauline, 1er janvier 2027) ; je dois la mienne, plus celles que je paie. partDe dit combien de fois ce que je dois tient dans la somme.
export async function ouvrirDette(svg, d, apres, plus = {}) {
  const tout = await charger(), { gens, cats, comptes, dettes, depenses, reglage } = tout; if (d?.avec) d = depenses.find((x) => x.id === d.avec) ?? d;
  if (d?.pour) d = dettes.find((x) => x.id === d.pour) ?? d;
  const achat = d?.nature === 'depense' ? d : null, liees = achat ? dettes.filter((x) => x.avec === d.id && x.personne && x.sens === 'doit').sort((x, y) => (x.cree ?? 0) - (y.cree ?? 0)) : d ? [d] : [];
  const v0 = d ?? plus, sens = achat ? 'doit' : v0.sens ?? 'dois', compte = sens === 'doit' || v0.compte !== false, pret = sens === 'doit', argent = !pret && !compte, etat = d && !achat && etatDe(tout, d.id), tenus = d && !achat ? dettes.filter((x) => x.pour === d.id) : [], etats = new Map(liees.map((x) => [x.personne, etatDe(tout, x.id)])); let partage, offert, finirRendu, autres;   // plus : ce qu'une phrase ou une page a déjà rempli
  const fois = nombre(d?.partDe) || 1, fiches = achat ? [achat, ...liees] : d ? [d] : [], somme = (de) => fiches.reduce((t, x) => t + nombre(de(x)), 0) * fois, verse = d ? Math.round(somme((x) => x.montant) * 1000) / 1000 : v0.montant, avant = fiches.length && somme((x) => x.btc) && fiches.every((x) => nombre(x.btc) || !nombre(x.montant)) ? { btc: somme((x) => x.btc), fige: somme((x) => x.fige ?? x.montant) } : null;
  // Un prêt n'est pas mon achat : des contacts, et une catégorie seulement si ma part dépasse 0 € (Pauline, 1er janvier 2027). Un emprunt est une de mes dépenses : tous ses détails, toujours.
  const puces = `<fieldset class="gr-groupe"><legend>C’est</legend><div class="gr-puces">${[['oui', 'Une dépense'], ['non', 'De l’argent prêté']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="compte" value="${v}"${(v === 'oui') === compte ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`, note = `<label class="gr-champ">Note<textarea name="detail" rows="2" autocomplete="off">${echapper(v0.detail ?? '')}</textarea></label>`;
  fenetre(svg, 'fi-dlg-dette', pret ? (d ? 'Prêt' : 'Nouveau prêt') : d ? 'Emprunt' : 'Nouvel emprunt', `${champType(svg, pret ? 'pret' : 'emprunt')}${montantEtDate(verse, v0.date)}${pret ? `${!d || comptes.length > 1 ? `<div class="fi-dates"><div class="gr-champ">Qui a dépensé ?<b class="fi-qui">Moi</b></div>${champCompte(comptes, v0.sur)}</div>` : ''}${champPartage('Qui a participé ?')}` : `${champPartage('Qui a dépensé ?')}<div class="fi-groupe"><div class="fi-parts-zone"></div></div>${argent ? champCompte(comptes, v0.sur) : ''}`}
    ${argent ? puces : ''}<div class="fi-si-compte">${champOffert()}${choixCategorie(svg, cats, v0.categorie || (argent ? FOURRE_TOUT : 'Manger'), v0.sous)}</div>${etat ? champRendu(svg, etat, comptes) : ''}${pret ? `${v0.detail ? note : ''}${listeArticles(d, reglage.masquer)}` : `${champHeure(v0, !!d)}${note}`}`, {
    intitule: v0.note ?? '', existant: !!d, apres, supprimer: () => supprimerDettes([...fiches, ...tenus], pret ? 'Prêt' : 'Emprunt', svg, apres),
    enregistrer: async (f) => {
      const refus = (texte) => { f.dataset.refus = '1'; informer(texte); return false; }, montant = nombre(f.montant.value), t = Date.now(); if (!(montant > 0)) return erreurMontant(f);
      if (partage.trop()) return refus('Les parts dépassent le montant');
      const groupe = aGroupe(), eux = groupe ? await autres.lire() : [], tampon = eux.filter((x) => x.rendu); if (groupe && autres.trop()) return refus('Les parts dépassent le montant'); if ((!pret || partage.partage()) && offert.trop()) return refus('Ce que j’offre dépasse ma part');
      const aPart = pret ? partage.partage() : partage.etat().partage, l = await partage.lire(!pret && aPart); if (!pret && aPart && l.length) { const n = duTotal(); if (!(n > 0.0005)) return refus('Il ne reste rien pour moi'); l.forEach((x, i) => { x.sienne = x.part; x.part = i < l.length - 1 ? Math.round(n / l.length * 1000) / 1000 : Math.round((n - l.slice(0, -1).reduce((s, y) => s + y.part, 0)) * 1000) / 1000; }); } if (!l.length) { if (!d || achat || d.personne) return refus('Choisis une personne'); l.push({ personne: '', part: montant }); }
      const depensee = !pret && (!argent || f.compte.value === 'oui'), note = f.note.value.trim(), detail = f.detail?.value.trim() ?? v0.detail ?? '', ecrit = montantEcrit(f, avant), du = l.reduce((s, x) => s + x.part, 0), choix = categorieChoisie(f); const offres = await lirePartsOffertes(offert, aOffrir()); let crees = [], rang = choix;
      if (pret && aPart) { crees = await enregistrerTransaction({ d: achat, neuve: achat ? null : base(plus.remplace), liees, total: montant, ecrit, parts: l, ...offres, choix, note, detail, date: f.date.value, ou: { heure: v0.heure || maintenant(), sur: f.sur?.value ?? v0.sur ?? '' } }); }
      else {
        const pareil = (x) => !achat && fois > 1 && aPart && l.length === 1 && Math.abs(x.part - montant / fois) < 0.011, k = (x, i) => (pareil(x) ? 1 / fois : aPart ? x.part / montant : l.length === 1 ? 1 : i === l.length - 1 && Math.abs(du - montant) < 0.002 ? 1 - l.slice(0, -1).reduce((s, y) => s + y.part / montant, 0) : x.part / montant);
        if (pret || (!depensee && !d?.categorie && vague(choix))) rang = { categorie: achat ? '' : d?.categorie ?? '', sous: achat ? '' : d?.sous ?? '' };
        for (const [i, x] of l.entries()) {   // une ligne par personne
          const o = (achat ? liees.find((y) => y.personne === x.personne) : i ? null : d) ?? { heure: maintenant(), ...(i || achat ? { id: nouvelId(), cree: t + i } : base(plus.remplace)), nature: 'dette' }; crees.push(o.id);
          await enregistrerObjet({ ...o, sens, ...partEcrite(ecrit, k(x, i), x.part), personne: x.personne, note, date: f.date.value, avec: undefined, pour: undefined, partDe: aPart ? (l.length > 1 ? x.sienne + x.part : montant) / x.part : undefined, detail,
            ...(groupe ? { nb: nb(), mien: Math.max(0, x.part - tampon.reduce((s, y) => s + y.part, 0)) / x.part, avecQui: eux.map((y) => ({ personne: y.personne, k: y.part / montant, tampon: !!y.rendu })) } : { nb: undefined, mien: undefined, avecQui: undefined }), ...(pret ? { sur: f.sur?.value ?? v0.sur ?? comptes[0]?.id ?? '' } : { ...offres, heure: f.heure.value, ...(f.sur ? { sur: f.sur.value } : {}) }), compte: depensee, ...rang, modifie: t });
        }
        // les personnes cochées : je paie leur part, elles me la doivent ; rien ne sort de mon compte pour ça
        for (const [i, x] of tampon.entries()) { const o = tenus.find((y) => y.personne === x.personne) ?? { id: nouvelId(), nature: 'dette', heure: maintenant(), cree: t + 10 + i }; await enregistrerObjet({ ...o, sens: 'doit', compte: false, categorie: '', sous: '', personne: x.personne, ...partEcrite(ecrit, x.part / montant, x.part), note, date: f.date.value, sur: '', pour: crees[0], modifie: t }); crees.push(o.id); }
        for (const x of await avecRendus(tenus.filter((y) => !crees.includes(y.id)))) await supprimerObjet(x.id);
        if (achat) { for (const x of await avecRendus(liees.filter((y) => !crees.includes(y.id)))) await supprimerObjet(x.id); await supprimerObjet(achat.id); }
      }
      // chaque part se marque remboursée ici ; une part rendue qui change de montant reste rendue
      if (achat) { const r = l.map((x) => ({ ...x, id: liees.find((y) => y.personne === x.personne)?.id, e: etats.get(x.personne) })), neuves = (await charger()).dettes, renduSur = (x) => f.elements['rendusur-' + x.personne]?.value ?? x.e?.sur; for (const x of r) x.id ??= neuves.find((y) => crees.includes(y.id) && y.personne === x.personne)?.id;
        const c = r.filter((x) => x.id && (!!x.rendu !== !!x.e?.fini || (x.rendu && Math.abs(x.part - x.e.total) > 0.0005) || (x.rendu && renduSur(x) !== x.e.sur))); if (c.length) await ecrireRendus(c.map((x) => ({ id: x.id, montant: x.rendu ? x.part : 0, tout: x.rendu, date: x.e?.fini ? x.e.date : auj(), sur: renduSur(x) ?? (x.e?.fini ? x.e.sur : f.sur?.value ?? '') }))); }
      await finirRendu?.(svg, apres); await finirType(svg, plus.remplace, apres, crees);
      if (v0.categorie && note && !v0.ticket && (depensee || (pret && aPart)) && (choix.categorie !== v0.categorie || choix.sous !== (v0.sous ?? ''))) await retenir([[note, `${choix.categorie}/${choix.sous}`]]);
    } });
  const f = document.querySelector('#fi-dlg-dette form'), detailler = () => { if (pret) f.querySelector('.fi-si-compte').hidden = !partage?.partage(); montrerCategorie(f, !offert?.rienPourMoi() && !(argent && f.compte.value !== 'oui'), !!v0.categorie); };   // tout offert, ou de l'argent prêté : ce n'est pas une dépense pour moi
  // ce que je peux offrir : ma part d'un prêt, ce que je dépense vraiment dans un emprunt
  const aOffrir = () => (!partage ? 0 : partage.etat().partage ? partage.mienne() : pret ? 0 : total());
  const sienne = () => { const eux = d.avecQui ?? [], part = Math.max(0, verse - nombre(d.montant) - eux.filter((x) => !x.tampon).reduce((t, x) => t + x.k * verse, 0)), egale = verse / (1 + eux.length + (part > 0.0005 ? 1 : 0)); return { part: Math.round(part * 1000) / 1000, fixe: part < 0.0005 || Math.abs(part - egale) > 0.002 }; };   // la part de la personne qui a payé : ce qui n'est ni à moi ni aux autres
  const depart = achat ? liees.map((x) => ({ personne: x.personne, part: x.montant, rendu: etats.get(x.personne)?.fini })) : d ? [d.partDe ? { personne: d.personne, ...sienne() } : { personne: d.personne, part: d.montant }].filter((x) => x.personne) : plus.parts?.length ? plus.parts : (v0.personnes ?? [v0.personne]).filter(Boolean).map((personne) => ({ personne, part: 0, fixe: false }));
  // Emprunt à plusieurs : une personne paie pour tous ceux que je nomme ; je lui dois ma part, plus celle des personnes que je coche. Une part écrite à la main reste ; le reste se partage également
  const total = () => nombre(f.montant.value), aGroupe = () => !pret && !!partage?.etat().partage && partage.personnes().length === 1, lesAutres = () => autres?.etat().parts ?? [], nb = () => 1 + lesAutres().length + (partage.absent() ? 0 : 1);
  const chacun = () => { const l = [...partage.etat().parts, ...lesAutres()], f = l.filter((x) => x.fixe); return Math.max(0, total() - f.reduce((t, x) => t + x.part, 0)) / (1 + l.length - f.length); }, avances = () => (aGroupe() ? lesAutres().filter((x) => x.rendu).reduce((t, x) => t + x.part, 0) : 0), duTotal = () => partage.mienne() + avances();
  const suivre = () => { if (pret || !partage) return; if (autres && partage.personnes().length === 1) { if (lesAutres().length) partage.ouvrir(); else partage.fermerAbsent(); } groupe.classList.toggle('fi-sans-autres', partage.personnes().length !== 1); if (aGroupe() && autres) { autres.refaire(); partage.refaire(); } offert?.refaire(); };
  // « Qui a participé ? » : la personne qui a payé, les autres, puis moi
  const groupe = f.querySelector('.fi-groupe'); let zones; if (groupe) { groupe.innerHTML = champPartage('Qui a participé ?', 'avec'); const cadre = groupe.firstElementChild, l = cadre.querySelector('ul'), ul = () => Object.assign(document.createElement('ul'), { className: 'fi-parts-liste fi-zone' }), bouton = document.createElement('div'); zones = { parts: ul(), moi: ul(), bouton }; l.before(zones.parts); l.after(zones.moi, bouton); }
  partage = brancherPartage(f, { svg, gens, moi: 'choix', zones, absent: depart.length === 1 && !!d?.avecQui?.length && !(depart[0].part > 0.0005), autres: () => (autres ? lesAutres().length : d?.avecQui?.length ?? 0), auto: () => (aGroupe() ? chacun() : null), retrait: () => (aGroupe() ? lesAutres().reduce((s, x) => s + x.part, 0) : 0), enPlus: () => (avances() > 0.0005 ? ['Je dois en tout', duTotal()] : null), partage: !!(achat || d?.partDe || (!d && plus.partage)), rendre: !!achat, parts: depart, change: () => { detailler(); suivre(); if (partage) { arrivees(); offert?.refaire(); } } }); detailler(); f.addEventListener('input', detailler);
  if (!pret) { const depuis = d ? (d.avecQui ?? []).map((x) => ({ personne: x.personne, part: x.k * verse, rendu: x.tampon, fixe: Math.abs(x.k * verse - verse / (1 + d.avecQui.length + (depart[0]?.part > 0.0005 ? 1 : 0))) > 0.002 })) : plus.avecQui ?? []; autres = brancherPartage(f, { svg, gens, nom: 'avec', moi: false, toujours: true, auto: chacun, rendre: true, cocher: (n) => `Je paie pour ${n}`, coche: 'Je paie sa part', parts: depuis, change: suivre }); f.addEventListener('input', suivre); suivre(); }
  // une part rendue peut arriver sur un autre portefeuille que celui qui a payé (Pauline, 1er janvier 2027) : chaque personne cochée a son « rendu sur »
  const reels = comptes.filter((c) => c.id !== BITCOIN), arrivees = () => { if (!achat || reels.length < 2) return; let zone = f.querySelector('.fi-arrivees'); if (!zone) { zone = document.createElement('div'); zone.className = 'fi-arrivees'; f.partage.closest('.fi-parts').append(zone); }
    const l = partage.etat().parts.filter((x) => x.rendu && !x.personne.startsWith('nouveau:')), cles = l.map((x) => x.personne).join(); if (zone.dataset.cles === cles) return; const choisis = Object.fromEntries([...zone.querySelectorAll('select')].map((s) => [s.name, s.value])); zone.dataset.cles = cles; zone.hidden = !l.length;
    zone.innerHTML = l.map((x) => { const nom = 'rendusur-' + x.personne, e = etats.get(x.personne); return champCompte(reels, choisis[nom] ?? (e?.fini ? e.sur : f.sur?.value), nom, `${echapper(gens.find((g) => g.id === x.personne)?.nom ?? '?')} m’a rendu sur`); }).join(''); };
  arrivees();
  // changer de type garde le partage : chacun garde sa part, seul change celui qui a payé
  const vers = () => { const e = partage.etat(); if (pret && e.partage && e.parts.length > 1) { const [un, ...suite] = e.parts, k = total() / (e.parts.length + 1), libre = (x) => ({ personne: x.personne, part: x.part, fixe: Math.abs(x.part - k) > 0.002 }); return { partage: true, parts: [libre(un)], nb: e.parts.length + 1, avecQui: suite.map(libre) }; }
    if (aGroupe() && lesAutres().length) { return { partage: true, parts: [...e.parts, ...lesAutres()].map(({ personne, part, fixe }) => ({ personne, part, fixe })), nb: undefined, avecQui: undefined }; } return { ...e, nb: undefined, avecQui: undefined }; };
  if (etat) finirRendu = brancherRendu(f, etat, { du: () => (!pret && partage.etat().partage ? duTotal() / Math.max(1, partage.personnes().length) : partage.part(0)), qui: () => partage.personnes()[0] });
  ouvrirUnite(f, !(etat?.rendu || [...etats.values()].some((e) => e?.rendu > 0)) && avant?.btc); brancherType(f, { svg, d, remplace: plus.remplace, apres, gens: () => partage.personnes(), etat: () => vers(), offerts: () => offertsEcrits(offert, aOffrir()) });
  offert = brancherPartage(f, { svg, gens, nom: 'offert', moi: 'choix', base: aOffrir, ...partsOffertes(d ? v0 : { ...v0, montant: aOffrir() }), change: () => detailler() }); detailler();
  brancherIntitule(f, { svg, cats, genre: pret ? 'pret' : 'depense', suivre: v0.categorie && !vague(v0) ? null : brancherCategorie(f, cats) }); if (v0.categorie && !vague(v0)) brancherCategorie(f, cats);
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
  fenetre(svg, 'fi-dlg-reglement', 'Remboursement', `${champType(svg, 'reglement')}${montantEtDate(r.montant, r.date)}${choixPersonne(gens, r.personne, 'Avec')}${champCompte(comptes, r.sur || undefined)}`, { intitule: r.note === 'Remboursement' ? '' : r.note ?? '', existant: true, apres, supprimer: () => supprimerAnnulable(r, 'Remboursement', svg),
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
