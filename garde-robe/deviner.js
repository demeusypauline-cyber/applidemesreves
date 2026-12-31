// Deviner un rangement avec le titre, mot par mot, à partir de ce que j'ai déjà rangé. Pur, sur l'appareil.
const plat = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set('de du des la le les un une et ou au aux en pour avec sans par sur dans chez mon ma mes son sa ses the of and a l d j n s c x fois petit petite grand grande nouveau nouvelle truc achat achats autre autres jour soir midi matin lundi mardi mercredi jeudi vendredi samedi dimanche janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre'.split(' '));
export const racine = (m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m);   // « jupes », « manteaux » : comme au singulier
export const mots = (t) => plat(t).split(' ').filter((m) => m && !VIDES.has(m) && !/^\d+$/.test(m)).map(racine);
// exemples : [[titre, valeur]]. Rend devine(titre) → { valeur, sur } ou null quand rien ne ressort.
export function apprendre(exemples) {
  const vus = new Map(), entiers = new Map();
  for (const [t, v] of exemples) { if (!v) continue; const l = [...new Set(mots(t))]; if (!l.length) continue; const e = l.join(' '); for (const [m, k] of [[entiers, e], ...l.map((x) => [vus, x])]) { const c = m.get(k) ?? new Map(); c.set(v, (c.get(v) ?? 0) + 1); m.set(k, c); } }
  const premier = (c) => { const l = [...c].sort((a, b) => b[1] - a[1]), n = l.reduce((s, [, x]) => s + x, 0); return { valeur: l[0][0], sur: l[0][1] / n }; };
  return (titre) => {
    const l = [...new Set(mots(titre))]; if (!l.length) return null; const e = entiers.get(l.join(' ')); if (e) { const p = premier(e); if (p.sur >= 0.6) return p; }
    const points = new Map(); let total = 0;
    for (const [i, m] of l.entries()) { const c = vus.get(m); if (!c) continue; const n = [...c.values()].reduce((a, b) => a + b, 0), poids = (i ? 1 : 1.5) * (1 - 1 / (n + 1)) / c.size; for (const [v, k] of c) { points.set(v, (points.get(v) ?? 0) + poids * k / n); } total += poids; }   // un mot rangé partout ne dit rien ; le premier mot dit le plus
    if (!total) return null; const [valeur, x] = [...points].sort((a, b) => b[1] - a[1])[0]; return x / total >= 0.6 ? { valeur, sur: x / total } : null;
  };
}
// Dans une fiche : le choix (liste) suit le titre pendant que je l'écris. Déjà rempli, ou choisi par moi : il ne bouge plus.
export function suivreTitre(titre, choix, deviner, apres = () => {}) {
  if (!titre || !choix) return; let mien = !!choix.value, moi = false, attend = 0;
  const poser = () => {
    clearTimeout(attend); if (mien) return; const v = deviner(titre.value) || ''; if (v === choix.value) return;
    if (v && ![...choix.options].some((o) => o.value === v)) choix.add(new Option(v, v));
    moi = true; choix.value = v; for (const e of ['input', 'change']) choix.dispatchEvent(new Event(e, { bubbles: true })); moi = false; if (v) apres(v);
  };
  choix.addEventListener('change', () => { if (!moi) mien = !!choix.value; });
  titre.addEventListener('input', () => { clearTimeout(attend); attend = setTimeout(poser, 250); }); titre.addEventListener('change', poser);
  titre.form?.addEventListener('submit', poser, true);
}
