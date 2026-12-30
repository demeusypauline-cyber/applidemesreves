// Contraste du texte et centrage des icônes seules, sur toutes les pages, en clair et en sombre (5 décembre 2026).
// Palette stricte (demande de Pauline, 5 décembre 2026) : à l'écran, seulement crème, blush, framboise, wine, rose doux,
// jaune beurre, noir et blanc ; aucun dégradé, aucune ombre. Les couleurs des vêtements (données) ne comptent pas.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/couleurs-affichees.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
const PAGES = ['', 'objectifs/objectifs', 'objectifs/planning', 'objectifs/suivi', 'relations/contacts', 'garde-robe/dressing', 'garde-robe/tenues', 'garde-robe/stats',
  'garde-robe/wishlist', 'garde-robe/vente', 'beaute/skin-care', 'beaute/maquillage', 'beaute/routines', 'sante/cycle', 'sante/corps', 'sante/stats-sante', 'voyages/liste', 'voyages/valise-type', 'loisir/livres', 'loisir/films', 'loisir/hobbies',
  'parametres/general', 'parametres/garde-robe', 'parametres/apparence', 'parametres/accueil', 'parametres/synchro', 'parametres/sauvegarde', 'parametres/methode-des-j', 'methode-des-j/tableau-de-bord', 'methode-des-j/a-faire', 'methode-des-j/exos', 'methode-des-j/matieres', 'relations/tags', 'relations/arbre', 'beaute/parfums'];
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const VIEUX = Date.now() - 400 * 864e5;
const piece = (i, x) => ({ id: 'x-' + i, intitule: 'Pièce ' + i, statut: 'Dressing', categorie: 'Pull', type: 'Vêtement', modifie: 1, cree: VIEUX, ...x });
const DONNEES = [piece(0, { couleurs: ['Rose'] }), piece(1, { categorie: 'Jeans', couleurs: ['Bleu'] }), piece(2, { categorie: 'Chaussures' }),
  { id: 'o1', nature: 'objectif', titre: 'Lire', nom: 'Lire', statut: 'En cours', depart: 0, cible: 20, debut: '2026-01-01', historique: [] }, { id: 'h1', nature: 'hobby', nom: 'Piano', sessions: [] }];
const audit = () => {
  const out = [];
  const docs = [document]; document.querySelectorAll('iframe').forEach((f) => { try { if (f.contentDocument && f.getClientRects().length) docs.push(f.contentDocument); } catch {} });
  const rgb = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const nom = (e) => e.tagName.toLowerCase() + '.' + String(e.className?.baseVal ?? e.className).trim().split(/\s+/).slice(0, 2).join('.');
  for (const d of docs) {
    const W = d.defaultView;
    const fond = (el) => { for (let e = el; e; e = e.parentElement) { const s = W.getComputedStyle(e); const c = rgb(s.backgroundColor); if (c && (c.length < 4 || c[3] > .5)) return c.slice(0, 3); } return W !== W.parent && !/theme-clair/.test(W.document.documentElement.className) && (/theme-sombre/.test(W.document.documentElement.className) || W.matchMedia('(prefers-color-scheme: dark)').matches) ? [0, 0, 0] : [255, 255, 255]; };   // Méthode des J laisse voir la page de l'appli
    for (const el of d.querySelectorAll('body *')) {
      if (!el.getClientRects().length) continue; const s = W.getComputedStyle(el);
      if (s.visibility === 'hidden' || +s.opacity === 0) continue;
      const txt = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (el.tagName === 'INPUT' && el.placeholder);
      if (txt) { const c = rgb(s.color).slice(0, 3), f = fond(el), r = ratio(c, f), big = parseFloat(s.fontSize) >= 18.6 || (parseFloat(s.fontSize) >= 14 && +s.fontWeight >= 700);
        if (r < (big ? 3 : 4.5)) out.push(`contraste ${r.toFixed(2)} ${nom(el)} « ${(el.textContent || el.placeholder).trim().slice(0, 25)} » rgb(${c}) sur rgb(${f})`); }
      if (el.tagName === 'svg' || el.tagName === 'SVG') {
        const p = el.parentElement, rp = p.getBoundingClientRect(), r = el.getBoundingClientRect();
        const texte = [...p.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || [...p.children].some((c) => c !== el && c.textContent.trim());
        if (!texte && !p.querySelector('input') && !p.matches('.gr-tuile-icone')) {   // icône seule dans son bouton ou sa pastille
          const dx = (r.left + r.width / 2) - (rp.left + rp.width / 2), dy = (r.top + r.height / 2) - (rp.top + rp.height / 2);
          if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) out.push(`icône décentrée ${dx.toFixed(1)},${dy.toFixed(1)} dans ${nom(p)}`);
        }
      }
    }
  }
  return [...new Set(out)];
};
(async () => {
  const b = await chromium.launch();
  for (const theme of ['clair', 'sombre']) {
    const p = await (await b.newContext({ ...devices['Pixel 7'], colorScheme: theme === 'sombre' ? 'dark' : 'light' })).newPage();
    await p.goto(ADRESSE); await p.waitForTimeout(300);
    await p.evaluate(async ([objets, theme]) => { localStorage.setItem('reves-theme', theme);
      const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
      const t = db.transaction('objets', 'readwrite'); objets.forEach((o) => t.objectStore('objets').put(o)); await new Promise((r) => { t.oncomplete = r; }); db.close(); }, [DONNEES, theme]);
    const tous = new Map();
    for (const h of PAGES) { await p.goto(ADRESSE + '#/' + h); await p.reload(); await p.waitForTimeout(h.startsWith('methode') ? 1800 : 700);
      for (const x of await p.evaluate(audit)) tous.set(x, (tous.get(x) || []).concat(h || 'accueil')); }
    ok(!tous.size, `${theme} : texte lisible (contraste WCAG ≥ 4,5, ≥ 3 en grand) et icônes seules centrées ${[...tous].slice(0, 5).map(([k, v]) => k + ' ← ' + v[0]).join(' | ')}`);
    await p.context().close();
  }
  await b.close();
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
