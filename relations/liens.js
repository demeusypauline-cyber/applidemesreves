// Relations : les liens entre les personnes, la timeline de chaque personne et la carte des liens
// (fiche « Appli contacts par tags » : « timeline par personne, carte de liens style Obsidian, avec historique :
// amies à telle date, amoureux à telle date »).
// Un lien relie deux fiches (nature « lien ») : type, début, fin (année « 2019 » ou mois « 2019-09 »), note.
// La timeline d'une personne mêle ses moments (dates libres, sur la fiche), ses liens (début, fin) et sa naissance.
// Carte : une bulle par personne, un trait par lien, coloré par type ; le curseur d'année montre les liens de cette année-là.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

export const TYPES_LIENS = ['Amie', 'Amoureux', 'Famille', 'Parent', 'Classe', 'Collègue', 'Autre'];
// « Parent » : a est le parent de b (sert à l'arbre). Dans la fenêtre, on choisit « Parent de » ou « Enfant de » selon la fiche d'où l'on part.
export const libelleLien = (l, id) => (l.type === 'Parent' ? (l.a === id ? 'Parent de' : 'Enfant de') : l.type);
// couleur de trait par type (palette stricte), et trait plein ou pointillé
const TRAIT = { Amie: ['var(--rose-doux)', ''], Amoureux: ['var(--framboise)', ''], Famille: ['var(--wine)', ''], Parent: ['var(--wine)', ''], Classe: ['var(--wine)', '6 5'], Collègue: ['#000', '2 4'], Autre: ['#000', '1 6'] };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export const liensVisibles = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'lien');
const nom = (c) => (c ? [c.prenom, c.nom].filter(Boolean).join(' ') : '?');
const annee = (d) => (d ? Number(String(d).slice(0, 4)) : null);
// « 2019 », « septembre 2019 », « 3 septembre 2019 »
export const dateLibre = (d) => {
  if (!d) return '';
  const [a, m, j] = String(d).split('-');
  return [j ? Number(j) : '', m ? MOIS[Number(m) - 1] : '', a].filter(Boolean).join(' ');
};
const dateValide = (t) => /^\d{4}(-\d{2}(-\d{2})?)?$/.test(t);
// un lien est actif une année donnée s'il a commencé avant (ou n'a pas de début) et n'est pas fini avant
export const actifEn = (l, an) => (annee(l.debut) ?? -Infinity) <= an && (annee(l.fin) ?? Infinity) >= an;
const autreDe = (l, id) => (l.a === id ? l.b : l.a);

