// Santé, cycle, habitudes, journal : deux appareils qui notent le même jour gardent tout. Faux Drive en mémoire. Lancer : node tests/synchro-jour.js
const { chromium } = require('playwright');
const T = Date.UTC(2026, 11, 20); let echecs = 0, drive = []; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const fusion = (l) => { const m = Object.fromEntries(drive.map((o) => [o.id, o])); for (const o of l) if (!m[o.id] || (o.modifie || 0) > (m[o.id].modifie || 0) || (o.nature === 'chiffre' && m[o.id].nature !== 'chiffre')) m[o.id] = o; drive = Object.values(m); };
(async () => {
  const b = await chromium.launch();
  const appareil = async () => {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => ok(false, e.message));
    await p.route('https://script.google.com/**', (r) => {
      if (r.request().method() !== 'POST') return r.fulfill({ json: { objets: drive } });
      const j = JSON.parse(r.request().postData()); if (j.action === 'objets') fusion(j.objets);
      if (j.action === 'purger') drive = drive.filter((o) => o.nature === 'chiffre' || !j.paires.some((x) => x.id === o.id && drive.some((c) => c.id === x.hache && c.modifie >= o.modifie)));
      return r.fulfill({ json: { ok: true, objets: drive } });
    });
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(300);
    await p.evaluate(() => { localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); localStorage.setItem('reves-gr-sync-cle', 'c'); });
    return p;
  };
  const poser = (p, l) => p.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'); for (const o of l) await d.ecrireObjet(o); }, l);
  const sync = (p) => p.evaluate(async () => (await (await import('./garde-robe/synchro.js')).synchroniser()).etat);
  const lu = (p, id) => p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), id);
  const phrase = (p) => p.evaluate(() => localStorage.setItem('reves-gr-sync-phrase', 'phrase inventée'));
  const tel = await appareil(), tab = await appareil(), N = { nature: 'sante-jour', date: '2026-02-03', cree: 1 };
  drive = [{ ...N, id: 'sante-2026-02-03', forme: 2, modifie: 5 }];   // ancienne copie en clair, d'avant le chiffrement
  await poser(tel, [{ ...N, id: 'sante-2026-02-03', coucher: '23:00', lever: '07:00', coucherReel: true, leverReel: true, sommeil: 8, sommeilAuto: true, siestes: [{ coucher: '14:00', lever: '14:30' }], siesteDebut: '16:00', modifie: T + 100 },
    { ...N, id: 'sante-2026-02-04', date: '2026-02-04', coucher: '22:30', lever: '06:30', sommeil: 8, sommeilAuto: true, modifie: T + 110 }, { id: 'cycle-2026-02-03', nature: 'cycle', date: '2026-02-03', regles: true, humhum: false, cree: 1, modifie: T + 100 }, { id: 'hab-2026-02-03', nature: 'habitude-jour', date: '2026-02-03', faits: { a: 1, c: 3 }, modifie: T + 100 }, { id: 'page-2026-02-03', nature: 'page-journal', date: '2026-02-03', texte: 'Matin.', lumieres: ['un', '', ''], modifie: T + 100 }]);
  await poser(tab, [{ ...N, id: 'sante-2026-02-03', sommeil: null, humeur: 4, siestes: [{ coucher: '18:00', lever: '18:30' }], modifie: T + 200 }, { id: 'cycle-2026-02-03', nature: 'cycle', date: '2026-02-03', regles: false, humhum: true, cree: 1, modifie: T + 200 }, { id: 'hab-2026-02-03', nature: 'habitude-jour', date: '2026-02-03', faits: { b: 1, c: 1 }, modifie: T + 200 }, { id: 'page-2026-02-03', nature: 'page-journal', date: '2026-02-03', texte: 'Soir.', lumieres: ['', 'deux', ''], modifie: T + 200 }]);
  await sync(tel); await sync(tab); await sync(tel); ok(!drive.some((o) => /habitude|journal|chiffre/.test(o.nature)) && drive.some((o) => o.nature === 'cycle'), 'Sans phrase : la santé part, habitudes et journal restent sur l’appareil');
  const a = await lu(tel, 'sante-2026-02-03'), z = await lu(tab, 'sante-2026-02-03');
  ok(a.coucher === '23:00' && a.lever === '07:00' && a.humeur === 4 && a.siestes.length === 2 && a.sommeil === 9 && a.siesteDebut === '16:00', `Même jour sur deux appareils : nuit, siestes, humeur et durée réunies (${a.sommeil} h)`);
  ok(JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(z).sort()), 'Les deux appareils ont la même fiche');
  ok((await lu(tab, 'sante-2026-02-04'))?.sommeil === 8, 'La nuit notée seulement sur le téléphone arrive sur la tablette');
  await phrase(tel); await phrase(tab); await sync(tel); await sync(tab); await sync(tel);
  const c = await lu(tel, 'cycle-2026-02-03'), h = await lu(tel, 'hab-2026-02-03'); ok(c.regles && c.humhum && h.faits.a === 1 && h.faits.b === 1 && h.faits.c === 3, 'Cycle et habitudes du même jour réunis'); const pj = await lu(tel, 'page-2026-02-03'); ok(/Matin/.test(pj.texte) && /Soir/.test(pj.texte) && pj.lumieres.join() === 'un,deux,', 'Journal du même jour : les deux textes sont gardés');
  ok(drive.filter((o) => o.nature === 'chiffre').length === 2 && drive.filter((o) => o.nature === 'sante-jour').length === 2, 'Avec phrase : habitudes et journal chiffrés, santé inchangée');
  // effacer exprès une donnée n'est pas annulé par l'autre appareil
  const { coucher, lever, ...sans } = z; await poser(tab, [{ ...sans, sommeil: null, modifie: T + 5000 }]); await sync(tab); await sync(tel); const e = await lu(tel, 'sante-2026-02-03'); ok(!e.coucher && e.sommeil === null && e.humeur === 4, 'Nuit effacée exprès : elle reste effacée partout');
  // ensuite, une modification de chaque côté entre deux synchros
  await poser(tel, [{ ...e, coucher: '00:10', lever: '08:10', sommeilAuto: true, siestes: [], modifie: T + 6000 }]); await poser(tab, [{ ...(await lu(tab, 'sante-2026-02-03')), siestes: [], forme: 5, modifie: T + 7000 }]);
  await sync(tel); await sync(tab); await sync(tel); const f = await lu(tel, 'sante-2026-02-03'), g = await lu(tab, 'sante-2026-02-03'); ok(f.sommeil === 8 && f.forme === 5 && g.sommeil === 8 && g.forme === 5, 'Nuit sur l’un, forme sur l’autre : les deux restent');
  const avant = JSON.stringify(drive); await sync(tel); await sync(tab); ok(JSON.stringify(drive) === avant, 'Rien de neuf : rien ne repart');
  // effacé il y a longtemps sur un appareil : l'ancienne copie de l'autre ne le fait pas revenir
  await poser(tab, [{ ...N, id: 'sante-2026-02-09', date: '2026-02-09', humeur: 3, forme: 4, modifie: 50 }]); await poser(tel, [{ ...N, id: 'sante-2026-02-09', date: '2026-02-09', humeur: 3, modifie: T + 8000 }]);
  await sync(tab); await sync(tel); await sync(tab); ok(!(await lu(tab, 'sante-2026-02-09')).forme && !(await lu(tel, 'sante-2026-02-09')).forme, 'Une vieille copie ne fait pas revenir ce qui a été effacé');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
