// Tests de la sphère Sport (badminton). Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/sport.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});
const texte = (p, s) => p.$eval(s, (e) => e.innerText.replace(/\s+/g, ' '));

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
  await p.goto(ADRESSE + '#/sport'); await p.reload(); await p.waitForSelector('.sp-sport-carte');
  ok(await p.$eval('#onglets', (e) => getComputedStyle(e).display === 'none'), 'Sport : pas de barre de navigation en bas');
  ok((await texte(p, '.sp-sports')).includes('Badminton'), 'Mes sports : Badminton');
  // ajouter un sport
  await p.click('#sp-ajouter-sport'); await p.waitForSelector('#sp-dlg-ajout-sport[open]');
  await p.fill('#sp-dlg-ajout-sport [name=nom]', 'Tennis'); await p.click('#sp-dlg-ajout-sport [type=submit]'); await p.waitForTimeout(300);
  ok((await texte(p, '.sp-sports')).includes('Tennis'), 'Ajouter un sport');

  // badminton › matchs
  await p.click('[data-sport="sport-badminton"]'); await p.waitForSelector('.sp [data-ajouter]');
  ok(!(await tous(p)).some((x) => x.nature === 'seance'), 'Aucun match inscrit d’office dans le code');

  // import d'un récapitulatif : le résultat se lit de mon côté
  const recap = { format: 'badminton-import-1', matchs: [
    { date: '2026-12-01', equipeA: ['Bob', 'Carla'], equipeB: ['Moi', 'Alice'], score: '21-9' },
    { date: '2026-12-01', equipeA: ['Bob', 'Dan'], equipeB: ['Moi', 'Carla'], score: '15-21' },
  ] };
  await p.setInputFiles('#sp-fichier-matchs', { name: 'recap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(recap)) });
  await p.waitForTimeout(500);
  const m = (await tous(p)).filter((x) => x.nature === 'seance' && x.date === '2026-12-01');
  ok(m.length === 2 && m.find((x) => x.score === '21-9').resultat === 'Perdu' && m.find((x) => x.score === '15-21').resultat === 'Gagné', 'Import : perdu 21-9 et gagné 15-21 quand je suis dans l’équipe 2');
  await p.setInputFiles('#sp-fichier-matchs', { name: 'recap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(recap)) });
  await p.waitForTimeout(500);
  ok((await tous(p)).filter((x) => x.nature === 'seance' && !x.supprime).length === 2, 'Import : pas de doublon');

  // nouveau match avec les joueurs connus
  await p.click('#sp-ajouter'); await p.waitForSelector('#sp-dlg-seance[open]');
  await p.selectOption('[name=a2]', 'Alice'); await p.selectOption('[name=b1]', 'Bob'); await p.selectOption('[name=b2]', 'Carla');
  await p.fill('[name=scoreA]', '21'); await p.fill('[name=scoreB]', '15');
  await p.click('#sp-dlg-seance [type=submit]'); await p.waitForTimeout(400);
  const nouveau = (await tous(p)).find((x) => x.nature === 'seance' && x.score === '21-15');
  ok(nouveau && nouveau.resultat === 'Gagné' && nouveau.equipeA.join() === 'Moi,Alice', 'Nouveau match enregistré, gagné');

  // modifier un match importé où j'étais dans l'équipe 2
  const importe = m.find((x) => x.score === '21-9');
  await p.click(`[data-ouvrir="${importe.id}"]`); await p.waitForSelector('#sp-dlg-seance[open]');
  ok(await p.$eval('[name=a2]', (e) => e.value) === 'Alice' && await p.$eval('[name=scoreA]', (e) => e.value) === '9' && await p.$eval('[name=scoreB]', (e) => e.value) === '21' && await p.$eval('[name=b1]', (e) => e.value) === 'Bob', 'Match importé : s’ouvre avec moi en équipe 1 (9 – 21)');
  await p.fill('[name=scoreA]', '22'); await p.fill('[name=scoreB]', '20');
  await p.click('#sp-dlg-seance [type=submit]'); await p.waitForTimeout(400);
  const modifie = (await tous(p)).find((x) => x.id === importe.id);
  ok(modifie.score === '22-20' && modifie.resultat === 'Gagné' && modifie.equipeA.join() === 'Moi,Alice', 'Match importé modifié : 22-20, gagné');
  ok(!(await p.$('#sp-dlg-seance[open]')), 'La fenêtre se ferme après l’enregistrement');

  // classement
  await p.click('[data-vue="classement"]'); await p.waitForSelector('.sp-cl-joueur');
  ok((await p.$$('.sp-cl-joueur')).length >= 4 && (await texte(p, '.sp-classement')).includes('Matchs classés 3'), 'Classement : 3 matchs');

  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
