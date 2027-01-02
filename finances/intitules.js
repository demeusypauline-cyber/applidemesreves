// Finances : l'intitulé se souvient de ce que j'ai déjà écrit. Il propose mes anciens intitulés et range au même endroit que la dernière fois.
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets } from '../garde-robe/donnees.js';
import { plat, pastille, couper, categorieChoisie, FOURRE_TOUT } from './categories.js';
import { apprendre } from '../garde-robe/deviner.js';
import { comprendre } from './phrase.js';
import { auj } from './finances.js';

const DE = { depense: (o) => o.nature === 'depense' || (o.nature === 'tricount' && !o.recu) || (o.nature === 'dette' && o.sens === 'dois'), revenu: (o) => o.nature === 'revenu', pret: (o) => ['depense', 'dette', 'tricount'].includes(o.nature), offert: (o) => ['offert', 'depense', 'dette', 'tricount'].includes(o.nature) };
// Un seul par intitulé, le plus récent ; fois : combien de fois je l'ai écrit. « Autres achats » ne compte que si je n'ai jamais mieux rangé ce titre.
export function memoire(tous, genre, cats) {
  const m = new Map(), l = tous.filter((o) => !o.supprime && DE[genre](o) && String(o.note ?? '').trim()).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.cree ?? 0) - (a.cree ?? 0));
  for (const o of l) { const k = plat(o.note); if (!k) continue; const x = m.get(k); if (x) { x.fois++; if (o.categorie && (!x.categorie || x.categorie === FOURRE_TOUT)) { const r = cats.ranger(o); if (r.categorie !== FOURRE_TOUT || !x.categorie) Object.assign(x, r, { note: x.note, cle: k, fois: x.fois }); } } else m.set(k, { ...(o.categorie ? cats.ranger(o) : o), note: String(o.note).trim(), cle: k, fois: 1 }); }
  return m;
}
// Où ranger ce titre : comme la dernière fois, sinon comme mes titres qui ont les mêmes mots, sinon ce que le mot veut dire. null : rien ne ressort.
export function devineur(tous, genre, cats, m = memoire(tous, genre, cats)) {
  const mots = apprendre([...m.values()].filter((x) => x.categorie && x.categorie !== FOURRE_TOUT).map((x) => [x.note, `${x.categorie}/${x.sous ?? ''}`]));
  return (titre) => {
    const t = String(titre ?? '').trim(); if (!plat(t)) return null; const x = m.get(plat(t)); if (x?.categorie) return { categorie: x.categorie, sous: x.sous ?? '' };
    const regle = cats.regles?.[plat(t)], v = regle ?? mots(t)?.valeur; if (v) { const [categorie, sous] = couper(cats.deviner(v)); return { categorie, sous }; }
    if (genre === 'revenu') return null; const y = comprendre(t, { cats, auj: auj() }); return y.categorie !== FOURRE_TOUT ? { categorie: y.categorie, sous: y.sous } : null;
  };
}
export const proposer = (m, texte, n = 4) => { const t = plat(texte); if (!t) return []; const rang = (x) => (x.cle.startsWith(t) ? 0 : x.cle.includes(' ' + t) ? 1 : 2); return [...m.values()].filter((x) => x.cle !== t && x.cle.includes(t) && (t.length > 1 || rang(x) < 2)).sort((a, b) => rang(a) - rang(b) || b.fois - a.fois).slice(0, n); };

// suivre : change la catégorie, tant que je n'y ai pas touché (absent s'il n'y a pas de catégorie)
export async function brancherIntitule(form, { svg, cats, genre, suivre }) {
  const champ = form.note, zone = champ.closest('.fi-intitule'), liste = document.createElement('ul'); let vus = [], ou = -1;
  liste.className = 'ld-liste'; liste.setAttribute('role', 'listbox'); liste.setAttribute('aria-label', 'Déjà écrits'); liste.hidden = true;
  zone.after(liste);
  const m = tousLesObjets().then((tous) => memoire(tous, genre, cats)), fermer = () => { liste.hidden = true; vus = []; ou = -1; };
  const ranger = (x) => { if (x?.categorie && suivre) suivre(x.categorie, x.sous ?? ''); }, prendre = (x) => { champ.value = x.note; ranger(x); fermer(); };
  const marquer = () => [...liste.children].forEach((li, i) => li.setAttribute('aria-selected', i === ou));
  champ.addEventListener('input', async () => { const t = champ.value, l = proposer(await m, t); if (champ.value !== t) return; vus = l; ou = -1; liste.hidden = !l.length; liste.innerHTML = l.map((x) => `<li role="option" aria-selected="false">${x.categorie ? pastille(svg, cats, x.categorie, x.sous) : ''}<span>${echapper(x.note)}</span></li>`).join(''); });
  liste.addEventListener('pointerdown', (e) => e.preventDefault());   // le champ garde la main jusqu'au choix
  liste.addEventListener('click', (e) => { const i = [...liste.children].indexOf(e.target.closest('li')); if (i >= 0) prendre(vus[i]); });
  champ.addEventListener('keydown', (e) => { if (!vus.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ou = (ou + (e.key === 'ArrowDown' ? 1 : -1) + vus.length) % vus.length; marquer(); }
    else if (e.key === 'Enter' && ou >= 0) { e.preventDefault(); prendre(vus[ou]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } });
  champ.addEventListener('blur', fermer);
  // la catégorie suit le titre pendant que je l'écris ; plus rien de reconnu : elle revient à celle du départ
  if (suivre) suivreIntitule(form, champ, Promise.all([tousLesObjets(), m]).then(([tous, x]) => devineur(tous, genre, cats, x)), suivre);
}
export function suivreIntitule(form, champ, devine, suivre) {
  const depart = categorieChoisie(form); let attend = 0, trouve = false;
  const chercher = async () => { clearTimeout(attend); const t = champ.value, x = (await devine)(t); if (champ.value !== t) return; if (x) { trouve = true; suivre(x.categorie, x.sous); } else if (trouve) { trouve = false; suivre(depart.categorie, depart.sous); } };
  champ.addEventListener('input', () => { clearTimeout(attend); attend = setTimeout(chercher, 250); }); champ.addEventListener('change', chercher);
}
