// Sphère Finances : budget du mois, dépenses, abonnements, épargne. Saisie manuelle, aucune connexion bancaire.
// Natures (rangées avec les objets de la garde-robe ; chiffrées avant l'envoi vers Drive, jamais dans la recherche) :
//   « depense » {montant, categorie, date, note} · « enveloppe » {id « env-<catégorie> », categorie, prevu} · « abonnement » {nom, montant, periodicite mois|an, jour, mois}
//   « epargne » {nom, objectif, verse, date (facultative)} · « finance-reglage » {id « finance-reglage », revenu, masquer}
import { echapper, supprimerAnnulable, informer, annulable } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { droite } from '../sante/statistiques.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { achatsDesSpheres, ventesDesSpheres, toutesLesDepenses } from './liens.js';

export const CATEGORIES = [['Courses', 'boutique'], ['Sorties', 'lieu'], ['Transport', 'avion'], ['Santé', 'sante'], ['Beauté', 'beaute'], ['Vêtements', 'garderobe'], ['Loisirs', 'loisir'], ['Maison', 'foyer'], ['Cadeaux', 'cadeau'], ['Voyages', 'valise'], ['Autre', 'etoile']];
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const auj = () => iso(new Date());
const nombre = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

// ---------- calculs (purs : testés avec un jeu inventé) ----------
export const euros = (n, masque = false) => masque ? '••••' : (Math.round(n * 100) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const duMois = (depenses, mois) => depenses.filter((d) => (d.date ?? '').startsWith(mois));
export const totalDepenses = (liste) => liste.reduce((t, d) => t + nombre(d.montant), 0);
// Prochaine échéance d'un abonnement à partir d'une date (AAAA-MM-JJ) ; null si l'abonnement n'a pas de jour valide.
export function prochaineEcheance(a, depuis) {
  const jour = Math.min(31, Math.max(1, Math.round(nombre(a.jour)) || 1));
  const d = new Date(depuis + 'T12:00:00'); const an = d.getFullYear(), m = d.getMonth();
  const dans = (annee, mois) => { const dernier = new Date(annee, mois + 1, 0).getDate(); return iso(new Date(annee, mois, Math.min(jour, dernier), 12)); };
  if (a.periodicite === 'an') { const mois = Math.min(12, Math.max(1, Math.round(nombre(a.mois)) || 1)) - 1; const c = dans(an, mois); return c >= depuis ? c : dans(an + 1, mois); }
  const c = dans(an, m); return c >= depuis ? c : dans(an, m + 1);
}
export const coutMensuel = (a) => (a.periodicite === 'an' ? nombre(a.montant) / 12 : nombre(a.montant));
// Abonnements du mois (déjà prélevés ou à venir) : chaque mois pour les mensuels, le mois choisi pour les annuels. Ils ne se saisissent pas aussi en dépense.
export const abonnementsDuMois = (abonnements, date) => abonnements.filter((a) => a.periodicite !== 'an' || Math.round(nombre(a.mois)) === Number(date.slice(5, 7)));
export const resteAVivre = (revenu, depenses, abonnements, date) => nombre(revenu) - totalDepenses(duMois(depenses, date.slice(0, 7))) - abonnementsDuMois(abonnements, date).reduce((t, a) => t + nombre(a.montant), 0);

async function charger() {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime);
  const par = (n) => tous.filter((o) => o.nature === n);
  const depenses = par('depense');
  return { depenses, toutes: toutesLesDepenses(depenses, achatsDesSpheres(tous)), ventes: ventesDesSpheres(tous), enveloppes: par('enveloppe'), abonnements: par('abonnement'), epargnes: par('epargne'), reglage: tous.find((o) => o.id === 'finance-reglage') ?? { id: 'finance-reglage', nature: 'finance-reglage', revenu: 0, masquer: false } };
}

