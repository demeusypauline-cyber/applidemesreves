// Couverture d'un livre en photo : titre, auteur, pages et lien proposé (Open Library simulé), rien de posé ni remplacé tout seul.
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (v, t) => { console.log((v ? 'OK     ' : 'ÉCHEC  ') + t); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), erreurs = []; p.setDefaultTimeout(9000); p.on('pageerror', (e) => erreurs.push(e.message));
  await p.route('https://openlibrary.org/**', (r) => r.fulfill({ json: { docs: [{ key: '/works/OL1W', title: 'Le Petit Prince', author_name: ['Antoine de Saint-Exupéry'], number_of_pages_median: 96, cover_i: 1 }, { key: '/works/OL2W', title: 'Le Prince', author_name: ['Machiavel'], number_of_pages_median: 120 }] }, headers: { 'access-control-allow-origin': '*' } }));
  const image = (l) => p.evaluate((lignes) => { const k = document.createElement('canvas'); k.width = 800; k.height = 1200; const g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 1200); g.fillStyle = '#111'; g.textAlign = 'center'; for (const [t, y, s] of lignes) { g.font = `bold ${s}px Arial`; g.fillText(t, 400, y); } return k.toDataURL().split(',')[1]; }, l);
  const poser = async (l) => p.setInputFiles('#lo-fichier', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(await image(l), 'base64') });
  const ouvrir = async () => { await p.$eval('#contenu .gr-plus', (x) => x.click()); await p.waitForSelector('dialog[open] #lo-fichier', { state: 'attached' }); };
  await p.goto(A + '#/cinematheque/livres'); await p.waitForSelector('#contenu .gr-plus', { state: 'attached' }); await p.waitForTimeout(500); await ouvrir();
  await poser([['Antoine de', 160, 50], ['Saint-Exupéry', 230, 60], ['Le Petit', 540, 110], ['Prince', 670, 110]]);
  await p.waitForFunction(() => document.querySelector('dialog[open] form').titre.value, null, { timeout: 60000 }); await p.waitForTimeout(400);
  const v = await p.$eval('dialog[open] form', (f) => [f.titre.value, f.auteur.value, f.pagesTotales.value, f.lien.value, f.querySelector('.pf-verifier').innerText]);
  ok(v[0] === 'Le Petit Prince' && v[1] === 'Antoine de Saint-Exupéry' && v[2] === '96', 'Couverture lue : titre, auteur, pages'); ok(v[3] === '' && /Vérifie le lien/.test(v[4]), 'Lien proposé, jamais posé tout seul');
  await p.click('dialog[open] .gr-actions .gr-rond'); await p.waitForTimeout(700);
  const l = await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => o.nature === 'livre')); ok(l.length === 1 && l[0].photoMaj && /openlibrary/.test(l[0].lienPropose?.url) && !l[0].lien, 'Livre gardé avec sa photo, lien encore à vérifier');
  // un livre que la base ne connaît pas, dans une fiche déjà remplie : rien ne change
  await ouvrir(); await p.fill('dialog[open] [name=titre]', 'Mon titre'); await poser([['Zoé Martin', 200, 60], ['Les Brumes', 560, 100]]); await p.waitForFunction(() => /…/.test(document.querySelector('dialog[open] .ev-statut').textContent)); await p.waitForFunction(() => !/…/.test(document.querySelector('dialog[open] .ev-statut').textContent), null, { timeout: 60000 });
  ok(await p.$eval('dialog[open] form', (f) => f.titre.value === 'Mon titre' && f.auteur.value === '' && f.lien.value === ''), 'Livre inconnu : rien de deviné');
  ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | ')); await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
