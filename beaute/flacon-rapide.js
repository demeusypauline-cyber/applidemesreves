// Sentir un parfum en magasin : la caméra s'ouvre dans l'appli ; une photo, une note, un mot, et c'est gardé. Rien n'est obligatoire, pas même le nom.
// La photo est enregistrée dès qu'elle est prise. Le nom, la marque et le type sont lus sur le flacon pendant que je note, ou après, même si la fenêtre est fermée.
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, enregistrerPhoto, nouvelId, reduirePhoto } from '../garde-robe/donnees.js';
import { champSens, brancherSens, lireSens, champPrefere, brancherPrefere, lirePrefere } from './je-sens.js';

export const SANS_NOM = 'Sans nom';
let file = Promise.resolve();   // plusieurs flacons d'affilée : lus l'un après l'autre
export const lirePhotoFlacon = (blob, marques) => { const r = file.then(async () => (await import('./lire-flacon.js')).lireFlacon(blob, marques)); file = r.catch(() => {}); return r; };

export function sentirParfum(svg, { connues, marques, apres }) {
  const dlg = preparerFenetre('pf-dlg-flacon'); dlg.setAttribute('aria-labelledby', 'pf-flacon-t');
  let o = { id: nouvelId(), nature: 'beaute', rayon: 'Parfum', nom: SANS_NOM, sansNom: true, etat: 'Essayé', type: '', rapide: true, cree: Date.now() }, garde = false, flux = null, ferme = false, ecriture = Promise.resolve(), adresse = null;
  dlg.innerHTML = `<form method="dialog" class="gr-form pf-flacon"><div class="gr-entete"><h1 id="pf-flacon-t">Je sens un parfum</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="pf-cam"><video playsinline muted hidden></video><img alt="Photo du flacon" hidden>
      <label class="gr-rond pf-cam-galerie" aria-label="Choisir une photo" title="Choisir une photo">${svg('photo')}<input type="file" accept="image/*" id="pf-galerie" hidden></label>
      <button type="button" class="gr-rond pf-cam-prendre" id="pf-prendre" aria-label="Prendre la photo">${svg('appareil')}</button>
      <input type="file" accept="image/*" capture="environment" id="pf-capture" hidden></div>
    <fieldset class="gr-groupe"><legend>Au flacon</legend><div class="lo-etoiles pf-grandes" data-n="0">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="flacon" value="${i}"><span class="sr">${i} sur 5</span>${svg('etoile')}</label>`).join('')}</div></fieldset>
    ${champPrefere(null)}${champSens(svg, connues)}
    <label class="gr-champ">Mon avis<textarea name="avis" rows="2"></textarea></label>
    <label class="gr-champ">Nom<input name="nom" autocomplete="off"></label><label class="gr-champ">Marque<input name="marque" autocomplete="off" list="pf-marques"></label><datalist id="pf-marques">${marques.map((m) => `<option value="${echapper(m)}">`).join('')}</datalist>
    <div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" id="pf-flacon-sup" aria-label="Supprimer" hidden>${svg('corbeille')}</button><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form'), video = f.querySelector('video'), img = f.querySelector('.pf-cam > img'), cam = f.querySelector('.pf-cam'), prendre = f.querySelector('#pf-prendre');

  // ---------- la fiche : gardée à chaque changement ----------
  const lire = () => {
    const nom = f.nom.value.trim(), flacon = Number(f.querySelector('[name=flacon]:checked')?.value) || 0;
    return { ...o, nom: nom || SANS_NOM, sansNom: !nom, marque: f.marque.value.trim(), avis: f.avis.value.trim(), notes: flacon ? { flacon } : {}, note: flacon || null, prefere: lirePrefere(f), sens: lireSens(f), modifie: Date.now() };
  };
  const vide = (x) => !x.photoMaj && x.sansNom && !x.marque && !x.avis && !x.note && !x.prefere && !x.sens.length;
  const garder = () => { ecriture = ecriture.then(async () => { const n = lire(); if (vide(n) && !garde) return; o = n; garde = true; f.querySelector('#pf-flacon-sup').hidden = false; await enregistrerObjet(n); }); return ecriture; };
  f.addEventListener('change', (e) => { if (e.target.type === 'file' || e.target.matches('[data-sens-cherche]')) return; if (e.target.name === 'flacon') f.querySelector('.pf-grandes').dataset.n = e.target.value; garder(); });
  brancherSens(f, svg, garder); brancherPrefere(f, garder);

  // ---------- la caméra ----------
  const eteindre = () => { flux?.getTracks().forEach((t) => t.stop()); flux = null; video.srcObject = null; };
  const allumer = async () => {
    if (flux || ferme || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
      if (ferme || !img.hidden) return s.getTracks().forEach((t) => t.stop());
      flux = s; video.srcObject = s; video.hidden = false; await video.play();
    } catch { video.hidden = true; }   // pas d'accès : le bouton ouvre l'appareil photo du téléphone
  };
  const recevoir = async (fichier) => {
    eteindre(); video.hidden = true; const petite = await reduirePhoto(fichier, 900); if (adresse) URL.revokeObjectURL(adresse);
    img.src = adresse = URL.createObjectURL(petite); img.hidden = false; prendre.setAttribute('aria-label', 'Reprendre la photo'); cam.dataset.prise = '';
    ecriture = ecriture.then(async () => { await enregistrerPhoto(o.id, petite); o = { ...o, photoMaj: Date.now() }; }); await garder(); if (ferme) apres(true);
    cam.setAttribute('aria-busy', 'true'); const lu = await lirePhotoFlacon(fichier, marques).catch(() => null); cam.removeAttribute('aria-busy'); if (lu) await completer(lu);
  };
  // ce qui a été lu ne remplace jamais ce que j'ai écrit
  const completer = async (lu) => {
    if (!ferme) { if (!f.nom.value.trim() && document.activeElement !== f.nom) f.nom.value = lu.nom; if (!f.marque.value.trim() && document.activeElement !== f.marque) f.marque.value = lu.marque; if (lu.type) o.type = lu.type; return garder(); }
    await ecriture; const la = (await tousLesObjets()).find((x) => x.id === o.id && !x.supprime); if (!la) return;
    const n = { ...la, ...(la.sansNom && lu.nom ? { nom: lu.nom, sansNom: false } : {}), ...(!la.marque && lu.marque ? { marque: lu.marque } : {}), ...(!la.type && lu.type ? { type: lu.type } : {}) };
    if (n.nom !== la.nom || n.marque !== la.marque || n.type !== la.type) { await enregistrerObjet({ ...n, modifie: Date.now() }); apres(); }
  };
  prendre.addEventListener('click', async () => {
    if (!img.hidden) { img.hidden = true; delete cam.dataset.prise; prendre.setAttribute('aria-label', 'Prendre la photo'); await allumer(); if (!flux) f.querySelector('#pf-capture').click(); return; }
    if (!flux || !video.videoWidth) return f.querySelector('#pf-capture').click();
    // exactement ce que je vois dans le cadre
    const L = video.videoWidth, H = video.videoHeight, r = cam.clientWidth / cam.clientHeight, l = Math.min(L, H * r), h = Math.min(H, L / r), c = document.createElement('canvas'); c.width = Math.round(l); c.height = Math.round(h);
    c.getContext('2d').drawImage(video, (L - l) / 2, (H - h) / 2, l, h, 0, 0, c.width, c.height); if (navigator.vibrate) navigator.vibrate(15);
    recevoir(await new Promise((k) => c.toBlob(k, 'image/jpeg', 0.92)));
  });
  for (const id of ['#pf-capture', '#pf-galerie']) f.querySelector(id).addEventListener('change', (e) => { const x = e.target.files[0]; e.target.value = ''; if (x) recevoir(x); else if (!img.src) allumer(); });
  const visible = () => { if (document.hidden) eteindre(); else if (img.hidden) allumer(); };
  document.addEventListener('visibilitychange', visible);
  dlg.addEventListener('close', () => { ferme = true; eteindre(); document.removeEventListener('visibilitychange', visible); }, { once: true });

  f.addEventListener('submit', async (e) => { e.preventDefault(); if (ferme) return; const n = garder(); dlg.close(); await n; apres(garde); });
  f.querySelector('#pf-flacon-sup').addEventListener('click', async () => { dlg.close(); await ecriture; await supprimerAnnulable(o, 'Parfum', svg); apres(); });
  dlg.showModal(); prendre.focus({ preventScroll: true }); allumer();
}
