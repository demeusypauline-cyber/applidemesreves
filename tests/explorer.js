// Tests de Journal › À explorer. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/explorer.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.goto(ADRESSE + '#/journal/explorer'); await p.reload(); await p.waitForSelector('#ex-ajouter', { state: 'attached' });
  await p.evaluate(async () => {   // sujets de test inventés
    const { ecrireObjet } = await import('./garde-robe/donnees.js');
    const S = [['Lieu A', 'Lieu'], ['Personne A', 'Personne'], ['Groupe A', 'Musique'], ['Époque A', 'Histoire'], ['Artiste A', 'Musique'], ['Personne B', 'Personne'], ['Personne C', 'Personne']];
    for (const [titre, categorie] of S) await ecrireObjet({ id: 'sujet-test-' + titre.toLowerCase().replace(/\W+/g, '-'), nature: 'sujet', titre, categorie, note: '', explore: false, cree: 1, modifie: 1 });
  });
  await p.reload(); await p.waitForSelector('.ex .lo-carte');
  ok((await p.$$('.ex .lo-carte')).length === 7, 'Les 7 sujets de test sont là');
  ok(await p.$('.onglet[aria-current="page"]:has-text("À explorer")'), 'Onglet « À explorer » dans Journal');

  await p.click('[data-categorie="Musique"]'); await p.waitForTimeout(100);
  ok((await p.$$('.ex .lo-carte')).length === 2, 'Filtre par catégorie (Musique : 2)');
  await p.click('[data-categorie=""]'); await p.waitForTimeout(100);

  await p.$eval('#ex-ajouter', (e) => e.click()); await p.waitForSelector('#ex-dlg-sujet[open]');
  await p.fill('[name=titre]', 'Les volcans'); await p.check('[name=categorie][value="Science"]'); await p.fill('[name=note]', 'Un documentaire');
  await p.click('#ex-dlg-sujet [type=submit]'); await p.waitForTimeout(300);
  ok((await p.$eval('.ex', (e) => e.innerText)).includes('Les volcans'), 'Ajouter un sujet');

  await p.click('[data-explore="sujet-test-groupe-a"]'); await p.waitForSelector('.ex-titre');
  ok((await p.$eval('.ex-titre', (e) => e.innerText)).includes('Explorés') && (await p.$('.ex-fait [data-explore="sujet-test-groupe-a"]')), 'La coche range le sujet dans « Explorés »');

  await p.click('.lo-carte:has-text("Les volcans") [data-ouvrir]'); await p.waitForSelector('#ex-dlg-sujet[open]');
  await p.click('#ex-supprimer'); await p.waitForTimeout(300);
  ok(!(await p.$eval('.ex', (e) => e.innerText)).includes('Les volcans'), 'Supprimer un sujet');

  // un sujet supprimé ne revient pas
  await p.click('.lo-carte:has-text("Lieu A") [data-ouvrir]'); await p.waitForSelector('#ex-dlg-sujet[open]'); await p.click('#ex-supprimer'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.ex .lo-carte');
  ok(!(await p.$eval('.ex', (e) => e.innerText)).includes('Lieu A'), 'Un sujet supprimé ne revient pas');

  await p.goto(ADRESSE + '#/journal/explorer'); await p.waitForSelector('.ex .lo-carte');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
