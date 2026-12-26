// Une idée sans photo montre celle de sa fiche liée ; le bouton du lien peut toujours en reprendre une. Données inventées.
const { chromium } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`));
  await p.goto(ADRESSE);
  await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), t = Date.now(), image = (c) => new Promise((k) => { const e = document.createElement('canvas'); e.width = e.height = 40; const x = e.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 40, 40); e.toBlob(k, 'image/png'); });
    for (const o of [{ id: 'l1', nature: 'envie-liste', personne: 'moi', nom: 'Moi' }, { id: 'pf', nature: 'beaute', rayon: 'Parfum', nom: 'Fleur', etat: 'Essayé', envie: 'i1', photoMaj: t },
      { id: 'i1', nature: 'envie-idee', liste: 'l1', titre: 'Eau Fleur', genre: 'precis', statut: 'souhaite', liens: ['https://boutique.exemple/fleur'], prix: 30, sphere: 'parfum', lie: 'pf', photoMaj: t }]) await d.ecrireObjet({ cree: t, modifie: t, ...o });
    await d.enregistrerPhoto('pf', await image('#D5306D')); await d.enregistrerPhoto('i1', await image('#000000'));
  });
  const couleur = (s) => p.$eval(s, async (im) => { await im.decode(); const e = document.createElement('canvas'); e.width = e.height = 1; const x = e.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; });
  await p.goto(ADRESSE + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('[data-idee=i1] .ev-photo img');
  ok((await couleur('[data-idee=i1] .ev-photo img'))[0] < 30, 'L’idée montre d’abord sa propre photo');
  await p.click('[data-idee=i1]'); await p.waitForSelector('#ev-retirer-photo:not([hidden])'); await p.click('#ev-retirer-photo');
  await p.waitForSelector('#ev-apercu img[data-liee]'); ok((await couleur('#ev-apercu img'))[0] > 180, 'Photo retirée : la fenêtre montre celle du parfum lié');
  await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]')); await p.waitForTimeout(800);
  ok((await couleur('[data-idee=i1] .ev-photo img'))[0] > 180, 'Enregistré : la carte montre la photo du parfum, pas l’ancienne');
  await p.reload(); await p.waitForSelector('[data-idee=i1] .ev-photo img');
  const o = await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((x) => x.id === 'i1'));
  ok((await couleur('[data-idee=i1] .ev-photo img'))[0] > 180 && !o.photoMaj, 'Après réouverture : toujours celle du parfum, sans copie');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