// ---------- Sections de la fiche : Liens et Histoire ----------
export function sectionsFiche(svg, c, contacts, liens) {
  const parId = new Map(contacts.map((x) => [x.id, x]));
  const miens = liens.filter((l) => (l.a === c.id || l.b === c.id) && parId.has(autreDe(l, c.id)));
  const enCours = miens.filter((l) => !l.fin), passes = miens.filter((l) => l.fin);
  const ligneLien = (l) => `<li><button type="button" class="re-lien-ligne" data-lien="${l.id}">
      <span class="re-trait" style="--trait:${TRAIT[l.type]?.[0] ?? '#000'}"></span>
      <span><b>${echapper(nom(parId.get(autreDe(l, c.id))))}</b><small>${echapper([libelleLien(l, c.id), l.debut ? `depuis ${dateLibre(l.debut)}` : '', l.fin ? `jusqu’en ${dateLibre(l.fin)}` : '', l.note].filter(Boolean).join(' · '))}</small></span></button></li>`;
  // timeline : moments, débuts et fins de liens, naissance ; rangée par année
  const evts = [
    ...(c.moments ?? []).map((m) => ({ date: m.date, texte: m.texte, moment: m.id })),
    ...miens.flatMap((l) => {
      const o = nom(parId.get(autreDe(l, c.id)));
      return [{ date: l.debut, texte: l.type === 'Parent' ? `${libelleLien(l, c.id)} ${o}` : `${l.type} avec ${o}`, lien: l.id }, ...(l.fin ? [{ date: l.fin, texte: `Fin : ${libelleLien(l, c.id).toLowerCase()} ${l.type === 'Parent' ? '' : 'avec '}${o}`, lien: l.id }] : [])];
    }),
    ...(c.anniversaire?.annee ? [{ date: `${c.anniversaire.annee}-${String(c.anniversaire.mois).padStart(2, '0')}-${String(c.anniversaire.jour).padStart(2, '0')}`, texte: 'Naissance' }] : []),
  ];
  const dates = evts.filter((e) => e.date).sort((x, y) => String(x.date).localeCompare(String(y.date)));
  const sansDate = evts.filter((e) => !e.date);
  const annees = new Map();
  for (const e of dates) { const a = annee(e.date); if (!annees.has(a)) annees.set(a, []); annees.get(a).push(e); }
  const item = (e) => `<li>${e.date && String(e.date).length > 4 ? `<small>${echapper(dateLibre(e.date).replace(/ \d{4}$/, ''))}</small>` : ''}<span>${echapper(e.texte)}</span>
      ${e.moment ? `<button type="button" class="gr-icone gr-icone-discrete" data-retirer-moment="${e.moment}" aria-label="Retirer : ${echapper(e.texte)}">${svg('fermer')}</button>` : ''}</li>`;
  return `
    <section class="re-bloc re-liens"><h2>${svg('relations')}Liens</h2>
      ${miens.length ? `<ul class="re-liste-liens">${enCours.map(ligneLien).join('')}</ul>${passes.length ? `<h3>Avant</h3><ul class="re-liste-liens">${passes.map(ligneLien).join('')}</ul>` : ''}` : ''}
      <button type="button" class="gr-pilule gr-pilule-claire" id="re-nouveau-lien">${svg('plus')}<span>Lien</span></button></section>
    <section class="re-bloc re-histoire"><h2>${svg('planning')}Histoire</h2>
      ${dates.length || sansDate.length ? `<ol class="re-timeline">${[...annees].map(([a, l]) => `<li><b>${a}</b><ul>${l.map(item).join('')}</ul></li>`).join('')}
        ${sansDate.length ? `<li><b>Sans date</b><ul>${sansDate.map(item).join('')}</ul></li>` : ''}</ol>` : ''}
      <form class="re-ajout re-ajout-moment" id="re-form-moment">
        <label class="gr-champ re-date-moment"><span class="sr">Date</span><input name="date" autocomplete="off" inputmode="numeric" placeholder="2019 ou 2019-09"></label>
        <label class="gr-champ"><span class="sr">Moment</span><input name="texte" autocomplete="off" placeholder="Un moment (ex. entrée au lycée)"></label>
        <button type="submit" class="gr-icone" aria-label="Ajouter le moment">${svg('plus')}</button></form></section>`;
}
// moment saisi : date libre (année, mois ou jour), sinon sans date
export const momentDe = (form) => {
  const texte = form.texte.value.trim(); const date = form.date.value.trim();
  if (!texte) return null;
  if (date && !dateValide(date)) { form.date.setCustomValidity('Année (2019), mois (2019-09) ou jour (2019-09-03)'); form.date.reportValidity(); return null; }
  return { id: nouvelId(), date: date || null, texte };
};

