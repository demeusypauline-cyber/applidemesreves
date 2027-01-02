// Livres : dans une saga, chaque tome a sa propre couverture. Titres et images inventés.
// Lancer : node tests/couvertures-tomes.js
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), erreurs = [], p = await (await b.newContext({ viewport: { width: 390, height: 850 }, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(A);
  const image = async (couleur) => ({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from((await p.evaluate((c) => { const t = document.createElement('canvas'); t.width = 60; t.height = 90; const x = t.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 60, 90); return t.toDataURL(); }, couleur)).split(',')[1], 'base64') });
  const rouge = await image('#f00'), bleu = await image('#00f'), vert = await image('#0f0');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js');
    await d.enregistrerObjet({ id: 's', nature: 'livre', titre: 'Saga inventée', statut: 'En cours', volumes: 3, parties: { 1: { statut: 'En cours', titre: 'Premier' }, 2: { statut: 'En cours', titre: 'Deuxième' }, 3: { statut: 'En cours', titre: 'Troisième' } }, cree: 1, modifie: 1 });
    await d.enregistrerObjet({ id: 'u', nature: 'livre', titre: 'Livre seul', statut: 'En cours', volumes: 1, parties: { 1: { statut: 'En cours' } }, cree: 2, modifie: 1 }); });
  const aller = async () => { await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-couverture'); await p.waitForTimeout(400); };
  const couleur = (sel) => p.evaluate(async (s) => { const i = document.querySelector(s); if (!i) return ''; await i.decode(); const t = document.createElement('canvas'); t.width = t.height = 1; const x = t.getContext('2d'); x.drawImage(i, 0, 0, 1, 1); const [r, g, b] = x.getImageData(0, 0, 1, 1).data; return r > 200 ? 'rouge' : b > 200 ? 'bleu' : g > 200 ? 'vert' : '?'; }, sel);
  const etagere = async () => { await aller(); const n = await p.$$eval('.lo-couverture', (l) => l.map((x, i) => { x.dataset.t = i; return x.querySelector('b').textContent; })), r = {}; for (let i = 0; i < n.length; i++) r[n[i]] = await couleur(`.lo-couverture[data-t="${i}"] img`); return r; };
  const ouvrir = async (id) => { await p.click(`.lo-couverture[data-ouvrir="${id}"]`); await p.waitForSelector('#lo-dlg[open]'); };
  const tome = async (n) => { await p.click(`[data-ouvrir-partie="${n}"]`); await p.waitForTimeout(150); };
  const mettre = async (f) => { await p.setInputFiles('[name=pphoto]', f); await p.waitForSelector('.lo-photo-tome img'); };
  const fermer = async () => { await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(500); };
  const fiches = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => o.nature === 'couverture' && !o.supprime).length);

  await aller(); await ouvrir('s'); ok(!(await p.isVisible('#lo-apercu')), 'Saga : plus de photo commune en haut de la fiche');
  await tome(1); await mettre(rouge); await tome(2); ok(!(await p.$('.lo-photo-tome img')), 'Le tome 2 ne reprend pas la photo du tome 1'); await mettre(bleu); await fermer();
  let r = await etagere(); ok(r.Premier === 'rouge' && r['Deuxième'] === 'bleu' && r['Troisième'] === '', 'Étagère : chaque tome a sa couverture ' + JSON.stringify(r));
  await ouvrir('s'); await tome(2); await mettre(vert); await fermer(); r = await etagere(); ok(r['Deuxième'] === 'vert' && await fiches() === 2, 'Couverture changée : l’ancienne est retirée');
  await ouvrir('s'); await tome(1); await p.click('[data-retirer-partie]'); await fermer(); r = await etagere(); ok(!('Premier' in r) && r['Deuxième'] === 'vert' && r['Troisième'] === '', 'Tome 1 retiré : les autres gardent leur couverture ' + JSON.stringify(r));
  await ouvrir('s'); await p.click('[data-remettre]'); await fermer(); r = await etagere(); ok(r.Premier === 'rouge' && r['Deuxième'] === 'vert', 'Tome 1 remis : avec sa couverture');
  await ouvrir('s'); await tome(1); await p.click('[data-retirer-photo]'); await fermer(); r = await etagere(); ok(r.Premier === '' && r['Deuxième'] === 'vert' && await fiches() === 1, 'Couverture retirée d’un seul tome');
  // livre seul, puis saga, puis de nouveau seul
  await ouvrir('u'); await p.setInputFiles('#lo-fichier', rouge); await p.waitForSelector('#lo-apercu img'); await p.click('[data-partie-plus]'); await p.waitForTimeout(150); await mettre(bleu); await tome(1); ok(await couleur('.lo-photo-tome img') === 'rouge', 'Livre seul devenu saga : sa photo va au tome 1'); await fermer();
  r = await etagere(); ok(r['Livre seul 1'] === undefined || r['Livre seul 1'] === 'rouge', 'Étagère : ' + JSON.stringify(r)); ok(Object.values(r).includes('rouge') && Object.values(r).includes('vert'), 'Les autres livres ne changent pas');
  await ouvrir('u'); await tome(1); await p.click('[data-retirer-partie]'); await p.waitForTimeout(200); ok(await p.isVisible('#lo-apercu') && await couleur('#lo-apercu img') === 'bleu', 'Il ne reste que le tome 2 : sa photo est celle de la fiche'); await tome(1); await p.click('.gr-puce:has([name="pstatut-1"][value="En cours"])'); await fermer();
  ok(Object.values(await etagere()).includes('bleu'), 'Et sur l’étagère aussi');
  // films : chaque film d'une série a sa propre affiche ; la liste montre celle du prochain film à voir (Pauline, 2 janvier 2027)
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'f', nature: 'film', type: 'Film', titre: 'Films inventés', statut: 'Vu', volumes: 2, parties: { 1: { statut: 'Vu' }, 2: { statut: 'Vu' } }, cree: 3, modifie: 1 }); });
  const films = async () => { await p.goto(A + '#/cinematheque/films'); await p.reload(); await p.waitForSelector('[data-ouvrir="f"]'); await p.waitForTimeout(400); };
  await films(); await p.click('[data-ouvrir="f"]'); await p.waitForSelector('#lo-dlg[open]'); ok(!(await p.isVisible('#lo-apercu')), 'Série de films : plus de photo commune');
  await tome(1); await mettre(rouge); await tome(2); ok(!(await p.$('.lo-photo-tome img')), 'Le film 2 ne reprend pas l’affiche du film 1'); await mettre(bleu); await fermer(); await films();
  ok(await couleur('[data-ouvrir="f"] .lo-icone img') === 'rouge', 'Liste : tout est vu, l’affiche du premier');
  await p.click('[data-ouvrir="f"]'); await tome(2); ok(await couleur('.lo-photo-tome img') === 'bleu', 'Le film 2 garde la sienne'); await p.click('.gr-puce:has([name="pstatut-2"][value="À voir"])'); await fermer(); await films();
  const enListe = await p.$('[data-ouvrir="f"] .lo-icone img'); ok(enListe && await couleur('[data-ouvrir="f"] .lo-icone img') === 'bleu', 'Liste : l’affiche du prochain film à voir');
  ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | ')); await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
