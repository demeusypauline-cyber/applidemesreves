// Tests de l'accueil (maquette de Pauline du 5 décembre 2026). Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/accueil.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const ecrire = (p, objets) => p.evaluate(async (objets) => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
  const t = db.transaction('objets', 'readwrite'); const s = t.objectStore('objets'); s.clear(); objets.forEach((o) => s.put(o));
  await new Promise((r) => { t.oncomplete = r; }); db.close();
}, objets);

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await ecrire(p, []); await p.reload(); await p.waitForSelector('#zones .zone');

  ok((await p.$eval('.marque', (e) => e.textContent)).includes('Mes Rêves') && (await p.$eval('#titre-accueil', (e) => e.textContent)).match(/^Bon(jour|soir)/), 'En-tête « Mes Rêves » et bonjour ou bonsoir selon l’heure');
  ok(await p.$eval('#accueil', (e) => { const y = (q) => e.querySelector(q).getBoundingClientRect().top; return y('#titre-accueil') < y('.jours') && y('.jours') < y('#zones'); }), 'Ma journée juste sous le bonjour, puis les sphères');
  for (const h of ['garde-robe/dressing', 'maison/courses', 'journal/memos', 'relations/contacts', 'maison/courses']) { await p.goto(ADRESSE + '#/' + h); await p.waitForTimeout(250); }
  await p.goto(ADRESSE + '#/'); await p.waitForTimeout(400);
  ok(!/Ouverts souvent/i.test(await p.innerText('#accueil')) && !(await p.$('#recents')), 'Plus de « Ouverts souvent »'); ok(await p.$$eval('#zones .zone', (l) => new Set(l.map((x) => { const r = x.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; })).size === 1 && l[0].getBoundingClientRect().width <= 60), 'Icônes des sphères petites et toutes de la même taille'); ok(await p.$$eval('#zones .zone .motif svg', (l) => l.every((x) => Math.round(x.getBoundingClientRect().width) === 34 && parseFloat(getComputedStyle(x).strokeWidth) === 1.6)), 'Dessin des sphères : ni trop fin, ni trop gros');
  { const etat = () => p.$eval('#zones .groupe', (g) => ({ ouvert: g.querySelector('.groupe-bascule').getAttribute('aria-expanded'), h: Math.round(g.querySelector('.zones').getBoundingClientRect().height), carre: (() => { const r = g.querySelector('.zone').getBoundingClientRect(); return Math.round(r.width) === Math.round(r.height); })() }));
    const avant = await etat(); await p.click('#zones .groupe-bascule'); await p.waitForTimeout(300); const plie = await etat(); await p.click('#zones .groupe-bascule'); await p.waitForTimeout(300); const apres = await etat();
    ok(avant.ouvert === 'true' && avant.h > 40 && plie.ouvert === 'false' && plie.h === 0 && apres.h === avant.h && apres.carre, `Un groupe replié disparaît, puis revient en carrés (${avant.h}, ${plie.h}, ${apres.h})`); }
  const noms = await p.$$eval('#zones .zone-nom', (z) => z.map((e) => e.textContent.trim()));
  ok(noms.join(',') === 'Santé,Garde-robe,Beauté,Sport,Journal,Objectifs,Habitudes,Méthode des J,Maison,Finances,Voyages,Relations,Cinémathèque,Inspiration', 'Quatorze cartes de sphère, en groupes : ' + noms.join(', '));
  const cols = await p.$eval('#zones .zones', (z) => new Set([...z.children].slice(0, 3).map((e) => Math.round(e.getBoundingClientRect().left))).size);
  ok(cols === 3, 'Trois colonnes de tuiles-icônes sur téléphone');
  const fonds = await p.$$eval('#zones .zone', (z) => z.map((e) => getComputedStyle(e).backgroundColor));
  ok(new Set(fonds).size >= 4, 'Au moins 4 roses pour les tuiles');
  ok(await p.$eval('.zone[data-sphere="garde-robe"]', (e) => getComputedStyle(e).color === 'rgb(255, 255, 255)'), 'Texte blanc sur la carte framboise');
  ok(!(await p.$('#rappel')), 'Pas d’encadré « À ne pas oublier » (retiré le 5 décembre 2026)');
  await ecrire(p, [{ id: 'h1', nature: 'projet', nom: 'Piano', sessions: [] }]);
  await p.goto(ADRESSE + '#/objectifs/suivi'); await p.reload(); await p.waitForSelector('#sphere:not([hidden]) .pj-carte');
  ok(await p.$eval('.pj-carte', (e) => getComputedStyle(e).boxShadow === 'none' && parseFloat(getComputedStyle(e).borderTopWidth) === 0 && getComputedStyle(e).backgroundColor !== getComputedStyle(document.body).backgroundColor), 'Style aplats : cartes blanches en aplat sur le fond gris, sans contour ni ombre');
  ok(await p.$$eval('.gr-titre-groupe', (l) => l.every((e) => getComputedStyle(e, '::after').content === 'none' && parseFloat(getComputedStyle(e).borderBottomWidth) === 0)), 'Aucun trait sous ou à côté des titres de groupe');
  ok(await p.$eval('#titre-sphere', (e) => Number(getComputedStyle(e).fontWeight) >= 800 && /^Figtree/.test(getComputedStyle(e).fontFamily)), 'Titre de sphère en Figtree très gras');
  ok(await p.$eval('.onglet[aria-current="page"]', (e) => getComputedStyle(e, '::after').content !== 'none'), 'Onglet actif souligné');
  await p.goto(ADRESSE); await p.waitForSelector('#accueil:not([hidden])');
  ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Pas de débordement');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  // curseur sommeil : glisser à droite pour me coucher, à gauche pour me lever (heure réelle)
  {
    const c2 = await b.newContext({ viewport: { width: 412, height: 900 } }), q = await c2.newPage();
    await q.clock.install({ time: new Date('2026-12-15T23:10:00') });
    await q.goto(ADRESSE); await q.waitForSelector('.glisse');
    const etat = () => q.$eval('.glisse', (g) => g.getAttribute('aria-checked'));
    const glisser = async (droite) => { await q.locator('.glisse').scrollIntoViewIfNeeded(); const k = await q.locator('.glisse-bouton').boundingBox(), t = await q.locator('.glisse').boundingBox(), x0 = k.x + k.width / 2, y = k.y + k.height / 2, x1 = droite ? t.x + t.width - 10 : t.x + 10;
      await q.mouse.move(x0, y); await q.mouse.down(); await q.mouse.move((x0 + x1) / 2, y, { steps: 4 }); await q.mouse.move(x1, y, { steps: 4 }); 
      await q.evaluate(() => { window.trace = []; const t0 = performance.now(), f = () => { const k = document.querySelector('.glisse-bouton')?.getBoundingClientRect(); trace.push(k ? k.x : null); if (performance.now() - t0 < 900) requestAnimationFrame(f); }; f(); });
      await q.mouse.up(); await q.waitForTimeout(1500);
      const tr = await q.evaluate(() => trace), recul = tr.some((x, i) => x === null || (i && (droite ? tr[i - 1] - x : x - tr[i - 1]) > 1));
      ok(!recul && tr.length > 10, `Curseur sommeil vers ${droite ? 'la lune' : 'le soleil'} : aucun retour en arrière une fois lâché (${Math.round(Math.min(...tr))} à ${Math.round(Math.max(...tr))})`); };
    await (await c2.newCDPSession(q)).send('Emulation.setCPUThrottlingRate', { rate: 8 });   // aussi lent qu'un téléphone : l'enregistrement prend plusieurs images
    ok((await etat()) === 'false', 'Curseur sommeil : éveillée au départ');
    await glisser(true); ok((await etat()) === 'true' && /23 h 10/.test(await q.$eval('.glisse', (g) => g.innerText)), 'Glisser à droite : couchée, heure réelle affichée');
    await q.clock.setFixedTime(new Date('2026-12-16T07:30:00')); await q.reload(); await q.waitForSelector('.glisse');
    await glisser(false); ok((await etat()) === 'false' && /07 h 30/.test(await q.$eval('.glisse', (g) => g.innerText)), 'Glisser à gauche : levée, heure réelle affichée');
    // lâché trop tôt : il revient à sa place, avec la bonne icône, et rien n'est noté
    { const k = await q.locator('.glisse-bouton').boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 2, avant = await q.$eval('.glisse-bouton', (e) => e.innerHTML); await q.mouse.move(x, y); await q.mouse.down(); await q.mouse.move(x + 60, y, { steps: 4 }); await q.mouse.up(); await q.waitForTimeout(500);
      const r = await q.locator('.glisse-bouton').boundingBox(); ok(Math.abs(r.x - k.x) < 1 && (await etat()) === 'false' && await q.$eval('.glisse-bouton', (e) => e.innerHTML) === avant, 'Curseur sommeil lâché trop tôt : il revient au départ, rien n’est noté'); }
    await c2.close();
  }
  // raccourcis des nouvelles sphères : habitudes restantes, ménage du jour, plante à arroser
  {
    const c3 = await b.newContext({ viewport: { width: 412, height: 900 } }), q = await c3.newPage();
    await q.goto(ADRESSE); await q.waitForSelector('#zones .zone');
    await q.evaluate(async () => {
      const { ecrireObjet } = await import('./garde-robe/donnees.js'); const t = Date.now();
      await ecrireObjet({ id: 'hab-a', nature: 'habitude', nom: 'Eau', cible: 1, repos: [], debut: '2020-01-01', cree: t, modifie: t });
      await ecrireObjet({ id: 'tm-a', nature: 'tache-maison', nom: 'Aspirateur', tous: 7, debut: '2020-01-01', cree: t, modifie: t });
      await ecrireObjet({ id: 'pl-a', nature: 'plante', nom: 'Ficus', tous: 7, dernier: '2020-01-01', cree: t, modifie: t });
    });
    await q.reload(); await q.waitForSelector('#liste-raccourcis .raccourci');
    const ids = await q.$$eval('#liste-raccourcis [data-raccourci]', (l) => l.map((e) => e.dataset.raccourci));
    ok(['habitudes', 'menage', 'plantes'].every((i) => ids.includes(i)), 'Raccourcis habitudes, ménage et plantes sur l’accueil (' + ids.join(',') + ')');
    await q.click('[data-raccourci="menage"]'); await q.waitForTimeout(300);
    ok(/#\/maison\/menage/.test(await q.evaluate(() => location.hash)), 'Le raccourci ménage ouvre Maison › Ménage');
    await c3.close();
  }
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
