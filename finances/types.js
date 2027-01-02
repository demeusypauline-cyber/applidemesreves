// Changer le type d'une transaction à tout moment, nouvelle ou déjà notée (Pauline, 31 décembre 2026 et 1er janvier 2027) : les petites tuiles du haut rouvrent la bonne fenêtre, déjà remplie. Rien ne change avant d'enregistrer, et tout s'annule.
import { annulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';
import { lignesDe } from './tableau.js';
import { charger } from './finances.js';
import { offerteEnPartie } from './partage.js';
import { origineDe } from './origine.js';
import { lireUnite, remettreUnite } from './bitcoin.js';

const TUILES = { depense: ['Dépense', 'ticket'], revenu: ['Revenu', 'billets'], tricount: ['Tricount', 'gens'] };   // les mêmes dessins que derrière le +
// Trois types (Pauline, 1er janvier 2027). Les anciens prêts, emprunts et partages sont des tricounts ; de l'argent qu'on m'a prêté est un revenu à rendre
export const typeObjet = (o, liees = []) => ((o.nature === 'depense' && (liees.length || offerteEnPartie(o))) || (o.nature === 'dette' && !(o.sens === 'dois' && o.compte === false)) ? 'tricount' : o.nature === 'dette' ? 'revenu' : o.nature);
// Un virement, un remboursement ou un solde corrigé n'est pas un type à choisir : aucune tuile n'est allumée
export const champType = (svg, type) => `<div class="fi-sortes" role="group" aria-label="Type"><input type="hidden" name="type" value="${type}">${Object.entries(TUILES).map(([t, [nom, icone]]) => `<button type="button" class="fi-sorte" data-genre="${t}" aria-pressed="${t === type}">${svg(icone)}<span>${nom}</span></button>`).join('')}</div>`;
// Ce qu'une transaction garde quand elle change de type : sa place, sa date de création, sa note, son ticket
export const base = (r) => (r ? { id: r.d.id, cree: r.d.cree, heure: r.lu.heure ?? '', detail: r.lu.detail ?? '', ...(r.d.articles ? { articles: r.d.articles } : {}), ...(r.d.ticket ? { ticket: r.d.ticket } : {}), ...(r.d.libelle ? { libelle: r.d.libelle, passee: r.d.passee } : {}), ...origineDe(r.d), ...(r.d.pointe ? { pointe: r.d.pointe } : {}) } : { id: nouvelId(), cree: Date.now() });

let brouillon = null;   // une nouvelle transaction qui change de type : ce que les autres fenêtres avaient retenu
// d : la transaction ouverte (aucune : elle est nouvelle) ; remplace : un changement déjà commencé ; gens() : les personnes choisies dans la fenêtre
export function brancherType(form, { svg, d, remplace, apres, gens, etat, offerts }) {
  const choix = form.type, depart = choix?.value, garde = d || remplace ? null : brouillon; brouillon = null; if (!choix) return;
  form.querySelectorAll('[data-genre]').forEach((b) => { b.onclick = () => { if (b.dataset.genre === choix.value) return; choix.value = b.dataset.genre; form.querySelectorAll('[data-genre]').forEach((x) => x.setAttribute('aria-pressed', x === b)); choix.dispatchEvent(new Event('change', { bubbles: true })); }; });
  choix.addEventListener('change', async (e) => {
    e.stopPropagation(); const type = choix.value, tous = (await tousLesObjets()).filter((o) => !o.supprime), avant = remplace?.lu ?? garde ?? {}, neuve = !d && !remplace;
    const objet = neuve ? { nature: depart } : remplace?.d ?? tous.find((o) => o.id === d.id); if (!objet) return;
    const liees = neuve ? [] : remplace?.liees ?? tous.filter((o) => o.nature === 'dette' && (o.avec === objet.id || o.pour === objet.id)), reglements = neuve ? [] : remplace?.reglements ?? tous.filter((o) => o.nature === 'reglement' && o.dette && [objet, ...liees].some((x) => x.id === o.dette || lignesDe(x).includes(o.dette)));
    const f = (n) => form.elements[n]?.value, choisis = gens?.().filter(Boolean) ?? [], source = neuve ? depart : typeObjet(objet, liees), sur = f('sur') ?? f('de') ?? avant.sur ?? objet.sur ?? objet.de;
    const classee = form.querySelector('[name=categorie]:checked') && !form.type.dataset.revenu && !form.querySelector('.fi-si-compte')?.hidden && !form.querySelector('.fi-categories')?.hidden, entree = !neuve && (source === 'revenu' || (source === 'reglement' && objet.sens === 'doit') || (source === 'correction' && nombre(objet.montant) > 0));
    const lu = { montant: Math.abs(nombre(f('montant'))) || '', date: f('date') || objet.date, note: f('note')?.trim() ?? objet.note ?? '', ...origineDe(form.dataset), heure: f('heure') ?? avant.heure ?? objet.heure ?? '', detail: f('detail')?.trim() ?? avant.detail ?? objet.detail ?? '', sur, vers: f('vers') ?? avant.vers, ...(offerts?.() ?? { offertA: avant.offertA ?? objet.offertA ?? [], offertParts: avant.offertParts ?? objet.offertParts }), lignes: avant.lignes ?? objet.lignes, aRendre: form.arendre?.checked ?? avant.aRendre ?? false, entree, ...etat?.(),
      personnes: choisis.length ? choisis : avant.personnes ?? [objet.personne].filter(Boolean),
      ...(classee ? { categorie: form.querySelector('[name=categorie]:checked').value, sous: form.querySelector('[name=sous]:checked')?.value ?? '' } : { categorie: avant.categorie, sous: avant.sous }) };
    await enDouceur(form, () => ouvrirType(svg, type, apres, neuve ? { lu } : type === source ? { d: objet } : { lu, remplace: { d: objet, liees, reglements, lu } }));
  });
}
// Passer d'une fenêtre à l'autre sans la voir se fermer (Pauline, 31 décembre 2026) : ce qui est commun reste en place ou glisse, ce qui est nouveau apparaît, la hauteur s'ajuste
const blocs = (form) => { const m = new Map(), haut = form.getBoundingClientRect().top; for (const el of form.querySelectorAll(':scope > *, .fi-si-compte > *')) { if (!el.getClientRects().length || el.matches('.fi-si-compte')) continue; const t = (el.querySelector('legend') ?? el.querySelector('label') ?? el).firstChild?.textContent?.trim() ?? '', cle = el.matches('.gr-entete, .gr-actions') ? el.className : `${el.tagName}|${t}`; if (!m.has(cle)) m.set(cle, { el, y: el.getBoundingClientRect().top - haut }); } return m; };
async function enDouceur(form, ouvrir) {
  const ancien = form.closest('dialog'), avant = blocs(form), hauteur = getComputedStyle(ancien).blockSize, defile = ancien.scrollTop, unite = lireUnite(form), ouvertes = new Set(document.querySelectorAll('dialog[open]'));
  await ouvrir(); const neuf = [...document.querySelectorAll('dialog[open]')].find((d) => !ouvertes.has(d)) ?? ancien, f = neuf.querySelector('form'); if (f === form) return;
  if (neuf !== ancien) { neuf.style.setProperty('animation', 'none', 'important'); neuf.addEventListener('close', () => neuf.style.removeProperty('animation'), { once: true }); ancien.close(); }
  remettreUnite(f, unite); neuf.scrollTop = defile; if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const poser = (h) => neuf.style.setProperty('block-size', h, 'important'), lacher = () => { neuf.style.removeProperty('block-size'); neuf.style.removeProperty('transition'); }; poser(hauteur);   // pas une image à l'autre taille
  await new Promise(requestAnimationFrame); if (!neuf.open) return lacher();   // les listes et les personnes sont en place
  neuf.style.removeProperty('block-size'); const voulue = getComputedStyle(neuf).blockSize, allure = { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' };
  for (const [cle, { el, y }] of blocs(f)) { const x = avant.get(cle); if (cle === 'gr-actions') continue; if (!x) el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], allure); else if (Math.abs(x.y - y) > 1) el.animate([{ transform: `translateY(${x.y - y}px)` }, { transform: 'none' }], allure); }
  if (Math.abs(parseFloat(voulue) - parseFloat(hauteur)) > 2) {
    poser(hauteur); void neuf.offsetHeight; neuf.style.setProperty('transition', 'block-size .26s cubic-bezier(.2, .8, .2, 1)', 'important'); poser(voulue);
    setTimeout(lacher, 300);
  }
}
async function ouvrirType(svg, type, apres, { d = null, lu, remplace }) {
  const aGarder = !d && !remplace ? lu : null;
  const [F, D, A, T] = await Promise.all([import('./finances.js'), import('./dettes.js'), import('./argent.js'), import('./tricount.js')]), tout = await charger();
  if (d) d = [...tout.tricounts, ...tout.depenses, ...tout.revenus, ...tout.dettes, ...tout.virements, ...tout.corrections].find((x) => x.id === d.id) ?? d;   // ses euros du moment, si elle est en bitcoins
  if (lu && ['depense', 'tricount'].includes(type) && !lu.categorie) { const y = lu.note ? (await import('./phrase.js')).comprendre(lu.note, { cats: tout.cats, auj: F.auj() }) : null; lu = { ...lu, categorie: y?.categorie ?? 'Autres achats', sous: y?.sous ?? '' }; }
  brouillon = aGarder;
  if (type === 'depense') return F.ouvrirDepense(svg, d, apres, { lu, remplace });
  if (type === 'revenu') return F.ouvrirRevenu(svg, d, apres, { lu: lu && { ...lu, categorie: undefined, sous: undefined }, remplace });
  if (type === 'tricount') return d ? D.ouvrirDette(svg, d, apres) : T.ouvrirTricount(svg, null, apres, { lu, remplace });
  if (type === 'virement') return A.ouvrirVirement(svg, d, tout.comptes, lu?.sur, apres, { lu, remplace });
  if (type === 'reglement') return D.ouvrirReglement(svg, d, apres); return A.ouvrirCorrection(svg, d, apres);
}
// Une fois la nouvelle transaction enregistrée : ce qui n'allait qu'avec l'ancienne part, et un appui remet tout. crees : les fiches ajoutées
export async function finirType(svg, r, apres, crees = [], gardes = new Set()) {   // gardes : les remboursements déjà rattachés
  if (!r) return; const neuf = (await tousLesObjets()).find((o) => o.id === r.d.id), t = Date.now();
  for (const x of r.liees) if (!crees.includes(x.id)) await supprimerObjet(x.id);
  // un prêt devenu emprunt (ou l'inverse) garde ses remboursements, dans l'autre sens
  for (const x of r.reglements) { if (gardes.has(x.id)) continue; if (x.dette === r.d.id && neuf?.nature === 'dette') await enregistrerObjet({ ...x, sens: neuf.sens, personne: neuf.personne, modifie: t }); else await supprimerObjet(x.id); }
  annulable('Type changé', svg, async () => { const ids = new Set(neuf ? lignesDe(neuf) : []); for (const o of await tousLesObjets()) if (o.nature === 'reglement' && !o.supprime && ids.has(o.dette)) await supprimerObjet(o.id); for (const id of crees) if (id !== r.d.id) await supprimerObjet(id); for (const x of [r.d, ...r.liees, ...r.reglements]) await enregistrerObjet({ ...x, modifie: Date.now() }); apres(); }, 5000);
}
