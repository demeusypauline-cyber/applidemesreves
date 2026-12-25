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
  ok(await p.locator('.pa-lieu').count() === 6, 'Six endroits proposés');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'pa1.png' });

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

  // trois livres en cours : une seule étagère, sans déborder ; tranches : le texte reste dans le livre
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (const o of (await d.tousLesObjets()).filter((x) => x.nature === 'livre')) await d.supprimerObjet(o.id);
    for (let i = 0; i < 3; i++) await d.enregistrerObjet({ id: 'ec' + i, nature: 'livre', titre: 'Livre ' + i, statut: 'En cours', debut: '2026-12-0' + (i + 1), cree: i + 1, modifie: 1 });
    for (let i = 0; i < 24; i++) await d.enregistrerObjet({ id: 'al' + i, nature: 'livre', titre: 'Un titre inventé vraiment très long pour voir où il se coupe ' + i, origine: i % 2 ? 'Non possédé' : 'Bibliothèque', statut: 'À lire', pagesTotales: 60 + i * 30, cree: 10 + i, modifie: 1 }); });
  for (const w of [360, 390, 412, 800]) {
    await p.setViewportSize({ width: w, height: 850 }); await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-dos');
    const r = await p.evaluate(() => { const hors = (x, c) => { const a = x.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1; };
      return { rangs: document.querySelectorAll('.lo-planche-face').length, planches: [...document.querySelectorAll('.lo-planche')].filter((c) => [...c.children].some((x) => { const a = x.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.right > b.right + 1; })).length, textes: [...document.querySelectorAll('.lo-dos, .lo-plat')].filter((c) => hors(c.querySelector('span'), c)).length }; });
    ok(r.rangs === 1 && !r.planches && !r.textes, `Largeur ${w} : trois livres en cours sur une étagère, rien ne déborde ${JSON.stringify(r)}`);
  }
  if (process.env.CAPTURES) { await p.setViewportSize({ width: 390, height: 850 }); await p.reload(); await p.waitForTimeout(700); await p.screenshot({ path: process.env.CAPTURES + 'et.png' }); }

  // deux piles de livres empruntés tiennent côte à côte sur une étagère
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (const o of (await d.tousLesObjets()).filter((x) => x.nature === 'livre')) await d.supprimerObjet(o.id);
    for (let i = 0; i < 10; i++) await d.enregistrerObjet({ id: 'pi' + i, nature: 'livre', titre: 'Emprunt ' + i, origine: 'Non possédé', statut: 'À lire', pagesTotales: 450, cree: i + 1, modifie: 1 }); });
  // aucune place perdue : le premier livre d'une étagère n'aurait pas tenu au bout de la précédente
  const melange = async () => p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (let i = 0; i < 40; i++) await d.enregistrerObjet({ id: 'me' + i, nature: 'livre', titre: 'Mélange ' + i * 7, origine: i % 5 < 2 ? 'Non possédé' : 'Bibliothèque', statut: 'Abandonné', pagesTotales: 80 + (i * 97) % 600, cree: 100 + i, modifie: 1 }); });
  const perdue = () => p.evaluate(() => { const c = [...[...document.querySelectorAll('.lo-rayon')].at(-1).querySelectorAll('.lo-planche')]; return c.slice(0, -1).filter((x, i) => { const libre = x.getBoundingClientRect().right - 6 - x.lastElementChild.getBoundingClientRect().right - 4, n = c[i + 1].firstElementChild; return n.matches('.lo-dos') ? n.getBoundingClientRect().width + 12 <= libre : false; }).length + (c.some((x) => x.lastElementChild.getBoundingClientRect().right > x.getBoundingClientRect().right) ? 100 : 0); });
  for (const w of [360, 390]) {
    if (w === 390) { await melange(); for (const v of [360, 390, 800]) { await p.setViewportSize({ width: v, height: 850 }); await p.reload(); await p.waitForSelector('.lo-dos'); const n = await perdue(); ok(n === 0, `Largeur ${v} : pas de place perdue au bout des étagères, rien ne déborde (${n})`); } }
    await p.setViewportSize({ width: w, height: 850 }); await p.goto(A + '#/cinematheque/livres'); await p.reload(); await p.waitForSelector('.lo-pile');
    const r = await p.evaluate(() => { const c = document.querySelector('.lo-planche'), f = [...c.querySelectorAll('.lo-pile')]; return [document.querySelector('.lo-rayon').querySelectorAll('.lo-planche').length, f.length, f.at(-1).getBoundingClientRect().right <= c.getBoundingClientRect().right]; });
    ok(r[0] === 1 && r[1] === 2 && r[2], `Largeur ${w} : deux piles sur la même étagère ${r}`);
  }

  const u = await p.evaluate(async () => { const m = await import('./loisir/partage.js'); return [m.titreSeul('Un Titre : Nom, Prénom: Amazon.fr: Livres'), m.titreSeul('Saga : tome 1 - Autrice | fnac'), m.isbnDe('https://www.amazon.fr/x/dp/2070612759/ref=1'), m.isbnDe('https://x.exemple/p/9781234567890')]; });
  ok(u[0] === 'Un Titre' && u[1] === 'Saga : tome 1' && u[2] === '2070612759' && u[3] === null, 'Titres nettoyés et ISBN vérifiés ' + u.join(' / '));
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
