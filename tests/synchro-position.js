// Une synchro redessine l'écran : ce que j'ai fait glisser sur le côté, la recherche et la hauteur de page ne bougent pas.
const { chromium } = require('playwright'); let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), A = 'http://localhost:8765/';
  await p.goto(A); await p.waitForTimeout(400);
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (let i = 0; i < 14; i++) { await d.enregistrerObjet({ id: 'v' + i, nature: 'voyage', nom: 'Ville inventée ' + i, debut: '2031-05-0' + (1 + i % 9), fin: '2031-05-1' + (i % 9) }); await d.enregistrerObjet({ id: 'c' + i, nature: 'contact', prenom: 'Alix' + i, nom: 'Test', tags: ['Groupe ' + i] }); } });
  for (const r of ['voyages/liste', 'relations/contacts']) {
    await p.goto(A + '#/' + r); await p.reload(); await p.waitForSelector('#sphere .lo-defile'); await p.waitForTimeout(500);
    const lire = () => p.evaluate(() => { const e = [...document.querySelectorAll('#sphere .lo-defile')].find((x) => x.scrollWidth > x.clientWidth + 20); return { x: e ? Math.round(e.scrollLeft) : -1, y: Math.round(document.scrollingElement.scrollTop), q: document.querySelector('#sphere input[type=search]')?.value ?? '' }; });
    await p.evaluate(() => { document.scrollingElement.scrollTop = 120; for (const e of document.querySelectorAll('#sphere .lo-defile')) e.scrollLeft = 40; }); await p.waitForTimeout(300); const avant = await lire();
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('gr-synchronise'))); await p.waitForTimeout(1000); const apres = await lire();
    ok(avant.x > 5 && JSON.stringify(avant) === JSON.stringify(apres), `${r} : une synchro ne bouge rien (${JSON.stringify(avant)} / ${JSON.stringify(apres)})`);
  }
  await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); process.exit(ko ? 1 : 0);
})();
