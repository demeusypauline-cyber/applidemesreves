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
    const plan = () => p.$$eval('#ev-liste > .ev-grille', (l) => l.map((s) => [...s.querySelectorAll('[data-idee]')].map((x) => x.dataset.idee).sort().join('+')).join(' '));
    await p.goto(A + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('[data-idee]');
    const grouper = async (...ids) => { await p.click('[data-grouper]'); for (const i of ids) await p.click(`[data-idee="${i}"]`); await p.click('#ev-ajouter'); await p.click('#ev-dlg-selection [data-faire-groupe]'); await p.waitForFunction(() => !document.querySelector('.ev-choix')); await p.waitForTimeout(300); };
    ok(await plan() === 'i1+i2+i3+i4' && !/Vaisselle|#|Sans groupe/.test(await p.innerText('#ev-liste')), 'Anciens labels : ni titre, ni groupe, ni filtre');
    const f = await p.$$eval('.ev-filtre .gr-puce', (l) => l.map((x) => { const q = x.getBoundingClientRect(); return [x.textContent, Math.round(q.top), q.left >= 0 && q.right <= innerWidth && x.scrollWidth <= x.clientWidth + 1]; }));
    ok(f.map((x) => x[0]).join() === 'Parfum,Habit,Livre,Skin care,Maquillage,Maison' && f.every((x) => x[2]) && new Set(f.map((x) => x[1])).size === (n ? 1 : 2), 'Les six sphères, même vides, visibles d’un coup');
    const ic = await p.evaluate(() => { const c = document.querySelector('[data-idee="i4"]').closest('li'), l = c.querySelector('.ev-pris-case'), f = c.querySelector('.ev-photo').getBoundingClientRect(), t = c.querySelector('.ev-legende b').getBoundingClientRect(), v = l.querySelector('svg').getBoundingClientRect(), s = getComputedStyle(l.querySelector('span')); return { sous: v.top >= f.bottom && v.bottom <= t.top, nu: s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.boxShadow === 'none' && s.borderTopWidth === '0px', touche: l.offsetWidth >= 44 && l.offsetHeight >= 40, bord: Math.abs(v.right - f.right) < 6 }; });
    ok(Object.values(ic).every(Boolean), `Caddie : contour seul, entre la photo et le nom ${JSON.stringify(ic)}`);
    ok(await p.$eval('[data-grouper]', (e) => !e.textContent.trim() && e.offsetWidth < 50 && e.getAttribute('aria-label') === 'Sélectionner des idées'), 'Bouton de sélection : petit et rond');
    await p.click('[data-grouper]'); await p.click('[data-idee="i2"]'); await p.click('[data-idee="i3"]'); await p.click('[data-idee="i4"]'); await p.click('[data-idee="i4"]');
    ok(await p.$$eval('[data-idee][aria-pressed="true"]', (l) => l.length) === 2 && !(await p.$('dialog[open]')) && !(await p.isVisible('.ev-pris-case')), 'Toucher choisit, retoucher retire, aucune fiche ne s’ouvre');
    if (process.env.S && !n) await p.screenshot({ path: process.env.S + '/g1.png', fullPage: true });
    await p.click('[data-grouper]'); await p.waitForFunction(() => !document.querySelector('.ev-choix')).catch(() => {}); await p.waitForTimeout(150); ok(await plan() === 'i1+i2+i3+i4' && !(await p.$('.ev-choix')), 'Annuler : rien n’est groupé');
    await grouper('i2', 'i3'); ok(await plan() === 'i2+i3 i1+i4' && !(await p.$('dialog[open]')) && !(await p.$('#ev-liste h2')), 'Groupés tout de suite, sans nom ni titre');
    for (const w of n ? [820, 1180, 600] : [412, 360, 390]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(150);
      const m = await p.evaluate(() => { const g = document.querySelector('#ev-liste > .ev-grille'), w = 152, z = getComputedStyle(g), nb = z.gridTemplateColumns.split(' ').length, t = document.querySelector('#sphere').getBoundingClientRect(), x = g.children[0].getBoundingClientRect(), y = g.children[1].getBoundingClientRect(), gauche = x.left - t.left; return { nb, larg: x.width, gauche, entre: y.left - x.right, droite: t.width - gauche - nb * w - (nb - 1) * (y.left - x.right) }; });
      ok(Math.max(m.gauche, m.entre, m.droite) - Math.min(m.gauche, m.entre, m.droite) < 1.5 && m.larg === 152 && m.entre >= 18, `${w} px : ${m.nb} par ligne, même espace partout (${[m.gauche, m.entre, m.droite].map(Math.round).join(' / ')})`); }
    const e = await p.$$eval('#ev-liste > .ev-grille', (l) => l[1].getBoundingClientRect().top - l[0].getBoundingClientRect().bottom); ok(e >= 55, `Un espace sépare les groupes (${Math.round(e)} px)`);
    if (process.env.S && !n) await p.screenshot({ path: process.env.S + '/g3.png', fullPage: true });
    await p.click('[data-idee="i2"]'); await p.waitForSelector('#ev-dlg-idee[open]'); await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]')); await p.waitForTimeout(300); ok(await plan() === 'i2+i3 i1+i4', 'Fiche modifiée : elle reste dans son groupe');
    await grouper('i2', 'i1'); ok(await plan() === 'i1+i2+i3 i4', 'Une de plus dans un groupe qui existe');
    await grouper('i3'); ok(await plan() === 'i1+i2 i3+i4' && (await un('i3')).groupe === '', 'Une seule touchée : elle sort de son groupe');
    await grouper('i1', 'i2'); ok(await plan() === 'i1+i2+i3+i4', 'Tout un groupe touché : il est défait');
    // une sphère pour plusieurs idées d'un coup
    const objets = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime));
    await p.click('[data-grouper]'); await p.click('[data-idee="i1"]'); await p.click('[data-idee="i2"]'); await p.click('#ev-ajouter'); await p.waitForSelector('#ev-dlg-selection[open]'); await p.waitForTimeout(300); if (process.env.S && !n) await p.screenshot({ path: process.env.S + '/g2.png' });
    await p.click('#ev-dlg-selection [data-fermer]'); ok(await p.$$eval('[data-idee][aria-pressed="true"]', (l) => l.length) === 2 && !(await un('i1')).sphere, 'Croix : rien ne change, ma sélection reste');
    await p.click('#ev-ajouter'); await p.click('[data-attribuer="livre"]'); await p.waitForFunction(() => document.querySelectorAll('.ev-legende .ev-sous').length === 3); let o = await objets();
    ok(['i1', 'i2'].every((k) => { const i = o.find((x) => x.id === k), f = o.find((x) => x.id === i.lie); return i.sphere === 'livre' && f?.nature === 'livre' && f.origine === 'Non possédé' && f.titre === i.titre; }) && !o.find((x) => x.id === 'i3').sphere, 'Deux idées rangées d’un coup dans Livre, avec leurs fiches');
    await p.click('[data-grouper]'); await p.click('[data-idee="i1"]'); await p.click('[data-idee="i2"]'); await p.click('#ev-ajouter'); await p.click('[data-attribuer=""]'); await p.waitForFunction(() => document.querySelectorAll('.ev-legende .ev-sous').length === 1); o = await objets(); ok(!o.some((x) => x.nature === 'livre') && !o.find((x) => x.id === 'i1').sphere, 'Aucune sphère : le lien et les fiches vides partent');
    await p.click('[data-sphere-filtre="habit"]'); await p.waitForTimeout(300); ok(await plan() === 'i4', 'Filtre par sphère : seulement les habits');
    await p.click('[data-sphere-filtre="livre"]'); await p.waitForTimeout(300); ok(/Rien dans Livre/.test(await p.innerText('#ev-liste')) && await p.getAttribute('[data-sphere-filtre="livre"]', 'aria-pressed') === 'true', 'Sphère vide : elle le dit');
  }));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
