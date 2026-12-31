// Une photo s'ajoute par deux boutons séparés : choisir une image, ou l'appareil photo de l'appli. La fiche reçoit la photo comme d'habitude (événement « change »).
// Le cadre de l'appareil a le format où la photo s'affichera (3/4, 2/3 pour un livre ou un film, carré pour la wishlist) : elle apparaît exactement comme je l'ai prise.
import { preparerFenetre } from './commun.js';

export async function ouvrirFlux() {
  if (!navigator.mediaDevices?.getUserMedia) return null;
  return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } }).catch(() => null);
}
// exactement ce que je vois dans le cadre
export function capturer(video, cadre) {
  const L = video.videoWidth, H = video.videoHeight, r = cadre.clientWidth / cadre.clientHeight, l = Math.min(L, H * r), h = Math.min(H, L / r), c = document.createElement('canvas'); c.width = Math.round(l); c.height = Math.round(h);
  c.getContext('2d').drawImage(video, (L - l) / 2, (H - h) / 2, l, h, 0, 0, c.width, c.height); if (navigator.vibrate) navigator.vibrate(15);
  return new Promise((k) => c.toBlob(k, 'image/jpeg', 0.92));
}
// attributs : ceux du champ fichier (id, name, multiple). format : largeur/hauteur du cadre.
export const deuxPhotos = (svg, attributs, { format = '3/4', classe = 'gr-icone lo-ajout-photo' } = {}) => `<label class="${classe}" aria-label="Choisir une image" title="Choisir une image">${svg('photo')}<input type="file" accept="image/*" ${attributs} hidden></label>
  <button type="button" class="${classe}" data-camera data-format="${format}" aria-label="Prendre une photo" title="Prendre une photo">${svg('appareil')}</button>`;
const natif = (modele, capture) => {   // le choix du téléphone
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = modele.multiple && !capture; if (capture) i.setAttribute('capture', 'environment'); return i;
};
export function brancherAppareil(svg) {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-camera]'); if (!b || e.target.matches('input')) return;
    const i = b.querySelector('input[type=file]') ?? b.parentElement.querySelector('input[type=file]'); if (!i) return; e.preventDefault(); e.stopPropagation();
    photographier(svg, i, b.dataset.format || '3/4', b.dataset.camera === 'galerie');
  }, true);
}
export function photographier(svg, cible, format = '3/4', galerie = false) {   // galerie : un seul bouton à l'écran (ticket), les images déjà prises se choisissent d'ici
  const dlg = preparerFenetre('gr-appareil'); let flux = null, prise = null, ferme = false, adresse = null; dlg.setAttribute('aria-labelledby', 'gr-appareil-t'); const [l, h] = format.split('/').map(Number);
  dlg.innerHTML = `<div class="gr-form gr-appareil"><div class="gr-entete"><h1 id="gr-appareil-t">Photo</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="pf-cam pf-cam-pleine" style="--r:${l / h}"><div class="pf-scene"><div class="pf-cadre"><video playsinline muted hidden></video><img alt="Photo prise" hidden></div></div>
      <div class="pf-cam-boutons">${galerie ? `<button type="button" class="gr-rond pf-cam-galerie" data-galerie aria-label="Choisir une image" title="Choisir une image">${svg('photo')}</button>` : '<span></span>'}
      <button type="button" class="gr-rond pf-cam-prendre" data-prendre aria-label="Prendre la photo">${svg('appareil')}</button>
      <button type="button" class="gr-rond pf-cam-garder" data-garder aria-label="Garder la photo" hidden>${svg('coche')}</button></div></div></div>`;
  const cam = dlg.querySelector('.pf-cam'), cadre = cam.querySelector('.pf-cadre'), video = cam.querySelector('video'), img = cam.querySelector('img'), prendre = cam.querySelector('[data-prendre]'), garder = cam.querySelector('[data-garder]'), icone = (n) => { prendre.innerHTML = svg(n); };
  const eteindre = () => { flux?.getTracks().forEach((t) => t.stop()); flux = null; video.srcObject = null; };
  const allumer = async () => { if (flux || ferme) return; const s = await ouvrirFlux(); if (!s) { video.hidden = true; return; } if (ferme || flux || prise || document.hidden) return s.getTracks().forEach((t) => t.stop()); flux = s; video.srcObject = s; video.hidden = false; await video.play().catch(() => {}); };
  const rendre = (fichiers) => {
    const d = new DataTransfer(); for (const f of fichiers) d.items.add(f); dlg.close();
    if (!cible.isConnected) return; cible.files = d.files; cible.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const choisir = (capture) => { const i = natif(cible, capture); i.addEventListener('change', () => { if (i.files.length) rendre(i.files); }); i.click(); };
  if (galerie) cam.querySelector('[data-galerie]').onclick = () => choisir(false);
  prendre.onclick = async () => {
    if (prise) { prise = null; img.hidden = garder.hidden = true; delete cam.dataset.prise; icone('appareil'); prendre.setAttribute('aria-label', 'Prendre la photo'); return allumer(); }
    if (!flux || !video.videoWidth) return choisir(true);
    prise = await capturer(video, cadre); eteindre(); video.hidden = true; if (adresse) URL.revokeObjectURL(adresse); img.src = adresse = URL.createObjectURL(prise); img.hidden = garder.hidden = false; cam.dataset.prise = ''; icone('synchro'); prendre.setAttribute('aria-label', 'Reprendre la photo'); garder.focus({ preventScroll: true });
  };
  garder.onclick = () => rendre([new File([prise], 'photo.jpg', { type: 'image/jpeg', lastModified: Date.now() })]);
  const visible = () => { if (document.hidden) eteindre(); else if (!prise) allumer(); };
  document.addEventListener('visibilitychange', visible);
  dlg.addEventListener('close', () => { ferme = true; eteindre(); document.removeEventListener('visibilitychange', visible); if (adresse) URL.revokeObjectURL(adresse); }, { once: true });
  dlg.showModal(); prendre.focus({ preventScroll: true }); allumer();
}
