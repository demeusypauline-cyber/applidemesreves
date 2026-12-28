// Habitudes : calcul des séries (données inventées) et parcours cocher / décocher. Lancer : node tests/habitudes.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const m = await import('./habitudes/habitudes.js');
    // lundi 2026-03-02 ; repos le dimanche (0) ; fait du lundi 02 au vendredi 06 et le lundi 09 (le samedi 07 est manqué)
    const h = { id: 'h1', nom: 'Test', cible: 1, repos: [0], debut: '2026-03-02' };
    const fait = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-09'];
    const jours = new Map(fait.map((d) => [d, { h1: 1 }]));
    return { enCours: m.serieEnCours(h, jours, '2026-03-09'), record: m.record(h, jours, '2026-03-09'),
      avecSamedi: m.serieEnCours(h, new Map([...fait, '2026-03-07'].map((d) => [d, { h1: 1 }])), '2026-03-09'),
      aujourdhuiEnAttente: m.serieEnCours(h, jours, '2026-03-10'),
      taux: m.tauxSemaine([h], jours, '2026-03-02', '2026-03-08') };
  });
  ok(r.enCours === 1, 'Série en cours après un jour manqué : 1 (' + r.enCours + ')');
  ok(r.record === 5, 'Record : 5 (' + r.record + ')');
  ok(r.avecSamedi === 7, 'Le dimanche de repos ne casse pas la série : 7 (' + r.avecSamedi + ')');
  ok(r.aujourdhuiEnAttente === 1, 'Aujourd’hui pas encore fait ne casse pas la série (' + r.aujourdhuiEnAttente + ')');
  ok(Math.abs(r.taux - 5 / 6) < 1e-9, 'Taux de la semaine : 5 sur 6 jours attendus (' + r.taux + ')');
  await p.goto(ADRESSE + '#/habitudes/aujourdhui'); await p.waitForTimeout(500);
  await p.click('[data-ajouter], #hb-ajouter'); await p.fill('#hb-dlg input[name=nom]', 'Boire de l’eau'); await p.fill('#hb-dlg input[name=cible]', '2');
  await p.click('#hb-dlg [type=submit]'); await p.waitForTimeout(400);
  await p.click('[data-coche]'); await p.waitForTimeout(200);
  ok(/1 \/ 2/.test(await p.textContent('.hb-nom')), 'Le compteur passe à 1 sur 2');
  await p.click('[data-coche]'); await p.waitForTimeout(200);
  ok((await p.getAttribute('[data-coche]', 'aria-pressed')) === 'true', 'La cible atteinte coche l’habitude');
  await p.click('[data-coche]'); await p.waitForTimeout(200);
  ok((await p.getAttribute('[data-coche]', 'aria-pressed')) === 'false', 'Un toucher de plus la remet à zéro');
  // un oubli d'hier se coche ; un jour de repos ne compte pas
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), h = await import('./habitudes/habitudes.js'), a = h.aujourdhui(), j = new Date(a + 'T12:00:00').getDay(); await d.enregistrerObjet({ id: 'hz', nature: 'habitude', nom: 'Lire', moment: 'soir', cible: 1, repos: [j], debut: h.decaler(a, -5), cree: 1, modifie: 1 }); });
  await p.reload(); await p.waitForTimeout(500);
  ok(/0\s*sur 1/.test(await p.textContent('.hb-bilan')), 'Un jour de repos ne compte pas (' + (await p.textContent('.hb-bilan')) + ')');
  await p.click('[data-decaler="-1"]'); await p.click('[data-coche=hz]'); await p.waitForTimeout(200);
  ok(/Hier/.test(await p.textContent('.bt-jour h1')) && /1\s*sur 1/.test(await p.textContent('.hb-bilan')), 'Un oubli d’hier se coche');
  for (const o of ['series', 'stats']) { await p.goto(ADRESSE + '#/habitudes/' + o); await p.waitForTimeout(400); ok((await p.$$('.hb')).length === 1, 'L’onglet ' + o + ' s’affiche'); }
  const tj = await p.evaluate(async () => {
    const { tauxParJour } = await import('./habitudes/habitudes.js');
    const h = { id: 'a', cible: 1, debut: '2026-01-05', repos: [0] };   // débute un lundi, repos le dimanche
    const jours = new Map([['2026-01-05', { a: 1 }], ['2026-01-12', { a: 1 }], ['2026-01-06', {}], ['2026-01-13', { a: 1 }]]);
    return tauxParJour([h], jours, '2026-01-18', 2).map((x) => x === null ? '-' : Math.round(x * 100));
  });
  ok(tj.join() === '100,50,0,0,0,0,-', 'Réussite par jour de la semaine : lundi 100 %, mardi 50 %, dimanche en repos (' + tj.join() + ')');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