// ---------- Créer ou modifier un lien ----------
export function ouvrirLien(svg, { lien, depuis, contacts }, apres) {
  const dlg = preparerFenetre('re-dlg-lien');
  const l = lien ?? { id: nouvelId(), nature: 'lien', a: depuis, b: '', type: 'Amie', debut: '', fin: '', note: '', cree: Date.now() };
  const moi = l.a === depuis || !depuis ? l.a : l.b;
  const autre = autreDe(l, moi);
  const autres = contacts.filter((x) => x.id !== moi).sort((x, y) => nom(x).localeCompare(nom(y), 'fr'));
  const choisi = l.type === 'Parent' && l.a !== moi ? 'Enfant' : l.type;
  dlg.setAttribute('aria-labelledby', 're-titre-lien');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="re-titre-lien">${lien ? 'Lien' : 'Nouveau lien'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <p class="re-lien-de">${echapper(nom(contacts.find((x) => x.id === moi)))} et…</p>
    <label class="gr-champ">Personne<select name="autre" required><option value=""></option>${autres.map((x) => `<option value="${x.id}" ${x.id === autre ? 'selected' : ''}>${echapper(nom(x))}</option>`).join('')}</select></label>
    <fieldset class="gr-groupe"><legend>Lien</legend><div class="gr-puces">${[...TYPES_LIENS, 'Enfant'].map((t) => `<label class="gr-puce"><input type="radio" name="type" value="${t}" ${choisi === t ? 'checked' : ''}>${t === 'Parent' ? 'Parent de' : t === 'Enfant' ? 'Enfant de' : t}</label>`).join('')}</div></fieldset>
    <div class="gr-deux"><label class="gr-champ">Depuis<input name="debut" autocomplete="off" inputmode="numeric" placeholder="2019 ou 2019-09" value="${echapper(l.debut ?? '')}"></label>
      <label class="gr-champ">Jusqu’à<input name="fin" autocomplete="off" inputmode="numeric" placeholder="vide = encore" value="${echapper(l.fin ?? '')}"></label></div>
    <label class="gr-champ">Note<input name="note" autocomplete="off" placeholder="Ex. collège, club de badminton" value="${echapper(l.note ?? '')}"></label>
    <div class="gr-actions">${lien ? `<button type="button" class="gr-icone gr-icone-discrete" id="re-supprimer-lien" aria-label="Supprimer le lien">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  const form = dlg.querySelector('form');
  for (const n of ['debut', 'fin']) form[n].addEventListener('input', () => form[n].setCustomValidity(''));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const debut = form.debut.value.trim(), fin = form.fin.value.trim();
    for (const [n, v] of [['debut', debut], ['fin', fin]]) if (v && !dateValide(v)) { form[n].setCustomValidity('Année (2019), mois (2019-09) ou jour (2019-09-03)'); form[n].reportValidity(); return; }
    if (!form.autre.value) return;
    const enfant = form.type.value === 'Enfant';
    await enregistrerObjet({ ...l, a: enfant ? form.autre.value : moi, b: enfant ? moi : form.autre.value, type: enfant ? 'Parent' : form.type.value || 'Autre', debut, fin, note: form.note.value.trim(), modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.querySelector('#re-supprimer-lien')?.addEventListener('click', async () => { if (!confirm('Supprimer ce lien ?')) return; await supprimerObjet(l.id); dlg.close(); apres(); });
  dlg.showModal();
}

// ---------- Onglet Carte ----------
// Disposition par forces (répulsion entre bulles, ressort sur chaque lien), « Moi » au centre s'il existe.
export function disposer(noeuds, aretes, largeur, hauteur, centre = null) {
  const pos = new Map();
  noeuds.forEach((n, i) => { const a = (2 * Math.PI * i) / Math.max(1, noeuds.length); pos.set(n.id, { x: largeur / 2 + Math.cos(a) * largeur * 0.3, y: hauteur / 2 + Math.sin(a) * hauteur * 0.3 }); });
  if (centre && pos.has(centre)) pos.set(centre, { x: largeur / 2, y: hauteur / 2 });
  const marge = 34, ideal = Math.min(largeur, hauteur) / 3.2;
  for (let k = 0; k < 300; k++) {
    const f = new Map(noeuds.map((n) => [n.id, { x: 0, y: 0 }]));
    for (let i = 0; i < noeuds.length; i++) for (let j = i + 1; j < noeuds.length; j++) {
      const p = pos.get(noeuds[i].id), q = pos.get(noeuds[j].id);
      let dx = p.x - q.x, dy = p.y - q.y; const d2 = Math.max(dx * dx + dy * dy, 1); const d = Math.sqrt(d2);
      const r = (ideal * ideal) / d2 * 6; dx /= d; dy /= d;
      f.get(noeuds[i].id).x += dx * r; f.get(noeuds[i].id).y += dy * r; f.get(noeuds[j].id).x -= dx * r; f.get(noeuds[j].id).y -= dy * r;
    }
    for (const e of aretes) {
      const p = pos.get(e.a), q = pos.get(e.b); if (!p || !q) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.max(Math.hypot(dx, dy), 1), s = (d - ideal) * 0.05;
      f.get(e.a).x += (dx / d) * s; f.get(e.a).y += (dy / d) * s; f.get(e.b).x -= (dx / d) * s; f.get(e.b).y -= (dy / d) * s;
    }
    for (const n of noeuds) {
      const p = pos.get(n.id), g = f.get(n.id);
      g.x += (largeur / 2 - p.x) * 0.01; g.y += (hauteur / 2 - p.y) * 0.01;   // vers le centre
      if (n.id === centre) continue;
      const pas = Math.max(0.5, 8 * (1 - k / 300));
      const l = Math.hypot(g.x, g.y) || 1;
      p.x = Math.min(largeur - marge, Math.max(marge, p.x + (g.x / l) * Math.min(pas, l)));
      p.y = Math.min(hauteur - marge - 20, Math.max(marge, p.y + (g.y / l) * Math.min(pas, l)));
    }
  }
  return pos;
}

export async function afficherCarte(conteneur, svg, { contactsVisibles, ouvrirFiche }) {
  let contacts = await contactsVisibles(), liens = await liensVisibles();
  const cetteAnnee = new Date().getFullYear();
  let an = cetteAnnee;
  conteneur.innerHTML = '<div class="gr re re-carte" id="re-carte"></div>';
  const ecran = conteneur.querySelector('#re-carte');
  function dessiner() {
    if (!contacts.length) { ecran.innerHTML = '<div class="gr-vide"><p>Ajoute des personnes dans Contacts.</p></div>'; return; }
    const ids = new Set(contacts.map((c) => c.id));
    const valides = liens.filter((l) => ids.has(l.a) && ids.has(l.b));
    const debuts = valides.map((l) => annee(l.debut)).filter(Boolean);
    const min = Math.min(cetteAnnee, ...debuts);
    const actifs = valides.filter((l) => actifEn(l, an));
    const largeur = Math.max(300, Math.min(ecran.clientWidth || 360, 720)), hauteur = Math.round(largeur * 1.15);
    const moi = contacts.find((c) => (c.prenom ?? '').trim().toLowerCase() === 'moi');
    const pos = disposer(contacts, actifs, largeur, hauteur, moi?.id);
    const types = TYPES_LIENS.filter((t) => valides.some((l) => l.type === t));
    const initiales = (c) => ((c.prenom?.[0] ?? '') + (c.nom?.[0] ?? '')).toUpperCase() || '?';
    ecran.innerHTML = `
      ${min < cetteAnnee ? `<label class="gr-champ re-annee"><span>En <b id="re-an">${an}</b></span><input type="range" id="re-curseur" min="${min}" max="${cetteAnnee}" step="1" value="${an}" aria-label="Année"></label>` : ''}
      <section class="gr-stat re-plan"><svg viewBox="0 0 ${largeur} ${hauteur}" role="img" aria-label="Carte des liens en ${an}">
        ${actifs.map((l) => { const p = pos.get(l.a), q = pos.get(l.b); const [c, d] = TRAIT[l.type] ?? TRAIT.Autre;
          return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" style="stroke:${c}" stroke-width="3" stroke-linecap="round" ${d ? `stroke-dasharray="${d}"` : ''}><title>${echapper(`${nom(contacts.find((x) => x.id === l.a))} – ${nom(contacts.find((x) => x.id === l.b))} : ${l.type}`)}</title></line>`; }).join('')}
        ${contacts.map((c) => { const p = pos.get(c.id); const centre = c.id === moi?.id;
          return `<g class="re-noeud${centre ? ' re-noeud-moi' : ''}" data-ouvrir="${c.id}" tabindex="0" role="button" aria-label="${echapper(nom(c))}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">
            <circle r="${centre ? 24 : 19}"></circle><text class="re-init" dy=".35em">${echapper(initiales(c))}</text><text class="re-nom" dy="${centre ? 40 : 35}">${echapper(c.prenom || nom(c))}</text></g>`; }).join('')}
      </svg></section>
      ${types.length ? `<ul class="re-legende">${types.map((t) => { const [c, d] = TRAIT[t]; return `<li><svg viewBox="0 0 28 8" aria-hidden="true"><line x1="2" y1="4" x2="26" y2="4" style="stroke:${c}" stroke-width="3" stroke-linecap="round" ${d ? `stroke-dasharray="${d}"` : ''}/></svg>${t}</li>`; }).join('')}</ul>`
        : '<p class="vide">Ajoute des liens depuis la fiche d’une personne.</p>'}`;
  }
  ecran.addEventListener('input', (e) => { if (e.target.id === 're-curseur') { an = Number(e.target.value); dessiner(); ecran.querySelector('#re-curseur')?.focus(); } });
  const ouvrir = (e) => {
    const n = e.target.closest('[data-ouvrir]'); if (!n) return;
    ouvrirFiche(svg, contacts.find((c) => c.id === n.dataset.ouvrir), contacts, async () => { contacts = await contactsVisibles(); liens = await liensVisibles(); dessiner(); });
  };
  ecran.addEventListener('click', ouvrir);
  ecran.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(e); } });
  dessiner();
}
