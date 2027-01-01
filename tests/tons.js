// États opposés : jamais la même couleur (gagné/perdu, je dois/on me doit, en retard/atteint, linge), lisibles en clair et en sombre. Données inventées.
const { chromium } = require('playwright'); const A = process.env.ADRESSE ?? 'http://localhost:8765/'; let ko = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + t); if (!c) ko++; };
(async () => {
  const b = await chromium.launch(), J = Array.from({ length: 120 }, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  await Promise.all(['clair', 'sombre'].map(async (theme) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' })).newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); await p.goto(A);
    await p.evaluate(async ([theme, d]) => {
      localStorage.setItem('reves-theme', theme); const { ecrireObjet } = await import('./garde-robe/donnees.js'); let k = 0; const x = (o) => ecrireObjet({ id: 'z' + ++k, cree: k, modifie: 1, ...o });
      for (const [i, [a, c]] of [[21, 15], [18, 21], [21, 19]].entries()) await x({ nature: 'seance', type: 'Match', date: d[i], equipeA: ['Moi', 'Alix'], equipeB: ['Sam', 'Lou'], pointsA: a, pointsB: c, score: `${a}-${c}`, resultat: a > c ? 'Gagné' : 'Perdu' });
      for (const l of ['Déjà porté', 'Au lavage']) await x({ intitule: l, type: 'Vêtement', statut: 'Dressing', categorie: 'Pull', linge: l, couleurs: [], saisons: [], occasions: [] });
      await x({ id: 'c1', nature: 'contact', prenom: 'Alix' }); await x({ id: 'c2', nature: 'contact', prenom: 'Sam' }); await x({ nature: 'dette', sens: 'doit', personne: 'c1', montant: 12, date: d[1] }); await x({ nature: 'dette', sens: 'dois', personne: 'c2', montant: 30, date: d[2] });
      await x({ nature: 'tache-maison', nom: 'Vitres', tous: 7, dernier: d[9] });
    }, [theme, J]);
    const aller = async (r, s) => { await p.goto(A + '#/' + r); await p.reload(); await p.waitForSelector(s); await p.waitForTimeout(300); };
    // couleur, fond, contraste du texte sur son fond
    const lire = (s) => p.$eval(s, (e) => { const n = (c) => c.match(/[\d.]+/g).map(Number), l = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }; const texte = getComputedStyle(e).color; let f = e, fond; while (f && ((fond = getComputedStyle(f).backgroundColor), (n(fond)[3] ?? 1) < .9)) f = f.parentElement; const a = l(n(texte)), b = l(f ? n(fond) : [255, 255, 255]); return { texte, fond: getComputedStyle(e).backgroundColor, r: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }; });
    const paire = async (nom, s1, s2, quoi) => { const [x, y] = [await lire(s1), await lire(s2)]; ok(x[quoi] !== y[quoi] && x.r >= 4.5 && y.r >= 4.5, `${theme} ${nom} : deux couleurs, lisibles (${x.r.toFixed(1)}, ${y.r.toFixed(1)})`); };
    await aller('sport/sports', '#sphere .contenu'); await p.getByText('Badminton').first().click(); await p.waitForSelector('.sp-resultat-perdu');
    await paire('matchs gagnés et perdus', '.sp-resultat-gagne', '.sp-resultat-perdu', 'fond'); await paire('totaux', '#sp-resume [data-ton=bien]', '#sp-resume [data-ton=mal]', 'texte');
    await p.locator('[data-ouvrir]').first().click(); await p.waitForSelector('.sp-scores[data-resultat=gagne]'); await paire('score de la fenêtre', '.sp-score-a input', '.sp-score-b input', 'fond'); await paire('Elo gagné et perdu', '.sp-delta em.gain', '.sp-delta em.perte', 'texte');
    await p.fill('[name=scoreB]', '25'); ok(await p.$('.sp-scores[data-resultat=perdu]'), `${theme} : le score change, les couleurs suivent`);
    await aller('garde-robe/dressing', '.gr-linge'); await paire('linge porté et au lavage', '.gr-linge[data-linge="1"]', '.gr-linge[data-linge="2"]', 'fond');
    await aller('finances/dettes', '.fi-deux'); await paire('je dois et on me doit', '.fi-deux [data-ton=emprunt]', '.fi-deux [data-ton=pret]', 'texte'); await paire('chaque personne', '.fi-ligne [data-ton=emprunt]', '.fi-ligne [data-ton=pret]', 'texte');
    await aller('maison/menage', '[data-ton=mal]'); ok((await lire('small [data-ton=mal]')).r >= 4.5, `${theme} ménage en retard : lisible`);
    ok(!err.length, theme + ' : aucune erreur ' + err.join(' | '));
  }));
  console.log(ko ? ko + ' échec(s)' : 'Tout est bon'); await b.close(); process.exit(ko ? 1 : 0);
})();
