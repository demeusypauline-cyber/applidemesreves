// Le nom s'écrit à la place du titre de la fenêtre : pas de champ « Titre » ou « Nom » en double, rien ne dépasse, et c'est bien enregistré.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/titres.js
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([390, 820].map(async (w) => {
    const p = await (await b.newContext({ viewport: { width: w, height: 900 } })).newPage(); p.on('pageerror', (e) => ok(false, e.message)); let vues = 0;
    await p.goto(A); const routes = await p.evaluate(async () => (await import('./app.js')).spheres.flatMap((s) => s.onglets.map((o) => `${s.id}/${o.id}`)));
    for (const r of routes) {
      await p.goto(A + '#/' + r); await p.waitForTimeout(350);
      const plus = await p.$('#vue .gr-plus, #sphere .gr-plus, .gr-plus'); if (!plus) continue;   // écran vide : le + est caché, le bouton du milieu ouvre la même fenêtre
      await plus.evaluate((e) => e.click()); await p.waitForTimeout(250);
      const x = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); if (!d) return null; const t = [...d.querySelectorAll('.gr-titre-saisi input')], h = d.querySelector('.gr-entete h1')?.textContent;
        const doubles = [...d.querySelectorAll('.gr-form > .gr-champ > input')].filter((i) => /^(titre|nom|intitule|destination|prenom)$/.test(i.name)).length, z = d.querySelector('.gr-entete')?.getBoundingClientRect(), f = d.querySelector('[data-fermer]')?.getBoundingClientRect();
        const r = { h, n: t.length, doubles, dans: !t.length || t.every((i) => { const q = i.getBoundingClientRect(); return q.width > 90 && q.left >= z.left && q.right <= f.left && Math.abs(q.top + q.bottom - f.top - f.bottom) < 6; }), focus: t.includes(document.activeElement) }; d.close(); return r; });
      if (!x) continue; if (x.n) vues++; console.log(`     ${r} (${w}) : ${x.h} ${x.n ? 'titre à écrire' : '—'}`);
      if (x.doubles || !x.dans) ok(false, `${r} (${w}) : ${JSON.stringify(x)}`);
    }
    ok(vues >= 6, `${w} : ${vues} fenêtres où le nom s’écrit dans le titre`);
    await p.goto(A + '#/relations/wishlist'); await p.waitForSelector('#ev-ajouter', { state: 'attached' }); await p.$eval('#ev-ajouter', (e) => e.click()); await p.waitForSelector('#ev-dlg-idee[open]');
    ok(await p.$eval('#ev-dlg-idee [name=titre]', (i) => i === document.activeElement && i.placeholder === 'Nouvelle idée'), `${w} : « Nouvelle idée » est la case à remplir, déjà choisie`);
    await p.keyboard.type('Écharpe'); await p.click('#ev-dlg-idee [data-fermer]'); await p.waitForSelector('.ev-carte');
    await p.click('[data-idee]'); await p.waitForSelector('#ev-dlg-idee[open]'); ok(await p.inputValue('#ev-dlg-idee [name=titre]') === 'Écharpe', `${w} : enregistré avec le ×, et modifiable en haut`);
  }));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
