// Beauté › Parfums : mes parfums avec leurs notes de tête, de cœur et de fond (des étiquettes), ma note, mon avis,
// la tenue et les occasions où je le porte. « Mes odeurs » montre les notes que j'aime le plus (moyenne des notes
// des parfums qui les contiennent) pour retrouver les odeurs exactes que j'aime.
// Les parfums sont des objets « beaute » du rayon « Parfum » : même base, même synchronisation que le reste.
import { deuxPhotos } from '../garde-robe/camera.js';
import { echapper, preparerFenetre, supprimerAnnulable, plat, informer } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, lirePhoto, nouvelId, reduirePhoto, montrerPhotos } from '../garde-robe/donnees.js';
import { TEINTES_SAISON } from '../garde-robe/listes.js';
import { RAYONS } from './inventaire.js';
import { apercuLien } from '../garde-robe/synchro.js';
import { lienValide } from '../relations/envies.js';
import { notesDuTexte } from './notes-parfum.js';
import { compterFamilles } from './familles-parfum.js';
import { anneauSimple } from '../garde-robe/stats.js';
import { champSens, brancherSens, lireSens, champPrefere, brancherPrefere, lirePrefere } from './je-sens.js';
import { sentirParfum, lirePhotoFlacon, SANS_NOM } from './flacon-rapide.js';
import { chercherLien, proposerLiens } from './trouver-lien.js';
import { champContenance, brancherContenance, contenanceDuTexte, prixAux100 } from './contenance.js';
import { MARQUES, nomPropre, typeDuTexte } from './lire-flacon.js';
import { ficheDemandee } from '../garde-robe/cible.js';

const TEINTES_FAMILLE = { 'Fraîche': 'var(--d-ciel)', 'Fruitée': 'var(--d-corail)', Florale: 'var(--sp-choix)', Gourmande: 'var(--d-miel)', 'Boisée': 'var(--d-menthe)', 'Ambrée': 'var(--d-lavande)' };
const jourMeme = () => new Date().toLocaleDateString('sv-SE');
// porté ce jour-là, ou retiré si je retouche ; les dates restent triées
export const basculerPorte = (p, d = jourMeme()) => ({ ...p, portes: p.portes?.includes(d) ? p.portes.filter((x) => x !== d) : [...(p.portes ?? []), d].sort() });

export const NIVEAUX_NOTES = [['tete', 'Notes de tête'], ['coeur', 'Notes de cœur'], ['fond', 'Notes de fond']];
export const NOTES = ['Bergamote', 'Citron', 'Orange', 'Mandarine', 'Pamplemousse', 'Citron vert', 'Néroli', 'Poire', 'Pomme', 'Pêche', 'Abricot', 'Litchi', 'Framboise', 'Cassis',
  'Fruits rouges', 'Cerise', 'Fraise', 'Figue', 'Ananas', 'Coco', 'Rose', 'Jasmin', 'Fleur d’oranger', 'Pivoine', 'Muguet', 'Freesia', 'Iris', 'Violette', 'Ylang-ylang', 'Tubéreuse',
  'Gardénia', 'Lavande', 'Vanille', 'Caramel', 'Praliné', 'Chocolat', 'Café', 'Miel', 'Lait', 'Amande', 'Tonka', 'Musc', 'Ambre', 'Santal', 'Cèdre', 'Vétiver', 'Patchouli', 'Oud',
  'Cuir', 'Encens', 'Cannelle', 'Poivre rose', 'Gingembre', 'Cardamome', 'Menthe', 'Thé', 'Sel marin', 'Accord aquatique', 'Herbe coupée'];
export const OCCASIONS = ['Quotidien', 'Travail', 'Soirée', 'Rendez-vous', 'Détente', 'Sport', 'Vacances'];
// Je note l'odeur à deux moments (je ne sais pas isoler chaque ingrédient) : au flacon (c'est pareil sur la peau au début), puis après un moment.
export const SOUS_NOTES = [['flacon', 'Au flacon'], ['apres', 'Après un moment'], ['sillage', 'Sillage'], ['tenue', 'Tenue'], ['fraicheur', 'Fraîcheur']];
export const moyenneNotes = (notes) => { const v = Object.values(notes ?? {}).filter((x) => x > 0); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; };
const SAISONS = Object.keys(TEINTES_SAISON);

