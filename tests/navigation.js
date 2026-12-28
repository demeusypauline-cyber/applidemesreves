// Fenêtre ouverte et retour du téléphone : la fenêtre reste, la page aussi. Un sport a sa page, le retour ramène à la liste.
const { chromium } = require('playwright'); const ADRESSE = 'http://localhost:8765/';
let echecs = 0; const ok = (v, t) => { console.log((v ? 'OK   ' : 'ÉCHEC ') + t); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => ok(false, 'Erreur : ' + e.message));
  p.setDefaultTimeout(8000); const etat = () => p.evaluate(() => [location.hash, !!document.querySelector('dialog[open]')].join(' '));
  await p.goto(ADRESSE); await p.waitForSelector('#accueil .zones'); await p.evaluate(() => { location.hash = '#/sport'; }); await p.waitForSelector('#sp-ajouter-sport');
  await p.click('#sp-ajouter-sport'); await p.waitForSelector('dialog[open]'); await p.fill('dialog[open] [name=nom]', 'Tennis'); await p.waitForTimeout(600);
  await p.evaluate(() => history.back()); await p.waitForTimeout(700);
  ok(await etat() === '#/sport true' && await p.inputValue('dialog[open] [name=nom]') === 'Tennis', 'Retour avec une fenêtre ouverte : rien ne bouge (' + await etat() + ')');
  await p.click('dialog[open] [type=submit]'); await p.waitForSelector('text=Tennis'); await p.click('text=Tennis'); await p.waitForSelector('[data-plus]');
  await p.click('[data-plus]'); await p.waitForSelector('dialog[open]'); await p.fill('dialog[open] [name=duree]', '90'); await p.click('dialog[open] [type=submit]'); await p.waitForSelector('[data-seance]');
  ok(/1 h 30/.test(await p.innerText('.gr-tuiles')), 'Un sport ajouté : sa séance et le temps du mois');
  await p.evaluate(() => history.back()); await p.waitForSelector('.sp-sports'); ok(/Aujourd’hui/.test(await p.innerText('.sp-sports')) && (await p.$$('.sp-semaines li')).length === 12, 'Retour : la liste, avec la dernière fois et les 12 semaines');
  await p.evaluate(() => history.back()); await p.waitForTimeout(700); ok(await p.isVisible('#accueil'), 'Retour encore : l’accueil');
  await p.evaluate(() => { location.hash = '#/sport'; }); await p.waitForSelector('#sp-ajouter-sport'); await p.click('#sp-ajouter-sport'); await p.waitForTimeout(600); await p.evaluate(() => { const a = document.createElement('a'); a.href = '#/journal/memos'; document.querySelector('dialog[open]').append(a); a.click(); }); await p.waitForTimeout(1200);
  ok(await etat() === '#/journal/memos false', 'Un lien vers une autre page referme la fenêtre (' + await etat() + ')');
  const t = await p.evaluate(async () => { const m = await import('/sport/index.js'); return [m.parSemaine(['2026-12-28', '2026-12-27', '2026-12-21', '2026-10-12'], '2026-12-28').join(), m.semainesDAffilee(['2026-12-21', '2026-12-15', '2026-12-01'], '2026-12-28')].join('|'); });
  ok(t === '1,0,0,0,0,0,0,0,0,0,2,1|2', 'Jours par semaine et semaines d’affilée (' + t + ')');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
