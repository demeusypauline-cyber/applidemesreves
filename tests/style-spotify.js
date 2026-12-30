// Style « Spotify » de toutes les sphères : clair ou sombre selon le thème, tout se lit, rien ne dépasse ; l'accueil suit le même style. Titres inventés.
// Lancer : node tests/style-spotify.js
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const audit = () => { const out = new Set(), rgb = (c) => c.match(/[\d.]+/g).map(Number), lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const racine = document.querySelector('dialog[open]') ?? document.querySelector('#sphere:not([hidden])') ?? document.querySelector('#accueil') ?? document.body;
  const fond = (el) => { const voiles = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage.includes('gradient') && !e.matches('#sphere, .onglets')) { const m = s.backgroundImage.match(/rgba?\([^)]+\)/g).map(rgb); if (e !== document.body) return m[0]; const t = Math.min(1, (el.getBoundingClientRect().top + scrollY) / 210); return m[0].slice(0, 3).map((x, i) => x + (m[1][i] - x) * t); } const c = rgb(s.backgroundColor), a = c[3] ?? 1; if (a > .97) return voiles.reduceRight((b, v) => b.map((x, i) => x * (1 - v[3]) + v[i] * v[3]), c.slice(0, 3)); if (a) voiles.push(c); } return document.documentElement.dataset.theme === 'sombre' || document.documentElement.classList.contains('theme-sombre') || (!document.documentElement.dataset.theme && !document.documentElement.classList.contains('theme-clair') && matchMedia('(prefers-color-scheme: dark)').matches) ? [0, 0, 0] : [255, 255, 255]; };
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
    const la = await etat(); await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(500); const ici = await etat();
    const noir = theme === 'sombre' || n === 3; ok(la.style === 'spotify' && la.fond === (noir ? 'rgb(18, 5, 11)' : 'rgb(255, 255, 255)') && ici.style === 'spotify' && ici.fond === la.fond && ici.theme === (noir ? 'sombre' : 'clair') && ici.police === 'Figtree' && ici.choix === theme, `${theme} ${w} : la sphère suit mon thème, l'accueil aussi ${JSON.stringify(ici)}`);
    ok(!err.length, `${theme} ${w} : aucune erreur ${err.join(' | ')}`);
  }));
  // toutes les autres sphères, page et fenêtre d'ajout, Méthode des J comprise
  const AUTRES = 'relations/contacts relations/tags relations/wishlist relations/arbre relations/agenda garde-robe/dressing garde-robe/tenues garde-robe/stats garde-robe/wishlist garde-robe/vente beaute/skin-care beaute/parfums beaute/routines sante/cycle sport/sports voyages/liste voyages/valise-type journal/pages journal/memos journal/listes journal/idees journal/souvenirs journal/explorer habitudes/aujourdhui finances/budget finances/depenses maison/menage maison/repas inspiration/idees objectifs/objectifs objectifs/suivi parametres/general methode-des-j/tableau-de-bord methode-des-j/a-faire methode-des-j/exos methode-des-j/matieres objectifs/planning'.split(' ');
  const jour = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
  const mdj = JSON.stringify({ ex: [{ id: 'e1', intitule: 'Zèbre', matiere: 'Maths', semestre: 'S1', evalue: jour(-3), minutes: 30, niveau: 1 }, { id: 'e2', intitule: 'Cellule', matiere: 'Bio', semestre: 'S2', evalue: jour(-2), minutes: 20, niveau: 3 }], mats: [{ semestre: 'S1', nom: 'Maths', examen: jour(10) }, { semestre: 'S2', nom: 'Bio', examen: jour(20) }], hist: [], reglages: {} });
  await Promise.all(['clair', 'sombre'].flatMap((theme) => [0, 1, 2].map(async (lot) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 850 }, colorScheme: theme === 'clair' ? 'dark' : 'light', serviceWorkers: 'block' })).newPage(), fautes = new Set(), err = []; p.on('pageerror', (e) => err.push(e.message));
    await p.addInitScript(([t, m]) => { localStorage.setItem('reves-theme', t); if (!localStorage.getItem('mes-exercices-v1')) localStorage.setItem('mes-exercices-v1', m); sessionStorage.setItem('mes-exercices-sess', '1'); }, [theme, mdj]);
    await p.goto(A); await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), j = new Date().toISOString().slice(0, 10); let k = 0; const e = (o) => d.ecrireObjet({ id: 't' + k++, modifie: 1, cree: k, ...o });
      for (const [prenom, nom] of [['Ada', 'Fictive'], ['Bob', 'Inventé'], ['Cléo', 'Test']]) await e({ nature: 'contact', prenom, nom, tags: ['Lycée'], anniversaire: '--03-1' + k });
      for (const statut of ['Dressing', 'Shopping', 'Vente']) for (const intitule of ['Robe', 'Pull', 'Jean']) await e({ nature: 'piece', intitule: intitule + ' inventé', statut, type: 'Vêtement', categorie: 'Haut', prix: 12, linge: 'Déjà porté' });
      await e({ nature: 'journal', date: j, texte: 'Une journée inventée' }); await e({ nature: 'memo', texte: 'Un mémo inventé' }); await e({ nature: 'envie', titre: 'Mug inventé', prix: 12, statut: 'souhaite' }); });
    for (const r of ['', ...AUTRES].filter((_, i) => i % 3 === lot)) {
      await p.goto(A + '#/' + r); await p.reload(); await p.waitForTimeout(/methode|planning/.test(r) ? 1500 : 700);
      if (!r && !await p.$$eval('#accueil .zone .motif svg', (l) => l.length > 5 && l.every((x) => x.checkVisibility({ visibilityProperty: true, opacityProperty: true })))) fautes.add('accueil : icônes invisibles');
      if (!r) await p.waitForFunction(() => document.querySelectorAll(':is(#jour-humeur, #jour-forme) .so-humeur').length === 10, null, { timeout: 8000 }).catch(() => {});
      if (!r && !await p.evaluate(() => { const l = [...document.querySelectorAll(':is(#jour-humeur, #jour-forme) .so-humeur')].map((e) => e.getBoundingClientRect()), s = [...document.querySelectorAll('.jours > .jour')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()); return l.length === 10 && l.every((x) => Math.abs(x.top - l[0].top) < 1 && x.width >= 30) && s.every((x, i) => !i || x.top - s[i - 1].bottom < 24); })) fautes.add('accueil : humeur et forme pas sur une ligne, ou grand vide');
      const vides = await p.evaluate(() => [...document.querySelectorAll('#sphere :is(.ev-grille, .gr-grille .gr-defile)')].filter((g) => g.checkVisibility()).some((g) => { const r = g.getBoundingClientRect(), k = [...g.children].map((x) => x.getBoundingClientRect()), l = k.filter((x) => Math.abs(x.top - k[0].top) < 2); return k.length > l.length && Math.abs((r.right - Math.max(...l.map((x) => x.right))) - (l[0].left - r.left)) > 2; })
        || [...document.querySelectorAll('#sphere .cadre-vue > .gr')].some((g) => { const k = [...g.children].filter((x) => x.checkVisibility() && getComputedStyle(x).position === 'static' && !x.matches('.ev-colle-etat, dialog')).map((x) => x.getBoundingClientRect()).filter((x) => x.height > 0); return k.some((x, i) => i && x.top - k[i - 1].bottom > 38); }));
      const tailles = await p.$$eval('#sphere :is(.ev-grille, .gr-grille .gr-defile) > li', (l) => l.filter((x) => x.checkVisibility()).every((x) => Math.abs(x.getBoundingClientRect().width - 152) < 1));
      if (!tailles) fautes.add(`${r} : cartes pas à la taille fixe`);
      if (vides) fautes.add(`${r} : cartes pas centrées ou écart irrégulier`);
      const f = p.frames().find((x) => x.url().includes('methode-des-j/index'));
      const lire = async (ou, nom) => { for (const x of await ou.evaluate(audit)) if (parseFloat(x) < 4.4) fautes.add(nom + ' ' + x); };
      if (f && /methode|planning/.test(r)) await lire(f, r); else await lire(p, r);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fautes.add(r + ' dépasse');
      const plus = p.locator('#sphere .gr-plus').filter({ visible: true }).first(); if (!f && await plus.count()) { await plus.click(); await p.waitForTimeout(350); await lire(p, r + ' ajout'); }
    }
    ok(!fautes.size && !err.length, `autres sphères ${theme} ${lot + 1}/3 : tout se lit, rien ne dépasse ${[...fautes, ...err].slice(0, 8).join(' | ')}`);
  })));
  { const p = await (await b.newContext({ colorScheme: 'dark', serviceWorkers: 'block' })).newPage(), err = []; p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); });
    const theme = () => p.evaluate(() => document.documentElement.dataset.theme);
    await p.goto(A); const nuit = await theme(); await p.emulateMedia({ colorScheme: 'light' }); await p.waitForTimeout(200);
    ok(nuit === 'sombre' && await theme() === 'clair' && !err.some((x) => /Content Security/.test(x)), 'Automatique : suit le téléphone, même quand il change ' + nuit + err.join(' ')); }
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
