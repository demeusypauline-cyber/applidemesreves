// Trois appuis rapides sur « enregistrer » ne créent qu'une seule fiche. Données inventées.
const { chromium } = require('playwright'); let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); p.setDefaultTimeout(5000); const err = []; p.on('pageerror', (e) => err.push(e.message));
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(400);
  const nombre = (nature) => p.evaluate(async (n) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime && o.nature === n).length, nature);
  for (const [route, nature] of [['maison/menage', 'tache-maison'], ['maison/objets', 'objet-maison'], ['inspiration/idees', 'idee'], ['inspiration/citations', 'citation'], ['finances/dettes', 'tricount'], ['finances/abonnements', 'abonnement'], ['sport/sports', 'sport-perso']]) {
    await p.evaluate((r) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); location.hash = '#/' + r; }, route); await p.waitForTimeout(700); await p.waitForFunction(() => [...document.querySelectorAll('#sphere .contenu :is(.gr-plus, .gr-vide .gr-pilule)')].some((e) => e.checkVisibility()));   // l'écran peut arriver plus tard sur un ordinateur chargé
    const avant = await nombre(nature);
    await p.evaluate(() => [...document.querySelectorAll('#sphere .contenu :is(.gr-plus, .gr-vide .gr-pilule)')].find((e) => e.checkVisibility()).click()); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('dialog[open] [data-type]')?.click()); await p.waitForSelector('dialog[open] form'); await p.waitForTimeout(300);
    await p.evaluate(() => { const f = document.querySelector('dialog[open] form'); for (const e of f.querySelectorAll('input, textarea')) if (e.checkVisibility() && !e.value && (/text|search|number/.test(e.type) || e.localName === 'textarea')) { e.value = e.type === 'number' || /decimal|numeric/.test(e.inputMode) ? '3' : 'Essai ' + e.name; e.dispatchEvent(new Event('input', { bubbles: true })); } const s = f.querySelector('[type=submit]'); s.click(); s.click(); s.click(); });
    await p.waitForTimeout(900); const n = await nombre(nature) - avant; ok(n === 1, `${route} : ${n} fiche créée après trois appuis`);
  }
  ok(!err.length, 'Aucune erreur ' + err.join(' | ')); await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); process.exit(ko ? 1 : 0);
})();
