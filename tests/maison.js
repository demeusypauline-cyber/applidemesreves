// Maison : calculs (jeu inventé) et parcours. Lancer : node tests/maison.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const m = await import('./maison/maison.js');
    const t = { tous: 7, derniere: '2026-03-01' };
    return { dans: m.joursRestants(t, '2026-03-05'), retard: m.joursRestants(t, '2026-03-12'), jamais: m.joursRestants({ tous: 3, debut: '2026-03-05' }, '2026-03-05'),
      plante: m.prochaine({ tous: 4, dernier: '2026-03-10' }, '2026-03-11'), libelles: [m.libelleEcart(-2), m.libelleEcart(0), m.libelleEcart(1), m.libelleEcart(5)].join('|'),
      courses: m.fusionnerCourses(['2 lait', 'Lait', 'pain', '  ', '3 Pain', 'oeufs']).join(',') };
  });
  ok(r.dans === 3, 'Tâche tous les 7 jours : réapparaît à J+7, il reste 3 jours le 5 (' + r.dans + ')');
  ok(r.retard === -4, 'Le 12 mars elle a 4 jours de retard (' + r.retard + ')');
  ok(r.jamais === 0, 'Tâche jamais faite : due le jour du début (' + r.jamais + ')');
  ok(r.plante === '2026-03-14', 'Prochain arrosage : 4 jours après le dernier (' + r.plante + ')');
  ok(r.libelles === 'En retard de 2 j|Aujourd’hui|Demain|Dans 5 j', 'Libellés d’échéance (' + r.libelles + ')');
  ok(r.courses === '3 lait,4 pain,oeufs', 'La liste de courses additionne les doublons (' + r.courses + ')');
  await p.goto(ADRESSE + '#/maison/menage'); await p.waitForTimeout(500);
  await p.click('#ma-ajouter, [data-ajouter]'); await p.fill('#ma-dlg-tache input[name=nom]', 'Aspirateur'); await p.click('#ma-dlg-tache [type=submit]'); await p.waitForTimeout(400);
  ok(/1\s*à faire/.test(await p.textContent('.hb-bilan')), 'La tâche créée est à faire aujourd’hui');
  await p.click('[data-fait]'); await p.waitForTimeout(800);
  ok(/Dans 7 j/.test(await p.textContent('.ma')), 'Cochée, elle repart dans 7 jours');
  await p.goto(ADRESSE + '#/maison/courses'); await p.waitForTimeout(500);
  await p.fill('#ma-form input[name=nom]', '2 lait'); await p.press('#ma-form input[name=nom]', 'Enter'); await p.waitForTimeout(400);
  ok(/2 lait/.test(await p.textContent('.ma-liste')), 'L’article est ajouté');
  await p.goto(ADRESSE + '#/maison/plantes'); await p.waitForTimeout(500);
  await p.click('#ma-ajouter, [data-ajouter]'); await p.fill('#ma-dlg-plante input[name=nom]', 'Monstera'); await p.click('#ma-dlg-plante [type=submit]'); await p.waitForTimeout(400);
  ok(/Dans 7 j/.test(await p.textContent('.ma')), 'Une plante neuve est arrosée aujourd’hui');
  const rp = await p.evaluate(async () => { const m = await import('./maison/maison.js'); return { lun: m.lundi('2026-03-11'), dim: m.lundi('2026-03-15'), liste: m.aAjouterAuxCourses([{ ingredients: '2 tomates\npâtes' }, { ingredients: 'Tomates\nriz' }], [{ nom: 'pâtes', coche: false }, { nom: 'riz', coche: true }]).join(',') }; });
  ok(rp.lun === '2026-03-09' && rp.dim === '2026-03-09', 'Une semaine commence le lundi (' + rp.lun + ', ' + rp.dim + ')');
  ok(rp.liste === '3 tomates,riz', 'Courses de la semaine : additionnées, sans ce qui est déjà à acheter (' + rp.liste + ')');
  await p.goto(ADRESSE + '#/maison/repas'); await p.waitForTimeout(500);
  ok(await p.locator('.ma-repas-case').count() === 14, 'Repas : 7 jours × midi et soir');
  await p.locator('.ma-repas-case').first().click(); await p.fill('#ma-dlg-repas input[name=nom]', 'Salade'); await p.fill('#ma-dlg-repas textarea', '2 tomates\nlaitue'); await p.click('#ma-dlg-repas [type=submit]'); await p.waitForTimeout(400);
  ok(/Salade/.test(await p.textContent('.ma-repas')), 'Le repas saisi apparaît dans la semaine');
  await p.click('#ma-vers-courses'); await p.waitForTimeout(400);
  await p.goto(ADRESSE + '#/maison/courses'); await p.waitForTimeout(500);
  ok(/2 tomates/.test(await p.textContent('.ma-liste')) && /laitue/.test(await p.textContent('.ma-liste')), 'Les ingrédients arrivent dans les courses');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
