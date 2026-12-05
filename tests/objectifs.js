// Tests de la sphère Objectifs. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/objectifs.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});
const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(ADRESSE + '#/objectifs/objectifs'); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.reload(); await p.waitForSelector('[data-ajouter]');
  ok(true, 'Objectifs : écran vide avec « Mon premier objectif »');

  // SMART obligatoire : Enregistrer grisé tant que les cinq parties ne sont pas remplies
  await p.click('[data-ajouter]'); await p.waitForSelector('#ob-dlg-smart[open]');
  const grise = () => p.$eval('#ob-enregistrer', (e) => e.disabled);
  ok(await grise(), 'SMART : Enregistrer grisé au départ');
  await p.fill('[name=intitule]', 'Lire 12 livres'); await p.fill('[name=specifique]', 'Lire des romans en anglais');
  await p.fill('[name=cible]', '12'); await p.fill('[name=unite]', 'livres');
  ok(await grise() && await p.$('[data-lettre="S"][data-ok]') && await p.$('[data-lettre="M"][data-ok]') && !(await p.$('[data-lettre="A"][data-ok]')), 'SMART : S et M s’allument, toujours grisé sans A, R, T');
  await p.fill('[name=atteignable]', '20 pages chaque soir'); await p.fill('[name=realiste]', 'Progresser en anglais');
  await p.fill('[name=echeance]', jour(-1));
  ok(await grise(), 'SMART : une date limite avant le début est refusée');
  await p.fill('[name=debut]', jour(-50)); await p.fill('[name=echeance]', jour(50));
  ok(!(await grise()), 'SMART : les cinq remplies, Enregistrer possible');
  await p.click('#ob-enregistrer'); await p.waitForSelector('.ob-carte');
  let o = (await tous(p)).find((x) => x.nature === 'objectif');
  ok(o && o.cible === 12 && o.actuel === 0 && o.statut === 'En cours', 'Objectif enregistré');
  ok((await p.$eval('.ob-carte', (e) => e.innerText.toLowerCase())).includes('en retard'), 'À mi-chemin avec 0 : « En retard »');

  // noter où j'en suis : 7 sur 12 à mi-chemin = en avance
  await p.click('.ob-carte'); await p.waitForSelector('#ob-dlg-objectif[open]');
  ok((await p.$eval('.ob-rythme', (e) => e.textContent)).includes('par jour'), 'Rythme à tenir par jour');
  await p.fill('#ob-dlg-objectif [name=valeur]', '7'); await p.click('#ob-noter'); await p.waitForTimeout(400);
  ok((await p.$eval('.ob-carte', (e) => e.innerText.toLowerCase())).includes('en avance'), 'Après avoir noté 7 : « En avance »');
  await p.click('.ob-carte'); await p.waitForSelector('#ob-dlg-objectif[open] .ob-historique li');
  await p.fill('#ob-dlg-objectif [name=valeur]', '12'); await p.click('#ob-noter'); await p.waitForTimeout(400);
  o = (await tous(p)).find((x) => x.nature === 'objectif');
  ok(o.statut === 'Atteint' && o.historique.length === 1 && o.historique[0].valeur === 12, 'Cible atteinte : statut Atteint (une valeur par jour dans l’historique)');
  ok((await p.$eval('.ob-liste', (e) => e.innerText)).includes('Terminés'), 'Atteint : rangé dans « Terminés »');

  // objectif qui descend (de 70 à 60)
  await p.click('#ob-ajouter'); await p.waitForSelector('#ob-dlg-smart[open]');
  await p.fill('[name=intitule]', 'Temps d’écran'); await p.fill('[name=specifique]', 'Moins de téléphone');
  await p.fill('[name=depart]', '5'); await p.fill('[name=cible]', '2'); await p.fill('[name=unite]', 'h par jour');
  await p.fill('[name=atteignable]', 'Minuteur'); await p.fill('[name=realiste]', 'Plus de temps pour moi');
  await p.fill('[name=echeance]', jour(30)); await p.click('#ob-enregistrer'); await p.waitForTimeout(400);
  const carte = await p.$('.ob-carte[data-etat]:not([data-etat="Atteint"])');
  await carte.click(); await p.waitForSelector('#ob-dlg-objectif[open]');
  await p.fill('#ob-dlg-objectif [name=valeur]', '4'); await p.click('#ob-noter'); await p.waitForTimeout(400);
  const descend = (await tous(p)).find((x) => x.intitule === 'Temps d’écran');
  ok(descend.actuel === 4 && descend.statut === 'En cours', 'Objectif qui descend : 4 h noté, pas encore atteint');
  ok((await p.$eval('#ob-resume', (e) => e.innerText)).replace(/\s+/g, ' ').toLowerCase().includes('atteints 1'), 'Tuiles : En cours, En retard, Atteints');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');

  // Suivi › Projets : temps passé par projet, un chrono à la fois
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE + '#/objectifs/suivi'); await p.reload(); await p.waitForSelector('.pj [data-ajouter]');
  ok(await p.$eval('[data-vue="projets"]', (e) => e.getAttribute('aria-pressed')) === 'true', 'Suivi : vue Projets par défaut');
  const nouveauProjet = async (nom, teinte) => {
    await p.click('#pj-ajouter'); await p.waitForSelector('#pj-dlg-projet[open]');
    await p.fill('#pj-dlg-projet [name=nom]', nom); await p.click(`#pj-dlg-projet .gr-puce:has-text("${teinte}")`);
    await p.click('#pj-dlg-projet button[type=submit]'); await p.waitForTimeout(300);
  };
  await nouveauProjet('Thèse', 'Rose doux'); await nouveauProjet('Appli', 'Jaune beurre');
  let pj = (await tous(p)).filter((x) => x.nature === 'projet');
  ok(pj.length === 2 && pj.find((x) => x.nom === 'Thèse').teinte === 'var(--rose-doux)' && await p.$$eval('.pj-carte', (c) => c.length) === 2, 'Projets : deux projets créés avec leur teinte');
  const idDe = (nom) => pj.find((x) => x.nom === nom).id;
  await p.click(`[data-chrono="${idDe('Thèse')}"]`); await p.waitForSelector(`.pj-carte[data-id="${idDe('Thèse')}"][data-actif]`);
  const t1 = await p.$eval('.pj-live', (e) => e.textContent); await p.waitForTimeout(1300);
  ok(t1 !== await p.$eval('.pj-live', (e) => e.textContent), 'Chrono : il avance chaque seconde');
  // le chrono a tourné 10 minutes, puis je lance Appli : Thèse s'arrête et garde ses 10 minutes
  await p.evaluate(async (id) => {
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
    const t = db.transaction('objets', 'readwrite'); const s = t.objectStore('objets');
    const g = await new Promise((r) => { const q = s.get(id); q.onsuccess = () => r(q.result); });
    s.put({ ...g, enCours: Date.now() - 10 * 6e4 }); await new Promise((r) => { t.oncomplete = r; }); db.close();
  }, idDe('Thèse'));
  await p.reload(); await p.waitForSelector('.pj-carte');
  await p.click(`[data-chrono="${idDe('Appli')}"]`); await p.waitForTimeout(400);
  pj = (await tous(p)).filter((x) => x.nature === 'projet');
  const these = pj.find((x) => x.nom === 'Thèse');
  ok(!these.enCours && these.sessions.length === 1 && Math.round((these.sessions[0].fin - these.sessions[0].debut) / 6e4) === 10 && pj.find((x) => x.nom === 'Appli').enCours, 'Chrono : lancer Appli arrête Thèse, qui garde 10 min');
  ok((await p.$eval('#pj-resume', (e) => e.innerText)).includes('10 min'), 'Tuiles : 10 min aujourd’hui');
  // ajouter du temps à la main, puis le retirer
  await p.click(`[data-ouvrir="${idDe('Thèse')}"]`); await p.waitForSelector('#pj-dlg-projet[open]');
  await p.fill('#pj-dlg-projet [name=minutes]', '45'); await p.click('#pj-ajout-temps'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.id === idDe('Thèse')).sessions.length === 2 && await p.$$eval('.pj-sessions li', (l) => l.length) === 2, 'Ajouter du temps : 45 min notées');
  await p.click('#pj-dlg-projet [data-retirer-session]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.id === idDe('Thèse')).sessions.length === 1, 'Retirer une session');
  await p.click('#pj-dlg-projet [data-fermer]');
  // archiver Appli : son chrono s'arrête, elle passe dans « Archivés »
  await p.click(`[data-ouvrir="${idDe('Appli')}"]`); await p.waitForSelector('#pj-dlg-projet[open]'); await p.click('#pj-archiver'); await p.waitForTimeout(300);
  const appli = (await tous(p)).find((x) => x.id === idDe('Appli'));
  ok(appli.archive && !appli.enCours && await p.$('.pj-archives') && await p.$$eval('.pj-carte', (c) => c.length) === 1, 'Archiver : chrono arrêté, rangé dans Archivés');
  // calcul : une session à cheval sur minuit compte pour chaque jour
  ok(await p.evaluate(async () => {
    const m = await import('./objectifs/projets.js');
    const d = new Date('2026-03-02T23:30:00').getTime();
    const pr = { sessions: [{ debut: d, fin: d + 60 * 6e4 }] };
    return m.tempsDuJour(pr, '2026-03-02') === 30 * 6e4 && m.tempsDuJour(pr, '2026-03-03') === 30 * 6e4 && m.lundi('2026-03-08') === '2026-03-02' && m.duree(65 * 6e4) === '1 h 05';
  }), 'Calcul : minuit partagé, semaine du lundi, « 1 h 05 »');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Projets : pas de débordement');

  // Grille de la vie : date de naissance saisie dans l'appli (date fictive de test) ; la vue choisie est gardée
  await p.click('[data-vue="vie"]'); await p.reload(); await p.waitForSelector('#vie-depart');
  ok(true, 'Grille : demande la date de naissance');
  await p.fill('#vie-depart [name=naissance]', '2000-01-01'); await p.click('#vie-depart button[type=submit]');
  await p.waitForSelector('.vie-grille i');
  ok(await p.$$eval('.vie-grille i', (c) => c.length) === 80 * 52, 'Grille : 80 lignes de 52 semaines');
  ok(await p.$eval('.vie-grille i', (e) => e.getBoundingClientRect().width >= 4 && getComputedStyle(e.parentNode).display === 'grid'), 'Grille : mise en forme appliquée (cases visibles)');
  const vecues = await p.$$eval('.vie-grille i[data-e="vecue"]', (c) => c.length);
  ok(vecues > 26 * 52 && vecues < 28 * 52 && await p.$('.vie-grille i[data-e="maintenant"]'), `Grille : semaines vécues (${vecues}) et semaine en cours`);
  // colorier : type École, première puis dernière semaine
  await p.click('[data-type="t0"]');
  await p.click('.vie-grille i[data-d="2006-09-03"]'); await p.waitForSelector('.vie-grille i[data-premier]');
  await p.click('.vie-grille i[data-d="2011-06-25"]'); await p.waitForTimeout(300);
  let g = (await tous(p)).find((x) => x.id === 'vie-grille');
  ok(g && g.periodes.length === 1 && g.periodes[0].type === 't0' && g.periodes[0].debut === '2006-09-03', 'Grille : période École enregistrée');
  ok(await p.$eval('.vie-grille i[data-d="2008-01-01"]', (e) => e.style.getPropertyValue('--c') !== ''), 'Grille : les semaines de la période sont coloriées');
  ok((await p.$eval('[data-type="t0"]', (e) => e.textContent)).includes('ans'), 'Grille : temps passé affiché sur la puce');
  // effacer une année au milieu : la période est coupée en deux
  await p.click('[data-type="effacer"]');
  await p.click('.vie-grille i[data-d="2008-01-01"]'); await p.click('.vie-grille i[data-d="2008-12-23"]'); await p.waitForTimeout(300);
  g = (await tous(p)).find((x) => x.id === 'vie-grille');
  ok(g.periodes.length === 2 && await p.$eval('.vie-grille i[data-d="2008-06-03"]', (e) => !e.style.getPropertyValue('--c')), 'Grille : effacer coupe la période');
  // évènement important
  await p.click('[data-type="evenement"]'); await p.click('.vie-grille i[data-d="2018-01-01"]'); await p.waitForSelector('#vie-dlg-evenement[open]');
  await p.fill('#vie-dlg-evenement [name=nom]', 'Permis'); await p.fill('#vie-dlg-evenement [name=date]', '2018-01-04');
  await p.click('#vie-dlg-evenement button[type=submit]'); await p.waitForTimeout(300);
  g = (await tous(p)).find((x) => x.id === 'vie-grille');
  ok(g.evenements.length === 1 && g.evenements[0].nom === 'Permis' && await p.$('.vie-grille i[data-d="2018-01-01"][data-ev]'), 'Évènement : enregistré et épinglé sur sa semaine');
  ok((await p.$eval('.vie-evenements', (e) => e.innerText)).includes('18 ans'), 'Évènement : listé avec l’âge');
  // réglages : renommer un type et passer à 90 ans
  await p.click('#vie-reglages'); await p.waitForSelector('#vie-dlg-reglages[open]');
  await p.fill('#vie-dlg-reglages [name=annees]', '90'); await p.fill('#vie-dlg-reglages .vie-edit-type[data-id="t0"] .bt-edit-nom', 'Collège');
  await p.click('#vie-dlg-reglages button[type=submit]'); await p.waitForTimeout(300);
  ok(await p.$$eval('.vie-grille i', (c) => c.length) === 90 * 52 && (await p.$eval('[data-type="t0"]', (e) => e.textContent)).includes('Collège'), 'Réglages : 90 ans et type renommé');
  // Fenêtre « Ajouter » : cours du 1er sept. au 7 juillet, lundi à jeudi, pendant 3 ans
  await p.click('#vie-ajouter'); await p.waitForSelector('#vie-dlg-ajout[open]');
  await p.click('#vie-dlg-ajout .gr-puce:has(input[value="t1"])');
  await p.fill('#vie-dlg-ajout [name=du]', '2019-09-01'); await p.fill('#vie-dlg-ajout [name=au]', '2020-07-07');
  for (const j of ['5', '6', '0']) await p.click(`#vie-dlg-ajout .gr-puce:has(input[name=jours][value="${j}"])`);
  await p.fill('#vie-dlg-ajout [name=fois]', '3'); await p.click('#vie-dlg-ajout button[type=submit]'); await p.waitForTimeout(400);
  g = (await tous(p)).find((x) => x.id === 'vie-grille');
  const cours = g.periodes.filter((x) => x.type === 't1');
  ok(cours.length === 3 && cours.map((x) => x.debut).sort().join() === '2019-09-01,2020-09-01,2021-09-01' && cours[0].jours.join() === '1,2,3,4', 'Ajouter : 3 années de cours, lundi à jeudi');
  ok(await p.$eval('.vie-grille i[data-d="2021-10-08"]', (e) => e.style.getPropertyValue('--c') !== ''), 'Ajouter : les semaines de cours sont coloriées');
  if (await p.$('[data-type][aria-pressed="true"]')) await p.click('[data-type][aria-pressed="true"]');   // aucun type choisi : toucher montre le détail
  await p.click('.vie-grille i[data-d="2021-10-08"]');
  ok((await p.$eval('#vie-etat', (e) => e.textContent)).includes('4 j'), 'Toucher une semaine : 4 jours de cours (le week-end ne compte pas)');
  // Fenêtre « Ajouter » : un évènement
  await p.click('#vie-ajouter'); await p.waitForSelector('#vie-dlg-ajout[open]');
  await p.click('#vie-dlg-ajout .gr-puce:has(input[value="evenement"])'); await p.fill('#vie-dlg-ajout [name=nom]', 'Bac'); await p.fill('#vie-dlg-ajout [name=date]', '2018-07-05');
  await p.click('#vie-dlg-ajout button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((x) => x.id === 'vie-grille').evenements.some((x) => x.nom === 'Bac'), 'Ajouter : évènement par la fenêtre');
  // Lignes = années civiles : née un 15 juin, la première ligne commence à sa semaine (décalée vers la droite)
  await p.click('#vie-reglages'); await p.waitForSelector('#vie-dlg-reglages[open]');
  await p.fill('#vie-dlg-reglages [name=naissance]', '2000-06-15'); await p.click('#vie-dlg-reglages button[type=submit]'); await p.waitForTimeout(500);
  const premiere = await p.$eval('.vie-ligne', (l) => [l.querySelectorAll('span').length, l.querySelector('i').dataset.d]);
  ok(premiere[0] === 23 && premiere[1] === '2000-06-10' && await p.$$eval('.vie-grille i', (c) => c.length) === 90 * 52 && await p.$('.vie-grille i[data-d="2001-01-01"]'), 'Grille : une ligne par année civile, première ligne décalée');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Grille : pas de débordement');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
