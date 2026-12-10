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
  const hp = (await tous(p)).find((x) => x.id === 'saga-harry-potter');
  ok(repris.length === 9 && repris.filter((x) => x.supprime).length === 2 && repris.find((x) => x.titre === 'Dune - Livre 1').pagesTotales === 853, 'Bibliothèque Obsidian reprise : 9 livres, notes et pages');
  ok(hp.volumes === 7 && hp.parties['1'].statut === 'Lu' && hp.parties['1'].note === 4 && hp.parties['4'].statut === 'Lu' && hp.parties['4'].note === 1 && hp.parties['2'].statut === 'À lire' && hp.parties['2'].titre.includes('Chambre') && hp.statut === 'En cours', 'Harry Potter : une seule fiche à 7 volumes, statuts et notes repris');
  ok((await p.locator('.lo-carte', { hasText: 'Dune' }).innerText()).includes('p. '), 'Livre en cours : pages lues / totales sur la carte');
  await p.click('[data-filtre="En cours"]'); await p.click('.lo-carte:has-text("Larousse") [data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-supprimer'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.lo-carte');
  repris = (await tous(p)).filter((x) => x.id.startsWith('livre-obsidian-'));
  ok(repris.length === 9 && repris.find((x) => x.id === 'livre-obsidian-le-grand-larousse-du-cerveau').supprime, 'Reprise faite une seule fois : un livre supprimé ne revient pas'); 
  ok((await p.$$eval('#onglets .onglet', (l) => l.map((e) => e.innerText.trim()))).join() === 'Livres,Webtoons,Films,Séries,Animés', 'Onglets : Livres, Webtoons, Films, Séries, Animés (plus de Hobbies)');
  const ajouter = async (champs, statut) => {
    await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
    for (const [k, v] of Object.entries(champs)) await p.fill(`#lo-dlg [name=${k}]`, v);
    if (statut) {   // un livre ou un film seul a un volume 1 : le statut se règle dedans
      const v = p.locator('#lo-dlg [data-carte="1"] .gr-puce', { has: p.locator(`input[value="${statut}"]`) });
      if (await v.count()) await v.first().click(); else await p.click(`#lo-dlg .gr-puce:has(input[name=statut][value="${statut}"])`);
    }
    await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  };
  await ajouter({ titre: 'Le Petit Prince', auteur: 'Saint-Exupéry' }, 'En cours');
  await ajouter({ titre: 'Dune', auteur: 'Frank Herbert' });
  let livres = (await tous(p)).filter((x) => x.nature === 'livre' && !x.id.startsWith('livre-obsidian-') && !x.id.startsWith('saga-'));
  ok(livres.length === 2 && livres.find((x) => x.titre === 'Dune').statut === 'À lire', 'Livres : ajoutés, « À lire » par défaut');
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('0 / 20'), 'Objectif de l’année : 0 / 20 au départ');
  await p.click('[data-filtre="À lire"]');
  ok(await p.$$eval('.lo-carte', (c) => c.length) === 3, 'Puces : seulement les livres à lire (Dune et les 2 de ma liste)');
  await p.click('[data-filtre="En cours"]');
  // Fini : passe à Lu avec la date du jour, puis la fiche s'ouvre pour noter
  await p.click('.lo-carte:has-text("Le Petit Prince") [data-fini]'); await p.waitForSelector('#lo-dlg[open]');
  await p.click('#lo-dlg [data-ouvrir-partie="1"]'); await p.click('#lo-dlg [data-carte="1"] .lo-etoiles label:nth-child(4)'); await p.fill('#lo-dlg [name=avis]', 'Très beau');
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
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  // reprise unique d'Obsidian et de Notion
  let films = (await tous(p)).filter((x) => x.id.startsWith('film-import-'));
  const rz = films.find((x) => x.titre === 'Re:Zéro'), inc = films.find((x) => x.titre === 'Inception');
  ok(films.length === 180 && films.filter((x) => x.statut === 'Vu').length === 48 && films.filter((x) => x.statut === 'En cours').length === 17
    && rz.type === 'Animé' && rz.saison === 3 && rz.episode === 7 && inc.type === 'Film' && inc.note === 4 && inc.fin === '2026-09-27', 'Films et séries repris : 180, statuts, notes, épisodes');
  ok(inc.genre === 'Science-fiction' && rz.genre === 'Fantastique' && films.find((x) => x.titre === '2gether').genre === 'Romance' && films.filter((x) => !x.supprime).every((x) => x.genre), 'Chaque titre a un genre');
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
  ok(films.filter((x) => x.type === 'Film').length === 18 && films.filter((x) => x.type === 'Animé').length === 8 && films.filter((x) => x.type === 'Série').length === 149, 'Films, séries et animés séparés : 18 (+ la saga Toy Story), 149, 8 (animés déjà repris corrigés)');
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
  await p.fill('#lo-dlg [name=nouvelleEtiquette]', 'Nolan'); await p.press('#lo-dlg [name=nouvelleEtiquette]', 'Enter'); await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.titre === 'Inception').etiquettes.join() === 'Nolan', 'Nouvelle étiquette ajoutée');
  const filmsEnCours = films.filter((x) => x.type === 'Film' && x.statut === 'En cours').length;
  ok((await p.$eval('#lo-resume', (e) => e.innerText)).replace(/\s+/g, ' ').includes('En cours ' + filmsEnCours) || (await p.$eval('#lo-resume', (e) => e.innerText)).includes(String(filmsEnCours)), 'Résumé : seulement les films en cours (' + filmsEnCours + ')');
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=type][value="Film"]', (e) => e.checked) && await p.$eval('#lo-dlg .lo-episodes', (e) => e.hidden), 'Nouveau dans Films : type Film, pas de saison ni d’épisode');
  ok(await p.$$eval('#lo-dlg [data-carte]', (l) => l.length) === 1, 'Un film seul a déjà son volume 1, ouvert');
  await p.click('#lo-dlg [data-carte="1"] .gr-puce:has(input[value="Vu"])'); await p.fill('#lo-dlg [data-carte="1"] [name=pfin]', '2026-11-20'); await p.dispatchEvent('#lo-dlg [data-carte="1"] [name=pfin]', 'change');
  ok(await p.$eval('#lo-dlg [name=debut]', (e) => e.value) === '2026-11-20', 'Vu sans date de début : la date de début prend celle de fin');
  ok(!(await p.$eval('#lo-dlg .lo-etiquettes .gr-puce:not(:has(input:checked))', (e) => e.offsetParent !== null).catch(() => false)), 'Étiquettes : seules celles choisies sont visibles, la liste se déplie avec Choisir');
  await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(200);
  await p.click('[data-filtre="À voir"]'); await p.click('[data-ouvrir]'); await p.waitForSelector('#lo-dlg[open]'); await p.click('#lo-supprimer'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForSelector('.lo-carte');
  films = (await tous(p)).filter((x) => x.id.startsWith('film-import-'));
  ok(films.length === 180 && films.filter((x) => x.supprime).length === 6, 'Reprise faite une seule fois : un titre supprimé ne revient pas');
  await p.goto(ADRESSE + '#/cinematheque/animes'); await p.reload(); await p.waitForSelector('.lo-carte');
  ok((await p.$$eval('#lo-liste .lo-filtres small', (l) => l.reduce((t, e) => t + Number(e.textContent), 0))) === 8, 'Onglet Animés : les 8 animés');
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.click('[data-filtre="Vu"]');
  ok((await p.locator('.lo-carte', { hasText: '2gether' }).locator('.lo-etiq').innerText()) === 'BL', 'Étiquette BL sur la carte');
  await p.locator('.lo-carte', { hasText: '2gether' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok(await p.$eval('#lo-dlg [name=fin]', (e) => e.value) === '', 'Sans date connue : champ vide, pas la date du jour');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.titre === '2gether').fin === null, 'Enregistrer sans date : pas de date inventée');
  const gdc = (await tous(p)).find((x) => x.id === 'saga-guerre-des-clans');
  ok(gdc && gdc.volumes === 42 && gdc.statut === 'Lu' && gdc.parties['1'].titre === 'Retour à l’état sauvage' && gdc.parties['1'].debut.startsWith('2016') && gdc.parties['42'].fin.startsWith('2023'), 'La Guerre des clans : 42 volumes lus, dates entre 2016 et 2023');
  // corbeille d'un volume : retirer depuis le volume ouvert, puis remettre
  await p.goto(ADRESSE + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.click('[data-filtre="En cours"]'); await p.locator('.lo-carte', { hasText: 'Harry Potter' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok(!(await p.$('#lo-dlg [data-partie-moins]')), 'Plus de corbeille sous la liste des volumes');
  await p.locator('#lo-dlg .lo-resume').nth(1).click(); await p.click('#lo-dlg [data-retirer-partie]'); await p.waitForTimeout(200);
  ok((await p.$$('#lo-dlg [data-carte]')).length === 6 && await p.$('#lo-dlg [data-remettre]'), 'Volume retiré depuis sa fiche : 6 volumes, bouton Remettre');
  await p.click('#lo-dlg [data-remettre]'); await p.waitForTimeout(200);
  ok((await p.$$('#lo-dlg [data-carte]')).length === 7 && !(await p.$('#lo-dlg [data-remettre]')), 'Volume remis à sa place : 7 volumes');
  await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(200);
  await p.goto(ADRESSE + '#/cinematheque/series'); await p.reload(); await p.waitForSelector('.lo-carte');
  // abandonner un titre
  await p.click('[data-filtre="En cours"]'); await p.locator('.lo-carte', { hasText: 'Breaking Bad' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  await p.locator('#lo-dlg .lo-resume:has(.lo-pastille[data-s="cours"])').first().click(); await p.locator('#lo-dlg .lo-encadre-ouvert .gr-puce:has(input[value="Abandonné"])').click(); await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  await p.click('[data-filtre="Abandonné"]');
  ok((await tous(p)).find((x) => x.titre === 'Breaking Bad').statut === 'Abandonné' && (await p.$eval('#lo-liste', (e) => e.innerText)).includes('Breaking Bad'), 'Catégorie Abandonné');
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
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
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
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
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
  await p.fill('#lo-dlg [name=titre]', 'Saga fictive');
  for (let i = 0; i < 2; i++) await p.click('#lo-dlg [data-partie-plus]');   // le volume 1 existe déjà
  ok((await p.$$('#lo-dlg [data-carte]')).length === 3 && await p.$eval('#lo-dlg form', (f) => f.classList.contains('lo-decoupe')), 'Film : 3 encadrés de volumes, statut du titre masqué');
  await ouvrir(2); await p.fill('#lo-dlg [data-carte="2"] [name=ptitre]', 'Deuxième film'); await p.fill('#lo-dlg [data-carte="2"] [name=pfin]', '2026-03-03');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  const saga = (await tous(p)).find((x) => x.titre === 'Saga fictive');
  ok(saga.volumes === 3 && saga.parties['2'].statut === 'Vu' && saga.parties['2'].fin === '2026-03-03' && saga.parties['2'].titre === 'Deuxième film', 'Volume 2 : titre, Vu avec sa date, indépendant des autres');
  // Re:Zéro : saisons reprises (S3 · É7 = 2 saisons vues + 6 épisodes)
  const rz2 = (await tous(p)).find((x) => x.titre === 'Re:Zéro');
  ok(rz2.saisons.length === 3 && rz2.saisons[0].statut === 'Vu' && rz2.saisons[2].statut === 'En cours' && rz2.saisons[2].vus.length === 6, 'Re:Zéro : saisons et épisodes mis à jour');
  const ts = (await tous(p)).find((x) => x.id === 'saga-toy-story');
  ok(ts.volumes === 5 && ts.type === 'Film' && ts.parties['5'].statut === 'Vu' && ts.parties['5'].note === 4 && ts.parties['5'].fin === '2026-06-25' && ts.parties['1'].statut === 'À voir' && ts.statut === 'En cours', 'Toy Story : une seule fiche à 5 volumes, le 5 vu avec sa date et sa note');
  await p.goto(ADRESSE + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('.lo-carte');
  await p.click('[data-filtre="En cours"]'); await p.locator('.lo-carte', { hasText: 'Toy Story' }).locator('[data-ouvrir]').click(); await p.waitForSelector('#lo-dlg[open]');
  ok((await p.$eval('#lo-dlg [data-carte="2"] .lo-resume b', (e) => e.textContent)) === 'Toy Story 2', 'Toy Story : titres des films remplis (encadrés fermés)');
  await ouvrir(1);
  await p.click('#lo-dlg [data-carte="1"] .lo-etoiles label:nth-child(3)');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.id === 'saga-toy-story').parties['1'].note === 3, 'Note d’un volume');
  const msp = (await tous(p)).find((x) => x.titre === 'My school president');
  ok(msp.saisons.length === 1 && msp.saisons[0].eps === 12 && msp.saisons[0].vus.length === 8 && msp.saison === 1 && msp.episode === 9, 'Drama en cours : 12 épisodes, 8 vus, prochain = É9');
  const snk = (await tous(p)).find((x) => x.titre === 'L’Attaque des Titans (SNK)');
  ok(snk.saisons[0].statut === 'Vu' && snk.saisons[1].vus.length === 7 && snk.saison === 2 && snk.episode === 8, 'Numéro continu (33) converti : S2 · É8');
  const aujourdhuiIso = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
  // Webtoons : titre, auteur, statut, dates, note, avis — ni pages, ni volumes, ni épisodes
  await p.goto(ADRESSE + '#/cinematheque/webtoons'); await p.reload(); await p.waitForSelector('#lo-ajouter');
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
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
  await p.fill('#lo-dlg [name=titre]', 'Suite en cours'); await p.click('#lo-dlg .gr-puce:has(input[name=statut][value="En cours"])'); await p.fill('#lo-dlg [name=dernierEp]', '3');
  await p.click('#lo-dlg .gr-entete [data-fermer]'); await p.waitForTimeout(300);
  await p.click('[data-filtre="En cours"]'); await p.click('.lo-carte:has-text("Suite en cours") [data-webtoon-ep]'); await p.waitForTimeout(300);
  const suite = (await tous(p)).find((x) => x.titre === 'Suite en cours');
  ok(suite.episode === 4 && suite.dernierLu === aujourdhuiIso && (await p.$eval('.lo-carte', (e) => e.innerText)).includes('Ép. 4'), 'Webtoon en cours : « 1 ép. » passe de 3 à 4, avec la date du jour');
  // plus de bouton Enregistrer : tout se garde tout seul, « Annuler » remet comme à l'ouverture
  await p.click('#lo-ajouter'); await p.waitForSelector('#lo-dlg[open]');
  ok(!(await p.$('#lo-dlg button[type=submit]')) && await p.$('#lo-dlg #lo-annuler'), 'Fiche : pas de bouton Enregistrer, un bouton Annuler');
  await p.fill('#lo-dlg [name=titre]', 'Brouillon'); await p.waitForTimeout(800);
  ok((await tous(p)).some((x) => x.titre === 'Brouillon' && !x.supprime), 'Fiche : enregistrée toute seule pendant la saisie');
  await p.click('#lo-dlg #lo-annuler'); await p.waitForTimeout(400);
  ok(!(await tous(p)).some((x) => x.titre === 'Brouillon' && !x.supprime), 'Annuler une nouvelle fiche : elle disparaît');
  await p.locator('.lo-carte [data-ouvrir]').first().click(); await p.waitForSelector('#lo-dlg[open]');
  const titreOuvert = await p.$eval('#lo-titre-dlg', (e) => e.innerText);
  await p.fill('#lo-dlg [name=avis]', 'texte à annuler'); await p.waitForTimeout(800);
  await p.click('#lo-dlg #lo-annuler'); await p.waitForTimeout(400);
  ok((await tous(p)).find((x) => x.titre === titreOuvert).avis !== 'texte à annuler', 'Annuler une fiche existante : retour à son état d’ouverture');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
