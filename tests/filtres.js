// Barres de filtres : pastilles toutes de même largeur, texte et nombre dedans, la barre défile et montre la pastille choisie. Noms fictifs.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/filtres.js [image.png]
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 800 } });
  p.on('pageerror', (e) => ok(false, e.message));
  await p.goto(A); await p.evaluate(async () => {
    localStorage.setItem('livres-vue', 'liste');
    const { enregistrerObjet: e } = await import('./garde-robe/donnees.js'); let n = 0;
    for (const [t, k] of [['Collège', 21], ['Don Bosco', 4], ['Famille', 17], ['Lycée', 11], ['Primaire', 3]]) for (let i = 0; i < k; i++) await e({ id: 'cf' + ++n, nature: 'contact', prenom: 'Test' + n, nom: 'X', tags: [t], modifie: 1 });
    await e({ id: 'lf', nature: 'livre', titre: 'Livre', statut: 'À lire', cree: 1, modifie: 1 });
  });
  for (const [nom, h] of [['Contacts', '#/relations/contacts'], ['Livres', '#/cinematheque/livres'], ['Voyages', '#/voyages']]) for (const w of [390, 820]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.goto(A + h); await p.reload(); await p.waitForSelector('.lo-defile .gr-puce', { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(300);
    const r = await p.$$eval('.lo-defile .gr-puce', (l) => l.map((x) => { const z = x.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(x); const t = g.getBoundingClientRect(); return { w: Math.round(z.width), dedans: t.left >= z.left + 6 && t.right <= z.right - 6 }; }));
    ok(r.length > 2 && new Set(r.map((x) => x.w)).size === 1 && r.every((x) => x.dedans), `${nom} (${w}) : même largeur (${r.map((x) => x.w).join(' ')}), texte dedans`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nom} (${w}) : la page ne déborde pas`);
    if (nom === 'Contacts' && w === 390) {
      if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
      await p.click('[data-tag="Primaire"]'); await p.waitForTimeout(300);
      ok(await p.$eval('[data-tag="Primaire"][aria-pressed="true"]', (x) => { const z = x.getBoundingClientRect(); return z.left >= 0 && z.right <= innerWidth; }), 'Contacts : la dernière pastille choisie reste visible');
    }
  }
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
