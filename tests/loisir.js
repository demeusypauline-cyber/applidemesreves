// Tests de la sphère Cinémathèque. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/loisir.js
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
  await p.reload(); await p.waitForSelector('#zones li');
  ok((await p.$eval('#zones', (e) => e.innerText)).includes('Cinémathèque') && !(await p.$eval('#zones', (e) => e.innerText)).includes('Loisir'), 'Accueil : la sphère Cinémathèque est là');
  await p.goto(ADRESSE + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-carte');
  ok(await p.$eval('#titre-sphere', (e) => e.textContent) === 'Cinémathèque', 'Ancienne adresse #/loisir : ouvre la Cinémathèque');

  // Livres
  await p.goto(ADRESSE + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-carte');
  // reprise unique de la bibliothèque Obsidian
  let repris = (await tous(p)).filter((x) => x.id.startsWith('livre-obsidian-'));
  const hp = repris.find((x) => x.titre.startsWith('Harry Potter à'));
  ok(repris.length === 9 && hp.statut === 'Lu' && hp.note === 4 && !hp.fin && repris.find((x) => x.titre === 'Dune - Livre 1').pagesTotales === 853, 'Bibliothèque Obsidian reprise : 9 livres, notes et pages');
  ok((await p.$eval('.lo-carte', (e) => e.innerText)).includes('p. '), 'Livre en cours : pages lues / totales sur la carte');
  await p.click('[data-filtre="En cours"]'); await p.click('.lo-carte:has-text("Larousse") [data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-supprimer'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.lo-carte');
  repris = (await tous(p)).filter((x) => x.id.startsWith('livre-obsidian-'));
  ok(repris.length === 9 && repris.find((x) => x.id === 'livre-obsidian-le-grand-larousse-du-cerveau').supprime, 'Reprise faite une seule fois : un livre supprimé ne revient pas'); 
  ok((await p.$$eval('#onglets .onglet', (l) => l.map((e) => e.innerText.trim()))).join() === 'Livres,Films,Séries,Animés', 'Onglets : Livres, Films, Séries, Animés (plus de Hobbies)');
  const ajouter = async (champs, statut) => {
    await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
    for (const [k, v] of Object.entries(champs)) await p.fill(`#lo-dlg [name=${k}]`, v);
    if (statut) await p.click(`#lo-dlg .gr-puce:has(input[name=statut][value="${statut}"])`);
    await p.click('#lo-dlg button[type=submit]'); await p.waitForTimeout(300);
  };
  await ajouter({ titre: 'Le Petit Prince', auteur: 'Saint-Exupéry' }, 'En cours');
  await ajouter({ titre: 'Dune', auteur: 'Frank Herbert' });
  let livres = (await tous(p)).filter((x) => x.nature === 'livre' && !x.id.startsWith('livre-obsidian-'));
  ok(livres.length === 2 && livres.find((x) => x.titre === 'Dune').statut === 'À lire', 'Livres : ajoutés, « À lire » par défaut');
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('0 / 20'), 'Objectif de l’année : 0 / 20 au départ');
  await p.click('[data-filtre="À lire"]');
  ok(await p.$$eval('.lo-carte', (c) => c.length) === 3, 'Puces : seulement les livres à lire (Dune et les 2 de ma liste)');
  await p.click('[data-filtre="En cours"]');
  // Fini : passe à Lu avec la date du jour, puis la fiche s'ouvre pour noter
  await p.click('.lo-carte:has-text("Le Petit Prince") [data-fini]'); await p.waitForSelector('#lo-dlg[open]');
  await p.click('#lo-dlg .lo-etoiles label:nth-child(4)'); await p.fill('#lo-dlg [name=avis]', 'Très beau');
  await p.click('#lo-dlg button[type=submit]'); await p.waitForTimeout(300);
  const prince = (await tous(p)).find((x) => x.titre === 'Le Petit Prince');
  ok(prince.statut === 'Lu' && prince.fin && prince.note === 4 && prince.avis === 'Très beau', 'Fini : Lu, date de fin, note 4, avis');
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('1 / 20') && await p.$$eval('.lo-carte:has-text("Le Petit Prince") [data-pleine]', (s) => s.length) === 4, 'Tuile 1 / 20 et 4 étoiles sur la carte');
  // changer l'objectif
  await p.click('#lo-but'); await p.waitForSelector('#lo-dlg-but[open]'); await p.fill('#lo-dlg-but [name=but]', '25'); await p.click('#lo-dlg-but button[type=submit]'); await p.waitForTimeout(300);
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('1 / 25'), 'Objectif de l’année changé : 1 / 25');
  // supprimer
  await p.click('[data-filtre="À lire"]'); await p.click('[data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-supprimer'); await p.waitForTimeout(300);
  ok(!(await tous(p)).some((x) => x.titre === 'Dune' && !x.supprime), 'Supprimer un livre');

  // Films et séries
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  // reprise unique d'Obsidian et de Notion
  let films = (await tous(p)).filter((x) => x.id.startsWith('film-import-'));
  const rz = films.find((x) => x.titre === 'Re:Zéro'), inc = films.find((x) => x.titre === 'Inception');
  ok(films.length === 180 && films.filter((x) => x.statut === 'Vu').length === 49 && films.filter((x) => x.statut === 'En cours').length === 17
    && rz.type === 'Animé' && rz.saison === 3 && rz.episode === 7 && inc.type === 'Film' && inc.note === 4 && inc.fin === '2026-09-27', 'Films et séries repris : 180, statuts, notes, épisodes');
  ok(inc.genre === 'Science-fiction' && rz.genre === 'Fantastique' && films.find((x) => x.titre === '2gether').genre === 'Romance' && films.every((x) => x.genre), 'Chaque titre a un genre');
  // un titre repris avant les genres reçoit son genre
  await p.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
    const st = db.transaction('objets', 'readwrite').objectStore('objets');
    const o = await new Promise((r) => { const g = st.get('film-import-squid-game'); g.onsuccess = () => r(g.result); });
    delete o.genre; st.put(o);
    const j = await new Promise((r) => { const g = st.get('film-import-jujutsu-kaisen'); g.onsuccess = () => r(g.result); });
    j.type = 'Série'; delete j.typeRevu; st.put(j);
  });
  await p.reload(); await p.waitForSelector('.lo-carte');
  ok((await tous(p)).find((x) => x.id === 'film-import-squid-game').genre === 'Thriller', 'Genre ajouté aux titres déjà repris');
  ok((await p.locator('.lo-carte', { hasText: 'Squid Game' }).innerText()).includes('Thriller'), 'Genre sur la carte');
  films = (await tous(p)).filter((x) => x.id.startsWith('film-import-'));
  ok(films.filter((x) => x.type === 'Film').length === 23 && films.filter((x) => x.type === 'Animé').length === 8 && films.filter((x) => x.type === 'Série').length === 149, 'Films, séries et animés séparés : 23, 149, 8 (animés déjà repris corrigés)');
  // Onglets séparés : Films, Séries, Animés
  await p.goto(ADRESSE + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('.lo-carte');
  ok(!(await p.$('.lo-types')) && (await p.$$eval('.lo-carte', (c) => c.map((x) => x.innerText))).every((t) => t.includes('Film')), 'Onglet Films : seulement les films, sans puces de type');
  // étiquettes : BL sur mes dramas
  films = (await tous(p)).filter((x) => x.id.startsWith('film-import-'));
  const bl = (t) => films.find((x) => x.titre === t).etiquettes.includes('BL');
  ok(bl('2gether') && bl('Bad Buddy') && !bl('True beauty') && !bl('Inception') && !bl('Hunter X Hunter'), 'Étiquette BL sur les dramas BL seulement');
  await p.click('[data-filtre="Vu"]');
  await p.locator('.lo-carte', { hasText: 'Inception' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$('#lo-dlg [name=etiquette][value="BL"]:not(:checked)'), 'Fiche : étiquettes déjà utilisées proposées');
  ok(await p.$eval('#lo-dlg [name=debut]', (e) => e.value) === '2026-09-26' && await p.$eval('#lo-dlg [name=fin]', (e) => e.value) === '2026-09-27', 'Fiche : commencé le et vu le (dates de Notion)');
  await p.fill('#lo-dlg [name=nouvelleEtiquette]', 'Nolan'); await p.click('#lo-dlg button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.titre === 'Inception').etiquettes.join() === 'Nolan', 'Nouvelle étiquette ajoutée');
  const filmsEnCours = films.filter((x) => x.type === 'Film' && x.statut === 'En cours').length;
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('En cours ' + filmsEnCours) || (await p.$eval('#lo-resume', (e) => e.innerText)).includes(String(filmsEnCours)), 'Résumé : seulement les films en cours (' + filmsEnCours + ')');
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=type][value="Film"]', (e) => e.checked) && await p.$eval('#lo-dlg .lo-episodes', (e) => e.hidden), 'Nouveau dans Films : type Film, pas de saison ni d’épisode');
  await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(200);
  await p.click('[data-filtre="À voir"]'); await p.click('[data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-supprimer'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.lo-carte');
  films = (await tous(p)).filter((x) => x.id.startsWith('film-import-'));
  ok(films.length === 180 && films.filter((x) => x.supprime).length === 1, 'Reprise faite une seule fois : un titre supprimé ne revient pas');
  await p.goto(ADRESSE + '#/cinematheque/animes'); await p.reload(); await p.waitForSelector('.lo-carte');
  ok((await p.$$eval('#lo-liste .lo-filtres small', (l) => l.reduce((t, e) => t + Number(e.textContent), 0))) === 8, 'Onglet Animés : les 8 animés');
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.click('[data-filtre="Vu"]');
  ok((await p.locator('.lo-carte', { hasText: '2gether' }).locator('.lo-etiq').innerText()) === 'BL', 'Étiquette BL sur la carte');
  await p.locator('.lo-carte', { hasText: '2gether' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=fin]', (e) => e.value) === '', 'Sans date connue : champ vide, pas la date du jour');
  await p.click('#lo-dlg button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.titre === '2gether').fin === null, 'Enregistrer sans date : pas de date inventée');
  // abandonner un titre
  await p.click('[data-filtre="En cours"]'); await p.locator('.lo-carte', { hasText: 'Breaking Bad' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  await p.click('#lo-dlg .gr-puce:has(input[value="Abandonné"])'); await p.click('#lo-dlg button[type=submit]'); await p.waitForTimeout(300);
  await p.click('[data-filtre="Abandonné"]');
  ok((await tous(p)).find((x) => x.titre === 'Breaking Bad').statut === 'Abandonné' && (await p.$eval('#lo-liste', (e) => e.innerText)).includes('Breaking Bad'), 'Catégorie Abandonné');
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=type][value="Série"]', (e) => e.checked), 'Nouveau dans Séries : type Série');
  await p.fill('#lo-dlg [name=titre]', 'Friends'); await p.click('#lo-dlg .gr-puce:has(input[value="Comédie"])'); await p.click('#lo-dlg .gr-puce:has(input[value="En cours"])');
  ok(!(await p.$eval('#lo-dlg .lo-episodes', (e) => e.hidden)), 'Série en cours : saison et épisode');
  await p.fill('#lo-dlg [name=saison]', '2'); await p.fill('#lo-dlg [name=episode]', '5'); await p.click('#lo-dlg button[type=submit]'); await p.waitForTimeout(300);
  ok((await p.locator('.lo-carte', { hasText: 'Friends' }).innerText()).includes('S2 · É5'), 'Carte : S2 · É5');
  await p.locator('.lo-carte', { hasText: 'Friends' }).locator('[data-episode]').click(); await p.waitForTimeout(300);
  const fr = (await tous(p)).find((x) => x.titre === 'Friends');
  ok(fr.episode === 6 && fr.genre === 'Comédie', '+1 épisode, genre Comédie gardé');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');

  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
