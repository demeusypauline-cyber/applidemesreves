// Champ photo d'une fiche simple (plante, recette…) : aperçu, choisir, retirer. garder() enregistre la photo et rend ce qu'il faut ajouter à la fiche.
import { enregistrerPhoto, lirePhoto, reduirePhoto } from './donnees.js';

export function champPhoto(zone, o, svg, icone) {
  zone.className = 'lo-zone-photo';
  zone.innerHTML = `<span class="lo-couv lo-apercu">${svg(icone)}</span><label class="gr-icone lo-ajout-photo" aria-label="Ajouter ou changer la photo">${svg('photo')}<input type="file" accept="image/*" hidden></label>
    <button type="button" class="gr-icone gr-icone-discrete" aria-label="Retirer la photo" hidden>${svg('corbeille')}</button>`;
  const apercu = zone.querySelector('.lo-apercu'), retirer = zone.querySelector('button'); let photo = null;   // nouvelle image (Blob) ou 'retirer'
  const montrer = (b) => { apercu.innerHTML = b ? `<img src="${URL.createObjectURL(b)}" alt="">` : svg(icone); retirer.hidden = !b; };
  if (o.photoMaj) lirePhoto(o.id).then((b) => { if (b && !photo) montrer(b); }).catch(() => {});
  zone.querySelector('input').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; photo = await reduirePhoto(f, 800); montrer(photo); });
  retirer.addEventListener('click', () => { photo = 'retirer'; montrer(null); });
  const api = { voir: () => apercu.querySelector('img')?.src ?? '', lire: () => ({ photo, url: apercu.querySelector('img')?.src ?? '' }), poser: (v) => { if (v instanceof Blob) { photo = v; montrer(v); } else { photo = v.photo; apercu.innerHTML = v.url ? `<img src="${v.url}" alt="">` : svg(icone); retirer.hidden = !v.url; } } };
  return { api, async garder() { if (!photo) return {}; await enregistrerPhoto(o.id, photo === 'retirer' ? null : photo); return { photoMaj: photo === 'retirer' ? null : Date.now() }; } };
}
// Remplit les vignettes [data-photo] d'une liste
export async function poserPhotos(conteneur) {
  for (const s of conteneur.querySelectorAll('[data-photo]')) { const b = await lirePhoto(s.dataset.photo).catch(() => null); if (b && s.isConnected) s.innerHTML = `<img src="${URL.createObjectURL(b)}" alt="" loading="lazy" decoding="async">`; }
}
