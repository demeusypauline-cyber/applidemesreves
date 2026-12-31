// Garde-robe › Matières d'un vêtement : nom et pourcentage, saisis à la main, lus dans un texte collé
// (« 80 % coton, 20 % polyester ») ou lus sur la photo de l'étiquette (reconnaissance de texte dans le téléphone :
// la photo ne quitte pas l'appareil ; seul le petit programme de lecture est téléchargé la première fois).
import { echapper } from './commun.js';

// noms reconnus (français et anglais des étiquettes) -> nom rangé
const MATIERES = [
  ['coton', /coton|cotton|algod/], ['polyester', /polyest|polyéster/], ['élasthanne', /[eé]lasthanne|elastane|elastan|spandex|lycra/],
  ['viscose', /viscose|rayonne|rayon/], ['polyamide', /polyamide|nylon|nailon/], ['acrylique', /acryl/], ['laine', /laine|wool/],
  ['lin', /\blin\b|linen/], ['soie', /soie|silk/], ['cachemire', /cachemire|cashmere/], ['modal', /modal/], ['lyocell', /lyocell|tencel/],
  ['cuir', /\bcuir|leather/], ['polyuréthane', /polyur[eé]thane|polyurethan/], ['chanvre', /chanvre|hemp/], ['mohair', /mohair/], ['alpaga', /alpaga|alpaca/],
];
export const NOMS_MATIERES = MATIERES.map(([n]) => n);
const rangee = (mots) => { const t = mots.toLowerCase(); const m = MATIERES.find(([, r]) => r.test(t)); return m ? m[0] : t.trim().split(/\s+/)[0]; };

// texte -> [{ nom, pct }] ; garde la première apparition de chaque matière (les étiquettes répètent en plusieurs langues)
export function lireComposition(texte) {
  const t = String(texte ?? '').replace(/\s+/g, ' ').replace(/,(\d)/g, '.$1');
  const nom = '([A-Za-zÀ-ÿ]+(?:\\s+[A-Za-zÀ-ÿ]+)?)';
  const trouves = [...t.matchAll(new RegExp(`(\\d{1,3}(?:\\.\\d+)?)\\s*%\\s*${nom}`, 'g'))].map((m) => [m[2], m[1]]);
  const paires = trouves.length ? trouves : [...t.matchAll(new RegExp(`${nom}\\s*:?\\s*(\\d{1,3}(?:\\.\\d+)?)\\s*%`, 'g'))].map((m) => [m[1], m[2]]);
  const vu = new Map();
  for (const [mots, pct] of paires) {
    const n = rangee(mots), p = Number(pct);
    if (!n || p <= 0 || p > 100 || vu.has(n)) continue;
    vu.set(n, p);
  }
  return [...vu].map(([nom, pct]) => ({ nom, pct }));
}

// photo d'étiquette -> texte (Tesseract, chargé à la demande)
async function tesseract() {
  if (window.Tesseract) return window.Tesseract;
  await new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload = ok; s.onerror = () => ko(new Error('Lecture indisponible hors connexion la première fois.'));
    document.head.appendChild(s);
  });
  return window.Tesseract;
}
export async function lireEtiquette(fichier) {
  const T = await tesseract();
  const r = await T.recognize(fichier, 'fra+eng');
  return r.data.text;
}

const ligne = (m, svg) => `<li class="gr-matiere"><input name="matiere-nom" list="gr-noms-matieres" autocomplete="off" aria-label="Matière" value="${echapper(m.nom ?? '')}">
  <label class="gr-pct"><input name="matiere-pct" type="number" inputmode="decimal" min="0" max="100" step="1" aria-label="Pourcentage" value="${m.pct ?? ''}"><span>%</span></label>
  <button type="button" class="gr-icone gr-icone-discrete" data-retirer-matiere aria-label="Retirer la matière">${svg('fermer')}</button></li>`;

