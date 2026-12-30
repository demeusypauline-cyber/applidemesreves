// Garde-robe › Le fond des photos reste (demande du 30 décembre 2026). Les photos détourées ce soir-là reprennent leur photo d'origine, gardée sous « id~fond ».
import { tousLesObjets, enregistrerObjet, lirePhoto, enregistrerPhoto, oublierPhotos } from './donnees.js';

export async function remettreFonds() {
  for (const o of (await tousLesObjets()).filter((x) => !x.supprime && x.photoOrigine)) {
    const p = await lirePhoto(o.photoOrigine); if (!p) continue;   // l'original est sur l'autre appareil : il le rendra par la synchronisation
    const t = Date.now(); await enregistrerPhoto(o.id, p); await enregistrerObjet({ ...o, photoOrigine: null, photoMaj: t, modifie: t }); await oublierPhotos([o.photoOrigine]);
  }
}
