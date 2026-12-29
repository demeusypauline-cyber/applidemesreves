// Quitter puis rouvrir l'appli : même page, même sous-onglet, mêmes filtres, même recherche. Le lendemain : accueil. Données inventées.
const { chromium } = require('playwright'); let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
const A = 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); ctx.setDefaultTimeout(4000); let p = await ctx.newPage(); const err = []; const suivre = () => p.on('pageerror', (e) => err.push(e.message)); suivre();
  await p.goto(A); await p.waitForTimeout(400);
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), w = (o) => d.enregistrerObjet({ cree: 1, modifie: 1, ...o });
    for (let i = 0; i < 6; i++) { await w({ id: 'c' + i, nature: 'contact', prenom: (i % 2 ? 'Alix' : 'Camille') + i, nom: 'Test', tags: [i % 2 ? 'Amis' : 'Famille'] }); await w({ id: 'o' + i, nature: 'objet-maison', nom: 'Lampe ' + i, piece: i % 2 ? 'Salon' : 'Chambre' }); }
    await w({ id: 'co', nature: 'course', nom: 'Pain', coche: false }); });
  const etat = () => p.evaluate(() => ({ h: location.hash, on: [...document.querySelectorAll('#sphere .contenu :is([aria-pressed=true], [aria-selected=true])')].filter((x) => x.checkVisibility()).map((x) => Object.values(x.dataset)[0]).join(), q: document.querySelector('#sphere .contenu input[type=search]')?.value ?? '' }));
  // l'appli est tuée puis rouverte : nouvel onglet, sans adresse, sans sessionStorage
  const rouvrir = async (h) => { await p.waitForTimeout(500); await p.close(); p = await ctx.newPage(); suivre(); if (h) await p.clock.setFixedTime(new Date(Date.now() + h * 36e5)); await p.addInitScript(() => { const m = window.matchMedia; window.matchMedia = (q) => (/standalone/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : m.call(window, q)); }); await p.goto(A); await p.waitForTimeout(2600); };
  const essai = async (route, gestes, nom) => { await p.goto(A + '#/' + route); await p.waitForTimeout(700); await gestes(); await p.waitForTimeout(500); const a = await etat(); await rouvrir(); const z = await etat(); ok(a.h === z.h && a.on === z.on && a.q === z.q && (a.on || a.q), `${nom} (${JSON.stringify(a)} / ${JSON.stringify(z)})`); };
  await essai('relations/contacts', async () => { await p.click('[data-tag="Amis"]'); await p.fill('#re-chercher', 'Alix'); }, 'Contacts : filtre et recherche gardés');
  await essai('maison/repas', () => p.click('[data-vue="recettes"]'), 'Repas : onglet Recettes gardé');
  await essai('sport/sports/sport-badminton', () => p.click('[data-vue="classement"]'), 'Badminton : Classement gardé');
  await essai('beaute/parfums', () => p.click('[data-onglet="stats"]'), 'Parfums : Stats gardé');
  await essai('sante', () => p.click('.sa-onglets [data-vue="sommeil"]'), 'Santé : statistiques du sommeil gardées');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'vie-grille', nature: 'vie', naissance: '2000-02-29', annees: 80, types: [{ id: 't0', nom: 'École', teinte: 'var(--framboise)' }], periodes: [], evenements: [], cree: 1, modifie: 1 }); });
  await p.goto(A + '#/objectifs/suivi'); await p.waitForTimeout(700); if (!(await p.$('.vie-types'))) await p.click('#sphere .contenu [data-vue="vie"]'); await p.click('.vie-types [data-type="effacer"]'); await rouvrir();
  ok(!!(await p.$('.vie-types')) && !(await p.$('.vie-types [aria-pressed="true"]')), 'Ma vie en semaines : écran gardé, la gomme n’est jamais remise toute seule');
  await p.goto(A + '#/relations/agenda'); await p.waitForTimeout(500); await p.click('.re-vues button:nth-child(2)'); await p.waitForTimeout(500); { const a = await etat(); await p.reload(); await p.waitForTimeout(1500); ok(a.on === (await etat()).on, 'Mise à jour de l’appli (rechargement) : même vue'); }
  await p.goto(A + '#/relations/contacts'); await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (let i = 6; i < 60; i++) await d.enregistrerObjet({ id: 'c' + i, nature: 'contact', prenom: 'Zoé' + i, nom: 'Test', cree: 1, modifie: 1 }); }); await p.reload(); await p.waitForTimeout(1200);
  await p.evaluate(() => scrollTo(0, 600)); await rouvrir(); const haut = await p.evaluate(() => scrollY); ok(Math.abs(haut - 600) < 30, 'Même hauteur (' + haut + ')');
  await p.evaluate(() => scrollTo(0, 600)); await p.waitForTimeout(600); await p.reload({ waitUntil: 'commit' }); await p.waitForSelector('#sphere .contenu *'); await p.evaluate(() => { location.hash = '#/parametres'; }); await p.waitForTimeout(1800); ok(await p.evaluate(() => scrollY) < 20, 'Page changée juste après l’ouverture : elle reste en haut');
  await p.goto(A + '#/maison/repas'); await p.waitForTimeout(500); await p.click('[data-vue="recettes"]'); await rouvrir(40); ok((await p.evaluate(() => location.hash || '#/')) === '#/', 'Deux jours plus tard : accueil');
  ok(!err.length, 'Aucune erreur ' + err.join(' | ')); await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); process.exit(ko ? 1 : 0);
})();
