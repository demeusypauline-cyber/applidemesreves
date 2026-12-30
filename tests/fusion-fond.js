// Garde-robe : appui long, fusion de pièces en double (tenues, jours, capsules, annuler), fond des photos gardé, photos bord à bord. Données inventées.
const { chromium } = require('playwright'); const A = process.env.ADRESSE ?? 'http://localhost:8765/'; let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' }), p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message));
  await p.goto(A); await p.waitForTimeout(400);
  const images = await p.evaluate(async () => {
    const { ecrireObjet, enregistrerPhoto } = await import('./garde-robe/donnees.js');
    const dessin = (fond, piece, bruit) => { const k = document.createElement('canvas'); k.width = 400; k.height = 400; const g = k.getContext('2d'); g.fillStyle = fond; g.fillRect(0, 0, 400, 400); if (bruit) for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${i * 47} 70% ${20 + i % 60}%)`; g.fillRect((i * 97) % 400, (i * 61) % 400, 30, 30); } g.fillStyle = piece; g.fillRect(150, 60, 100, 280); return new Promise((r) => k.toBlob(r, 'image/jpeg', .85)); };
    const uni = await dessin('#f1f1f1', '#222'), charge = await dessin('#888', '#222', true), pale = await dessin('#ffffff', '#f6f6f6');
    const O = (id, x) => ecrireObjet({ id, type: 'Vêtement', statut: 'Dressing', categorie: 'Pull', couleurs: [], saisons: [], occasions: [], linge: 'Propre', cree: 5, modifie: 1, ...x });
    await O('p1', { intitule: 'Pull inventé', saisons: ['Hiver'], prix: 20 }); await O('p2', { intitule: 'Pull inventé bis', marque: 'Marque Test', prix: 25, saisons: ['Automne'], couleurs: ['Noir'], cree: 2 }); await O('p3', { intitule: 'Autre pull' });
    await enregistrerPhoto('p2', uni); await enregistrerPhoto('p3', charge);
    await ecrireObjet({ id: 't1', nature: 'tenue', intitule: 'Tenue test', pieces: ['p1', 'p2', 'p3'], cree: 1, modifie: 1 }); await ecrireObjet({ id: 'j1', nature: 'port', date: '2026-01-05', pieces: ['p2'], cree: 1, modifie: 1 }); await ecrireObjet({ id: 'c1', nature: 'capsule', nom: 'Mer', pieces: ['p2', 'p3'], cree: 1, modifie: 1 });
    // une photo détourée avec l'ancienne version : elle doit reprendre son fond
    await enregistrerPhoto('p3~fond', charge); await enregistrerPhoto('p3', pale); await O('p3', { intitule: 'Autre pull', photoOrigine: 'p3~fond' });
    return { uni: [...new Uint8Array(await uni.arrayBuffer())], charge: charge.size };
  });
  await p.goto(A + '#/garde-robe/dressing'); await p.waitForSelector('.gr-carte[data-id=p1]'); await p.waitForTimeout(300);
  ok(await p.$eval('.gr-carte[data-id=p2] img', (i) => { const a = i.getBoundingClientRect(), b = i.parentElement.getBoundingClientRect(); return getComputedStyle(i).objectFit === 'cover' && Math.abs(a.width - b.width) < 1.5 && Math.abs(a.height - b.height) < 1.5; }), 'La photo va jusqu’aux bords');
  const appui = async (s, ms) => { const r = await (await p.$(s)).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); await p.waitForTimeout(150); };
  await appui('.gr-carte[data-id=p1]', 1150); ok(await p.isVisible('#gr-barre-selection') && !(await p.$('dialog[open]')) && await p.getAttribute('.gr-carte[data-id=p1]', 'aria-pressed') === 'true', 'Appui d’une seconde : la pièce est choisie, sa fiche ne s’ouvre pas');
  ok(await p.isDisabled('#gr-fusionner'), 'Une seule pièce : rien à fusionner'); await p.click('.gr-carte[data-id=p2]'); ok(await p.isEnabled('#gr-fusionner'), 'Deux pièces : fusion possible');
  ok(await p.$eval('#gr-barre-selection', (x) => x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().right <= innerWidth), 'La barre tient sur le téléphone');
  await p.click('#gr-fusionner'); await p.waitForSelector('#gr-dlg-fusion[open]'); ok((await p.$$('#gr-dlg-fusion .gr-carte-choix')).length === 2, 'Fenêtre : les deux pièces'); await p.click('#gr-dlg-fusion [type=submit]'); await p.waitForSelector('#gr-toast');
  const lire = () => p.evaluate(async () => { const { tousLesObjets, lirePhoto } = await import('./garde-robe/donnees.js'); const m = Object.fromEntries((await tousLesObjets()).map((o) => [o.id, o])); return { m, photo: !!(await lirePhoto('p1')), photo2: !!(await lirePhoto('p2')) }; });
  let e = await lire(), o = e.m.p1; ok(o.prix === 20 && o.marque === 'Marque Test' && o.couleurs[0] === 'Noir' && o.saisons.length === 2 && o.cree === 2 && e.photo, 'Champs vides remplis, prix gardé, photo récupérée'); ok(e.m.p2.supprime, 'Le doublon est supprimé');
  ok(e.m.t1.pieces.join() === 'p1,p3' && e.m.j1.pieces.join() === 'p1' && e.m.c1.pieces.join() === 'p1,p3', 'Tenue, jour porté et capsule suivent, sans doublon');
  await p.click('#gr-toast button'); await p.waitForTimeout(500); e = await lire(); ok(!e.m.p2.supprime && e.photo2 && !e.photo && !e.m.p1.marque && e.m.t1.pieces.join() === 'p1,p2,p3' && e.m.j1.pieces.join() === 'p2', 'Annuler : tout revient');
  // plusieurs fonds à la fois, toute une catégorie
  await p.waitForSelector('.gr-carte[data-id=p2]'); await appui('.gr-carte[data-id=p1]', 1150); await p.click('.gr-titre-groupe'); ok((await p.$$('.gr-carte[aria-pressed=true]')).length === 3, 'Toucher le titre : toute la catégorie');
  // le fond reste : ni bouton, ni découpe
  e = await p.evaluate(async () => { const { tousLesObjets, lirePhoto, clesPhotos } = await import('./garde-robe/donnees.js'); return { o: (await tousLesObjets()).find((x) => x.id === 'p3'), taille: (await lirePhoto('p3'))?.size, cles: await clesPhotos() }; }); ok(!e.o.photoOrigine && e.taille === images.charge && !e.cles.includes('p3~fond'), 'Photo détourée avant : son fond est revenu');
  await p.click('#gr-annuler-selection'); await p.click('.gr-carte[data-id=p1]'); await p.waitForSelector('#gr-dlg-objet[open]'); await p.setInputFiles('#gr-fichier', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(images.uni) }); await p.waitForTimeout(700); await p.click('#gr-dlg-objet [type=submit]'); await p.waitForTimeout(300);
  ok(await p.evaluate(async () => { const b = await (await import('./garde-robe/donnees.js')).lirePhoto('p1'), im = await createImageBitmap(b), k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const g = k.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(3, 3, 1, 1).data; return b.type === 'image/jpeg' && im.width === im.height && d[3] === 255 && d[0] > 230 && !document.querySelector('#gr-fond, #gr-fonds'); }), 'Nouvelle photo : le fond reste');
  ok(!err.length, 'Aucune erreur ' + err.join(' | ')); console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); await b.close(); process.exit(ko ? 1 : 0);
})();
