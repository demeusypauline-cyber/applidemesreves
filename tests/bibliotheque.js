// Tests de Cinémathèque › Livres : une étagère défilable par section, aperçu des livres lus par année. Titres fictifs.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/bibliotheque.js
const { chromium } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), erreurs = [], p = await (await b.newContext({ viewport: { width: 390, height: 850 }, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage(); await p.route('https://www.wikidata.org/**', (r) => r.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } }));
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(A); await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'); let k = 0;
    const l = (n, x) => Promise.all(Array.from({ length: n }, (_, i) => d.enregistrerObjet({ id: 'b' + ++k, nature: 'livre', titre: ['Nuit', 'Un titre inventé assez long', 'Le très long voyage imaginaire de la reine des montagnes'][k % 3], couleur: k % 5, pagesTotales: 80 + (k * 97) % 640, origine: k % 4 ? 'Bibliothèque' : 'Non possédé', cree: k, modifie: 1, ...x(i) })));
    await l(5, (i) => ({ statut: 'En cours', debut: '2026-12-0' + (i + 1) })); await l(30, () => ({ statut: 'À lire' })); await l(12, () => ({ statut: 'Abandonné', fin: '2026-05-01' }));
    for (const [a, n] of [[2022, 1], [2023, 8], [2024, 45], [2025, 22], [2026, 14]]) await l(n, (i) => ({ statut: 'Lu', fin: `${a}-${String(1 + i % 12).padStart(2, '0')}-1${i % 9}` })); await l(3, () => ({ statut: 'Lu' })); await d.enregistrerObjet({ ...(await d.tousLesObjets()).find((x) => x.fin?.startsWith('2022')), origine: 'Non possédé' });
  });
  for (const w of [360, 390, 800]) {
    await p.setViewportSize({ width: w, height: 850 }); await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-dos');
    const r = await p.evaluate(() => ({ rayons: document.querySelectorAll('.lo-rayon').length, planches: [...document.querySelectorAll('.lo-rayon')].map((x) => x.querySelectorAll('.lo-planche').length), fin: [...document.querySelectorAll('.lo-planche')].every((x) => x.scrollLeft + x.clientWidth >= x.scrollWidth - 2), hauts: new Set([...document.querySelectorAll('.lo-planche:not(.lo-planche-face)')].map((x) => x.offsetHeight)).size, page: document.documentElement.scrollWidth <= innerWidth,
      textes: [...document.querySelectorAll('.lo-dos, .lo-plat')].filter((c) => { const a = c.querySelector('span').getBoundingClientRect(), b = c.getBoundingClientRect(); return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1; }).length }));
    ok(r.rayons === 4 && r.planches.every((n) => n === 1) && r.fin && r.hauts === 1 && r.page && !r.textes, `Largeur ${w} : une étagère par section, ouverte sur les plus récents, la page ne déborde pas ${JSON.stringify(r)}`);
    if (w === 390 && process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'b1.png' });
    await p.click('[data-apercu]'); await p.waitForSelector('#lo-dlg-apercu[open]');
    const v = await p.evaluate(() => { const d = document.querySelector('#lo-dlg-apercu'), z = d.getBoundingClientRect(), dos = [...d.querySelectorAll('.lo-dos')];
      return { annees: [...d.querySelectorAll('.lo-annee h2')].map((x) => x.firstChild.textContent), nb: d.querySelectorAll('.lo-dos, .lo-plat').length, vue: d.scrollHeight <= d.clientHeight + 1, dedans: [...d.querySelectorAll('.lo-dos, .lo-plat')].every((x) => { const r = x.getBoundingClientRect(); return r.right <= z.right && r.bottom <= z.bottom && r.width > 1; }), textes: d.querySelector('.lo-mini').innerText.includes('Nuit'),
        prop: new Set(dos.map((x) => (x.getBoundingClientRect().width / parseFloat(x.style.getPropertyValue('--w'))).toFixed(2))).size, ecartHauteurs: ((h) => +(Math.max(...h) - Math.min(...h)).toFixed(2))([...d.querySelectorAll('.lo-planche')].map((x) => x.getBoundingClientRect().height)), parEtagere: [...d.querySelectorAll('.lo-planche')].map((x) => x.querySelectorAll('.lo-dos, .lo-plat').length) }; });
    ok(v.annees.join() === '2026,2025,2024,2023,2022,Sans date' && v.nb === 93 && v.vue && v.dedans && !v.textes && v.prop <= 2 && v.ecartHauteurs < 0.6 && Math.max(...v.parEtagere) >= 30 && v.parEtagere.length === 7, `Largeur ${w} : aperçu, années marquées, tout sur une vue ${JSON.stringify(v)}`);
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + `b2-${w}.png` });
    await p.click('#lo-dlg-apercu [data-fermer]');
  }
  // aperçu : même écart entre tous les livres, au point d'écran près, quel que soit l'écran
  for (const [w, r] of [[360, 3], [412, 2.625], [384, 2.8125], [800, 2]]) {
    const c = await b.newContext({ viewport: { width: w, height: 850 }, deviceScaleFactor: r, serviceWorkers: 'block', storageState: undefined }), q = await c.newPage(); await q.goto(A);
    await q.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'); for (const o of l) await d.ecrireObjet(o); }, await p.evaluate(async () => (await import('./garde-robe/donnees.js')).tousLesObjets()));
    await q.goto(A + '#/cinematheque/livres'); await q.reload(); await q.click('[data-apercu]'); await q.waitForSelector('#lo-dlg-apercu .lo-planche'); await q.waitForTimeout(350);   // la fenêtre a fini de monter
   
    await q.addStyleTag({ content: '.lo-mini :is(.lo-dos, .lo-plat) { background: #000 !important; } .lo-mini .lo-pile { background: #000; min-block-size: 60px; } .lo-mini :is(.lo-dos, .lo-plat)::before, .lo-mini :is(.lo-dos, .lo-plat)::after { display: none; }' });
    const dedans = await q.evaluate(() => { const d = document.querySelector('#lo-dlg-apercu'); return d.scrollHeight <= d.clientHeight + 1 && [...d.querySelectorAll('.lo-planche')].every((x) => x.lastElementChild.getBoundingClientRect().right <= x.getBoundingClientRect().right + 0.5); });
    const boites = await q.$$eval('.lo-mini .lo-planche', (l) => l.map((x) => { const b = x.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, n: x.children.length }; }));
    // (dans une pile couchée, l'écart se mesure depuis son livre le plus long)
    // l'image réelle : sur une ligne juste au-dessus de l'étagère, largeur de chaque blanc entre deux livres
    const m = await q.evaluate(async ({ image, boites, r }) => { const i = new Image(); i.src = 'data:image/png;base64,' + image; await i.decode(); const t = document.createElement('canvas'); t.width = i.width; t.height = i.height; const x = t.getContext('2d'); x.drawImage(i, 0, 0);
      const e = new Set(); let livres = true, planche = 0;
      for (const b of boites) { const bas = Math.floor((b.y + b.h) * r) - Math.ceil(4 * r), l = x.getImageData(Math.floor(b.x * r), bas, Math.floor(b.w * r), 1).data; const suites = []; for (let k = 0; k < l.length; k += 4) { const noir = l[k] < 128; if (suites.at(-1)?.noir === noir) suites.at(-1).n++; else suites.push({ noir, n: 1 }); }
        if (suites.filter((s) => s.noir).length !== b.n) livres = false; suites.slice(1, -1).forEach((s) => { if (!s.noir) e.add(s.n); }); }
      return { ecarts: [...e], livres }; }, { image: (await q.screenshot()).toString('base64'), boites, r });
    const planche = await q.$eval('.lo-mini .lo-planche', (x) => parseFloat(getComputedStyle(x).borderBottomWidth) * (x.currentCSSZoom && getComputedStyle(x).zoom ? parseFloat(x.style.zoom) : 1));
    ok(m.livres && Math.max(...m.ecarts) - Math.min(...m.ecarts) <= (Number.isInteger(r) ? 0 : 1) && dedans && planche >= 1.9, `Aperçu, écran ${w} × ${r} : sur l’image, écarts identiques et aucun livre collé ${JSON.stringify(m)}, étagère ${planche.toFixed(1)} px`); await c.close();
  }
  await p.evaluate(() => { document.querySelector('[data-etagere="Lu"]').scrollLeft = 300; }); await p.waitForTimeout(200);
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('gr-synchronise'))); await p.waitForTimeout(400);
  ok(await p.evaluate(() => Math.abs(document.querySelector('[data-etagere="Lu"]').scrollLeft - 300) < 3), 'Après une mise à jour, l’étagère reste où je l’ai laissée');
  // marque-page des livres en cours : ajout, déplacement, saga
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (const o of (await d.tousLesObjets()).filter((x) => x.statut === 'En cours')) await d.supprimerObjet(o.id);
    await d.enregistrerObjet({ id: 'm1', nature: 'livre', titre: 'Livre marqué', statut: 'En cours', pagesTotales: 400, cree: 900, modifie: 1 }); await d.enregistrerObjet({ id: 'm2', nature: 'livre', titre: 'Saga marquée', statut: 'En cours', volumes: 2, parties: { 1: { statut: 'Lu' }, 2: { statut: 'En cours', pages: 1200, debut: '2026-12-02' } }, cree: 901, modifie: 1 }); });
  await p.setViewportSize({ width: 390, height: 850 }); await p.reload(); await p.waitForSelector('[data-page="m1"]');
  const gauche = () => p.$eval('[data-page="m1"] span', (x) => x.getBoundingClientRect().left), g0 = await gauche();
  const marquer = async (id, page) => { await p.click(`[data-page="${id}"]`, { position: { x: 24, y: 12 } }); await p.fill('#lo-dlg-page [name=page]', String(page)); if (process.env.CAPTURES && id === 'm1') await p.screenshot({ path: process.env.CAPTURES + 'm0.png' }); await p.click('#lo-dlg-page [data-fermer]'); await p.waitForTimeout(400); };
  await marquer('m1', 200); const g1 = await gauche(); await marquer('m1', 999); const g2 = await gauche(); await marquer('m2', 1048);
  const lu = (id) => p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), id), m1 = await lu('m1'), m2 = await lu('m2');
  ok(g0 < g1 && g1 < g2 && m1.pagesLues === 400 && m1.statut === 'En cours', 'Marque-page : avance avec la lecture, sans dépasser la fin du livre');
  ok(m2.parties[2].page === 1048 && m2.parties[2].pages === 1200 && m2.parties[2].debut && m2.parties[1].statut === 'Lu' && (await p.innerText('[data-page="m2"]')) === '1048', 'Marque-page d’une saga : gardé avec son volume');
  await marquer('m1', 128); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'm1.png' });
  ok(!(await p.evaluate(() => { const l = document.querySelector('.lo-planche-face'), z = l.getBoundingClientRect(); return [...l.querySelectorAll('.lo-mp span')].some((x) => { const r = x.getBoundingClientRect(); return r.top < z.top || r.left < z.left || r.right > z.right; }); })), 'Marque-page jamais coupé');
  await p.click('[data-ouvrir="m1"]'); await p.waitForSelector('#lo-dlg[open]'); ok(await p.inputValue('#lo-dlg [name=pagesLues]') === '128', 'Même page dans la fiche'); await p.click('#lo-dlg [data-fermer]');
  // possédé : « Offert par » relié au contact
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'cx', nature: 'contact', prenom: 'Alice', nom: 'D"Essai', cree: 1, modifie: 1 }); }); await p.reload();
  await p.click('[data-ouvrir="m1"]'); await p.waitForSelector('#lo-dlg[open]');
  const cocher = (n, v) => p.evaluate(([n, v]) => document.querySelector(`#lo-dlg [name=${n}][value="${v}"]`).click(), [n, v]);
  ok(await p.isVisible('.lo-offert') && await p.$('[name=acquis]') === null, 'Livre possédé : seulement « Offert par »');
  await p.fill('.lo-offert .lo-cherche', 'ali'); ok(await p.isVisible('.lo-offert .gr-puce:has-text("Alice")'), 'Offert : le contact est proposé dès qu’on tape son nom');
  await p.click('.lo-offert .gr-puce:has-text("Alice")'); if (process.env.CAPTURES) { await p.locator('.lo-origine').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: process.env.CAPTURES + 'of.png' }); }
  await p.fill('.lo-choix[data-seul=genre] .lo-cherche', 'roma'); await p.tap('.lo-choix[data-seul=genre] .gr-puce:visible >> nth=0');
  ok(await p.isVisible('.lo-offert .gr-puce:has-text("Alice")') && await p.$('.lo-choix[data-seul=genre] input:checked') !== null, 'Genre et personne : choisis au toucher après avoir tapé');
  { const c = await p.evaluate(() => { const g = document.querySelector('.lo-choix[data-seul=genre] .gr-puce[data-c]:has(input:checked)'); return getComputedStyle(g).backgroundColor; }); ok(!/^rgb\((219, 26, 110|0, 0, 0|255, 255, 255)\)$/.test(c), 'Genre choisi : dans sa couleur (' + c + ')'); }
  await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(400); let o = await lu('m1'); ok(o.offertParId === 'cx' && o.offertPar === 'Alice D"Essai', 'Livre relié à la fiche du contact');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const c = (await d.tousLesObjets()).find((x) => x.id === 'cx'); await d.enregistrerObjet({ ...c, nom: 'Autre', modifie: Date.now() }); });
  await p.goto(A + '#/relations/contacts'); await p.reload(); await p.click('text=Alice'); await p.waitForSelector('.re-offerts'); ok(/Livre marqué/.test(await p.innerText('.re-offerts')), 'Fiche du contact : le livre est dans « M’a offert »');
  await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.click('[data-ouvrir="m1"]'); await p.waitForSelector('#lo-dlg[open]'); ok(await p.isVisible('.lo-offert .gr-puce:has-text("Alice Autre")'), 'Contact renommé : le livre suit');
  await p.fill('.lo-offert .lo-cherche', 'Tante Fictive'); await p.press('.lo-offert .lo-cherche', 'Enter'); await p.waitForTimeout(600); o = await lu('m1'); ok(o.offertPar === 'Alice Autre et Tante Fictive' && (await lu(o.offertParIds[1]))?.prenom === 'Tante', 'Quelqu’un qui n’est pas dans les contacts : sa fiche est créée');
  await p.tap('.lo-offert .gr-puce:visible'); await p.waitForTimeout(600); ok((await lu('m1')).offertPar === 'Tante Fictive', 'Offert par deux personnes : retirer l’une garde l’autre'); await p.tap('.lo-offert .gr-puce:visible'); await p.waitForTimeout(600); o = await lu('m1'); ok(!o.offertPar && !(await p.isVisible('.lo-offert .gr-puce')), 'Toucher la personne choisie la retire');
  await p.fill('.lo-offert .lo-cherche', 'ali'); await p.tap('.lo-offert .gr-puce:visible'); await p.waitForTimeout(600); ok((await lu('m1')).offertParId === 'cx', 'Et on peut en choisir une autre');
  await cocher('origine', 'Non possédé'); await p.waitForTimeout(600); o = await lu('m1'); ok(!o.offertPar && await p.isVisible('.lo-rendre') && !(await p.isVisible('.lo-offert')), 'Non possédé : plus de cadeau'); await p.fill('.lo-rendre input', '2031-01-02'); await p.waitForTimeout(700); const avecDate = (await lu('m1')).rendreLe; await p.click('.lo-rendre [data-rendu]'); await p.waitForTimeout(700); ok(avecDate === '2031-01-02' && !(await lu('m1')).rendreLe && !(await p.isVisible('.lo-rendre [data-rendu]')), 'Livre rendu : la coche efface la date'); await p.click('#lo-dlg [data-fermer]');
  // saga : possédé et offert par, tome par tome
  await p.click('[data-ouvrir="m2"]'); await p.waitForSelector('#lo-dlg[open]');
  const ouvrir = async (n) => { if (!(await p.$(`[data-carte="${n}"] .lo-possession`))) await p.evaluate((n) => document.querySelector(`[data-carte="${n}"] [data-ouvrir-partie]`).click(), n); await p.waitForSelector(`[data-carte="${n}"] .lo-possession`); };
  await ouvrir(1); ok(await p.locator('#lo-dlg .lo-possession:visible').count() === 1, 'Saga : la question est dans chaque tome, plus en haut de la fiche');
  await p.fill('[data-carte="1"] .lo-offert .lo-cherche', 'ali'); await p.tap('[data-carte="1"] .lo-offert .gr-puce:visible'); await p.waitForTimeout(600);
  if (process.env.CAPTURES) { await p.locator('[data-carte="1"]').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.CAPTURES + 'to.png' }); }
  await ouvrir(2); ok(!(await p.isVisible('[data-carte="2"] .lo-offert .gr-puce')), 'Le tome 2 ne reprend pas la personne du tome 1');
  await p.evaluate(() => document.querySelector('[name=porigine][value="Non possédé"]').click()); const demain = new Date(Date.now() + 864e5).toISOString().slice(0, 10); await p.fill('[name=prendre]', demain); await p.waitForTimeout(600);
  o = await lu('m2'); ok(o.parties[1].offertParId === 'cx' && o.parties[2].origine === 'Non possédé' && o.parties[2].rendreLe === demain && !o.parties[2].offertPar && o.parties[2].page === 1048, 'Chaque tome garde sa réponse');
  await ouvrir(1); ok(await p.isVisible('[data-carte="1"] .lo-offert .gr-puce:has-text("Alice Autre")'), 'Rouvrir le tome 1 : la personne est là'); await p.click('#lo-dlg [data-fermer]');
  await p.goto(A + '#/relations/contacts'); await p.reload(); await p.click('text=Alice'); await p.waitForSelector('.re-offerts'); ok(/Saga marquée 1/.test(await p.innerText('.re-offerts')) && !/Saga marquée 2/.test(await p.innerText('.re-offerts')), 'Fiche du contact : seulement le tome offert');
  await p.goto(A + '#/'); await p.reload(); await p.waitForFunction(() => /Rendre « Saga marquée 2 »/.test(document.body.innerText)); ok(true, 'Accueil : alerte pour le tome à rendre');
  // un livre seul offert devient une saga : la personne reste au premier tome
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'm3', nature: 'livre', titre: 'Livre seul', statut: 'En cours', offertPar: 'Alice', offertParId: 'cx', cree: 950, modifie: 1 }); });
  await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.click('[data-ouvrir="m3"]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-dlg [data-partie-plus]'); await p.waitForTimeout(600); o = await lu('m3');
  ok(o.volumes === 2 && o.parties[1].offertParId === 'cx' && !o.offertPar && !o.parties[2].offertPar, 'Livre seul devenu saga : la personne reste au premier tome');
  await p.click('#lo-dlg [data-retirer-partie]'); await p.waitForTimeout(600); o = await lu('m3'); ok(o.volumes === 1 && o.offertParId === 'cx' && await p.isVisible('#lo-dlg .lo-offert .gr-puce:has-text("Alice Autre")'), 'Redevenu un livre seul : la personne est toujours là'); await p.click('#lo-dlg [data-fermer]');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'm4', nature: 'livre', titre: 'Trilogie inventée', statut: 'En cours', volumes: 1, parties: { 1: { statut: 'En cours', titre: 'Trilogie inventée - Tome 1' } }, cree: 960, modifie: 1 }); });
  await p.reload(); await p.waitForSelector('.lo-couverture[data-ouvrir="m4"]'); ok(await p.innerText('.lo-couverture[data-ouvrir="m4"] b') === 'Trilogie inventée - Tome 1', 'Un seul tome avec son titre : la couverture montre ce titre');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
