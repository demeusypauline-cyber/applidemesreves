// Sphère Finances : budget du mois, dépenses, abonnements, épargne. Saisie manuelle, aucune connexion bancaire.
// Natures (rangées avec les objets de la garde-robe ; chiffrées avant l'envoi vers Drive, jamais dans la recherche) :
//   « depense » {montant, categorie, sous, date, note, ticket, articles} · « enveloppe » {id « env-<catégorie> » ou « env-<catégorie>/<sous> », categorie, sous, prevu} · « abonnement », « dette », « reglement » : voir comptes.js · « finance-categories » : voir categories.js
//   « revenu » {montant, note, date} : argent reçu en plus du revenu mensuel · « epargne » {nom, objectif, verse, date (facultative)} · « finance-reglage » {id « finance-reglage », revenu, masquer}
import { brancherIntitule, suivreIntitule, devineur } from './intitules.js';
import { echapper, supprimerAnnulable, informer, annulable, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { droite } from '../sante/statistiques.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { montrerOrigine, suivreOrigine, origineDe, enTransaction } from './origine.js';
import { achatsDesSpheres, ventesDesSpheres, toutesLesDepenses, sansAbonnements } from './liens.js';
import { nombre, echeances, prochaineEcheance, aLaDate, maPart, coutMensuel, debutDe, plusJours, depensesDesAbonnements, dettesDesAbonnements, depensesDesDettes, aVenir, soldes, sortiDe, fluxDuMois, mouvements, soldesParCompte, repartir, neuve } from './comptes.js';
import { ouvrirDette, ouvrirReglement, rembourser, choixPersonne, personneChoisie } from './dettes.js';
import { ouvrirTricount } from './tricount.js';
import { bilan, deplierTout, MOI } from './tableau.js';
import { brute, champRendu, brancherRendu, etatDe, supprimerDettes, avecRendus } from './rendu.js';
import { champPartage, brancherPartage, champOffert, lireOfferts, partOfferte, offerteEnPartie } from './partage.js';
import { heureEtCompte, lireHeureEtCompte, champCompte, demanderCompte, rangeeComptes, brancherComptes, ouvrirMouvement, signe, choisirType, caseType, caseCadeau, casePret, textesLigne, typeDe } from './argent.js';
import { champType, brancherType, finirType, base } from './types.js';
import { rechercheArgent } from './recherche.js';
import { compteBitcoin, BITCOIN, auCours, suitLeCours, dessinerAuCours, ouvrirUnite, montantEcrit, suivreCours, changerTextes, dernierCours } from './bitcoin.js';
import { brancherSelection } from './selection.js';
import { lireCategories, choixCategorie, brancherCategorie, categorieChoisie, montrerCategorie, ouvrirCategories, retenir, plat, couper, pastille, vague, GENS } from './categories.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const auj = () => iso(new Date());
export const erreurMontant = (f) => { const c = f.querySelector('.fi-btc:not([hidden])') ?? f.montant; c.setCustomValidity('Montant à saisir'); f.reportValidity(); c.setCustomValidity(''); return false; };

// ---------- calculs (purs : testés avec un jeu inventé) ----------
export const euros = (n, masque = false) => masque ? '••••' : (Math.round(n * 1000) / 1000).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 3 });
export const duMois = (depenses, mois) => depenses.filter((d) => (d.date ?? '').startsWith(mois));
export const totalDepenses = (liste) => liste.reduce((t, d) => t + nombre(d.montant), 0);
// Abonnements du mois (déjà prélevés ou à venir) : ils ne se saisissent pas aussi en dépense.
export { prochaineEcheance, coutMensuel } from './comptes.js';
export const abonnementsDuMois = (abonnements, date) => abonnements.flatMap((a) => echeances(a, `${date.slice(0, 7)}-01`, `${date.slice(0, 7)}-31`).filter((d) => !a.sautes?.includes(d)).map((d) => aLaDate(a, d)));
export const resteAVivre = (revenu, depenses, abonnements, date) => nombre(revenu) - totalDepenses(duMois(depenses, date.slice(0, 7))) - abonnementsDuMois(abonnements, date).reduce((t, a) => t + maPart(a), 0);

// Un budget d'une ancienne catégorie suit dans la nouvelle ; celui que je refixe l'emporte
export function rangerBudgets(liste, cats) {
  const m = new Map(), cle = (e) => `${e.categorie}/${e.sous ?? ''}`; for (const e of liste) { const x = cats.ranger(e); if (x === e) m.set(cle(e), e); }
  const propres = new Set(m.keys()); for (const e of liste) { const x = cats.ranger(e), k = cle(x); if (x !== e && !propres.has(k)) m.set(k, { ...x, prevu: nombre(m.get(k)?.prevu) + nombre(e.prevu) }); }
  return [...m.values()];
}
// Une ancienne dépense « Gens › X » : sa vraie catégorie est celle du même intitulé ailleurs, sinon celle que le mot veut dire, sinon « Autres achats »
async function placerGens(brutes, cats) {
  const l = brutes.map(cats.ranger); if (!brutes.some((x) => x.categorie === GENS)) return l;
  const { comprendre } = await import('./phrase.js'), ailleurs = new Map(); brutes.forEach((x, i) => { if (x.categorie !== GENS && x.note) ailleurs.set(plat(x.note), l[i]); });
  return l.map((x, i) => { if (brutes[i].categorie !== GENS || !x.note || x.categorie !== 'Autres achats') return x; const y = ailleurs.get(plat(x.note)) ?? comprendre(x.note, { cats, auj: auj() }); return y.categorie ? { ...x, categorie: y.categorie, sous: y.sous ?? '' } : x; });
}
// Tout ce que montrent les écrans : mes dépenses (saisies, dettes, abonnements prélevés, achats des autres sphères), les dettes personne par personne, le reste à vivre
export async function charger() {
  const tous = auCours(deplierTout((await tousLesObjets()).filter((o) => !o.supprime))), par = (n) => tous.filter((o) => o.nature === n), date = auj(), mois = date.slice(0, 7), cats = lireCategories(tous);
  // les achats et les ventes des autres sphères. Un achat que j'ai validé a sa transaction (« achatDe ») : elle prend son prix et son jour, et il n'est plus lu à part
  const listeAchats = achatsDesSpheres(tous).map(cats.ranger), achats = new Map(listeAchats.map((x) => [x.achatDe, x])), ventesSpheres = new Map(ventesDesSpheres(tous).map((x) => [x.venteDe, x])), paires = new Map(), reliees = tous.filter((o) => (o.achatDe || o.venteDe) && !o.tri), deja = new Set(reliees.flatMap((o) => [o.achatDe, o.venteDe]).filter(Boolean)), seule = (k, id) => reliees.filter((o) => o[k] === id).length === 1;
  const suivre = (o) => { const k = o.nature === 'revenu' ? 'venteDe' : 'achatDe', x = !o.tri && !nombre(o.btc) && o[k] && (k === 'venteDe' ? ventesSpheres : achats).get(o[k]); return x && seule(k, o[k]) ? { ...o, montant: x.montant, date: x.date } : o; };
  const depenses = (await placerGens(par('depense'), cats)).map(suivre), abonnements = par('abonnement').map(cats.ranger), dettes = par('dette').map((d) => (d.sens === 'doit' ? { ...d, categorie: '', sous: '' } : !d.categorie && d.compte === false ? d : cats.ranger(d))), reglements = par('reglement'), contacts = par('contact'), revenus = par('revenu').map((r) => suivre(r.categorie ? cats.ranger(r) : r)), offerts = par('offert'), virements = par('virement'), corrections = par('correction'), comptes = par('compte-argent').sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
  const tricounts = par('tricount').map((t) => (t.categorie ? cats.ranger(t) : t));
  const ventes = [...ventesSpheres.values()].filter((v) => { if (deja.has(v.venteDe)) return false; const r = revenus.find((r) => !r.venteDe && Math.abs(nombre(r.montant) - v.montant) < 0.005 && Math.abs(new Date(r.date) - new Date(v.date)) <= 3 * 864e5); if (r) paires.set(r.id, v); return !r; });   // une vente que j'ai aussi notée en revenu ne compte qu'une fois
  const reglage = tous.find((o) => o.id === 'finance-reglage') ?? { id: 'finance-reglage', nature: 'finance-reglage', revenu: 0, masquer: false };
  const toutesDettes = [...dettes, ...dettesDesAbonnements(abonnements, date)], abos = depensesDesAbonnements(abonnements, date), saisies = sansAbonnements([...depenses, ...depensesDesDettes(dettes)], abos);
  const toutes = [...toutesLesDepenses(saisies, listeAchats.filter((x) => !deja.has(x.achatDe)), paires), ...abos];
  const reste = nombre(reglage.revenu) + totalDepenses(duMois(ventes, mois)) + totalDepenses(duMois(revenus, mois)) - totalDepenses(duMois(toutes, mois)) - aVenir(abonnements, date) + fluxDuMois(toutesDettes, reglements, mois);
  const gardees = new Set(saisies.map((s) => s.id)), mouvs = mouvements({ depenses: depenses.filter((d) => gardees.has(d.id)), revenus, dettes, reglements, abonnements, virements, corrections, tricounts }, date);
  // Un prêt est de l'argent sorti : rien ne dit qu'on me le rendra. Il ne revient que le jour où on me rembourse.
  const prets = toutesDettes.filter((d) => d.sens === 'doit' && sortiDe(d) > 0).map((d) => ({ date: d.date, montant: nombre(d.montant) * sortiDe(d), avec: d.avec ?? (d.auto ? `abo-${d.abo}-${d.date}` : null) })), rendus = reglements.filter((r) => r.sens === 'doit').map((r) => [r, sortiDe(dettes.find((d) => d.id === r.dette))]).filter(([, k]) => k > 0).map(([r, k]) => (k === 1 ? r : { ...r, montant: nombre(r.montant) * k }));
  // ce que chaque remboursement a éteint ; finies : les prêts et emprunts entièrement rendus
  const { reste: aRendre, rendus: partsRendues } = repartir(toutesDettes, reglements), finies = new Set(toutesDettes.filter((d) => !(aRendre.get(d.id) > 0.0005) && (nombre(d.montant) || reglements.some((r) => r.dette === d.id))).map((d) => d.id));
  const bitcoin = compteBitcoin(tous, mouvs, date), soldesComptes = soldesParCompte(mouvs).set(BITCOIN, bitcoin.valeur);
  if (comptes.length) comptes.push(bitcoin);   // toujours en dernier : le compte proposé d'office reste la banque
  return { achats, ventesSpheres, paires, tricounts, enBitcoins: tous.some(suitLeCours), dues: toutesDettes, partsRendues, finies, bitcoin, offerts, virements, corrections, comptes, mouvements: mouvs, soldesComptes, depenses, toutes, prets, sorties: [...toutes, ...prets], rendus, ventes, revenus, abonnements, dettes, reglements, contacts, reglage, reste, cats, gens: contacts.map((c) => ({ id: c.id, nom: [c.prenom, c.nom].filter(Boolean).join(' ') || c.surnom || '?' })), soldes: soldes(toutesDettes, reglements), enveloppes: rangerBudgets(par('enveloppe'), cats), epargnes: par('epargne') };
}

