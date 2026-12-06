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
  await p.goto(ADRESSE + '#/sport/seances'); await p.reload(); await p.waitForSelector('.sp [data-ajouter]');
  ok((await texte(p, '#sp-resume')).includes('0 / 2'), 'Objectif de départ : 0 / 2 cette semaine');

  // une séance d'entraînement
  await p.click('[data-ajouter]'); await p.waitForSelector('#sp-dlg-seance[open]');
  ok(await p.$('#sp-dlg-seance .sp-match[hidden]'), 'Entraînement : pas de champs de match');
  await p.fill('[name=duree]', '90'); await p.fill('[name=note]', 'Smashs');
  await p.click('#sp-dlg-seance [type=submit]'); await p.waitForSelector('.sp .lo-carte');
  const resume = await texte(p, '#sp-resume');
  ok(resume.includes('1 / 2') && resume.includes('1 h 30') && resume.includes('1 séance'), 'Tuiles : 1 / 2 cette semaine, 1 h 30 ce mois');
  ok((await texte(p, '.sp .lo-carte')).includes('Smashs'), 'Carte : durée et note');

  // un match
  await p.goto(ADRESSE + '#/sport/matchs'); await p.reload(); await p.waitForSelector('.sp [data-ajouter]');
  await p.click('[data-ajouter]'); await p.waitForSelector('#sp-dlg-seance[open]');
  ok(await p.$('#sp-dlg-seance .sp-match:not([hidden])'), 'Match : champs de match visibles');
  await p.check('[name=format][value="Double"]'); await p.check('[name=resultat][value="Gagné"]'); await p.fill('[name=score]', '21-15 21-18'); await p.fill('[name=avec]', 'Bob');
  await p.click('#sp-dlg-seance [type=submit]'); await p.waitForSelector('.sp .lo-carte');
  ok((await p.$$('.sp .lo-carte')).length === 1 && (await texte(p, '.sp .lo-carte')).includes('21-15 21-18'), 'Matchs : seulement les matchs, avec le score');
  ok(/Gagnés 1 .*Perdus 0/.test(await texte(p, '#sp-resume')), 'Tuiles : 1 gagné, 0 perdu');

  // objectif
  await p.goto(ADRESSE + '#/sport/seances'); await p.reload(); await p.waitForSelector('#sp-objectif');
  await p.click('#sp-objectif'); await p.waitForSelector('#sp-dlg-objectif[open]'); await p.fill('#sp-dlg-objectif [name=n]', '3'); await p.click('#sp-dlg-objectif [type=submit]'); await p.waitForTimeout(300);
  ok((await texte(p, '#sp-resume')).includes('2 / 3'), 'Objectif changé : 2 / 3');
  ok((await p.$$('.sp .lo-carte')).length === 2 && await p.$('.sp-mois'), 'Séances : tout, groupé par mois');

  // supprimer
  await p.click('.sp .lo-carte:has-text("Smashs") [data-ouvrir]'); await p.waitForSelector('#sp-dlg-seance[open]');
  await p.click('#sp-supprimer'); await p.waitForTimeout(300);
  ok((await p.$$('.sp .lo-carte')).length === 1, 'Supprimer une séance');
  const o = (await tous(p)).filter((x) => x.nature === 'seance' && !x.supprime);
  ok(o.length === 1 && o[0].format === 'Double' && o[0].resultat === 'Gagné', 'Enregistré (nature seance)');

  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
