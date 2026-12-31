// La caméra dans l'appli partout, la photo lue, le lien à vérifier, le prix aux 100 ml et les Paramètres en pages. Données inventées, services remplacés.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const c = await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block', permissions: ['camera'] }), p = await c.newPage(), erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message)); p.setDefaultTimeout(9000); let cherche = 0;
  // la page d'avant garde son + un instant : on attend celui de la nouvelle
  const aller = async (h) => { await p.evaluate(() => document.querySelectorAll('.gr-plus').forEach((x) => { x.dataset.vieux = '1'; })).catch(() => {}); await p.goto(A + h); await p.waitForSelector('#contenu .gr-plus:not([data-vieux])', { state: 'attached' }).catch(() => {}); };
  const ajouter = async () => { await p.waitForSelector('#contenu .gr-plus', { state: 'attached' }); await p.$eval('#contenu .gr-plus', (x) => x.click()); };
  await p.route('https://world.openbeautyfacts.org/**', (r) => { cherche++; r.fulfill({ json: { products: [{ url: 'https://world.openbeautyfacts.org/product/3000000000017/niacinamide', product_name: 'Niacinamide 10% + Zinc 1% High Strength Serum', brands: 'The Ordinary' }], product: null }, headers: { 'access-control-allow-origin': '*' } }); });
  const lire = (f) => p.evaluate(async (t) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime && o.nature === t), f);
  const image = (l) => p.evaluate((lignes) => { const k = document.createElement('canvas'); k.width = 900; k.height = 1200; const g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 1200); g.fillStyle = '#111'; g.textAlign = 'center'; for (const [t, y, s] of lignes) { g.font = `bold ${s}px Arial`; g.fillText(t, 450, y); } return k.toDataURL('image/png').split(',')[1]; }, l);
  const poser = async (sel, l) => p.setInputFiles(sel, { name: 'produit.png', mimeType: 'image/png', buffer: Buffer.from(await image(l), 'base64') });

  // ---- caméra dans l'appli, sur une fiche de la maison
  await aller('#/maison/objets'); await ajouter(); await p.waitForSelector('#mo-fichier', { state: 'attached' });
  { const [choix] = await Promise.all([p.waitForEvent('filechooser'), p.click('#mo-dlg-objet label:has(#mo-fichier), dialog[open] label:has(#mo-fichier)')]); ok(!!choix && !await p.$('#gr-appareil[open]'), 'Choisir une image : les images du téléphone, sans la caméra'); }
  await p.click('dialog[open] [data-camera]'); await p.waitForSelector('#gr-appareil[open] video:not([hidden])'); ok(!await p.$('#gr-appareil [data-galerie]'), 'Appareil photo : la caméra s’ouvre dans l’appli, bouton à part');
  ok(await p.evaluate(() => { const r = document.querySelector('.pf-cadre').getBoundingClientRect(), b = [...document.querySelectorAll('.pf-cam-boutons button:not([hidden])')].every((x) => x.getBoundingClientRect().top >= r.bottom); return Math.abs(r.width / r.height - .75) < .01 && b && r.right <= innerWidth; }), 'Cadre au format de la fiche, rien par-dessus');
  await p.waitForTimeout(500); await p.click('#gr-appareil [data-prendre]'); await p.waitForSelector('#gr-appareil [data-garder]:not([hidden])'); await p.click('#gr-appareil [data-prendre]'); await p.waitForSelector('#gr-appareil video:not([hidden])'); ok(await p.isHidden('#gr-appareil [data-garder]'), 'Reprendre : la caméra revient');
  await p.waitForTimeout(400); await p.click('#gr-appareil [data-prendre]'); await p.click('#gr-appareil [data-garder]'); await p.waitForSelector('#gr-appareil', { state: 'detached' }).catch(() => {}); await p.waitForTimeout(500);
  ok(!!(await p.$('dialog[open] img[src^="blob:"]')), 'Photo gardée dans la fiche'); ok(await p.$eval('dialog[open] .lo-apercu img', async (x) => { await x.decode(); const r = x.getBoundingClientRect(); return Math.abs(x.naturalWidth / x.naturalHeight - r.width / r.height) < .01; }), 'La photo entière, comme je l’ai prise'); await p.click('dialog[open] [data-fermer]'); await p.waitForTimeout(500);
  const objets = await lire('objet-maison'); ok(objets.length === 1 && objets[0].sansNom && objets[0].photoMaj, 'Une photo suffit : objet gardé sans nom');

  // ---- skin care : photo → nom, marque, type, actifs, contenance, lien proposé
  await aller('#/beaute/skin-care'); await ajouter(); await p.waitForSelector('#bt-fichier', { state: 'attached' });
  await poser('#bt-fichier', [['The Ordinary.', 260, 80], ['Niacinamide 10%', 520, 70], ['+ Zinc 1%', 620, 70], ['Serum 30 ml', 900, 44]]);
  const f = 'dialog[open] form'; await p.waitForFunction(() => document.querySelector('dialog[open] form').nom.value, null, { timeout: 90000 }); await p.waitForSelector(`${f} .pf-verifier:not([hidden])`, { timeout: 6000 }).catch(() => {});
  const v = await p.$eval(f, (x) => ({ nom: x.nom.value, marque: x.marque.value, type: x.type.value, ml: x.contenance.value, lien: x.lien.value, actifs: [...x.querySelectorAll('[name=actifs]:checked')].map((y) => y.value) })); console.log('     ' + JSON.stringify(v));
  ok(v.marque === 'The Ordinary' && /niacinamide/i.test(v.nom), 'Photo lue : nom et marque'); ok(v.type === 'Sérum' && v.actifs.includes('Niacinamide') && v.actifs.includes('Zinc'), 'Photo lue : type et actifs'); ok(v.ml === '30', 'Photo lue : contenance');
  ok(v.lien === '' && /Vérifie le lien/.test(await p.innerText(`${f} .pf-verifier`)), 'Lien proposé, jamais posé tout seul');
  await p.fill(`${f} [name=prix]`, '6'); ok(/20,00.€ \/ 100 mL/.test(await p.innerText(`${f} .bt-prix100`)), 'Prix aux 100 mL dans la fiche');
  await p.screenshot({ path: (process.env.S ?? '/tmp') + '/nuit/skin.png', fullPage: false });
  await p.click('dialog[open] [data-fermer]'); await p.waitForTimeout(700); ok(/Vérifier le lien/.test(await p.innerText('.gr-carte')) && /100 mL/.test(await p.innerText('.gr-carte')), 'Carte : « Vérifier le lien » et prix aux 100 mL');
  // une autre photo : rien n'est remplacé sans moi
  await p.click('.gr-carte'); await p.waitForSelector('#bt-fichier', { state: 'attached' }); await p.waitForTimeout(400); const n0 = cherche;
  await poser('#bt-fichier', [['CeraVe', 260, 110], ['Crème Hydratante', 560, 72], ['50 ml', 900, 44]]); await p.waitForSelector(`${f} [data-remplacer=marque]`, { timeout: 90000 });
  ok(await p.$eval(f, (x) => x.marque.value) === 'The Ordinary', 'Champ déjà rempli : gardé'); await p.click(`${f} [data-remplacer=marque]`); ok(await p.$eval(f, (x) => x.marque.value) === 'CeraVe', 'Remplacer : la nouvelle valeur'); await p.click(`${f} [data-remplacer=marque]`); ok(await p.$eval(f, (x) => x.marque.value) === 'The Ordinary', 'Second toucher : l’ancienne revient');
  ok(cherche === n0, 'Un lien déjà proposé : pas de nouvelle recherche'); await p.click(`${f} [data-lien=oui]`); await p.click('dialog[open] [data-fermer]'); await p.waitForTimeout(500); const s = (await lire('beaute'))[0]; ok(/openbeautyfacts/.test(s.lien) && !s.lienPropose && s.contenance === 30, 'Lien gardé une fois vérifié');

  // ---- garde-robe et recettes : même aide
  await aller('#/garde-robe/dressing'); await p.waitForTimeout(800); await ajouter(); await p.waitForSelector('#gr-dlg-objet[open]'); ok(await p.$$eval('#gr-dlg-objet .ev-lien-ligne .gr-rond', (l) => l.length) === 2, 'Garde-robe : chercher et lire un lien'); await p.click('#gr-dlg-objet [data-fermer]'); await p.waitForTimeout(300);
  ok((await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.nature).length)) === 0, 'Fiche vide fermée : rien n’est créé');

  // ---- parfum : prix aux 100 ml ; paramètres : menu, page, retour
  ok(await p.evaluate(async () => { const m = await import('./beaute/contenance.js'); return /100,00.€ \/ 100 mL/.test(m.prixAux100({ prix: 50, contenance: 50 })) && m.contenanceDuTexte('Miel Rose 50 ml').n === 50 && m.contenanceDuTexte('30 ml ou 50 ml') === null && m.contenanceDuTexte('2,5 cl').n === 25; }), 'Contenance lue dans un titre ; deux tailles : pas de choix au hasard');
  await aller('#/'); await p.waitForTimeout(400); await p.click('#bouton-parametres'); await p.waitForSelector('.param-menu'); ok(await p.$$eval('.param-menu a', (l) => l.length) === 7 && await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 80), 'Paramètres : un menu qui tient à l’écran');
  await p.click('[data-param=apparence]'); await p.waitForSelector('[data-theme-choix]'); ok(await p.innerText('#titre-sphere') === 'Apparence', 'Une page par sujet'); await p.click('#bouton-maison'); await p.waitForSelector('.param-menu'); await p.click('#bouton-maison'); await p.waitForSelector('#accueil:not([hidden])'); ok(true, 'Retour au menu, puis à l’accueil');
  ok(await p.evaluate(() => { const y = (q) => document.querySelector(q).compareDocumentPosition(document.querySelector('#zones')); return !!(y('#annee-accueil') & 2); }), 'Mon année tout en bas de l’accueil');
  ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | ')); await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
