// Tests de la sphère Beauté (inventaire). Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/beaute.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };

const vider = (p) => p.evaluate(async () => {
  localStorage.removeItem('reves-gr-sync');
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
  const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
  t.objectStore('objets').put({ id: 'x-1', intitule: 'Pull', statut: 'Dressing', categorie: 'Pull', modifie: 1, cree: 1 });
  await new Promise((r) => { t.oncomplete = r; }); db.close();
});
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const c = await b.newContext(devices['Pixel 7']); const p = await c.newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(ADRESSE + '#/beaute/maquillage'); await p.waitForTimeout(300);
  await vider(p);

  // Skin care : reprise des 16 produits Notion, une seule fois
  await p.goto(ADRESSE + '#/beaute/skin-care'); await p.reload(); await p.waitForSelector('.gr-carte');
  let objets = await tous(p);
  ok(objets.filter((o) => o.nature === 'beaute').length === 16, 'Skin care : 16 produits repris de Notion');
  const rangs = await p.$$eval('.gr-titre-groupe h2', (l) => l.map((e) => e.textContent));
  ok(rangs[0] === 'Démaquillant' && rangs.includes('Sérum') && rangs.includes('Crème solaire'), `Skin care : rangé par type (${rangs.join(', ')})`);
  await p.reload(); await p.waitForSelector('.gr-carte'); await p.waitForTimeout(300);
  ok((await tous(p)).filter((o) => o.nature === 'beaute').length === 16, 'Skin care : pas de doublon au second affichage');
  await p.fill('#bt-recherche', 'rétinal'); await p.waitForTimeout(200);
  ok((await p.$$('.gr-carte')).length === 1, 'Skin care : recherche (nom, marque, actifs)');
  await p.fill('#bt-recherche', '');

  // Fiche : passer un produit à Fini, il va dans « Finis »
  await p.click('.gr-carte'); await p.waitForSelector('#bt-dlg-produit[open]');
  ok(await p.$('#bt-dlg-produit [name=actifs]') !== null, 'Fiche skin care : actifs et zone');
  await p.click('#bt-dlg-produit .gr-puce:has(input[value="Fini"])'); await p.click('#bt-dlg-produit [value=enregistrer]'); await p.waitForTimeout(400);
  ok((await p.$$eval('.gr-titre-groupe h2', (l) => l.map((e) => e.textContent))).at(-1) === 'Finis', 'Produit fini : rangé à la fin, dans « Finis »');

  // Maquillage : vide au départ, ajouter un produit avec teinte
  await p.goto(ADRESSE + '#/beaute/maquillage'); await p.waitForSelector('#bt-ajouter');
  ok(!(await p.$('.gr-carte')), 'Maquillage : vide au départ (pas de reprise)');
  await p.click('#bt-ajouter'); await p.waitForSelector('#bt-dlg-produit[open] [name=teinte]');
  ok(!(await p.$('#bt-dlg-produit [name=actifs]')), 'Fiche maquillage : pas d’actifs');
  await p.fill('[name=nom]', 'Mascara volume'); await p.fill('[name=marque]', 'Maybelline'); await p.selectOption('[name=type]', 'Mascara'); await p.fill('[name=teinte]', 'Noir');
  await p.click('#bt-dlg-produit [value=enregistrer]'); await p.waitForSelector('.gr-carte');
  objets = await tous(p);
  const m = objets.find((o) => o.nom === 'Mascara volume');
  ok(m && m.rayon === 'Maquillage' && m.teinte === 'Noir' && m.type === 'Mascara', 'Maquillage : produit ajouté avec type et teinte');

  // Parfums : onglet présent
  await p.goto(ADRESSE + '#/beaute/parfums'); await p.waitForSelector('#bt-ajouter');
  await p.click('#bt-ajouter'); await p.waitForSelector('#bt-dlg-produit[open]');
  await p.fill('[name=nom]', 'Fleur'); await p.click('#bt-dlg-produit .gr-puce:has(input[value="En réserve"])');
  await p.click('#bt-dlg-produit [value=enregistrer]'); await p.waitForSelector('.gr-carte');
  ok((await p.$eval('.gr-carte', (e) => e.innerText)).includes('En réserve'), 'Parfums : ajout et étiquette « En réserve »');

  // Routines : routine de départ (Notion), étapes du jour à cocher, remarque, journal, modifier
  await p.goto(ADRESSE + '#/beaute/routines'); await p.waitForSelector('.bt-moment');
  const moments = await p.$$eval('.bt-moment', (l) => l.map((e) => [e.dataset.moment, e.querySelectorAll('.bt-etape').length]));
  ok(moments.map((m) => m[0]).join() === 'Matin,Soir,Corps' && moments[0][1] === 4, `Routine : matin, soir, corps du jour (${JSON.stringify(moments)})`);
  ok(await p.$('.bt-moment[data-moment=Matin] .gr-infos span') !== null, 'Routine : étapes reliées à mes produits');
  await p.click('.bt-moment[data-moment=Matin] .bt-etape'); await p.waitForTimeout(400);
  ok((await p.$eval('.bt-moment[data-moment=Matin] .gr-titre-groupe span', (e) => e.textContent)) === '1/4', 'Routine : cocher une étape compte 1/4');
  await p.fill('#bt-remarque', 'Peau qui tire un peu'); await p.waitForTimeout(1000);
  ok((await p.$eval('#bt-journal', (e) => e.innerText)).includes('Peau qui tire un peu'), 'Journal : la remarque du jour est notée');
  objets = await tous(p);
  const j = objets.find((o) => o.nature === 'beaute-jour');
  ok(j && j.faits.length === 1 && j.remarque === 'Peau qui tire un peu', 'Journal : une fiche par date (étapes faites + remarque)');
  await p.click('[data-decaler="-1"]'); await p.waitForTimeout(300);
  ok((await p.$eval('#bt-remarque', (e) => e.value)) === '' && !(await p.$('.bt-etape input:checked')), 'Jour précédent : rien de coché');
  await p.click('#bt-journal [data-date]'); await p.waitForTimeout(300);
  ok((await p.$eval('#bt-remarque', (e) => e.value)) === 'Peau qui tire un peu', 'Journal : un toucher rouvre le jour');
  await p.click('#bt-modifier-routine'); await p.waitForSelector('#bt-dlg-routine[open]');
  await p.click('#bt-dlg-routine [data-ajouter="Matin"]');
  await p.fill('#bt-dlg-routine .bt-edit-moment:first-of-type .bt-edit-etape:last-of-type .bt-edit-nom', 'Sérum vitamine C');
  await p.click('#bt-dlg-routine [value=enregistrer]'); await p.waitForTimeout(400);
  ok((await p.$$('.bt-moment[data-moment=Matin] .bt-etape')).length === 5, 'Modifier ma routine : étape ajoutée');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Routine : pas de débordement');

  // La garde-robe ne montre pas les produits de beauté
  await p.goto(ADRESSE + '#/garde-robe/dressing'); await p.waitForSelector('.gr-carte'); await p.waitForTimeout(300);
  ok((await p.$$('.gr-carte')).length === 1, 'Garde-robe : les produits de beauté n’y apparaissent pas');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
