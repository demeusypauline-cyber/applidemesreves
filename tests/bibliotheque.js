// Tests de Cinémathèque › Livres : une étagère défilable par section, aperçu des livres lus par année. Titres fictifs.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/bibliotheque.js
const { chromium } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), erreurs = [], p = await (await b.newContext({ viewport: { width: 390, height: 850 }, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(A); await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'); let k = 0;
    const l = (n, x) => Promise.all(Array.from({ length: n }, (_, i) => d.enregistrerObjet({ id: 'b' + ++k, nature: 'livre', titre: ['Nuit', 'Un titre inventé assez long', 'Le très long voyage imaginaire de la reine des montagnes'][k % 3], couleur: k % 5, pagesTotales: 80 + (k * 97) % 640, origine: k % 4 ? 'Bibliothèque' : 'Non possédé', cree: k, modifie: 1, ...x(i) })));
    await l(5, (i) => ({ statut: 'En cours', debut: '2026-12-0' + (i + 1) })); await l(30, () => ({ statut: 'À lire' })); await l(12, () => ({ statut: 'Abandonné', fin: '2026-05-01' }));
    for (const [a, n] of [[2022, 1], [2023, 8], [2024, 45], [2025, 22], [2026, 14]]) await l(n, (i) => ({ statut: 'Lu', fin: `${a}-${String(1 + i % 12).padStart(2, '0')}-1${i % 9}` })); await l(3, () => ({ statut: 'Lu' })); await d.enregistrerObjet({ ...(await d.tousLesObjets()).find((x) => x.fin?.startsWith('2022')), origine: 'Non possédé' });
  });
  for (const w of [360, 390, 800]) {
    await p.setViewportSize({ width: w, height: 850 }); await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-dos');
    const r = await p.evaluate(() => ({ rayons: document.querySelectorAll('.lo-rayon').length, planches: [...document.querySelectorAll('.lo-rayon')].map((x) => x.querySelectorAll('.lo-planche').length), fin: [...document.querySelectorAll('.lo-planche')].every((x) => x.scrollLeft + x.clientWidth >= x.scrollWidth - 2), hauts: new Set([...document.querySelectorAll('.lo-planche:not(.lo-planche-face)')].map((x) => x.offsetHeight)).size, page: document.documentElement.scrollWidth <= innerWidth,
      textes: [...document.querySelectorAll('.lo-dos, .lo-plat')].filter((c) => { const a = c.querySelector('span').getBoundingClientRect(), b = c.getBoundingClientRect(); return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1; }).length }));
    ok(r.rayons === 4 && r.planches.every((n) => n === 1) && r.fin && r.hauts === 1 && r.page && !r.textes, `Largeur ${w} : une étagère par section, ouverte sur les plus récents, la page ne déborde pas ${JSON.stringify(r)}`);
    if (w === 390 && process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'b1.png' });
    await p.click('[data-apercu]'); await p.waitForSelector('#lo-dlg-apercu[open]');
    const v = await p.evaluate(() => { const d = document.querySelector('#lo-dlg-apercu'), z = d.getBoundingClientRect(), dos = [...d.querySelectorAll('.lo-dos')];
      return { annees: [...d.querySelectorAll('.lo-annee h2')].map((x) => x.firstChild.textContent), nb: d.querySelectorAll('.lo-dos, .lo-plat').length, vue: d.scrollHeight <= d.clientHeight + 1, dedans: [...d.querySelectorAll('.lo-dos, .lo-plat')].every((x) => { const r = x.getBoundingClientRect(); return r.right <= z.right && r.bottom <= z.bottom && r.width > 1; }), textes: d.querySelector('.lo-mini').innerText.includes('Nuit'),
        prop: new Set(dos.map((x) => (x.getBoundingClientRect().width / parseFloat(x.style.getPropertyValue('--w'))).toFixed(2))).size, ecartHauteurs: ((h) => +(Math.max(...h) - Math.min(...h)).toFixed(2))([...d.querySelectorAll('.lo-planche')].map((x) => x.getBoundingClientRect().height)), parEtagere: [...d.querySelectorAll('.lo-planche')].map((x) => x.querySelectorAll('.lo-dos, .lo-plat').length) }; });
    ok(v.annees.join() === '2026,2025,2024,2023,2022,Sans date' && v.nb === 93 && v.vue && v.dedans && !v.textes && v.prop <= 2 && v.ecartHauteurs < 0.6 && Math.max(...v.parEtagere) >= 30 && v.parEtagere.length === 7, `Largeur ${w} : aperçu, années marquées, tout sur une vue ${JSON.stringify(v)}`);
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + `b2-${w}.png` });
    await p.click('#lo-dlg-apercu [data-fermer]');
  }
  await p.evaluate(() => { document.querySelector('[data-etagere="Lu"]').scrollLeft = 300; }); await p.waitForTimeout(200);
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('gr-synchronise'))); await p.waitForTimeout(400);
  ok(await p.evaluate(() => Math.abs(document.querySelector('[data-etagere="Lu"]').scrollLeft - 300) < 3), 'Après une mise à jour, l’étagère reste où je l’ai laissée');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