export const champMontant = (v, nom = 'Montant') => `<label class="gr-champ">${nom}<input name="montant" required inputmode="decimal" autocomplete="off" value="${v ? echapper(String(v).replace('.', ',')) : ''}"></label>`;
export const montantEtDate = (v, date) => `<div class="fi-dates"><div class="fi-montant">${champMontant(v)}<button type="button" class="fi-unite" data-unite aria-label="Écrire en bitcoins" title="Écrire en bitcoins">€</button></div><label class="gr-champ">Date<input name="date" type="date" required value="${date ?? auj()}"></label></div>`;
export const vide = (svg, texte, bouton) => `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${texte}</span></button></div>`;

// ---------- Budget ----------
export async function afficherBudget(conteneur, svg) {
  let vu = auj().slice(0, 7);   // le mois affiché
  // vivre : sans revenu mensuel, un « reste à vivre » serait faux (toujours négatif) ; mes comptes sont dessous, on montre ce que j'ai dépensé
  const dessiner = async () => {
    const tout = await charger(), { sorties: depenses, prets, rendus, ventes, revenus, enveloppes, reglage, reste, cats, soldes: gens } = tout, courant = auj().slice(0, 7), mois = vu, m = reglage.masquer, vivre = mois === courant && (nombre(reglage.revenu) > 0 || !tout.comptes.length), vendu = totalDepenses(duMois(ventes, mois)), recu = totalDepenses(duMois(revenus, mois)) + totalDepenses(duMois(rendus, mois)), prete = totalDepenses(duMois(prets, mois));   // les achats et les ventes des autres sphères comptent aussi
    // une catégorie ne compte que ce que je dépense pour moi ; ce que j'offre a sa propre ligne (Pauline, 1er janvier 2027)
    const toutDuMois = duMois(tout.toutes, mois), offerte = (d) => nombre(d.montant) * partOfferte(d), offert = toutDuMois.reduce((t, d) => t + offerte(d), 0), duMoisListe = toutDuMois.map((d) => (partOfferte(d) ? { ...d, montant: nombre(d.montant) - offerte(d) } : d)).filter((d) => nombre(d.montant) > 0.0005);
    const sorti = totalDepenses(duMois(depenses, mois)), dois = gens.reduce((t, p) => t + Math.max(0, -p.net), 0), doit = gens.reduce((t, p) => t + Math.max(0, p.net), 0);
    const cles = [...new Set([...cats.liste.map((c) => c.cle), ...duMoisListe.map((d) => d.categorie || 'Autres achats')])];
    const lignes = cles.map((c) => {
      const prevu = nombre(enveloppes.find((e) => e.categorie === c && !e.sous)?.prevu), dep = totalDepenses(duMoisListe.filter((d) => (d.categorie || 'Autres achats') === c));
      if (!prevu && !dep) return '';
      const p = prevu ? Math.min(100, Math.round((dep / prevu) * 100)) : 100;
      return `<li><button type="button" class="fi-env" data-env="${echapper(c)}"><span class="fi-env-t">${pastille(svg, cats, c)}<b>${echapper(cats.nom(c))}</b><small>${euros(dep, m)}${prevu ? ' / ' + euros(prevu, m) : ''}</small></span>${prevu ? `<span class="fi-piste"><span class="fi-rempli${dep > prevu ? ' fi-depasse' : ''}" style="inline-size:${p}%"></span></span>` : ''}</button></li>`;
    }).join('') + (offert > 0.0005 ? `<li><a class="fi-env" id="fi-offert" href="#/finances/depenses/cherche:offert"><span class="fi-env-t">${caseCadeau(svg)}<b>Offert</b><small>${euros(offert, m)}</small></span></a></li>` : '') + (prete ? `<li><a class="fi-env" href="#/finances/dettes"><span class="fi-env-t">${casePret(svg)}<b>Prêts</b><small>${euros(prete, m)}</small></span></a></li>` : '');
    const mois6 = totauxParMois(depenses, courant), maxi = Math.max(...mois6.map((x) => x.total)), L = 300, H = 110, bas = 20;
    const pts = mois6.map((x, i) => [20 + i * (L - 40) / (mois6.length - 1), H - bas - (maxi ? (x.total / maxi) * (H - bas - 14) : 0)]);
    const nomMois = (k) => new Date(k + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'short' });
    const courbe = m || mois6.filter((x) => x.total > 0).length < 2 ? '' : `<section class="fi-courbe"><svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Dépenses des six derniers mois">${droite(pts, L, H, 'sa-l1', H - bas)}${mois6.map((x, i) => `<text class="sa-axe" x="${pts[i][0].toFixed(1)}" y="${H - 4}">${nomMois(x.mois)}</text>`).join('')}</svg></section>`;
    const autres = [...new Set(depenses.map((d) => (d.date ?? '').slice(0, 7)))].filter((k) => k.length === 7 && k < courant).sort();   // les mois d'avant où j'ai dépensé
    conteneur.innerHTML = `<div class="gr fi">${autres.length ? `<div class="fi-mois"><button type="button" class="gr-icone gr-icone-discrete" data-mois="-1" aria-label="Mois précédent"${mois > autres[0] ? '' : ' disabled'}>${svg('monter')}</button><h2>${new Date(mois + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2><button type="button" class="gr-icone gr-icone-discrete" data-mois="1" aria-label="Mois suivant"${mois < courant ? '' : ' disabled'}>${svg('monter')}</button></div>` : ''}
      <section class="fi-reste"><p>${vivre ? 'Reste à vivre' : 'Dépensé'}</p><b class="${vivre && reste < 0 ? 'fi-negatif' : ''}">${euros(vivre ? reste : sorti, m)}</b>${recu ? `<small>+ ${euros(recu, m)} reçus</small>` : ''}${vendu ? `<small><a href="#/garde-robe/vente">+ ${euros(vendu, m)} de ventes</a></small>` : ''}${mois === courant && (dois || doit) ? `<small><a href="#/finances/dettes">${[dois && `<span data-ton="mal">Je dois ${euros(dois, m)}</span>`, doit && `<span data-ton="bien">On me doit ${euros(doit, m)}</span>`].filter(Boolean).join(' · ')}</a></small>` : ''}
      <div class="fi-outils"><button type="button" class="gr-icone gr-icone-discrete" id="fi-cats" aria-label="Mes catégories" title="Mes catégories">${svg('tag')}</button><button type="button" class="gr-icone gr-icone-discrete" id="fi-revenu" aria-label="Mon revenu mensuel">${svg('crayon')}</button><button type="button" class="gr-icone gr-icone-discrete" id="fi-masquer" aria-pressed="${m}" aria-label="Masquer les montants">${svg('filtre')}</button></div></section>
      ${rangeeComptes(svg, tout)}${courbe}
      <ul class="fi-liste" id="fi-env">${lignes || ''}</ul>${lignes ? '' : `<div class="gr-vide"><button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>${depenses.length ? "Ajouter une dépense" : "Ma première dépense"}</span></button></div>`}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-plus" id="fi-budget" aria-label="Fixer un budget">${svg('plus')}</button></div></div>`;
    conteneur.querySelectorAll('[data-mois]').forEach((b) => { b.onclick = () => { const d = new Date(vu + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + Number(b.dataset.mois)); vu = d.toISOString().slice(0, 7); dessiner(); }; });
    // Une catégorie : son budget, puis chaque sous-catégorie avec ce que j'ai dépensé et le sien
    const ouvrirEnv = (c, neuf) => {
      const prevu = (s) => enveloppes.find((e) => e.categorie === c && (e.sous || '') === s)?.prevu || '', la = duMoisListe.filter((d) => (d.categorie || 'Autres achats') === c), total = (s) => totalDepenses(la.filter((d) => (d.sous || '') === s));
      const sous = [...new Set([...(cats.liste.find((x) => x.cle === c)?.sous.map((x) => x.cle) ?? []), ...la.map((d) => d.sous || '').filter(Boolean)])].sort((a, z) => total(z) - total(a));
      fenetre(svg, 'fi-dlg-env', neuf ? 'Budget du mois' : echapper(cats.nom(c)), `${neuf ? `<label class="gr-champ">Catégorie<select name="categorie" data-liste>${cats.liste.map((x) => `<option value="${echapper(x.cle)}"${x.cle === c ? ' selected' : ''}>${echapper(x.nom)}</option>`).join('')}</select></label>` : ''}
        <label class="gr-champ">Prévu par mois<input name="montant" inputmode="decimal" autocomplete="off" value="${prevu('')}"></label>
        <ul class="fi-sous-budget">${sous.map((s) => { const p = nombre(prevu(s)), d = total(s); return `<li><span>${echapper(cats.nomSous(c, s))}</span><b>${euros(d, m)}</b><input data-sous="${echapper(s)}" inputmode="decimal" autocomplete="off" aria-label="Budget ${echapper(cats.nomSous(c, s))}" placeholder="Budget" value="${prevu(s)}">${p ? `<i class="fi-piste"><i class="fi-rempli${d > p ? ' fi-depasse' : ''}" style="inline-size:${Math.min(100, Math.round(d / p * 100))}%"></i></i>` : ''}</li>`; }).join('')}</ul>
        ${neuf || !la.length ? '' : `<ul class="fi-liste">${[...la].sort((x, y) => y.date.localeCompare(x.date)).map((d) => `<li class="fi-ligne"><span>${echapper(d.note || cats.nom(c))}<small>${new Date(d.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}${d.sous ? ' · ' + echapper(cats.nomSous(c, d.sous)) : ''}</small></span><b>${euros(nombre(d.montant), m)}</b></li>`).join('')}</ul>`}`, {
        apres: dessiner, enregistrer: async (f) => { const cat = neuf ? f.categorie.value : c, t = Date.now();
          for (const [s, v] of [['', f.montant.value], ...[...f.querySelectorAll('[data-sous]')].map((x) => [x.dataset.sous, x.value])]) { const avant = enveloppes.find((e) => e.categorie === cat && (e.sous || '') === s); if (nombre(v) === nombre(avant?.prevu)) continue;
            await enregistrerObjet({ id: 'env-' + cat + (s ? '/' + s : ''), nature: 'enveloppe', categorie: cat, sous: s, prevu: nombre(v), cree: avant?.cree ?? t, modifie: t }); } } });
      if (neuf) document.querySelector('#fi-dlg-env [name=categorie]').onchange = (e) => { document.getElementById('fi-dlg-env').close(); ouvrirEnv(e.target.value, true); };
    };
    brancherComptes(conteneur, svg, tout, dessiner);
    conteneur.querySelector('#fi-cats').onclick = () => ouvrirCategories(svg, dessiner);
    conteneur.querySelector('#fi-budget').onclick = () => ouvrirEnv(cats.liste[0]?.cle ?? 'Manger', true);
    conteneur.querySelectorAll('[data-env]').forEach((b) => { b.onclick = () => ouvrirEnv(b.dataset.env); });
    conteneur.querySelector('#fi-masquer').onclick = async () => { await enregistrerObjet({ ...reglage, masquer: !m, modifie: Date.now() }); dessiner(); };
    conteneur.querySelector('#fi-revenu').onclick = () => fenetre(svg, 'fi-dlg-revenu', 'Revenu du mois', champMontant(reglage.revenu || '', 'Revenu mensuel'), { apres: dessiner, enregistrer: async (f) => { await enregistrerObjet({ ...reglage, revenu: nombre(f.montant.value), modifie: Date.now() }); } });
  };
  await dessinerAuCours(conteneur, dessiner); suivreSynchro(conteneur, dessiner);
}

// ---------- Transactions : tout ce qui entre, sort ou change de compte ----------
// Un remboursement n'a pas sa ligne : son prêt ou son emprunt la porte. Ne restent seuls que ceux dont la dette n'est notée nulle part.
const seuls = ({ reglements, dues, partsRendues }) => { const la = new Set(dues.map((d) => d.id)); return reglements.filter((r) => !la.has(r.dette) && nombre(r.montant) - partsRendues.filter((x) => x.id === r.id).reduce((t, x) => t + x.montant, 0) > 0.0005); };
// Dans un portefeuille : le prêt déjà listé suffit ; un emprunt qui n'a bougé ce compte qu'au remboursement s'y montre une fois
export function lignesDuCompte(donnees, sur) {
  const l = donnees.mouvements.filter((x) => x.sur === sur), libres = new Set(seuls(donnees).map((r) => r.id)), la = new Map(l.filter((x) => x.genre !== 'reglement').map((x) => [x.id, x])), r = [];
  for (const x of l) { if (x.genre !== 'reglement' || libres.has(x.id)) { r.push(x); continue; }
    for (const p of donnees.partsRendues.filter((y) => y.id === x.id)) { const d = p.dette; if (la.has(d.id) || la.has(d.avec)) continue; const n = { ...x, id: d.tri ?? d.id, ...(d.tri ? { tri: d.tri, rendue: true } : {}), genre: 'dette', sens: d.sens, note: d.note || (d.sens === 'doit' ? 'Prêt' : 'Emprunt'), categorie: d.categorie, sous: d.sous, personne: d.personne, montant: (d.sens === 'doit' ? 1 : -1) * p.montant, ...(d.auto ? { lie: true, lien: 'finances/abonnements' } : {}) }; const deja = r.find((y) => y.id === n.id); if (deja) deja.montant += n.montant; else r.push(n); } }
  return r;
}
// Ce qui bouge sans être une dépense ni un revenu : virements (une seule ligne), soldes corrigés, prêts et argent emprunté
export function horsDepenses(donnees) {
  const { mouvements: mouvs, dettes, toutes, tricounts } = donnees, reglements = seuls(donnees);
  const vues = new Set(toutes.map((d) => d.id)), signer = (x, plus) => (plus ? 1 : -1) * nombre(x.montant);
  return [...mouvs.filter((x) => (x.genre === 'virement' && x.montant < 0) || x.genre === 'correction'), ...reglements.map((r) => ({ ...r, genre: 'reglement', montant: signer(r, r.sens === 'doit'), note: r.note || 'Remboursement' })),
    ...tricounts.filter((t) => !vues.has(t.id)).map((t) => ({ ...t, tri: t.id, genre: 'depense', montant: ((b) => (b.recu ? nombre(t.montant) : -b.paye))(bilan(t)) })),   // rien pour moi : de l'argent prêté, ou seulement avancé
    ...dettes.filter((d) => !d.tri && !vues.has(d.avec) && !vues.has(d.pour) && !vues.has(d.id)).map((d) => ({ ...d, genre: 'dette', montant: signer(d, d.sens !== 'doit'), note: d.note || (d.sens === 'doit' ? 'Prêt' : 'Emprunt') }))].map((x) => ({ ...x, mouvement: true }));
}
// ---------- Les fenêtres Revenu et Dépense ----------
// De qui vient l'argent : « recuDe » (des contacts) ; avant le 31 décembre 2026, une personne ou un simple nom
export const recuDe = (r) => r?.recuDe ?? r?.personnes ?? [r?.personne || (r?.qui && 'nouveau:' + r.qui)].filter(Boolean);
// À rendre (Pauline, 1er janvier 2027) : de l'argent qu'on m'a prêté entre comme un revenu, mais je le dois. Il ne compte ni en revenu ni en dépense.
export async function ouvrirRevenu(svg, r, apres, { lu, ou, remplace } = {}) {
  const tout = await charger(), { comptes, cats, gens } = tout, v = r ?? lu, prete = r?.nature === 'dette', etat = prete && etatDe(tout, r.id), deQui = prete ? [] : recuDe(v), preteur = prete ? r.personne : v?.aRendre ? v.personne || v.personnes?.[0] : deQui[0]; let de, finirRendu;
  fenetre(svg, 'fi-dlg-recu', r ? 'Revenu' : 'Nouveau revenu', `${champType(svg, 'revenu')}${montantEtDate(v?.montant, v?.date)}${heureEtCompte(comptes, { ...ou, ...v }, !!r)}<label class="gr-puce fi-arendre"><input type="checkbox" name="arendre"${prete || v?.aRendre ? ' checked' : ''}><span>${svg('annuler')}À rendre</span></label>
    <div class="fi-preteur">${choixPersonne(gens, preteur, 'À qui ?')}${etat ? champRendu(svg, etat, comptes) : ''}</div><div class="fi-donneurs">${champPartage('De', 'recu')}</div>${choixCategorie(svg, cats, v?.categorie || 'Revenu', v?.sous, true)}<label class="gr-champ">Note<textarea name="detail" rows="2" autocomplete="off">${echapper(v?.detail ?? '')}</textarea></label>`, { intitule: ['Prêt', 'Emprunt'].includes(v?.note) ? '' : v?.note ?? '', existant: !!r, apres, supprimer: () => (prete ? supprimerDettes([r], 'Argent reçu', svg, apres) : brute(r).then((o) => supprimerAnnulable(o, 'Argent reçu', svg))),
    enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0)) return erreurMontant(f);
      const rendre = f.arendre.checked, commun = { ...(r ?? { ...base(remplace), nature: 'revenu', ...origineDe(f.dataset) }), ...montantEcrit(f, r), note: f.note.value.trim(), ...lireHeureEtCompte(f), detail: f.detail.value.trim(), date: f.date.value, modifie: Date.now() };
      if (rendre) { if (!f.personne.value && (!prete || r.personne)) { f.dataset.refus = '1'; informer('Dis à qui tu dois rendre cet argent'); return false; } const personne = await personneChoisie(f); await enregistrerObjet({ ...commun, nature: 'dette', sens: 'dois', compte: false, personne, recuDe: undefined, qui: undefined, ...categorieChoisie(f) }); await finirRendu?.(svg, apres); }
      else { const avant = prete ? await avecRendus([r]) : []; await enregistrerObjet({ ...commun, nature: 'revenu', ...categorieChoisie(f), sens: undefined, compte: undefined, personne: undefined, qui: undefined, recuDe: await lireOfferts(de) });
        for (const x of avant) if (x.nature === 'reglement') await supprimerObjet(x.id); if (avant.length) annulable('Plus à rendre', svg, async () => { for (const x of avant) await enregistrerObjet({ ...x, modifie: Date.now() }); apres(); }, 5000); }
      if (!rendre) await suivreOrigine(tout, f.dataset, { montant, date: f.date.value }); await finirType(svg, remplace, apres); } });
  const f = document.querySelector('#fi-dlg-recu form'), suivre = brancherCategorie(f, cats); brancherIntitule(f, { svg, cats, genre: 'revenu', suivre: v && !vague(v) ? null : suivre });
  de = brancherPartage(f, { svg, gens, nom: 'recu', montants: false, parts: (deQui.length || !prete || !r.personne ? deQui : [r.personne]).map((personne) => ({ personne })) });
  montrerOrigine(f, svg, tout, r ?? v); if (etat) finirRendu = brancherRendu(f, etat);
  const voir = () => { const oui = f.arendre.checked; f.querySelector('.fi-preteur').hidden = !oui; f.querySelector('.fi-donneurs').hidden = oui; }; f.arendre.addEventListener('change', voir); voir();
  ouvrirUnite(f, !(etat?.rendu > 0) && r?.btc); f.type.dataset.revenu = '1'; brancherType(f, { svg, d: r, remplace, apres, gens: () => (f.arendre.checked ? [f.personne.value] : de.personnes()) });
}
// lu : ce qu'une phrase a déjà rempli ; ou : le compte filtré ; remplace : la transaction qui change de type
export const listeArticles = (d, m) => (d?.articles?.length ? `<ul class="fi-articles">${d.articles.map((a) => `<li><span>${echapper(a.nom)}</span><b>${euros(nombre(a.prix), m)}</b></li>`).join('')}</ul>` : '');
export async function ouvrirDepense(svg, d, apres, { lu, ou, remplace } = {}) {
  const tout = await charger(), { comptes, cats, gens, dettes, reglage } = tout, m = reglage.masquer;
  if (d && (d.tri || offerteEnPartie(d) || dettes.some((x) => x.avec === d.id && x.sens === 'doit'))) return ouvrirDette(svg, d, apres);   // partagée : c'est un tricount
  const v = d ?? lu, pour = v?.pourA ?? (offerteEnPartie(v ?? {}) ? [] : v?.offertA ?? []), offertes = async () => { const offertA = await lireOfferts(offert); return { offertA, offertParts: offertA.join() === (d?.offertA ?? []).join() ? d?.offertParts : undefined }; }; let offert; const detailler = () => { if (offert) montrerCategorie(document.querySelector('#fi-dlg-dep form'), !offert.personnes().length, !!v?.categorie); };
  fenetre(svg, 'fi-dlg-dep', d ? 'Dépense' : 'Nouvelle dépense', `${champType(svg, 'depense')}${montantEtDate(v?.montant, v?.date)}${heureEtCompte(comptes, { ...ou, ...v }, !!d)}${champOffert()}${choixCategorie(svg, cats, v?.categorie ?? 'Manger', v?.sous)}<label class="gr-champ">Note<textarea name="detail" rows="2" autocomplete="off">${echapper(v?.detail ?? '')}</textarea></label>
  ${listeArticles(d, m)}`, {
  intitule: v?.note ?? '', existant: !!d, apres,
  enregistrer: async (f) => { const total = nombre(f.montant.value); if (!(total > 0)) return erreurMontant(f); const choix = categorieChoisie(f), note = f.note.value.trim();
    await enregistrerObjet({ ...(d ?? { ...base(remplace), nature: 'depense', ...origineDe(f.dataset) }), ...montantEcrit(f, d), ...(await offertes()), ...choix, note, detail: f.detail.value.trim(), date: f.date.value, ...lireHeureEtCompte(f), modifie: Date.now() }); await suivreOrigine(tout, f.dataset, { montant: total, date: f.date.value }); await finirType(svg, remplace, apres);
    if (v && note && !v.ticket && (choix.categorie !== v.categorie || choix.sous !== (v.sous ?? ''))) await retenir([[note, `${choix.categorie}/${choix.sous}`]]); },
  supprimer: () => brute(d).then((o) => supprimerAnnulable(o, 'Dépense', svg)) });
  const form = document.querySelector('#fi-dlg-dep form'), suivre = brancherCategorie(form, cats); montrerOrigine(form, svg, tout, d ?? v);
  offert = brancherPartage(form, { svg, gens, nom: 'offert', montants: false, parts: pour.map((personne) => ({ personne })), change: detailler }); detailler(); ouvrirUnite(form, d?.btc);   // tout est offert, ou rien : une dépense ne se partage pas
  brancherIntitule(form, { svg, cats, genre: 'depense', suivre: v && !vague(v) ? null : suivre });
  brancherType(form, { svg, d, remplace, apres, offerts: () => ({ offertA: offert.personnes(), offertParts: undefined }) });
}
export async function afficherDepenses(conteneur, svg) {
  let montres = 40; const adresse = (() => { try { return decodeURIComponent(location.hash.split('/')[3] ?? ''); } catch { return ''; } })();   // jours affichés ; la suite arrive en faisant défiler. adresse : un seul compte (#/finances/depenses/<compte>) ou une recherche (#/finances/depenses/cherche:<mots>)
  let ecrit = '', ecriture = false, cherche = adresse.startsWith('cherche:') ? adresse.slice(8) : ''; const filtre = cherche ? '' : adresse.replace(/^cherche:/, '');   // la barre de recherche est toujours là ; le crayon la remplace par la phrase à écrire
  let vues; const marquer = brancherSelection(conteneur, svg, () => ({ donnees: vues, euros, redessiner: dessiner }));
  let tour = 0, suivi = false, guet; const dessiner = async (surPlace) => {   // surPlace : le cours a changé, seuls les montants se remplacent
    const n0 = surPlace === true ? tour : ++tour, prix = dernierCours()?.prix, donnees = await charger(); if (surPlace === true && n0 !== tour) return; vues = donnees; const { depenses, toutes, revenus, reglage, cats, gens, dettes, comptes } = donnees, compte = filtre && [...comptes, donnees.bitcoin].find((c) => c.id === filtre), surFiltre = compte && comptes.length ? { sur: compte.id } : {}, m = reglage.masquer, qui = (id) => gens.find((g) => g.id === id)?.nom;
    const tri = (compte ? lignesDuCompte(donnees, compte.id).map((x) => ({ ...x, mouvement: true })) : [...toutes, ...[...revenus, ...donnees.ventes].map((r) => ({ ...r, recu: true })), ...horsDepenses(donnees)]).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.heure ?? '').localeCompare(a.heure ?? '') || (b.cree ?? 0) - (a.cree ?? 0));
    const trajets = new Map(donnees.virements.map((v) => [v.id, [v.de, v.vers]])), aide = { cats, qui, ici: compte?.id, nomCompte: (id) => [...comptes, donnees.bitcoin].find((c) => c.id === id)?.nom };
    // une ligne : l'icône et la flèche du type, l'intitulé, la sous-catégorie, le montant ; le reste se lit dans la fenêtre
    const avance = (x) => (x.mouvement || x.recu ? 0 : totalDepenses(donnees.prets.filter((y) => y.avec && y.avec === x.id)));   // la part des autres : la ligne montre ce qui est vraiment sorti
    // partagée : ce qu'on me doit en bleu + ma part en rouge, au lieu du total (Pauline, 1er janvier 2027)
    const du = (x) => (x.recu || (x.mouvement && !['depense', 'abonnement'].includes(x.genre)) ? 0 : totalDepenses(donnees.prets.filter((y) => y.avec && y.avec === x.id)));
    // ce que j'en offre, puis ma part : les deux en rouge, car c'est moi qui ai tout dépensé
    const pourQui = new Map([...depenses, ...dettes].filter((d) => d.offertA?.length).map((d) => [d.id, d.offertA]));   // tout est offert : le nom du contact prend la place de la catégorie (Pauline, 2 janvier 2027)
    const offertes = new Map([...depenses, ...dettes].filter(partOfferte).map((d) => [d.id, partOfferte(d)]));
    const tris = new Map(donnees.tricounts.map((t) => [t.id, { ...bilan(t), vieux: !neuve(t), k: t.fige ? nombre(t.montant) / nombre(t.fige) : 1, eux: t.lignes.map((l) => l.personne).filter((x) => x !== MOI) }]));
    const chercheur = rechercheArgent(donnees, { ...aide, avance, trajets });
    // remboursé : une coche devant le montant ; une dépense partagée l'est quand toutes les parts sont rendues
    const rendu = (x) => (x.tri ? ((l) => l.length > 0 && l.every((y) => donnees.finies.has(y.id)))(dettes.filter((y) => y.tri === x.tri)) : donnees.finies.has(x.id)) || ((l) => l.length > 0 && l.every((y) => donnees.finies.has(y.id)))(dues.get(x.id) ?? []), dues = new Map(); for (const y of donnees.dues) { const k = y.avec ?? (y.auto ? `abo-${y.abo}-${y.date}` : null); if (k && y.sens === 'doit') dues.set(k, [...(dues.get(k) ?? []), y]); }
    // arrivée toute seule de ma banque et pas encore pointée : le logo banque devant le montant ; je le touche, elle est validée (Pauline, 1er janvier 2027)
    const aPointer = new Set([...donnees.tricounts, ...depenses, ...revenus, ...dettes, ...donnees.virements].filter((o) => /^banque-/.test(o.id) && !o.pointe).map((o) => o.id));
    const ligne = (d) => {
      const x = { ...d, avance: avance(d) };
      const offerte = offertes.get(x.id) > 0.999, prete = !x.rendue && ((tris.get(x.tri)?.depense === 0 && !tris.get(x.tri).recu) || (x.mouvement && x.genre === 'dette' && (x.sens ? x.sens === 'doit' : x.montant < 0)));   // ce que j'offre ou que je prête n'a pas de catégorie (Pauline, 1er janvier 2027)
      // un tricount où quelqu'un a tout payé pour moi n'est qu'un emprunt ; où j'ai tout payé pour les autres, qu'un prêt : le logo le dit (Pauline, 2 janvier 2027)
      const tt = tris.get(x.tri), emprunte = !x.rendue && (tt?.recu > 0 || !x.mouvement && !offerte && !prete && (tt ? tt.dois > 0.0005 && !(tt.du > 0.0005) && !(tt.paye > 0.0005) && Math.abs(tt.total - tt.dois) < 0.002 : !!x.dette && !x.avance && ((o) => o && o.sens === 'dois' && !o.partDe && !o.avecQui?.length && !dettes.some((y) => y.pour === o.id))(dettes.find((y) => y.id === x.id))));
      const genre = typeDe(x), [titre, petit] = textesLigne({ ...x, sansCategorie: prete || offerte || tt?.recu > 0, pourQui: offerte && !prete ? pourQui.get(x.id) : null, ...(prete || offerte || tt?.recu > 0 ? { categorie: '' } : {}), trajet: trajets.get(x.id), avecEux: tris.get(x.tri)?.eux }, aide), sous = (cherche && chercheur.extrait(d, cherche)) || petit, n = x.mouvement ? x.montant : nombre(x.montant) + x.avance, lien = x.lie ? (x.cible ? '' : x.lien) : { abonnement: 'finances/abonnements' }[x.mouvement && x.genre];
      const pour = x.dette ? totalDepenses(dettes.filter((y) => y.pour === x.id)) : 0;   // un emprunt partagé où je dois aussi la part de quelqu'un : il me la doit
      // un tricount : ce qu'on me doit, ce que j'offre, ce que je dépense ; dans un portefeuille, seulement ce qui en est sorti
      const t = x.rendue ? null : tris.get(x.tri), sorti = t?.vieux && compte ? Math.min(1, Math.max(0, t.paye - t.avance) / (t.depense || 1)) : 1;
      const deux = t ? (compte && t.vieux ? t.avance : t.du) * t.k : du(x) + pour, reste = t ? t.depense * sorti * t.k : Math.abs(n) + pour - deux, offre = t ? t.offert * sorti * t.k : x.recu || (x.mouvement && x.genre !== 'depense') ? 0 : reste * (offertes.get(x.id) ?? 0), mien = t?.recu ? t.recu * t.k : reste - offre, sommes = [deux > 0.0005 && `<i class="fi-du" title="On me doit">${euros(deux)}</i>`, offre > 0.0005 && `<i class="fi-mien" title="Offert">${svg('cadeau')}${euros(offre)}</i>`, mien > 0.0005 && (emprunte ? `<i class="fi-emprunte" title="Emprunté">${euros(mien)}</i>` : `<i class="fi-mien" title="Ma part">${euros(mien)}</i>`)].filter(Boolean), partagee = !m && sommes.length > (t || emprunte ? 0 : 1);
      const montant = `${rendu(x) ? `<i class="fi-fait" role="img" aria-label="Remboursé" title="Remboursé">${svg('coche')}</i>` : ''}${partagee ? sommes.map((t, i) => (i ? `<span>+ ${t}</span>` : t)).join('') : x.mouvement || x.recu ? signe(n, m) : euros(n, m)}`, detail = partagee ? ' class="fi-detail"' : '', pointer = aPointer.has(x.id), dedans = `${caseType(svg, cats, { ...x, offerte, prete, emprunte })}<span>${echapper(titre)}${sous ? `<small>${echapper(sous)}</small>` : ''}</span>${pointer ? '<i class="fi-place"></i>' : ''}<b${detail}>${montant}</b>`, cle = x.tri ? 'tri' : x.recu ? 'revenu' : x.mouvement ? { depense: 'dep', revenu: 'revenu', dette: 'dette', reglement: 'reglement' }[x.genre] ?? 'mouvement' : x.dette ? 'dette' : 'dep';
      const classe = `class="fi-ligne${x.recu || (x.mouvement && n > 0) ? ' fi-entree' : n && (!x.mouvement || n < 0) && !['virement', 'correction'].includes(genre) ? ' fi-sortie' : ''}" data-genre="${genre}"`; return `<li>${lien ? `<a ${classe} href="#/${lien}">${dedans}</a>` : `<button type="button" ${classe} data-${cle}="${x.id}">${dedans}</button>`}${pointer ? `<div class="fi-pointer"><button type="button" data-pointer="${x.id}" aria-label="Valider ${echapper(titre)}" title="Valider">${svg('banque')}</button><b aria-hidden="true"${detail}>${montant}</b></div>` : ''}</li>`; };
    // la liste seule se redessine pendant que je cherche : le clavier reste ouvert
    let trouvees = [], jours = []; const liste = () => { trouvees = cherche ? tri.filter((d) => chercheur.trouve(d, cherche)) : tri; jours = [...new Set(trouvees.map((d) => d.date))]; return trouvees.length ? jours.slice(0, montres).map((j) => `<section class="fi-jour"><h2>${((t) => t[0].toUpperCase() + t.slice(1))(new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(j.slice(0, 4) === auj().slice(0, 4) ? {} : { year: 'numeric' }) }))}${cherche ? '' : `<small>${compte ? signe(trouvees.filter((d) => d.date === j).reduce((t, d) => t + d.montant, 0), m) : ((l, recu) => (recu ? ((n) => (n > 0 ? signe(n, m) : euros(-n, m)))(recu - totalDepenses(l)) : l.length ? euros(totalDepenses(l), m) : ''))(donnees.sorties.filter((d) => d.date === j), totalDepenses(dettes.filter((d) => d.sens === 'dois' && d.compte === false && d.date === j)))}</small>`}</h2><ul class="fi-liste">${trouvees.filter((d) => d.date === j).map(ligne).join('')}</ul></section>`).join('') + (jours.length > montres ? '<div id="fi-suite"></div>' : '') : cherche ? `<div class="gr-vide" role="status">${svg('recherche')}<span class="sr">Aucun résultat</span></div>` : vide(svg, 'Ma première transaction'); };
    const ajouter = () => choisirType(svg, ['depense', 'revenu', 'tricount'], (t) => ({ depense: ouvrirDepense, revenu: ouvrirRevenu, tricount: ouvrirTricount })[t](svg, null, dessiner, { ou: surFiltre }));
    const brancherLignes = () => {
      const affichees = jours.slice(0, montres).flatMap((j) => trouvees.filter((d) => d.date === j));
      marquer(affichees.map((d, i) => ({ cle: String(d.id ?? `${d.lien}-${d.date}-${i}`), montant: d.mouvement ? nombre(d.montant) : d.recu ? nombre(d.montant) : -nombre(d.montant) - avance(d) })));
      const suite = conteneur.querySelector('#fi-suite'); guet?.disconnect(); if (suite) (guet = new IntersectionObserver((e, o) => { if (!e.some((x) => x.isIntersecting)) return; o.disconnect(); montres += 40; if (suite.isConnected) relister(); }, { rootMargin: '600px' })).observe(suite);
      conteneur.querySelectorAll('[data-mouvement]').forEach((b) => { b.onclick = () => ouvrirMouvement(svg, donnees, b.dataset.mouvement, compte?.id, dessiner); });
      conteneur.querySelectorAll('[data-revenu]').forEach((b) => { b.onclick = () => { const v = donnees.ventes.find((r) => r.id === b.dataset.revenu); ouvrirRevenu(svg, v ? null : revenus.find((r) => r.id === b.dataset.revenu), dessiner, v && { lu: enTransaction(v, gens), ou: surFiltre }); }; });
      conteneur.querySelectorAll('[data-reglement]').forEach((b) => { b.onclick = () => ouvrirReglement(svg, donnees.reglements.find((r) => r.id === b.dataset.reglement), dessiner); });
      conteneur.querySelectorAll('[data-tri]').forEach((b) => { b.onclick = () => ouvrirTricount(svg, donnees.tricounts.find((t) => t.id === b.dataset.tri), dessiner); });
      conteneur.querySelectorAll('[data-dette]').forEach((b) => { b.onclick = () => ouvrirDette(svg, dettes.find((d) => d.id === b.dataset.dette), dessiner); });
      conteneur.querySelectorAll('[data-pointer]').forEach((b) => { b.onclick = async () => { b.disabled = true; const plus = await (await import('./banque.js')).pointerBanque(b.dataset.pointer);
        for (const l of Object.values(donnees)) if (Array.isArray(l)) for (const o of l) if (o?.id === b.dataset.pointer) Object.assign(o, plus);   // la fenêtre s'ouvre sur ces fiches-là et les réenregistre en se fermant
        const li = b.closest('li'); li?.querySelector('.fi-place')?.remove(); b.closest('.fi-pointer').remove(); }; });
      conteneur.querySelectorAll('[data-dep]').forEach((b) => { b.onclick = () => { const a = toutes.find((x) => x.id === b.dataset.dep && x.cible); ouvrirDepense(svg, a ? null : depenses.find((d) => d.id === b.dataset.dep), dessiner, a && { lu: enTransaction(a, gens), ou: surFiltre }); }; });
      conteneur.querySelectorAll('[data-ajouter]').forEach((b) => { b.onclick = ajouter; });
    };
    const html = `<div class="gr fi"><div class="fi-entrees fi-chercher"${ecriture ? ' hidden' : ''}><label class="gr-recherche">${svg('recherche')}<input type="search" id="fi-cherche" aria-label="Rechercher une transaction" placeholder="Rechercher" autocomplete="off" enterkeyhint="search" value="${echapper(cherche)}"></label><button type="button" class="gr-icone gr-icone-discrete" id="fi-chercher-fin" aria-label="Effacer la recherche"${cherche ? '' : ' hidden'}>${svg('fermer')}</button><button type="button" class="gr-rond" id="fi-crayon" aria-label="Écrire une transaction" title="Écrire une transaction">${svg('crayon')}</button><label data-camera="galerie" class="gr-rond" aria-label="Scanner un ticket de caisse" title="Scanner un ticket de caisse">${svg('scanner')}<input type="file" accept="image/*" id="fi-ticket" hidden></label><label class="gr-rond" aria-label="Importer un relevé de banque ou une sauvegarde Cashew" title="Importer un relevé de banque ou une sauvegarde Cashew">${svg('importer')}<input type="file" id="fi-releve" hidden></label></div><form class="fi-entrees" id="fi-phrase"${ecriture ? '' : ' hidden'} autocomplete="off"><input name="phrase" enterkeyhint="done" aria-label="Écrire une transaction" placeholder="Écrire une transaction" value="${echapper(ecrit)}"><button type="submit" class="gr-rond" id="fi-ecrire" aria-label="Valider" title="Valider"${ecrit ? '' : ' hidden'}>${svg('coche')}</button><button type="button" class="gr-icone gr-icone-discrete" id="fi-phrase-fin" aria-label="Fermer">${svg('fermer')}</button></form>${compte ? `<div class="fi-filtre"><a class="gr-pilule" href="#/finances/depenses" aria-label="Voir tous les comptes">${svg(compte.icone ?? 'portefeuille')}<span>${echapper(compte.nom)}</span>${svg('fermer')}</a><b>${euros(donnees.soldesComptes.get(compte.id) ?? 0, m)}</b></div>` : ''}<div id="fi-jours">${liste()}</div>
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter une transaction">${svg('plus')}</button></div>`;
    const relister = () => { conteneur.querySelector('#fi-jours').innerHTML = liste(); brancherLignes(); };
    if (surPlace === true) { const t = document.createElement('template'); t.innerHTML = html; for (const s of ['.fi-filtre', '#fi-jours']) if (changerTextes(conteneur.querySelector(s), t.content.querySelector(s)) && s === '#fi-jours') brancherLignes(); return; }
    conteneur.innerHTML = html;
    if (donnees.enBitcoins && !suivi) { suivi = true; let vu = prix; suivreCours({ get isConnected() { return conteneur.isConnected && !!conteneur.querySelector('#fi-jours'); } }, (c) => { if (!c || c.prix === vu) return; vu = c.prix; dessiner(true); }); }
    brancherLignes(); conteneur.querySelector('#fi-ajouter').onclick = ajouter;
    const champ = conteneur.querySelector('#fi-cherche'), effacer = conteneur.querySelector('#fi-chercher-fin'); champ.oninput = () => { cherche = champ.value.trim(); effacer.hidden = !champ.value; montres = 40; relister(); }; champ.onkeydown = (e) => { if (e.key === 'Enter') champ.blur(); };
    effacer.onclick = () => { cherche = ''; montres = 40; if (adresse.startsWith('cherche:')) history.replaceState(history.state, '', '#/finances/depenses'); dessiner(); };
    // le ✓ apparaît dès que j'écris (sur un téléphone, rien ne disait comment valider) ; le texte reste tant que la fenêtre n'est pas ouverte
    const phrase = conteneur.querySelector('#fi-phrase'), suivre = () => { ecrit = phrase.phrase.value; phrase.querySelector('#fi-ecrire').hidden = !ecrit.trim(); }; phrase.phrase.oninput = suivre;
    const ouvrirPhrase = (oui) => { ecriture = oui; phrase.hidden = !oui; champ.closest('.fi-chercher').hidden = oui; if (oui) phrase.phrase.focus(); }, fermerPhrase = () => { phrase.phrase.value = ''; suivre(); ouvrirPhrase(false); };
    conteneur.querySelector('#fi-crayon').onclick = () => ouvrirPhrase(true); conteneur.querySelector('#fi-phrase-fin').onclick = fermerPhrase; phrase.onkeydown = (e) => { if (e.key === 'Escape') fermerPhrase(); };
    phrase.onsubmit = async (ev) => { ev.preventDefault(); try { await comprise(phrase.phrase); } catch (e) { console.error(e); informer('Je n’ai pas pu lire cette phrase : passe par le +'); } };
    const comprise = async (champ) => {
      const texte = champ.value.trim(); if (!texte) return champ.focus();
      const lu = (await import('./phrase.js')).comprendre(texte, { gens, cats, auj: auj() });
      if (['depense', 'dette', 'revenu'].includes(lu.type)) Object.assign(lu, devineur(await tousLesObjets(), lu.type === 'revenu' ? 'revenu' : 'depense', cats)(lu.note));   // rangé comme mes autres titres
      champ.blur(); fermerPhrase();
      if (lu.type === 'revenu') return ouvrirRevenu(svg, null, dessiner, { lu, ou: surFiltre }); if (lu.type === 'depense') return ouvrirDepense(svg, null, dessiner, { lu, ou: surFiltre }); if (lu.type === 'dette') return ouvrirDette(svg, null, dessiner, { ...surFiltre, ...lu }); if (lu.type === 'offert') return (await import('../relations/offerts.js')).ouvrirOffert(svg, null, gens, () => { dessiner(); informer('Noté dans tes cadeaux'); }, lu);
      const p = (await charger()).soldes.find((x) => x.personne === lu.personne); if (!p?.net || (p.net > 0) !== (lu.sens === 'doit')) return informer('Rien à rembourser avec cette personne'); rembourser(svg, p, dessiner, lu);
    };
    conteneur.querySelector('#fi-ticket').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) (await import('./ticket.js')).scannerTicket(svg, f, dessiner); };
    conteneur.querySelector('#fi-releve').onchange = async (ev) => {
      const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
      if (/^SQLite format 3/.test(await f.slice(0, 16).text())) return (await import('./cashew.js')).ouvrirImport(svg, f, dessiner);   // une sauvegarde de Cashew
      const c = await import('./csv.js'), lues = c.lireReleve(await c.lireFichier(f)), neuves = c.nouvellesDepenses(lues, toutes);
      if (!neuves.length) return informer(lues.length ? 'Tout est déjà là' : 'Aucune dépense lue dans ce fichier');
      const sur = await demanderCompte(svg, comptes, 'Dépenses de'); if (sur === null) return;
      const t = Date.now(), fiches = neuves.map((d) => { const [categorie, sous] = couper(cats.deviner(cats.regles[plat(d.note)] ?? d.categorie + '/')); return { ...d, categorie, sous }; }).map((d, i) => ({ ...d, id: nouvelId(), nature: 'depense', sur, cree: t + i, modifie: t }));
      for (const d of fiches.slice(1)) await enregistrerObjet(d); await enregistrerObjet(fiches[0]); await dessiner();
      annulable(`${fiches.length} dépense${fiches.length > 1 ? 's' : ''} ajoutée${fiches.length > 1 ? 's' : ''}`, svg, async () => { for (const d of fiches) await supprimerObjet(d.id); dessiner(); });
    };
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}

