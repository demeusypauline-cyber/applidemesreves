// Sphère Maison : ménage récurrent et plantes à arroser (courses, repas et recettes : cuisine.js). Rien de sensible : sur l'appareil et dans Drive comme le reste.
// Natures : « tache-maison » {nom, piece, tous (jours), derniere, debut, reporte} · « plante » {nom, tous (jours), dernier, note, photoMaj}
import { echapper, supprimerAnnulable, annulable, suivreSynchro } from '../garde-robe/commun.js';
import { fenetre } from '../garde-robe/formulaire.js';
import { champPhoto, poserPhotos } from '../garde-robe/champ-photo.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const auj = () => iso(new Date());
export const plus = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
const ecart = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
const entier = (v, defaut) => { const n = Math.round(Number(String(v).replace(',', '.'))); return n >= 1 ? Math.min(n, 3650) : defaut; };

// ---------- calculs (purs : testés avec un jeu inventé) ----------
// Prochaine échéance d'une tâche ou d'une plante : dernier passage + fréquence ; jamais faite → le jour du début.
export function prochaine(o, aujourdhui) {
  const d = (o.derniere ?? o.dernier) ? plus(o.derniere ?? o.dernier, entier(o.tous, 7)) : (o.debut ?? aujourdhui);
  return o.reporte && o.reporte > d ? o.reporte : d;
}
// La semaine de ménage : ce que j'ai fait depuis lundi, et ce qu'il reste à faire d'ici dimanche
export function semaineMenage(taches, aujourdhui) {
  const lun = plus(aujourdhui, -((new Date(aujourdhui + 'T12:00:00').getDay() + 6) % 7)), dim = plus(lun, 6), faites = taches.filter((t) => t.derniere >= lun).length;
  return { faites, total: faites + taches.filter((t) => !(t.derniere >= lun) && prochaine(t, aujourdhui) <= dim).length };
}
// Les plantes à arroser juste avant de partir : leur prochain arrosage tombe avant mon retour
export const plantesDuVoyage = (plantes, voyage, aujourdhui) => (voyage.fin && voyage.fin >= aujourdhui ? plantes.filter((p) => prochaine({ ...p, debut: aujourdhui }, aujourdhui) <= voyage.fin) : []);
// Jours restants : négatif = en retard.
export const joursRestants = (o, aujourdhui) => ecart(prochaine(o, aujourdhui), aujourdhui);
export const tonEcart = (n) => n < 0 ? ' data-ton="mal"' : n === 0 ? ' data-ton="alerte"' : '';
export const libelleEcart = (n) => n < 0 ? `En retard de ${-n} j` : n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : `Dans ${n} j`;
export { fusionnerCourses, aAjouterAuxCourses, lundi, afficherCourses, afficherRepas } from './cuisine.js';
export const charger = async (nature) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === nature);
export const vide = (svg, texte) => `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>${texte}</span></button></div>`;

