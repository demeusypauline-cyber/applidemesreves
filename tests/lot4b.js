// Tests du lot 4b : Cinémathèque (suivi), Journal (questions, mémos, export), Objectifs (priorité, report, jalons, année), Relations (budget, zoom). Données inventées.
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
(async () => {
  const b = await chromium.launch(), erreurs = [], p = await (await b.newContext(devices['Pixel 7'])).newPage(); await p.route('https://www.wikidata.org/**', (r) => r.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } }));
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(ADRESSE + '#/sante'); await p.waitForTimeout(400);
  const semer = (l) => p.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'), t = Date.now(); for (const o of l) await d.ecrireObjet({ cree: t, modifie: t, ...o }); }, l);
  const lire = (id) => p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), id);
  const aller = async (r, s) => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.goto(ADRESSE + '#/sante'); await p.goto(ADRESSE + r); await p.waitForSelector(s); await p.waitForTimeout(250); };

  // ---- Calculs
  const c = await p.evaluate(async () => {
    const s = await import('./loisir/suivi.js'), b = await import('./relations/budget.js'), t = await import('./objectifs/taches.js'), a = await import('./journal/aides.js'), v = await import('./objectifs/vie.js');
    const films = [{ nature: 'film', type: 'Film', statut: 'Vu', fin: '2026-03-01', duree: 100 }, { nature: 'film', type: 'Film', statut: 'Vu', fin: '2025-03-01' }, { nature: 'film', type: 'Série', statut: 'En cours', saisons: [{ eps: 4, statut: 'Vu', fin: '2026-02-01', vus: [1, 2, 3, 4] }, { eps: 4, statut: 'En cours', vus: [1] }] }];
    const an = { jour: 10, mois: 12 }, T = { id: 't', type: 'simple', cible: 1, periode: 'jour', journal: [] };
    const g = { naissance: '2000-02-29', annees: 80, types: [], evenements: [{ date: '2028-02-29', nom: 'Fête' }], periodes: [{ type: 'x', debut: '2028-02-29', fin: '2028-02-29' }] }, l = v.joursDeLAnnee(g, 2028);
    let trous = 0; for (let d = new Date('2027-01-01T12:00:00'); d.getFullYear() < 2030; d.setDate(d.getDate() + 1)) { const i = d.toISOString().slice(0, 10), [x, y] = v.caseDe(g.naissance, i); if (!(v.debutCase(g.naissance, x, y) <= i && i <= v.finCase(g.naissance, x, y))) trous++; }
    return { temps: s.tempsVu(films, '2026'), tout: s.tempsVu(films).minutes, occ: [b.occasionDe('2026-12-01', an), b.occasionDe('2026-12-24', an), b.occasionDe('2026-06-01', an), b.occasionDe('2027-01-02', { jour: 5, mois: 1 })],
      report: [t.situation(t.reporter(T, '2026-05-01'), '2026-05-01').etat, t.situation(t.reporter(T, '2026-05-01'), '2026-05-02').etat], jalons: [0, .24, .25, .5, .99, 1].map(t.jalon), semaine: a.modele('semaine', [], '2026-12-28').split('\n')[0], q: a.questionDuJour(['a', 'b'], '2026-12-28') !== a.questionDuJour(['a', 'b'], '2026-12-29'),
      fev: l[1].length === 29 && l[1][28].type === 'x' && l[1][28].ev[0] === 'Fête', total: l.flat().length, trous };
  });
  ok(c.temps.minutes === 100 + 4 * 45 && c.temps.estime && c.tout === 100 + 110 + 5 * 45, 'Temps devant l’écran : année et total exacts');
  ok(c.occ.join() === 'anniversaire,noel,autre,anniversaire', 'Occasion d’un cadeau devinée à la date');
  ok(c.report.join() === 'cache,visible', 'Tâche reportée : cachée aujourd’hui, de retour demain'); ok(c.jalons.join() === '0,0,1,2,3,4', 'Jalons : un par quart');
  ok(c.semaine === 'Ma semaine du 21 décembre au 27 décembre' && c.q, 'Bilan de semaine le lundi : la semaine d’avant ; la question change chaque jour');
  ok(c.fev && c.total === 366 && c.trous === 0, 'Ma vie : née un 29 février, aucun jour perdu');

  // ---- Cinémathèque › Suivi
  await semer([{ id: 'f1', nature: 'film', type: 'Série', titre: 'Série Test', statut: 'En cours', saison: 1, episode: 2, genre: 'Drame', saisons: [{ eps: 2, statut: 'En cours', vus: [1] }, { eps: 3, statut: 'À voir', vus: [] }] }, { id: 'f2', nature: 'film', type: 'Film', titre: 'Film attendu', statut: 'À voir', sortie: jour(1) }, { id: 'f3', nature: 'film', type: 'Film', titre: 'Film vu', statut: 'Vu', note: 4, fin: jour(0), genre: 'Comédie' }, { id: 'f4', nature: 'film', type: 'Film', titre: 'Film mieux', statut: 'Vu', note: 5, fin: jour(-400), genre: 'Drame' }, { id: 'c1', nature: 'contact', prenom: 'Camille', nom: 'Test', anniversaire: { jour: 1, mois: 6 } }]);
  await aller('#/cinematheque/suivi', '.ci-reprendre');
  await p.click('[data-suite=f1]'); await p.waitForTimeout(250); let f = await lire('f1');
  ok(f.saison === 2 && f.episode === 1 && f.saisons[0].statut === 'Vu' && f.statut === 'En cours', '« + » en fin de saison : passe à la saison suivante');
  ok((await p.innerText('.ca-dates')).includes('Film attendu') && (await p.innerText('.ca-dates')).includes('Demain'), 'Sorties : le film attendu demain');
  ok((await p.innerText('.ci .gr-tuiles')).includes('1') && (await p.$$('.ci-notes li')).length === 1, 'Année en chiffres : finis et notes');
  await p.click('.ci [data-vers]:not(:disabled)'); ok((await p.innerText('.ci-annee h2')) !== String(new Date().getFullYear()), 'Une autre année se montre');
  await aller('#/cinematheque/films', '[data-filtre=Vu]'); await p.click('[data-filtre=Vu]'); await p.click('[data-tri-note]');
  ok((await p.innerText('.lo-carte')).includes('Film mieux'), 'Tri : le mieux noté d’abord');
  await p.click('[data-ouvrir=f3]'); await p.waitForSelector('#lo-dlg[open]'); await p.fill('.lo-avec .ld-cherche input', 'Camille'); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await p.waitForSelector('[data-sans=c1]'); await p.fill('[name=duree]', '95'); await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(400); f = await lire('f3');
  ok(f.avec?.[0] === 'c1' && f.duree === 95, 'Film : vu avec, durée');

  // ---- Relations
  await semer([{ id: 'l1', nature: 'envie-liste', personne: 'c1' }, { id: 'i1', nature: 'envie-idee', liste: 'l1', titre: 'Plaid', prix: 20, statut: 'idee', genre: 'precis' }, { id: 'i2', nature: 'envie-idee', liste: 'l1', titre: 'Livre', prix: 15, statut: 'achete', offertLe: `${new Date().getFullYear()}-06-01` }]);
  await aller('#/relations/contacts', '[data-ouvrir=c1]'); await p.click('[data-ouvrir=c1]'); await p.waitForSelector('.re-budget');
  await p.fill('[data-budget=anniversaire]', '30'); await p.keyboard.press('Tab'); await p.waitForTimeout(400);
  const t = await p.innerText('.re-budget'); ok((await lire('c1')).budgets.anniversaire === 30 && (new Date().getMonth() < 5 || t.includes('15')) && t.includes('20'), 'Budget cadeaux : voulu, acheté, idées');
  ok((await p.innerText('.re-vus')).includes('Film vu'), 'Fiche : films vus ensemble');
  await semer([{ id: 'c2', nature: 'contact', prenom: 'Alex', nom: 'Test' }, { id: 'li', nature: 'lien', type: 'Parent', a: 'c2', b: 'c1' }]);
  await aller('#/relations/arbre', '.re-arbre-toile'); await p.focus('.re-arbre-defile'); await p.keyboard.press('+'); ok(await p.$eval('.re-arbre-toile', (e) => Number(e.style.zoom) > 1), 'Arbre : zoom');
  { const z = () => p.$eval('.re-arbre-toile', (e) => e.style.zoom), z0 = await z(); await p.evaluate(() => { document.querySelector('.re-arbre-toile').dataset.vieux = '1'; window.dispatchEvent(new CustomEvent('gr-synchronise')); }); await p.waitForFunction(() => !document.querySelector('.re-arbre-toile')?.dataset.vieux && document.querySelector('.re-arbre-toile')); ok(await z() === z0, 'Arbre : une synchro garde le zoom'); }

  // ---- Journal
  await aller('#/journal/pages', '#jo-question'); const q = await p.innerText('#jo-question'); await p.click('#jo-question'); await p.keyboard.type('Un café au soleil'); await p.waitForTimeout(900);
  ok((await lire('page-' + jour(0))).texte === q + '\nUn café au soleil', 'Question du jour : ajoutée, je réponds dessous');
  await p.click('#jo-questions'); await p.fill('#jo-dlg-questions textarea', 'Ma question ?'); await p.click('#jo-dlg-questions [type=submit]'); await p.waitForTimeout(300); ok(await p.innerText('#jo-question') === 'Ma question ?', 'Mes questions se changent');
  await semer([{ id: 'page-2026-01-10', nature: 'page-journal', date: '2026-01-10', texte: 'Page de janvier' }]); await aller('#/journal/pages', '#jo-exporter'); await p.click('#jo-exporter'); await p.fill('[name=de]', '2026-01-01'); await p.fill('[name=a]', '2026-01-31');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-export=texte]')]); ok(require('fs').readFileSync(await dl.path(), 'utf8').includes('Page de janvier'), 'Export d’une période en texte');
  await aller('#/journal/memos', '.jo [data-ajouter]'); await p.click('[data-ajouter]'); await p.waitForSelector('#jo-dlg-memo[open]'); await p.fill('#jo-dlg-memo [name=titre]', 'Sac'); await p.click('#jo-cases'); await p.keyboard.type('Eau'); await p.keyboard.press('Enter'); await p.keyboard.type('Clés');
  await p.check('[name=teinte][value=rose]', { force: true }); await p.fill('[name=rappel]', jour(0)); await p.click('#jo-dlg-memo [type=submit]'); await p.waitForSelector('.jo-cases');
  await p.click('.jo-cases button >> nth=1'); await p.waitForTimeout(250);
  const m = await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.nature === 'memo')); ok(m.texte === '☐ Eau\n☑ Clés' && m.teinte === 'rose', 'Mémo : couleur et cases à cocher');
  await p.goto(ADRESSE + '#/'); await p.waitForSelector('[data-raccourci=memo]'); ok(true, 'Accueil : le rappel du mémo'); await p.click('[data-raccourci=memo]'); await p.waitForSelector('[data-vu]'); await p.click('[data-vu]'); await p.waitForTimeout(250); ok(!(await lire(m.id)).rappel, 'Rappel vu : il disparaît');
  await p.fill('#jo-rapide input', 'Vite noté'); await p.keyboard.press('Enter'); await p.waitForTimeout(250); ok((await p.innerText('.jo-memos')).includes('Vite noté'), 'Mémo rapide');
  await semer([{ id: 'su', nature: 'sujet', titre: 'Les volcans', categorie: 'Science', note: '', explore: false }]); await aller('#/journal/explorer', '[data-ouvrir=su]'); await p.click('[data-ouvrir=su]'); await p.click('[data-transformer=film]'); await p.waitForTimeout(500);
  ok((await lire('su')).explore && await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).some((o) => o.nature === 'film' && o.titre === 'Les volcans')), 'À explorer : un sujet devient un film');

  // ---- Objectifs
  await semer([{ id: 'o1', nature: 'objectif', statut: 'En cours', intitule: 'Objectif test', specifique: 'a', atteignable: 'b', realiste: 'c', depart: 0, cible: 4, actuel: 0, unite: 'fois', debut: jour(-5), echeance: jour(30), historique: [] }, ...[['a', -1], ['b', 1]].map(([i, x]) => ({ id: 't' + i, nature: 'tache', objectifId: 'o1', type: 'simple', nom: 'Tâche ' + i, cible: 1, periode: 'jour', journal: [], priorite: x, alimente: true }))]);
  await aller('#/objectifs/objectifs', '#ob-jour .ob-b'); ok(await p.$eval('#ob-jour .ob-b', (e) => e.dataset.tache) === 'tb', 'Priorité haute en premier');
  const r = await (await p.$('#ob-jour .ob-b[data-tache=ta] > svg:first-child')).boundingBox(); await p.mouse.move(r.x + 40, r.y + 40); await p.mouse.down(); await p.mouse.move(r.x + 80, r.y + 42, { steps: 4 }); await p.mouse.move(r.x + 150, r.y + 42, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(400);
  ok((await lire('ta')).reporteAu === jour(1) && !(await lire('ta')).journal.length && !(await p.$('#ob-jour [data-tache=ta]')), 'Glisser une tâche : reportée à demain');
  await p.click('.gr-toast button'); await p.waitForTimeout(400); ok(!(await lire('ta')).reporteAu, 'Report annulé');
  await p.click('#ob-jour [data-tache=tb]'); await p.waitForSelector('.fete', { state: 'attached' }); ok((await lire('o1')).actuel === 1, 'Jalon franchi : la petite fête');
  await semer([{ id: 'vie-grille', nature: 'vie', naissance: '2000-02-29', annees: 80, types: [{ id: 't0', nom: 'École', teinte: 'var(--framboise)' }], periodes: [], evenements: [] }]);
  await p.evaluate(() => localStorage.setItem('reves-suivi-vue', 'vie')); await aller('#/objectifs/suivi', '#vie-annee'); await p.click('#vie-annee'); await p.waitForSelector('.vie-an'); ok((await p.$$('.vie-an i')).length >= 365, 'Mon année jour par jour'); await p.click('#vie-dlg-annee [data-fermer]');
  const [im] = await Promise.all([p.waitForEvent('download'), p.click('#vie-image')]); ok(require('fs').statSync(await im.path()).size > 5000, 'Grille de la vie en image');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement'); ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
