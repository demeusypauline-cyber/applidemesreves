// Tests de la sphère Voyages. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/voyages.js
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
  const p = await (await b.newContext({ ...devices['Pixel 7'], acceptDownloads: true })).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.goto(ADRESSE + '#/voyages/liste'); await p.reload(); await p.waitForSelector('.vg-carte');
  ok((await p.$eval('.vg', (e) => e.innerText)).includes('Japon') && (await p.$eval('.vg', (e) => e.innerText)).includes('pas encore fixées'), 'Voyages : le Japon est proposé, sans date');
  // nouveau voyage de 7 jours, puis de 40 jours
  await p.click('#vg-ajouter'); await p.waitForSelector('#vg-dlg[open]');
  await p.fill('#vg-dlg [name=destination]', 'Lisbonne'); await p.fill('#vg-dlg [name=debut]', '2027-03-01'); await p.fill('#vg-dlg [name=fin]', '2027-03-07'); await p.fill('#vg-dlg [name=budget]', '800');
  await p.click('#vg-dlg button[type=submit]'); await p.waitForTimeout(300);
  let v = (await tous(p)).find((o) => o.destination === 'Lisbonne');
  ok(v && v.budget === 800 && v.valise.length === 17 && v.controles.length === 2, 'Voyage créé avec une copie de la valise-type et deux contrôles (départ, retour)');
  // valise : quantités selon la durée
  await p.goto(ADRESSE + '#/voyages/valise'); await p.reload(); await p.waitForSelector('.vg-item');
  await p.locator('.vg-choix .gr-puce', { hasText: 'Lisbonne' }).click(); await p.waitForTimeout(300);
  const qte = async (nom) => p.locator('.vg-item', { hasText: nom }).first().locator('.vg-qte').innerText();
  ok(await qte('Culottes') === '× 9', '7 jours : 9 culottes (1 par jour + 2)');
  // 40 jours, avec lave-linge : plafonné à une semaine
  await p.goto(ADRESSE + '#/voyages/liste'); await p.reload(); await p.waitForSelector('.vg-carte');
  await p.locator('.vg-carte', { hasText: 'Lisbonne' }).click(); await p.waitForSelector('#vg-dlg[open]');
  await p.fill('#vg-dlg [name=fin]', '2027-04-09'); await p.click('#vg-dlg button[type=submit]'); await p.waitForTimeout(300);
  await p.goto(ADRESSE + '#/voyages/valise'); await p.reload(); await p.waitForSelector('.vg-item');
  await p.locator('.vg-choix .gr-puce', { hasText: 'Lisbonne' }).click(); await p.waitForTimeout(300);
  ok(await qte('Culottes') === '× 42', '40 jours : 42 culottes');
  await p.goto(ADRESSE + '#/voyages/liste'); await p.reload(); await p.waitForSelector('.vg-carte');
  await p.locator('.vg-carte', { hasText: 'Lisbonne' }).click(); await p.waitForSelector('#vg-dlg[open]');
  await p.click('#vg-dlg .gr-puce:has(input[value="lavelinge"])'); await p.click('#vg-dlg .gr-puce:has(input[value="draps"])'); await p.click('#vg-dlg button[type=submit]'); await p.waitForTimeout(300);
  await p.goto(ADRESSE + '#/voyages/valise'); await p.reload(); await p.waitForSelector('.vg-item');
  await p.locator('.vg-choix .gr-puce', { hasText: 'Lisbonne' }).click(); await p.waitForTimeout(300);
  ok(await qte('Culottes') === '× 9' && (await p.locator('.vg-item', { hasText: 'Draps' }).count()) === 0, 'Avec lave-linge : 9 culottes ; draps fournis : retirés de la valise');
  // cocher au départ puis au retour
  await p.locator('.vg-item', { hasText: 'Pyjama' }).locator('input').check(); await p.waitForTimeout(300);
  await p.locator('.vg-controles .gr-puce', { hasText: 'Retour' }).click(); await p.waitForTimeout(300);
  ok(!(await p.locator('.vg-item', { hasText: 'Pyjama' }).locator('input').isChecked()), 'Contrôle « Retour » : la case du départ n’est pas cochée');
  await p.fill('#vg-ctrl-nom', 'Hôtel 2'); await p.click('#vg-ctrl button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((o) => o.destination === 'Lisbonne').controles.length === 3 && (await tous(p)).find((o) => o.destination === 'Lisbonne').valise.find((i) => i.nom === 'Pyjama').coches.depart === true, 'Contrôle ajouté (Hôtel 2) ; Pyjama coché au départ');
  // modifier la valise du voyage ne touche pas la valise-type
  await p.locator('.vg-item', { hasText: 'Pull' }).locator('[data-modifier]').click(); await p.waitForSelector('#vg-dlg-objet[open]');
  await p.fill('#vg-dlg-objet [name=n]', '5'); await p.click('#vg-dlg-objet button[type=submit]'); await p.waitForTimeout(300);
  await p.locator('.vg-choix .gr-puce', { hasText: 'Valise-type' }).click(); await p.waitForTimeout(300);
  ok((await p.locator('.vg-item', { hasText: 'Pull' }).locator('small').innerText()).includes('× 2'), 'Valise du voyage changée (5 pulls) : la valise-type garde ses 2 pulls');
  // planning et journal
  await p.goto(ADRESSE + '#/voyages/planning'); await p.reload(); await p.waitForSelector('.vg-choix');
  await p.locator('.vg-choix .gr-puce', { hasText: 'Lisbonne' }).click(); await p.waitForSelector('.vg-jour');
  await p.fill('[data-ajout="2027-03-01"] [name=texte]', 'Visite du château'); await p.fill('[data-ajout="2027-03-01"] [name=heure]', '10:30'); await p.click('[data-ajout="2027-03-01"] button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((o) => o.destination === 'Lisbonne').planning['2027-03-01']?.[0].texte === 'Visite du château', 'Planning : une activité prévue le 1er jour');
  await p.goto(ADRESSE + '#/voyages/carnet'); await p.reload(); await p.waitForSelector('.vg-choix');
  await p.locator('.vg-choix .gr-puce', { hasText: 'Lisbonne' }).click(); await p.waitForTimeout(300);
  const { carnetHtml } = await p.evaluate(async () => { const m = await import('/voyages/journal.js'); const v = (await (await import('/voyages/commun.js')).voyages()).find((x) => x.destination === 'Lisbonne'); v.journal = { '2027-03-01': 'Très beau <jour>' }; return { carnetHtml: m.carnetHtml(v) }; });
  ok(carnetHtml.includes('Visite du château') && carnetHtml.includes('Très beau &lt;jour&gt;') && carnetHtml.includes('Lisbonne'), 'Carnet de voyage : planning et journal, texte protégé');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