export function htmlMatieres(svg, o) {
  return `<fieldset class="gr-groupe gr-groupe-matieres" id="gr-matieres"><legend>Matières</legend>
    <ul class="gr-matieres-liste" id="gr-matieres-liste">${(o.matieres ?? []).map((m) => ligne(m, svg)).join('')}</ul>
    <p class="gr-matieres-total" id="gr-matieres-total" aria-live="polite"></p>
    <div class="gr-boutons">
      <button type="button" class="gr-pilule gr-pilule-claire" id="gr-ajout-matiere">${svg('plus')}<span>Matière</span></button>
      <label class="gr-pilule gr-pilule-claire">${svg('photo')}<span>Étiquette</span><input type="file" accept="image/*" id="gr-etiquette" hidden></label>
      <button type="button" class="gr-pilule gr-pilule-claire" data-camera aria-label="Photographier l’étiquette" title="Photographier l’étiquette">${svg('appareil')}</button>
      <button type="button" class="gr-pilule gr-pilule-claire" id="gr-coller-etiquette">${svg('crayon')}<span>Coller le texte</span></button>
    </div>
    <div class="gr-coller" id="gr-coller" hidden><textarea id="gr-texte-etiquette" rows="2" aria-label="Texte de l’étiquette" placeholder="80 % coton, 20 % polyester"></textarea>
      <button type="button" class="gr-pilule" id="gr-lire-texte">Lire</button></div>
    <p class="gr-matieres-etat" id="gr-matieres-etat" role="status"></p>
    <datalist id="gr-noms-matieres">${NOMS_MATIERES.map((n) => `<option value="${n}">`).join('')}</datalist></fieldset>`;
}

export function brancherMatieres(dlg, svg) {
  const liste = dlg.querySelector('#gr-matieres-liste'), total = dlg.querySelector('#gr-matieres-total'), etat = dlg.querySelector('#gr-matieres-etat');
  const maj = () => {
    const rows = [...liste.querySelectorAll('.gr-matiere')];
    const somme = rows.reduce((t, r) => t + (Number(r.querySelector('[name=matiere-pct]').value) || 0), 0);
    total.innerHTML = rows.length ? `${svg(somme === 100 ? 'coche' : 'rupture')}<b>${somme} %</b>` : '';
    total.dataset.ok = rows.length && somme === 100 ? 'oui' : 'non';
  };
  const remplir = (l) => { liste.innerHTML = l.map((m) => ligne(m, svg)).join(''); maj(); };
  const dire = (t) => { etat.textContent = t; };
  liste.addEventListener('input', maj);
  liste.addEventListener('click', (e) => { const b = e.target.closest('[data-retirer-matiere]'); if (b) { b.closest('.gr-matiere').remove(); maj(); } });
  dlg.querySelector('#gr-ajout-matiere').addEventListener('click', () => { liste.insertAdjacentHTML('beforeend', ligne({}, svg)); liste.lastElementChild.querySelector('input').focus(); maj(); });
  dlg.querySelector('#gr-coller-etiquette').addEventListener('click', () => { const z = dlg.querySelector('#gr-coller'); z.hidden = !z.hidden; if (!z.hidden) dlg.querySelector('#gr-texte-etiquette').focus(); });
  const appliquer = (texte) => {
    const l = lireComposition(texte);
    if (!l.length) { dire('Aucune matière trouvée.'); return false; }
    remplir(l); dire(''); return true;
  };
  dlg.querySelector('#gr-lire-texte').addEventListener('click', () => appliquer(dlg.querySelector('#gr-texte-etiquette').value));
  dlg.querySelector('#gr-etiquette').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    dire('Lecture de l’étiquette…');
    try { appliquer(await lireEtiquette(f)); } catch (err) { dire(err.message || 'Lecture impossible.'); }
    e.target.value = '';
  });
  maj();
}

export const lireMatieres = (dlg) => [...dlg.querySelectorAll('.gr-matiere')].map((r) => ({ nom: r.querySelector('[name=matiere-nom]').value.trim().toLowerCase(), pct: Number(r.querySelector('[name=matiere-pct]').value) || null }))
  .filter((m) => m.nom);
