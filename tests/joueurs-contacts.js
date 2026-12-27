// Les joueurs de badminton sont dans Contacts, en figurants, sans doublon. Noms inventés.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`)); p.setDefaultTimeout(8000);
  await p.goto(A); await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), e = (o) => d.enregistrerObjet({ cree: 1, modifie: 5, ...o });
    await e({ id: 'c1', nature: 'contact', prenom: 'Alice', nom: 'Test' });
    await e({ id: 's1', nature: 'seance', type: 'Match', date: '2026-01-02', equipeA: ['Moi', 'alice'], equipeB: ['Zed', 'Yvo (Club)'], pointsA: 21, pointsB: 10, score: '21-10', format: 'Double' });
    await e({ id: 's2', nature: 'seance', type: 'Match', date: '2026-01-03', equipeA: ['Moi'], equipeB: ['zed'], pointsA: 21, pointsB: 12, score: '21-12', format: 'Simple' });
  });
  const contacts = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => o.nature === 'contact' && !o.supprime));
  const ouvrir = async () => { await p.goto(A + '#/relations/contacts'); await p.reload(); await p.waitForSelector('.re-figurants'); await p.waitForTimeout(200); };
  await ouvrir(); ok((await p.$$eval('.re-figurant', (l) => l.map((e) => e.textContent.trim()).sort())).join() === 'Yvo (Club),Zed', 'Figurants : les joueurs, sans « Moi », sans doublon de casse ni d’un contact existant');
  await ouvrir(); ok((await contacts()).length === 3, 'Rouvrir ne crée rien de plus');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), c = (await d.tousLesObjets()).find((x) => x.prenom === 'Yvo (Club)'); await d.supprimerObjet(c.id); }); await ouvrir(); ok((await contacts()).length === 2, 'Une fiche supprimée ne revient pas');
  await p.evaluate(async () => { const m = await import('./relations/contacts.js'), d = await import('./garde-robe/donnees.js'); for (const s of (await d.tousLesObjets()).filter((x) => x.nature === 'seance')) await d.enregistrerObjet({ ...s, equipeB: s.equipeB.map((n) => (/^zed$/i.test(n) ? 'Zack' : n)) }); await m.joueurRenomme('Zed'); });
  ok((await contacts()).map((c) => c.prenom).sort().join() === 'Alice,Zack', 'Joueur renommé : sa fiche suit');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