const choixCategorie = (svg, courante) => `<fieldset class="gr-groupe"><legend>Catégorie</legend><div class="gr-puces">${CATEGORIES.map(([c, i]) => `<label class="gr-puce" title="${c}"><input type="radio" name="categorie" value="${c}"${c === courante ? ' checked' : ''}><span>${svg(i)} ${c}</span></label>`).join('')}</div></fieldset>`;
const champMontant = (v, nom = 'Montant') => `<label class="gr-champ">${nom}<input name="montant" required inputmode="decimal" autocomplete="off" value="${v ? echapper(String(v)) : ''}"></label>`;
const vide = (svg, texte, bouton) => `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${texte}</span></button></div>`;

// ---------- Budget ----------
export async function afficherBudget(conteneur, svg) {
  const dessiner = async () => {
    const { toutes: depenses, ventes, enveloppes, abonnements, reglage } = await charger(), date = auj(), mois = date.slice(0, 7), m = reglage.masquer, vendu = totalDepenses(duMois(ventes, mois));   // les achats et les ventes des autres sphères comptent aussi
    const duMoisListe = duMois(depenses, mois), reste = resteAVivre(nombre(reglage.revenu) + vendu, depenses, abonnements, date);
    const lignes = CATEGORIES.map(([c, i]) => {
      const prevu = nombre(enveloppes.find((e) => e.categorie === c)?.prevu), dep = totalDepenses(duMoisListe.filter((d) => d.categorie === c));
      if (!prevu && !dep) return '';
      const p = prevu ? Math.min(100, Math.round((dep / prevu) * 100)) : 100;
      return `<li><button type="button" class="fi-env" data-env="${c}"><span class="fi-env-t">${svg(i)}<b>${c}</b><small>${euros(dep, m)}${prevu ? ' / ' + euros(prevu, m) : ''}</small></span><span class="fi-piste"><span class="fi-rempli${prevu && dep > prevu ? ' fi-depasse' : ''}" style="inline-size:${p}%"></span></span></button></li>`;
    }).join('');
    const mois6 = totauxParMois(depenses, mois), maxi = Math.max(...mois6.map((x) => x.total)), L = 300, H = 110, bas = 20;
    const pts = mois6.map((x, i) => [20 + i * (L - 40) / (mois6.length - 1), H - bas - (maxi ? (x.total / maxi) * (H - bas - 14) : 0)]);
    const nomMois = (k) => new Date(k + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'short' });
    const courbe = m || mois6.filter((x) => x.total > 0).length < 2 ? '' : `<section class="fi-courbe"><svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="Dépenses des six derniers mois">${droite(pts, L, H, 'sa-l1', H - bas)}${mois6.map((x, i) => `<text class="sa-axe" x="${pts[i][0].toFixed(1)}" y="${H - 4}">${nomMois(x.mois)}</text>`).join('')}</svg></section>`;
    conteneur.innerHTML = `<div class="gr fi"><section class="fi-reste"><p>Reste à vivre</p><b class="${reste < 0 ? 'fi-negatif' : ''}">${euros(reste, m)}</b>${vendu ? `<small><a href="#/garde-robe/vente">+ ${euros(vendu, m)} de ventes</a></small>` : ''}
      <div class="fi-outils"><button type="button" class="gr-icone gr-icone-discrete" id="fi-revenu" aria-label="Mon revenu mensuel">${svg('crayon')}</button><button type="button" class="gr-icone gr-icone-discrete" id="fi-masquer" aria-pressed="${m}" aria-label="Masquer les montants">${svg('filtre')}</button></div></section>
      ${courbe}
      <ul class="fi-liste" id="fi-env">${lignes || ''}</ul>${lignes ? '' : `<div class="gr-vide"><button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>Ma première dépense</span></button></div>`}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-plus" id="fi-budget" aria-label="Fixer un budget">${svg('plus')}</button></div></div>`;
    const ouvrirEnv = (c) => fenetre(svg, 'fi-dlg-env', 'Budget du mois', `${choixCategorie(svg, c)}${champMontant(enveloppes.find((e) => e.categorie === c)?.prevu, 'Prévu par mois')}`, {
      apres: dessiner, enregistrer: async (f) => { const cat = f.categorie.value; await ecrireObjet({ id: 'env-' + cat, nature: 'enveloppe', categorie: cat, prevu: nombre(f.montant.value), cree: Date.now(), modifie: Date.now() }); } });
    conteneur.querySelector('#fi-budget').onclick = () => ouvrirEnv('Courses');
    conteneur.querySelectorAll('[data-env]').forEach((b) => { b.onclick = () => ouvrirEnv(b.dataset.env); });
    conteneur.querySelector('#fi-masquer').onclick = async () => { await ecrireObjet({ ...reglage, masquer: !m, modifie: Date.now() }); dessiner(); };
    conteneur.querySelector('#fi-revenu').onclick = () => fenetre(svg, 'fi-dlg-revenu', 'Revenu du mois', champMontant(reglage.revenu || '', 'Revenu mensuel'), { apres: dessiner, enregistrer: async (f) => { await ecrireObjet({ ...reglage, revenu: nombre(f.montant.value), modifie: Date.now() }); } });
  };
  await dessiner();
}

