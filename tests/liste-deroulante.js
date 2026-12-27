// Listes déroulantes : seule la liste dessinée par l'appli s'ouvre, jamais celle du téléphone cachée dessous. Données inventées.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`));
  await p.addInitScript(() => { window.natif = []; for (const t of ['mousedown', 'pointerdown', 'click', 'focus']) document.addEventListener(t, (e) => { if (e.target.tagName === 'SELECT') setTimeout(() => { if (!e.defaultPrevented) natif.push(t); }, 0); }, true); });
  for (const [route, champ] of [['garde-robe/dressing', 'categorie'], ['beaute/skin-care', 'type'], ['relations/contacts', 'mois']]) {
    await p.goto(A + '#/' + route); await p.reload(); await p.waitForSelector('.gr-plus'); await p.locator('.gr-plus').first().tap(); await p.waitForSelector(`dialog[open] .ld:has([name="${champ}"])`);
    const cadre = p.locator(`dialog[open] .ld:has([name="${champ}"])`), valeur = () => p.$eval(`dialog[open] [name="${champ}"]`, (s) => s.value);
    await p.evaluate(() => { natif.length = 0; }); const avant = await valeur();
    await cadre.locator('.ld-bouton').tap(); ok(await cadre.locator('.ld-liste').isVisible(), `${route} : la liste de l'appli s'ouvre`);
    await cadre.locator('li[aria-selected="false"]:not([aria-disabled])').nth(2).tap(); await p.waitForTimeout(250);
    ok(await valeur() !== avant && !(await cadre.locator('.ld-liste').isVisible()), `${route} : un toucher choisit et referme`);
    ok(!(await p.evaluate(() => natif.length)), `${route} : la liste du téléphone n'est jamais sollicitée (${await p.evaluate(() => natif.join())})`);
    const texte = await p.evaluate((n) => { const l = document.querySelector(`dialog[open] [name="${n}"]`).closest('label'); if (!l) return null; const r = l.getBoundingClientRect(); return { x: r.x + 6, y: r.y + 6 }; }, champ);
    if (texte) { await p.touchscreen.tap(texte.x, texte.y); await p.waitForTimeout(250); ok(!(await p.evaluate(() => natif.length)), `${route} : toucher le titre du champ n'ouvre pas celle du téléphone (${await p.evaluate(() => natif.join())})`); }
  }
  // Méthode des J (dans l'appli) : mêmes listes
  await p.goto(A + '#/parametres/methode-des-j'); await p.reload(); await p.waitForTimeout(1500);
  let f = null; for (const x of p.frames().slice(1)) if (await (await x.frameElement()).isVisible()) f = x;   // l'autre cadre attend, caché await f.waitForFunction(() => document.querySelectorAll('.ld').length === 3);
  ok(await f.evaluate(() => { const c = [...document.querySelectorAll('label')].find((l) => l.querySelector('#fSucces')); document.getElementById('editor').showModal(); document.getElementById('fSucces').parentNode.hidden = true; const cache = getComputedStyle(c).display === 'none'; document.getElementById('fSucces').parentNode.hidden = false; return cache && getComputedStyle(c).display !== 'none'; }), 'Méthode des J : un champ caché l’est toujours, avec son titre');
  await f.evaluate(() => { const s = document.getElementById('fSem'); s.innerHTML = '<option>S1</option><option>S2</option>'; window.natif = []; s.addEventListener('click', () => natif.push(1)); }); await p.waitForTimeout(200);
  const m = f.locator('.ld:has(#fSem)'); await m.locator('.ld-bouton').tap(); ok(await m.locator('.ld-liste').isVisible(), 'Méthode des J : la liste de l’appli s’ouvre');
  await m.locator('li').nth(1).tap(); ok(await f.$eval('#fSem', (s) => s.value) === 'S2' && !(await f.evaluate(() => natif.length)), 'Méthode des J : choix pris en compte, pas de liste du téléphone');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
