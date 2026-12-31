// Changer le type d'une transaction déjà notée (Pauline, 31 décembre 2026) : le champ « Type » rouvre la bonne fenêtre, déjà remplie. Rien ne change avant d'enregistrer, et tout s'annule.
import { annulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { nombre } from './comptes.js';
import { charger } from './finances.js';

const NOMS = { depense: 'Dépense', revenu: 'Revenu', emprunt: 'Emprunt', pret: 'Prêt', virement: 'Virement', reglement: 'Remboursement', correction: 'Solde corrigé' };
export const typeObjet = (o) => (o.nature === 'dette' ? (o.sens === 'doit' ? 'pret' : 'emprunt') : o.nature);
export const champType = (type, comptes) => `<label class="gr-champ">Type<select name="type" data-liste>${[...(type === 'correction' ? [type] : []), 'depense', 'revenu', 'emprunt', 'pret', ...(type === 'reglement' ? [type] : []), ...(comptes.length > 1 ? ['virement'] : [])].map((t) => `<option value="${t}"${t === type ? ' selected' : ''}>${NOMS[t]}</option>`).join('')}</select></label>`;
// Ce qu'une transaction garde quand elle change de type : sa place, sa date de création, sa note, son ticket
export const base = (r) => (r ? { id: r.d.id, cree: r.d.cree, heure: r.lu.heure ?? '', detail: r.lu.detail ?? '', ...(r.d.articles ? { articles: r.d.articles } : {}), ...(r.d.ticket ? { ticket: r.d.ticket } : {}) } : { id: nouvelId(), cree: Date.now() });

// d : la transaction ouverte ; remplace : un changement déjà commencé ; gens() : les personnes choisies dans la fenêtre
export function brancherType(form, { svg, d, remplace, apres, gens }) {
  const choix = form.type; if (!choix) return;
  choix.addEventListener('change', async (e) => {
    e.stopPropagation(); const type = choix.value, tous = (await tousLesObjets()).filter((o) => !o.supprime), avant = remplace?.lu ?? {};
    const objet = remplace?.d ?? tous.find((o) => o.id === d.id); if (!objet) return;
    const liees = remplace?.liees ?? tous.filter((o) => o.nature === 'dette' && o.avec === objet.id), reglements = remplace?.reglements ?? tous.filter((o) => o.nature === 'reglement' && o.dette && [objet, ...liees].some((x) => x.id === o.dette));
    const f = (n) => form.elements[n]?.value, choisis = gens?.().filter(Boolean) ?? [], source = typeObjet(objet), sur = f('sur') ?? f('de') ?? avant.sur ?? objet.sur ?? objet.de;
    const classee = form.querySelector('[name=categorie]:checked') && !form.type.dataset.revenu, entree = source === 'revenu' || (source === 'reglement' && objet.sens === 'doit') || (source === 'correction' && nombre(objet.montant) > 0);
    const lu = { montant: Math.abs(nombre(f('montant'))) || '', date: f('date') || objet.date, note: f('note')?.trim() ?? objet.note ?? '', heure: f('heure') ?? avant.heure ?? objet.heure ?? '', detail: f('detail')?.trim() ?? avant.detail ?? objet.detail ?? '', sur, vers: f('vers') ?? avant.vers, offertA: avant.offertA ?? objet.offertA ?? [], entree, ...(entree ? { compte: false } : {}),
      personnes: choisis.length ? choisis : avant.personnes ?? [objet.personne].filter(Boolean),
      ...(classee ? { categorie: form.querySelector('[name=categorie]:checked').value, sous: form.querySelector('[name=sous]:checked')?.value ?? '' } : { categorie: avant.categorie, sous: avant.sous }) };
    form.closest('dialog').close(); await ouvrirType(svg, type, apres, type === source ? { d: objet } : { lu, remplace: { d: objet, liees, reglements, lu } });
  });
}
async function ouvrirType(svg, type, apres, { d = null, lu, remplace }) {
  const [F, D, A] = await Promise.all([import('./finances.js'), import('./dettes.js'), import('./argent.js')]), tout = await charger();
  if (lu && ['depense', 'emprunt'].includes(type) && !lu.categorie) { const y = lu.note ? (await import('./phrase.js')).comprendre(lu.note, { cats: tout.cats, auj: F.auj() }) : null; lu = { ...lu, categorie: y?.categorie ?? 'Autres achats', sous: y?.sous ?? '' }; }
  if (type === 'depense') return F.ouvrirDepense(svg, d, apres, { lu, remplace });
  if (type === 'revenu') return F.ouvrirRevenu(svg, d, apres, { lu: lu && { ...lu, categorie: undefined, sous: undefined }, remplace });
  if (type === 'pret' || type === 'emprunt') return D.ouvrirDette(svg, d, apres, lu ? { ...lu, sens: type === 'pret' ? 'doit' : 'dois', remplace } : {});
  if (type === 'virement') return A.ouvrirVirement(svg, d, tout.comptes, lu?.sur, apres, { lu, remplace });
  if (type === 'reglement') return D.ouvrirReglement(svg, d, apres); return A.ouvrirCorrection(svg, d, apres);
}
// Une fois la nouvelle transaction enregistrée : ce qui n'allait qu'avec l'ancienne part, et un appui remet tout. crees : les fiches ajoutées
export async function finirType(svg, r, apres, crees = []) {
  if (!r) return; const neuf = (await tousLesObjets()).find((o) => o.id === r.d.id), t = Date.now();
  for (const x of r.liees) if (!crees.includes(x.id)) await supprimerObjet(x.id);
  // un prêt devenu emprunt (ou l'inverse) garde ses remboursements, dans l'autre sens
  for (const x of r.reglements) { if (x.dette === r.d.id && neuf?.nature === 'dette') await enregistrerObjet({ ...x, sens: neuf.sens, personne: neuf.personne, modifie: t }); else await supprimerObjet(x.id); }
  annulable('Type changé', svg, async () => { for (const id of crees) if (id !== r.d.id) await supprimerObjet(id); for (const x of [r.d, ...r.liees, ...r.reglements]) await enregistrerObjet({ ...x, modifie: Date.now() }); apres(); }, 5000);
}
