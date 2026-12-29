// Santé et Sport (données inventées) : changement d'heure, score de nuit, comparaisons, poids, export, charge, records, séance guidée. Lancer : node tests/sante-sport.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', acceptDownloads: true }), p = await ctx.newPage();
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const so = await import('./sante/sommeil.js'), li = await import('./sante/liens.js'), st = await import('./sante/statistiques.js'), sp = await import('./sport/index.js'), ca = await import('./sport/calisthenie.js'), se = await import('./sport/seance.js');
    const nuits = Array.from({ length: 8 }, (_, i) => ({ date: `2026-03-0${i + 1}`, coucher: '23:00', lever: '07:00', sommeil: 8, reveil: 'spontane' }));
    const jours = Array.from({ length: 16 }, (_, i) => ({ v: i % 2 ? 4 : 2, g: !!(i % 2) }));
    return { hiver: so.duree('23:00', '07:00', '2026-10-25'), ete: so.duree('23:00', '07:00', '2026-03-29'), normal: so.duree('23:00', '07:00', '2026-03-10'), apres: so.duree('01:30', '09:00', '2026-03-10'), sansDate: so.duree('23:00', '07:00'),
      parfait: li.scoreNuit(nuits[7], nuits, 8), courte: li.scoreNuit({ date: '2026-03-09', coucher: '03:00', sommeil: 3, reveil: 'alarme' }, nuits, 8).score, seule: li.scoreNuit({ date: '2026-03-01', sommeil: 6 }, [], 8), rien: li.scoreNuit({ date: '2026-03-01' }, [], 8), longue: li.scoreNuit({ date: '2026-03-01', sommeil: 14 }, [], 8).score,
      comp: li.comparer(jours, (x) => x.v, (x) => x.g), peu: li.comparer(jours.slice(0, 10), (x) => x.v, (x) => x.g), t: li.tendance([[1, 1], [2, 2], [3, 3]]).a, plat: li.tendance([[1, 1], [1, 2]]),
      mobile: st.moyenneMobile([{ date: '2026-03-01', poids: 60 }, { date: '2026-03-05', poids: 62 }, { date: '2026-03-20', poids: 61 }]).map((x) => x.v).join(),
      csv: li.csvSante(li.tableauSante([{ nature: 'cycle', date: '2026-03-02', regles: true }, { nature: 'sante-jour', date: '2026-03-02', sommeil: 7.5, humeur: 4 }, { nature: 'corps', date: '2026-03-04', poids: 60 }, { nature: 'page-journal', date: '2026-03-04', texte: 'secret' }, { nature: 'corps', date: '2025-01-01', poids: 50 }], '2026-03-01', '2026-03-31')),
      charge: sp.charge([{ nature: 'seance-sport', date: '2026-03-10', duree: 60, intensite: 3 }, { nature: 'seance-sport', date: '2026-03-03', duree: 30 }], '2026-03-11', 3).join(), double: sp.surcharge([0, 100, 100, 100, 100, 250]), pas: sp.surcharge([0, 100, 100, 100, 100, 150]), debut: sp.surcharge([0, 0, 0, 0, 100, 900]),
      record: ca.record({ essais: [{ id: 'a', valeur: 5, date: '2026-01-01' }, { id: 'b', valeur: 9, date: '2026-02-01' }, { id: 'c', valeur: 9, date: '2026-03-01' }] }).id, unSeul: ca.record({ essais: [{ valeur: 5 }] }),
      etapes: se.etapes({ exercices: [{ id: 'x', series: 2, valeur: 10 }, { id: 'y', series: 1, valeur: 30 }] }).map((e) => e.id + e.serie).join() };
  });
  ok(r.hiver === 9 && r.ete === 7 && r.normal === 8 && r.apres === 7.5 && r.sansDate === 8, 'Durées exactes aux changements d’heure (' + [r.hiver, r.ete, r.normal, r.apres] + ')');
  ok(r.parfait.score === 100 && r.parfait.parts.length === 3 && r.courte < 25 && r.seule.score > 0 && r.seule.score < 100 && r.rien === null && r.longue === 100, 'Score toujours entre 0 et 100 (' + [r.parfait.score, r.courte, r.seule.score, r.longue] + ')');
  ok(r.comp.oui === 4 && r.comp.non === 2 && r.peu === null, 'Comparaison : seulement avec 14 jours'); ok(Math.abs(r.t - 1) < 1e-9 && r.plat === null, 'Tendance'); ok(r.mobile === '60,61,61', 'Poids : moyenne mobile sur 7 jours (' + r.mobile + ')');
  ok(r.csv === '\uFEFFDate;Règles;Douleur;Coucher;Lever;Sommeil (h);Humeur;Forme;Poids (kg)\r\n02/03/2026;oui;;;;7,5;Bonne;;\r\n04/03/2026;;;;;;;;60', 'Export médecin : la période, rien du journal'); 
  ok(r.charge === '0,60,180' && r.double && !r.pas && !r.debut, 'Charge et surcharge (' + r.charge + ')'); ok(r.record === 'b' && r.unSeul === null, 'Record'); ok(r.etapes === 'x1,x2,y1', 'Déroulé de la séance');
  await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), t = Date.now(), iso = (n) => { const x = new Date(); x.setDate(x.getDate() - n); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
    for (let i = 0; i < 20; i++) { await d.ecrireObjet({ id: 'sante-' + iso(i), nature: 'sante-jour', date: iso(i), coucher: '23:00', lever: '07:00', sommeil: 6 + (i % 4), sommeilAuto: false, forme: 1 + (i % 4), humeur: i % 2 ? 4 : 3, cree: t, modifie: t }); if (i % 2) await d.ecrireObjet({ id: 's' + i, nature: 'seance-sport', sport: 'z', date: iso(i), duree: 40, intensite: 3, cree: t, modifie: t }); }
    for (const [i, k] of [[1, 60], [10, 61], [30, 62]]) await d.ecrireObjet({ id: 'corps-' + iso(i), nature: 'corps', date: iso(i), poids: k, taille: 165, cree: t, modifie: t });
  });
  await p.goto(ADRESSE + '#/sante/agenda'); await p.waitForSelector('[data-vue=sommeil]'); await p.click('[data-vue=sommeil]'); await p.waitForTimeout(500);
  ok((await p.$$('.sa-score')).length === 1 && /Ma forme et mes nuits/.test(await p.textContent('#sa-stats')) && /Ma forme après le sport/.test(await p.textContent('#sa-stats')), 'Score, nuage et sport dans les statistiques');
  await p.click('[data-vue=humeur]'); await p.waitForTimeout(400); ok(/Mon humeur et le sport/.test(await p.textContent('#sa-stats')), 'Humeur et sport');
  await p.click('[data-vue=poids]'); await p.waitForTimeout(400); ok(/Minimum\s*60 kg/.test(await p.textContent('#sa-stats')), 'Poids sur un an, minimum et maximum');
  await p.click('#sa-plus'); await p.fill('[name=zoneMin]', '40'); await p.fill('[name=zoneMax]', '62'); await p.click('#co-dlg-mesure [data-fermer]'); await p.waitForTimeout(300); ok(/kg pour ta taille/.test(await p.textContent('#co-erreur')), 'Zone trop basse refusée');
  await p.fill('[name=zoneMin]', '55'); await p.click('#co-dlg-mesure [data-fermer]'); await p.waitForTimeout(500); ok((await p.$$('.sa-zone')).length === 1, 'La zone visée s’affiche');
  await p.click('#sa-export'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-export=csv]')]); ok(/^sante-.*\.csv$/.test(dl.suggestedFilename()), 'Tableau téléchargé');
  await p.evaluate(() => { window.print = () => { window.__imp = document.querySelector('#gr-impression')?.innerText ?? ''; window.dispatchEvent(new Event('afterprint')); }; }); await p.click('#sa-export'); await p.click('[data-export=pdf]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Suivi de santé/.test(window.__imp) && !document.querySelector('#gr-impression')), 'PDF : le document s’imprime puis disparaît');
  await p.goto(ADRESSE + '#/sport/sports'); await p.waitForTimeout(500); ok(/Charge/.test(await p.textContent('.sp-accueil')), 'La charge s’affiche');
  await p.goto(ADRESSE + '#/sport/sports/sport-calisthenie'); await p.waitForSelector('[data-exo]'); await p.click('[data-exo="exo-pompes"]');
  for (const v of ['5', '8']) { await p.fill('#ca-dlg-exo [name=valeur]', v); await p.click('#ca-dlg-exo [type=submit]'); await p.waitForTimeout(300); }
  ok((await p.$$('#ca-dlg-exo .ca-trophee')).length === 1 && (await p.$$('.ca-progression')).length === 1 && /Nouveau record/.test(await p.textContent('#gr-toast')), 'Record battu : trophée et courbe'); await p.click('#ca-dlg-exo [data-fermer]').catch(() => {}); await p.evaluate(() => document.querySelector('#ca-dlg-exo').close());
  await p.click('#ca-seances'); await p.fill('#sp-dlg-programme [name=nom]', 'Courte'); await p.fill('#sp-dlg-programme [name=repos]', '1');
  await p.evaluate(() => { const s = document.querySelector('#sp-dlg-programme [name=exo]'); s.value = 'exo-pompes'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.fill('[data-s]', '2'); await p.click('#sp-dlg-programme [type=submit]'); await p.waitForTimeout(400);
  await p.click('[data-lancer]'); await p.click('[data-go=fait]'); ok(/Repos/.test(await p.textContent('#sp-dlg-seance h1')), 'Après une série : repos minuté'); await p.waitForTimeout(1500);
  ok(/Série 2 \/ 2/.test(await p.textContent('#sp-dlg-seance')), 'Le repos fini, la série suivante arrive'); await p.click('[data-go=fait]'); await p.waitForTimeout(200); await p.click('#sp-dlg-seance [type=submit]'); await p.waitForTimeout(300);
  ok(await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).some((o) => o.nature === 'seance-sport' && o.sport === 'sport-calisthenie' && o.duree >= 1 && o.intensite === 3)), 'La séance est enregistrée');
  await p.click('#ca-seances'); await p.waitForTimeout(300); await p.screenshot({ path: process.env.S ? process.env.S + '/nuit/M-seances.png' : '/dev/null', type: 'png' }).catch(() => {}); await p.click('[data-faite]'); await p.fill('#sp-dlg-faite [name=duree]', '25'); await p.click('#sp-dlg-faite [type=submit]'); await p.waitForTimeout(400);
  ok(/25 min/.test(await p.textContent('#sp-dlg-programmes')), 'Une séance faite se corrige'); await p.click('[data-faite]'); await p.click('#sp-dlg-faite [data-supprimer]'); await p.waitForTimeout(400);
  ok(await p.evaluate(async () => !(await (await import('./garde-robe/donnees.js')).tousLesObjets()).some((o) => o.nature === 'seance-sport' && o.sport === 'sport-calisthenie' && !o.supprime)), 'Une séance faite se supprime');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
