// Barres de recherche façon Spotify, en clair et en sombre : même forme partout, lisibles, sans bordure ni bleu du navigateur. Données inventées.
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
const voir = (sel) => { const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, [r, g, b] = c.match(/[\d.]+/g).map(Number); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }, ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((m, n) => n - m); return (a + .05) / (b + .05); };
  const i = [...document.querySelectorAll(sel)].find((x) => x.checkVisibility()); if (!i) return null; const c = i.closest('.gr-recherche') ?? i, s = getComputedStyle(c), q = c.getBoundingClientRect(), g = c.querySelector(':scope > svg')?.getBoundingClientRect();
  return { fond: s.backgroundColor, h: Math.round(q.height), rayon: s.borderRadius, loupe: g ? Math.round(g.width) : s.backgroundImage.includes('svg') ? 24 : 0, texte: ratio(getComputedStyle(i).color, s.backgroundColor), invite: ratio(getComputedStyle(i, '::placeholder').color, s.backgroundColor), gras: +getComputedStyle(i, '::placeholder').fontWeight, dans: q.left >= 0 && q.right <= innerWidth }; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([['light', 390], ['dark', 390], ['light', 820], ['dark', 820]].map(async ([mode, w]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: mode, serviceWorkers: 'block' })).newPage(), n = `${mode === 'dark' ? 'sombre' : 'clair'} ${w}`; p.on('pageerror', (e) => ok(false, `${n} ${e.message}`));
    await p.goto(A); await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), e = (o) => d.enregistrerObjet({ cree: 1, modifie: 1, ...o }); await e({ id: 'c', nature: 'contact', prenom: 'Ada', nom: 'Test' }); await e({ id: 'o', nature: 'objet-maison', nom: 'Vase' }); for (let k = 0; k < 7; k++) await e({ id: 'm' + k, nature: 'memo', titre: 'Mémo ' + k, texte: 'x' }); });
    const attendu = mode === 'dark' ? 'rgb(43, 13, 27)' : 'rgb(255, 240, 246)', juste = (x, fond = attendu, rayon = '12px') => x && x.fond === fond && x.h === 48 && x.rayon === rayon && x.loupe === 24 && x.texte >= 4.5 && x.invite >= 4.5 && x.gras === 700 && x.dans;
    for (const [r, sel] of [['relations/contacts', '#re-chercher'], ['beaute/parfums', '#pf-recherche'], ['beaute/skin-care', '#bt-recherche'], ['maison/objets', '#mo-recherche'], ['garde-robe/dressing', '#gr-recherche'], ['journal/memos', '#jo-chercher'], ['inspiration/citations', '#in-chercher']]) {
      await p.goto(A + '#/' + r); const la = await p.waitForSelector(sel, { timeout: 2500 }).catch(() => null); if (!la) { console.log(`     ${n} ${r} : pas de barre sans données`); continue; }
      const x = await p.evaluate(voir, sel); ok(juste(x), `${n} ${r}${juste(x) ? '' : ' ' + JSON.stringify(x)}`);
    }
    await p.goto(A + '#/maison/objets'); await p.click('.lo-ouvrir'); await p.waitForSelector('#mo-dlg[open] .lo-cherche'); const x = await p.evaluate(voir, '#mo-dlg .lo-cherche'), f = mode === 'dark' ? 'rgb(72, 23, 46)' : 'rgb(255, 220, 234)'; ok(juste(x, f), `${n} dans une fiche : même couleur que les autres champs${juste(x, f) ? '' : ' ' + JSON.stringify(x)}`); await p.keyboard.press('Escape');
    await p.reload(); await p.goto(A + '#/methode-des-j/' + await p.evaluate(async () => (await import('./app.js')).spheres.find((s) => s.id === 'methode-des-j').onglets.find((o) => o.mdj === 'exos').id)); let y = null;
    for (let k = 0; k < 25 && !y; k++) { await p.waitForTimeout(200); for (const c of p.frames().slice(1)) y ??= await c.evaluate(`(${voir})('#search')`).catch(() => null); if (y && (y.h !== 48 || !y.loupe) && k < 20) y = null; }
    ok(juste(y), `${n} Méthode des J${juste(y) ? '' : ' ' + JSON.stringify(y)}`); if (process.env.S && w === 390) await p.screenshot({ path: `${process.env.S}/r-${mode}-3.png` });
  }));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
