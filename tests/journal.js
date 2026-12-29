// Tests de la sphère Journal. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/journal.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});
const texte = (p, s) => p.$eval(s, (e) => e.innerText.replace(/\s+/g, ' '));
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  // une page d'hier déjà écrite
  const hier = iso(Date.now() - 864e5);
  await p.evaluate(async (hier) => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    t.objectStore('objets').put({ id: 'page-' + hier, nature: 'page-journal', date: hier, texte: 'Journée au parc', cree: 1, modifie: 1 });
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  }, hier);

  // ---- Journal ----
  await p.goto(ADRESSE + '#/journal/pages'); await p.reload(); await p.waitForSelector('#jo-aujourdhui');
  ok((await texte(p, '#jo-pages')).includes('Journée au parc'), 'Journal : les pages déjà écrites sont listées');
  await p.fill('#jo-aujourdhui', 'Premier badminton de la saison'); await p.waitForTimeout(1000);
  const page = (await tous(p)).find((x) => x.id === 'page-' + iso(Date.now()));
  ok(page?.texte === 'Premier badminton de la saison', 'Journal : la page du jour s’enregistre pendant la frappe');
  const resume = await texte(p, '#jo-resume');
  ok(await p.$eval('.jo-page-tete h2', (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size === 1; }), 'Journal : la date tient sur une ligne');
  ok(/Ce mois \d+ jours? écrits?/.test(resume) && resume.includes('D’affilée 2'), 'Tuiles : jours écrits ce mois, 2 jours d’affilée');
  await p.reload(); await p.waitForSelector('#jo-aujourdhui');
  ok((await p.$eval('#jo-aujourdhui', (e) => e.value)) === 'Premier badminton de la saison', 'Journal : la page du jour revient après rechargement');
  await p.fill('.jo-lumiere[data-i="0"]', 'Un café au soleil'); await p.fill('.jo-lumiere[data-i="2"]', 'Un message d’une amie'); await p.waitForTimeout(1000);
  await p.reload(); await p.waitForSelector('#jo-aujourdhui');
  ok(await p.$eval('.jo-lumiere[data-i="0"]', (e) => e.value) === 'Un café au soleil' && await p.$eval('.jo-lumiere[data-i="1"]', (e) => e.value) === '' && await p.$eval('.jo-lumiere[data-i="2"]', (e) => e.value) === 'Un message d’une amie', 'Journal : trois lumières du jour enregistrées');
  const sv = await p.evaluate(async () => { const { souvenirs } = await import('./journal/journal.js'); const pg = (date, texte) => ({ id: 'p' + date, date, texte }); return souvenirs([pg('2025-12-17', 'un an'), pg('2024-12-17', 'deux ans'), pg('2025-12-18', 'autre jour'), pg('2026-12-17', 'aujourd’hui'), pg('2023-12-17', '')], '2026-12-17').map((x) => x.date).join(); });
  ok(sv === '2025-12-17,2024-12-17', 'Souvenirs : mêmes jour et mois des années passées, pas aujourd’hui ni les pages vides (' + sv + ')');
  await p.click('[data-page="page-' + hier + '"]'); await p.waitForSelector('#jo-dlg-page[open]');
  await p.fill('#jo-dlg-page [name=texte]', 'Journée au parc avec Alice'); await p.click('#jo-dlg-page [type=submit]'); await p.waitForTimeout(300);
  ok((await texte(p, '#jo-pages')).includes('avec Alice'), 'Journal : une ancienne page se modifie');

  // ---- Mémos ----
  await p.goto(ADRESSE + '#/journal/memos'); await p.reload(); await p.waitForSelector('.jo [data-ajouter]');
  await p.click('[data-ajouter]'); await p.waitForSelector('#jo-dlg-memo[open]');
  await p.fill('#jo-dlg-memo [name=titre]', 'Code wifi'); await p.fill('#jo-dlg-memo [name=texte]', 'Chez mamie'); await p.click('#jo-dlg-memo [type=submit]'); await p.waitForSelector('.jo-memo');
  await p.click('#jo-nouveau-memo'); await p.waitForSelector('#jo-dlg-memo[open]');
  await p.fill('#jo-dlg-memo [name=texte]', 'Acheter des volants'); await p.click('#jo-epingler'); await p.click('#jo-dlg-memo [type=submit]'); await p.waitForTimeout(300);
  const memos = await p.$$eval('.jo-memo', (l) => l.map((e) => e.innerText));
  ok(memos.length === 2 && memos[0].includes('volants') && await p.$('.jo-epingle'), 'Mémos : ajoutés, l’épinglé en premier');
  await p.click('.jo-memo:has-text("Code wifi") [data-memo]'); await p.waitForSelector('#jo-dlg-memo[open]'); await p.click('#jo-supprimer-memo'); await p.waitForTimeout(300);
  ok((await p.$$('.jo-memo')).length === 1, 'Mémos : supprimer');

  // ---- Un jour oublié ----
  await p.goto(ADRESSE + '#/journal/pages'); await p.reload(); await p.waitForSelector('#jo-autre-jour'); const avantN = (await p.$$('#jo-pages [data-page]')).length;
  await p.click('#jo-autre-jour'); await p.fill('#jo-dlg-page [name=date]', '2025-03-04'); await p.fill('#jo-dlg-page [name=texte]', 'Un jour oublié'); await p.fill('#jo-dlg-page [name=lumiere] >> nth=0', 'Le soleil'); await p.click('#jo-dlg-page [type=submit]'); await p.waitForTimeout(300);
  ok((await p.$$('#jo-pages [data-page]')).length === avantN + 1, 'Journal : écrire un jour oublié');
  await p.click('#jo-pages [data-page="page-2025-03-04"]'); ok((await p.inputValue('#jo-dlg-page [name=lumiere] >> nth=0')) === 'Le soleil', 'Journal : les trois lumières se relisent'); await p.click('#jo-dlg-page [data-fermer]');

  // ---- Listes ----
  await p.goto(ADRESSE + '#/journal/listes'); await p.reload(); await p.waitForSelector('[data-liste="liste-bucket-list"]');
  ok(true, 'Listes : la Bucket list existe au départ');
  await p.click('[data-liste="liste-bucket-list"]'); await p.waitForSelector('#jo-dlg-liste[open]');
  for (const t of ['Voir le Japon', 'Sauter en parachute']) { await p.fill('#jo-form-element [name=texte]', t); await p.press('#jo-form-element [name=texte]', 'Enter'); await p.waitForTimeout(200); }
  ok((await p.$$('.jo-element')).length === 2, 'Listes : ajouter des éléments');
  await p.check('.jo-element:has-text("Japon") [data-cocher]'); await p.waitForTimeout(200);
  ok((await texte(p, '#jo-dlg-liste')).includes('Faits 1') && (await texte(p, '#jo-dlg-liste .gr-compte')) === '1 / 2', 'Listes : cocher range dans « Faits », 1 / 2');
  await p.click('#jo-dlg-liste [data-fermer]'); await p.waitForTimeout(200);
  ok((await texte(p, '[data-liste="liste-bucket-list"]')).includes('1 / 2 fait'), 'Listes : avancement sur la carte');
  await p.click('#jo-nouvelle-liste'); await p.waitForSelector('#jo-dlg-nom[open]');
  await p.fill('#jo-dlg-nom [name=nom]', 'Restaurants'); await p.click('#jo-dlg-nom [type=submit]'); await p.waitForSelector('#jo-dlg-liste[open]');
  ok((await texte(p, '#jo-titre-liste')) === 'Restaurants', 'Listes : nouvelle liste, ouverte aussitôt');
  await p.click('#jo-supprimer-liste'); await p.waitForTimeout(300);
  ok((await p.$$('[data-liste]')).length === 1, 'Listes : supprimer une liste');
  await p.reload(); await p.waitForSelector('[data-liste]');
  ok((await p.$$('[data-liste]')).length === 1, 'Listes : la Bucket list n’est pas recréée en double');

  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
