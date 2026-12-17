// Bien-être : calculs (jeu inventé), respiration, gratitude. Lancer : node tests/bienetre.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const m = await import('./bienetre/bienetre.js');
    return { cycles: EXERCICES_CYCLES(m), serie: m.serieJours(['2026-03-10', '2026-03-09', '2026-03-08', '2026-03-05'], '2026-03-10'), serieHier: m.serieJours(['2026-03-09', '2026-03-08'], '2026-03-10'), serieCassee: m.serieJours(['2026-03-08'], '2026-03-10'), chrono: m.minutes(605) };
    function EXERCICES_CYCLES(m) { return m.EXERCICES.map((e) => m.dureeCycle(e)).join(',') + '|' + m.cyclesPour(m.EXERCICES[0], 180) + '|' + m.cyclesPour(m.EXERCICES[2], 60); }
  });
  ok(r.cycles === '10,16,19|18|3', 'Durées des cycles et nombre de cycles (' + r.cycles + ')');
  ok(r.serie === 3, 'Série de 3 jours (' + r.serie + ')');
  ok(r.serieHier === 2, 'Aujourd’hui sans séance ne casse pas la série (' + r.serieHier + ')');
  ok(r.serieCassee === 0, 'Un jour manqué casse la série (' + r.serieCassee + ')');
  ok(r.chrono === '10:05', 'Format du chrono (' + r.chrono + ')');
  await p.goto(ADRESSE + '#/bien-etre/respirer'); await p.waitForTimeout(500);
  await p.click('[data-duree="60"]'); await p.click('#be-go'); await p.waitForTimeout(700);
  ok((await p.textContent('#be-texte')) === 'Inspire', 'La respiration commence par « Inspire »');
  ok((await p.getAttribute('#be-go', 'aria-label')) === 'Arrêter', 'Le bouton devient « Arrêter »');
  await p.click('#be-go'); await p.waitForTimeout(200);
  ok((await p.textContent('#be-texte')) === 'Prêt', 'Arrêter remet « Prêt »');
  await p.goto(ADRESSE + '#/bien-etre/gratitude'); await p.waitForTimeout(500);
  await p.fill('.be-ligne[data-i="0"]', 'Un bon café'); await p.waitForTimeout(700);
  await p.reload(); await p.waitForTimeout(600);
  ok((await p.inputValue('.be-ligne[data-i="0"]')) === 'Un bon café', 'La gratitude du jour est enregistrée');
  for (const o of ['mediter']) { await p.goto(ADRESSE + '#/bien-etre/' + o); await p.waitForTimeout(400); ok((await p.$$('.be')).length === 1, 'L’onglet ' + o + ' s’affiche'); }
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
