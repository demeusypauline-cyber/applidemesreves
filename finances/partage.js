// Partager une somme entre plusieurs personnes : une ligne par personne, une part égale d'office, que je peux changer. Ma part est ce qui reste.
// Utilisé par les abonnements, et par « À qui je l'offre ? » d'une dépense : j'en offre une partie, tout reste ma dépense et personne ne me doit rien. Ce qui se rend est un tricount (tricount.js).
import { echapper } from '../garde-robe/commun.js';
import { nombre } from './comptes.js';

const mille = (n) => Math.round(n * 1000) / 1000, ecrire = (n) => (n ? String(mille(n)).replace('.', ',') : '0');
export const champPartage = (titre, nom = 'partage') => `<div class="fi-parts"><label class="gr-champ">${titre}<select name="${nom}" data-recherche data-creer="contact"><option value=""></option></select></label><ul class="fi-parts-liste"></ul></div>`;
// moi: 'choix' : un bouton « Partagé » décide si ce qui reste est pour moi ; sinon je garde toujours ce qui reste. montants : faux pour « De », juste des noms. Rend { lire, … } ; lire() crée la fiche d'un nom nouveau.
export function brancherPartage(form, { svg, gens, parts = [], moi = true, nom = 'partage', montants = true, partage = false, change = () => {} }) {
  const auChoix = moi === 'choix'; if (auChoix) moi = partage;
  const choix = form[nom], cadre = choix.closest('.fi-parts'), liste = cadre.querySelector('ul'), total = () => nombre(form.montant?.value);
  choix.insertAdjacentHTML('beforeend', [...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}">${echapper(g.nom)}</option>`).join(''));
  const l = parts.map((x) => ({ personne: x.personne, part: nombre(x.part), fixe: x.fixe !== false })), nomDe = (id) => (id.startsWith('nouveau:') ? id.slice(8) : gens.find((g) => g.id === id)?.nom ?? '?');
  const somme = (f = () => true) => l.filter(f).reduce((t, x) => t + x.part, 0), maPart = () => mille(Math.max(0, total() - somme()));
  const seul = () => !moi && montants && l.length === 1;   // offert à une seule personne : tout est pour elle, pas de part à écrire
  const repartir = () => { if (seul()) l[0].fixe = false; const libres = l.filter((x) => !x.fixe), reste = Math.max(0, total() - somme((x) => x.fixe)), n = libres.length + (moi ? 1 : 0); libres.forEach((x, i) => { x.part = mille(reste / n); if (!moi && i === libres.length - 1) x.part = mille(reste - mille(reste / n) * (n - 1)); }); };
  if (!montants) cadre.classList.add('fi-parts-noms');
  const montrer = () => { liste.querySelectorAll('li[data-i]').forEach((li) => { const c = li.querySelector('input'); if (c && document.activeElement !== c) c.value = ecrire(l[li.dataset.i].part); }); const b = liste.querySelector('.fi-part-moi b'); if (b) b.textContent = `${ecrire(maPart())} €`; };
  const dessiner = () => { repartir(); cadre.classList.toggle('fi-parts-seul', seul());
    liste.innerHTML = l.map((x, i) => { const n = echapper(nomDe(x.personne)); return `<li data-i="${i}"><span>${n}</span>${montants && !seul() ? `<input inputmode="decimal" autocomplete="off" aria-label="Part de ${n}" value="${ecrire(x.part)}">` : ''}<button type="button" class="gr-icone gr-icone-discrete" data-sans="${i}" aria-label="Retirer ${n}">${svg('fermer')}</button></li>`; }).join('') + (montants && moi && l.length ? `<li class="fi-part-moi"><span>Moi</span><b>${ecrire(maPart())} €</b></li>` : '');
    if (auChoix) { bouton.hidden = !l.length; bouton.setAttribute('aria-pressed', moi); } change(l, moi); };
  choix.addEventListener('change', () => { const v = choix.value; if (!v) return; if (!l.some((x) => x.personne === v)) l.push({ personne: v, part: 0, fixe: false }); choix.value = ''; dessiner(); });
  liste.addEventListener('click', (e) => { const b = e.target.closest('[data-sans]'); if (b) { l.splice(Number(b.dataset.sans), 1); dessiner(); } });
  liste.addEventListener('input', (e) => { e.stopPropagation(); const li = e.target.closest('li[data-i]'); if (!li) return; const x = l[li.dataset.i]; x.fixe = !!e.target.value.trim(); x.part = nombre(e.target.value); repartir(); montrer(); change(l, moi); });
  let vu = total(); form.addEventListener('input', (e) => { if (!e.target.closest('.fi-montant') && e.target !== form.montant) return; const n = total(); if (vu > 0 && form.querySelector('.fi-btc')?.dataset.calcul === 'cours') l.forEach((x) => { x.part *= n / vu; }); vu = n; repartir(); montrer(); });   // le cours change : chacun garde sa proportion
  const bouton = document.createElement('button'); if (auChoix) { bouton.type = 'button'; bouton.className = 'gr-puce fi-partager'; bouton.dataset.partager = ''; bouton.innerHTML = `${svg('gens')}<span>Partagé</span>`; liste.after(bouton); bouton.onclick = () => { moi = !moi; if (moi && l.length) l.forEach((x) => { if (somme() >= total() - 0.0005) x.fixe = false; }); dessiner(); }; }
  dessiner();
  return { rienPourMoi: () => l.length > 0 && (!moi || (total() > 0 && maPart() <= 0.0005)), parts: () => l.map((x) => ({ ...x })), personnes: () => l.map((x) => x.personne), trop: () => somme() > total() + 0.0005,
    lire: async (tous = false) => { const r = []; for (const x of l) { if (!tous && !(x.part > 0)) continue; let id = x.personne; if (id.startsWith('nouveau:')) id = (await (await import('../relations/contacts.js')).contactDeNom(id.slice(8)))?.id; if (id) r.push({ personne: id, part: mille(x.part) }); } return r; } };
}
// « Offert à » : pour qui j'ai dépensé, sans qu'on me doive rien. Rend les contacts choisis.
export const lireOfferts = async (partage) => (await partage.lire(true)).map((x) => x.personne);
export const champOffert = (titre = 'À qui je l’offre ?') => champPartage(titre, 'offert');
// La part de chacun dans ce que j'offre : « offertParts » [{ personne, k }], k étant sa proportion (elle suit donc le montant). Rien à noter quand tout est offert à parts égales.
export const partsOffertes = (d) => { const n = nombre(d?.montant), l = d?.offertParts; if (!l?.length) return { partage: false, parts: (d?.offertA ?? []).map((personne) => ({ personne, fixe: false })) };
  const moi = 1 - l.reduce((t, x) => t + x.k, 0) > 0.0005, egale = 1 / (l.length + (moi ? 1 : 0)); return { partage: moi, parts: l.map((x) => ({ personne: x.personne, part: mille(x.k * n), fixe: Math.abs(x.k - egale) * n > 0.002 })) }; };
const ranger = (l, total) => { const moi = l.reduce((t, x) => t + x.part, 0) < total - 0.0005, egales = l.every((x) => Math.abs(x.part - total / l.length) < 0.002); return { offertA: l.map((x) => x.personne), offertParts: l.length && total > 0 && (moi || !egales) ? l.map((x) => ({ personne: x.personne, k: x.part / total })) : undefined }; };
export const lirePartsOffertes = async (partage, total) => ranger(await partage.lire(true), total);
export const offertsEcrits = (partage, total) => ranger(partage.parts(), total);   // sans rien créer : pour passer d'un type à l'autre
// Quelle proportion d'une dépense est offerte : 0 rien, 1 tout
export const partOfferte = (d) => (d.offertParts?.length ? Math.min(1, d.offertParts.reduce((t, x) => t + x.k, 0)) : d.offertA?.length ? 1 : 0);
