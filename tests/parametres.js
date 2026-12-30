// Paramètres : lecture, sphères, données, version ; recherche au clavier et dernières recherches. Données inventées.
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), erreurs = [], p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.route(/kraken|coinbase/, (r) => r.fulfill({ json: { result: { X: { c: ['50000'] } } } }));   // la carte du bitcoin lit le cours en direct
  await p.goto(ADRESSE + '#/parametres/apparence'); await p.waitForSelector('.param-inter');
  const lire = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime));
  const relancer = async () => { await p.reload(); await p.waitForSelector('.param-inter'); };
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), t = Date.now(); for (const o of [{ id: 'h1', nature: 'habitude', nom: 'Boire' }, { id: 'h2', nature: 'habitude', nom: 'Marcher' }, { id: 'm1', nature: 'memo', titre: 'Garder ce mémo', rappel: '2020-01-01' }, { id: 'm2', nature: 'planche', titre: 'Mur', images: ['photo-liee'] }]) await d.ecrireObjet({ cree: t, modifie: t, ...o }); const f = new Blob(['x'], { type: 'image/png' }); await d.ecrirePhoto('photo-perdue', f); await d.ecrirePhoto('photo-liee', f); await d.ecrirePhoto('h1', f); });

  // ---- Lecture : chaque réglage survit au rechargement
  await p.click('[data-taille="3"]'); await p.click('[data-inter=mouvement]'); await p.click('[data-inter=contraste]'); await p.click('[data-inter=vibration]'); await relancer();
  const e = await p.evaluate(() => { const r = document.documentElement, x = getComputedStyle(document.querySelector('.param-inter i')); return { f: getComputedStyle(r).fontSize, m: r.dataset.mouvement, c: r.dataset.contraste, v: navigator.vibrate?.(1) ?? false, d: x.transitionDuration, coche: [...document.querySelectorAll('[data-inter]')].map((i) => i.getAttribute('aria-checked')).join() }; });
  ok(e.f === '20px', 'Taille du texte gardée'); ok(e.m === 'non' && e.d === '0s', 'Animations réduites : durées à 0'); ok(e.c === 'oui', 'Contraste renforcé gardé'); ok(e.v === false && e.coche === 'true,true,false', 'Vibrations coupées');
  for (const r of ['#/', '#/garde-robe/dressing', '#/sante/semaine', '#/objectifs/objectifs', '#/finances/budget', '#/parametres/general', '#/parametres/accueil', '#/parametres/sauvegarde', '#/parametres/apparence']) { await p.goto(ADRESSE + r); await p.waitForTimeout(350); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Très grand texte sans débordement : ' + r); }
  await p.waitForSelector('[data-taille="1"]'); await p.click('[data-taille="1"]'); await p.click('[data-inter=mouvement]'); await p.click('[data-inter=contraste]');

  // ---- Sphères
  await p.goto(ADRESSE + '#/'); ok(await p.waitForSelector('[data-raccourci=memo]').then(() => true), 'Rappel du mémo sur l’accueil');
  await p.goto(ADRESSE + '#/parametres/accueil'); await p.waitForSelector('.param-sphere');
  await p.focus('[data-id=garde-robe] .param-poignee'); await p.keyboard.press('ArrowUp');
  await p.$eval('[data-id=maison]', (x) => x.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(300); const a = await (await p.$('[data-id=maison] .param-poignee')).boundingBox(), z = await (await p.$('[data-id=voyages]')).boundingBox();
  await p.mouse.move(a.x + 10, a.y + 10); await p.mouse.down(); await p.mouse.move(a.x + 10, a.y + 60, { steps: 4 }); await p.mouse.move(a.x + 10, z.y + z.height - 4, { steps: 8 }); await p.mouse.up();
  await p.click('[data-id=inspiration] [data-oeil]'); await p.click('[data-id=journal] [data-muet]'); await p.goto(ADRESSE + '#/'); await p.reload(); await p.waitForSelector('#zones .zone'); await p.waitForTimeout(900);
  const ids = await p.$$eval('#zones .zone', (l) => l.map((x) => x.dataset.sphere));
  ok(ids[0] === 'garde-robe' && ids[1] === 'sante', 'Ordre changé au clavier'); ok(ids.indexOf('maison') > ids.indexOf('finances'), 'Ordre changé en glissant'); ok(!ids.includes('inspiration') && ids.length === 13, 'Sphère masquée'); ok(!(await p.$('[data-raccourci=memo]')), 'Rappels coupés pour une sphère');

  // ---- Recherche : « / » et dernières recherches
  await p.keyboard.press('/'); await p.waitForSelector('#gr-recherche-globale[open]'); await p.fill('#rg-champ', 'Garder ce'); await p.click('.rg-ligne:has-text("Garder ce mémo")'); await p.waitForTimeout(300);
  await p.goto(ADRESSE + '#/'); await p.keyboard.press('/'); await p.waitForSelector('[data-encore]'); await p.click('[data-encore]'); ok((await p.innerText('#rg-liste')).includes('Garder ce mémo'), 'Dernière recherche proposée et relancée'); await p.click('#gr-recherche-globale [data-fermer]');

  // ---- Données
  await p.goto(ADRESSE + '#/parametres/sauvegarde'); await p.reload(); await p.waitForSelector('#param-photos'); ok((await p.innerText('#param-do')).includes('1 photo sans fiche'), 'Photo sans fiche trouvée'); await p.click('#param-photos'); await p.waitForTimeout(300);
  ok(await p.evaluate(async () => { const c = await (await import('./garde-robe/donnees.js')).clesPhotos(); return c.length === 2 && c.includes('photo-liee') && c.includes('h1'); }), 'Seule la photo perdue est effacée');
  await p.$eval('#param-effacer', (x) => { x.value = 'habitudes'; }); await p.click('#param-effacer-ok'); await p.waitForSelector('#param-dlg-effacer[open]'); ok(await p.isDisabled('#param-oui'), 'Effacer : le nom est exigé'); await p.fill('#param-mot', 'maison'); ok(await p.isDisabled('#param-oui'), 'Un autre nom ne suffit pas'); await p.fill('#param-mot', 'Habitudes');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#param-oui')]); await p.waitForTimeout(400); const copie = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8')), reste = await lire();
  ok(copie.objets.filter((o) => o.nature === 'habitude').length === 2, 'Une sauvegarde complète part juste avant'); ok(!reste.some((o) => o.nature === 'habitude') && reste.some((o) => o.id === 'm1'), 'Seule la sphère choisie est effacée');
  await p.goto(ADRESSE + '#/parametres'); await p.waitForSelector('#param-maj'); await p.click('#param-maj'); await p.waitForTimeout(400); ok(/à jour/.test(await p.innerText('#param-ve')), 'Version et mise à jour');
  ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
