// Journal › Idées et Souvenirs. Serveur à la racine : python3 -m http.server 8765, puis node tests/idees.js (données inventées)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
  const jpg = path.join(os.tmpdir(), 'idee-test.png');
  fs.writeFileSync(jpg, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  await p.goto('http://localhost:8765/index.html#/journal/idees'); await p.reload(); await p.waitForTimeout(800);
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const t = Date.now();
    await d.enregistrerObjet({ id: 'l1', nature: 'liste-perso', nom: 'Activités', elements: [{ id: 'a', texte: 'Pique-nique', fait: false }, { id: 'b', texte: 'Poterie', fait: false }], cree: 1, modifie: t }); });
  await p.reload(); await p.waitForSelector('[data-generer]');
  await p.click('[data-generer]');
  ok(/Pique-nique|Poterie/.test(await p.textContent('.id-carte')), 'Générer propose une idée venant de mes listes');
  await p.setInputFiles('#id-photo', jpg); await p.waitForTimeout(800);
  const r = await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const o = await d.tousLesObjets(); return { s: o.filter((x) => x.nature === 'souvenir').length, faits: o.find((x) => x.id === 'l1').elements.filter((e) => e.fait).length }; });
  ok(r.s === 1 && r.faits === 1, 'Une photo range un souvenir et coche l’idée dans sa liste');
  await p.goto('http://localhost:8765/index.html#/journal/souvenirs'); await p.reload(); await p.waitForSelector('.sv-grille');
  ok(await p.$$eval('.sv-pola', (e) => e.length) >= 1, 'Le livre montre le polaroid du jour');
  const m0 = await p.textContent('#sv-titre'); await p.click('[data-tourner="-1"]'); await p.waitForTimeout(500);
  ok((await p.textContent('#sv-titre')) !== m0, 'Tourner la page change de mois');
  await b.close(); process.exit(echecs ? 1 : 0);
})();
