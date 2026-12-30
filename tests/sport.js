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
  ok(!(await p.$('#sp-importer')) && !(await p.$('#sp-fichier-matchs')), 'Pas de bouton « Importer des matchs »');

  // deux matchs où je suis dans l'équipe 2 (écrits comme le ferait une ancienne version)
  await p.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
    const st = db.transaction('objets', 'readwrite').objectStore('objets');
    const m = (id, A, B, a, b, res) => st.put({ id, nature: 'seance', type: 'Match', format: 'Double', date: '2026-12-01', duree: null, score: a + '-' + b, pointsA: a, pointsB: b, equipeA: A, equipeB: B, resultat: res, cree: Date.now(), modifie: Date.now() });
    m('t-1', ['Bob', 'Carla'], ['Moi', 'Alice'], 21, 9, 'Perdu'); m('t-2', ['Bob', 'Dan'], ['Moi', 'Carla'], 15, 21, 'Gagné');
    await new Promise((r) => { st.transaction.oncomplete = r; });
  });
  await p.reload(); await p.waitForSelector('.sp .lo-carte');

  // nouveau match : le 21 se met tout seul
  await p.click('#sp-ajouter'); await p.waitForSelector('#sp-dlg-seance[open]');
  ok(await p.$eval('[name=scoreA]', (e) => e.value) === '' && await p.$eval('[name=scoreB]', (e) => e.value) === '', 'Nouveau match : scores vides au départ');
  await p.fill('[name=scoreA]', '15');
  ok(await p.$eval('[name=scoreB]', (e) => e.value) === '21', 'Je mets 15 : l’autre score est 21');
  await p.fill('[name=scoreA]', '22');
  ok(await p.$eval('[name=scoreB]', (e) => e.value) === '', 'Je mets 22 : l’autre score est vidé, on ne sait pas');
  await p.fill('[name=scoreB]', '20');
  ok(await p.$eval('[name=scoreA]', (e) => e.value) === '22', 'Je remplis l’autre à la main : le premier ne bouge pas');
  await p.fill('[name=scoreA]', '');
  await p.fill('[name=scoreB]', '18');
  ok(await p.$eval('[name=scoreA]', (e) => e.value) === '21', 'Je mets 18 dans l’autre case : le premier passe à 21');
  await p.fill('[name=a2]', 'Alice'); await p.fill('[name=b1]', 'Bob'); await p.fill('[name=b2]', 'Carla');
  await p.click('#sp-dlg-seance [type=submit]'); await p.waitForTimeout(400);
  const nouveau = (await tous(p)).find((x) => x.nature === 'seance' && x.score === '21-18');
  ok(nouveau && nouveau.resultat === 'Gagné' && nouveau.equipeA.join() === 'Moi,Alice', 'Nouveau match enregistré, gagné');

  // simple (sans partenaire ni second adversaire) et 1 contre 2
  const ajouterMatch = async (champs, sa, sb) => {
    await p.click('#sp-ajouter'); await p.waitForSelector('#sp-dlg-seance[open]');
    for (const [k, v] of Object.entries(champs)) await p.fill(`[name=${k}]`, v);
    await p.fill('[name=scoreA]', String(sa)); await p.fill('[name=scoreB]', String(sb));
    await p.click('#sp-dlg-seance [type=submit]'); await p.waitForTimeout(400);
  };
  await ajouterMatch({ b1: 'Bob' }, 21, 10);
  const simple = (await tous(p)).find((x) => x.score === '21-10');
  ok(simple && simple.format === 'Simple' && simple.equipeA.join() === 'Moi' && simple.equipeB.join() === 'Bob' && simple.resultat === 'Gagné', 'Simple : sans partenaire ni second adversaire');
  await ajouterMatch({ b1: 'Bob', b2: 'Carla' }, 12, 21);
  const inegal = (await tous(p)).find((x) => x.score === '12-21');
  ok(inegal && inegal.format === 'Inégal' && inegal.equipeA.join() === 'Moi' && inegal.equipeB.join() === 'Bob,Carla' && inegal.resultat === 'Perdu', '1 contre 2 : enregistré');
  const elo = await p.evaluate(async () => {
    const { calculer } = await import('./sport/classement.js');
    const m = (id, A, B, a, b) => ({ id, date: '2026-01-01', equipeA: A, equipeB: B, pointsA: a, pointsB: b });
    const v = (l) => Object.fromEntries(l.map((x) => [x.nom, Math.round(x.elo)]));
    return { simple: v(calculer([m(1, ['X'], ['Y'], 21, 10)])), seulGagne: v(calculer([m(2, ['X'], ['Y', 'Z'], 21, 10)])), seulPerd: v(calculer([m(3, ['X'], ['Y', 'Z'], 10, 21)])), duoGagne: v(calculer([m(4, ['X', 'W'], ['Y', 'Z'], 21, 10)])) };
  });
  ok(elo.simple.X > 1000 && elo.simple.Y < 1000, 'Elo : un simple se calcule');
  ok(elo.seulGagne.X - 1000 > elo.duoGagne.X - 1000 && 1000 - elo.seulPerd.X < 1000 - elo.simple.Y + 1, 'Elo : seul contre deux, la victoire rapporte plus et la défaite coûte moins');

  // modifier un match où j'étais dans l'équipe 2
  await p.click('[data-ouvrir="t-1"]'); await p.waitForSelector('#sp-dlg-seance[open]');
  ok(await p.$eval('[name=a2]', (e) => e.value) === 'Alice' && await p.$eval('[name=scoreA]', (e) => e.value) === '9' && await p.$eval('[name=scoreB]', (e) => e.value) === '21' && await p.$eval('[name=b1]', (e) => e.value) === 'Bob', 'S’ouvre avec moi en équipe 1 (9 – 21)');
  await p.fill('[name=scoreA]', '22'); await p.fill('[name=scoreB]', '20');
  await p.click('#sp-dlg-seance [type=submit]'); await p.waitForTimeout(400);
  const modifie = (await tous(p)).find((x) => x.id === 't-1');
  ok(modifie.score === '22-20' && modifie.resultat === 'Gagné' && modifie.equipeA.join() === 'Moi,Alice', 'Match modifié : 22-20, gagné');
  ok(!(await p.$('#sp-dlg-seance[open]')), 'La fenêtre se ferme après l’enregistrement');

  // classement : seulement le classement, sans doublon de l'historique ni bouton d'ajout
  await p.click('[data-vue="classement"]'); await p.waitForSelector('.sp-cl-joueur');
  ok((await p.$$('.sp-cl-joueur')).length >= 4 && (await texte(p, '.sp-classement')).includes('Matchs classés 5'), 'Classement : 5 matchs (doubles, simple et 1 contre 2)');
  ok(await p.evaluate(() => ['.sp-cl-joueur > strong', '.sp-cl-diff', '.sp-cl-rang'].every((q) => { const l = [...document.querySelectorAll(q)].map((e) => Math.round(e.getBoundingClientRect().right)); return Math.max(...l) - Math.min(...l) <= 1; }) && !!document.querySelector('.sp-cl-moi')), 'Classement : nombres et signes sur les mêmes colonnes, ma ligne comprise'); if (process.env.VUE) { await p.locator('.sp-cl-liste').scrollIntoViewIfNeeded(); await p.locator('.sp-cl-liste').screenshot({ path: process.env.VUE }); }
  for (const theme of ['clair', 'sombre']) {
    await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, theme); await p.waitForTimeout(150);
    const lisible = await p.evaluate(() => { const l = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, e = document.querySelector('.sp-cl-moi'), a = l(getComputedStyle(e.querySelector('b')).color), f = l(getComputedStyle(e).backgroundColor), s = document.querySelector('.gr-segments [aria-pressed="true"]'), c = l(getComputedStyle(s).color), d = l(getComputedStyle(s).backgroundColor), k = (x, y) => (Math.max(x, y) + .05) / (Math.min(x, y) + .05); return Math.min(k(a, f), k(c, d)); });
    ok(lisible > 4, `Ma ligne du classement et l’onglet choisi se lisent en ${theme} (${lisible.toFixed(1)})`);
  }
  ok(await p.$('.sp-classement .sa-svg path[fill^="url(#sp-degrade"]') !== null, 'Classement : ma courbe Elo avec son dégradé');
  const par = await p.evaluate(async () => { const { partenaires } = await import('./sport/classement.js'); const m = (A, B, a, b) => ({ equipeA: A, equipeB: B, pointsA: a, pointsB: b }); return partenaires([m(['Moi', 'Zoé'], ['X', 'Y'], 21, 10), m(['X', 'Y'], ['Moi', 'Zoé'], 21, 10), m(['Moi'], ['X'], 21, 5), m(['Moi', 'Léa'], ['X', 'Y'], 21, 15)]).map((x) => x.nom + x.gagnes + '/' + x.joues).join(); });
  ok(par === 'Zoé1/2,Léa1/1', 'Partenaires : victoires par partenaire, simples ignorés (' + par + ')');
  ok(!(await p.$('#cl-ajouter')) && !(await texte(p, '.sp-classement')).includes('Historique'), 'Classement : ni « Ajouter un match » ni historique en double');

  // calisthénie : cartes d'exercices, tests datés, niveau, fraîcheur
  await p.click('#bouton-maison'); await p.waitForSelector('[data-sport="sport-calisthenie"]');
  await p.click('[data-sport="sport-calisthenie"]'); await p.waitForSelector('.ca-carte');
  ok((await p.$$('.ca-carte')).length >= 20 && (await texte(p, '.ca-exos')).includes('Pompes sur les genoux') && (await texte(p, '.ca-exos')).includes('Tractions australiennes'), 'Calisthénie : cartes des exercices (pompes, tractions…)');
  await p.click('[data-exo="exo-pompes"]'); await p.waitForSelector('#ca-dlg-exo[open]');
  await p.fill('#ca-dlg-exo [name=date]', '2026-01-01'); await p.fill('#ca-dlg-exo [name=valeur]', '5'); await p.click('#ca-dlg-exo [type=submit]'); await p.waitForTimeout(300);
  await p.fill('#ca-dlg-exo [name=date]', '2026-02-01'); await p.fill('#ca-dlg-exo [name=valeur]', '8'); await p.click('#ca-dlg-exo [type=submit]'); await p.waitForTimeout(300);
  ok((await p.$$('#ca-dlg-exo .ca-histo li')).length === 2 && (await texte(p, '#ca-dlg-exo .ca-histo')).includes('+3'), 'Calisthénie : deux tests datés, progression +3');
  ok((await texte(p, '#ca-dlg-exo .ca-niveau')).includes('8') && (await texte(p, '#ca-dlg-exo .ca-niveau')).includes('retester'), 'Calisthénie : niveau = dernier test, ancien donc à retester');
  await p.click('#ca-dlg-exo [data-retirer]'); await p.waitForTimeout(300);
  ok((await p.$$('#ca-dlg-exo .ca-histo li')).length === 1, 'Calisthénie : retirer un test');
  await p.click('#ca-dlg-exo [data-fermer]');
  await p.click('#ca-ajouter'); await p.waitForSelector('#ca-dlg-ajout[open]');
  await p.fill('#ca-dlg-ajout [name=nom]', 'Pompes archer'); await p.fill('#ca-dlg-ajout [name=famille]', 'Pompes'); await p.click('#ca-dlg-ajout [type=submit]'); await p.waitForTimeout(300);
  ok((await texte(p, '.ca-exos')).includes('Pompes archer'), 'Calisthénie : ajouter mon propre exercice');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Calisthénie : pas de débordement horizontal');

  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
