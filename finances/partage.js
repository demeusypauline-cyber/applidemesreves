// Partager une somme entre plusieurs personnes : une ligne par personne, une part égale d'office, que je peux changer. Ma part est ce qui reste.
// Utilisé par les prêts, les emprunts et les abonnements. Une dépense partagée, c'est autre chose (Pauline, 1er janvier 2027) : j'en offre une partie, tout reste ma dépense et personne ne me doit rien.
import { echapper } from '../garde-robe/commun.js';
import { nombre } from './comptes.js';
import { enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { avecRendus } from './rendu.js';
import { partEcrite } from './bitcoin.js';

const mille = (n) => Math.round(n * 1000) / 1000, ecrire = (n) => (n ? String(mille(n)).replace('.', ',') : '0');
export const champPartage = (titre, nom = 'partage') => `<div class="fi-parts"><label class="gr-champ">${titre}<select name="${nom}" data-recherche data-creer="contact"><option value=""></option></select></label><ul class="fi-parts-liste"></ul></div>`;
// moi: 'choix' : un bouton « Partagé » décide si ce qui reste est à part (ma part d'un prêt, la sienne d'un emprunt). reste : le nom de cette ligne.
// auto : la part de chacun quand le nombre de personnes la donne ; retrait : ce qui ne revient ni à eux ni au reste ; toujours : la part s'écrit même pour une seule personne.
// rendre : chaque part a sa coche « remboursé ». moi : je garde ce qui reste ; montants : faux pour « Offert à », juste des noms. total : la somme à partager. Rend { lire, total } ; lire() crée la fiche d'un nom nouveau.
export function brancherPartage(form, { svg, gens, parts = [], moi = true, nom = 'partage', montants = true, rendre = false, partage = false, reste = () => 'Moi', auto = () => null, retrait = () => 0, toujours = false, base = null, cocher = (n) => `${n} m’a remboursé`, coche = 'Remboursé', change = () => {} }) {
  const auChoix = moi === 'choix'; if (auChoix) moi = partage;
  const choix = form[nom], cadre = choix.closest('.fi-parts'), liste = cadre.querySelector('ul'), total = () => (base ? base() : nombre(form.montant?.value));   // base : la somme à partager quand ce n'est pas le montant écrit
  choix.insertAdjacentHTML('beforeend', [...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}">${echapper(g.nom)}</option>`).join(''));
  const l = parts.map((x) => ({ personne: x.personne, part: nombre(x.part), fixe: x.fixe !== false, rendu: !!x.rendu })), nomDe = (id) => (id.startsWith('nouveau:') ? id.slice(8) : gens.find((g) => g.id === id)?.nom ?? '?');
  const somme = (f = () => true) => l.filter(f).reduce((t, x) => t + x.part, 0);
  const seul = () => !toujours && !moi && montants && l.length === 1;   // un prêt à une seule personne n'est pas un partage : tout est pour elle, pas de part à écrire
  const repartir = () => { if (seul()) l[0].fixe = false; const libres = l.filter((x) => !x.fixe), a = auto(); if (a !== null) { libres.forEach((x) => { x.part = mille(a); }); return; } const reste = Math.max(0, total() - somme((x) => x.fixe)), n = libres.length + (moi ? 1 : 0); libres.forEach((x, i) => { x.part = mille(reste / n); if (!moi && i === libres.length - 1) x.part = mille(reste - mille(reste / n) * (n - 1)); }); };
  if (!montants) cadre.classList.add('fi-parts-noms'); if (rendre) cadre.classList.add('fi-parts-rendre');
  const maPart = () => mille(Math.max(0, total() - somme() - retrait()));
  const montrer = () => { liste.querySelectorAll('li[data-i]').forEach((li) => { const c = li.querySelector('input'); if (c && document.activeElement !== c) c.value = ecrire(l[li.dataset.i].part); }); const b = liste.querySelector('.fi-part-moi b'); if (b) b.textContent = `${ecrire(maPart())} €`; };
  const dessiner = () => { repartir(); cadre.classList.toggle('fi-parts-seul', seul()); liste.innerHTML = l.map((x, i) => `<li data-i="${i}"><span>${echapper(nomDe(x.personne))}</span>${montants && !seul() ? `<input inputmode="decimal" autocomplete="off" aria-label="Part de ${echapper(nomDe(x.personne))}" value="${ecrire(x.part)}">` : ''}${rendre ? `<button type="button" class="gr-icone gr-icone-discrete fi-coche" data-rendu="${i}" aria-pressed="${x.rendu}" aria-label="${echapper(cocher(nomDe(x.personne)))}" title="${coche}">${svg('coche')}</button>` : ''}<button type="button" class="gr-icone gr-icone-discrete" data-sans="${i}" aria-label="Retirer ${echapper(nomDe(x.personne))}">${svg('fermer')}</button></li>`).join('') + (montants && moi && l.length ? `<li class="fi-part-moi"><span>${reste(l.length)}</span><b>${ecrire(maPart())} €</b></li>` : ''); if (auChoix) { bouton.hidden = !l.length; bouton.setAttribute('aria-pressed', moi); } change(l, moi); };
  choix.addEventListener('change', () => { const v = choix.value; if (!v) return; if (!l.some((x) => x.personne === v)) l.push({ personne: v, part: 0, fixe: false }); choix.value = ''; dessiner(); });
  liste.addEventListener('click', (e) => { const r = e.target.closest('[data-rendu]'); if (r) { const x = l[r.dataset.rendu]; x.rendu = !x.rendu; r.setAttribute('aria-pressed', x.rendu); change(l, moi); return; } const b = e.target.closest('[data-sans]'); if (b) { l.splice(Number(b.dataset.sans), 1); dessiner(); } });
  liste.addEventListener('input', (e) => { e.stopPropagation(); const li = e.target.closest('li[data-i]'); if (!li) return; const x = l[li.dataset.i]; x.fixe = !!e.target.value.trim(); x.part = nombre(e.target.value); repartir(); montrer(); change(l, moi); });
  let vu = total(); form.addEventListener('input', (e) => { if (!e.target.closest('.fi-montant') && e.target !== form.montant) return; const n = total(); if (vu > 0 && form.querySelector('.fi-btc')?.dataset.calcul === 'cours') l.forEach((x) => { x.part *= n / vu; }); vu = n; repartir(); montrer(); });   // le cours change : chacun garde sa proportion
  const bouton = document.createElement('button'); if (auChoix) { bouton.type = 'button'; bouton.className = 'gr-puce fi-partager'; bouton.dataset.partager = ''; bouton.innerHTML = `${svg('gens')}<span>Partagé</span>`; liste.after(bouton); bouton.onclick = () => { moi = !moi; if (moi && l.length) l.forEach((x) => { if (somme() >= total() - 0.0005) x.fixe = false; }); dessiner(); }; }
  dessiner();
  return { partage: () => moi && maPart() > 0.0005, rienPourMoi: () => l.length > 0 && (!moi || (total() > 0 && maPart() <= 0.0005)), etat: () => ({ partage: moi, parts: l.map((x) => ({ ...x })) }), part: (i) => l[i]?.part ?? 0, personnes: () => l.map((x) => x.personne), trop: () => somme() + retrait() > total() + 0.0005, refaire: () => { repartir(); montrer(); const s = liste.querySelector('.fi-part-moi span'); if (s) s.textContent = reste(l.length); }, enlever: (id) => { const i = l.findIndex((x) => x.personne === id); if (i >= 0) { l.splice(i, 1); dessiner(); } }, lire: async (tous = false) => { const r = []; for (const x of l) { if (!tous && !(x.part > 0)) continue; let id = x.personne; if (id.startsWith('nouveau:')) id = (await (await import('../relations/contacts.js')).contactDeNom(id.slice(8)))?.id; if (id) r.push({ personne: id, part: mille(x.part), ...(rendre ? { rendu: x.rendu } : {}) }); } return r; } };
}
// « Offert à » : pour qui j'ai dépensé, sans qu'on me doive rien. Rend les contacts choisis.
export const lireOfferts = async (partage) => (await partage.lire(true)).map((x) => x.personne);
export const champOffert = (titre = 'Offert à') => champPartage(titre, 'offert');
// Une dépense partagée : elle garde ma part ; les parts des autres (ils me doivent) sont des prêts « avec » elle.
// ecrit : ce que rend montantEcrit ; en bitcoins, chaque fiche garde sa part de la quantité
export async function enregistrerTransaction({ d, neuve, liees = [], total, ecrit = {}, parts = [], offertA, offertParts, choix, note, detail, date, ou }) {
  const t = Date.now(), id = d?.id ?? neuve?.id ?? nouvelId(), crees = [id], meme = (x, y) => x.personne === y.personne;
  for (const x of liees) if (!parts.some((y) => meme(x, y))) for (const y of await avecRendus([x])) await supprimerObjet(y.id);
  const ancienne = (x) => liees.find((y) => meme(x, y)), pareilles = ecrit.btc && parts.length === liees.length && parts.every((x) => { const y = ancienne(x); return y && Math.abs(x.part - nombre(y.montant)) < 0.0005; });
  const k = (x) => { const y = ancienne(x), avant = nombre(y?.btc) / (ecrit.btc || 1); return avant && (pareilles || Math.abs(x.part / total - avant) * total < 0.011) ? avant : x.part / total; }, moi = Math.max(0, 1 - parts.reduce((s, x) => s + k(x), 0));
  for (const [i, x] of parts.entries()) { const part = liees.find((y) => meme(x, y)) ?? { id: nouvelId(), nature: 'dette', sens: 'doit', compte: false, categorie: '', sous: '', cree: t + i + 1 }; crees.push(part.id); await enregistrerObjet({ ...part, personne: x.personne, ...partEcrite(ecrit, k(x), x.part), avec: id, note, date, ...ou, modifie: t }); }
  await enregistrerObjet({ ...(d ?? { cree: t, ...neuve, id, nature: 'depense' }), ...partEcrite(ecrit, moi, mille(total - parts.reduce((s, x) => s + x.part, 0))), ...choix, date, note, detail, offertA, offertParts, qui: undefined, ...ou, modifie: t });
  return crees;
}
// La part de chacun dans ce que j'offre : « offertParts » [{ personne, k }], k étant sa proportion (elle suit donc le montant). Rien à noter quand tout est offert à parts égales.
export const partsOffertes = (d) => { const n = nombre(d?.montant) * (d?.mien ?? 1), l = d?.offertParts; if (!l?.length) return { partage: false, parts: (d?.offertA ?? []).map((personne) => ({ personne, fixe: false })) };
  const moi = 1 - l.reduce((t, x) => t + x.k, 0) > 0.0005, egale = 1 / (l.length + (moi ? 1 : 0)); return { partage: moi, parts: l.map((x) => ({ personne: x.personne, part: mille(x.k * n), fixe: Math.abs(x.k - egale) * n > 0.002 })) }; };
const ranger = (l, total) => { const moi = l.reduce((t, x) => t + x.part, 0) < total - 0.0005, egales = l.every((x) => Math.abs(x.part - total / l.length) < 0.002); return { offertA: l.map((x) => x.personne), offertParts: l.length && total > 0 && (moi || !egales) ? l.map((x) => ({ personne: x.personne, k: x.part / total })) : undefined }; };
export const lirePartsOffertes = async (partage, total) => ranger(await partage.lire(true), total);
export const offertsEcrits = (partage, total) => ranger(partage.etat().parts, total);   // sans rien créer : pour passer d'un type à l'autre
