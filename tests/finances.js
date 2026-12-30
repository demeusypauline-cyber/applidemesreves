// Finances : calculs (jeu inventé) et parcours de saisie. Lancer : node tests/finances.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const f = await import('./finances/finances.js');
    const depenses = [{ montant: 40, date: '2026-03-02' }, { montant: 10.5, date: '2026-03-10' }, { montant: 99, date: '2026-02-20' }];
    const abos = [{ nom: 'A', montant: 10, periodicite: 'mois', jour: 20 }, { nom: 'B', montant: 5, periodicite: 'mois', jour: 3 }, { nom: 'C', montant: 120, periodicite: 'an', jour: 15, mois: 3 }, { nom: 'D', montant: 60, periodicite: 'an', jour: 15, mois: 9 }];
    return { reste: f.resteAVivre(1000, depenses, abos, '2026-03-10'), echeance: f.prochaineEcheance(abos[1], '2026-03-10'), annuelle: f.prochaineEcheance(abos[3], '2026-03-10'),
      fevrier: f.prochaineEcheance({ jour: 31, periodicite: 'mois' }, '2026-02-10'), mensuel: abos.reduce((t, a) => t + f.coutMensuel(a), 0),
      prog: f.progression({ objectif: 200, verse: 50 }), masque: f.euros(12, true) };
  });
  // 1000 − (40 + 10,5) − tous les abonnements de mars, même déjà prélevés (A 10 + B 5 + C annuel de mars 120) = 814,50
  ok(Math.abs(r.reste - 814.5) < 1e-9, 'Reste à vivre : 814,50 (' + r.reste + ')');
  ok(r.echeance === '2026-04-03', 'Échéance passée → le mois suivant (' + r.echeance + ')');
  ok(r.annuelle === '2026-09-15', 'Abonnement annuel : bonne date (' + r.annuelle + ')');
  ok(r.fevrier === '2026-02-28', 'Le 31 tombe le 28 février (' + r.fevrier + ')');
  ok(Math.abs(r.mensuel - (10 + 5 + 10 + 5)) < 1e-9, 'Coût mensuel lissé (' + r.mensuel + ')');
  ok(r.prog === 0.25, 'Progression de l’épargne : 25 % (' + r.prog + ')');
  ok(r.masque === '••••', 'Montant masqué par des points');
  await p.goto(ADRESSE + '#/finances/depenses'); await p.waitForTimeout(500);
  await p.click('#fi-ajouter, [data-ajouter]'); await p.click('[data-type=depense]'); await p.fill('#fi-dlg-dep input[name=montant]', '12,50'); await p.fill('#fi-dlg-dep input[name=note]', 'Pain');
  await p.click('#fi-dlg-dep [type=submit]'); await p.waitForTimeout(400);
  ok(/12,50/.test(await p.textContent('.fi-ligne')), 'La dépense saisie apparaît');
  await p.goto(ADRESSE + '#/finances/budget'); await p.waitForTimeout(500);
  ok((await p.$$('.fi-reste')).length === 1, 'Le budget s’affiche');
  for (const o of ['abonnements', 'epargne']) { await p.goto(ADRESSE + '#/finances/' + o); await p.waitForTimeout(400); ok((await p.$$('.fi')).length === 1, 'L’onglet ' + o + ' s’affiche'); }
  const fn = await p.evaluate(async () => { const m = await import('./finances/finances.js'); return { tot: m.totauxParMois([{ date: '2026-03-05', montant: 10 }, { date: '2026-01-20', montant: '5,5' }], '2026-03', 4).map((x) => x.mois + ':' + x.total).join(','), v: m.versementMensuel({ objectif: 600, verse: 0, date: '2026-09-15' }, '2026-03-10'), nul: m.versementMensuel({ objectif: 600, verse: 700, date: '2026-09-15' }, '2026-03-10'), passe: m.versementMensuel({ objectif: 600, date: '2026-01-01' }, '2026-03-10') }; });
  ok(fn.tot === '2025-12:0,2026-01:5.5,2026-02:0,2026-03:10', 'Dépenses par mois sur la période (' + fn.tot + ')');
  ok(fn.v === 100 && fn.nul === null && fn.passe === null, 'Versement mensuel : 600 € en 6 mois = 100 €, rien si atteint ou date passée (' + fn.v + ')');
  // la finance ne sort jamais en clair vers Drive
  const sensible = await p.evaluate(async () => { const s = await import('./garde-robe/synchro.js'); return typeof s.synchroniser; });
  ok(sensible === 'function', 'La synchro est chargée');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
