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
      courses: m.fusionnerCourses(['2 lait', 'Lait', 'pain', '  ', '3 Pain', 'oeufs']).join(','), poids: m.fusionnerCourses(['200 g de farine', '300g farine', "1,5 l d'eau", '3 pommes', 'pomme']).join('|') };
  });
  ok(r.poids === '500 g farine|1,5 l eau|3 pommes|pomme', 'Poids et litres additionnés (' + r.poids + ')');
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
  const cu = await p.evaluate(async () => { const c = await import('./maison/cuisine.js'), m = await import('./maison/maison.js');
    return { rang: c.rangerCourses([{ nom: 'lessive' }, { nom: '2 lait' }, { nom: 'pommes' }, { nom: 'pain', coche: true }, { nom: 'œufs' }]).map((a) => a.nom).join(), monOrdre: c.rangerCourses([{ nom: 'lessive' }, { nom: 'pommes' }], { rayons: ['Entretien'] }).map((a) => a.nom).join(),
      totalPoids: c.totalEstime([{ nom: '500 g pâtes', prix: 1.2 }]), total: c.totalEstime([{ nom: '3 lait', prix: 1.2 }, { nom: 'pain', prix: '1,10' }, { nom: 'riz', prix: 9, coche: true }, { nom: 'sel' }]), reporte: m.joursRestants({ tous: 7, derniere: '2026-03-01', reporte: '2026-03-10' }, '2026-03-09'),
      semaine: JSON.stringify(m.semaineMenage([{ tous: 7, derniere: '2026-03-10' }, { tous: 7, derniere: '2026-03-05' }, { tous: 30, derniere: '2026-03-05' }], '2026-03-11')),
      voyage: m.plantesDuVoyage([{ nom: 'a', tous: 7, dernier: '2026-03-10' }, { nom: 'b', tous: 30, dernier: '2026-03-10' }], { debut: '2026-03-12', fin: '2026-03-19' }, '2026-03-11').map((x) => x.nom).join() }; });
  ok(cu.rang === 'pommes,2 lait,œufs,lessive,pain', 'Courses rangées par rayon (' + cu.rang + ')'); ok(cu.monOrdre === 'lessive,pommes', 'Mon ordre des rayons');
  ok(cu.totalPoids === 1.2, 'Un poids compte pour un paquet (' + cu.totalPoids + ')');
  ok(cu.total === 4.7, 'Total estimé : 3 × 1,20 + 1,10 (' + cu.total + ')'); ok(cu.reporte === 1, 'Tâche reportée à demain'); ok(cu.semaine === '{"faites":1,"total":2}', 'Semaine de ménage (' + cu.semaine + ')'); ok(cu.voyage === 'a', 'Plantes à arroser avant de partir (' + cu.voyage + ')');
  await p.click('[data-article]'); await p.fill('#ma-dlg-article [name=prix]', '1,50'); await p.click('#ma-dlg-article [type=submit]'); await p.waitForTimeout(400);
  ok(/\d,\d\d/.test(await p.textContent('.ma-total')), 'Le total estimé s’affiche');
  await p.click('#ma-rayons'); await p.click('[data-monter="8"]'); await p.click('#ma-dlg-rayons [data-fermer]'); await p.waitForTimeout(300);
  await p.goto(ADRESSE + '#/maison/repas'); await p.waitForTimeout(500); await p.click('[data-vue=recettes]'); await p.waitForTimeout(300);
  await p.click('[data-ajouter]'); await p.fill('#ma-dlg-recette [name=nom]', 'Tarte inventée'); await p.fill('#ma-dlg-recette [name=ingredients]', '3 poires\nfarine'); await p.click('#ma-dlg-recette [type=submit]'); await p.waitForTimeout(400);
  await p.click('[data-panier]'); await p.waitForTimeout(400); await p.click('[data-vue=semaine]'); await p.waitForTimeout(300); await p.locator('.ma-repas-case').nth(3).click();
  await p.evaluate(() => { const s = document.querySelector('#ma-dlg-repas [name=recette]'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await p.inputValue('#ma-dlg-repas [name=nom]') === 'Tarte inventée' && /farine/.test(await p.inputValue('#ma-dlg-repas textarea')), 'La recette remplit le repas'); await p.click('#ma-dlg-repas [type=submit]'); await p.waitForTimeout(300);
  await p.goto(ADRESSE + '#/maison/courses'); await p.waitForTimeout(500); ok(/3 poires/.test(await p.textContent('.ma-liste')), 'Les ingrédients de la recette arrivent dans les courses');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