// ---------- Ménage ----------
export async function afficherMenage(conteneur, svg) {
  const dessiner = async () => {
    const taches = (await charger('tache-maison')).map((t) => ({ t, n: joursRestants(t, auj()) })).sort((a, b) => a.n - b.n || (a.t.nom ?? '').localeCompare(b.t.nom ?? '', 'fr'));
    const dues = taches.filter((x) => x.n <= 0).length, sem = semaineMenage(taches.map((x) => x.t), auj());
    conteneur.innerHTML = `<div class="gr ma">${taches.length ? `<p class="hb-bilan" aria-live="polite"><b>${dues}</b> à faire aujourd’hui</p>${sem.total ? `<span class="fi-piste ma-semaine" role="img" aria-label="Cette semaine : ${sem.faites} sur ${sem.total}"><span class="fi-rempli" style="inline-size:${Math.round(sem.faites / sem.total * 100)}%"></span></span>` : ''}<ul class="hb-liste">${taches.map(({ t, n }) => `<li class="hb-ligne${n > 0 ? ' ma-calme' : ''}"><button type="button" class="hb-coche" data-fait="${t.id}" aria-label="Fait : ${echapper(t.nom)}"></button>
      <span class="hb-nom">${echapper(t.nom)}<small>${t.piece ? echapper(t.piece) + ' · ' : ''}<span${tonEcart(n)}>${libelleEcart(n)}</span></small></span>${n <= 0 ? `<button type="button" class="gr-icone gr-icone-discrete" data-reporter="${t.id}" aria-label="Reporter à demain : ${echapper(t.nom)}" title="Reporter à demain">${svg('planning')}</button>` : ''}<button type="button" class="gr-icone gr-icone-discrete" data-modifier="${t.id}" aria-label="Modifier ${echapper(t.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>` : vide(svg, 'Ma première tâche')}
      <button type="button" class="gr-plus" id="ma-ajouter" aria-label="Ajouter une tâche">${svg('plus')}</button></div>`;
    const ouvrir = (t) => fenetre(svg, 'ma-dlg-tache', t ? 'Tâche' : 'Nouvelle tâche', `<label class="gr-champ">Tâche<input name="nom" required autocomplete="off" value="${echapper(t?.nom ?? '')}" placeholder="Passer l’aspirateur"></label>
      <label class="gr-champ">Pièce<input name="piece" autocomplete="off" value="${echapper(t?.piece ?? '')}"></label><label class="gr-champ">Tous les (jours)<input name="tous" type="number" min="1" max="365" required value="${t?.tous ?? 7}"></label>`, {
      existant: !!t, apres: dessiner, supprimer: () => supprimerAnnulable(t, t.nom, svg),
      enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...(t ?? { id: nouvelId(), nature: 'tache-maison', debut: auj(), cree: Date.now() }), nom: f.nom.value.trim(), piece: f.piece.value.trim(), tous: entier(f.tous.value, 7), modifie: Date.now() }); } });
    conteneur.querySelectorAll('#ma-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    const toutes = await charger('tache-maison');
    conteneur.querySelectorAll('[data-modifier]').forEach((b) => { b.onclick = () => ouvrir(toutes.find((x) => x.id === b.dataset.modifier)); });
    conteneur.querySelectorAll('[data-fait]').forEach((b) => { b.onclick = async () => { const t = toutes.find((x) => x.id === b.dataset.fait); b.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate(15); await enregistrerObjet({ ...t, derniere: auj(), reporte: null, modifie: Date.now() }); setTimeout(dessiner, 350); annulable(`Fait : ${t.nom}`, svg, async () => { await enregistrerObjet({ ...t, modifie: Date.now() }); dessiner(); }); }; });
    conteneur.querySelectorAll('[data-reporter]').forEach((b) => { b.onclick = async () => { const t = toutes.find((x) => x.id === b.dataset.reporter); await enregistrerObjet({ ...t, reporte: plus(auj(), 1), modifie: Date.now() }); await dessiner(); annulable(`Demain : ${t.nom}`, svg, async () => { await enregistrerObjet({ ...t, modifie: Date.now() }); dessiner(); }); }; });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}

// ---------- Plantes ----------
export async function afficherPlantes(conteneur, svg) {
  const dessiner = async () => {
    const toutes = await charger('plante'), plantes = toutes.map((p) => ({ p, n: joursRestants({ ...p, debut: auj() }, auj()) })).sort((a, b) => a.n - b.n);
    conteneur.innerHTML = `<div class="gr ma">${plantes.length ? `<ul class="hb-liste">${plantes.map(({ p, n }) => `<li class="hb-ligne"><button type="button" class="hb-coche ma-arroser${n <= 0 ? ' ma-soif' : ''}" data-arroser="${p.id}" aria-label="Arroser ${echapper(p.nom)}">${svg('larme')}</button>
      <span class="ma-vignette"${p.photoMaj ? ` data-photo="${p.id}"` : ''}>${svg('feuille')}</span><span class="hb-nom">${echapper(p.nom)}<small${tonEcart(n)}>${libelleEcart(n)}</small></span>${n < 0 ? '<i class="fi-pastille">!</i>' : ''}<button type="button" class="gr-icone gr-icone-discrete" data-modifier="${p.id}" aria-label="Modifier ${echapper(p.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>` : vide(svg, 'Ma première plante')}
      <button type="button" class="gr-plus" id="ma-ajouter" aria-label="Ajouter une plante">${svg('plus')}</button></div>`;
    poserPhotos(conteneur);
    const ouvrir = (p) => { const o = p ?? { id: nouvelId(), nature: 'plante', dernier: auj(), cree: Date.now() };
      fenetre(svg, 'ma-dlg-plante', p ? 'Plante' : 'Nouvelle plante', `<label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(p?.nom ?? '')}"></label><div data-champ-photo></div><label class="gr-champ">Arroser tous les (jours)<input name="tous" type="number" min="1" max="365" required value="${p?.tous ?? 7}"></label><label class="gr-champ">Note<textarea name="note" rows="3">${echapper(p?.note ?? '')}</textarea></label>`, {
      existant: !!p, apres: dessiner, supprimer: () => supprimerAnnulable(p, p.nom, svg),
      enregistrer: async (f) => { if (!f.nom.value.trim()) return false; await enregistrerObjet({ ...o, nom: f.nom.value.trim(), tous: entier(f.tous.value, 7), note: f.note.value.trim(), ...(await photo.garder()), modifie: Date.now() }); } });
      const photo = champPhoto(document.querySelector('#ma-dlg-plante [data-champ-photo]'), o, svg, 'feuille'); };
    conteneur.querySelectorAll('#ma-ajouter, [data-ajouter]').forEach((b) => { b.onclick = () => ouvrir(null); });
    conteneur.querySelectorAll('[data-modifier]').forEach((b) => { b.onclick = () => ouvrir(toutes.find((x) => x.id === b.dataset.modifier)); });
    conteneur.querySelectorAll('[data-arroser]').forEach((b) => { b.onclick = async () => { const p = toutes.find((x) => x.id === b.dataset.arroser); await enregistrerObjet({ ...p, dernier: auj(), modifie: Date.now() }); if (navigator.vibrate) navigator.vibrate(10); await dessiner(); annulable(`Arrosé : ${p.nom}`, svg, async () => { await enregistrerObjet({ ...p, modifie: Date.now() }); dessiner(); }); }; });
  };
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
