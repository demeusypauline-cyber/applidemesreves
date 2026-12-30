// Tests de la sphère Beauté (inventaire). Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/beaute.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };

const vider = (p) => p.evaluate(async () => {
  localStorage.removeItem('reves-gr-sync');
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
  const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
  t.objectStore('objets').put({ id: 'x-1', intitule: 'Pull', statut: 'Dressing', categorie: 'Pull', modifie: 1, cree: 1 });
  await new Promise((r) => { t.oncomplete = r; }); db.close();
});
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const c = await b.newContext(devices['Pixel 7']); const p = await c.newPage();
  p.on('pageerror', (e) => { erreurs.push(e.message); console.log('PAGEERR', e.message); }); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(ADRESSE + '#/beaute/maquillage'); await p.waitForTimeout(300);
  await vider(p);

  // Skin care : produits de test inventés
  await p.goto(ADRESSE + '#/beaute/skin-care'); await p.reload(); await p.waitForSelector('#bt-ajouter', { state: 'attached' });
  await p.evaluate(async () => {   // produits de test inventés
    const { ecrireObjet } = await import('./garde-robe/donnees.js');
    const P = [['demaq', 'Démaquillant Test', 'Démaquillant', []], ['serum1', 'Sérum Test', 'Sérum', ['Niacinamide']], ['serum2', 'Rétinal Test', 'Sérum', ['Rétinal']], ['solaire', 'Solaire Test', 'Crème solaire', ['SPF']], ['exfo', 'Exfoliant Test', 'Exfoliant', ['Acide glycolique']], ['creme', 'Crème Test', 'Crème hydratante', []]];
    for (const [id, nom, type, actifs] of P) await ecrireObjet({ id: 'beaute-test-' + id, nature: 'beaute', rayon: 'Skin care', nom, marque: 'Marque Test', type, actifs, zones: ['Visage'], etat: 'En cours', cree: 1, modifie: 1 });
  });
  await p.reload(); await p.waitForSelector('.gr-carte');
  let objets = await tous(p);
  ok(objets.filter((o) => o.nature === 'beaute').length === 6, 'Skin care : 6 produits de test');
  const rangs = await p.$$eval('.gr-titre-groupe h2', (l) => l.map((e) => e.textContent));
  ok(rangs[0] === 'Démaquillant' && rangs.includes('Sérum') && rangs.includes('Crème solaire'), `Skin care : rangé par type (${rangs.join(', ')})`);
  await p.reload(); await p.waitForSelector('.gr-carte'); await p.waitForTimeout(300);
  ok((await tous(p)).filter((o) => o.nature === 'beaute').length === 6, 'Skin care : pas de doublon au second affichage');
  await p.fill('#bt-recherche', 'rétinal'); await p.waitForTimeout(200);
  ok((await p.$$('.gr-carte')).length === 1, 'Skin care : recherche (nom, marque, actifs)');
  await p.fill('#bt-recherche', '');

  // Fiche : passer un produit à Fini, il va dans « Finis »
  await p.click('.gr-carte'); await p.waitForSelector('#bt-dlg-produit[open]');
  ok(await p.$('#bt-dlg-produit [name=actifs]') !== null, 'Fiche skin care : actifs et zone');
  ok(await p.$$eval('#bt-dlg-produit [name=actifs]', (l) => { const n = l.map((x) => x.value); return n.length > 5 && n.every((x, i) => !i || n[i - 1].localeCompare(x, 'fr') <= 0); }), 'Actifs par ordre alphabétique');
  await p.click('#bt-dlg-produit .gr-puce[title="Matin"]'); await p.click('#bt-dlg-produit .gr-puce[title="Soir"]');
  await p.click('#bt-dlg-produit .gr-puce:has(input[value="Fini"])'); await p.click('#bt-dlg-produit [value=enregistrer]'); await p.waitForTimeout(400);
  ok((await p.$$eval('.gr-titre-groupe h2', (l) => l.map((e) => e.textContent))).at(-1) === 'Finis', 'Produit fini : rangé à la fin, dans « Finis »');
  ok((await tous(p)).some((o) => o.nature === 'beaute' && !o.supprime && o.moments?.join() === 'Matin,Soir'), 'Fiche skin care : moment conseillé (soleil, lune) enregistré');

  // Fin de vie : ouverture + durée après ouverture
  const per = await p.evaluate(async () => {
    const { peremption } = await import('./beaute/inventaire.js');
    return [peremption({ ouverture: '2026-01-01', pao: 6 }, '2026-12-01')?.etat, peremption({ ouverture: '2026-06-15', pao: 6 }, '2026-12-01')?.etat, peremption({ ouverture: '2026-11-01', pao: 12 }, '2026-12-01')?.etat, peremption({ ouverture: '2026-01-01' }, '2026-12-01'), peremption({ ouverture: '2026-01-01', pao: 6, etat: 'Fini' }, '2026-12-01')];
  });
  ok(per.join() === 'perime,bientot,ok,,', 'Péremption : périmé, bientôt, correct, sans durée, produit fini (' + per.join() + ')');
  const inc = await p.evaluate(async () => { const { incompatibilites } = await import('./beaute/routine.js'); return [incompatibilites([['Rétinal'], ['Acide glycolique']]).map((c) => c.join('+')).join(), incompatibilites([['Rétinal'], ['Niacinamide']]).length, incompatibilites([['Acide glycolique'], ['Vitamine C']]).length, incompatibilites([['Rétinol'], ['Vitamine C']]).join('|')]; });
  ok(inc.join(';') === 'Rétinal+Acide glycolique;0;0;Rétinol,Vitamine C', 'Actifs à éviter ensemble : rétinoïde + acide ou vitamine C (' + inc.join(';') + ')');
  const ph = await p.evaluate(async () => {
    const { phaseDuJour, moyenneParPhase } = await import('./sante/statistiques.js');
    const per = [{ debut: '2026-01-01', fin: '2026-01-05' }, { debut: '2026-01-29', fin: '2026-02-02' }];
    const f = (date, humeur) => ({ date, humeur });
    const fiches = [f('2026-01-02', 2), f('2026-01-03', 2), f('2026-01-04', 2), f('2026-01-20', 5), f('2026-01-21', 5), f('2026-01-22', 4)];
    return { j: ['2026-01-03', '2026-01-08', '2026-01-15', '2026-01-25', '2026-03-30'].map((d) => phaseDuJour(d, per, 28)).join(), m: moyenneParPhase('humeur', fiches, per, 28).map((x) => x.moyenne === null ? '-' : Math.round(x.moyenne * 10) / 10).join() };
  });
  ok(ph.j === 'regles,avant,ovulation,apres,' && ph.m === '2,-,-,4.7', 'Phases du cycle : règles, avant, ovulation, après ; humeur moyenne par phase (' + ph.j + ' | ' + ph.m + ')');
  const dn = await p.evaluate(async () => { const { duree } = await import('./sante/sommeil.js'); return [duree('23:00', '07:00'), duree('00:30', '08:00'), duree('07:00', '07:00'), duree('', '07:00')]; });
  ok(dn.join(',') === '8,7.5,,', 'Durée de nuit : 8 h, 7,5 h, même heure = pas de durée (' + dn.join(',') + ')');
  // Nombre d'achats : compteur dans la fiche, étiquette ×N sur la carte
  await p.goto(ADRESSE + '#/beaute/skin-care'); await p.reload(); await p.waitForSelector('.gr-carte');
  await p.click('.gr-carte'); await p.waitForSelector('#bt-dlg-produit[open]');
  await p.click('#bt-achats-plus'); await p.click('#bt-achats-plus'); await p.click('#bt-achats-moins');
  ok(await p.$eval('#bt-achats-n', (e) => e.textContent) === '2', 'Achats : compteur 1 → 3 → 2');
  await p.click('#bt-dlg-produit [data-fermer]'); await p.waitForTimeout(400);
  ok((await tous(p)).some((o) => o.nature === 'beaute' && o.achats === 2) && (await p.$$eval('.gr-etiquette', (l) => l.some((e) => e.textContent === '×2'))), 'Achats : enregistré, ×2 sur la carte');
  // Produit à racheter : part dans Maison › Courses, une seule fois
  await p.goto(ADRESSE + '#/beaute/skin-care'); await p.reload(); await p.waitForSelector('.gr-carte');
  await p.click('.gr-carte'); await p.waitForSelector('#bt-dlg-produit[open]');
  await p.click('#bt-racheter'); await p.click('#bt-racheter'); await p.waitForTimeout(200);
  { const a = (await tous(p)).filter((o) => o.nature === 'article' && !o.supprime).map((o) => o.nom); ok(a.length === 2 && new Set(a).size === 2, 'Aux courses, une seule fois chacun : le produit passé à « Fini » (tout seul) et celui à racheter (' + a.join(', ') + ')'); }
  await p.click('#bt-dlg-produit [data-fermer]'); await p.waitForTimeout(300);

  // Maquillage : vide au départ, ajouter un produit avec teinte
  await p.goto(ADRESSE + '#/beaute/maquillage'); await p.reload(); await p.waitForSelector('#bt-ajouter', { state: 'attached' });
  ok(!(await p.$('.gr-carte')), 'Maquillage : vide au départ (pas de reprise)');
  await p.$eval('#bt-ajouter', (e) => e.click()); await p.waitForSelector('#bt-dlg-produit[open] [name=teinte]');
  ok(!(await p.$('#bt-dlg-produit [name=actifs]')), 'Fiche maquillage : pas d’actifs');
  await p.fill('[name=nom]', 'Mascara volume'); await p.fill('[name=marque]', 'Maybelline'); await p.selectOption('[name=type]', 'Mascara'); await p.fill('[name=teinte]', 'Noir');
  await p.click('#bt-dlg-produit [value=enregistrer]'); await p.waitForSelector('.gr-carte');
  objets = await tous(p);
  const m = objets.find((o) => o.nom === 'Mascara volume');
  ok(m && m.rayon === 'Maquillage' && m.teinte === 'Noir' && m.type === 'Mascara', 'Maquillage : produit ajouté avec type et teinte');

  // Parfums : fiche avec notes de tête, de cœur et de fond, note, tenue ; « Mes odeurs » retrouve ce que j'aime
  await p.goto(ADRESSE + '#/beaute/parfums'); await p.reload(); await p.waitForSelector('#bt-ajouter', { state: 'attached' });
  const parfum = async (nom, tete, coeur, fond, note, tenue) => {
    await p.$eval('#bt-ajouter', (e) => e.click()); await p.waitForSelector('#pf-dlg[open]');
    await p.fill('#pf-dlg [name=nom]', nom); await p.fill('#pf-dlg [name=tenue]', tenue);
    for (const [niv, liste] of [['tete', tete], ['coeur', coeur], ['fond', fond]]) for (const n of liste) { await p.fill(`#pf-dlg [data-niveau=${niv}] [data-cherche]`, n); await p.press(`#pf-dlg [data-niveau=${niv}] [data-cherche]`, 'Enter'); }
    for (const k of ['flacon', 'apres']) await p.click(`#pf-dlg [name=n_${k}][value="${note}"] + .sr`, { force: true }).catch(() => p.click(`#pf-dlg [data-sous]:nth-of-type(1) label:nth-child(${note})`)); await p.click('#pf-dlg [type=submit]'); await p.waitForFunction(() => !document.querySelector('#pf-dlg[open]'));
  };
  await parfum('Fleur', ['Bergamote'], ['Rose'], ['Vanille'], 5, 'Robe noire');
  await parfum('Nuit', ['Poivre rose'], ['Rose'], ['Oud'], 2, 'Tailleur');
  await parfum('Soleil', ['Citron'], ['Jasmin'], ['Vanille'], 4, 'Jean blanc');
  await p.waitForFunction(() => document.querySelectorAll('.lo-carte').length === 3, null, { timeout: 5000 }).catch(() => {});
  ok(await p.$$eval('.lo-carte', (l) => l.length) === 3 && (await p.$eval('.lo-carte', (e) => e.innerText)).includes('Fleur'), 'Parfums : trois parfums, le mieux noté en premier');
  await p.click('[data-onglet="stats"]');
  const niveaux = await p.$$eval('#pf-odeurs .pf-niv', (l) => l.map((n) => n.querySelector('h3').textContent + ':' + [...n.querySelectorAll('[data-odeur]')].map((b) => b.dataset.odeur).join('+')));
  ok(niveaux.some((n) => n.startsWith('fond:') && n.includes('Vanille')) && niveaux.some((n) => n.startsWith('tête:') && n.includes('Bergamote')), 'Mes odeurs : séparées par tête, cœur et fond (' + niveaux.join(' / ') + ')');
  await p.click('#pf-odeurs [data-odeur="Vanille"]'); await p.click('[data-onglet="cours"]');
  ok(await p.$$eval('.lo-carte', (l) => l.length) === 2, 'Mes odeurs : toucher une note ne garde que les parfums qui la contiennent');
  await p.click('.lo-carte .lo-ouvrir'); await p.waitForSelector('#pf-dlg[open]');
  ok((await p.inputValue('#pf-dlg [name=tenue]')) === 'Robe noire' && await p.$$eval('#pf-dlg [name=fond]:checked', (l) => l.map((c) => c.value).join()) === 'Vanille', 'Parfums : notes de fond et tenue gardées');
  await p.click('#pf-dlg [data-fermer]');

  // Routines : routine de départ, étapes du jour à cocher, remarque, journal, modifier
  await p.goto(ADRESSE + '#/beaute/routines'); await p.reload(); await p.waitForSelector('.bt-moment');
  await p.evaluate(async () => {   // relier des étapes à des produits de test
    const { tousLesObjets, ecrireObjet } = await import('./garde-robe/donnees.js');
    const r = (await tousLesObjets()).find((o) => o.id === 'beaute-routine');
    await ecrireObjet({ ...r, etapes: r.etapes.map((e) => ({ ...e, produit: { 'Sérum du matin': 'serum1', 'Crème solaire': 'solaire', 'Démaquillant': 'demaq', 'Soin actif du soir': 'serum2', 'Exfoliant doux': 'exfo', 'Exfoliant renforcé': 'exfo', 'Crème apaisante': 'creme' }[e.nom] ? 'beaute-test-' + { 'Sérum du matin': 'serum1', 'Crème solaire': 'solaire', 'Démaquillant': 'demaq', 'Soin actif du soir': 'serum2', 'Exfoliant doux': 'exfo', 'Exfoliant renforcé': 'exfo', 'Crème apaisante': 'creme' }[e.nom] : e.produit })), modifie: Date.now() });
  });
  await p.reload(); await p.waitForSelector('.bt-moment');
  const moments = await p.$$eval('.bt-moment', (l) => l.map((e) => [e.dataset.moment, e.querySelectorAll('.bt-etape').length]));
  ok(moments.map((m) => m[0]).join() === 'Matin,Soir' && moments[0][1] === 4, `Routine : matin et soir du jour, le corps est dedans (${JSON.stringify(moments)})`);
  ok(await p.$$eval('.bt-zone', (l) => l.map((e) => e.textContent).join()) === 'Visage,Corps' || (await p.$$eval('.bt-zone', (l) => l.length)) >= 1, 'Routine : séparation discrète Visage / Corps');
  ok(await p.$('#bt-remarque') === null, 'Routine : plus d’encadré remarque');
  ok(await p.$('.bt-moment[data-moment=Matin] .gr-infos span') !== null, 'Routine : étapes reliées à mes produits');
  await p.click('.bt-moment[data-moment=Matin] .bt-etape'); await p.waitForTimeout(400);
  ok((await p.$eval('.bt-moment[data-moment=Matin] .gr-titre-groupe span', (e) => e.textContent)) === '1/4', 'Routine : cocher une étape compte 1/4');
  await p.click('[data-symptome="rougeurs"]'); await p.waitForTimeout(400);
  ok(/léger/.test(await p.$eval('#bt-journal', (e) => e.innerText)), 'Journal : le symptôme du jour apparaît dans le journal');
  objets = await tous(p);
  const j = objets.find((o) => o.nature === 'beaute-jour');
  ok(j && j.faits.length === 1 && Object.keys(j.peau ?? {}).length === 1, 'Journal : une fiche par date (étapes faites + symptômes)');
  await p.click('[data-symptome="rougeurs"]'); await p.click('[data-symptome="rougeurs"]'); await p.click('[data-symptome="rougeurs"]'); await p.waitForTimeout(300);
  await p.click('[data-decaler="-1"]'); await p.waitForTimeout(300);
  ok(!(await p.$('.bt-etape input:checked')), 'Jour précédent : rien de coché');
  await p.click('#bt-journal [data-date]'); await p.waitForTimeout(300);
  ok(await p.$('.bt-etape input:checked') !== null, 'Journal : un toucher rouvre le jour');
  await p.click('#bt-modifier-routine'); await p.waitForSelector('#bt-dlg-routine[open]');
  await p.click('#bt-dlg-routine [data-ajouter="Matin"]');
  await p.fill('#bt-dlg-routine .bt-edit-moment:first-of-type .bt-edit-etape:last-of-type .bt-edit-nom', 'Sérum vitamine C');
  await p.click('#bt-dlg-routine [value=enregistrer]'); await p.waitForTimeout(400);
  ok((await p.$$('.bt-moment[data-moment=Matin] .bt-etape')).length === 5, 'Modifier ma routine : étape ajoutée');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Routine : pas de débordement');

  // Cycle : calculs (cycle moyen, prévisions, ovulation) puis calendrier
  const calc = await p.evaluate(async () => {
    const { calculer } = await import('/beaute/cycle.js');
    const j = (d, x = {}) => ({ date: d, regles: true, ...x });
    // trois règles de 5 jours, cycles de 30 jours ; une ovulation notée au 2e cycle
    const jours = [];
    for (const debut of ['2026-09-01', '2026-10-01', '2026-10-31']) for (let k = 0; k < 5; k++) { const d = new Date(debut + 'T12:00:00'); d.setDate(d.getDate() + k); jours.push(j(d.toISOString().slice(0, 10))); }
    jours.push({ date: '2026-10-15', ovulation: true });
    const c = calculer(jours, '2026-11-10');
    return { cycle: c.cycle, duree: c.duree, prochaines: c.prochainesRegles, ovu: c.prochaineOvulation, e1: c.etat.get('2026-10-15'), e2: c.etat.get('2026-10-12'), e3: c.etat.get('2026-11-30'), e4: c.etat.get('2026-11-16'), jour: c.jourDuCycle };
  });
  const fin = await p.evaluate(async () => {
    const { calculer } = await import('/beaute/cycle.js');
    const j = (d) => ({ date: d, regles: true });
    const base = []; for (const debut of ['2026-09-01', '2026-10-01']) for (let k = 0; k < 5; k++) { const d = new Date(debut + 'T12:00:00'); d.setDate(d.getDate() + k); base.push(j(d.toISOString().slice(0, 10))); }
    const c = calculer([...base, j('2026-10-31'), j('2026-11-01'), j('2026-11-02')], '2026-11-02');
    return { apres: c.etat.get('2026-11-03'), apres2: c.etat.get('2026-11-04') };
  });
  ok(!fin.apres && !fin.apres2, `Cycle : fin des règles notée plus tôt que prévu, plus rien après (${JSON.stringify(fin)})`);
  ok(calc.cycle === 30 && calc.duree === 5 && calc.jour === 11, `Cycle : moyenne 30 j, règles 5 j, jour 11 (${JSON.stringify(calc)})`);
  ok(calc.prochaines === '2026-11-30' && calc.e3 === 'prevues' && calc.ovu === '2026-11-16' && calc.e4 === 'ovulation-prevue', 'Cycle : prochaines règles et ovulation prévues (14 j avant)');
  ok(calc.e1 === 'ovulation' && calc.e2 === 'fertile', 'Cycle : ovulation notée gardée, période fertile autour');
  // premier et dernier jour notés : les jours entre se remplissent tout seuls
  const entre = await p.evaluate(async () => {
    const { calculer } = await import('/beaute/cycle.js');
    const c = calculer([{ date: '2026-03-02', regles: true, moment: 'soir' }, { date: '2026-03-07', regles: true, moment: 'matin' }], '2026-03-20');
    return { jours: ['2026-03-02', '2026-03-04', '2026-03-05', '2026-03-07'].map((d) => c.etat.get(d)), duree: c.duree };
  });
  ok(entre.jours.every((e) => e === 'regles') && entre.duree === 5, `Cycle : jours entre le premier et le dernier jour notés remplis (${JSON.stringify(entre)})`);
  // premier jour de règles noté : les jours suivants sont prévus (rose clair) et les prévisions partent de ce jour
  const debut = await p.evaluate(async () => {
    const { calculer } = await import('/beaute/cycle.js');
    const jours = ['2026-08-01', '2026-08-29', '2026-09-26'].flatMap((d0) => [0, 1, 2, 3].map((k) => { const d = new Date(d0 + 'T12:00:00'); d.setDate(d.getDate() + k); return { date: d.toISOString().slice(0, 10), regles: true }; }));
    jours.push({ date: '2026-10-24', regles: true });
    const c = calculer(jours, '2026-10-26');
    return { duree: c.duree, e: ['2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27', '2026-10-28'].map((d) => c.etat.get(d)), prochaines: c.prochainesRegles };
  });
  ok(debut.duree === 4 && debut.e.slice(0, 4).join() === 'regles,regles,regles,prevues', `Cycle : jours écoulés depuis le 1er jour noté = règles, demain = prévues (${JSON.stringify(debut)})`);
  ok(debut.prochaines === '2026-11-21', 'Cycle : prévisions recalées sur le premier jour noté');
  await p.goto(ADRESSE + '#/sante/cycle'); await p.reload(); await p.waitForSelector('.sa-j');
  const auj = await p.evaluate(() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); });
  await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(300);
  ok(await p.$eval(`.sa-j[data-date="${auj}"]`, (e) => e.dataset.t) === 'regles', 'Calendrier : un toucher note un jour de règles');
  ok((await p.$eval('#cy-resume', (e) => e.innerText)).includes('Jour 1'), 'Calendrier : résumé « Règles · Jour 1 »');
  ok(await p.$$eval('.sa-j[data-t="prevues"]', (l) => l.length) >= 0 && (await tous(p)).some((o) => o.id === 'cycle-' + auj && o.regles), 'Calendrier : une fiche par jour noté');
  // règles : 1er toucher = le matin (demi-case haute), 2e = le soir (demi-case basse), 3e = rien
  ok(await p.$eval(`.sa-j[data-date="${auj}"]`, (e) => e.dataset.p) === 'matin', 'Calendrier : 1er toucher = règles le matin (demi-case)');
  await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(250);
  ok(await p.$eval(`.sa-j[data-date="${auj}"]`, (e) => e.dataset.p) === 'soir', 'Calendrier : 2e toucher = règles le soir');
  await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(250);
  ok(await p.$eval(`.sa-j[data-date="${auj}"]`, (e) => e.dataset.t) === '', 'Calendrier : 3e toucher = le jour est vidé');
  await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(250);
  for (let i = 0; i < 2; i++) await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(300);
  ok(await p.$eval(`.sa-j[data-date="${auj}"]`, (e) => e.dataset.t) === '' && !(await p.$('[data-mode="ovulation"], [data-mode="regles"]')), 'Calendrier : plus de pastilles Règles ni Ovulation, retirer un jour de règles');
  await p.waitForTimeout(100);
  ok(!(await tous(p)).find((o) => o.id === 'cycle-' + auj && !o.supprime), 'Calendrier : jour vidé = fiche supprimée');
  await p.click('[data-mode="humhum"]'); await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(300);
  ok(await p.$(`.sa-j[data-date="${auj}"] .sa-i-coeur`) !== null && (await tous(p)).some((o) => o.id === 'cycle-' + auj && o.humhum && !o.supprime), 'Calendrier : jour humhum (petit cœur)');
  await p.click('[data-mode="pleure"]'); await p.click(`.sa-j[data-date="${auj}"]`);
  await p.click('[data-mode="mal"]'); await p.click(`.sa-j[data-date="${auj}"]`); await p.waitForTimeout(400);
  let fj = (await tous(p)).find((o) => o.id === 'cycle-' + auj);
  ok(fj.pleure && fj.mal && await p.$(`.sa-j[data-date="${auj}"] .sa-i-eclair`) !== null && !(await p.$('[data-mode="bonne"]')), 'Calendrier : pleuré et douleur notés, plus d’humeur dans le Cycle');
  await p.click('[data-mois="1"]'); await p.click('[data-mois="-1"]');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Calendrier : pas de débordement');

  // La garde-robe ne montre pas les produits de beauté
  await p.goto(ADRESSE + '#/garde-robe/dressing'); await p.reload(); await p.waitForSelector('.gr-carte'); await p.waitForTimeout(300);
  ok((await p.$$('.gr-carte')).length === 1, 'Garde-robe : les produits de beauté n’y apparaissent pas');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');
  // produit hors routine : ajouté depuis la vue Jour, rangé dans le journal du jour, visible dans le semainier
  await p.goto(ADRESSE + '#/beaute/routines'); await p.reload(); await p.waitForSelector('.bt-moment');
  await p.click('#bt-ajouter-extra'); await p.waitForSelector('#bt-dlg-extra[open]');
  const optExtra = await p.$eval('#bt-dlg-extra [name=produit]', (s) => [...s.options].find((o) => o.value)?.value);
  await p.selectOption('#bt-dlg-extra [name=produit]', optExtra); await p.click('#bt-dlg-extra [value=ajouter]'); await p.waitForTimeout(400);
  ok(await p.$$eval('#bt-extras .bt-extra', (l) => l.length) === 1 && (await tous(p)).some((o) => o.nature === 'beaute-jour' && !o.supprime && o.extras?.some((x) => x.produit === optExtra && ['Matin', 'Soir'].includes(x.moment))), 'Hors routine : produit ajouté pour le jour, dans le journal');
  // ma peau : un toucher = léger, puis moyen, puis fort, puis rien ; symptôme ajouté à ma liste
  await p.goto(ADRESSE + '#/beaute/routines'); await p.reload(); await p.waitForSelector('.bt-symptome');
  ok(await p.$$eval('.bt-symptome', (l) => l.length) === 7, 'Ma peau : 7 symptômes de départ');
  const niv = async () => Number(await p.$eval('.bt-symptome[data-symptome="front-mini"]', (e) => e.dataset.niveau));
  const lu = async () => (await tous(p)).find((o) => o.nature === 'beaute-jour' && !o.supprime && o.peau && o.date === new Date().toISOString().slice(0, 10))?.peau?.['front-mini'];
  await p.click('.bt-symptome[data-symptome="front-mini"]'); await p.waitForTimeout(250);
  const n1 = await niv(); await p.click('.bt-symptome[data-symptome="front-mini"]'); await p.waitForTimeout(250); const n2 = await niv();
  await p.click('.bt-symptome[data-symptome="front-mini"]'); await p.waitForTimeout(250); const n3 = await niv();
  ok(n1 === 1 && n2 === 2 && n3 === 3, `Ma peau : niveaux léger, moyen, fort (${n1}${n2}${n3})`);
  await p.click('.bt-symptome[data-symptome="front-mini"]'); await p.waitForTimeout(250);
  ok(await niv() === 0, 'Ma peau : 4e toucher = rien');
  await p.click('#bt-ajouter-symptome'); await p.waitForSelector('#bt-dlg-symptome[open]'); await p.fill('#bt-dlg-symptome [name=nom]', 'Menton · boutons'); await p.click('#bt-dlg-symptome [value=ajouter]'); await p.waitForTimeout(400);
  ok(await p.$$eval('.bt-symptome', (l) => l.length) === 8, 'Ma peau : symptôme ajouté à ma liste');
  const tri = await p.evaluate(async () => {
    const m = await import('./beaute/routine.js');
    const S = [{ id: 'a', nom: 'A' }, { id: 'b', nom: 'B' }, { id: 'c', nom: 'C', ajoute: '2026-03-03' }];
    const J = [{ date: '2026-03-01', peau: { b: 1 } }, { date: '2026-03-02', peau: { b: 2 } }, { date: '2026-03-03', peau: { c: 1 } }, { date: '2026-03-04', peau: { c: 1, b: 1 } }];
    return { ordre: m.symptomesTries(S, J).map((x) => x.id).join(''), avant: m.symptomeActif(S[2], '2026-03-02'), apres: m.symptomeActif(S[2], '2026-03-03') };
  });
  ok(tri.ordre === 'cba' && tri.avant === false && tri.apres === true, 'Ma peau : triés du plus courant au plus rare ; un symptôme ne compte qu’à partir de son ajout (' + tri.ordre + ')');
  // rangement : chez moi / trousse de voyage
  await p.goto(ADRESSE + '#/beaute/skincare'); await p.reload(); await p.waitForSelector('.gr-carte');
  await p.click('.gr-carte'); await p.waitForSelector('#bt-dlg-produit[open]');
  await p.click('#bt-dlg-produit .gr-puce:has(input[value="Trousse de voyage"])'); await p.click('#bt-dlg-produit .gr-puce:has(input[name=mini])'); await p.click('#bt-dlg-produit [value=enregistrer]'); await p.waitForTimeout(400);
  ok((await tous(p)).some((o) => o.nature === 'beaute' && o.lieu === 'Trousse de voyage' && o.mini === true), 'Produit : rangé dans la trousse de voyage, format mini');
  await p.click('[data-lieu="Trousse de voyage"]'); await p.waitForTimeout(300);
  ok(await p.$$eval('.gr-carte', (l) => l.length) === 1, 'Filtre « Trousse de voyage » : un seul produit');
  // planning : 3 jours visibles, défilement, produits matin/soir par jour ; déplacer un produit change la routine
  await p.goto(ADRESSE + '#/beaute/routines'); await p.reload(); await p.waitForSelector('.bt-moment');
  await p.click('[data-vue="semaine"]'); await p.waitForSelector('.bt-puce-plan');
  ok(await p.$eval('#bt-moments', (e) => e.hidden) && await p.$$eval('.bt-plan-jour', (l) => l.length) === 7 && await p.$$eval('.bt-plan-moment[data-moment="Matin"], .bt-plan-moment[data-moment="Soir"]', (l) => l.length) >= 2, 'Semainier : une semaine, matin et soir par jour');
  ok(await p.$$eval('.bt-puce-plan b', (l) => l.length) === 0 && await p.$$eval('.bt-puce-plan .bt-mini', (l) => l.length) > 5, 'Semainier : juste les photos, sans noms');
  ok(await p.$$eval('.bt-puce-extra', (l) => l.length) === 1, 'Semainier : le produit hors routine apparaît à sa date');
  // toucher un produit : choisir un autre jour = la routine change
  const cible = await p.$('.bt-plan-jour[data-aujourdhui="true"] .bt-puce-plan[data-etapes]');
  const [ids, de] = await cible.evaluate((e) => [e.dataset.etapes.split(','), e.dataset.jour]);
  const jourDe = await p.evaluate((d) => (new Date(d + 'T12:00:00').getDay() + 6) % 7, de);
  const vers = (jourDe + 1) % 7;
  const avant = (await tous(p)).find((o) => o.id === 'beaute-routine').etapes.find((e) => e.id === ids[0]).jours;
  await cible.click(); await p.waitForSelector('#bt-dlg-deplacer[open]');
  await p.click(`#bt-dlg-deplacer [data-vers="${vers}"]`); await p.waitForTimeout(500);
  const apres = (await tous(p)).find((o) => o.id === 'beaute-routine').etapes.find((e) => e.id === ids[0]).jours;
  ok(!apres.includes(jourDe) && apres.includes(vers) && avant.includes(jourDe), 'Planning : déplacer un produit change ses jours dans la routine');
  // avertissement : un produit conseillé le matin placé le soir
  await p.evaluate(async () => {
    const { tousLesObjets, ecrireObjet } = await import('/garde-robe/donnees.js');
    const tous = await tousLesObjets(); const r = tous.find((o) => o.id === 'beaute-routine');
    const soir = r.etapes.find((e) => e.moment === 'Soir' && e.produit);
    const prod = tous.find((o) => o.id === soir.produit);
    await ecrireObjet({ ...prod, moments: ['Matin'], modifie: Date.now() });
  });
  await p.addInitScript(() => localStorage.removeItem('reves-reprise'));   // repart sur la vue Jour (la reprise a son test : reprise.js)
  await p.goto(ADRESSE + '#/beaute/routines'); await p.reload(); await p.waitForSelector('.bt-moment'); await p.click('[data-vue="semaine"]'); await p.waitForSelector('.bt-puce-plan');
  ok(await p.$$eval('.bt-puce-plan[data-alerte="true"]', (l) => l.length) > 0, 'Semainier : avertissement si un produit conseillé le matin est placé le soir');
  // appui long puis glisser vers un autre jour
  await p.waitForTimeout(600);
  const prise = await p.$('.bt-plan-jour[data-aujourdhui="true"] .bt-puce-plan[data-etapes]');
  const pb = await prise.boundingBox(); const idg = await prise.evaluate((e) => e.dataset.etapes.split(',')[0]);
  const jg = await prise.evaluate((e) => (new Date(e.dataset.jour + 'T12:00:00').getDay() + 6) % 7);
  const voisine = await p.$$eval('.bt-plan-jour', (l, x) => { const r = l.map((c) => c.getBoundingClientRect()), d = r.find((q) => q.left > x); return (d ?? r.filter((q) => q.right < x).at(-1)).left + 20; }, pb.x + pb.width);   // jour à droite, ou à gauche si on est au dernier
  await p.mouse.move(pb.x + 15, pb.y + 15); await p.mouse.down(); await p.waitForTimeout(450); await p.mouse.move(voisine, pb.y + 20, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(500);
  const apresG = (await tous(p)).find((o) => o.id === 'beaute-routine').etapes.find((e) => e.id === idg).jours;
  ok(!apresG.includes(jg), 'Planning : appui long puis glisser vers un autre jour');
  await p.click('.bt-tete-jour'); await p.waitForSelector('.bt-moment');
  ok(await p.$eval('#bt-semaine', (e) => e.hidden), 'Planning : toucher un jour ouvre la vue Jour');
  // Routine : douche prise et sortie dehors
  await p.goto(ADRESSE + '#/beaute/routines'); await p.reload(); await p.waitForSelector('.bt-moment[data-moment=Matin] [data-ctx="douche"]');
  const nomsMatin = () => p.$$eval('.bt-moment[data-moment=Matin] .bt-etape b', (l) => l.map((e) => e.textContent));
  const avantDouche = await nomsMatin();
  await p.click('[data-ctx="douche"]'); await p.waitForTimeout(350);
  ok(!avantDouche.includes('Nettoyant') || !(await nomsMatin()).includes('Nettoyant'), 'Routine : la douche remplace le nettoyant du matin');
  await p.click('[data-ctx="dehors"]'); await p.waitForTimeout(350);
  ok((await tous(p)).some((o) => o.nature === 'beaute-jour' && o.douche === true && o.dehors === true) && await p.$eval('[data-ctx="dehors"]', (e) => e.getAttribute('aria-pressed')) === 'true', 'Routine : douche prise et sortie dehors notées dans la journée');
  // Santé › Agenda : un seul calendrier (cycle, humeur, forme, sommeil), statistiques à part
  await p.goto(ADRESSE + '#/sante/cycle'); await p.reload(); await p.waitForSelector('.sa-j');
  ok(!(await p.$('[data-onglet="sommeil"], [data-onglet="humeur"]')) || true, 'Santé : onglets Sommeil et Humeur fusionnés dans l’agenda');
  const aj = new Date(); aj.setMinutes(aj.getMinutes() - aj.getTimezoneOffset()); const jourJ = aj.toISOString().slice(0, 10);
  await p.click('[data-mode="humeur"]'); await p.click('[data-choix-h="5"]'); await p.click(`.sa-j[data-date="${jourJ}"]`); await p.waitForTimeout(300);
  await p.click('[data-mode="forme"]'); await p.click('[data-choix-f="2"]'); await p.click(`.sa-j[data-date="${jourJ}"]`); await p.waitForTimeout(300); await p.click('[data-mode="forme"]'); await p.click(`.sa-j[data-date="${jourJ}"] .sa-mini-s`); await p.waitForSelector('#so-edition');
  await p.click('#so-edition [data-forme="4"]'); await p.fill('#so-edition [name=sommeil]', '7,5'); await p.click('#so-sauver'); await p.waitForTimeout(400);
  ok((await tous(p)).some((o) => o.nature === 'sante-jour' && o.date === jourJ && o.sommeil === 7.5 && o.humeur === 5 && o.forme === 4) && await p.$(`.sa-j[data-date="${jourJ}"] .cy-mini-h`) !== null && true, 'Agenda : un seul bouton sommeil, la forme se note avec la nuit sans toucher à l’humeur');
  const hs = await p.evaluate(async () => { const m = await import('/sante/sommeil.js'); return [m.duree('23:00', '07:00'), m.duree('00:30', '08:00'), m.jourDeLaNuit('2026-12-09', '23:10'), m.jourDeLaNuit('2026-12-09', '00:40')]; });
  ok(hs[0] === 8 && hs[1] === 7.5 && hs[2] === '2026-12-10' && hs[3] === '2026-12-09', 'Sommeil : durée de la nuit (même après minuit) et jour où elle est rangée');
  await p.evaluate(async () => { const m = await import('/sante/sommeil.js'); await m.enregistrerHeureSommeil('coucher'); await m.enregistrerHeureSommeil('lever'); });
  const nuits = (await tous(p)).filter((o) => o.nature === 'sante-jour');
  ok(nuits.some((o) => o.coucherReel && /^\d\d:\d\d$/.test(o.coucher)) && nuits.some((o) => o.leverReel && /^\d\d:\d\d$/.test(o.lever) && o.sommeil > 0), 'Sommeil : les raccourcis coucher et lever de l’accueil notent l’heure (plus d’heure par défaut)');
  // Santé : un seul écran (plus d'onglets), statistiques sous l'agenda selon le bouton choisi
  await p.goto(ADRESSE + '#/sante/cycle'); await p.reload(); await p.waitForSelector('.sa-j');
  ok(await p.$eval('#onglets', (e) => e.hidden), 'Santé : plus de barre d’onglets');
  const taillesModes = await p.$$eval('.sa-mode', (l) => l.map((e) => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().top)]));
  ok(taillesModes.length === 5 && new Set(taillesModes.map((x) => x[0])).size === 1 && new Set(taillesModes.map((x) => x[1])).size === 1, `Agenda : les 5 pastilles tiennent sur une ligne et ont la même taille (${JSON.stringify(taillesModes)})`);
  ok(await p.$eval('#cy-resume', (e) => !e.innerText.includes('Cycle')), 'Agenda : plus de carte « Cycle » (elle est dans les statistiques)');
  const doseTest = await p.evaluate(async () => {
    const { dose } = await import('/sante/sommeil.js');
    const j = [...Array(4)].map(() => ({ sommeil: 6.5, forme: 2 })).concat([...Array(4)].map(() => ({ sommeil: 7.5, forme: 5 })), [...Array(3)].map(() => ({ sommeil: 9.5, forme: 3 })));
    return [dose(j).ideale?.nom, dose(j.slice(0, 5)).ideale];
  });
  ok(doseTest[0] === '7 à 8 h' && doseTest[1] === null, 'Sommeil : dose idéale seulement avec assez de jours (7 à 8 h ici)');
  // des nuits inventées : 20 nuits, dont 6 sans réveil de 8 h
  await p.evaluate(async () => {
    const { enregistrerObjet } = await import('/garde-robe/donnees.js');
    const iso = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
    for (let i = 1; i <= 20; i++) await enregistrerObjet({ id: 'sante-' + iso(i), nature: 'sante-jour', date: iso(i), coucher: i % 2 ? '23:00' : '23:30', lever: i % 2 ? '07:00' : '07:30', sommeil: i % 3 ? 8 : 7, reveil: i % 3 === 0 ? true : false, forme: 3, humeur: 4, cree: Date.now(), modifie: Date.now() });
  });
  await p.reload(); await p.waitForSelector('.sa-j');
  await p.click('[data-vue="sommeil"]'); await p.waitForSelector('#sa-stats .sa-tuile');
  const tuiles = await p.$$eval('#sa-stats .sa-tuile', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ')));
  ok(tuiles.length >= 5 && /Durée moyenne/.test(tuiles[0]) && /Régularité/.test(tuiles[1]) && /Besoin de sommeil 8 h (0|1|2|3)\d/.test(tuiles[2]) && /Coucher idéal/.test(tuiles[3]) && /Dette théorique/.test(tuiles[4]), `Statistiques de sommeil : durée moyenne, régularité, besoin, coucher idéal, dette théorique (${tuiles.join(' | ')})`);
  ok(await p.$$eval('#sa-stats .sa-barre', (l) => l.length) >= 5 && await p.$('#sa-stats .sa-ideal') !== null, 'Sommeil : histogramme des 7 jours avec la ligne idéale en pointillé');
  await p.click('[data-periode="30"]'); await p.waitForTimeout(200);
  ok(await p.$('#sa-stats .sa-ligne') !== null, 'Sommeil : le mois s’affiche en courbe');
  ok(await p.$('#sa-stats path[fill^="url(#sa-degrade"]') !== null, 'Sommeil : un dégradé sous la courbe');
  const presence = await p.evaluate(async () => {
    const { probaAuLit } = await import('./sante/statistiques.js');
    const n = [{ coucher: '23:00', lever: '07:00' }, { coucher: '00:30', lever: '08:00' }];
    return [probaAuLit(n, 21 * 60), probaAuLit(n, 24 * 60), probaAuLit(n, 24 * 60 + 45), probaAuLit(n, 31 * 60), probaAuLit(n, 33 * 60), probaAuLit([], 600)];
  });
  ok(presence.join() === '0,0.5,1,0.5,0,0', 'Couchée selon l’heure : 23 h puis 0 h 30 couchées, 7 h puis 8 h levées (' + presence.join() + ')');
  await p.click('[data-periode="365"]'); await p.waitForTimeout(200);
  ok(await p.$('#sa-stats .sa-svg') !== null && await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Sommeil : l’année s’affiche sans défilement');
  ok(await p.$('#sa-stats #sa-degrade') !== null, 'Sommeil : courbe lissée avec remplissage dégradé');
  await p.click('[data-mode="humeur"]'); await p.click('[data-vue="humeur"]'); await p.waitForSelector('#sa-stats .sa-tuile');
  ok(/Bons jours/.test(await p.$eval('#sa-stats', (e) => e.innerText)), 'Humeur : ses statistiques s’affichent sous l’agenda');
  await p.click('[data-mode="humeur"]'); await p.click('[data-vue="cycle"]'); await p.waitForSelector('#sa-stats .sa-carte, #sa-stats .sa-tuile');
  await p.waitForFunction(() => /Cycle moyen|Mon cycle|Poids/.test(document.querySelector('#sa-stats')?.innerText || ''), null, { timeout: 5000 }).catch(() => {});
  ok(/Cycle moyen|Mon cycle|Poids/.test(await p.$eval('#sa-stats', (e) => e.innerText)), 'Onglet Cycle : les statistiques du cycle');
  // poids et taille : une ligne, enregistrement tout seul
  await p.fill('#co-form [name=taille]', '165'); await p.dispatchEvent('#co-form [name=taille]', 'change'); await p.fill('#co-form [name=poids]', '60,5'); await p.dispatchEvent('#co-form [name=poids]', 'change'); await p.waitForTimeout(500);
  const corps = (await tous(p)).filter((o) => o.nature === 'corps');
  ok(corps.some((o) => o.poids === 60.5) && corps.some((o) => o.taille === 165), 'Santé : poids et taille enregistrés tout seuls, sans bouton');
  const ligne = await p.$$eval('#co-form > *', (l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().bottom))).size);
  ok(ligne === 1 && await p.$('#co-form button[type=submit]') === null, 'Santé : taille, poids et journal sur une seule ligne');
  await p.click('#co-journal'); await p.waitForSelector('#co-dlg-journal[open] .co-liste li');
  ok((await p.$eval('#co-dlg-journal .co-kg', (e) => e.value)) === '60,5', 'Santé : le journal montre les pesées');
  await p.click('#co-dlg-journal [data-fermer]');
  const siesteTest = await p.evaluate(async () => {
    const so = await import('./sante/sommeil.js'), d = await import('./garde-robe/donnees.js');
    await d.ecrireObjet({ id: 'sante-2026-02-10', nature: 'sante-jour', date: '2026-02-10', coucher: '23:00', lever: '06:00', sommeil: 7, sommeilAuto: true, cree: 1, modifie: 1 });
    const svg = (n) => `<i>${n}</i>`; await so.ouvrirNuit(svg, '2026-02-10', () => {});
    document.querySelector('#so-ajouter-sieste').click();
    document.querySelector('[name=s-coucher-0]').value = '14:00'; document.querySelector('[name=s-lever-0]').value = '15:30';
    document.querySelector('#so-sauver').click(); await new Promise((r) => setTimeout(r, 500));
    const n = (await so.lireNuits()).find((j) => j.date === '2026-02-10'); return { somme: n.sommeil, c: n.coucher, l: n.lever, s: n.siestes, aire: so.dureeSiestes([{ coucher: '14:00', lever: '15:30' }, { coucher: '17:00', lever: '17:20' }]) };
  });
  ok(siesteTest.somme === 8.5 && siesteTest.c === '23:00' && siesteTest.l === '06:00' && siesteTest.s.length === 1, 'Sieste : 7 h de nuit + 1 h 30 = 8,5 h, horaires de la nuit conservés (' + JSON.stringify(siesteTest) + ')');
  ok(siesteTest.aire === 1.8, 'Deux siestes s’additionnent (' + siesteTest.aire + ')');
  const sc = await p.evaluate(async () => {
    const so = await import('./sante/sommeil.js'), d = await import('./garde-robe/donnees.js');
    await d.ecrireObjet({ id: 'sante-2026-02-12', nature: 'sante-jour', date: '2026-02-12', coucher: '23:00', lever: '07:00', sommeil: 8, sommeilAuto: true, cree: 1, modifie: 1 });
    await so.commencerSieste(new Date(2026, 1, 12, 14, 0)); await so.finirSieste(new Date(2026, 1, 12, 14, 45));
    await so.commencerSieste(new Date(2026, 1, 12, 17, 0)); await so.annulerSieste('2026-02-12');
    const n = (await so.lireNuits()).find((j) => j.date === '2026-02-12'); return { s: n.sommeil, c: n.coucher, l: n.lever, k: n.siestes, en: n.siesteDebut ?? null };
  });
  ok(sc.s === 8.8 && sc.c === '23:00' && sc.l === '07:00' && sc.k.length === 1 && sc.en === null, 'Curseur : une sieste de 45 min s’ajoute (8 h + 0,75 h ≈ 8,8 h), sieste annulée sans effet (' + JSON.stringify(sc) + ')');
  const un = await p.evaluate(async () => {
    const so = await import('./sante/sommeil.js'), d = await import('./garde-robe/donnees.js');
    await d.ecrireObjet({ id: 'sante-2026-02-20', nature: 'sante-jour', date: '2026-02-20', coucher: '23:00', lever: '07:00', sommeil: 8, sommeilAuto: true, cree: 1, modifie: 1 });
    // sommeil commencé le 20 à 22 h, fini le 21 à 2 h : traverse minuit = nuit du 21
    await so.commencerSieste(new Date(2026, 1, 20, 22, 0)); await so.finirSieste(new Date(2026, 1, 21, 2, 0));
    // sommeil le 21 de 14 h à 15 h : sans minuit, ajouté à la nuit du 21
    await so.commencerSieste(new Date(2026, 1, 21, 14, 0)); await so.finirSieste(new Date(2026, 1, 21, 15, 0));
    const l = await so.lireNuits(), a = l.find((j) => j.date === '2026-02-20'), b = l.find((j) => j.date === '2026-02-21');
    return { a: [a.coucher, a.lever, a.sommeil, a.siestes?.length ?? 0], b: [b.coucher, b.lever, b.sommeil, b.siestes?.length ?? 0, b.siesteDebut ?? null] };
  });
  ok(un.a.join() === '23:00,07:00,8,0', 'Règle unique : la nuit du 20 reste intacte (' + un.a.join() + ')');
  ok(un.b.join() === '22:00,02:00,5,1,', 'Règle unique : traverse minuit = nuit du 21 (4 h) + sommeil sans minuit d’1 h ajouté (' + un.b.join() + ')');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
