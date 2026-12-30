// Petits points du cahier : cycle à recalculer, compteur de résultats, arrivée d'une épargne, meilleure heure, série, humeur du voyage, bilan du soir. Données inventées.
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const jour = (n) => { const d = new Date(Date.UTC(2026, 9, 15 + n)); return d.toISOString().slice(0, 10); };   // aujourd'hui = 15 octobre 2026
(async () => {
  const b = await chromium.launch(), erreurs = [], p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.clock.setFixedTime(new Date('2026-10-15T21:30:00')); await p.goto(ADRESSE + '#/sante'); await p.waitForTimeout(400);
  const semer = (l) => p.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'), t = Date.now(); for (const o of l) await d.ecrireObjet({ cree: t, modifie: t, ...o }); }, l);
  const aller = async (r, s) => { await p.goto(ADRESSE + r); await p.reload(); await p.waitForSelector(s); await p.waitForTimeout(300); };
  await semer([...[-130, -129, -128, -102, -101, -100].map((n) => ({ id: 'cyc' + n, nature: 'cycle', date: jour(n), regles: true })).map((x) => ({ ...x, date: x.date })),
    { id: 'v1', intitule: 'Haut A', type: 'Vêtement', categorie: 'Haut', saisons: ['Été'], couleurs: [], statut: 'Dressing' },
    { id: 'e1', nature: 'epargne', nom: 'Vélo', objectif: 600, verse: 300, versements: [{ date: jour(-61), montant: 100 }, { date: jour(-30), montant: 100 }, { date: jour(0), montant: 100 }] },
    { id: 'h1', nature: 'habitude', nom: 'Boire', debut: jour(-10) }, ...[-1, -2, -3, -4].map((n) => ({ id: 'hab-' + jour(n), nature: 'habitude-jour', date: jour(n), faits: { h1: 1 }, heures: { h1: 8 } })),
    { id: 'voy', nature: 'voyage', destination: 'Ville test', debut: jour(-2), fin: jour(2), journal: {} }, { id: 'nuit-' + jour(-1), nature: 'sante-jour', date: jour(-1), humeur: 5 }]);
  const c = await p.evaluate(async () => { const f = await import('./finances/finances.js'), y = await import('./beaute/cycle.js'); const e = (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === 'e1');
    return { a: f.arrivee(e, '2026-10-15'), sans: f.arrivee({ objectif: 5, verse: 1 }, '2026-10-15'), r: y.calculer([{ date: '2026-07-07', regles: true }, { date: '2026-06-09', regles: true }], '2026-10-15').retard }; });
  ok(c.a === '2027-02' && c.sans === null, 'Épargne : mois d’arrivée à mon rythme');
  await aller('#/finances/epargne', '.fi-carte'); ok((await p.innerText('.fi-carte')).includes('février 2027'), 'Arrivée affichée'); await p.click('[data-verser=e1]'); await p.fill('[name=montant]', '50'); await p.click('#fi-dlg-verse [type=submit]'); await p.waitForTimeout(300);
  ok(await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === 'e1').versements.length === 4), 'Chaque versement est daté');
  await aller('#/sante/cycle', '#cy-resume'); const t = await p.innerText('#cy-resume'); ok(c.r <= 60 || t.includes('À recalculer'), 'Règles en retard de plus de 60 jours : à recalculer (' + t.split('\n').slice(0, 3).join(' ') + ')');
  // une durée ne s'affiche jamais « 7 h 60 »
  const h60 = await p.evaluate(async () => { const s = await import('./sante/statistiques.js'); const l = Array.from({ length: 6 }, (_, i) => ({ date: '2026-10-' + String(10 + i).padStart(2, '0'), sommeil: 7.995, coucher: '23:00', lever: '07:00', forme: 4 })); return s.htmlSommeil(l, () => '', 7); }); ok(h60.includes('8 h 00') && !h60.includes('h 60'), 'Sommeil : 7,995 h se lit 8 h 00');
  await semer([{ id: 'ct', nature: 'contact', prenom: 'Alix', nom: 'Test' }]);
  await p.evaluate(async () => { (await import('./relations/contacts.js')); }); await aller('#/relations/contacts', '.re-carte, [data-ouvrir]'); await p.click('[data-ouvrir=ct]'); await p.click('dialog[open] [aria-label*=odifier]');
  await p.fill('#re-dlg-edition [name=jour]', '31'); await p.fill('#re-dlg-edition [name=annee]', '59'); await p.click('#re-dlg-edition [type=submit]'); await p.waitForTimeout(200);
  const refus = await p.evaluate(() => [document.querySelector('#re-dlg-edition').open, document.querySelector('#re-dlg-edition [name=annee]').value, document.querySelector('#gr-toast')?.textContent].join('|'));
  ok(refus.startsWith('true|1959|') && refus.includes('mois'), 'Naissance sans mois : un message, rien n’est perdu ; 59 devient 1959 (' + refus + ')');
  await p.evaluate(() => { const s = document.querySelector('#re-dlg-edition [name=mois]'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.click('#re-dlg-edition [type=submit]'); await p.waitForTimeout(400);
  ok(await p.evaluate(async () => { const c = (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === 'ct'); return JSON.stringify(c.anniversaire) === '{"jour":31,"mois":3,"annee":1959}'; }), 'La naissance complète s’enregistre');
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const rayons = await p.evaluate(async () => { const { rayonDe } = await import('./maison/cuisine.js'); return ['2 lait', 'laitue', 'menthe', 'thé vert', 'chorizo', '200 g de riz', 'eau de javel', 'eau', 'petits pois'].map(rayonDe).join(); });
  ok(rayons === 'Frais,Fruits et légumes,Fruits et légumes,Boissons,Frais,Épicerie,Entretien,Boissons,Fruits et légumes', 'Rayons : laitue n’est pas du lait, menthe n’est pas du thé (' + rayons + ')');
  // deux marques renommées pareil : une seule fiche, notes gardées
  await semer([{ id: 'marque-zara', nature: 'marque', nom: 'Zara', note: 'Taille petit', statut: '', types: [] }, { id: 'marque-zarra', nature: 'marque', nom: 'Zarra', note: 'Bons jeans', statut: '', types: [] }, { id: 'v2', intitule: 'Jean A', type: 'Vêtement', marque: 'Zarra', saisons: [], couleurs: [], statut: 'Dressing' }]);
  await aller('#/garde-robe/stats', '[data-id=marque-zarra]'); await p.$eval('[data-id=marque-zarra]', (e) => e.click()); await p.fill('#gr-dlg-marque [name=nom]', 'Zara'); await p.click('#gr-dlg-marque [type=submit]'); await p.waitForTimeout(400);
  const mq = await p.evaluate(async () => { const l = (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime); return { n: l.filter((o) => o.nature === 'marque' && /zar/i.test(o.nom)).length, note: l.find((o) => o.id === 'marque-zara')?.note, v: l.find((o) => o.id === 'v2').marque }; });
  ok(mq.n === 1 && mq.note.includes('Taille petit') && mq.note.includes('Bons jeans') && mq.v === 'Zara', 'Marque renommée comme une autre : fiches réunies (' + JSON.stringify(mq) + ')');
  await aller('#/garde-robe/dressing', '#gr-grille'); await p.fill('.gr-recherche input', 'haut'); await p.waitForTimeout(400); ok((await p.innerText('#gr-actifs')).trim().startsWith('1'), 'Dressing : nombre de résultats');
  await aller('#/habitudes/aujourdhui', '[data-coche]'); await p.click('[data-coche]'); await p.waitForTimeout(300); await aller('#/habitudes/stats', '.hb-heures'); ok((await p.innerText('.hb')).includes('8 h'), 'Ma meilleure heure');
  await aller('#/', '.jour-serie'); ok((await p.innerText('.jour-serie')).trim() === '5', 'Série du quotidien'); ok(!!(await p.waitForSelector('[data-raccourci=soir-journal]')), 'Après 21 h : ma journée à écrire');
  await p.clock.setFixedTime(new Date('2026-10-18T10:00:00')); await aller('#/', '.jour-serie'); ok((await p.getAttribute('.jour-serie', 'title')) === 'En pause', 'Série en pause, jamais remise à zéro d’un coup'); ok(!(await p.$('[data-raccourci=soir-journal]')), 'Le matin : pas de bilan du soir');
  await aller('#/voyages/liste', '.vg'); await p.evaluate(async () => { const m = await import('./voyages/journal.js'), d = document.createElement('div'); d.id = 'z-test'; document.querySelector('#contenu').append(d); await m.afficherJournal(d, () => '', { voyageId: 'voy' }); }); ok(await p.$('#z-test .jo-humeur') !== null, 'Voyage : mon humeur du jour, à l’écran seulement');
  // souvenir avec une personne : sur le livre, puis sur sa fiche
  await semer([{ id: 'c9', nature: 'contact', prenom: 'Camille', nom: 'Test' }, { id: 'souvenir-1', nature: 'souvenir', date: '2026-10-05', titre: 'Pique-nique', liste: 'Dehors' }]);
  await aller('#/journal/souvenirs', '[data-date="2026-10-05"]'); await p.click('[data-date="2026-10-05"]'); await p.waitForSelector('.sv-avec'); await p.fill('.sv-avec .ld-cherche input', 'Camille'); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await p.waitForSelector('[data-sans=c9]'); if (process.env.S) await p.screenshot({ path: process.env.S + '/nuit/lot/souv.png' }); await p.click('#sv-dlg-jour [data-fermer]');
  await aller('#/relations/contacts', '[data-ouvrir=c9]'); await p.click('[data-ouvrir=c9]'); await p.waitForSelector('.re-souvenirs'); ok((await p.innerText('.re-souvenirs')).includes('Pique-nique'), 'Souvenir relié à une personne, relu sur sa fiche');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement'); ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | '));
  ok((await p.evaluate(async () => { const { plusMois } = await import('./garde-robe/commun.js'); return [plusMois('2026-01-31', 1), plusMois('2026-08-31', 6), plusMois('2024-01-31', 1), plusMois('2026-12-15', 2)].join(); })) === '2026-02-28,2027-02-28,2024-02-29,2027-02-15', 'Un mois de plus ne déborde pas sur le mois suivant');
  await aller('#/parametres/synchro', '#gr-form-synchro'); { const r = [];
    for (const v of ['nimporte quoi', 'https://exemple.fr/exec', 'https://script.google.com/macros/s/FAUX/exec', 'http://localhost:8765/exec', '']) { await p.$eval('#gr-adresse', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); r.push(await p.evaluate(async () => (await import('./garde-robe/synchro.js')).adresse().length)); }
    ok(r.join() === '0,0,44,44,0', `Adresse de synchronisation : seulement celle du script (${r})`); }
  await semer([{ id: 'emp', nature: 'livre', titre: 'Livre emprunté', statut: 'À lire', origine: 'Non possédé', rendreLe: '2026-10-16' }]); await aller('#/', '[data-raccourci="livre-rendre"]'); await p.click('[data-raccourci="livre-rendre"]'); await p.waitForSelector('#lo-dlg[open]');
  await p.click('#lo-dlg [data-rendu]'); await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(400); await p.goto(ADRESSE + '#/'); await p.reload(); await p.waitForTimeout(900);
  ok(!(await p.$('[data-raccourci="livre-rendre"]')), 'Livre à rendre : l’accueil ouvre sa fiche, la coche « rendu » enlève l’alerte');
  await p.evaluate(() => { localStorage.setItem('reves-lecture', JSON.stringify({ taille: 3, mouvement: false })); }); await aller('#/methode-des-j/exos', '#mdj'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => { const h = document.querySelector('#mdj').contentDocument.documentElement; return getComputedStyle(h).fontSize === '20px' && h.dataset.mouvement === 'non'; }), 'Méthode des J : suit la taille du texte et les animations choisies');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
