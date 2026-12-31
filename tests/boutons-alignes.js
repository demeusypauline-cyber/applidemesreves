// Boutons droits : à côté d'un champ, un bouton rond fait 36 px, a le même milieu et un espace d'au moins 6 px.
// Toutes les pages, téléphone et tablette, plus la fiche d'un contact. Noms fictifs.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/boutons-alignes.js
const { chromium } = require('playwright'); const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const mesurer = (p) => p.evaluate(() => {
  const r = [];
  for (const b of document.querySelectorAll('button.gr-rond')) {
    let v = b.previousElementSibling; while (v && !v.offsetParent) v = v.previousElementSibling; if (!b.offsetParent || !v || !v.offsetParent) continue;
    const ch = v.matches('.ev-colle-champ, input, select') ? v : v.matches('.gr-champ, .gr-recherche') ? v.querySelector('input, select') : null; if (!ch) continue;
    const a = ch.getBoundingClientRect(), c = b.getBoundingClientRect();
    if (a.bottom <= c.top || c.bottom <= a.top) { r.push([b, 'pas sur la ligne']); continue; }
    const milieu = Math.abs(a.top + a.bottom - c.top - c.bottom) / 2, espace = c.left - a.right;
    r.push([b, milieu > 1 ? `décalé de ${milieu.toFixed(1)} px` : ![36, b.closest('.fi-entrees') ? 44 : 36].includes(c.height) || c.width !== c.height ? `taille ${c.width.toFixed(0)}x${c.height.toFixed(0)}` : espace < 6 ? `collé (${espace.toFixed(0)} px)` : c.right > innerWidth ? 'sort de l’écran' : '']);
  }
  return r.map(([b, m]) => ({ nom: b.getAttribute('aria-label') || b.id, m }));
});
(async () => {
  const b = await chromium.launch();
  await Promise.all([390, 820].map(async (w) => {
    const p = await (await b.newContext({ viewport: { width: w, height: 900 } })).newPage(); p.on('pageerror', (e) => ok(false, e.message));
    await p.goto(A);
    const routes = await p.evaluate(async () => {
      const { enregistrerObjet: e } = await import('./garde-robe/donnees.js');
      await e({ id: 'a', nature: 'contact', prenom: 'Alice', nom: 'Test', mangeAime: ['Sushis'], dates: [{ id: 'd', nom: 'Rencontre', date: '2019-09-03' }], cree: 1, modifie: 1 });
      await e({ id: 'v', nature: 'voyage', destination: 'Oslo', debut: '2030-01-02', fin: '2030-01-05', cree: 1, modifie: 1 });
      return (await import('./app.js')).spheres.flatMap((s) => s.onglets.map((o) => `${s.id}/${o.id}`));
    });
    let vus = 0; const bilan = async (ou) => { for (const x of await mesurer(p)) { vus++; if (x.m) ok(false, `${ou} (${w}) : ${x.nom} ${x.m}`); } };
    for (const r of [...routes, 'relations/wishlist/a', 'parametres/garde-robe', 'parametres/synchro']) { await p.goto(A + '#/' + r); await p.waitForTimeout(500); await bilan(r); }
    await p.goto(A + '#/relations/contacts'); await p.click('[data-ouvrir="a"]'); await p.waitForSelector('#re-dlg-fiche[open]'); await p.waitForTimeout(300); await bilan('fiche contact');
    const bord = await p.evaluate(() => { const d = document.querySelector('#re-dlg-fiche .gr-form').getBoundingClientRect(), x = document.querySelector('#re-dlg-fiche .gr-entete [data-fermer]').getBoundingClientRect(); return d.right - x.right; });
    ok(bord >= 0 && bord < 40, `Fiche (${w}) : le × est au bord droit`);
    ok(vus >= 8, `${w} : ${vus} boutons à côté d’un champ mesurés`);
  }));
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
