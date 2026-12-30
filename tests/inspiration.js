// Inspiration : filtre des idées, citation du jour (jeu inventé) et parcours. Lancer : node tests/inspiration.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const m = await import('./inspiration/inspiration.js');
    const idees = [{ titre: 'Peindre le salon', etiquette: 'Déco' }, { titre: 'Week-end à Lisbonne', texte: 'billets', etiquette: 'Voyage' }, { titre: 'Robe verte', etiquette: 'Tenue' }];
    const cit = [{ id: 'a', texte: 'A' }, { id: 'b', texte: 'B' }, { id: 'c', texte: 'C' }];
    return { deco: m.filtrerIdees(idees, 'Déco', '').length, mot: m.filtrerIdees(idees, '', 'billets').map((i) => i.titre).join(), tout: m.filtrerIdees(idees, '', '').length,
      vide: m.citationDuJour([], '2026-03-10'), memeJour: m.citationDuJour(cit, '2026-03-10').id === m.citationDuJour(cit, '2026-03-10').id, dansListe: ['a', 'b', 'c'].includes(m.citationDuJour(cit, '2026-03-11').id) };
  });
  ok(r.deco === 1 && r.tout === 3, 'Filtre par étiquette');
  ok(r.mot === 'Week-end à Lisbonne', 'Recherche dans le texte (' + r.mot + ')');
  ok(r.vide === null, 'Pas de citation : pas de citation du jour');
  ok(r.memeJour && r.dansListe, 'La citation du jour est stable sur la journée');
  await p.goto(ADRESSE + '#/inspiration/idees'); await p.waitForTimeout(500);
  await p.click('#in-ajouter, [data-ajouter]'); await p.fill('#in-dlg-idee input[name=titre]', 'Faire un herbier'); await p.click('#in-dlg-idee [type=submit]'); await p.waitForTimeout(400);
  ok(/herbier/.test(await p.textContent('.in-cartes')), 'L’idée créée apparaît');
  await p.goto(ADRESSE + '#/inspiration/citations'); await p.waitForTimeout(500);
  await p.click('#in-ajouter, [data-ajouter]'); await p.fill('#in-dlg-citation textarea[name=texte]', 'Vis tes rêves'); await p.click('#in-dlg-citation [type=submit]'); await p.waitForTimeout(400);
  ok((await p.$$('.in-jour')).length === 1, 'La citation du jour s’affiche');
  await p.goto(ADRESSE + '#/inspiration/idees'); await p.waitForSelector('[data-idee]');
  await p.click('[data-idee]'); await p.click('[data-transformer="courses"]'); await p.waitForTimeout(600);
  ok(/maison\/courses/.test(p.url()) && /herbier/.test(await p.textContent('.ma-liste')), 'Une idée devient un article de courses (titre repris)');
  await p.goto(ADRESSE + '#/inspiration/idees'); await p.waitForSelector('[data-idee]');
  await p.click('[data-idee]'); await p.click('[data-transformer="voyage"]'); await p.waitForTimeout(700);
  ok(/voyages/.test(p.url()) && /Faire un herbier/.test(await p.textContent('body')), 'Une idée devient un voyage (destination reprise)');
  await p.goto(ADRESSE + '#/inspiration/idees'); await p.waitForSelector('[data-idee]');
  await p.click('[data-idee]'); await p.click('[data-transformer="objectif"]'); await p.waitForTimeout(500);
  ok(await p.inputValue('#ob-dlg-smart input[name=intitule]') === 'Faire un herbier', 'Une idée ouvre un nouvel objectif avec l’intitulé repris');
  await p.evaluate(() => document.querySelector('#ob-dlg-smart')?.close());
  await p.goto(ADRESSE + '#/inspiration/idees'); await p.waitForSelector('[data-idee]'); await p.click('[data-idee]'); await p.click('[data-transformer="wishlist"]'); await p.waitForTimeout(700);
  ok(/relations\/wishlist/.test(p.url()) && /Faire un herbier/.test(await p.textContent('body')), 'Une idée arrive dans ma wishlist');
  const trous = await p.evaluate(async () => { const m = await import('./inspiration/tableaux.js'); return Array.from({ length: 12 }, (_, i) => m.largeurs(i + 1)).every((l, i) => { if (l.length !== i + 1) return false; let t = 0; for (const x of l) { t += x; if (t > 6) return false; if (t === 6) t = 0; } return t === 0; }); });
  ok(trous, 'Mosaïque sans trou de 1 à 12 éléments');
  await p.goto(ADRESSE + '#/inspiration/tableaux'); await p.waitForTimeout(500); await p.click('[data-ajouter]'); await p.fill('#in-dlg-planche [name=titre]', 'Salon rêvé'); await p.click('#in-dlg-planche [type=submit]'); await p.waitForTimeout(600);
  const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#D81B66'; x.fillRect(0, 0, 40, 40); return c.toDataURL('image/png').split(',')[1]; }), 'base64');
  await p.setInputFiles('#in-photos', [{ name: 'a.png', mimeType: 'image/png', buffer: png }, { name: 'b.png', mimeType: 'image/png', buffer: png }]); await p.waitForTimeout(700);
  await p.click('#in-couleur'); await p.click('[data-nuance="Bordeaux"]'); await p.waitForTimeout(400);
  ok((await p.$$('[data-element]')).length === 3 && (await p.$$('[data-element] img')).length === 2, 'Deux photos et une couleur dans le tableau');
  await p.click('#in-renommer'); await p.click('#in-dlg-planche-sup'); await p.waitForTimeout(500); ok((await p.$$('.in-planche')).length === 0, 'Tableau supprimé');
  await p.click('#gr-toast button'); await p.waitForTimeout(600); ok((await p.$$('.in-planche img')).length === 2, 'Annuler le ramène avec ses photos');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
