// Sphère Maison › Courses, Repas et Recettes.
// Natures : « article » {nom, coche, prix, magasin} · « repas-jour » {jour, moment, nom, ingredients, recette} · « recette » {nom, ingredients, preparation, minutes, lien, photoMaj}
//   « courses-reglage » (id fixe) {rayons (mon ordre), prix {article: dernier prix}, fois {article: nombre d'ajouts}}
import { assister } from '../garde-robe/photo-infos.js';
import { echapper, supprimerAnnulable, annulable, preparerFenetre, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { champPhoto, poserPhotos } from '../garde-robe/champ-photo.js';
import { auj, plus, charger, vide } from './maison.js';

// « 200 g de farine » → 200, g, farine ; « 3 pommes » → 3, pommes. Un poids n'est pas un nombre d'articles : un seul paquet à payer.
const UNITE = '(kg|g|mg|l|cl|ml|dl|càs|cas|càc|cac|c\\. ?à ?[sc]\\.?|cuillères?(?: à (?:soupe|café))?|pincées?|tranches?|gousses?|sachets?|bottes?|verres?|poignées?)';
const QUANTITE = new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(?:${UNITE}(?=\\s)\\s+(?:de |d[’'])?|(?<=\\d)\\s+)(.+)$`);
function decouper(l) { const t = String(l).trim().toLowerCase(), r = QUANTITE.exec(t); return r ? { q: Number(r[1].replace(',', '.')), unite: r[2] ?? '', nom: r[3] } : { q: 1, unite: '', nom: t }; }
// Liste de courses : additionne les doublons (« 2 lait » + « lait » → « 3 lait ») ; sans quantité = 1.
export function fusionnerCourses(lignes) {
  const m = new Map();
  for (const l of lignes) {
    const t = String(l).trim().replace(/\s+/g, ' '); if (!t) continue;
    const { q, unite, nom } = decouper(t), cle = `${unite}|${nom}`, vu = m.get(cle);
    m.set(cle, { q: Math.round(((vu?.q ?? 0) + q) * 100) / 100, unite, nom });
  }
  return [...m.values()].map(({ q, unite, nom }) => (unite ? `${String(q).replace('.', ',')} ${unite} ${nom}` : q > 1 ? `${String(q).replace('.', ',')} ${nom}` : nom));
}
const base = (l) => decouper(l).nom;
const quantite = (l) => { const d = decouper(l); return d.unite ? 1 : d.q; };
const nombre = (v) => { const n = Number(String(v ?? '').replace(/\s|€/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

// Le rayon d'un article, lu dans son nom ; la liste suit l'ordre du magasin
export const RAYONS = ['Fruits et légumes', 'Boulangerie', 'Frais', 'Épicerie', 'Boissons', 'Surgelés', 'Hygiène', 'Entretien', 'Autre'];
const MOTS = [['Surgelés', /surgele|glace|frites|pizza/], ['Boissons', /\beau\b(?! de javel| micellaire)|\bjus\b|soda|coca\b|\bthes?\b|cafe|sirop|limonade|tisane|biere|vin\b/], ['Hygiène', /shampo|gel douche|savon|dentifrice|coton|deodorant|serviette|tampon|mouchoir|papier toilette|micellaire|creme solaire|creme hydratante|rasoir|demaquillant/], ['Entretien', /lessive|eponge|liquide vaisselle|javel|sac poubelle|nettoyant|adoucissant|eau de javel|papier alu|film alimentaire|ampoule|pile/],
  ['Boulangerie', /\bpain|baguette|brioche|croissant|\bmie\b/], ['Épicerie', /pate|\briz\b|semoule|farine|sucre|sel\b|huile|vinaigre|conserve|thon|sauce|puree|chocolat|biscuit|gateau|cracker|bonbon|cereale|lentille|pois chiche|epice|compote|confiture|miel|\bnoix\b|noisette|amande|olive|beurre de cacahuete|cacahuete|petits? pois en|mais\b|soupe|chips/],
  ['Frais', /\blaits?\b|petits? suisse|chorizo|sauciss|crevette|cabillaud|mascarpone|feta|tofu|yaourt|skyr|fromage|beurre|creme|oeuf|jambon|poulet|viande|steak|poisson|saumon|mozzarella|gruyere|emmental|dinde|lardon/],
  ['Fruits et légumes', /pomme|banane|tomate|salade|laitue|carotte|courgette|oignon|\bail\b|avocat|citron|orange|fraise|poire|raisin|concombre|poivron|champignon|epinard|brocoli|betterave|celeri|radis|navet|courge|potiron|clementine|mandarine|myrtille|framboise|cerise|prune|legume|fruit|patate|haricot|poireau|kiwi|melon|peche|mangue|ananas|basilic|persil|menthe|aubergine|chou|petits? pois|thym|coriandre|ciboulette|gingembre|echalote|endive|fenouil|figue|abricot|nectarine|pasteque|asperge/]];
export function rayonDe(nom) { const t = base(nom).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe'); return MOTS.find(([, r]) => r.test(t))?.[0] ?? 'Autre'; }
const ordreRayons = (reglage) => [...(reglage?.rayons ?? []).filter((r) => RAYONS.includes(r)), ...RAYONS.filter((r) => !(reglage?.rayons ?? []).includes(r))];
export function rangerCourses(articles, reglage) {
  const o = ordreRayons(reglage);
  return [...articles].sort((a, b) => Number(!!a.coche) - Number(!!b.coche) || o.indexOf(rayonDe(a.nom)) - o.indexOf(rayonDe(b.nom)) || (a.cree ?? 0) - (b.cree ?? 0));
}
// Total estimé : quantité × prix, pour ce qui n'est pas encore dans le panier
export const totalEstime = (articles) => Math.round(articles.filter((a) => !a.coche).reduce((t, a) => t + (nombre(a.prix) ?? 0) * quantite(a.nom), 0) * 100) / 100;

const REGLAGE = 'courses-reglage';
const lireReglage = async () => (await charger(REGLAGE))[0] ?? { id: REGLAGE, nature: REGLAGE, cree: Date.now() };
const ecrireReglage = async (m) => { const r = await lireReglage(); await enregistrerObjet({ ...r, ...m, modifie: Date.now() }); };
export async function ajouterArticles(noms, magasin = '') {
  const r = await lireReglage(), fois = { ...(r.fois ?? {}) }, t = Date.now();
  for (const [i, nom] of noms.entries()) { const b = base(nom); fois[b] = (fois[b] ?? 0) + 1; await enregistrerObjet({ id: nouvelId(), nature: 'article', nom, coche: false, prix: r.prix?.[b] ?? null, magasin, cree: t + i, modifie: t }); }
  await ecrireReglage({ fois });
}

// ---------- Courses ----------
let magasinVu = '';
export async function afficherCourses(conteneur, svg) {
  const dessiner = async () => {
    const [tous, reglage] = await Promise.all([charger('article'), lireReglage()]);
    const magasins = [...new Set(tous.map((a) => a.magasin).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')); if (!magasins.includes(magasinVu)) magasinVu = '';
    const articles = rangerCourses(tous.filter((a) => !magasinVu || a.magasin === magasinVu), reglage), presents = new Set(tous.filter((a) => !a.coche).map((a) => base(a.nom)));
    const connus = Object.entries(reglage.fois ?? {}).filter(([n]) => !presents.has(n)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n]) => n), total = totalEstime(articles);
    conteneur.innerHTML = `<div class="gr ma"><form class="ma-ajout" id="ma-form"><label class="gr-champ"><span class="sr">Ajouter un article</span><input name="nom" autocomplete="off" placeholder="2 lait, pain…" enterkeyhint="done"></label><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('plus')}</button></form>
      ${magasins.length ? `<div class="gr-puces" role="group" aria-label="Magasin">${magasins.map((m) => `<button type="button" class="gr-puce" data-magasin="${echapper(m)}" aria-pressed="${m === magasinVu}"><span>${echapper(m)}</span></button>`).join('')}</div>` : ''}
      ${connus.length ? `<div class="gr-puces ma-rapides">${connus.map((n) => `<button type="button" class="gr-puce" data-rapide="${echapper(n)}">${svg('plus')}<span>${echapper(n)}</span></button>`).join('')}</div>` : ''}
      <ul class="hb-liste ma-liste">${articles.map((a) => `<li class="hb-ligne${a.coche ? ' hb-fait' : ''}"><button type="button" class="hb-coche" data-coche="${a.id}" aria-pressed="${!!a.coche}" aria-label="${echapper(a.nom)}">${a.coche ? svg('coche') : ''}</button><button type="button" class="hb-nom ma-article" data-article="${a.id}">${echapper(a.nom)}</button>${a.prix ? `<span class="ma-prix">${euros(a.prix * quantite(a.nom))}</span>` : ''}</li>`).join('')}</ul>
      ${total ? `<p class="ma-total" aria-live="polite"><b>${euros(total)}</b></p>` : ''}
      ${tous.length ? `<div class="gr-actions ma-outils"><button type="button" class="gr-icone gr-icone-discrete" id="ma-vider" aria-label="Retirer les articles cochés" title="Retirer les articles cochés">${svg('corbeille')}</button><button type="button" class="gr-icone gr-icone-discrete" id="ma-rayons" aria-label="Ordre des rayons" title="Ordre des rayons">${svg('filtre')}</button><button type="button" class="gr-icone gr-icone-discrete" id="ma-copier" aria-label="Partager la liste" title="Partager la liste">${svg('exporter')}</button></div>` : ''}</div>`;
    const ajouter = async (texte) => { await ajouterArticles(fusionnerCourses(String(texte).split(/,(?!\d)|[;\n]/)), magasinVu); dessiner(); };
    conteneur.querySelector('#ma-form').onsubmit = async (e) => { e.preventDefault(); const v = e.target.nom.value; if (v.trim()) { await ajouter(v); } };
    conteneur.querySelectorAll('[data-rapide]').forEach((b) => { b.onclick = () => ajouter(b.dataset.rapide); });
    conteneur.querySelectorAll('[data-magasin]').forEach((b) => { b.onclick = () => { magasinVu = magasinVu === b.dataset.magasin ? '' : b.dataset.magasin; dessiner(); }; });
    conteneur.querySelectorAll('[data-coche]').forEach((b) => { b.onclick = async () => { const a = tous.find((x) => x.id === b.dataset.coche); if (navigator.vibrate) navigator.vibrate(10); await enregistrerObjet({ ...a, coche: !a.coche, modifie: Date.now() }); dessiner(); }; });
    conteneur.querySelectorAll('[data-article]').forEach((b) => { b.onclick = () => { const a = tous.find((x) => x.id === b.dataset.article);
      fenetre(svg, 'ma-dlg-article', 'Article', `<label class="gr-champ">Article<input name="nom" required autocomplete="off" value="${echapper(a.nom)}"></label><label class="gr-champ">Prix (€)<input name="prix" inputmode="decimal" autocomplete="off" value="${a.prix ? String(a.prix).replace('.', ',') : ''}"></label>
        <label class="gr-champ">Magasin<input name="magasin" autocomplete="off" value="${echapper(a.magasin ?? '')}"></label>`, { existant: true, apres: dessiner, supprimer: () => supprimerAnnulable(a, a.nom, svg),
        enregistrer: async (f) => { const nom = f.nom.value.trim(), prix = nombre(f.prix.value); if (!nom) return false; await enregistrerObjet({ ...a, nom, prix, magasin: f.magasin.value.trim(), modifie: Date.now() });
          const r = await lireReglage(), l = { ...(r.prix ?? {}) }; if (prix) l[base(nom)] = prix; else delete l[base(nom)]; await ecrireReglage({ prix: l }); } }); }; });
    conteneur.querySelector('#ma-vider')?.addEventListener('click', async () => {
      const pris = articles.filter((x) => x.coche); if (!pris.length) return; for (const a of pris) await supprimerObjet(a.id); await dessiner();
      annulable(`${pris.length} article${pris.length > 1 ? 's' : ''} retiré${pris.length > 1 ? 's' : ''}`, svg, async () => { for (const a of pris) await enregistrerObjet({ ...a, modifie: Date.now() }); dessiner(); });
    });
    conteneur.querySelector('#ma-rayons')?.addEventListener('click', () => ouvrirRayons(svg, dessiner));
    conteneur.querySelector('#ma-copier')?.addEventListener('click', async () => {
      const text = fusionnerCourses(articles.filter((a) => !a.coche).map((a) => a.nom)).join('\n'); if (!text) return;
      if (navigator.share) return navigator.share({ title: 'Courses', text }).catch(() => {});
      navigator.clipboard?.writeText(text).then(() => import('../garde-robe/commun.js')).then((m) => m.informer('Liste copiée')).catch(() => {});
    });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
// L'ordre de mon magasin : une flèche fait monter le rayon
async function ouvrirRayons(svg, apres) {
  const dlg = preparerFenetre('ma-dlg-rayons'); let ordre = ordreRayons(await lireReglage());
  const montrer = () => { dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="ma-dlg-rayons-t">Rayons</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <ol class="hb-liste">${ordre.map((r, i) => `<li class="hb-ligne"><span class="hb-nom">${r}</span><button type="button" class="gr-icone gr-icone-discrete ma-monter" data-monter="${i}" aria-label="Monter ${r}"${i ? '' : ' disabled'}>${svg('monter')}</button></li>`).join('')}</ol></form>`; };
  dlg.setAttribute('aria-labelledby', 'ma-dlg-rayons-t'); montrer();
  dlg.onclick = async (e) => { const b = e.target.closest('[data-monter]'); if (!b) return; const i = Number(b.dataset.monter); [ordre[i - 1], ordre[i]] = [ordre[i], ordre[i - 1]]; montrer(); await ecrireReglage({ rayons: ordre }); };
  dlg.addEventListener('close', () => apres(), { once: true }); dlg.showModal();
}

// ---------- Repas ----------
export const lundi = (d) => plus(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
// Ingrédients de la semaine à ajouter aux courses : additionnés, sans ceux déjà présents (non cochés) dans la liste.
export function aAjouterAuxCourses(repas, existants) {
  const deja = new Set(existants.filter((a) => !a.coche).map((a) => base(a.nom)));
  return fusionnerCourses(repas.flatMap((r) => String(r.ingredients ?? '').split('\n'))).filter((l) => !deja.has(base(l)));
}
let vueRepas = 'semaine', debut = '';
export async function afficherRepas(conteneur, svg) {
  if (!debut) debut = lundi(auj());
  conteneur.innerHTML = `<div class="ma-cuisine"><div class="choix gr-segments" role="group" aria-label="Repas ou recettes"><button type="button" data-vue="semaine">Semaine</button><button type="button" data-vue="recettes">Recettes</button></div><div id="ma-cuisine-contenu"></div></div>`;
  const zone = conteneur.querySelector('#ma-cuisine-contenu');
  const ouvrir = (v) => { vueRepas = v; conteneur.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vue === v)); return v === 'recettes' ? afficherRecettes(zone, svg) : afficherSemaine(zone, svg); };
  conteneur.querySelectorAll('[data-vue]').forEach((b) => { b.onclick = () => ouvrir(b.dataset.vue); });
  await ouvrir(vueRepas);
}
async function afficherSemaine(conteneur, svg) {
  const jourLong = (d) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' }).format(new Date(d + 'T12:00:00'));
  const dessiner = async () => {
    const [tous, recettes] = await Promise.all([charger('repas-jour'), charger('recette')]), fin = plus(debut, 6), semaine = tous.filter((r) => r.jour >= debut && r.jour <= fin);
    recettes.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const jours = Array.from({ length: 7 }, (_, i) => plus(debut, i));
    const titre = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date(debut + 'T12:00:00'));
    conteneur.innerHTML = `<div class="gr ma"><div class="bt-jour"><button type="button" class="gr-icone gr-icone-discrete" data-decaler="-1" aria-label="Semaine précédente">${svg('monter')}</button><h1>Semaine du ${titre}</h1><button type="button" class="gr-icone gr-icone-discrete" data-decaler="1" aria-label="Semaine suivante">${svg('monter')}</button></div>
      <ul class="hb-liste ma-repas">${jours.map((j) => `<li class="hb-ligne ma-jour${j === auj() ? ' ma-aujourdhui' : ''}"><span class="hb-nom ma-nomjour">${jourLong(j)}</span>${['midi', 'soir'].map((m) => { const r = semaine.find((x) => x.jour === j && x.moment === m); return `<button type="button" class="gr-pilule ma-repas-case${r ? '' : ' ma-vide'}" data-jour="${j}" data-moment="${m}" aria-label="${m === 'midi' ? 'Midi' : 'Soir'} ${jourLong(j)}">${r ? `<span>${echapper(r.nom)}</span>` : svg(m === 'midi' ? 'soleil' : 'lune')}</button>`; }).join('')}</li>`).join('')}</ul>
      ${semaine.some((r) => (r.ingredients ?? '').trim()) ? `<div class="gr-actions"><span></span><span></span><button type="button" class="gr-icone gr-icone-discrete" id="ma-vers-courses" aria-label="Ajouter les ingrédients de la semaine aux courses">${svg('boutique')}</button></div>` : ''}</div>`;
    conteneur.querySelectorAll('[data-decaler]').forEach((b) => { b.onclick = () => { debut = plus(debut, 7 * Number(b.dataset.decaler)); dessiner(); }; });
    conteneur.querySelectorAll('[data-jour]').forEach((b) => {
      const r = semaine.find((x) => x.jour === b.dataset.jour && x.moment === b.dataset.moment);
      b.onclick = () => {
        fenetre(svg, 'ma-dlg-repas', r ? 'Repas' : 'Nouveau repas', `<label class="gr-champ">Repas<input name="nom" required autocomplete="off" value="${echapper(r?.nom ?? '')}"></label>
          ${recettes.length ? `<label class="gr-champ">Recette<select name="recette" data-recherche><option value=""></option>${recettes.map((x) => `<option value="${x.id}"${r?.recette === x.id ? ' selected' : ''}>${echapper(x.nom)}</option>`).join('')}</select></label>` : ''}
          <label class="gr-champ">Ingrédients (un par ligne)<textarea name="ingredients" rows="4">${echapper(r?.ingredients ?? '')}</textarea></label>`, {
          existant: !!r, apres: dessiner, supprimer: () => supprimerAnnulable(r, r.nom, svg),
          enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...(r ?? { id: nouvelId(), nature: 'repas-jour', jour: b.dataset.jour, moment: b.dataset.moment, cree: Date.now() }), nom: f.nom.value.trim(), recette: f.recette?.value || null, ingredients: f.ingredients.value.trim(), modifie: Date.now() }); } });
        const f = document.querySelector('#ma-dlg-repas form');
        f.recette?.addEventListener('change', () => { const x = recettes.find((y) => y.id === f.recette.value); if (x) { f.nom.value = x.nom; f.nom.dispatchEvent(new Event('input', { bubbles: true })); f.ingredients.value = x.ingredients ?? ''; } });
      };
    });
    conteneur.querySelector('#ma-vers-courses')?.addEventListener('click', async (e) => {
      const bouton = e.currentTarget, avant = await charger('article'), nouveaux = aAjouterAuxCourses(semaine, avant);
      await ajouterArticles(nouveaux);
      bouton.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate(10);
      const { informer } = await import('../garde-robe/commun.js'); informer(nouveaux.length ? `${nouveaux.length} article${nouveaux.length > 1 ? 's' : ''} dans mes courses` : 'Tout est déjà dans mes courses');
    });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}

// ---------- Recettes ----------
async function afficherRecettes(conteneur, svg) {
  let mot = '';
  const sans = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const dessiner = async () => {
    const toutes = (await charger('recette')).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), liste = toutes.filter((r) => !mot || sans(`${r.nom} ${r.ingredients}`).includes(sans(mot)));
    conteneur.innerHTML = `<div class="gr ma">${toutes.length > 6 ? `<label class="gr-recherche">${svg('recherche')}<input type="search" id="ma-chercher" aria-label="Chercher une recette ou un ingrédient" placeholder="Rechercher" value="${echapper(mot)}"></label>` : ''}
      ${toutes.length ? `<ul class="hb-liste">${liste.map((r) => `<li class="hb-ligne"><button type="button" class="ma-recette" data-recette="${r.id}"><span class="ma-vignette"${r.photoMaj ? ` data-photo="${r.id}"` : ''}>${svg('couverts')}</span><span class="hb-nom">${echapper(r.nom)}${r.minutes ? `<small>${r.minutes} min</small>` : ''}</span></button>
        <button type="button" class="gr-icone gr-icone-discrete" data-panier="${r.id}" aria-label="Ajouter les ingrédients aux courses : ${echapper(r.nom)}" title="Ajouter les ingrédients aux courses">${svg('boutique')}</button></li>`).join('')}</ul>` : vide(svg, 'Ma première recette')}
      <button type="button" class="gr-plus" id="ma-ajouter" aria-label="Ajouter une recette">${svg('plus')}</button></div>`;
    poserPhotos(conteneur);
    const ouvrir = (r) => {
      const o = r ?? { id: nouvelId(), nature: 'recette', cree: Date.now() };
      fenetre(svg, 'ma-dlg-recette', r ? 'Recette' : 'Nouvelle recette', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(o.nom ?? '')}"></label><div data-champ-photo></div>
        <label class="gr-champ">Minutes<input name="minutes" type="number" min="1" max="1440" inputmode="numeric" value="${o.minutes ?? ''}"></label>
        <label class="gr-champ">Ingrédients (un par ligne)<textarea name="ingredients" rows="5">${echapper(o.ingredients ?? '')}</textarea></label><label class="gr-champ">Préparation<textarea name="preparation" rows="6">${echapper(o.preparation ?? '')}</textarea></label>
        <label class="gr-champ">Lien<input name="lien" inputmode="url" autocomplete="off" value="${echapper(o.lien ?? '')}"></label>${/^https?:\/\//i.test(o.lien ?? '') ? `<a class="gr-pilule gr-pilule-claire" href="${echapper(o.lien)}" target="_blank" rel="noopener noreferrer">${svg('lien')}<span>Ouvrir le lien</span></a>` : ''}`, {
        existant: !!r, apres: dessiner, supprimer: () => supprimerAnnulable(r, r.nom, svg),
        enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...o, nom: f.nom.value.trim(), minutes: Math.round(Number(f.minutes.value)) || null, ingredients: f.ingredients.value.trim(), preparation: f.preparation.value.trim(), lien: f.lien.value.trim(), ...(await photo.garder()), modifie: Date.now() }); } });
      const photo = champPhoto(document.querySelector('#ma-dlg-recette [data-champ-photo]'), o, svg, 'couverts');
      assister(document.querySelector('#ma-dlg-recette form'), svg, { o, champs: { nom: 'nom' }, photo: photo.api, recherche: 'recette' });
    };
    conteneur.querySelectorAll('#ma-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-recette]').forEach((b) => { b.onclick = () => ouvrir(toutes.find((x) => x.id === b.dataset.recette)); });
    conteneur.querySelectorAll('[data-panier]').forEach((b) => { b.onclick = async () => { const n = aAjouterAuxCourses([toutes.find((x) => x.id === b.dataset.panier)], await charger('article')); await ajouterArticles(n); const { informer } = await import('../garde-robe/commun.js'); informer(n.length ? `${n.length} article${n.length > 1 ? 's' : ''} dans mes courses` : 'Tout est déjà dans mes courses'); }; });
    const c = conteneur.querySelector('#ma-chercher'); if (c) c.oninput = () => { mot = c.value; const pos = c.selectionStart; dessiner().then(() => { const n = conteneur.querySelector('#ma-chercher'); n?.focus(); n?.setSelectionRange(pos, pos); }); };
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