// ---------- Abonnements ----------
const UNITES = [['jour', 'jour', 'jours'], ['semaine', 'semaine', 'semaines'], ['mois', 'mois', 'mois'], ['an', 'an', 'ans']];
const rythme = (a) => { const n = Math.max(1, Math.round(nombre(a.tous)) || 1), u = UNITES.find(([k]) => k === a.periodicite) ?? UNITES[2]; return n > 1 ? `tous les ${n} ${u[2]}` : u[0] === 'mois' ? '' : `par ${u[1]}`; };
export async function afficherAbonnements(conteneur, svg) {
  const dessiner = async () => {
    const { abonnements, reglage, cats, gens, comptes } = await charger(), m = reglage.masquer, date = auj();
    const tous = abonnements.map((a) => ({ a, e: prochaineEcheance(a, date) })).sort((x, y) => (x.e ?? '9').localeCompare(y.e ?? '9')), actifs = tous.filter((x) => x.e);
    const mensuel = actifs.reduce((t, { a }) => t + coutMensuel(a), 0);
    const jMoins = (e) => Math.round((new Date(e + 'T12:00:00') - new Date(date + 'T12:00:00')) / 864e5), nomDe = (a) => (a.paye !== 'autre' && a.parts?.length ? a.parts.map((x) => x.personne) : [a.personne]).map((id) => gens.find((g) => g.id === id)?.nom).filter(Boolean).join(', ');
    conteneur.innerHTML = `<div class="gr fi">${abonnements.length ? `<section class="fi-reste"><p>Par mois</p><b>${euros(mensuel, m)}</b><small>${euros(mensuel * 12, m)} par an</small></section>
      <ul class="fi-liste">${tous.map(({ a, e }) => `<li><button type="button" class="fi-ligne${e ? '' : ' fi-solde-fait'}" data-abo="${a.id}">${e ? pastille(svg, cats, a.categorie || 'Autres achats', a.sous) : svg('coche')}<span>${echapper(a.nom)}<small>${echapper([e ? new Date(e + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Terminé', a.personne && nomDe(a) && (a.paye === 'autre' ? `payé par ${nomDe(a)}` : `avec ${nomDe(a)}`)].filter(Boolean).join(' · '))}</small></span>${e && jMoins(e) <= 3 ? `<i class="fi-pastille">J-${jMoins(e)}</i>` : ''}<b>${euros(maPart(a), m)}${rythme(a) ? `<small>${rythme(a)}</small>` : ''}</b></button></li>`).join('')}</ul>` : vide(svg, 'Mon premier abonnement')}
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter un abonnement">${svg('plus')}</button></div>`;
    const ouvrir = (a) => { let partage; const anciennes = a?.parts ?? (a?.personne ? [{ personne: a.personne, part: a.paye === 'autre' ? Math.max(0, nombre(a.montant) - maPart(a)) : nombre(a.part) }] : []);   // un ancien abonnement n'a qu'une personne
      const debut = a ? a.debut || echeances(a, debutDe(a, date), plusJours(date, 800))[0] : date, suivante = a && prochaineEcheance({ ...a, sautes: [] }, date);
      fenetre(svg, 'fi-dlg-abo', a ? 'Abonnement' : 'Nouvel abonnement', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(a?.nom ?? '')}"></label>${champMontant(a?.montant)}
      <fieldset class="gr-groupe"><legend>Tous les</legend><div class="fi-rythme"><input name="tous" type="number" min="1" max="99" required aria-label="Nombre" value="${a?.tous ?? 1}"><div class="gr-puces">${UNITES.map(([v, , t]) => `<label class="gr-puce"><input type="radio" name="periodicite" value="${v}"${(a?.periodicite ?? 'mois') === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></div></fieldset>
      <div class="fi-dates"><label class="gr-champ">Premier paiement<input name="debut" type="date" required value="${debut}"></label><label class="gr-champ">Fin<input name="fin" type="date" value="${a?.fin ?? ''}"></label></div>
      ${suivante ? `<div class="gr-puces"><label class="gr-puce"><input type="checkbox" name="sauter"${a.sautes?.includes(suivante) ? ' checked' : ''}><span>Sauter le ${new Date(suivante + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span></label></div>` : ''}
      ${choixCategorie(svg, cats, a?.categorie || (a ? 'Autres achats' : 'Dépenses fixes'), a?.sous)}${champCompte(comptes, a ? a.sur : undefined)}${champPartage('Partagé avec')}
      <div class="fi-partage"><fieldset class="gr-groupe"><legend>Qui paie</legend><div class="gr-puces">${[['moi', 'Moi'], ['autre', 'L’autre personne']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="paye" value="${v}"${(a?.paye ?? 'moi') === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset></div>`, {
      existant: !!a, apres: dessiner,
      enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0)) return erreurMontant(f); if (!f.nom.value.trim()) return false;
        if (partage.trop()) { f.dataset.refus = '1'; informer('Les parts dépassent le montant'); return false; }
        const parts = await partage.lire(true), personne = parts[0]?.personne ?? '', paye = f.paye.value, desAutres = parts.reduce((t, x) => t + x.part, 0), part = !personne ? 0 : Math.round((paye === 'autre' ? montant - desAutres : desAutres) * 1000) / 1000,   // part : la mienne si quelqu'un d'autre paie, sinon celle des autres
           { jour, mois, ...garde } = a ?? { id: nouvelId(), nature: 'abonnement', cree: Date.now() };
        const n = { ...garde, nom: f.nom.value.trim(), montant, tous: Math.max(1, Math.round(nombre(f.tous.value))), periodicite: f.periodicite.value, debut: f.debut.value, fin: f.fin.value || '', ...categorieChoisie(f), ...(f.sur ? { sur: f.sur.value } : {}), personne, paye, part, parts, modifie: Date.now() };
        if (personne && personne !== a?.personne) n.partageDepuis = date;
        if (suivante) n.sautes = [...(a.sautes ?? []).filter((d) => d !== suivante), ...(f.sauter?.checked ? [suivante] : [])];
        // prix ou partage changé : les paiements déjà passés gardent l'ancien
        if (a && (nombre(a.montant) !== montant || nombre(a.part) !== part || JSON.stringify(anciennes) !== JSON.stringify(parts) || (a.paye ?? 'moi') !== paye) && echeances(a, debutDe(a, date), plusJours(date, -1)).length) n.avant = [...(a.avant ?? []).filter((x) => x.jusque !== date), { jusque: date, montant: a.montant, part: a.part ?? 0, parts: a.parts, personne: a.personne ?? '', paye: a.paye ?? 'moi', partageDepuis: a.partageDepuis ?? '' }, ...(a.avant ?? []).filter((x) => x.jusque === date)].filter((x, i, l) => l.findLastIndex((y) => y.jusque === x.jusque) === i);
        await enregistrerObjet(n); },
      supprimer: () => supprimerAnnulable(a, a.nom, svg) });
      const f = document.querySelector('#fi-dlg-abo form');
      const suivre = brancherCategorie(f, cats); if (!a || vague(a)) suivreIntitule(f, f.nom, tousLesObjets().then((tous) => devineur(tous, 'depense', cats)), suivre);
      const detailler = () => { if (partage) montrerCategorie(f, !partage.rienPourMoi(), !!a?.categorie); };
      partage = null; partage = brancherPartage(f, { svg, gens, parts: anciennes, change: (l) => { f.querySelector('.fi-partage').hidden = !l.length; detailler(); } }); detailler(); f.addEventListener('input', detailler);
      const poche = f.sur?.closest('.gr-champ'), payeur = () => { if (poche) poche.style.display = f.paye.value === 'autre' ? 'none' : ''; }; f.addEventListener('change', payeur); payeur();   // quelqu'un d'autre paie : pas de portefeuille
    };
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-abo]').forEach((b) => { b.onclick = () => ouvrir(abonnements.find((x) => x.id === b.dataset.abo)); });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}

// ---------- Épargne ----------
// Total dépensé par mois sur les n derniers mois (du plus ancien au mois courant).
export function totauxParMois(depenses, mois, n = 6) {
  const [a, m] = mois.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => { const d = new Date(a, m - 1 - (n - 1 - i), 1), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); return { mois: k, total: totalDepenses(duMois(depenses, k)) }; });
}
// Somme à mettre de côté chaque mois pour atteindre l'objectif à la date voulue ; null sans date, date passée ou objectif atteint.
export function versementMensuel(e, date) {
  if (!e.date || e.date <= date) return null;
  const reste = nombre(e.objectif) - nombre(e.verse); if (!(reste > 0)) return null;
  const [y, m] = date.split('-').map(Number), [y2, m2] = e.date.split('-').map(Number);
  return reste / Math.max(1, (y2 - y) * 12 + (m2 - m));
}
// Mois d'arrivée à mon rythme : la moyenne de mes versements depuis le premier ; null sans versement noté sur au moins un mois
export function arrivee(e, date) {
  const v = (e.versements ?? []).filter((x) => x.date <= date && nombre(x.montant) > 0), reste = nombre(e.objectif) - nombre(e.verse); if (!v.length || !(reste > 0)) return null;
  const debut = v.map((x) => x.date).sort()[0], jours = Math.round((new Date(date + 'T12:00:00') - new Date(debut + 'T12:00:00')) / 864e5); if (jours < 28) return null;
  const n = Math.ceil(reste / (v.reduce((t, x) => t + nombre(x.montant), 0) / (jours / 30.44 + 1))); if (n > 600) return null;
  const [y, m] = date.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export const progression = (e) => { const o = nombre(e.objectif); return o > 0 ? Math.min(1, nombre(e.verse) / o) : 0; };
export async function afficherEpargne(conteneur, svg) {
  const dessiner = async () => {
    const { epargnes, reglage } = await charger(), m = reglage.masquer;
    const anneau = (p) => { const r = 34, c = 2 * Math.PI * r; return `<svg viewBox="0 0 80 80" class="fi-anneau" aria-hidden="true"><circle cx="40" cy="40" r="${r}" fill="none" stroke="var(--blush)" stroke-width="9"/><circle cx="40" cy="40" r="${r}" fill="none" stroke="var(--framboise)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/><text x="40" y="45" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${Math.round(p * 100)}%</text></svg>`; };
    conteneur.innerHTML = `<div class="gr fi">${epargnes.length ? `<ul class="fi-cartes">${epargnes.map((e) => `<li class="fi-carte">${anneau(progression(e))}<span class="fi-carte-t"><b>${echapper(e.nom)}</b><small>${euros(nombre(e.verse), m)} sur ${euros(nombre(e.objectif), m)}</small>${versementMensuel(e, auj()) !== null ? `<small class="fi-mensuel">${euros(versementMensuel(e, auj()), m)} par mois</small>` : ''}${arrivee(e, auj()) ? `<small>À ce rythme : ${new Date(arrivee(e, auj()) + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small>` : ''}</span>
        <button type="button" class="gr-rond" data-verser="${e.id}" aria-label="Verser sur ${echapper(e.nom)}">${svg('plus')}</button><button type="button" class="gr-icone gr-icone-discrete" data-epargne="${e.id}" aria-label="Modifier ${echapper(e.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>` : vide(svg, 'Mon premier objectif')}
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter un objectif">${svg('plus')}</button></div>`;
    const ouvrir = (e) => fenetre(svg, 'fi-dlg-ep', e ? 'Objectif' : 'Nouvel objectif', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(e?.nom ?? '')}"></label>${champMontant(e?.objectif, 'Objectif')}<label class="gr-champ">Déjà mis de côté<input name="verse" inputmode="decimal" autocomplete="off" value="${e?.verse ?? ''}"></label><label class="gr-champ">Date voulue (facultatif)<input name="date" type="date" value="${e?.date ?? ''}"></label>`, {
      existant: !!e, apres: dessiner,
      enregistrer: async (f) => { const objectif = nombre(f.montant.value); if (!(objectif > 0) || !f.nom.value.trim()) return false;
        await enregistrerObjet({ ...(e ?? { id: nouvelId(), nature: 'epargne', cree: Date.now() }), nom: f.nom.value.trim(), objectif, verse: nombre(f.verse.value), date: f.date.value || '', modifie: Date.now() }); },
      supprimer: () => supprimerAnnulable(e, e.nom, svg) });
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-epargne]').forEach((b) => { b.onclick = () => ouvrir(epargnes.find((x) => x.id === b.dataset.epargne)); });
    conteneur.querySelectorAll('[data-verser]').forEach((b) => { b.onclick = () => { const e = epargnes.find((x) => x.id === b.dataset.verser);
      fenetre(svg, 'fi-dlg-verse', 'Verser', champMontant('', 'Montant versé'), { apres: dessiner, enregistrer: async (f) => { const v = nombre(f.montant.value); if (!(v > 0)) return false; await enregistrerObjet({ ...e, verse: nombre(e.verse) + v, versements: [...(e.versements ?? []), { date: auj(), montant: v }], modifie: Date.now() }); } }); }; });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