// ---------- Dépenses ----------
export async function afficherDepenses(conteneur, svg) {
  const dessiner = async () => {
    const { depenses, toutes, reglage } = await charger(), m = reglage.masquer;
    const tri = [...toutes].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.cree ?? 0) - (a.cree ?? 0));
    const jours = [...new Set(tri.map((d) => d.date))];
    conteneur.innerHTML = `<div class="gr fi">${tri.length ? jours.map((j) => `<section class="fi-jour"><h2>${new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}<small>${euros(totalDepenses(tri.filter((d) => d.date === j)), m)}</small></h2><ul class="fi-liste">${tri.filter((d) => d.date === j).map((d) => d.lie ? `<li><a class="fi-ligne" href="#/${d.lien}">${svg(CATEGORIES.find((c) => c[0] === d.categorie)?.[1] ?? 'etoile')}<span>${echapper(d.note || d.categorie)}</span><b>${euros(d.montant, m)}</b></a></li>` : `<li><button type="button" class="fi-ligne" data-dep="${d.id}">${svg(CATEGORIES.find((c) => c[0] === d.categorie)?.[1] ?? 'etoile')}<span>${echapper(d.note || d.categorie)}</span><b>${euros(nombre(d.montant), m)}</b></button></li>`).join('')}</ul></section>`).join('') : vide(svg, 'Ma première dépense')}
      <div class="gr-actions"><span></span><span></span><label class="gr-icone gr-icone-discrete" aria-label="Importer un relevé de banque (.csv)" title="Importer un relevé de banque (.csv)">${svg('importer')}<input type="file" accept=".csv,text/csv" id="fi-releve" hidden></label></div>
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter une dépense">${svg('plus')}</button></div>`;
    const ouvrir = (d) => fenetre(svg, 'fi-dlg-dep', d ? 'Dépense' : 'Nouvelle dépense', `${champMontant(d?.montant)}${choixCategorie(svg, d?.categorie ?? 'Courses')}
      <label class="gr-champ">Date<input name="date" type="date" required value="${d?.date ?? auj()}"></label><label class="gr-champ">Note<input name="note" autocomplete="off" value="${echapper(d?.note ?? '')}"></label>`, {
      existant: !!d, apres: dessiner,
      enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0)) { f.montant.setCustomValidity('Montant à saisir'); f.reportValidity(); f.montant.setCustomValidity(''); return false; }
        await enregistrerObjet({ ...(d ?? { id: nouvelId(), nature: 'depense', cree: Date.now() }), montant, categorie: f.categorie.value, date: f.date.value, note: f.note.value.trim(), modifie: Date.now() }); },
      supprimer: () => supprimerAnnulable(d, 'Dépense', svg) });
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelector('#fi-releve').onchange = async (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      const c = await import('./csv.js'), lues = c.lireReleve(await c.lireFichier(f)), neuves = c.nouvellesDepenses(lues, toutes);
      if (!neuves.length) return informer(lues.length ? 'Tout est déjà là' : 'Aucune dépense lue dans ce fichier');
      const t = Date.now(), fiches = neuves.map((d, i) => ({ ...d, id: nouvelId(), nature: 'depense', cree: t + i, modifie: t }));
      for (const d of fiches.slice(1)) await ecrireObjet(d); await enregistrerObjet(fiches[0]); await dessiner();
      annulable(`${fiches.length} dépense${fiches.length > 1 ? 's' : ''} ajoutée${fiches.length > 1 ? 's' : ''}`, svg, async () => { for (const d of fiches) await supprimerObjet(d.id); dessiner(); });
    };
    conteneur.querySelectorAll('[data-dep]').forEach((b) => { b.onclick = () => ouvrir(depenses.find((d) => d.id === b.dataset.dep)); });
  };
  await dessiner();
}

