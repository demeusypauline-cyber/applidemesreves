// Style « Spotify » de la Cinémathèque : claire ou sombre selon le thème, tout se lit, rien ne dépasse ; les autres sphères gardent leur style. Titres inventés.
// Lancer : node tests/style-spotify.js
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const audit = () => { const out = new Set(), rgb = (c) => c.match(/[\d.]+/g).map(Number), lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const racine = document.querySelector('dialog[open]') ?? document.querySelector('#sphere');
  const fond = (el) => { const voiles = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage.includes('gradient') && !e.matches('#sphere, .onglets')) { const m = s.backgroundImage.match(/rgba?\([^)]+\)/g).map(rgb); return m[0]; } const c = rgb(s.backgroundColor), a = c[3] ?? 1; if (a > .97) return voiles.reduceRight((b, v) => b.map((x, i) => x * (1 - v[3]) + v[i] * v[3]), c.slice(0, 3)); if (a) voiles.push(c); } return document.documentElement.dataset.theme === 'sombre' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches) ? [0, 0, 0] : [255, 255, 255]; };
  for (const el of racine.querySelectorAll('*')) { if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.matches('option, .sr') || el.closest('.lo-dos, .lo-plat, .lo-couverture, .lo-mp')) continue; if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const s = getComputedStyle(el), a = lum(rgb(s.color)), b = lum(fond(el)), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), grand = parseFloat(s.fontSize) >= 18.6 || (parseFloat(s.fontSize) >= 14 && s.fontWeight >= 700); if (r < (grand ? 3 : 4.5)) out.add(`${r.toFixed(1)} ${el.className || el.tagName} « ${el.textContent.trim().slice(0, 20)} »`); }
  return [...out]; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([['clair', 390], ['sombre', 390], ['auto', 820], ['auto', 390], ['clair', 1180]].map(async ([theme, w], n) => {
    const p = await (await b.newContext({ viewport: { width: w, height: 850 }, colorScheme: n === 3 ? 'dark' : 'light', serviceWorkers: 'block' })).newPage(), err = []; p.on('pageerror', (e) => err.push(e.message));
    await p.goto(A); await p.evaluate(async (theme) => { localStorage.setItem('reves-theme', theme); const d = await import('./garde-robe/donnees.js'); let k = 0;
      for (const [n, sts] of [['livre', ['En cours', 'À lire', 'Lu', 'Abandonné']], ['webtoon', ['En cours', 'Lu']], ['film', ['En cours', 'À voir', 'Vu']]]) for (let i = 0; i < 18; i++) { k++; const type = n === 'film' ? ['Film', 'Série', 'Animé'][i % 3] : undefined;
        await d.ecrireObjet({ id: 'x' + k, nature: n, titre: ['Marées', 'Un titre inventé vraiment très long pour voir la coupe', 'Nuit'][i % 3] + ' ' + i, auteur: n === 'film' ? undefined : 'Autrice Inventée', type, genre: 'Drame', etiquettes: i % 4 ? [] : ['Doudou'], statut: sts[(i / 3 | 0) % sts.length], note: i % 6 || null, couleur: i % 5, fin: '2026-03-11', cree: k, modifie: 1, ...(type && type !== 'Film' ? { saisons: [{ eps: 12, statut: 'En cours', vus: [1, 2] }] } : {}) }); } }, theme);
    const fautes = new Set(); let large = true;
    for (const o of ['livres', 'webtoons', 'films', 'series', 'animes']) {
      await p.goto(A + '#/cinematheque/' + o); await p.reload(); await p.waitForSelector('#lo-resume .gr-tuile'); await p.waitForTimeout(250);
      for (const x of await p.evaluate(audit)) fautes.add(o + ' ' + x);
      large &&= await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
      await p.locator('[data-ouvrir]').first().click(); await p.waitForSelector('#lo-dlg[open]'); await p.waitForTimeout(300); for (const x of await p.evaluate(audit)) fautes.add(o + ' fiche ' + x);
      large &&= await p.$eval('#lo-dlg', (d) => d.scrollWidth <= d.clientWidth + 1); await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(150);
    }
    ok(!fautes.size, `${theme} ${w} : tout se lit ${[...fautes].slice(0, 8).join(' | ')}`); ok(large, `${theme} ${w} : rien ne dépasse`);
    const etat = () => p.evaluate(() => ({ style: document.documentElement.dataset.style ?? '', theme: document.documentElement.dataset.theme ?? '', fond: getComputedStyle(document.body).backgroundColor, police: getComputedStyle(document.body).fontFamily.slice(0, 7), choix: localStorage.getItem('reves-theme') }));
    const la = await etat(); await p.evaluate(() => { location.hash = '#/voyages/liste'; }); await p.waitForTimeout(700); const ici = await etat();
    const noir = theme === 'sombre' || n === 3; ok(la.style === 'spotify' && la.fond === (noir ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)') && !ici.style && ici.theme === (theme === 'auto' ? '' : theme) && ici.police !== 'Figtree' && ici.choix === theme, `${theme} ${w} : la Cinémathèque suit mon thème, les autres sphères gardent leur style ${JSON.stringify(ici)}`);
    ok(!err.length, `${theme} ${w} : aucune erreur ${err.join(' | ')}`);
  }));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
