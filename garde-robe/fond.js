// Garde-robe › Enlever le fond d'une photo, sur l'appareil, sans rien envoyer : le fond uni (photos de boutique) devient transparent, la pièce remplit le cadre 3:4.
// Un fond chargé, ou une pièce de la même couleur que le fond, reste tel quel : null. La photo d'origine est gardée à côté, pour revenir en arrière.
import { tousLesObjets, enregistrerObjet, lirePhoto, enregistrerPhoto } from './donnees.js';

export const cleOrigine = (id) => id + '~fond';
const COTE = 900, LOIN = 36, PAS = 12;   // écart avec la couleur du fond, écart entre deux points voisins (0 à 441)

export async function detourer(fichier) {
  let image; try { image = await createImageBitmap(fichier); } catch { return null; }
  const e = Math.min(1, COTE / Math.max(image.width, image.height)), L = Math.round(image.width * e), H = Math.round(image.height * e), N = L * H; if (L < 40 || H < 40) return null;
  const toile = Object.assign(document.createElement('canvas'), { width: L, height: H }), c = toile.getContext('2d', { willReadFrequently: true }); c.drawImage(image, 0, 0, L, H);
  const img = c.getImageData(0, 0, L, H), d = img.data;
  // la couleur du fond : la valeur du milieu sur le tour de la photo
  const tour = []; for (let x = 0; x < L; x++) tour.push(x, (H - 1) * L + x); for (let y = 1; y < H - 1; y++) tour.push(y * L, y * L + L - 1);
  if (tour.filter((i) => d[i * 4 + 3] < 200).length > tour.length / 2) return null;   // déjà sans fond
  const F = [0, 1, 2].map((k) => tour.map((i) => d[i * 4 + k]).sort((a, b) => a - b)[tour.length >> 1]);
  const ecart = (i) => Math.hypot(d[i * 4] - F[0], d[i * 4 + 1] - F[1], d[i * 4 + 2] - F[2]), voisin = (i, j) => Math.hypot(d[i * 4] - d[j * 4], d[i * 4 + 1] - d[j * 4 + 1], d[i * 4 + 2] - d[j * 4 + 2]);
  if (tour.filter((i) => ecart(i) < LOIN).length < tour.length * .7) return null;   // fond chargé
  // le fond : tout ce qu'on atteint depuis le bord sans changer de couleur
  const fond = new Uint8Array(N), pile = new Int32Array(N); let n = 0;
  for (const i of tour) if (!fond[i] && ecart(i) < LOIN) { fond[i] = 1; pile[n++] = i; }
  while (n) { const i = pile[--n], x = i % L; for (const j of [x ? i - 1 : -1, x < L - 1 ? i + 1 : -1, i - L, i + L]) if (j >= 0 && j < N && !fond[j] && ecart(j) < LOIN && voisin(i, j) < PAS) { fond[j] = 1; pile[n++] = j; } }
  // les morceaux : je garde la pièce (ou la paire), pas les poussières
  const lot = new Int32Array(N), tailles = [0];
  for (let i = 0; i < N; i++) if (!fond[i] && !lot[i]) { const k = tailles.length; let t = 0; lot[i] = k; pile[n++] = i; while (n) { const a = pile[--n], x = a % L; t++; for (const j of [x ? a - 1 : -1, x < L - 1 ? a + 1 : -1, a - L, a + L]) if (j >= 0 && j < N && !fond[j] && !lot[j]) { lot[j] = k; pile[n++] = j; } } tailles.push(t); }
  const grand = tailles.reduce((a, b) => Math.max(a, b), 0), piece = new Uint8Array(N); let aire = 0, loin = 0, x0 = L, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < N; i++) if (lot[i] && tailles[lot[i]] > grand * .04) { piece[i] = 1; aire++; loin += Math.min(200, ecart(i)); const x = i % L, y = (i / L) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (aire < N * .03 || aire > N * .92 || loin / aire < 40 || aire < (x1 - x0) * (y1 - y0) * .15) return null;   // rien trouvé, ou presque la couleur du fond
  // bord adouci : la moyenne des neuf points, un peu rentrée pour ne pas garder de liseré
  for (let i = 0; i < N; i++) { if (!piece[i]) { d[i * 4 + 3] = 0; continue; } const x = i % L, y = (i / L) | 0; let s = 0, m = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (x + a >= 0 && x + a < L && y + b >= 0 && y + b < H) { m++; s += piece[i + b * L + a]; } d[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, (s / m - .45) / .55))); }
  c.putImageData(img, 0, 0);
  // la pièce remplit un cadre 3:4, avec une petite marge
  const l = x1 - x0 + 1, h = y1 - y0 + 1, cadre = document.createElement('canvas'); cadre.height = Math.round(Math.max(h / .92, l / .92 * 4 / 3)); cadre.width = Math.round(cadre.height * 3 / 4);
  cadre.getContext('2d').drawImage(toile, x0, y0, l, h, (cadre.width - l) / 2, (cadre.height - h) / 2, l, h);
  return new Promise((ok) => cadre.toBlob(ok, 'image/webp', .88));
}

// Enlève le fond de plusieurs pièces ; rend ce qu'il faut pour annuler
export async function enleverFonds(ids) {
  const faits = [], veut = new Set(ids);
  for (const o of (await tousLesObjets()).filter((x) => !x.supprime && veut.has(x.id))) {
    const p = await lirePhoto(o.id); if (!(p instanceof Blob)) continue; const n = await detourer(p); if (!n) continue;
    await enregistrerPhoto(cleOrigine(o.id), p); await enregistrerPhoto(o.id, n); const t = Date.now(); await enregistrerObjet({ ...o, photoOrigine: cleOrigine(o.id), photoMaj: t, modifie: t }); faits.push(o.id);
  }
  return faits;
}
export async function remettreFonds(ids) {
  const veut = new Set(ids);
  for (const o of (await tousLesObjets()).filter((x) => !x.supprime && veut.has(x.id))) { const p = await lirePhoto(cleOrigine(o.id)); if (!p) continue; const t = Date.now(); await enregistrerPhoto(o.id, p); await enregistrerObjet({ ...o, photoOrigine: null, photoMaj: t, modifie: t }); }
}
