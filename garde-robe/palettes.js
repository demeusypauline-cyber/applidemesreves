// Mes palettes de couleurs (colorimétrie) : une pièce est « dans ma palette » si une de ses couleurs est proche d'une couleur d'une palette.
import { COULEURS } from './listes.js';

export const PALETTES = {
  Hiver: [['Bois de rose', '#C48A8A'], ['Bordeaux chaud', '#8B1E3F'], ['Rouge brique', '#C0392B'], ['Camel', '#A97142'], ['Kaki chaud', '#6B8E23'], ['Bleu pétrole', '#0F4C5C'], ['Brun chocolat', '#4E342E'], ['Doré', '#D4AF37']],
  Été: [['Corail', '#FF6F61'], ['Orange brûlé', '#E67E22'], ['Jaune chaud', '#F1C40F'], ['Turquoise chaud', '#1ABC9C'], ['Vert jade', '#16A085'], ['Bleu marine chaud', '#2C3E50'], ['Bronze', '#CD7F32']],
  Neutres: [['Brun très foncé', '#3B2F2F'], ['Vert forêt', '#2F3E34'], ['Ivoire', '#F2E2C4']],
};
export const NOMS_PALETTES = Object.keys(PALETTES);
const SEUIL = 60;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// distance entre deux couleurs (« redmean » : plus proche de l'œil qu'un simple écart de rouge, vert, bleu)
export function distance(a, b) {
  const A = rgb(a), B = rgb(b), r = (A[0] + B[0]) / 2;
  return Math.sqrt((2 + r / 256) * (A[0] - B[0]) ** 2 + 4 * (A[1] - B[1]) ** 2 + (2 + (255 - r) / 256) * (A[2] - B[2]) ** 2);
}
// palettes dont une couleur de la pièce est proche
export function palettesDe(objet) {
  const hexs = (objet.couleurs ?? []).map((c) => COULEURS[c]).filter(Boolean);
  return NOMS_PALETTES.filter((n) => PALETTES[n].some(([, h]) => hexs.some((x) => distance(x, h) <= SEUIL)));
}
export const dansMaPalette = (objet) => palettesDe(objet).length > 0;

export const htmlPalettes = () => `<div class="gr-palettes">${NOMS_PALETTES.map((n) => `<div class="gr-palette"><h3>${n}</h3><div>${PALETTES[n].map(([nom, h]) => `<i class="gr-pastille" title="${nom}" style="--c:${h}"></i>`).join('')}</div></div>`).join('')}</div>`;
