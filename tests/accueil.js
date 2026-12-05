// Tests de l'accueil (maquette de Pauline du 5 décembre 2026). Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/accueil.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const ecrire = (p, objets) => p.evaluate(async (objets) => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
  const t = db.transaction('objets', 'readwrite'); const s = t.objectStore('objets'); s.clear(); objets.forEach((o) => s.put(o));
  await new Promise((r) => { t.oncomplete = r; }); db.close();
}, objets);

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await ecrire(p, []); await p.reload(); await p.waitForSelector('#zones .zone');

  ok((await p.$eval('.marque', (e) => e.textContent)).includes('Mes Rêves') && (await p.$eval('#titre-accueil', (e) => e.textContent)).includes('Bienvenue'), 'En-tête « Mes Rêves » et « Bienvenue ! »');
  ok((await p.$eval('.accroche', (e) => e.textContent)) === 'Organise tes envies, vis tes rêves.', 'Accroche en italique');
  const noms = await p.$$eval('#zones .zone-nom', (z) => z.map((e) => e.textContent.trim()));
  ok(noms.join(',') === 'Objectifs,Relations,Garde-robe,Beauté,Loisir,Méthode des J', 'Six cartes de sphère, dans l’ordre : ' + noms.join(', '));
  const cols = await p.$$eval('#zones > li', (l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().left))).size);
  ok(cols === 2, 'Deux colonnes sur téléphone');
  const fonds = await p.$$eval('#zones .zone', (z) => z.map((e) => getComputedStyle(e).backgroundImage === 'none' ? getComputedStyle(e).backgroundColor : 'dégradé'));
  ok(!fonds.includes('dégradé') && new Set(fonds).size >= 4, 'Cartes en aplats, au moins 4 couleurs de la palette');
  ok(await p.$eval('.zone[data-sphere="garde-robe"]', (e) => getComputedStyle(e).color === 'rgb(255, 255, 255)'), 'Texte blanc sur la carte framboise');
  ok(await p.$eval('#rappel', (e) => e.hidden), 'Rien à rappeler : pas d’encadré');

  // tenue du jour pas notée (il y a des pièces) → rappel vers la garde-robe
  await ecrire(p, [{ id: 'piece-1', intitule: 'Jean', type: 'Vêtement' }]); await p.reload(); await p.waitForSelector('#rappel:not([hidden])');
  ok((await p.$eval('#rappel', (e) => e.innerText)).includes('tenue du jour') && await p.$eval('.rappel-bouton', (e) => e.getAttribute('href')) === '#/garde-robe/dressing', 'Rappel : tenue du jour, bouton « Voir ma garde-robe »');
  // un chrono qui tourne passe avant
  await ecrire(p, [{ id: 'piece-1', intitule: 'Jean', type: 'Vêtement' }, { id: 'h1', nature: 'hobby', nom: 'Piano', sessions: [], enCours: Date.now() }]); await p.reload(); await p.waitForSelector('#rappel:not([hidden])');
  ok((await p.$eval('#rappel', (e) => e.innerText)).includes('Piano') && await p.$eval('.rappel-bouton', (e) => e.getAttribute('href')) === '#/loisir/hobbies', 'Rappel : chrono en cours en premier');
  await p.click('.rappel-bouton'); await p.waitForSelector('#sphere:not([hidden]) .pj-carte');
  ok(true, 'Le bouton du rappel ouvre la bonne page');
  ok(await p.$eval('.pj-carte', (e) => getComputedStyle(e).boxShadow === 'none' && parseFloat(getComputedStyle(e).borderTopWidth) === 0 && getComputedStyle(e).backgroundColor !== getComputedStyle(document.querySelector('#contenu')).backgroundColor), 'Style aplats : cartes blanches en aplat sur le plateau gris, sans contour ni ombre');
  ok(await p.$$eval('.gr-titre-groupe', (l) => l.every((e) => getComputedStyle(e, '::after').content === 'none' && parseFloat(getComputedStyle(e).borderBottomWidth) === 0)), 'Aucun trait sous ou à côté des titres de groupe');
  ok(await p.$eval('#titre-sphere', (e) => Number(getComputedStyle(e).fontWeight) >= 800 && /Inter/.test(getComputedStyle(e).fontFamily)), 'Titre de sphère en Inter très gras');
  ok(await p.$eval('.onglet[aria-current="page"]', (e) => getComputedStyle(e, '::after').content !== 'none'), 'Onglet actif souligné');
  await p.goto(ADRESSE); await p.waitForSelector('#accueil:not([hidden])');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