// Mêmes ingrédients écrits de plusieurs façons : regroupés pour que les chiffres ne se dispersent pas.
export const SYNONYMES = { 'Vetivier': 'Vétiver', 'Bois de santal': 'Santal', 'Noix de coco': 'Coco', 'Fleur d\'oranger': 'Fleur d’oranger' };
export const canon = (n) => SYNONYMES[n] ?? n;
// Les notes de tête se jugent sur l'odeur au flacon ; le cœur et le fond sur l'odeur après un moment.
// Jamais la note globale du parfum (sillage, tenue, fraîcheur n'y ont pas leur place). Anciennes fiches : l'ancienne note « Odeur » compte pour « après un moment ».
const moy2 = (l) => { const v = l.filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
const borne = (n) => Math.max(1, Math.min(5, n));
// « Je préfère le début / la fin » (au flacon) écarte la note d'une demi-étoile de chaque côté : le début compte pour la tête, la fin pour le cœur et le fond.
// La fin au flacon ne dit pas tout du fond : tant que je n'ai pas noté « après un moment », elle ne pèse que la moitié d'un avis.
const SENS_PREFERE = { debut: 0.5, fin: -0.5 };
export function odeurDe(p, niv) {
  const n = p.notes ?? {}, e = SENS_PREFERE[p.prefere] ?? 0;
  if (niv === 'tete') return n.flacon ? { note: borne(n.flacon + e), poids: 1 } : { note: n.odeur || 0, poids: 1 };
  if (n.apres || n.odeur) return { note: n.apres || n.odeur, poids: 1 };
  return n.flacon && e ? { note: borne(n.flacon - e), poids: 0.5 } : { note: 0, poids: 0 };
}
// une odeur que je reconnais : j'aime = 5, je n'aime pas = 1, sinon la note du parfum au flacon
const noteSentie = (p, s) => (s.avis > 0 ? 5 : s.avis < 0 ? 1 : p.notes?.flacon || p.notes?.odeur || 0);
const NIVEAUX_STATS = [...NIVEAUX_NOTES, ['sens', 'Senti']];
export const POIDS_PRUDENCE = 3;   // un ingrédient vu dans 1 ou 2 parfums est ramené vers ma moyenne ; à partir de ~10 parfums, il pèse presque tout son poids
export const SEUIL_FIABLE = 3;     // en dessous de 3 parfums : « pas assez de données »
// Pour chaque note, séparément pour la tête, le cœur et le fond (une vanille de fond n'est pas une vanille de tête) :
// écart entre la note « Odeur » moyenne des parfums qui la contiennent et ma note « Odeur » moyenne sur tous mes parfums.
export function scoresOdeurs(parfums, niveau = null) {
  const generale = {};
  for (const [niv] of NIVEAUX_NOTES) { const l = parfums.map((p) => odeurDe(p, niv)).filter((x) => x.note > 0), pds = l.reduce((a, x) => a + x.poids, 0); generale[niv] = pds ? l.reduce((a, x) => a + x.note * x.poids, 0) / pds : 0; }
  generale.sens = moy2(parfums.map((p) => p.notes?.flacon || p.notes?.odeur || 0)) || 3;
  const t = new Map();
  for (const p of parfums) {
    for (const [niv] of NIVEAUX_NOTES) {
      if (niveau && niv !== niveau) continue;
      const { note, poids } = odeurDe(p, niv); if (!note) continue;
      for (const brut of new Set((p[niv] ?? []).map(canon))) { const cle = niv + '|' + brut; const e = t.get(cle) ?? { nom: brut, niveau: niv, somme: 0, poids: 0, nb: 0 }; e.somme += note * poids; e.poids += poids; e.nb++; t.set(cle, e); }
    }
    if (!niveau || niveau === 'sens') for (const s of p.sens ?? []) { const note = noteSentie(p, s); if (!note) continue; const brut = canon(s.nom), cle = 'sens|' + brut, e = t.get(cle) ?? { nom: brut, niveau: 'sens', somme: 0, poids: 0, nb: 0 }; e.somme += note; e.poids++; e.nb++; t.set(cle, e); }
  }
  return [...t.values()].map((e) => { const g = generale[e.niveau], ajuste = (e.somme + POIDS_PRUDENCE * g) / (e.poids + POIDS_PRUDENCE); return { nom: e.nom, niveau: e.niveau, moyenne: e.somme / e.poids, ecart: ajuste - g, nb: e.nb, fiable: e.nb >= SEUIL_FIABLE }; })
    .sort((a, b) => b.ecart - a.ecart || b.nb - a.nb || a.nom.localeCompare(b.nom, 'fr'));
}
const notesDites = (p) => NIVEAUX_NOTES.flatMap(([niv]) => (p[niv] ?? []).map(canon));   // tête, cœur et fond, sans « Je sens »
const toutesLesNotes = (p) => [...NIVEAUX_NOTES.flatMap(([niv]) => (p[niv] ?? []).map(canon)), ...(p.sens ?? []).map((s) => canon(s.nom))];
const signe = (n) => (n > 0.05 ? '+' : n < -0.05 ? '−' : '') + virgule(Math.abs(n));
const virgule = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
const etoiles = (svg, n) => `<span class="lo-etoiles-lecture" role="img" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map((i) => { const f = Math.max(0, Math.min(1, n - (i - 1))); return `<span${f >= 1 ? ' data-pleine' : f > 0 ? ` data-part style="--f:${Math.round(f * 100)}%"` : ''}>${svg('etoile')}${f > 0 && f < 1 ? svg('etoile') : ''}</span>`; }).join('')}</span>`;

const STATUTS = ['Essayé', 'En cours', 'Fini'];   // « Essayé » : senti et noté, mais pas à moi (souvent lié à ma wishlist)
const statutParfum = (p) => (STATUTS.includes(p.etat) ? p.etat : 'En cours');
const ongletDe = (p) => ({ 'Essayé': 'essayes', 'Fini': 'finis' })[p.etat] ?? 'cours';
export async function afficherParfums(conteneur, svg) {
  let parfums = [], recherche = '', onglet = 'cours';
  try { onglet = sessionStorage.getItem('reves-onglet-parfums') || 'cours'; } catch { /* par défaut */ }
  const charger = async () => { parfums = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'beaute' && o.rayon === 'Parfum'); };
  await charger();
  conteneur.innerHTML = `<div class="gr lo bt-parfums">
    <div class="sa-onglets" role="tablist" aria-label="Parfums">${[['cours', 'En cours'], ['essayes', 'Essayés'], ['finis', 'Finis'], ['stats', 'Stats']].map(([k, t]) => `<button type="button" role="tab" data-onglet="${k}" aria-selected="${k === onglet}">${t}</button>`).join('')}</div>
    <div class="gr-barre"><label class="gr-recherche">${svg('recherche')}<input type="search" id="pf-recherche" aria-label="Rechercher un parfum ou une odeur" placeholder="Rechercher" enterkeyhint="search"></label>
      <button type="button" class="gr-bouton-filtres gr-bouton-plein" id="pf-sentir" aria-label="Je sens un parfum : photo et note" title="Je sens un parfum">${svg('appareil')}</button></div>
    <section id="pf-odeurs"></section><div id="lo-liste"></div>
    <button type="button" class="gr-plus" id="bt-ajouter" aria-label="Ajouter un parfum">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.bt-parfums');

  function dessiner() {
    const scores = scoresOdeurs(parfums);
    const puce = (s) => `<button type="button" class="gr-puce${s.fiable ? '' : ' pf-peu'}" data-odeur="${echapper(s.nom)}" title="${s.nb} parfum${s.nb > 1 ? 's' : ''} · note moyenne ${virgule(s.moyenne)}${s.fiable ? '' : ' · pas assez de données'}" aria-pressed="${recherche.toLowerCase() === s.nom.toLowerCase()}">${echapper(s.nom)} <b>${signe(s.ecart)}</b> <small>${s.nb}</small></button>`;
    // chaque bloc est séparé par niveau : tête, cœur, fond
    const bloc = (titre, icone, garde, max) => {
      const lignes = NIVEAUX_STATS.map(([niv, nom]) => [nom, scores.filter((s) => s.niveau === niv && garde(s)).slice(0, max)]).filter(([, l]) => l.length);
      return lignes.length ? `<h2>${svg(icone)}<span>${titre}</span></h2>${lignes.map(([nom, l]) => `<div class="pf-niv"><h3>${nom.replace('Notes de ', '')}</h3><div class="gr-puces" role="group" aria-label="${titre} : ${nom.toLowerCase()}">${l.map(puce).join('')}</div></div>`).join('')}` : '';
    };
    const haut = bloc('Ce que j’aime : écart avec ma note moyenne', 'etoile', () => true, 99), bas = '';
    ecran.querySelectorAll('[data-onglet]').forEach((b) => b.setAttribute('aria-selected', b.dataset.onglet === onglet));
    ecran.querySelector('#pf-odeurs').hidden = onglet !== 'stats'; ecran.querySelector('#lo-liste').hidden = onglet === 'stats';
    const fam = compterFamilles(parfums.filter((p) => ongletDe(p) !== 'essayes').map(toutesLesNotes)), portes = parfums.filter((p) => p.portes?.length).sort((a, b) => b.portes.length - a.portes.length).slice(0, 8), maxP = portes[0]?.portes.length ?? 1;
    const familles = (fam.length ? `<section class="gr-stat pf-familles"><h2>Familles</h2><div class="gr-anneau-zoom"><div class="gr-anneau-vue">${anneauSimple(fam.map((x) => ({ ...x, hex: TEINTES_FAMILLE[x.nom] })), fam.reduce((t, x) => t + x.n, 0), 'notes', 'Familles olfactives')}</div></div><ul class="pf-legende">${fam.map((x) => `<li><i class="gr-pastille" style="--c:${TEINTES_FAMILLE[x.nom]}"></i>${x.nom}</li>`).join('')}</ul></section>` : '') + (portes.length ? `<section class="gr-stat"><h2>Les plus portés</h2><ul class="sa-barres">${portes.map((p) => `<li><span>${echapper(p.nom)}</span><span class="sa-piste"><i style="inline-size:${Math.round((p.portes.length / maxP) * 100)}%"></i></span><b>${p.portes.length}</b></li>`).join('')}</ul></section>` : '');
    ecran.querySelector('#pf-odeurs').innerHTML = familles + (haut || bas ? `<div class="gr-stat pf-odeurs">${haut}${bas}</div>` : '<p class="gr-vide">Note l’odeur de tes parfums pour voir quels ingrédients tu aimes.</p>');
    const f = plat(recherche.trim());
    const liste = parfums.filter((p) => ongletDe(p) === onglet).filter((p) => !f || [p.nom, p.marque, ...toutesLesNotes(p)].some((t) => plat(t).includes(f)))
      .sort((a, b) => !!b.sansNom - !!a.sansNom || (b.note ?? 0) - (a.note ?? 0) || (b.cree ?? 0) - (a.cree ?? 0));
    ecran.querySelector('#lo-liste').innerHTML = liste.length ? `<ul class="lo-cartes">${liste.map((p) => {
      const sous = [p.marque, p.type].filter(Boolean).join(' · ') || (p.sansNom ? new Date(p.cree).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '');
      return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-ouvrir="${p.id}">
        <span class="lo-icone${p.photoMaj ? ' lo-couv' : ''}"${p.photoMaj ? ` data-couv="${p.id}"` : ''}>${svg('beaute')}</span>
        <span class="lo-texte"><b>${echapper(p.nom)}</b>${sous ? `<small>${echapper(sous)}</small>` : ''}${prixAux100(p) ? `<small class="bt-aux100">${prixAux100(p)}</small>` : ''}${p.lienPropose && !p.lien ? '<small class="pf-a-verifier">Vérifier le lien</small>' : ''}${p.note ? `<span class="lo-ligne">${etoiles(svg, p.note)}</span>` : ''}</span></button></li>`;
    }).join('')}</ul>` : `<div class="gr-vide">${f ? 'Aucun parfum ne correspond.' : `<button type="button" class="gr-pilule" data-plus>${svg('plus')}<span>${parfums.length ? 'Ajouter un parfum' : 'Mon premier parfum'}</span></button>`}</div>`;
    chargerPochettes();
  }
  const chargerPochettes = () => montrerPhotos(ecran);
  const recharger = async () => { await charger(); dessiner(); proposerLiens(parfums, () => { if (ecran.isConnected) recharger(); }); };
  const voirNeuf = async (n) => { if (n) { onglet = ongletDe(n); recherche = ecran.querySelector('#pf-recherche').value = ''; } await recharger(); };   // le nouveau parfum se voit tout de suite, dans son onglet
  ecran.querySelector('#pf-recherche').addEventListener('input', (e) => { recherche = e.target.value; dessiner(); });
  ecran.addEventListener('click', (e) => {
    const on = e.target.closest('[data-onglet]'); if (on) { onglet = on.dataset.onglet; try { sessionStorage.setItem('reves-onglet-parfums', onglet); } catch { /* non gardé */ } return dessiner(); }
    const o = e.target.closest('[data-odeur]');
    if (o) { const n = o.dataset.odeur; recherche = recherche.toLowerCase() === n.toLowerCase() ? '' : n; ecran.querySelector('#pf-recherche').value = recherche; return dessiner(); }
    const ouvrir = e.target.closest('[data-ouvrir]');
    if (ouvrir) return ouvrirParfum(svg, parfums.find((p) => p.id === ouvrir.dataset.ouvrir), parfums, recharger);
    if (e.target.closest('#pf-sentir')) return sentirParfum(svg, { connues: [...new Set([...parfums.flatMap(toutesLesNotes), ...NOTES])], marques: marquesDe(parfums),
      apres: async (garde) => { if (garde) { onglet = 'essayes'; recherche = ecran.querySelector('#pf-recherche').value = ''; } await recharger(); } });   // l'onglet Essayés montre le parfum que je viens de sentir
    if (e.target.closest('#bt-ajouter')) return ouvrirParfum(svg, null, parfums, voirNeuf, { essayes: 'Essayé', finis: 'Fini' }[onglet]);
  });
  const surSynchro = (e) => { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', surSynchro); if (e.detail?.parfum) voirNeuf(e.detail.parfum); else recharger(); };
  window.addEventListener('gr-synchronise', surSynchro);
  let aOuvrir = null; try { aOuvrir = sessionStorage.getItem('reves-parfum-ouvrir'); sessionStorage.removeItem('reves-parfum-ouvrir'); } catch { /* ignoré */ }
  const vise = (aOuvrir && parfums.find((p) => p.id === aOuvrir)) || ficheDemandee(parfums); if (vise) onglet = ongletDe(vise);   // venu de la wishlist
  dessiner(); proposerLiens(parfums, () => { if (ecran.isConnected) recharger(); }); if (vise) ouvrirParfum(svg, vise, parfums, recharger);
}

const marquesDe = (l) => [...new Set([...l.map((p) => p.marque).filter(Boolean), ...MARQUES])].sort((a, b) => a.localeCompare(b, 'fr'));

// Fiche d'un parfum
// page : { lien, titre, lu }, une page de boutique partagée vers l'appli : la fiche neuve se remplit avec elle
export async function recevoirParfum(svg, page) {
  const parfums = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'beaute' && o.rayon === 'Parfum'), deja = parfums.find((p) => p.lien === page.lien);
  ouvrirParfum(svg, deja ?? null, parfums, (n) => window.dispatchEvent(new CustomEvent('gr-synchronise', { detail: { parfum: n } })), 'En cours', deja ? null : page);   // déjà noté : sa fiche s'ouvre, pas de doublon
}
function ouvrirParfum(svg, element, parfums, apres, etat = 'En cours', page = null) {
  const dlg = preparerFenetre('pf-dlg');
  dlg.setAttribute('aria-labelledby', 'pf-titre-dlg');
  const p = element ? structuredClone(element) : { id: nouvelId(), nature: 'beaute', rayon: 'Parfum', nom: '', etat, type: RAYONS.Parfum[0], cree: Date.now() };
  if (p.notes?.odeur && !p.notes.apres) { p.notes.apres = p.notes.odeur; delete p.notes.odeur; }   // ancienne note « Odeur » → « Après un moment »
  const connues = [...new Set([...NOTES, ...parfums.flatMap(notesDites)])], senties = [...new Set([...parfums.flatMap((x) => (x.sens ?? []).map((s) => s.nom)), ...connues])];
  const radios = (nom, valeurs, choisie) => `<div class="gr-puces">${valeurs.map((v) => `<label class="gr-puce"><input type="radio" name="${nom}" value="${echapper(v)}" ${v === choisie ? 'checked' : ''}>${echapper(v)}</label>`).join('')}</div>`;
  const cases = (nom, valeurs, choisies, teintes = null) => `<div class="gr-puces">${valeurs.map((v) => `<label class="gr-puce"${teintes?.[v] ? ` data-teinte style="--teinte:${teintes[v]}"` : ''}><input type="checkbox" name="${nom}" value="${echapper(v)}" ${choisies.includes(v) ? 'checked' : ''}>${echapper(v)}</label>`).join('')}</div>`;
  const niveau = ([cle, titre]) => {
    const choisies = p[cle] ?? [];
    return `<fieldset class="gr-groupe pf-niveau" data-niveau="${cle}"><legend>${titre}</legend><div class="gr-puces lo-choix">
      ${[...new Set([...choisies, ...connues])].map((n) => `<label class="gr-puce"><input type="checkbox" name="${cle}" value="${echapper(n)}" ${choisies.includes(n) ? 'checked' : ''}>${echapper(n)}</label>`).join('')}
      <label class="gr-recherche lo-cherche-champ">${svg('recherche')}<input type="search" class="lo-cherche" data-cherche autocomplete="off" placeholder="Chercher ou ajouter" aria-label="Chercher ou ajouter une note"></label></div></fieldset>`;
  };
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="pf-titre-dlg">${element && !p.sansNom ? echapper(p.nom) : element ? 'Parfum' : 'Nouveau parfum'}</h1><span></span>${element ? `<button type="button" class="gr-icone gr-icone-discrete pf-porte" id="pf-porte" aria-pressed="${!!p.portes?.includes(jourMeme())}" aria-label="Porté aujourd’hui" title="Porté aujourd’hui">${svg('jour')}</button>` : ''}<button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" autocomplete="off" value="${echapper(p.sansNom ? '' : p.nom)}"></label>
    <label class="gr-champ">Marque<input name="marque" autocomplete="off" value="${echapper(p.marque ?? '')}"></label>
    <label class="gr-champ">Lien<span class="ev-lien-ligne"><input name="lien" autocomplete="off" inputmode="url" placeholder="Colle un lien" value="${echapper(p.lien ?? '')}">
      <button type="button" class="gr-rond" id="pf-chercher" aria-label="Chercher ce parfum sur internet" title="Chercher sur internet">${svg('recherche')}</button>
      <button type="button" class="gr-rond" id="pf-recuperer" aria-label="Récupérer les notes, la marque et la photo du lien">${svg('synchro')}</button></span></label>
    <p class="ev-statut" id="pf-statut" role="status" aria-live="polite" hidden></p>
    <div class="pf-verifier" id="pf-verifier" hidden></div>
    <fieldset class="gr-groupe pf-remplacer" hidden><legend>Remplacer</legend><div class="gr-puces"></div></fieldset>
    <div class="lo-zone-photo"><span class="lo-couv lo-apercu" id="pf-apercu">${svg('beaute')}</span>
      ${deuxPhotos(svg, 'id="pf-fichier"')}
      <button type="button" class="gr-icone" id="pf-lire-photo" aria-label="Lire le nom sur la photo" title="Lire le nom sur la photo" hidden>${svg('scanner')}</button>
      <button type="button" class="gr-icone gr-icone-discrete" id="pf-retirer-photo" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button></div>
    <label class="gr-champ">Prix (€)<input name="prix" type="number" inputmode="decimal" min="0" step="0.01" value="${p.prix ?? ''}"></label>
    ${champContenance(p)}
    <fieldset class="gr-groupe"><legend>Type</legend>${radios('type', RAYONS.Parfum, p.type)}</fieldset>
    <fieldset class="gr-groupe"><legend>Statut</legend>${radios('etat', STATUTS, statutParfum(p))}</fieldset>
    ${NIVEAUX_NOTES.map(niveau).join('')}
    <fieldset class="gr-groupe lo-note-globale"><legend>Mes notes</legend>${SOUS_NOTES.map(([k, nom]) => `<div class="pf-sousnote"><span>${nom}</span><div class="lo-etoiles" data-sous data-n="${p.notes?.[k] ?? 0}">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="n_${k}" value="${i}" ${p.notes?.[k] === i ? 'checked' : ''}><span class="sr">${nom} ${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div></div>`).join('')}<p class="pf-moyenne">Note globale <b data-moyenne>${p.note ? virgule(p.note) : '–'}</b></p></fieldset>
    ${champPrefere(p.prefere)}${champSens(svg, senties, p.sens)}
    <label class="gr-champ">Mon avis<textarea name="avis" rows="3">${echapper(p.avis ?? '')}</textarea></label>
    <label class="gr-champ">Ma tenue avec ce parfum<input name="tenue" autocomplete="off" value="${echapper(p.tenue ?? '')}"></label>
    <fieldset class="gr-groupe"><legend>Occasions</legend>${cases('occasion', [...new Set([...OCCASIONS, ...(p.occasions ?? [])])], p.occasions ?? [])}</fieldset>
    <fieldset class="gr-groupe"><legend>Saisons</legend>${cases('saison', SAISONS, p.saisons ?? [], TEINTES_SAISON)}</fieldset>
    <div class="gr-actions">${element ? `<button type="button" class="gr-icone gr-icone-discrete" id="pf-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form'); brancherContenance(form); brancherSens(form, svg); brancherPrefere(form);
  form.querySelector('#pf-porte')?.addEventListener('click', async (ev) => { const b = ev.currentTarget; Object.assign(p, basculerPorte(p)); b.setAttribute('aria-pressed', String(p.portes.includes(jourMeme()))); if (navigator.vibrate) navigator.vibrate(10); await enregistrerObjet({ ...element, portes: p.portes, modifie: Date.now() }); await apres(); });

  // notes : on ne voit que ce qui est choisi ; toucher le champ déplie la liste, taper filtre, Entrée ajoute une note qui n'existe pas encore
  const remplir = {};
  form.querySelectorAll('.pf-niveau .lo-choix').forEach((c) => {
    const champ = c.querySelector('[data-cherche]'), cle = c.closest('.pf-niveau').dataset.niveau;
    // suggestions : seulement à partir de 2 lettres ; ce qui est déjà choisi reste affiché
    const filtrer = (q) => { const m = plat(q.trim()); c.querySelectorAll('.gr-puce').forEach((l) => { l.hidden = !l.querySelector('input:checked') && !(m.length >= 2 && plat(l.textContent).includes(m)); }); };
    const fermer = () => { champ.value = ''; filtrer(''); c.classList.remove('ouvert'); };
    filtrer('');
    champ.addEventListener('input', () => { filtrer(champ.value); c.classList.add('ouvert'); });
    champ.addEventListener('focus', () => c.classList.add('ouvert'));
    champ.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== champ && !c.contains(document.activeElement)) fermer(); }, 150));
    c.addEventListener('change', (ev) => { if (ev.target === champ) return; champ.value = ''; filtrer(''); champ.focus(); });   // un nom choisi : le texte s'efface, je peux en taper un autre
    champ.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return; ev.preventDefault();
      const nom = champ.value.trim(); if (!nom) return;
      cocher(nom); champ.value = ''; filtrer('');
    });
    const cocher = (nom) => {
      const deja = [...c.querySelectorAll('.gr-puce')].find((l) => l.textContent.trim().toLowerCase() === nom.toLowerCase());
      if (deja) deja.querySelector('input').checked = true;
      else { const l = document.createElement('label'); l.className = 'gr-puce'; l.innerHTML = `<input type="checkbox" name="${cle}" checked>`; l.querySelector('input').value = nom; l.append(nom); c.insertBefore(l, champ.closest('label')); }
    };
    remplir[cle] = (noms) => { if (c.querySelector('.gr-puce input:checked')) return false; noms.forEach(cocher); filtrer(''); return noms.length > 0; };   // jamais par-dessus mes propres notes
  });
  const lireNotes = () => Object.fromEntries(SOUS_NOTES.map(([k]) => [k, Number(form.querySelector(`[name=n_${k}]:checked`)?.value) || 0]).filter(([, v]) => v));
  form.addEventListener('change', () => {
    dlg.querySelectorAll('[data-sous]').forEach((d) => { d.dataset.n = d.querySelector(':checked')?.value || 0; });
    const m = moyenneNotes(lireNotes()); dlg.querySelector('[data-moyenne]').textContent = m ? virgule(m) : '–';
  });

  // photo : réduite, gardée sur l'appareil et mon Drive
  let photo = null;   // nouvelle image (Blob), ou 'retirer'
  const apercu = form.querySelector('#pf-apercu'), retirer = form.querySelector('#pf-retirer-photo');
  const montrer = (url) => { apercu.innerHTML = url ? `<img src="${url}" alt="">` : svg('beaute'); retirer.hidden = form.querySelector('#pf-lire-photo').hidden = !url; };
  let ancienne = '', original = null;   // la photo d'avant, et l'image entière pour y lire le nom
  if (p.photoMaj) lirePhoto(p.id).then((b) => { if (b && !photo) { original = b; montrer(ancienne = URL.createObjectURL(b)); } }).catch(() => {});
  form.querySelector('#pf-fichier').addEventListener('change', async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; original = f; photo = await reduirePhoto(f, 900); montrer(URL.createObjectURL(photo)); if (!form.nom.value.trim()) lancer(form.querySelector('#pf-lire-photo'), lireLaPhoto); });
  retirer.addEventListener('click', () => { photo = 'retirer'; original = null; montrer(''); });

  // ---------- compléter ou remplacer ----------
  // Un champ vide est rempli. Un champ déjà rempli a son bouton : un toucher met la nouvelle valeur, un autre remet l'ancienne.
  // Rien n'est jamais remplacé sans moi.
  let typeTouche = false; form.addEventListener('change', (e) => { if (e.target.name === 'type') typeTouche = true; });
  const CHAMPS = { photo: ['Photo', () => (apercu.querySelector('img') ? { photo, url: apercu.querySelector('img').src } : null), (v) => { photo = v.photo; montrer(v.url); }],
    nom: ['Nom', () => form.nom.value.trim(), (v) => { form.nom.value = v; }], marque: ['Marque', () => form.marque.value.trim(), (v) => { form.marque.value = v; }],
    type: ['Type', () => form.type.value, (v) => form.querySelectorAll('[name=type]').forEach((x) => { x.checked = x.value === v; })], prix: ['Prix', () => form.prix.value, (v) => { form.prix.value = v; }] };
  const proposer = (r) => {
    const zone = form.querySelector('.pf-remplacer'), puces = zone.querySelector('.gr-puces'), trouve = []; puces.replaceChildren();
    for (const [k, [titre, lire, ecrire]] of Object.entries(CHAMPS)) {
      const neuf = r[k], avant = lire(); if (!neuf) continue;
      if (!avant || (k === 'type' && !element && !typeTouche)) { if (avant !== neuf) { ecrire(neuf); trouve.push(titre.toLowerCase()); } continue; }
      if (k !== 'photo' && plat(String(avant)) === plat(String(neuf)) || (k === 'prix' && Number(avant) === Number(neuf))) continue;
      const b = document.createElement('button'), mettre = (oui) => { b.setAttribute('aria-pressed', String(oui)); ecrire(oui ? neuf : avant); };
      b.type = 'button'; b.className = 'gr-puce'; b.dataset.remplacer = k; b.innerHTML = `<span>${titre}${k === 'photo' ? '' : ' : ' + echapper(k === 'prix' ? String(neuf).replace('.', ',') + ' €' : neuf)}</span>`; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => mettre(b.getAttribute('aria-pressed') !== 'true')); puces.append(b);
    }
    zone.hidden = !puces.childElementCount; return trouve;
  };
  // Lien trouvé par l'appli : à ouvrir, puis à garder ou à refuser. Il ne remplit et ne remplace rien.
  const verifier = () => {
    const z = form.querySelector('#pf-verifier'), l = p.lienPropose; z.hidden = !l; if (!l) return z.replaceChildren();
    z.innerHTML = `<b>Vérifie le lien</b><span>${echapper(l.titre)}</span><a class="gr-rond" href="${echapper(l.url)}" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le lien">${svg('lien')}</a><button type="button" class="gr-rond" data-lien="oui" aria-label="Garder ce lien">${svg('coche')}</button><button type="button" class="gr-rond" data-lien="non" aria-label="Refuser ce lien">${svg('fermer')}</button>`;
  };
  form.querySelector('#pf-verifier').addEventListener('click', (e) => { const b = e.target.closest('[data-lien]'); if (!b) return; if (b.dataset.lien === 'oui') form.lien.value = p.lienPropose.url; p.lienPropose = null; verifier(); });
  if (!p.lien) verifier();
  form.querySelector('#pf-chercher').addEventListener('click', (ev) => {
    const nom = form.nom.value.trim(), marque = form.marque.value.trim(), etat = form.querySelector('#pf-statut'), dire = (t) => { etat.hidden = !t; etat.textContent = t; };
    if (!nom && !marque) return informer('Écris d’abord le nom et la marque');
    lancer(ev.currentTarget, async () => {
      dire('Je cherche un lien…'); let l = null, panne = false; if (nom && marque) l = await chercherLien(nom, marque).catch(() => { panne = true; return null; });
      if (nom && marque && !panne) p.lienCherche = Date.now();
      if (l) { p.lienPropose = l; dire(''); return verifier(); }
      etat.hidden = false; etat.innerHTML = `${panne ? 'La recherche ne répond pas' : 'Aucun lien sûr trouvé'}. <a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent([marque, nom, 'parfum'].filter(Boolean).join(' '))}">Chercher sur Google</a>`;
    });
  });
  async function lireLaPhoto() {
    const dire = (t) => { const e = form.querySelector('#pf-statut'); e.hidden = !t; e.textContent = t; };
    dire('Je lis la photo…'); const r = original && await lirePhotoFlacon(original, marquesDe(parfums)).catch(() => null);
    if (!r) return dire('Cette photo n’a pas pu être lue');
    if (!r.nom && !r.marque && !r.type) return dire('Rien de lisible sur cette photo');
    const t = proposer(r); dire(t.length ? `Trouvé : ${t.join(', ')}` : form.querySelector('.pf-remplacer').hidden ? 'Rien de nouveau sur cette photo' : '');
  }
  form.querySelector('#pf-lire-photo').addEventListener('click', (ev) => lancer(ev.currentTarget, lireLaPhoto));
  // lien de la boutique : nom, marque, photo et notes, seulement là où c'est vide
  let photoDuLien = null, lecture = null;   // lecture du lien en cours : enregistrer l'attend, sinon la photo serait perdue
  function lancer(bouton, travail) { if (lecture) return; bouton.setAttribute('aria-busy', 'true'); lecture = travail().finally(() => { lecture = null; bouton.removeAttribute('aria-busy'); }); }
  form.querySelector('#pf-recuperer').addEventListener('click', (ev) => lancer(ev.currentTarget, () => lireLien()));
  async function lireLien({ lu, titre = '' } = {}) {
    const etat = form.querySelector('#pf-statut'), dire = (t) => { etat.hidden = !t; etat.textContent = t; }, url = form.lien.value.trim();
    if (!lienValide(url)) return dire('Colle une adresse qui commence par https://');
    dire('Je regarde le lien…');
    try {
      const vu = await apercuLien(url, lu?.data ? { sansPhoto: true } : {}).catch((e) => { if (!lu && !titre) throw e; return { titre, parfum: '' }; }), r = lu ? { ...vu, ...lu, data: lu.data ?? vu.data, type: lu.data ? lu.type : vu.type, prix: lu.prix || vu.prix } : vu, neuf = { nom: r.titre ? nomPropre(r.titre, r.marque).slice(0, 160) : '', marque: r.marque ?? '', type: typeDuTexte(r.titre ?? ''), prix: Number(r.prix) > 0 ? r.prix : '' };
      if (r.data && r.data !== photoDuLien) { photoDuLien = r.data; const b = await reduirePhoto(new File([Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))], 'lien', { type: r.type || 'image/jpeg' }), 900); neuf.photo = { photo: b, url: URL.createObjectURL(b) }; }
      const trouve = proposer(neuf), ml = contenanceDuTexte(r.titre); if (ml && !form.contenance.value) { form.contenance.value = ml.n; form.contenance.dispatchEvent(new Event('input', { bubbles: true })); trouve.push('contenance'); }
      const notes = notesDuTexte(r.parfum, [...connues, ...Object.keys(SYNONYMES)], canon);
      if (notes && NIVEAUX_NOTES.map(([k]) => remplir[k](notes[k])).some(Boolean)) trouve.push('notes');
      dire(r.parfum === undefined ? 'Notes : le script Drive doit être mis à jour' : trouve.length ? `Trouvé : ${trouve.join(', ')}` : notes ? 'Rien de nouveau trouvé sur cette page' : 'Cette page ne donne pas ses notes');
    } catch (err) { dire(err.message); }
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (lecture) { if (form.dataset.envoi) return; form.dataset.envoi = '1'; await Promise.race([lecture, new Promise((k) => setTimeout(k, 20000))]); delete form.dataset.envoi; if (!dlg.open || !form.isConnected) return; }
    if (!element && !photo && contenu() === depart) return dlg.close();   // rien de rempli : rien à garder
    const nom = form.nom.value.trim();
    const coche = (n) => [...form.querySelectorAll(`[name=${n}]:checked`)].map((c) => c.value);
    const n = { ...p, nom: nom || SANS_NOM, sansNom: !nom, rapide: !!p.rapide && !(nom && form.lien.value.trim()), prefere: lirePrefere(form), sens: lireSens(form), marque: form.marque.value.trim(), lien: form.lien.value.trim(), contenance: Number(form.contenance.value) || null, unite: form.unite.value, prix: form.prix.value === '' ? null : Number(form.prix.value), type: form.type.value, etat: form.etat.value,
      tete: coche('tete'), coeur: coche('coeur'), fond: coche('fond'), notes: lireNotes(), note: moyenneNotes(lireNotes()), avis: form.avis.value.trim(),
      tenue: form.tenue.value.trim(), occasions: coche('occasion'), saisons: coche('saison'), modifie: Date.now(),
      ...(photo === 'retirer' ? { photoMaj: null } : photo ? { photoMaj: Date.now() } : {}) };
    // notes ou marque arrivées de la boutique pendant que la fiche était ouverte : je ne les efface pas
    const la = element && (await tousLesObjets()).find((o) => o.id === p.id && !o.supprime);
    if (la) { for (const k of ['tete', 'coeur', 'fond']) if (!(p[k] ?? []).length && !n[k].length && la[k]?.length) n[k] = la[k]; if (!p.marque && !n.marque && la.marque) n.marque = la.marque; if (la.lienPropose && p.lienPropose === undefined && !n.lien) Object.assign(n, { lienPropose: la.lienPropose, lienCherche: la.lienCherche }); }
    await enregistrerObjet(n);
    if (photo === 'retirer') await enregistrerPhoto(p.id, null); else if (photo) await enregistrerPhoto(p.id, photo);
    dlg.close(); apres(element ? null : n);
  });
  dlg.querySelector('#pf-supprimer')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(p, 'Parfum', svg); apres(); });
  const contenu = () => JSON.stringify([[...new FormData(form)].filter(([, v]) => typeof v === 'string'), lireSens(form), lirePrefere(form)]), depart = contenu();
  dlg.showModal();
  if (page) { form.lien.value = page.lien; lancer(form.querySelector('#pf-recuperer'), () => lireLien(page)); } else if (!element) form.nom.focus();
}
