// Maison › Objets : ajout à la main, pièce créée, achat de la wishlist rangé dans Maison, annulation, cadeau. Données inventées.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`)); p.setDefaultTimeout(8000);
  const tous = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime));
  const maison = async () => (await tous()).filter((o) => o.nature === 'objet-maison');
  await p.goto(A); await p.evaluate(async (png) => {
    const d = await import('./garde-robe/donnees.js'), t = 1000, im = await (await fetch('data:image/png;base64,' + png)).blob();
    await d.enregistrerObjet({ id: 'l', nature: 'envie-liste', nom: 'Ma wishlist', personne: 'moi', cree: t, modifie: t });
    for (const [id, titre] of [['i1', 'Lampe fictive'], ['i2', 'Vase inventé']]) await d.enregistrerObjet({ id, nature: 'envie-idee', liste: 'l', titre, genre: 'precis', liens: ['https://boutique.exemple/' + id], statut: 'souhaite', prix: 25, photoMaj: t, cree: t, modifie: t });
    await d.enregistrerPhoto('i1', im); await d.enregistrerPhoto('i2', im);
  }, PNG);
  await p.goto(A + '#/maison/objets'); await p.reload(); await p.tap('[data-plus]'); await p.waitForSelector('#mo-dlg[open]');
  ok(await p.$$eval('nav.onglets a, nav.onglets button', (l) => l.every((x) => x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().right <= innerWidth)), 'Cinq onglets : tout tient au téléphone');
  await p.fill('#mo-dlg [name=nom]', 'Tapis essai'); await p.fill('#mo-dlg .gr-champ:has([name=piece]) input', 'Véranda'); await p.fill('#mo-dlg .gr-champ:has([name=contact]) input', 'Zoé Test'); await p.fill('#mo-dlg [name=prix]', '12,50');
  await p.tap('#mo-dlg [type=submit]'); await p.waitForFunction(() => !document.querySelector('#mo-dlg[open]')); let o = (await maison())[0];
  ok(o?.nom === 'Tapis essai' && o.piece === 'Véranda' && o.prix === 12.5 && (await tous()).some((x) => x.nature === 'contact' && x.id === o.offertParId && x.prenom === 'Zoé'), 'Ajouté à la main : pièce et personne créées en écrivant');
  ok(await p.isVisible('[data-piece="Véranda"]') && /12,50 €/.test(await p.innerText('.lo-carte')), 'La carte et le filtre par pièce apparaissent');
  await p.goto(A + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('[data-idee="i1"]');
  await p.$eval('[data-pris="i1"]', (e) => e.click()); await p.waitForSelector('#ev-dlg-sphere[open]');
  const l = await p.$$eval('.ev-spheres .pa-lieu', (x) => x.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.top)]; })); ok(l.length === 6 && new Set(l.map((x) => x[0])).size === 1 && new Set(l.map((x) => x[1])).size === 2, 'Ranger dans : six cases égales, sans trou');
  await p.fill('#ev-dlg-sphere .ev-contact input', 'Zoé'); await p.tap('.ev-spheres [data-sphere="maison"]'); await p.click('#ev-dlg-sphere [data-valider]'); await p.waitForTimeout(700);
  o = (await maison()).find((x) => x.nom === 'Lampe fictive'); ok(o && o.prix === 25 && o.photoMaj && o.lien.endsWith('/i1') && o.offertPar === 'Zoé Test' && o.dateAchat, 'Achat rangé dans Maison : prix, photo, lien et personne suivent');
  await p.click('#gr-toast button'); await p.waitForTimeout(500); ok(!(await maison()).some((x) => x.nom === 'Lampe fictive') && (await tous()).find((x) => x.id === 'i1').statut === 'souhaite', 'Annulé : l’objet repart de Maison, l’idée revient');
  await p.click('[data-idee="i2"]'); await p.waitForSelector('#ev-dlg-idee[open]'); await p.click('#ev-sphere .gr-puce:has([value="maison"])'); await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]')); await p.waitForTimeout(300);
  ok((await maison()).length === 1 && await p.isVisible('[data-sphere-filtre="maison"]'), 'Souhaité et lié à Maison : filtre visible, pas encore chez moi');
  await p.$eval('[data-pris="i2"]', (e) => e.click()); await p.waitForSelector('#ev-dlg-sphere[open]'); ok(!(await p.$('#ev-dlg-sphere .ev-spheres')) && await p.isVisible('#ev-dlg-sphere [name=offertLe]') && await p.isVisible('#ev-dlg-sphere .ev-contact input'), 'Déjà liée à une sphère : seulement qui et la date'); await p.fill('#ev-dlg-sphere [name=offertLe]', '2026-05-04'); await p.click('#ev-dlg-sphere [data-valider]'); await p.waitForTimeout(700); o = (await maison()).find((x) => x.nom === 'Vase inventé'); ok(o?.dateAchat === '2026-05-04' && !o.offertParId && (await tous()).find((x) => x.id === 'i2').offertLe === '2026-05-04', 'Acheté : il arrive dans Maison à la date choisie');
  await p.tap('[data-genre="cadeaux"]'); await p.waitForSelector('.ev-vue-cadeaux .ev-cadeaux'); ok(/Tapis essai/.test(await p.innerText('.ev-cadeaux')), 'Cadeaux reçus : l’objet offert y est');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
