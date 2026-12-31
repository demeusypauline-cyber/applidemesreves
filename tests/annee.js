// Mon année : les chiffres viennent des autres sphères, les années se feuillettent, l'accueil la propose en fin d'année seulement.
const { chromium } = require('playwright'); const ADRESSE = 'http://localhost:8765/';
let echecs = 0; const ok = (v, t) => { console.log((v ? 'OK   ' : 'ÉCHEC ') + t); if (!v) echecs++; };
const objets = [
  { id: 'v1', intitule: 'Robe test', statut: 'Dressing' }, { id: 'v2', intitule: 'Pull test', statut: 'Vendu', prixVente: 12.5, dateVente: '2026-04-02' },
  { id: 'p1', nature: 'port', date: '2026-03-01', pieces: ['v1', 'v1', 'v2'] }, { id: 'p1-sport', nature: 'port', date: '2026-03-01', occasion: 'Sport', pieces: ['v1'] }, { id: 'p2', nature: 'port', date: '2026-03-02', pieces: ['v1', 'disparu'] }, { id: 'p3', nature: 'port', date: '2025-03-02', pieces: ['v1'] }, { id: 'p4', nature: 'port', date: '2026-03-05', pieces: ['v1'], supprime: true },
  { id: 'f1', nature: 'film', titre: 'Film A', type: 'Film', statut: 'Vu', fin: '2026-02-01', note: 3 }, { id: 'f2', nature: 'film', titre: 'Série B', type: 'Série', statut: 'Vu', fin: '2026-02-03', note: 5 }, { id: 'f3', nature: 'film', titre: 'Film C', type: 'Film', statut: 'Abandonné', fin: '2026-02-03', note: 5 },
  { id: 'l1', nature: 'livre', titre: 'Livre A', statut: 'Lu', fin: '2026-05-01', note: 4, pagesTotales: 1200 },
  { id: 'm1', nature: 'seance', type: 'Match', date: '2026-06-01', resultat: 'Gagné', pointsA: 21, pointsB: 10, score: '21-10', equipeA: ['Moi', 'Zoé'], equipeB: ['Max', 'Ana'] },
  { id: 'i1', nature: 'envie-idee', liste: 'x', titre: 'Vase test', offertLe: '2026-01-05', offertPar: 'Zoé' },
  ...[1, 2, 3, 4, 5].map((n) => ({ id: 'sante-2026-07-0' + n, nature: 'sante-jour', date: '2026-07-0' + n, humeur: 4, sommeil: 7.5 })),
];
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', (e) => ok(false, 'Erreur : ' + e.message)); p.setDefaultTimeout(8000);
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00')); await p.goto(ADRESSE); await p.waitForSelector('#accueil .zones');
  const r = await p.evaluate(async (l) => { const m = await import('/journal/annee.js'); return { b: Object.fromEntries(m.bilan(l, '2026').map((x) => [x.cle, x])), vide: m.bilan(l, '2024').length, ans: m.anneesDe(l).join() }; }, objets);
  ok(r.vide === 0 && r.ans === '2025,2026', 'Seulement les années où il y a quelque chose (' + r.ans + ')');
  ok(r.b.tenues.grand === '2' && r.b.tenues.rangs[0].nom === 'Robe test' && r.b.tenues.rangs[0].valeur === '2 fois' && r.b.tenues.rangs.length === 2, 'Tenues : une pièce compte une fois par jour, une pièce disparue ou un jour supprimé ne compte pas');
  ok(r.b.films.grand === '2' && r.b.films.sous === '1 film, 1 série ou animé' && r.b.films.rangs[0].nom === 'Série B', 'Films : les vus seulement, le mieux noté d’abord');
  ok(/1.200 pages/.test(r.b.livres.sous) && /1 match gagné sur 1/.test(r.b.sport.sous) && r.b.sport.rangs[0].nom === 'Zoé', 'Livres et sport');
  ok(r.b.moi.grand === '7 h 30' && r.b.moi.humeurs.length === 5 && r.b.cadeaux.rangs[0].valeur === 'Zoé' && r.b.ventes.grand === '12,50 €', 'Sommeil, wishlist, ventes');
  await p.evaluate(async (l) => { const m = await import('/garde-robe/donnees.js'); for (const o of l) await m.ecrireObjet({ cree: 1, modifie: 1, couleurs: [], saisons: [], occasions: [], ...o }); }, objets);
  await p.click('#annee-accueil a'); await p.waitForSelector('.an-bloc'); ok(await p.innerText('.an-tete h2') === '2026', 'Fin décembre : l’accueil ouvre mon année');
  await p.click('.an-avant'); await p.waitForFunction(() => document.querySelector('.an-tete h2').textContent === '2025'); ok(await p.isDisabled('.an-avant') && (await p.$$('.an-bloc')).length === 1 && await p.evaluate(() => location.hash) === '#/annee/bilan/2025', 'Année précédente');
  for (const theme of ['clair', 'sombre']) {   // chaque texte des blocs se lit
    await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme); await p.click('.an-apres').catch(() => {}); await p.waitForFunction(() => document.querySelectorAll('.an-bloc').length > 3);
    const pire = await p.evaluate(() => { const lum = (c) => { const [r, g, v] = c.match(/[\d.]+/g).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * v; };
      return Math.min(...[...document.querySelectorAll('.an-bloc')].flatMap((s) => { const f = lum(getComputedStyle(s).backgroundColor); return [...s.querySelectorAll('h3, strong, p, b, small')].map((e) => { const t = lum(getComputedStyle(e).color); return (Math.max(f, t) + .05) / (Math.min(f, t) + .05); }); })); });
    ok(pire >= 4.5, `Tout se lit en ${theme} (${pire.toFixed(1)})`); await p.click('.an-avant').catch(() => {}); await p.waitForFunction(() => document.querySelectorAll('.an-bloc').length === 1);
  }
  await p.clock.setFixedTime(new Date('2027-06-20T10:00:00')); await p.goto(ADRESSE + '#/'); await p.reload(); await p.waitForSelector('#accueil .zones'); ok(await p.isHidden('#annee-accueil'), 'En juin : rien sur l’accueil');
  await p.evaluate(() => { location.hash = '#/journal/souvenirs'; }); await p.click('.sv-annee'); await p.waitForSelector('.an-bloc'); ok(await p.innerText('.an-tete h2') === '2026', 'Depuis Souvenirs, toute l’année');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
