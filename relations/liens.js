// Relations : les liens entre les personnes, la timeline de chaque personne et la carte des liens
// (fiche « Appli contacts par tags » : « timeline par personne, carte de liens style Obsidian, avec historique :
// amies à telle date, amoureux à telle date »).
// Un lien relie deux fiches (nature « lien ») : type, début, fin (année « 2019 » ou mois « 2019-09 »), note.
// La timeline d'une personne mêle ses moments (dates libres, sur la fiche), ses liens (début, fin) et sa naissance.
// Carte : une bulle par personne, un trait par lien, coloré par type ; le curseur d'année montre les liens de cette année-là.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';

export const TYPES_LIENS = ['Amie', 'Amoureux', 'En couple', 'Concubin', 'Fiancé', 'Mari', 'Femme', 'Amant ou maîtresse', 'Sens unique', 'Famille', 'Frère ou sœur', 'Cousin ou cousine', 'Parent', 'Classe', 'Collègue', 'Voisin', 'Autre'];
// types qui ne sont pas « amis » dans la fiche (famille et couple)
export const TYPES_PROCHES = ['Famille', 'Parent', 'Frère ou sœur', 'Cousin ou cousine', 'Mari', 'Femme', 'Concubin', 'Fiancé', 'En couple'];
// « Parent » : a est le parent de b (sert à l'arbre). « Sens unique » : a est amoureux de b, sans retour (b ne l'est pas).
// Dans la fenêtre, on choisit « Parent de » / « Enfant de » et « Amoureux de » / « Aimé par » selon la fiche d'où l'on part.
const AUTRE_COTE = { Mari: 'Conjoint', Femme: 'Conjoint' };   // vu de l'autre fiche, on ne sait pas si c'est un mari ou une femme
export const libelleLien = (l, id) => (l.type === 'Parent' ? (l.a === id ? 'Parent de' : 'Enfant de') : l.type === 'Sens unique' ? (l.a === id ? 'Amoureux de' : 'Aimé par') : l.a === id ? l.type : (AUTRE_COTE[l.type] ?? l.type));
// le pictogramme du lien (le trait coloré sert aux autres)
export const ICONE_LIEN = { Amoureux: 'coeur', 'En couple': 'coeur', Concubin: 'coeur', Fiancé: 'coeurBague', Mari: 'coeurBague', Femme: 'coeurBague', 'Amant ou maîtresse': 'coeurCadenas', 'Sens unique': 'coeurSensUnique' };
const LIBELLE_PUCE = { Parent: 'Parent de', Enfant: 'Enfant de', 'Sens unique': 'Amoureux de', Aime: 'Aimé par' };
const TRAIT = { Amie: ['var(--rose-doux)', ''], Famille: ['var(--wine)', ''], Parent: ['var(--wine)', ''], 'Frère ou sœur': ['var(--wine)', ''], 'Cousin ou cousine': ['var(--wine)', ''], Classe: ['var(--wine)', '6 5'], Collègue: ['#000', '2 4'], Voisin: ['#000', '2 4'], Autre: ['#000', '1 6'] };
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
      ${ICONE_LIEN[l.type] ? `<span class="re-icone-lien">${svg(ICONE_LIEN[l.type])}</span>` : `<span class="re-trait" style="--trait:${TRAIT[l.type]?.[0] ?? '#000'}"></span>`}
      <span><b>${echapper(nom(parId.get(autreDe(l, c.id))))}</b><small>${echapper([libelleLien(l, c.id), l.debut ? `depuis ${dateLibre(l.debut)}` : '', l.fin ? `jusqu’en ${dateLibre(l.fin)}` : '', l.note].filter(Boolean).join(' · '))}</small></span></button></li>`;
  // timeline : moments, débuts et fins de liens, naissance ; rangée par année
  const evts = [
    ...(c.moments ?? []).map((m) => ({ date: m.date, texte: m.texte, moment: m.id })),
    ...miens.flatMap((l) => {
      const o = nom(parId.get(autreDe(l, c.id)));
      return [{ date: l.debut, texte: l.type === 'Parent' || l.type === 'Sens unique' ? `${libelleLien(l, c.id)} ${o}` : `${libelleLien(l, c.id)} avec ${o}`, lien: l.id }, ...(l.fin ? [{ date: l.fin, texte: `Fin : ${libelleLien(l, c.id).toLowerCase()} ${l.type === 'Parent' || l.type === 'Sens unique' ? '' : 'avec '}${o}`, lien: l.id }] : [])];
    }),
    ...(c.anniversaire?.annee ? [{ date: `${c.anniversaire.annee}-${String(c.anniversaire.mois).padStart(2, '0')}-${String(c.anniversaire.jour).padStart(2, '0')}`, texte: 'Naissance' }] : []),
    ...(c.deces?.annee ? [{ date: [c.deces.annee, c.deces.mois && String(c.deces.mois).padStart(2, '0'), c.deces.mois && c.deces.jour && String(c.deces.jour).padStart(2, '0')].filter(Boolean).join('-'), texte: 'Décès' }] : []),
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
  const choisi = l.type === 'Parent' && l.a !== moi ? 'Enfant' : l.type === 'Sens unique' && l.a !== moi ? 'Aime' : l.type;
  let liste = contacts.filter((x) => x.id !== moi);
  dlg.setAttribute('aria-labelledby', 're-titre-lien');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="re-titre-lien">${lien ? 'Lien' : 'Nouveau lien'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <p class="re-lien-de">${echapper(nom(contacts.find((x) => x.id === moi)))} et…</p>
    <div class="gr-champ re-personne"><span>Personne</span>
      <span class="so-champ-h"><input type="search" name="chercher" placeholder="Chercher" autocomplete="off" aria-label="Chercher une personne"><button type="button" class="gr-icone" id="re-nouvelle-personne" aria-label="Nouvelle personne">${svg('plus')}</button></span>
      <select name="autre" required aria-label="Personne"></select></div>
    <fieldset class="gr-groupe"><legend>Lien</legend><div class="gr-puces">${[...TYPES_LIENS, 'Enfant', 'Aime'].map((t) => `<label class="gr-puce"><input type="radio" name="type" value="${t}" ${choisi === t ? 'checked' : ''}>${ICONE_LIEN[t] ? svg(ICONE_LIEN[t]) : ''}${LIBELLE_PUCE[t] ?? t}</label>`).join('')}</div></fieldset>
    <div class="gr-deux"><label class="gr-champ">Depuis<input name="debut" autocomplete="off" inputmode="numeric" placeholder="2019 ou 2019-09" value="${echapper(l.debut ?? '')}"></label>
      <label class="gr-champ">Jusqu’à<input name="fin" autocomplete="off" inputmode="numeric" placeholder="vide = encore" value="${echapper(l.fin ?? '')}"></label></div>
    <label class="gr-champ">Note<input name="note" autocomplete="off" placeholder="Ex. collège, club de badminton" value="${echapper(l.note ?? '')}"></label>
    <div class="gr-actions">${lien ? `<button type="button" class="gr-icone gr-icone-discrete" id="re-supprimer-lien" aria-label="Supprimer le lien">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-pilule">Enregistrer</button></div></form>`;
  const form = dlg.querySelector('form');
  // la liste des personnes se filtre en tapant ; « + » crée une personne sans quitter ce lien
  let choix = autre;
  const remplir = () => {
    const mot = form.chercher.value.trim().toLowerCase(), cible = form.autre.value || choix;
    const l = liste.filter((x) => x.id === cible || !mot || nom(x).toLowerCase().includes(mot)).sort((x, y) => nom(x).localeCompare(nom(y), 'fr'));
    form.autre.innerHTML = `<option value=""></option>${l.map((x) => `<option value="${x.id}" ${x.id === cible ? 'selected' : ''}>${echapper(nom(x))}</option>`).join('')}`;
  };
  remplir();
  form.chercher.addEventListener('input', remplir);
  form.autre.addEventListener('change', () => { choix = form.autre.value; });
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === form.chercher) e.preventDefault(); });
  dlg.querySelector('#re-nouvelle-personne').addEventListener('click', async () => {
    const { ouvrirEdition } = await import('./contacts.js');
    ouvrirEdition(svg, null, liste, async (n) => { if (!n) return; liste = [...liste, n]; choix = n.id; form.chercher.value = ''; remplir(); });
  });
  for (const n of ['debut', 'fin']) form[n].addEventListener('input', () => form[n].setCustomValidity(''));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const debut = form.debut.value.trim(), fin = form.fin.value.trim();
    for (const [n, v] of [['debut', debut], ['fin', fin]]) if (v && !dateValide(v)) { form[n].setCustomValidity('Année (2019), mois (2019-09) ou jour (2019-09-03)'); form[n].reportValidity(); return; }
    if (!form.autre.value) return;
    const enfant = form.type.value === 'Enfant', aime = form.type.value === 'Aime', inverse = enfant || aime;
    await enregistrerObjet({ ...l, a: inverse ? form.autre.value : moi, b: inverse ? moi : form.autre.value, type: enfant ? 'Parent' : aime ? 'Sens unique' : form.type.value || 'Autre', debut, fin, note: form.note.value.trim(), modifie: Date.now() });
    dlg.close(); apres();
  });
  dlg.querySelector('#re-supprimer-lien')?.addEventListener('click', async () => { if (!confirm('Supprimer ce lien ?')) return; await supprimerObjet(l.id); dlg.close(); apres(); });
  dlg.showModal();
}
