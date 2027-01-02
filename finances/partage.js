// Partager une somme entre plusieurs personnes : une ligne par personne, une part égale d'office, que je peux changer. Ma part est ce qui reste.
// Utilisé par les abonnements. Une dépense ne se partage pas (Pauline, 2 janvier 2027) : elle est pour moi ou tout offerte ; dès qu'on partage, c'est un tricount (tricount.js).
import { echapper } from '../garde-robe/commun.js';
import { nombre } from './comptes.js';

const mille = (n) => Math.round(n * 1000) / 1000, ecrire = (n) => (n ? String(mille(n)).replace('.', ',') : '0');
export const champPartage = (titre, nom = 'partage') => `<div class="fi-parts"><label class="gr-champ">${titre}<select name="${nom}" data-recherche data-creer="contact"><option value=""></option></select></label><ul class="fi-parts-liste"></ul></div>`;
// montants : faux pour « De » et « À qui je l'offre ? », juste des noms. Rend { lire, … } ; lire() crée la fiche d'un nom nouveau.
export function brancherPartage(form, { svg, gens, parts = [], nom = 'partage', montants = true, change = () => {} }) {
  const choix = form[nom], cadre = choix.closest('.fi-parts'), liste = cadre.querySelector('ul'), total = () => nombre(form.montant?.value);
  choix.insertAdjacentHTML('beforeend', [...gens].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((g) => `<option value="${g.id}">${echapper(g.nom)}</option>`).join(''));
  const l = parts.map((x) => ({ personne: x.personne, part: nombre(x.part), fixe: x.fixe !== false })), nomDe = (id) => (id.startsWith('nouveau:') ? id.slice(8) : gens.find((g) => g.id === id)?.nom ?? '?');
  const somme = (f = () => true) => l.filter(f).reduce((t, x) => t + x.part, 0), maPart = () => mille(Math.max(0, total() - somme()));
  const repartir = () => { const libres = l.filter((x) => !x.fixe), reste = Math.max(0, total() - somme((x) => x.fixe)); for (const x of libres) x.part = mille(reste / (libres.length + 1)); };
  if (!montants) cadre.classList.add('fi-parts-noms');
  const montrer = () => { liste.querySelectorAll('li[data-i]').forEach((li) => { const c = li.querySelector('input'); if (c && document.activeElement !== c) c.value = ecrire(l[li.dataset.i].part); }); const b = liste.querySelector('.fi-part-moi b'); if (b) b.textContent = `${ecrire(maPart())} €`; };
  const dessiner = () => { repartir();
    liste.innerHTML = l.map((x, i) => { const n = echapper(nomDe(x.personne)); return `<li data-i="${i}"><span>${n}</span>${montants ? `<input inputmode="decimal" autocomplete="off" aria-label="Part de ${n}" value="${ecrire(x.part)}">` : ''}<button type="button" class="gr-icone gr-icone-discrete" data-sans="${i}" aria-label="Retirer ${n}">${svg('fermer')}</button></li>`; }).join('') + (montants && l.length ? `<li class="fi-part-moi"><span>Moi</span><b>${ecrire(maPart())} €</b></li>` : ''); change(l); };
  choix.addEventListener('change', () => { const v = choix.value; if (!v) return; if (!l.some((x) => x.personne === v)) l.push({ personne: v, part: 0, fixe: false }); choix.value = ''; dessiner(); });
  liste.addEventListener('click', (e) => { const b = e.target.closest('[data-sans]'); if (b) { l.splice(Number(b.dataset.sans), 1); dessiner(); } });
  liste.addEventListener('input', (e) => { e.stopPropagation(); const li = e.target.closest('li[data-i]'); if (!li) return; const x = l[li.dataset.i]; x.fixe = !!e.target.value.trim(); x.part = nombre(e.target.value); repartir(); montrer(); change(l); });
  let vu = total(); form.addEventListener('input', (e) => { if (!e.target.closest('.fi-montant') && e.target !== form.montant) return; const n = total(); if (vu > 0 && form.querySelector('.fi-btc')?.dataset.calcul === 'cours') l.forEach((x) => { x.part *= n / vu; }); vu = n; repartir(); montrer(); });   // le cours change : chacun garde sa proportion
  dessiner();
  return { rienPourMoi: () => l.length > 0 && total() > 0 && maPart() <= 0.0005, personnes: () => l.map((x) => x.personne), trop: () => somme() > total() + 0.0005,
    lire: async (tous = false) => { const r = []; for (const x of l) { if (!tous && !(x.part > 0)) continue; let id = x.personne; if (id.startsWith('nouveau:')) id = (await (await import('../relations/contacts.js')).contactDeNom(id.slice(8)))?.id; if (id) r.push({ personne: id, part: mille(x.part) }); } return r; } };
}
// « Offert à » : pour qui j'ai dépensé, sans qu'on me doive rien. Rend les contacts choisis.
export const lireOfferts = async (partage) => (await partage.lire(true)).map((x) => x.personne);
export const champOffert = (titre = 'À qui je l’offre ?') => champPartage(titre, 'offert');
// Quelle proportion d'une dépense est offerte : 0 rien, 1 tout
export const partOfferte = (d) => (d.offertParts?.length ? Math.min(1, d.offertParts.reduce((t, x) => t + x.k, 0)) : d.offertA?.length ? 1 : 0);
// Une ancienne dépense offerte en partie : elle est partagée, donc elle se montre et s'ouvre en tricount
export const offerteEnPartie = (d) => { const k = partOfferte(d); return k > 0 && k < 0.9995; };
