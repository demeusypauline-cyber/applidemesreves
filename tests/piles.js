// Couleurs des piles (forme) et des bonhommes (humeur) : même couleur par niveau à l'accueil, dans l'agenda et dans la fiche de la nuit.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/piles.js
let echecs = 0, vues = 0;
const { chromium } = require('playwright');
const NOMS = { 'rgb(165, 18, 79)': 'wine', 'rgb(219, 26, 110)': 'framboise', 'rgb(255, 95, 162)': 'rose', 'rgb(255, 220, 234)': 'blush', 'rgb(255, 156, 197)': 'beurre', 'rgb(168, 230, 195)': 'vert', none: 'vide' };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 800 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/'); await p.waitForSelector('#jour-forme .so-humeur', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300);
  const lire = (sel) => p.$$eval(sel, (l) => l.map((x) => getComputedStyle(x.querySelector('rect, circle')).fill));
  const serie = async (nom, sel) => {
    const r = [];
    for (let i = 0; i < 5; i++) { const c = p.locator(sel).nth(i); await c.scrollIntoViewIfNeeded(); await c.click(); await p.mouse.move(1, 1); await p.waitForTimeout(350); const f = await lire(sel); r.push((NOMS[f[i]] ?? f[i]) + (f.filter((x) => x !== 'none').length === 1 ? '' : '!' + f.map((x) => NOMS[x] ?? x))); }
    const bon = r.join(' ') === 'wine framboise rose beurre vert'; vues++; if (!bon) echecs++; console.log((bon ? 'OK   ' : 'ÉCHEC ') + nom + ' : ' + r.join(' '));
  };
  if (await p.$('#jour-forme .so-humeur')) { await serie('accueil forme', '#jour-forme .so-humeur'); await serie('accueil humeur', '#jour-humeur .so-humeur'); }
  await p.goto('http://localhost:8765/' + '#/sante/cycle'); await p.reload(); await p.waitForTimeout(1000);
  for (const m of ['forme', 'humeur']) if (await p.$(`[data-mode="${m}"]`)) {
    await p.click(`[data-mode="${m}"]`); await p.waitForTimeout(300); await serie('agenda ' + m, '#cy-choix .so-humeur');
  } else console.log('pas de mode', m, await p.evaluate(() => location.hash + ' ' + document.querySelector('#onglets')?.innerText.replace(/\s+/g, ' ')));
  await p.evaluate(async () => { const m = await import('./sante/sommeil.js'); const { icone } = await import('./garde-robe/commun.js').catch(() => ({})); m.ouvrirNuit(icone ?? (() => ''), new Date().toISOString().slice(0, 10), () => {}); });
  await p.waitForTimeout(700); if (await p.$('.so-forme .so-humeur')) await serie('nuit forme', '.so-forme .so-humeur');
  await b.close(); if (vues !== 5) { echecs++; console.log('ÉCHEC : ' + vues + ' séries vues sur 5'); }
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