// ---------- Abonnements ----------
export async function afficherAbonnements(conteneur, svg) {
  const dessiner = async () => {
    const { abonnements, reglage } = await charger(), m = reglage.masquer, date = auj();
    const liste = abonnements.map((a) => ({ a, e: prochaineEcheance(a, date) })).sort((x, y) => (x.e ?? '').localeCompare(y.e ?? ''));
    const mensuel = abonnements.reduce((t, a) => t + coutMensuel(a), 0);
    const jMoins = (e) => Math.round((new Date(e + 'T12:00:00') - new Date(date + 'T12:00:00')) / 864e5);
    conteneur.innerHTML = `<div class="gr fi">${abonnements.length ? `<section class="fi-reste"><p>Par mois</p><b>${euros(mensuel, m)}</b><small>${euros(mensuel * 12, m)} par an</small></section>
      <ul class="fi-liste">${liste.map(({ a, e }) => `<li><button type="button" class="fi-ligne" data-abo="${a.id}"><span>${echapper(a.nom)}<small>${e ? new Date(e + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''}</small></span>${e && jMoins(e) <= 3 ? `<i class="fi-pastille">J-${jMoins(e)}</i>` : ''}<b>${euros(nombre(a.montant), m)}${a.periodicite === 'an' ? '<small>/ an</small>' : ''}</b></button></li>`).join('')}</ul>` : vide(svg, 'Mon premier abonnement')}
      <button type="button" class="gr-plus" id="fi-ajouter" aria-label="Ajouter un abonnement">${svg('plus')}</button></div>`;
    const ouvrir = (a) => fenetre(svg, 'fi-dlg-abo', a ? 'Abonnement' : 'Nouvel abonnement', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(a?.nom ?? '')}"></label>${champMontant(a?.montant)}
      <fieldset class="gr-groupe"><legend>Rythme</legend><div class="gr-puces">${[['mois', 'Chaque mois'], ['an', 'Chaque année']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="periodicite" value="${v}"${(a?.periodicite ?? 'mois') === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
      <label class="gr-champ">Jour du mois<input name="jour" type="number" min="1" max="31" required value="${a?.jour ?? 1}"></label><label class="gr-champ">Mois (si annuel)<input name="mois" type="number" min="1" max="12" value="${a?.mois ?? 1}"></label>`, {
      existant: !!a, apres: dessiner,
      enregistrer: async (f) => { const montant = nombre(f.montant.value); if (!(montant > 0) || !f.nom.value.trim()) return false;
        await enregistrerObjet({ ...(a ?? { id: nouvelId(), nature: 'abonnement', cree: Date.now() }), nom: f.nom.value.trim(), montant, periodicite: f.periodicite.value, jour: nombre(f.jour.value), mois: nombre(f.mois.value), modifie: Date.now() }); },
      supprimer: () => supprimerAnnulable(a, a.nom, svg) });
    conteneur.querySelectorAll('#fi-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-abo]').forEach((b) => { b.onclick = () => ouvrir(abonnements.find((x) => x.id === b.dataset.abo)); });
  };
  await dessiner();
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
  await dessiner();
}
