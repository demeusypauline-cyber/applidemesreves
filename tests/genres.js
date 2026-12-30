// Genres trouvés tout seuls (Wikidata simulé, mêmes formes de réponse que le vrai) : vides remplis, déjà choisis jamais remplacés sans moi.
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (v, t) => { console.log((v ? 'OK     ' : 'ÉCHEC  ') + t); if (!v) echecs++; };
const NOMS = { T1: 'film', T2: 'série télévisée', T3: 'œuvre littéraire', T4: 'jeu vidéo', G1: 'cinéma de science-fiction', G2: 'thriller', G3: 'drame', G4: 'comédie romantique', G5: 'film policier', G6: 'autobiographie', G7: 'comédie dramatique', A1: 'Zoé Martin', A2: 'Sam Durand' };
const OEUVRES = { Q1: { n: 'Les Étoiles', t: 'T1', g: ['G2', 'G1', 'G3'] }, Q2: { n: 'Les Étoiles', t: 'T4', g: ['G4'] }, Q3: { n: 'La Brume', t: 'T1', g: ['G5'] }, Q4: { n: 'La Brume', t: 'T1', g: ['G4'] }, Q5: { n: 'Mes Années', t: 'T3', g: ['G6'], a: ['A1'] }, Q6: { n: 'Deux Villes', t: 'T2', g: ['G4', 'G3'] }, Q7: { n: 'Le Quai', t: 'T1', g: ['G5', 'G2'] }, Q8: { n: 'Le Phare', t: 'T1', g: ['G3'] } };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), erreurs = []; p.setDefaultTimeout(9000); p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (/Content Security/.test(m.text())) erreurs.push(m.text()); });
  let panne = false; const envoyes = [];
  await p.route('https://www.wikidata.org/**', (r) => {
    const q = new URL(r.request().url()).searchParams, tete = { 'access-control-allow-origin': '*' }; envoyes.push(q.get('gsrsearch') ?? ''); if (panne) return r.fulfill({ status: 429, body: '', headers: tete });
    if (q.get('action') === 'query') { const s = q.get('gsrsearch').replace(' haswbstatement:P136', '').toLowerCase(); return r.fulfill({ json: { query: { pages: Object.entries(OEUVRES).filter(([, o]) => o.n.toLowerCase().includes(s)).map(([title, o], i) => ({ title, index: i + 1, entityterms: { label: [o.n] } })) } }, headers: tete }); }
    const s = (id) => ({ rank: 'normal', mainsnak: { datavalue: { value: { id } } } }); r.fulfill({ json: { entities: Object.fromEntries(q.get('ids').split('|').map((i) => [i, OEUVRES[i] ? { claims: { P31: [s(OEUVRES[i].t)], P136: OEUVRES[i].g.map(s), P50: (OEUVRES[i].a ?? []).map(s) } } : { labels: { fr: { value: NOMS[i] } } }])) }, headers: tete });
  });
  const semer = (l) => p.evaluate(async (x) => { const d = await import('./garde-robe/donnees.js'); for (const o of x) await d.ecrireObjet({ statut: 'À voir', cree: 1, modifie: 1, ...o }); }, l), genre = (id) => p.evaluate(async (i) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === i)?.genre ?? null, id);
  await p.goto(A); await p.waitForTimeout(500);
  const connus = await p.evaluate(async () => { const g = await import('./loisir/genres.js'); return [g.genresConnus(['comédie romantique', 'drame'])[0], g.genresConnus(['littérature contemporaine'], true).length, g.genresConnus(['cinéma de science-fiction', 'thriller'])[0], g.genresConnus(['film et téléfilm d\'action'])[0], g.genresConnus(['comédie musicale']).length]; });
  ok(JSON.stringify(connus) === '["Romance",0,"Science-fiction","Action",0]', 'Le genre le plus parlant : ' + connus.join(', '));

  // ---- fiches sans genre : remplies en arrivant dans la Cinémathèque
  await semer([{ id: 'a', nature: 'film', type: 'Film', titre: 'Les étoiles' }, { id: 'b', nature: 'film', type: 'Film', titre: 'La Brume' }, { id: 'c', nature: 'livre', titre: 'Mes Années', auteur: 'Zoé Martin', statut: 'À lire' }, { id: 'd', nature: 'livre', titre: 'Mes années', auteur: 'Sam Durand', statut: 'À lire' }, { id: 'e', nature: 'film', type: 'Série', titre: 'Deux Villes saison 2' }, { id: 'f', nature: 'film', type: 'Film', titre: 'Le Quai', genre: 'Romance' }, { id: 'g', nature: 'film', type: 'Film', titre: 'Le Phare', genre: 'Comédie' }]);
  await p.goto(A + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('#gr-toast', { timeout: 25000 });
  ok(/3 genres trouvés/.test(await p.innerText('#gr-toast')), 'Message : 3 genres trouvés'); ok(await genre('a') === 'Science-fiction', 'Film : bon genre, le jeu du même nom est ignoré'); ok(await genre('b') === null, 'Deux films du même titre, genres différents : rien de deviné');
  ok(await genre('c') === 'Biographie' && await genre('d') === null, 'Livre : seulement si l’auteur est le bon'); ok(await genre('e') === 'Romance', 'Série : « saison 2 » est mis de côté'); ok(await genre('f') === 'Romance', 'Genre déjà choisi : gardé');
  const n0 = envoyes.length; await p.goto(A + '#/cinematheque/livres'); await p.waitForTimeout(2600); ok(envoyes.length === n0, 'Un titre déjà cherché ne l’est pas deux fois');

  // ---- nouvelle fiche : le genre arrive après le titre
  await p.goto(A + '#/cinematheque/films'); await p.waitForTimeout(700); await p.$eval('#contenu .gr-plus', (x) => x.click()); await p.waitForSelector('dialog[open] [name=titre]'); await p.fill('dialog[open] [name=titre]', 'Le Quai'); await p.press('dialog[open] [name=titre]', 'Tab');
  await p.waitForFunction(() => document.querySelector('dialog[open] [name=genre]:checked')?.value === 'Thriller'); ok(true, 'Nouvelle fiche : genre choisi tout seul'); await p.click('dialog[open] [data-fermer]'); await p.waitForTimeout(500);

  // ---- vérifier ceux que j'ai déjà
  await p.goto(A + '#/cinematheque/suivi'); await p.waitForSelector('[data-verifier-genres]'); await p.click('[data-verifier-genres]'); await p.waitForFunction(() => /à regarder/.test(document.querySelector('.lo-g-etat')?.textContent), null, { timeout: 25000 });
  const l = await p.$$eval('.lo-g-liste li', (x) => x.map((y) => y.innerText.replace(/\s+/g, ' '))); ok(l.length === 1 && /Le Quai Romance Thriller/.test(l[0]), 'Vérifier : seul le genre différent est montré (« Drame » seul ne contredit rien)'); ok(await genre('f') === 'Romance', 'Rien ne change sans mon toucher');
  if (process.env.S) for (const t of ['clair', 'sombre']) { await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); await p.waitForTimeout(250); await p.screenshot({ path: `${process.env.S}/nuit/genres-${t}.png` }); }
  await p.click('.lo-g-liste input[value=Thriller] >> xpath=..'); await p.waitForTimeout(400); ok(await genre('f') === 'Thriller', 'Un toucher : le nouveau genre est gardé'); await p.click('#lo-genres [data-fermer]');

  // ---- base occupée
  panne = true; await semer([{ id: 'h', nature: 'film', type: 'Film', titre: 'Le Phare', genre: null }]); await p.reload(); await p.waitForTimeout(3000); ok(await genre('h') === null && !(await p.evaluate(() => localStorage.getItem('reves-genres-cherches'))).includes('"h"'), 'Base occupée : rien d’écrit, cherché une autre fois');
  ok(envoyes.every((x) => !/Zoé|Sam|Durand/.test(x)), 'Seul le titre part'); ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | ')); await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
