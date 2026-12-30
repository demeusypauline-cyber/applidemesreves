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
  const p = await (await b.newContext(devices['Pixel 7'])).newPage(); await p.route('https://www.wikidata.org/**', (r) => r.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } })); await p.addInitScript(() => localStorage.removeItem("reves-reprise"));   // chaque rechargement repart sans filtre (la reprise a son test : reprise.js)
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.removeItem('reves-gr-sync'); localStorage.setItem('livres-vue', 'liste');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.reload(); await p.waitForSelector('#zones li');
  ok((await p.$eval('#zones', (e) => e.innerText)).includes('Cinémathèque') && !(await p.$eval('#zones', (e) => e.innerText)).includes('Loisir'), 'Accueil : la sphère Cinémathèque est là');
  await p.goto(ADRESSE + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('#lo-ajouter', { state: 'attached' });
  ok(await p.$eval('#titre-sphere', (e) => e.textContent) === 'Cinémathèque', 'Ancienne adresse #/loisir : ouvre la Cinémathèque');

  // Livres
  await p.goto(ADRESSE + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('#lo-ajouter', { state: 'attached' });
  ok((await p.$$eval('#onglets .onglet', (l) => l.map((e) => e.innerText.trim()))).join() === 'Livres,Webtoons,Films,Séries,Animés,Suivi', 'Onglets : Livres, Webtoons, Films, Séries, Animés, Suivi (plus de Hobbies)');
  const ajouter = async (champs, statut) => {
    await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
    for (const [k, v] of Object.entries(champs)) await p.fill(`#lo-dlg [name=${k}]`, v);
    if (statut) {   // un livre ou un film seul a un volume 1 : le statut se règle dedans
      const v = p.locator('#lo-dlg [data-carte="1"] .gr-puce', { has: p.locator(`input[value="${statut}"]`) });
      if (await v.count()) await v.first().click(); else await p.click(`#lo-dlg .gr-puce:has(input[name=statut][value="${statut}"])`);
    }
    await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  };
  await ajouter({ titre: 'Le Petit Prince', auteur: 'Saint-Exupéry' }, 'En cours');
  await ajouter({ titre: 'Dune', auteur: 'Frank Herbert' });
  let livres = (await tous(p)).filter((x) => x.nature === 'livre');
  ok(livres.length === 2 && livres.find((x) => x.titre === 'Dune').statut === 'À lire', 'Livres : ajoutés, « À lire » par défaut');
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('0 / 20'), 'Objectif de l’année : 0 / 20 au départ');
  await p.click('[data-filtre="À lire"]');
  ok(await p.$$eval('.lo-carte', (c) => c.length) === 1, 'Puces : seulement les livres à lire (Dune)');
  await p.click('[data-filtre="En cours"]');
  // Fini : passe à Lu avec la date du jour, puis la fiche s'ouvre pour noter
  await p.click('.lo-carte:has-text("Le Petit Prince") [data-fini]'); await p.waitForSelector('#lo-dlg[open]');
  await p.click('#lo-dlg [data-ouvrir-partie="1"]'); await p.click('#lo-dlg [data-carte="1"] .lo-etoiles label:nth-child(4)'); await p.fill('#lo-dlg [data-carte="1"] [name=pavis]', 'Très beau');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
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
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('#lo-ajouter', { state: 'attached' });
  // titres de test inventés : un film vu avec dates, un drama BL vu sans date, une série et un animé en cours, un film à voir
  await p.evaluate(async () => {
    const { ecrireObjet } = await import('./garde-robe/donnees.js');
    const base = { nature: 'film', cree: 1, modifie: 1, etiquettes: [] };
    await ecrireObjet({ ...base, id: 'film-test-un', titre: 'Film Test', type: 'Film', statut: 'Vu', note: 4, debut: '2026-09-26', fin: '2026-09-27', genre: 'Science-fiction' });
    await ecrireObjet({ ...base, id: 'film-test-deux', titre: 'Drama BL Test', type: 'Série', statut: 'Vu', debut: null, fin: null, genre: 'Romance', etiquettes: ['BL'], saison: 1, episode: 12, saisons: [{ eps: 12, statut: 'Vu', debut: null, fin: null, vus: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }] });
    await ecrireObjet({ ...base, id: 'film-test-trois', titre: 'Série Test', type: 'Série', statut: 'En cours', genre: 'Drame', saison: 1, episode: 4, saisons: [{ eps: 10, statut: 'En cours', debut: null, fin: null, vus: [1, 2, 3] }] });
    await ecrireObjet({ ...base, id: 'film-test-quatre', titre: 'Anime Test', type: 'Animé', statut: 'En cours', genre: 'Fantastique', saison: 3, episode: 7, saisons: [
      { eps: 12, statut: 'Vu', debut: null, fin: null, vus: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }, { eps: 12, statut: 'Vu', debut: null, fin: null, vus: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }, { eps: 12, statut: 'En cours', debut: null, fin: null, vus: [1, 2, 3, 4, 5, 6] }] });
    await ecrireObjet({ ...base, id: 'film-test-cinq', titre: 'Film À voir Test', type: 'Film', statut: 'À voir', genre: 'Comédie' });
  });
  await p.reload(); await p.waitForSelector('.lo-carte');
  let films = (await tous(p)).filter((x) => x.id.startsWith('film-test-'));
  const rz = films.find((x) => x.titre === 'Anime Test'), inc = films.find((x) => x.titre === 'Film Test');
  ok(films.length === 5 && films.filter((x) => x.statut === 'Vu').length === 2 && films.filter((x) => x.statut === 'En cours').length === 2
    && rz.type === 'Animé' && rz.saison === 3 && rz.episode === 7 && inc.type === 'Film' && inc.note === 4 && inc.fin === '2026-09-27', 'Titres de test : statuts, notes, épisodes');
  ok(inc.genre === 'Science-fiction' && rz.genre === 'Fantastique' && films.find((x) => x.titre === 'Drama BL Test').genre === 'Romance' && films.filter((x) => !x.supprime).every((x) => x.genre), 'Chaque titre a un genre');
  ok((await p.locator('.lo-carte', { hasText: 'Série Test' }).innerText()).includes('Drame') === false, 'Ni genre ni type sur la carte');
  films = (await tous(p)).filter((x) => x.id.startsWith('film-test-'));
  ok(films.filter((x) => x.type === 'Film').length === 2 && films.filter((x) => x.type === 'Animé').length === 1 && films.filter((x) => x.type === 'Série').length === 2, 'Films, séries et animés séparés : 18 (+ la saga Toy Story), 149, 8 (animés déjà repris corrigés)');
  // Onglets séparés : Films, Séries, Animés
  await p.goto(ADRESSE + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('.lo-carte');
  ok(!(await p.$('.lo-types')) && (await p.$$eval('.lo-carte', (c) => c.map((x) => x.innerText))).every((t) => t.includes('Film')), 'Onglet Films : seulement les films, sans puces de type');
  // étiquettes : BL sur mes dramas
  films = (await tous(p)).filter((x) => x.id.startsWith('film-test-'));
  const bl = (t) => films.find((x) => x.titre === t).etiquettes.includes('BL');
  ok(bl('Drama BL Test') && !bl('Série Test') && !bl('Film Test') && !bl('Anime Test'), 'Étiquette BL sur les dramas BL seulement');
  await p.click('[data-filtre="Vu"]');
  await p.locator('.lo-carte', { hasText: 'Film Test' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$('#lo-dlg [name=etiquette][value="BL"]:not(:checked)'), 'Fiche : étiquettes déjà utilisées proposées');
  ok(await p.$eval('#lo-dlg [name=debut]', (e) => e.value) === '2026-09-26' && await p.$eval('#lo-dlg [name=fin]', (e) => e.value) === '2026-09-27', 'Fiche : commencé le et vu le (dates de Notion)');
  await p.fill('#lo-dlg [name=nouvelleEtiquette]', 'Nolan'); await p.press('#lo-dlg [name=nouvelleEtiquette]', 'Enter'); await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.titre === 'Film Test').etiquettes.join() === 'Nolan', 'Nouvelle étiquette ajoutée');
  const filmsEnCours = films.filter((x) => x.type === 'Film' && x.statut === 'En cours').length;
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('En cours ' + filmsEnCours) || (await p.$eval('#lo-resume', (e) => e.innerText)).includes(String(filmsEnCours)), 'Résumé : seulement les films en cours (' + filmsEnCours + ')');
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=type][value="Film"]', (e) => e.checked) && await p.$eval('#lo-dlg .lo-episodes', (e) => e.hidden), 'Nouveau dans Films : type Film, pas de saison ni d’épisode');
  ok(await p.$$eval('#lo-dlg [data-carte]', (l) => l.length) === 1, 'Un film seul a déjà son volume 1, ouvert');
  await p.click('#lo-dlg [data-carte="1"] .gr-puce:has(input[value="Vu"])'); await p.fill('#lo-dlg [data-carte="1"] [name=pfin]', '2026-11-20'); await p.dispatchEvent('#lo-dlg [data-carte="1"] [name=pfin]', 'change');
  ok(await p.$eval('#lo-dlg [name=debut]', (e) => e.value) === '2026-11-20', 'Vu sans date de début : la date de début prend celle de fin');
  ok(!(await p.$eval('#lo-dlg .lo-etiquettes .gr-puce:not(:has(input:checked))', (e) => e.offsetParent !== null).catch(() => false)), 'Étiquettes : seules celles choisies sont visibles, la liste se déplie avec Choisir');
  await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(200);
  await p.click('[data-filtre="À voir"]'); await p.click('[data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-supprimer'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.lo-carte');
  films = (await tous(p)).filter((x) => x.id.startsWith('film-test-'));
  ok(films.length === 5 && films.filter((x) => x.supprime).length === 1, 'Reprise faite une seule fois : un titre supprimé ne revient pas');
  await p.goto(ADRESSE + '#/cinematheque/animes'); await p.reload(); await p.waitForSelector('.lo-carte');
  ok((await p.$$eval('#lo-liste .lo-filtres small', (l) => l.reduce((t, e) => t + Number(e.textContent), 0))) === 1, 'Onglet Animés : l’animé de test');
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.click('[data-filtre="Vu"]');
  ok((await p.locator('.lo-carte', { hasText: 'Drama BL Test' }).locator('.lo-etiq').innerText()) === 'BL', 'Étiquette BL sur la carte');
  await p.locator('.lo-carte', { hasText: 'Drama BL Test' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=fin]', (e) => e.value) === '', 'Sans date connue : champ vide, pas la date du jour');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.titre === 'Drama BL Test').fin === null, 'Enregistrer sans date : pas de date inventée');
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  // abandonner un titre
  await p.click('[data-filtre="En cours"]'); await p.locator('.lo-carte', { hasText: 'Série Test' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  await p.locator('#lo-dlg .lo-resume:has(.lo-pastille[data-s="cours"])').first().click(); await p.locator('#lo-dlg .lo-encadre-ouvert .gr-puce:has(input[value="Abandonné"])').click(); await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  await p.click('[data-filtre="Abandonné"]');
  ok((await tous(p)).find((x) => x.titre === 'Série Test').statut === 'Abandonné' && (await p.$eval('#lo-liste', (e) => e.innerText)).includes('Série Test'), 'Catégorie Abandonné');
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=type][value="Série"]', (e) => e.checked), 'Nouveau dans Séries : type Série');
  await p.fill('#lo-dlg [name=titre]', 'Friends'); await p.click('#lo-dlg fieldset:has([name=genre]) .lo-cherche'); await p.click('#lo-dlg .gr-puce:has(input[value="Comédie"])'); await p.fill('#lo-dlg [data-carte="1"] [name=nbEp]', '10');
  for (const k of [1, 2, 3, 4]) await p.click(`#lo-dlg [data-carte="1"] .lo-ep[data-ep="${k}"]`);
  ok(await p.$eval('#lo-dlg [data-carte="1"] .lo-resume, #lo-dlg [data-carte="1"] [name^=pstatut]:checked', (e) => (e.value ?? e.innerText).includes('En cours')), 'Série : épisodes cochés, la saison 1 passe En cours toute seule');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  ok((await p.locator('.lo-carte', { hasText: 'Friends' }).innerText()).includes('S1 · É5'), 'Carte : S1 · É5');
  await p.locator('.lo-carte', { hasText: 'Friends' }).locator('[data-episode]').click(); await p.waitForTimeout(300);
  const fr = (await tous(p)).find((x) => x.titre === 'Friends');
  ok(fr.episode === 6 && fr.genre === 'Comédie', '+1 épisode, genre Comédie gardé');
  const compte = await p.evaluate(async () => {
    const m = await import('./loisir/collection.js');
    const g = { nature: 'livre', fini: 'Lu' };
    const saga = { statut: 'En cours', volumes: 3, parties: { 1: { statut: 'Lu', fin: '2026-02-01' }, 2: { statut: 'Lu', fin: '2026-03-01' }, 3: { statut: 'À lire' } } };
    return [m.nbFinisCetteAnnee([saga, { statut: 'Lu', fin: '2026-04-01' }], g, '2026'), m.nbFinisCetteAnnee([saga], g, '2025')];
  });
  ok(compte[0] === 3 && compte[1] === 0, 'Un volume lu compte pour un livre lu dans l’objectif de l’année');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');

  const ouvrir = async (n) => { const r = await p.$(`#lo-dlg [data-carte="${n}"] .lo-resume`); if (r) await r.click(); };
  // saisons et épisodes : chaque saison a son statut et ses dates (titre fictif)
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  await p.fill('#lo-dlg [name=titre]', 'Nova');
  ok(await p.$eval('#lo-dlg [data-carte="1"] [name=ptitre]', (e) => e.value) === 'Saison 1', 'Série ajoutée : la saison 1 existe déjà, nommée « Saison 1 »');
  await p.fill('#lo-dlg [data-carte="1"] [name=nbEp]', '4');
  await p.click('#lo-dlg [data-partie-plus]'); await p.fill('#lo-dlg [data-carte="2"] [name=nbEp]', '3');
  ok(await p.$eval('#lo-dlg [data-carte="2"] [name=ptitre]', (e) => e.value) === 'Saison 2', 'Saison ajoutée : « Saison 2 » écrit tout seul, modifiable');
  ok((await p.$$('#lo-dlg [data-carte]')).length === 2 && (await p.$$('#lo-dlg [data-carte="2"] .lo-ep')).length === 3, 'Encadrés : 2 saisons, 3 épisodes dans la saison 2');
  // glisser le doigt sur les numéros d'épisode : tous cochés d'un geste, et le statut de la saison suit
  const g1 = await (await p.$('#lo-dlg [data-carte="2"] .lo-ep[data-ep="1"]')).boundingBox(), g3 = await (await p.$('#lo-dlg [data-carte="2"] .lo-ep[data-ep="3"]')).boundingBox();
  await p.mouse.move(g1.x + g1.width / 2, g1.y + g1.height / 2); await p.mouse.down(); await p.mouse.move(g3.x + g3.width / 2, g3.y + g3.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(200);
  ok((await p.$$('#lo-dlg [data-carte="2"] .lo-ep[data-s="fini"]')).length === 3 && await p.$eval('#lo-dlg [name=pstatut-2]:checked', (e) => e.value) === 'Vu', 'Glisser sur les épisodes : tous cochés, la saison passe à Vu toute seule');
  await p.click('#lo-dlg [data-carte="2"] .lo-ep[data-ep="2"]'); await p.waitForTimeout(150);
  ok(await p.$eval('#lo-dlg [name=pstatut-2]:checked', (e) => e.value) === 'En cours', 'Un épisode décoché : la saison repasse En cours');
  await ouvrir(1);
  ok((await p.$$('#lo-dlg [data-carte="1"] .lo-ep')).length === 4, 'Saison 1 : 4 épisodes');
  await p.fill('#lo-dlg [data-carte="1"] [name=ptitre]', 'Premier arc'); await p.click('#lo-dlg [data-carte="1"] [data-ep="1"]'); await p.click('#lo-dlg [data-carte="1"] [data-ep="2"]');
  await p.fill('#lo-dlg [data-carte="1"] [name=pdebut]', '2026-01-02'); await p.fill('#lo-dlg [data-carte="1"] [name=pfin]', '2026-01-10');
  ok(await p.$eval('#lo-dlg [data-carte="1"] [name=pstatut-1]:checked', (e) => e.value) === 'Vu', 'Date de fin de saison : Vu tout seul');
  ok(await p.$eval('#lo-dlg [data-carte="1"] [name=pdebut]', (e) => e.value) === '2026-01-02' && await p.$eval('#lo-dlg [data-carte="1"] [name=pfin]', (e) => e.value) === '2026-01-10', 'Les deux dates restent affichées');
  ok(await p.$eval('#lo-dlg [name=statut]:checked', (e) => e.value) === 'En cours' && await p.$eval('#lo-dlg [name=debut]', (e) => e.value) === '2026-01-02', 'Titre : En cours tant que tout n’est pas vu, début = celui de la saison 1');
  await ouvrir(2); await p.click('#lo-dlg [data-carte="2"] .gr-puce:has(input[name=pstatut-2][value="Vu"])');
  ok(await p.$eval('#lo-dlg [name=statut]:checked', (e) => e.value) === 'Vu' && await p.$eval('#lo-dlg [name=fin]', (e) => e.value) !== '', 'Toutes les saisons vues : le titre passe à Vu avec sa date de fin');
  await p.click('#lo-dlg [data-carte="2"] .gr-puce:has(input[name=pstatut-2][value="À voir"])');
  ok(await p.$eval('#lo-dlg [name=statut]:checked', (e) => e.value) === 'En cours' && await p.$eval('#lo-dlg [name=fin]', (e) => e.value) === '', 'Une saison repasse à voir : le titre redevient En cours');
  ok(await p.$eval('#lo-dlg [data-carte="2"] [name=pstatut-2]:checked', (e) => e.value) === 'À voir' && await p.$eval('#lo-dlg [data-carte="2"] [name=pfin]', (e) => e.value) === '', 'Saison 2 indépendante : À voir, sans date');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  const nova = (await tous(p)).find((x) => x.titre === 'Nova');
  ok(nova.saisons.length === 2 && nova.saisons[0].statut === 'Vu' && nova.saisons[0].fin === '2026-01-10' && nova.saisons[0].vus.join() === '1,2' && nova.saisons[1].statut === 'À voir' && nova.saisons[1].eps === 3, 'Saisons enregistrées, chacune avec son statut et ses dates');
  ok(nova.saisons[0].titre === 'Premier arc', 'Titre d’une saison enregistré');
  ok(nova.saison === 1 && nova.episode === 3, 'Prochain épisode à voir : S1 · É3');
  await p.locator('.lo-carte', { hasText: 'Nova' }).locator('[data-episode]').click(); await p.waitForTimeout(300);
  const nova2 = (await tous(p)).find((x) => x.titre === 'Nova');
  ok(nova2.saisons[0].vus.join() === '1,2,3' && nova2.episode === 4, '+1 ép. : coche l’épisode suivant de la saison');
  // volumes d'un film (titre fictif)
  await p.goto(ADRESSE + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  await p.fill('#lo-dlg [name=titre]', 'Saga fictive');
  for (let i = 0; i < 2; i++) await p.click('#lo-dlg [data-partie-plus]');   // le volume 1 existe déjà
  ok((await p.$$('#lo-dlg [data-carte]')).length === 3 && await p.$eval('#lo-dlg form', (f) => f.classList.contains('lo-decoupe')), 'Film : 3 encadrés de volumes, statut du titre masqué');
  await ouvrir(2); await p.fill('#lo-dlg [data-carte="2"] [name=ptitre]', 'Deuxième film'); await p.fill('#lo-dlg [data-carte="2"] [name=pfin]', '2026-03-03');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  const saga = (await tous(p)).find((x) => x.titre === 'Saga fictive');
  ok(saga.volumes === 3 && saga.parties['2'].statut === 'Vu' && saga.parties['2'].fin === '2026-03-03' && saga.parties['2'].titre === 'Deuxième film', 'Volume 2 : titre, Vu avec sa date, indépendant des autres');
  // Anime Test : saisons reprises (S3 · É7 = 2 saisons vues + 6 épisodes)
  const rz2 = (await tous(p)).find((x) => x.titre === 'Anime Test');
  ok(rz2.saisons.length === 3 && rz2.saisons[0].statut === 'Vu' && rz2.saisons[2].statut === 'En cours' && rz2.saisons[2].vus.length === 6, 'Anime Test : saisons et épisodes mis à jour');
  const aujourdhuiIso = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
  // nombre de pages : dans la fiche quel que soit le statut ; « pages lues » seulement en cours
  await p.goto(ADRESSE + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('#lo-ajouter', { state: 'attached' });
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]'); await p.fill('#lo-dlg [name=titre]', 'Livre à pages');
  ok(await p.isVisible('#lo-dlg [name=pagesTotales]') && !(await p.isVisible('#lo-dlg [name=pagesLues]')), 'Livre à lire : nombre de pages visible, pas « pages lues »');
  await p.fill('#lo-dlg [name=pagesTotales]', '320'); await p.waitForTimeout(700);
  ok((await tous(p)).find((x) => x.titre === 'Livre à pages')?.pagesTotales === 320, 'Livre : nombre de pages enregistré');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#lo-dlg[open]'));
  // saga : dans la bibliothèque, chaque livre est séparé, rangé selon son propre statut ; un toucher ouvre la fiche générale
  await p.evaluate(async () => { const { enregistrerObjet } = await import('./garde-robe/donnees.js');
    await enregistrerObjet({ id: 'livre-saga-test', nature: 'livre', titre: 'Saga Test', statut: 'En cours', cree: 1, modifie: Date.now(), volumes: 3, parties: { 1: { statut: 'Lu', titre: 'Premier tome', fin: '2026-02-01', pages: 400 }, 2: { statut: 'En cours', debut: '2026-03-01' }, 3: { statut: 'À lire' } } }); });
  await p.click('[data-vue-livres="etagere"]'); await p.waitForSelector('.lo-bibliotheque'); await p.reload(); await p.waitForSelector('.lo-bibliotheque');
  const rayons = await p.$$eval('.lo-rayon', (l) => l.map((r) => r.querySelector('h2 span').textContent + ':' + [...r.querySelectorAll('[data-ouvrir="livre-saga-test"]')].map((x) => x.getAttribute('aria-label')).join('/')));
  ok(['En cours:Saga Test 2', 'À lire:Saga Test 3', 'Lu:Premier tome, Saga Test 1'].every((x) => rayons.includes(x)), 'Bibliothèque : une saga montrée livre par livre, chacun dans son rayon (' + rayons.join(' | ') + ')');
  await p.evaluate(async () => { const { enregistrerObjet } = await import('./garde-robe/donnees.js'); await enregistrerObjet({ id: 'livre-emprunt-test', nature: 'livre', titre: 'Ancien emprunt', statut: 'Lu', origine: 'Emprunté', cree: 2, modifie: Date.now() }); });
  await p.reload(); await p.waitForSelector('.lo-plat');
  ok(await p.$eval('.lo-plat', (e) => e.innerText.trim() === 'Ancien emprunt' && e.style.getPropertyValue('--e') === '14px'), 'Ancien « Emprunté » : rangé comme non possédé ; sans pages, épaisseur de 100 pages');
  await p.click('.lo-plat'); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$$eval('#lo-dlg [name=origine]', (l) => l.map((x) => x.value + (x.checked ? '*' : '')).join()) === 'Bibliothèque,Non possédé*' && await p.isVisible('#lo-dlg [name=rendreLe]'), 'Possédé : deux choix, et la date de rendu pour un livre non possédé');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#lo-dlg[open]'));
  await p.click('.lo-dos:has-text("Premier tome")'); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.inputValue('#lo-dlg [name=titre]') === 'Saga Test' && (await p.$$('#lo-dlg [data-carte]')).length === 3, 'Bibliothèque : toucher un livre de la saga ouvre la fiche générale');
  ok(!(await p.isVisible('#lo-dlg [name=pagesTotales]')), 'Saga : pas de nombre de pages global');
  await p.click('#lo-dlg [data-ouvrir-partie="3"]'); await p.fill('#lo-dlg [data-carte="3"] [name=ppages]', '250'); await p.waitForTimeout(700);
  ok((await tous(p)).find((x) => x.id === 'livre-saga-test').parties[3].pages === 250, 'Saga : nombre de pages par livre');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#lo-dlg[open]'));
  await p.evaluate(() => localStorage.setItem('livres-vue', 'liste'));
  // nouveau genre de film : par le bouton « + » et par la touche Entrée ; il est ensuite proposé partout
  await p.goto(ADRESSE + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('#lo-ajouter', { state: 'attached' });
  for (const [titre, nom, touche] of [['Film genre un', 'Western', false], ['Film genre deux', 'Comédie musicale', true]]) {
    await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]'); await p.fill('#lo-dlg [name=titre]', titre);
    const zg = '#lo-dlg fieldset:has(> legend:text-is("Genre"))'; await p.fill(`${zg} .lo-cherche`, nom);
    if (touche) await p.press(`${zg} .lo-cherche`, 'Enter'); else await p.tap(`${zg} [data-creer]`);
    await p.waitForTimeout(700);
    ok((await tous(p)).find((x) => x.titre === titre)?.genre === nom, `Nouveau genre ajouté ${touche ? 'avec Entrée' : 'avec le bouton +'} : ${nom}`);
    await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#lo-dlg[open]')); await p.waitForTimeout(200);
  }
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  ok((await p.$$eval('#lo-dlg [name=genre]', (l) => l.map((x) => x.value))).includes('Western'), 'Nouveau genre : proposé pour les titres suivants');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#lo-dlg[open]'));
  // Webtoons : titre, auteur, statut, dates, note, avis — ni pages, ni volumes, ni épisodes
  await p.goto(ADRESSE + '#/cinematheque/webtoons'); await p.reload(); await p.waitForSelector('#lo-ajouter', { state: 'attached' });
  await p.click('#lo-ajouter, [data-ajouter]'); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg .lo-pages', (e) => getComputedStyle(e).display) === 'none' && await p.$eval('#lo-dlg .lo-grilles', (e) => getComputedStyle(e).display) === 'none', 'Webtoon : pas de pages, de volumes ni d’épisodes');
  await p.fill('#lo-dlg [name=titre]', 'Tower of Test'); await p.fill('#lo-dlg [name=auteur]', 'Auteur Un');
  await p.click('#lo-dlg .gr-puce:has(input[name=statut][value="Lu"])');
  await p.fill('#lo-dlg [name=debut]', '2026-01-05'); await p.fill('#lo-dlg [name=fin]', '2026-02-10'); await p.fill('#lo-dlg [name=dernierEp]', '12');
  await p.click('#lo-dlg .lo-etoiles label:nth-child(4)'); await p.fill('#lo-dlg [name=avis]', 'Super');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  const wt = (await tous(p)).find((x) => x.titre === 'Tower of Test');
  ok(wt && wt.nature === 'webtoon' && wt.auteur === 'Auteur Un' && wt.statut === 'Lu' && wt.debut === '2026-01-05' && wt.fin === '2026-02-10' && wt.note === 4 && wt.avis === 'Super' && wt.episode === 12 && !wt.volumes && !wt.saisons, 'Webtoon enregistré : auteur, début, fin, note, avis');
  ok((await p.$eval('.lo-carte', (e) => e.innerText)).includes('Tower of Test'), 'Onglet Webtoons : la carte apparaît');
  // pochette : une image choisie remplace l'icône
  await p.click('.lo-carte:has-text("Tower of Test") [data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await p.setInputFiles('#lo-fichier', { name: 'pochette.png', mimeType: 'image/png', buffer: png }); await p.waitForSelector('#lo-apercu img');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(500);
  const wt2 = (await tous(p)).find((x) => x.titre === 'Tower of Test');
  ok(wt2.photoMaj > 0 && await p.$('.lo-carte [data-couv] img') !== null, 'Webtoon : la pochette remplace l’icône sur la carte');
  // webtoon en cours : « 1 ép. » avance le dernier épisode lu
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  await p.fill('#lo-dlg [name=titre]', 'Suite en cours'); await p.click('#lo-dlg .gr-puce:has(input[name=statut][value="En cours"])'); await p.fill('#lo-dlg [name=dernierEp]', '3');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  await p.click('[data-filtre="En cours"]'); await p.click('.lo-carte:has-text("Suite en cours") [data-webtoon-ep]'); await p.waitForTimeout(300);
  const suite = (await tous(p)).find((x) => x.titre === 'Suite en cours');
  ok(suite.episode === 4 && suite.dernierLu === aujourdhuiIso && (await p.$eval('.lo-carte', (e) => e.innerText)).includes('Ép. 4'), 'Webtoon en cours : « 1 ép. » passe de 3 à 4, avec la date du jour');
  // plus de bouton Enregistrer : tout se garde tout seul, « Annuler » remet comme à l'ouverture
  await p.$eval('#lo-ajouter', (e) => e.click()); await p.waitForSelector('#lo-dlg[open]');
  ok(!(await p.$('#lo-dlg button[type=submit]')) && await p.$('#lo-dlg #lo-annuler'), 'Fiche : pas de bouton Enregistrer, un bouton Annuler');
  await p.fill('#lo-dlg [name=titre]', 'Brouillon'); await p.waitForTimeout(800);
  ok((await tous(p)).some((x) => x.titre === 'Brouillon' && !x.supprime), 'Fiche : enregistrée toute seule pendant la saisie');
  await p.click('#lo-dlg #lo-annuler'); await p.waitForTimeout(400);
  ok(!(await tous(p)).some((x) => x.titre === 'Brouillon' && !x.supprime), 'Annuler une nouvelle fiche : elle disparaît');
  await p.goto(ADRESSE + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.locator('.lo-carte [data-ouvrir]').first().click(); await p.waitForSelector('#lo-dlg[open]');
  const titreOuvert = await p.$eval('#lo-titre-dlg', (e) => e.innerText);
  await p.fill('#lo-dlg [name=titre]', 'texte à annuler'); await p.waitForTimeout(800);
  await p.click('#lo-dlg #lo-annuler'); await p.waitForTimeout(400);
  ok((await tous(p)).some((x) => x.titre === titreOuvert) && !(await tous(p)).some((x) => x.titre === 'texte à annuler'), 'Annuler une fiche existante : retour à son état d’ouverture');
  const cm = await p.evaluate(async () => { const m = await import('./loisir/collection.js'), g = m.GENRES.films;
    const f = m.finisParMois([{ statut: 'Vu', fin: '2026-03-02' }, { statut: 'Vu', fin: '2026-03-20' }, { statut: 'Vu', fin: '2026-01-05' }, { statut: 'À voir', fin: '2026-03-09' }], g, '2026-03', 4);
    return { f: f.map((x) => x.mois + ':' + x.nb).join(','), h0: m.auHasard(['a', 'b', 'c'], 0), h1: m.auHasard(['a', 'b', 'c'], 0.999), vide: m.auHasard([]) }; });
  ok(cm.f === '2025-12:0,2026-01:1,2026-02:0,2026-03:2', 'Titres finis par mois (' + cm.f + ')');
  ok(cm.h0 === 'a' && cm.h1 === 'c' && cm.vide === null, 'Tirage au sort : bornes et liste vide');
  const sc = await p.evaluate(async () => { const m = await import('/loisir/collection.js'); const a = m.saisonComplete({ eps: 2, vus: [1, 2], statut: 'En cours', debut: '2026-12-01' }, 'Vu', '2026-12-18'), b = m.saisonComplete({ eps: 3, vus: [1, 2], statut: 'En cours' }, 'Vu', '2026-12-18'), c = m.saisonComplete({ eps: 2, vus: [1, 2], statut: 'Abandonné' }, 'Vu', '2026-12-18'); return [a.statut, a.fin, b.statut, c.statut]; });
  ok(sc[0] === 'Vu' && sc[1] === '2026-12-18' && sc[2] === 'En cours' && sc[3] === 'Abandonné', 'Série : tous les épisodes vus = saison vue automatiquement (sauf abandonnée)');
  const ng = await p.evaluate(async () => { const m = await import('/loisir/collection.js'); return [m.noteGlobale({ saisons: [{ eps: 10, note: 4 }, { eps: 30, note: 2 }] }), m.noteGlobale({ saisons: [{ eps: 10, note: 5 }, { eps: 10 }] }), m.noteGlobale({ note: 3 })]; });
  ok(ng[0] === 2.5 && ng[1] === 5 && ng[2] === 3, 'Note globale : moyenne pondérée par le nombre d’épisodes (' + ng.join(' | ') + ')');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
