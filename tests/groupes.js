// Wishlist : grouper en touchant les cartes, tout reste affiché, seuls filtres = sphères. Idées inventées.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([devices['Pixel 7'], { viewport: { width: 820, height: 1180 }, hasTouch: true }].map(async (ap, n) => {
    const p = await (await b.newContext({ ...ap, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => ok(false, `erreur ${e.message}`)); p.setDefaultTimeout(8000);
    await p.goto(A); await p.evaluate(async () => {
      const d = await import('./garde-robe/donnees.js'), t = 1000; await d.enregistrerObjet({ id: 'l', nature: 'envie-liste', nom: 'Ma wishlist', personne: 'moi', cree: t, modifie: t });
      for (const [id, titre, plus] of [['i1', 'Cocotte fictive', { tags: ['Vaisselle'] }], ['i2', 'Assiette fictive', {}], ['i3', 'Bol inventé', {}], ['i4', 'Robe inventée', { sphere: 'habit' }]]) await d.enregistrerObjet({ id, nature: 'envie-idee', liste: 'l', titre, genre: 'precis', liens: [], statut: 'souhaite', cree: t, modifie: t, ...plus });
    });
    const un = (id) => p.evaluate(async (k) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === k), id);
    const plan = () => p.$$eval('.ev-groupe', (l) => l.map((s) => `${s.querySelector('h2').textContent}:${[...s.querySelectorAll('[data-idee]')].map((x) => x.dataset.idee).sort().join('+')}`).join(' '));
    await p.goto(A + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('[data-idee]');
    ok(await plan() === 'Vaisselle:i1 Sans groupe:i2+i3+i4', 'Un ancien label devient un groupe, le reste est « Sans groupe »');
    ok(!/#/.test(await p.innerText('#ev-liste')) && (await p.$$eval('.ev-filtre .gr-puce', (l) => l.map((x) => x.textContent))).join() === 'Habit', 'Plus de labels : les filtres sont seulement les sphères');
    await p.tap('[data-grouper]'); await p.tap('[data-idee="i2"]'); await p.tap('[data-idee="i3"]'); await p.tap('[data-idee="i4"]'); await p.tap('[data-idee="i4"]');
    ok(await p.$$eval('[data-idee][aria-pressed="true"]', (l) => l.length) === 2 && !(await p.$('dialog[open]')) && !(await p.isVisible('.ev-pris-case')), 'Toucher choisit, retoucher retire, aucune fiche ne s’ouvre');
    if (process.env.S && !n) await p.screenshot({ path: process.env.S + '/g1.png' });
    await p.tap('#ev-ajouter'); await p.waitForSelector('#ev-dlg-groupe[open]'); if (process.env.S && !n) await p.screenshot({ path: process.env.S + '/g2.png' });
    await p.tap('#ev-dlg-groupe [data-fermer]'); await p.waitForTimeout(200); ok((await un('i2')).groupe === undefined && await p.$$eval('[data-idee][aria-pressed="true"]', (l) => l.length) === 2, 'Croix : rien n’est groupé, mon choix reste');
    await p.tap('#ev-ajouter'); await p.fill('#ev-dlg-groupe [name=groupe]', 'Anniversaire'); await p.tap('#ev-dlg-groupe [type=submit]'); await p.waitForFunction(() => document.querySelectorAll('.ev-groupe').length === 3);
    ok(await plan() === 'Anniversaire:i2+i3 Vaisselle:i1 Sans groupe:i4' && await p.isVisible('.ev-pris-case') && !(await p.$('.ev-choix')), 'Nouveau groupe : tout reste affiché, trié par groupe');
    await p.tap('[data-grouper]'); await p.tap('[data-idee="i3"]'); await p.tap('#ev-ajouter'); await p.tap('#ev-dlg-groupe [data-nom="Vaisselle"]'); await p.waitForTimeout(500);
    ok(await plan() === 'Anniversaire:i2 Vaisselle:i1+i3 Sans groupe:i4', 'Changer de groupe : un toucher sur son nom');
    await p.tap('[data-grouper]'); await p.tap('[data-idee="i1"]'); await p.tap('#ev-ajouter'); await p.tap('#ev-dlg-groupe [data-nom=""]'); await p.waitForTimeout(500);
    ok(await plan() === 'Anniversaire:i2 Vaisselle:i3 Sans groupe:i1+i4' && (await un('i1')).groupe === '', 'Sans groupe : l’ancien label ne revient pas');
    await p.tap('[data-sphere-filtre="habit"]'); await p.waitForTimeout(300); ok(await plan() === '' || await plan() === 'Sans groupe:i4', 'Filtre par sphère : seulement les habits');
    if (process.env.S && !n) { await p.tap('[data-sphere-filtre="habit"]'); await p.waitForTimeout(300); await p.screenshot({ path: process.env.S + '/g3.png' }); }
  }));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
