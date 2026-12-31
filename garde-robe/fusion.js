// Garde-robe › Fusionner des pièces en double : j'en garde une. Ses champs vides se remplissent avec les autres ; tenues, jours portés, capsules et liens la suivent. Annulable.
import { echapper, preparerFenetre, annulable } from './commun.js';
import { epinglesDe } from './listes.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, lirePhoto, enregistrerPhoto } from './donnees.js';

const vide = (v) => v == null || v === '' || (Array.isArray(v) && !v.length), JAMAIS = new Set(['id', 'cree', 'modifie', 'photoMaj', 'photoOrigine', 'sansNom', 'intitule', 'supprime', 'epingle', 'epingles']);
// Partout où « de » est écrit, « vers » le remplace ; une liste ne garde pas la même pièce deux fois
export function remplacer(v, de, vers) {
  if (typeof v === 'string') return de.has(v) ? vers : v;
  if (Array.isArray(v)) { const l = v.map((x) => remplacer(x, de, vers)); return l.some((x, i) => x !== v[i] && x === vers) ? l.filter((x, i) => x !== vers || l.indexOf(vers) === i) : l; }
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) { const o = {}; for (const [k, x] of Object.entries(v)) { const n = de.has(k) ? vers : k; if (n === k || !(n in v)) o[n] = remplacer(x, de, vers); } return o; }
  return v;
}
export function reunir(garde, autres) {
  const o = { ...garde };
  for (const a of autres) {
    if (o.sansNom && !a.sansNom) { o.intitule = a.intitule; o.sansNom = false; }
    for (const [k, v] of Object.entries(a)) if (!JAMAIS.has(k) && vide(o[k]) && !vide(v)) o[k] = v;
    for (const k of ['saisons', 'occasions']) if (a[k]?.length) o[k] = [...new Set([...(o[k] ?? []), ...a[k]])];
    if (a.epingle) { o.epingles = [...new Set([...epinglesDe(o), ...epinglesDe(a)])]; o.epingle = true; } if (a.cree && a.cree < (o.cree ?? Infinity)) o.cree = a.cree;
  }
  return o;
}
// melange : comment réunir les fiches (les contacts ont la leur)
export async function fusionner(idGarde, ids, melange = reunir) {
  const tous = (await tousLesObjets()).filter((o) => !o.supprime), garde = tous.find((o) => o.id === idGarde), autres = ids.filter((i) => i !== idGarde).map((i) => tous.find((o) => o.id === i)).filter(Boolean); if (!garde || !autres.length) return null;
  const de = new Set(autres.map((o) => o.id)), t = Date.now(), avant = [], photos = new Map(); for (const o of [garde, ...autres]) photos.set(o.id, await lirePhoto(o.id).catch(() => null));
  const neuf = { ...melange(garde, autres), modifie: t };
  if (!photos.get(garde.id)) { const a = autres.find((o) => photos.get(o.id)); if (a) { await enregistrerPhoto(garde.id, photos.get(a.id)); neuf.photoMaj = t; } }
  for (const o of tous) { if (o.id === garde.id || de.has(o.id)) continue; const n = remplacer(o, de, garde.id); if (JSON.stringify(n) !== JSON.stringify(o)) { avant.push(o); await enregistrerObjet({ ...n, modifie: t }); } }
  await enregistrerObjet(neuf); for (const o of autres) await supprimerObjet(o.id);
  return async () => {   // tout revient comme avant
    for (const o of [garde, ...autres]) { const m = Date.now(), p = photos.get(o.id); await enregistrerPhoto(o.id, p ?? null); await enregistrerObjet({ ...o, modifie: m, ...(p || o.id === garde.id ? { photoMaj: m } : {}) }); }
    for (const o of avant) await enregistrerObjet({ ...o, modifie: Date.now() });
  };
}
export async function ouvrirFusion(svg, pieces, vignette, apres) {
  const dlg = preparerFenetre('gr-dlg-fusion'); dlg.setAttribute('aria-labelledby', 'gr-dlg-fusion-t');
  const cartes = await Promise.all(pieces.map(async (o, i) => { const u = await vignette(o); return `<li><label class="gr-carte gr-carte-photo gr-carte-choix"><input type="radio" class="sr" name="garde" value="${echapper(o.id)}" ${i ? '' : 'checked'}><span class="gr-photo">${u ? `<img src="${u}" alt="">` : svg('garderobe')}</span><span class="gr-infos"><b>${echapper(o.intitule)}</b></span></label></li>`; }));
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="gr-dlg-fusion-t">Laquelle garder ?</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-annuler aria-label="Annuler">${svg('fermer')}</button></div>
    <ul class="gr-fusion">${cartes.join('')}</ul><div class="gr-actions"><span></span><button type="submit" class="gr-rond" aria-label="Fusionner">${svg('coche')}</button></div></form>`;
  dlg.querySelector('[data-annuler]').onclick = () => dlg.close();
  dlg.querySelector('form').onsubmit = async (e) => {
    e.preventDefault(); const garde = e.target.garde.value, annuler = await fusionner(garde, pieces.map((o) => o.id)); dlg.close(); if (!annuler) return; await apres();
    annulable(`${pieces.length} pièces fusionnées`, svg, async () => { await annuler(); await apres(); window.dispatchEvent(new Event('gr-synchronise')); }, 8000);
  };
  dlg.showModal();
}
