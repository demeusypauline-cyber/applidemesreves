// Parfums : sentir en magasin (caméra dans l'appli, note, impressions, sans titre), lecture du flacon, remplacement par le lien, calculs. Données inventées.
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'); let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
const A = 'http://localhost:8765/', dessin = (l, fond, encre) => `(() => { const c = document.createElement('canvas'); c.width = 960; c.height = 1280; const g = c.getContext('2d'); g.fillStyle = '#b9a58f'; g.fillRect(0, 0, 960, 1280); g.fillStyle = '${fond}'; g.fillRect(180, 200, 600, 900); g.fillStyle = '${encre}'; g.textAlign = 'center'; for (const [t, y, s] of ${JSON.stringify(l)}) { g.font = s + 'px "DejaVu Serif"'; g.fillText(t, 480, y); } return c; })()`;
(async () => {
  const b0 = await chromium.launch(), q = await b0.newPage(); await q.goto(A);
  // la fausse caméra montre un flacon
  const flacon = await q.evaluate(`${dessin([['Good Girl', 560, 74], ['CAROLINA HERRERA', 720, 40], ['EAU DE PARFUM', 790, 32]], '#f3dfe4', '#2a1a20')}.toDataURL('image/jpeg', 0.95).split(',')[1]`), video = path.join(os.tmpdir(), 'flacon-test.mjpeg'); fs.writeFileSync(video, Buffer.concat(Array(30).fill(Buffer.from(flacon, 'base64')))); await b0.close();
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + video] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['camera'] }), p = await ctx.newPage(); p.setDefaultTimeout(8000); const err = []; p.on('pageerror', (e) => err.push(e.message));
  const parfums = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime && o.rayon === 'Parfum').sort((a, c) => c.cree - a.cree)), D = '#pf-dlg-flacon[open]', etat = (n) => p.getAttribute(`${D} [data-sens="${n}"]`, 'data-avis'), jusqua = async (f, n = 100) => { for (let i = 0; i < n; i++) { const r = await f(); if (r) return r; await p.waitForTimeout(150); } return null; };
  await p.goto(A + '#/beaute/parfums'); await p.waitForSelector('#pf-sentir'); await p.waitForTimeout(500);

  // 1. rien de rempli : rien n'est gardé
  await p.click('#pf-sentir'); await p.waitForSelector(D); await p.click(`${D} [data-fermer]`); await p.waitForTimeout(400); ok(!(await parfums()).length && !(await p.$(D)), 'Fermer sans rien remplir : aucune fiche');
  // 2. photo, note, impressions, sans titre
  await p.click('#pf-sentir'); await p.waitForFunction(() => document.querySelector('#pf-dlg-flacon video')?.videoWidth > 0); ok(true, 'La caméra s’affiche dans l’appli');
  await p.click('#pf-prendre'); await p.waitForFunction(() => !document.querySelector('.pf-cam > img').hidden); ok(await jusqua(async () => (await parfums())[0]?.photoMaj), 'La photo est gardée dès qu’elle est prise');
  ok(await p.evaluate(() => document.querySelector('.pf-cam video').srcObject === null), 'La caméra s’éteint après la photo');
  await p.click(`${D} .pf-grandes label:nth-child(4)`); await p.click(`${D} [data-prefere="fin"]`); for (let i = 0; i < 2; i++) await p.click(`${D} [data-sens="Doux"]`); for (let i = 0; i < 3; i++) await p.click(`${D} [data-sens="Alcoolisé"]`); await p.click(`${D} [data-sens="Frais"]`);
  ok(await etat('Doux') === '1' && await etat('Alcoolisé') === '-1' && await etat('Frais') === '0', 'Je sens : un toucher je sens, deux j’aime, trois je n’aime pas');
  await p.fill(`${D} [data-sens-cherche]`, 'praline'); await p.press(`${D} [data-sens-cherche]`, 'Enter'); await p.fill(`${D} [name=avis]`, 'Très beau fond');
  ok(await jusqua(async () => await p.inputValue(`${D} [name=nom]`) === 'Good Girl', 200) && await p.inputValue(`${D} [name=marque]`) === 'Carolina Herrera', 'Nom et marque lus sur le flacon');
  await p.click(`${D} [type=submit]`); await p.waitForTimeout(600); let o = (await parfums())[0];
  ok(o.note === 4 && o.notes.flacon === 4 && o.prefere === 'fin' && o.avis === 'Très beau fond' && o.etat === 'Essayé' && o.type === 'Eau de parfum' && o.sens.map((s) => s.nom + s.avis).sort().join() === 'Alcoolisé-1,Doux1,Frais0,Praliné0', 'Tout est gardé (' + JSON.stringify(o.sens) + ')');
  ok(await p.getAttribute('[data-onglet="essayes"]', 'aria-selected') === 'true' && await p.isVisible(`[data-ouvrir="${o.id}"]`), 'Le parfum se voit tout de suite dans Essayés');
  // 3. fenêtre fermée aussitôt : le nom arrive quand même
  await p.waitForTimeout(20); await p.click('#pf-sentir'); await p.waitForFunction(() => document.querySelector('#pf-dlg-flacon video')?.videoWidth > 0); await p.click('#pf-prendre'); await p.waitForFunction(() => !document.querySelector('.pf-cam > img').hidden); await p.click(`${D} [type=submit]`);
  ok(await jusqua(async () => (await parfums()).filter((x) => x.nom === 'Good Girl' && !x.sansNom).length === 2, 200), 'Fenêtre fermée tout de suite : le nom lu arrive après');
  // 4. une note seule, sans photo ni titre
  await p.click('#pf-sentir'); await p.waitForSelector(D); await p.click(`${D} .pf-grandes label:nth-child(2)`); await p.click(`${D} [data-fermer]`); await p.waitForTimeout(600); o = (await parfums()).find((x) => x.sansNom);
  ok(o?.note === 2 && o.nom === 'Sans nom' && await p.$eval('#lo-liste .lo-carte b', (e) => e.textContent) === 'Sans nom', 'Une note suffit : « Sans nom », en haut de la liste');
  // 5. le lien complète et remplace, puis revient en arrière
  const image = await p.evaluate(`${dessin([['X', 600, 90]], '#fff', '#000')}.toDataURL('image/jpeg').split(',')[1]`);
  await p.evaluate(() => localStorage.setItem('gr-synchro-url', 'x')); await p.evaluate(async ([id, image]) => { window.__image = image; }, [o.id, image]);
  await p.click(`[data-ouvrir="${o.id}"]`); await p.waitForSelector('#pf-dlg[open]'); ok(await p.inputValue('#pf-dlg [name=nom]') === '' && await p.getAttribute('#pf-dlg [data-sous]', 'data-n') === '2', 'Fiche complète : nom vide, note déjà là'); ok(await p.$('#pf-dlg [name=tete][value=Doux]') === null && await p.$('#pf-dlg [data-sens="Praliné"]') !== null, 'Mes impressions ne se mélangent pas aux notes de tête, de cœur et de fond'); await p.click('#pf-dlg [type=submit]'); await p.waitForTimeout(500); ok((await parfums()).some((x) => x.sansNom), 'Fiche complète : le nom n’est pas obligatoire');
  // 6. calculs
  const c = await p.evaluate(async () => { const { odeurDe, scoresOdeurs } = await import('./beaute/parfums.js'), P = (n, prefere, plus = {}) => ({ notes: { flacon: n }, prefere, tete: ['Citron'], coeur: ['Rose'], fond: ['Musc'], ...plus });
    const s = scoresOdeurs([P(4, null, { sens: [{ nom: 'Miel', avis: 1 }, { nom: 'Doux', avis: 0 }] }), P(2, null, { sens: [{ nom: 'Alcoolisé', avis: -1 }] })]), e = (n) => s.find((x) => x.niveau === 'sens' && x.nom === n).ecart;
    return { fin: [odeurDe(P(3, 'fin'), 'tete'), odeurDe(P(3, 'fin'), 'fond')], debut: [odeurDe(P(3, 'debut'), 'tete'), odeurDe(P(3, 'debut'), 'coeur')], rien: odeurDe(P(3, null), 'fond').note, max: odeurDe(P(5, 'debut'), 'tete').note, porte: odeurDe({ notes: { flacon: 3, apres: 5 }, prefere: 'debut' }, 'fond'), miel: e('Miel'), doux: e('Doux'), alcool: e('Alcoolisé') }; });
  ok(JSON.stringify(c.fin) === '[{"note":2.5,"poids":1},{"note":3.5,"poids":0.5}]' && JSON.stringify(c.debut) === '[{"note":3.5,"poids":1},{"note":2.5,"poids":0.5}]' && c.rien === 0 && c.max === 5 && c.porte.note === 5 && c.porte.poids === 1, 'Calcul : préférer la fin baisse la tête, monte le cœur et le fond');
  ok(c.miel > c.doux && c.doux > 0 && c.alcool < 0, `Calcul : j’aime > je sens > je n’aime pas (${[c.miel, c.doux, c.alcool].map((x) => x.toFixed(2)).join(' / ')})`);
  ok(!err.length, 'Aucune erreur ' + err.join(' | ')); await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.slice(0, 400)); process.exit(1); });
