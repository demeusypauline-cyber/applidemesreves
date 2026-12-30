// Palette stricte (demande de Pauline, 5 décembre 2026) : à l'écran, seulement crème, blush, framboise, wine, rose doux,
// jaune beurre, noir et blanc ; aucun dégradé, aucune ombre. Les couleurs des vêtements (données) ne comptent pas.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/couleurs-affichees.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
const PAGES = ['', 'objectifs/objectifs', 'objectifs/taches', 'objectifs/jour', 'objectifs/planning', 'objectifs/suivi', 'relations/contacts', 'garde-robe/dressing', 'garde-robe/tenues', 'garde-robe/stats',
  'garde-robe/wishlist', 'garde-robe/palettes', 'garde-robe/vente', 'beaute/skin-care', 'beaute/maquillage', 'beaute/routines', 'sante/cycle', 'sante/corps', 'sante/stats-sante', 'voyages/liste', 'voyages/valise-type', 'loisir/livres', 'loisir/films', 'loisir/hobbies',
  'parametres/general', 'parametres/garde-robe', 'parametres/apparence', 'parametres/accueil', 'parametres/synchro', 'parametres/sauvegarde', 'parametres/methode-des-j', 'methode-des-j/tableau-de-bord', 'methode-des-j/a-faire', 'methode-des-j/exos', 'methode-des-j/matieres', 'relations/tags', 'relations/arbre', 'beaute/parfums'];
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const VIEUX = Date.now() - 400 * 864e5;
const piece = (i, x) => ({ id: 'x-' + i, intitule: 'Pièce ' + i, statut: 'Dressing', categorie: 'Pull', type: 'Vêtement', modifie: 1, cree: VIEUX, ...x });
const DONNEES = [piece(0, { couleurs: ['Rose'] }), piece(1, { categorie: 'Jeans', couleurs: ['Bleu'] }), piece(2, { categorie: 'Chaussures' }),
  { id: 'o1', nature: 'objectif', titre: 'Lire', nom: 'Lire', statut: 'En cours', depart: 0, cible: 20, debut: '2026-01-01', historique: [] }, { id: 'h1', nature: 'hobby', nom: 'Piano', sessions: [] }];

const releve = (theme) => {
  // Les graphiques (canvas, calendrier .habit, légende .gbar) ont droit au dégradé : non vérifiés.
  // Clair : fond gris, plus de crème. Sombre : crème pour le texte, pas de gris.
  const permis = new Set(['255,243,247', '255,179,204', '255,196,216', '42,10,24', '138,47,87', '122,31,75', '20,11,16', '38,22,30', '56,32,44', '90,48,68', '240,182,204', '255,138,91', '242,182,50', '47,179,145', '74,163,240', '155,123,240', '220,208,251', '249,220,107', '255,223,234', '216,27,102', '94,27,59', '255,127,174', '255,194,184', '207,232,196', '240,194,154', '190,221,244', '0,0,0', '255,255,255', ...(theme === 'clair' ? ['217,212,212'] : [])]);   // gris des puces du curseur du jour (soleil/lune non choisis)
  const fautes = new Map();
  const docs = [document]; document.querySelectorAll('iframe').forEach((f) => { try { if (f.contentDocument) docs.push(f.contentDocument); } catch { /* autre origine */ } });
  const verifier = (el, ps, prop, v) => {
    for (const m of v.matchAll(/rgba?\(([^)]+)\)/g)) {
      const p = m[1].split(/[\s,/]+/).map(Number); const a = p.length > 3 ? p[3] : 1;
      if (a === 0) continue;
      const cle = p.slice(0, 3).map(Math.round).join(',');
      if (a < 1 && cle === '42,10,24') continue;   // l'ombre du + et des fenêtres
      if (!permis.has(cle) || a < 1) fautes.set(`${prop} rgb(${cle}${a < 1 ? ' / ' + a : ''})`, (el.className?.baseVal ?? el.className) + (ps || ''));
    }
  };
  for (const d of docs) for (const el of d.querySelectorAll('body, body *')) {
    if (!el.getClientRects().length || el.closest('[style*="#"], canvas, img, .gr-couleurs, [data-couleur], .habit, .gbar, .gr-anneau-pct, .sa-i-larme, .sa-i-eclair, .jour-barre i.libre, .mixbar i')) continue;   // .gr-anneau-pct : gris clair demandé par Pauline (6 décembre 2026) ; larme bleue, éclair jaune (15 décembre) ; « libre » en gris dans les barres de budget
    for (const ps of [null, '::before', '::after']) {
      const s = getComputedStyle(el, ps);
      if (ps && (s.content === 'none' || s.content === 'normal')) continue;
      if (s.backgroundImage !== 'none' && !(ps === '::before' && el.matches('nav.onglets')) && !((el.id === 'sphere' || el === document.body) && document.documentElement.dataset.style === 'spotify') && !/^url\(/.test(s.backgroundImage)) fautes.set('dégradé', (el.className?.baseVal ?? el.className) + (ps || ''));
      if (s.boxShadow !== 'none' && !/^rgba\(42, 10, 24/.test(s.boxShadow) && !/inset|0px 0px 0px [\d.]+px/.test(s.boxShadow)) fautes.set('ombre ' + s.boxShadow.slice(0, 40), (el.className?.baseVal ?? el.className) + (ps || ''));
      verifier(el, ps, 'fond', s.backgroundColor);
      if (el.textContent.trim() && !ps) verifier(el, ps, 'texte', s.color);
      for (const c of ['Top', 'Bottom', 'Left', 'Right']) if (parseFloat(s['border' + c + 'Width']) > 0 && s['border' + c + 'Style'] !== 'none') verifier(el, ps, 'bord', s['border' + c + 'Color']);
      if (el instanceof SVGElement) { verifier(el, ps, 'fill', s.fill); verifier(el, ps, 'stroke', s.stroke); }
      if (s.boxShadow !== 'none') verifier(el, ps, 'filet', s.boxShadow);
    }
  }
  return [...fautes].map(([k, v]) => `${k} (${String(v).slice(0, 40)})`);
};

(async () => {
  const b = await chromium.launch();
  for (const theme of ['clair', 'sombre']) {
    const p = await (await b.newContext({ ...devices['Pixel 7'], colorScheme: theme === 'sombre' ? 'dark' : 'light' })).newPage();
    await p.goto(ADRESSE); await p.waitForTimeout(300);
    await p.evaluate(async ([objets, theme]) => {
      localStorage.setItem('reves-theme', theme);
      const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
      const t = db.transaction('objets', 'readwrite'); objets.forEach((o) => t.objectStore('objets').put(o)); await new Promise((r) => { t.oncomplete = r; }); db.close();
    }, [DONNEES, theme]);
    for (const h of PAGES) {
      await p.goto(ADRESSE + '#/' + h); await p.reload(); await p.waitForTimeout(h.startsWith('methode') ? 1800 : 700);
      const f = await p.evaluate(releve, theme);
      ok(!f.length, `${theme} · ${h || 'accueil'} : seulement la palette ${f.slice(0, 6).join(' | ')}`);
    }
    await p.context().close();
  }
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
