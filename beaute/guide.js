// Beauté › Routine guidée : un produit à la fois, en grand ; je coche (ou je balaie) et le suivant arrive. Un minuteur de pose si l'étape en a un.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// etapes : [{ id, titre, sous, minutes, photo }] pas encore faites ; faire(id) coche l'étape
export function ouvrirGuide(svg, titre, etapes, faire, apres) {
  const dlg = preparerFenetre('bt-dlg-guide'); dlg.setAttribute('aria-labelledby', 'bt-dlg-guide-t');
  let i = 0, tic = null, x0 = null; const arreter = () => { clearInterval(tic); tic = null; };
  const montrer = () => {
    arreter(); if (i >= etapes.length) return dlg.close();
    const e = etapes[i];
    dlg.innerHTML = `<form method="dialog" class="gr-form sp-guide"><div class="gr-entete"><h1 id="bt-dlg-guide-t">${echapper(titre)}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <span class="fi-piste" role="img" aria-label="Étape ${i + 1} sur ${etapes.length}"><span class="fi-rempli" style="inline-size:${Math.round((i / etapes.length) * 100)}%"></span></span>
      <span class="bt-guide-photo">${e.photo ? `<img src="${e.photo}" alt="">` : svg('skincare')}</span><p class="sp-guide-sous">${echapper(e.titre)}</p>${e.minutes ? `<b class="sp-chiffre bt-pose">${mmss(e.minutes * 60)}</b>` : ''}
      <div class="sp-guide-boutons">${e.minutes ? `<button type="button" class="gr-rond" data-g="pose" aria-label="Lancer le temps de pose">${svg('lecture')}</button>` : ''}<button type="button" class="gr-rond sp-gros" data-g="fait" aria-label="Fait : ${echapper(e.titre)}">${svg('coche')}</button><button type="button" class="gr-icone gr-icone-discrete" data-g="passer" aria-label="Passer">${svg('suivant')}</button></div></form>`;
    dlg.querySelector('[data-g=fait]').focus({ preventScroll: true });
  };
  let occupe = false;   // deux touchers très rapprochés ne cochent qu'une étape
  const fait = async () => { if (occupe || i >= etapes.length) return; occupe = true; if (navigator.vibrate) navigator.vibrate(15); const e = etapes[i++]; try { await faire(e.id); } finally { occupe = false; } montrer(); };
  dlg.onclick = (ev) => {
    const g = ev.target.closest('[data-g]')?.dataset.g; if (!g) return;
    if (g === 'fait') return fait(); if (g === 'passer') { i++; return montrer(); }
    const fin = Date.now() + etapes[i].minutes * 6e4; arreter();
    tic = setInterval(() => { const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); dlg.querySelector('.bt-pose').textContent = mmss(r); if (!r) { arreter(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } }, 250);
  };
  dlg.onpointerdown = (e) => { x0 = e.target.closest('button') ? null : e.clientX; };
  dlg.onpointerup = (e) => { if (x0 !== null && x0 - e.clientX > 70) fait(); x0 = null; };
  dlg.addEventListener('close', () => { arreter(); dlg.onclick = dlg.onpointerdown = dlg.onpointerup = null; apres(); }, { once: true });
  montrer(); if (!etapes.length) return; dlg.showModal(); dlg.querySelector('[data-g=fait]')?.focus({ preventScroll: true });
}
// Coût d'un usage : prix ÷ nombre de fois où le produit a été utilisé (routine cochée, ou hors routine, ou parfum porté). Null sans prix ni usage.
export function usages(produit, routine, journal) {
  const siennes = new Set((routine?.etapes ?? []).filter((e) => e.produit === produit.id).map((e) => e.id));
  return new Set([...journal.filter((j) => (!produit.ouverture || j.date >= produit.ouverture) && (j.faits?.some((f) => siennes.has(f)) || j.extras?.some((x) => x.produit === produit.id))).map((j) => j.date), ...(produit.portes ?? [])]).size;
}
export const coutParUsage = (produit, n) => (produit.prix > 0 && n > 0 ? produit.prix / n : null);
