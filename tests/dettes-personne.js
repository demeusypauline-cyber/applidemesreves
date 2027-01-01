// Page d'une personne dans Dettes : ce qui est remboursé tient sur une ligne, replié ; les deux grands montants restent dans l'écran. Données inventées.
const { chromium } = require('playwright'); const A = process.env.ADRESSE ?? 'http://localhost:8765/'; let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([['clair', 360], ['sombre', 390], ['clair', 820]].map(async ([theme, large]) => {
    const p = await (await b.newContext({ viewport: { width: large, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' })).newPage(), err = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => err.push(e.message)); await p.route(/kraken|coinbase/, (r) => r.abort()); await p.goto(A);
    await p.evaluate(async (theme) => {
      localStorage.setItem('reves-theme', theme); const d = await import('./garde-robe/donnees.js'), n = (id, sens, montant, o) => ({ id, nature: 'dette', personne: 'c1', sens, montant, sur: 'k1', note: id, date: '2026-05-10', ...o }), r = (id, dette, sens, montant) => ({ id, nature: 'reglement', personne: 'c1', dette, sens, montant, date: '2026-06-13', sur: 'k1' });
      for (const o of [{ id: 'c1', nature: 'contact', prenom: 'Alix' }, { id: 'c2', nature: 'contact', prenom: 'Sam' }, { id: 'k1', nature: 'compte-argent', nom: 'Banque' }, n('Repas', 'doit', 12), n('Taxi', 'dois', 9, { categorie: 'Transport', compte: true }), n('Billet', 'doit', 12345.678), n('Loyer', 'dois', 9876.543, { personne: 'c2', compte: false }), r('r1', 'Repas', 'doit', 12), r('r2', 'Taxi', 'dois', 9)]) await d.ecrireObjet({ cree: 1, modifie: 1, ...o });
    }, theme);
    await p.goto(A + '#/finances/dettes'); await p.reload(); await p.waitForSelector('.fi-deux b'); await p.waitForTimeout(400); const t = `${theme} ${large} : `;
    const m = await p.$$eval('.fi-deux b', (l) => l.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const x = r.getBoundingClientRect(); return [x.left, x.right]; })); ok(m[0][0] >= 0 && m[0][1] + 4 <= m[1][0] && m[1][1] <= large && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + 'les deux montants ne se touchent pas et restent dans l’écran ' + JSON.stringify(m.map((x) => x.map(Math.round))));
    await p.click('[data-personne=c1]'); await p.waitForSelector('.fi-rendus'); const page = '#fi-dlg-personne';
    ok((await p.$$eval(`${page} .gr-form > .fi-liste > li`, (l) => l.map((x) => x.innerText.split('\n')[0]).join())) === 'Billet' && !(await p.$('.fi-rendus[open]')), t + 'en premier, seulement ce qui reste à rendre');
    await p.click('.fi-rendus summary'); const l = (await p.innerText('.fi-rendus')).replace(/\s+/g, ' '); ok(/Remboursés 2/.test(l) && /Repas Rendu le 13 juin( 2026)? 12,00/.test(l) && /Taxi Rendu le 13 juin( 2026)? 9,00/.test(l) && await p.locator('.fi-rendus li').count() === 2, t + 'une ligne par prêt remboursé, avec son intitulé ' + l);
    await p.click('[data-rendre=Repas]'); await p.waitForSelector(`${page} .gr-form > .fi-liste [data-dette=Repas]`); ok(await p.$('.fi-rendus[open]'), t + 'annuler un remboursement remet le prêt en haut'); ok(!err.length, t + 'aucune erreur ' + err.join(' | '));
  }));
  console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); await b.close(); process.exit(ko ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message); process.exit(1); });
