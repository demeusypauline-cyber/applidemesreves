// Tests du partage vers l'appli : choix de la sphère, livre rempli (auteur, pages, photo), film rempli. Titres et liens fictifs.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/partage.js
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
(async () => {
  const b = await chromium.launch(), erreurs = [];
  const p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && erreurs.push(m.text()));
  let page = { data: PNG, type: 'image/png' }, biblio = null, docs = [], coupe = false; const vus = [];
  await p.route('https://script.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/"apercu"/.test(r.request().postData() ?? '') ? page : { objets: [] }) }));
  await p.route('https://openlibrary.org/**', (r) => { vus.push(r.request().url()); return coupe ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(/api\/books/.test(r.request().url()) ? (biblio ? { x: biblio } : {}) : { docs }) }); });
  await p.goto(A); await p.evaluate(() => { localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/FAUX/exec'); localStorage.setItem('reves-gr-sync-cle', 'cle-de-test'); });
  const objets = (n) => p.evaluate(async (n) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => o.nature === n && !o.supprime), n);
  const partager = async (lien, titre, lieu) => { await p.goto(A + '?' + new URLSearchParams({ titre, texte: lien })); await p.click(`.pa-lieu:has-text("${lieu}")`); await p.waitForSelector('#lo-dlg[open]'); };
  const fermer = async () => { await p.click('#lo-dlg [data-fermer]'); await p.waitForSelector('#lo-dlg[open]', { state: 'detached' }).catch(() => {}); await p.waitForTimeout(300); };

  await p.goto(A + '?titre=T&texte=' + encodeURIComponent('https://boutique.exemple/a')); await p.waitForSelector('.pa-lieu');
  ok(await p.locator('.pa-lieu').count() === 9, 'Neuf endroits proposés');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'pa1.png' });

  // parfum, soin, maquillage : droit dans Beauté, rien dans la wishlist
  page = { data: PNG, type: 'image/png', titre: 'Nuit Inventée Eau de toilette 50 ml', marque: 'Maison Fictive', prix: 42, parfum: 'Notes de tête : bergamote. Notes de cœur : rose. Notes de fond : vanille.' };
  const beaute = async (nom, lien, fen) => { await p.goto(A + '?' + new URLSearchParams({ titre: nom, texte: lien })); await p.click('.pa-lieu:has-text("' + fen[1] + '")'); await p.waitForSelector(fen[0] + '[open]'); await p.waitForFunction((d) => document.querySelector(d + ' [name=nom]').value && !document.querySelector(d + ' [aria-busy]'), fen[0]); };
  await beaute('Nuit', 'https://boutique.exemple/nuit', ['#pf-dlg', 'Parfum']); ok(/beaute\/parfums/.test(p.url()) && /Nuit/.test(await p.inputValue('#pf-dlg [name=nom]')) && await p.inputValue('#pf-dlg [name=marque]') === 'Maison Fictive' && await p.inputValue('#pf-dlg [name=prix]') === '42' && !!(await p.$('#pf-apercu img')), 'Parfum : la fiche s’ouvre dans Beauté, déjà remplie');
  await p.click('#pf-dlg [type=submit]'); await p.waitForTimeout(600); let bt = await objets('beaute'); ok(bt.length === 1 && bt[0].rayon === 'Parfum' && bt[0].etat === 'En cours' && bt[0].photoMaj && bt[0].fond.join() === 'Vanille' && !(await objets('envie-idee')).length && await p.isVisible('.lo-carte'), 'Parfum gardé dans Beauté, avec sa photo et ses notes, rien dans la wishlist');
  await p.goto(A + '?' + new URLSearchParams({ titre: 'Nuit', texte: 'https://boutique.exemple/nuit' })); await p.click('.pa-lieu:has-text("Parfum")'); await p.waitForSelector('#pf-dlg[open]'); await p.waitForTimeout(300); await p.click('#pf-dlg [type=submit]'); await p.waitForTimeout(400); ok((await objets('beaute')).length === 1, 'Le même parfum deux fois : pas de doublon');
  page = { ...page, titre: 'Sérum Inventé 30 ml', prix: 12 }; await beaute('Sérum', 'https://boutique.exemple/serum', ['#bt-dlg-produit', 'Skin care']); ok(await p.inputValue('#bt-dlg-produit [name=type]') === 'Sérum' && !!(await p.$('#bt-apercu img')), 'Skin care : pareil'); await p.click('#bt-dlg-produit [type=submit]'); await p.waitForTimeout(600); ok((await objets('beaute')).some((x) => x.rayon === 'Skin care' && x.photoMaj) && await p.isVisible('.gr-carte'), 'Skin care gardé, et visible');
  page = { erreur: 'page', code: 403 }; await beaute('Rouge Inventé', 'https://boutique.exemple/rouge', ['#bt-dlg-produit', 'Maquillage']); ok(/Rouge Inventé/.test(await p.inputValue('#bt-dlg-produit [name=nom]')), 'Boutique qui bloque : au moins le nom et le lien'); await p.evaluate(() => document.querySelector('#bt-dlg-produit').close());
  // le + de l'onglet Finis garde le parfum dans Finis
  await p.goto(A + '#/beaute/parfums'); await p.reload(); await p.click('[data-onglet=finis]'); await p.click('.gr-vide [data-plus]'); await p.waitForSelector('#pf-dlg[open]'); await p.fill('#pf-dlg [name=nom]', 'Flacon fini'); await p.click('#pf-dlg [type=submit]'); await p.waitForTimeout(500); ok(/Flacon fini/.test(await p.innerText('#lo-liste')) && await p.getAttribute('[data-onglet=finis]', 'aria-selected') === 'true', 'Le + : le nouveau parfum se voit tout de suite');
  page = { data: PNG, type: 'image/png' };

  // livre avec ISBN
  biblio = { title: 'Le Jardin fictif', authors: [{ name: 'Autrice Inventée' }], number_of_pages: 312 };
  await partager('https://librairie.exemple/livre/9782070612758', 'Le Jardin fictif - Autrice Inventée - Librairie', 'Livre');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'pa2.png' });
  ok(await p.inputValue('#lo-dlg [name=auteur]') === 'Autrice Inventée' && await p.inputValue('#lo-dlg [name=pagesTotales]') === '312', 'Livre : fiche ouverte avec auteur et pages');
  await p.evaluate(() => document.querySelector('#lo-dlg input[name^="statut"][value="En cours"], #lo-dlg input[value="En cours"]').click()); await fermer();
  let l = await objets('livre'); ok(l.length === 1 && l[0].titre === 'Le Jardin fictif' && l[0].photoMaj && l[0].lien, 'Livre : titre propre, photo et lien gardés');
  await p.waitForTimeout(400); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'pa3.png' });
  await partager('https://librairie.exemple/livre/9782070612758', 'Le Jardin fictif', 'Livre'); ok((await objets('livre')).length === 1, 'Même livre partagé deux fois : pas de doublon'); await fermer();

  // sans ISBN : recherche par titre ; deux auteurs possibles et aucun sur la page = champ vide
  docs = [{ key: '/works/1', title: 'La Nuit fictive', author_name: ['Aa Un'], number_of_pages_median: 100 }, { key: '/works/2', title: 'La Nuit fictive', author_name: ['Bb Deux'], number_of_pages_median: 200 }];
  await partager('https://avis.exemple/nuit', 'La Nuit fictive - Bb Deux - Avis', 'Livre'); l = (await objets('livre')).find((x) => /nuit$/.test(x.lien)); ok(l.auteur === 'Bb Deux' && l.pagesTotales === 200, 'Sans ISBN : le bon auteur est choisi grâce à la page'); await fermer();
  await partager('https://avis.exemple/nuit2', 'La Nuit fictive', 'Livre'); l = (await objets('livre')).find((x) => /nuit2$/.test(x.lien)); ok(!l.auteur && !l.pagesTotales, 'Auteur incertain : champ laissé vide'); await fermer();
  coupe = true; await partager('https://avis.exemple/panne', 'Livre en panne', 'Livre'); ok((await objets('livre')).some((x) => x.titre === 'Livre en panne'), 'Open Library en panne : le livre est gardé quand même'); await fermer(); coupe = false;

  const avant = vus.length;
  await partager('https://cine.exemple/f', 'Le Film fictif (2019) - IMDb', 'Film'); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'pa4.png' }); await fermer();
  let f = await objets('film'); ok(f.length === 1 && f[0].titre === 'Le Film fictif' && f[0].type === 'Film' && f[0].photoMaj && vus.length === avant, 'Film : titre propre et affiche, rien envoyé à Open Library');
  await p.waitForSelector('.lo-carte .lo-couv img', { state: 'attached' }); ok(true, 'Affiche visible dans la liste'); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'pa5.png' });
  await partager('https://cine.exemple/s', 'Série fictive', 'Série'); await fermer(); f = await objets('film'); ok(f.some((x) => x.type === 'Série'), 'Série rangée dans Séries');

  // dates : En cours = début ; Vu = début gardé et fin ; À voir = plus aucune date
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'dt', nature: 'film', type: 'Film', titre: 'Film daté', statut: 'À voir', cree: 1, modifie: 1 }); await d.enregistrerObjet({ id: 'wt', nature: 'webtoon', titre: 'Webtoon daté', statut: 'À lire', cree: 1, modifie: 1 }); });
  const lire = async (id) => { await p.waitForTimeout(600); return p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), id); };
  for (const [id, onglet, fini, attente, nom] of [['dt', 'films', 'Vu', 'À voir', 'pstatut'], ['wt', 'webtoons', 'Lu', 'À lire', 'statut']]) {
    await p.goto(A + '#/cinematheque/' + onglet); await p.reload(); await p.waitForSelector('[data-filtre]');
    await p.evaluate((a) => document.querySelector(`[data-filtre="${a}"]`).click(), attente); await p.click(`[data-ouvrir="${id}"]`);
    const mettre = async (v) => { await p.evaluate(() => { if (!document.querySelector('#lo-dlg input[name^="pstatut"]')) document.querySelector('#lo-dlg [data-ouvrir-partie]')?.click(); }); await p.evaluate(([n, v]) => document.querySelector(`#lo-dlg input[name^="${n}"][value="${v}"]`).click(), [nom, v]); return lire(id); };
    let o = await mettre('En cours'); ok(o.statut === 'En cours' && o.debut && !o.fin, onglet + ' : En cours met la date de début');
    await p.evaluate((n) => { const c = document.querySelector(`#lo-dlg [name=${n}]`); c.value = '2026-01-05'; c.dispatchEvent(new Event('change', { bubbles: true })); }, nom === 'pstatut' ? 'pdebut' : 'debut');
    o = await mettre(fini); ok(o.statut === fini && o.debut === '2026-01-05' && o.fin && o.fin !== o.debut, onglet + ' : fini garde le début et met la fin');
    o = await mettre(attente); ok(o.statut === attente && !o.debut && !o.fin && !o.parties?.[1]?.debut && !o.parties?.[1]?.fin, onglet + ' : à voir efface les deux dates');
    o = await mettre(fini); ok(o.debut && o.debut === o.fin, onglet + ' : fini sans début met les deux dates'); await fermer();
  }

  const u = await p.evaluate(async () => { const m = await import('./loisir/partage.js'); return [m.titreSeul('Un Titre : Nom, Prénom: Amazon.fr: Livres'), m.titreSeul('Saga : tome 1 - Autrice | fnac'), m.isbnDe('https://www.amazon.fr/x/dp/2070612759/ref=1'), m.isbnDe('https://x.exemple/p/9781234567890')]; });
  ok(u[0] === 'Un Titre' && u[1] === 'Saga : tome 1' && u[2] === '2070612759' && u[3] === null, 'Titres nettoyés et ISBN vérifiés ' + u.join(' / '));
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
