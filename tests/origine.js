// Un achat d'une autre sphère s'ouvre comme une transaction normale, avec « Ouvrir dans … » en bas. Jeu inventé. Lancer : node tests/origine.js [clair|sombre] [largeur]
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html', theme = process.argv[2] ?? 'clair', w = Number(process.argv[3] ?? 390);
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: w, height: 844 }, colorScheme: theme === 'sombre' ? 'dark' : 'light' }), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message)); await require('./poche.js')(p);
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), t = Date.now(), x = new Date(); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); const j = x.toISOString().slice(0, 10), e = (o) => d.ecrireObjet({ cree: t, modifie: t, ...o }), h = { couleurs: [], saisons: [], occasions: [] };
    await e({ id: 'cb', nature: 'compte-argent', nom: 'Banque', depart: 100, debut: '2026-01-01' });
    await e({ id: 'p1', intitule: 'Robe', statut: 'Dressing', prix: 30, dateAchat: j, ...h }); await e({ id: 'p3', intitule: 'Veste', statut: 'Vendu', prixVente: 18, dateVente: j, ...h }); await e({ id: 'm1', nature: 'objet-maison', nom: 'Lampe', prix: 22, dateAchat: j });
  });
  const aller = async (h) => { await p.goto(ADRESSE + '#/' + h); await p.waitForTimeout(600); }, lire = (id) => p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), id), liees = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime && (o.achatDe || o.venteDe)));
  const ligne = (t) => p.locator('.fi-jour .fi-ligne', { hasText: t }), ouvrir = async (t) => { await ligne(t).click(); await p.waitForSelector('dialog[open] .fi-origine'); await p.waitForTimeout(350); };
  await aller('finances/depenses'); await ouvrir('Robe');
  ok(await p.isVisible('#fi-dlg-dep [name=montant]') && await p.inputValue('#fi-dlg-dep [name=montant]') === '30' && await p.inputValue('#fi-dlg-dep [name=note]') === 'Robe', 'L’achat d’un habit ouvre sa transaction');
  ok((await p.textContent('dialog[open] .fi-origine')).trim() === 'Ouvrir dans Dressing', 'En bas : Ouvrir dans Dressing');
  ok(await p.evaluate(() => { const a = document.querySelector('.fi-origine'), f = a.closest('form'), l = [...f.children].filter((x) => x.getClientRects().length && !x.matches('.gr-actions')); return l.at(-1) === a && a.scrollWidth <= a.clientWidth; }), 'Le bouton est le dernier');
  if (process.env.S) { await p.locator('.fi-origine').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${process.env.S}/origine-${theme}-${w}.png` }); }
  await p.click('#fi-dlg-dep [data-fermer]'); await p.waitForTimeout(300); ok((await liees()).length === 0, 'Regarder ne crée rien');
  await ouvrir('Robe'); await p.click('dialog[open] .fi-origine'); await p.waitForTimeout(1000);
  ok(/garde-robe\/dressing/.test(p.url()) && await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].some((d) => [...d.querySelectorAll('input')].some((i) => i.value === 'Robe') || /Robe/.test(d.innerText))), 'Le bouton ouvre l’habit dans Dressing');
  await p.reload(); await aller('finances/depenses'); await ouvrir('Robe'); await p.fill('#fi-dlg-dep [name=montant]', '35'); await p.click('#fi-dlg-dep [type=submit]'); await p.waitForTimeout(700);
  let l = await liees(); ok(l.length === 1 && l[0].achatDe === 'p1' && l[0].sur === 'cb', 'Validée : une transaction avec son portefeuille'); ok(await ligne('Robe').count() === 1, 'Une seule ligne, pas de doublon'); ok(Number((await lire('p1')).prix) === 35, 'Le prix suit dans Dressing');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), o = (await d.tousLesObjets()).find((x) => x.id === 'p1'); await d.enregistrerObjet({ ...o, prix: 40, modifie: Date.now() }); }); await p.reload(); await aller('finances/depenses');
  ok(/40/.test(await ligne('Robe').innerText()), 'Le prix changé dans Dressing suit ici'); await ouvrir('Robe'); ok(await p.inputValue('#fi-dlg-dep [name=montant]') === '40', 'Et dans la fenêtre, avec le bouton'); await p.click('#fi-dlg-dep [data-fermer]'); await p.waitForTimeout(500);
  await ouvrir('Lampe'); ok((await p.textContent('dialog[open] .fi-origine')).trim() === 'Ouvrir dans Maison', 'Un objet de la maison aussi'); await p.click('dialog[open] [data-fermer]'); await p.waitForTimeout(300);
  await ouvrir('Veste'); ok(await p.isVisible('#fi-dlg-recu [name=montant]') && (await p.textContent('dialog[open] .fi-origine')).trim() === 'Ouvrir dans Vente', 'Une vente ouvre un revenu ' + await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id + ':' + d.querySelector('.fi-origine')?.textContent).join())); await p.click('#fi-dlg-recu [type=submit]'); await p.waitForTimeout(700); l = await liees(); ok(l.some((o) => o.venteDe === 'p3') && await ligne('Veste').count() === 1, 'La vente validée ne compte qu’une fois');
  ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(';')); await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
