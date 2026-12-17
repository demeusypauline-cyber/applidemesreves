// Recherche globale : trouve une fiche, une sphère, jamais la santé. Lancer : node tests/recherche.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    const { ecrireObjet } = await import('./garde-robe/donnees.js'); const t = Date.now();
    await ecrireObjet({ id: 'livre-test-zz', nature: 'livre', titre: 'Zorglub le magnifique', auteur: 'Test', modifie: t, cree: t });
    await ecrireObjet({ id: 'sante-2026-02-02', nature: 'sante-jour', humeur: 'zorglub secret', modifie: t });
  });
  await p.reload(); await p.waitForTimeout(500);
  await p.click('#bouton-recherche'); await p.fill('#rg-champ', 'zorglub'); await p.waitForTimeout(200);
  const lignes = await p.$$eval('.rg-ligne', (l) => l.map((x) => x.textContent));
  ok(lignes.length === 1 && /Zorglub/.test(lignes[0]), 'La fiche est trouvée, et une seule (' + lignes.length + ')');
  await p.fill('#rg-champ', 'skin'); await p.waitForTimeout(200);
  ok((await p.$$('.rg-ligne')).length >= 1, 'Les onglets sont trouvés');
  await p.click('.rg-ligne'); await p.waitForTimeout(400);
  ok(/#\/beaute\/skin-care/.test(await p.evaluate(() => location.hash)), 'Un toucher ouvre la bonne page');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
