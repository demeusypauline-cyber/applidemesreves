// Sphère Maison : ménage récurrent, liste de courses, plantes à arroser. Rien de sensible : sur l'appareil et dans Drive comme le reste.
// Natures : « tache-maison » {nom, piece, tous (jours), derniere, debut} · « article » {nom, rayon, coche} · « plante » {nom, tous (jours), dernier}
import { echapper, supprimerAnnulable } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, nouvelId } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const auj = () => iso(new Date());
export const plus = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
const ecart = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
const entier = (v, defaut) => { const n = Math.round(Number(String(v).replace(',', '.'))); return n >= 1 ? Math.min(n, 3650) : defaut; };

// ---------- calculs (purs : testés avec un jeu inventé) ----------
// Prochaine échéance d'une tâche ou d'une plante : dernier passage + fréquence ; jamais faite → le jour du début.
export const prochaine = (o, aujourdhui) => (o.derniere ?? o.dernier) ? plus(o.derniere ?? o.dernier, entier(o.tous, 7)) : (o.debut ?? aujourdhui);
// Jours restants : négatif = en retard.
export const joursRestants = (o, aujourdhui) => ecart(prochaine(o, aujourdhui), aujourdhui);
export const libelleEcart = (n) => n < 0 ? `En retard de ${-n} j` : n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} j`;
// Liste de courses : additionne les doublons (« 2 lait » + « lait » → « 3 lait ») ; sans quantité = 1.
export function fusionnerCourses(lignes) {
  const m = new Map();
  for (const l of lignes) {
    const t = String(l).trim().replace(/\s+/g, ' '); if (!t) continue;
    const r = /^(\d+)\s+(.+)$/.exec(t), q = r ? Number(r[1]) : 1, nom = (r ? r[2] : t).toLowerCase();
    m.set(nom, (m.get(nom) ?? 0) + q);
  }
  return [...m].map(([nom, q]) => (q > 1 ? `${q} ${nom}` : nom));
}

const charger = async (nature) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === nature);
const vide = (svg, texte) => `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${texte}</span></button></div>`;

// ---------- Ménage ----------
export async function afficherMenage(conteneur, svg) {
  const dessiner = async () => {
    const taches = (await charger('tache-maison')).map((t) => ({ t, n: joursRestants(t, auj()) })).sort((a, b) => a.n - b.n || (a.t.nom ?? '').localeCompare(b.t.nom ?? '', 'fr'));
    const dues = taches.filter((x) => x.n <= 0).length;
    conteneur.innerHTML = `<div class="gr ma">${taches.length ? `<p class="hb-bilan" aria-live="polite"><b>${dues}</b> à faire aujourd’hui</p><ul class="hb-liste">${taches.map(({ t, n }) => `<li class="hb-ligne${n > 0 ? ' ma-calme' : ''}"><button type="button" class="hb-coche" data-fait="${t.id}" aria-label="Fait : ${echapper(t.nom)}"></button>
      <span class="hb-nom">${echapper(t.nom)}<small>${t.piece ? echapper(t.piece) + ' · ' : ''}${libelleEcart(n)}</small></span><button type="button" class="gr-icone gr-icone-discrete" data-modifier="${t.id}" aria-label="Modifier ${echapper(t.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>` : vide(svg, 'Ma première tâche')}
      <button type="button" class="gr-plus" id="ma-ajouter" aria-label="Ajouter une tâche">${svg('plus')}</button></div>`;
    const ouvrir = (t) => fenetre(svg, 'ma-dlg-tache', t ? 'Tâche' : 'Nouvelle tâche', `<label class="gr-champ">Tâche<input name="nom" required autocomplete="off" value="${echapper(t?.nom ?? '')}" placeholder="Passer l’aspirateur"></label>
      <label class="gr-champ">Pièce<input name="piece" autocomplete="off" value="${echapper(t?.piece ?? '')}"></label><label class="gr-champ">Tous les (jours)<input name="tous" type="number" min="1" max="365" required value="${t?.tous ?? 7}"></label>`, {
      existant: !!t, apres: dessiner, supprimer: () => supprimerAnnulable(t, t.nom, svg),
      enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...(t ?? { id: nouvelId(), nature: 'tache-maison', debut: auj(), cree: Date.now() }), nom: f.nom.value.trim(), piece: f.piece.value.trim(), tous: entier(f.tous.value, 7), modifie: Date.now() }); } });
    conteneur.querySelectorAll('#ma-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    const toutes = await charger('tache-maison');
    conteneur.querySelectorAll('[data-modifier]').forEach((b) => { b.onclick = () => ouvrir(toutes.find((x) => x.id === b.dataset.modifier)); });
    conteneur.querySelectorAll('[data-fait]').forEach((b) => { b.onclick = async () => { const t = toutes.find((x) => x.id === b.dataset.fait); b.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate(15); await ecrireObjet({ ...t, derniere: auj(), modifie: Date.now() }); setTimeout(dessiner, 350); }; });
  };
  await dessiner();
}

// ---------- Courses ----------
export async function afficherCourses(conteneur, svg) {
  const dessiner = async () => {
    const articles = (await charger('article')).sort((a, b) => Number(!!a.coche) - Number(!!b.coche) || (a.cree ?? 0) - (b.cree ?? 0));
    const connus = [...new Set(articles.map((a) => a.nom.toLowerCase()))].slice(0, 8);
    conteneur.innerHTML = `<div class="gr ma"><form class="ma-ajout" id="ma-form"><label class="gr-champ"><span class="sr">Ajouter un article</span><input name="nom" autocomplete="off" placeholder="2 lait, pain…" enterkeyhint="done"></label><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('plus')}</button></form>
      ${connus.length ? `<div class="gr-puces">${connus.map((n) => `<button type="button" class="gr-puce" data-rapide="${echapper(n)}"><span>${echapper(n)}</span></button>`).join('')}</div>` : ''}
      <ul class="hb-liste ma-liste">${articles.map((a) => `<li class="hb-ligne${a.coche ? ' hb-fait' : ''}"><button type="button" class="hb-coche" data-coche="${a.id}" aria-pressed="${!!a.coche}" aria-label="${echapper(a.nom)}">${a.coche ? svg('coche') : ''}</button><span class="hb-nom">${echapper(a.nom)}</span></li>`).join('')}</ul>
      ${articles.length ? `<div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" id="ma-vider" aria-label="Retirer les articles cochés">${svg('corbeille')}</button><span></span><button type="button" class="gr-icone gr-icone-discrete" id="ma-copier" aria-label="Copier la liste">${svg('exporter')}</button></div>` : ''}</div>`;
    const ajouter = async (texte) => { const lignes = fusionnerCourses([texte]); for (const nom of lignes) await ecrireObjet({ id: nouvelId(), nature: 'article', nom, coche: false, cree: Date.now(), modifie: Date.now() }); dessiner(); };
    conteneur.querySelector('#ma-form').onsubmit = (e) => { e.preventDefault(); const v = e.target.nom.value; if (v.trim()) ajouter(v); };
    conteneur.querySelectorAll('[data-rapide]').forEach((b) => { b.onclick = () => ajouter(b.dataset.rapide); });
    conteneur.querySelectorAll('[data-coche]').forEach((b) => { b.onclick = async () => { const a = articles.find((x) => x.id === b.dataset.coche); await ecrireObjet({ ...a, coche: !a.coche, modifie: Date.now() }); dessiner(); }; });
    conteneur.querySelector('#ma-vider')?.addEventListener('click', async () => { const { supprimerObjet } = await import('../garde-robe/donnees.js'); for (const a of articles.filter((x) => x.coche)) await supprimerObjet(a.id); dessiner(); });
    conteneur.querySelector('#ma-copier')?.addEventListener('click', () => navigator.clipboard?.writeText(fusionnerCourses(articles.filter((a) => !a.coche).map((a) => a.nom)).join('\n')).catch(() => {}));
  };
  await dessiner();
}

// ---------- Repas ----------
// Planning de la semaine (midi / soir). Nature « repas-jour » {jour, moment, nom, ingredients (une ligne par ingrédient)}.
export const lundi = (d) => plus(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
const base = (l) => String(l).trim().toLowerCase().replace(/^\d+\s+/, '');
// Ingrédients de la semaine à ajouter aux courses : additionnés, sans ceux déjà présents (non cochés) dans la liste.
export function aAjouterAuxCourses(repas, existants) {
  const deja = new Set(existants.filter((a) => !a.coche).map((a) => base(a.nom)));
  const lignes = repas.flatMap((r) => String(r.ingredients ?? '').split('\n'));
  return fusionnerCourses(lignes).filter((l) => !deja.has(base(l)));
}
export async function afficherRepas(conteneur, svg) {
  let debut = lundi(auj());
  const jourLong = (d) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' }).format(new Date(d + 'T12:00:00'));
  const dessiner = async () => {
    const tous = await charger('repas-jour'), fin = plus(debut, 6), semaine = tous.filter((r) => r.jour >= debut && r.jour <= fin);
    const jours = Array.from({ length: 7 }, (_, i) => plus(debut, i));
    const titre = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date(debut + 'T12:00:00'));
    conteneur.innerHTML = `<div class="gr ma"><div class="bt-jour"><button type="button" class="gr-icone gr-icone-discrete" data-decaler="-1" aria-label="Semaine précédente">${svg('monter')}</button><h1>Semaine du ${titre}</h1><button type="button" class="gr-icone gr-icone-discrete" data-decaler="1" aria-label="Semaine suivante">${svg('monter')}</button></div>
      <ul class="hb-liste ma-repas">${jours.map((j) => `<li class="hb-ligne ma-jour${j === auj() ? ' ma-aujourdhui' : ''}"><span class="hb-nom ma-nomjour">${jourLong(j)}</span>${['midi', 'soir'].map((m) => { const r = semaine.find((x) => x.jour === j && x.moment === m); return `<button type="button" class="gr-pilule ma-repas-case${r ? '' : ' ma-vide'}" data-jour="${j}" data-moment="${m}" aria-label="${m === 'midi' ? 'Midi' : 'Soir'} ${jourLong(j)}">${r ? `<span>${echapper(r.nom)}</span>` : svg(m === 'midi' ? 'soleil' : 'lune')}</button>`; }).join('')}</li>`).join('')}</ul>
      ${semaine.some((r) => (r.ingredients ?? '').trim()) ? `<div class="gr-actions"><span></span><span></span><button type="button" class="gr-icone gr-icone-discrete" id="ma-vers-courses" aria-label="Ajouter les ingrédients de la semaine aux courses">${svg('boutique')}</button></div>` : ''}</div>`;
    conteneur.querySelectorAll('[data-decaler]').forEach((b) => { b.onclick = () => { debut = plus(debut, 7 * Number(b.dataset.decaler)); dessiner(); }; });
    conteneur.querySelectorAll('[data-jour]').forEach((b) => {
      const r = semaine.find((x) => x.jour === b.dataset.jour && x.moment === b.dataset.moment);
      b.onclick = () => fenetre(svg, 'ma-dlg-repas', r ? 'Repas' : 'Nouveau repas', `<label class="gr-champ">Repas<input name="nom" required autocomplete="off" value="${echapper(r?.nom ?? '')}"></label><label class="gr-champ">Ingrédients (un par ligne)<textarea name="ingredients" rows="4">${echapper(r?.ingredients ?? '')}</textarea></label>`, {
        existant: !!r, apres: dessiner, supprimer: () => supprimerAnnulable(r, r.nom, svg),
        enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...(r ?? { id: nouvelId(), nature: 'repas-jour', jour: b.dataset.jour, moment: b.dataset.moment, cree: Date.now() }), nom: f.nom.value.trim(), ingredients: f.ingredients.value.trim(), modifie: Date.now() }); } });
    });
    conteneur.querySelector('#ma-vers-courses')?.addEventListener('click', async (e) => {
      const bouton = e.currentTarget, nouveaux = aAjouterAuxCourses(semaine, await charger('article'));
      for (const nom of nouveaux) await ecrireObjet({ id: nouvelId(), nature: 'article', nom, coche: false, cree: Date.now(), modifie: Date.now() });
      bouton.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate(15);
    });
  };
  await dessiner();
}

// ---------- Plantes ----------
export async function afficherPlantes(conteneur, svg) {
  const dessiner = async () => {
    const toutes = await charger('plante'), plantes = toutes.map((p) => ({ p, n: joursRestants({ ...p, debut: auj() }, auj()) })).sort((a, b) => a.n - b.n);
    conteneur.innerHTML = `<div class="gr ma">${plantes.length ? `<ul class="hb-liste">${plantes.map(({ p, n }) => `<li class="hb-ligne"><button type="button" class="hb-coche ma-arroser${n <= 0 ? ' ma-soif' : ''}" data-arroser="${p.id}" aria-label="Arroser ${echapper(p.nom)}">${svg('larme')}</button>
      <span class="hb-nom">${echapper(p.nom)}<small>${libelleEcart(n)}</small></span>${n < 0 ? '<i class="fi-pastille">!</i>' : ''}<button type="button" class="gr-icone gr-icone-discrete" data-modifier="${p.id}" aria-label="Modifier ${echapper(p.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>` : vide(svg, 'Ma première plante')}
      <button type="button" class="gr-plus" id="ma-ajouter" aria-label="Ajouter une plante">${svg('plus')}</button></div>`;
    const ouvrir = (p) => fenetre(svg, 'ma-dlg-plante', p ? 'Plante' : 'Nouvelle plante', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(p?.nom ?? '')}"></label><label class="gr-champ">Arroser tous les (jours)<input name="tous" type="number" min="1" max="365" required value="${p?.tous ?? 7}"></label>`, {
      existant: !!p, apres: dessiner, supprimer: () => supprimerAnnulable(p, p.nom, svg),
      enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...(p ?? { id: nouvelId(), nature: 'plante', dernier: auj(), cree: Date.now() }), nom: f.nom.value.trim(), tous: entier(f.tous.value, 7), modifie: Date.now() }); } });
    conteneur.querySelectorAll('#ma-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-modifier]').forEach((b) => { b.onclick = () => ouvrir(toutes.find((x) => x.id === b.dataset.modifier)); });
    conteneur.querySelectorAll('[data-arroser]').forEach((b) => { b.onclick = async () => { const p = toutes.find((x) => x.id === b.dataset.arroser); await ecrireObjet({ ...p, dernier: auj(), modifie: Date.now() }); if (navigator.vibrate) navigator.vibrate(15); dessiner(); }; });
  };
  await dessiner();
}
